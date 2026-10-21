import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

import {
  listNameError,
  membershipChangeCount,
  normalizeListName,
  profileListChips,
} from './contact-list-rules';
import { MIGRATIONS } from './schema';

assert.equal(normalizeListName('  Family   dinner '), 'Family dinner');
assert.equal(listNameError('   ', ['Family']), 'empty');
assert.equal(listNameError('family', ['Family']), 'duplicate');
assert.equal(listNameError('family', ['Family'], 'Family'), null);
assert.equal(listNameError('Volleyball', ['Family']), null);
assert.deepEqual(profileListChips(['Family', 'Friends', 'Work', 'School']).visible, ['Family', 'Friends']);
assert.equal(profileListChips(['Family', 'Friends', 'Work']).overflow, 1);
assert.equal(profileListChips(['Family']).overflow, 0);
assert.equal(membershipChangeCount(['a', 'b'], ['b', 'c']), 2);
assert.equal(membershipChangeCount(['a'], ['a']), 0);

const nodeRequire = createRequire(import.meta.url);
const { DatabaseSync } = nodeRequire('node:sqlite') as {
  DatabaseSync: new (filename: string) => {
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Array<string | number | null>): { changes: number };
      get<T>(...params: Array<string | number | null>): T | undefined;
    };
  };
};

const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE contacts (
    id TEXT PRIMARY KEY NOT NULL,
    device_contact_id TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL
  );
`);
db.exec(MIGRATIONS[12]!);
db.prepare(`INSERT INTO contacts (id, device_contact_id, display_name) VALUES (?, ?, ?)`).run(
  'ada',
  'device-ada',
  'Ada',
);
db.prepare(`INSERT INTO contact_lists (id, name, sort_order) VALUES (?, ?, ?)`).run('family', 'Family', 0);
db.prepare(`INSERT INTO contact_list_members (list_id, contact_id) VALUES (?, ?)`).run('family', 'ada');

let duplicateNameFailed = false;
try {
  db.prepare(`INSERT INTO contact_lists (id, name, sort_order) VALUES (?, ?, ?)`).run('family-2', 'family', 1);
} catch {
  duplicateNameFailed = true;
}
assert.equal(duplicateNameFailed, true);

let duplicateMemberFailed = false;
try {
  db.prepare(`INSERT INTO contact_list_members (list_id, contact_id) VALUES (?, ?)`).run('family', 'ada');
} catch {
  duplicateMemberFailed = true;
}
assert.equal(duplicateMemberFailed, true);

db.prepare('DELETE FROM contacts WHERE id = ?').run('ada');
const remaining = db.prepare('SELECT COUNT(*) AS count FROM contact_list_members').get<{ count: number }>();
assert.equal(remaining?.count, 0);

db.prepare(`INSERT INTO contact_lists (id, name, sort_order) VALUES (?, ?, ?)`).run('friends', 'Friends', 1);
db.prepare('DELETE FROM contact_lists WHERE id = ?').run('family');
const lists = db.prepare('SELECT COUNT(*) AS count FROM contact_lists').get<{ count: number }>();
assert.equal(lists?.count, 1);

console.log('contact list tests passed');
