import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAppUser, roleGuard } from '../middleware/auth.js';

const router = Router();

router.post('/parse-chat', (req, res) => {
    const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
    if (!text) return res.status(400).json({ error: 'Input text string is required' });
    const amountMatch = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/i);
    const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) : 0;
    const lower = text.toLowerCase();
    const payment_mode = /upi|gpay|phonepe|paytm/.test(lower) ? 'UPI' : /bank|neft|rtgs|cheque/.test(lower) ? 'BANK_TRANSFER' : 'CASH';
    const payment_status = /pending|unpaid|due|बाकी|বাকি/.test(lower) ? 'PENDING' : 'PAID';
    return res.json({ success: true, parsed: { amount, payment_mode, payment_status, raw_text: text }, requires_confirmation: true });
});

router.post('/confirm', roleGuard(['president', 'secretary', 'collector']), requireAppUser, async (req, res, next) => {
    try {
        const { donor_id, donor_name, donor_phone, campaign_id, amount, promised_amount, payment_mode = 'CASH', payment_status = 'PAID', notes, idempotency_key } = req.body;
        const collected = Number(amount || 0);
        const promised = Number(promised_amount ?? collected);
        if (!Number.isFinite(collected) || collected < 0 || !Number.isFinite(promised) || promised <= 0 || collected > promised) return res.status(400).json({ error: 'Invalid collection amounts' });
        if (!['CASH', 'UPI', 'BANK_TRANSFER'].includes(payment_mode) || !['PAID', 'PARTIAL', 'PENDING'].includes(payment_status)) return res.status(400).json({ error: 'Invalid payment mode or status' });
        const requestKey = idempotency_key || randomUUID();
        let finalDonorId = donor_id;
        if (finalDonorId) {
            const { data, error } = await supabaseAdmin.from('donors').select('id').eq('id', finalDonorId).eq('club_id', req.clubId).maybeSingle();
            if (error) throw error;
            if (!data) return res.status(404).json({ error: 'Donor not found for this club' });
        } else {
            if (!donor_name?.trim()) return res.status(400).json({ error: 'donor_id or donor_name is required' });
            const { data, error } = await supabaseAdmin.from('donors').insert({ club_id: req.clubId, full_name: donor_name.trim(), phone: donor_phone || null }).select('id').single();
            if (error) throw error;
            finalDonorId = data.id;
        }
        let finalCampaignId = campaign_id;
        if (!finalCampaignId) {
            const { data, error } = await supabaseAdmin.from('events').select('id').eq('club_id', req.clubId).eq('status', 'active').order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (error) throw error;
            finalCampaignId = data?.id;
        }
        if (!finalCampaignId) return res.status(400).json({ error: 'An active campaign is required' });
        const { data, error } = await supabaseAdmin.from('collection_ledgers').insert({
            club_id: req.clubId, campaign_id: finalCampaignId, donor_id: finalDonorId, collector_id: req.appUserId,
            promised_amount: promised, collected_amount: collected, payment_status, payment_mode,
            idempotency_key: requestKey,
        }).select().single();
        if (error) {
            if (error.code === '23505') return res.status(409).json({ error: 'Collection already recorded for this idempotency key' });
            throw error;
        }
        res.status(201).json({ data, requires_confirmation: false });
    } catch (err) { next(err); }
});

router.get('/', async (req, res, next) => {
    try {
        let query = supabaseAdmin.from('collection_ledgers').select('*, donors(full_name, phone)').eq('club_id', req.clubId).order('created_at', { ascending: false });
        if (req.userRole === 'collector') query = query.eq('collector_id', req.appUserId);
        const { data, error } = await query;
        if (error) throw error;
        res.json({ data: data || [] });
    } catch (err) { next(err); }
});

export default router;
