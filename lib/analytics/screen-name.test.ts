import assert from 'node:assert/strict';

import { analyticsScreenName } from './screen-name';

const contactA = '/person/m5k2abc-x7f3q1p2';
const contactB = '/person/lq9zz-0k2aabbcc';

assert.equal(analyticsScreenName(contactA, ['person', '[id]']), '/person');
assert.equal(analyticsScreenName(contactB, ['person', '[id]']), '/person');
assert.equal(analyticsScreenName(contactA, ['(tabs)', 'person', '[id]']), '/person');
assert.equal(analyticsScreenName('/person/recurrence', ['person', 'recurrence']), '/person/recurrence');
assert.equal(analyticsScreenName('/people', ['(tabs)', 'people']), '/people');
assert.equal(analyticsScreenName('/', ['(tabs)']), '/');
assert.equal(analyticsScreenName('/feedback', ['feedback']), '/feedback');
assert.equal(
  analyticsScreenName('/onboarding/welcome', ['onboarding', 'welcome']),
  '/onboarding/welcome',
);
assert.equal(analyticsScreenName(contactA, ['person', '[id]', 'edit']), contactA);
assert.equal(analyticsScreenName('/list/abc', ['list', '[id]']), '/list');
assert.equal(
  analyticsScreenName('/list/abc/add-people', ['list', '[id]', 'add-people']),
  '/list/add-people',
);

console.log('screen-name tests passed');
