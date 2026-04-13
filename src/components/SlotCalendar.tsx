export interface Slot {
    id: number;
    date?: string;
    displayTime: string;
    providerName: string;
}

interface SlotCalendarProps {
    slots: Slot[];
    date: string;
    apptTypeName: string;
    onSelect: (slot: Slot) => void;
}

export function SlotCalendar({ slots, date, apptTypeName, onSelect }: SlotCalendarProps) {
    if (!slots || slots.length === 0) {
        return (
            <div className="slot-calendar-empty" style={{ marginTop: '12px', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#f8fafc', color: '#64748b' }}>
                No available slots found for this date.
            </div>
        );
    }

    // Group the slots by provider name so it looks clean in the UI
    const slotsByProvider = slots.reduce((acc, slot) => {
        if (!acc[slot.providerName]) {
            acc[slot.providerName] = [];
        }
        acc[slot.providerName].push(slot);
        return acc;
    }, {} as Record<string, Slot[]>);

    return (
        <div className="slot-calendar" style={{ marginTop: '12px', padding: '12px', border: '1px solid #e2e8f0', borderRadius: '8px', backgroundColor: '#ffffff' }}>
            <div className="slot-calendar-header" style={{ fontWeight: '600', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', color: '#1e293b' }}>
                📅 {date} — {apptTypeName}
            </div>
            
            {Object.entries(slotsByProvider).map(([provider, providerSlots]) => (
                <div key={provider} className="provider-group" style={{ marginBottom: '16px' }}>
                    <div style={{ fontSize: '0.95rem', color: '#475569', marginBottom: '8px', fontWeight: '500' }}>
                        {provider}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {providerSlots.map(slot => (
                            <button
                                key={slot.id}
                                onClick={() => onSelect(slot)}
                                style={{
                                    padding: '6px 12px',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '6px',
                                    backgroundColor: '#f8fafc',
                                    cursor: 'pointer',
                                    fontSize: '0.85rem',
                                    fontWeight: '500',
                                    color: '#0f172a',
                                    transition: 'all 0.2s'
                                }}
                                onMouseOver={(e) => {
                                    e.currentTarget.style.backgroundColor = '#e2e8f0';
                                    e.currentTarget.style.borderColor = '#94a3b8';
                                }}
                                onMouseOut={(e) => {
                                    e.currentTarget.style.backgroundColor = '#f8fafc';
                                    e.currentTarget.style.borderColor = '#cbd5e1';
                                }}
                            >
                                {slot.displayTime}
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}