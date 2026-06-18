import * as SQLite from 'expo-sqlite';

import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';

import { MIGRATIONS, SCHEMA_VERSION } from './schema';

const DATABASE_NAME = 'personal-crm.db';

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openAndMigrate();
  }
  return databasePromise;
}

async function openAndMigrate(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await db.execAsync(MIGRATIONS[0]);

  const versionRow = await db.getFirstAsync<{ version: number }>(
    'SELECT version FROM schema_version LIMIT 1',
  );

  let currentVersion = versionRow?.version ?? 1;
  if (!versionRow) {
    await db.runAsync('INSERT INTO schema_version (version) VALUES (?)', currentVersion);
  }

  while (currentVersion < SCHEMA_VERSION) {
    await db.execAsync(MIGRATIONS[currentVersion]);
    currentVersion += 1;
    await db.runAsync('UPDATE schema_version SET version = ?', currentVersion);
  }

  return db;
}

export const CHECK_IN_INTERVAL_OPTIONS = [1, 2, 3, 6, 12] as const;

export type CheckInIntervalMonths = (typeof CHECK_IN_INTERVAL_OPTIONS)[number];

export async function getCheckInIntervalMonths(): Promise<number> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'check_in_interval_months'",
  );
  const parsed = Number(row?.value ?? 3);
  if (!Number.isFinite(parsed) || parsed <= 0) return 3;
  if (CHECK_IN_INTERVAL_OPTIONS.includes(parsed as CheckInIntervalMonths)) {
    return parsed;
  }
  return 3;
}

export async function setCheckInIntervalMonths(months: CheckInIntervalMonths): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE app_settings SET value = ? WHERE key = 'check_in_interval_months'",
    String(months),
  );
  invalidateTodayFeed();
}

export function formatCheckInInterval(months: number): string {
  return months === 1 ? 'Every month' : `Every ${months} months`;
}

export async function verifyDatabaseHealth(): Promise<boolean> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'check_in_interval_months'",
  );
  if (!row?.value) return false;
  const parsed = Number(row.value);
  return Number.isFinite(parsed) && parsed > 0;
}
