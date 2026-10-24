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

export type RenameHandoffPlan = {
  handoffs: RenameHandoff[];
  skipDeviceIds: string[];
  deleteContactIds: string[];
  relink: { contactId: string; deviceContactId: string }[];
  /** Copy list memberships before a renamed contact row is deleted. */
  membershipMoves: { fromContactId: string; toContactId: string }[];
};

function hasReachableAddress(contact: { phones: string[]; emails: string[] }): boolean {
  return contact.phones.some((phone) => phone.trim()) || contact.emails.some((email) => email.trim());
}

function sharesPhone(left: string[], right: string[]): boolean {
  return left.some((phone) => right.some((other) => phonesMatch(phone, other)));
}

function nameTokens(name: string): string[] {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 3);
}

/** A renamed card keeps at least one word of 3+ letters from the old name. */
function namesLookLikeRename(shellName: string, successorName: string): boolean {
  const shell = new Set(nameTokens(shellName));
  const successor = new Set(nameTokens(successorName));
  if (shell.size === 0 || successor.size === 0) return false;
  for (const token of shell) {
    if (successor.has(token)) return true;
  }
  return false;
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

/**
 * After a bad sync the old row no longer has the phone, so the move cannot be
 * traced by number. The leftover is an address-book card with no phone and no
 * email, plus exactly one numbered card that still shares a name word.
 * Several possible matches are left untouched.
 */
function detectStaleRenameHandoffs(
  local: LocalRenameContact[],
  device: DeviceRenameContact[],
  usedShells: Set<string>,
  usedSuccessors: Set<string>,
): RenameHandoff[] {
  const deviceById = new Map(device.map((contact) => [contact.id, contact]));
  const pairs: RenameHandoff[] = [];

  for (const row of local) {
    if (usedShells.has(row.deviceContactId) || hasReachableAddress(row)) continue;
    const shell = deviceById.get(row.deviceContactId);
    if (!shell || hasReachableAddress(shell)) continue;
    const shellName = shell.name.trim() || row.name.trim();
    if (!shellName) continue;

    const successors = device.filter((contact) => {
      if (contact.id === shell.id || usedSuccessors.has(contact.id)) return false;
      if (contact.phones.length === 0) return false;
      return namesLookLikeRename(shellName, contact.name);
    });
    if (successors.length !== 1) continue;
    pairs.push({ shellId: shell.id, successorId: successors[0]!.id });
  }

  const claimed = new Map<string, number>();
  for (const pair of pairs) {
    claimed.set(pair.successorId, (claimed.get(pair.successorId) ?? 0) + 1);
  }
  return pairs.filter((pair) => claimed.get(pair.successorId) === 1);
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
  const usedShells = new Set(detected.map((handoff) => handoff.shellId));
  const usedSuccessors = new Set(detected.map((handoff) => handoff.successorId));
  const handoffs = reconcileHandoffs(
    stored,
    [
      ...detected,
      ...detectStaleRenameHandoffs(local, device, usedShells, usedSuccessors),
    ],
    device,
  );
  const deleteContactIds: string[] = [];
  const relink: { contactId: string; deviceContactId: string }[] = [];
  const membershipMoves: { fromContactId: string; toContactId: string }[] = [];

  for (const handoff of handoffs) {
    const shellRow = local.find((row) => row.deviceContactId === handoff.shellId);
    const successorRow = local.find((row) => row.deviceContactId === handoff.successorId);
    if (shellRow && successorRow) {
      if (shellRow.hasProfile || !successorRow.hasProfile) {
        deleteContactIds.push(successorRow.contactId);
        membershipMoves.push({
          fromContactId: successorRow.contactId,
          toContactId: shellRow.contactId,
        });
        relink.push({ contactId: shellRow.contactId, deviceContactId: handoff.successorId });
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
    }
  }

  return {
    handoffs,
    skipDeviceIds: handoffs.map((handoff) => handoff.shellId),
    deleteContactIds,
    relink,
    membershipMoves,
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
