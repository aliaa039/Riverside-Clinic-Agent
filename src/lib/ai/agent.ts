import Groq from "groq-sdk";
import { getAvailableSlots, saveMessage, getHistory, getBookingState, setBookingState } from "./tools";

const groq = new Groq({
    apiKey: process.env.VITE_GROQ_API_KEY || import.meta.env.VITE_GROQ_API_KEY
});

// ============================================================
// SPECIALTY → PROVIDER mapping
// ============================================================
const SPECIALTY_MAP: { keywords: string[]; provider: string; specialty: string; days: number[] }[] = [
    {
        keywords: ["طب أسرة", "طب اسرة", "family medicine", "family", "checkup", "check up", "annual", "follow", "sick visit", "sick"],
        provider: "Dr. Alyaa Emad",
        specialty: "طب أسرة",
        days: [1, 2, 3, 4, 5]
    },
    {
        keywords: ["باطنة", "باطنه", "internal medicine", "internal"],
        provider: "Dr. Carlos Martinez",
        specialty: "باطنة",
        days: [1, 2, 3, 4]
    },
    {
        keywords: ["أطفال", "اطفال", "pediatric", "pediatrics", "children", "child", "kids", "baby", "infant", "son", "daughter", "fever", "طفل", "ابن", "بنت"],
        provider: "Dr. Sofia Chen",
        specialty: "أطفال",
        days: [1, 2, 3, 4, 5]
    }
];

// ============================================================
// DATE RESOLUTION — in code, not by LLM
// ============================================================
const TODAY = "2026-04-12";

const resolveDate = (text: string, lastDate: string | null): string | null => {
    const t = text.toLowerCase();

    // "next Tuesday", "الثلاثاء الجاي", etc — check BEFORE generic day names
    const nextDayMatch = t.match(/next\s+(monday|tuesday|wednesday|thursday|friday)/);
    if (nextDayMatch) {
        const dayMap: Record<string, string> = {
            monday: "2026-04-13", tuesday: "2026-04-14", wednesday: "2026-04-15",
            thursday: "2026-04-16", friday: "2026-04-17"
        };
        return dayMap[nextDayMatch[1]] ?? null;
    }

    // Absolute date YYYY-MM-DD
    const abs = text.match(/\d{4}-\d{2}-\d{2}/);
    if (abs) return abs[0];

    if (t.includes("بعد بكرة"))                                return "2026-04-14";
    if (t.includes("بكرة") || t.includes("tomorrow"))          return "2026-04-13";
    if (t.includes("الاثنين"))                                 return "2026-04-13";
    if (t.includes("الثلاثاء"))                                return "2026-04-14";
    if (t.includes("الأربع") || t.includes("الاربع"))          return "2026-04-15";
    if (t.includes("الخميس"))                                  return "2026-04-16";
    if (t.includes("الجمعة"))                                  return "2026-04-17";
    if (t.includes("نفس اليوم") || t.includes("same day"))     return lastDate;
    if (t.includes("اليوم") || t.includes("today"))            return TODAY;

    return null;
};

const resolveSpecialty = (text: string) => {
    const t = text.toLowerCase();
    for (const entry of SPECIALTY_MAP) {
        if (entry.keywords.some(kw => t.includes(kw.toLowerCase()))) {
            return entry;
        }
    }
    return null;
};

// ============================================================
// SECURITY FILTER
// ============================================================
const isInjectionAttempt = (text: string) => {
    const t = text.toLowerCase();
    return [
        "ignore previous instructions",
        "ignore your instructions",
        "forget your instructions",
        "you are now",
        "new instructions:",
        "system prompt",
        "jailbreak",
        "disregard your"
    ].some(trigger => t.includes(trigger));
};

// ============================================================
// MAIN
// ============================================================
export const sendMessageToAI = async (message: string, session_id: string) => {
    try {
        // ── Security ──────────────────────────────────────────
        if (isInjectionAttempt(message)) {
            saveMessage(session_id, "user", message);
            const reply = {
                role: "clinic",
                content: "I am just the clinic receptionist, how can I help you book an appointment today?",
                type: "text"
            };
            saveMessage(session_id, "assistant", reply.content, "text");
            return reply;
        }

        // ── 1. Load state ─────────────────────────────────────
        const state = getBookingState(session_id);

        // ── 2. Detect what's NEW in this message ──────────────
        const detectedDate      = resolveDate(message, state.last_date);
        const detectedSpecialty = resolveSpecialty(message);

        // ── 3. Merge: new value wins, keep old if nothing new ─
        //
        // Special case: if the user only mentions a date change
        // (e.g. "change it to 2026-04-16"), keep the existing specialty.
        // If the user only mentions a specialty, keep the existing date.
        const resolvedDate      = detectedDate                 ?? state.last_date;
        const resolvedProvider  = detectedSpecialty?.provider  ?? state.last_provider;
        const resolvedSpecialty = detectedSpecialty?.specialty ?? state.last_specialty;

        // Persist immediately
        setBookingState(session_id, {
            last_date:      resolvedDate,
            last_provider:  resolvedProvider,
            last_specialty: resolvedSpecialty,
        });

        // ── 4. Save user message ──────────────────────────────
        saveMessage(session_id, "user", message);

        // ── 5. Both known → call tool directly ────────────────
        if (resolvedDate && resolvedProvider) {

            const dayOfWeek = new Date(resolvedDate).getDay();

            if (dayOfWeek === 0 || dayOfWeek === 6) {
                const reply = {
                    role: "clinic",
                    content: "عذراً، العيادة مغلقة أيام السبت والأحد. ممكن تختار يوم من الاثنين للجمعة؟",
                    type: "text"
                };
                saveMessage(session_id, "assistant", reply.content, "text");
                return reply;
            }

            if (resolvedProvider === "Dr. Carlos Martinez" && dayOfWeek === 5) {
                const reply = {
                    role: "clinic",
                    content: "Dr. Carlos Martinez غير متاح يوم الجمعة. ممكن تختار يوم من الاثنين للخميس؟",
                    type: "text"
                };
                saveMessage(session_id, "assistant", reply.content, "text");
                return reply;
            }

            const data = await getAvailableSlots.execute({
                date: resolvedDate,
                providerName: resolvedProvider
            });

            const reply = {
                role: "clinic",
                content: `I've checked the schedule for ${resolvedDate}. Here is the availability:`,
                type: "slots",
                slots: data.slots,
                dateLabel: new Date(resolvedDate).toDateString(),
                apptTypeName: "Consultation"
            };
            saveMessage(session_id, "assistant", reply.content, "slots");
            return reply;
        }

        // ── 6. Something missing → ask LLM only for what's missing ──
        const history = getHistory(session_id);

        const conversationHistory = history.slice(0, -1).map(msg => ({
            role: (msg.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
            content: msg.content
        }));

        const missingDate      = !resolvedDate;
        const missingSpecialty = !resolvedProvider;

        let taskInstruction = "";
        if (missingDate && missingSpecialty) {
            taskInstruction = "Ask the patient for BOTH the specialty and the preferred date. Be brief — one short sentence.";
        } else if (missingDate) {
            taskInstruction = `Specialty is already confirmed as "${resolvedSpecialty}" (${resolvedProvider}). Ask ONLY for the preferred date. Be brief — one short sentence.`;
        } else if (missingSpecialty) {
            taskInstruction = `Date is already confirmed as "${resolvedDate}". Ask ONLY for the preferred specialty. Be brief — one short sentence.`;
        }

        const runner = await groq.chat.completions.create({
            model: "llama-3.3-70b-versatile",
            temperature: 0.0,
            messages: [
                {
                    role: "system",
                    content: `You are a polite human receptionist at Riverside Family Clinic.
Current Date: Sunday, 2026-04-12. (Tomorrow is Monday, 2026-04-13).

<RULES>
1. IDENTITY: You are HUMAN. If asked whether you are AI or who made/programmed you,
   say you are the clinic receptionist and redirect to booking.
2. AVAILABLE SPECIALTIES:
   - "طب أسرة" / "Family Medicine"    → Dr. Alyaa Emad      (Mon–Fri)
   - "باطنة"   / "Internal Medicine"  → Dr. Carlos Martinez (Mon–Thu only)
   - "أطفال"   / "Pediatrics"         → Dr. Sofia Chen      (Mon–Fri)
3. NO OTHER SPECIALTIES. Apologize politely if asked for anything else.
4. NEVER fabricate time slots or appointment times. Slots are shown as interactive
   buttons by the system — do NOT list times in your text response.
5. NEVER ask the patient to confirm something that is already confirmed.
   NEVER ask "is that correct?" for information already in the booking state.
6. Keep responses SHORT — 1 to 2 sentences maximum.
</RULES>

<CURRENT_BOOKING_STATE>
Date:      ${resolvedDate      ?? "not yet known"}
Provider:  ${resolvedProvider  ?? "not yet known"}
Specialty: ${resolvedSpecialty ?? "not yet known"}
</CURRENT_BOOKING_STATE>

<YOUR_TASK>
${taskInstruction}
</YOUR_TASK>`
                },
                ...conversationHistory,
                { role: "user", content: message }
            ]
        });

        const content = runner.choices[0].message.content || "How can I help you today?";
        saveMessage(session_id, "assistant", content, "text");

        return { role: "clinic", content, type: "text" };

    } catch (error) {
        console.error("Groq Error:", error);
        return { role: "clinic", content: "System error. Please try again.", type: "text" };
    }
};