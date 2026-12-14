import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAppUser, roleGuard } from '../middleware/auth.js';
import { PAYMENT_MODES, PAYMENT_STATUSES } from '../constants/paymentModes.js';
import { recordCashHandoverFromCollection, recordLiveCollection, recordUnpaidPledge, settleUnpaidPledge } from './finance.routes.js';
import { sendAutoReceiptWhatsApp } from '../services/whatsappService.js';
import { getFallbackFestivalName } from './events.routes.js';

const router = Router();

function isReceiptConflict(error) {
    if (error?.code !== '23505') return false;

    const receiptMarkers = [
        error.constraint,
        error.message,
        error.details,
        error.hint,
    ].filter(Boolean);

    return receiptMarkers.some((value) => value.toLowerCase().includes('receipt'));
}

async function getNextReceiptNumber(clubId, eventId) {
    const { data, error } = await supabaseAdmin
        .rpc('next_receipt_number', { p_club_id: clubId, p_event_id: eventId });

    if (error) {
        console.error('Receipt number generation error:', error);
        throw error;
    }

    return data;
}

async function insertDonationWithRetry(supabase, payload, maxAttempts = 3) {
    let lastError;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const receiptNumber = await getNextReceiptNumber(payload.club_id, payload.event_id);
        const { data, error } = await supabase
            .from('donations')
            .insert({
                ...payload,
                receipt_number: receiptNumber,
            })
            .select()
            .single();

        if (!error) {
            return data;
        }

        if (!isReceiptConflict(error) || attempt === maxAttempts) {
            console.error('Donation insert error:', error);
            throw error;
        }

        lastError = error;
    }

    throw lastError;
}

// POST /api/donations — Record a new donation (transactional)
router.post('/', roleGuard(['president', 'secretary', 'collector']), requireAppUser, async (req, res, next) => {
    try {
        const {
            event_id, donor_id, zone_id, house_id,
            amount, promised_amount, payment_mode, payment_status, due_date, lang = 'en', event_name = null,
            idempotency_key, notes, collection_lat, collection_lng, device_id,
        } = req.body;

        const normalizedStatus = (payment_status || PAYMENT_STATUSES.PAID).toLowerCase();
        const dbStatus = normalizedStatus === 'pending' || normalizedStatus === 'due'
            ? PAYMENT_STATUSES.DUE
            : normalizedStatus === 'partial'
                ? PAYMENT_STATUSES.DUE
                : PAYMENT_STATUSES.PAID;

        // Ensure event_id exists
        let finalEventId = event_id;
        if (!finalEventId) {
            const { data: activeEvent, error: eventErr } = await supabaseAdmin
                .from('events')
                .select('id')
                .eq('club_id', req.clubId)
                .eq('status', 'active')
                .order('created_at', { ascending: false })
                .limit(1)
                .single();

            if (eventErr || !activeEvent) {
                return res.status(400).json({ error: 'No active event found. Please create or start an event first.' });
            }
            finalEventId = activeEvent.id;
        }

        // Insert donation (gracefully handle pre-00010 DBs without due_date column)
        const baseDonationPayload = {
            club_id: req.clubId,
            event_id: finalEventId,
            donor_id,
            collector_id: req.appUserId,
            zone_id: zone_id || null,
            house_id: house_id || null,
            amount,
            payment_mode: payment_mode || PAYMENT_MODES.CASH,
            payment_status: dbStatus,
            idempotency_key: idempotency_key || null,
            notes: notes || null,
            collection_lat: collection_lat || null,
            collection_lng: collection_lng || null,
            device_id: device_id || null,
            ...(due_date ? { due_date } : {}),
        };

        let data;
        try {
            data = await insertDonationWithRetry(supabaseAdmin, baseDonationPayload);
        } catch (insertErr) {
            if (due_date) {
                const { due_date: _ignoredDue, ...legacyPayload } = baseDonationPayload;
                data = await insertDonationWithRetry(supabaseAdmin, legacyPayload);
            } else {
                throw insertErr;
            }
        }

        // Mark house as collected if applicable
        if (house_id) {
            await supabaseAdmin
                .from('houses')
                .update({ is_collected: true })
                .eq('id', house_id)
                .eq('club_id', req.clubId);
        }

        const collectorName = req.appUser?.full_name || 'Field Collector';
        const recNum = data?.receipt_number || `REC-${Date.now().toString().slice(-6)}`;

        // Fetch donor name if known
        let donorFullName = req.body.donor_name || 'Anonymous Donor';
        if (donor_id && !req.body.donor_name) {
            try {
                const { data: dRow } = await supabaseAdmin.from('donors').select('full_name, phone').eq('id', donor_id).single();
                if (dRow?.full_name) donorFullName = dRow.full_name;
            } catch (ignore) { }
        }

        // 1. Immediately reflect into Cashier Live Collections Register
        recordLiveCollection({
            id: data?.id || 'don-' + Date.now(),
            receipt_number: recNum,
            donor_name: donorFullName,
            phone: req.body.phone || '',
            collector_id: req.appUserId,
            collector_name: collectorName,
            amount: Number(amount) || 0,
            promised_amount: Number(promised_amount) || Number(amount) || 0,
            payment_mode: (payment_mode || 'CASH').toUpperCase(),
            payment_status: (payment_status || 'PAID').toUpperCase(),
            due_date: due_date || null,
            notes: notes || '',
            zone: 'Ward Zone',
            created_at: data?.created_at || new Date().toISOString(),
        });

        // 2. If Cash collection with amount > 0 and status is PAID or PARTIAL, automatically update Cashier Handover queue
        const upperMode = (payment_mode || 'CASH').toUpperCase();
        const upperStatus = (payment_status || 'PAID').toUpperCase();

        if (upperMode === 'CASH' && (upperStatus === 'PAID' || upperStatus === 'PARTIAL') && Number(amount) > 0) {
            await recordCashHandoverFromCollection({
                club_id: req.clubId,
                collector_id: req.appUserId,
                collector_name: collectorName,
                amount: Number(amount),
                notes: `Donation Receipt ${recNum}: ₹${amount} (${donorFullName})`,
                zone: 'Ward Zone',
            });
        }

        // 3. If PENDING, DUE, or PARTIAL, register in Cashier Unpaid Pledges tracker; if PAID, stop reminders
        if (upperStatus === 'PENDING' || upperStatus === 'DUE' || upperStatus === 'PARTIAL') {
            const totalPromised = Number(promised_amount) || Number(amount) || 0;
            const paidNow = upperStatus === 'PARTIAL' ? Number(amount) || 0 : 0;
            recordUnpaidPledge({
                id: 'pledge-' + Date.now(),
                donor_name: donorFullName,
                phone: req.body.phone || '',
                promised_amount: totalPromised,
                collected_amount: paidNow,
                pending_amount: Math.max(0, totalPromised - paidNow),
                due_date: due_date || null,
                zone: 'Ward Zone',
                status: upperStatus === 'DUE' ? 'PENDING' : upperStatus,
                last_reminder: 'Just now',
                notes: notes || 'Direct donation entry',
            });
        } else if (upperStatus === 'PAID') {
            settleUnpaidPledge({ donor_name: donorFullName, phone: req.body.phone || '' });
            if (donor_id) {
                try {
                    await supabaseAdmin
                        .from('collection_ledgers')
                        .update({ payment_status: 'PAID' })
                        .eq('donor_id', donor_id)
                        .neq('payment_status', 'PAID');
                } catch {}
            }
        }

        // 4. Auto-send / queue WhatsApp digital receipt when donor donates
        let whatsappReceipt = null;
        if ((upperStatus === 'PAID' || upperStatus === 'PARTIAL') && Number(amount) > 0) {
            whatsappReceipt = await sendAutoReceiptWhatsApp({
                clubId: req.clubId,
                userId: req.appUserId,
                donor_name: donorFullName,
                phone: req.body.phone || '',
                amount: Number(amount),
                receipt_number: data.receipt_number,
                payment_mode: upperMode,
                payment_status: upperStatus,
                event_name: event_name || getFallbackFestivalName(),
                lang,
            }).catch(() => null);
        }

        res.status(201).json({ data, receipt_number: data.receipt_number, whatsapp_receipt: whatsappReceipt });
    } catch (err) {
        next(err);
    }
});

// GET /api/donations — List donations (paginated, filtered)
router.get('/', roleGuard(['president', 'secretary', 'cashier', 'collector']), async (req, res, next) => {
    try {
        const { event_id, payment_status, payment_mode, collector_id, page = 1, limit = 50 } = req.query;

        // We use the admin client for the relational joins here, but preserve
        // the same visibility rules as the database policies.
        let query = supabaseAdmin
            .from('donations')
            .select('*, donors(full_name), users!collector_id(full_name), zones(name)', { count: 'exact' })
            .eq('club_id', req.clubId)
            .eq('is_void', false)
            .order('collected_at', { ascending: false })
            .range((page - 1) * limit, page * limit - 1);

        if (req.userRole === 'collector') {
            if (!req.appUserId) {
                return res.status(403).json({ error: 'User profile is not provisioned for this account yet' });
            }
            query = query.eq('collector_id', req.appUserId);
        }

        if (event_id) query = query.eq('event_id', event_id);
        if (payment_status) query = query.eq('payment_status', payment_status);
        if (payment_mode) query = query.eq('payment_mode', payment_mode);
        if (collector_id) query = query.eq('collector_id', collector_id);

        const { data, error, count } = await query;
        if (error) throw error;

        res.json({ data, total: count, page: +page, limit: +limit });
    } catch (err) {
        next(err);
    }
});

// POST /api/donations/:id/void — Void a donation (president/cashier)
router.post('/:id/void', roleGuard(['president', 'cashier']), requireAppUser, async (req, res, next) => {
    try {
        const fallbackReason = req.userRole === 'cashier' ? 'Voided by cashier' : 'Voided by president';

        const { data, error } = await supabaseAdmin
            .rpc('void_donation', {
                p_club_id: req.clubId,
                p_donation_id: req.params.id,
                p_adjusted_by_user_id: req.appUserId,
                p_reason: req.body.reason || fallbackReason,
            });

        if (error) throw error;

        res.json({
            data: Array.isArray(data) ? data[0] : data,
            message: 'Donation voided successfully',
        });
    } catch (err) {
        next(err);
    }
});

export default router;
