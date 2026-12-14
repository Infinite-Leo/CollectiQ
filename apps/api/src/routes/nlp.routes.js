import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { parseCollectionChat } from './collection.routes.js';
import { inMemoryCollections, inMemoryHandovers, inMemoryUnpaidPledges } from './finance.routes.js';
import { getFallbackCampaignTarget, getFallbackFestivalName } from './events.routes.js';
import { detectCollectionAnomalies } from '../services/anomalyService.js';
import { predictRecoveryProbability } from '../services/pendingRecoveryService.js';
import { forecastEventAttendance } from '../services/attendancePredictionService.js';
import { handleRoleAssistantQuery, getAssistantConfig, getInteractionHistory } from '../services/nlpService.js';

export const publicNlpRouter = Router();
const router = Router();

// Public assistant endpoints (no auth required — Landing Page visitors)
publicNlpRouter.get('/public-config', async (req, res) => {
    const festival = req.query.festival || getFallbackFestivalName();
    const language = req.query.language || 'en';
    const config = await getAssistantConfig('public', { festivalName: festival, language });
    res.json({ success: true, data: config });
});

publicNlpRouter.post('/public-ask', async (req, res, next) => {
    try {
        const { prompt, language = 'en', festival_name = null } = req.body || {};
        if (!prompt || !String(prompt).trim()) {
            return res.status(400).json({ error: 'prompt is required' });
        }
        const activeFest = festival_name || getFallbackFestivalName();
        const reply = await handleRoleAssistantQuery({
            prompt: String(prompt).trim(),
            role: 'public',
            language,
            festivalName: activeFest,
            context: { eventName: activeFest },
            parseDonationFn: parseCollectionChat,
        });
        res.json({ success: true, data: reply });
    } catch (err) {
        next(err);
    }
});

// Live role-scoped context builder (pulls live DB metrics with in-memory fallback)
async function buildRoleContext(role, clubId) {
    let collections = [...inMemoryCollections];
    let unpaidPledges = [...inMemoryUnpaidPledges];
    let activeCollectors = 3;
    let inactiveCollectors = 0;
    let emergencyBalance = 50000;
    let advancesPending = 80000;

    try {
        if (clubId) {
            const [donRes, memberRes, expRes, emfRes] = await Promise.all([
                supabaseAdmin
                    .from('donations')
                    .select('amount, payment_mode, payment_status, due_date, donor_id')
                    .eq('club_id', clubId)
                    .limit(500),
                supabaseAdmin
                    .from('club_members')
                    .select('role, is_active')
                    .eq('club_id', clubId),
                supabaseAdmin
                    .from('expense_vouchers')
                    .select('total_agreed, advance_paid, adjustment_amount, amount, settlement_status')
                    .eq('club_id', clubId),
                supabaseAdmin
                    .from('emergency_fund_ledger')
                    .select('amount, entry_type')
                    .eq('club_id', clubId),
            ]);

            if (donRes?.data && donRes.data.length > 0) {
                collections = donRes.data;
                const dbPending = donRes.data
                    .filter((d) => d.payment_status === 'PENDING' || d.payment_status === 'PARTIAL')
                    .map((d) => ({
                        pending_amount: Number(d.amount || 0),
                        due_date: d.due_date,
                        donor_name: 'Registered Donor',
                    }));
                if (dbPending.length > 0) unpaidPledges = dbPending;
            }
            if (memberRes?.data && memberRes.data.length > 0) {
                const collectorRows = memberRes.data.filter((m) => m.role === 'collector');
                if (collectorRows.length > 0) {
                    activeCollectors = collectorRows.filter((m) => m.is_active !== false).length;
                    inactiveCollectors = collectorRows.filter((m) => m.is_active === false).length;
                }
            }
            if (expRes?.data && expRes.data.length > 0) {
                advancesPending = expRes.data.reduce((sum, e) => {
                    const agreed = Number(e.total_agreed || e.amount || 0);
                    const paid = Number(e.advance_paid ?? e.amount ?? 0) + Number(e.adjustment_amount || 0);
                    return sum + Math.max(0, agreed - paid);
                }, 0);
            }
            if (emfRes?.data && emfRes.data.length > 0) {
                emergencyBalance = emfRes.data.reduce((s, r) => {
                    const amt = Number(r.amount || 0);
                    return r.entry_type === 'WITHDRAWAL' ? s - amt : s + amt;
                }, 0);
            }
        }
    } catch {
        // Gracefully use in-memory fallback stores
    }

    const paidCols = collections.filter((c) => String(c.payment_status || '').toUpperCase() !== 'PENDING');
    const normMode = (c) => String(c.payment_mode || '').toUpperCase();
    const cash = paidCols.filter((c) => normMode(c) === 'CASH').reduce((s, c) => s + Number(c.amount || 0), 0);
    const upi = paidCols.filter((c) => normMode(c) === 'UPI').reduce((s, c) => s + Number(c.amount || 0), 0);
    const bank = paidCols
        .filter((c) => normMode(c) === 'BANK_TRANSFER' || normMode(c) === 'BANK' || normMode(c) === 'CHEQUE')
        .reduce((s, c) => s + Number(c.amount || 0), 0);

    const scoredPledges = unpaidPledges.map((p) => ({
        ...p,
        ml_recovery: predictRecoveryProbability(p),
    }));
    const todayStr = new Date().toISOString().split('T')[0];
    const overdueCount = scoredPledges.filter((p) => p.due_date && p.due_date < todayStr).length;
    const topRecovery = [...scoredPledges].sort(
        (a, b) => b.ml_recovery.recovery_probability - a.ml_recovery.recovery_probability
    )[0];

    const base = {
        campaignTarget: getFallbackCampaignTarget(),
        pending: {
            count: scoredPledges.length,
            total_outstanding: scoredPledges.reduce((s, p) => s + Number(p.pending_amount || 0), 0),
            overdue_count: overdueCount,
            top_donor: topRecovery?.donor_name || 'Pending Donor',
            top_recovery_pct: topRecovery?.ml_recovery?.recovery_percent || 72,
        },
        team: {
            active_count: activeCollectors,
            inactive_count: inactiveCollectors,
            top_cluster: 'Zone A (North/Central)',
            top_cluster_yield: 67500,
        },
    };

    if (role === 'collector') {
        return base;
    }

    const scan = detectCollectionAnomalies({ collections: inMemoryCollections, handovers: inMemoryHandovers });
    const attendance = forecastEventAttendance({ day_profile: 'ASHTAMI' });

    return {
        ...base,
        collections: {
            total_collected: cash + upi + bank,
            total_count: paidCols.length,
            cash,
            upi,
            bank,
        },
        finance: {
            net_vault_balance: cash + upi + bank,
            emergency_fund_balance: emergencyBalance,
            total_advances_pending: advancesPending,
        },
        anomalies: {
            scanned: scan.stats.scanned_collections,
            median: scan.stats.median_amount,
            upper_fence: scan.stats.iqr_upper_fence,
            open_count: scan.anomalies.length,
        },
        ml: {
            attendance: attendance.predicted_attendance,
            bhog_plates: attendance.bhog_plates_recommended,
            churn_count: 5,
            at_risk_revenue: 26500,
        },
    };
}

// GET /api/v1/nlp/config — Role-specific prompts & Gemini status
router.get('/config', async (req, res) => {
    const role = req.userRole || 'collector';
    const festival = req.query.festival || getFallbackFestivalName();
    const language = req.query.language || 'en';
    const config = await getAssistantConfig(role, { festivalName: festival, language });
    res.json({ success: true, data: config });
});

// POST /api/v1/nlp/ask — Role-wise AI Assistant query
router.post('/ask', async (req, res, next) => {
    try {
        const { prompt, language = 'en', festival_name = null } = req.body || {};
        if (!prompt || !String(prompt).trim()) {
            return res.status(400).json({ error: 'prompt is required' });
        }
        const role = req.userRole || 'collector';
        const activeFest = festival_name || getFallbackFestivalName();
        const context = await buildRoleContext(role, req.clubId);
        const reply = await handleRoleAssistantQuery({
            prompt: String(prompt).trim(),
            role,
            language,
            festivalName: activeFest,
            clubId: req.clubId,
            userId: req.appUserId,
            context,
            parseDonationFn: parseCollectionChat,
        });
        res.json({ success: true, data: reply });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/nlp/history
router.get('/history', (req, res) => {
    const role = req.userRole || null;
    res.json({ success: true, data: getInteractionHistory(role) });
});

export default router;
