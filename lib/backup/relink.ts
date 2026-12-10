import {
  emailsFromDevice,
  normalizePhoneDigits,
  parseJsonArray,
  phonesFromDevice,
  type StoredEmail,
  type StoredPhone,
} from '@/lib/utils/contact-sync';

export type RelinkDeviceContact = {
  id: string;
  displayName: string;
  phones: string[];
  emails: string[];
  photoUri: string | null;
};

export type RelinkImportedContact = {
  id: string;
  deviceContactId: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  phonesJson: string | null;
  emailsJson: string | null;
  photoUri?: string | null;
};

export type RelinkUpdate = {
  contactId: string;
  deviceContactId: string;
  photoUri: string | null;
};

type DeviceContactLike = {
  id?: string;
  name?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  phoneNumbers?: { label?: string; number?: string; isPrimary?: boolean; id?: string }[];
  emails?: { label?: string; email?: string; isPrimary?: boolean; id?: string }[];
  image?: { uri?: string };
};

function trimName(value: string | undefined): string {
  return value?.trim() ?? '';
}

export function deviceDisplayName(contact: DeviceContactLike): string {
  const structured = [contact.firstName, contact.middleName, contact.lastName]
    .map((part) => trimName(part))
    .filter(Boolean)
    .join(' ');
  if (structured) return structured;
  return trimName(contact.name);
}

export function deviceContactToRelinkTarget(contact: DeviceContactLike): RelinkDeviceContact | null {
  const id = contact.id?.trim();
  if (!id) return null;
  const displayName = deviceDisplayName(contact);
  if (!displayName) return null;
  return {
    id,
    displayName,
    phones: phonesFromDevice(contact.phoneNumbers).map((phone) => phone.number),
    emails: emailsFromDevice(contact.emails).map((email) => email.email),
    photoUri: contact.image?.uri?.trim() || null,
  };
}

function normalizeEmail(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toLowerCase();
  return trimmed ? trimmed : null;
}

function normalizeName(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toLowerCase().replace(/\s+/g, ' ');
  return trimmed ? trimmed : null;
}

function importedPhoneNumbers(contact: RelinkImportedContact): string[] {
  const fromJson = parseJsonArray<StoredPhone>(contact.phonesJson).map((phone) => phone.number);
  return [...fromJson, contact.phone].filter((value): value is string => Boolean(value?.trim()));
}

function importedEmails(contact: RelinkImportedContact): string[] {
  const fromJson = parseJsonArray<StoredEmail>(contact.emailsJson).map((email) => email.email);
  return [...fromJson, contact.email].filter((value): value is string => Boolean(value?.trim()));
}

function uniqueIndex(entries: { key: string; contact: RelinkDeviceContact }[]): Map<string, RelinkDeviceContact> {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    counts.set(entry.key, (counts.get(entry.key) ?? 0) + 1);
  }

  const index = new Map<string, RelinkDeviceContact>();
  for (const entry of entries) {
    if ((counts.get(entry.key) ?? 0) !== 1) continue;
    index.set(entry.key, entry.contact);
  }
  return index;
}

function phoneDigits(value: string): string {
  return normalizePhoneDigits(value).replace(/^\+/, '');
}

function phoneDigitsMatch(left: string, right: string): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 7 && right.length >= 7) {
    return left.endsWith(right) || right.endsWith(left);
  }
  return false;
}

/** Last 7 digits, or the whole number when shorter. Matching phones always share this key. */
function phoneMatchKey(digits: string): string {
  if (!digits) return '';
  return digits.length >= 7 ? digits.slice(-7) : digits;
}

export function phonesMatch(a: string, b: string): boolean {
  return phoneDigitsMatch(phoneDigits(a), phoneDigits(b));
}

type IndexedDevicePhoneContact = {
  contact: RelinkDeviceContact;
  digits: string[];
};

function buildDevicePhoneIndex(
  deviceContacts: RelinkDeviceContact[],
): Map<string, IndexedDevicePhoneContact[]> {
  const index = new Map<string, IndexedDevicePhoneContact[]>();
  for (const contact of deviceContacts) {
    if (contact.phones.length === 0) continue;
    const digits: string[] = [];
    const seenKeys = new Set<string>();
    for (const phone of contact.phones) {
      const normalized = phoneDigits(phone);
      if (!normalized) continue;
      digits.push(normalized);
      const key = phoneMatchKey(normalized);
      if (key) seenKeys.add(key);
    }
    if (digits.length === 0) continue;
    const entry: IndexedDevicePhoneContact = { contact, digits };
    for (const key of seenKeys) {
      const bucket = index.get(key);
      if (bucket) bucket.push(entry);
      else index.set(key, [entry]);
    }
  }
  return index;
}

function uniquePhoneMatch(
  importedPhones: string[],
  phonesByKey: Map<string, IndexedDevicePhoneContact[]>,
  claimed: Set<string>,
): RelinkDeviceContact | null {
  let match: RelinkDeviceContact | null = null;
  for (const importedPhone of importedPhones) {
    const left = phoneDigits(importedPhone);
    const key = phoneMatchKey(left);
    if (!key) continue;
    for (const candidate of phonesByKey.get(key) ?? []) {
      if (claimed.has(candidate.contact.id) || candidate.contact === match) continue;
      if (!candidate.digits.some((right) => phoneDigitsMatch(left, right))) continue;
      if (match) return null;
      match = candidate.contact;
    }
  }
  return match;
}

export function matchImportedContacts(
  imported: RelinkImportedContact[],
  deviceContacts: RelinkDeviceContact[],
): RelinkUpdate[] {
  const deviceById = new Map<string, RelinkDeviceContact>();
  const emailEntries: { key: string; contact: RelinkDeviceContact }[] = [];
  const nameEntries: { key: string; contact: RelinkDeviceContact }[] = [];

  for (const contact of deviceContacts) {
    deviceById.set(contact.id, contact);
    for (const email of contact.emails) {
      const key = normalizeEmail(email);
      if (key) emailEntries.push({ key, contact });
    }
    const nameKey = normalizeName(contact.displayName);
    if (nameKey) nameEntries.push({ key: nameKey, contact });
  }

  const emailIndex = uniqueIndex(emailEntries);
  const nameIndex = uniqueIndex(nameEntries);
  let phonesByKey: Map<string, IndexedDevicePhoneContact[]> | null = null;

  const claimed = new Set<string>();
  const updates: RelinkUpdate[] = [];
  const matchedIds = new Set<string>();

  const claim = (device: RelinkDeviceContact | undefined): RelinkDeviceContact | null => {
    if (!device || claimed.has(device.id)) return null;
    claimed.add(device.id);
    return device;
  };

  for (const row of imported) {
    const device = claim(deviceById.get(row.deviceContactId));
    if (!device) continue;
    updates.push({
      contactId: row.id,
      deviceContactId: device.id,
      photoUri: device.photoUri,
    });
    matchedIds.add(row.id);
  }

  for (const row of imported) {
    if (matchedIds.has(row.id)) continue;

    if (!phonesByKey) {
      phonesByKey = buildDevicePhoneIndex(deviceContacts);
    }

    let device: RelinkDeviceContact | null = uniquePhoneMatch(
      importedPhoneNumbers(row),
      phonesByKey,
      claimed,
    );
    if (device) {
      claimed.add(device.id);
    }

    if (!device) {
      for (const email of importedEmails(row)) {
        const key = normalizeEmail(email);
        if (!key) continue;
        device = claim(emailIndex.get(key));
        if (device) break;
      }
    }

    if (!device) {
      const nameKey = normalizeName(row.displayName);
      if (nameKey) device = claim(nameIndex.get(nameKey));
    }

    if (!device) continue;

    updates.push({
      contactId: row.id,
      deviceContactId: device.id,
      photoUri: device.photoUri,
    });
    matchedIds.add(row.id);
  }

  return updates;
}
