import assert from 'node:assert/strict';

import {
  contactReplacementFor,
  publishContactReplacements,
  resetContactReplacementsForTests,
  subscribeContactReplacements,
} from './contact-replacements';

resetContactReplacementsForTests();

{
  let notices = 0;
  const unsubscribe = subscribeContactReplacements(() => {
    notices += 1;
  });

  publishContactReplacements([
    { fromId: 'a', toId: 'b' },
    { fromId: 'b', toId: 'c' },
  ]);
  assert.equal(notices, 1);
  assert.equal(contactReplacementFor('a'), 'c');
  assert.equal(contactReplacementFor('b'), 'c');
  assert.equal(contactReplacementFor('c'), undefined);

  publishContactReplacements([{ fromId: 'a', toId: 'b' }]);
  assert.equal(notices, 1);

  publishContactReplacements([
    { fromId: '', toId: 'c' },
    { fromId: 'c', toId: 'c' },
  ]);
  assert.equal(notices, 1);

  publishContactReplacements([{ fromId: 'c', toId: 'a' }]);
  assert.equal(notices, 2);
  assert.equal(contactReplacementFor('a'), undefined);
  assert.equal(contactReplacementFor('c'), undefined);

  unsubscribe();
  publishContactReplacements([{ fromId: 'd', toId: 'e' }]);
  assert.equal(notices, 2);
  assert.equal(contactReplacementFor('d'), 'e');
}

resetContactReplacementsForTests();
assert.equal(contactReplacementFor('a'), undefined);
assert.equal(contactReplacementFor('d'), undefined);

console.log('contact replacement tests passed');
