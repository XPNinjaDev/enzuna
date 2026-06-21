import assert from 'node:assert/strict';

import {
  addressesFromDevice,
  buildDeviceBirthday,
  buildDeviceContactPatch,
  emailsFromDevice,
  formatAddress,
  normalizeEmailsForSave,
  normalizePhonesForSave,
  parseJsonArray,
  pickPrimaryEmail,
  pickPrimaryPhone,
  phonesFromDevice,
  serializeJsonArray,
  storageMonthFromDevice,
  urlsFromDevice,
} from './contact-sync';

assert.equal(pickPrimaryPhone([{ label: 'home', number: '1' }, { label: 'mobile', number: '2', isPrimary: true }])?.number, '2');
assert.equal(pickPrimaryPhone([{ label: 'home', number: '1' }])?.number, '1');
assert.equal(pickPrimaryEmail([{ label: 'work', email: 'a@b.com', isPrimary: true }])?.email, 'a@b.com');

const phones = phonesFromDevice([
  { label: 'mobile', number: '+1 555', isPrimary: true, id: 'p1' },
  { label: 'home', number: '   ' },
]);
assert.equal(phones.length, 1);
assert.equal(phones[0]?.number, '+1 555');

const roundTripPhones = parseJsonArray<{ number: string }>(
  serializeJsonArray([{ number: '123' }]),
);
assert.deepEqual(roundTripPhones, [{ number: '123' }]);
assert.deepEqual(parseJsonArray('bad'), []);

assert.equal(
  formatAddress({ street: '1 Main', city: 'London', country: 'UK' }),
  '1 Main, London, UK',
);

const normalized = normalizePhonesForSave([
  { label: '', number: '111' },
  { label: 'work', number: '222', isPrimary: true },
]);
assert.equal(normalized[0]?.isPrimary, false);
assert.equal(normalized[1]?.isPrimary, true);

assert.equal(storageMonthFromDevice(2), 3);
assert.deepEqual(buildDeviceBirthday(14, 3, 1990), { day: 14, month: 2, year: 1990 });

const patch = buildDeviceContactPatch(
  { jobTitle: 'Engineer', phones: [{ label: 'mobile', number: '999' }] },
  { company: 'Acme', emails: [{ label: 'work', email: 'x@y.com' }] },
);
assert.equal(patch.jobTitle, 'Engineer');
assert.equal(patch.company, 'Acme');
assert.equal(patch.phoneNumbers?.[0]?.number, '999');
assert.equal(patch.emails?.[0]?.email, 'x@y.com');

assert.equal(emailsFromDevice([{ email: 'a@b.com' }])[0]?.label, 'home');
assert.equal(addressesFromDevice([{ label: 'home', street: 'A', city: 'B' }])[0]?.formatted, 'A, B');
assert.equal(urlsFromDevice([{ url: 'https://x.com' }])[0]?.label, 'homepage');

assert.equal(normalizeEmailsForSave([{ label: 'work', email: 'a@b.com' }])[0]?.isPrimary, true);

console.log('contact-sync tests passed');
