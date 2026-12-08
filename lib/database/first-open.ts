import { getDatabase } from '@/lib/database';

export const FIRST_OPEN_AT_KEY = 'first_open_at';

export async function getFirstOpenAtIso(): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    FIRST_OPEN_AT_KEY,
  );
  return row?.value ?? null;
}

/** Records the install moment once, used for return-notification day offsets. */
export async function ensureFirstOpenAt(now = new Date()): Promise<string> {
  const existing = await getFirstOpenAtIso();
  if (existing) return existing;

  const iso = now.toISOString();
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)',
    FIRST_OPEN_AT_KEY,
    iso,
  );
  return iso;
}