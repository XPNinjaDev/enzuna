import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

import {
  resolveContactUpsertId,
  storedContactMatchesUpsert,
  UPSERT_CONTACT_SQL,
} from './contact-upsert-sql';

const nodeRequire = createRequire(import.meta.url);
const { DatabaseSync } = nodeRequire('node:sqlite') as {
  DatabaseSync: new (filename: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Array<string | number | null>): void;
      get<T>(...params: Array<string | number | null>): T | undefined;
      all<T>(...params: Array<string | number | null>): T[];
    };
  };
};

test('storedContactMatchesUpsert ignores a photo path that changes on every read', () => {
  const stored = [
    '2500',
    '2500',
    'Ada Lovelace',
    'Ada',
    null,
    'Lovelace',
    '+1 555-0100',
    'ada@example.com',
    '[{"number":"+1 555-0100"}]',
    '[{"email":"ada@example.com"}]',
    'Analytical Engines',
    'Mathematician',
    null,
    null,
    null,
    null,
    'content://old-photo',
    10,
    12,
    1815,
  ];
  const reread = [...stored];
  reread[16] = 'content://new-cache-photo';
  assert.equal(storedContactMatchesUpsert(reread, stored), true);

  const renamed = [...stored];
  renamed[2] = 'Ada King';
  assert.equal(storedContactMatchesUpsert(renamed, stored), false);
});

test('resolveContactUpsertId keeps the local primary key after a device id relink', () => {
  assert.equal(resolveContactUpsertId('new-device', 'old-local'), 'old-local');
  assert.equal(resolveContactUpsertId('new-device', null), 'new-device');
  assert.equal(resolveContactUpsertId('new-device', ''), 'new-device');
});

test('resolveContactUpsertId picks a fresh local id when that primary key belongs to someone else', () => {
  const occupied = new Set(['2500']);
  assert.equal(resolveContactUpsertId('2500', null, occupied), '2500:local');
  assert.equal(resolveContactUpsertId('2500', null, occupied), '2500:local:1');
  assert.equal(resolveContactUpsertId('2500', 'relink-row', occupied), 'relink-row');
  assert.equal(occupied.has('2500:local'), true);
});

test('upsert after device_contact_id relink does not hit UNIQUE(contacts.id)', () => {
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
  `);

  // Phone rename left the local row id on the old device id while device_contact_id
  // already points at the successor Android contact.
  db.prepare(
    `INSERT INTO contacts (id, device_contact_id, display_name)
     VALUES ('old-device', 'new-device', 'Marta')`,
  ).run();

  const deviceId = 'new-device';
  const local = db.prepare(
    'SELECT id FROM contacts WHERE device_contact_id = ?',
  ).get<{ id: string }>(deviceId);
  const upsertId = resolveContactUpsertId(deviceId, local?.id);

  assert.doesNotThrow(() => {
    db.prepare(UPSERT_CONTACT_SQL).run(
      upsertId,
      deviceId,
      'Marta Updated',
      'Marta',
      null,
      null,
      '+31612345678',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    );
  });

  const row = db.prepare('SELECT id, device_contact_id, display_name FROM contacts').get<{
    id: string;
    device_contact_id: string;
    display_name: string;
  }>();
  assert.equal(row?.id, 'old-device');
  assert.equal(row?.device_contact_id, 'new-device');
  assert.equal(row?.display_name, 'Marta Updated');
});

test('naive upsert with id=deviceId fails when that primary key is already taken', () => {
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
  `);

  // Local id stayed on an older device key after a rename/relink.
  db.prepare(
    `INSERT INTO contacts (id, device_contact_id, display_name)
     VALUES ('new-device', 'older-device', 'Marta')`,
  ).run();

  assert.throws(() => {
    db.prepare(UPSERT_CONTACT_SQL).run(
      'new-device',
      'new-device',
      'Marta Updated',
      'Marta',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    );
  }, /UNIQUE constraint failed: contacts\.id/);
});

test('a phone contact whose Android id is another row primary key still syncs', () => {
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
  `);

  db.prepare(
    `INSERT INTO contacts (id, device_contact_id, display_name)
     VALUES ('2500', 'relink-tmp-2500', 'Saida')`,
  ).run();

  const occupied = new Set(['2500']);
  const deviceId = '2500';
  const upsertId = resolveContactUpsertId(deviceId, null, occupied);

  const write = (name: string) => {
    db.prepare(UPSERT_CONTACT_SQL).run(
      upsertId,
      deviceId,
      name,
      name,
      null,
      null,
      '+31600000000',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      null,
    );
  };

  assert.doesNotThrow(() => write('Real Person'));
  write('Real Person Edited');

  const rows = db.prepare(
    'SELECT id, device_contact_id, display_name FROM contacts ORDER BY id',
  ).all<{ id: string; device_contact_id: string; display_name: string }>().map((row) => ({
    id: row.id,
    device_contact_id: row.device_contact_id,
    display_name: row.display_name,
  }));
  assert.deepEqual(rows, [
    { id: '2500', device_contact_id: 'relink-tmp-2500', display_name: 'Saida' },
    { id: '2500:local', device_contact_id: '2500', display_name: 'Real Person Edited' },
  ]);
});
