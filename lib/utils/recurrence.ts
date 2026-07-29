import { dateToIso, isoToDate, monthName } from '@/lib/utils/dates';

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type RecurrenceEndType = 'never' | 'on_date' | 'after';

/** Weekday indices follow JS `Date.getDay()` (0 = Sunday … 6 = Saturday). */
export type RecurrenceRule = {
  frequency: RecurrenceFrequency;
  interval: number;
  daysOfWeek: number[] | null;
  endType: RecurrenceEndType;
  endDate: string | null;
  endOccurrences: number | null;
};

const DAY_MS = 86_400_000;
const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Display order Monday → Sunday, matching the chip row in the custom screen. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const WEEKDAY_INITIALS: Record<number, string> = {
  0: 'S',
  1: 'M',
  2: 'T',
  3: 'W',
  4: 'T',
  5: 'F',
  6: 'S',
};

export function defaultRecurrenceRule(anchorIso: string | null): RecurrenceRule {
  const anchor = isoToDate(anchorIso);
  return {
    frequency: 'weekly',
    interval: 1,
    daysOfWeek: anchor ? [anchor.getDay()] : null,
    endType: 'never',
    endDate: null,
    endOccurrences: null,
  };
}

/** Quick-pick rule for the "Every week on <weekday>" style options. */
export function simpleRule(
  frequency: RecurrenceFrequency,
  anchorIso: string | null,
): RecurrenceRule {
  const anchor = isoToDate(anchorIso);
  return {
    frequency,
    interval: 1,
    daysOfWeek: frequency === 'weekly' && anchor ? [anchor.getDay()] : null,
    endType: 'never',
    endDate: null,
    endOccurrences: null,
  };
}

function startOfWeekMonday(date: Date): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = result.getDay();
  const diff = (day + 6) % 7;
  result.setDate(result.getDate() - diff);
  return result;
}

function addMonthsClamped(date: Date, months: number): Date {
  const targetMonthIndex = date.getMonth() + months;
  const targetYear = date.getFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const daysInTarget = new Date(targetYear, normalizedMonth + 1, 0).getDate();
  const day = Math.min(date.getDate(), daysInTarget);
  return new Date(targetYear, normalizedMonth, day, 12, 0, 0, 0);
}

function addYearsClamped(date: Date, years: number): Date {
  return addMonthsClamped(date, years * 12);
}

/** Returns the next occurrence date (ISO) strictly after `currentIso`, or null when the rule has ended. */
function computeNextDate(currentIso: string, rule: RecurrenceRule): string | null {
  const current = isoToDate(currentIso);
  if (!current) return null;
  const interval = Math.max(1, Math.floor(rule.interval || 1));

  if (rule.frequency === 'daily') {
    const next = new Date(current);
    next.setDate(next.getDate() + interval);
    return dateToIso(next);
  }

  if (rule.frequency === 'monthly') {
    return dateToIso(addMonthsClamped(current, interval));
  }

  if (rule.frequency === 'yearly') {
    return dateToIso(addYearsClamped(current, interval));
  }

  const days = (rule.daysOfWeek ?? []).filter((d) => d >= 0 && d <= 6);
  if (days.length === 0) {
    const next = new Date(current);
    next.setDate(next.getDate() + interval * 7);
    return dateToIso(next);
  }

  const selected = new Set(days);
  const anchorWeekStart = startOfWeekMonday(current).getTime();
  const cursor = new Date(current);
  for (let i = 0; i < 366; i += 1) {
    cursor.setDate(cursor.getDate() + 1);
    const weeksDiff = Math.round(
      (startOfWeekMonday(cursor).getTime() - anchorWeekStart) / (DAY_MS * 7),
    );
    if (weeksDiff % interval === 0 && selected.has(cursor.getDay())) {
      return dateToIso(cursor);
    }
  }
  return null;
}

export type AdvanceResult = {
  dueDate: string;
  rule: RecurrenceRule;
};

/**
 * Advances a recurring follow-up to its next occurrence when it is completed.
 * Returns the next due date and the (possibly decremented) rule, or null when
 * the recurrence has reached its end condition and the follow-up should close.
 */
export function advanceRecurrence(
  currentIso: string,
  rule: RecurrenceRule,
): AdvanceResult | null {
  if (rule.endType === 'after') {
    const remaining = rule.endOccurrences ?? 0;
    if (remaining <= 1) return null;
  }

  const nextDate = computeNextDate(currentIso, rule);
  if (!nextDate) return null;

  if (rule.endType === 'on_date' && rule.endDate) {
    if (nextDate > rule.endDate) return null;
  }

  const nextRule: RecurrenceRule =
    rule.endType === 'after' && rule.endOccurrences != null
      ? { ...rule, endOccurrences: rule.endOccurrences - 1 }
      : rule;

  return { dueDate: nextDate, rule: nextRule };
}

function computePreviousDate(currentIso: string, rule: RecurrenceRule): string | null {
  const current = isoToDate(currentIso);
  if (!current) return null;
  const interval = Math.max(1, Math.floor(rule.interval || 1));

  if (rule.frequency === 'daily') {
    const prev = new Date(current);
    prev.setDate(prev.getDate() - interval);
    return dateToIso(prev);
  }

  if (rule.frequency === 'monthly') {
    return dateToIso(addMonthsClamped(current, -interval));
  }

  if (rule.frequency === 'yearly') {
    return dateToIso(addYearsClamped(current, -interval));
  }

  const days = (rule.daysOfWeek ?? []).filter((d) => d >= 0 && d <= 6);
  if (days.length === 0) {
    const prev = new Date(current);
    prev.setDate(prev.getDate() - interval * 7);
    return dateToIso(prev);
  }

  const selected = new Set(days);
  const anchorWeekStart = startOfWeekMonday(current).getTime();
  const cursor = new Date(current);
  for (let i = 0; i < 366; i += 1) {
    cursor.setDate(cursor.getDate() - 1);
    const weeksDiff = Math.round(
      (startOfWeekMonday(cursor).getTime() - anchorWeekStart) / (DAY_MS * 7),
    );
    if (weeksDiff % interval === 0 && selected.has(cursor.getDay())) {
      return dateToIso(cursor);
    }
  }
  return null;
}

/** Reverts a recurring follow-up to its previous occurrence after undoing completion. */
export function revertRecurrence(
  advancedIso: string,
  rule: RecurrenceRule,
): AdvanceResult | null {
  const restoredRule: RecurrenceRule =
    rule.endType === 'after' && rule.endOccurrences != null
      ? { ...rule, endOccurrences: rule.endOccurrences + 1 }
      : rule;

  const previousDate = computePreviousDate(advancedIso, restoredRule);
  if (!previousDate) return null;

  return { dueDate: previousDate, rule: restoredRule };
}

/** Short human label used on the follow-up card, e.g. "Weekly on Mon". */
export function describeRecurrence(rule: RecurrenceRule | null): string {
  if (!rule) return 'Does not repeat';
  const interval = Math.max(1, Math.floor(rule.interval || 1));

  if (rule.frequency === 'daily') {
    return interval === 1 ? 'Daily' : `Every ${interval} days`;
  }

  if (rule.frequency === 'weekly') {
    const days = (rule.daysOfWeek ?? []).filter((d) => d >= 0 && d <= 6);
    const ordered = WEEKDAY_ORDER.filter((d) => days.includes(d));
    const dayLabel =
      ordered.length > 0 ? ordered.map((d) => WEEKDAY_SHORT[d]).join(', ') : '';
    const base = interval === 1 ? 'Weekly' : `Every ${interval} weeks`;
    return dayLabel ? `${base} on ${dayLabel}` : base;
  }

  if (rule.frequency === 'monthly') {
    return interval === 1 ? 'Monthly' : `Every ${interval} months`;
  }

  return interval === 1 ? 'Yearly' : `Every ${interval} years`;
}

const UNIT_LABELS: Record<RecurrenceFrequency, [string, string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};

export function unitLabel(frequency: RecurrenceFrequency, interval: number): string {
  const [singular, plural] = UNIT_LABELS[frequency];
  return interval === 1 ? singular : plural;
}

export function endDateLabel(iso: string | null): string {
  const date = isoToDate(iso);
  if (!date) return 'Pick a date';
  return `${date.getDate()} ${monthName(date.getMonth() + 1).slice(0, 3)} ${date.getFullYear()}`;
}
