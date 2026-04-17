import { db } from "./index";
import { deleteSlot } from "./slots";

export interface Appointment {
    id: number;
    session_id: string;
    slot_id: number;
    provider_name: string;
    date: string;
    display_time: string;
    status: "confirmed" | "cancelled";
    created_at: string;
}

export const bookAppointment = (
    sessionId: string,
    slotId: number,
    providerName: string,
    date: string,
    displayTime: string
): Appointment => {
    // Remove the slot so no one else can book it
    deleteSlot(slotId);

    db.run(
        `INSERT INTO appointments (session_id, slot_id, provider_name, date, display_time)
        VALUES (?, ?, ?, ?, ?)`,
        [sessionId, slotId, providerName, date, displayTime]
    );

    return db.query(
        `SELECT * FROM appointments WHERE session_id = ? ORDER BY created_at DESC LIMIT 1`
    ).get(sessionId) as Appointment;
};

export const cancelAppointment = (appointmentId: number, sessionId: string): boolean => {
    const result = db.run(
        `UPDATE appointments SET status = 'cancelled'
        WHERE id = ? AND session_id = ? AND status = 'confirmed'`,
        [appointmentId, sessionId]
    );
    return (result.changes ?? 0) > 0;
};

export const getAppointments = (sessionId: string): Appointment[] => {
    return db.query(
        `SELECT * FROM appointments WHERE session_id = ? ORDER BY created_at DESC`
    ).all(sessionId) as Appointment[];
};