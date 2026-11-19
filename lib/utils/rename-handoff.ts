import { phonesMatch } from '@/lib/backup/relink';
import { normalizePhoneDigits } from '@/lib/utils/contact-sync';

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

/** Last 7 digits, or the whole number when it is shorter. Same key means phonesMatch can be true. */
function phoneMatchKey(phone: string): string {
  const digits = normalizePhoneDigits(phone).replace(/^\+/, '');
  if (!digits) return '';
  return digits.length >= 7 ? digits.slice(-7) : digits;
}

function devicePhoneIndex(device: DeviceRenameContact[]): Map<string, DeviceRenameContact[]> {
  const index = new Map<string, DeviceRenameContact[]>();
  for (const contact of device) {
    const seen = new Set<string>();
    for (const phone of contact.phones) {
      const key = phoneMatchKey(phone);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const bucket = index.get(key);
      if (bucket) bucket.push(contact);
      else index.set(key, [contact]);
    }
  }
  return index;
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
  const phonesByKey = devicePhoneIndex(device);
  const usedSuccessors = new Set<string>();
  const handoffs: RenameHandoff[] = [];

  for (const row of local) {
    if (row.phones.length === 0) continue;
    const shell = deviceById.get(row.deviceContactId);
    if (!shell || hasReachableAddress(shell)) continue;

    const successors = new Map<string, DeviceRenameContact>();
    for (const phone of row.phones) {
      const key = phoneMatchKey(phone);
      if (!key) continue;
      for (const contact of phonesByKey.get(key) ?? []) {
        if (contact.id === shell.id || successors.has(contact.id)) continue;
        if (!sharesPhone(row.phones, contact.phones)) continue;
        successors.set(contact.id, contact);
      }
    }
    if (successors.size !== 1) continue;
    const successor = [...successors.values()][0];
    if (!successor || usedSuccessors.has(successor.id)) continue;
    const successorId = successor.id;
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
