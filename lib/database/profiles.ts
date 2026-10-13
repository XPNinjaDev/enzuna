import { getDatabase } from '@/lib/database';
import { invalidateTodayFeed } from '@/lib/today-feed-invalidation';
import { rescheduleNotificationsInBackground } from '@/lib/notifications';
import { createId } from '@/lib/utils/id';
import { snoozeUntilFromToday, todayIsoDate } from '@/lib/utils/dates';
import { advanceRecurrence, revertRecurrence, type RecurrenceRule } from '@/lib/utils/recurrence';
import type { PreferenceCategory, RelatedPersonRelationship } from '@/lib/database/types';

export type PersonProfile = {
  id: string;
  contactId: string;
  howWeMet: string | null;
  firstMetDate: string | null;
  lastMetDate: string | null;
  lastMetNote: string | null;
  freeformNotes: string | null;
  nationality: string | null;
  currentLocation: string | null;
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
  completedAt: string | null;
  recurrence: RecurrenceRule | null;
  sortOrder: number;
};

export type FullProfile = {
  profile: PersonProfile;
  relatedPeople: RelatedPerson[];
  preferences: Preference[];
  followUps: FollowUp[];
};

type DbFollowUpRow = {
  id: string;
  profile_id: string;
  description: string;
  due_date: string | null;
  reminder_scheduled: number;
  completed: number;
  completed_at: string | null;
  recurrence_type: string | null;
  recurrence_interval: number | null;
  recurrence_days_of_week: string | null;
  recurrence_end_type: string | null;
  recurrence_end_date: string | null;
  recurrence_end_occurrences: number | null;
  sort_order: number;
};

function parseRecurrence(row: DbFollowUpRow): RecurrenceRule | null {
  if (!row.recurrence_type) return null;
  let daysOfWeek: number[] | null = null;
  if (row.recurrence_days_of_week) {
    try {
      const parsed = JSON.parse(row.recurrence_days_of_week);
      if (Array.isArray(parsed)) {
        daysOfWeek = parsed.filter((d) => typeof d === 'number');
      }
    } catch {
      daysOfWeek = null;
    }
  }
  return {
    frequency: row.recurrence_type as RecurrenceRule['frequency'],
    interval: row.recurrence_interval ?? 1,
    daysOfWeek,
    endType: (row.recurrence_end_type as RecurrenceRule['endType']) ?? 'never',
    endDate: row.recurrence_end_date,
    endOccurrences: row.recurrence_end_occurrences,
  };
}

function mapFollowUpRow(row: DbFollowUpRow): FollowUp {
  return {
    id: row.id,
    profileId: row.profile_id,
    description: row.description,
    dueDate: row.due_date,
    reminderScheduled: row.reminder_scheduled === 1,
    completed: row.completed === 1,
    completedAt: row.completed_at,
    recurrence: parseRecurrence(row),
    sortOrder: row.sort_order,
  };
}

type DbProfile = {
  id: string;
  contact_id: string;
  how_we_met: string | null;
  first_met_date: string | null;
  last_met_date: string | null;
  last_met_note: string | null;
  freeform_notes: string | null;
  nationality: string | null;
  current_location: string | null;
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
    firstMetDate: row.first_met_date ?? null,
    lastMetDate: row.last_met_date,
    lastMetNote: row.last_met_note,
    freeformNotes: row.freeform_notes,
    nationality: row.nationality,
    currentLocation: row.current_location ?? null,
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

/** Person-page contact edits (phone, email, company, birthday) live on the contact row.
 *  Recently updated also reads the profile timestamp, so mark that row too. */
export async function touchProfileForContact(contactId: string): Promise<void> {
  const profileId = await ensureProfileIdForContact(contactId);
  await touchProfile(profileId);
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
  Pick<FullProfile, 'relatedPeople' | 'preferences' | 'followUps'>
> {
  const db = await getDatabase();
  const [relatedPeople, preferences, followUps] = await Promise.all([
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
      category: PreferenceCategory;
      value: string;
      sort_order: number;
    }>('SELECT * FROM preferences WHERE profile_id = ? ORDER BY sort_order ASC', profileId),
    db.getAllAsync<DbFollowUpRow>(
      'SELECT * FROM follow_ups WHERE profile_id = ? ORDER BY sort_order ASC',
      profileId,
    ),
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
    preferences: preferences.map((p) => ({
      id: p.id,
      profileId: p.profile_id,
      category: p.category,
      value: p.value,
      sortOrder: p.sort_order,
    })),
    followUps: followUps.map(mapFollowUpRow),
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
    firstMetDate: string | null;
    lastMetDate: string | null;
    lastMetNote: string;
    freeformNotes: string;
    nationality: string;
    currentLocation: string;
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
    firstMetDate: 'first_met_date',
    lastMetDate: 'last_met_date',
    lastMetNote: 'last_met_note',
    freeformNotes: 'freeform_notes',
    nationality: 'nationality',
    currentLocation: 'current_location',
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
    fields.firstMetDate !== undefined ||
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
  fields: Partial<{
    description: string;
    dueDate: string | null;
    completed: boolean;
    reminderScheduled: boolean;
    recurrence: RecurrenceRule | null;
  }>,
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
    if (fields.completed) {
      sets.push('completed_at = ?');
      values.push(todayIsoDate());
    } else {
      sets.push('completed_at = ?');
      values.push(null);
    }
  }
  if (fields.reminderScheduled !== undefined) {
    sets.push('reminder_scheduled = ?');
    values.push(fields.reminderScheduled ? 1 : 0);
  }
  if (fields.recurrence !== undefined) {
    const rule = fields.recurrence;
    sets.push('recurrence_type = ?');
    values.push(rule ? rule.frequency : null);
    sets.push('recurrence_interval = ?');
    values.push(rule ? Math.max(1, Math.floor(rule.interval || 1)) : 1);
    sets.push('recurrence_days_of_week = ?');
    values.push(rule && rule.daysOfWeek ? JSON.stringify(rule.daysOfWeek) : null);
    sets.push('recurrence_end_type = ?');
    values.push(rule ? rule.endType : null);
    sets.push('recurrence_end_date = ?');
    values.push(rule ? rule.endDate : null);
    sets.push('recurrence_end_occurrences = ?');
    values.push(rule ? rule.endOccurrences : null);
  }
  if (!sets.length) return;
  values.push(id);
  await db.runAsync(`UPDATE follow_ups SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`, ...values);
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM follow_ups WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
  invalidateTodayFeed();
}

export type CompleteFollowUpResult =
  | { rescheduled: true; dueDate: string; recurrence: RecurrenceRule | null }
  | { rescheduled: false };

/**
 * Marks a follow-up complete. For recurring follow-ups this instead advances the
 * due date to the next occurrence (and keeps it active) until the recurrence ends.
 */
export async function completeFollowUp(id: string): Promise<CompleteFollowUpResult> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DbFollowUpRow>('SELECT * FROM follow_ups WHERE id = ?', id);
  if (!row) return { rescheduled: false };

  const recurrence = parseRecurrence(row);
  if (recurrence) {
    const anchor = row.due_date ?? todayIsoDate();
    const advanced = advanceRecurrence(anchor, recurrence);
    if (advanced) {
      await updateFollowUp(id, {
        dueDate: advanced.dueDate,
        recurrence: advanced.rule,
        completed: false,
      });
      return { rescheduled: true, dueDate: advanced.dueDate, recurrence: advanced.rule };
    }
  }

  await updateFollowUp(id, { completed: true });
  return { rescheduled: false };
}

/** Reopens a follow-up that was completed or advanced today. */
export async function reopenFollowUp(id: string): Promise<void> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<DbFollowUpRow>('SELECT * FROM follow_ups WHERE id = ?', id);
  if (!row) return;

  if (row.completed) {
    await updateFollowUp(id, { completed: false });
    return;
  }

  const recurrence = parseRecurrence(row);
  if (recurrence && row.due_date) {
    const reverted = revertRecurrence(row.due_date, recurrence);
    if (reverted) {
      await updateFollowUp(id, { dueDate: reverted.dueDate, recurrence: reverted.rule });
    }
  }
}

export async function deleteFollowUp(id: string) {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ profile_id: string }>('SELECT profile_id FROM follow_ups WHERE id = ?', id);
  await db.runAsync('DELETE FROM follow_ups WHERE id = ?', id);
  if (row) await touchProfile(row.profile_id);
  invalidateTodayFeed();
}
