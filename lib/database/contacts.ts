import { applyContactRelinkFromDeviceData } from '@/lib/backup/restore';
import { staleDeviceContactIdsToPrune } from '@/lib/backup/prune';
import { deviceContactToRelinkTarget, deviceDisplayName, type RelinkDeviceContact } from '@/lib/backup/relink';
import { getDatabase, enqueueDatabase, runInTransaction } from '@/lib/database';
import {
  resolveContactUpsertId,
  storedContactMatchesUpsert,
  UPSERT_CONTACT_SQL,
} from '@/lib/database/contact-upsert-sql';
import { PEOPLE_RECENCY_SQL, sortPeople } from '@/lib/database/people-order';
import { mapProfileRow, touchProfileForContact, type PersonProfile } from '@/lib/database/profiles';
import { publishContactReplacements } from '@/lib/contact-replacements';
import {
  INTERACTIVE_SYNC_BATCH_SIZE,
  chunkItems,
  contactsSkippingShells,
} from '@/lib/database/sync-batches';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { createId } from '@/lib/utils/id';
import {
  contactReplacementsFromPlan,
  planRenameHandoff,
  type DeviceRenameContact,
  type LocalRenameContact,
  type RenameHandoff,
} from '@/lib/utils/rename-handoff';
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
  groupIncludesMember,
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
  /** Every contact id represented by this row, including hidden duplicates. */
  sourceContactIds: string[];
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

type LocalContactState = {
  id: string;
  company: string | null;
  jobTitle: string | null;
};

function applyStoredOrganization(
  params: (string | number | null)[],
  local: LocalContactState | null,
): void {
  const organization = mergeOrganizationFromDevice(local, {
    company: typeof params[10] === 'string' ? params[10] : null,
    jobTitle: typeof params[11] === 'string' ? params[11] : null,
  });
  params[10] = organization.company;
  params[11] = organization.jobTitle;
}

async function occupiedPrimaryKeys(
  db: Awaited<ReturnType<typeof getDatabase>>,
  deviceId: string,
): Promise<Set<string> | undefined> {
  const taken = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM contacts WHERE id = ?',
    deviceId,
  );
  if (!taken) return undefined;

  const occupied = new Set<string>([taken.id]);
  if (/^\d+$/.test(deviceId)) {
    const prefixed = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM contacts WHERE id LIKE ?',
      `${deviceId}:%`,
    );
    for (const row of prefixed) occupied.add(row.id);
  }
  return occupied;
}

async function contactUpsertParams(
  db: Awaited<ReturnType<typeof getDatabase>>,
  contact: DeviceContact,
  localByDeviceId?: Map<string, LocalContactState>,
  occupiedIds?: Set<string>,
): Promise<(string | number | null)[] | null> {
  const params = deviceContactToUpsertParams(contact);
  if (!params) return null;

  const deviceId = params[1] == null ? '' : String(params[1]);
  let local: LocalContactState | null = null;
  if (deviceId) {
    if (localByDeviceId) {
      local = localByDeviceId.get(deviceId) ?? null;
    } else {
      const existing = await db.getFirstAsync<{
        id: string;
        company: string | null;
        job_title: string | null;
      }>('SELECT id, company, job_title FROM contacts WHERE device_contact_id = ?', deviceId);
      local = existing
        ? { id: existing.id, company: existing.company, jobTitle: existing.job_title }
        : null;
    }
  }
  const keys =
    occupiedIds ?? (local || !deviceId ? undefined : await occupiedPrimaryKeys(db, deviceId));
  params[0] = resolveContactUpsertId(deviceId, local?.id, keys);
  applyStoredOrganization(params, local);
  if (localByDeviceId && deviceId && !local) {
    localByDeviceId.set(deviceId, {
      id: String(params[0]),
      company: typeof params[10] === 'string' ? params[10] : null,
      jobTitle: typeof params[11] === 'string' ? params[11] : null,
    });
  }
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

const RENAME_HANDOFFS_KEY = 'rename_handoffs';

function trimmedValues(values: Array<string | null | undefined>): string[] {
  return values.flatMap((value) => {
    const trimmed = value?.trim();
    return trimmed ? [trimmed] : [];
  });
}

function deviceRenameContacts(contacts: DeviceContact[]): DeviceRenameContact[] {
  const rows: DeviceRenameContact[] = [];
  for (const contact of contacts) {
    if (!contact.id) continue;
    rows.push({
      id: contact.id,
      name: deviceDisplayName(contact),
      phones: phonesFromDevice(contact.phoneNumbers).map((phone) => phone.number),
      emails: emailsFromDevice(contact.emails).map((email) => email.email),
    });
  }
  return rows;
}

async function loadLocalRenameContacts(
  db: Awaited<ReturnType<typeof getDatabase>>,
): Promise<LocalRenameContact[]> {
  const rows = await db.getAllAsync<{
    id: string;
    device_contact_id: string;
    display_name: string;
    phone: string | null;
    email: string | null;
    phones_json: string | null;
    emails_json: string | null;
    has_profile: number;
  }>(
    `SELECT c.id, c.device_contact_id, c.display_name, c.phone, c.email, c.phones_json, c.emails_json,
            CASE WHEN EXISTS (
              SELECT 1 FROM person_profiles p WHERE p.contact_id = c.id
            ) THEN 1 ELSE 0 END AS has_profile
     FROM contacts c`,
  );
  return rows.map((row) => ({
    contactId: row.id,
    deviceContactId: row.device_contact_id,
    name: row.display_name,
    phones: trimmedValues([
      ...parseJsonArray<StoredPhone>(row.phones_json).map((phone) => phone.number),
      row.phone,
    ]),
    emails: trimmedValues([
      ...parseJsonArray<StoredEmail>(row.emails_json).map((email) => email.email),
      row.email,
    ]),
    hasProfile: row.has_profile === 1,
  }));
}

async function loadRenameHandoffs(
  db: Awaited<ReturnType<typeof getDatabase>>,
): Promise<RenameHandoff[]> {
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?',
    RENAME_HANDOFFS_KEY,
  );
  if (!row?.value) return [];
  try {
    const parsed = JSON.parse(row.value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== 'object') return [];
      const shellId = (item as { shellId?: unknown }).shellId;
      const successorId = (item as { successorId?: unknown }).successorId;
      if (typeof shellId !== 'string' || typeof successorId !== 'string') return [];
      return [{ shellId, successorId }];
    });
  } catch {
    return [];
  }
}

async function applyRenameHandoffPlan(
  db: Awaited<ReturnType<typeof getDatabase>>,
  plan: ReturnType<typeof planRenameHandoff>,
): Promise<void> {
  await runInTransaction(db, async (txn) => {
    for (const move of plan.membershipMoves) {
      await txn.runAsync(
        `INSERT OR IGNORE INTO contact_list_members (list_id, contact_id, created_at)
         SELECT list_id, ?, created_at
         FROM contact_list_members
         WHERE contact_id = ?`,
        move.toContactId,
        move.fromContactId,
      );
      await txn.runAsync(
        `UPDATE related_people
         SET linked_contact_id = ?
         WHERE linked_contact_id = ?`,
        move.toContactId,
        move.fromContactId,
      );
    }
    for (const copy of plan.phoneCopies) {
      await txn.runAsync(
        `UPDATE contacts SET
           display_name = (SELECT display_name FROM contacts WHERE id = ?),
           first_name = (SELECT first_name FROM contacts WHERE id = ?),
           middle_name = (SELECT middle_name FROM contacts WHERE id = ?),
           last_name = (SELECT last_name FROM contacts WHERE id = ?),
           phone = (SELECT phone FROM contacts WHERE id = ?),
           email = (SELECT email FROM contacts WHERE id = ?),
           phones_json = (SELECT phones_json FROM contacts WHERE id = ?),
           emails_json = (SELECT emails_json FROM contacts WHERE id = ?)
         WHERE id = ?`,
        copy.fromContactId,
        copy.fromContactId,
        copy.fromContactId,
        copy.fromContactId,
        copy.fromContactId,
        copy.fromContactId,
        copy.fromContactId,
        copy.fromContactId,
        copy.toContactId,
      );
    }
    for (const kept of plan.keptNames) {
      await txn.runAsync(
        'UPDATE contacts SET display_name = ? WHERE id = ?',
        kept.displayName,
        kept.contactId,
      );
    }
    for (const contactId of plan.deleteContactIds) {
      await txn.runAsync('DELETE FROM contacts WHERE id = ?', contactId);
    }
    for (const update of plan.relink) {
      await txn.runAsync(
        'UPDATE contacts SET device_contact_id = ? WHERE id = ?',
        update.deviceContactId,
        update.contactId,
      );
    }
    await txn.runAsync(
      `INSERT INTO app_settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      RENAME_HANDOFFS_KEY,
      JSON.stringify(plan.handoffs),
    );
  });
}

function yieldToUi(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 16);
  });
}

let syncInFlight: Promise<SyncContactsResult> | null = null;

function debugPeople(hypothesisId: string, message: string, data: Record<string, unknown>) {
  // #region agent log
  fetch('http://127.0.0.1:7611/ingest/9f4ddbca-87eb-4dbf-95cd-77b7a0159033',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ac4db2'},body:JSON.stringify({sessionId:'ac4db2',runId:'people-load',hypothesisId,location:'lib/database/contacts.ts',message,data,timestamp:Date.now()})}).catch(()=>{});
  // #endregion
}

export function syncContactsFromDevice(): Promise<SyncContactsResult> {
  const joined = syncInFlight != null;
  // #region agent log
  debugPeople('B', 'sync requested', { joined });
  // #endregion
  if (!syncInFlight) {
    syncInFlight = runSyncContactsFromDevice().finally(() => {
      syncInFlight = null;
    });
  }
  return syncInFlight;
}

async function runSyncContactsFromDevice(): Promise<SyncContactsResult> {
  const syncStarted = Date.now();
  const ContactsModule = await import('expo-contacts');
  const permission = await ContactsModule.getPermissionsAsync();

  if (permission.status !== 'granted') {
    return { permissionDenied: true, syncedCount: 0, deletedCount: 0 };
  }

  const fields = DEVICE_CONTACT_FIELDS.map((field) => ContactsModule.Fields[field]);

  await yieldToUi();
  const readStarted = Date.now();
  const { data } = await ContactsModule.getContactsAsync({
    fields,
    sort: ContactsModule.SortTypes.FirstName,
  });
  // #region agent log
  debugPeople('A', 'address book read', { ms: Date.now() - readStarted, count: data.length });
  // #endregion
  await yieldToUi();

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

  const fullAddressBook = permission.accessPrivileges !== 'limited';
  let renamePlan: ReturnType<typeof planRenameHandoff> | null = null;
  if (fullAddressBook) {
    const localRenameContacts = await loadLocalRenameContacts(db);
    const storedHandoffs = await loadRenameHandoffs(db);
    const deviceContacts = deviceRenameContacts(data);
    await yieldToUi();
    renamePlan = planRenameHandoff(localRenameContacts, deviceContacts, storedHandoffs);
  }
  if (renamePlan) {
    await applyRenameHandoffPlan(db, renamePlan);
    publishContactReplacements(contactReplacementsFromPlan(renamePlan));
    if (renamePlan.deleteContactIds.length > 0) invalidateTodayFeed();
  }
  const skipDeviceIds = new Set(renamePlan?.skipDeviceIds ?? []);

  const storedOrganization = await db.getAllAsync<{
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
  }>(
    `SELECT id, device_contact_id, display_name, first_name, middle_name, last_name,
            phone, email, phones_json, emails_json, company, job_title, department, nickname,
            addresses_json, urls_json, photo_uri, birthday_day, birthday_month, birthday_year
     FROM contacts`,
  );
  const localByDeviceId = new Map(
    storedOrganization.map((row) => [
      row.device_contact_id,
      { id: row.id, company: row.company, jobTitle: row.job_title },
    ]),
  );
  const storedByDeviceId = new Map(
    storedOrganization.map((row) => [
      row.device_contact_id,
      [
        row.id,
        row.device_contact_id,
        row.display_name,
        row.first_name,
        row.middle_name,
        row.last_name,
        row.phone,
        row.email,
        row.phones_json,
        row.emails_json,
        row.company,
        row.job_title,
        row.department,
        row.nickname,
        row.addresses_json,
        row.urls_json,
        row.photo_uri,
        row.birthday_day,
        row.birthday_month,
        row.birthday_year,
      ] as (string | number | null)[],
    ]),
  );
  const occupiedIds = new Set(storedOrganization.map((row) => row.id));

  const candidates = contactsSkippingShells(data, skipDeviceIds);
  const compareStarted = Date.now();
  const pendingWrites: { contactId: string | undefined; params: (string | number | null)[] }[] = [];
  for (let index = 0; index < candidates.length; index += 1) {
    const contact = candidates[index];
    const params = await contactUpsertParams(db, contact, localByDeviceId, occupiedIds);
    if (params) {
      const deviceId = params[1] == null ? '' : String(params[1]);
      const stored = deviceId ? storedByDeviceId.get(deviceId) : undefined;
      if (!stored || !storedContactMatchesUpsert(params, stored)) {
        pendingWrites.push({ contactId: contact.id, params });
      }
    }
    if (index > 0 && index % 200 === 0) await yieldToUi();
  }
  // #region agent log
  debugPeople('C', 'compare finished', {
    ms: Date.now() - compareStarted,
    candidates: candidates.length,
    pendingWrites: pendingWrites.length,
  });
  // #endregion

  const upsertBatches = chunkItems(pendingWrites, INTERACTIVE_SYNC_BATCH_SIZE);
  const upsertStarted = Date.now();
  for (let batchIndex = 0; batchIndex < upsertBatches.length; batchIndex += 1) {
    const batch = upsertBatches[batchIndex];
    await runInTransaction(db, async (txn) => {
      for (const write of batch) {
        try {
          await txn.runAsync(UPSERT_CONTACT_SQL, ...write.params);
          syncedCount += 1;
        } catch (error) {
          // One bad row (e.g. leftover rename split) must not abort the whole batch
          // and leave People stuck on "Syncing…" with taps swallowed.
          console.error('Contact upsert failed', write.contactId, error);
        }
      }
    });
    if (batchIndex < upsertBatches.length - 1) await yieldToUi();
  }
  // #region agent log
  debugPeople('C', 'upserts finished', {
    ms: Date.now() - upsertStarted,
    batches: upsertBatches.length,
    syncedCount,
  });
  // #endregion

  let deletedCount = renamePlan?.deleteContactIds.length ?? 0;
  const canPrune = permission.accessPrivileges !== 'limited';

  if (canPrune && deviceIds.size > 0) {
    const localRows = await db.getAllAsync<{
      device_contact_id: string;
      has_profile: number;
      has_list: number;
      has_related_link: number;
    }>(
      `SELECT c.device_contact_id,
              CASE WHEN EXISTS (
                SELECT 1 FROM person_profiles p WHERE p.contact_id = c.id
              ) THEN 1 ELSE 0 END AS has_profile,
              CASE WHEN EXISTS (
                SELECT 1 FROM contact_list_members m WHERE m.contact_id = c.id
              ) THEN 1 ELSE 0 END AS has_list,
              CASE WHEN EXISTS (
                SELECT 1 FROM related_people r WHERE r.linked_contact_id = c.id
              ) THEN 1 ELSE 0 END AS has_related_link
       FROM contacts c`,
    );
    const staleIds = staleDeviceContactIdsToPrune(
      localRows.map((row) => ({
        deviceContactId: row.device_contact_id,
        hasProfile: row.has_profile === 1,
        hasListMembership: row.has_list === 1,
        hasRelatedLink: row.has_related_link === 1,
      })),
      deviceIds,
    );

    const pruneBatches = chunkItems(staleIds, INTERACTIVE_SYNC_BATCH_SIZE);
    for (let batchIndex = 0; batchIndex < pruneBatches.length; batchIndex += 1) {
      const batch = pruneBatches[batchIndex];
      await runInTransaction(db, async (txn) => {
        for (const staleId of batch) {
          await txn.runAsync('DELETE FROM contacts WHERE device_contact_id = ?', staleId);
        }
      });
      deletedCount += batch.length;
      if (batchIndex < pruneBatches.length - 1) await yieldToUi();
    }
    if (staleIds.length > 0) invalidateTodayFeed();
    // #region agent log
    debugPeople('C', 'prune finished', { stale: staleIds.length, deletedCount });
    // #endregion
  }

  // #region agent log
  debugPeople('A', 'sync finished', { totalMs: Date.now() - syncStarted, syncedCount, deletedCount });
  // #endregion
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

  await touchProfileForContact(contact.id);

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

function personHasPhoneOrEmail(person: PeopleListItem): boolean {
  if (person.phone?.trim()) return true;
  if (person.email?.trim()) return true;
  return (
    person.phones.some((phone) => phone.number.trim().length > 0) ||
    person.emails.some((email) => email.email.trim().length > 0)
  );
}

export async function getPeopleList(sort: SortMode, listId?: string | null): Promise<PeopleListItem[]> {
  const queuedAt = Date.now();
  return enqueueDatabase(async () => {
    // #region agent log
    fetch('http://127.0.0.1:7611/ingest/9f4ddbca-87eb-4dbf-95cd-77b7a0159033',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ac4db2'},body:JSON.stringify({sessionId:'ac4db2',runId:'people-load',hypothesisId:'D',location:'lib/database/contacts.ts:getPeopleList',message:'people query started',data:{waitedMs:Date.now()-queuedAt},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
    const queryStarted = Date.now();
    const db = await getDatabase();

    let orderBy = 'c.display_name COLLATE NOCASE ASC';
    if (sort === 'last_met') {
      orderBy = `CASE WHEN MAX(p.last_met_date, p.last_contacted_date) IS NULL THEN 1 ELSE 0 END, MAX(p.last_met_date, p.last_contacted_date) DESC`;
    } else if (sort === 'recent') {
      orderBy = `${PEOPLE_RECENCY_SQL} DESC`;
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
      sourceContactIds: [row.id],
    }));

    // Collapse duplicate device contacts (common on Android, where every account
    // contributes a separate contact) into one entry per person before display.
    const grouped = groupDuplicatePeople(mapped);
    const reachable = grouped.filter(personHasPhoneOrEmail);
    const visible = listId ? await filterGroupedPeopleByList(db, reachable, listId) : reachable;
    // #region agent log
    fetch('http://127.0.0.1:7611/ingest/9f4ddbca-87eb-4dbf-95cd-77b7a0159033',{method:'POST',headers:{'Content-Type':'application/json','X-Debug-Session-Id':'ac4db2'},body:JSON.stringify({sessionId:'ac4db2',runId:'people-load',hypothesisId:'D',location:'lib/database/contacts.ts:getPeopleList',message:'people query finished',data:{queryMs:Date.now()-queryStarted,rows:rows.length,visible:visible.length},timestamp:Date.now()})}).catch(()=>{});
    // #endregion
    return sortPeople(visible, sort);
  });
}

async function filterGroupedPeopleByList(
  db: Awaited<ReturnType<typeof getDatabase>>,
  people: PeopleListItem[],
  listId: string,
): Promise<PeopleListItem[]> {
  const rows = await db.getAllAsync<{ contact_id: string }>(
    'SELECT contact_id FROM contact_list_members WHERE list_id = ?',
    listId,
  );
  const memberIds = new Set(rows.map((row) => row.contact_id));
  return people.filter((person) => groupIncludesMember(person.sourceContactIds, memberIds));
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
  return enqueueDatabase(async () => {
  const db = await getDatabase();
  const row = await db.getFirstAsync<
    DbContact & {
      profile_id: string | null;
      how_we_met: string | null;
      first_met_date: string | null;
      last_met_date: string | null;
      last_met_note: string | null;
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
  });
}

export async function ensureProfileForContact(contactId: string): Promise<string> {
  const resolved = await resolveContactAndProfile(contactId);
  if (!resolved) {
    throw new Error('Contact not found');
  }
  return resolved.profileId;
}
