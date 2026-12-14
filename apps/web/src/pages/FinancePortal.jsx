import { useState, useEffect } from 'react';
import {
    IndianRupee,
    CheckCircle,
    AlertTriangle,
    ShieldCheck,
    Clock,
    RefreshCw,
    FileSpreadsheet,
    Check,
    X,
    MessageSquare,
    Printer,
    Download,
    PieChart,
    Receipt,
    Wallet,
    TrendingDown,
    Calculator,
    ChevronDown,
    ChevronUp,
    Sparkles,
    Search,
    CreditCard,
    ArrowUpRight,
} from 'lucide-react';
import { apiFetch } from '../utils/api';
import { formatIndianCurrency, formatIndianCompact } from '../utils/indianNumberFormat';
import ReminderTrigger from '../components/ReminderTrigger';
import { useI18n } from '../context/I18nContext';

// Sample unpaid ledger records for WhatsApp reminder integration
const SAMPLE_UNPAID_ACCOUNTS = [
    {
        id: 'acc-1',
        donor_name: 'Dr. Subir Karmakar',
        phone: '+91 98305 67890',
        promised_amount: 7500,
        collected_amount: 0,
        pending_amount: 7500,
        zone: 'Ballygunge',
        status: 'PENDING',
        last_reminder: '2 days ago',
    },
    {
        id: 'acc-2',
        donor_name: 'Debjani Mukherjee',
        phone: '+91 98312 98765',
        promised_amount: 5000,
        collected_amount: 0,
        pending_amount: 5000,
        zone: 'Salt Lake Sector V',
        status: 'PENDING',
        last_reminder: 'Never',
    },
    {
        id: 'acc-3',
        donor_name: 'Pratik Sengupta',
        phone: '+91 91234 56789',
        promised_amount: 4000,
        collected_amount: 1000,
        pending_amount: 3000,
        zone: 'Bangur Avenue',
        status: 'PARTIAL',
        last_reminder: 'Yesterday',
    },
    {
        id: 'acc-4',
        donor_name: 'Suman Roychowdhury',
        phone: '+91 94330 11223',
        promised_amount: 2500,
        collected_amount: 0,
        pending_amount: 2500,
        zone: 'Behala',
        status: 'PENDING',
        last_reminder: '3 days ago',
    }
];

export default function FinancePortal() {
    const { lang, activeFestival } = useI18n();
    const [handovers, setHandovers] = useState([]);
    const [collections, setCollections] = useState([]);
    const [unpaidAccounts, setUnpaidAccounts] = useState(SAMPLE_UNPAID_ACCOUNTS);
    const [loading, setLoading] = useState(true);
    const [reconcilingId, setReconcilingId] = useState(null);

    // Cashier inputs per row: { [handoverId]: { countedVal: '', logAnomaly: true, clearExpense: false, reason: '' } }
    const [cashierInputs, setCashierInputs] = useState({});
    const [activeTab, setActiveTab] = useState('collections'); // 'collections' | 'handovers' | 'budgets' | 'expenses' | 'unpaid' | 'anomalies'
    const [collectionFilter, setCollectionFilter] = useState('ALL'); // 'ALL' | 'CASH' | 'UPI' | 'BANK_TRANSFER'
    const [collectionSearch, setCollectionSearch] = useState('');
    const [anomalies, setAnomalies] = useState([]);
    const [budgets, setBudgets] = useState([]);
    const [expenses, setExpenses] = useState([]);
    const [emergencyData, setEmergencyData] = useState({ balance: 50000, available_excess_to_reserve: 0, excess_over_target: 0, excess_over_budget: 0, ledger: [] });
    const [waRules, setWaRules] = useState([]);
    const [waLogs, setWaLogs] = useState([]);
    const [waScheduler, setWaScheduler] = useState(null);
    const [runningWaSweep, setRunningWaSweep] = useState(false);
    const [feedbackMessage, setFeedbackMessage] = useState(null);

    // Denomination Tally Counter State (Authentic physical counting tool)
    const [showTallyWidget, setShowTallyWidget] = useState(false);
    const [denominations, setDenominations] = useState({
        500: '',
        200: '',
        100: '',
        50: '',
        20: '',
        10: '',
    });

    const tallyTotal = Object.entries(denominations).reduce((sum, [denom, count]) => {
        return sum + Number(denom) * (parseInt(count, 10) || 0);
    }, 0);

    const handleDenomChange = (denom, val) => {
        setDenominations((prev) => ({
            ...prev,
            [denom]: val,
        }));
    };

    const clearTally = () => {
        setDenominations({ 500: '', 200: '', 100: '', 50: '', 20: '', 10: '' });
    };

    // Expense entry form state (#9 advance + / - adjustments)
    const [expCategory, setExpCategory] = useState('Pandal Construction & Bamboo Decor');
    const [expTotalAgreed, setExpTotalAgreed] = useState('');
    const [expAmount, setExpAmount] = useState('');
    const [expAdjustment, setExpAdjustment] = useState('');
    const [expIsAdvance, setExpIsAdvance] = useState(false);
    const [expPaidTo, setExpPaidTo] = useState('');
    const [expMode, setExpMode] = useState('CASH');
    const [expVoucher, setExpVoucher] = useState('');
    const [expNotes, setExpNotes] = useState('');
    const [submittingExpense, setSubmittingExpense] = useState(false);

    // Inline (+/-) adjustment state for an existing expense voucher
    const [adjustTarget, setAdjustTarget] = useState(null);
    const [adjustSign, setAdjustSign] = useState('+');
    const [adjustAmount, setAdjustAmount] = useState('');
    const [adjustType, setAdjustType] = useState('ADDITION');
    const [adjustNotes, setAdjustNotes] = useState('');

    // Emergency fund action state (#10)
    const [emfType, setEmfType] = useState('EXCESS_ALLOCATION');
    const [emfAmount, setEmfAmount] = useState('');
    const [emfReason, setEmfReason] = useState('');
    const [submittingEmf, setSubmittingEmf] = useState(false);

    // Fetch handovers, collections, unpaid pledges, budgets, expenses, emergency fund & anomalies
    const loadData = () => {
        setLoading(true);
        Promise.all([
            apiFetch('/api/v1/finance/handovers').catch(() => ({ data: [] })),
            apiFetch('/api/v1/finance/collections').catch(() => ({ data: [] })),
            apiFetch('/api/v1/finance/unpaid-pledges').catch(() => ({ data: [] })),
            apiFetch('/api/v1/finance/budgets').catch(() => ({ data: [] })),
            apiFetch('/api/v1/finance/expenses').catch(() => ({ data: [] })),
            apiFetch('/api/v1/finance/anomalies').catch(() => ({ data: [] })),
            apiFetch('/api/v1/finance/emergency-fund').catch(() => ({ data: null })),
            apiFetch('/api/v1/whatsapp/rules').catch(() => ({ data: [] })),
            apiFetch('/api/v1/whatsapp/logs').catch(() => ({ data: [] })),
            apiFetch('/api/v1/whatsapp/scheduler-status').catch(() => ({ data: null })),
        ])
            .then(async ([handoverRes, collectionRes, unpaidRes, budgetRes, expenseRes, anomalyRes, emfRes, waRulesRes, waLogsRes, waSchedRes]) => {
                if (handoverRes?.data) setHandovers(handoverRes.data);
                if (collectionRes?.data) setCollections(collectionRes.data);
                if (unpaidRes?.data && unpaidRes.data.length > 0) {
                    try {
                        const scored = await apiFetch('/api/v1/ml/recovery-score', {
                            method: 'POST',
                            body: JSON.stringify({ pledges: unpaidRes.data }),
                        });
                        setUnpaidAccounts(scored?.data || unpaidRes.data);
                    } catch {
                        setUnpaidAccounts(unpaidRes.data);
                    }
                } else if (unpaidRes?.data) {
                    setUnpaidAccounts([]);
                }
                if (budgetRes?.data) setBudgets(budgetRes.data);
                if (expenseRes?.data) setExpenses(expenseRes.data);
                if (anomalyRes?.data) setAnomalies(anomalyRes.data);
                if (emfRes?.data) setEmergencyData(emfRes.data);
                if (waRulesRes?.data) setWaRules(waRulesRes.data);
                if (waLogsRes?.data) setWaLogs(waLogsRes.data);
                if (waSchedRes?.data) setWaScheduler(waSchedRes.data);
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleCountedChange = (id, val) => {
        setCashierInputs((prev) => ({
            ...prev,
            [id]: {
                ...prev[id],
                countedVal: val,
                logAnomaly: prev[id]?.logAnomaly ?? true,
                clearExpense: prev[id]?.clearExpense ?? false,
                reason: prev[id]?.reason ?? '',
            },
        }));
    };

    const handleCheckboxToggle = (id, field) => {
        setCashierInputs((prev) => {
            const current = prev[id] || {};
            if (field === 'logAnomaly') {
                return {
                    ...prev,
                    [id]: {
                        ...current,
                        logAnomaly: true,
                        clearExpense: false,
                    },
                };
            }
            if (field === 'clearExpense') {
                return {
                    ...prev,
                    [id]: {
                        ...current,
                        clearExpense: true,
                        logAnomaly: false,
                    },
                };
            }
            return prev;
        });
    };

    const handleReconcile = async (handover, actionType = 'RECONCILE') => {
        const rowInput = cashierInputs[handover.id] || {};
        const verifiedAmount = parseFloat(rowInput.countedVal);

        if (isNaN(verifiedAmount) || verifiedAmount < 0) {
            alert('Please enter a valid numeric Counted Cash Value for this collector.');
            return;
        }

        setReconcilingId(handover.id);
        try {
            const discrepancyAction = rowInput.clearExpense ? 'CLEAR_ANOMALY_EXPENSE' : 'LOG_ANOMALY';

            await apiFetch('/api/v1/finance/reconcile-handover', {
                method: 'POST',
                body: JSON.stringify({
                    handover_id: handover.id,
                    amount_verified: verifiedAmount,
                    action: actionType,
                    discrepancy_action: discrepancyAction,
                    discrepancy_reason: rowInput.reason || (rowInput.clearExpense ? 'Out-of-pocket campaign cost verified by collector' : 'Cash discrepancy noted'),
                }),
            });

            // Update local handover list
            setHandovers((prev) =>
                prev.map((h) =>
                    h.id === handover.id
                        ? {
                            ...h,
                            amount_verified: verifiedAmount,
                            handover_status: actionType === 'DISPUTE' ? 'DISPUTED' : 'RECONCILED',
                            discrepancy_detected: verifiedAmount !== Number(h.amount_declared),
                            reconciled_at: new Date().toISOString(),
                        }
                        : h
                )
            );

            setFeedbackMessage(
                `✓ Handover for ${handover.collector_name} reconciled: Counted ${formatIndianCurrency(verifiedAmount)} against Declared ${formatIndianCurrency(handover.amount_declared)}.`
            );
            setTimeout(() => setFeedbackMessage(null), 6000);
            loadData();
        } catch (err) {
            alert('Reconciliation error: ' + err.message);
        } finally {
            setReconcilingId(null);
        }
    };

    const handleAddExpense = async (e) => {
        e.preventDefault();
        if (expAmount === '' || Number(expAmount) < 0 || !expPaidTo) {
            alert('Please enter valid paid amount and recipient.');
            return;
        }

        setSubmittingExpense(true);
        try {
            const res = await apiFetch('/api/v1/finance/expenses', {
                method: 'POST',
                body: JSON.stringify({
                    category: expCategory,
                    amount: Number(expAmount),
                    total_agreed: expTotalAgreed ? Number(expTotalAgreed) : Number(expAmount),
                    adjustment_amount: expAdjustment ? Number(expAdjustment) : 0,
                    is_advance: expIsAdvance,
                    paid_to: expPaidTo,
                    voucher_no: expVoucher || undefined,
                    payment_mode: expMode,
                    notes: expNotes,
                }),
            });

            setFeedbackMessage(`✓ ${res?.message || `Expense voucher of ${formatIndianCurrency(expAmount)} recorded under ${expCategory}.`}`);
            setTimeout(() => setFeedbackMessage(null), 6000);
            setExpAmount('');
            setExpTotalAgreed('');
            setExpAdjustment('');
            setExpIsAdvance(false);
            setExpPaidTo('');
            setExpVoucher('');
            setExpNotes('');
            loadData();
        } catch (err) {
            alert('Failed to log expense: ' + err.message);
        } finally {
            setSubmittingExpense(false);
        }
    };

    const handleApplyExpenseAdjust = async (e) => {
        e.preventDefault();
        if (!adjustTarget || !adjustAmount || Number(adjustAmount) <= 0) return;
        const signed = adjustSign === '-' ? -Math.abs(Number(adjustAmount)) : Math.abs(Number(adjustAmount));
        try {
            const res = await apiFetch(`/api/v1/finance/expenses/${adjustTarget.id}/adjust`, {
                method: 'POST',
                body: JSON.stringify({
                    signed_amount: signed,
                    adjustment_type: adjustType,
                    payment_mode: adjustTarget.payment_mode || 'CASH',
                    notes: adjustNotes,
                }),
            });
            setFeedbackMessage(`✓ ${res?.message || 'Voucher adjustment applied.'}`);
            setTimeout(() => setFeedbackMessage(null), 6000);
            setAdjustTarget(null);
            setAdjustAmount('');
            setAdjustNotes('');
            loadData();
        } catch (err) {
            alert('Adjustment failed: ' + err.message);
        }
    };

    const handleEmergencyFundSubmit = async (e) => {
        e.preventDefault();
        if (!emfAmount || Number(emfAmount) <= 0) return;
        setSubmittingEmf(true);
        try {
            const res = await apiFetch('/api/v1/finance/emergency-fund', {
                method: 'POST',
                body: JSON.stringify({
                    entry_type: emfType,
                    amount: Number(emfAmount),
                    reason: emfReason || (emfType === 'EMERGENCY_DRAWDOWN' ? 'Emergency operational expense' : 'Excess surplus moved to Emergency Reserve'),
                }),
            });
            setFeedbackMessage(`✓ ${res?.message || 'Emergency Reserve updated.'}`);
            setTimeout(() => setFeedbackMessage(null), 6000);
            setEmfAmount('');
            setEmfReason('');
            loadData();
        } catch (err) {
            alert('Emergency fund action failed: ' + err.message);
        } finally {
            setSubmittingEmf(false);
        }
    };

    const handleToggleWaRule = async (rule) => {
        const nextEnabled = !rule.is_enabled;
        setWaRules((prev) => prev.map((r) => (r.id === rule.id ? { ...r, is_enabled: nextEnabled } : r)));
        try {
            await apiFetch(`/api/v1/whatsapp/rules/${rule.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ is_enabled: nextEnabled }),
            });
        } catch (err) {
            console.warn('WA rule toggle error:', err?.message);
        }
    };

    const handleRunWaAutomation = async () => {
        setRunningWaSweep(true);
        try {
            const res = await apiFetch('/api/v1/whatsapp/run-automation', {
                method: 'POST',
                body: JSON.stringify({ event_name: activeFestival || 'Durga Puja 2026', lang }),
            });
            setFeedbackMessage(`✓ ${res?.message || 'WhatsApp automation sweep completed.'}`);
            setTimeout(() => setFeedbackMessage(null), 6000);
            loadData();
        } catch (err) {
            alert('WhatsApp automation failed: ' + err.message);
        } finally {
            setRunningWaSweep(false);
        }
    };

    const handleMarkPledgePaid = async (acc) => {
        try {
            await apiFetch('/api/v1/whatsapp/settle-pledge', {
                method: 'POST',
                body: JSON.stringify({ donor_name: acc.donor_name, phone: acc.phone }),
            });
            setUnpaidAccounts((prev) => prev.filter((p) => p.id !== acc.id));
            setFeedbackMessage(`✓ Marked ${acc.donor_name} as paid — future automated WhatsApp reminders stopped.`);
            setTimeout(() => setFeedbackMessage(null), 5000);
        } catch (err) {
            alert('Failed to settle pledge: ' + err.message);
        }
    };

    // Calculate aggregate metrics
    const totalDeclaredUnreconciled = handovers
        .filter((h) => h.handover_status === 'SUBMITTED')
        .reduce((sum, h) => sum + Number(h.amount_declared || 0), 0);

    const totalReconciledCash = handovers
        .filter((h) => h.handover_status === 'RECONCILED')
        .reduce((sum, h) => sum + Number(h.amount_verified || h.amount_declared || 0), 0);

    const totalDirectUpi = collections
        .filter((c) => c.payment_mode === 'UPI' && c.payment_status !== 'PENDING')
        .reduce((sum, c) => sum + Number(c.amount || 0), 0);

    const totalBankDirect = collections
        .filter((c) => (c.payment_mode === 'BANK_TRANSFER' || c.payment_mode === 'CHEQUE') && c.payment_status !== 'PENDING')
        .reduce((sum, c) => sum + Number(c.amount || 0), 0);

    const totalTreasuryInflow = totalReconciledCash + totalDirectUpi + totalBankDirect;
    const totalBudget = budgets.reduce((sum, b) => sum + Number(b.allocated_amount || 0), 0);
    const totalSpent = budgets.reduce((sum, b) => sum + Number(b.spent_amount || 0), 0);
    const netVaultBalance = totalTreasuryInflow - totalSpent;
    const netDiscrepancy = handovers
        .filter((h) => h.handover_status === 'RECONCILED' && h.amount_verified !== null)
        .reduce((sum, h) => sum + (Number(h.amount_verified) - Number(h.amount_declared)), 0);

    const filteredCollections = collections.filter((c) => {
        const matchesFilter =
            collectionFilter === 'ALL' ||
            (collectionFilter === 'CASH' && c.payment_mode === 'CASH') ||
            (collectionFilter === 'UPI' && c.payment_mode === 'UPI') ||
            (collectionFilter === 'BANK_TRANSFER' && (c.payment_mode === 'BANK_TRANSFER' || c.payment_mode === 'CHEQUE'));

        const q = collectionSearch.toLowerCase().trim();
        const matchesSearch =
            !q ||
            (c.donor_name && c.donor_name.toLowerCase().includes(q)) ||
            (c.receipt_number && c.receipt_number.toLowerCase().includes(q)) ||
            (c.collector_name && c.collector_name.toLowerCase().includes(q)) ||
            (c.phone && c.phone.includes(q)) ||
            (c.notes && c.notes.toLowerCase().includes(q));

        return matchesFilter && matchesSearch;
    });

    return (
        <div style={{ maxWidth: '1240px', margin: '0 auto', paddingBottom: '48px', fontFamily: "'Sora', sans-serif" }}>
            {/* 1. Page Header with Cashier Persona */}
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
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '16px',
                    overflow: 'hidden',
                }}
            >
                {/* Gold hairline highlight */}
                <div style={{ position: 'absolute', top: 0, left: '10%', right: '10%', height: '2px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />

                <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                        <span style={{ fontSize: '20px' }}>💰</span>
                        <span
                            style={{
                                backgroundColor: 'rgba(201, 123, 42, 0.15)',
                                border: '1px solid rgba(201, 123, 42, 0.35)',
                                color: '#E8963A',
                                padding: '3px 12px',
                                borderRadius: '12px',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                letterSpacing: '0.06em',
                                textTransform: 'uppercase',
                            }}
                        >
                            Treasury & Cashier Desk (ক্যাশিয়ার খাতা)
                        </span>
                        <span style={{ fontSize: '0.75rem', backgroundColor: 'rgba(45, 138, 88, 0.15)', color: '#34D399', border: '1px solid rgba(45, 138, 88, 0.3)', padding: '3px 10px', borderRadius: '12px', fontWeight: 700 }}>
                            Physical Vault Reconciliation
                        </span>
                    </div>
                    <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 800, color: '#FFFBF3', margin: '4px 0 0', letterSpacing: '-0.02em', lineHeight: 1.15 }}>
                        Cashier Ledger & Treasury Vault
                    </h1>
                </div>

                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                        type="button"
                        onClick={() => setShowTallyWidget(!showTallyWidget)}
                        style={{
                            padding: '10px 16px',
                            backgroundColor: showTallyWidget ? 'rgba(212, 175, 55, 0.25)' : 'rgba(255, 251, 243, 0.05)',
                            border: '1px solid rgba(212, 175, 55, 0.3)',
                            color: '#F5E090',
                            fontWeight: 700,
                            fontSize: '0.825rem',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Calculator size={15} />
                        <span>Denomination Counter</span>
                        {showTallyWidget ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>

                    <a
                        href="/api/v1/export/cash-handover"
                        target="_blank"
                        rel="noreferrer"
                        style={{
                            padding: '10px 16px',
                            backgroundColor: 'rgba(255, 251, 243, 0.05)',
                            border: '1px solid rgba(212, 175, 55, 0.25)',
                            color: '#FFFBF3',
                            fontWeight: 700,
                            fontSize: '0.825rem',
                            borderRadius: '12px',
                            textDecoration: 'none',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Download size={15} color="#D4AF37" />
                        <span>Export CSV</span>
                    </a>

                    <button
                        type="button"
                        onClick={() => window.print()}
                        style={{
                            padding: '10px 16px',
                            backgroundColor: 'rgba(255, 251, 243, 0.05)',
                            border: '1px solid rgba(212, 175, 55, 0.25)',
                            color: '#FFFBF3',
                            fontWeight: 700,
                            fontSize: '0.825rem',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            transition: 'all 0.2s',
                        }}
                    >
                        <Printer size={15} color="#D4AF37" />
                        <span>Print Ledger</span>
                    </button>

                    <button
                        type="button"
                        onClick={loadData}
                        disabled={loading}
                        style={{
                            padding: '10px 16px',
                            background: 'linear-gradient(135deg, #C97B2A, #E8963A)',
                            border: 'none',
                            color: '#FFFFFF',
                            fontWeight: 700,
                            fontSize: '0.825rem',
                            borderRadius: '12px',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            boxShadow: '0 4px 16px rgba(201,123,42,0.4)',
                        }}
                    >
                        <RefreshCw size={15} className={loading ? 'spin' : ''} />
                        <span>Refresh</span>
                    </button>
                </div>
            </div>

            {/* Success Feedback Alert */}
            {feedbackMessage && (
                <div
                    style={{
                        background: 'linear-gradient(135deg, rgba(30, 92, 58, 0.2) 0%, rgba(26, 10, 4, 0.8) 100%)',
                        color: '#34D399',
                        border: '1.5px solid rgba(45, 138, 88, 0.4)',
                        borderRadius: '14px',
                        padding: '14px 20px',
                        marginBottom: '20px',
                        fontWeight: 700,
                        fontSize: '0.875rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                    }}
                >
                    <CheckCircle size={18} color="#34D399" />
                    <span>{feedbackMessage}</span>
                </div>
            )}

            {/* Interactive Physical Denomination Tally Counter (Authentic Cash Counter Tool) */}
            {showTallyWidget && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.95)',
                        border: '1.5px solid rgba(212, 175, 55, 0.35)',
                        borderRadius: '20px',
                        padding: '24px 28px',
                        marginBottom: '28px',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.55)',
                        overflow: 'hidden',
                    }}
                >
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #D4AF37, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Calculator size={18} color="#D4AF37" />
                                <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.2rem', fontWeight: 800, color: '#FFFBF3' }}>
                                    Physical Note Denomination Counter (নোট গণনা)
                                </h3>
                            </div>
                            <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.6)' }}>
                                Enter note counts from the physical envelope to calculate the exact counted cash value
                            </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            <div style={{ textAlign: 'right' }}>
                                <span style={{ fontSize: '0.7rem', color: 'rgba(212,175,55,0.6)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Total Counted</span>
                                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.6rem', fontWeight: 800, color: '#34D399', fontVariantNumeric: 'tabular-nums' }}>
                                    {formatIndianCurrency(tallyTotal)}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={clearTally}
                                style={{
                                    padding: '6px 12px',
                                    borderRadius: '8px',
                                    backgroundColor: 'rgba(255,255,255,0.06)',
                                    border: '1px solid rgba(255,255,255,0.15)',
                                    color: 'rgba(212,175,55,0.7)',
                                    fontSize: '0.75rem',
                                    cursor: 'pointer',
                                    fontWeight: 600,
                                }}
                            >
                                Reset Notes
                            </button>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px' }}>
                        {[500, 200, 100, 50, 20, 10].map((denom) => {
                            const count = parseInt(denominations[denom], 10) || 0;
                            const subtotal = count * denom;
                            return (
                                <div
                                    key={denom}
                                    style={{
                                        backgroundColor: 'rgba(255, 251, 243, 0.03)',
                                        border: '1px solid rgba(212, 175, 55, 0.15)',
                                        borderRadius: '12px',
                                        padding: '12px',
                                        textAlign: 'center',
                                    }}
                                >
                                    <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#D4AF37', marginBottom: '6px' }}>
                                        ₹{denom}
                                    </div>
                                    <input
                                        type="number"
                                        min="0"
                                        placeholder="0 pcs"
                                        value={denominations[denom]}
                                        onChange={(e) => handleDenomChange(denom, e.target.value)}
                                        style={{
                                            width: '100%',
                                            padding: '8px',
                                            textAlign: 'center',
                                            fontSize: '0.95rem',
                                            fontWeight: 700,
                                            borderRadius: '8px',
                                            border: '1px solid rgba(212, 175, 55, 0.25)',
                                            backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                            color: '#FFFBF3',
                                            outline: 'none',
                                        }}
                                    />
                                    <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.5)', marginTop: '4px', fontVariantNumeric: 'tabular-nums' }}>
                                        = {formatIndianCurrency(subtotal)}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* 2. Cashier Balance Cards — Numbers First (Tactile Treasury Vault Cards) */}
            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
                    gap: '20px',
                    marginBottom: '28px',
                }}
            >
                {/* 1. Treasury Inflow Balance */}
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            Treasury Vault Inflow
                        </span>
                        <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: 'rgba(212, 175, 55, 0.15)', border: '1px solid rgba(212, 175, 55, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D4AF37' }}>
                            <IndianRupee size={17} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.3rem', fontWeight: 800, color: '#D4AF37', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCurrency(totalTreasuryInflow)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'rgba(212, 175, 55, 0.65)', fontWeight: 600 }}>
                        ₹{formatIndianCompact(totalReconciledCash)} Cash + ₹{formatIndianCompact(totalDirectUpi + totalBankDirect)} Digital
                    </div>
                </div>

                {/* 2. Awaiting Cashier Count */}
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
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #C97B2A, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            Awaiting Cashier Count
                        </span>
                        <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: 'rgba(201, 123, 42, 0.15)', border: '1px solid rgba(201, 123, 42, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E8963A' }}>
                            <Wallet size={17} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.3rem', fontWeight: 800, color: '#E8963A', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCurrency(totalDeclaredUnreconciled)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'rgba(212, 175, 55, 0.55)', fontWeight: 600 }}>
                        ● {handovers.filter((h) => h.handover_status === 'SUBMITTED').length} collector batches submitted
                    </div>
                </div>

                {/* 3. Reconciled & Counted Cash */}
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            Physically Reconciled Cash
                        </span>
                        <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: 'rgba(45, 138, 88, 0.15)', border: '1px solid rgba(45, 138, 88, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#34D399' }}>
                            <ShieldCheck size={18} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.3rem', fontWeight: 800, color: '#34D399', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCurrency(totalReconciledCash)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#34D399', fontWeight: 700 }}>
                        ✓ Physically verified & secure in vault
                    </div>
                </div>

                {/* 4. Direct UPI & Bank Credits */}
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
                    <div style={{ position: 'absolute', top: 0, left: '20%', right: '20%', height: '2px', background: 'linear-gradient(90deg, transparent, #38BDF8, transparent)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                            Direct Digital Credits
                        </span>
                        <div style={{ width: '34px', height: '34px', borderRadius: '10px', backgroundColor: 'rgba(56, 189, 248, 0.15)', border: '1px solid rgba(56, 189, 248, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38BDF8' }}>
                            <CreditCard size={17} />
                        </div>
                    </div>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '2.3rem', fontWeight: 800, color: '#38BDF8', letterSpacing: '-0.02em', marginBottom: '6px', fontVariantNumeric: 'tabular-nums' }}>
                        {formatIndianCurrency(totalDirectUpi + totalBankDirect)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'rgba(56, 189, 248, 0.9)', fontWeight: 600 }}>
                        ✓ {collections.filter((c) => c.payment_mode === 'UPI' || c.payment_mode === 'BANK_TRANSFER').length} UPI & bank receipts credited
                    </div>
                </div>
            </div>

            {/* 3. Navigation Tabs with Refined Gold Aesthetics */}
            <div
                style={{
                    display: 'flex',
                    background: 'rgba(26, 10, 4, 0.85)',
                    border: '1.5px solid rgba(212, 175, 55, 0.18)',
                    borderRadius: '20px 20px 0 0',
                    borderBottom: 'none',
                    padding: '8px 12px 0',
                    overflowX: 'auto',
                    gap: '6px',
                }}
            >
                {[
                    { id: 'collections', label: 'Collections Register', icon: Receipt, count: collections.length },
                    { id: 'handovers', label: 'Cash Handover Desk', icon: FileSpreadsheet, count: handovers.length },
                    { id: 'budgets', label: 'Fund Allocations', icon: PieChart, count: budgets.length },
                    { id: 'expenses', label: 'Expense Vouchers', icon: Receipt, count: expenses.length },
                    { id: 'unpaid', label: 'Unpaid Pledges', icon: MessageSquare, count: unpaidAccounts.length },
                    { id: 'anomalies', label: 'Discrepancy Review', icon: AlertTriangle, count: anomalies.length },
                ].map((t) => {
                    const Icon = t.icon;
                    const isActive = activeTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            style={{
                                padding: '12px 18px',
                                minHeight: '48px',
                                border: 'none',
                                borderBottom: isActive ? '3px solid #D4AF37' : '3px solid transparent',
                                backgroundColor: isActive ? 'rgba(212, 175, 55, 0.12)' : 'transparent',
                                color: isActive ? '#FFFBF3' : 'rgba(212, 175, 55, 0.6)',
                                fontWeight: 700,
                                fontSize: '0.85rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                whiteSpace: 'nowrap',
                                borderRadius: '12px 12px 0 0',
                                transition: 'all 0.2s',
                            }}
                        >
                            <Icon size={16} color={isActive ? '#D4AF37' : 'rgba(212, 175, 55, 0.6)'} />
                            <span>{t.label}</span>
                            {t.count !== undefined && (
                                <span style={{
                                    backgroundColor: isActive ? '#D4AF37' : 'rgba(255, 255, 255, 0.08)',
                                    color: isActive ? '#1A0A04' : 'rgba(212, 175, 55, 0.7)',
                                    fontSize: '0.7rem',
                                    fontWeight: 800,
                                    padding: '2px 8px',
                                    borderRadius: '10px',
                                }}>
                                    {t.count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* TAB: COLLECTIONS & RECEIPTS REGISTER */}
            {activeTab === 'collections' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    {/* Header bar with filters and search */}
                    <div
                        style={{
                            padding: '18px 24px',
                            backgroundColor: 'rgba(255, 251, 243, 0.02)',
                            borderBottom: '1px solid rgba(212, 175, 55, 0.15)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '16px',
                        }}
                    >
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Receipt size={18} color="#D4AF37" />
                                <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.2rem', fontWeight: 800, color: '#FFFBF3' }}>
                                    Live Collections & Receipt Register (সকল কালেকশন ও রসিদ খাতা)
                                </h3>
                            </div>
                            <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.65)' }}>
                                Real-time incoming receipts from street collections, direct QR / UPI transfers, and pledges
                            </span>
                        </div>

                        {/* Search and Filters */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
                            <div style={{ position: 'relative' }}>
                                <Search size={14} color="#D4AF37" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', opacity: 0.7 }} />
                                <input
                                    type="text"
                                    placeholder="Search donor, receipt, collector..."
                                    value={collectionSearch}
                                    onChange={(e) => setCollectionSearch(e.target.value)}
                                    style={{
                                        padding: '8px 12px 8px 34px',
                                        backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                        border: '1px solid rgba(212, 175, 55, 0.25)',
                                        borderRadius: '10px',
                                        color: '#FFFBF3',
                                        fontSize: '0.8rem',
                                        outline: 'none',
                                        minWidth: '220px',
                                    }}
                                />
                            </div>

                            <div style={{ display: 'flex', backgroundColor: 'rgba(0, 0, 0, 0.3)', borderRadius: '10px', padding: '3px', border: '1px solid rgba(212, 175, 55, 0.2)' }}>
                                {[
                                    { key: 'ALL', label: 'All' },
                                    { key: 'CASH', label: 'Cash' },
                                    { key: 'UPI', label: 'UPI' },
                                    { key: 'BANK_TRANSFER', label: 'Bank' },
                                ].map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setCollectionFilter(tab.key)}
                                        style={{
                                            padding: '6px 12px',
                                            borderRadius: '8px',
                                            border: 'none',
                                            backgroundColor: collectionFilter === tab.key ? '#D4AF37' : 'transparent',
                                            color: collectionFilter === tab.key ? '#1A0A04' : 'rgba(212, 175, 55, 0.7)',
                                            fontSize: '0.75rem',
                                            fontWeight: 800,
                                            cursor: 'pointer',
                                            transition: 'all 0.2s',
                                        }}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Quick Summary Pill Bar */}
                    <div
                        style={{
                            padding: '12px 24px',
                            backgroundColor: 'rgba(0, 0, 0, 0.25)',
                            borderBottom: '1px solid rgba(212, 175, 55, 0.1)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: '20px',
                            fontSize: '0.78rem',
                            color: 'rgba(212, 175, 55, 0.8)',
                        }}
                    >
                        <div>
                            <span>Total Receipts: </span>
                            <strong style={{ color: '#FFFBF3' }}>{filteredCollections.length} entries</strong>
                        </div>
                        <div>
                            <span>Total Collections: </span>
                            <strong style={{ color: '#34D399', fontFamily: "'Playfair Display', serif" }}>
                                {formatIndianCurrency(
                                    filteredCollections
                                        .filter((c) => c.payment_status !== 'PENDING')
                                        .reduce((sum, c) => sum + Number(c.amount || 0), 0)
                                )}
                            </strong>
                        </div>
                        <div>
                            <span>Cash Total: </span>
                            <strong style={{ color: '#F5E090', fontFamily: "'Playfair Display', serif" }}>
                                {formatIndianCurrency(
                                    filteredCollections
                                        .filter((c) => c.payment_mode === 'CASH' && c.payment_status !== 'PENDING')
                                        .reduce((sum, c) => sum + Number(c.amount || 0), 0)
                                )}
                            </strong>
                        </div>
                        <div>
                            <span>UPI & Bank Direct: </span>
                            <strong style={{ color: '#38BDF8', fontFamily: "'Playfair Display', serif" }}>
                                {formatIndianCurrency(
                                    filteredCollections
                                        .filter((c) => (c.payment_mode === 'UPI' || c.payment_mode === 'BANK_TRANSFER' || c.payment_mode === 'CHEQUE') && c.payment_status !== 'PENDING')
                                        .reduce((sum, c) => sum + Number(c.amount || 0), 0)
                                )}
                            </strong>
                        </div>
                    </div>

                    {/* Table */}
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                            <thead>
                                <tr style={{ backgroundColor: 'rgba(0, 0, 0, 0.35)', borderBottom: '1.5px solid rgba(212, 175, 55, 0.2)', textAlign: 'left' }}>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Receipt & Date</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Donor Name & Contact</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Collector / Channel</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Mode</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Status</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Amount (₹)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredCollections.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" style={{ padding: '48px 18px', textAlign: 'center', color: 'rgba(212, 175, 55, 0.5)' }}>
                                            No collections match your filter or search query.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCollections.map((col, idx) => (
                                        <tr
                                            key={col.id || idx}
                                            style={{
                                                borderBottom: '1px solid rgba(212, 175, 55, 0.1)',
                                                backgroundColor: idx % 2 === 0 ? 'rgba(255, 251, 243, 0.015)' : 'rgba(255, 251, 243, 0.035)',
                                            }}
                                        >
                                            <td style={{ padding: '16px 18px' }}>
                                                <div style={{ fontWeight: 800, color: '#D4AF37', letterSpacing: '0.02em' }}>
                                                    {col.receipt_number}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                                                    {col.created_at ? new Date(col.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Today'}
                                                </div>
                                            </td>

                                            <td style={{ padding: '16px 18px' }}>
                                                <div style={{ fontWeight: 700, color: '#FFFBF3' }}>{col.donor_name}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.6)' }}>
                                                    {col.phone ? col.phone : col.zone ? col.zone : 'General Area'}
                                                </div>
                                                {col.notes && (
                                                    <div style={{ fontSize: '0.72rem', color: 'rgba(212, 175, 55, 0.45)', fontStyle: 'italic', marginTop: '2px' }}>
                                                        "{col.notes}"
                                                    </div>
                                                )}
                                            </td>

                                            <td style={{ padding: '16px 18px', color: 'rgba(212, 175, 55, 0.85)' }}>
                                                <div style={{ fontWeight: 600 }}>{col.collector_name || 'Field Agent'}</div>
                                                <div style={{ fontSize: '0.72rem', color: 'rgba(212, 175, 55, 0.5)' }}>
                                                    {col.payment_mode === 'CASH' ? 'Cash Collection Bag' : 'Direct Digital Gateway'}
                                                </div>
                                            </td>

                                            <td style={{ padding: '16px 18px' }}>
                                                <span
                                                    style={{
                                                        fontSize: '0.75rem',
                                                        fontWeight: 800,
                                                        padding: '4px 10px',
                                                        borderRadius: '6px',
                                                        backgroundColor:
                                                            col.payment_mode === 'CASH'
                                                                ? 'rgba(201, 123, 42, 0.15)'
                                                                : col.payment_mode === 'UPI'
                                                                    ? 'rgba(56, 189, 248, 0.15)'
                                                                    : 'rgba(168, 85, 247, 0.15)',
                                                        color:
                                                            col.payment_mode === 'CASH'
                                                                ? '#F5E090'
                                                                : col.payment_mode === 'UPI'
                                                                    ? '#38BDF8'
                                                                    : '#C084FC',
                                                        border: `1px solid ${col.payment_mode === 'CASH'
                                                            ? 'rgba(201, 123, 42, 0.35)'
                                                            : col.payment_mode === 'UPI'
                                                                ? 'rgba(56, 189, 248, 0.35)'
                                                                : 'rgba(168, 85, 247, 0.35)'
                                                            }`,
                                                    }}
                                                >
                                                    {col.payment_mode}
                                                </span>
                                            </td>

                                            <td style={{ padding: '16px 18px' }}>
                                                <span
                                                    style={{
                                                        fontSize: '0.75rem',
                                                        fontWeight: 800,
                                                        padding: '4px 10px',
                                                        borderRadius: '6px',
                                                        backgroundColor:
                                                            col.payment_status === 'PAID'
                                                                ? 'rgba(45, 138, 88, 0.15)'
                                                                : col.payment_status === 'PARTIAL'
                                                                    ? 'rgba(245, 158, 11, 0.15)'
                                                                    : 'rgba(239, 68, 68, 0.15)',
                                                        color:
                                                            col.payment_status === 'PAID'
                                                                ? '#34D399'
                                                                : col.payment_status === 'PARTIAL'
                                                                    ? '#F59E0B'
                                                                    : '#F87171',
                                                        border: `1px solid ${col.payment_status === 'PAID'
                                                            ? 'rgba(45, 138, 88, 0.35)'
                                                            : col.payment_status === 'PARTIAL'
                                                                ? 'rgba(245, 158, 11, 0.35)'
                                                                : 'rgba(239, 68, 68, 0.35)'
                                                            }`,
                                                    }}
                                                >
                                                    {col.payment_status}
                                                </span>
                                            </td>

                                            <td style={{ padding: '16px 18px', textAlign: 'right', fontFamily: "'Playfair Display', serif", fontWeight: 800, color: col.payment_status === 'PENDING' ? '#F87171' : '#34D399', fontSize: '1.15rem', fontVariantNumeric: 'tabular-nums' }}>
                                                {formatIndianCurrency(col.amount)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {waLogs.length > 0 && (
                        <div style={{ padding: '16px 24px', borderTop: '1px solid rgba(212, 175, 55, 0.15)', backgroundColor: 'rgba(0,0,0,0.2)' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#D4AF37', marginBottom: '10px', textTransform: 'uppercase' }}>
                                Recent WhatsApp Automation Queue &amp; Audit Log ({waLogs.length})
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '210px', overflowY: 'auto' }}>
                                {waLogs.slice(0, 8).map((log) => (
                                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(212,175,55,0.12)', fontSize: '0.78rem' }}>
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                            <div style={{ color: '#FFFBF3', fontWeight: 700 }}>
                                                {log.donor_name} <span style={{ color: 'rgba(212,175,55,0.6)', fontWeight: 500 }}>({log.rule_code})</span>
                                            </div>
                                            <div style={{ color: 'rgba(255,255,255,0.65)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {log.message_text}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                            <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', backgroundColor: 'rgba(52,211,153,0.15)', color: '#34D399' }}>
                                                {log.status}
                                            </span>
                                            {log.wa_link && (
                                                <a href={log.wa_link} target="_blank" rel="noreferrer" style={{ color: '#25D366', fontWeight: 700, textDecoration: 'none', fontSize: '0.75rem' }}>
                                                    Open WA ↗
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 1: CASH HANDOVER DESK */}
            {activeTab === 'handovers' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div style={{ padding: '16px 24px', backgroundColor: 'rgba(255, 251, 243, 0.02)', borderBottom: '1px solid rgba(212, 175, 55, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                        <div>
                            <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.15rem', fontWeight: 800, color: '#FFFBF3' }}>
                                Physical Cash Handover Register
                            </h3>
                            <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                                Compare field collector cash declarations with physical vault count
                            </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#D4AF37', fontWeight: 700, backgroundColor: 'rgba(212, 175, 55, 0.08)', padding: '4px 12px', borderRadius: '12px', border: '1px solid rgba(212, 175, 55, 0.2)' }}>
                            Treasury Log Active
                        </div>
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                            <thead>
                                <tr style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', borderBottom: '1.5px solid rgba(212, 175, 55, 0.2)', textAlign: 'left' }}>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Collector & Batch</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Declared Cash</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', width: '250px', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Counted Cash Value</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Status Stamp</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'center', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Reconciliation</th>
                                </tr>
                            </thead>
                            <tbody>
                                {handovers.map((h, idx) => {
                                    const rowInput = cashierInputs[h.id] || {};
                                    const countedVal = rowInput.countedVal;
                                    const parsedCounted = parseFloat(countedVal);
                                    const hasEntered = countedVal !== undefined && countedVal !== '';
                                    const isDeviated = hasEntered && !isNaN(parsedCounted) && Math.abs(parsedCounted - Number(h.amount_declared)) > 0.001;
                                    const isReconciled = h.handover_status === 'RECONCILED';

                                    return (
                                        <tr
                                            key={h.id}
                                            style={{
                                                borderBottom: '1px solid rgba(212, 175, 55, 0.1)',
                                                backgroundColor: isDeviated ? 'rgba(192, 57, 43, 0.08)' : idx % 2 === 0 ? 'rgba(255, 251, 243, 0.015)' : 'rgba(255, 251, 243, 0.035)',
                                                verticalAlign: 'top',
                                            }}
                                        >
                                            {/* Collector & Batch Info */}
                                            <td style={{ padding: '16px 18px' }}>
                                                <div style={{ fontWeight: 800, color: '#FFFBF3', fontSize: '0.925rem' }}>
                                                    {h.collector_name}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)', marginTop: '3px' }}>
                                                    Zone: {h.zone || 'Kolkata Field Batch'} • {new Date(h.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </div>
                                                {h.notes && (
                                                    <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.7)', fontStyle: 'italic', marginTop: '3px' }}>
                                                        "{h.notes}"
                                                    </div>
                                                )}
                                            </td>

                                            {/* Declared Cash Total */}
                                            <td style={{ padding: '16px 18px', textAlign: 'right' }}>
                                                <span style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.15rem', fontWeight: 800, color: '#D4AF37', fontVariantNumeric: 'tabular-nums' }}>
                                                    {formatIndianCurrency(h.amount_declared)}
                                                </span>
                                            </td>

                                            {/* Counted Cash Value input cell */}
                                            <td style={{ padding: '16px 18px' }}>
                                                {isReconciled ? (
                                                    <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, color: '#34D399', fontSize: '1.1rem', fontVariantNumeric: 'tabular-nums' }}>
                                                        {formatIndianCurrency(h.amount_verified)} <span style={{ fontSize: '0.75rem', color: 'rgba(212,175,55,0.6)', fontFamily: "'Sora', sans-serif" }}>(Counted)</span>
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <div style={{ position: 'relative' }}>
                                                            <span style={{ position: 'absolute', left: '12px', top: '11px', fontWeight: 700, color: 'rgba(212, 175, 55, 0.6)' }}>₹</span>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                step="1"
                                                                placeholder="Counted Cash Value"
                                                                value={countedVal ?? ''}
                                                                onChange={(e) => handleCountedChange(h.id, e.target.value)}
                                                                style={{
                                                                    width: '100%',
                                                                    minHeight: '44px',
                                                                    padding: '8px 12px 8px 28px',
                                                                    fontSize: '0.9rem',
                                                                    fontWeight: 700,
                                                                    border: isDeviated ? '1.5px solid #F87171' : '1px solid rgba(212, 175, 55, 0.3)',
                                                                    borderRadius: '8px',
                                                                    backgroundColor: 'rgba(0, 0, 0, 0.4)',
                                                                    color: '#FFFBF3',
                                                                    outline: 'none',
                                                                }}
                                                            />
                                                        </div>

                                                        {/* Deviation Warning Checklist */}
                                                        {isDeviated && (
                                                            <div
                                                                style={{
                                                                    marginTop: '10px',
                                                                    padding: '10px 12px',
                                                                    backgroundColor: 'rgba(192, 57, 43, 0.15)',
                                                                    border: '1px solid rgba(248, 113, 113, 0.35)',
                                                                    borderRadius: '8px',
                                                                }}
                                                            >
                                                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#F87171', fontWeight: 800, fontSize: '0.75rem', marginBottom: '6px' }}>
                                                                    <AlertTriangle size={14} />
                                                                    <span>
                                                                        Variance: {formatIndianCurrency(Math.abs(parsedCounted - Number(h.amount_declared)))} {parsedCounted > Number(h.amount_declared) ? 'Excess' : 'Shortage'}
                                                                    </span>
                                                                </div>

                                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.75rem', color: 'rgba(212,175,55,0.85)' }}>
                                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`action-${h.id}`}
                                                                            checked={rowInput.logAnomaly}
                                                                            onChange={() => handleCheckboxToggle(h.id, 'logAnomaly')}
                                                                        />
                                                                        <span>Log to Discrepancy Review Queue</span>
                                                                    </label>

                                                                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                                                                        <input
                                                                            type="radio"
                                                                            name={`action-${h.id}`}
                                                                            checked={rowInput.clearExpense}
                                                                            onChange={() => handleCheckboxToggle(h.id, 'clearExpense')}
                                                                        />
                                                                        <span>Clear: Authorized out-of-pocket field cost</span>
                                                                    </label>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </td>

                                            {/* Status Badge */}
                                            <td style={{ padding: '16px 18px' }}>
                                                <span
                                                    style={{
                                                        display: 'inline-block',
                                                        padding: '4px 10px',
                                                        borderRadius: '8px',
                                                        fontSize: '0.75rem',
                                                        fontWeight: 800,
                                                        letterSpacing: '0.04em',
                                                        backgroundColor:
                                                            h.handover_status === 'RECONCILED'
                                                                ? 'rgba(45, 138, 88, 0.15)'
                                                                : h.handover_status === 'DISPUTED'
                                                                    ? 'rgba(192, 57, 43, 0.15)'
                                                                    : 'rgba(201, 123, 42, 0.15)',
                                                        color:
                                                            h.handover_status === 'RECONCILED'
                                                                ? '#34D399'
                                                                : h.handover_status === 'DISPUTED'
                                                                    ? '#F87171'
                                                                    : '#E8963A',
                                                        border: `1px solid ${h.handover_status === 'RECONCILED'
                                                            ? 'rgba(45, 138, 88, 0.35)'
                                                            : h.handover_status === 'DISPUTED'
                                                                ? 'rgba(192, 57, 43, 0.35)'
                                                                : 'rgba(201, 123, 42, 0.35)'
                                                            }`,
                                                    }}
                                                >
                                                    {h.handover_status}
                                                </span>
                                            </td>

                                            {/* Action Buttons */}
                                            <td style={{ padding: '16px 18px', textAlign: 'center' }}>
                                                {isReconciled ? (
                                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#34D399', fontWeight: 700, fontSize: '0.8rem' }}>
                                                        <Check size={16} /> Reconciled
                                                    </div>
                                                ) : (
                                                    <div style={{ display: 'inline-flex', gap: '8px' }}>
                                                        <button
                                                            type="button"
                                                            disabled={reconcilingId === h.id || !hasEntered}
                                                            onClick={() => handleReconcile(h, 'RECONCILE')}
                                                            style={{
                                                                minHeight: '40px',
                                                                padding: '6px 16px',
                                                                background: hasEntered ? 'linear-gradient(135deg, #1E5C3A, #2D8A58)' : 'rgba(255,255,255,0.05)',
                                                                color: '#FFFFFF',
                                                                border: 'none',
                                                                borderRadius: '8px',
                                                                fontWeight: 700,
                                                                fontSize: '0.8rem',
                                                                cursor: hasEntered ? 'pointer' : 'not-allowed',
                                                                opacity: hasEntered ? 1 : 0.5,
                                                                boxShadow: hasEntered ? '0 4px 12px rgba(30, 92, 58, 0.3)' : 'none',
                                                            }}
                                                        >
                                                            {reconcilingId === h.id ? 'Saving...' : 'Reconcile'}
                                                        </button>

                                                        {isDeviated && (
                                                            <button
                                                                type="button"
                                                                disabled={reconcilingId === h.id}
                                                                onClick={() => handleReconcile(h, 'DISPUTE')}
                                                                style={{
                                                                    minHeight: '40px',
                                                                    padding: '6px 14px',
                                                                    backgroundColor: 'rgba(192, 57, 43, 0.2)',
                                                                    color: '#F87171',
                                                                    border: '1px solid rgba(248, 113, 113, 0.4)',
                                                                    borderRadius: '8px',
                                                                    fontWeight: 700,
                                                                    fontSize: '0.8rem',
                                                                    cursor: 'pointer',
                                                                }}
                                                            >
                                                                Dispute
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 2: FUND ALLOCATION & EMERGENCY RESERVE FUND (CSH-5.4 + #10) */}
            {activeTab === 'budgets' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    <div
                        style={{
                            position: 'relative',
                            backgroundColor: 'rgba(26, 10, 4, 0.85)',
                            border: '1.5px solid rgba(212, 175, 55, 0.18)',
                            borderRadius: '0 0 20px 20px',
                            overflow: 'hidden',
                            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        }}
                    >
                        <div style={{ padding: '16px 24px', backgroundColor: 'rgba(255, 251, 243, 0.02)', borderBottom: '1px solid rgba(212, 175, 55, 0.15)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                            <div>
                                <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.15rem', fontWeight: 800, color: '#FFFBF3' }}>
                                    Campaign Fund Allocation & Department Spend (বাজেট বরাদ্দ)
                                </h3>
                                <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                                    3-Column Breakdown: Planned Allocation vs Actual Paid (including advances) vs Remaining
                                </span>
                            </div>
                            <div style={{ display: 'flex', gap: '14px', fontSize: '0.8rem' }}>
                                <span style={{ color: '#FFFBF3' }}>Planned: <strong>{formatIndianCurrency(totalBudget)}</strong></span>
                                <span style={{ color: '#F87171' }}>Paid: <strong>{formatIndianCurrency(totalSpent)}</strong></span>
                                <span style={{ color: '#34D399' }}>Left: <strong>{formatIndianCurrency(totalBudget - totalSpent)}</strong></span>
                            </div>
                        </div>

                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                <thead>
                                    <tr style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', borderBottom: '1.5px solid rgba(212, 175, 55, 0.2)', textAlign: 'left' }}>
                                        <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Category</th>
                                        <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Allocated Budget</th>
                                        <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total Spent</th>
                                        <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Remaining Balance</th>
                                        <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', width: '200px', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Utilization</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {budgets.map((b, idx) => {
                                        const rem = Number(b.allocated_amount) - Number(b.spent_amount);
                                        const pct = Math.min(100, Math.round((Number(b.spent_amount) / (Number(b.allocated_amount) || 1)) * 100));
                                        return (
                                            <tr key={b.id || idx} style={{ borderBottom: '1px solid rgba(212, 175, 55, 0.1)', backgroundColor: idx % 2 === 0 ? 'rgba(255, 251, 243, 0.015)' : 'rgba(255, 251, 243, 0.035)' }}>
                                                <td style={{ padding: '16px 18px' }}>
                                                    <div style={{ fontWeight: 800, color: '#FFFBF3' }}>{b.category_name}</div>
                                                    {b.notes && <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>{b.notes}</div>}
                                                </td>
                                                <td style={{ padding: '16px 18px', textAlign: 'right', fontFamily: "'Playfair Display', serif", fontWeight: 700, color: '#FFFBF3', fontVariantNumeric: 'tabular-nums' }}>
                                                    {formatIndianCurrency(b.allocated_amount)}
                                                </td>
                                                <td style={{ padding: '16px 18px', textAlign: 'right', fontFamily: "'Playfair Display', serif", fontWeight: 800, color: '#F87171', fontVariantNumeric: 'tabular-nums' }}>
                                                    {formatIndianCurrency(b.spent_amount)}
                                                </td>
                                                <td style={{ padding: '16px 18px', textAlign: 'right', fontFamily: "'Playfair Display', serif", fontWeight: 800, color: rem >= 0 ? '#34D399' : '#F87171', fontVariantNumeric: 'tabular-nums' }}>
                                                    {formatIndianCurrency(rem)}
                                                </td>
                                                <td style={{ padding: '16px 18px' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                        <div style={{ flex: 1, backgroundColor: 'rgba(255, 255, 255, 0.08)', borderRadius: '999px', height: '8px', overflow: 'hidden' }}>
                                                            <div
                                                                style={{
                                                                    width: `${pct}%`,
                                                                    backgroundColor: pct > 90 ? '#F87171' : pct > 75 ? '#F59E0B' : '#34D399',
                                                                    height: '100%',
                                                                    borderRadius: '999px',
                                                                }}
                                                            />
                                                        </div>
                                                        <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#D4AF37', width: '38px', textAlign: 'right' }}>
                                                            {pct}%
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Emergency Reserve Fund (In Case of Excess) (#10) */}
                    <div
                        style={{
                            backgroundColor: 'rgba(26, 10, 4, 0.85)',
                            border: '1.5px solid rgba(52, 211, 153, 0.28)',
                            borderRadius: '20px',
                            padding: '22px 24px',
                            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                        }}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
                            <div>
                                <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.2rem', fontWeight: 800, color: '#34D399' }}>
                                    Emergency Reserve Fund (Excess Collection Vault)
                                </h3>
                                <span style={{ fontSize: '0.78rem', color: 'rgba(212, 175, 55, 0.65)' }}>
                                    Route excess surplus above budget/target into a protected emergency reserve or record urgent drawdowns
                                </span>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: '0.7rem', color: 'rgba(212, 175, 55, 0.65)', textTransform: 'uppercase' }}>Emergency Reserve Balance</div>
                                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.8rem', fontWeight: 900, color: '#34D399' }}>
                                    {formatIndianCurrency(emergencyData?.balance || 0)}
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleEmergencyFundSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', alignItems: 'end', marginBottom: '18px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '5px', textTransform: 'uppercase' }}>Action Type</label>
                                <select value={emfType} onChange={(e) => setEmfType(e.target.value)} style={{ width: '100%', minHeight: '42px', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3' }}>
                                    <option value="EXCESS_ALLOCATION" style={{ backgroundColor: '#1A0A04' }}>Transfer Excess Surplus (+)</option>
                                    <option value="MANUAL_DEPOSIT" style={{ backgroundColor: '#1A0A04' }}>Manual Reserve Deposit (+)</option>
                                    <option value="EMERGENCY_DRAWDOWN" style={{ backgroundColor: '#1A0A04' }}>Emergency Drawdown (-)</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '5px', textTransform: 'uppercase' }}>Amount (₹)</label>
                                <input type="number" min="1" required value={emfAmount} onChange={(e) => setEmfAmount(e.target.value)} placeholder="e.g. 25000" style={{ width: '100%', minHeight: '42px', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', fontWeight: 700 }} />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '5px', textTransform: 'uppercase' }}>Reason / Note</label>
                                <input type="text" value={emfReason} onChange={(e) => setEmfReason(e.target.value)} placeholder="e.g. Rain tarpaulin emergency or excess transfer" style={{ width: '100%', minHeight: '42px', padding: '8px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3' }} />
                            </div>
                            <button type="submit" disabled={submittingEmf} style={{ minHeight: '42px', borderRadius: '8px', border: 'none', background: emfType === 'EMERGENCY_DRAWDOWN' ? '#C0392B' : 'linear-gradient(135deg, #1E5C3A, #2D8A58)', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>
                                {submittingEmf ? 'Saving...' : emfType === 'EMERGENCY_DRAWDOWN' ? 'Record Drawdown' : 'Allocate to Reserve'}
                            </button>
                        </form>

                        {(emergencyData?.ledger || []).length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                {emergencyData.ledger.slice(0, 5).map((entry) => (
                                    <div key={entry.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderRadius: '10px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(212,175,55,0.12)', fontSize: '0.82rem' }}>
                                        <div>
                                            <strong style={{ color: entry.entry_type === 'EMERGENCY_DRAWDOWN' ? '#F87171' : '#34D399' }}>
                                                {entry.entry_type.replace(/_/g, ' ')}
                                            </strong>
                                            <span style={{ color: 'rgba(212,175,55,0.7)', marginLeft: '8px' }}>{entry.reason}</span>
                                        </div>
                                        <div style={{ textAlign: 'right' }}>
                                            <strong style={{ color: entry.entry_type === 'EMERGENCY_DRAWDOWN' ? '#F87171' : '#34D399' }}>
                                                {entry.entry_type === 'EMERGENCY_DRAWDOWN' ? '-' : '+'}{formatIndianCurrency(entry.amount)}
                                            </strong>
                                            <div style={{ fontSize: '0.7rem', color: 'rgba(212,175,55,0.55)' }}>Bal: {formatIndianCurrency(entry.balance_after)}</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* TAB 3: EXPENSE VOUCHER TRACKER */}
            {activeTab === 'expenses' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    {/* Log New Expense / Advance Voucher Form (#9) */}
                    <div style={{ padding: '24px', backgroundColor: 'rgba(255, 251, 243, 0.02)', borderBottom: '1px solid rgba(212, 175, 55, 0.15)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                            <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.2rem', fontWeight: 800, color: '#FFFBF3' }}>
                                + Log Full or Advance Expense Voucher (With +/- Adjustments)
                            </h3>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', color: '#FDE68A', fontWeight: 700, cursor: 'pointer' }}>
                                <input type="checkbox" checked={expIsAdvance} onChange={(e) => setExpIsAdvance(e.target.checked)} />
                                Advance / Partial Payment Only
                            </label>
                        </div>
                        <form onSubmit={handleAddExpense} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: '14px', alignItems: 'flex-end' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>Category *</label>
                                <select
                                    value={expCategory}
                                    onChange={(e) => setExpCategory(e.target.value)}
                                    style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', fontWeight: 600, outline: 'none' }}
                                >
                                    {budgets.map((b) => (
                                        <option key={b.id} value={b.category_name} style={{ backgroundColor: '#1A0A04' }}>{b.category_name}</option>
                                    ))}
                                </select>
                            </div>
                            {expIsAdvance && (
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>Total Agreed (₹)</label>
                                    <input
                                        type="number"
                                        min="1"
                                        placeholder="e.g. 120000"
                                        value={expTotalAgreed}
                                        onChange={(e) => setExpTotalAgreed(e.target.value)}
                                        style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', fontWeight: 700, outline: 'none' }}
                                    />
                                </div>
                            )}
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>{expIsAdvance ? 'Advance Paid Now (₹) *' : 'Amount Paid (₹) *'}</label>
                                <input
                                    type="number"
                                    required
                                    min="0"
                                    placeholder="e.g. 5000"
                                    value={expAmount}
                                    onChange={(e) => setExpAmount(e.target.value)}
                                    style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', fontWeight: 700, outline: 'none' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>Adjustment (+/- ₹)</label>
                                <input
                                    type="number"
                                    placeholder="e.g. -500 or +1000"
                                    value={expAdjustment}
                                    onChange={(e) => setExpAdjustment(e.target.value)}
                                    style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', outline: 'none' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>Paid To (Vendor / Person) *</label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Maa Tara Sound"
                                    value={expPaidTo}
                                    onChange={(e) => setExpPaidTo(e.target.value)}
                                    style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', outline: 'none' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>Payment Mode</label>
                                <select
                                    value={expMode}
                                    onChange={(e) => setExpMode(e.target.value)}
                                    style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', outline: 'none' }}
                                >
                                    <option value="CASH" style={{ backgroundColor: '#1A0A04' }}>CASH</option>
                                    <option value="UPI" style={{ backgroundColor: '#1A0A04' }}>UPI</option>
                                    <option value="BANK_TRANSFER" style={{ backgroundColor: '#1A0A04' }}>BANK TRANSFER</option>
                                    <option value="CHEQUE" style={{ backgroundColor: '#1A0A04' }}>CHEQUE</option>
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: 'rgba(212,175,55,0.7)', marginBottom: '6px', textTransform: 'uppercase' }}>Voucher No / Notes</label>
                                <input
                                    type="text"
                                    placeholder="e.g. VCH-044, Advance"
                                    value={expNotes}
                                    onChange={(e) => setExpNotes(e.target.value)}
                                    style={{ width: '100%', minHeight: '44px', padding: '8px 12px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.4)', color: '#FFFBF3', outline: 'none' }}
                                />
                            </div>
                            <div>
                                <button
                                    type="submit"
                                    disabled={submittingExpense}
                                    style={{
                                        width: '100%',
                                        minHeight: '44px',
                                        background: 'linear-gradient(135deg, #1E5C3A, #2D8A58)',
                                        color: '#FFFFFF',
                                        fontWeight: 800,
                                        fontSize: '0.85rem',
                                        border: 'none',
                                        borderRadius: '8px',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 16px rgba(30,92,58,0.35)',
                                    }}
                                >
                                    {submittingExpense ? 'Saving...' : expIsAdvance ? 'Record Advance' : 'Record Voucher'}
                                </button>
                            </div>
                        </form>

                        {adjustTarget && (
                            <form onSubmit={handleApplyExpenseAdjust} style={{ marginTop: '16px', padding: '16px', borderRadius: '12px', backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.3)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', alignItems: 'end' }}>
                                <div>
                                    <div style={{ fontSize: '0.75rem', color: '#D4AF37', fontWeight: 800, marginBottom: '4px' }}>Adjusting: {adjustTarget.voucher_no} ({adjustTarget.paid_to})</div>
                                    <select value={adjustSign} onChange={(e) => { setAdjustSign(e.target.value); setAdjustType(e.target.value === '+' ? 'FINAL_SETTLEMENT' : 'REFUND'); }} style={{ width: '100%', minHeight: '40px', padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.45)', color: '#FFFBF3' }}>
                                        <option value="+" style={{ backgroundColor: '#1A0A04' }}>+ Add Payment / Extra Cost</option>
                                        <option value="-" style={{ backgroundColor: '#1A0A04' }}>- Deduct Discount / Vendor Refund</option>
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(212,175,55,0.75)', marginBottom: '4px' }}>Adjustment Type</label>
                                    <select value={adjustType} onChange={(e) => setAdjustType(e.target.value)} style={{ width: '100%', minHeight: '40px', padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.45)', color: '#FFFBF3' }}>
                                        {adjustSign === '+' ? (
                                            <>
                                                <option value="FINAL_SETTLEMENT" style={{ backgroundColor: '#1A0A04' }}>Installment / Settlement (+)</option>
                                                <option value="ADDITION" style={{ backgroundColor: '#1A0A04' }}>Extra Work Addition (+)</option>
                                            </>
                                        ) : (
                                            <option value="REFUND" style={{ backgroundColor: '#1A0A04' }}>Vendor Refund / Deduction (-)</option>
                                        )}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(212,175,55,0.75)', marginBottom: '4px' }}>Amount (₹)</label>
                                    <input type="number" min="1" required value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} placeholder="e.g. 5000" style={{ width: '100%', minHeight: '40px', padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.45)', color: '#FFFBF3' }} />
                                </div>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.72rem', color: 'rgba(212,175,55,0.75)', marginBottom: '4px' }}>Note</label>
                                    <input type="text" value={adjustNotes} onChange={(e) => setAdjustNotes(e.target.value)} placeholder="Reason for +/- adjustment" style={{ width: '100%', minHeight: '40px', padding: '6px 10px', borderRadius: '8px', border: '1px solid rgba(212,175,55,0.3)', backgroundColor: 'rgba(0,0,0,0.45)', color: '#FFFBF3' }} />
                                </div>
                                <div style={{ display: 'flex', gap: '8px' }}>
                                    <button type="submit" style={{ flex: 1, minHeight: '40px', borderRadius: '8px', border: 'none', backgroundColor: '#D4AF37', color: '#1A0A04', fontWeight: 800, cursor: 'pointer' }}>Apply</button>
                                    <button type="button" onClick={() => setAdjustTarget(null)} style={{ minHeight: '40px', padding: '0 12px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.2)', backgroundColor: 'transparent', color: '#FFFBF3', cursor: 'pointer' }}>Cancel</button>
                                </div>
                            </form>
                        )}
                    </div>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                            <thead>
                                <tr style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', borderBottom: '1.5px solid rgba(212, 175, 55, 0.2)', textAlign: 'left' }}>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Date & Voucher</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Paid To</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Status</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Agreed / (+/-) Adj</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Paid / Balance</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'center', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Adjust (+/-)</th>
                                </tr>
                            </thead>
                            <tbody>
                                {expenses.map((exp, idx) => {
                                    const agreed = Number(exp.total_agreed ?? exp.amount ?? 0);
                                    const adj = Number(exp.adjustment_amount ?? 0);
                                    const bal = Number(exp.balance_remaining ?? 0);
                                    const status = exp.settlement_status || 'SETTLED';
                                    return (
                                        <tr key={exp.id || idx} style={{ borderBottom: '1px solid rgba(212, 175, 55, 0.1)', backgroundColor: idx % 2 === 0 ? 'rgba(255, 251, 243, 0.015)' : 'rgba(255, 251, 243, 0.035)' }}>
                                            <td style={{ padding: '16px 18px' }}>
                                                <div style={{ fontWeight: 800, color: '#D4AF37' }}>{exp.voucher_no}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>{exp.date} • {exp.payment_mode}</div>
                                            </td>
                                            <td style={{ padding: '16px 18px', fontWeight: 700, color: '#FFFBF3' }}>
                                                {exp.paid_to}
                                                <div style={{ fontSize: '0.72rem', color: 'rgba(212, 175, 55, 0.65)', fontWeight: 500 }}>{exp.category}</div>
                                                {exp.notes && <div style={{ fontSize: '0.72rem', color: 'rgba(212, 175, 55, 0.5)', fontWeight: 400 }}>{exp.notes}</div>}
                                            </td>
                                            <td style={{ padding: '16px 18px' }}>
                                                <span style={{ fontSize: '0.72rem', fontWeight: 800, padding: '3px 8px', borderRadius: '6px', backgroundColor: status === 'SETTLED' ? 'rgba(45,138,88,0.18)' : 'rgba(245,158,11,0.18)', color: status === 'SETTLED' ? '#34D399' : '#FBBF24', border: `1px solid ${status === 'SETTLED' ? 'rgba(45,138,88,0.35)' : 'rgba(245,158,11,0.35)'}` }}>
                                                    {status.replace(/_/g, ' ')}
                                                </span>
                                            </td>
                                            <td style={{ padding: '16px 18px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                                <div style={{ color: '#FFFBF3', fontWeight: 700 }}>{formatIndianCurrency(agreed)}</div>
                                                {adj !== 0 && (
                                                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: adj > 0 ? '#F59E0B' : '#34D399' }}>
                                                        {adj > 0 ? '+' : '-'}{formatIndianCurrency(Math.abs(adj))} adj
                                                    </div>
                                                )}
                                            </td>
                                            <td style={{ padding: '16px 18px', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                                <div style={{ fontFamily: "'Playfair Display', serif", fontWeight: 800, color: '#F87171', fontSize: '1.02rem' }}>
                                                    {formatIndianCurrency(exp.amount)}
                                                </div>
                                                {bal !== 0 && (
                                                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: bal > 0 ? '#FBBF24' : '#34D399' }}>
                                                        {bal > 0 ? `Bal: ${formatIndianCurrency(bal)}` : `Refund: ${formatIndianCurrency(Math.abs(bal))}`}
                                                    </div>
                                                )}
                                            </td>
                                            <td style={{ padding: '16px 18px', textAlign: 'center' }}>
                                                <button
                                                    type="button"
                                                    onClick={() => setAdjustTarget(exp)}
                                                    style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid rgba(212,175,55,0.4)', backgroundColor: 'rgba(212,175,55,0.12)', color: '#D4AF37', fontWeight: 800, fontSize: '0.75rem', cursor: 'pointer' }}
                                                >
                                                    +/- Adjust
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* TAB 4: UNPAID ACCOUNTS & WHATSAPP REMINDERS */}
            {activeTab === 'unpaid' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div style={{ padding: '16px 24px', backgroundColor: 'rgba(255, 251, 243, 0.02)', borderBottom: '1px solid rgba(212, 175, 55, 0.15)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                        <div>
                            <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.15rem', fontWeight: 800, color: '#FFFBF3' }}>
                                Outstanding Pledge Recovery &amp; WhatsApp Automation Workflow
                            </h3>
                            <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                                Automated rules for overdue due dates, partial balances, and 1-tap WhatsApp reminders
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={handleRunWaAutomation}
                            disabled={runningWaSweep}
                            style={{
                                padding: '9px 16px',
                                borderRadius: '8px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #1E5C3A, #25D366)',
                                color: '#FFFFFF',
                                fontWeight: 800,
                                fontSize: '0.82rem',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                            }}
                        >
                            <MessageSquare size={15} />
                            <span>{runningWaSweep ? 'Running Auto-Sweep...' : 'Run WhatsApp Auto-Sweep'}</span>
                        </button>
                    </div>

                    {/* Automation Rules Strip (#2) */}
                    {waScheduler && (
                        <div style={{ padding: '10px 24px', backgroundColor: 'rgba(52, 211, 153, 0.08)', borderBottom: '1px solid rgba(52, 211, 153, 0.2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '0.78rem', color: '#86EFAC' }}>
                            <span>
                                <strong>Auto-Scheduler:</strong> {waScheduler.campaign_ended ? 'Paused (Event Ended)' : `Active (every ${waScheduler.interval_hours || 12}h until paid or event ends ${waScheduler.event_end_date || '2026-12-31'})`}
                            </span>
                            <span>
                                Auto-Receipt on Donation: <strong>ENABLED</strong>
                            </span>
                        </div>
                    )}
                    {waRules.length > 0 && (
                        <div style={{ padding: '12px 24px', backgroundColor: 'rgba(0, 0, 0, 0.25)', borderBottom: '1px solid rgba(212, 175, 55, 0.12)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                            {waRules.map((rule) => (
                                <label
                                    key={rule.id}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        gap: '8px',
                                        padding: '8px 12px',
                                        borderRadius: '8px',
                                        backgroundColor: rule.is_enabled ? 'rgba(52, 211, 153, 0.08)' : 'rgba(255,255,255,0.03)',
                                        border: `1px solid ${rule.is_enabled ? 'rgba(52, 211, 153, 0.3)' : 'rgba(255,255,255,0.1)'}`,
                                        fontSize: '0.76rem',
                                        color: '#FFFBF3',
                                        cursor: 'pointer',
                                    }}
                                >
                                    <span style={{ fontWeight: 700 }}>{rule.title}</span>
                                    <input
                                        type="checkbox"
                                        checked={Boolean(rule.is_enabled)}
                                        onChange={() => handleToggleWaRule(rule)}
                                    />
                                </label>
                            ))}
                        </div>
                    )}

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                            <thead>
                                <tr style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', borderBottom: '1.5px solid rgba(212, 175, 55, 0.2)', textAlign: 'left' }}>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Donor Name</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Locality / Zone</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Promised Date</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Promised</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'right', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Outstanding</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Status</th>
                                    <th style={{ padding: '14px 18px', fontWeight: 800, color: '#D4AF37', textAlign: 'center', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>WhatsApp Engine</th>
                                </tr>
                            </thead>
                            <tbody>
                                {unpaidAccounts.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" style={{ padding: '48px 18px', textAlign: 'center', color: 'rgba(212, 175, 55, 0.5)' }}>
                                            No outstanding pledges logged. All donor commitments are fulfilled.
                                        </td>
                                    </tr>
                                ) : (
                                    unpaidAccounts.map((acc, idx) => (
                                        <tr key={acc.id || idx} style={{ borderBottom: '1px solid rgba(212, 175, 55, 0.1)', backgroundColor: idx % 2 === 0 ? 'rgba(255, 251, 243, 0.015)' : 'rgba(255, 251, 243, 0.035)' }}>
                                            <td style={{ padding: '16px 18px' }}>
                                                <div style={{ fontWeight: 800, color: '#FFFBF3' }}>{acc.donor_name}</div>
                                                <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>{acc.phone || 'No phone'}</div>
                                            </td>
                                            <td style={{ padding: '16px 18px', color: 'rgba(212, 175, 55, 0.85)' }}>
                                                {acc.zone || 'Field Ward'}
                                            </td>
                                            <td style={{ padding: '16px 18px' }}>
                                                {acc.due_date ? (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                        <span style={{ color: '#FFFBF3', fontWeight: 700, fontSize: '0.82rem' }}>{acc.due_date}</span>
                                                        {acc.is_overdue && (
                                                            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#F87171', backgroundColor: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.35)', padding: '2px 6px', borderRadius: '4px', width: 'fit-content' }}>
                                                                OVERDUE
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span style={{ color: 'rgba(212, 175, 55, 0.45)', fontSize: '0.78rem' }}>Not set</span>
                                                )}
                                            </td>
                                            <td style={{ padding: '16px 18px', textAlign: 'right', fontFamily: "'Playfair Display', serif", fontWeight: 700, color: '#FFFBF3', fontVariantNumeric: 'tabular-nums' }}>
                                                {formatIndianCurrency(acc.promised_amount)}
                                            </td>
                                            <td style={{ padding: '16px 18px', textAlign: 'right', fontFamily: "'Playfair Display', serif", fontWeight: 800, color: '#F87171', fontVariantNumeric: 'tabular-nums' }}>
                                                {formatIndianCurrency(acc.pending_amount)}
                                            </td>
                                            <td style={{ padding: '16px 18px' }}>
                                                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                    <span
                                                        style={{
                                                            display: 'inline-block',
                                                            width: 'fit-content',
                                                            padding: '3px 8px',
                                                            borderRadius: '6px',
                                                            fontSize: '0.75rem',
                                                            fontWeight: 800,
                                                            backgroundColor: acc.status === 'PARTIAL' ? 'rgba(245, 158, 11, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                                                            color: acc.status === 'PARTIAL' ? '#F59E0B' : '#F87171',
                                                            border: `1px solid ${acc.status === 'PARTIAL' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.35)'}`,
                                                        }}
                                                    >
                                                        {acc.status}
                                                    </span>
                                                    {acc.ml_recovery && (
                                                        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: acc.ml_recovery.recovery_percent >= 70 ? '#34D399' : '#FDE68A' }}>
                                                            ML Recovery: {acc.ml_recovery.recovery_percent}%
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td style={{ padding: '16px 18px', textAlign: 'center' }}>
                                                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                                    <ReminderTrigger
                                                        donorName={acc.donor_name}
                                                        balanceAmount={acc.pending_amount}
                                                        mobile={acc.phone}
                                                        compact={false}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMarkPledgePaid(acc)}
                                                        style={{ padding: '7px 10px', borderRadius: '6px', border: '1px solid rgba(52, 211, 153, 0.4)', backgroundColor: 'rgba(52, 211, 153, 0.12)', color: '#34D399', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer' }}
                                                    >
                                                        Mark Paid
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {waLogs.length > 0 && (
                        <div style={{ padding: '16px 24px', borderTop: '1px solid rgba(212, 175, 55, 0.15)', backgroundColor: 'rgba(0,0,0,0.2)' }}>
                            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#D4AF37', marginBottom: '10px', textTransform: 'uppercase' }}>
                                Recent WhatsApp Automation Queue &amp; Audit Log ({waLogs.length})
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '210px', overflowY: 'auto' }}>
                                {waLogs.slice(0, 8).map((log) => (
                                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '10px 12px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,0.03)', border: '1px solid rgba(212,175,55,0.12)', fontSize: '0.78rem' }}>
                                        <div style={{ minWidth: 0, flex: 1 }}>
                                            <div style={{ color: '#FFFBF3', fontWeight: 700 }}>
                                                {log.donor_name} <span style={{ color: 'rgba(212,175,55,0.6)', fontWeight: 500 }}>({log.rule_code})</span>
                                            </div>
                                            <div style={{ color: 'rgba(255,255,255,0.65)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {log.message_text}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                            <span style={{ fontSize: '0.68rem', fontWeight: 800, padding: '2px 7px', borderRadius: '4px', backgroundColor: 'rgba(52,211,153,0.15)', color: '#34D399' }}>
                                                {log.status}
                                            </span>
                                            {log.wa_link && (
                                                <a href={log.wa_link} target="_blank" rel="noreferrer" style={{ color: '#25D366', fontWeight: 700, textDecoration: 'none', fontSize: '0.75rem' }}>
                                                    Open WA ↗
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TAB 5: DISCREPANCY & REVIEW LOGS */}
            {activeTab === 'anomalies' && (
                <div
                    style={{
                        position: 'relative',
                        backgroundColor: 'rgba(26, 10, 4, 0.85)',
                        border: '1.5px solid rgba(212, 175, 55, 0.18)',
                        borderRadius: '0 0 20px 20px',
                        overflow: 'hidden',
                        boxShadow: '0 16px 40px rgba(0, 0, 0, 0.45)',
                    }}
                >
                    <div style={{ padding: '16px 24px', backgroundColor: 'rgba(255, 251, 243, 0.02)', borderBottom: '1px solid rgba(212, 175, 55, 0.15)' }}>
                        <h3 style={{ margin: 0, fontFamily: "'Playfair Display', serif", fontSize: '1.15rem', fontWeight: 800, color: '#FFFBF3' }}>
                            Discrepancy Review Queue
                        </h3>
                        <span style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                            Items flagged for committee review due to cash count variance
                        </span>
                    </div>

                    <div style={{ padding: '24px' }}>
                        {anomalies.length === 0 ? (
                            <div style={{ padding: '36px', textAlign: 'center', color: '#34D399', fontSize: '0.95rem', fontWeight: 700, backgroundColor: 'rgba(45, 138, 88, 0.1)', borderRadius: '14px', border: '1px solid rgba(45, 138, 88, 0.25)' }}>
                                ✓ All cash handovers are in perfect balance. No open discrepancies in the treasury vault.
                            </div>
                        ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                {anomalies.map((a, i) => (
                                    <div
                                        key={a.id || i}
                                        style={{
                                            border: '1px solid rgba(212, 175, 55, 0.2)',
                                            borderLeft: `5px solid ${a.severity_level === 'CRITICAL' ? '#F87171' : '#F59E0B'}`,
                                            padding: '16px 20px',
                                            borderRadius: '12px',
                                            backgroundColor: 'rgba(255, 251, 243, 0.03)',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                        }}
                                    >
                                        <div>
                                            <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#FFFBF3' }}>
                                                {a.reason_code?.replace(/_/g, ' ')}
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: 'rgba(212, 175, 55, 0.55)' }}>
                                                Record: {a.target_record_id} • {new Date(a.created_at || Date.now()).toLocaleString()}
                                            </div>
                                            {a.notes && <div style={{ fontSize: '0.8rem', color: 'rgba(212, 175, 55, 0.85)', marginTop: '4px' }}>{a.notes}</div>}
                                        </div>
                                        <span
                                            style={{
                                                padding: '4px 10px',
                                                borderRadius: '6px',
                                                fontSize: '0.75rem',
                                                fontWeight: 800,
                                                backgroundColor: a.review_status === 'RESOLVED_VALID' ? 'rgba(45, 138, 88, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                                                color: a.review_status === 'RESOLVED_VALID' ? '#34D399' : '#F59E0B',
                                                border: `1px solid ${a.review_status === 'RESOLVED_VALID' ? 'rgba(45, 138, 88, 0.35)' : 'rgba(245, 158, 11, 0.35)'}`,
                                            }}
                                        >
                                            {a.review_status === 'RESOLVED_VALID' ? 'RESOLVED' : 'REQUIRES REVIEW'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
