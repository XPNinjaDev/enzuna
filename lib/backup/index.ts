import Constants from 'expo-constants';

import { trackBackupExported, trackBackupImported } from '@/lib/analytics/events';
import { getDatabase } from '@/lib/database';
import { SCHEMA_VERSION } from '@/lib/database/schema';
import { rescheduleAllNotifications } from '@/lib/notifications';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';

import { pickBackupFile, readBackupFile, shareBackupFile, writeBackupFile } from './files';
import { relinkContactsToDevice, replaceDatabaseFromBackup } from './restore';
import { BACKUP_TABLES, type BackupCounts, type BackupParseResult, type EnzunaBackup } from './types';
import { buildBackup, emptyBackupTables } from './serialize';
import { parseAndValidateBackup } from './validate';

export type RestoreSummary = {
  counts: BackupCounts;
  relinkedCount: number;
};

export async function createBackup(): Promise<EnzunaBackup> {
  const db = await getDatabase();
  const tables = emptyBackupTables();

  for (const table of BACKUP_TABLES) {
    tables[table] = await db.getAllAsync(`SELECT * FROM ${table}`);
  }

  return buildBackup(tables, {
    appVersion: Constants.expoConfig?.version ?? 'unknown',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
  });
}

export async function exportNotebook(): Promise<BackupCounts> {
  const backup = await createBackup();
  const uri = await writeBackupFile(backup);
  await shareBackupFile(uri);
  trackBackupExported(backup.counts.contacts);
  return backup.counts;
}

export async function pickAndParseBackup(): Promise<
  { canceled: true } | ({ canceled: false } & BackupParseResult)
> {
  const uri = await pickBackupFile();
  if (!uri) return { canceled: true };

  const raw = await readBackupFile(uri);
  const parsed = parseAndValidateBackup(raw);
  if (!parsed.ok) return { canceled: false, ...parsed };
  return { canceled: false, ok: true, backup: parsed.backup };
}

export async function restoreNotebook(backup: EnzunaBackup): Promise<RestoreSummary> {
  await replaceDatabaseFromBackup(backup);
  const relinkedCount = await relinkContactsToDevice();
  invalidateTodayFeed();
  await rescheduleAllNotifications();
  trackBackupImported(backup.counts.contacts);
  return { counts: backup.counts, relinkedCount };
}

export { parseAndValidateBackup } from './validate';
export { buildBackup, backupFileName, emptyBackupTables } from './serialize';
export { staleDeviceContactIdsToPrune } from './prune';
export { matchImportedContacts, deviceContactToRelinkTarget } from './relink';
export { applyContactRelinkFromDeviceData } from './restore';
export type { EnzunaBackup, BackupCounts, BackupParseResult } from './types';
