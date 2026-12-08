import { ensureFirstOpenAt } from '@/lib/database/first-open';
import { getDatabase, getCheckInIntervalMonths, getNotificationTime } from '@/lib/database';
import { hasMeaningfulRelationshipDetails } from '@/lib/database/today';
import { getWalkthroughState } from '@/lib/storage';
import {
  classifyReturnNotebookState,
  type ReturnNotebookState,
} from '@/lib/notifications/return-state';
import { daysUntilSoonestReminder, parseFirstOpenAt } from '@/lib/notifications/return-horizon';
import {
  returnScheduleItems,
  type ReturnScheduleItem,
} from '@/lib/notifications/return-schedule';

export type ReturnSchedulingPlan = {
  state: ReturnNotebookState;
  firstOpenAt: Date;
  items: ReturnScheduleItem[];
};

async function loadFarContact(): Promise<{ contactId: string; contactName: string } | null> {
  const walkthrough = await getWalkthroughState();
  if (walkthrough.contactId) {
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ id: string; display_name: string }>(
      'SELECT id, display_name FROM contacts WHERE id = ?',
      walkthrough.contactId,
    );
    if (row) {
      return { contactId: row.id, contactName: row.display_name };
    }
  }

  const db = await getDatabase();
  const row = await db.getFirstAsync<{ contact_id: string; display_name: string }>(
    `SELECT p.contact_id, c.display_name
     FROM person_profiles p
     JOIN contacts c ON c.id = p.contact_id
     WHERE p.last_met_date IS NOT NULL
        OR EXISTS (
          SELECT 1 FROM notes n
          WHERE n.profile_id = p.id
            AND length(trim(n.body)) > 0
        )
     ORDER BY p.updated_at DESC
     LIMIT 1`,
  );
  if (!row) return null;
  return { contactId: row.contact_id, contactName: row.display_name };
}

export async function buildReturnSchedulingPlan(now = new Date()): Promise<ReturnSchedulingPlan | null> {
  const firstOpenIso = await ensureFirstOpenAt(now);
  const firstOpenAt = parseFirstOpenAt(firstOpenIso);
  if (!firstOpenAt) return null;

  const hasMeaningful = await hasMeaningfulRelationshipDetails();
  const db = await getDatabase();
  const checkInMonths = await getCheckInIntervalMonths();
  const { hour, minute } = await getNotificationTime();

  const followUps = await db.getAllAsync<{ due_date: string }>(
    `SELECT f.due_date
     FROM follow_ups f
     WHERE f.completed = 0 AND f.due_date IS NOT NULL`,
  );

  const birthdays = await db.getAllAsync<{ birthday_day: number; birthday_month: number }>(
    `SELECT c.birthday_day, c.birthday_month
     FROM contacts c
     WHERE c.birthday_day IS NOT NULL AND c.birthday_month IS NOT NULL`,
  );

  const checkInProfiles = await db.getAllAsync<{
    last_met_date: string | null;
    last_contacted_date: string | null;
    check_in_snoozed_until: string | null;
    check_in_muted: number;
    created_at: string;
  }>(
    `SELECT last_met_date, last_contacted_date, check_in_snoozed_until, check_in_muted, created_at
     FROM person_profiles`,
  );

  const daysUntilSoonest = daysUntilSoonestReminder(
    followUps,
    birthdays,
    checkInProfiles,
    checkInMonths,
    hour,
    minute,
    now,
  );

  const state = classifyReturnNotebookState(hasMeaningful, daysUntilSoonest);
  const farContact = state === 'far' ? await loadFarContact() : null;
  const items = returnScheduleItems(firstOpenAt, state, now, farContact);

  return { state, firstOpenAt, items };
}