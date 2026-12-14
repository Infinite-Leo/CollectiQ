import { useState, useEffect, useRef } from 'react';
import { Sparkles, Send, X, Mic, MicOff, CheckCircle2, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useAppData } from '../context/AppDataContext';
import { apiFetch } from '../utils/api';

const ROLE_META = {
    president: { label: 'President AI', badge: '👑 Full Executive', color: '#D4AF37' },
    secretary: { label: 'Secretary AI', badge: '📋 Ops & Routes', color: '#38BDF8' },
    cashier: { label: 'Cashier AI', badge: '💰 Vault & Ledgers', color: '#34D399' },
    collector: { label: 'Collector AI', badge: '📱 Field Entry', color: '#F59E0B' },
    auditor: { label: 'Auditor AI', badge: '🔍 Audit & Compliance', color: '#A78BFA' },
    public: { label: 'Event Guide AI', badge: '🏮 Public Visitor', color: '#E8963A' },
};

function renderFormattedText(text = '') {
    const str = String(text || '');
    const tokens = str.split(/(\*\*[^*]+\*\*|`[^`]+`|\n)/g);
    return tokens.map((tok, i) => {
        if (tok === '\n') return <br key={i} />;
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
            return <strong key={i} style={{ color: '#F5E090', fontWeight: 700 }}>{tok.slice(2, -2)}</strong>;
        }
        if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
            return (
                <code
                    key={i}
                    style={{
                        backgroundColor: 'rgba(212,175,55,0.16)',
                        color: '#FCD34D',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        fontSize: '0.76rem',
                    }}
                >
                    {tok.slice(1, -1)}
                </code>
            );
        }
        return <span key={i}>{tok}</span>;
    });
}

function buildWelcomeText(role, meta, festival) {
    const canLog = role === 'collector' || role === 'president' || role === 'secretary';
    return `Namaskar! I am **${meta.label}** for **${festival}**. Ask me anything within your role scope${canLog ? ', or speak/type a donation like "Ramesh Ghosh paid ₹500 UPI"' : ''}.`;
}

export default function RoleAiAssistant({ isPublic = false }) {
    const { user, isAuthenticated } = useAuth();
    const { lang, currentLanguage, activeFestival, t } = useI18n();
    const { refreshAppData } = useAppData();

    const role = isPublic || !isAuthenticated
        ? 'public'
        : (user?.app_metadata?.role || user?.user_metadata?.role || 'collector');
    const meta = ROLE_META[role] || ROLE_META.public;

    const [open, setOpen] = useState(false);
    const [prompt, setPrompt] = useState('');
    const [loading, setLoading] = useState(false);
    const [listening, setListening] = useState(false);
    const [confirmingId, setConfirmingId] = useState(null);
    const [quickPrompts, setQuickPrompts] = useState([]);
    const [messages, setMessages] = useState(() => [
        {
            id: 'welcome',
            sender: 'ai',
            text: buildWelcomeText(role, meta, activeFestival),
        },
    ]);
    const messagesEndRef = useRef(null);

    // Keep welcome greeting aligned when user switches role or festival
    useEffect(() => {
        setMessages((prev) => {
            const nextWelcome = buildWelcomeText(role, meta, activeFestival);
            if (prev.length === 0) {
                return [{ id: 'welcome', sender: 'ai', text: nextWelcome }];
            }
            return prev.map((m) => (m.id === 'welcome' ? { ...m, text: nextWelcome } : m));
        });
    }, [role, meta, activeFestival]);

    useEffect(() => {
        if (!open) return;
        const params = `?festival=${encodeURIComponent(activeFestival || 'Durga Puja 2026')}&language=${encodeURIComponent(lang || 'en')}`;
        const endpoint = role === 'public' ? `/api/v1/nlp/public-config${params}` : `/api/v1/nlp/config${params}`;
        apiFetch(endpoint)
            .then((res) => {
                if (res?.data?.quickPrompts) setQuickPrompts(res.data.quickPrompts);
            })
            .catch(() => {});
    }, [open, role, activeFestival, lang]);

    useEffect(() => {
        if (open) {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, loading, open]);

    const handleSend = async (customText = null) => {
        const text = (customText ?? prompt).trim();
        if (!text || loading) return;

        const userMsg = { id: 'u-' + Date.now(), sender: 'user', text };
        setMessages((prev) => [...prev, userMsg]);
        if (!customText) setPrompt('');
        setLoading(true);

        try {
            const endpoint = role === 'public' ? '/api/v1/nlp/public-ask' : '/api/v1/nlp/ask';
            const res = await apiFetch(endpoint, {
                method: 'POST',
                body: JSON.stringify({
                    prompt: text,
                    language: lang,
                    festival_name: activeFestival,
                }),
            });
            const data = res?.data;
            if (Array.isArray(data?.quick_prompts) && data.quick_prompts.length > 0) {
                setQuickPrompts(data.quick_prompts);
            }
            setMessages((prev) => [
                ...prev,
                {
                    id: data?.id || 'ai-' + Date.now(),
                    sender: 'ai',
                    text: data?.response_text || 'Unable to process request right now.',
                    intent: data?.detected_intent,
                    provider: data?.provider,
                    requiresConfirmation: data?.requires_confirmation,
                    entities: data?.extracted_entities,
                    confirmed: false,
                },
            ]);
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { id: 'err-' + Date.now(), sender: 'ai', text: `Notice: ${err.message || 'Could not reach AI service.'}` },
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleConfirmDonation = async (msg) => {
        if (!msg?.entities || confirmingId) return;
        setConfirmingId(msg.id);
        try {
            const e = msg.entities;
            const res = await apiFetch('/api/v1/collection/confirm', {
                method: 'POST',
                body: JSON.stringify({
                    donor_name: e.donor_name || 'Donor',
                    amount: Number(e.amount || 0),
                    promised_amount: Number(e.amount || 0),
                    payment_mode: e.payment_mode || 'CASH',
                    payment_status: e.payment_status || 'PAID',
                    due_date: e.due_date || null,
                    lang,
                    event_name: activeFestival,
                    notes: 'Logged via Role AI Assistant',
                }),
            });
            setMessages((prev) =>
                prev.map((m) =>
                    m.id === msg.id
                        ? { ...m, confirmed: true, receiptNumber: res?.receipt_number }
                        : m
                )
            );
            refreshAppData?.().catch(() => {});
        } catch (err) {
            setMessages((prev) => [
                ...prev,
                { id: 'confirm-err-' + Date.now(), sender: 'ai', text: `Could not save donation: ${err.message}` },
            ]);
        } finally {
            setConfirmingId(null);
        }
    };

    const toggleVoice = () => {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            alert('Voice dictation requires Chrome/Edge Web Speech API.');
            return;
        }
        if (listening) return;
        const rec = new SpeechRecognition();
        rec.lang = currentLanguage?.speechCode || 'en-IN';
        rec.interimResults = false;
        rec.onstart = () => setListening(true);
        rec.onend = () => setListening(false);
        rec.onerror = () => setListening(false);
        rec.onresult = (event) => {
            const transcript = event.results?.[0]?.[0]?.transcript || '';
            if (transcript) {
                setPrompt(transcript);
                handleSend(transcript);
            }
        };
        rec.start();
    };

    return (
        <div style={{ position: 'fixed', right: '20px', bottom: '20px', zIndex: 95, fontFamily: "'Sora', sans-serif" }}>
            {!open ? (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '12px 18px',
                        borderRadius: '999px',
                        border: `1.5px solid ${meta.color}`,
                        background: 'linear-gradient(135deg, #1A0A04 0%, #2D1408 100%)',
                        color: '#FFFBF3',
                        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.5)',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                    }}
                >
                    <Sparkles size={18} color={meta.color} />
                    <span>{t('ask_ai')}</span>
                    <span data-no-translate="true" style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px', backgroundColor: 'rgba(212,175,55,0.18)', color: meta.color }}>
                        {currentLanguage?.nativeName || 'EN'}
                    </span>
                </button>
            ) : (
                <div
                    style={{
                        width: 'min(390px, calc(100vw - 28px))',
                        height: '510px',
                        display: 'flex',
                        flexDirection: 'column',
                        borderRadius: '20px',
                        backgroundColor: '#160903',
                        border: `1.5px solid ${meta.color}`,
                        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
                        overflow: 'hidden',
                    }}
                >
                    {/* Header */}
                    <div style={{ padding: '14px 16px', background: 'linear-gradient(135deg, #251006, #1A0A04)', borderBottom: '1px solid rgba(212,175,55,0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#FFFBF3', fontWeight: 800, fontSize: '0.95rem' }}>
                                <Sparkles size={16} color={meta.color} />
                                <span>{meta.label}</span>
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'rgba(212,175,55,0.7)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                                <Shield size={11} /> {meta.badge} · <span data-no-translate="true">{currentLanguage?.nativeName}</span> · {activeFestival}
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            style={{ background: 'transparent', border: 'none', color: '#D1D5DB', cursor: 'pointer', padding: '4px' }}
                        >
                            <X size={18} />
                        </button>
                    </div>

                    {/* Quick Role Prompts */}
                    {quickPrompts.length > 0 && (
                        <div style={{ padding: '8px 12px', display: 'flex', gap: '6px', overflowX: 'auto', borderBottom: '1px solid rgba(212,175,55,0.1)', backgroundColor: 'rgba(0,0,0,0.25)' }}>
                            {quickPrompts.map((qp) => (
                                <button
                                    key={qp}
                                    type="button"
                                    onClick={() => handleSend(qp)}
                                    style={{
                                        whiteSpace: 'nowrap',
                                        padding: '4px 10px',
                                        borderRadius: '999px',
                                        border: '1px solid rgba(212,175,55,0.3)',
                                        backgroundColor: 'rgba(212,175,55,0.08)',
                                        color: '#F5E090',
                                        fontSize: '0.7rem',
                                        cursor: 'pointer',
                                    }}
                                >
                                    {qp}
                                </button>
                            ))}
                        </div>
                    )}

                    {/* Messages */}
                    <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {messages.map((m) => (
                            <div
                                key={m.id}
                                style={{
                                    alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
                                    maxWidth: '88%',
                                    padding: '10px 12px',
                                    borderRadius: '12px',
                                    backgroundColor: m.sender === 'user' ? 'rgba(212,175,55,0.22)' : 'rgba(255,255,255,0.06)',
                                    border: `1px solid ${m.sender === 'user' ? 'rgba(212,175,55,0.45)' : 'rgba(255,255,255,0.1)'}`,
                                    color: '#FFFBF3',
                                    fontSize: '0.82rem',
                                    lineHeight: 1.45,
                                }}
                            >
                                <div>{m.sender === 'ai' ? renderFormattedText(m.text) : m.text}</div>

                                {m.requiresConfirmation && m.entities && (
                                    <div style={{ marginTop: '8px', padding: '8px 10px', borderRadius: '8px', backgroundColor: 'rgba(0,0,0,0.35)', border: '1px solid rgba(212,175,55,0.28)', fontSize: '0.75rem' }}>
                                        <div><strong>Donor:</strong> {m.entities.donor_name}</div>
                                        <div><strong>Amount:</strong> ₹{Number(m.entities.amount || 0).toLocaleString('en-IN')} ({m.entities.payment_mode || 'CASH'})</div>
                                        <div><strong>Status:</strong> {m.entities.payment_status}{m.entities.due_date ? ` • Due ${m.entities.due_date}` : ''}</div>
                                        {m.confirmed ? (
                                            <div style={{ marginTop: '6px', color: '#34D399', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                <CheckCircle2 size={14} /> Saved! Receipt {m.receiptNumber || ''}
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                disabled={confirmingId === m.id}
                                                onClick={() => handleConfirmDonation(m)}
                                                style={{
                                                    marginTop: '8px',
                                                    width: '100%',
                                                    padding: '6px 10px',
                                                    borderRadius: '6px',
                                                    border: 'none',
                                                    backgroundColor: '#34D399',
                                                    color: '#0B1F14',
                                                    fontWeight: 800,
                                                    cursor: 'pointer',
                                                }}
                                            >
                                                {confirmingId === m.id ? 'Saving...' : 'Confirm & Save Collection'}
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                        {loading && (
                            <div style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.7)' }}>
                                Thinking ({meta.label})...
                            </div>
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <form
                        onSubmit={(e) => { e.preventDefault(); handleSend(); }}
                        style={{ padding: '10px', borderTop: '1px solid rgba(212,175,55,0.18)', display: 'flex', gap: '6px', backgroundColor: 'rgba(0,0,0,0.3)' }}
                    >
                        <button
                            type="button"
                            onClick={toggleVoice}
                            title="Voice input"
                            style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '8px',
                                border: '1px solid rgba(212,175,55,0.3)',
                                backgroundColor: listening ? '#EF4444' : 'rgba(255,255,255,0.06)',
                                color: '#FFFBF3',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                            }}
                        >
                            {listening ? <MicOff size={15} /> : <Mic size={15} />}
                        </button>
                        <input
                            type="text"
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder={t('ask_ai_placeholder')}
                            style={{
                                flex: 1,
                                height: '38px',
                                padding: '0 10px',
                                borderRadius: '8px',
                                border: '1px solid rgba(212,175,55,0.25)',
                                backgroundColor: 'rgba(255,255,255,0.05)',
                                color: '#FFFBF3',
                                fontSize: '0.82rem',
                                outline: 'none',
                            }}
                        />
                        <button
                            type="submit"
                            disabled={loading || !prompt.trim()}
                            style={{
                                width: '38px',
                                height: '38px',
                                borderRadius: '8px',
                                border: 'none',
                                backgroundColor: meta.color,
                                color: '#1A0A04',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'pointer',
                            }}
                        >
                            <Send size={15} />
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}
