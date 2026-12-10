const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const MONTH_OPTIONS = MONTH_NAMES.map((label, index) => ({
  value: index + 1,
  label,
}));

export function monthName(month: number | null | undefined): string {
  if (!month || month < 1 || month > 12) return '';
  return MONTH_NAMES[month - 1];
}

export function monthShort(month: number | null | undefined): string {
  if (!month || month < 1 || month > 12) return '';
  return MONTH_SHORT[month - 1];
}

export function formatBirthdayHeader(
  day: number | null | undefined,
  month: number | null | undefined,
  year: number | null | undefined,
): string | null {
  if (!month || !day) return null;
  const label = `${monthShort(month)} ${day}`;
  return year ? `${label}, ${year}` : label;
}

/** Header inside the birthday wheel picker, e.g. "2 Nov 1969". */
export function formatBirthdayWheelHeader(
  day: number,
  month: number,
  year: number | null,
  includeYear: boolean,
): string {
  const base = `${day} ${monthShort(month)}`;
  return includeYear && year ? `${base} ${year}` : base;
}

export function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

export function birthdayToDate(day: number, month: number, year: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function partsFromDate(date: Date): { day: number; month: number; year: number } {
  return {
    day: date.getDate(),
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  };
}

export function formatBirthdayMeta(
  day: number | null | undefined,
  month: number | null | undefined,
  year: number | null | undefined,
): string {
  const parts: string[] = [];
  const bday = formatBirthdayHeader(day, month, year);
  if (bday) parts.push(`Birthday ${bday}`);
  return parts.join(' · ');
}

export function ageFromBirthYear(year: number | null | undefined): number | null {
  if (!year) return null;
  return new Date().getFullYear() - year;
}

export function yearsSinceIsoDate(isoDate: string | null | undefined): number | null {
  const date = isoDate ? isoToDate(isoDate) : null;
  if (!date) return null;
  return new Date().getFullYear() - date.getFullYear();
}

export function formatAnniversaryHeader(isoDate: string | null | undefined): string | null {
  const date = isoDate ? isoToDate(isoDate) : null;
  if (!date) return null;
  return formatBirthdayHeader(date.getDate(), date.getMonth() + 1, date.getFullYear());
}

export function formatLastMet(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return null;

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
  return `${Math.floor(diffDays / 365)} years ago`;
}

/** Latest touch date from last met / last contacted; null when neither is set. */
export function lastTouchIsoDate(
  lastMetDate: string | null,
  lastContactedDate: string | null,
): string | null {
  const met = lastMetDate ? (isoToDate(lastMetDate) ?? parseStoredDate(lastMetDate)) : null;
  const contacted = lastContactedDate
    ? (isoToDate(lastContactedDate) ?? parseStoredDate(lastContactedDate))
    : null;

  if (!met && !contacted) return null;

  const latest = [met, contacted]
    .filter((date): date is Date => date != null)
    .reduce((a, b) => (a > b ? a : b));
  return dateToIso(latest);
}

export function formatLastInTouch(
  lastMetDate: string | null,
  lastContactedDate: string | null,
): string | null {
  const iso = lastTouchIsoDate(lastMetDate, lastContactedDate);
  return iso ? formatLastMet(iso) : null;
}

export function monthsSince(isoDate: string | null | undefined): number | null {
  const date = isoDate ? isoToDate(isoDate) : null;
  if (!date) return null;
  const now = new Date();
  let months =
    (now.getFullYear() - date.getFullYear()) * 12 + (now.getMonth() - date.getMonth());
  if (now.getDate() < date.getDate()) months -= 1;
  return months;
}

export function checkInReferenceDate(
  lastMetDate: string | null,
  lastContactedDate: string | null,
  createdAt: string,
): Date | null {
  const met = lastMetDate ? (isoToDate(lastMetDate) ?? parseStoredDate(lastMetDate)) : null;
  const contacted = lastContactedDate
    ? (isoToDate(lastContactedDate) ?? parseStoredDate(lastContactedDate))
    : null;

  if (met || contacted) {
    const touchDates = [met, contacted].filter((date): date is Date => date != null);
    return touchDates.reduce((latest, date) => (date > latest ? date : latest));
  }

  return isoToDate(createdAt) ?? parseStoredDate(createdAt);
}

export function checkInBaseDate(
  lastMetDate: string | null,
  createdAt: string,
  lastContactedDate: string | null = null,
): Date | null {
  return checkInReferenceDate(lastMetDate, lastContactedDate, createdAt);
}

export function isCheckInDue(
  lastMetDate: string | null,
  createdAt: string,
  intervalMonths: number,
  now = new Date(),
  lastContactedDate: string | null = null,
): boolean {
  const base = checkInReferenceDate(lastMetDate, lastContactedDate, createdAt);
  if (!base) return false;

  const due = new Date(base);
  due.setMonth(due.getMonth() + intervalMonths);
  due.setHours(0, 0, 0, 0);

  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  return due <= today;
}

export function addMonthsToIso(isoDate: string, intervalMonths: number): string {
  const date = isoToDate(isoDate) ?? new Date();
  const next = new Date(date);
  next.setMonth(next.getMonth() + intervalMonths);
  return dateToIso(next);
}

export function snoozeUntilFromToday(intervalMonths: number, from = new Date()): string {
  return addMonthsToIso(dateToIso(from), intervalMonths);
}

export function isCheckInSnoozed(
  snoozedUntil: string | null | undefined,
  today = todayIsoDate(),
): boolean {
  if (!snoozedUntil) return false;
  return snoozedUntil > today;
}

export function isToday(isoDate: string | null | undefined): boolean {
  if (!isoDate) return false;
  const date = new Date(isoDate);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDueDate(input: string): Date | null {
  const match = input.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day, 9, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function parseDisplayDate(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const date = parseDueDate(trimmed);
  if (!date) return null;
  return dateToIso(date);
}

export function isoToDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function dateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(iso: string, days: number): string {
  const date = isoToDate(iso);
  if (!date) return iso;
  date.setDate(date.getDate() + days);
  return dateToIso(date);
}

export function formatPickerDate(iso: string | null | undefined): string {
  const date = isoToDate(iso);
  if (!date) return '';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Used when year is unknown, keeping the date picker usable without showing a fake year. */
export const BIRTHDAY_PICKER_FALLBACK_YEAR = 2000;

export function birthdayToIso(
  day: number | null | undefined,
  month: number | null | undefined,
  year: number | null | undefined,
): string | null {
  if (!day || !month) return null;
  const y = year ?? BIRTHDAY_PICKER_FALLBACK_YEAR;
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function birthdayPartsFromIso(
  iso: string | null,
): { day: number; month: number; year: number } | null {
  const date = isoToDate(iso);
  if (!date) return null;
  return {
    day: date.getDate(),
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  };
}

export function parseStoredDate(input: string | null | undefined): Date | null {
  if (!input?.trim()) return null;
  const iso = isoToDate(input);
  if (iso) return iso;
  return parseDueDate(input);
}

export function atPreferredTime(date: Date, hour: number, minute: number): Date {
  const next = new Date(date);
  next.setHours(hour, minute, 0, 0);
  return next;
}

export function nextPreferredTime(from = new Date(), hour: number, minute: number): Date {
  const today = atPreferredTime(from, hour, minute);
  if (today > from) return today;
  const tomorrow = new Date(from);
  tomorrow.setDate(tomorrow.getDate() + 1);
  return atPreferredTime(tomorrow, hour, minute);
}

export function nextCheckInDate(
  lastMetDate: string | null,
  createdAt: string,
  intervalMonths: number,
  hour: number,
  minute: number,
  options?: {
    lastContactedDate?: string | null;
    snoozedUntil?: string | null;
  },
): Date {
  const lastContactedDate = options?.lastContactedDate ?? null;
  const snoozedUntil = options?.snoozedUntil ?? null;

  if (snoozedUntil && isCheckInSnoozed(snoozedUntil)) {
    const snoozeDate = isoToDate(snoozedUntil);
    if (snoozeDate) {
      return atPreferredTime(snoozeDate, hour, minute);
    }
  }

  const base =
    checkInReferenceDate(lastMetDate, lastContactedDate, createdAt) ?? new Date();
  const due = new Date(base);
  due.setMonth(due.getMonth() + intervalMonths);
  due.setHours(hour, minute, 0, 0);
  return due > new Date() ? due : nextPreferredTime(new Date(), hour, minute);
}


export function isBirthdayToday(
  day: number | null | undefined,
  month: number | null | undefined,
): boolean {
  if (!day || !month) return false;
  const now = new Date();
  return now.getDate() === day && now.getMonth() + 1 === month;
}

export function formatFollowUpCompleted(completedAt: string | null | undefined): string {
  if (!completedAt) return 'Done';
  if (completedAt === todayIsoDate()) return 'Done today';

  const date = isoToDate(completedAt);
  if (!date) return 'Done';

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  const diffDays = Math.round((startOfToday.getTime() - date.getTime()) / 86_400_000);
  if (diffDays === 1) return 'Done yesterday';

  const now = new Date();
  const day = date.getDate();
  const month = monthShort(date.getMonth() + 1);
  if (date.getFullYear() === now.getFullYear()) {
    return `Done ${day} ${month}`;
  }
  return `Done ${day} ${month} ${date.getFullYear()}`;
}

/** Profile past follow-ups: date-only subtitle, except "Done today" for same-day completions. */
export function formatProfileFollowUpCompletedDate(
  completedAt: string | null | undefined,
  today = todayIsoDate(),
): string | null {
  if (!completedAt) return null;
  if (completedAt === today) return 'Done today';

  const date = isoToDate(completedAt);
  if (!date) return null;

  const reference = isoToDate(today);
  if (!reference) return null;

  const day = date.getDate();
  const month = monthShort(date.getMonth() + 1);
  if (date.getFullYear() === reference.getFullYear()) {
    return `${day} ${month}`;
  }
  return `${day} ${month} ${date.getFullYear()}`;
}

export function formatFollowUpDue(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Follow up soon';
  if (isToday(isoDate)) return 'Due today';

  const date = isoToDate(isoDate);
  if (!date) return 'Due soon';

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  date.setHours(0, 0, 0, 0);

  const diffDays = Math.round((date.getTime() - startOfToday.getTime()) / 86_400_000);
  if (diffDays < 0) {
    const overdue = Math.abs(diffDays);
    return overdue === 1 ? '1 day overdue' : `${overdue} days overdue`;
  }
  if (diffDays === 1) return 'Due tomorrow';
  if (diffDays <= 7) return `Due in ${diffDays} days`;
  return `Due ${formatPickerDate(isoDate)}`;
}

export function isBirthdayThisWeek(
  day: number | null | undefined,
  month: number | null | undefined,
): boolean {
  if (!day || !month) return false;
  const now = new Date();
  const thisYear = now.getFullYear();
  const bday = new Date(thisYear, month - 1, day);
  const diffDays = Math.floor((bday.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays <= 7;
}
