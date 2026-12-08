import assert from 'node:assert/strict';

import {
  advanceReturnGuideToPerson,
  clearReturnGuide,
  focusReturnGuideFollowUp,
  getReturnGuide,
  setReturnGuideStep,
  startReturnGuide,
} from './return-guide';

clearReturnGuide();
startReturnGuide('people');
assert.deepEqual(getReturnGuide(), { step: 'search', contactId: null, followUpId: null });

advanceReturnGuideToPerson('contact-1');
assert.equal(getReturnGuide()?.step, 'add');
assert.equal(getReturnGuide()?.contactId, 'contact-1');

focusReturnGuideFollowUp('follow-up-1');
assert.equal(getReturnGuide()?.step, 'write');
assert.equal(getReturnGuide()?.followUpId, 'follow-up-1');

setReturnGuideStep('date');
assert.equal(getReturnGuide()?.step, 'date');
assert.equal(getReturnGuide()?.followUpId, 'follow-up-1');

startReturnGuide('person', 'contact-2');
assert.equal(getReturnGuide()?.step, 'add');
assert.equal(getReturnGuide()?.contactId, 'contact-2');

clearReturnGuide();
assert.equal(getReturnGuide(), null);
setReturnGuideStep('date');
assert.equal(getReturnGuide(), null);

console.log('return guide tests passed');
