import { handleChat } from "./src/routes/api/chat";
import { handleHistory } from "./src/routes/api/history";
import { handleBook } from "./src/routes/api/book";
import { handleCancel } from "./src/routes/api/cancel";

// Trigger DB initialization on startup
import "./src/db/index";

const ROUTES: Record<string, (req: Request) => Promise<Response>> = {
    "/api/chat": handleChat,
    "/api/history": handleHistory,
    "/api/book": handleBook,
    "/api/cancel": handleCancel,
};

// 1. عزلنا الـ Headers في Object عشان نستخدمها في كل حتة
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-session-id",
};

Bun.serve({
    port: 3001,
    async fetch(req: Request) {
        const path = new URL(req.url).pathname;

        // 2. الهاندلينج بتاع الـ OPTIONS زي ما هو بس أضفنا المتغير
        if (req.method === "OPTIONS") {
            return new Response(null, { headers: corsHeaders });
        }

        const handler = ROUTES[path];
        if (handler) {
            const response = await handler(req);
            
            // 3. التعديل الأهم: إضافة الـ CORS لأي رد راجع من الـ Routes بتاعتك
            Object.entries(corsHeaders).forEach(([key, value]) => {
                response.headers.set(key, value);
            });
            return response;
        }

        return new Response("Not Found", { status: 404, headers: corsHeaders });
    },
});

console.log("✅ Clinic API running on http://localhost:3001");