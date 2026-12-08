import assert from 'node:assert/strict';

import { daysUntilNextBirthday, nextBirthdayOccurrence } from './return-horizon';

const from = new Date(2026, 11, 1, 10, 0, 0, 0);
const next = nextBirthdayOccurrence(15, 3, from);
assert.equal(next.getFullYear(), 2027);
assert.equal(next.getMonth(), 2);
assert.equal(next.getDate(), 15);
assert.equal(daysUntilNextBirthday(15, 3, from), 104);

const soon = new Date(2026, 2, 10, 10, 0, 0, 0);
assert.equal(daysUntilNextBirthday(20, 3, soon), 10);

console.log('return horizon tests passed');