import { phonesMatch } from '@/lib/backup/relink';

export type DeviceRenameContact = {
  id: string;
  phones: string[];
  emails: string[];
};

export type LocalRenameContact = {
  contactId: string;
  deviceContactId: string;
  phones: string[];
  emails: string[];
  hasProfile: boolean;
};

export type RenameHandoff = {
  shellId: string;
  successorId: string;
};

export type RenameHandoffPlan = {
  handoffs: RenameHandoff[];
  skipDeviceIds: string[];
  deleteContactIds: string[];
  relink: { contactId: string; deviceContactId: string }[];
};

function hasReachableAddress(contact: { phones: string[]; emails: string[] }): boolean {
  return contact.phones.some((phone) => phone.trim()) || contact.emails.some((email) => email.trim());
}

function sharesPhone(left: string[], right: string[]): boolean {
  return left.some((phone) => right.some((other) => phonesMatch(phone, other)));
}

/**
 * A phone rename can leave the old Android contact id behind with no number,
 * and put the number on a new contact id. The old id is a shell.
 */
function detectRenameHandoffs(
  local: LocalRenameContact[],
  device: DeviceRenameContact[],
): RenameHandoff[] {
  const deviceById = new Map(device.map((contact) => [contact.id, contact]));
  const usedSuccessors = new Set<string>();
  const handoffs: RenameHandoff[] = [];

  for (const row of local) {
    if (row.phones.length === 0) continue;
    const shell = deviceById.get(row.deviceContactId);
    if (!shell || hasReachableAddress(shell)) continue;

    const successors = device.filter(
      (contact) => contact.id !== shell.id && sharesPhone(row.phones, contact.phones),
    );
    if (successors.length !== 1) continue;
    const successorId = successors[0]!.id;
    if (usedSuccessors.has(successorId)) continue;
    usedSuccessors.add(successorId);
    handoffs.push({ shellId: shell.id, successorId });
  }

  return handoffs;
}

function reconcileHandoffs(
  stored: RenameHandoff[],
  detected: RenameHandoff[],
  device: DeviceRenameContact[],
): RenameHandoff[] {
  const deviceById = new Map(device.map((contact) => [contact.id, contact]));
  const byShell = new Map<string, RenameHandoff>();
  for (const handoff of stored) byShell.set(handoff.shellId, handoff);
  for (const handoff of detected) byShell.set(handoff.shellId, handoff);

  const active: RenameHandoff[] = [];
  for (const handoff of byShell.values()) {
    const shell = deviceById.get(handoff.shellId);
    const successor = deviceById.get(handoff.successorId);
    if (!shell || !successor) continue;
    if (hasReachableAddress(shell)) continue;
    active.push(handoff);
  }
  return active;
}

export function planRenameHandoff(
  local: LocalRenameContact[],
  device: DeviceRenameContact[],
  stored: RenameHandoff[] = [],
): RenameHandoffPlan {
  const handoffs = reconcileHandoffs(stored, detectRenameHandoffs(local, device), device);
  const deleteContactIds: string[] = [];
  const relink: { contactId: string; deviceContactId: string }[] = [];

  for (const handoff of handoffs) {
    const shellRow = local.find((row) => row.deviceContactId === handoff.shellId);
    const successorRow = local.find((row) => row.deviceContactId === handoff.successorId);
    if (shellRow && successorRow) {
      if (shellRow.hasProfile || !successorRow.hasProfile) {
        deleteContactIds.push(successorRow.contactId);
        relink.push({ contactId: shellRow.contactId, deviceContactId: handoff.successorId });
      } else {
        deleteContactIds.push(shellRow.contactId);
      }
      continue;
    }
    if (shellRow) {
      relink.push({ contactId: shellRow.contactId, deviceContactId: handoff.successorId });
    }
  }

  return {
    handoffs,
    skipDeviceIds: handoffs.map((handoff) => handoff.shellId),
    deleteContactIds,
    relink,
  };
}
