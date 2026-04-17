import { useState } from "react";

export interface Slot {
    id: number;
    date: string;
    displayTime: string;
    providerName: string;
}

interface Props {
    slots: Slot[];
    date: string;
    providerName?: string; // ✅ ADD THIS
    apptTypeName?: string; // ✅ ADD THIS
    onSelect: (slot: Slot) => void;

}


export function SlotCalendar({ slots, date, providerName, onSelect }: Props) {
    const [booked, setBooked] = useState<number | null>(null);
    const [loading, setLoading] = useState<number | null>(null);

    const handleSelect = async (slot: Slot) => {
        if (booked !== null || loading !== null) return;
        setLoading(slot.id);
        await onSelect(slot);
        setBooked(slot.id);
        setLoading(null);
    };

    return (
        <div className="slot-calendar" >
            <div className="slot-calendar-header" >
                <span className="slot-cal-icon" >📅</span>
                < div >
                    <div className="slot-cal-date" > {date} </div>
                    < div className="slot-cal-provider" > {providerName} </div>
                </div>
            </div>
            <div className="slot-grid">
                {slots.map((slot, index) => {
                    // 💡 التعديل هنا: نضمن إن الـ ID مش null عشان الـ loading ميتلخبطش
                    const currentId = slot.id ?? index;
                    const isBooked = booked === currentId;
                    const isLoading = loading === currentId;
                    const isDisabled = booked !== null && !isBooked;

                    return (
                        <button
                            key={slot.id || `slot-${index}`}
                            className={`slot-btn ${isBooked ? "booked" : ""} ${isLoading ? "loading" : ""} ${isDisabled ? "disabled" : ""}`}
                            onClick={() => handleSelect({ ...slot, id: currentId as number })} // نبعت الـ ID الجديد
                            disabled={isDisabled || isLoading}
                        >
                            {isLoading ? (
                                <span className="slot-spinner">⏳</span>
                            ) : isBooked ? (
                                <>✓ {slot.displayTime || (slot as any).time || "Booked"}</>
                            ) : (
                                // 💡 جرب يقرأ displayTime أو time
                                slot.displayTime || (slot as any).time || "N/A"
                            )}
                        </button>
                    );
                })}
            </div>
            {
                booked !== null && (
                    <div className="slot-confirmed" >
                        Appointment booked — you'll receive a confirmation shortly.
                    </div>
                )
            }
        </div>
    );
}