import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import {
  addRelatedPersonWithDb,
  filterAndRankRelatedContacts,
  hasInverseRelatedLinkWithDb,
  linkRelatedPersonWithDb,
  listRelatedPeopleWithDb,
  unlinkRelatedPersonWithDb,
  type RelatedPeopleSqlDb,
} from './related-people-ops';
import { MIGRATIONS, SCHEMA_VERSION } from './schema';

const nodeRequire = createRequire(import.meta.url);
const { DatabaseSync } = nodeRequire('node:sqlite') as {
  DatabaseSync: new (filename: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Array<string | number | null>): void;
      get(...params: Array<string | number | null>): Record<string, unknown> | undefined;
      all(...params: Array<string | number | null>): Array<Record<string, unknown>>;
    };
  };
};

function createMigratedDb() {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  for (const sql of MIGRATIONS) {
    raw.exec(sql);
  }
  const db: RelatedPeopleSqlDb = {
    async getAllAsync<T>(sql: string, ...params: Array<string | number | null>) {
      return raw.prepare(sql).all(...params) as T[];
    },
    async getFirstAsync<T>(sql: string, ...params: Array<string | number | null>) {
      return (raw.prepare(sql).get(...params) as T | undefined) ?? null;
    },
    async runAsync(sql: string, ...params: Array<string | number | null>) {
      raw.prepare(sql).run(...params);
    },
  };
  return { raw, db };
}

function makeIdGenerator() {
  let seq = 0;
  return () => `gen-${++seq}`;
}

test('schema migration v16 adds linked_contact_id, index, and ON DELETE SET NULL', async () => {
  assert.equal(MIGRATIONS.length, SCHEMA_VERSION);
  const { raw, db } = createMigratedDb();
  const nextId = makeIdGenerator();

  const indexRow = raw
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_related_people_linked_contact_id'`,
    )
    .get();
  assert.equal(indexRow?.name, 'idx_related_people_linked_contact_id');

  raw
    .prepare(
      `INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`,
    )
    .run('c-maya', 'dev-maya', 'Maya Lin');
  raw
    .prepare(
      `INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`,
    )
    .run('c-alex', 'dev-alex', 'Alex Rivera');
  raw
    .prepare(`INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`)
    .run('p-maya', 'c-maya');

  const relatedId = await addRelatedPersonWithDb(
    db,
    'p-maya',
    'partner',
    { linkedContactId: 'c-alex', reciprocal: false },
    nextId,
  );

  raw.prepare('DELETE FROM contacts WHERE id = ?').run('c-alex');

  const rows = await listRelatedPeopleWithDb(db, 'p-maya');
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.id, relatedId);
  assert.equal(rows[0]?.linkedContactId, null);
  assert.equal(rows[0]?.linkedContact, null);
  assert.equal(rows[0]?.name, 'Alex Rivera');
  assert.equal(rows[0]?.isReciprocal, false);
});

test('reciprocal partner link creates target profile, inverse link, and avoids duplicates', async () => {
  const { raw, db } = createMigratedDb();
  const nextId = makeIdGenerator();

  raw
    .prepare(
      `INSERT INTO contacts (id, device_contact_id, display_name, birthday_day, birthday_month, birthday_year)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run('c-maya', 'dev-maya', 'Maya Lin', 2, 11, 1990);
  raw
    .prepare(
      `INSERT INTO contacts (id, device_contact_id, display_name, birthday_day, birthday_month, birthday_year)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run('c-alex', 'dev-alex', 'Alex Rivera', 14, 3, 1993);
  raw
    .prepare(`INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`)
    .run('p-maya', 'c-maya');

  assert.equal(await hasInverseRelatedLinkWithDb(db, 'c-maya', 'c-alex'), false);

  await addRelatedPersonWithDb(
    db,
    'p-maya',
    'partner',
    { linkedContactId: 'c-alex', reciprocal: true },
    nextId,
  );

  assert.equal(await hasInverseRelatedLinkWithDb(db, 'c-maya', 'c-alex'), true);
  assert.equal(await hasInverseRelatedLinkWithDb(db, 'c-alex', 'c-maya'), true);

  const mayaRelated = await listRelatedPeopleWithDb(db, 'p-maya');
  assert.equal(mayaRelated.length, 1);
  assert.equal(mayaRelated[0]?.linkedContactId, 'c-alex');
  assert.equal(mayaRelated[0]?.linkedContact?.displayName, 'Alex Rivera');
  assert.equal(mayaRelated[0]?.linkedContact?.birthdayDay, 14);
  assert.equal(mayaRelated[0]?.linkedContact?.birthdayMonth, 3);
  assert.equal(mayaRelated[0]?.isReciprocal, true);

  const alexProfile = raw
    .prepare('SELECT id FROM person_profiles WHERE contact_id = ?')
    .get('c-alex') as { id: string } | undefined;
  assert.ok(alexProfile?.id);

  const alexRelated = await listRelatedPeopleWithDb(db, alexProfile.id);
  assert.equal(alexRelated.length, 1);
  assert.equal(alexRelated[0]?.relationship, 'partner');
  assert.equal(alexRelated[0]?.linkedContactId, 'c-maya');
  assert.equal(alexRelated[0]?.linkedContact?.displayName, 'Maya Lin');
  assert.equal(alexRelated[0]?.isReciprocal, true);

  // Calling linkRelatedPersonWithDb with reciprocal=true when inverse already exists must not duplicate
  const manualId = await addRelatedPersonWithDb(
    db,
    'p-maya',
    'partner',
    { name: 'Temp' },
    nextId,
  );
  await linkRelatedPersonWithDb(db, manualId, 'c-alex', { reciprocal: true }, nextId);

  const alexRelatedAfter = await listRelatedPeopleWithDb(db, alexProfile.id);
  assert.equal(alexRelatedAfter.length, 1);
});

test('sibling link is reciprocal on both profiles, matching partner', async () => {
  const { raw, db } = createMigratedDb();
  const nextId = makeIdGenerator();

  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-maya', 'dev-maya', 'Maya Lin');
  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-eli', 'dev-eli', 'Eli Lin');
  raw
    .prepare(`INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`)
    .run('p-maya', 'c-maya');

  await addRelatedPersonWithDb(
    db,
    'p-maya',
    'sibling',
    { linkedContactId: 'c-eli', reciprocal: true },
    nextId,
  );

  const eliProfile = raw
    .prepare('SELECT id FROM person_profiles WHERE contact_id = ?')
    .get('c-eli') as { id: string } | undefined;
  assert.ok(eliProfile?.id);

  const mayaRelated = await listRelatedPeopleWithDb(db, 'p-maya');
  assert.equal(mayaRelated.length, 1);
  assert.equal(mayaRelated[0]?.relationship, 'sibling');
  assert.equal(mayaRelated[0]?.linkedContactId, 'c-eli');
  assert.equal(mayaRelated[0]?.isReciprocal, true);

  const eliRelated = await listRelatedPeopleWithDb(db, eliProfile.id);
  assert.equal(eliRelated.length, 1);
  assert.equal(eliRelated[0]?.relationship, 'sibling');
  assert.equal(eliRelated[0]?.linkedContactId, 'c-maya');
  assert.equal(eliRelated[0]?.isReciprocal, true);
});

test('kid and parent link reciprocally with inverse relationship, other stays 1-way, and self-linking is rejected', async () => {
  const { raw, db } = createMigratedDb();
  const nextId = makeIdGenerator();

  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-maya', 'dev-maya', 'Maya Lin');
  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-leo', 'dev-leo', 'Leo Lin');
  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-sam', 'dev-sam', 'Sam Patel');
  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-nora', 'dev-nora', 'Nora Lin');
  raw
    .prepare(`INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`)
    .run('p-maya', 'c-maya');

  // Adding Leo as Maya's kid with reciprocal=true adds Maya as Leo's parent
  await addRelatedPersonWithDb(
    db,
    'p-maya',
    'kid',
    { linkedContactId: 'c-leo', reciprocal: true },
    nextId,
  );

  const leoProfile = raw
    .prepare('SELECT id FROM person_profiles WHERE contact_id = ?')
    .get('c-leo') as { id: string } | undefined;
  assert.ok(leoProfile?.id);

  const leoRelated = await listRelatedPeopleWithDb(db, leoProfile.id);
  assert.equal(leoRelated.length, 1);
  assert.equal(leoRelated[0]?.relationship, 'parent');
  assert.equal(leoRelated[0]?.linkedContactId, 'c-maya');
  assert.equal(leoRelated[0]?.isReciprocal, true);

  // Adding Nora as Maya's parent with reciprocal=true adds Maya as Nora's kid
  await addRelatedPersonWithDb(
    db,
    'p-maya',
    'parent',
    { linkedContactId: 'c-nora', reciprocal: true },
    nextId,
  );

  const noraProfile = raw
    .prepare('SELECT id FROM person_profiles WHERE contact_id = ?')
    .get('c-nora') as { id: string } | undefined;
  assert.ok(noraProfile?.id);

  const noraRelated = await listRelatedPeopleWithDb(db, noraProfile.id);
  assert.equal(noraRelated.length, 1);
  assert.equal(noraRelated[0]?.relationship, 'kid');
  assert.equal(noraRelated[0]?.linkedContactId, 'c-maya');
  assert.equal(noraRelated[0]?.isReciprocal, true);

  // Other stays 1-way even when reciprocal=true is passed
  await addRelatedPersonWithDb(
    db,
    'p-maya',
    'other',
    { linkedContactId: 'c-sam', reciprocal: true },
    nextId,
  );

  const samProfile = raw
    .prepare('SELECT id FROM person_profiles WHERE contact_id = ?')
    .get('c-sam');
  assert.equal(samProfile, undefined);

  const mayaRelated = await listRelatedPeopleWithDb(db, 'p-maya');
  assert.equal(mayaRelated.length, 3);
  assert.equal(mayaRelated.find((r) => r.linkedContactId === 'c-leo')?.isReciprocal, true);
  assert.equal(mayaRelated.find((r) => r.linkedContactId === 'c-nora')?.isReciprocal, true);
  assert.equal(mayaRelated.find((r) => r.linkedContactId === 'c-sam')?.isReciprocal, false);

  await assert.rejects(
    () =>
      addRelatedPersonWithDb(
        db,
        'p-maya',
        'partner',
        { linkedContactId: 'c-maya', reciprocal: true },
        nextId,
      ),
    /themselves/i,
  );
});

test('linkRelatedPerson preserves notes and unlinkRelatedPerson snapshots live name and birthday', async () => {
  const { raw, db } = createMigratedDb();
  const nextId = makeIdGenerator();

  raw
    .prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`)
    .run('c-maya', 'dev-maya', 'Maya Lin');
  raw
    .prepare(
      `INSERT INTO contacts (id, device_contact_id, display_name, birthday_day, birthday_month, birthday_year)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run('c-alex', 'dev-alex', 'Alex Rivera', 14, 3, 1993);
  raw
    .prepare(`INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`)
    .run('p-maya', 'c-maya');

  const relatedId = await addRelatedPersonWithDb(
    db,
    'p-maya',
    'partner',
    { name: 'Alex' },
    nextId,
  );
  raw
    .prepare('UPDATE related_people SET notes = ? WHERE id = ?')
    .run('Met at ceramic class', relatedId);

  await linkRelatedPersonWithDb(db, relatedId, 'c-alex', { reciprocal: true }, nextId);

  // Update Alex's display name on the contacts table to verify live sync + snapshot on unlink
  raw
    .prepare('UPDATE contacts SET display_name = ? WHERE id = ?')
    .run('Alexander Rivera', 'c-alex');

  const whileLinked = await listRelatedPeopleWithDb(db, 'p-maya');
  assert.equal(whileLinked[0]?.linkedContact?.displayName, 'Alexander Rivera');
  assert.equal(whileLinked[0]?.notes, 'Met at ceramic class');
  assert.equal(whileLinked[0]?.isReciprocal, true);

  await unlinkRelatedPersonWithDb(db, relatedId);

  const afterUnlink = await listRelatedPeopleWithDb(db, 'p-maya');
  assert.equal(afterUnlink[0]?.linkedContactId, null);
  assert.equal(afterUnlink[0]?.linkedContact, null);
  assert.equal(afterUnlink[0]?.isReciprocal, false);
  assert.equal(afterUnlink[0]?.name, 'Alexander Rivera');
  assert.equal(afterUnlink[0]?.birthdayDay, 14);
  assert.equal(afterUnlink[0]?.birthdayMonth, 3);
  assert.equal(afterUnlink[0]?.birthdayYear, 1993);
  assert.equal(afterUnlink[0]?.notes, 'Met at ceramic class');

  // Reciprocal badge on Alex's profile also drops to false dynamically
  const alexProfile = raw
    .prepare('SELECT id FROM person_profiles WHERE contact_id = ?')
    .get('c-alex') as { id: string };
  const alexRows = await listRelatedPeopleWithDb(db, alexProfile.id);
  assert.equal(alexRows[0]?.isReciprocal, false);
});

test('filterAndRankRelatedContacts puts prefix and word-start matches ahead of mid-word substrings', () => {
  const contacts = [
    { displayName: 'Eterna Primavera (Transfer Panajachel)' },
    { displayName: 'Hostal El Sol (Panajachel)' },
    { displayName: 'Mayan Experience Homestay Panajachel' },
    { displayName: 'Najaf' },
    { displayName: 'Najaf (Inara Saida)' },
    { displayName: 'Inara Najafova' },
    { displayName: 'Unrelated Contact' },
  ];

  const ranked = filterAndRankRelatedContacts(contacts, 'Naja').map((c) => c.displayName);
  assert.deepEqual(ranked, [
    'Najaf',
    'Najaf (Inara Saida)',
    'Inara Najafova',
    'Eterna Primavera (Transfer Panajachel)',
    'Hostal El Sol (Panajachel)',
    'Mayan Experience Homestay Panajachel',
  ]);
});
