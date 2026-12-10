import assert from 'node:assert/strict';

import { staleDeviceContactIdsToPrune } from './prune';

const stale = staleDeviceContactIdsToPrune(
  [
    { deviceContactId: 'gone-shell', hasProfile: false },
    { deviceContactId: 'gone-notebook', hasProfile: true },
    { deviceContactId: 'still-on-phone', hasProfile: false },
  ],
  new Set(['still-on-phone']),
);

assert.deepEqual(stale, ['gone-shell']);

assert.deepEqual(
  staleDeviceContactIdsToPrune(
    [{ deviceContactId: 'listed', hasProfile: false, hasListMembership: true }],
    new Set<string>(),
  ),
  [],
);

assert.deepEqual(
  staleDeviceContactIdsToPrune(
    [{ deviceContactId: 'linked-family', hasProfile: false, hasRelatedLink: true }],
    new Set<string>(),
  ),
  [],
);

assert.deepEqual(
  staleDeviceContactIdsToPrune(
    [{ deviceContactId: 'os-1', hasProfile: true }],
    new Set(['os-1']),
  ),
  [],
);

console.log('backup prune tests passed');
