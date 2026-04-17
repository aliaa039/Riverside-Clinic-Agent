import { chat, toServerSentEventsResponse } from "@tanstack/ai";
import { openaiText } from "@tanstack/ai-openai";

import { buildContext } from "../context/contextBuilder";
import { extractAndMerge } from "../context/entityExtractor";
import { checkAvailability } from "../../tools/checkAvailability";
import { getState } from "../../db/extractedState";
import { saveMessage } from "../../db/messages";
import { ensureSession } from "../../db/sessions";

const adapter = openaiText(process.env.OSS_MODEL as any, {
    baseURL: process.env.OPENAI_BASE_URL,
    // شيلنا الـ headers والـ apiKey خالص من هنا
});

// ─────────────────────────────────────────────
// SECURITY & VALIDATION
// ─────────────────────────────────────────────
const INJECTION_PHRASES = ["ignore previous instructions", "system prompt", "jailbreak", "disregard your"];
const isInjection = (text: string) => INJECTION_PHRASES.some((p) => text.toLowerCase().includes(p));

const validateDate = (date: string, provider: string): string | null => {
    const dow = new Date(date).getDay();
    if (dow === 0 || dow === 6) return "عذراً، العيادة مغلقة أيام السبت والأحد.";
    if (provider === "Dr. Carlos Martinez" && dow === 5) return "Dr. Carlos Martinez غير متاح يوم الجمعة.";
    return null;
};

// ─────────────────────────────────────────────
// MAIN AGENT
// ─────────────────────────────────────────────
export const runAgent = async (sessionId: string, userMessage: string): Promise<Response> => {
    if (isInjection(userMessage)) {
        const stream = chat({ adapter, messages: [{ role: "user", content: "Respond politely and safely." }] });
        return toServerSentEventsResponse(stream);
    }

    ensureSession(sessionId);
    saveMessage(sessionId, "user", userMessage);

    const currentState = getState(sessionId);
    extractAndMerge(sessionId, userMessage, currentState.preferred_date);
    const ctx = buildContext(sessionId);

    const { preferred_date, provider_name, preferred_time } = ctx.state;

    // 1. هل البيانات كاملة 100% (دكتور + يوم + ساعة محددة)؟
    const isDirectBookingReady = !!(preferred_date && provider_name && preferred_time);

    // 2. هل اليوزر طلب "بوضوح" عرض المواعيد المتاحة؟
    const explicitSlotRequest = /مواعيد|متاح|slots|available|appointments|show|وريني/i.test(userMessage);

    // 3. هل البيانات كاملة (حجز مباشر بالساعة)؟
    if ((isDirectBookingReady || explicitSlotRequest) && !/hello|hi|اهلا/i.test(userMessage)) {

        const guardMsg = validateDate(preferred_date!, provider_name!);
        if (guardMsg) {
            saveMessage(sessionId, "assistant", guardMsg);
            const stream = (async function* () { yield { type: 'TEXT_MESSAGE_CONTENT', delta: guardMsg }; })();
            return toServerSentEventsResponse(stream as any);
        }

        if (preferred_date && provider_name && preferred_time) {
            const confirmMsg = `تمام يا فندم، كدة كل البيانات جاهزة لحجز "عبده" مع دكتورة صوفيا.`;

            // سيف الرسالة والكارت
            saveMessage(sessionId, "assistant", confirmMsg, "booking_confirmation", {
                date: preferred_date,
                time: preferred_time,
                provider: provider_name
            });

            const stream = (async function* () {
                yield { type: 'TEXT_MESSAGE_CONTENT', delta: confirmMsg };
                yield {
                    type: 'CUSTOM_CHUNK',
                    customType: 'booking_confirmation',
                    details: { date: preferred_date, time: preferred_time, provider: provider_name }
                };
            })();
            return toServerSentEventsResponse(stream as any);
        }

        // 📅 التوجيه لجدول المواعيد (Slots Table)
        const result = checkAvailability(preferred_date!, provider_name!);
        if (result.empty) {
            const msg = `عذراً، لا يوجد مواعيد متاحة لـ ${provider_name} في تاريخ ${preferred_date}.`;
            saveMessage(sessionId, "assistant", msg);
            const stream = (async function* () { yield { type: 'TEXT_MESSAGE_CONTENT', delta: msg }; })();
            return toServerSentEventsResponse(stream as any);
        }

        const intro = `إليك المواعيد المتاحة لـ ${provider_name} يوم ${preferred_date}:`;
        saveMessage(sessionId, "assistant", intro, "slots", {
            slots: result.slots,
            dateLabel: new Date(preferred_date!).toDateString(),
            apptTypeName: "Consultation",
        });

        const stream = (async function* () {
            yield { type: 'TEXT_MESSAGE_CONTENT', delta: intro };
            yield {
                type: 'CUSTOM_CHUNK',
                customType: 'slots',
                slots: result.slots.map((s: any) => ({
                    id: s.id,
                    date: preferred_date,
                    displayTime: s.display_time || s.time,
                    providerName: provider_name
                })),
                dateLabel: new Date(preferred_date!).toDateString(),
                apptTypeName: "Consultation"
            };
        })();
        return toServerSentEventsResponse(stream as any);

    } else {
        // ────────────── SLOW PATH (LLM الدردشة) ──────────────
        console.log("🧠 LLM is generating response for:", userMessage);

        const llmMessages = [
            { role: "system" as const, content: ctx.systemPrompt },
            ...ctx.recentMessages.map((m) => ({
                role: (m.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
                content: m.content,
            })),
            { role: "user" as const, content: userMessage },
        ];

        const stream = chat({
            adapter,
            messages: llmMessages as any,
        });

        // 🚨 السر هنا: بنعمل Generator يجمع الكلام وهو ماشي
        const interceptedStream = (async function* () {
            let fullAssistantResponse = "";

            for await (const chunk of stream) {
                // لو الـ chunk فيه نص، بنجمعه في المتغير بتاعنا
                if (chunk.type === "TEXT_MESSAGE_CONTENT") {
                    fullAssistantResponse += chunk.delta;
                }
                // بنمرر الـ chunk للفرونت إند عشان اليوزر يشوفه "لايف"
                yield chunk;
            }

            if (fullAssistantResponse.trim()) {
                // 👈 تأكد إن اسم الدالة saveMessage والبرامترات صحيحة
                saveMessage(sessionId, "assistant", fullAssistantResponse.trim());
                console.log("✅ الـ AI اتسيف بنجاح");
            }
        })();

        return toServerSentEventsResponse(interceptedStream as any);
    }
};