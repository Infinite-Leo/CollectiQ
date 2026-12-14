import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAppUser, roleGuard } from '../middleware/auth.js';

const router = Router();

// GET /api/fraud — List fraud flags
router.get('/', roleGuard(['president', 'cashier']), async (req, res, next) => {
    try {
        const { status, severity } = req.query;

        let query = supabaseAdmin
            .from('fraud_flags')
            .select('*, donations(receipt_number, amount), users!flagged_user_id(full_name)')
            .eq('club_id', req.clubId)
            .order('created_at', { ascending: false });

        if (status) query = query.eq('status', status);
        if (severity) query = query.eq('severity', severity);

        const { data, error } = await query;
        if (error) throw error;

        res.json({ data });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/fraud/:id — Resolve/dismiss a flag (president only)
router.patch('/:id', roleGuard(['president']), requireAppUser, async (req, res, next) => {
    try {
        const { status, resolution_notes } = req.body;
        if (!['open', 'investigating', 'resolved', 'dismissed'].includes(status)) {
            return res.status(400).json({ error: 'Invalid fraud flag status' });
        }

        const { data, error } = await supabaseAdmin
            .from('fraud_flags')
            .update({
                status,
                resolution_notes: resolution_notes || null,
                resolved_by: req.appUserId,
                resolved_at: new Date().toISOString(),
            })
            .eq('id', req.params.id)
            .eq('club_id', req.clubId)
            .select()
            .single();

        if (error) throw error;
        res.json({ data });
    } catch (err) {
        next(err);
    }
});

export default router;
