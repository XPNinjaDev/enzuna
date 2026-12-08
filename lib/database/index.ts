import * as SQLite from 'expo-sqlite';

import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';

import { MIGRATIONS, SCHEMA_VERSION } from './schema';

const DATABASE_NAME = 'personal-crm.db';

let databaseChain: Promise<void> = Promise.resolve();

/**
 * One queue on the primary connection. Writes use withTransactionAsync here,
 * and People reads wait behind the current batch instead of a second connection.
 * A second connection's exclusive lock made People fail with "database is locked".
 */
export function enqueueDatabase<T>(task: () => Promise<T>): Promise<T> {
  const run = databaseChain.then(task);
  databaseChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function runInTransaction(
  db: SQLite.SQLiteDatabase,
  task: (txn: SQLite.SQLiteDatabase) => Promise<void>,
): Promise<void> {
  return enqueueDatabase(async () => {
    await db.withTransactionAsync(() => task(db));
  });
}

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

const DEFAULT_NOTIFICATION_HOUR = 8;
const DEFAULT_NOTIFICATION_MINUTE = 0;

export type NotificationTime = {
  hour: number;
  minute: number;
};

function parseNotificationHour(value: string | undefined): number {
  const parsed = Number(value ?? DEFAULT_NOTIFICATION_HOUR);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 23) {
    return DEFAULT_NOTIFICATION_HOUR;
  }
  return parsed;
}

function parseNotificationMinute(value: string | undefined): number {
  const parsed = Number(value ?? DEFAULT_NOTIFICATION_MINUTE);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 59) {
    return DEFAULT_NOTIFICATION_MINUTE;
  }
  return parsed;
}

export async function getNotificationTime(): Promise<NotificationTime> {
  const db = await getDatabase();
  const [hourRow, minuteRow] = await Promise.all([
    db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'notification_hour'",
    ),
    db.getFirstAsync<{ value: string }>(
      "SELECT value FROM app_settings WHERE key = 'notification_minute'",
    ),
  ]);
  return {
    hour: parseNotificationHour(hourRow?.value),
    minute: parseNotificationMinute(minuteRow?.value),
  };
}

export async function setNotificationTime(hour: number, minute: number): Promise<void> {
  const safeHour = parseNotificationHour(String(hour));
  const safeMinute = parseNotificationMinute(String(minute));
  const db = await getDatabase();
  await db.runAsync("UPDATE app_settings SET value = ? WHERE key = 'notification_hour'", String(safeHour));
  await db.runAsync(
    "UPDATE app_settings SET value = ? WHERE key = 'notification_minute'",
    String(safeMinute),
  );
}

export function formatNotificationTime(hour: number, minute: number): string {
  const safeHour = parseNotificationHour(String(hour));
  const safeMinute = parseNotificationMinute(String(minute));
  return `${String(safeHour).padStart(2, '0')}:${String(safeMinute).padStart(2, '0')}`;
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
