import { getDatabase } from '../models/database';
import logger from '../utils/logger';
import { encryptSecret } from '../utils/secret-crypto';

export interface Migration {
  id: number;
  name: string;
  executed_at: string;
}

export function runMigrations(): void {
  const db = getDatabase();

  // Create migrations table if it doesn't exist
  db.exec(`
    CREATE TABLE IF NOT EXISTS migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const migrations = [
    { name: '001_initial_schema', up: migration_001_initial_schema },
    { name: '002_add_contact_title', up: migration_002_add_contact_title },
    { name: '003_event_end_date_and_auto_link', up: migration_003_event_end_date_and_auto_link },
    { name: '004_add_llm_settings_and_summaries', up: migration_004_add_llm_settings_and_summaries },
    { name: '005_add_custom_prompts', up: migration_005_add_custom_prompts },
    { name: '006_add_suggestion_model', up: migration_006_add_suggestion_model },
    { name: '007_add_insight_summaries', up: migration_007_add_insight_summaries },
    { name: '008_add_wheremymvps_settings', up: migration_008_add_wheremymvps_settings },
    { name: '009_encrypt_stored_settings_secrets', up: migration_009_encrypt_stored_settings_secrets },
    { name: '010_add_microsoft_mvp_profile', up: migration_010_add_microsoft_mvp_profile },
  ];

  for (const migration of migrations) {
    const existing = db
      .prepare('SELECT * FROM migrations WHERE name = ?')
      .get(migration.name);

    if (!existing) {
      logger.info(`Running migration: ${migration.name}`);
      migration.up(db);
      db.prepare('INSERT INTO migrations (name) VALUES (?)').run(migration.name);
      logger.info(`Migration completed: ${migration.name}`);
    }
  }

  logger.info('All migrations completed');
}

// Migration 001: Initial Schema
function migration_001_initial_schema(db: any): void {
  db.exec(`
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      recovery_phrase_hash TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    -- Passkeys table
    CREATE TABLE IF NOT EXISTS passkeys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      credential_id TEXT NOT NULL UNIQUE,
      public_key TEXT NOT NULL,
      counter INTEGER DEFAULT 0,
      device_name TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_used_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_passkeys_user ON passkeys(user_id);
    CREATE INDEX IF NOT EXISTS idx_passkeys_credential ON passkeys(credential_id);

    -- Sessions table
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      ip_address_hash TEXT NOT NULL,
      user_agent TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_activity DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

    -- Contacts table
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      firstname TEXT NOT NULL,
      lastname TEXT,
      title TEXT,
      company TEXT,
      email TEXT,
      twitter TEXT,
      linkedin TEXT,
      bsky TEXT,
      mastodon TEXT,
      microsoft_mvp_profile TEXT,
      last_contact DATE,
      contact_frequency INTEGER,
      birthday DATE,
      photo_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      deleted_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_contacts_user ON contacts(user_id);
    CREATE INDEX IF NOT EXISTS idx_contacts_deleted ON contacts(deleted_at);
    CREATE INDEX IF NOT EXISTS idx_contacts_last_contact ON contacts(last_contact);
    CREATE INDEX IF NOT EXISTS idx_contacts_firstname ON contacts(firstname);

    -- Tags table
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      color TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_tags_user ON tags(user_id);

    -- Contact-Tags junction table
    CREATE TABLE IF NOT EXISTS contact_tags (
      contact_id INTEGER NOT NULL,
      tag_id INTEGER NOT NULL,
      PRIMARY KEY (contact_id, tag_id),
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
      FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
    );

    -- Personal Attributes table
    CREATE TABLE IF NOT EXISTS personal_attributes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, name)
    );
    CREATE INDEX IF NOT EXISTS idx_attributes_user ON personal_attributes(user_id);

    -- Contact-Attributes junction table
    CREATE TABLE IF NOT EXISTS contact_attributes (
      contact_id INTEGER NOT NULL,
      attribute_id INTEGER NOT NULL,
      PRIMARY KEY (contact_id, attribute_id),
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
      FOREIGN KEY (attribute_id) REFERENCES personal_attributes(id) ON DELETE CASCADE
    );

    -- Notes table
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      note_date DATE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_notes_contact ON notes(contact_id);
    CREATE INDEX IF NOT EXISTS idx_notes_date ON notes(note_date DESC);

    -- Events table
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      event_date DATE,
      end_date DATE,
      description TEXT,
      location TEXT,
      city TEXT,
      country TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_events_user ON events(user_id);
    CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date DESC);

    -- Contact-Events junction table
    CREATE TABLE IF NOT EXISTS contact_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      role TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
      UNIQUE(contact_id, event_id)
    );

    -- Notification Queue table
    CREATE TABLE IF NOT EXISTS notification_queue (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER,
      notification_type TEXT NOT NULL,
      scheduled_for DATETIME NOT NULL,
      sent_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_scheduled ON notification_queue(scheduled_for);

    -- Contact Summaries table (LLM-generated key facts)
    CREATE TABLE IF NOT EXISTS contact_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER NOT NULL UNIQUE,
      summary TEXT NOT NULL,
      notes_count_at_summary INTEGER NOT NULL DEFAULT 0,
      llm_provider TEXT,
      llm_model TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_summaries_contact ON contact_summaries(contact_id);

    -- Settings table
    CREATE TABLE IF NOT EXISTS settings (
      user_id INTEGER PRIMARY KEY,
      email_notifications_enabled INTEGER DEFAULT 1,
      daily_reminder_time TEXT DEFAULT '08:00',
      timezone TEXT DEFAULT 'UTC',
      auto_link_events INTEGER DEFAULT 1,
      smtp_host TEXT,
      smtp_port INTEGER,
      smtp_user TEXT,
      smtp_password TEXT,
      smtp_from TEXT,
      llm_provider TEXT,
      llm_api_key TEXT,
      llm_model TEXT,
      llm_base_url TEXT,
      llm_suggestion_model TEXT,
      wmm_token_encrypted TEXT,
      wmm_token_token_id TEXT,
      wmm_token_expires_at TEXT,
      wmm_token_regenerated_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Backups table
    CREATE TABLE IF NOT EXISTS backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL,
      size_bytes INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

// Migration 002: Add title column to contacts
function migration_002_add_contact_title(db: any): void {
  // Check if column already exists (it will if 001 was run fresh with updated schema)
  const columns = db.prepare("PRAGMA table_info(contacts)").all() as { name: string }[];
  const hasTitle = columns.some((col: { name: string }) => col.name === 'title');
  if (!hasTitle) {
    db.exec(`ALTER TABLE contacts ADD COLUMN title TEXT;`);
  }
}

// Migration 003: Add end_date to events, auto_link_events to settings
function migration_003_event_end_date_and_auto_link(db: any): void {
  // Add end_date to events (skip if already present from fresh 001)
  const eventCols = db.prepare("PRAGMA table_info(events)").all() as { name: string }[];
  if (!eventCols.some((col: { name: string }) => col.name === 'end_date')) {
    db.exec(`ALTER TABLE events ADD COLUMN end_date DATE;`);
  }

  // Add auto_link_events to settings (skip if already present from fresh 001)
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all() as { name: string }[];
  if (!settingsCols.some((col: { name: string }) => col.name === 'auto_link_events')) {
    db.exec(`ALTER TABLE settings ADD COLUMN auto_link_events INTEGER DEFAULT 1;`);
  }
}

// Migration 004: Add LLM settings columns and contact_summaries table
function migration_004_add_llm_settings_and_summaries(db: any): void {
  // Add LLM settings columns to settings table
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all() as { name: string }[];
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_provider')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_provider TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_api_key')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_api_key TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_model')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_model TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_base_url')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_base_url TEXT;`);
  }

  // Create contact_summaries table
  db.exec(`
    CREATE TABLE IF NOT EXISTS contact_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      contact_id INTEGER NOT NULL UNIQUE,
      summary TEXT NOT NULL,
      notes_count_at_summary INTEGER NOT NULL DEFAULT 0,
      llm_provider TEXT,
      llm_model TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_summaries_contact ON contact_summaries(contact_id);
  `);
}

// Migration 005: Add custom prompt columns to settings
function migration_005_add_custom_prompts(db: any): void {
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all() as { name: string }[];
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_key_facts_prompt')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_key_facts_prompt TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_fun_facts_prompt')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_fun_facts_prompt TEXT;`);
  }
}

// Migration 006: Add suggestion model column to settings
function migration_006_add_suggestion_model(db: any): void {
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all() as { name: string }[];
  if (!settingsCols.some((col: { name: string }) => col.name === 'llm_suggestion_model')) {
    db.exec(`ALTER TABLE settings ADD COLUMN llm_suggestion_model TEXT;`);
  }
}

// Migration 007: Add insight_summaries table for AI-generated network summaries
function migration_007_add_insight_summaries(db: any): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS insight_summaries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      period TEXT NOT NULL,
      summary TEXT NOT NULL,
      generated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_insight_summaries_user_period
      ON insight_summaries(user_id, period);
  `);
}

// Migration 008: Add WhereMyMVPs token storage columns to settings
function migration_008_add_wheremymvps_settings(db: any): void {
  const settingsCols = db.prepare("PRAGMA table_info(settings)").all() as { name: string }[];
  if (!settingsCols.some((col: { name: string }) => col.name === 'wmm_token_encrypted')) {
    db.exec(`ALTER TABLE settings ADD COLUMN wmm_token_encrypted TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'wmm_token_token_id')) {
    db.exec(`ALTER TABLE settings ADD COLUMN wmm_token_token_id TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'wmm_token_expires_at')) {
    db.exec(`ALTER TABLE settings ADD COLUMN wmm_token_expires_at TEXT;`);
  }
  if (!settingsCols.some((col: { name: string }) => col.name === 'wmm_token_regenerated_at')) {
    db.exec(`ALTER TABLE settings ADD COLUMN wmm_token_regenerated_at TEXT;`);
  }
}

// Migration 009: Encrypt plaintext SMTP and LLM secrets already stored in settings
function migration_009_encrypt_stored_settings_secrets(db: any): void {
  const rows = db.prepare(
    `SELECT user_id, smtp_password, llm_api_key
     FROM settings
     WHERE smtp_password IS NOT NULL OR llm_api_key IS NOT NULL`
  ).all() as Array<{
    user_id: number;
    smtp_password: string | null;
    llm_api_key: string | null;
  }>;

  if (rows.length === 0) {
    return;
  }

  const updateRow = db.prepare(
    `UPDATE settings
     SET smtp_password = ?, llm_api_key = ?
     WHERE user_id = ?`
  );

  const migrateSecrets = db.transaction((settingsRows: typeof rows) => {
    for (const row of settingsRows) {
      updateRow.run(
        row.smtp_password ? encryptSecret(row.smtp_password) : null,
        row.llm_api_key ? encryptSecret(row.llm_api_key) : null,
        row.user_id,
      );
    }
  });

  migrateSecrets(rows);
}

// Migration 010: Add Microsoft MVP profile column to contacts
function migration_010_add_microsoft_mvp_profile(db: any): void {
  const contactCols = db.prepare("PRAGMA table_info(contacts)").all() as { name: string }[];
  if (!contactCols.some((col: { name: string }) => col.name === 'microsoft_mvp_profile')) {
    db.exec('ALTER TABLE contacts ADD COLUMN microsoft_mvp_profile TEXT;');
  }
}
