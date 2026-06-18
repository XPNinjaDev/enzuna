import { getDatabase } from '@/lib/database';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { updateFollowUp } from '@/lib/database/profiles';
import { createId } from '@/lib/utils/id';
import { todayIsoDate } from '@/lib/utils/dates';

export type TodayDismissalKind = 'birthday' | 'checkin' | 'followup' | 'life_event';

export type TodayDismissedKeys = Record<TodayDismissalKind, Set<string>>;

const EMPTY_DISMISSED: TodayDismissedKeys = {
  birthday: new Set(),
  checkin: new Set(),
  followup: new Set(),
  life_event: new Set(),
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
    checkin: new Set(),
    followup: new Set(),
    life_event: new Set(),
  };

  for (const row of rows) {
    dismissed[row.kind].add(row.item_key);
  }

  return dismissed;
}

export async function dismissTodayBirthday(contactId: string): Promise<void> {
  await recordTodayDismissal('birthday', contactId);
  invalidateTodayFeed();
}

export async function dismissTodayCheckIn(contactId: string): Promise<void> {
  await recordTodayDismissal('checkin', contactId);
  invalidateTodayFeed();
}

export async function dismissTodayFollowUp(followUpId: string): Promise<void> {
  await updateFollowUp(followUpId, { completed: true });
  await recordTodayDismissal('followup', followUpId);
  invalidateTodayFeed();
}

export async function dismissTodayLifeEvent(lifeEventId: string): Promise<void> {
  await recordTodayDismissal('life_event', lifeEventId);
  invalidateTodayFeed();
}

export { EMPTY_DISMISSED };
