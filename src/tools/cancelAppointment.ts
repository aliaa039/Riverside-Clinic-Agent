import { cancelAppointment as dbCancel } from "../db/appointments";

export const cancelAppointment = (appointmentId: number, sessionId: string): boolean => {
    return dbCancel(appointmentId, sessionId);
};