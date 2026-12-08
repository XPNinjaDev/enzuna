import { addDaysToIso, formatPickerDate, todayIsoDate } from '@/lib/utils/dates';

export const NOTE_PREVIEW_LIMIT = 3;

export function previewNotes<T>(notes: readonly T[], limit = NOTE_PREVIEW_LIMIT): T[] {
  return notes.slice(0, limit);
}

export function seeAllNotesLabel(count: number, limit = NOTE_PREVIEW_LIMIT): string | null {
  if (count <= limit) return null;
  return `See all ${count} notes`;
}

/** Today, Yesterday, or the long calendar date used by the date field. */
export function formatNoteDate(notedOn: string, today = todayIsoDate()): string {
  if (notedOn === today) return 'Today';
  if (notedOn === addDaysToIso(today, -1)) return 'Yesterday';
  return formatPickerDate(notedOn);
}

/** Day a legacy freeform blob is about, taken from the profile timestamp. */
export function notedOnFromTimestamp(
  value: string | null | undefined,
  today = todayIsoDate(),
): string {
  const match = value?.trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return match?.[1] ?? today;
}

/** A note cannot be dated after today. Invalid dates fall back to today. */
export function clampNotedOn(notedOn: string, today = todayIsoDate()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(notedOn)) return today;
  return notedOn > today ? today : notedOn;
}
