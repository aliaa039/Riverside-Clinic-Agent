import { bookAppointment } from "../../tools/bookAppointment";
import { saveMessage } from "../../db/messages";
import { mergeState } from "../../db/extractedState";

const CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
};

/**
 * Handle Booking Request
 * Follows the flow: INSERT appointment -> SAVE message -> RESET extracted_state
 */
export const handleBook = async (req: Request): Promise<Response> => {
    // Handle Preflight for CORS
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

    try {
        const { session_id, slot_id, provider_name, date, display_time } =
            await req.json() as {
                session_id: string;
                slot_id: number;
                provider_name: string;
                date: string;
                display_time: string;
            };

        // 1. Validation check
        if (!session_id || !slot_id || !provider_name || !date || !display_time) {
            return new Response(JSON.stringify({ error: "Missing required fields" }), {
                status: 400,
                headers: { "Content-Type": "application/json", ...CORS },
            });
        }

        // 2. Perform Booking (Logic: Delete slot, Insert appointment)
        const appt = bookAppointment(session_id, slot_id, provider_name, date, display_time);

        // 3. Save Confirmation Message to DB (So it persists in chat history)
        const confirmMsg = `✅ Confirmed! Appointment with ${provider_name} on ${date} at ${display_time}.`;
        saveMessage(session_id, "assistant", confirmMsg);

        // 4. RESET STATE (Crucial for the "Fresh Session" logic)
        // This ensures the next user message goes through the SLOW PATH if needed
        // بعد سطر الحجز الناجح وقبل الـ return
        await mergeState(session_id, {
            preferred_date: null,
            provider_name: null,
            doctor_type: null
        });

        return new Response(JSON.stringify({
            success: true,
            appointment: appt,
            message: confirmMsg
        }), {
            headers: { "Content-Type": "application/json", ...CORS },
        });

    } catch (error: any) {
        console.error("Booking Error:", error);
        return new Response(JSON.stringify({ error: "Booking failed or slot taken" }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...CORS },
        });
    }
};