import assert from 'node:assert/strict';

import { getContactInitials } from './contact-initials';

assert.equal(
  getContactInitials({ firstName: 'Scott', middleName: 'Garrison', lastName: '(SKIM)' }),
  'SG',
);
assert.equal(getContactInitials({ firstName: 'John', lastName: 'Smith' }), 'JS');
assert.equal(
  getContactInitials({ firstName: 'Mary', middleName: 'Jane', lastName: 'Doe' }),
  'MD',
);
assert.equal(getContactInitials({ displayName: 'Scott Garrison (SKIM)' }), 'SG');
assert.equal(getContactInitials({ displayName: 'John Smith' }), 'JS');
assert.equal(getContactInitials({}), '?');
assert.equal(getContactInitials({ displayName: '   ' }), '?');

console.log('contact-initials tests passed');
