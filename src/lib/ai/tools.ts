import { z } from "zod";
import { Database } from "bun:sqlite";

const db = new Database("clinic.sqlite");

// ============================================================
// 1. TABLES
// ============================================================

db.run(`
CREATE TABLE IF NOT EXISTS slots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    displayTime TEXT NOT NULL,
    provider_name TEXT NOT NULL
)
`);

db.run(`
CREATE TABLE IF NOT EXISTS conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    type TEXT DEFAULT 'text',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
`);

db.run(`
CREATE TABLE IF NOT EXISTS booking_state (
    session_id TEXT PRIMARY KEY,
    last_date TEXT,
    last_provider TEXT,
    last_specialty TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)
`);

// Tracks which dates already had slots generated.
// This prevents re-generating slots for a date where all slots were booked.
db.run(`
CREATE TABLE IF NOT EXISTS generated_dates (
    date TEXT PRIMARY KEY
)
`);

// ============================================================
// 2. SLOTS
// ============================================================

const isDateGenerated = (dateStr: string): boolean => {
    const row = (db.query(
        "SELECT date FROM generated_dates WHERE date = $date"
    ) as unknown as { get: (b: Record<string, string>) => { date: string } | null })
        .get({ $date: dateStr });
    return row !== null;
};

const generateSlotsForDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const dayOfWeek = date.getDay();

    if (dayOfWeek === 0 || dayOfWeek === 6) return;

    const providers = [
        { name: "Dr. Alyaa Emad",      times: ["09:00 AM", "11:00 AM", "03:00 PM"], schedule: [1, 2, 3, 4, 5] },
        { name: "Dr. Carlos Martinez", times: ["10:00 AM", "01:00 PM", "04:00 PM"], schedule: [1, 2, 3, 4]    },
        { name: "Dr. Sofia Chen",      times: ["08:30 AM", "02:00 PM", "04:30 PM"], schedule: [1, 2, 3, 4, 5] }
    ];

    const insertStmt = db.query(
        "INSERT INTO slots (date, displayTime, provider_name) VALUES ($date, $displayTime, $providerName)"
    ) as unknown as { run: (binds: Record<string, string>) => void };

    for (const provider of providers) {
        if (!provider.schedule.includes(dayOfWeek)) continue;
        for (const time of provider.times) {
            insertStmt.run({ $date: dateStr, $displayTime: time, $providerName: provider.name });
        }
    }

    // Mark as generated — will never be regenerated even if all slots are booked
    (db.query(
        "INSERT OR IGNORE INTO generated_dates (date) VALUES ($date)"
    ) as unknown as { run: (b: Record<string, string>) => void })
        .run({ $date: dateStr });
};

export const getAvailableSlots = {
    description: "Queries the database for available appointment slots. Generates them if they don't exist.",
    parameters: z.object({
        date: z.string(),
        providerName: z.string().optional()
    }),
    execute: async ({ date, providerName }: { date: string; providerName?: string }) => {
        type DatabaseRow = { id: number; date: string; displayTime: string; provider_name: string };

        const queryAction = (d: string, p?: string) => {
            let sql = `SELECT * FROM slots WHERE date = $date`;
            const params: Record<string, string> = { $date: d };
            if (p) { sql += ` AND provider_name LIKE $pName`; params.$pName = `%${p}%`; }
            return (db.query(sql) as unknown as { all: (b: Record<string, string>) => DatabaseRow[] }).all(params);
        };

        // Only generate if this date was NEVER generated before.
        // Even if all slots are fully booked, we must NOT regenerate.
        if (!isDateGenerated(date)) {
            generateSlotsForDate(date);
        }

        const rawSlots = queryAction(date, providerName);

        return {
            slots: rawSlots.map(s => ({
                id: s.id,
                date: s.date,
                displayTime: s.displayTime,
                providerName: s.provider_name
            })),
            date
        };
    }
};

// ============================================================
// 3. CONVERSATIONS
// ============================================================

export const saveMessage = (session_id: string, role: string, content: string, type = "text") => {
    (db.query(
        `INSERT INTO conversations (session_id, role, content, type) VALUES ($session_id, $role, $content, $type)`
    ) as unknown as { run: (b: Record<string, string>) => void })
        .run({ $session_id: session_id, $role: role, $content: content, $type: type });
};

export const getHistory = (session_id: string): { role: string; content: string; type: string }[] => {
    return (db.query(
        `SELECT role, content, type FROM conversations WHERE session_id = $session_id ORDER BY created_at ASC`
    ) as unknown as { all: (b: Record<string, string>) => { role: string; content: string; type: string }[] })
        .all({ $session_id: session_id });
};

// ============================================================
// 4. BOOKING STATE
// ============================================================

export interface BookingState {
    last_date:      string | null;
    last_provider:  string | null;
    last_specialty: string | null;
}

export const getBookingState = (session_id: string): BookingState => {
    const row = (db.query(
        `SELECT last_date, last_provider, last_specialty FROM booking_state WHERE session_id = $session_id`
    ) as unknown as { get: (b: Record<string, string>) => BookingState | null })
        .get({ $session_id: session_id });

    return row ?? { last_date: null, last_provider: null, last_specialty: null };
};

export const setBookingState = (session_id: string, patch: Partial<BookingState>) => {
    const current = getBookingState(session_id);
    const next: BookingState = {
        last_date:       patch.last_date      !== undefined ? patch.last_date      : current.last_date,
        last_provider:   patch.last_provider  !== undefined ? patch.last_provider  : current.last_provider,
        last_specialty:  patch.last_specialty !== undefined ? patch.last_specialty : current.last_specialty,
    };

    (db.query(`
        INSERT INTO booking_state (session_id, last_date, last_provider, last_specialty, updated_at)
        VALUES ($session_id, $last_date, $last_provider, $last_specialty, CURRENT_TIMESTAMP)
        ON CONFLICT(session_id) DO UPDATE SET
            last_date      = excluded.last_date,
            last_provider  = excluded.last_provider,
            last_specialty = excluded.last_specialty,
            updated_at     = CURRENT_TIMESTAMP
    `) as unknown as { run: (b: Record<string, string | null>) => void })
        .run({
            $session_id:     session_id,
            $last_date:      next.last_date,
            $last_provider:  next.last_provider,
            $last_specialty: next.last_specialty
        });
};