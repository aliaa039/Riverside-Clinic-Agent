import { Database } from "bun:sqlite";

// Initialize the SQLite database file
const db = new Database("clinic.sqlite", { create: true });

/**
 * DATABASE SCHEMA SETUP
 * ---------------------
 * Setting up tables for Providers, Rooms, Appointment Types, and Bookings.
 */

// 1. Create Providers table (Doctors)
db.run(`
  CREATE TABLE IF NOT EXISTS providers (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    specialty TEXT,
    working_hours TEXT -- JSON format: {"Mon": "09:00-17:00", "Fri": "OFF"}
  );
`);

// 2. Create Rooms table (Physical Exam Rooms)
db.run(`
  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY,
    room_name TEXT NOT NULL,
    status TEXT DEFAULT 'Available', -- Available / Maintenance
    maintenance_until TEXT -- ISO date or null
  );
`);

// 3. Create Appointment Types table (Durations)
db.run(`
  CREATE TABLE IF NOT EXISTS appointment_types (
    id INTEGER PRIMARY KEY,
    type_name TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL
  );
`);

// 4. Create Appointments table (Actual Bookings)
db.run(`
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_name TEXT NOT NULL,
    provider_id INTEGER,
    room_id INTEGER,
    start_time TEXT, -- ISO 8601 string
    duration_minutes INTEGER,
    FOREIGN KEY(provider_id) REFERENCES providers(id),
    FOREIGN KEY(room_id) REFERENCES rooms(id)
  );
`);

/**
 * SYNTHETIC DATA GENERATION
 * -------------------------
 * Inserting initial data to meet clinical constraints.
 */

console.log("Seeding clinic data...");

// Insert Providers (Dr. Martinez does not work on Fridays)
db.run("INSERT OR REPLACE INTO providers VALUES (?, ?, ?, ?)", [
    1,
    "Dr. Martinez",
    "General Physician",
    JSON.stringify({
        Mon: "09:00-17:00",
        Tue: "09:00-17:00",
        Wed: "09:00-17:00",
        Thu: "09:00-17:00",
        Fri: "OFF"
    })
]);

// Insert Rooms (Room 2 is under maintenance until June 2026)
db.run("INSERT OR REPLACE INTO rooms VALUES (?, ?, ?, ?)", [
    1, "Room 1", "Available", null
]);
db.run("INSERT OR REPLACE INTO rooms VALUES (?, ?, ?, ?)", [
    2, "Room 2", "Maintenance", "2026-06-01"
]);

// Insert Appointment Types
db.run("INSERT OR REPLACE INTO appointment_types VALUES (1, 'Full Checkup', 30)");
db.run("INSERT OR REPLACE INTO appointment_types VALUES (2, 'Quick Consultation', 15)");

console.log("✅ Database initialized successfully.");