import { applyContactRelinkFromDeviceData } from '@/lib/backup/restore';
import { staleDeviceContactIdsToPrune } from '@/lib/backup/prune';
import { deviceContactToRelinkTarget, type RelinkDeviceContact } from '@/lib/backup/relink';
import { getDatabase } from '@/lib/database';
import { mapProfileRow, type PersonProfile } from '@/lib/database/profiles';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { createId } from '@/lib/utils/id';
import { lastTouchIsoDate } from '@/lib/utils/dates';
import {
  addressesFromDevice,
  attachDevicePhoneIds,
  buildDeviceContactPatch,
  contactReadbackRestorePatch,
  mergeOrganizationFromDevice,
  canPushToDevice,
  dedupePhones,
  emailsFromDevice,
  groupDuplicatePeople,
  normalizeEmailsForSave,
  normalizePhonesForSave,
  parseJsonArray,
  phonesFromDevice,
  pickPrimaryEmail,
  pickPrimaryPhone,
  serializeJsonArray,
  storageMonthFromDevice,
  type ContactFieldPatch,
  type StoredAddress,
  type StoredEmail,
  type StoredPhone,
  type StoredUrl,
  urlsFromDevice,
} from '@/lib/utils/contact-sync';

export type ContactRow = {
  id: string;
  deviceContactId: string;
  displayName: string;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  phones: StoredPhone[];
  emails: StoredEmail[];
  company: string | null;
  jobTitle: string | null;
  department: string | null;
  nickname: string | null;
  addresses: StoredAddress[];
  urls: StoredUrl[];
  photoUri: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
  updatedAt: string;
};

export type PeopleListItem = ContactRow & {
  profileId: string | null;
  lastMetDate: string | null;
  lastContactedDate: string | null;
  profileUpdatedAt: string | null;
  /** Number of duplicate device contacts collapsed into this entry for display. */
  mergedCount?: number;
};

export type SortMode = 'az' | 'last_met' | 'recent';

export type SyncContactsResult = {
  permissionDenied: boolean;
  syncedCount: number;
  deletedCount: number;
};

export type PushContactResult = {
  pushed: boolean;
  reason?: 'permission_denied' | 'not_on_device' | 'unsupported' | 'error';
};

type DbContact = {
  id: string;
  device_contact_id: string;
  display_name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  phones_json: string | null;
  emails_json: string | null;
  company: string | null;
  job_title: string | null;
  department: string | null;
  nickname: string | null;
  addresses_json: string | null;
  urls_json: string | null;
  photo_uri: string | null;
  birthday_day: number | null;
  birthday_month: number | null;
  birthday_year: number | null;
  updated_at: string;
};

type DeviceContact = {
  id?: string;
  name?: string;
  firstName?: string;
  middleName?: string;
  lastName?: string;
  phoneNumbers?: { label?: string; number?: string; isPrimary?: boolean; id?: string }[];
  emails?: { label?: string; email?: string; isPrimary?: boolean; id?: string }[];
  birthday?: { day?: number; month?: number; year?: number };
  image?: { uri?: string };
  company?: string;
  jobTitle?: string;
  department?: string;
  nickname?: string;
  addresses?: {
    label?: string;
    street?: string;
    city?: string;
    region?: string;
    postalCode?: string;
    country?: string;
  }[];
  urlAddresses?: { label?: string; url?: string }[];
};

const DEVICE_CONTACT_FIELDS = [
  'FirstName',
  'MiddleName',
  'LastName',
  'PhoneNumbers',
  'Emails',
  'Birthday',
  'Image',
  'Company',
  'JobTitle',
  'Department',
  'Nickname',
  'Addresses',
  'UrlAddresses',
] as const;

const UPSERT_CONTACT_SQL = `
  INSERT INTO contacts (
    id, device_contact_id, display_name, first_name, middle_name, last_name,
    phone, email, phones_json, emails_json,
    company, job_title, department, nickname, addresses_json, urls_json,
    photo_uri, birthday_day, birthday_month, birthday_year, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
  ON CONFLICT(device_contact_id) DO UPDATE SET
    display_name = excluded.display_name,
    first_name = excluded.first_name,
    middle_name = excluded.middle_name,
    last_name = excluded.last_name,
    phone = excluded.phone,
    email = excluded.email,
    phones_json = excluded.phones_json,
    emails_json = excluded.emails_json,
    company = excluded.company,
    job_title = excluded.job_title,
    department = excluded.department,
    nickname = excluded.nickname,
    addresses_json = excluded.addresses_json,
    urls_json = excluded.urls_json,
    photo_uri = excluded.photo_uri,
    birthday_day = excluded.birthday_day,
    birthday_month = excluded.birthday_month,
    birthday_year = excluded.birthday_year,
    updated_at = datetime('now')
`;

function buildDisplayName(contact: DeviceContact): string | null {
  const structured = [contact.firstName, contact.middleName, contact.lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  if (structured) return structured;
  const name = contact.name?.trim();
  return name || null;
}

function trimNamePart(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed || null;
}

function trimNullable(value: string | undefined | null): string | null {
  const trimmed = value?.trim();
  return trimmed || null;
}

export function mapContact(row: DbContact): ContactRow {
  const phones = dedupePhones(parseJsonArray<StoredPhone>(row.phones_json)).filter(
    (phone) => phone.number.trim().length > 0,
  );
  const emails = parseJsonArray<StoredEmail>(row.emails_json).filter(
    (entry) => entry.email.trim().length > 0,
  );
  const primaryPhone = pickPrimaryPhone(phones);

  return {
    id: row.id,
    deviceContactId: row.device_contact_id,
    displayName: row.display_name,
    firstName: row.first_name,
    middleName: row.middle_name,
    lastName: row.last_name,
    phone: primaryPhone?.number ?? row.phone,
    email: row.email,
    phones,
    emails,
    company: row.company,
    jobTitle: row.job_title,
    department: row.department,
    nickname: row.nickname,
    addresses: parseJsonArray<StoredAddress>(row.addresses_json),
    urls: parseJsonArray<StoredUrl>(row.urls_json),
    photoUri: row.photo_uri,
    birthdayDay: row.birthday_day,
    birthdayMonth: row.birthday_month,
    birthdayYear: row.birthday_year,
    updatedAt: row.updated_at,
  };
}

function deviceContactToUpsertParams(contact: DeviceContact): (string | number | null)[] | null {
  const displayName = buildDisplayName(contact);
  if (!displayName) return null;

  const deviceId = contact.id ?? displayName;
  const phones = phonesFromDevice(contact.phoneNumbers);
  const emails = emailsFromDevice(contact.emails);
  const primaryPhone = pickPrimaryPhone(phones);
  const primaryEmail = pickPrimaryEmail(emails);
  const birthday = contact.birthday;

  return [
    deviceId,
    deviceId,
    displayName,
    trimNamePart(contact.firstName),
    trimNamePart(contact.middleName),
    trimNamePart(contact.lastName),
    primaryPhone?.number ?? null,
    primaryEmail?.email ?? null,
    serializeJsonArray(phones),
    serializeJsonArray(emails),
    trimNullable(contact.company),
    trimNullable(contact.jobTitle),
    trimNullable(contact.department),
    trimNullable(contact.nickname),
    serializeJsonArray(addressesFromDevice(contact.addresses)),
    serializeJsonArray(urlsFromDevice(contact.urlAddresses)),
    contact.image?.uri ?? null,
    birthday?.day ?? null,
    storageMonthFromDevice(birthday?.month),
    birthday?.year ?? null,
  ];
}

type LocalOrganization = { company: string | null; jobTitle: string | null };

function applyStoredOrganization(
  params: (string | number | null)[],
  local: LocalOrganization | null,
): void {
  const organization = mergeOrganizationFromDevice(local, {
    company: typeof params[10] === 'string' ? params[10] : null,
    jobTitle: typeof params[11] === 'string' ? params[11] : null,
  });
  params[10] = organization.company;
  params[11] = organization.jobTitle;
}

async function contactUpsertParams(
  db: Awaited<ReturnType<typeof getDatabase>>,
  contact: DeviceContact,
  localByDeviceId?: Map<string, LocalOrganization>,
): Promise<(string | number | null)[] | null> {
  const params = deviceContactToUpsertParams(contact);
  if (!params) return null;

  const deviceId = params[1] == null ? '' : String(params[1]);
  let local: LocalOrganization | null = null;
  if (deviceId) {
    if (localByDeviceId) {
      local = localByDeviceId.get(deviceId) ?? null;
    } else {
      const existing = await db.getFirstAsync<{ company: string | null; job_title: string | null }>(
        'SELECT company, job_title FROM contacts WHERE device_contact_id = ?',
        deviceId,
      );
      local = existing ? { company: existing.company, jobTitle: existing.job_title } : null;
    }
  }
  applyStoredOrganization(params, local);
  return params;
}

async function upsertDeviceContact(contact: DeviceContact): Promise<boolean> {
  const db = await getDatabase();
  const params = await contactUpsertParams(db, contact);
  if (!params) return false;
  await db.runAsync(UPSERT_CONTACT_SQL, ...params);
  return true;
}

async function ensureContactsWritePermission(): Promise<boolean> {
  const ContactsModule = await import('expo-contacts');
  const current = await ContactsModule.getPermissionsAsync();
  if (current.status === 'granted') return true;
  const requested = await ContactsModule.requestPermissionsAsync();
  return requested.status === 'granted';
}

export async function syncContactsFromDevice(): Promise<SyncContactsResult> {
  const ContactsModule = await import('expo-contacts');
  const permission = await ContactsModule.getPermissionsAsync();

  if (permission.status !== 'granted') {
    return { permissionDenied: true, syncedCount: 0, deletedCount: 0 };
  }

  const fields = DEVICE_CONTACT_FIELDS.map((field) => ContactsModule.Fields[field]);

  const { data } = await ContactsModule.getContactsAsync({
    fields,
    sort: ContactsModule.SortTypes.FirstName,
  });

  const db = await getDatabase();
  const deviceIds = new Set<string>();
  const relinkTargets: RelinkDeviceContact[] = [];
  let syncedCount = 0;

  for (const contact of data) {
    if (contact.id) deviceIds.add(contact.id);
    const target = deviceContactToRelinkTarget(contact);
    if (target) relinkTargets.push(target);
  }

  await applyContactRelinkFromDeviceData(db, relinkTargets);

  const storedOrganization = await db.getAllAsync<{
    device_contact_id: string;
    company: string | null;
    job_title: string | null;
  }>('SELECT device_contact_id, company, job_title FROM contacts');
  const localByDeviceId = new Map(
    storedOrganization.map((row) => [
      row.device_contact_id,
      { company: row.company, jobTitle: row.job_title },
    ]),
  );

  await db.withTransactionAsync(async () => {
    for (const contact of data) {
      const params = await contactUpsertParams(db, contact, localByDeviceId);
      if (!params) continue;
      await db.runAsync(UPSERT_CONTACT_SQL, ...params);
      syncedCount += 1;
    }
  });

  let deletedCount = 0;
  const canPrune = permission.accessPrivileges !== 'limited';

  if (canPrune && deviceIds.size > 0) {
    const localRows = await db.getAllAsync<{ device_contact_id: string; has_profile: number }>(
      `SELECT c.device_contact_id,
              CASE WHEN EXISTS (
                SELECT 1 FROM person_profiles p WHERE p.contact_id = c.id
              ) THEN 1 ELSE 0 END AS has_profile
       FROM contacts c`,
    );
    const staleIds = staleDeviceContactIdsToPrune(
      localRows.map((row) => ({
        deviceContactId: row.device_contact_id,
        hasProfile: row.has_profile === 1,
      })),
      deviceIds,
    );

    if (staleIds.length > 0) {
      await db.withTransactionAsync(async () => {
        for (const staleId of staleIds) {
          await db.runAsync('DELETE FROM contacts WHERE device_contact_id = ?', staleId);
          deletedCount += 1;
        }
      });
      invalidateTodayFeed();
    }
  }

  return { permissionDenied: false, syncedCount, deletedCount };
}

export async function syncSingleContactFromDevice(deviceContactId: string): Promise<boolean> {
  const ContactsModule = await import('expo-contacts');
  const permission = await ContactsModule.getPermissionsAsync();
  if (permission.status !== 'granted') return false;

  const fields = DEVICE_CONTACT_FIELDS.map((field) => ContactsModule.Fields[field]);
  const contact = await ContactsModule.getContactByIdAsync(deviceContactId, fields);
  if (!contact) return false;

  return upsertDeviceContact(contact);
}

export async function updateContactFields(
  contactId: string,
  patch: ContactFieldPatch,
): Promise<ContactRow | null> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<DbContact>(
    'SELECT * FROM contacts WHERE id = ? OR device_contact_id = ?',
    contactId,
    contactId,
  );
  if (!existing) return null;

  const phones =
    patch.phones !== undefined
      ? normalizePhonesForSave(patch.phones)
      : parseJsonArray<StoredPhone>(existing.phones_json);
  const emails =
    patch.emails !== undefined
      ? normalizeEmailsForSave(patch.emails)
      : parseJsonArray<StoredEmail>(existing.emails_json);
  const primaryPhone = pickPrimaryPhone(phones);
  const primaryEmail = pickPrimaryEmail(emails);

  const jobTitle = patch.jobTitle !== undefined ? trimNullable(patch.jobTitle) : existing.job_title;
  const company = patch.company !== undefined ? trimNullable(patch.company) : existing.company;
  const birthdayDay =
    patch.birthdayDay !== undefined ? patch.birthdayDay : existing.birthday_day;
  const birthdayMonth =
    patch.birthdayMonth !== undefined ? patch.birthdayMonth : existing.birthday_month;
  const birthdayYear =
    patch.birthdayYear !== undefined ? patch.birthdayYear : existing.birthday_year;

  await db.runAsync(
    `UPDATE contacts SET
      phone = ?,
      email = ?,
      phones_json = ?,
      emails_json = ?,
      job_title = ?,
      company = ?,
      birthday_day = ?,
      birthday_month = ?,
      birthday_year = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    primaryPhone?.number ?? null,
    primaryEmail?.email ?? null,
    serializeJsonArray(phones),
    serializeJsonArray(emails),
    jobTitle,
    company,
    birthdayDay,
    birthdayMonth,
    birthdayYear,
    existing.id,
  );

  return getContactById(existing.id);
}

export async function pushContactFieldsToDevice(
  contactId: string,
  patch: ContactFieldPatch,
): Promise<PushContactResult> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DbContact>(
    'SELECT * FROM contacts WHERE id = ? OR device_contact_id = ?',
    contactId,
    contactId,
  );
  if (!row) return { pushed: false, reason: 'not_on_device' };

  if (!canPushToDevice(row.device_contact_id)) {
    return { pushed: false, reason: 'not_on_device' };
  }

  if (!(await ensureContactsWritePermission())) {
    return { pushed: false, reason: 'permission_denied' };
  }

  const ContactsModule = await import('expo-contacts');
  if (!ContactsModule.updateContactAsync) {
    return { pushed: false, reason: 'unsupported' };
  }

  const fields = DEVICE_CONTACT_FIELDS.map((field) => ContactsModule.Fields[field]);
  const existingOnDevice = await ContactsModule.getContactByIdAsync(row.device_contact_id, fields);
  if (!existingOnDevice) {
    return { pushed: false, reason: 'not_on_device' };
  }

  const mergedPatch = buildDeviceContactPatch(patch, {
    phoneNumbers: existingOnDevice.phoneNumbers,
    emails: existingOnDevice.emails,
    jobTitle: existingOnDevice.jobTitle,
    company: existingOnDevice.company,
    birthday: existingOnDevice.birthday,
  });

  const reconciledPhones = attachDevicePhoneIds(
    dedupePhones(
      normalizePhonesForSave(
        (mergedPatch.phoneNumbers ?? []).map((phone) => ({
          label: phone.label?.trim() || 'mobile',
          number: phone.number?.trim() ?? '',
          isPrimary: phone.isPrimary,
          id: phone.id,
        })),
      ),
    ),
    existingOnDevice.phoneNumbers,
  );

  try {
    await ContactsModule.updateContactAsync({
      id: row.device_contact_id,
      phoneNumbers: reconciledPhones.map((phone) => ({
        label: phone.label ?? 'mobile',
        number: phone.number,
        isPrimary: phone.isPrimary,
        id: phone.id,
      })),
      emails: mergedPatch.emails?.map((email) => ({
        label: email.label ?? 'home',
        email: email.email,
        isPrimary: email.isPrimary,
        id: email.id,
      })),
      jobTitle: mergedPatch.jobTitle,
      company: mergedPatch.company,
      birthday: mergedPatch.birthday,
    });
    await syncSingleContactFromDevice(row.device_contact_id);
    return { pushed: true };
  } catch {
    return { pushed: false, reason: 'error' };
  }
}

export async function saveContactFields(
  contactId: string,
  patch: ContactFieldPatch,
): Promise<{ contact: ContactRow | null; push: PushContactResult }> {
  const contact = await updateContactFields(contactId, patch);
  if (!contact) {
    return { contact: null, push: { pushed: false, reason: 'not_on_device' } };
  }

  const push = await pushContactFieldsToDevice(contactId, patch);

  const birthdayTouched =
    patch.birthdayDay !== undefined ||
    patch.birthdayMonth !== undefined ||
    patch.birthdayYear !== undefined;
  if (birthdayTouched) {
    invalidateTodayFeed();
  }

  const refreshed = await getContactById(contact.id);
  const restore = contactReadbackRestorePatch(patch, refreshed);
  if (!restore) {
    return { contact: refreshed, push };
  }

  const restored = await updateContactFields(contact.id, restore);
  return { contact: restored ?? refreshed, push };
}

export async function presentDeviceContactEditor(deviceContactId: string): Promise<boolean> {
  if (!canPushToDevice(deviceContactId)) return false;

  const ContactsModule = await import('expo-contacts');
  if (!ContactsModule.presentFormAsync) return false;

  try {
    await ContactsModule.presentFormAsync(deviceContactId);
    return syncSingleContactFromDevice(deviceContactId);
  } catch {
    return false;
  }
}

export async function getPeopleList(sort: SortMode): Promise<PeopleListItem[]> {
  const db = await getDatabase();

  let orderBy = 'c.display_name COLLATE NOCASE ASC';
  if (sort === 'last_met') {
    orderBy = `CASE WHEN MAX(p.last_met_date, p.last_contacted_date) IS NULL THEN 1 ELSE 0 END, MAX(p.last_met_date, p.last_contacted_date) DESC`;
  } else if (sort === 'recent') {
    orderBy = `COALESCE(p.updated_at, c.updated_at) DESC`;
  }

  const rows = await db.getAllAsync<
    DbContact & {
      profile_id: string | null;
      last_met_date: string | null;
      last_contacted_date: string | null;
      profile_updated_at: string | null;
    }
  >(
    `SELECT c.*, p.id as profile_id, p.last_met_date, p.last_contacted_date, p.updated_at as profile_updated_at
     FROM contacts c
     LEFT JOIN person_profiles p ON p.contact_id = c.id
     ORDER BY ${orderBy}`,
  );

  const mapped: PeopleListItem[] = rows.map((row) => ({
    ...mapContact(row),
    profileId: row.profile_id,
    lastMetDate: row.last_met_date,
    lastContactedDate: row.last_contacted_date,
    profileUpdatedAt: row.profile_updated_at,
  }));

  // Collapse duplicate device contacts (common on Android, where every account
  // contributes a separate contact) into one entry per person before display.
  const grouped = groupDuplicatePeople(mapped);
  return sortPeople(grouped, sort);
}

function sortPeople(people: PeopleListItem[], sort: SortMode): PeopleListItem[] {
  const sorted = [...people];
  if (sort === 'last_met') {
    sorted.sort((a, b) => {
      const aTouch = lastTouchIsoDate(a.lastMetDate, a.lastContactedDate);
      const bTouch = lastTouchIsoDate(b.lastMetDate, b.lastContactedDate);
      if (aTouch && bTouch) return bTouch.localeCompare(aTouch);
      if (aTouch) return -1;
      if (bTouch) return 1;
      return a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' });
    });
  } else if (sort === 'recent') {
    const recencyOf = (item: PeopleListItem) => item.profileUpdatedAt ?? item.updatedAt ?? '';
    sorted.sort((a, b) => recencyOf(b).localeCompare(recencyOf(a)));
  } else {
    sorted.sort((a, b) =>
      a.displayName.localeCompare(b.displayName, undefined, { sensitivity: 'base' }),
    );
  }
  return sorted;
}

export async function getContactById(contactId: string): Promise<ContactRow | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DbContact>(
    'SELECT * FROM contacts WHERE id = ? OR device_contact_id = ?',
    contactId,
    contactId,
  );
  return row ? mapContact(row) : null;
}

/** Single round-trip: contact row + profile, creating a profile if needed. */
export async function resolveContactAndProfile(
  contactId: string,
): Promise<{ contact: ContactRow; profileId: string; profile: PersonProfile } | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<
    DbContact & {
      profile_id: string | null;
      how_we_met: string | null;
      first_met_date: string | null;
      last_met_date: string | null;
      last_met_note: string | null;
      freeform_notes: string | null;
      nationality: string | null;
      current_location: string | null;
      profession: string | null;
      relationship_status: string | null;
      profile_updated_at: string | null;
      last_contacted_date: string | null;
      check_in_snoozed_until: string | null;
      check_in_muted: number | null;
    }
  >(
    `SELECT c.*,
            p.id as profile_id,
            p.how_we_met,
            p.first_met_date,
            p.last_met_date,
            p.last_met_note,
            p.freeform_notes,
            p.nationality,
            p.current_location,
            p.profession,
            p.relationship_status,
            p.last_contacted_date,
            p.check_in_snoozed_until,
            p.check_in_muted,
            p.updated_at as profile_updated_at
     FROM contacts c
     LEFT JOIN person_profiles p ON p.contact_id = c.id
     WHERE c.id = ? OR c.device_contact_id = ?`,
    contactId,
    contactId,
  );

  if (!row) return null;

  const contact = mapContact(row);
  let profileId = row.profile_id;

  if (!profileId) {
    profileId = createId();
    const now = new Date().toISOString();
    await db.runAsync(
      `INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`,
      profileId,
      contact.id,
    );
    return {
      contact,
      profileId,
      profile: {
        id: profileId,
        contactId: contact.id,
        howWeMet: null,
        firstMetDate: null,
        lastMetDate: null,
        lastMetNote: null,
        freeformNotes: null,
        nationality: null,
        currentLocation: null,
        profession: null,
        relationshipStatus: null,
        birthdayDay: null,
        birthdayMonth: null,
        birthdayYear: null,
        lastContactedDate: null,
        checkInSnoozedUntil: null,
        checkInMuted: false,
        updatedAt: now,
      },
    };
  }

  return {
    contact,
    profileId,
    profile: mapProfileRow({
      id: profileId,
      contact_id: contact.id,
      how_we_met: row.how_we_met,
      first_met_date: row.first_met_date,
      last_met_date: row.last_met_date,
      last_met_note: row.last_met_note,
      freeform_notes: row.freeform_notes,
      nationality: row.nationality,
      current_location: row.current_location,
      profession: row.profession,
      relationship_status: row.relationship_status,
      birthday_day: null,
      birthday_month: null,
      birthday_year: null,
      last_contacted_date: row.last_contacted_date,
      check_in_snoozed_until: row.check_in_snoozed_until,
      check_in_muted: row.check_in_muted ?? 0,
      updated_at: row.profile_updated_at ?? new Date().toISOString(),
    }),
  };
}

export async function ensureProfileForContact(contactId: string): Promise<string> {
  const resolved = await resolveContactAndProfile(contactId);
  if (!resolved) {
    throw new Error('Contact not found');
  }
  return resolved.profileId;
}
