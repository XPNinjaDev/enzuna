export const BACKUP_FORMAT = 'enzuna-backup';
export const BACKUP_FORMAT_VERSION = 1;

export const BACKUP_TABLES = [
  'contacts',
  'person_profiles',
  'notes',
  'related_people',
  'preferences',
  'follow_ups',
  'life_events',
  'app_settings',
  'today_dismissals',
  'contact_lists',
  'contact_list_members',
] as const;

export type BackupTableName = (typeof BACKUP_TABLES)[number];

export type BackupRow = Record<string, unknown>;

export type BackupCounts = {
  contacts: number;
  profiles: number;
  followUps: number;
  relatedPeople: number;
  preferences: number;
  lists: number;
  listMembers: number;
};

export type BackupTables = Record<BackupTableName, BackupRow[]>;

export type EnzunaBackup = {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  appVersion: string;
  schemaVersion: number;
  exportedAt: string;
  counts: BackupCounts;
  tables: BackupTables;
};

export type BackupParseResult =
  | { ok: true; backup: EnzunaBackup }
  | { ok: false; error: string };

export const TABLE_COLUMNS: Record<BackupTableName, readonly string[]> = {
  contacts: [
    'id',
    'device_contact_id',
    'display_name',
    'phone',
    'email',
    'photo_uri',
    'birthday_day',
    'birthday_month',
    'birthday_year',
    'created_at',
    'updated_at',
    'first_name',
    'middle_name',
    'last_name',
    'phones_json',
    'emails_json',
    'company',
    'job_title',
    'department',
    'nickname',
    'addresses_json',
    'urls_json',
  ],
  person_profiles: [
    'id',
    'contact_id',
    'how_we_met',
    'last_met_date',
    'last_met_note',
    'freeform_notes',
    'nationality',
    'profession',
    'relationship_status',
    'birthday_day',
    'birthday_month',
    'birthday_year',
    'check_in_interval_months',
    'created_at',
    'updated_at',
    'last_contacted_date',
    'check_in_snoozed_until',
    'check_in_muted',
    'current_location',
    'first_met_date',
  ],
  notes: ['id', 'profile_id', 'body', 'noted_on', 'created_at', 'updated_at'],
  related_people: [
    'id',
    'profile_id',
    'relationship',
    'name',
    'birthday_day',
    'birthday_month',
    'birthday_year',
    'notes',
    'sort_order',
    'linked_contact_id',
    'created_at',
    'updated_at',
  ],
  preferences: [
    'id',
    'profile_id',
    'category',
    'value',
    'sort_order',
    'created_at',
    'updated_at',
  ],
  follow_ups: [
    'id',
    'profile_id',
    'description',
    'due_date',
    'reminder_scheduled',
    'completed',
    'sort_order',
    'created_at',
    'updated_at',
    'recurrence_type',
    'recurrence_interval',
    'recurrence_days_of_week',
    'recurrence_end_type',
    'recurrence_end_date',
    'recurrence_end_occurrences',
    'completed_at',
  ],
  life_events: [
    'id',
    'profile_id',
    'when_label',
    'title',
    'note',
    'event_date',
    'follow_up_enabled',
    'follow_up_date',
    'sort_order',
    'created_at',
    'updated_at',
  ],
  app_settings: ['key', 'value'],
  today_dismissals: ['id', 'kind', 'item_key', 'dismissed_on', 'created_at'],
  contact_lists: ['id', 'name', 'sort_order', 'created_at', 'updated_at'],
  contact_list_members: ['list_id', 'contact_id', 'created_at'],
};

export const RELATED_PEOPLE_RELATIONSHIPS = ['partner', 'parent', 'sibling', 'kid', 'pet', 'other'] as const;
export const PREFERENCE_CATEGORIES = ['gifts', 'topics', 'places', 'avoid'] as const;
export const TODAY_DISMISSAL_KINDS = [
  'birthday',
  'checkin',
  'followup',
  'followup_done',
  'life_event',
  'anniversary',
] as const;
