import { Database } from "bun:sqlite";

// Initialize the SQLite database file
const db = new Database("clinic.sqlite", { create: true });

// Enable WAL mode for better performance and concurrent reads/writes
db.run("PRAGMA journal_mode = WAL;");

console.log("Setting up the AI Clinic Database Schema...");

/**
 * 1. SESSIONS TABLE
 * Tracks unique conversation sessions. Persists across page refreshes.
 */
db.run(`
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    created_at DATETIME,
    updated_at DATETIME
  );
`);

/**
 * 2. MESSAGES TABLE
 * Full audit trail of the conversation for the slow path and UI recovery.
 */
db.run(`
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT NOT NULL,
    meta JSON,
    created_at DATETIME,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );
`);

/**
 * 3. EXTRACTED STATE TABLE (The "Memory" Layer)
 * Stores pre-resolved facts (date, specialty) so the LLM never guesses.
 */
db.run(`
  CREATE TABLE IF NOT EXISTS extracted_state (
    session_id TEXT PRIMARY KEY,
    patient_name TEXT,
    symptoms TEXT,
    doctor_type TEXT,
    provider_name TEXT,
    preferred_date TEXT,
    preferred_time TEXT,
    updated_at DATETIME,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );
`);

/**
 * 4. APPOINTMENTS TABLE
 * Permanent booking audit trail.
 */
db.run(`
  CREATE TABLE IF NOT EXISTS appointments (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    slot_id TEXT NOT NULL,
    provider_name TEXT,
    date TEXT,
    display_time TEXT,
    status TEXT DEFAULT 'confirmed',
    created_at DATETIME,
    FOREIGN KEY (session_id) REFERENCES sessions(id)
  );
`);

/**
 * 5. SLOTS TABLE
 * Available appointment times (Fast Path). Rows generated dynamically on first access.
 */
db.run(`
  CREATE TABLE IF NOT EXISTS slots (
    id TEXT PRIMARY KEY,
    date TEXT,
    display_time TEXT,
    provider_name TEXT
  );
`);

/**
 * 6. GENERATED DATES TABLE
 * Tracks which dates have been generated to prevent double-booking bugs.
 */
db.run(`
  CREATE TABLE IF NOT EXISTS generated_dates (
    date TEXT PRIMARY KEY
  );
`);

console.log("✅ Database schema initialized matching the AI Architecture.");

// Optional: Insert some dummy data for initial testing if needed
// You don't need to pre-fill slots here, as the backend logic should generate them dynamically!