import type * as SQLite from 'expo-sqlite';

import { getDatabase, runInTransaction } from '@/lib/database';
import { SCHEMA_VERSION } from '@/lib/database/schema';
import { CONTACT_SYNC_BATCH_SIZE, chunkItems } from '@/lib/database/sync-batches';

import {
  deviceContactToRelinkTarget,
  matchImportedContacts,
  type RelinkDeviceContact,
  type RelinkImportedContact,
  type RelinkUpdate,
} from './relink';
import { materializeLegacyFreeformNotes } from '@/lib/database/notes';

import { TABLE_COLUMNS, type BackupRow, type BackupTableName, type EnzunaBackup } from './types';

const DEFAULT_APP_SETTINGS: Array<[string, string]> = [
  ['check_in_interval_months', '3'],
  ['notify_birthdays', '1'],
  ['notify_check_ins', '1'],
  ['notify_anniversaries', '1'],
  ['notification_hour', '8'],
  ['notification_minute', '0'],
];

const INSERT_ORDER: BackupTableName[] = [
  'contacts',
  'person_profiles',
  'notes',
  'related_people',
  'preferences',
  'follow_ups',
  'life_events',
  'app_settings',
  'today_dismissals',
  'contact_lists',
  'contact_list_members',
];

const NUMERIC_DEFAULTS: Partial<Record<BackupTableName, Record<string, number>>> = {
  person_profiles: { check_in_muted: 0 },
  related_people: { sort_order: 0 },
  preferences: { sort_order: 0 },
  follow_ups: {
    reminder_scheduled: 0,
    completed: 0,
    sort_order: 0,
    recurrence_interval: 1,
  },
  life_events: { follow_up_enabled: 0, sort_order: 0 },
  contact_lists: { sort_order: 0 },
};

function sqlValue(
  row: BackupRow,
  column: string,
  table: BackupTableName,
): string | number | null {
  const raw = row[column];
  if (raw === undefined || raw === null) {
    return NUMERIC_DEFAULTS[table]?.[column] ?? null;
  }
  if (typeof raw === 'string' || typeof raw === 'number') return raw;
  if (typeof raw === 'boolean') return raw ? 1 : 0;
  return NUMERIC_DEFAULTS[table]?.[column] ?? null;
}

function insertSql(table: BackupTableName): string {
  const columns = TABLE_COLUMNS[table];
  const placeholders = columns.map(() => '?').join(', ');
  return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders})`;
}

async function insertRows(
  db: SQLite.SQLiteDatabase,
  table: BackupTableName,
  rows: BackupRow[],
): Promise<void> {
  const sql = insertSql(table);
  const columns = TABLE_COLUMNS[table];
  for (const row of rows) {
    const values = columns.map((column) => sqlValue(row, column, table));
    await db.runAsync(sql, ...values);
  }
}

export async function replaceDatabaseFromBackup(backup: EnzunaBackup): Promise<void> {
  if (backup.schemaVersion > SCHEMA_VERSION) {
    throw new Error('This backup was made with a newer version of Enzuna.');
  }

  const db = await getDatabase();

  await runInTransaction(db, async (txn) => {
    await txn.runAsync('DELETE FROM contact_list_members');
    await txn.runAsync('DELETE FROM contact_lists');
    await txn.runAsync('DELETE FROM today_dismissals');
    await txn.runAsync('DELETE FROM app_settings');
    await txn.runAsync('DELETE FROM follow_ups');
    await txn.runAsync('DELETE FROM preferences');
    await txn.runAsync('DELETE FROM related_people');
    await txn.runAsync('DELETE FROM life_events');
    await txn.runAsync('DELETE FROM notes');
    await txn.runAsync('DELETE FROM person_profiles');
    await txn.runAsync('DELETE FROM contacts');

    for (const table of INSERT_ORDER) {
      await insertRows(txn, table, backup.tables[table]);
    }

    await materializeLegacyFreeformNotes(txn);

    for (const [key, value] of DEFAULT_APP_SETTINGS) {
      await txn.runAsync('INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)', key, value);
    }
  });
}

type ContactRelinkRow = {
  id: string;
  device_contact_id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  phones_json: string | null;
  emails_json: string | null;
  photo_uri: string | null;
};

async function loadImportedContactsForRelink(db: SQLite.SQLiteDatabase): Promise<RelinkImportedContact[]> {
  const rows = await db.getAllAsync<ContactRelinkRow>(
    `SELECT id, device_contact_id, display_name, phone, email, phones_json, emails_json, photo_uri
     FROM contacts`,
  );
  return rows.map((row) => ({
    id: row.id,
    deviceContactId: row.device_contact_id,
    displayName: row.display_name,
    phone: row.phone,
    email: row.email,
    phonesJson: row.phones_json,
    emailsJson: row.emails_json,
    photoUri: row.photo_uri,
  }));
}

async function applyRelinkUpdates(
  db: SQLite.SQLiteDatabase,
  updates: RelinkUpdate[],
  importedById: Map<string, RelinkImportedContact>,
): Promise<void> {
  if (updates.length === 0) return;

  const idChanges: RelinkUpdate[] = [];
  const photoBackfills: RelinkUpdate[] = [];
  for (const update of updates) {
    if (update.deviceContactId.startsWith('relink-tmp-')) continue;
    const current = importedById.get(update.contactId);
    if (!current || current.deviceContactId !== update.deviceContactId) {
      idChanges.push(update);
    } else if (!current.photoUri && update.photoUri) {
      photoBackfills.push(update);
    }
  }

  const batches = chunkItems(idChanges, CONTACT_SYNC_BATCH_SIZE);
  for (let batchIndex = 0; batchIndex < batches.length; batchIndex += 1) {
    const batch = batches[batchIndex]!;
    await runInTransaction(db, async (txn) => {
      for (const update of batch) {
        await txn.runAsync(
          `UPDATE contacts
           SET device_contact_id = ?, photo_uri = ?, updated_at = datetime('now')
           WHERE id = ?`,
          `relink-tmp-${update.contactId}`,
          update.photoUri,
          update.contactId,
        );
      }
    });
    if (batchIndex < batches.length - 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }

  for (let batchIndex = 0; batchIndex < batches.length; batchIndex += 1) {
    const batch = batches[batchIndex]!;
    await runInTransaction(db, async (txn) => {
      for (const update of batch) {
        await txn.runAsync(
          `UPDATE contacts
           SET device_contact_id = ?, photo_uri = ?, updated_at = datetime('now')
           WHERE id = ?`,
          update.deviceContactId,
          update.photoUri,
          update.contactId,
        );
      }
    });
    if (batchIndex < batches.length - 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }

  const photoBatches = chunkItems(photoBackfills, CONTACT_SYNC_BATCH_SIZE);
  for (let batchIndex = 0; batchIndex < photoBatches.length; batchIndex += 1) {
    const batch = photoBatches[batchIndex]!;
    await runInTransaction(db, async (txn) => {
      for (const update of batch) {
        await txn.runAsync(
          `UPDATE contacts SET photo_uri = ? WHERE id = ?`,
          update.photoUri,
          update.contactId,
        );
      }
    });
    if (batchIndex < photoBatches.length - 1) {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    }
  }
}

export async function applyContactRelinkFromDeviceData(
  db: SQLite.SQLiteDatabase,
  deviceContacts: RelinkDeviceContact[],
): Promise<number> {
  if (deviceContacts.length === 0) return 0;
  const imported = await loadImportedContactsForRelink(db);
  if (imported.length === 0) return 0;
  const updates = matchImportedContacts(imported, deviceContacts);
  const importedById = new Map(imported.map((row) => [row.id, row]));
  await applyRelinkUpdates(db, updates, importedById);
  return updates.length;
}

export async function relinkContactsToDevice(): Promise<number> {
  try {
    const ContactsModule = await import('expo-contacts');
    const permission = await ContactsModule.getPermissionsAsync();
    if (permission.status !== 'granted') return 0;

    const { data } = await ContactsModule.getContactsAsync({
      fields: [
        ContactsModule.Fields.FirstName,
        ContactsModule.Fields.MiddleName,
        ContactsModule.Fields.LastName,
        ContactsModule.Fields.PhoneNumbers,
        ContactsModule.Fields.Emails,
        ContactsModule.Fields.Image,
      ],
    });

    const deviceContacts: RelinkDeviceContact[] = [];
    for (const contact of data) {
      const target = deviceContactToRelinkTarget(contact);
      if (target) deviceContacts.push(target);
    }

    const db = await getDatabase();
    return applyContactRelinkFromDeviceData(db, deviceContacts);
  } catch (error) {
    console.error(error);
    return 0;
  }
}
