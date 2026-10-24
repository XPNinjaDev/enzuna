import assert from 'node:assert/strict';

import { chunkItems, contactsSkippingShells } from './sync-batches';

{
  const batches = chunkItems(['a', 'b', 'c', 'd', 'e'], 2);
  assert.deepEqual(batches, [['a', 'b'], ['c', 'd'], ['e']]);
  assert.deepEqual(batches.flat(), ['a', 'b', 'c', 'd', 'e']);
}

assert.deepEqual(chunkItems([], 50), []);
assert.deepEqual(chunkItems(['only'], 0), [['only']]);

{
  const contacts = [{ id: 'shell' }, { id: 'kept' }, {}, { id: 'other' }];
  const kept = contactsSkippingShells(contacts, new Set(['shell']));
  assert.deepEqual(kept, [{ id: 'kept' }, {}, { id: 'other' }]);
}

{
  const contacts = [
    { id: 'shell' },
    { id: 'a' },
    { id: 'b' },
    { id: 'c' },
    { id: 'd' },
  ];
  const kept = contactsSkippingShells(contacts, new Set(['shell']));
  const batches = chunkItems(kept, 2);
  const ids = batches.flat().map((contact) => contact.id);
  assert.deepEqual(ids, ['a', 'b', 'c', 'd']);
  assert.equal(ids.includes('shell'), false);
  assert.equal(batches.length, 2);
}

console.log('sync batch tests passed');
