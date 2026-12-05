import assert from 'node:assert/strict';

import { permissionActionLabel, permissionRecovery } from './recover';

assert.equal(permissionRecovery({ status: 'granted', canAskAgain: false }), 'ready');
assert.equal(permissionRecovery({ status: 'undetermined', canAskAgain: true }), 'ask');
assert.equal(permissionRecovery({ status: 'denied', canAskAgain: true }), 'ask');
assert.equal(permissionRecovery({ status: 'denied' }), 'ask');
assert.equal(permissionRecovery({ status: 'denied', canAskAgain: false }), 'settings');
assert.equal(permissionActionLabel('ask', 'contacts'), 'Allow contacts');
assert.equal(permissionActionLabel('ready', 'notifications'), 'Allow notifications');
assert.equal(permissionActionLabel('settings', 'contacts'), 'Allow contacts in Settings');
assert.equal(permissionActionLabel('settings', 'notifications'), 'Allow notifications in Settings');

console.log('permission recovery tests passed');
