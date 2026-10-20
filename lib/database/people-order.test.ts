import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import { UPSERT_CONTACT_SQL } from './contact-upsert-sql';
import { sortPeople, type PeopleSortable } from './people-order';

const nodeRequire = createRequire(import.meta.url);
const { DatabaseSync } = nodeRequire('node:sqlite') as {
  DatabaseSync: new (filename: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Array<string | number | null>): void;
      all<T>(): T[];
      get<T>(...params: Array<string | number | null>): T | undefined;
    };
  };
};

type Db = InstanceType<typeof DatabaseSync>;

function openDb(): Db {
  const db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE contacts (
      id TEXT PRIMARY KEY NOT NULL,
      device_contact_id TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      first_name TEXT,
      middle_name TEXT,
      last_name TEXT,
      phone TEXT,
      email TEXT,
      phones_json TEXT,
      emails_json TEXT,
      company TEXT,
      job_title TEXT,
      department TEXT,
      nickname TEXT,
      addresses_json TEXT,
      urls_json TEXT,
      photo_uri TEXT,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE person_profiles (
      id TEXT PRIMARY KEY NOT NULL,
      contact_id TEXT NOT NULL UNIQUE,
      last_met_date TEXT,
      last_contacted_date TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  return db;
}

/** Same column order as deviceContactToUpsertParams. */
function syncContact(
  db: Db,
  id: string,
  name: string,
  patch: { company?: string | null; photo?: string | null } = {},
) {
  db.prepare(UPSERT_CONTACT_SQL).run(
    id,
    id,
    name,
    name,
    null,
    null,
    null,
    null,
    null,
    null,
    patch.company ?? null,
    null,
    null,
    null,
    null,
    null,
    patch.photo ?? null,
    null,
    null,
    null,
  );
}

function loadPeople(db: Db): PeopleSortable[] {
  return db.prepare(`
    SELECT c.display_name as displayName,
           c.updated_at as updatedAt,
           p.updated_at as profileUpdatedAt,
           p.last_met_date as lastMetDate,
           p.last_contacted_date as lastContactedDate
    FROM contacts c
    LEFT JOIN person_profiles p ON p.contact_id = c.id
  `).all<PeopleSortable>();
}

function names(people: PeopleSortable[]): string[] {
  return people.map((person) => person.displayName);
}

// Contact-field edit (phone, company, …) updates contacts.updated_at and leaves an
// older profile timestamp in place. Recently updated must still put that person first.
{
  const db = openDb();
  db.prepare(
    `INSERT INTO contacts (id, device_contact_id, display_name, updated_at)
     VALUES ('aaron', 'aaron', 'Aaron', '2026-08-01 00:00:00')`,
  ).run();
  db.prepare(
    `INSERT INTO contacts (id, device_contact_id, display_name, company, updated_at)
     VALUES ('zoe', 'zoe', 'Zoe', NULL, '2024-01-01 00:00:00')`,
  ).run();
  db.prepare(
    `INSERT INTO person_profiles (id, contact_id, updated_at)
     VALUES ('p-zoe', 'zoe', '2024-01-01 00:00:00')`,
  ).run();

  // updateContactFields writes the contact row only.
  db.prepare(
    `UPDATE contacts SET company = 'Acme', updated_at = '2026-10-13 00:00:00' WHERE id = 'zoe'`,
  ).run();

  const people = loadPeople(db);
  const recent = names(sortPeople(people, 'recent'));
  const alphabetical = names(sortPeople(people, 'az'));
  assert.deepEqual(recent, ['Zoe', 'Aaron']);
  assert.deepEqual(alphabetical, ['Aaron', 'Zoe']);
}

// Editing notes updates the profile. Returning to People re-syncs the address book.
// An unchanged sync must not stamp every contact "now" and bury that edit under A–Z order.
{
  const db = openDb();
  syncContact(db, 'aaron', 'Aaron');
  syncContact(db, 'maya', 'Maya');
  syncContact(db, 'zoe', 'Zoe');
  db.exec(`UPDATE contacts SET updated_at = '2026-01-01 00:00:00'`);
  db.prepare(
    `INSERT INTO person_profiles (id, contact_id, updated_at)
     VALUES ('p-maya', 'maya', '2026-06-01 00:00:00')`,
  ).run();

  syncContact(db, 'aaron', 'Aaron');
  syncContact(db, 'maya', 'Maya');
  syncContact(db, 'zoe', 'Zoe');

  const recent = names(sortPeople(loadPeople(db), 'recent'));
  assert.equal(recent[0], 'Maya');
  assert.deepEqual(names(sortPeople(loadPeople(db), 'az')), ['Aaron', 'Maya', 'Zoe']);
}

// A new photo cache path is not an edit. A changed company is.
{
  const db = openDb();
  syncContact(db, 'aaron', 'Aaron');
  db.exec(`UPDATE contacts SET updated_at = '2026-01-01 00:00:00'`);
  syncContact(db, 'aaron', 'Aaron', { photo: 'file:///cache/aaron-2.jpg' });
  const afterPhoto = db.prepare(`SELECT updated_at FROM contacts WHERE id = 'aaron'`).get<{
    updated_at: string;
  }>();
  assert.equal(afterPhoto?.updated_at, '2026-01-01 00:00:00');

  syncContact(db, 'aaron', 'Aaron', { company: 'Acme', photo: 'file:///cache/aaron-2.jpg' });
  const afterCompany = db.prepare(`SELECT updated_at FROM contacts WHERE id = 'aaron'`).get<{
    updated_at: string;
  }>();
  assert.notEqual(afterCompany?.updated_at, '2026-01-01 00:00:00');
}

// Last in touch stays ordered by the later of last met and last contacted.
{
  const people: PeopleSortable[] = [
    {
      displayName: 'Aaron',
      updatedAt: '2026-10-01 00:00:00',
      profileUpdatedAt: null,
      lastMetDate: '2026-01-01',
      lastContactedDate: null,
    },
    {
      displayName: 'Zoe',
      updatedAt: '2020-01-01 00:00:00',
      profileUpdatedAt: null,
      lastMetDate: '2026-09-01',
      lastContactedDate: null,
    },
  ];
  assert.deepEqual(names(sortPeople(people, 'last_met')), ['Zoe', 'Aaron']);
  assert.deepEqual(names(sortPeople(people, 'az')), ['Aaron', 'Zoe']);
}

console.log('people-order tests passed');
