import { cancelAppointment } from "../../tools/cancelAppointment";
import { saveMessage } from "../../db/messages";

const CORS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
};

export const handleCancel = async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

    const { session_id, appointment_id } = await req.json() as {
        session_id: string;
        appointment_id: number;
    };

    if (!session_id || !appointment_id) {
        return new Response(JSON.stringify({ error: "session_id and appointment_id required" }), {
            status: 400, headers: { "Content-Type": "application/json", ...CORS },
        });
    }

    const success = cancelAppointment(appointment_id, session_id);

    if (!success) {
        return new Response(JSON.stringify({ error: "Appointment not found or already cancelled" }), {
            status: 404, headers: { "Content-Type": "application/json", ...CORS },
        });
    }

    saveMessage(session_id, "assistant", `❌ Appointment #${appointment_id} has been cancelled.`);

    return new Response(JSON.stringify({ success: true }), {
        headers: { "Content-Type": "application/json", ...CORS },
    });
};