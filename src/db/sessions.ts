import { db } from "./index";

export const ensureSession = (sessionId: string): void => {
    db.run(
        `INSERT OR IGNORE INTO sessions (id) VALUES (?)`,
        [sessionId]
    );
    db.run(
        `UPDATE sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [sessionId]
    );
};