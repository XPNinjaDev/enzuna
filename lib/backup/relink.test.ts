import assert from 'node:assert/strict';

import { matchImportedContacts, type RelinkDeviceContact, type RelinkImportedContact } from './relink';

const adaDevice: RelinkDeviceContact = {
  id: 'os-ada',
  displayName: 'Ada Lovelace',
  phones: ['+1 555 0100'],
  emails: ['ada@example.com'],
  photoUri: 'content://ada',
};

const charlesDevice: RelinkDeviceContact = {
  id: 'os-charles',
  displayName: 'Charles Babbage',
  phones: ['5550200'],
  emails: ['charles@example.com'],
  photoUri: null,
};

const adaImported: RelinkImportedContact = {
  id: 'contact-ada',
  deviceContactId: 'old-ada',
  displayName: 'Ada Lovelace',
  phone: '5550100',
  email: 'ada@example.com',
  phonesJson: null,
  emailsJson: null,
};

const charlesImported: RelinkImportedContact = {
  id: 'contact-charles',
  deviceContactId: 'old-charles',
  displayName: 'Charles Babbage',
  phone: null,
  email: 'charles@example.com',
  phonesJson: null,
  emailsJson: null,
};

const byId = matchImportedContacts(
  [
    {
      ...adaImported,
      deviceContactId: 'os-ada',
    },
  ],
  [adaDevice, charlesDevice],
);
assert.equal(byId.length, 1);
assert.equal(byId[0]?.contactId, 'contact-ada');
assert.equal(byId[0]?.deviceContactId, 'os-ada');
assert.equal(byId[0]?.photoUri, 'content://ada');

const byPhone = matchImportedContacts([adaImported], [adaDevice, charlesDevice]);
assert.equal(byPhone[0]?.deviceContactId, 'os-ada');

const byEmail = matchImportedContacts(
  [
    {
      ...charlesImported,
      displayName: 'Someone Else',
    },
  ],
  [adaDevice, charlesDevice],
);
assert.equal(byEmail[0]?.deviceContactId, 'os-charles');

const byName = matchImportedContacts(
  [
    {
      id: 'contact-ada',
      deviceContactId: 'stale',
      displayName: 'ada lovelace',
      phone: null,
      email: null,
      phonesJson: null,
      emailsJson: null,
    },
  ],
  [adaDevice],
);
assert.equal(byName[0]?.deviceContactId, 'os-ada');

const ambiguousName = matchImportedContacts(
  [
    {
      id: 'contact-ada',
      deviceContactId: 'stale',
      displayName: 'Ada Lovelace',
      phone: null,
      email: null,
      phonesJson: null,
      emailsJson: null,
    },
  ],
  [
    adaDevice,
    {
      ...charlesDevice,
      displayName: 'Ada Lovelace',
    },
  ],
);
assert.equal(ambiguousName.length, 0);

const claimedIdNotReused = matchImportedContacts(
  [
    {
      ...adaImported,
      deviceContactId: 'os-ada',
    },
    {
      id: 'contact-other',
      deviceContactId: 'stale',
      displayName: 'Other',
      phone: '5550100',
      email: null,
      phonesJson: null,
      emailsJson: null,
    },
  ],
  [adaDevice],
);
assert.equal(claimedIdNotReused.length, 1);
assert.equal(claimedIdNotReused[0]?.contactId, 'contact-ada');

const fromPhonesJson = matchImportedContacts(
  [
    {
      id: 'contact-ada',
      deviceContactId: 'stale',
      displayName: 'Ada',
      phone: null,
      email: null,
      phonesJson: JSON.stringify([{ label: 'mobile', number: '+1 (555) 010-0' }]),
      emailsJson: null,
    },
  ],
  [adaDevice],
);
assert.equal(fromPhonesJson[0]?.deviceContactId, 'os-ada');

assert.equal(
  matchImportedContacts(
    [
      {
        id: 'contact-ada',
        deviceContactId: 'stale',
        displayName: 'Unknown',
        phone: '5550100',
        email: null,
        phonesJson: null,
        emailsJson: null,
      },
    ],
    [
      adaDevice,
      {
        id: 'os-other',
        displayName: 'Ada Clone',
        phones: ['5550100'],
        emails: [],
        photoUri: null,
      },
    ],
  ).length,
  0,
);

console.log('backup relink tests passed');
