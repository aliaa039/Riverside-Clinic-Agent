import { useChat, fetchServerSentEvents } from "@tanstack/ai-react";
import { useState, useRef, useEffect, useCallback } from "react";
import "../styles/chat.css";
import { SlotCalendar } from "../components/SlotCalendar";
import type { Slot } from "../components/SlotCalendar";

const getOrCreateSessionId = (): string => {
    const existing = localStorage.getItem("clinic_session_id");
    if (existing) return existing;
    const fresh = crypto.randomUUID();
    localStorage.setItem("clinic_session_id", fresh);
    return fresh;
};

const SESSION_ID = getOrCreateSessionId();

interface SlotPayload {
    slots?: Slot[];
    dateLabel?: string;
    apptTypeName?: string;
    confirmation?: { date: string; time: string; provider: string; };
}

type SlotMap = Record<string, SlotPayload>;

export default function ChatPage() {
    const [slotMap, setSlotMap] = useState<SlotMap>({});
    const [hydrated, setHydrated] = useState(false);
    const [hydratedMsgs, setHydratedMsgs] = useState<any[]>([]);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const { messages, sendMessage: originalSendMessage, isLoading } = useChat({
        connection: fetchServerSentEvents("http://localhost:3001/api/chat", () => ({
            headers: { "Content-Type": "application/json", "x-session-id": SESSION_ID }
        })),
        onChunk(chunk) {
            const data = chunk as any;
            const timestamp = Date.now();

            console.log("🔥 New Chunk arrived:", chunk);
            
            if (data.type === "CUSTOM_CHUNK" && data.customType === "slots") {
                setSlotMap(prev => ({
                    ...prev,
                    [timestamp]: { slots: data.slots, dateLabel: data.dateLabel, apptTypeName: data.apptTypeName },
                }));
            }

            if (data.type === "CUSTOM_CHUNK" && data.customType === "booking_confirmation") {
                setSlotMap(prev => ({
                    ...prev,
                    [timestamp]: { confirmation: data.details },
                }));
            }
        },
    });

    const sendMessage = (text: string) => {
        if (!text.trim()) return;
        setSlotMap({}); 
        originalSendMessage(text);
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isLoading]);

    useEffect(() => {
        const hydrate = async () => {
            try {
                const res = await fetch(`http://localhost:3001/api/history?session_id=${SESSION_ID}`);
                if (res.ok) {
                    const { messages: stored } = await res.json();
                    if (stored.length > 0) setHydratedMsgs(stored);
                }
            } catch { } finally { setHydrated(true); }
        };
        hydrate();
    }, []);

    const handleBooking = useCallback(async (slot: any) => {
        setSlotMap({});
        try {
            const res = await fetch("http://localhost:3001/api/book", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: SESSION_ID,
                    slot_id: slot.id || -1,
                    provider_name: slot.providerName || slot.provider,
                    date: slot.date,
                    display_time: slot.displayTime || slot.time,
                }),
            });

            if (res.ok) {
                setHydratedMsgs(prev => [...prev, {
                    role: "assistant",
                    content: `✅ Confirmed! Appointment with ${slot.providerName || slot.provider} on ${slot.date} at ${slot.displayTime || slot.time}.`
                }]);
            }
        } catch (err) { console.error(err); }
    }, []);

    if (!hydrated) return <div className="app">Loading...</div>;

    function extractText(parts: any[]): string {
        if (!parts) return "";
        return parts.map(part => part.text || part.content || part.delta || part.value || "").join("");
    }

    const liveMessages = messages.map(m => ({
        role: m.role as "user" | "assistant",
        content: extractText(m.parts),
    })).filter(m => m.content.trim() !== "");

    const allMessages = [...hydratedMsgs, ...liveMessages];

    return (
        <div className="app">
            <header className="header">
                <div className="header-logo">🏥</div>
                <div>
                    <div className="header-title">Riverside Family Clinic</div>
                    <div className="header-sub">Premium AI Booking System</div>
                </div>
                <div className="header-badge" style={{ marginLeft: "auto" }}>✦ LUXURY AI</div>
            </header>

            <aside className="sidebar">
                <div className="sidebar-section-title">Our Providers</div>
                
                {/* Dr. Alyaa Emad */}
                <div className="provider-card">
                    <div className="provider-dot" style={{ background: "#4f86c6" }} />
                    <div>
                        <div className="provider-name">Dr. Alyaa Emad</div>
                        <div className="provider-role">Family Medicine</div>
                    </div>
                </div>

                {/* Dr. Carlos Martinez */}
                <div className="provider-card">
                    <div className="provider-dot" style={{ background: "#e07b54" }} />
                    <div>
                        <div className="provider-name">Dr. Carlos Martinez</div>
                        <div className="provider-role">Internal Medicine</div>
                    </div>
                </div>

                {/* Dr. Sofia Chen - المضافة حديثاً */}
                <div className="provider-card">
                    <div className="provider-dot" style={{ background: "#9b59b6" }} />
                    <div>
                        <div className="provider-name">Dr. Sofia Chen</div>
                        <div className="provider-role">Pediatrics</div>
                    </div>
                </div>

                <div className="notice-box">
                    <strong>📋 Note</strong>
                    <div style={{ marginTop: "8px" }}>Direct booking is now active. Mention doctor, day, and time to skip the line.</div>
                </div>
            </aside>

            <main className="chat-area">
                <div className="messages">
                    {allMessages.map((msg, i) => {
                        const isAssistant = msg.role === "assistant";
                        const isLastMessage = i === allMessages.length - 1;
                        const lastKey = Object.keys(slotMap).sort().pop();
                        const currentData = (isLastMessage && lastKey) ? slotMap[lastKey] : null;

                        return (
                            <div key={i} className={`message ${msg.role === "user" ? "user" : ""}`}>
                                <div className="bubble">
                                    <p style={{ whiteSpace: "pre-wrap" }}>{msg.content}</p>

                                    {isAssistant && isLastMessage && currentData?.slots && (
                                        <div style={{ marginTop: "12px" }}>
                                            <SlotCalendar
                                                slots={currentData.slots}
                                                date={currentData.dateLabel!}
                                                providerName={currentData.slots[0]?.providerName}
                                                onSelect={handleBooking}
                                            />
                                        </div>
                                    )}

                                    {isAssistant && isLastMessage && currentData?.confirmation && (
                                        <div className="confirmation-card" style={{
                                            marginTop: "12px", padding: "12px",
                                            border: "1px solid #4f86c6", borderRadius: "8px"
                                        }}>
                                            <p>Confirm booking for <strong>{currentData.confirmation.time}</strong>?</p>
                                            <button
                                                className="send-btn"
                                                style={{ width: '100%', marginTop: '8px' }}
                                                onClick={() => handleBooking(currentData.confirmation)}
                                            >
                                                Confirm Now
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                    {isLoading && <div className="message"><div className="bubble"><div className="thinking-dots"><span /><span /><span /></div></div></div>}
                    <div ref={messagesEndRef} />
                </div>

                <div className="input-bar-container" style={{ padding: "20px" }}>
                    <ChatInput onSend={sendMessage} isLoading={isLoading} />
                </div>
            </main>
        </div>
    );
}

function ChatInput({ onSend, isLoading }: { onSend: (msg: string) => void; isLoading: boolean; }) {
    const [value, setValue] = useState("");
    const submit = () => {
        if (!value.trim() || isLoading) return;
        onSend(value.trim());
        setValue("");
    };
    return (
        <div className="input-bar">
            <textarea
                className="chat-input"
                rows={1}
                value={value}
                onChange={e => setValue(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
                placeholder="Ex: I want to book with Dr. Sofia tomorrow at 10 AM"
            />
            <button className="send-btn" onClick={submit} disabled={isLoading}>➤</button>
        </div>
    );
}