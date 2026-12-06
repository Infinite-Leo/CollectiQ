import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Clock, CheckCircle2, ArrowRight } from 'lucide-react';

export default function AttentionList({
    pendingCount = 12,
    pendingAmount = 38500,
    unreconciledHandovers = 2,
    campaignProgressPercent = 74,
    campaignName = 'Durga Puja 2026',
}) {
    const items = [
        {
            id: 'pending',
            severity: 'critical',
            badgeColor: '#C0392B',
            bg: 'linear-gradient(135deg, rgba(139, 26, 26, 0.18) 0%, rgba(26, 10, 4, 0.6) 100%)',
            border: 'rgba(232, 92, 92, 0.3)',
            icon: AlertCircle,
            title: `${pendingCount} Pending Collections`,
            description: `₹${pendingAmount.toLocaleString('en-IN')} remains pending across active households — schedule visits or send polite WhatsApp notices.`,
            actionLabel: 'Review Pending',
            link: '/donations?status=PENDING',
        },
        {
            id: 'handover',
            severity: 'warning',
            badgeColor: '#C97B2A',
            bg: 'linear-gradient(135deg, rgba(201, 123, 42, 0.16) 0%, rgba(26, 10, 4, 0.6) 100%)',
            border: 'rgba(212, 175, 55, 0.3)',
            icon: Clock,
            title: `${unreconciledHandovers} Cash Handovers Awaiting Verification`,
            description: 'Field collectors have returned physical collection envelopes. Cashier verification & vault deposit required.',
            actionLabel: 'Open Cashier Desk',
            link: '/finance',
        },
        {
            id: 'progress',
            severity: 'success',
            badgeColor: '#1E5C3A',
            bg: 'linear-gradient(135deg, rgba(30, 92, 58, 0.16) 0%, rgba(26, 10, 4, 0.6) 100%)',
            border: 'rgba(45, 138, 88, 0.3)',
            icon: CheckCircle2,
            title: `${campaignName} is ${campaignProgressPercent}% Complete`,
            description: 'Collection trajectory is healthy. Review ward breakdown, collector honor roll, and audited reports.',
            actionLabel: 'View Summary',
            link: '/reports',
        },
    ];

    return (
        <div
            style={{
                position: 'relative',
                backgroundColor: 'rgba(26, 10, 4, 0.85)',
                backdropFilter: 'blur(12px)',
                border: '1.5px solid rgba(212, 175, 55, 0.18)',
                borderRadius: '20px',
                padding: '24px 28px',
                marginBottom: '28px',
                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                overflow: 'hidden',
                fontFamily: "'Sora', sans-serif",
            }}
        >
            {/* Top decorative hairline gold glow */}
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    left: '15%',
                    right: '15%',
                    height: '2px',
                    background: 'linear-gradient(90deg, transparent, rgba(212,175,55,0.6), transparent)',
                }}
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                        <span style={{ fontSize: '14px' }}>⚡</span>
                        <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.35rem', fontWeight: 800, color: '#FFFBF3', letterSpacing: '-0.01em' }}>
                            What Needs Attention Today?
                        </h3>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                        Key operational items requiring immediate committee review or cashier action
                    </p>
                </div>
                <div style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    color: '#D4AF37',
                    backgroundColor: 'rgba(212, 175, 55, 0.1)',
                    border: '1px solid rgba(212, 175, 55, 0.25)',
                    padding: '4px 12px',
                    borderRadius: '20px',
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                }}>
                    Live Operations Log
                </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {items.map((item) => {
                    const Icon = item.icon;
                    return (
                        <div
                            key={item.id}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '16px',
                                padding: '16px 20px',
                                borderRadius: '14px',
                                background: item.bg,
                                border: `1px solid ${item.border}`,
                                flexWrap: 'wrap',
                                transition: 'transform 0.2s ease, border-color 0.2s ease',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', flex: 1, minWidth: '260px' }}>
                                <div
                                    style={{
                                        width: '38px',
                                        height: '38px',
                                        borderRadius: '10px',
                                        backgroundColor: item.badgeColor,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#FFFFFF',
                                        flexShrink: 0,
                                        marginTop: '2px',
                                        boxShadow: `0 4px 12px ${item.badgeColor}40`,
                                    }}
                                >
                                    <Icon size={20} />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#FFFBF3', marginBottom: '3px' }}>
                                        {item.title}
                                    </div>
                                    <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.7)', lineHeight: 1.45 }}>
                                        {item.description}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <Link
                                    to={item.link}
                                    style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        minHeight: '40px',
                                        padding: '0 18px',
                                        borderRadius: '10px',
                                        backgroundColor: 'rgba(212, 175, 55, 0.12)',
                                        border: '1px solid rgba(212, 175, 55, 0.35)',
                                        color: '#F5E090',
                                        fontSize: '0.85rem',
                                        fontWeight: 700,
                                        textDecoration: 'none',
                                        cursor: 'pointer',
                                        whiteSpace: 'nowrap',
                                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                        transition: 'all 0.2s ease',
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.backgroundColor = 'rgba(212, 175, 55, 0.22)';
                                        e.currentTarget.style.transform = 'translateX(2px)';
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.backgroundColor = 'rgba(212, 175, 55, 0.12)';
                                        e.currentTarget.style.transform = 'translateX(0)';
                                    }}
                                >
                                    {item.actionLabel}
                                    <ArrowRight size={15} />
                                </Link>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

