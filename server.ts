import { serve } from "bun";
import { sendMessageToAI } from "./src/lib/ai/agent";
import { Database } from "bun:sqlite";

const db = new Database("clinic.sqlite");

serve({
    port: 3001,
    async fetch(req) {
        const url = new URL(req.url);

        if (req.method === "OPTIONS") {
            return new Response(null, {
                headers: {
                    "Access-Control-Allow-Origin": "*",
                    "Access-Control-Allow-Methods": "POST, OPTIONS",
                    "Access-Control-Allow-Headers": "Content-Type",
                },
            });
        }

        // 1. Chat route
        if (url.pathname === "/api/chat" && req.method === "POST") {
            try {
                const body = await req.json();

                // If the client has no session yet, create one
                const session_id: string = body.session_id || crypto.randomUUID();

                // ✅ Pass only message + session_id — no history from client
                const result = await sendMessageToAI(body.message, session_id);

                return new Response(
                    JSON.stringify({ ...result, session_id }),
                    {
                        headers: {
                            "Content-Type": "application/json",
                            "Access-Control-Allow-Origin": "*"
                        }
                    }
                );
            } catch (error) {
                console.error("Backend error:", error);
                return new Response(
                    JSON.stringify({ role: "clinic", content: "System error. Please try again.", type: "text" }),
                    { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
                );
            }
        }

        // 2. Booking route
        if (url.pathname === "/api/book" && req.method === "POST") {
            try {
                const body = await req.json();

                (db.query("DELETE FROM slots WHERE id = $id") as unknown as {
                    run: (b: Record<string, number>) => void
                }).run({ $id: body.id });

                return new Response(
                    JSON.stringify({ success: true }),
                    { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
                );
            } catch (error) {
                console.error("Booking Error:", error);
                return new Response(
                    JSON.stringify({ error: "Failed to book slot" }),
                    { status: 500, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
                );
            }
        }

        return new Response("Not Found", { status: 404 });
    },
});

console.log("✅ Backend API running successfully on http://localhost:3001");