import {
  atPreferredTime,
  isoToDate,
  nextCheckInDate,
  parseStoredDate,
} from '@/lib/utils/dates';
import {
  calendarDaysFromTodayTo,
  soonestDaysWithinWindow,
  SOON_WINDOW_DAYS,
} from '@/lib/notifications/return-state';

export function nextBirthdayOccurrence(birthdayDay: number, birthdayMonth: number, from = new Date()): Date {
  let year = from.getFullYear();
  let candidate = new Date(year, birthdayMonth - 1, birthdayDay, 12, 0, 0, 0);
  const startOfToday = new Date(from);
  startOfToday.setHours(0, 0, 0, 0);
  if (candidate < startOfToday) {
    year += 1;
    candidate = new Date(year, birthdayMonth - 1, birthdayDay, 12, 0, 0, 0);
  }
  return candidate;
}

export function daysUntilNextBirthday(
  birthdayDay: number,
  birthdayMonth: number,
  from = new Date(),
): number {
  return calendarDaysFromTodayTo(nextBirthdayOccurrence(birthdayDay, birthdayMonth, from), from);
}

type FollowUpRow = { due_date: string };
type BirthdayRow = { birthday_day: number; birthday_month: number };
type CheckInRow = {
  last_met_date: string | null;
  last_contacted_date: string | null;
  check_in_snoozed_until: string | null;
  check_in_muted: number;
  created_at: string;
};

export function daysUntilSoonestReminder(
  followUps: FollowUpRow[],
  birthdays: BirthdayRow[],
  checkInProfiles: CheckInRow[],
  checkInMonths: number,
  reminderHour: number,
  reminderMinute: number,
  now = new Date(),
): number | null {
  const followUpDays = followUps
    .map((row) => {
      const due = parseStoredDate(row.due_date);
      if (!due) return null;
      const trigger = atPreferredTime(due, reminderHour, reminderMinute);
      if (trigger.getTime() <= now.getTime()) return 0;
      return calendarDaysFromTodayTo(trigger, now);
    });

  const birthdayDays = birthdays.map((row) =>
    daysUntilNextBirthday(row.birthday_day, row.birthday_month, now),
  );

  const checkInDays = checkInProfiles
    .filter((row) => row.check_in_muted !== 1)
    .map((row) => {
      const trigger = nextCheckInDate(
        row.last_met_date,
        row.created_at,
        checkInMonths,
        reminderHour,
        reminderMinute,
        {
          lastContactedDate: row.last_contacted_date,
          snoozedUntil: row.check_in_snoozed_until,
        },
      );
      if (trigger.getTime() <= now.getTime()) return 0;
      return calendarDaysFromTodayTo(trigger, now);
    });

  const soonest = soonestDaysWithinWindow([...followUpDays, ...birthdayDays, ...checkInDays]);
  if (soonest === null || soonest > SOON_WINDOW_DAYS) {
    return null;
  }
  return soonest;
}

export function parseFirstOpenAt(value: string | null | undefined): Date | null {
  if (!value?.trim()) return null;
  const iso = isoToDate(value.slice(0, 10));
  if (iso) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
    return iso;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}