import { getDatabase } from '@/lib/database';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { completeFollowUp, reopenFollowUp, updateFollowUp } from '@/lib/database/profiles';
import { createId } from '@/lib/utils/id';
import { addDaysToIso, todayIsoDate } from '@/lib/utils/dates';

export type TodayDismissalKind =
  | 'birthday'
  | 'anniversary'
  | 'checkin'
  | 'followup'
  | 'followup_done';

export type TodayDismissedKeys = Record<TodayDismissalKind, Set<string>>;

const EMPTY_DISMISSED: TodayDismissedKeys = {
  birthday: new Set(),
  anniversary: new Set(),
  checkin: new Set(),
  followup: new Set(),
  followup_done: new Set(),
};

export function isFollowUpHiddenFromToday(
  followUpId: string,
  dismissed: TodayDismissedKeys,
): boolean {
  return dismissed.followup.has(followUpId) || dismissed.followup_done.has(followUpId);
}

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
    followup_done: new Set(),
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

export async function completeTodayFollowUp(followUpId: string): Promise<void> {
  await completeFollowUp(followUpId);
  await recordTodayDismissal('followup_done', followUpId);
  invalidateTodayFeed();
}

/** @deprecated Use completeTodayFollowUp */
export async function dismissTodayFollowUp(followUpId: string): Promise<void> {
  await completeTodayFollowUp(followUpId);
}

export async function hideTodayFollowUp(followUpId: string): Promise<void> {
  await recordTodayDismissal('followup', followUpId);
  invalidateTodayFeed();
}

export async function snoozeFollowUp(followUpId: string, days: number): Promise<void> {
  const newDueDate = addDaysToIso(todayIsoDate(), days);
  await updateFollowUp(followUpId, { dueDate: newDueDate });
  invalidateTodayFeed();
}

export async function clearTodayFollowUpDismissal(followUpId: string): Promise<void> {
  const db = await getDatabase();
  const dismissedOn = todayIsoDate();
  await db.runAsync(
    `DELETE FROM today_dismissals
     WHERE kind IN ('followup', 'followup_done') AND item_key = ? AND dismissed_on = ?`,
    followUpId,
    dismissedOn,
  );
  invalidateTodayFeed();
}

export async function reopenTodayFollowUp(followUpId: string): Promise<void> {
  await reopenFollowUp(followUpId);
  await clearTodayFollowUpDismissal(followUpId);
}

export { EMPTY_DISMISSED };
