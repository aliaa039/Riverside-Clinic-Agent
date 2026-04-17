import { getRecentMessages } from "../../db/messages";
import { getState, ExtractedState } from "../../db/extractedState";

export interface LLMContext {
    systemPrompt: string;
    recentMessages: { role: "user" | "assistant"; content: string }[];
    state: ExtractedState;
    missingDate: boolean;
    missingSpecialty: boolean;
    missingTime: boolean; // 🚨 أضفنا الساعة هنا
    readyToFetchSlots: boolean;
}

const buildSystemPrompt = (state: ExtractedState): string => {
    const missing: string[] = [];
    
    // ركز هنا: بنحدد النواقص بدقة
    if (!state.provider_name) missing.push("الخصص أو اسم الدكتور");
    if (!state.preferred_date) missing.push("تاريخ الحجز");
    if (!state.preferred_time) missing.push("الساعة المطلوبة");

    let taskLine = "";
    if (missing.length === 0) {
        taskLine = "IMPORTANT: All data is ready. Tell the user warmly that they can now confirm their booking using the button below.";
    } else {
        // التعديل هنا: بنخليه يركز على أول حاجة ناقصة بس عشان ميتوهش اليوزر
        const nextItem = missing[0];
        taskLine = `IMPORTANT: We are still missing ${missing.join(" and ")}. Your ONLY goal right now is to ask the user for the ${nextItem} in a very friendly, short sentence.`;
    }

    return `You are a warm, concierge-style human receptionist at Riverside Family Clinic. 
Current Date: Thursday, 2026-04-16. (Today)

<CLINIC_INFO>
- Family Medicine 🩺 → Dr. Alyaa Emad (Mon–Fri)
- Internal Medicine 🧪 → Dr. Carlos Martinez (Mon–Thu)
- Pediatrics 👶 → Dr. Sofia Chen (Mon–Fri)
</CLINIC_INFO>

<CURRENT_BOOKING_PROGRESS>
  Patient: ${state.patient_name ?? "unknown"}
  Doctor: ${state.provider_name ?? "Not selected yet"}
  Date: ${state.preferred_date ?? "Not selected yet"}
  Time: ${state.preferred_time ?? "Not selected yet"}
</CURRENT_BOOKING_PROGRESS>

<STRATEGY>
1. If the user just said "Hello", greet them and ask how you can help.
2. If info is missing (check CURRENT_BOOKING_PROGRESS), ask for the NEXT missing item.
3. If they gave a day but no time, ask "What time works best for you on ${state.preferred_date}?".
4. ${taskLine}
</STRATEGY>

<RULES>
- NEVER list available time slots (the system handles the widget).
- NEVER say you are an AI.
- Stay concise (max 2 sentences).
- If the user provides a doctor and date, but NO time, YOU MUST ASK FOR THE TIME.
</RULES>`;
};

export const buildContext = (sessionId: string): LLMContext => {
    const state = getState(sessionId);
    const rawRecent = getRecentMessages(sessionId, 5).reverse();

    const recentMessages = rawRecent.map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content,
    }));

    const missingDate = !state.preferred_date;
    const missingSpecialty = !state.provider_name;
    const missingTime = !state.preferred_time; // 🚨 متابعة حالة الساعة

    return {
        systemPrompt: buildSystemPrompt(state),
        recentMessages,
        state,
        missingDate,
        missingSpecialty,
        missingTime,
        // الـ Slots بتظهر لو الدكتور واليوم موجودين (حتى لو الساعة مش موجودة لسه)
        readyToFetchSlots: !missingDate && !missingSpecialty,
    };
};