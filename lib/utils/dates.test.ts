import assert from 'node:assert/strict';

import {
  addMonthsToIso,
  checkInReferenceDate,
  dateToIso,
  formatLastInTouch,
  formatProfileFollowUpCompletedDate,
  isCheckInDue,
  isCheckInSnoozed,
  lastTouchIsoDate,
  nextCheckInDate,
  snoozeUntilFromToday,
} from './dates';

const createdAt = '2024-01-01';

assert.equal(
  dateToIso(checkInReferenceDate('2024-06-01', '2024-08-15', createdAt)!),
  '2024-08-15',
);
assert.equal(
  dateToIso(checkInReferenceDate('2024-09-01', '2024-03-01', createdAt)!),
  '2024-09-01',
);
assert.equal(dateToIso(checkInReferenceDate(null, null, createdAt)!), '2024-01-01');

assert.equal(
  dateToIso(checkInReferenceDate('2024-01-01', null, '2026-06-22')!),
  '2024-01-01',
);

assert.equal(lastTouchIsoDate('2024-06-01', null), '2024-06-01');
assert.equal(lastTouchIsoDate(null, '2024-08-15'), '2024-08-15');
assert.equal(lastTouchIsoDate('2024-06-01', '2024-08-15'), '2024-08-15');
assert.equal(lastTouchIsoDate(null, null), null);
assert.ok(formatLastInTouch('2024-06-01', null)?.includes('ago'));

assert.equal(
  isCheckInDue('2024-01-01', '2026-06-22', 3, new Date('2026-06-22T12:00:00')),
  true,
);

assert.equal(
  isCheckInDue('2024-01-01', createdAt, 3, new Date('2024-04-01T12:00:00')),
  true,
);
assert.equal(
  isCheckInDue('2024-01-01', createdAt, 3, new Date('2024-03-15T12:00:00')),
  false,
);
assert.equal(
  isCheckInDue('2024-01-01', createdAt, 3, new Date('2024-04-01T12:00:00'), '2024-03-20'),
  false,
);

assert.equal(addMonthsToIso('2024-06-15', 3), '2024-09-15');
assert.equal(snoozeUntilFromToday(3, new Date('2024-06-15T10:00:00')), '2024-09-15');

assert.equal(isCheckInSnoozed('2025-01-01', '2024-06-01'), true);
assert.equal(isCheckInSnoozed('2024-05-01', '2024-06-01'), false);
assert.equal(isCheckInSnoozed(null, '2024-06-01'), false);

const futureDue = nextCheckInDate('2024-01-01', createdAt, 3, 9, 0, {
  lastContactedDate: null,
});
assert.ok(futureDue > new Date('2024-06-01'));

const snoozedTrigger = nextCheckInDate('2020-01-01', createdAt, 3, 9, 0, {
  snoozedUntil: '2030-06-15',
});
assert.equal(snoozedTrigger.getFullYear(), 2030);
assert.equal(snoozedTrigger.getMonth(), 5);
assert.equal(snoozedTrigger.getDate(), 15);
assert.equal(snoozedTrigger.getHours(), 9);

assert.equal(formatProfileFollowUpCompletedDate(null, '2026-07-30'), null);
assert.equal(formatProfileFollowUpCompletedDate('invalid', '2026-07-30'), null);
assert.equal(formatProfileFollowUpCompletedDate('2026-07-30', '2026-07-30'), 'Done today');
assert.equal(formatProfileFollowUpCompletedDate('2026-07-29', '2026-07-30'), '29 Jul');
assert.equal(formatProfileFollowUpCompletedDate('2025-07-30', '2026-07-30'), '30 Jul 2025');

console.log('dates tests passed');
