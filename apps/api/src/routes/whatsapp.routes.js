import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';
import { inMemoryUnpaidPledges, settleUnpaidPledge } from './finance.routes.js';
import { predictRecoveryProbability } from '../services/pendingRecoveryService.js';
import {
    getAutomationRules,
    updateAutomationRule,
    evaluateAutomationCandidates,
    dispatchWhatsAppMessage,
    runAutomationSweep,
    getWhatsAppLogs,
    getSchedulerStatus,
} from '../services/whatsappService.js';

import { getFallbackFestivalName } from './events.routes.js';

const router = Router();

export async function getActiveEventMeta(clubId = null) {
    try {
        let q = supabaseAdmin
            .from('events')
            .select('id, club_id, name, end_date, status')
            .eq('status', 'active')
            .order('created_at', { ascending: false })
            .limit(1);
        if (clubId) q = q.eq('club_id', clubId);
        const { data } = await q.maybeSingle();
        if (data) {
            return {
                club_id: data.club_id || clubId,
                name: getFallbackFestivalName() || data.name || 'Community Festival 2026',
                end_date: data.end_date || '2026-12-31',
            };
        }
    } catch (err) {
        console.warn('Active event meta fallback:', err?.message);
    }
    return {
        club_id: clubId,
        name: getFallbackFestivalName() || 'Community Festival 2026',
        end_date: '2026-12-31',
    };
}

export async function fetchUnpaidPledgesWithRecovery() {
    let pledges = [...inMemoryUnpaidPledges];
    try {
        const { data: ledgers, error } = await supabaseAdmin
            .from('collection_ledgers')
            .select('id, promised_amount, collected_amount, payment_status, due_date, physical_address_raw, donors(full_name, phone)')
            .in('payment_status', ['PENDING', 'PARTIAL', 'pending', 'partial'])
            .limit(100);
        if (!error && ledgers && ledgers.length > 0) {
            const seen = new Set();
            const dbRows = ledgers.map((l) => {
                const name = l.donors?.full_name || 'Donor';
                seen.add(name.toLowerCase());
                const promised = Number(l.promised_amount || 0);
                const collected = Number(l.collected_amount || 0);
                return {
                    id: l.id,
                    donor_name: name,
                    phone: l.donors?.phone || '',
                    promised_amount: promised,
                    collected_amount: collected,
                    pending_amount: Math.max(0, promised - collected),
                    due_date: l.due_date || null,
                    zone: l.physical_address_raw || 'Field Ward',
                    status: (l.payment_status || 'PENDING').toUpperCase(),
                };
            });
            pledges = [...dbRows, ...pledges.filter((p) => !seen.has(p.donor_name?.toLowerCase()))];
        }
    } catch (err) {
        console.warn('WhatsApp unpaid fetch fallback:', err?.message);
    }
    return pledges.map((p) => ({
        ...p,
        ml_recovery: predictRecoveryProbability(p),
    }));
}

// GET /api/v1/whatsapp/rules
router.get('/rules', async (_req, res) => {
    res.json({ success: true, data: getAutomationRules() });
});

// PATCH /api/v1/whatsapp/rules/:id
router.patch('/rules/:id', roleGuard(['president', 'secretary', 'cashier']), async (req, res) => {
    const updated = updateAutomationRule(req.params.id, req.body || {});
    if (!updated) return res.status(404).json({ error: 'Automation rule not found' });
    res.json({ success: true, data: updated });
});

// GET /api/v1/whatsapp/scheduler-status
router.get('/scheduler-status', async (req, res) => {
    const eventMeta = await getActiveEventMeta(req.clubId);
    res.json({
        success: true,
        data: {
            ...getSchedulerStatus(),
            event_name: eventMeta.name,
            event_end_date: eventMeta.end_date,
        },
    });
});

// GET /api/v1/whatsapp/queue — Automated candidate queue matched against enabled rules & event end date
router.get('/queue', async (req, res, next) => {
    try {
        const pledges = await fetchUnpaidPledgesWithRecovery();
        const eventMeta = await getActiveEventMeta(req.clubId);
        const eventEndDate = req.query.event_end_date || eventMeta.end_date;
        const queue = evaluateAutomationCandidates({
            unpaidPledges: pledges,
            eventName: req.query.event_name || eventMeta.name,
            eventEndDate,
            lang: req.query.lang || 'en',
        });
        res.json({
            success: true,
            data: queue,
            count: queue.length,
            event_end_date: eventEndDate,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/whatsapp/send — Dispatch / log single WhatsApp message
router.post('/send', roleGuard(['president', 'secretary', 'cashier', 'collector']), async (req, res, next) => {
    try {
        const { donor_name, phone, message_text, rule_code, pledge_id } = req.body || {};
        if (!message_text) {
            return res.status(400).json({ error: 'message_text is required' });
        }
        const entry = await dispatchWhatsAppMessage({
            clubId: req.clubId,
            userId: req.appUserId,
            donor_name: donor_name || 'Donor',
            phone: phone || '',
            message_text,
            rule_code: rule_code || 'MANUAL_REMINDER',
            pledge_id: pledge_id || null,
        });
        res.status(201).json({ success: true, data: entry });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/whatsapp/settle-pledge — Mark pledge as paid & stop future reminders
router.post('/settle-pledge', roleGuard(['president', 'secretary', 'cashier', 'collector']), async (req, res) => {
    const { donor_name, phone } = req.body || {};
    const settled = settleUnpaidPledge({ donor_name, phone });
    res.json({
        success: true,
        settled_count: settled,
        message: `Stopped future WhatsApp reminders for ${donor_name || 'donor'}.`,
    });
});

// POST /api/v1/whatsapp/run-automation — Trigger automated batch reminder sweep (bounded by event end date)
router.post('/run-automation', roleGuard(['president', 'secretary', 'cashier', 'collector']), async (req, res, next) => {
    try {
        const pledges = await fetchUnpaidPledgesWithRecovery();
        const eventMeta = await getActiveEventMeta(req.clubId);
        const eventEndDate = req.body?.event_end_date || eventMeta.end_date;
        const result = await runAutomationSweep({
            clubId: req.clubId,
            userId: req.appUserId,
            unpaidPledges: pledges,
            eventName: req.body?.event_name || eventMeta.name,
            eventEndDate,
            lang: req.body?.lang || 'en',
        });
        res.json({
            success: true,
            data: result,
            message: result.campaign_ended
                ? `Campaign ended (${eventEndDate}) — automated pending reminders stopped.`
                : `WhatsApp sweep evaluated ${result.evaluated_count} account(s): ${result.dispatched_count} queued/sent, ${result.skipped_duplicate_count} skipped (already notified today).`,
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/whatsapp/logs
router.get('/logs', async (req, res, next) => {
    try {
        const logs = await getWhatsAppLogs(req.clubId);
        res.json({ success: true, data: logs });
    } catch (err) {
        next(err);
    }
});

export default router;
