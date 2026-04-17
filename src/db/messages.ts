import { db } from "./index";

export interface DBMessage {
    id: number;
    session_id: string;
    role: "user" | "assistant";
    content: string;
    type: string;
    meta: string | null;
    created_at: string;
}

export const saveMessage = (
    sessionId: string,
    role: "user" | "assistant",
    content: string,
    type = "text",
    meta?: object
): void => {
    try {
        // استخدم prepare و run عشان نضمن التنفيذ المباشر
        const stmt = db.prepare(`
            INSERT INTO messages (session_id, role, content, type, meta)
            VALUES (?, ?, ?, ?, ?)
        `);
        
        stmt.run(sessionId, role, content, type, meta ? JSON.stringify(meta) : null);
        
        console.log(`💾 Saved ${role} message to DB: ${content.substring(0, 20)}...`);
    } catch (error) {
        console.error("❌ Error saving message:", error);
    }
};

/** Last N messages for a session — used to build short context window */
export const getRecentMessages = (sessionId: string, limit = 5): DBMessage[] => {
    return db.query(
        `SELECT * FROM messages
    WHERE session_id = ?
    ORDER BY created_at DESC
    LIMIT ?`
    ).all(sessionId, limit) as DBMessage[];
    // Return in ascending order so they read naturally
};

/** All messages — used by /api/history to hydrate the UI on reload */
// ✅ التعديل الصحيح:
export const getAllMessages = (sessionId: string) => {
    // لازم نشيل أي Filter على الـ role عشان الـ assistant يظهر
    const stmt = db.prepare(`
        SELECT role, content, type, meta 
        FROM messages 
        WHERE session_id = ? 
        ORDER BY id ASC
    `);
    return stmt.all(sessionId);
};