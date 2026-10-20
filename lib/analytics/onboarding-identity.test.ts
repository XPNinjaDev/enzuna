import assert from 'node:assert/strict';

import { onboardingIdentifyCall } from './onboarding-identity';

const call = onboardingIdentifyCall('anon-installation-id');
assert.ok(call);
assert.equal(call.distinctId, 'anon-installation-id');
assert.deepEqual(call.properties, {
  $set_once: { onboarding_completed: true },
});
assert.equal('email' in call.properties, false);
assert.equal('name' in call.properties, false);
assert.equal(onboardingIdentifyCall(''), null);

console.log('onboarding identity tests passed');
