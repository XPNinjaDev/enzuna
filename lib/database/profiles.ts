import { getDatabase } from '@/lib/database';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import { createId } from '@/lib/utils/id';
import { snoozeUntilFromToday, todayIsoDate } from '@/lib/utils/dates';
import type { PreferenceCategory, RelatedPersonRelationship } from '@/lib/database/types';

export type PersonProfile = {
  id: string;
  contactId: string;
  howWeMet: string | null;
  lastMetDate: string | null;
  lastMetNote: string | null;
  freeformNotes: string | null;
  nationality: string | null;
  profession: string | null;
  relationshipStatus: string | null;
  birthdayDay: number | null;
  birthdayMonth: number | null;
  birthdayYear: number | null;
  lastContactedDate: string | null;
  checkInSnoozedUntil: string | null;
  checkInMuted: boolean;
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
};

export type LifeEvent = {
  id: string;
  profileId: string;
  whenLabel: string;
  title: string;
  note: string | null;
  eventDate: string | null;
  followUpEnabled: boolean;
  sortOrder: number;
};

export type Preference = {
  id: string;
  profileId: string;
  category: PreferenceCategory;
  value: string;
  sortOrder: number;
};

export type FollowUp = {
  id: string;
  profileId: string;
  description: string;
  dueDate: string | null;
  reminderScheduled: boolean;
  completed: boolean;
  sortOrder: number;
};

export type FullProfile = {
  profile: PersonProfile;
  relatedPeople: RelatedPerson[];
  lifeEvents: LifeEvent[];
  preferences: Preference[];
  followUps: FollowUp[];
};

type DbProfile = {
  id: string;
  contact_id: string;
  how_we_met: string | null;
  last_met_date: string | null;
  last_met_note: string | null;
  freeform_notes: string | null;
  nationality: string | null;
  profession: string | null;
  relationship_status: string | null;
  birthday_day: number | null;
  birthday_month: number | null;
  birthday_year: number | null;
  last_contacted_date: string | null;
  check_in_snoozed_until: string | null;
  check_in_muted: number;
  updated_at: string;
};

export function mapProfileRow(row: DbProfile): PersonProfile {
  return {
    id: row.id,
    contactId: row.contact_id,
    howWeMet: row.how_we_met,
    lastMetDate: row.last_met_date,
    lastMetNote: row.last_met_note,
    freeformNotes: row.freeform_notes,
    nationality: row.nationality,
    profession: row.profession,
    relationshipStatus: row.relationship_status,
    birthdayDay: row.birthday_day,
    birthdayMonth: row.birthday_month,
    birthdayYear: row.birthday_year,
    lastContactedDate: row.last_contacted_date ?? null,
    checkInSnoozedUntil: row.check_in_snoozed_until ?? null,
    checkInMuted: (row.check_in_muted ?? 0) === 1,
    updatedAt: row.updated_at,
  };
}

async function touchProfile(profileId: string) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE person_profiles SET updated_at = datetime('now') WHERE id = ?`,
    profileId,
  );
}

async function ensureProfileIdForContact(contactId: string): Promise<string> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string | null; contact_id: string }>(
    `SELECT c.id as contact_id, p.id as profile_id
     FROM contacts c
     LEFT JOIN person_profiles p ON p.contact_id = c.id
     WHERE c.id = ? OR c.device_contact_id = ?`,
    contactId,
    contactId,
  );
  if (!row) {
    throw new Error('Contact not found');
  }
  if (row.profile_id) return row.profile_id;

  const profileId = createId();
  await db.runAsync(`INSERT INTO person_profiles (id, contact_id) VALUES (?, ?)`, profileId, row.contact_id);
  return profileId;
}

export async function getProfileRelations(profileId: string): Promise<
  Pick<FullProfile, 'relatedPeople' | 'lifeEvents' | 'preferences' | 'followUps'>
> {
  const db = await getDatabase();
  const [relatedPeople, lifeEvents, preferences, followUps] = await Promise.all([
    db.getAllAsync<{
      id: string;
      profile_id: string;
      relationship: RelatedPersonRelationship;
      name: string;
      birthday_day: number | null;
      birthday_month: number | null;
      birthday_year: number | null;
      notes: string | null;
      sort_order: number;
    }>('SELECT * FROM related_people WHERE profile_id = ? ORDER BY sort_order ASC', profileId),
    db.getAllAsync<{
      id: string;
      profile_id: string;
      when_label: string;
      title: string;
      note: string | null;
      event_date: string | null;
      follow_up_enabled: number;
      sort_order: number;
    }>('SELECT * FROM life_events WHERE profile_id = ? ORDER BY sort_order ASC', profileId),
    db.getAllAsync<{
      id: string;
      profile_id: string;
      category: PreferenceCategory;
      value: string;
      sort_order: number;
    }>('SELECT * FROM preferences WHERE profile_id = ? ORDER BY sort_order ASC', profileId),
    db.getAllAsync<{
      id: string;
      profile_id: string;
      description: string;
      due_date: string | null;
      reminder_scheduled: number;
      completed: number;
      sort_order: number;
    }>('SELECT * FROM follow_ups WHERE profile_id = ? ORDER BY sort_order ASC', profileId),
  ]);

  return {
    relatedPeople: relatedPeople.map((r) => ({
      id: r.id,
      profileId: r.profile_id,
      relationship: r.relationship,
      name: r.name,
      birthdayDay: r.birthday_day,
      birthdayMonth: r.birthday_month,
      birthdayYear: r.birthday_year,
      notes: r.notes,
      sortOrder: r.sort_order,
    })),
    lifeEvents: lifeEvents.map((e) => ({
      id: e.id,
      profileId: e.profile_id,
      whenLabel: e.when_label,
      title: e.title,
      note: e.note,
      eventDate: e.event_date,
      followUpEnabled: e.follow_up_enabled === 1,
      sortOrder: e.sort_order,
    })),
    preferences: preferences.map((p) => ({
      id: p.id,
      profileId: p.profile_id,
      category: p.category,
      value: p.value,
      sortOrder: p.sort_order,
    })),
    followUps: followUps.map((f) => ({
      id: f.id,
      profileId: f.profile_id,
      description: f.description,
      dueDate: f.due_date,
      reminderScheduled: f.reminder_scheduled === 1,
      completed: f.completed === 1,
      sortOrder: f.sort_order,
    })),
  };
}

export async function getFullProfile(profileId: string): Promise<FullProfile | null> {
  const db = await getDatabase();
  const profileRow = await db.getFirstAsync<DbProfile>(
    'SELECT * FROM person_profiles WHERE id = ?',
    profileId,
  );
  if (!profileRow) return null;

  const relations = await getProfileRelations(profileId);
  return {
    profile: mapProfileRow(profileRow),
    ...relations,
  };
}

export async function updateProfileFields(
  profileId: string,
  fields: Partial<{
    howWeMet: string;
    lastMetDate: string | null;
    lastMetNote: string;
    freeformNotes: string;
    nationality: string;
    profession: string;
    relationshipStatus: string;
    birthdayDay: number | null;
    birthdayMonth: number | null;
    birthdayYear: number | null;
    lastContactedDate: string | null;
    checkInSnoozedUntil: string | null;
    checkInMuted: boolean;
  }>,
) {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  const mapping: Record<string, string> = {
    howWeMet: 'how_we_met',
    lastMetDate: 'last_met_date',
    lastMetNote: 'last_met_note',
    freeformNotes: 'freeform_notes',
    nationality: 'nationality',
    profession: 'profession',
    relationshipStatus: 'relationship_status',
    birthdayDay: 'birthday_day',
    birthdayMonth: 'birthday_month',
    birthdayYear: 'birthday_year',
    lastContactedDate: 'last_contacted_date',
    checkInSnoozedUntil: 'check_in_snoozed_until',
    checkInMuted: 'check_in_muted',
  };

  for (const [key, column] of Object.entries(mapping)) {
    let value = fields[key as keyof typeof fields];
    if (value === undefined) continue;
    if (key === 'checkInMuted') {
      sets.push(`${column} = ?`);
      values.push(value ? 1 : 0);
      continue;
    }
    sets.push(`${column} = ?`);
    values.push(value as string | number | null);
  }

  if (sets.length === 0) return;

  sets.push(`updated_at = datetime('now')`);
  values.push(profileId);

  await db.runAsync(
    `UPDATE person_profiles SET ${sets.join(', ')} WHERE id = ?`,
    ...values,
  );

  const affectsToday =
    fields.birthdayDay !== undefined ||
    fields.birthdayMonth !== undefined ||
    fields.birthdayYear !== undefined ||
    fields.lastMetDate !== undefined ||
    fields.lastContactedDate !== undefined ||
    fields.checkInSnoozedUntil !== undefined ||
    fields.checkInMuted !== undefined;
  if (affectsToday) {
    invalidateTodayFeed();
  }
}

export async function logContactedToday(profileId: string): Promise<void> {
  const db = await getDatabase();
  const today = todayIsoDate();
  await db.runAsync(
    `UPDATE person_profiles
     SET last_contacted_date = ?, check_in_snoozed_until = NULL, updated_at = datetime('now')
     WHERE id = ?`,
    today,
    profileId,
  );
  invalidateTodayFeed();
}

export async function logReachedOut(contactId: string): Promise<void> {
  const profileId = await ensureProfileIdForContact(contactId);
  await logContactedToday(profileId);
  rescheduleNotificationsInBackground();
}

export async function snoozeCheckIn(contactId: string, intervalMonths: number): Promise<void> {
  const profileId = await ensureProfileIdForContact(contactId);
  const until = snoozeUntilFromToday(intervalMonths);
  await updateProfileFields(profileId, { checkInSnoozedUntil: until });
  rescheduleNotificationsInBackground();
}

export async function updatePendingCheckInSnoozes(intervalMonths: number): Promise<void> {
  const db = await getDatabase();
  const today = todayIsoDate();
  const snoozeUntil = snoozeUntilFromToday(intervalMonths);
  await db.runAsync(
    `UPDATE person_profiles
     SET check_in_snoozed_until = ?, updated_at = datetime('now')
     WHERE check_in_muted = 0
       AND check_in_snoozed_until IS NOT NULL
       AND check_in_snoozed_until > ?`,
    snoozeUntil,
    today,
  );
  invalidateTodayFeed();
}

export async function setCheckInMuted(contactId: string, muted: boolean): Promise<void> {
  const profileId = await ensureProfileIdForContact(contactId);
  await updateProfileFields(profileId, { checkInMuted: muted });
  rescheduleNotificationsInBackground();
}

export async function logMetToday(profileId: string, note?: string) {
  const db = await getDatabase();
  const today = todayIsoDate();
  await db.runAsync(
    `UPDATE person_profiles
     SET last_met_date = ?, last_met_note = COALESCE(?, last_met_note),
         check_in_snoozed_until = NULL, updated_at = datetime('now')
     WHERE id = ?`,
    today,
    note ?? null,
    profileId,
  );
  invalidateTodayFeed();
}

export async function appendNote(profileId: string, note: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ freeform_notes: string | null }>(
    'SELECT freeform_notes FROM person_profiles WHERE id = ?',
    profileId,
  );
  const existing = row?.freeform_notes?.trim();
  const next = existing ? `${existing}\n\n${note.trim()}` : note.trim();
  await updateProfileFields(profileId, { freeformNotes: next });
}

export async function addRelatedPerson(
  profileId: string,
  relationship: RelatedPersonRelationship,
): Promise<string> {
  const db = await getDatabase();
  const id = createId();
  const count = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM related_people WHERE profile_id = ?',
    profileId,
  );
  await db.runAsync(
    `INSERT INTO related_people (id, profile_id, relationship, name, sort_order) VALUES (?, ?, ?, '', ?)`,
    id,
    profileId,
    relationship,
    count?.c ?? 0,
  );
  await touchProfile(profileId);
  return id;
}

export async function updateRelatedPerson(
  id: string,
  fields: Partial<{
    name: string;
    birthdayDay: number | null;
    birthdayMonth: number | null;
    birthdayYear: number | null;
    notes: string;
  }>,
) {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  const mapping: Record<string, string> = {
    name: 'name',
    birthdayDay: 'birthday_day',
    birthdayMonth: 'birthday_month',
    birthdayYear: 'birthday_year',
    notes: 'notes',
  };
  for (const [key, col] of Object.entries(mapping)) {
    const val = fields[key as keyof typeof fields];
    if (val !== undefined) {
      sets.push(`${col} = ?`);
      values.push(val as string | number | null);
    }
  }
  if (!sets.length) return;
  values.push(id);
  await db.runAsync(`UPDATE related_people SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...values);
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM related_people WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
}

export async function deleteRelatedPerson(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM related_people WHERE id = ?', id);
  await db.runAsync('DELETE FROM related_people WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
}

export async function addLifeEvent(profileId: string): Promise<string> {
  const db = await getDatabase();
  const id = createId();
  const count = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM life_events WHERE profile_id = ?',
    profileId,
  );
  await db.runAsync(
    `INSERT INTO life_events (id, profile_id, when_label, title, sort_order) VALUES (?, ?, '', '', ?)`,
    id,
    profileId,
    count?.c ?? 0,
  );
  await touchProfile(profileId);
  invalidateTodayFeed();
  return id;
}

export async function updateLifeEvent(
  id: string,
  fields: Partial<{
    whenLabel: string;
    title: string;
    note: string;
    eventDate: string | null;
    followUpEnabled: boolean;
  }>,
) {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (fields.whenLabel !== undefined) {
    sets.push('when_label = ?');
    values.push(fields.whenLabel);
  }
  if (fields.title !== undefined) {
    sets.push('title = ?');
    values.push(fields.title);
  }
  if (fields.note !== undefined) {
    sets.push('note = ?');
    values.push(fields.note);
  }
  if (fields.eventDate !== undefined) {
    sets.push('event_date = ?');
    values.push(fields.eventDate);
  }
  if (fields.followUpEnabled !== undefined) {
    sets.push('follow_up_enabled = ?');
    values.push(fields.followUpEnabled ? 1 : 0);
  }
  if (!sets.length) return;
  values.push(id);
  await db.runAsync(`UPDATE life_events SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...values);
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM life_events WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
  invalidateTodayFeed();
}

export async function deleteLifeEvent(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM life_events WHERE id = ?', id);
  await db.runAsync('DELETE FROM life_events WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
  invalidateTodayFeed();
}

export async function addPreference(profileId: string, category: PreferenceCategory): Promise<string> {
  const db = await getDatabase();
  const id = createId();
  const count = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM preferences WHERE profile_id = ?',
    profileId,
  );
  await db.runAsync(
    `INSERT INTO preferences (id, profile_id, category, value, sort_order) VALUES (?, ?, ?, '', ?)`,
    id,
    profileId,
    category,
    count?.c ?? 0,
  );
  await touchProfile(profileId);
  return id;
}

export async function updatePreference(id: string, value: string) {
  const db = await getDatabase();
  await db.runAsync(`UPDATE preferences SET value = ?, updated_at = datetime('now') WHERE id = ?`, value, id);
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM preferences WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
}

export async function deletePreference(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM preferences WHERE id = ?', id);
  await db.runAsync('DELETE FROM preferences WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
}

export async function addFollowUp(profileId: string): Promise<string> {
  const db = await getDatabase();
  const id = createId();
  const count = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) as c FROM follow_ups WHERE profile_id = ?',
    profileId,
  );
  await db.runAsync(
    `INSERT INTO follow_ups (id, profile_id, description, reminder_scheduled, sort_order)
     VALUES (?, ?, '', 1, ?)`,
    id,
    profileId,
    count?.c ?? 0,
  );
  await touchProfile(profileId);
  invalidateTodayFeed();
  return id;
}

export async function updateFollowUp(
  id: string,
  fields: Partial<{ description: string; dueDate: string | null; completed: boolean; reminderScheduled: boolean }>,
) {
  const db = await getDatabase();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];
  if (fields.description !== undefined) {
    sets.push('description = ?');
    values.push(fields.description);
  }
  if (fields.dueDate !== undefined) {
    sets.push('due_date = ?');
    values.push(fields.dueDate);
  }
  if (fields.completed !== undefined) {
    sets.push('completed = ?');
    values.push(fields.completed ? 1 : 0);
  }
  if (fields.reminderScheduled !== undefined) {
    sets.push('reminder_scheduled = ?');
    values.push(fields.reminderScheduled ? 1 : 0);
  }
  if (!sets.length) return;
  values.push(id);
  await db.runAsync(`UPDATE follow_ups SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...values);
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM follow_ups WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
  invalidateTodayFeed();
}

export async function deleteFollowUp(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM follow_ups WHERE id = ?', id);
  await db.runAsync('DELETE FROM follow_ups WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
  invalidateTodayFeed();
}
