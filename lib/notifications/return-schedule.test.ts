import assert from 'node:assert/strict';

import {
  RETURN_NOTIFICATION_HOUR,
  returnKindToIdentifier,
  returnScheduleItems,
} from './return-schedule';

function atLocal(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  return new Date(year, month, day, hour, minute, 0, 0);
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

assert.equal(returnKindToIdentifier('day_2'), 'crm:return:day-2');
assert.equal(returnKindToIdentifier('day_90'), 'crm:return:day-90');

const firstOpenAt = atLocal(2026, 11, 1, 15, 30);
const now = atLocal(2026, 11, 1, 10, 0);

const emptyItems = returnScheduleItems(firstOpenAt, 'empty', now);
assert.equal(emptyItems.length, 4);
assert.deepEqual(
  emptyItems.map((item) => item.kind),
  ['day_2', 'day_7', 'day_21', 'day_90'],
);
for (const item of emptyItems) {
  assert.equal(item.destination, 'people');
  assert.equal(item.triggerAt.getHours(), RETURN_NOTIFICATION_HOUR);
  assert.equal(item.triggerAt.getMinutes(), 0);
}
assert.deepEqual(emptyItems.map((item) => dateKey(item.triggerAt)), [
  '2026-12-3',
  '2026-12-8',
  '2026-12-22',
  '2027-3-1',
]);

const farItems = returnScheduleItems(firstOpenAt, 'far', now, {
  contactId: 'c-1',
  contactName: 'Sam',
});
assert.equal(farItems.length, 1);
assert.equal(farItems[0]?.kind, 'day_14');
assert.equal(farItems[0]?.destination, 'person');
assert.equal(farItems[0]?.contactId, 'c-1');
assert.equal(dateKey(farItems[0]!.triggerAt), '2026-12-15');

assert.deepEqual(returnScheduleItems(firstOpenAt, 'soon', now), []);

const lateNow = atLocal(2026, 11, 3, 9, 0);
const trimmed = returnScheduleItems(firstOpenAt, 'empty', lateNow);
assert.ok(!trimmed.some((item) => item.kind === 'day_2'));
assert.ok(trimmed.some((item) => item.kind === 'day_7'));

console.log('return schedule tests passed');