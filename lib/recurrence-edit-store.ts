import type { RecurrenceRule } from '@/lib/utils/recurrence';

/**
 * Lightweight in-memory hand-off between the follow-up card and the custom
 * recurrence screen. Route params can't carry callbacks, so the profile screen
 * stashes the editing context here before navigating, and the recurrence screen
 * reads it, edits a copy, and invokes `onDone` when the user confirms.
 */
export type RecurrenceEditSession = {
  anchorDate: string | null;
  rule: RecurrenceRule | null;
  onDone: (rule: RecurrenceRule | null) => void;
};

let session: RecurrenceEditSession | null = null;

export function setRecurrenceEditSession(next: RecurrenceEditSession): void {
  session = next;
}

export function getRecurrenceEditSession(): RecurrenceEditSession | null {
  return session;
}

export function clearRecurrenceEditSession(): void {
  session = null;
}
