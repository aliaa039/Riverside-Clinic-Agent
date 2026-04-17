import { bookAppointment as dbBook, Appointment } from "../db/appointments";

export const bookAppointment = (
    sessionId: string,
    slotId: number,
    providerName: string,
    date: string,
    displayTime: string
): Appointment => {
    return dbBook(sessionId, slotId, providerName, date, displayTime);
};