import { Database } from "bun:sqlite";

export const db = new Database("clinic.sqlite");

// ─────────────────────────────────────────────
// Enable WAL for better concurrent read perf
// ─────────────────────────────────────────────
db.run("PRAGMA journal_mode = WAL");

// ─────────────────────────────────────────────
// SESSIONS
// ─────────────────────────────────────────────
db.run(`
  CREATE TABLE IF NOT EXISTS sessions (
    id         TEXT PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// ─────────────────────────────────────────────
// MESSAGES
// ─────────────────────────────────────────────
db.run(`
  CREATE TABLE IF NOT EXISTS messages (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT    NOT NULL REFERENCES sessions(id),
    role       TEXT    NOT NULL CHECK(role IN ('user','assistant')),
    content    TEXT    NOT NULL,
    type       TEXT    NOT NULL DEFAULT 'text',
    meta       TEXT,                          -- JSON blob for slots / extra data
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// ─────────────────────────────────────────────
// EXTRACTED STATE  (one row per session)
// ─────────────────────────────────────────────
db.run(`
  CREATE TABLE IF NOT EXISTS extracted_state (
    session_id    TEXT PRIMARY KEY REFERENCES sessions(id),
    patient_name  TEXT,
    symptoms      TEXT,                       -- comma-separated
    doctor_type   TEXT,
    provider_name TEXT,
    preferred_date TEXT,
    preferred_time TEXT,
    updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// ─────────────────────────────────────────────
// APPOINTMENTS  (confirmed bookings)
// ─────────────────────────────────────────────
db.run(`
  CREATE TABLE IF NOT EXISTS appointments (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id    TEXT NOT NULL REFERENCES sessions(id),
    slot_id       INTEGER NOT NULL,
    provider_name TEXT NOT NULL,
    date          TEXT NOT NULL,
    display_time  TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'confirmed'
                    CHECK(status IN ('confirmed','cancelled')),
    created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// ─────────────────────────────────────────────
// SLOTS  (available appointment slots)
// ─────────────────────────────────────────────
// تأكد إن السطر ده مكتوب كدة بالملي
db.run(`
  CREATE TABLE IF NOT EXISTS slots (
    id INTEGER PRIMARY KEY, -- شيل كلمة AUTOINCREMENT هنا وجرب INTEGER PRIMARY KEY بس
    date TEXT,
    display_time TEXT,
    provider_name TEXT,
    UNIQUE(date, display_time, provider_name)
  )
`);

// ─────────────────────────────────────────────
// GENERATED DATES  (prevents slot re-generation)
// ─────────────────────────────────────────────
db.run(`
  CREATE TABLE IF NOT EXISTS generated_dates (
    date TEXT PRIMARY KEY
  )
`);