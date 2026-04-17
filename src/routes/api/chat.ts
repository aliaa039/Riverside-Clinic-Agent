import { runAgent } from "../../lib/ai/agent";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, x-session-id",
};

export const handleChat = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  try {
    const payload = await req.json();
    const session_id = req.headers.get("x-session-id");

    console.log("📥 Incoming Payload:", JSON.stringify(payload, null, 2));

    let userMessage = "";

    // 🎯 الطريقة الأضمن لاستخراج النص من هيكل TanStack AI
    if (payload.messages && payload.messages.length > 0) {
      const lastMsg = payload.messages[payload.messages.length - 1];
      
      if (lastMsg.parts && Array.isArray(lastMsg.parts)) {
        // بنجمع كل النصوص الموجودة في الـ parts سواء كانت text أو content
        userMessage = lastMsg.parts
          .map((p: any) => p.text || p.content || "")
          .join("")
          .trim();
      } 
      
      // لو لسه فاضية، جرب تدور في الـ content بتاع الرسالة نفسها
      if (!userMessage && lastMsg.content) {
        userMessage = lastMsg.content.trim();
      }
    }

    // تأكد إن فيه رسالة فعلاً
    if (!userMessage || !session_id) {
      console.error("❌ Validation Failed: Message or SessionID missing");
      return new Response(JSON.stringify({ error: "Empty message" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...CORS },
      });
    }

    console.log(`💬 User said: "${userMessage}"`);

    const agentResponse = await runAgent(session_id, userMessage);
    
    // تأمين الـ Headers للـ Streaming
    const headers = new Headers(agentResponse.headers);
    Object.entries(CORS).forEach(([k, v]) => headers.set(k, v));
    headers.set("Content-Type", "text/event-stream; charset=utf-8");

    return new Response(agentResponse.body, {
      status: agentResponse.status,
      headers,
    });

  } catch (err) {
    console.error("🔥 Server Error:", err);
    return new Response("Internal Server Error", { status: 500, headers: CORS });
  }
};