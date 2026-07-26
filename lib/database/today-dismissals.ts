import { getDatabase } from '@/lib/database';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { completeFollowUp } from '@/lib/database/profiles';
import { createId } from '@/lib/utils/id';
import { todayIsoDate } from '@/lib/utils/dates';

export type TodayDismissalKind = 'birthday' | 'anniversary' | 'checkin' | 'followup';

export type TodayDismissedKeys = Record<TodayDismissalKind, Set<string>>;

const EMPTY_DISMISSED: TodayDismissedKeys = {
  birthday: new Set(),
  anniversary: new Set(),
  checkin: new Set(),
  followup: new Set(),
};

export async function recordTodayDismissal(
  kind: TodayDismissalKind,
  itemKey: string,
): Promise<void> {
  const db = await getDatabase();
  const dismissedOn = todayIsoDate();
  await db.runAsync(
    `INSERT OR IGNORE INTO today_dismissals (id, kind, item_key, dismissed_on)
     VALUES (?, ?, ?, ?)`,
    createId(),
    kind,
    itemKey,
    dismissedOn,
  );
}

export async function getDismissedKeysForToday(): Promise<TodayDismissedKeys> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ kind: TodayDismissalKind; item_key: string }>(
    `SELECT kind, item_key FROM today_dismissals WHERE dismissed_on = ?`,
    todayIsoDate(),
  );

  const dismissed: TodayDismissedKeys = {
    birthday: new Set(),
    anniversary: new Set(),
    checkin: new Set(),
    followup: new Set(),
  };

  for (const row of rows) {
    if (row.kind in dismissed) {
      dismissed[row.kind].add(row.item_key);
    }
  }

  return dismissed;
}

export async function dismissTodayBirthday(contactId: string): Promise<void> {
  await recordTodayDismissal('birthday', contactId);
  invalidateTodayFeed();
}

export async function dismissTodayAnniversary(contactId: string): Promise<void> {
  await recordTodayDismissal('anniversary', contactId);
  invalidateTodayFeed();
}

export async function dismissTodayFollowUp(followUpId: string): Promise<void> {
  await completeFollowUp(followUpId);
  // Recurring follow-ups stay active (advanced to their next occurrence), so we
  // also record a dismissal to keep them out of Today for the rest of the day.
  await recordTodayDismissal('followup', followUpId);
  invalidateTodayFeed();
}

export async function clearTodayFollowUpDismissal(followUpId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `DELETE FROM today_dismissals WHERE kind = 'followup' AND item_key = ? AND dismissed_on = ?`,
    followUpId,
    todayIsoDate(),
  );
  invalidateTodayFeed();
}

export { EMPTY_DISMISSED };
