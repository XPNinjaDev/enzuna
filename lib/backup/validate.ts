import { SCHEMA_VERSION } from '@/lib/database/schema';

import {
  BACKUP_FORMAT,
  BACKUP_FORMAT_VERSION,
  BACKUP_TABLES,
  PREFERENCE_CATEGORIES,
  RELATED_PEOPLE_RELATIONSHIPS,
  TODAY_DISMISSAL_KINDS,
  type BackupParseResult,
  type BackupRow,
  type BackupTableName,
  type BackupTables,
  type EnzunaBackup,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function fail(error: string): BackupParseResult {
  return { ok: false, error };
}

function asRows(value: unknown, table: BackupTableName): BackupRow[] | string {
  if (!Array.isArray(value)) return `"${table}" must be an array.`;
  const rows: BackupRow[] = [];
  for (let index = 0; index < value.length; index += 1) {
    const row = value[index];
    if (!isRecord(row)) return `"${table}" row ${index + 1} is not an object.`;
    rows.push(row);
  }
  return rows;
}

function requireId(row: BackupRow, field: string, table: BackupTableName, index: number): string | null {
  if (!isNonEmptyString(row[field])) {
    return `"${table}" row ${index + 1} is missing ${field}.`;
  }
  return null;
}

function requireString(row: BackupRow, field: string, table: BackupTableName, index: number): string | null {
  const value = row[field];
  if (value == null) {
    row[field] = '';
    return null;
  }
  if (typeof value !== 'string') {
    return `"${table}" row ${index + 1} is missing ${field}.`;
  }
  return null;
}

function uniqueIds(rows: BackupRow[], field: string, table: BackupTableName): string | null {
  const seen = new Set<string>();
  for (let index = 0; index < rows.length; index += 1) {
    const value = rows[index]?.[field];
    if (!isNonEmptyString(value)) continue;
    if (seen.has(value)) {
      return `"${table}" has a duplicate ${field}.`;
    }
    seen.add(value);
  }
  return null;
}

function idSet(rows: BackupRow[], field: string): Set<string> {
  const ids = new Set<string>();
  for (const row of rows) {
    if (isNonEmptyString(row[field])) ids.add(row[field]);
  }
  return ids;
}

function assertForeignKeys(
  rows: BackupRow[],
  field: string,
  table: BackupTableName,
  parents: Set<string>,
  parentName: string,
): string | null {
  for (let index = 0; index < rows.length; index += 1) {
    const value = rows[index]?.[field];
    if (!isNonEmptyString(value) || parents.has(value)) continue;
    return `"${table}" row ${index + 1} references a missing ${parentName}.`;
  }
  return null;
}

function allowedValue(
  rows: BackupRow[],
  field: string,
  table: BackupTableName,
  allowed: readonly string[],
): string | null {
  const allowedSet = new Set(allowed);
  for (let index = 0; index < rows.length; index += 1) {
    const value = rows[index]?.[field];
    if (value == null) continue;
    if (typeof value !== 'string' || !allowedSet.has(value)) {
      return `"${table}" row ${index + 1} has an invalid ${field}.`;
    }
  }
  return null;
}

function validateTableRows(tables: BackupTables): string | null {
  for (let index = 0; index < tables.contacts.length; index += 1) {
    const row = tables.contacts[index]!;
    const missingId = requireId(row, 'id', 'contacts', index);
    if (missingId) return missingId;
    const missingDeviceId = requireId(row, 'device_contact_id', 'contacts', index);
    if (missingDeviceId) return missingDeviceId;
    const missingName = requireId(row, 'display_name', 'contacts', index);
    if (missingName) return missingName;
  }

  for (let index = 0; index < tables.person_profiles.length; index += 1) {
    const row = tables.person_profiles[index]!;
    const missingId = requireId(row, 'id', 'person_profiles', index);
    if (missingId) return missingId;
    const missingContact = requireId(row, 'contact_id', 'person_profiles', index);
    if (missingContact) return missingContact;
  }

  for (let index = 0; index < tables.related_people.length; index += 1) {
    const row = tables.related_people[index]!;
    const missingId = requireId(row, 'id', 'related_people', index);
    if (missingId) return missingId;
    const missingProfile = requireId(row, 'profile_id', 'related_people', index);
    if (missingProfile) return missingProfile;
    const missingName = requireId(row, 'name', 'related_people', index);
    if (missingName) return missingName;
  }

  for (let index = 0; index < tables.preferences.length; index += 1) {
    const row = tables.preferences[index]!;
    const missingId = requireId(row, 'id', 'preferences', index);
    if (missingId) return missingId;
    const missingProfile = requireId(row, 'profile_id', 'preferences', index);
    if (missingProfile) return missingProfile;
    const missingValue = requireId(row, 'value', 'preferences', index);
    if (missingValue) return missingValue;
  }

  for (let index = 0; index < tables.follow_ups.length; index += 1) {
    const row = tables.follow_ups[index]!;
    const missingId = requireId(row, 'id', 'follow_ups', index);
    if (missingId) return missingId;
    const missingProfile = requireId(row, 'profile_id', 'follow_ups', index);
    if (missingProfile) return missingProfile;
    const missingDescription = requireString(row, 'description', 'follow_ups', index);
    if (missingDescription) return missingDescription;
  }

  for (let index = 0; index < tables.life_events.length; index += 1) {
    const row = tables.life_events[index]!;
    const missingId = requireId(row, 'id', 'life_events', index);
    if (missingId) return missingId;
    const missingProfile = requireId(row, 'profile_id', 'life_events', index);
    if (missingProfile) return missingProfile;
    const missingTitle = requireId(row, 'title', 'life_events', index);
    if (missingTitle) return missingTitle;
    const missingWhen = requireId(row, 'when_label', 'life_events', index);
    if (missingWhen) return missingWhen;
  }

  for (let index = 0; index < tables.app_settings.length; index += 1) {
    const row = tables.app_settings[index]!;
    if (!isNonEmptyString(row.key) || typeof row.value !== 'string') {
      return `"app_settings" row ${index + 1} is missing key or value.`;
    }
  }

  for (let index = 0; index < tables.today_dismissals.length; index += 1) {
    const row = tables.today_dismissals[index]!;
    const missingId = requireId(row, 'id', 'today_dismissals', index);
    if (missingId) return missingId;
    const missingKey = requireId(row, 'item_key', 'today_dismissals', index);
    if (missingKey) return missingKey;
    const missingDate = requireId(row, 'dismissed_on', 'today_dismissals', index);
    if (missingDate) return missingDate;
  }

  return (
    uniqueIds(tables.contacts, 'id', 'contacts') ??
    uniqueIds(tables.contacts, 'device_contact_id', 'contacts') ??
    uniqueIds(tables.person_profiles, 'id', 'person_profiles') ??
    uniqueIds(tables.person_profiles, 'contact_id', 'person_profiles') ??
    uniqueIds(tables.related_people, 'id', 'related_people') ??
    uniqueIds(tables.preferences, 'id', 'preferences') ??
    uniqueIds(tables.follow_ups, 'id', 'follow_ups') ??
    uniqueIds(tables.life_events, 'id', 'life_events') ??
    uniqueIds(tables.app_settings, 'key', 'app_settings') ??
    uniqueIds(tables.today_dismissals, 'id', 'today_dismissals') ??
    allowedValue(tables.related_people, 'relationship', 'related_people', RELATED_PEOPLE_RELATIONSHIPS) ??
    allowedValue(tables.preferences, 'category', 'preferences', PREFERENCE_CATEGORIES) ??
    allowedValue(tables.today_dismissals, 'kind', 'today_dismissals', TODAY_DISMISSAL_KINDS) ??
    null
  );
}

export function parseAndValidateBackup(raw: string): BackupParseResult {
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    return fail('This file is empty.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail('This file is not valid JSON.');
  }

  if (!isRecord(parsed)) {
    return fail('This file is not an Enzuna backup.');
  }

  if (parsed.format !== BACKUP_FORMAT) {
    return fail('This file is not an Enzuna backup.');
  }

  if (parsed.formatVersion !== BACKUP_FORMAT_VERSION) {
    return fail('This backup was made with a newer version of Enzuna.');
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion) || parsed.schemaVersion < 1) {
    return fail('This backup has an invalid schema version.');
  }

  if (parsed.schemaVersion > SCHEMA_VERSION) {
    return fail('This backup was made with a newer version of Enzuna.');
  }

  if (typeof parsed.exportedAt !== 'string' || parsed.exportedAt.trim().length === 0) {
    return fail('This backup is missing an export date.');
  }

  if (typeof parsed.appVersion !== 'string') {
    return fail('This backup is missing an app version.');
  }

  if (!isRecord(parsed.tables)) {
    return fail('This backup is missing notebook tables.');
  }

  const tables = {} as BackupTables;
  for (const table of BACKUP_TABLES) {
    const rows = asRows(parsed.tables[table], table);
    if (typeof rows === 'string') return fail(rows);
    tables[table] = rows;
  }

  const rowError = validateTableRows(tables);
  if (rowError) return fail(rowError);

  const contactIds = idSet(tables.contacts, 'id');
  const profileIds = idSet(tables.person_profiles, 'id');

  const fkError =
    assertForeignKeys(tables.person_profiles, 'contact_id', 'person_profiles', contactIds, 'contact') ??
    assertForeignKeys(tables.related_people, 'profile_id', 'related_people', profileIds, 'profile') ??
    assertForeignKeys(tables.preferences, 'profile_id', 'preferences', profileIds, 'profile') ??
    assertForeignKeys(tables.follow_ups, 'profile_id', 'follow_ups', profileIds, 'profile') ??
    assertForeignKeys(tables.life_events, 'profile_id', 'life_events', profileIds, 'profile');

  if (fkError) return fail(fkError);

  const backup: EnzunaBackup = {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: parsed.appVersion,
    schemaVersion: parsed.schemaVersion,
    exportedAt: parsed.exportedAt,
    counts: {
      contacts: tables.contacts.length,
      profiles: tables.person_profiles.length,
      followUps: tables.follow_ups.length,
      relatedPeople: tables.related_people.length,
      preferences: tables.preferences.length,
    },
    tables,
  };

  return { ok: true, backup };
}
