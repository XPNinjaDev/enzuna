import { personRecency } from '../database/people-order';

export type StoredPhone = {
  label: string;
  number: string;
  isPrimary?: boolean;
  id?: string;
};

export type StoredEmail = {
  label: string;
  email: string;
  isPrimary?: boolean;
  id?: string;
};

export type StoredAddress = {
  label: string;
  formatted: string;
  street?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
};

export type StoredUrl = {
  label: string;
  url: string;
};

export type ContactFieldPatch = {
  phones?: StoredPhone[];
  emails?: StoredEmail[];
  jobTitle?: string | null;
  company?: string | null;
  birthdayDay?: number | null;
  birthdayMonth?: number | null;
  birthdayYear?: number | null;
};

type DevicePhone = {
  label?: string;
  number?: string;
  isPrimary?: boolean;
  id?: string;
};

type DeviceEmail = {
  label?: string;
  email?: string;
  isPrimary?: boolean;
  id?: string;
};

type DeviceAddress = {
  label?: string;
  street?: string;
  city?: string;
  region?: string;
  postalCode?: string;
  country?: string;
};

type DeviceUrl = {
  label?: string;
  url?: string;
};

const DEFAULT_PHONE_LABEL = 'mobile';
const DEFAULT_EMAIL_LABEL = 'home';

export function pickPrimaryPhone(phones: StoredPhone[]): StoredPhone | null {
  if (phones.length === 0) return null;
  return phones.find((phone) => phone.isPrimary) ?? phones[0];
}

export function pickPrimaryEmail(emails: StoredEmail[]): StoredEmail | null {
  if (emails.length === 0) return null;
  return emails.find((email) => email.isPrimary) ?? emails[0];
}

export function normalizePhoneDigits(number: string): string {
  const trimmed = number.trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  return hasPlus ? `+${digits}` : digits;
}

function phoneDedupeScore(phone: StoredPhone): number {
  if (phone.isPrimary) return 2;
  if (phone.id) return 1;
  return 0;
}

export function dedupePhones(phones: StoredPhone[]): StoredPhone[] {
  const byKey = new Map<string, StoredPhone[]>();

  for (const phone of phones) {
    const key = normalizePhoneDigits(phone.number);
    const group = byKey.get(key) ?? [];
    group.push(phone);
    byKey.set(key, group);
  }

  const merged: StoredPhone[] = [];
  for (const group of byKey.values()) {
    if (group.length === 1) {
      merged.push(group[0]!);
      continue;
    }

    const winner = group.reduce((best, current) =>
      phoneDedupeScore(current) > phoneDedupeScore(best) ? current : best,
    );
    const idFromGroup = group.find((entry) => entry.id)?.id;
    merged.push({
      ...winner,
      id: winner.id ?? idFromGroup,
    });
  }

  if (merged.length === 0) return [];

  const primaryIndex = merged.findIndex((phone) => phone.isPrimary);
  return merged.map((phone, index) => ({
    ...phone,
    isPrimary: primaryIndex >= 0 ? index === primaryIndex : index === 0,
  }));
}

export function attachDevicePhoneIds(
  phones: StoredPhone[],
  devicePhones: DevicePhone[] | undefined,
): StoredPhone[] {
  if (!devicePhones?.length) return phones;

  const deviceByDigits = new Map<string, DevicePhone>();
  for (const phone of devicePhones) {
    const number = phone.number?.trim();
    if (!number) continue;
    const key = normalizePhoneDigits(number);
    if (!deviceByDigits.has(key)) {
      deviceByDigits.set(key, phone);
    }
  }

  return phones.map((phone) => {
    if (phone.id) return phone;
    const match = deviceByDigits.get(normalizePhoneDigits(phone.number));
    if (match?.id) return { ...phone, id: match.id };
    return phone;
  });
}

export function phonesFromDevice(phoneNumbers: DevicePhone[] | undefined): StoredPhone[] {
  if (!phoneNumbers?.length) return [];
  return dedupePhones(
    phoneNumbers
      .map((phone) => ({
        label: phone.label?.trim() || DEFAULT_PHONE_LABEL,
        number: phone.number?.trim() ?? '',
        isPrimary: phone.isPrimary,
        id: phone.id,
      }))
      .filter((phone) => phone.number.length > 0),
  );
}

export function emailsFromDevice(emails: DeviceEmail[] | undefined): StoredEmail[] {
  if (!emails?.length) return [];
  return emails
    .map((email) => ({
      label: email.label?.trim() || DEFAULT_EMAIL_LABEL,
      email: email.email?.trim() ?? '',
      isPrimary: email.isPrimary,
      id: email.id,
    }))
    .filter((entry) => entry.email.length > 0);
}

export function formatAddress(address: DeviceAddress): string {
  const parts = [
    address.street,
    address.city,
    address.region,
    address.postalCode,
    address.country,
  ]
    .map((part) => part?.trim())
    .filter(Boolean);
  return parts.join(', ');
}

export function addressesFromDevice(addresses: DeviceAddress[] | undefined): StoredAddress[] {
  if (!addresses?.length) return [];
  return addresses
    .map((address) => ({
      label: address.label?.trim() || 'home',
      formatted: formatAddress(address),
      street: address.street?.trim(),
      city: address.city?.trim(),
      region: address.region?.trim(),
      postalCode: address.postalCode?.trim(),
      country: address.country?.trim(),
    }))
    .filter((address) => address.formatted.length > 0);
}

export function urlsFromDevice(urlAddresses: DeviceUrl[] | undefined): StoredUrl[] {
  if (!urlAddresses?.length) return [];
  return urlAddresses
    .map((entry) => ({
      label: entry.label?.trim() || 'homepage',
      url: entry.url?.trim() ?? '',
    }))
    .filter((entry) => entry.url.length > 0);
}

export function parseJsonArray<T>(value: string | null | undefined): T[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function serializeJsonArray<T>(items: T[]): string | null {
  if (items.length === 0) return null;
  return JSON.stringify(items);
}

export function normalizePhonesForSave(phones: StoredPhone[]): StoredPhone[] {
  const cleaned = phones
    .map((phone) => ({
      ...phone,
      label: phone.label.trim() || DEFAULT_PHONE_LABEL,
      number: phone.number.trim(),
    }))
    .filter((phone) => phone.number.length > 0);

  return dedupePhones(cleaned);
}

export function normalizeEmailsForSave(emails: StoredEmail[]): StoredEmail[] {
  const cleaned = emails
    .map((email) => ({
      ...email,
      label: email.label.trim() || DEFAULT_EMAIL_LABEL,
      email: email.email.trim(),
    }))
    .filter((entry) => entry.email.length > 0);

  if (cleaned.length === 0) return [];

  const primaryIndex = cleaned.findIndex((entry) => entry.isPrimary);
  return cleaned.map((entry, index) => ({
    ...entry,
    isPrimary: primaryIndex >= 0 ? index === primaryIndex : index === 0,
  }));
}

export function storageMonthFromDevice(month: number | undefined): number | null {
  if (month == null) return null;
  return month + 1;
}

export function deviceMonthFromStorage(month: number | null | undefined): number | undefined {
  if (month == null) return undefined;
  return month - 1;
}

export function buildDeviceBirthday(
  day: number | null | undefined,
  month: number | null | undefined,
  year: number | null | undefined,
): { day: number; month: number; year?: number } | undefined {
  if (day == null || month == null) return undefined;
  const birthday: { day: number; month: number; year?: number } = {
    day,
    month: deviceMonthFromStorage(month)!,
  };
  if (year != null) birthday.year = year;
  return birthday;
}

export function buildDeviceContactPatch(
  patch: ContactFieldPatch,
  existing?: {
    phoneNumbers?: DevicePhone[];
    emails?: DeviceEmail[];
    jobTitle?: string;
    company?: string;
    birthday?: { day?: number; month?: number; year?: number };
  },
): {
  phoneNumbers?: DevicePhone[];
  emails?: DeviceEmail[];
  jobTitle?: string;
  company?: string;
  birthday?: { day: number; month: number; year?: number };
} {
  const result: {
    phoneNumbers?: DevicePhone[];
    emails?: DeviceEmail[];
    jobTitle?: string;
    company?: string;
    birthday?: { day: number; month: number; year?: number };
  } = {};

  if (patch.phones !== undefined) {
    result.phoneNumbers = normalizePhonesForSave(patch.phones).map((phone) => ({
      label: phone.label,
      number: phone.number,
      isPrimary: phone.isPrimary,
      id: phone.id,
    }));
  } else if (existing?.phoneNumbers) {
    result.phoneNumbers = existing.phoneNumbers;
  }

  if (patch.emails !== undefined) {
    result.emails = normalizeEmailsForSave(patch.emails).map((email) => ({
      label: email.label,
      email: email.email,
      isPrimary: email.isPrimary,
      id: email.id,
    }));
  } else if (existing?.emails) {
    result.emails = existing.emails;
  }

  if (patch.jobTitle !== undefined) {
    result.jobTitle = patch.jobTitle?.trim() ?? '';
  } else if (existing?.jobTitle) {
    result.jobTitle = existing.jobTitle;
  }

  if (patch.company !== undefined) {
    result.company = patch.company?.trim() ?? '';
  } else if (existing?.company) {
    result.company = existing.company;
  }

  const birthdayTouched =
    patch.birthdayDay !== undefined ||
    patch.birthdayMonth !== undefined ||
    patch.birthdayYear !== undefined;

  if (birthdayTouched) {
    const birthday = buildDeviceBirthday(
      patch.birthdayDay,
      patch.birthdayMonth,
      patch.birthdayYear,
    );
    if (birthday) result.birthday = birthday;
  } else if (existing?.birthday?.day != null && existing.birthday.month != null) {
    result.birthday = {
      day: existing.birthday.day,
      month: existing.birthday.month,
      year: existing.birthday.year,
    };
  }

  return result;
}

export type StoredBirthday = {
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
};

/**
 * Device contact sync can drop a birthday that was just written (the read-back
 * still has the previous value). When that happens, write the patch birthday
 * back to the local row.
 */
export function birthdayRestorePatch(
  patch: ContactFieldPatch,
  refreshed: StoredBirthday | null,
): ContactFieldPatch | null {
  if (!refreshed) return null;
  const touched =
    patch.birthdayDay !== undefined ||
    patch.birthdayMonth !== undefined ||
    patch.birthdayYear !== undefined;
  if (!touched) return null;

  const expected: StoredBirthday = {
    birthdayDay: patch.birthdayDay !== undefined ? patch.birthdayDay : refreshed.birthdayDay,
    birthdayMonth:
      patch.birthdayMonth !== undefined ? patch.birthdayMonth : refreshed.birthdayMonth,
    birthdayYear: patch.birthdayYear !== undefined ? patch.birthdayYear : refreshed.birthdayYear,
  };

  if (
    refreshed.birthdayDay === expected.birthdayDay &&
    refreshed.birthdayMonth === expected.birthdayMonth &&
    refreshed.birthdayYear === expected.birthdayYear
  ) {
    return null;
  }

  return expected;
}

export type ContactReadback = StoredBirthday & {
  jobTitle: string | null;
  company: string | null;
  phones: StoredPhone[];
  emails: StoredEmail[];
};

function nullableText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function phoneIdentity(phone: StoredPhone): string {
  return `${phone.label.trim().toLowerCase()}|${normalizePhoneDigits(phone.number)}|${phone.isPrimary ? '1' : '0'}`;
}

function emailIdentity(email: StoredEmail): string {
  return `${email.label.trim().toLowerCase()}|${email.email.trim().toLowerCase()}|${email.isPrimary ? '1' : '0'}`;
}

function sameIdentities(left: string[], right: string[]): boolean {
  if (left.length !== right.length) return false;
  const sortedLeft = [...left].sort();
  const sortedRight = [...right].sort();
  return sortedLeft.every((value, index) => value === sortedRight[index]);
}

/**
 * Address-book read-back can miss a value that was just written. Phone, email,
 * job title, company, and birthday are all written back locally when that happens.
 */
export function contactReadbackRestorePatch(
  patch: ContactFieldPatch,
  refreshed: ContactReadback | null,
): ContactFieldPatch | null {
  if (!refreshed) return null;

  const restore: ContactFieldPatch = {};
  const birthday = birthdayRestorePatch(patch, refreshed);
  if (birthday) Object.assign(restore, birthday);

  if (patch.jobTitle !== undefined && nullableText(patch.jobTitle) !== nullableText(refreshed.jobTitle)) {
    restore.jobTitle = nullableText(patch.jobTitle);
  }
  if (patch.company !== undefined && nullableText(patch.company) !== nullableText(refreshed.company)) {
    restore.company = nullableText(patch.company);
  }
  if (
    patch.phones !== undefined &&
    !sameIdentities(
      normalizePhonesForSave(patch.phones).map(phoneIdentity),
      normalizePhonesForSave(refreshed.phones).map(phoneIdentity),
    )
  ) {
    restore.phones = normalizePhonesForSave(patch.phones);
  }
  if (
    patch.emails !== undefined &&
    !sameIdentities(
      normalizeEmailsForSave(patch.emails).map(emailIdentity),
      normalizeEmailsForSave(refreshed.emails).map(emailIdentity),
    )
  ) {
    restore.emails = normalizeEmailsForSave(patch.emails);
  }

  return Object.keys(restore).length > 0 ? restore : null;
}

/**
 * A blank organization on the device must not erase a company or job title
 * that exists only in Enzuna. A non-blank device value still wins.
 */
export function mergeOrganizationFromDevice(
  local: { company: string | null; jobTitle: string | null } | null,
  device: { company?: string | null; jobTitle?: string | null },
): { company: string | null; jobTitle: string | null } {
  const deviceCompany = nullableText(device.company);
  const deviceJobTitle = nullableText(device.jobTitle);
  if (!local) {
    return { company: deviceCompany, jobTitle: deviceJobTitle };
  }
  return {
    company: deviceCompany ?? local.company,
    jobTitle: deviceJobTitle ?? local.jobTitle,
  };
}

/** Heuristic: legacy rows used display name as device_contact_id when no OS id existed. */
export function canPushToDevice(deviceContactId: string): boolean {
  const trimmed = deviceContactId.trim();
  if (!trimmed) return false;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) {
    return true;
  }
  if (/^\d+$/.test(trimmed)) return true;
  if (trimmed.includes(':')) return true;
  return false;
}

/** Lowercased, whitespace-collapsed name used to detect same-named duplicates. */
export function normalizeNameKey(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Minimal shape required to group duplicate people for display. */
export type GroupablePerson = {
  id: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  phones: StoredPhone[];
  emails: StoredEmail[];
  profileId: string | null;
  profileUpdatedAt: string | null;
  updatedAt: string;
};

function dedupeEmailsByValue(emails: StoredEmail[]): StoredEmail[] {
  const seen = new Set<string>();
  const out: StoredEmail[] = [];
  for (const email of emails) {
    const key = (email.email ?? '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(email);
  }
  if (out.length === 0) return [];
  const primaryIndex = out.findIndex((email) => email.isPrimary);
  return out.map((email, index) => ({
    ...email,
    isPrimary: primaryIndex >= 0 ? index === primaryIndex : index === 0,
  }));
}

/**
 * Collapses duplicate device contacts into one displayed entry per real person.
 *
 * Matching: two contacts merge when they share a normalized phone number, OR when
 * they share an identical normalized name and at least one of them has no phone.
 * Phone-less contacts attach to a single name "anchor" (preferring a phoned, then a
 * profiled, then a more recently updated record), so distinct same-named people with
 * different phone numbers stay separate. Nothing is mutated or deleted; this only
 * affects what is shown. Each returned item carries `mergedCount` (hidden duplicates).
 */
export function groupDuplicatePeople<T extends GroupablePerson>(
  items: T[],
): (T & { mergedCount: number; sourceContactIds: string[] })[] {
  const n = items.length;
  if (n <= 1) {
    return items.map((item) => ({ ...item, mergedCount: 0, sourceContactIds: [item.id] }));
  }

  const parent = Array.from({ length: n }, (_, index) => index);
  const find = (x: number): number => {
    let root = x;
    while (parent[root] !== root) root = parent[root]!;
    let cursor = x;
    while (parent[cursor] !== root) {
      const next = parent[cursor]!;
      parent[cursor] = root;
      cursor = next;
    }
    return root;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const phoneKeysOf = (item: T): string[] => {
    const keys = new Set<string>();
    for (const phone of item.phones ?? []) {
      const digits = normalizePhoneDigits(phone.number ?? '');
      if (digits) keys.add(digits);
    }
    if (item.phone) {
      const digits = normalizePhoneDigits(item.phone);
      if (digits) keys.add(digits);
    }
    return [...keys];
  };
  const hasPhone = (item: T): boolean => phoneKeysOf(item).length > 0;
  const recencyKey = (item: T): string => item.profileUpdatedAt ?? item.updatedAt ?? '';

  // Step 1: union contacts that share a normalized phone number.
  const phoneToIndex = new Map<string, number>();
  items.forEach((item, index) => {
    for (const key of phoneKeysOf(item)) {
      const existing = phoneToIndex.get(key);
      if (existing === undefined) {
        phoneToIndex.set(key, index);
      } else {
        union(existing, index);
      }
    }
  });

  // Step 2: attach phone-less contacts to the best anchor sharing their name.
  const byName = new Map<string, number[]>();
  items.forEach((item, index) => {
    const key = normalizeNameKey(item.displayName);
    if (!key) return;
    const list = byName.get(key) ?? [];
    list.push(index);
    byName.set(key, list);
  });

  const anchorScore = (item: T): number => (hasPhone(item) ? 2 : 0) + (item.profileId ? 1 : 0);

  for (const indices of byName.values()) {
    if (indices.length < 2) continue;
    let anchor = indices[0]!;
    for (const index of indices) {
      const candidate = items[index]!;
      const current = items[anchor]!;
      const candidateScore = anchorScore(candidate);
      const currentScore = anchorScore(current);
      if (
        candidateScore > currentScore ||
        (candidateScore === currentScore && recencyKey(candidate) > recencyKey(current))
      ) {
        anchor = index;
      }
    }
    for (const index of indices) {
      if (index === anchor) continue;
      if (!hasPhone(items[index]!)) union(index, anchor);
    }
  }

  // Collect union groups.
  const groups = new Map<number, number[]>();
  for (let index = 0; index < n; index++) {
    const root = find(index);
    const list = groups.get(root) ?? [];
    list.push(index);
    groups.set(root, list);
  }

  const primaryScore = (item: T): number => (item.profileId ? 2 : 0) + (hasPhone(item) ? 1 : 0);

  const collected: { item: T & { mergedCount: number; sourceContactIds: string[] }; order: number }[] = [];
  for (const indices of groups.values()) {
    let primaryIndex = indices[0]!;
    for (const index of indices) {
      const candidate = items[index]!;
      const current = items[primaryIndex]!;
      const candidateScore = primaryScore(candidate);
      const currentScore = primaryScore(current);
      if (
        candidateScore > currentScore ||
        (candidateScore === currentScore && recencyKey(candidate) > recencyKey(current))
      ) {
        primaryIndex = index;
      }
    }

    const primary = items[primaryIndex]!;
    const orderedMembers = [
      primary,
      ...indices.filter((index) => index !== primaryIndex).map((index) => items[index]!),
    ];
    // The opened card stays the profiled row. Recently updated reads these
    // timestamps, so they follow the latest edit among the merged rows.
    const latestEdit = orderedMembers.reduce((best, member) =>
      personRecency(member.profileUpdatedAt, member.updatedAt) >
      personRecency(best.profileUpdatedAt, best.updatedAt)
        ? member
        : best,
    );
    const mergedPhones = dedupePhones(orderedMembers.flatMap((member) => member.phones ?? []));
    const mergedEmails = dedupeEmailsByValue(orderedMembers.flatMap((member) => member.emails ?? []));
    const primaryPhone = pickPrimaryPhone(mergedPhones);
    const primaryEmail = pickPrimaryEmail(mergedEmails);

    collected.push({
      item: {
        ...primary,
        updatedAt: latestEdit.updatedAt,
        profileUpdatedAt: latestEdit.profileUpdatedAt,
        phones: mergedPhones,
        emails: mergedEmails,
        phone: primaryPhone?.number ?? primary.phone ?? null,
        email: primaryEmail?.email ?? primary.email ?? null,
        mergedCount: indices.length - 1,
        sourceContactIds: orderedMembers.map((member) => member.id),
      },
      order: Math.min(...indices),
    });
  }

  collected.sort((a, b) => a.order - b.order);
  return collected.map((entry) => entry.item);
}

/** A grouped person belongs to a list when any of its source contacts does. */
export function groupIncludesMember(
  sourceContactIds: readonly string[],
  memberIds: ReadonlySet<string>,
): boolean {
  return sourceContactIds.some((id) => memberIds.has(id));
}
