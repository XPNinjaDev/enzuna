import type * as SQLite from 'expo-sqlite';

import { getDatabase } from '@/lib/database';
import { clampNotedOn, notedOnFromTimestamp } from '@/lib/notes/format';
import { createId } from '@/lib/utils/id';
import { todayIsoDate } from '@/lib/utils/dates';

export type PersonNote = {
  id: string;
  profileId: string;
  body: string;
  notedOn: string;
  createdAt: string;
  updatedAt: string;
};

type DbNote = {
  id: string;
  profile_id: string;
  body: string;
  noted_on: string;
  created_at: string;
  updated_at: string;
};

function mapNote(row: DbNote): PersonNote {
  return {
    id: row.id,
    profileId: row.profile_id,
    body: row.body,
    notedOn: row.noted_on,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function markProfileUpdated(profileId: string) {
  const { touchProfile } = await import('@/lib/database/profiles');
  await touchProfile(profileId);
}

export async function listNotes(profileId: string): Promise<PersonNote[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<DbNote>(
    `SELECT * FROM notes
     WHERE profile_id = ?
     ORDER BY noted_on DESC, created_at DESC`,
    profileId,
  );
  return rows.map(mapNote);
}

export async function createNote(profileId: string, body: string, notedOn: string): Promise<string> {
  const trimmed = body.trim();
  if (!trimmed) throw new Error('Note is empty');
  const db = await getDatabase();
  const id = createId();
  await db.runAsync(
    `INSERT INTO notes (id, profile_id, body, noted_on) VALUES (?, ?, ?, ?)`,
    id,
    profileId,
    trimmed,
    clampNotedOn(notedOn),
  );
  await markProfileUpdated(profileId);
  return id;
}

export async function updateNote(id: string, body: string, notedOn: string): Promise<void> {
  const trimmed = body.trim();
  if (!trimmed) return;
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>(
    'SELECT profile_id FROM notes WHERE id = ?',
    id,
  );
  if (!row) return;
  await db.runAsync(
    `UPDATE notes
     SET body = ?, noted_on = ?, updated_at = datetime('now')
     WHERE id = ?`,
    trimmed,
    clampNotedOn(notedOn),
    id,
  );
  await markProfileUpdated(row.profile_id);
}

export async function deleteNote(id: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>(
    'SELECT profile_id FROM notes WHERE id = ?',
    id,
  );
  await db.runAsync('DELETE FROM notes WHERE id = ?', id);
  if (row) await markProfileUpdated(row.profile_id);
}

type LegacyProfile = {
  id: string;
  freeform_notes: string | null;
  updated_at: string | null;
};

/** Old backups store one blob on the profile. Copy it once when that profile has no note rows. */
export async function materializeLegacyFreeformNotes(db: SQLite.SQLiteDatabase): Promise<void> {
  const today = todayIsoDate();
  const rows = await db.getAllAsync<LegacyProfile>(
    `SELECT p.id, p.freeform_notes, p.updated_at
     FROM person_profiles p
     WHERE length(trim(COALESCE(p.freeform_notes, ''))) > 0
       AND NOT EXISTS (SELECT 1 FROM notes n WHERE n.profile_id = p.id)`,
  );
  for (const row of rows) {
    const body = row.freeform_notes?.trim() ?? '';
    if (!body) continue;
    const stamp = row.updated_at ?? today;
    await db.runAsync(
      `INSERT INTO notes (id, profile_id, body, noted_on, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      createId(),
      row.id,
      body,
      notedOnFromTimestamp(stamp, today),
      stamp,
      stamp,
    );
    await db.runAsync('UPDATE person_profiles SET freeform_notes = NULL WHERE id = ?', row.id);
  }
}
