import { getDatabase } from '@/lib/database';

/**
 * Counts local meaningful notebook actions (notes, completed follow-ups, and
 * customized profiles) to ensure micro-prompts only appear after real use.
 * This count stays on-device and is never uploaded.
 */
export async function getLocalEngagementCount(): Promise<number> {
  const db = await getDatabase();
  const [notesRow, completedRow, profilesRow] = await Promise.all([
    db.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM notes'),
    db.getFirstAsync<{ count: number }>(
      'SELECT COUNT(*) AS count FROM follow_ups WHERE completed = 1',
    ),
    db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM person_profiles
       WHERE COALESCE(TRIM(how_we_met), '') != ''
          OR COALESCE(TRIM(last_met_date), '') != ''
          OR COALESCE(TRIM(freeform_notes), '') != ''
          OR COALESCE(TRIM(profession), '') != ''`,
    ),
  ]);

  return (notesRow?.count ?? 0) + (completedRow?.count ?? 0) + (profilesRow?.count ?? 0);
}
