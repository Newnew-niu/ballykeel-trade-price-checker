import Database from 'better-sqlite3';

export type Db = Database.Database;

// The CHECK rules are a safety net: even if the application code had a bug,
// SQLite would refuse to store a bad price, stock level, role or discount level.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id             INTEGER PRIMARY KEY,
    username       TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash  TEXT NOT NULL,
    display_name   TEXT NOT NULL,
    role           TEXT NOT NULL CHECK (role IN ('staff', 'customer')),
    discount_level TEXT CHECK (discount_level IN ('Bronze', 'Silver', 'Gold')),
    -- Customers must have a discount level and staff must not.
    CHECK ((role = 'customer') = (discount_level IS NOT NULL))
  );

  -- Prices are whole cents (48.50 is stored as 4850) to avoid decimal rounding errors.
  CREATE TABLE IF NOT EXISTS parts (
    part_number      TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,
    description      TEXT NOT NULL,
    list_price_cents INTEGER NOT NULL CHECK (list_price_cents >= 0),
    stock            INTEGER NOT NULL CHECK (stock >= 0)
  );

  -- A copy of the parts table taken just before the latest import.
  CREATE TABLE IF NOT EXISTS parts_backup (
    part_number      TEXT PRIMARY KEY NOT NULL COLLATE NOCASE,
    description      TEXT NOT NULL,
    list_price_cents INTEGER NOT NULL,
    stock            INTEGER NOT NULL
  );

  -- Holds one row at most: the import that parts_backup can undo.
  -- Needed because a backup of an empty inventory has no rows of its own.
  CREATE TABLE IF NOT EXISTS last_import (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    file_name   TEXT NOT NULL,
    imported_at TEXT NOT NULL
  );

  -- Checked uploads waiting for Confirm or Cancel. Confirm reads the rows from here,
  -- never from the browser. Each staff member has one at most.
  CREATE TABLE IF NOT EXISTS pending_imports (
    user_id    INTEGER PRIMARY KEY REFERENCES users (id),
    preview_id TEXT NOT NULL UNIQUE,
    file_name  TEXT NOT NULL,
    parts_json TEXT NOT NULL
  );
`;

/** Opens the database and creates any missing tables. Tests pass ':memory:'. */
export function openDatabase(path: string): Db {
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  db.exec(SCHEMA);
  return db;
}
