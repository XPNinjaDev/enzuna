import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import { MIGRATIONS } from './schema';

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

test('legacy freeform text becomes one dated note', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(`
    CREATE TABLE person_profiles (
      id TEXT PRIMARY KEY NOT NULL,
      freeform_notes TEXT,
      updated_at TEXT NOT NULL
    );
  `);
  db.prepare(
    `INSERT INTO person_profiles (id, freeform_notes, updated_at) VALUES (?, ?, ?)`,
  ).run('ada', 'Line one\n\nLine two', '2026-03-12 08:15:00');
  db.prepare(
    `INSERT INTO person_profiles (id, freeform_notes, updated_at) VALUES (?, ?, ?)`,
  ).run('empty', null, '2026-01-02 09:00:00');
  db.prepare(
    `INSERT INTO person_profiles (id, freeform_notes, updated_at) VALUES (?, ?, ?)`,
  ).run('blank', '   ', '2024-05-01 09:00:00');

  db.exec(MIGRATIONS[14]!);

  const notes = db.prepare('SELECT profile_id, body, noted_on FROM notes ORDER BY profile_id').all();
  assert.equal(notes.length, 1);
  assert.equal(notes[0]?.profile_id, 'ada');
  assert.equal(notes[0]?.body, 'Line one\n\nLine two');
  assert.equal(notes[0]?.noted_on, '2026-03-12');

  const ada = db.prepare('SELECT freeform_notes, updated_at FROM person_profiles WHERE id = ?').get('ada');
  assert.equal(ada?.freeform_notes, null);
  assert.equal(ada?.updated_at, '2026-03-12 08:15:00');

  const empty = db.prepare('SELECT freeform_notes, updated_at FROM person_profiles WHERE id = ?').get('empty');
  assert.equal(empty?.updated_at, '2026-01-02 09:00:00');
  const blank = db.prepare('SELECT updated_at FROM person_profiles WHERE id = ?').get('blank');
  assert.equal(blank?.updated_at, '2024-05-01 09:00:00');
});
