import assert from 'node:assert/strict';

import {
  contactReplacementsFromPlan,
  planRenameHandoff,
  type LocalRenameContact,
  type RenameHandoff,
} from './rename-handoff';

function local(
  overrides: Partial<LocalRenameContact> & Pick<LocalRenameContact, 'contactId' | 'deviceContactId'>,
): LocalRenameContact {
  return {
    name: '',
    phones: [],
    emails: [],
    hasProfile: false,
    ...overrides,
  };
}

function device(
  id: string,
  phones: string[],
  name = '',
): { id: string; name: string; phones: string[]; emails: string[] } {
  return { id, name, phones, emails: [] };
}

const martaLocal = local({
  contactId: 'row-marta',
  deviceContactId: 'old-marta',
  phones: ['+31 6 48183193'],
  hasProfile: true,
});

const renamedDevice = [
  device('old-marta', []),
  device('new-marta', ['+31 6 48183193']),
];

{
  const plan = planRenameHandoff([martaLocal], renamedDevice);
  assert.deepEqual(plan.handoffs, [{ shellId: 'old-marta', successorId: 'new-marta' }]);
  assert.deepEqual(plan.skipDeviceIds, ['old-marta']);
  assert.deepEqual(plan.deleteContactIds, []);
  assert.deepEqual(plan.relink, [{ contactId: 'row-marta', deviceContactId: 'new-marta' }]);
  assert.deepEqual(contactReplacementsFromPlan(plan), []);
}

{
  const plan = planRenameHandoff(
    [local({ contactId: 'row-marta', deviceContactId: 'old-marta', phones: ['+31 6 48183193'] })],
    [
      device('old-marta', ['+31 6 48183193']),
      device('new-marta', ['+31 6 48183193']),
    ],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [martaLocal],
    [
      device('old-marta', []),
      device('new-a', ['+31 6 48183193']),
      device('new-b', ['31648183193']),
    ],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [local({ contactId: 'row-sam', deviceContactId: 'sam', phones: [] })],
    [
      device('sam', []),
      device('sam-smith', ['5550100']),
    ],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const stored: RenameHandoff[] = [{ shellId: 'old-marta', successorId: 'new-marta' }];
  const plan = planRenameHandoff(
    [local({ contactId: 'row-marta', deviceContactId: 'new-marta', phones: ['+31 6 48183193'], hasProfile: true })],
    renamedDevice,
    stored,
  );
  assert.deepEqual(plan.skipDeviceIds, ['old-marta']);
  assert.deepEqual(plan.relink, []);
}

{
  const stored: RenameHandoff[] = [{ shellId: 'old-marta', successorId: 'new-marta' }];
  const plan = planRenameHandoff([], [device('old-marta', [])], stored);
  assert.deepEqual(plan.handoffs, []);
}

{
  const stored: RenameHandoff[] = [{ shellId: 'old-marta', successorId: 'new-marta' }];
  const plan = planRenameHandoff(
    [],
    [
      device('old-marta', ['+31 6 48183193']),
      device('new-marta', []),
    ],
    stored,
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [
      martaLocal,
      local({
        contactId: 'row-new',
        deviceContactId: 'new-marta',
        phones: ['+31 6 48183193'],
      }),
    ],
    renamedDevice,
  );
  assert.deepEqual(plan.deleteContactIds, ['row-new']);
  assert.deepEqual(plan.relink, [{ contactId: 'row-marta', deviceContactId: 'new-marta' }]);
  assert.deepEqual(plan.membershipMoves, [{ fromContactId: 'row-new', toContactId: 'row-marta' }]);
  assert.deepEqual(contactReplacementsFromPlan(plan), [{ fromId: 'row-new', toId: 'row-marta' }]);
}

{
  const plan = planRenameHandoff(
    [
      local({ contactId: 'row-old', deviceContactId: 'old-marta', phones: ['+31 6 48183193'] }),
      local({
        contactId: 'row-new',
        deviceContactId: 'new-marta',
        phones: ['+31 6 48183193'],
        hasProfile: true,
      }),
    ],
    renamedDevice,
  );
  assert.deepEqual(plan.deleteContactIds, ['row-old']);
  assert.deepEqual(plan.relink, []);
  assert.deepEqual(plan.membershipMoves, [{ fromContactId: 'row-old', toContactId: 'row-new' }]);
  assert.deepEqual(contactReplacementsFromPlan(plan), [{ fromId: 'row-old', toId: 'row-new' }]);
}

{
  const plan = planRenameHandoff(
    [
      local({
        contactId: 'row-old',
        deviceContactId: 'old-marta',
        name: 'Marta',
        hasProfile: true,
      }),
      local({
        contactId: 'row-new',
        deviceContactId: 'new-marta',
        name: 'Marta Smith',
        phones: ['+31 6 48183193'],
      }),
    ],
    [device('old-marta', [], 'Marta'), device('new-marta', ['+31 6 48183193'], 'Marta Smith')],
  );
  assert.deepEqual(plan.handoffs, [{ shellId: 'old-marta', successorId: 'new-marta' }]);
  assert.deepEqual(plan.deleteContactIds, ['row-new']);
  assert.deepEqual(plan.relink, [{ contactId: 'row-old', deviceContactId: 'new-marta' }]);
  assert.deepEqual(plan.skipDeviceIds, ['old-marta']);
}

{
  const plan = planRenameHandoff(
    [local({ contactId: 'row-sam', deviceContactId: 'sam', name: 'Sam' })],
    [device('sam', [], 'Sam'), device('sam-smith', ['5550100'], 'Sam Smith'), device('sam-jones', ['5550199'], 'Sam Jones')],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [local({ contactId: 'row-bob', deviceContactId: 'bob', name: 'Bob' })],
    [device('bob', [], 'Bob'), device('alice', ['5550101'], 'Alice')],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [
      local({ contactId: 'row-sam', deviceContactId: 'sam', name: 'Sam' }),
      local({ contactId: 'row-samuel', deviceContactId: 'samuel', name: 'Sam' }),
    ],
    [
      device('sam', [], 'Sam'),
      device('samuel', [], 'Sam'),
      device('sam-smith', ['5550100'], 'Sam Smith'),
    ],
  );
  assert.deepEqual(plan.handoffs, []);
}

console.log('rename handoff tests passed');
