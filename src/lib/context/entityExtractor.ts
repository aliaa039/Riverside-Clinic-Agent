import { mergeState } from "../../db/extractedState";

// ─────────────────────────────────────────────────────────────
// SPECIALTY MAP 
// ─────────────────────────────────────────────────────────────
export const SPECIALTY_MAP: {
    keywords: string[];
    provider_name: string;
    doctor_type: string;
    days: number[];
}[] = [
    {
        keywords: ["علياء", "alyaa", "طب أسرة", "طب اسرة", "family medicine", "family", "checkup", "check up", "annual", "follow up", "follow-up", "sick visit", "sick", "general"],
        provider_name: "Dr. Alyaa Emad",
        doctor_type: "Family Medicine",
        days: [1, 2, 3, 4, 5],
    },
    {
        keywords: ["كارلوس", "carlos", "باطنة", "باطنه", "internal medicine", "internal", "stomach", "معدة", "blood pressure", "ضغط"],
        provider_name: "Dr. Carlos Martinez",
        doctor_type: "Internal Medicine",
        days: [1, 2, 3, 4],
    },
    {
        keywords: ["صوفيا", "sofia", "أطفال", "اطفال", "pediatric", "pediatrics", "children", "child", "kids", "baby", "infant", "son", "daughter", "fever", "طفل", "ابن", "بنت", "ولد", "سخونية", "تطعيم"],
        provider_name: "Dr. Sofia Chen",
        doctor_type: "Pediatrics",
        days: [1, 2, 3, 4, 5],
    },
];

// ─────────────────────────────────────────────────────────────
// DATE & TIME RESOLUTION
// ─────────────────────────────────────────────────────────────
const formatYMD = (date: Date): string => {
    return date.toISOString().split('T')[0];
};

export const resolveDate = (text: string, lastDate: string | null): string | null => {
    const t = text.toLowerCase();
    const now = new Date();

    // 1. دعم التواريخ بصيغة YYYY-MM-DD
    const abs = text.match(/\d{4}-\d{2}-\d{2}/);
    if (abs) return abs[0];

    // 2. دعم التواريخ بصيغة DD/MM/YYYY أو DD-MM-YYYY
    const slashDate = text.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (slashDate) {
        // بنحولها لـ YYYY-MM-DD عشان السيستم يفهمها
        const day = slashDate[1].padStart(2, '0');
        const month = slashDate[2].padStart(2, '0');
        const year = slashDate[3];
        return `${year}-${month}-${day}`;
    }

    // 3. الكلمات الدارجة
    if (t.includes("نفس اليوم") || t.includes("same day")) return lastDate;
    if (t.includes("اليوم") || t.includes("today")) return formatYMD(now);

    if (t.includes("بكرة") || t.includes("tomorrow")) {
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return formatYMD(tomorrow);
    }

    if (t.includes("بعد بكرة") || t.includes("after tomorrow")) {
        const dayAfter = new Date(now);
        dayAfter.setDate(dayAfter.getDate() + 2);
        return formatYMD(dayAfter);
    }

    const dayMap: Record<string, number> = {
        "sunday": 0, "أحد": 0, "الاحد": 0,
        "monday": 1, "اثنين": 1, "الاثنين": 1, "mon": 1,
        "tuesday": 2, "ثلاثاء": 2, "الثلاثاء": 2, "tue": 2,
        "wednesday": 3, "أربعاء": 3, "الاربعاء": 3, "الاربع": 3, "wed": 3,
        "thursday": 4, "خميس": 4, "الخميس": 4, "thu": 4,
        "friday": 5, "جمعة": 5, "الجمعة": 5, "fri": 5,
        "saturday": 6, "سبت": 6, "السبت": 6
    };

    for (const [dayName, dayIndex] of Object.entries(dayMap)) {
        if (t.includes(dayName)) {
            let targetDate = new Date(now);
            const daysToAdd = (dayIndex + 7 - targetDate.getDay()) % 7;
            targetDate.setDate(targetDate.getDate() + (daysToAdd === 0 ? 7 : daysToAdd)); 
            return formatYMD(targetDate);
        }
    }
    return null;
};

export const resolveTime = (text: string): string | null => {
    const t = text.toLowerCase();
    
    // لقط الوقت بصيغة 3pm أو 3 pm أو 03:00 PM أو الساعة 3 صباحاً
    const timeMatch = t.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|صباحاً|مساءً|صباحا|مساءا|صباح|مساء)/i);
    
    if (timeMatch) {
        let hour = parseInt(timeMatch[1]);
        const minutes = timeMatch[2] || "00";
        let period = (timeMatch[3] || "").toLowerCase();

        // تحويل الكلمات العربية لـ AM/PM
        if (period.includes("صباح") || period === "am") period = "AM";
        else if (period.includes("مساء") || period === "pm") period = "PM";
        else period = "PM"; // الافتراضي لو مذكرش (غالباً الناس بتحجز بعد الظهر)

        // تحويل الساعة لصيغة 12 ساعة ثابتة
        const formattedHour = hour < 10 ? `0${hour}` : `${hour}`;
        return `${formattedHour}:${minutes} ${period}`;
    }

    // دعم الكلمات المباشرة
    if (t.includes("9 am") || t.includes("9 صباحا")) return "09:00 AM";
    if (t.includes("11 am") || t.includes("11 صباحا")) return "11:00 AM";
    if (t.includes("3 pm") || t.includes("3 مساء")) return "03:00 PM";

    return null;
};

export const resolveSpecialty = (text: string) => {
    const t = text.toLowerCase();
    for (const entry of SPECIALTY_MAP) {
        if (entry.keywords.some(kw => t.includes(kw.toLowerCase()))) return entry;
    }
    return null;
};

const SYMPTOM_KEYWORDS = ["fever", "حرارة", "سخونية", "cold", "كحة", "cough", "headache", "صداع", "stomach", "معدة", "vomit", "قيء", "tired", "تعبان", "pain", "ألم", "sore throat"];
const extractSymptoms = (text: string): string | null => {
    const t = text.toLowerCase();
    const found = SYMPTOM_KEYWORDS.filter(s => t.includes(s));
    return found.length ? found.join(", ") : null;
};

// 🚨 البحث عن اسم المريض (ابني عبده، ابنتي ليلى، المريض اسمه...)
const extractPatientName = (text: string): string | null => {
    const nameMatch = text.match(/(اسمه|اسمها|ابني|ابنتي|بنتي|ابني اسمه|المريض هو)\s+([أ-يa-zA-Z]+)/i);
    if (nameMatch) return nameMatch[2];
    return null;
};

// ─────────────────────────────────────────────────────────────
// MAIN EXTRACTOR (SMART MERGE)
// ─────────────────────────────────────────────────────────────
export const extractAndMerge = (
    sessionId: string,
    message: string,
    currentDate: string | null
): void => {
    const specialty = resolveSpecialty(message);
    const date = resolveDate(message, currentDate);
    const time = resolveTime(message); 
    const symptoms = extractSymptoms(message);
    const patientName = extractPatientName(message);

    const patch: any = {};
    
    // الـ Merge الذكي: فقط أضف للـ patch لو المعلومة موجودة فعلاً في الرسالة الحالية
    if (specialty) {
        patch.doctor_type = specialty.doctor_type;
        patch.provider_name = specialty.provider_name;
    }
    
    if (date) patch.preferred_date = date;
    if (time) patch.preferred_time = time;
    if (symptoms) patch.symptoms = symptoms;
    if (patientName) patch.patient_name = patientName;

    // لو فيه أي معلومة جديدة، ادمجها مع الـ State القديمة
    if (Object.keys(patch).length > 0) {
        mergeState(sessionId, patch);
        console.log("✅ State Updated with Patch:", patch);
    }
};