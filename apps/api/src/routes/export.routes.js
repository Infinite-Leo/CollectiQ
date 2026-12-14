import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';

const router = Router();

router.get('/donations', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const { data, error } = await supabaseAdmin.from('donations').select('receipt_number, amount, payment_mode, payment_status, collected_at, donors(full_name, phone)').eq('club_id', req.clubId).eq('is_void', false).order('collected_at', { ascending: false });
        if (error) throw error;
        const headers = ['receipt_number', 'amount', 'payment_mode', 'payment_status', 'collected_at', 'donor_name', 'donor_phone'];
        const csv = [headers.join(','), ...(data || []).map((row) => [row.receipt_number, row.amount, row.payment_mode, row.payment_status, row.collected_at, row.donors?.full_name, row.donors?.phone].map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))].join('\n');
        res.type('text/csv').send(csv);
    } catch (err) { next(err); }
});

export default router;
