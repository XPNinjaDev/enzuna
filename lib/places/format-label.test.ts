import assert from 'node:assert/strict';

import { formatPlaceLabel } from './format-label';

assert.equal(formatPlaceLabel({ name: 'Paris', city: 'Paris', country: 'France' }), 'Paris, France');
assert.equal(formatPlaceLabel({ country: 'United Kingdom' }), 'United Kingdom');
assert.equal(
  formatPlaceLabel({ name: 'Atherton', city: 'Atherton', state: 'California', country: 'United States' }),
  'Atherton, California, United States',
);
assert.equal(
  formatPlaceLabel({ name: 'Smallville', state: 'Kansas', country: 'United States' }),
  'Smallville, Kansas, United States',
);
assert.equal(formatPlaceLabel({ name: '  ', city: 'London', country: 'United Kingdom' }), 'London, United Kingdom');
assert.equal(formatPlaceLabel({}), '');

console.log('format-label tests passed');
