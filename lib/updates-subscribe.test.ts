import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MAX_UPDATES_EMAIL_LENGTH,
  normalizeUpdatesEmail,
  validateUpdatesEmail,
} from './updates-subscribe-validation';

test('validateUpdatesEmail requires a valid email address', () => {
  assert.equal(validateUpdatesEmail(''), 'Please enter your email address.');
  assert.equal(validateUpdatesEmail('   '), 'Please enter your email address.');
  assert.equal(validateUpdatesEmail('not-an-email'), 'Please enter a valid email address.');
  assert.equal(validateUpdatesEmail('a@b'), 'Please enter a valid email address.');
  assert.equal(
    validateUpdatesEmail(`${'a'.repeat(MAX_UPDATES_EMAIL_LENGTH)}@example.com`),
    'Please enter a valid email address.',
  );
  assert.equal(validateUpdatesEmail('reader@example.com'), null);
  assert.equal(validateUpdatesEmail('  Reader+Enzuna@Example.COM  '), null);
});

test('normalizeUpdatesEmail trims and lowercases', () => {
  assert.equal(normalizeUpdatesEmail('  Reader@Example.COM  '), 'reader@example.com');
});
