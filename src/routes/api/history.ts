import { getAllMessages } from "../../db/messages";
import { getAppointments } from "../../db/appointments";

const CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
};

export const handleHistory = async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

    const url = new URL(req.url);
    const sessionId = url.searchParams.get("session_id");

    if (!sessionId) {
        return new Response(JSON.stringify({ error: "session_id required" }), {
            status: 400, headers: { "Content-Type": "application/json", ...CORS },
        });
    }

    const messages = getAllMessages(sessionId);
    const appointments = getAppointments(sessionId);

    // Parse meta JSON for slot messages
    const hydrated = messages.map(m => ({
        role: m.role,
        content: m.content,
        type: m.type,
        ...(m.meta ? JSON.parse(m.meta) : {}),
    }));

    return new Response(JSON.stringify({ messages: hydrated, appointments }), {
        headers: { "Content-Type": "application/json", ...CORS },
    });
};