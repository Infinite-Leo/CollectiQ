import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAppUser, roleGuard } from '../middleware/auth.js';

const router = Router();

function requestId(value) {
    const id = String(value || randomUUID());
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw Object.assign(new Error('request_id must be a UUID'), { statusCode: 400 });
    return id;
}

async function rpc(name, args) {
    const { data, error } = await supabaseAdmin.rpc(name, args);
    if (error) throw error;
    return data;
}

router.get('/treasury-summary', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const [handovers, expenses, emergency] = await Promise.all([
            supabaseAdmin.from('cash_handover_registry').select('amount_declared, amount_verified, handover_status').eq('club_id', req.clubId),
            supabaseAdmin.from('expenses').select('amount, status').eq('club_id', req.clubId),
            supabaseAdmin.from('emergency_fund_ledger').select('balance_after').eq('club_id', req.clubId).order('created_at', { ascending: false }).limit(1),
        ]);
        for (const result of [handovers, expenses, emergency]) if (result.error) throw result.error;
        const rows = handovers.data || [];
        res.json({ data: {
            declared_cash_pending: rows.filter((r) => r.handover_status === 'SUBMITTED').reduce((sum, r) => sum + Number(r.amount_declared || 0), 0),
            reconciled_cash: rows.filter((r) => r.handover_status === 'RECONCILED').reduce((sum, r) => sum + Number(r.amount_verified || 0), 0),
            total_expenses: (expenses.data || []).reduce((sum, r) => sum + Number(r.amount || 0), 0),
            emergency_fund_balance: Number(emergency.data?.[0]?.balance_after || 0),
        } });
    } catch (err) { next(err); }
});

router.post('/handovers/:id/reconcile', roleGuard(['president', 'secretary', 'cashier']), requireAppUser, async (req, res, next) => {
    try {
        const result = await rpc('reconcile_cash_handover', {
            p_club_id: req.clubId,
            p_handover_id: req.params.id,
            p_cashier_id: req.appUserId,
            p_amount_verified: Number(req.body.amount_verified),
            p_actor_user_id: req.appUserId,
            p_request_id: requestId(req.body.request_id),
            p_action: req.body.action || 'RECONCILE',
            p_discrepancy_reason: req.body.discrepancy_reason || null,
            p_campaign_id: req.body.campaign_id || null,
        });
        res.json({ data: result });
    } catch (err) { next(err); }
});

router.post('/emergency-fund', roleGuard(['president', 'cashier']), requireAppUser, async (req, res, next) => {
    try {
        const result = await rpc('record_emergency_fund_entry', {
            p_club_id: req.clubId, p_campaign_id: req.body.campaign_id || null,
            p_entry_type: req.body.entry_type, p_amount: Number(req.body.amount),
            p_reason: req.body.reason, p_approved_by: req.appUserId,
            p_actor_user_id: req.appUserId, p_request_id: requestId(req.body.request_id),
        });
        res.status(201).json({ data: result });
    } catch (err) { next(err); }
});

router.post('/expenses/:id/adjust', roleGuard(['president', 'secretary', 'cashier']), requireAppUser, async (req, res, next) => {
    try {
        const result = await rpc('adjust_expense_atomic', {
            p_club_id: req.clubId, p_expense_id: req.params.id,
            p_adjustment_type: req.body.adjustment_type, p_signed_amount: Number(req.body.signed_amount),
            p_payment_mode: req.body.payment_mode || 'cash', p_notes: req.body.notes || null,
            p_logged_by: req.appUserId, p_actor_user_id: req.appUserId,
            p_request_id: requestId(req.body.request_id),
        });
        res.json({ data: result });
    } catch (err) { next(err); }
});

export default router;
