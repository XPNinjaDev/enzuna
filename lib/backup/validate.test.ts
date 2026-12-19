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
  tables.notes = [
    {
      id: 'note-1',
      profile_id: 'profile-1',
      body: 'Remember the museum job.',
      noted_on: '2026-03-12',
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
  assert.equal(roundTrip.backup.tables.notes[0]?.body, 'Remember the museum job.');
  assert.equal(roundTrip.backup.tables.notes[0]?.noted_on, '2026-03-12');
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

const listed = sampleTables();
listed.contact_lists = [{ id: 'list-1', name: 'Family', sort_order: 0 }];
listed.contact_list_members = [{ list_id: 'list-1', contact_id: 'contact-1' }];
const listedResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(listed, { appVersion: '1.3', schemaVersion: SCHEMA_VERSION, exportedAt }),
  ),
);
assert.equal(listedResult.ok, true);
if (listedResult.ok) {
  assert.equal(listedResult.backup.counts.lists, 1);
  assert.equal(listedResult.backup.counts.listMembers, 1);
}

const orphanMember = sampleTables();
orphanMember.contact_list_members = [{ list_id: 'missing-list', contact_id: 'contact-1' }];
const orphanMemberResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(orphanMember, { appVersion: '1.3', schemaVersion: SCHEMA_VERSION, exportedAt }),
  ),
);
assert.equal(orphanMemberResult.ok, false);
if (orphanMemberResult.ok) throw new Error('expected orphan membership to fail');
assert.match(orphanMemberResult.error, /missing list/i);

const duplicateListName = sampleTables();
duplicateListName.contact_lists = [
  { id: 'list-1', name: 'Family' },
  { id: 'list-2', name: ' family ' },
];
const duplicateListResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(duplicateListName, { appVersion: '1.3', schemaVersion: SCHEMA_VERSION, exportedAt }),
  ),
);
assert.equal(duplicateListResult.ok, false);
if (duplicateListResult.ok) throw new Error('expected duplicate list name to fail');
assert.match(duplicateListResult.error, /duplicate name/i);

const legacy = JSON.parse(
  JSON.stringify(
    buildBackup(sampleTables(), { appVersion: '1.2', schemaVersion: 12, exportedAt }),
  ),
) as { schemaVersion: number; tables: Record<string, unknown> };
delete legacy.tables.contact_lists;
delete legacy.tables.contact_list_members;
const legacyResult = parseAndValidateBackup(JSON.stringify(legacy));
assert.equal(legacyResult.ok, true);
if (legacyResult.ok) {
  assert.equal(legacyResult.backup.tables.contact_lists.length, 0);
  assert.equal(legacyResult.backup.tables.contact_list_members.length, 0);
}

const legacyNotes = JSON.parse(
  JSON.stringify(
    buildBackup(sampleTables(), { appVersion: '1.2', schemaVersion: 14, exportedAt }),
  ),
) as { schemaVersion: number; tables: Record<string, unknown> };
delete legacyNotes.tables.notes;
const legacyNotesResult = parseAndValidateBackup(JSON.stringify(legacyNotes));
assert.equal(legacyNotesResult.ok, true);
if (legacyNotesResult.ok) {
  assert.equal(legacyNotesResult.backup.tables.notes.length, 0);
  assert.equal(
    legacyNotesResult.backup.tables.person_profiles[0]?.freeform_notes,
    'Notes stay with the person.',
  );
}

const currentWithoutNotes = JSON.parse(
  JSON.stringify(
    buildBackup(sampleTables(), { appVersion: '1.3', schemaVersion: SCHEMA_VERSION, exportedAt }),
  ),
) as { tables: Record<string, unknown> };
delete currentWithoutNotes.tables.notes;
assert.equal(parseAndValidateBackup(JSON.stringify(currentWithoutNotes)).ok, false);

const linkedFamily = sampleTables();
linkedFamily.contacts.push({
  id: 'contact-2',
  device_contact_id: 'device-2',
  display_name: 'William King',
});
linkedFamily.related_people[0]!.linked_contact_id = 'contact-2';
const linkedFamilyResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(linkedFamily, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(linkedFamilyResult.ok, true);
if (linkedFamilyResult.ok) {
  assert.equal(linkedFamilyResult.backup.tables.related_people[0]?.linked_contact_id, 'contact-2');
}

const orphanLinkedFamily = sampleTables();
orphanLinkedFamily.related_people[0]!.linked_contact_id = 'missing-contact';
const orphanLinkedFamilyResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(orphanLinkedFamily, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(orphanLinkedFamilyResult.ok, false);
if (orphanLinkedFamilyResult.ok) throw new Error('expected orphan linked_contact_id to fail');
assert.match(orphanLinkedFamilyResult.error, /missing contact/i);

const preV16Backup = buildBackup(sampleTables(), {
  appVersion: '1.2',
  schemaVersion: 15,
  exportedAt,
});
delete preV16Backup.tables.related_people[0]!.linked_contact_id;
const preV16Result = parseAndValidateBackup(JSON.stringify(preV16Backup));
assert.equal(preV16Result.ok, true);

const siblingFamily = sampleTables();
siblingFamily.related_people[0]!.relationship = 'sibling';
const siblingFamilyResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(siblingFamily, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(siblingFamilyResult.ok, true);

const parentFamily = sampleTables();
parentFamily.related_people[0]!.relationship = 'parent';
const parentFamilyResult = parseAndValidateBackup(
  JSON.stringify(
    buildBackup(parentFamily, {
      appVersion: '1.3',
      schemaVersion: SCHEMA_VERSION,
      exportedAt,
    }),
  ),
);
assert.equal(parentFamilyResult.ok, true);

console.log('backup validate tests passed');
