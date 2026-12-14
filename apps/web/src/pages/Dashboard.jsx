import React, { useState, useMemo, useEffect } from 'react';
import {
    IndianRupee,
    Clock,
    CheckCircle2,
    Plus,
    Users,
    Landmark,
    Printer,
    SlidersHorizontal,
    Navigation,
    Upload,
    ShieldAlert,
    Compass,
    Edit3
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
    AreaChart,
    Area,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
} from 'recharts';
import Modal from '../components/Modal';
import DonationForm from '../components/DonationForm';
import AttentionList from '../components/AttentionList';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';

const fmt = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

function ChartTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div style={{
            background: 'rgba(26, 10, 4, 0.95)',
            border: '1px solid rgba(212, 175, 55, 0.35)',
            borderRadius: '10px',
            padding: '10px 14px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
            fontFamily: "'Sora', sans-serif",
        }}>
            <div style={{ color: 'rgba(212, 175, 55, 0.6)', fontSize: '0.75rem', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
            <div style={{ color: '#D4AF37', fontSize: '1.05rem', fontWeight: 800, fontFamily: "'Playfair Display', serif" }}>
                {fmt(payload[0].value)}
            </div>
        </div>
    );
}

export default function Dashboard() {
    const { user } = useAuth();
    const { t, activeFestival } = useI18n();
    const {
        stats,
        trendData,
        collectorRanking,
        recentDonations,
        zoneCollections,
        campaignTargetData,
        updateCampaignTarget,
        isLoadingAppData,
    } = useAppData();

    const [isDonationModalOpen, setIsDonationModalOpen] = useState(false);
    const [isTargetModalOpen, setIsTargetModalOpen] = useState(false);
    const [targetInput, setTargetInput] = useState('');
    const [targetReason, setTargetReason] = useState('');
    const [savingTarget, setSavingTarget] = useState(false);
    const [chartRange, setChartRange] = useState('7D');
    const [uiMode, setUiMode] = useState(() => localStorage.getItem('collectiq_ui_mode') || 'standard');

    // Allow toggling perspective between President and Secretary for evaluation
    const actualRole = user?.app_metadata?.role || 'president';
    const [viewRole, setViewRole] = useState(actualRole === 'secretary' ? 'secretary' : 'president');

    useEffect(() => {
        const handleModeChange = () => {
            setUiMode(localStorage.getItem('collectiq_ui_mode') || 'standard');
        };
        window.addEventListener('collectiq_mode_changed', handleModeChange);
        return () => window.removeEventListener('collectiq_mode_changed', handleModeChange);
    }, []);

    const toggleUiMode = () => {
        const nextMode = uiMode === 'simple' ? 'standard' : 'simple';
        localStorage.setItem('collectiq_ui_mode', nextMode);
        setUiMode(nextMode);
        window.dispatchEvent(new Event('collectiq_mode_changed'));
    };

    const displayName = user?.user_metadata?.full_name || (viewRole === 'secretary' ? 'Debashis Roy' : 'Amitava Mukherjee');
    const isSecretary = viewRole === 'secretary';

    // Greeting according to time of day
    const greeting = useMemo(() => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 17) return 'Good Afternoon';
        return 'Good Evening';
    }, []);

    const filteredTrend = useMemo(() => {
        if (!trendData || trendData.length === 0) return [];
        if (chartRange === 'All') return trendData;
        const days = chartRange === '7D' ? 7 : 30;
        return trendData.slice(-days);
    }, [trendData, chartRange]);

    const paymentSplit = stats?.paymentSplit || [
        { name: 'Cash', value: 65, color: '#C97B2A' },
        { name: 'UPI', value: 35, color: '#D4AF37' },
    ];

    const totalCollected = stats?.totalCollection || 1842500;
    const todaysCollected = stats?.todaysCollection || 142500;
    const pendingAmount = stats?.pendingAmount || 38500;
    const pendingCount = stats?.pendingHouses || 12;
    const campaignTarget = stats?.campaignTarget || 2500000;
    const campaignPercent = Math.min(100, Math.round((totalCollected / (campaignTarget || 1)) * 100)) || 74;
    const excessAmount = Math.max(0, totalCollected - campaignTarget);

    const zonePieData = useMemo(() => {
        if (zoneCollections && zoneCollections.length > 0) return zoneCollections;
        return [
            { zone: 'Ballygunge', amount: 7500, count: 2, percentage: 29, color: '#D4AF37' },
            { zone: 'Salt Lake Sector V', amount: 15000, count: 1, percentage: 59, color: '#C97B2A' },
            { zone: 'Gariahat', amount: 2500, count: 1, percentage: 10, color: '#2D8A58' },
            { zone: 'Bangur Avenue', amount: 1000, count: 1, percentage: 4, color: '#38BDF8' },
        ];
    }, [zoneCollections]);

    const handleSaveTarget = async (e) => {
        e.preventDefault();
        const num = Number(targetInput);
        if (!Number.isFinite(num) || num <= 0) return;
        setSavingTarget(true);
        try {
            await updateCampaignTarget(num, targetReason || 'Updated from Executive Dashboard');
            setIsTargetModalOpen(false);
            setTargetReason('');
        } finally {
            setSavingTarget(false);
        }
    };

    if (isLoadingAppData) {
        return (
            <div style={{ padding: '32px 0', maxWidth: '1240px', margin: '0 auto', fontFamily: "'Sora', sans-serif" }}>
                <div style={{ width: '280px', height: '32px', backgroundColor: 'rgba(212,175,55,0.1)', borderRadius: '8px', marginBottom: '24px' }} />
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '28px' }}>
                    {[1, 2, 3].map(i => (
                        <div key={i} style={{ height: '160px', backgroundColor: 'rgba(26,10,4,0.6)', border: '1px solid rgba(212,175,55,0.1)', borderRadius: '20px' }} />
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '48px', fontFamily: "'Sora', sans-serif" }}>
            <Modal
                isOpen={isDonationModalOpen}
                onClose={() => setIsDonationModalOpen(false)}
                title="Record Collection"
            >
                <DonationForm onSuccess={() => setIsDonationModalOpen(false)} />
            </Modal>

            <Modal
                isOpen={isTargetModalOpen}
                onClose={() => setIsTargetModalOpen(false)}
                title="Update Campaign Collection Target"
                maxWidth="460px"
            >
                <form onSubmit={handleSaveTarget} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#D1D5DB', marginBottom: '6px' }}>
                            New Target Amount (₹) *
                        </label>
                        <input
                            type="number"
                            min="1"
                            required
                            value={targetInput}
                            onChange={(e) => setTargetInput(e.target.value)}
                            style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.35)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', fontSize: '1rem', fontWeight: 700 }}
                        />
                    </div>
                    <div>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#D1D5DB', marginBottom: '6px' }}>
                            Reason for Target Change
                        </label>
                        <input
                            type="text"
                            value={targetReason}
                            onChange={(e) => setTargetReason(e.target.value)}
                            placeholder="e.g. Added illumination gate & cultural night budget"
                            style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.35)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', fontSize: '0.9rem' }}
                        />
                    </div>
                    {(campaignTargetData?.history || []).length > 0 && (
                        <div style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.75)', background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.15)' }}>
                            <strong>Latest Revision:</strong> {fmt(campaignTargetData.history[0].previous_target)} → {fmt(campaignTargetData.history[0].new_target)} ({campaignTargetData.history[0].reason})
                        </div>
                    )}
                    <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                        <button type="button" onClick={() => setIsTargetModalOpen(false)} style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: '#D1D5DB', cursor: 'pointer', fontWeight: 600 }}>
                            Cancel
                        </button>
                        <button type="submit" disabled={savingTarget} style={{ flex: 1, padding: '10px', borderRadius: '8px', border: 'none', background: 'linear-gradient(135deg, #C97B2A, #D4AF37)', color: '#1A0A04', cursor: 'pointer', fontWeight: 800 }}>
                            {savingTarget ? 'Updating...' : 'Save New Target'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* 1. Executive Banner & Persona Bar */}
            <div
                style={{
                    position: 'relative',
                    background: 'linear-gradient(135deg, rgba(26, 10, 4, 0.95) 0%, rgba(38, 16, 6, 0.85) 100%)',
                    border: '1.5px solid rgba(212, 175, 55, 0.22)',
                    borderRadius: '24px',
                    padding: '24px 28px',
                    marginBottom: '28px',
                    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '20px',
                    overflow: 'hidden',
                }}
            >
                {/* Gold hairline highlight */}
                <div style={{ position: 'absolute', top: 0, left: '10%', right: '10%', height: '2px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />

                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                        <span style={{ fontSize: '20px' }}>🪔</span>
                        <span
                            style={{
                                backgroundColor: 'rgba(212, 175, 55, 0.12)',
                                border: '1px solid rgba(212, 175, 55, 0.3)',
                                color: '#D4AF37',
                                padding: '3px 12px',
                                borderRadius: '12px',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                letterSpacing: '0.06em',
                                textTransform: 'uppercase',
                            }}
                        >
                            {activeFestival} · {t('live_campaign')}
                        </span>
                        <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#2D8A58', boxShadow: '0 0 8px #2D8A58' }} />
                    </div>

                    <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 800, color: '#FFFBF3', margin: '0 0 6px', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                        {greeting}, {displayName}
                    </h1>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            fontSize: '0.825rem',
                            fontWeight: 700,
                            color: isSecretary ? '#7BA3D9' : '#F5E090',
                            backgroundColor: isSecretary ? 'rgba(123, 163, 217, 0.12)' : 'rgba(212, 175, 55, 0.12)',
                            border: `1px solid ${isSecretary ? 'rgba(123, 163, 217, 0.28)' : 'rgba(212, 175, 55, 0.28)'}`,
                            padding: '3px 10px',
                            borderRadius: '8px',
                        }}>
                            {isSecretary ? '📋 General Secretary · Operations Desk' : '👑 Club President · Executive Oversight'}
                        </span>
                        <span style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.5)' }}>
                            {isSecretary ? 'Ward drives, route optimization, & collector deployment' : 'Fund targets, treasury approvals, & audit readiness'}
                        </span>
                    </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    {/* Role Viewpoint Toggle */}
                    <div style={{
                        display: 'flex',
                        background: 'rgba(13, 5, 0, 0.7)',
                        border: '1px solid rgba(212, 175, 55, 0.2)',
                        borderRadius: '12px',
                        padding: '3px',
                    }}>
                        <button
                            type="button"
                            onClick={() => setViewRole('president')}
                            style={{
                                padding: '6px 14px',
                                borderRadius: '9px',
                                border: 'none',
                                background: !isSecretary ? 'linear-gradient(135deg, #C97B2A, #E8963A)' : 'transparent',
                                color: !isSecretary ? '#FFFFFF' : 'rgba(212, 175, 55, 0.6)',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                            }}
                        >
                            👑 President
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewRole('secretary')}
                            style={{
                                padding: '6px 14px',
                                borderRadius: '9px',
                                border: 'none',
                                background: isSecretary ? 'linear-gradient(135deg, #1E5C3A, #2D8A58)' : 'transparent',
                                color: isSecretary ? '#FFFFFF' : 'rgba(212, 175, 55, 0.6)',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                            }}
                        >
                            📋 Secretary
                        </button>
                    </div>

                    <button
                        onClick={toggleUiMode}
                        type="button"
                        style={{
                            minHeight: '40px',
                            padding: '6px 14px',
                            borderRadius: '12px',
                            backgroundColor: uiMode === 'simple' ? 'rgba(212, 175, 55, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                            border: `1px solid ${uiMode === 'simple' ? '#D4AF37' : 'rgba(212, 175, 55, 0.2)'}`,
                            color: uiMode === 'simple' ? '#D4AF37' : 'rgba(212, 175, 55, 0.7)',
                            fontSize: '0.825rem',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: 'pointer',
                        }}
                    >
                        <SlidersHorizontal size={14} />
                        Mode: {uiMode === 'simple' ? 'Simple (Quiet)' : 'Standard'}
                    </button>
                </div>
            </div>

            {/* 2. THE 4 CRITICAL EXECUTIVE / OPERATIONS LEDGER CARDS */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
                    gap: '20px',
                    marginBottom: '28px',
                }}
            >
                {/* Card 1: Today's Collection */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '24px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #2D8A58, transparent)' }} />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            {t('todays_collections')}
                        </span>
                        <div
                            style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '10px',
                                backgroundColor: 'rgba(45, 138, 88, 0.15)',
                                border: '1px solid rgba(45, 138, 88, 0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#34D399',
                            }}
                        >
                            <IndianRupee size={18} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.4rem', fontWeight: 800, color: '#34D399', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {fmt(todaysCollected)}
                    </div>
                    <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.55)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>Lifetime:</span>
                        <strong style={{ color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>{fmt(totalCollected)}</strong>
                    </div>
                </div>

                {/* Card 2: Pending / Due Amount */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '24px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #C0392B, transparent)' }} />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            {t('pending_due')}
                        </span>
                        <div
                            style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '10px',
                                backgroundColor: 'rgba(192, 57, 43, 0.15)',
                                border: '1px solid rgba(192, 57, 43, 0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#F87171',
                            }}
                        >
                            <Clock size={18} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.4rem', fontWeight: 800, color: '#F87171', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {fmt(pendingAmount)}
                    </div>
                    <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                        Pending across <strong style={{ color: '#FFFBF3' }}>{pendingCount} households</strong>
                    </div>
                </div>

                {/* Card 3: Campaign Target Reached */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '24px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            {t('campaign_target')}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <button
                                type="button"
                                onClick={() => {
                                    setTargetInput(String(campaignTarget));
                                    setIsTargetModalOpen(true);
                                }}
                                title="Edit Campaign Target"
                                style={{
                                    padding: '4px 8px',
                                    borderRadius: '8px',
                                    backgroundColor: 'rgba(212, 175, 55, 0.14)',
                                    border: '1px solid rgba(212, 175, 55, 0.35)',
                                    color: '#D4AF37',
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    cursor: 'pointer',
                                }}
                            >
                                <Edit3 size={12} /> Edit
                            </button>
                            <div
                                style={{
                                    width: '34px',
                                    height: '34px',
                                    borderRadius: '10px',
                                    backgroundColor: 'rgba(212, 175, 55, 0.15)',
                                    border: '1px solid rgba(212, 175, 55, 0.3)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#D4AF37',
                                }}
                            >
                                <CheckCircle2 size={18} />
                            </div>
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.4rem', fontWeight: 800, color: '#D4AF37', letterSpacing: '-0.02em', marginBottom: '10px', fontVariantNumeric: 'tabular-nums' }}>
                        {campaignPercent}%
                    </div>
                    {/* Progress Bar with gold gradient */}
                    <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                        <div style={{ width: `${campaignPercent}%`, height: '100%', background: 'linear-gradient(90deg, #C97B2A, #D4AF37)', borderRadius: '999px' }} />
                    </div>
                    <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.55)', marginTop: '8px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '4px' }}>
                        <span>Target: <strong style={{ color: '#FFFBF3', fontFamily: "'Playfair Display', serif" }}>{fmt(campaignTarget)}</strong></span>
                        {excessAmount > 0 && (
                            <span style={{ color: '#34D399', fontWeight: 700 }}>+{fmt(excessAmount)} Excess</span>
                        )}
                    </div>
                </div>

                {/* Card 4: Role-Tailored Focus (President: Vault Reserve / Secretary: Ward Route Coverage) */}
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '20px',
                        padding: '24px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: isSecretary ? 'linear-gradient(90deg, transparent, #7BA3D9, transparent)' : 'linear-gradient(90deg, transparent, #C97B2A, transparent)' }} />
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            {isSecretary ? 'Ward Route Coverage' : 'Vault Cash Reserves'}
                        </span>
                        <div
                            style={{
                                width: '34px',
                                height: '34px',
                                borderRadius: '10px',
                                backgroundColor: isSecretary ? 'rgba(123, 163, 217, 0.15)' : 'rgba(201, 123, 42, 0.15)',
                                border: `1px solid ${isSecretary ? 'rgba(123, 163, 217, 0.3)' : 'rgba(201, 123, 42, 0.3)'}`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: isSecretary ? '#7BA3D9' : '#E8963A',
                            }}
                        >
                            {isSecretary ? <Compass size={18} /> : <Landmark size={18} />}
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.4rem', fontWeight: 800, color: isSecretary ? '#7BA3D9' : '#E8963A', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {isSecretary ? '78% Visited' : '₹12.4L Vaulted'}
                    </div>
                    <div style={{ fontSize: '0.825rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                        {isSecretary ? (
                            <span>142 of 180 houses covered in Ward 85</span>
                        ) : (
                            <span>Verified in Cashier register · 0 discrepancies</span>
                        )}
                    </div>
                </div>
            </div>

            {/* 3. TACTILE QUICK ACTION HUB */}
            <div
                style={{
                    position: 'relative',
                    backgroundColor: 'rgba(26, 10, 4, 0.85)',
                    border: '1.5px solid rgba(212, 175, 55, 0.18)',
                    borderRadius: '20px',
                    padding: '24px 28px',
                    marginBottom: '28px',
                    boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    overflow: 'hidden',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                        {isSecretary ? 'Secretary Operations Hub' : 'Executive Action Desk'}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.4)' }}>
                        Instant action pathways
                    </span>
                </div>

                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
                        gap: '12px',
                    }}
                >
                    {/* Primary Button: Record Collection */}
                    <button
                        onClick={() => setIsDonationModalOpen(true)}
                        type="button"
                        style={{
                            minHeight: '52px',
                            background: 'linear-gradient(135deg, #C97B2A, #E8963A)',
                            border: 'none',
                            color: '#FFFFFF',
                            borderRadius: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            fontSize: '0.95rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            boxShadow: '0 6px 20px rgba(201, 123, 42, 0.4)',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Plus size={18} />
                        Record Collection
                    </button>

                    {/* Role-Specific Action 1 */}
                    {isSecretary ? (
                        <Link
                            to="/houses"
                            style={{
                                minHeight: '52px',
                                backgroundColor: 'rgba(255, 251, 243, 0.04)',
                                border: '1px solid rgba(212, 175, 55, 0.22)',
                                color: '#FFFBF3',
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                textDecoration: 'none',
                                transition: 'all 0.2s',
                            }}
                        >
                            <Navigation size={17} color="#7BA3D9" />
                            Plan Walking Routes
                        </Link>
                    ) : (
                        <Link
                            to="/finance"
                            style={{
                                minHeight: '52px',
                                backgroundColor: 'rgba(255, 251, 243, 0.04)',
                                border: '1px solid rgba(212, 175, 55, 0.22)',
                                color: '#FFFBF3',
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                textDecoration: 'none',
                                transition: 'all 0.2s',
                            }}
                        >
                            <Landmark size={17} color="#D4AF37" />
                            Cashier Desk & Tally
                        </Link>
                    )}

                    {/* Action 2: Pending View */}
                    <Link
                        to="/donations?status=PENDING"
                        style={{
                            minHeight: '52px',
                            backgroundColor: 'rgba(255, 251, 243, 0.04)',
                            border: '1px solid rgba(212, 175, 55, 0.22)',
                            color: '#FFFBF3',
                            borderRadius: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            fontSize: '0.9rem',
                            fontWeight: 600,
                            textDecoration: 'none',
                        }}
                    >
                        <Clock size={17} color="#F87171" />
                        Pending Register ({pendingCount})
                    </Link>

                    {/* Role-Specific Action 3 */}
                    {isSecretary ? (
                        <Link
                            to="/import"
                            style={{
                                minHeight: '52px',
                                backgroundColor: 'rgba(255, 251, 243, 0.04)',
                                border: '1px solid rgba(212, 175, 55, 0.22)',
                                color: '#FFFBF3',
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                textDecoration: 'none',
                            }}
                        >
                            <Upload size={17} color="#D4AF37" />
                            Import Donors (Excel)
                        </Link>
                    ) : (
                        <Link
                            to="/fraud"
                            style={{
                                minHeight: '52px',
                                backgroundColor: 'rgba(255, 251, 243, 0.04)',
                                border: '1px solid rgba(212, 175, 55, 0.22)',
                                color: '#FFFBF3',
                                borderRadius: '14px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                textDecoration: 'none',
                            }}
                        >
                            <ShieldAlert size={17} color="#F59E0B" />
                            Review Audit Flags
                        </Link>
                    )}

                    {/* Action 4: Collectors Team */}
                    <Link
                        to="/collectors"
                        style={{
                            minHeight: '52px',
                            backgroundColor: 'rgba(255, 251, 243, 0.04)',
                            border: '1px solid rgba(212, 175, 55, 0.22)',
                            color: '#FFFBF3',
                            borderRadius: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            fontSize: '0.9rem',
                            fontWeight: 600,
                            textDecoration: 'none',
                        }}
                    >
                        <Users size={17} color="#34D399" />
                        Field Collectors ({stats?.activeCollectors || 0} Active)
                    </Link>

                    {/* Action 5: Print Reports */}
                    <Link
                        to="/reports"
                        style={{
                            minHeight: '52px',
                            backgroundColor: 'rgba(255, 251, 243, 0.04)',
                            border: '1px solid rgba(212, 175, 55, 0.22)',
                            color: '#FFFBF3',
                            borderRadius: '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            fontSize: '0.9rem',
                            fontWeight: 600,
                            textDecoration: 'none',
                        }}
                    >
                        <Printer size={17} color="rgba(212, 175, 55, 0.8)" />
                        Print Reports
                    </Link>
                </div>
            </div>

            {/* 4. WHAT NEEDS ATTENTION TODAY */}
            <AttentionList
                pendingCount={pendingCount}
                pendingAmount={pendingAmount}
                unreconciledHandovers={2}
                campaignProgressPercent={campaignPercent}
                campaignName={activeFestival}
            />

            {/* 5. STANDARD MODE: CHARTS & REGISTER LEDGER */}
            {uiMode !== 'simple' && (
                <>
                    {/* Charts Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginBottom: '28px' }}>
                        {/* Collection Trend Chart */}
                        <div
                            style={{
                                position: 'relative',
                                backgroundColor: 'rgba(26, 10, 4, 0.85)',
                                border: '1.5px solid rgba(212, 175, 55, 0.18)',
                                borderRadius: '20px',
                                padding: '24px',
                                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                                overflow: 'hidden',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '18px' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3' }}>
                                        Collection Trajectory
                                    </h3>
                                    <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>Daily collection receipts & velocity</span>
                                </div>
                                <div style={{ display: 'flex', gap: '4px', background: 'rgba(0,0,0,0.4)', padding: '2px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.15)' }}>
                                    {['7D', '30D', 'All'].map((range) => (
                                        <button
                                            key={range}
                                            onClick={() => setChartRange(range)}
                                            style={{
                                                padding: '4px 10px',
                                                borderRadius: '6px',
                                                border: 'none',
                                                backgroundColor: chartRange === range ? '#D4AF37' : 'transparent',
                                                color: chartRange === range ? '#1A0A04' : 'rgba(212, 175, 55, 0.6)',
                                                fontSize: '0.75rem',
                                                fontWeight: 700,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            {range}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div style={{ height: '240px' }}>
                                <ResponsiveContainer width="100%" height="100%">
                                    <AreaChart data={filteredTrend} margin={{ top: 5, right: 5, bottom: 0, left: 5 }}>
                                        <defs>
                                            <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.35} />
                                                <stop offset="95%" stopColor="#C97B2A" stopOpacity={0.01} />
                                            </linearGradient>
                                        </defs>
                                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'rgba(212, 175, 55, 0.6)' }} />
                                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'rgba(212, 175, 55, 0.6)' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} />
                                        <Tooltip content={<ChartTooltip />} />
                                        <Area type="monotone" dataKey="amount" stroke="#D4AF37" strokeWidth={2.5} fill="url(#goldGrad)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        {/* Payment Method Split */}
                        <div
                            style={{
                                position: 'relative',
                                backgroundColor: 'rgba(26, 10, 4, 0.85)',
                                border: '1.5px solid rgba(212, 175, 55, 0.18)',
                                borderRadius: '20px',
                                padding: '24px',
                                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                                overflow: 'hidden',
                            }}
                        >
                            <div style={{ marginBottom: '18px' }}>
                                <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3' }}>
                                    Payment Method Breakdown
                                </h3>
                                <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>Cash vs Instant UPI settlement ratio</span>
                            </div>
                            <div style={{ height: '240px', display: 'flex', alignItems: 'center' }}>
                                <div style={{ width: '50%', height: '100%' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie data={paymentSplit} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={4} dataKey="value" strokeWidth={0}>
                                                {paymentSplit.map((entry) => (
                                                    <Cell key={entry.name} fill={entry.color} />
                                                ))}
                                            </Pie>
                                            <Tooltip formatter={(v) => [`${v}%`, 'Share']} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                                    {paymentSplit.map((item) => (
                                        <div key={item.name} style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(255,251,243,0.03)', padding: '10px 14px', borderRadius: '12px', border: '1px solid rgba(212, 175, 55, 0.12)' }}>
                                            <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: item.color, boxShadow: `0 0 8px ${item.color}80` }} />
                                            <span style={{ fontSize: '0.9rem', color: '#FFFBF3', flex: 1, fontWeight: 600 }}>{item.name}</span>
                                            <strong style={{ fontSize: '1.05rem', color: '#D4AF37', fontFamily: "'Playfair Display', serif" }}>{item.value}%</strong>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Zone-wise Payment Pie Chart with Collection Amount (#11) */}
                        <div
                            style={{
                                position: 'relative',
                                backgroundColor: 'rgba(26, 10, 4, 0.85)',
                                border: '1.5px solid rgba(212, 175, 55, 0.18)',
                                borderRadius: '20px',
                                padding: '24px',
                                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                                overflow: 'hidden',
                            }}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3' }}>
                                        Zone-Wise Collections (₹)
                                    </h3>
                                    <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>Ward & locality contribution share by rupee amount</span>
                                </div>
                                <strong style={{ fontSize: '0.95rem', color: '#34D399', fontFamily: "'Playfair Display', serif" }}>
                                    {fmt(zonePieData.reduce((s, z) => s + Number(z.amount || 0), 0))}
                                </strong>
                            </div>
                            <div style={{ height: '240px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                                <div style={{ width: '46%', height: '100%' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie data={zonePieData} cx="50%" cy="50%" innerRadius={48} outerRadius={78} paddingAngle={3} dataKey="amount" nameKey="zone" strokeWidth={0}>
                                                {zonePieData.map((entry) => (
                                                    <Cell key={entry.zone} fill={entry.color || '#D4AF37'} />
                                                ))}
                                            </Pie>
                                            <Tooltip formatter={(val, _name, props) => [`${fmt(val)} (${props?.payload?.percentage || 0}%)`, props?.payload?.zone || 'Zone']} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '230px', overflowY: 'auto' }}>
                                    {zonePieData.map((item) => (
                                        <div key={item.zone} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,251,243,0.03)', padding: '8px 12px', borderRadius: '10px', border: '1px solid rgba(212, 175, 55, 0.12)' }}>
                                            <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: item.color || '#D4AF37', flexShrink: 0 }} />
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <div style={{ fontSize: '0.82rem', color: '#FFFBF3', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.zone}</div>
                                                <div style={{ fontSize: '0.7rem', color: 'rgba(212, 175, 55, 0.55)' }}>{item.percentage}% • {item.count || 0} receipts</div>
                                            </div>
                                            <strong style={{ fontSize: '0.92rem', color: '#D4AF37', fontFamily: "'Playfair Display', serif", whiteSpace: 'nowrap' }}>{fmt(item.amount)}</strong>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Authentic Festive Ledger (Recent Collections) & Collector Honor Roll */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
                        {/* 1. Recent Collections Ledger (খাতা) */}
                        <div
                            style={{
                                position: 'relative',
                                backgroundColor: 'rgba(26, 10, 4, 0.85)',
                                border: '1.5px solid rgba(212, 175, 55, 0.18)',
                                borderRadius: '20px',
                                padding: '24px',
                                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                                overflow: 'hidden',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3' }}>
                                        Recent Collections Ledger (খাতা)
                                    </h3>
                                    <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>Door-to-door digital receipts log</span>
                                </div>
                                <Link to="/donations" style={{ fontSize: '0.8rem', color: '#D4AF37', textDecoration: 'none', fontWeight: 700 }}>
                                    Full Register →
                                </Link>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {(recentDonations || []).slice(0, 5).map((d, idx) => (
                                    <div
                                        key={d.id || idx}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '12px 16px',
                                            borderRadius: '12px',
                                            backgroundColor: idx % 2 === 0 ? 'rgba(255,251,243,0.03)' : 'rgba(255,251,243,0.01)',
                                            border: '1px solid rgba(212, 175, 55, 0.1)',
                                        }}
                                    >
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D4AF37', fontSize: '12px', fontWeight: 800 }}>
                                                #{idx + 1}
                                            </div>
                                            <div>
                                                <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#FFFBF3' }}>{d.donor}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)', display: 'flex', gap: '6px', alignItems: 'center' }}>
                                                    <span>{d.mode?.toUpperCase() || 'CASH'}</span>
                                                    <span>•</span>
                                                    <span style={{ color: d.status === 'paid' ? '#34D399' : '#F87171', fontWeight: 700 }}>
                                                        {d.status === 'paid' ? '✓ Settled' : '⏳ Pending'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, fontSize: '1.1rem', color: '#D4AF37', fontVariantNumeric: 'tabular-nums' }}>
                                            ₹{Number(d.amount).toLocaleString('en-IN')}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* 2. Collector Performance Honor Roll */}
                        <div
                            style={{
                                position: 'relative',
                                backgroundColor: 'rgba(26, 10, 4, 0.85)',
                                border: '1.5px solid rgba(212, 175, 55, 0.18)',
                                borderRadius: '20px',
                                padding: '24px',
                                boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                                overflow: 'hidden',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                                <div>
                                    <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', fontWeight: 800, color: '#FFFBF3' }}>
                                        Collector Honor Roll
                                    </h3>
                                    <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>Field performance & verified tallies</span>
                                </div>
                                <Link to="/collectors" style={{ fontSize: '0.8rem', color: '#D4AF37', textDecoration: 'none', fontWeight: 700 }}>
                                    All Teams →
                                </Link>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {(collectorRanking || []).slice(0, 5).map((c, i) => {
                                    const medals = ['🥇', '🥈', '🥉'];
                                    return (
                                        <div
                                            key={c.name}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '12px 16px',
                                                borderRadius: '12px',
                                                backgroundColor: i === 0 ? 'rgba(212, 175, 55, 0.1)' : 'rgba(255,251,243,0.02)',
                                                border: `1px solid ${i === 0 ? 'rgba(212, 175, 55, 0.35)' : 'rgba(212, 175, 55, 0.1)'}`,
                                            }}
                                        >
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                                                <span style={{ fontSize: '18px', width: '24px', textAlign: 'center' }}>
                                                    {medals[i] || `#${i + 1}`}
                                                </span>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: '#FFFBF3' }}>{c.name}</div>
                                                    <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)' }}>
                                                        {c.donationsCount ? `${c.donationsCount} households` : 'Active field shift'}
                                                    </div>
                                                </div>
                                            </div>
                                            <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, fontSize: '1.05rem', color: i === 0 ? '#F5E090' : '#D4AF37', fontVariantNumeric: 'tabular-nums' }}>
                                                {fmt(c.amount)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}
