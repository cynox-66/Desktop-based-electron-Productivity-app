import Database from 'better-sqlite3';
import { app } from 'electron';
import path from 'path';

let db: Database.Database | null = null;

export function initDB() {
  const userDataPath = app.getPath('userData');
  const dbPath = path.join(userDataPath, 'comeback.db');

  console.log('Initializing Database at:', dbPath);

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  // Schema Initialization
  const schema = `
    CREATE TABLE IF NOT EXISTS days (
      date_id TEXT PRIMARY KEY, -- ISO 'YYYY-MM-DD'
      journal_content TEXT DEFAULT '',
      mood TEXT, -- 'sun', 'cloud', 'storm'
      created_at INTEGER DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS daily_tasks (
      id TEXT PRIMARY KEY, -- UUID
      date_id TEXT NOT NULL,
      content TEXT NOT NULL,
      is_completed INTEGER DEFAULT 0, -- Boolean 0/1
      priority INTEGER DEFAULT 1, -- 1=Low, 2=Med, 3=High
      order_index INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(date_id) REFERENCES days(date_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS habits (
      id TEXT PRIMARY KEY, -- UUID
      label TEXT NOT NULL,
      icon TEXT, -- Emoji or string specific
      is_active INTEGER DEFAULT 1,
      position INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS habit_completions (
      date_id TEXT NOT NULL,
      habit_id TEXT NOT NULL,
      completed_at INTEGER DEFAULT (unixepoch()),
      PRIMARY KEY (date_id, habit_id),
      FOREIGN KEY(date_id) REFERENCES days(date_id) ON DELETE CASCADE,
      FOREIGN KEY(habit_id) REFERENCES habits(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS date_ranges (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      color TEXT DEFAULT '#ffffff', -- Hex
      created_at INTEGER DEFAULT (unixepoch())
    );

    CREATE TABLE IF NOT EXISTS range_tasks (
      id TEXT PRIMARY KEY,
      range_id TEXT NOT NULL,
      content TEXT NOT NULL,
      is_completed INTEGER DEFAULT 0,
      order_index INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(range_id) REFERENCES date_ranges(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notes (
      id TEXT PRIMARY KEY,
      title TEXT DEFAULT 'Untitled',
      content TEXT, -- SpatialDocumentJSON
      preview_snapshot TEXT, -- PreviewJSON
      associated_date TEXT,
      created_at INTEGER DEFAULT (unixepoch()),
      updated_at INTEGER DEFAULT (unixepoch())
    );

    -- Day Reflections: Optional end-of-day closure
    CREATE TABLE IF NOT EXISTS day_reflections (
      date_id TEXT PRIMARY KEY,
      went_well TEXT,         -- What went well today?
      didnt_go_well TEXT,     -- What didn't go well?
      created_at INTEGER DEFAULT (unixepoch()),
      updated_at INTEGER DEFAULT (unixepoch()),
      FOREIGN KEY(date_id) REFERENCES days(date_id) ON DELETE CASCADE
    );

    `;

  db.exec(schema);

  // --- MIGRATION: Ensure columns exist if table was already created ---
  try {
    const tableInfoHabits = db.pragma('table_info(habits)') as any[];
    const hasIcon = tableInfoHabits.some(c => c.name === 'icon');
    if (!hasIcon) {
      db.prepare('ALTER TABLE habits ADD COLUMN icon TEXT').run();
    }

    const tableInfoTasks = db.pragma('table_info(daily_tasks)') as any[];
    const hasPriority = tableInfoTasks.some(c => c.name === 'priority');
    if (!hasPriority) {
      db.prepare('ALTER TABLE daily_tasks ADD COLUMN priority INTEGER DEFAULT 1').run();
    }

    // Migration: Add description column to habits
    const hasDescription = tableInfoHabits.some(c => c.name === 'description');
    if (!hasDescription) {
      db.prepare('ALTER TABLE habits ADD COLUMN description TEXT').run();
    }
  } catch (err) {
    console.log("Migration check failed or not needed:", err);
  }
  // -------------------------------------------------------------------

  // Seed initial habits if empty (Optional, for demo)
  const habitCount = db.prepare('SELECT COUNT(*) as count FROM habits').get() as { count: number };
  if (habitCount.count === 0) {
    const insert = db.prepare('INSERT INTO habits (id, label, icon, position) VALUES (?, ?, ?, ?)');
    insert.run(crypto.randomUUID(), 'Make Bed', '🛏️', 0);
    insert.run(crypto.randomUUID(), 'Drink Water', '💧', 1);
    insert.run(crypto.randomUUID(), 'Reading', '📚', 2);
  }
}

export function getDB() {
  if (!db) {
    throw new Error('Database not initialized!');
  }
  return db;
}
