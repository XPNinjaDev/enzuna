export const SCHEMA_VERSION = 18;

export const MIGRATIONS = [
  `
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS schema_version (
      version INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY NOT NULL,
      device_contact_id TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      photo_uri TEXT,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS person_profiles (
      id TEXT PRIMARY KEY NOT NULL,
      contact_id TEXT NOT NULL UNIQUE REFERENCES contacts(id) ON DELETE CASCADE,
      how_we_met TEXT,
      last_met_date TEXT,
      last_met_note TEXT,
      freeform_notes TEXT,
      nationality TEXT,
      profession TEXT,
      relationship_status TEXT,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      check_in_interval_months INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS related_people (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      relationship TEXT NOT NULL CHECK (relationship IN ('partner', 'kid', 'other')),
      name TEXT NOT NULL,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS life_events (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      when_label TEXT NOT NULL,
      title TEXT NOT NULL,
      note TEXT,
      event_date TEXT,
      follow_up_enabled INTEGER NOT NULL DEFAULT 0,
      follow_up_date TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS preferences (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK (category IN ('gifts', 'topics', 'places', 'avoid')),
      value TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS follow_ups (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      description TEXT NOT NULL,
      due_date TEXT,
      reminder_scheduled INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('check_in_interval_months', '3');
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notify_birthdays', '1');
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notify_life_events', '1');
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notify_check_ins', '1');

    CREATE INDEX IF NOT EXISTS idx_contacts_display_name ON contacts(display_name);
    CREATE INDEX IF NOT EXISTS idx_person_profiles_contact_id ON person_profiles(contact_id);
    CREATE INDEX IF NOT EXISTS idx_follow_ups_profile_id ON follow_ups(profile_id);
    CREATE INDEX IF NOT EXISTS idx_life_events_profile_id ON life_events(profile_id);
  `,
  `
    CREATE TABLE IF NOT EXISTS today_dismissals (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('birthday', 'checkin', 'followup', 'life_event')),
      item_key TEXT NOT NULL,
      dismissed_on TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(kind, item_key, dismissed_on)
    );

    CREATE INDEX IF NOT EXISTS idx_today_dismissals_date ON today_dismissals(dismissed_on);
  `,
  `
    CREATE TABLE IF NOT EXISTS related_people_new (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      relationship TEXT NOT NULL CHECK (relationship IN ('partner', 'kid', 'pet', 'other')),
      name TEXT NOT NULL,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT INTO related_people_new
      SELECT * FROM related_people;

    DROP TABLE related_people;

    ALTER TABLE related_people_new RENAME TO related_people;
  `,
  `
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notification_hour', '8');
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notification_minute', '0');
  `,
  `
    ALTER TABLE contacts ADD COLUMN first_name TEXT;
    ALTER TABLE contacts ADD COLUMN middle_name TEXT;
    ALTER TABLE contacts ADD COLUMN last_name TEXT;
  `,
  `
    ALTER TABLE contacts ADD COLUMN phones_json TEXT;
    ALTER TABLE contacts ADD COLUMN emails_json TEXT;
    ALTER TABLE contacts ADD COLUMN company TEXT;
    ALTER TABLE contacts ADD COLUMN job_title TEXT;
    ALTER TABLE contacts ADD COLUMN department TEXT;
    ALTER TABLE contacts ADD COLUMN nickname TEXT;
    ALTER TABLE contacts ADD COLUMN addresses_json TEXT;
    ALTER TABLE contacts ADD COLUMN urls_json TEXT;

    UPDATE contacts SET job_title = (
      SELECT p.profession FROM person_profiles p WHERE p.contact_id = contacts.id
    )
    WHERE job_title IS NULL AND EXISTS (
      SELECT 1 FROM person_profiles p
      WHERE p.contact_id = contacts.id AND p.profession IS NOT NULL AND trim(p.profession) != ''
    );

    UPDATE contacts SET
      birthday_day = (SELECT p.birthday_day FROM person_profiles p WHERE p.contact_id = contacts.id),
      birthday_month = (SELECT p.birthday_month FROM person_profiles p WHERE p.contact_id = contacts.id),
      birthday_year = (SELECT p.birthday_year FROM person_profiles p WHERE p.contact_id = contacts.id)
    WHERE birthday_day IS NULL AND birthday_month IS NULL
      AND EXISTS (
        SELECT 1 FROM person_profiles p
        WHERE p.contact_id = contacts.id
          AND p.birthday_day IS NOT NULL
          AND p.birthday_month IS NOT NULL
      );

    UPDATE contacts SET phones_json = json_array(json_object('label', 'mobile', 'number', phone, 'isPrimary', 1))
    WHERE phones_json IS NULL AND phone IS NOT NULL AND trim(phone) != '';

    UPDATE contacts SET emails_json = json_array(json_object('label', 'home', 'email', email, 'isPrimary', 1))
    WHERE emails_json IS NULL AND email IS NOT NULL AND trim(email) != '';
  `,
  `
    ALTER TABLE person_profiles ADD COLUMN last_contacted_date TEXT;
    ALTER TABLE person_profiles ADD COLUMN check_in_snoozed_until TEXT;
    ALTER TABLE person_profiles ADD COLUMN check_in_muted INTEGER NOT NULL DEFAULT 0;
  `,
  `
    ALTER TABLE follow_ups ADD COLUMN recurrence_type TEXT;
    ALTER TABLE follow_ups ADD COLUMN recurrence_interval INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE follow_ups ADD COLUMN recurrence_days_of_week TEXT;
    ALTER TABLE follow_ups ADD COLUMN recurrence_end_type TEXT;
    ALTER TABLE follow_ups ADD COLUMN recurrence_end_date TEXT;
    ALTER TABLE follow_ups ADD COLUMN recurrence_end_occurrences INTEGER;

    DELETE FROM app_settings WHERE key = 'notify_life_events';
  `,
  `
    ALTER TABLE person_profiles ADD COLUMN current_location TEXT;
  `,
  `
    ALTER TABLE person_profiles ADD COLUMN first_met_date TEXT;

    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('notify_anniversaries', '1');

    CREATE TABLE today_dismissals_new (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('birthday', 'checkin', 'followup', 'life_event', 'anniversary')),
      item_key TEXT NOT NULL,
      dismissed_on TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(kind, item_key, dismissed_on)
    );

    INSERT INTO today_dismissals_new SELECT * FROM today_dismissals;

    DROP TABLE today_dismissals;

    ALTER TABLE today_dismissals_new RENAME TO today_dismissals;

    CREATE INDEX IF NOT EXISTS idx_today_dismissals_date ON today_dismissals(dismissed_on);
  `,
  `
    CREATE TABLE today_dismissals_new (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('birthday', 'checkin', 'followup', 'followup_done', 'life_event', 'anniversary')),
      item_key TEXT NOT NULL,
      dismissed_on TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(kind, item_key, dismissed_on)
    );

    INSERT INTO today_dismissals_new SELECT * FROM today_dismissals;

    UPDATE today_dismissals_new SET kind = 'followup_done' WHERE kind = 'followup';

    DROP TABLE today_dismissals;

    ALTER TABLE today_dismissals_new RENAME TO today_dismissals;

    CREATE INDEX IF NOT EXISTS idx_today_dismissals_date ON today_dismissals(dismissed_on);
  `,
  `
    ALTER TABLE follow_ups ADD COLUMN completed_at TEXT;

    UPDATE follow_ups
    SET completed_at = date(updated_at)
    WHERE completed = 1 AND completed_at IS NULL;
  `,
  `
    CREATE TABLE IF NOT EXISTS contact_lists (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL COLLATE NOCASE UNIQUE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_list_members (
      list_id TEXT NOT NULL REFERENCES contact_lists(id) ON DELETE CASCADE,
      contact_id TEXT NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (list_id, contact_id)
    );

    CREATE INDEX IF NOT EXISTS idx_contact_list_members_contact_id
      ON contact_list_members(contact_id);
  `,
  `
    INSERT OR IGNORE INTO app_settings (key, value) VALUES ('first_open_at', datetime('now'));
  `,
  `
    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      noted_on TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_notes_profile_noted_on
      ON notes(profile_id, noted_on DESC, created_at DESC);

    INSERT INTO notes (id, profile_id, body, noted_on, created_at, updated_at)
    SELECT
      lower(hex(randomblob(16))),
      id,
      trim(freeform_notes),
      CASE
        WHEN date(updated_at) IS NOT NULL THEN date(updated_at)
        WHEN substr(updated_at, 1, 10) GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
          THEN substr(updated_at, 1, 10)
        ELSE date('now')
      END,
      COALESCE(updated_at, datetime('now')),
      COALESCE(updated_at, datetime('now'))
    FROM person_profiles
    WHERE length(trim(COALESCE(freeform_notes, ''))) > 0;

    UPDATE person_profiles
    SET freeform_notes = NULL
    WHERE length(trim(COALESCE(freeform_notes, ''))) > 0;
  `,
  `
    ALTER TABLE related_people
      ADD COLUMN linked_contact_id TEXT REFERENCES contacts(id) ON DELETE SET NULL;

    CREATE INDEX IF NOT EXISTS idx_related_people_linked_contact_id
      ON related_people(linked_contact_id);
  `,
  `
    CREATE TABLE IF NOT EXISTS related_people_v17 (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      relationship TEXT NOT NULL CHECK (relationship IN ('partner', 'parent', 'kid', 'pet', 'other')),
      name TEXT NOT NULL,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      linked_contact_id TEXT REFERENCES contacts(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT INTO related_people_v17 (
      id, profile_id, relationship, name,
      birthday_day, birthday_month, birthday_year,
      notes, sort_order, linked_contact_id, created_at, updated_at
    )
    SELECT
      id, profile_id, relationship, name,
      birthday_day, birthday_month, birthday_year,
      notes, sort_order, linked_contact_id, created_at, updated_at
    FROM related_people;

    DROP TABLE related_people;

    ALTER TABLE related_people_v17 RENAME TO related_people;

    CREATE INDEX IF NOT EXISTS idx_related_people_linked_contact_id
      ON related_people(linked_contact_id);
  `,
  `
    CREATE TABLE IF NOT EXISTS related_people_v18 (
      id TEXT PRIMARY KEY NOT NULL,
      profile_id TEXT NOT NULL REFERENCES person_profiles(id) ON DELETE CASCADE,
      relationship TEXT NOT NULL CHECK (relationship IN ('partner', 'parent', 'sibling', 'kid', 'pet', 'other')),
      name TEXT NOT NULL,
      birthday_day INTEGER,
      birthday_month INTEGER,
      birthday_year INTEGER,
      notes TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      linked_contact_id TEXT REFERENCES contacts(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    INSERT INTO related_people_v18 (
      id, profile_id, relationship, name,
      birthday_day, birthday_month, birthday_year,
      notes, sort_order, linked_contact_id, created_at, updated_at
    )
    SELECT
      id, profile_id, relationship, name,
      birthday_day, birthday_month, birthday_year,
      notes, sort_order, linked_contact_id, created_at, updated_at
    FROM related_people;

    DROP TABLE related_people;

    ALTER TABLE related_people_v18 RENAME TO related_people;

    CREATE INDEX IF NOT EXISTS idx_related_people_linked_contact_id
      ON related_people(linked_contact_id);
  `,
];
