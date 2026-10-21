import assert from 'node:assert/strict';

import {
  addressesFromDevice,
  groupDuplicatePeople,
  groupIncludesMember,
  attachDevicePhoneIds,
  birthdayRestorePatch,
  buildDeviceBirthday,
  buildDeviceContactPatch,
  contactReadbackRestorePatch,
  dedupePhones,
  emailsFromDevice,
  formatAddress,
  mergeOrganizationFromDevice,
  normalizeEmailsForSave,
  normalizePhoneDigits,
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

const clearedJob = buildDeviceContactPatch({ jobTitle: '  ' }, { jobTitle: 'Engineer' });
assert.equal(clearedJob.jobTitle, '');
const clearedCompany = buildDeviceContactPatch({ company: null }, { company: 'Acme' });
assert.equal(clearedCompany.company, '');
assert.equal(patch.phoneNumbers?.[0]?.number, '999');
assert.equal(patch.emails?.[0]?.email, 'x@y.com');

const clearedBirthday = buildDeviceContactPatch(
  { birthdayDay: null, birthdayMonth: null, birthdayYear: null },
  { birthday: { day: 2, month: 10, year: 1969 } },
);
assert.equal(clearedBirthday.birthday, undefined);

const keptBirthday = buildDeviceContactPatch(
  { jobTitle: 'Engineer' },
  { birthday: { day: 2, month: 10, year: 1969 } },
);
assert.deepEqual(keptBirthday.birthday, { day: 2, month: 10, year: 1969 });

assert.deepEqual(
  birthdayRestorePatch(
    { birthdayDay: 2, birthdayMonth: 11, birthdayYear: 1969 },
    { birthdayDay: null, birthdayMonth: null, birthdayYear: null },
  ),
  { birthdayDay: 2, birthdayMonth: 11, birthdayYear: 1969 },
);
assert.equal(
  birthdayRestorePatch(
    { birthdayDay: 2, birthdayMonth: 11, birthdayYear: null },
    { birthdayDay: 2, birthdayMonth: 11, birthdayYear: null },
  ),
  null,
);
assert.equal(
  birthdayRestorePatch({ phones: [] }, { birthdayDay: 2, birthdayMonth: 11, birthdayYear: null }),
  null,
);
assert.deepEqual(
  birthdayRestorePatch(
    { birthdayDay: null, birthdayMonth: null, birthdayYear: null },
    { birthdayDay: 2, birthdayMonth: 11, birthdayYear: 1969 },
  ),
  { birthdayDay: null, birthdayMonth: null, birthdayYear: null },
);

assert.equal(emailsFromDevice([{ email: 'a@b.com' }])[0]?.label, 'home');
assert.equal(addressesFromDevice([{ label: 'home', street: 'A', city: 'B' }])[0]?.formatted, 'A, B');
assert.equal(urlsFromDevice([{ url: 'https://x.com' }])[0]?.label, 'homepage');

assert.equal(normalizeEmailsForSave([{ label: 'work', email: 'a@b.com' }])[0]?.isPrimary, true);

assert.equal(normalizePhoneDigits('+31 6 34059589'), '+31634059589');
assert.equal(normalizePhoneDigits('+31634059589'), '+31634059589');
assert.equal(normalizePhoneDigits('(555) 010-8899'), '5550108899');

const deduped = dedupePhones([
  { label: 'mobile', number: '+31 6 34059589' },
  { label: 'mobile', number: '+31634059589' },
]);
assert.equal(deduped.length, 1);
assert.equal(normalizePhoneDigits(deduped[0]!.number), '+31634059589');

const dedupedPrimary = dedupePhones([
  { label: 'mobile', number: '+31634059589' },
  { label: 'mobile', number: '+31 6 34059589', isPrimary: true },
]);
assert.equal(dedupedPrimary.length, 1);
assert.equal(dedupedPrimary[0]?.number, '+31 6 34059589');
assert.equal(dedupedPrimary[0]?.isPrimary, true);

const dedupedWithId = dedupePhones([
  { label: 'mobile', number: '+31 6 34059589' },
  { label: 'mobile', number: '+31634059589', id: 'device-phone-id' },
]);
assert.equal(dedupedWithId.length, 1);
assert.equal(dedupedWithId[0]?.id, 'device-phone-id');

const distinctPhones = dedupePhones([
  { label: 'mobile', number: '+31 6 34059589' },
  { label: 'home', number: '+31 20 1234567' },
]);
assert.equal(distinctPhones.length, 2);

const attached = attachDevicePhoneIds(
  [{ label: 'mobile', number: '+31 6 34059589' }],
  [{ label: 'mobile', number: '+31634059589', id: 'ios-phone-id' }],
);
assert.equal(attached[0]?.id, 'ios-phone-id');

const normalizedDupes = normalizePhonesForSave([
  { label: 'mobile', number: '+31 6 34059589' },
  { label: 'mobile', number: '+31634059589' },
]);
assert.equal(normalizedDupes.length, 1);

const importedPhones = phonesFromDevice([
  { label: 'mobile', number: '+31 6 34059589' },
  { label: 'mobile', number: '+31634059589', id: 'p1' },
]);
assert.equal(importedPhones.length, 1);
assert.equal(importedPhones[0]?.id, 'p1');

const readback = {
  phones: [{ label: 'mobile', number: '555', isPrimary: true }],
  emails: [{ label: 'home', email: 'a@b.com', isPrimary: true }],
  jobTitle: 'Guide',
  company: 'Old Co',
  birthdayDay: 2,
  birthdayMonth: 11,
  birthdayYear: 1969,
};

assert.equal(contactReadbackRestorePatch({ jobTitle: 'Guide' }, readback), null);

assert.deepEqual(
  contactReadbackRestorePatch(
    {
      phones: [{ label: 'mobile', number: '555' }],
      emails: [{ label: 'home', email: 'a@b.com' }],
      jobTitle: 'Designer',
      company: 'New Co',
      birthdayDay: 3,
      birthdayMonth: 1,
      birthdayYear: null,
    },
    {
      phones: [],
      emails: [],
      jobTitle: null,
      company: null,
      birthdayDay: null,
      birthdayMonth: null,
      birthdayYear: null,
    },
  ),
  {
    phones: [{ label: 'mobile', number: '555', isPrimary: true }],
    emails: [{ label: 'home', email: 'a@b.com', isPrimary: true }],
    jobTitle: 'Designer',
    company: 'New Co',
    birthdayDay: 3,
    birthdayMonth: 1,
    birthdayYear: null,
  },
);

assert.deepEqual(
  contactReadbackRestorePatch({ company: null, jobTitle: '' }, readback),
  { company: null, jobTitle: null },
);

assert.deepEqual(mergeOrganizationFromDevice(null, { company: 'Acme', jobTitle: '' }), {
  company: 'Acme',
  jobTitle: null,
});
assert.deepEqual(
  mergeOrganizationFromDevice(
    { company: 'Enzuna Co', jobTitle: 'Founder' },
    { company: null, jobTitle: '  ' },
  ),
  { company: 'Enzuna Co', jobTitle: 'Founder' },
);
assert.deepEqual(
  mergeOrganizationFromDevice(
    { company: 'Enzuna Co', jobTitle: 'Founder' },
    { company: 'Device Co', jobTitle: 'Engineer' },
  ),
  { company: 'Device Co', jobTitle: 'Engineer' },
);

function groupable(id: string, name: string, phone: string | null) {
  return {
    id,
    displayName: name,
    phone,
    email: null,
    phones: phone ? [{ label: 'mobile', number: phone, isPrimary: true }] : [],
    emails: [],
    profileId: null,
    profileUpdatedAt: null,
    updatedAt: '2026-01-01T00:00:00',
  };
}

const grouped = groupDuplicatePeople([
  groupable('android-1', 'Alex Morgan', '555-0100'),
  groupable('android-2', 'Alex Morgan', '5550100'),
  groupable('other', 'Chloe Lee', '5550199'),
]);
assert.equal(grouped.length, 2);
const alex = grouped.find((person) => person.displayName === 'Alex Morgan');
assert.deepEqual(alex?.sourceContactIds.sort(), ['android-1', 'android-2']);
assert.equal(groupIncludesMember(alex?.sourceContactIds ?? [], new Set(['android-2'])), true);
assert.equal(groupIncludesMember(['other'], new Set(['android-2'])), false);

console.log('contact-sync tests passed');
