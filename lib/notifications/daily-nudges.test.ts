import assert from 'node:assert/strict';

import { dailyNudgeTimes } from './daily-nudges';

function at(hour: number, minute = 0): Date {
  return new Date(2026, 11, 5, hour, minute, 0, 0);
}

function hours(dates: Date[]): number[] {
  return dates.map((date) => date.getHours());
}

const morning = dailyNudgeTimes(at(8), 9, 0);
assert.deepEqual(hours(morning), [13, 17]);
assert.equal(morning[0]?.getDate(), 5);
assert.equal(morning[1]?.getMinutes(), 0);

const afterFirst = dailyNudgeTimes(at(14), 9, 0);
assert.deepEqual(hours(afterFirst), [17]);

const lateReminder = dailyNudgeTimes(at(8), 20, 0);
assert.deepEqual(lateReminder, []);

const exactlyOnFirst = dailyNudgeTimes(at(13), 9, 0);
assert.deepEqual(hours(exactlyOnFirst), [17]);

console.log('daily nudge tests passed');
