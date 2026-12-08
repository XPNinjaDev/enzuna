import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  type BackupCounts,
  type BackupTables,
  type EnzunaBackup,
} from './types';

export function countsFromTables(tables: BackupTables): BackupCounts {
  return {
    contacts: tables.contacts.length,
    profiles: tables.person_profiles.length,
    followUps: tables.follow_ups.length,
    relatedPeople: tables.related_people.length,
    preferences: tables.preferences.length,
    lists: tables.contact_lists.length,
    listMembers: tables.contact_list_members.length,
  };
}

export function emptyBackupTables(): BackupTables {
  return {
    contacts: [],
    person_profiles: [],
    notes: [],
    related_people: [],
    preferences: [],
    follow_ups: [],
    life_events: [],
    app_settings: [],
    today_dismissals: [],
    contact_lists: [],
    contact_list_members: [],
  };
}

export function buildBackup(
  tables: BackupTables,
  meta: {
    appVersion: string;
    schemaVersion: number;
    exportedAt: string;
  },
): EnzunaBackup {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: meta.appVersion,
    schemaVersion: meta.schemaVersion,
    exportedAt: meta.exportedAt,
    counts: countsFromTables(tables),
    tables,
  };
}

export function backupFileName(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `enzuna-backup-${year}-${month}-${day}.json`;
}
