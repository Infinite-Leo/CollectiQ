import { useState, useEffect, useRef } from 'react';
import {
    FileText,
    Download,
    TrendingUp,
    Users,
    MapPin,
    Printer,
    Table,
    Calendar,
    CheckCircle,
    IndianRupee,
    Wallet,
    Sparkles,
    Upload,
    AlertTriangle,
} from 'lucide-react';
import { useToast } from '../components/ui/Toast';
import { useAppData } from '../context/AppDataContext';
import { formatIndianCurrency } from '../utils/indianNumberFormat';
import { apiFetch } from '../utils/api';

const EXPORT_DATASETS = [
    {
        title: 'Complete Donor Register',
        description: 'All registered households and donors with phone, address, and expected amounts.',
        endpoint: '/api/v1/export/donors',
        filename: 'donors_directory.csv',
        icon: Users,
        color: '#1B5E20',
        bg: '#E8F5E9',
    },
    {
        title: 'Collection Transactions Ledger',
        description: 'Every receipt generated, payment mode, collector, and timestamp.',
        endpoint: '/api/v1/export/collections',
        filename: 'collections_ledger.csv',
        icon: TrendingUp,
        color: '#1565C0',
        bg: '#E3F2FD',
    },
    {
        title: 'Outstanding Dues & Follow-ups',
        description: 'Unpaid and partial accounts needing collector visit follow-up.',
        endpoint: '/api/v1/export/pending',
        filename: 'unpaid_pending_dues.csv',
        icon: MapPin,
        color: '#C62828',
        bg: '#FFEBEE',
    },
    {
        title: 'Cashier Handover Audit Register',
        description: 'Field collector declared cash vs physical cashier vault verification records.',
        endpoint: '/api/v1/export/cash-handover',
        filename: 'cash_handover_audit.csv',
        icon: Wallet,
        color: '#E65100',
        bg: '#FFF3E0',
    },
];

const YOY_METRICS = [
    { metric: 'Total Campaign Collections', y2024: 380000, y2025: 495000, y2026: 620000, growth: '+25.2%' },
    { metric: 'Contributing Households', y2024: 185, y2025: 220, y2026: 265, growth: '+20.4%' },
    { metric: 'Average Contribution per Family', y2024: 2054, y2025: 2250, y2026: 2339, growth: '+3.9%' },
    { metric: 'UPI & Digital Payment Adoption', y2024: 22, y2025: 41, y2026: 68, growth: '+65.8%', unit: '%' },
    { metric: 'Outstanding Dues Remaining', y2024: 45000, y2025: 35000, y2026: 18500, growth: '-47.1% (Improved)' },
];

export default function Reports() {
    const toast = useToast();
    const { isLoadingAppData } = useAppData();
    const [activeTab, setActiveTab] = useState('exports'); // 'exports' | 'yoy' | 'case-study'
    const [caseStudy, setCaseStudy] = useState(null);
    const [modelInfo, setModelInfo] = useState(null);
    const [insights, setInsights] = useState(null);
    const [selectedDay, setSelectedDay] = useState('ASHTAMI');
    const [loadingMl, setLoadingMl] = useState(false);
    const csvRef = useRef(null);

    const loadMlReports = async (day = selectedDay) => {
        setLoadingMl(true);
        try {
            const [csRes, infoRes, insRes] = await Promise.all([
                apiFetch('/api/v1/ml/case-study').catch(() => null),
                apiFetch('/api/v1/ml/model-info').catch(() => null),
                apiFetch(`/api/v1/ml/insights-summary?day=${encodeURIComponent(day)}`).catch(() => null),
            ]);
            if (csRes?.data) setCaseStudy(csRes.data);
            if (infoRes?.model) setModelInfo(infoRes.model);
            if (insRes?.data) setInsights(insRes.data);
        } finally {
            setLoadingMl(false);
        }
    };

    useEffect(() => {
        if (activeTab === 'case-study' && !caseStudy) {
            loadMlReports(selectedDay);
        }
    }, [activeTab]);

    const handleDayChange = async (day) => {
        setSelectedDay(day);
        try {
            const res = await apiFetch(`/api/v1/ml/attendance-forecast?day=${encodeURIComponent(day)}`);
            if (res?.data) {
                setInsights((prev) => (prev ? { ...prev, attendance: res.data } : { attendance: res.data }));
            }
        } catch {}
    };

    const handleCustomCsvUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            try {
                const lines = String(ev.target?.result || '').trim().split(/\r?\n/);
                if (lines.length < 2) return;
                const headers = lines[0].split(',').map((h) => h.trim());
                const rows = lines.slice(1).map((line) => {
                    const cols = line.split(',');
                    const obj = {};
                    headers.forEach((h, i) => { obj[h] = cols[i]?.trim(); });
                    return obj;
                });
                const res = await apiFetch('/api/v1/ml/case-study', {
                    method: 'POST',
                    body: JSON.stringify({ rows }),
                });
                if (res?.data) {
                    setCaseStudy(res.data);
                    toast.success(`Re-benchmarked ${res.data.records_evaluated} rows from ${file.name}`);
                }
            } catch (err) {
                toast.error('Failed to benchmark CSV: ' + err.message);
            }
        };
        reader.readAsText(file);
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <div style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '40px' }}>
            <style>
                {`
                @media print {
                    nav, header, aside, .no-print, button, .app-sidebar {
                        display: none !important;
                    }
                    body {
                        background: #FFFFFF !important;
                        color: #000000 !important;
                    }
                    .print-only {
                        display: block !important;
                    }
                    .printable-sheet {
                        box-shadow: none !important;
                        border: none !important;
                        padding: 0 !important;
                    }
                }
                .print-only {
                    display: none;
                }
                `}
            </style>

            {/* Official Committee Letterhead for Print */}
            <div className="print-only" style={{ marginBottom: '24px', borderBottom: '2px solid #000', paddingBottom: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800 }}>DURGA PUJA SAMITY 2026</h1>
                        <p style={{ margin: '2px 0', fontSize: '0.875rem' }}>Ballygunge & Gariahat Ward Coordination Committee, Kolkata</p>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.8125rem' }}>
                        <div>Date: {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                        <div>Generated by CollectiQ Finance Engine</div>
                    </div>
                </div>
            </div>

            {/* Screen Header */}
            <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#1B5E20', margin: 0 }}>
                        Reports & Year-over-Year Analytics
                    </h1>
                    <p style={{ fontSize: '0.875rem', color: '#616161', marginTop: '4px' }}>
                        Export verified committee registers or compare performance across festival years
                    </p>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        type="button"
                        onClick={handlePrint}
                        style={{
                            padding: '10px 16px',
                            minHeight: '44px',
                            backgroundColor: '#FFFFFF',
                            border: '1px solid #BDBDBD',
                            color: '#212121',
                            fontWeight: 700,
                            fontSize: '0.8125rem',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                        }}
                    >
                        <Printer size={16} />
                        <span>Print Official Report</span>
                    </button>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div
                className="no-print"
                style={{
                    display: 'flex',
                    borderBottom: '2px solid #E0E0E0',
                    backgroundColor: '#FFFFFF',
                    borderRadius: '8px 8px 0 0',
                    marginBottom: '20px',
                    overflowX: 'auto',
                }}
            >
                <button
                    type="button"
                    onClick={() => setActiveTab('exports')}
                    style={{
                        padding: '12px 18px',
                        minHeight: '48px',
                        border: 'none',
                        borderBottom: activeTab === 'exports' ? '4px solid #1B5E20' : '4px solid transparent',
                        backgroundColor: activeTab === 'exports' ? '#F9F9FB' : '#FFFFFF',
                        color: activeTab === 'exports' ? '#1B5E20' : '#616161',
                        fontWeight: 800,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                    }}
                >
                    <Download size={16} />
                    <span>Download Registers (CSV)</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('yoy')}
                    style={{
                        padding: '12px 18px',
                        minHeight: '48px',
                        border: 'none',
                        borderBottom: activeTab === 'yoy' ? '4px solid #1B5E20' : '4px solid transparent',
                        backgroundColor: activeTab === 'yoy' ? '#F9F9FB' : '#FFFFFF',
                        color: activeTab === 'yoy' ? '#1B5E20' : '#616161',
                        fontWeight: 800,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                    }}
                >
                    <Table size={16} />
                    <span>Year-over-Year (YoY) Comparison</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('case-study')}
                    style={{
                        padding: '12px 18px',
                        minHeight: '48px',
                        border: 'none',
                        borderBottom: activeTab === 'case-study' ? '4px solid #1B5E20' : '4px solid transparent',
                        backgroundColor: activeTab === 'case-study' ? '#F9F9FB' : '#FFFFFF',
                        color: activeTab === 'case-study' ? '#1B5E20' : '#616161',
                        fontWeight: 800,
                        fontSize: '0.875rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                    }}
                >
                    <Sparkles size={16} />
                    <span>ML Case Study &amp; Forecasts</span>
                </button>
            </div>

            {/* TAB 1: CSV EXPORT REGISTERS */}
            {activeTab === 'exports' && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                    {EXPORT_DATASETS.map((ds) => {
                        const Icon = ds.icon;
                        return (
                            <div
                                key={ds.title}
                                style={{
                                    backgroundColor: '#FFFFFF',
                                    border: '1px solid #E0E0E0',
                                    borderRadius: '8px',
                                    padding: '20px',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between',
                                    gap: '14px',
                                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                                }}
                            >
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                                        <div style={{ padding: '10px', borderRadius: '6px', backgroundColor: ds.bg, color: ds.color }}>
                                            <Icon size={22} />
                                        </div>
                                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#212121' }}>
                                            {ds.title}
                                        </h3>
                                    </div>
                                    <p style={{ fontSize: '0.8125rem', color: '#616161', margin: 0, lineHeight: 1.5 }}>
                                        {ds.description}
                                    </p>
                                </div>

                                <a
                                    href={ds.endpoint}
                                    download={ds.filename}
                                    target="_blank"
                                    rel="noreferrer"
                                    style={{
                                        minHeight: '44px',
                                        padding: '10px 14px',
                                        backgroundColor: '#1B5E20',
                                        color: '#FFFFFF',
                                        fontWeight: 800,
                                        fontSize: '0.8125rem',
                                        borderRadius: '6px',
                                        textDecoration: 'none',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '6px',
                                    }}
                                >
                                    <Download size={15} />
                                    <span>Download {ds.filename}</span>
                                </a>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* TAB 2: YEAR-OVER-YEAR COMPARISON */}
            {activeTab === 'yoy' && (
                <div
                    className="printable-sheet"
                    style={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E0E0E0',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
                    }}
                >
                    <div style={{ padding: '16px 20px', backgroundColor: '#F9F9FB', borderBottom: '1px solid #E0E0E0' }}>
                        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1B5E20' }}>
                            Festival Year Performance Comparison (2024 – 2026)
                        </h3>
                        <span style={{ fontSize: '0.75rem', color: '#616161' }}>
                            Historical benchmarks demonstrating festival collection trajectory
                        </span>
                    </div>

                    <div className="table-wrapper">
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
                            <thead>
                                <tr style={{ backgroundColor: '#F5F5F5', borderBottom: '2px solid #E0E0E0', textAlign: 'left' }}>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#212121' }}>Key Metric</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#212121', textAlign: 'right' }}>2024 Festival</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#212121', textAlign: 'right' }}>2025 Festival</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#1B5E20', textAlign: 'right' }}>2026 Current</th>
                                    <th style={{ padding: '12px 16px', fontWeight: 800, color: '#2E7D32', textAlign: 'right' }}>Growth Trend</th>
                                </tr>
                            </thead>
                            <tbody>
                                {YOY_METRICS.map((m, idx) => (
                                    <tr key={m.metric} style={{ borderBottom: '1px solid #E0E0E0', backgroundColor: idx % 2 === 0 ? '#FFFFFF' : '#FAFAFA' }}>
                                        <td style={{ padding: '14px 16px', fontWeight: 700, color: '#212121' }}>{m.metric}</td>
                                        <td style={{ padding: '14px 16px', textAlign: 'right', color: '#616161' }}>
                                            {m.unit === '%' ? `${m.y2024}%` : formatIndianCurrency(m.y2024)}
                                        </td>
                                        <td style={{ padding: '14px 16px', textAlign: 'right', color: '#424242' }}>
                                            {m.unit === '%' ? `${m.y2025}%` : formatIndianCurrency(m.y2025)}
                                        </td>
                                        <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 800, color: '#1B5E20', fontSize: '0.9375rem' }}>
                                            {m.unit === '%' ? `${m.y2026}%` : formatIndianCurrency(m.y2026)}
                                        </td>
                                        <td style={{ padding: '14px 16px', textAlign: 'right', fontWeight: 800, color: '#2E7D32' }}>
                                            {m.growth}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Committee Sign-off for Print */}
                    <div className="print-only" style={{ marginTop: '60px', padding: '0 20px', display: 'flex', justifyContent: 'space-between' }}>
                        <div style={{ textAlign: 'center', width: '200px', borderTop: '1px solid #000', paddingTop: '8px' }}>
                            <div style={{ fontWeight: 700 }}>Treasurer / Cashier</div>
                            <div style={{ fontSize: '0.75rem' }}>Signature & Date</div>
                        </div>
                        <div style={{ textAlign: 'center', width: '200px', borderTop: '1px solid #000', paddingTop: '8px' }}>
                            <div style={{ fontWeight: 700 }}>General Secretary</div>
                            <div style={{ fontSize: '0.75rem' }}>Signature & Date</div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: PREVIOUS YEAR ML CASE STUDY, PACE & ATTENDANCE FORECASTS (#4 + ML-6.6 + Churn) */}
            {activeTab === 'case-study' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <input type="file" accept=".csv" ref={csvRef} onChange={handleCustomCsvUpload} style={{ display: 'none' }} />

                    {/* Header & Custom CSV Re-Benchmark */}
                    <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderRadius: '8px', padding: '18px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                            <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#1B5E20' }}>
                                {caseStudy?.case_study_title || 'Previous Year Case Study & Embedded ML Evaluation'}
                            </h3>
                            <span style={{ fontSize: '0.8rem', color: '#616161' }}>
                                Source: {caseStudy?.source || 'ml/donation_historical_dataset.csv'} • {caseStudy?.records_evaluated || 0} records evaluated in Node.js
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => csvRef.current?.click()}
                            style={{ padding: '8px 14px', minHeight: '40px', backgroundColor: '#E8F5E9', color: '#1B5E20', border: '1px solid #A5D6A7', borderRadius: '6px', fontWeight: 700, fontSize: '0.8125rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                        >
                            <Upload size={15} /> Benchmark Custom 2025 CSV
                        </button>
                    </div>

                    {loadingMl && !caseStudy ? (
                        <div style={{ padding: '40px', textAlign: 'center', color: '#616161' }}>Evaluating ML case study and forecasts...</div>
                    ) : (
                        <>
                            {/* Backtest & Model Benchmark KPIs */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderTop: '4px solid #1B5E20', padding: '16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#616161' }}>RANDOM FOREST R² (TRAINING)</span>
                                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1B5E20', marginTop: '4px' }}>
                                        {modelInfo?.metrics?.r2_score ?? 0.9805}
                                    </div>
                                    <span style={{ fontSize: '0.75rem', color: '#2E7D32' }}>MAE: ₹{modelInfo?.metrics?.mae_rupees ?? 125.25}</span>
                                </div>
                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderTop: '4px solid #1565C0', padding: '16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#616161' }}>LIVE BACKTEST R² / MAE</span>
                                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#1565C0', marginTop: '4px' }}>
                                        {caseStudy?.backtest_metrics?.r2_score ?? '—'}
                                    </div>
                                    <span style={{ fontSize: '0.75rem', color: '#616161' }}>MAE: {formatIndianCurrency(caseStudy?.backtest_metrics?.mae_rupees || 0)}</span>
                                </div>
                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderTop: '4px solid #E65100', padding: '16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#616161' }}>PROJECTED FINAL COLLECTION</span>
                                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#E65100', marginTop: '4px' }}>
                                        {formatIndianCurrency(insights?.pace?.projected_final_collection || 0)}
                                    </div>
                                    <span style={{ fontSize: '0.75rem', color: '#616161' }}>
                                        {insights?.pace?.estimated_days_to_target === 0 ? 'Target already achieved' : `Est. ${insights?.pace?.estimated_days_to_target ?? '—'} days to target`}
                                    </span>
                                </div>
                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderTop: '4px solid #2E7D32', padding: '16px', borderRadius: '8px' }}>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#616161' }}>PROJECTED EMERGENCY SURPLUS</span>
                                    <div style={{ fontSize: '1.6rem', fontWeight: 800, color: '#2E7D32', marginTop: '4px' }}>
                                        {formatIndianCurrency(insights?.pace?.projected_emergency_surplus || 0)}
                                    </div>
                                    <span style={{ fontSize: '0.75rem', color: '#616161' }}>
                                        Daily velocity: {formatIndianCurrency(insights?.pace?.weighted_daily_velocity || 0)}/day
                                    </span>
                                </div>
                            </div>

                            {/* Tier-wise Historical Case Study Table */}
                            {caseStudy?.zone_breakdown && (
                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderRadius: '8px', overflow: 'hidden' }}>
                                    <div style={{ padding: '14px 18px', backgroundColor: '#F9F9FB', borderBottom: '1px solid #E0E0E0' }}>
                                        <h4 style={{ margin: 0, fontWeight: 800, color: '#1B5E20' }}>Previous Year Ward-Tier Case Study (2023–2025 Actual vs 2026 Forecast)</h4>
                                    </div>
                                    <div className="table-wrapper">
                                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                                            <thead>
                                                <tr style={{ backgroundColor: '#F5F5F5', borderBottom: '2px solid #E0E0E0', textAlign: 'left' }}>
                                                    <th style={{ padding: '10px 14px' }}>Locality Tier</th>
                                                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Households</th>
                                                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>2024 Total</th>
                                                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>2025 Actual</th>
                                                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>2026 ML Forecast</th>
                                                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>24→25 Growth</th>
                                                    <th style={{ padding: '10px 14px', textAlign: 'right' }}>Backtest MAE</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {caseStudy.zone_breakdown.map((z) => (
                                                    <tr key={z.tier} style={{ borderBottom: '1px solid #E0E0E0' }}>
                                                        <td style={{ padding: '12px 14px', fontWeight: 700 }}>{z.label}</td>
                                                        <td style={{ padding: '12px 14px', textAlign: 'right' }}>{z.households.toLocaleString('en-IN')}</td>
                                                        <td style={{ padding: '12px 14px', textAlign: 'right' }}>{formatIndianCurrency(z.total_2024)}</td>
                                                        <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 700 }}>{formatIndianCurrency(z.total_2025)}</td>
                                                        <td style={{ padding: '12px 14px', textAlign: 'right', fontWeight: 800, color: '#1B5E20' }}>{formatIndianCurrency(z.predicted_2026)}</td>
                                                        <td style={{ padding: '12px 14px', textAlign: 'right', color: '#2E7D32', fontWeight: 700 }}>+{z.yoy_2024_2025_pct}%</td>
                                                        <td style={{ padding: '12px 14px', textAlign: 'right' }}>{formatIndianCurrency(z.mae_rupees)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Event Attendance Forecast (ML-6.6) & Donor Churn Detector */}
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderRadius: '8px', padding: '18px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                        <div>
                                            <h4 style={{ margin: 0, fontWeight: 800, color: '#1B5E20' }}>Event Attendance &amp; Bhog Forecast (ML-6.6)</h4>
                                            <span style={{ fontSize: '0.75rem', color: '#616161' }}>Multiple Linear Regression turnout estimate</span>
                                        </div>
                                        <select value={selectedDay} onChange={(e) => handleDayChange(e.target.value)} style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #BDBDBD', fontWeight: 700, fontSize: '0.8rem' }}>
                                            {['SHASHTHI', 'SAPTAMI', 'ASHTAMI', 'NAVAMI', 'DASHAMI'].map((d) => (
                                                <option key={d} value={d}>{d}</option>
                                            ))}
                                        </select>
                                    </div>
                                    {insights?.attendance && (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                                                <div style={{ padding: '10px', backgroundColor: '#E8F5E9', borderRadius: '6px' }}>
                                                    <div style={{ fontSize: '0.7rem', color: '#1B5E20', fontWeight: 700 }}>EST. FOOTFALL</div>
                                                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B5E20' }}>{insights.attendance.predicted_attendance.toLocaleString('en-IN')}</div>
                                                </div>
                                                <div style={{ padding: '10px', backgroundColor: '#FFF3E0', borderRadius: '6px' }}>
                                                    <div style={{ fontSize: '0.7rem', color: '#E65100', fontWeight: 700 }}>BHOG PLATES</div>
                                                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#E65100' }}>{insights.attendance.bhog_plates_recommended.toLocaleString('en-IN')}</div>
                                                </div>
                                                <div style={{ padding: '10px', backgroundColor: '#E3F2FD', borderRadius: '6px' }}>
                                                    <div style={{ fontSize: '0.7rem', color: '#1565C0', fontWeight: 700 }}>VIP PASS DEMAND</div>
                                                    <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1565C0' }}>{insights.attendance.vip_pass_demand_estimate.toLocaleString('en-IN')}</div>
                                                </div>
                                            </div>
                                            <div style={{ fontSize: '0.78rem', color: '#616161' }}>
                                                Confidence Range: <strong>{insights.attendance.confidence_interval?.label}</strong> visitors
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0', borderRadius: '8px', padding: '18px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                                        <div>
                                            <h4 style={{ margin: 0, fontWeight: 800, color: '#C62828', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                                <AlertTriangle size={16} /> Lapsed VIP &amp; Donor Churn Risk
                                            </h4>
                                            <span style={{ fontSize: '0.75rem', color: '#616161' }}>Prior-year patrons yet to contribute in 2026</span>
                                        </div>
                                        <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#C62828' }}>
                                            At Risk: {formatIndianCurrency(insights?.churn?.at_risk_revenue || 0)}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                                        {(insights?.churn?.donors || []).slice(0, 5).map((d) => (
                                            <div key={d.id || d.donor_name} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', backgroundColor: '#FAFAFA', borderRadius: '6px', border: '1px solid #E0E0E0', fontSize: '0.8rem' }}>
                                                <div>
                                                    <strong style={{ color: '#212121' }}>{d.donor_name}</strong>
                                                    <span style={{ marginLeft: '6px', fontSize: '0.68rem', fontWeight: 800, padding: '2px 6px', borderRadius: '4px', backgroundColor: d.risk_level === 'LAPSED_VIP' ? '#FFEBEE' : '#FFF3E0', color: d.risk_level === 'LAPSED_VIP' ? '#C62828' : '#E65100' }}>
                                                        {d.risk_level.replace('_', ' ')}
                                                    </span>
                                                    <div style={{ fontSize: '0.72rem', color: '#616161' }}>{d.zone} • {d.recommendation}</div>
                                                </div>
                                                <strong style={{ color: '#1B5E20' }}>{formatIndianCurrency(d.prior_year_amount)}</strong>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
