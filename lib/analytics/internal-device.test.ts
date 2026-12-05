import assert from 'node:assert/strict';

import { isInternalTestDevice } from './internal-device';

assert.equal(isInternalTestDevice({ isDevice: false, modelName: 'sdk_gphone64_arm64' }), true);
assert.equal(isInternalTestDevice({ isDevice: true, modelName: 'sdk_gphone64_arm64' }), true);
assert.equal(isInternalTestDevice({ isDevice: true, modelName: 'Pixel 10 Pro' }), true);
assert.equal(isInternalTestDevice({ isDevice: true, modelName: ' Pixel 10 Pro ' }), true);
assert.equal(isInternalTestDevice({ isDevice: true, modelName: 'Pixel 10a' }), false);
assert.equal(isInternalTestDevice({ isDevice: true, modelName: 'SM-A105F' }), false);
assert.equal(isInternalTestDevice({ isDevice: true, modelName: null }), false);

console.log('internal-device tests passed');
