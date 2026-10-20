import assert from 'node:assert/strict';

import { SCHEMA_VERSION } from '../database/schema';
import { buildBackup, backupFileName, emptyBackupTables } from './serialize';
import { parseAndValidateBackup } from './validate';
import { BACKUP_FORMAT, BACKUP_FORMAT_VERSION, type BackupTables } from './types';

const exportedAt = '2026-09-19T15:47:00.000Z';

function sampleTables(): BackupTables {
  const tables = emptyBackupTables();
  tables.contacts = [
    {
      id: 'contact-1',
      device_contact_id: 'device-1',
      display_name: 'Ada Lovelace',
      phone: '5550100',
      email: 'ada@example.com',
    },
  ];
  tables.person_profiles = [
    {
      id: 'profile-1',
      contact_id: 'contact-1',
      freeform_notes: 'Notes stay with the person.',
    },
  ];
  tables.related_people = [
    {
      id: 'related-1',
      profile_id: 'profile-1',
      relationship: 'partner',
      name: 'William',
    },
  ];
  tables.preferences = [
    {
      id: 'pref-1',
      profile_id: 'profile-1',
      category: 'gifts',
      value: 'Books',
    },
  ];
  tables.follow_ups = [
    {
      id: 'follow-1',
      profile_id: 'profile-1',
      description: 'Send a letter',
      due_date: '2026-10-01',
    },
  ];
  tables.app_settings = [{ key: 'notify_birthdays', value: '1' }];
  return tables;
}

const roundTrip = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(sampleTables(), {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);

assert.equal(roundTrip.ok, true);
if (roundTrip.ok) {
  assert.equal(roundTrip.backup.format, BACKUP_FORMAT);
  assert.equal(roundTrip.backup.formatVersion, BACKUP_FORMAT_VERSION);
  assert.equal(roundTrip.backup.counts.contacts, 1);
  assert.equal(roundTrip.backup.counts.profiles, 1);
  assert.equal(roundTrip.backup.counts.followUps, 1);
  assert.equal(roundTrip.backup.tables.contacts[0]?.display_name, 'Ada Lovelace');
  assert.equal(roundTrip.backup.tables.person_profiles[0]?.freeform_notes, 'Notes stay with the person.');
  assert.equal(roundTrip.backup.tables.related_people[0]?.name, 'William');
  assert.equal(roundTrip.backup.tables.follow_ups[0]?.description, 'Send a letter');
}

assert.equal(backupFileName(new Date('2026-09-19T12:00:00')), 'enzuna-backup-2026-09-19.json');

assert.equal(parseAndValidateBackup('').ok, false);
assert.equal(parseAndValidateBackup('{').ok, false);
assert.equal(parseAndValidateBackup(JSON.stringify({ format: 'other' })).ok, false);

const newerFormat = buildBackup(emptyBackupTables(), {
  appVersion: '9.0',
  schemaVersion: SCHEMA_VERSION,
  exportedAt,
});
newerFormat.formatVersion = 2;
const newerFormatResult = parseAndValidateBackup(JSON.stringify(newerFormat));
assert.equal(newerFormatResult.ok, false);
if (newerFormatResult.ok) throw new Error('expected newer format to fail');
assert.match(newerFormatResult.error, /newer version/i);

const newerSchema = buildBackup(emptyBackupTables(), {
  appVersion: '9.0',
  schemaVersion: SCHEMA_VERSION + 1,
  exportedAt,
});
const newerSchemaResult = parseAndValidateBackup(JSON.stringify(newerSchema));
assert.equal(newerSchemaResult.ok, false);
if (newerSchemaResult.ok) throw new Error('expected newer schema to fail');
assert.match(newerSchemaResult.error, /newer version/i);

const orphanProfile = sampleTables();
orphanProfile.person_profiles[0]!.contact_id = 'missing-contact';
const orphanResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(orphanProfile, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(orphanResult.ok, false);
if (orphanResult.ok) throw new Error('expected orphan profile to fail');
assert.match(orphanResult.error, /missing contact/i);

const orphanFollowUp = sampleTables();
orphanFollowUp.follow_ups[0]!.profile_id = 'missing-profile';
const orphanFollowUpResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(orphanFollowUp, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(orphanFollowUpResult.ok, false);
if (orphanFollowUpResult.ok) throw new Error('expected orphan follow-up to fail');
assert.match(orphanFollowUpResult.error, /missing profile/i);

const duplicateDeviceId = sampleTables();
duplicateDeviceId.contacts.push({
  id: 'contact-2',
  device_contact_id: 'device-1',
  display_name: 'Other Ada',
});
const duplicateResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(duplicateDeviceId, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(duplicateResult.ok, false);
if (duplicateResult.ok) throw new Error('expected duplicate device id to fail');
assert.match(duplicateResult.error, /duplicate device_contact_id/i);

const emptyBackup = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(emptyBackupTables(), {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(emptyBackup.ok, true);

const emptyDescription = sampleTables();
emptyDescription.follow_ups[0]!.description = '';
emptyDescription.follow_ups.push({
  id: 'follow-2',
  profile_id: 'profile-1',
  description: null,
  due_date: '2026-11-01',
});
const emptyDescriptionResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(emptyDescription, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(emptyDescriptionResult.ok, true);
if (emptyDescriptionResult.ok) {
  assert.equal(emptyDescriptionResult.backup.tables.follow_ups[0]?.description, '');
  assert.equal(emptyDescriptionResult.backup.tables.follow_ups[1]?.description, '');
}

console.log('backup validate tests passed');
