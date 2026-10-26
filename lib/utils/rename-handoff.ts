import { phonesMatch } from '@/lib/backup/relink';

export type DeviceRenameContact = {
  id: string;
  name: string;
  phones: string[];
  emails: string[];
};

export type LocalRenameContact = {
  contactId: string;
  deviceContactId: string;
  name: string;
  phones: string[];
  emails: string[];
  hasProfile: boolean;
};

export type RenameHandoff = {
  shellId: string;
  successorId: string;
};

export type KeptContactName = {
  contactId: string;
  displayName: string;
};

export type PhoneFieldCopy = {
  fromContactId: string;
  toContactId: string;
};

export type RenameHandoffPlan = {
  handoffs: RenameHandoff[];
  skipDeviceIds: string[];
  deleteContactIds: string[];
  relink: { contactId: string; deviceContactId: string }[];
  /** Copy list memberships before a renamed contact row is deleted. */
  membershipMoves: { fromContactId: string; toContactId: string }[];
  /** Name shown after the merge is the numbered contact's name. */
  keptNames: KeptContactName[];
  /** Phone fields move onto the kept row before the numbered row is deleted. */
  phoneCopies: PhoneFieldCopy[];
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
  const detected = detectRenameHandoffs(local, device);
  const deviceById = new Map(device.map((contact) => [contact.id, contact]));
  const handoffs = reconcileHandoffs(stored, detected, device);
  const deleteContactIds: string[] = [];
  const relink: { contactId: string; deviceContactId: string }[] = [];
  const membershipMoves: { fromContactId: string; toContactId: string }[] = [];
  const keptNames: KeptContactName[] = [];
  const phoneCopies: PhoneFieldCopy[] = [];

  for (const handoff of handoffs) {
    const shellRow = local.find((row) => row.deviceContactId === handoff.shellId);
    const successorRow = local.find((row) => row.deviceContactId === handoff.successorId);
    const successorName =
      deviceById.get(handoff.successorId)?.name.trim() || successorRow?.name.trim() || '';
    if (shellRow && successorRow) {
      if (shellRow.hasProfile || !successorRow.hasProfile) {
        deleteContactIds.push(successorRow.contactId);
        membershipMoves.push({
          fromContactId: successorRow.contactId,
          toContactId: shellRow.contactId,
        });
        relink.push({ contactId: shellRow.contactId, deviceContactId: handoff.successorId });
        if (successorName) {
          keptNames.push({ contactId: shellRow.contactId, displayName: successorName });
        }
        phoneCopies.push({
          fromContactId: successorRow.contactId,
          toContactId: shellRow.contactId,
        });
      } else {
        deleteContactIds.push(shellRow.contactId);
        membershipMoves.push({
          fromContactId: shellRow.contactId,
          toContactId: successorRow.contactId,
        });
      }
      continue;
    }
    if (shellRow) {
      relink.push({ contactId: shellRow.contactId, deviceContactId: handoff.successorId });
      if (successorName) {
        keptNames.push({ contactId: shellRow.contactId, displayName: successorName });
      }
    }
  }

  return {
    handoffs,
    skipDeviceIds: handoffs.map((handoff) => handoff.shellId),
    deleteContactIds,
    relink,
    membershipMoves,
    keptNames,
    phoneCopies,
  };
}

export type ContactReplacement = {
  fromId: string;
  toId: string;
};

/** Deleted contact ids mapped to the row that kept their notes and list memberships. */
export function contactReplacementsFromPlan(plan: RenameHandoffPlan): ContactReplacement[] {
  const deleted = new Set(plan.deleteContactIds);
  return plan.membershipMoves.flatMap((move) => {
    if (!deleted.has(move.fromContactId) || move.fromContactId === move.toContactId) return [];
    return [{ fromId: move.fromContactId, toId: move.toContactId }];
  });
}
