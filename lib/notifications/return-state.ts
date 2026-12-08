export type ReturnNotebookState = 'empty' | 'far' | 'soon';

const SOON_WINDOW_DAYS = 30;

export function classifyReturnNotebookState(
  hasMeaningfulDetails: boolean,
  daysUntilSoonestReminder: number | null,
): ReturnNotebookState {
  if (!hasMeaningfulDetails) {
    return 'empty';
  }
  if (
    daysUntilSoonestReminder !== null &&
    daysUntilSoonestReminder >= 0 &&
    daysUntilSoonestReminder <= SOON_WINDOW_DAYS
  ) {
    return 'soon';
  }
  return 'far';
}

export function calendarDaysFromTodayTo(target: Date, from = new Date()): number {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(target);
  end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function soonestDaysWithinWindow(candidates: Array<number | null>): number | null {
  const valid = candidates.filter((value): value is number => value !== null && value >= 0);
  if (valid.length === 0) return null;
  return Math.min(...valid);
}

export { SOON_WINDOW_DAYS };