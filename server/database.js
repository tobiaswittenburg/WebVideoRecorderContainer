import { DatabaseSync } from "node:sqlite";
import path from "node:path";

const schema = `
  CREATE TABLE IF NOT EXISTS channels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    headers TEXT NOT NULL DEFAULT '{}',
    source TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS playlists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL UNIQUE,
    last_refreshed TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id INTEGER NOT NULL,
    start_at TEXT NOT NULL,
    stop_at TEXT NOT NULL,
    recurrence TEXT NOT NULL DEFAULT 'once',
    next_run TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS recordings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id INTEGER,
    schedule_id INTEGER,
    name TEXT NOT NULL,
    file_path TEXT,
    status TEXT NOT NULL,
    error TEXT,
    started_at TEXT,
    stop_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,
    level TEXT NOT NULL,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    detail TEXT NOT NULL DEFAULT ''
  );
`;

// Columns added after the first release; existing databases are upgraded in place.
const addedColumns = [
  // fired tells a one-time schedule that has run apart from one the user disabled.
  ["schedules", "fired", "INTEGER NOT NULL DEFAULT 0"],
  ["schedules", "description", "TEXT NOT NULL DEFAULT ''"],
  ["recordings", "description", "TEXT NOT NULL DEFAULT ''"]
];

export function openDatabase(configDir) {
  const db = new DatabaseSync(path.join(configDir, "app.sqlite"));
  db.exec(schema);
  for (const [table, column, definition] of addedColumns) {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some((existing) => existing.name === column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
  return db;
}
