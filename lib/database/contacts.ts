import { getDatabase } from '@/lib/database';
import { mapProfileRow, type PersonProfile } from '@/lib/database/profiles';
import { createId } from '@/lib/utils/id';

export type ContactRow = {
  id: string;
  deviceContactId: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  photoUri: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
};

export type PeopleListItem = ContactRow & {
  profileId: string | null;
  lastMetDate: string | null;
  profileUpdatedAt: string | null;
};

export type SortMode = 'az' | 'last_met' | 'recent';

type DbContact = {
  id: string;
  device_contact_id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  photo_uri: string | null;
  birthday_day: number | null;
  birthday_month: number | null;
  birthday_year: number | null;
};

const UPSERT_CONTACT_SQL = `
  INSERT INTO contacts (
    id, device_contact_id, display_name, phone, email, photo_uri,
    birthday_day, birthday_month, birthday_year, updated_at
  ) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, datetime('now'))
  ON CONFLICT(device_contact_id) DO UPDATE SET
    display_name = excluded.display_name,
    phone = excluded.phone,
    email = excluded.email,
    birthday_day = excluded.birthday_day,
    birthday_month = excluded.birthday_month,
    birthday_year = excluded.birthday_year,
    updated_at = datetime('now')
`;

function mapContact(row: DbContact): ContactRow {
  return {
    id: row.id,
    deviceContactId: row.device_contact_id,
    displayName: row.display_name,
    phone: row.phone,
    email: row.email,
    photoUri: row.photo_uri,
    birthdayDay: row.birthday_day,
    birthdayMonth: row.birthday_month,
    birthdayYear: row.birthday_year,
  };
}

export async function syncContactsFromDevice(): Promise<{
  permissionDenied: boolean;
  syncedCount: number;
}> {
  const ContactsModule = await import('expo-contacts');
  const { status } = await ContactsModule.getPermissionsAsync();

  if (status !== 'granted') {
    return { permissionDenied: true, syncedCount: 0 };
  }

  const { data } = await ContactsModule.getContactsAsync({
    fields: [
      ContactsModule.Fields.PhoneNumbers,
      ContactsModule.Fields.Emails,
      ContactsModule.Fields.Birthday,
    ],
    sort: ContactsModule.SortTypes.FirstName,
  });

  const db = await getDatabase();
  const upserts: (string | number | null)[][] = [];

  for (const contact of data) {
    if (!contact.name) continue;
    const deviceId = contact.id ?? contact.name;
    const phone = contact.phoneNumbers?.[0]?.number ?? null;
    const email = contact.emails?.[0]?.email ?? null;
    const birthday = contact.birthday;

    upserts.push([
      deviceId,
      deviceId,
      contact.name,
      phone,
      email,
      birthday?.day ?? null,
      birthday?.month != null ? birthday.month + 1 : null,
      birthday?.year ?? null,
    ]);
  }

  await db.withTransactionAsync(async () => {
    for (const params of upserts) {
      await db.runAsync(UPSERT_CONTACT_SQL, ...params);
    }
  });

  return { permissionDenied: false, syncedCount: upserts.length };
}

export async function getPeopleList(sort: SortMode): Promise<PeopleListItem[]> {
  const db = await getDatabase();

  let orderBy = 'c.display_name COLLATE NOCASE ASC';
  if (sort === 'last_met') {
    orderBy = `CASE WHEN p.last_met_date IS NULL THEN 1 ELSE 0 END, p.last_met_date DESC`;
  } else if (sort === 'recent') {
    orderBy = `COALESCE(p.updated_at, c.updated_at) DESC`;
  }

  const rows = await db.getAllAsync<
    DbContact & {
      profile_id: string | null;
      last_met_date: string | null;
      profile_updated_at: string | null;
    }
  >(
    `SELECT c.*, p.id as profile_id, p.last_met_date, p.updated_at as profile_updated_at
     FROM contacts c
     LEFT JOIN person_profiles p ON p.contact_id = c.id
     ORDER BY ${orderBy}`,
  );

  return rows.map((row) => ({
    ...mapContact(row),
    profileId: row.profile_id,
    lastMetDate: row.last_met_date,
    profileUpdatedAt: row.profile_updated_at,
  }));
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
      last_met_date: string | null;
      last_met_note: string | null;
      freeform_notes: string | null;
      nationality: string | null;
      profession: string | null;
      relationship_status: string | null;
      profile_birthday_day: number | null;
      profile_birthday_month: number | null;
      profile_birthday_year: number | null;
      profile_updated_at: string | null;
    }
  >(
    `SELECT c.*,
            p.id as profile_id,
            p.how_we_met,
            p.last_met_date,
            p.last_met_note,
            p.freeform_notes,
            p.nationality,
            p.profession,
            p.relationship_status,
            p.birthday_day as profile_birthday_day,
            p.birthday_month as profile_birthday_month,
            p.birthday_year as profile_birthday_year,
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
      `INSERT INTO person_profiles (
        id, contact_id, birthday_day, birthday_month, birthday_year
      ) VALUES (?, ?, ?, ?, ?)`,
      profileId,
      contact.id,
      contact.birthdayDay,
      contact.birthdayMonth,
      contact.birthdayYear,
    );
    return {
      contact,
      profileId,
      profile: {
        id: profileId,
        contactId: contact.id,
        howWeMet: null,
        lastMetDate: null,
        lastMetNote: null,
        freeformNotes: null,
        nationality: null,
        profession: null,
        relationshipStatus: null,
        birthdayDay: contact.birthdayDay,
        birthdayMonth: contact.birthdayMonth,
        birthdayYear: contact.birthdayYear,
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
      last_met_date: row.last_met_date,
      last_met_note: row.last_met_note,
      freeform_notes: row.freeform_notes,
      nationality: row.nationality,
      profession: row.profession,
      relationship_status: row.relationship_status,
      birthday_day: row.profile_birthday_day,
      birthday_month: row.profile_birthday_month,
      birthday_year: row.profile_birthday_year,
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
