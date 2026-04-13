import { useState, useRef, useEffect } from 'react'
import '../styles/chat.css'
import { SlotCalendar } from '../components/SlotCalendar'
import type { Slot } from '../components/SlotCalendar'

type MessageRole = 'clinic' | 'user' | 'assistant'

interface Message {
    role: MessageRole
    content: string
    isWelcome?: boolean
    type?: 'text' | 'slots'
    slots?: Slot[]
    dateLabel?: string
    apptTypeName?: string
}

export default function ChatPage() {
    const [messages, setMessages] = useState<Message[]>([
        {
            role: 'clinic',
            content: "Hello! I'm the Riverside Family Clinic booking assistant. 👋",
            isWelcome: true,
            type: 'text'
        }
    ])
    const [input, setInput] = useState('')
    const [isThinking, setIsThinking] = useState(false)

    // ✅ Store the session_id returned by the backend — send it with every request
    const [sessionId, setSessionId] = useState<string | null>(null)

    const messagesEndRef = useRef<HTMLDivElement>(null)

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
    }

    useEffect(scrollToBottom, [messages, isThinking])

    const sendMessage = async () => {
        if (!input.trim()) return

        const userMsg: Message = { role: 'user', content: input }
        setMessages(prev => [...prev, userMsg])
        const currentInput = input
        setInput('')
        setIsThinking(true)

        try {
            // ✅ Send only message + session_id — backend owns the history
            const response = await fetch('http://localhost:3001/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: currentInput,
                    session_id: sessionId      // null on first message → backend creates one
                })
            })

            if (!response.ok) throw new Error("Network response was not ok")

            const aiResponse = await response.json()

            // Save the session_id from the first (or any) response
            if (aiResponse.session_id) {
                setSessionId(aiResponse.session_id)
            }

            // Remove session_id from the message object before storing in UI state
            const { session_id: _sid, ...messageToStore } = aiResponse
            void _sid
            setMessages(prev => [...prev, messageToStore])

        } catch (error) {
            console.error("AI Assistant Error:", error)
            setMessages(prev => [...prev, {
                role: 'clinic',
                content: "I'm sorry, I'm having trouble connecting to the system."
            }])
        } finally {
            setIsThinking(false)
        }
    }

    const handleBooking = async (slot: Slot) => {
        setMessages(prev => [...prev, {
            role: 'clinic',
            content: `⏳ Booking your appointment with **${slot.providerName}** at **${slot.displayTime}**...`
        }])

        try {
            const response = await fetch('http://localhost:3001/api/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: slot.id })
            })

            if (!response.ok) throw new Error("Booking failed")

            setMessages(prev => [...prev, {
                role: 'clinic',
                content: `✅ Success! Your appointment with **${slot.providerName}** on **${slot.displayTime}** has been officially confirmed and reserved in our system.`
            }])
        } catch (error) {
            console.error("Booking Error:", error)
            setMessages(prev => [...prev, {
                role: 'clinic',
                content: `❌ I am sorry, but someone just booked this slot or a system error occurred. Please try another time.`
            }])
        }
    }

    const fillPrompt = (text: string) => setInput(text)

    return (
        <div className="app">
            <header className="header">
                <div className="header-logo">🏥</div>
                <div>
                    <div className="header-title">Riverside Family Clinic</div>
                    <div className="header-sub">Dr. Aliya Rahman & Associates</div>
                </div>
                <div className="header-badge" style={{ marginLeft: 'auto' }}>✦ AI Booking</div>
            </header>

            <aside className="sidebar">
                <div className="sidebar-section-title">Our Providers</div>
                <div className="provider-card">
                    <div className="provider-dot" style={{ background: '#4f86c6' }}></div>
                    <div>
                        <div className="provider-name">Dr. Alyaa Emad</div>
                        <div className="provider-role">Family Medicine · Mon–Fri</div>
                    </div>
                </div>
                <div className="provider-card">
                    <div className="provider-dot" style={{ background: '#e07b54' }}></div>
                    <div>
                        <div className="provider-name">Dr. Carlos Martinez</div>
                        <div className="provider-role">Internal Medicine · Mon–Thu</div>
                    </div>
                </div>
                <div className="provider-card">
                    <div className="provider-dot" style={{ background: '#5bab7a' }}></div>
                    <div>
                        <div className="provider-name">Dr. Sofia Chen</div>
                        <div className="provider-role">Pediatrics · Mon–Fri</div>
                    </div>
                </div>

                <div className="sidebar-section-title" style={{ marginTop: '12px' }}>Appointment Types</div>
                <div className="appt-group">
                    <div className="appt-pill" onClick={() => fillPrompt('I need an annual checkup')}>⏱ 60min Annual Checkup</div>
                    <div className="appt-pill" onClick={() => fillPrompt('I need a follow-up visit')}>⏱ 30min Follow-up</div>
                    <div className="appt-pill" onClick={() => fillPrompt('I need a sick visit')}>⏱ 20min Sick Visit</div>
                </div>

                <div className="notice-box">
                    <strong>📋 Clinic Notes</strong>
                    <div style={{ marginTop: '8px' }}>
                        Dr. Martinez is unavailable Fridays.<br />
                        Exam Room 2 under maintenance until June.<br />
                        Hours: Mon–Fri, 8:00 AM – 5:00 PM.
                    </div>
                </div>
            </aside>

            <main className="chat-area">
                <div className="messages">
                    {messages.map((msg, i) => (
                        <div key={i} className={`message ${msg.role === 'user' ? 'user' : ''}`}>
                            <div className={`avatar ${msg.role === 'user' ? 'user-av' : 'clinic'}`}>
                                {msg.role === 'user' ? '👤' : '🏥'}
                            </div>
                            <div className="bubble">
                                {msg.isWelcome ? (
                                    <>
                                        <p>{msg.content}</p>
                                        <p style={{ marginTop: '12px' }}>
                                            Just tell me what you need — for example:<br />
                                            <i>"I need an annual checkup tomorrow afternoon"</i><br />
                                            <i>"Can I get a sick visit with Dr. Martinez?"</i>
                                        </p>
                                    </>
                                ) : (
                                    <p style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</p>
                                )}

                                {msg.type === 'slots' && msg.slots && (
                                    <SlotCalendar
                                        slots={msg.slots}
                                        date={msg.dateLabel || "Next Available"}
                                        apptTypeName={msg.apptTypeName || "Consultation"}
                                        onSelect={handleBooking}
                                    />
                                )}
                            </div>
                        </div>
                    ))}

                    {isThinking && (
                        <div className="message">
                            <div className="avatar clinic">🏥</div>
                            <div className="bubble">
                                <div className="thinking-dots"><span></span><span></span><span></span></div>
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                <div className="quick-prompts">
                    <button className="qp-btn" onClick={() => fillPrompt("Checkup tomorrow AM")}>Checkup tomorrow AM</button>
                    <button className="qp-btn" onClick={() => fillPrompt("Sick visit today")}>Sick visit today</button>
                    <button className="qp-btn" onClick={() => fillPrompt("Follow-up next week")}>Follow-up next week</button>
                </div>

                <div className="input-bar">
                    <textarea
                        className="chat-input"
                        rows={1}
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault()
                                sendMessage()
                            }
                        }}
                        placeholder="Describe when and what appointment you need..."
                    />
                    <button className="send-btn" onClick={sendMessage} disabled={isThinking}>➤</button>
                </div>
            </main>
        </div>
    )
}