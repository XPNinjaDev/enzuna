import { getDatabase, getCheckInIntervalMonths } from '@/lib/database';
import { getDismissedKeysForToday } from '@/lib/database/today-dismissals';
import { monthsSince } from '@/lib/utils/dates';

export type TodayBirthday = {
  contactId: string;
  displayName: string;
  birthdayDay: number;
  birthdayMonth: number;
  birthdayYear: number | null;
};

export type TodayFollowUp = {
  id: string;
  kind: 'followup' | 'life_event';
  contactId: string;
  displayName: string;
  label: string;
  dueDate: string | null;
};

export type TodayCheckIn = {
  contactId: string;
  displayName: string;
  lastMetDate: string | null;
  monthsSince: number | null;
};

export type TodayFeed = {
  birthdays: TodayBirthday[];
  followUps: TodayFollowUp[];
  checkIns: TodayCheckIn[];
};

export async function getTodayFeed(): Promise<TodayFeed> {
  const db = await getDatabase();
  const now = new Date();
  const todayDay = now.getDate();
  const todayMonth = now.getMonth() + 1;
  const checkInMonths = await getCheckInIntervalMonths();

  const weekAhead = new Date(now);
  weekAhead.setDate(weekAhead.getDate() + 7);
  const weekAheadIso = `${weekAhead.getFullYear()}-${String(weekAhead.getMonth() + 1).padStart(2, '0')}-${String(weekAhead.getDate()).padStart(2, '0')}`;

  const [birthdayRows, followUpRows, lifeEventRows, profileRows] = await Promise.all([
    db.getAllAsync<{
      contact_id: string;
      display_name: string;
      birthday_day: number;
      birthday_month: number;
      birthday_year: number | null;
    }>(
      `SELECT c.id as contact_id, c.display_name,
              COALESCE(p.birthday_day, c.birthday_day) as birthday_day,
              COALESCE(p.birthday_month, c.birthday_month) as birthday_month,
              COALESCE(p.birthday_year, c.birthday_year) as birthday_year
       FROM contacts c
       LEFT JOIN person_profiles p ON p.contact_id = c.id
       WHERE COALESCE(p.birthday_day, c.birthday_day) = ?
         AND COALESCE(p.birthday_month, c.birthday_month) = ?
       ORDER BY c.display_name COLLATE NOCASE ASC`,
      todayDay,
      todayMonth,
    ),
    db.getAllAsync<{
      id: string;
      description: string;
      due_date: string;
      contact_id: string;
      display_name: string;
    }>(
      `SELECT f.id, f.description, f.due_date, p.contact_id, c.display_name
       FROM follow_ups f
       JOIN person_profiles p ON p.id = f.profile_id
       JOIN contacts c ON c.id = p.contact_id
       WHERE f.completed = 0
         AND f.due_date IS NOT NULL
         AND f.due_date <= ?
       ORDER BY f.due_date ASC`,
      weekAheadIso,
    ),
    db.getAllAsync<{
      id: string;
      title: string;
      follow_up_date: string | null;
      updated_at: string;
      contact_id: string;
      display_name: string;
    }>(
      `SELECT le.id, le.title, le.follow_up_date, le.updated_at, p.contact_id, c.display_name
       FROM life_events le
       JOIN person_profiles p ON p.id = le.profile_id
       JOIN contacts c ON c.id = p.contact_id
       WHERE le.follow_up_enabled = 1
         AND (
           (le.follow_up_date IS NOT NULL AND le.follow_up_date <= ?)
           OR (le.follow_up_date IS NULL AND date(le.updated_at, '+7 days') <= date('now'))
         )
       ORDER BY COALESCE(le.follow_up_date, date(le.updated_at, '+7 days')) ASC`,
      weekAheadIso,
    ),
    db.getAllAsync<{
      contact_id: string;
      display_name: string;
      last_met_date: string | null;
      created_at: string;
    }>(
      `SELECT p.contact_id, c.display_name, p.last_met_date, p.created_at
       FROM person_profiles p
       JOIN contacts c ON c.id = p.contact_id
       ORDER BY c.display_name COLLATE NOCASE ASC`,
    ),
  ]);

  const birthdays: TodayBirthday[] = birthdayRows.map((row) => ({
    contactId: row.contact_id,
    displayName: row.display_name,
    birthdayDay: row.birthday_day,
    birthdayMonth: row.birthday_month,
    birthdayYear: row.birthday_year,
  }));

  const followUps: TodayFollowUp[] = [
    ...followUpRows.map((row) => ({
      id: row.id,
      kind: 'followup' as const,
      contactId: row.contact_id,
      displayName: row.display_name,
      label: row.description.trim() || 'Follow-up',
      dueDate: row.due_date,
    })),
    ...lifeEventRows.map((row) => ({
      id: row.id,
      kind: 'life_event' as const,
      contactId: row.contact_id,
      displayName: row.display_name,
      label: row.title.trim() || 'Life event follow-up',
      dueDate: row.follow_up_date,
    })),
  ].sort((a, b) => {
    const aKey = a.dueDate ?? '9999';
    const bKey = b.dueDate ?? '9999';
    return aKey.localeCompare(bKey);
  });

  const birthdayIds = new Set(birthdays.map((b) => b.contactId));
  const followUpIds = new Set(followUps.map((f) => f.contactId));

  const dismissed = await getDismissedKeysForToday();

  const visibleBirthdays = birthdays.filter(
    (item) => !dismissed.birthday.has(item.contactId),
  );

  const visibleFollowUps = followUps.filter((item) => {
    const dismissalKind = item.kind === 'followup' ? 'followup' : 'life_event';
    return !dismissed[dismissalKind].has(item.id);
  });

  const visibleBirthdayIds = new Set(visibleBirthdays.map((b) => b.contactId));
  const visibleFollowUpIds = new Set(visibleFollowUps.map((f) => f.contactId));

  const checkIns: TodayCheckIn[] = profileRows
    .filter((row) => {
      if (visibleBirthdayIds.has(row.contact_id)) return false;
      const months = monthsSince(row.last_met_date);
      return months !== null && months >= checkInMonths;
    })
    .filter((row) => !visibleFollowUpIds.has(row.contact_id))
    .filter((row) => !dismissed.checkin.has(row.contact_id))
    .map((row) => ({
      contactId: row.contact_id,
      displayName: row.display_name,
      lastMetDate: row.last_met_date,
      monthsSince: monthsSince(row.last_met_date),
    }));

  return { birthdays: visibleBirthdays, followUps: visibleFollowUps, checkIns };
}
