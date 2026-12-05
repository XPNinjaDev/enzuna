const NUDGE_OFFSETS_HOURS = [4, 8] as const;
const LATEST_HOUR = 21;
const LATEST_MINUTE = 0;

function isSameLocalDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

/**
 * Up to two later times today, 4 and 8 hours after the reminder time.
 * A time already past, on another day, or after 21:00 local is dropped.
 */
export function dailyNudgeTimes(now: Date, hour: number, minute: number): Date[] {
  const reminder = new Date(now);
  reminder.setHours(hour, minute, 0, 0);

  const latest = new Date(now);
  latest.setHours(LATEST_HOUR, LATEST_MINUTE, 0, 0);

  const times: Date[] = [];
  for (const offsetHours of NUDGE_OFFSETS_HOURS) {
    const candidate = new Date(reminder);
    candidate.setHours(reminder.getHours() + offsetHours, reminder.getMinutes(), 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (!isSameLocalDay(candidate, now)) continue;
    if (candidate.getTime() > latest.getTime()) continue;
    times.push(candidate);
  }
  return times;
}
