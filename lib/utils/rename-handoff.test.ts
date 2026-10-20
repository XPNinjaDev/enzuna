import assert from 'node:assert/strict';

import { planRenameHandoff, type LocalRenameContact, type RenameHandoff } from './rename-handoff';

function local(
  overrides: Partial<LocalRenameContact> & Pick<LocalRenameContact, 'contactId' | 'deviceContactId'>,
): LocalRenameContact {
  return {
    phones: [],
    emails: [],
    hasProfile: false,
    ...overrides,
  };
}

const martaLocal = local({
  contactId: 'row-marta',
  deviceContactId: 'old-marta',
  phones: ['+31 6 48183193'],
  hasProfile: true,
});

const renamedDevice = [
  { id: 'old-marta', phones: [], emails: [] },
  { id: 'new-marta', phones: ['+31 6 48183193'], emails: [] },
];

{
  const plan = planRenameHandoff([martaLocal], renamedDevice);
  assert.deepEqual(plan.handoffs, [{ shellId: 'old-marta', successorId: 'new-marta' }]);
  assert.deepEqual(plan.skipDeviceIds, ['old-marta']);
  assert.deepEqual(plan.deleteContactIds, []);
  assert.deepEqual(plan.relink, [{ contactId: 'row-marta', deviceContactId: 'new-marta' }]);
}

{
  const plan = planRenameHandoff(
    [local({ contactId: 'row-marta', deviceContactId: 'old-marta', phones: ['+31 6 48183193'] })],
    [
      { id: 'old-marta', phones: ['+31 6 48183193'], emails: [] },
      { id: 'new-marta', phones: ['+31 6 48183193'], emails: [] },
    ],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [martaLocal],
    [
      { id: 'old-marta', phones: [], emails: [] },
      { id: 'new-a', phones: ['+31 6 48183193'], emails: [] },
      { id: 'new-b', phones: ['31648183193'], emails: [] },
    ],
  );
  assert.deepEqual(plan.handoffs, []);
}

{
  const plan = planRenameHandoff(
    [local({ contactId: 'row-sam', deviceContactId: 'sam', phones: [] })],
    [
      { id: 'sam', phones: [], emails: [] },
      { id: 'sam-smith', phones: ['5550100'], emails: [] },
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
  const plan = planRenameHandoff([], [{ id: 'old-marta', phones: [], emails: [] }], stored);
  assert.deepEqual(plan.handoffs, []);
}

{
  const stored: RenameHandoff[] = [{ shellId: 'old-marta', successorId: 'new-marta' }];
  const plan = planRenameHandoff(
    [],
    [
      { id: 'old-marta', phones: ['+31 6 48183193'], emails: [] },
      { id: 'new-marta', phones: [], emails: [] },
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
}

console.log('rename handoff tests passed');
