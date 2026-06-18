export const SCHEMA_VERSION = 3;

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
];
