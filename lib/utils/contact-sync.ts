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
    result.jobTitle = patch.jobTitle?.trim() || undefined;
  } else if (existing?.jobTitle) {
    result.jobTitle = existing.jobTitle;
  }

  if (patch.company !== undefined) {
    result.company = patch.company?.trim() || undefined;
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
