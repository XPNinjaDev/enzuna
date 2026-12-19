import type { RelatedPersonRelationship } from './types';

export type RelatedLinkedContact = {
  id: string;
  displayName: string;
  firstName: string | null;
  middleName: string | null;
  lastName: string | null;
  photoUri: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
  updatedAt: string;
};

export type RelatedPerson = {
  id: string;
  profileId: string;
  relationship: RelatedPersonRelationship;
  name: string;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
  notes: string | null;
  sortOrder: number;
  linkedContactId: string | null;
  isReciprocal: boolean;
  linkedContact: RelatedLinkedContact | null;
};

export type RelatedPeopleSqlDb = {
  getAllAsync<T>(sql: string, ...params: Array<string | number | null>): Promise<T[]>;
  getFirstAsync<T>(sql: string, ...params: Array<string | number | null>): Promise<T | null>;
  runAsync(sql: string, ...params: Array<string | number | null>): Promise<unknown>;
};

export type AddRelatedPersonOptions = {
  name?: string;
  linkedContactId?: string | null;
  reciprocal?: boolean;
};

export type LinkRelatedPersonOptions = {
  reciprocal?: boolean;
};

type DbRelatedPersonRow = {
  id: string;
  profile_id: string;
  relationship: RelatedPersonRelationship;
  name: string;
  birthday_day: number | null;
  birthday_month: number | null;
  birthday_year: number | null;
  notes: string | null;
  sort_order: number;
  linked_contact_id: string | null;
  linked_id: string | null;
  linked_display_name: string | null;
  linked_first_name: string | null;
  linked_middle_name: string | null;
  linked_last_name: string | null;
  linked_photo_uri: string | null;
  linked_birthday_day: number | null;
  linked_birthday_month: number | null;
  linked_birthday_year: number | null;
  linked_updated_at: string | null;
  is_reciprocal: number;
};

export const LIST_RELATED_PEOPLE_SQL = `
  SELECT
    r.id,
    r.profile_id,
    r.relationship,
    r.name,
    r.birthday_day,
    r.birthday_month,
    r.birthday_year,
    r.notes,
    r.sort_order,
    r.linked_contact_id,
    c.id AS linked_id,
    c.display_name AS linked_display_name,
    c.first_name AS linked_first_name,
    c.middle_name AS linked_middle_name,
    c.last_name AS linked_last_name,
    c.photo_uri AS linked_photo_uri,
    c.birthday_day AS linked_birthday_day,
    c.birthday_month AS linked_birthday_month,
    c.birthday_year AS linked_birthday_year,
    c.updated_at AS linked_updated_at,
    CASE
      WHEN r.linked_contact_id IS NOT NULL AND EXISTS (
        SELECT 1
        FROM person_profiles owner_p
        JOIN person_profiles target_p ON target_p.contact_id = r.linked_contact_id
        JOIN related_people inverse_r ON inverse_r.profile_id = target_p.id
        WHERE owner_p.id = r.profile_id
          AND inverse_r.linked_contact_id = owner_p.contact_id
      ) THEN 1
      ELSE 0
    END AS is_reciprocal
  FROM related_people r
  LEFT JOIN contacts c ON c.id = r.linked_contact_id
  WHERE r.profile_id = ?
  ORDER BY r.sort_order ASC
`;

function mapRelatedPersonRow(row: DbRelatedPersonRow): RelatedPerson {
  const linkedContact: RelatedLinkedContact | null =
    row.linked_contact_id && row.linked_id && row.linked_display_name != null
      ? {
          id: row.linked_id,
          displayName: row.linked_display_name,
          firstName: row.linked_first_name,
          middleName: row.linked_middle_name,
          lastName: row.linked_last_name,
          photoUri: row.linked_photo_uri,
          birthdayDay: row.linked_birthday_day,
          birthdayMonth: row.linked_birthday_month,
          birthdayYear: row.linked_birthday_year,
          updatedAt: row.linked_updated_at ?? '',
        }
      : null;

  return {
    id: row.id,
    profileId: row.profile_id,
    relationship: row.relationship,
    name: row.name,
    birthdayDay: row.birthday_day,
    birthdayMonth: row.birthday_month,
    birthdayYear: row.birthday_year,
    notes: row.notes,
    sortOrder: row.sort_order,
    linkedContactId: row.linked_contact_id,
    isReciprocal: row.is_reciprocal === 1,
    linkedContact,
  };
}

export async function listRelatedPeopleWithDb(
  db: RelatedPeopleSqlDb,
  profileId: string,
): Promise<RelatedPerson[]> {
  const rows = await db.getAllAsync<DbRelatedPersonRow>(LIST_RELATED_PEOPLE_SQL, profileId);
  return rows.map(mapRelatedPersonRow);
}

export async function hasInverseRelatedLinkWithDb(
  db: RelatedPeopleSqlDb,
  sourceContactId: string,
  targetContactId: string,
): Promise<boolean> {
  const row = await db.getFirstAsync<{ found: number }>(
    `SELECT 1 AS found
     FROM person_profiles p
     JOIN related_people r ON r.profile_id = p.id
     WHERE p.contact_id = ?
       AND r.linked_contact_id = ?
     LIMIT 1`,
    targetContactId,
    sourceContactId,
  );
  return Boolean(row);
}

async function nextSortOrder(db: RelatedPeopleSqlDb, profileId: string): Promise<number> {
  const row = await db.getFirstAsync<{ next_order: number }>(
    'SELECT COALESCE(MAX(sort_order) + 1, 0) AS next_order FROM related_people WHERE profile_id = ?',
    profileId,
  );
  return row?.next_order ?? 0;
}

export function inverseRelationshipFor(
  relationship: RelatedPersonRelationship,
): RelatedPersonRelationship | null {
  if (relationship === 'partner') return 'partner';
  if (relationship === 'sibling') return 'sibling';
  if (relationship === 'kid') return 'parent';
  if (relationship === 'parent') return 'kid';
  return null;
}

async function ensureInverseRelatedLinkWithDb(
  db: RelatedPeopleSqlDb,
  ownerProfileId: string,
  targetContactId: string,
  inverseRelationship: RelatedPersonRelationship,
  createId: () => string,
): Promise<void> {
  const owner = await db.getFirstAsync<{ contact_id: string; display_name: string }>(
    `SELECT p.contact_id, c.display_name
     FROM person_profiles p
     JOIN contacts c ON c.id = p.contact_id
     WHERE p.id = ?`,
    ownerProfileId,
  );
  if (!owner || owner.contact_id === targetContactId) return;

  const targetContact = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM contacts WHERE id = ?',
    targetContactId,
  );
  if (!targetContact) return;

  let targetProfile = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM person_profiles WHERE contact_id = ?',
    targetContactId,
  );
  if (!targetProfile) {
    const newProfileId = createId();
    await db.runAsync(
      'INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)',
      newProfileId,
      targetContactId,
    );
    targetProfile = { id: newProfileId };
  }

  const existingInverse = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM related_people
     WHERE profile_id = ? AND linked_contact_id = ?
     LIMIT 1`,
    targetProfile.id,
    owner.contact_id,
  );
  if (existingInverse) return;

  const sortOrder = await nextSortOrder(db, targetProfile.id);
  await db.runAsync(
    `INSERT INTO related_people (id, profile_id, relationship, name, linked_contact_id, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
    createId(),
    targetProfile.id,
    inverseRelationship,
    owner.display_name,
    owner.contact_id,
    sortOrder,
  );
  await db.runAsync(
    `UPDATE person_profiles SET updated_at = datetime('now') WHERE id = ?`,
    targetProfile.id,
  );
}

export async function addRelatedPersonWithDb(
  db: RelatedPeopleSqlDb,
  profileId: string,
  relationship: RelatedPersonRelationship,
  options: AddRelatedPersonOptions | undefined,
  createId: () => string,
): Promise<string> {
  const linkedContactId = options?.linkedContactId ?? null;
  let resolvedName = options?.name ?? '';

  if (linkedContactId) {
    const owner = await db.getFirstAsync<{ contact_id: string }>(
      'SELECT contact_id FROM person_profiles WHERE id = ?',
      profileId,
    );
    if (owner && owner.contact_id === linkedContactId) {
      throw new Error('Cannot link a contact to themselves.');
    }
    const target = await db.getFirstAsync<{ id: string; display_name: string }>(
      'SELECT id, display_name FROM contacts WHERE id = ?',
      linkedContactId,
    );
    if (!target) {
      throw new Error('Linked contact not found.');
    }
    resolvedName = target.display_name;
  }

  const id = createId();
  const sortOrder = await nextSortOrder(db, profileId);
  await db.runAsync(
    `INSERT INTO related_people (id, profile_id, relationship, name, linked_contact_id, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
    id,
    profileId,
    relationship,
    resolvedName,
    linkedContactId,
    sortOrder,
  );
  await db.runAsync(
    `UPDATE person_profiles SET updated_at = datetime('now') WHERE id = ?`,
    profileId,
  );

  const inverseRelationship = inverseRelationshipFor(relationship);
  if (linkedContactId && inverseRelationship && options?.reciprocal) {
    await ensureInverseRelatedLinkWithDb(
      db,
      profileId,
      linkedContactId,
      inverseRelationship,
      createId,
    );
  }

  return id;
}

export async function linkRelatedPersonWithDb(
  db: RelatedPeopleSqlDb,
  id: string,
  linkedContactId: string,
  options: LinkRelatedPersonOptions | undefined,
  createId: () => string,
): Promise<void> {
  const existing = await db.getFirstAsync<{
    id: string;
    profile_id: string;
    relationship: RelatedPersonRelationship;
  }>('SELECT id, profile_id, relationship FROM related_people WHERE id = ?', id);
  if (!existing) return;

  const owner = await db.getFirstAsync<{ contact_id: string }>(
    'SELECT contact_id FROM person_profiles WHERE id = ?',
    existing.profile_id,
  );
  if (owner && owner.contact_id === linkedContactId) {
    throw new Error('Cannot link a contact to themselves.');
  }

  const target = await db.getFirstAsync<{ id: string; display_name: string }>(
    'SELECT id, display_name FROM contacts WHERE id = ?',
    linkedContactId,
  );
  if (!target) {
    throw new Error('Linked contact not found.');
  }

  await db.runAsync(
    `UPDATE related_people
     SET linked_contact_id = ?, name = ?, updated_at = datetime('now')
     WHERE id = ?`,
    linkedContactId,
    target.display_name,
    id,
  );
  await db.runAsync(
    `UPDATE person_profiles SET updated_at = datetime('now') WHERE id = ?`,
    existing.profile_id,
  );

  const inverseRelationship = inverseRelationshipFor(existing.relationship);
  if (inverseRelationship && options?.reciprocal) {
    await ensureInverseRelatedLinkWithDb(
      db,
      existing.profile_id,
      linkedContactId,
      inverseRelationship,
      createId,
    );
  }
}

export async function unlinkRelatedPersonWithDb(
  db: RelatedPeopleSqlDb,
  id: string,
): Promise<void> {
  const row = await db.getFirstAsync<{
    id: string;
    profile_id: string;
    name: string;
    birthday_day: number | null;
    birthday_month: number | null;
    birthday_year: number | null;
    linked_display_name: string | null;
    linked_birthday_day: number | null;
    linked_birthday_month: number | null;
    linked_birthday_year: number | null;
  }>(
    `SELECT r.id, r.profile_id, r.name, r.birthday_day, r.birthday_month, r.birthday_year,
            c.display_name AS linked_display_name,
            c.birthday_day AS linked_birthday_day,
            c.birthday_month AS linked_birthday_month,
            c.birthday_year AS linked_birthday_year
     FROM related_people r
     LEFT JOIN contacts c ON c.id = r.linked_contact_id
     WHERE r.id = ?`,
    id,
  );
  if (!row) return;

  const snapshotName = row.linked_display_name?.trim() || row.name;
  const hasLinkedBirthday =
    row.linked_birthday_day != null && row.linked_birthday_month != null;
  const birthdayDay = hasLinkedBirthday ? row.linked_birthday_day : row.birthday_day;
  const birthdayMonth = hasLinkedBirthday ? row.linked_birthday_month : row.birthday_month;
  const birthdayYear = hasLinkedBirthday ? row.linked_birthday_year : row.birthday_year;

  await db.runAsync(
    `UPDATE related_people
     SET linked_contact_id = NULL,
         name = ?,
         birthday_day = ?,
         birthday_month = ?,
         birthday_year = ?,
         updated_at = datetime('now')
     WHERE id = ?`,
    snapshotName,
    birthdayDay,
    birthdayMonth,
    birthdayYear,
    id,
  );
  await db.runAsync(
    `UPDATE person_profiles SET updated_at = datetime('now') WHERE id = ?`,
    row.profile_id,
  );
}

export type SearchableRelatedContact = {
  displayName: string;
  nickname?: string | null;
};

function matchRank(contact: SearchableRelatedContact, needle: string): number {
  const name = contact.displayName.trim().toLowerCase();
  const nick = (contact.nickname ?? '').trim().toLowerCase();

  if (name.startsWith(needle)) return 0;
  if (nick && nick.startsWith(needle)) return 1;

  const words = `${name} ${nick}`.split(/[\s\-().,/]+/).filter(Boolean);
  if (words.some((word) => word.startsWith(needle))) return 2;

  if (name.includes(needle) || (nick && nick.includes(needle))) return 3;
  return -1;
}

/** Filters contacts by query and ranks prefix/word-start matches ahead of mid-word substrings. */
export function filterAndRankRelatedContacts<T extends SearchableRelatedContact>(
  contacts: T[],
  query: string,
): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return contacts;

  const ranked: Array<{ contact: T; rank: number }> = [];
  for (const contact of contacts) {
    const rank = matchRank(contact, needle);
    if (rank >= 0) ranked.push({ contact, rank });
  }

  ranked.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    return a.contact.displayName.localeCompare(b.contact.displayName, undefined, {
      sensitivity: 'base',
    });
  });

  return ranked.map((entry) => entry.contact);
}

