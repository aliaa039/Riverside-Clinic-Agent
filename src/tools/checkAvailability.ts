import { getSlots, Slot } from "../db/slots";

export interface AvailabilityResult {
    slots: Slot[];
    date: string;
    provider: string;
    empty: boolean;
}

/**
 * Checks for available slots in the database for a specific date and provider.
 * Since we DELETE booked slots from the 'slots' table, this always returns 
 * only truly available (unbooked) times.
 */
export const checkAvailability = (date: string, providerName: string): AvailabilityResult => {
    // جلب المواعيد من الداتا بيز
    const slots = getSlots(date, providerName);

    return {
        slots,
        date,
        provider: providerName,
        empty: slots.length === 0,
    };
};