import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';
import { getFallbackCampaignTarget } from './events.routes.js';

const router = Router();

// Fallback in-memory store for development/offline mode if DB table isn't migrated yet
export let inMemoryHandovers = [
    {
        id: 'hnd-001',
        collector_id: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
        collector_name: 'Souvik Mukherjee',
        cashier_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        amount_declared: 18500,
        amount_verified: null,
        discrepancy_detected: false,
        handover_status: 'SUBMITTED',
        submitted_at: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
        reconciled_at: null,
        zone: 'Ballygunge & Gariahat',
        notes: 'Ward 85 field collections (Cash batches #1 to #12)',
    },
    {
        id: 'hnd-002',
        collector_id: 'd4e5f6a7-b8c9-0123-defa-234567890123',
        collector_name: 'Debabrata Das',
        cashier_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        amount_declared: 12000,
        amount_verified: null,
        discrepancy_detected: false,
        handover_status: 'SUBMITTED',
        submitted_at: new Date(Date.now() - 75 * 60 * 1000).toISOString(),
        reconciled_at: null,
        zone: 'Salt Lake Sector V',
        notes: 'Commercial blocks AA to AE collection receipts',
    },
    {
        id: 'hnd-003',
        collector_id: 'e5f6a7b8-c9d0-1234-efab-345678901234',
        collector_name: 'Pritam Mondal',
        cashier_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
        amount_declared: 25000,
        amount_verified: 25000,
        discrepancy_detected: false,
        handover_status: 'RECONCILED',
        submitted_at: new Date(Date.now() - 240 * 60 * 1000).toISOString(),
        reconciled_at: new Date(Date.now() - 210 * 60 * 1000).toISOString(),
        zone: 'Behala Chowrasta',
        notes: 'Morning shift collections',
    }
];

export let inMemoryCollections = [
    {
        id: 'col-001',
        receipt_number: 'REC-982341',
        donor_name: 'Dr. Subir Karmakar',
        phone: '+91 98305 67890',
        collector_name: 'Souvik Mukherjee',
        collector_id: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
        amount: 5000,
        payment_mode: 'UPI',
        payment_status: 'PAID',
        notes: 'Pandal sponsor donation via QR',
        zone: 'Ballygunge',
        created_at: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    },
    {
        id: 'col-002',
        receipt_number: 'REC-982342',
        donor_name: 'Amitava Roy Chowdhury',
        phone: '+91 98310 12345',
        collector_name: 'Souvik Mukherjee',
        collector_id: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
        amount: 2500,
        payment_mode: 'CASH',
        payment_status: 'PAID',
        notes: 'Ward 85 household collection receipt',
        zone: 'Gariahat',
        created_at: new Date(Date.now() - 40 * 60 * 1000).toISOString(),
    },
    {
        id: 'col-003',
        receipt_number: 'REC-982343',
        donor_name: 'Shyamal Sen & Sons',
        phone: '+91 98301 99887',
        collector_name: 'Debabrata Das',
        collector_id: 'd4e5f6a7-b8c9-0123-defa-234567890123',
        amount: 15000,
        payment_mode: 'BANK_TRANSFER',
        payment_status: 'PAID',
        notes: 'Corporate banner sponsorship NEFT transfer',
        zone: 'Salt Lake Sector V',
        created_at: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
    },
    {
        id: 'col-004',
        receipt_number: 'REC-982344',
        donor_name: 'Debjani Mukherjee',
        phone: '+91 98312 98765',
        collector_name: 'Souvik Mukherjee',
        collector_id: 'c3d4e5f6-a7b8-9012-cdef-123456789012',
        amount: 2000,
        payment_mode: 'UPI',
        payment_status: 'PAID',
        notes: 'Bhog contribution via PhonePe',
        zone: 'Ballygunge',
        created_at: new Date(Date.now() - 110 * 60 * 1000).toISOString(),
    },
    {
        id: 'col-005',
        receipt_number: 'REC-982345',
        donor_name: 'Pratik Sengupta',
        phone: '+91 91234 56789',
        collector_name: 'Pritam Mondal',
        collector_id: 'e5f6a7b8-c9d0-1234-efab-345678901234',
        amount: 1000,
        promised_amount: 4000,
        payment_mode: 'CASH',
        payment_status: 'PARTIAL',
        notes: 'First installment paid in cash, balance ₹3000 due',
        zone: 'Bangur Avenue',
        created_at: new Date(Date.now() - 180 * 60 * 1000).toISOString(),
    }
];

export let inMemoryUnpaidPledges = [
    {
        id: 'acc-1',
        donor_name: 'Dr. Subir Karmakar',
        phone: '+91 98305 67890',
        promised_amount: 7500,
        collected_amount: 0,
        pending_amount: 7500,
        due_date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        zone: 'Ballygunge',
        status: 'PENDING',
        last_reminder: '2 days ago',
        notes: 'Requested collector to visit on Sunday morning',
    },
    {
        id: 'acc-2',
        donor_name: 'Debjani Mukherjee',
        phone: '+91 98312 98765',
        promised_amount: 5000,
        collected_amount: 0,
        pending_amount: 5000,
        due_date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        zone: 'Salt Lake Sector V',
        status: 'PENDING',
        last_reminder: 'Never',
        notes: 'Commercial shopkeeper donation pledge',
    },
    {
        id: 'acc-3',
        donor_name: 'Pratik Sengupta',
        phone: '+91 91234 56789',
        promised_amount: 4000,
        collected_amount: 1000,
        pending_amount: 3000,
        due_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        zone: 'Bangur Avenue',
        status: 'PARTIAL',
        last_reminder: 'Yesterday',
        notes: 'Balance ₹3000 promised after Panchami',
    },
    {
        id: 'acc-4',
        donor_name: 'Suman Roychowdhury',
        phone: '+91 94330 11223',
        promised_amount: 2500,
        collected_amount: 0,
        pending_amount: 2500,
        due_date: new Date().toISOString().split('T')[0],
        zone: 'Behala',
        status: 'PENDING',
        last_reminder: '3 days ago',
        notes: 'Sent WhatsApp reminder',
    }
];

let inMemoryAnomalies = [];

/**
 * Automatically creates or aggregates cash handover batch for Cashier Desk
 * when a collector receives cash on the street.
 */
export async function recordCashHandoverFromCollection({
    club_id,
    collector_id,
    collector_name = 'Field Collector',
    amount = 0,
    notes = '',
    zone = 'Field Collection',
}) {
    const numAmount = Number(amount);
    if (!numAmount || numAmount <= 0) return null;

    const cashierId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

    // Find if collector already has an open SUBMITTED batch
    const existingIndex = inMemoryHandovers.findIndex(
        (h) => h.collector_id === collector_id && h.handover_status === 'SUBMITTED'
    );

    let updatedOrNew = null;

    if (existingIndex !== -1) {
        inMemoryHandovers[existingIndex].amount_declared += numAmount;
        inMemoryHandovers[existingIndex].notes = `${inMemoryHandovers[existingIndex].notes}; Added ₹${numAmount} (${notes || 'Receipt'})`;
        inMemoryHandovers[existingIndex].submitted_at = new Date().toISOString();
        updatedOrNew = inMemoryHandovers[existingIndex];

        if (updatedOrNew.id && !updatedOrNew.id.startsWith('hnd-temp-')) {
            try {
                await supabaseAdmin
                    .from('cash_handover_registry')
                    .update({
                        amount_declared: updatedOrNew.amount_declared,
                    })
                    .eq('id', updatedOrNew.id);
            } catch (err) {
                console.warn('DB handover update notice:', err?.message);
            }
        }
    } else {
        const newHnd = {
            id: 'hnd-' + Date.now(),
            collector_id: collector_id || 'c-field-' + Date.now(),
            collector_name: collector_name || 'Field Collector',
            cashier_id: cashierId,
            amount_declared: numAmount,
            amount_verified: null,
            discrepancy_detected: false,
            handover_status: 'SUBMITTED',
            submitted_at: new Date().toISOString(),
            reconciled_at: null,
            zone: zone || 'Field Collection',
            notes: notes || `Direct field cash receipt batch: ₹${numAmount}`,
        };

        try {
            const { data } = await supabaseAdmin
                .from('cash_handover_registry')
                .insert({
                    collector_id: collector_id,
                    cashier_id: cashierId,
                    amount_declared: numAmount,
                    handover_status: 'SUBMITTED',
                })
                .select()
                .single();
            if (data?.id) newHnd.id = data.id;
        } catch (dbErr) {
            console.warn('DB handover insert fallback:', dbErr?.message);
        }

        inMemoryHandovers.unshift(newHnd);
        updatedOrNew = newHnd;
    }

    return updatedOrNew;
}

/**
 * Stores recorded collection in live cashier collections registry.
 */
export function recordLiveCollection(collectionItem) {
    if (!collectionItem) return;
    const item = {
        id: collectionItem.id || 'col-' + Date.now(),
        receipt_number: collectionItem.receipt_number || `REC-${Date.now().toString().slice(-6)}`,
        donor_name: collectionItem.donor_name || 'Anonymous Donor',
        phone: collectionItem.phone || '',
        collector_name: collectionItem.collector_name || 'Field Collector',
        collector_id: collectionItem.collector_id || null,
        amount: Number(collectionItem.amount) || 0,
        promised_amount: Number(collectionItem.promised_amount) || Number(collectionItem.amount) || 0,
        payment_mode: (collectionItem.payment_mode || 'CASH').toUpperCase(),
        payment_status: (collectionItem.payment_status || 'PAID').toUpperCase(),
        due_date: collectionItem.due_date || null,
        notes: collectionItem.notes || '',
        zone: collectionItem.zone || collectionItem.physical_address_raw || 'Field Ward',
        created_at: collectionItem.created_at || new Date().toISOString(),
    };
    inMemoryCollections.unshift(item);
    return item;
}

/**
 * Stores unpaid/partial pledge into cashier unpaid pledge tracker.
 */
export function recordUnpaidPledge(pledgeItem) {
    if (!pledgeItem) return;
    const existingIdx = inMemoryUnpaidPledges.findIndex(
        p => p.donor_name?.toLowerCase() === pledgeItem.donor_name?.toLowerCase() ||
            (pledgeItem.phone && p.phone === pledgeItem.phone)
    );
    const item = {
        id: pledgeItem.id || 'acc-' + Date.now(),
        donor_name: pledgeItem.donor_name || 'Anonymous Donor',
        phone: pledgeItem.phone || '+91 98300 00000',
        promised_amount: Number(pledgeItem.promised_amount) || 0,
        collected_amount: Number(pledgeItem.collected_amount) || 0,
        pending_amount: Number(pledgeItem.pending_amount) ?? Math.max(0, Number(pledgeItem.promised_amount || 0) - Number(pledgeItem.collected_amount || 0)),
        due_date: pledgeItem.due_date || null,
        zone: pledgeItem.zone || 'Field Ward',
        status: (pledgeItem.status || 'PENDING').toUpperCase(),
        last_reminder: pledgeItem.last_reminder || 'Just now',
        notes: pledgeItem.notes || 'Recorded via Collector Canvas',
    };
    if (existingIdx !== -1) {
        inMemoryUnpaidPledges[existingIdx] = { ...inMemoryUnpaidPledges[existingIdx], ...item };
    } else {
        inMemoryUnpaidPledges.unshift(item);
    }
    return item;
}

/**
 * Settles/removes unpaid pledge once the donor completes payment so regular reminders stop.
 */
export function settleUnpaidPledge({ donor_name, phone } = {}) {
    const normName = (donor_name || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').replace(/[^0-9]/g, '').slice(-10);
    let settledCount = 0;

    for (let i = inMemoryUnpaidPledges.length - 1; i >= 0; i--) {
        const p = inMemoryUnpaidPledges[i];
        const pPhone = String(p.phone || '').replace(/[^0-9]/g, '').slice(-10);
        const matchName = normName && p.donor_name?.trim().toLowerCase() === normName;
        const matchPhone = cleanPhone && pPhone && pPhone === cleanPhone;
        if (matchName || matchPhone) {
            inMemoryUnpaidPledges.splice(i, 1);
            settledCount += 1;
        }
    }
    return settledCount;
}

// GET /api/v1/finance/handovers
// Returns all handover submissions for the Cashier desk
router.get('/handovers', async (req, res, next) => {
    try {
        let handovers = [];

        try {
            const { data, error } = await supabaseAdmin
                .from('cash_handover_registry')
                .select('*')
                .order('submitted_at', { ascending: false });

            if (!error && data && data.length > 0) {
                // Fetch collector names
                const userIds = [...new Set(data.map((h) => h.collector_id).filter(Boolean))];
                let userMap = new Map();
                if (userIds.length > 0) {
                    const { data: users } = await supabaseAdmin
                        .from('users')
                        .select('id, full_name')
                        .in('id', userIds);
                    userMap = new Map((users || []).map((u) => [u.id, u.full_name]));
                }

                handovers = data.map((h) => ({
                    ...h,
                    collector_name: userMap.get(h.collector_id) || h.collector_name || 'Field Collector',
                    amount_declared: Number(h.amount_declared),
                    amount_verified: h.amount_verified !== null ? Number(h.amount_verified) : null,
                }));
            }
        } catch (dbErr) {
            console.warn('DB handover fetch fallback:', dbErr?.message);
        }

        // Merge with inMemoryHandovers so live field cash submissions are visible instantly
        const seenIds = new Set(handovers.map((h) => h.id));
        const merged = [...handovers];
        for (const h of inMemoryHandovers) {
            if (!seenIds.has(h.id)) {
                merged.push(h);
                seenIds.add(h.id);
            }
        }

        merged.sort((a, b) => new Date(b.submitted_at || 0) - new Date(a.submitted_at || 0));

        res.json({
            success: true,
            data: merged,
            count: merged.length,
            unreconciled_count: merged.filter((h) => h.handover_status === 'SUBMITTED').length,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/finance/submit-handover
// Field agent declares cash to be handed over to the cashier
router.post('/submit-handover', roleGuard(['president', 'secretary', 'collector', 'cashier']), async (req, res, next) => {
    try {
        const { amount_declared, notes = '' } = req.body;
        const collectorId = req.appUserId || req.user?.id;
        const cashierId = req.body.cashier_id || 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

        if (!amount_declared || Number(amount_declared) <= 0) {
            return res.status(400).json({ error: 'Declared cash amount must be greater than 0' });
        }

        const newHandover = {
            id: 'hnd-' + Date.now(),
            collector_id: collectorId,
            collector_name: req.appUser?.full_name || req.user?.email?.split('@')[0] || 'Field Collector',
            cashier_id: cashierId,
            amount_declared: Number(amount_declared),
            amount_verified: null,
            discrepancy_detected: false,
            handover_status: 'SUBMITTED',
            submitted_at: new Date().toISOString(),
            reconciled_at: null,
            notes,
        };

        try {
            const { data, error } = await supabaseAdmin
                .from('cash_handover_registry')
                .insert({
                    collector_id: collectorId,
                    cashier_id: cashierId,
                    amount_declared: Number(amount_declared),
                    handover_status: 'SUBMITTED',
                })
                .select()
                .single();

            if (!error && data) {
                newHandover.id = data.id;
            }
        } catch (dbErr) {
            console.warn('DB handover submit fallback:', dbErr?.message);
        }

        inMemoryHandovers.unshift(newHandover);

        res.status(201).json({
            success: true,
            data: newHandover,
            message: `Handover submission of ₹${amount_declared} registered. Pending cashier count.`,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/finance/reconcile-handover
// Atomic transaction endpoint executing cashier verification and anomaly routing
router.post('/reconcile-handover', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const {
            handover_id,
            amount_verified,
            action = 'RECONCILE', // 'RECONCILE', 'DISPUTE', 'CLEAR_ANOMALY_EXPENSE'
            discrepancy_action = 'LOG_ANOMALY', // 'LOG_ANOMALY' or 'CLEAR_ANOMALY_EXPENSE'
            discrepancy_reason = '',
            campaign_id,
        } = req.body;

        const cashierId = req.appUserId || req.user?.id || 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';
        const verifiedNum = parseFloat(amount_verified);

        if (isNaN(verifiedNum) || verifiedNum < 0) {
            return res.status(400).json({ error: 'Valid numeric amount_verified is required' });
        }

        // Try RPC first for strict database transaction containment
        let rpcExecuted = false;
        let rpcResult = null;

        try {
            const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc('reconcile_cash_handover', {
                p_handover_id: handover_id,
                p_cashier_id: cashierId,
                p_amount_verified: verifiedNum,
                p_action: discrepancy_action === 'CLEAR_ANOMALY_EXPENSE' ? 'CLEAR_ANOMALY_EXPENSE' : action,
                p_discrepancy_reason: discrepancy_reason,
                p_campaign_id: campaign_id || null,
            });

            if (!rpcErr && rpcData) {
                rpcExecuted = true;
                rpcResult = rpcData;
            }
        } catch (callErr) {
            console.warn('RPC reconcile_cash_handover call fallback:', callErr?.message);
        }

        // Also update in-memory / local state for instant synchronization
        const existingIdx = inMemoryHandovers.findIndex((h) => h.id === handover_id);
        let updatedHandover = null;

        if (existingIdx !== -1) {
            const existing = inMemoryHandovers[existingIdx];
            const declared = Number(existing.amount_declared);
            const diff = Math.abs(declared - verifiedNum);
            const hasDiscrepancy = diff > 0.001;

            const newStatus = action === 'DISPUTE' ? 'DISPUTED' : 'RECONCILED';

            existing.cashier_id = cashierId;
            existing.amount_verified = verifiedNum;
            existing.discrepancy_detected = hasDiscrepancy;
            existing.handover_status = newStatus;
            existing.reconciled_at = new Date().toISOString();

            updatedHandover = { ...existing };

            // Handle Anomaly Logging
            if (hasDiscrepancy) {
                const severity = diff > 5000 ? 'CRITICAL' : diff > 1000 ? 'MEDIUM' : 'LOW';

                if (discrepancy_action === 'CLEAR_ANOMALY_EXPENSE') {
                    // Log out-of-pocket expense
                    inMemoryAnomalies.push({
                        id: 'ano-' + Date.now(),
                        target_table: 'cash_handover_registry',
                        target_record_id: handover_id,
                        flagged_by_system: true,
                        severity_level: severity,
                        reason_code: 'CASH_DISCREPANCY_CLEARED_EXPENSE',
                        review_status: 'RESOLVED_VALID',
                        assigned_admin_id: cashierId,
                        created_at: new Date().toISOString(),
                        notes: `Out-of-pocket field expense verified: ₹${diff}. Reason: ${discrepancy_reason}`,
                    });
                } else {
                    inMemoryAnomalies.push({
                        id: 'ano-' + Date.now(),
                        target_table: 'cash_handover_registry',
                        target_record_id: handover_id,
                        flagged_by_system: true,
                        severity_level: severity,
                        reason_code: 'CASH_DISCREPANCY',
                        review_status: 'OPEN',
                        assigned_admin_id: cashierId,
                        created_at: new Date().toISOString(),
                        notes: discrepancy_reason || `Cash difference of ₹${diff} between declared and verified amounts`,
                    });
                }
            }
        }

        res.json({
            success: true,
            rpc_executed: rpcExecuted,
            rpc_result: rpcResult,
            data: updatedHandover || {
                id: handover_id,
                amount_verified: verifiedNum,
                status: action === 'DISPUTE' ? 'DISPUTED' : 'RECONCILED',
                discrepancy_detected: rpcResult?.discrepancy_detected ?? false,
            },
            message: 'Handover processed and reconciled into cash ledger successfully.',
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/anomalies
// Returns active anomaly review logs
router.get('/anomalies', async (req, res, next) => {
    try {
        let logs = [];
        try {
            const { data } = await supabaseAdmin
                .from('anomaly_review_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(50);
            if (data && data.length > 0) logs = data;
        } catch (e) {
            console.warn('DB anomalies fallback:', e?.message);
        }

        if (logs.length === 0) logs = inMemoryAnomalies;
        res.json({ success: true, data: logs });
    } catch (err) {
        next(err);
    }
});

// In-memory sample budget allocations
let inMemoryBudgets = [
    { id: 'bgt-1', category_name: 'Pandal Construction & Bamboo Decor', allocated_amount: 250000, spent_amount: 210000, notes: 'Includes main mandap and stage' },
    { id: 'bgt-2', category_name: 'Idol & Murti Artistry', allocated_amount: 120000, spent_amount: 120000, notes: 'Kumartuli artist advance & final payment' },
    { id: 'bgt-3', category_name: 'Lighting & Electric Illuminations', allocated_amount: 150000, spent_amount: 95000, notes: 'Chandan Nagar style illumination gates' },
    { id: 'bgt-4', category_name: 'Bhog, Prasad & Mahabhog Feast', allocated_amount: 100000, spent_amount: 45000, notes: 'Grocery, milk, sweets, and cooks' },
    { id: 'bgt-5', category_name: 'Sound, Cultural Events & Dhak', allocated_amount: 60000, spent_amount: 35000, notes: 'Dhakis from Murshidabad + evening sound system' },
    { id: 'bgt-6', category_name: 'Civic Permissions, Fire & Security', allocated_amount: 30000, spent_amount: 22000, notes: 'Police, Fire Brigade and CESC temporary connection' },
];

let inMemoryExpenses = [
    {
        id: 'exp-1',
        category: 'Idol & Murti Artistry',
        total_agreed: 120000,
        amount: 60000,
        advance_paid: 60000,
        adjustment_amount: 0,
        balance_remaining: 60000,
        settlement_status: 'ADVANCE_ONLY',
        paid_to: 'Sanatan Pal, Kumartuli',
        voucher_no: 'VCH-041',
        payment_mode: 'BANK_TRANSFER',
        date: '2026-09-08',
        notes: 'Stage 2 clay modeling advance installment (₹60k balance on delivery)',
        adjustments: [
            { id: 'adj-1', type: 'ADVANCE', signed_amount: 60000, mode: 'BANK_TRANSFER', notes: 'Initial clay modeling advance', date: '2026-09-08' },
        ],
    },
    {
        id: 'exp-2',
        category: 'Pandal Construction & Bamboo Decor',
        total_agreed: 110000,
        amount: 85000,
        advance_paid: 85000,
        adjustment_amount: -5000,
        balance_remaining: 20000,
        settlement_status: 'PARTIAL',
        paid_to: 'Maa Tara Decorators',
        voucher_no: 'VCH-042',
        payment_mode: 'CASH',
        date: '2026-09-09',
        notes: 'Bamboo & fabric delivery batch 1 (-₹5,000 material discount)',
        adjustments: [
            { id: 'adj-2', type: 'ADVANCE', signed_amount: 85000, mode: 'CASH', notes: 'Batch 1 advance', date: '2026-09-09' },
            { id: 'adj-3', type: 'REFUND', signed_amount: -5000, mode: 'CASH', notes: 'Returned extra bamboo poles (-₹5,000)', date: '2026-09-10' },
        ],
    },
    {
        id: 'exp-3',
        category: 'Civic Permissions, Fire & Security',
        total_agreed: 15000,
        amount: 15000,
        advance_paid: 15000,
        adjustment_amount: 0,
        balance_remaining: 0,
        settlement_status: 'SETTLED',
        paid_to: 'CESC Temporary Supply',
        voucher_no: 'VCH-043',
        payment_mode: 'UPI',
        date: '2026-09-10',
        notes: 'Festival power connection security deposit',
        adjustments: [
            { id: 'adj-4', type: 'FINAL_SETTLEMENT', signed_amount: 15000, mode: 'UPI', notes: 'Full deposit paid', date: '2026-09-10' },
        ],
    },
];

let inMemoryEmergencyFund = [
    {
        id: 'emf-1',
        entry_type: 'MANUAL_DEPOSIT',
        amount: 50000,
        balance_after: 50000,
        reason: 'Initial Puja contingency & medical/rain reserve seed',
        approved_by_name: 'Amitava Mukherjee',
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    },
];

function computeExpenseFields(exp) {
    const totalAgreed = Number(exp.total_agreed ?? exp.amount ?? 0);
    const advancePaid = Number(exp.advance_paid ?? exp.amount ?? 0);
    const adjustment = Number(exp.adjustment_amount ?? 0);
    const netContract = Math.max(0, totalAgreed + adjustment);
    const balanceRemaining = netContract - advancePaid;
    let status = 'SETTLED';
    if (balanceRemaining < 0) status = 'REFUND_DUE';
    else if (advancePaid > 0 && balanceRemaining > 0) status = (exp.adjustments?.length || 0) > 1 ? 'PARTIAL' : 'ADVANCE_ONLY';
    else if (advancePaid === 0 && balanceRemaining > 0) status = 'ADVANCE_ONLY';

    return {
        ...exp,
        total_agreed: totalAgreed,
        amount: advancePaid,
        advance_paid: advancePaid,
        adjustment_amount: adjustment,
        net_contract: netContract,
        balance_remaining: balanceRemaining,
        settlement_status: status,
    };
}

// GET /api/v1/finance/budgets
router.get('/budgets', async (req, res, next) => {
    try {
        let budgets = [];
        try {
            const { data, error } = await supabaseAdmin
                .from('campaign_budget_allocations')
                .select('*')
                .order('allocated_amount', { ascending: false });
            if (!error && data && data.length > 0) budgets = data;
        } catch (e) {
            console.warn('DB budgets fallback:', e?.message);
        }
        if (budgets.length === 0) budgets = inMemoryBudgets;
        res.json({ success: true, data: budgets });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/finance/budgets
router.post('/budgets', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const { category_name, allocated_amount, spent_amount = 0, notes = '' } = req.body;
        if (!category_name || !allocated_amount) {
            return res.status(400).json({ error: 'Category name and allocated amount are required' });
        }
        const newBudget = {
            id: 'bgt-' + Date.now(),
            category_name,
            allocated_amount: Number(allocated_amount),
            spent_amount: Number(spent_amount),
            notes,
        };
        try {
            const { data } = await supabaseAdmin
                .from('campaign_budget_allocations')
                .insert(newBudget)
                .select()
                .single();
            if (data) newBudget.id = data.id;
        } catch (e) {
            console.warn('DB budget insert fallback:', e?.message);
        }
        inMemoryBudgets.push(newBudget);
        res.status(201).json({ success: true, data: newBudget });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/expenses
router.get('/expenses', async (req, res, next) => {
    try {
        const enriched = inMemoryExpenses.map(computeExpenseFields);
        res.json({ success: true, data: enriched });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/finance/expenses — Supports full settlement OR advance payment (#9)
router.post('/expenses', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const {
            category,
            amount,
            total_agreed,
            adjustment_amount = 0,
            is_advance = false,
            paid_to,
            voucher_no,
            payment_mode = 'CASH',
            notes = '',
        } = req.body;

        const paidNow = Number(amount);
        const agreedTotal = total_agreed !== undefined && total_agreed !== '' ? Number(total_agreed) : paidNow;
        const adj = Number(adjustment_amount) || 0;

        if (!category || !Number.isFinite(paidNow) || paidNow < 0 || !paid_to) {
            return res.status(400).json({ error: 'Category, valid paid amount, and recipient are required' });
        }

        const todayStr = new Date().toISOString().split('T')[0];
        const rawExp = {
            id: 'exp-' + Date.now(),
            category,
            total_agreed: agreedTotal,
            amount: paidNow,
            advance_paid: paidNow,
            adjustment_amount: adj,
            paid_to,
            voucher_no: voucher_no || `VCH-${Date.now().toString().slice(-4)}`,
            payment_mode,
            date: todayStr,
            notes: notes || (is_advance || paidNow < agreedTotal ? `Advance paid (₹${paidNow} of ₹${agreedTotal})` : ''),
            adjustments: [
                {
                    id: 'adj-' + Date.now(),
                    type: paidNow < agreedTotal || is_advance ? 'ADVANCE' : 'FINAL_SETTLEMENT',
                    signed_amount: paidNow,
                    mode: payment_mode,
                    notes: notes || 'Initial voucher entry',
                    date: todayStr,
                },
                ...(adj !== 0
                    ? [{
                        id: 'adj-init-' + Date.now(),
                        type: adj > 0 ? 'ADDITION' : 'REFUND',
                        signed_amount: adj,
                        mode: payment_mode,
                        notes: adj > 0 ? 'Initial + addition' : 'Initial - discount/refund',
                        date: todayStr,
                    }]
                    : []),
            ],
        };

        const computed = computeExpenseFields(rawExp);
        inMemoryExpenses.unshift(computed);

        // Update corresponding budget spent amount by cash actually paid out
        const b = inMemoryBudgets.find(
            (bgt) =>
                bgt.category_name.toLowerCase().includes(category.toLowerCase()) ||
                category.toLowerCase().includes(bgt.category_name.toLowerCase())
        );
        if (b && paidNow > 0) {
            b.spent_amount = Number(b.spent_amount || 0) + paidNow;
        }

        res.status(201).json({
            success: true,
            data: computed,
            message: computed.settlement_status === 'SETTLED'
                ? 'Full expense recorded in cashier ledger'
                : `Advance voucher recorded (Balance remaining: ₹${computed.balance_remaining.toLocaleString('en-IN')})`,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/finance/expenses/:id/adjust — Record (+) extra payout/settlement or (-) refund/discount (#9)
router.post('/expenses/:id/adjust', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const { signed_amount, adjustment_type, payment_mode = 'CASH', notes = '' } = req.body;
        const delta = Number(signed_amount);

        if (!Number.isFinite(delta) || delta === 0) {
            return res.status(400).json({ error: 'Non-zero signed_amount (+ or -) is required' });
        }

        const idx = inMemoryExpenses.findIndex((e) => e.id === req.params.id);
        if (idx === -1) {
            return res.status(404).json({ error: 'Expense voucher not found' });
        }

        const existing = inMemoryExpenses[idx];
        const todayStr = new Date().toISOString().split('T')[0];
        const inferredType = adjustment_type || (delta > 0 ? 'ADDITION' : 'REFUND');

        let nextAdvancePaid = Number(existing.advance_paid ?? existing.amount ?? 0);
        let nextAdjustmentAmount = Number(existing.adjustment_amount ?? 0);

        if (inferredType === 'FINAL_SETTLEMENT' || inferredType === 'ADVANCE') {
            // Paying more toward the agreed contract
            nextAdvancePaid = Math.max(0, nextAdvancePaid + delta);
        } else if (delta > 0) {
            // (+) Extra work / payout added and paid
            nextAdvancePaid += delta;
            nextAdjustmentAmount += delta;
        } else {
            // (-) Vendor refund or discount
            nextAdjustmentAmount += delta;
            if (inferredType === 'REFUND') {
                nextAdvancePaid = Math.max(0, nextAdvancePaid + delta);
            }
        }

        const updatedRaw = {
            ...existing,
            advance_paid: nextAdvancePaid,
            amount: nextAdvancePaid,
            adjustment_amount: nextAdjustmentAmount,
            adjustments: [
                ...(existing.adjustments || []),
                {
                    id: 'adj-' + Date.now(),
                    type: inferredType,
                    signed_amount: delta,
                    mode: payment_mode,
                    notes: notes || (delta > 0 ? `+₹${delta} additional payment` : `-₹${Math.abs(delta)} adjustment/refund`),
                    date: todayStr,
                },
            ],
        };

        const computed = computeExpenseFields(updatedRaw);
        inMemoryExpenses[idx] = computed;

        // Sync net budget spent delta
        const b = inMemoryBudgets.find(
            (bgt) =>
                bgt.category_name.toLowerCase().includes(computed.category.toLowerCase()) ||
                computed.category.toLowerCase().includes(bgt.category_name.toLowerCase())
        );
        if (b) {
            const actualPaidDelta = nextAdvancePaid - Number(existing.advance_paid ?? existing.amount ?? 0);
            b.spent_amount = Math.max(0, Number(b.spent_amount || 0) + actualPaidDelta);
        }

        try {
            await supabaseAdmin.from('expense_adjustments').insert({
                club_id: req.clubId,
                expense_id: existing.id,
                adjustment_type: inferredType,
                signed_amount: delta,
                payment_mode,
                notes,
                logged_by: req.appUserId || null,
            });
        } catch (dbErr) {
            console.warn('Expense adjustment DB log fallback:', dbErr?.message);
        }

        res.json({
            success: true,
            data: computed,
            message: `Adjustment (${delta > 0 ? '+' : '-'}₹${Math.abs(delta).toLocaleString('en-IN')}) applied`,
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/fund-allocation-summary — 3-column Income vs Allocation vs Spend (CSH-5.4)
router.get('/fund-allocation-summary', async (req, res, next) => {
    try {
        const categories = inMemoryBudgets.map((b) => {
            const catExpenses = inMemoryExpenses
                .map(computeExpenseFields)
                .filter((e) => e.category.toLowerCase() === b.category_name.toLowerCase());
            const totalAgreed = catExpenses.reduce((s, e) => s + Number(e.net_contract || 0), 0);
            const totalPaid = Number(b.spent_amount || 0);
            const pendingAdvanceBalance = catExpenses.reduce((s, e) => s + Math.max(0, Number(e.balance_remaining || 0)), 0);
            const allocated = Number(b.allocated_amount || 0);
            return {
                ...b,
                total_committed: Math.max(totalPaid, totalAgreed),
                advance_balance_due: pendingAdvanceBalance,
                remaining_budget: allocated - totalPaid,
                utilization_pct: allocated > 0 ? Math.min(100, Math.round((totalPaid / allocated) * 100)) : 0,
            };
        });

        const totalAllocated = categories.reduce((s, c) => s + Number(c.allocated_amount || 0), 0);
        const totalSpent = categories.reduce((s, c) => s + Number(c.spent_amount || 0), 0);
        const totalPendingVendorBalance = categories.reduce((s, c) => s + c.advance_balance_due, 0);
        const emergencyBalance = inMemoryEmergencyFund.length > 0 ? inMemoryEmergencyFund[0].balance_after : 0;

        res.json({
            success: true,
            data: {
                categories,
                totals: {
                    allocated: totalAllocated,
                    spent: totalSpent,
                    remaining: totalAllocated - totalSpent,
                    pending_vendor_balance: totalPendingVendorBalance,
                    emergency_fund_balance: emergencyBalance,
                },
            },
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/emergency-fund — Excess detection & Emergency Reserve Fund (#10)
router.get('/emergency-fund', async (req, res, next) => {
    try {
        const reconciledCash = inMemoryHandovers
            .filter((h) => h.handover_status === 'RECONCILED')
            .reduce((s, h) => s + Number(h.amount_verified || h.amount_declared || 0), 0);
        const directUpi = inMemoryCollections
            .filter((c) => c.payment_mode === 'UPI' && c.payment_status !== 'PENDING')
            .reduce((s, c) => s + Number(c.amount || 0), 0);
        const directBank = inMemoryCollections
            .filter((c) => (c.payment_mode === 'BANK_TRANSFER' || c.payment_mode === 'CHEQUE') && c.payment_status !== 'PENDING')
            .reduce((s, c) => s + Number(c.amount || 0), 0);

        const totalInflow = reconciledCash + directUpi + directBank;
        const totalBudget = inMemoryBudgets.reduce((s, b) => s + Number(b.allocated_amount || 0), 0);
        const totalExpenses = inMemoryExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
        const campaignTarget = getFallbackCampaignTarget();

        const excessOverTarget = Math.max(0, totalInflow - campaignTarget);
        const excessOverBudget = Math.max(0, totalInflow - totalBudget);
        const reserveBalance = inMemoryEmergencyFund.length > 0 ? inMemoryEmergencyFund[0].balance_after : 0;

        let dbEntries = [];
        try {
            if (req.clubId) {
                const { data } = await supabaseAdmin
                    .from('emergency_fund_ledger')
                    .select('*')
                    .eq('club_id', req.clubId)
                    .order('created_at', { ascending: false })
                    .limit(30);
                if (data && data.length > 0) dbEntries = data;
            }
        } catch (dbErr) {
            console.warn('Emergency fund DB fetch fallback:', dbErr?.message);
        }

        const ledger = dbEntries.length > 0 ? dbEntries : inMemoryEmergencyFund;
        const currentBalance = ledger.length > 0 ? Number(ledger[0].balance_after || 0) : reserveBalance;

        res.json({
            success: true,
            data: {
                balance: currentBalance,
                total_inflow: totalInflow,
                campaign_target: campaignTarget,
                total_budget: totalBudget,
                total_expenses: totalExpenses,
                excess_over_target: excessOverTarget,
                excess_over_budget: excessOverBudget,
                available_excess_to_reserve: Math.max(0, Math.max(excessOverTarget, excessOverBudget) - currentBalance),
                ledger,
            },
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/finance/emergency-fund — Allocate excess or log emergency drawdown (#10)
router.post('/emergency-fund', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const { entry_type = 'EXCESS_ALLOCATION', amount, reason = 'Excess collection transferred to Emergency Reserve' } = req.body;
        const numAmount = Number(amount);

        if (!Number.isFinite(numAmount) || numAmount <= 0) {
            return res.status(400).json({ error: 'Positive amount is required' });
        }
        if (!['EXCESS_ALLOCATION', 'MANUAL_DEPOSIT', 'EMERGENCY_DRAWDOWN'].includes(entry_type)) {
            return res.status(400).json({ error: 'Invalid entry_type' });
        }

        const prevBalance = inMemoryEmergencyFund.length > 0 ? Number(inMemoryEmergencyFund[0].balance_after || 0) : 0;
        if (entry_type === 'EMERGENCY_DRAWDOWN' && numAmount > prevBalance) {
            return res.status(400).json({ error: `Insufficient emergency reserve balance (₹${prevBalance.toLocaleString('en-IN')})` });
        }

        const balanceAfter = entry_type === 'EMERGENCY_DRAWDOWN'
            ? prevBalance - numAmount
            : prevBalance + numAmount;

        const entry = {
            id: 'emf-' + Date.now(),
            entry_type,
            amount: numAmount,
            balance_after: balanceAfter,
            reason,
            approved_by_name: req.appUser?.full_name || 'Committee Treasurer',
            created_at: new Date().toISOString(),
        };

        try {
            if (req.clubId) {
                const { data } = await supabaseAdmin
                    .from('emergency_fund_ledger')
                    .insert({
                        club_id: req.clubId,
                        entry_type,
                        amount: numAmount,
                        balance_after: balanceAfter,
                        reason,
                        approved_by: req.appUserId || null,
                    })
                    .select()
                    .single();
                if (data?.id) entry.id = data.id;
            }
        } catch (dbErr) {
            console.warn('Emergency fund DB insert fallback:', dbErr?.message);
        }

        inMemoryEmergencyFund.unshift(entry);
        res.status(201).json({
            success: true,
            data: entry,
            balance: balanceAfter,
            message: entry_type === 'EMERGENCY_DRAWDOWN'
                ? `Emergency drawdown of ₹${numAmount.toLocaleString('en-IN')} recorded`
                : `₹${numAmount.toLocaleString('en-IN')} added to Emergency Reserve Fund`,
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/collections
// Live Collection & Receipts Register for Cashier Khata
router.get('/collections', async (req, res, next) => {
    try {
        let dbCollections = [];
        try {
            const { data: donations, error: donErr } = await supabaseAdmin
                .from('donations')
                .select('id, receipt_number, amount, payment_mode, payment_status, notes, created_at, collected_at, donor_id, collector_id, donors(full_name, phone), users!collector_id(full_name)')
                .order('created_at', { ascending: false })
                .limit(100);

            if (!donErr && donations && donations.length > 0) {
                dbCollections = donations.map((d) => ({
                    id: d.id,
                    receipt_number: d.receipt_number || `REC-${d.id.slice(0, 6)}`,
                    donor_name: d.donors?.full_name || 'Anonymous Donor',
                    phone: d.donors?.phone || '',
                    collector_name: d.users?.full_name || 'Field Collector',
                    collector_id: d.collector_id,
                    amount: Number(d.amount) || 0,
                    payment_mode: (d.payment_mode || 'CASH').toUpperCase(),
                    payment_status: (d.payment_status || 'PAID').toUpperCase(),
                    notes: d.notes || '',
                    zone: 'Ward Zone',
                    created_at: d.collected_at || d.created_at,
                }));
            }
        } catch (dbErr) {
            console.warn('DB collections fetch fallback:', dbErr?.message);
        }

        const seenIds = new Set(dbCollections.map((c) => c.id));
        const seenReceipts = new Set(dbCollections.map((c) => c.receipt_number));

        const merged = [...dbCollections];
        for (const item of inMemoryCollections) {
            if (!seenIds.has(item.id) && !seenReceipts.has(item.receipt_number)) {
                merged.push(item);
                seenIds.add(item.id);
                if (item.receipt_number) seenReceipts.add(item.receipt_number);
            }
        }

        merged.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        const totalCash = merged
            .filter((c) => c.payment_mode === 'CASH' && c.payment_status !== 'PENDING')
            .reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalUpi = merged
            .filter((c) => c.payment_mode === 'UPI' && c.payment_status !== 'PENDING')
            .reduce((sum, c) => sum + Number(c.amount || 0), 0);
        const totalBank = merged
            .filter((c) => (c.payment_mode === 'BANK_TRANSFER' || c.payment_mode === 'CHEQUE') && c.payment_status !== 'PENDING')
            .reduce((sum, c) => sum + Number(c.amount || 0), 0);

        res.json({
            success: true,
            data: merged,
            total_count: merged.length,
            total_collected: totalCash + totalUpi + totalBank,
            breakdown: {
                cash: totalCash,
                upi: totalUpi,
                bank: totalBank,
            },
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/unpaid-pledges
// Outstanding pledges for Cashier Recovery & WhatsApp Reminder Engine
router.get('/unpaid-pledges', async (req, res, next) => {
    try {
        let dbPledges = [];
        try {
            const { data: ledgers, error: lErr } = await supabaseAdmin
                .from('collection_ledgers')
                .select('id, promised_amount, collected_amount, payment_status, due_date, physical_address_raw, created_at, donor_id, donors(full_name, phone)')
                .in('payment_status', ['PENDING', 'PARTIAL', 'pending', 'partial'])
                .order('created_at', { ascending: false });

            if (!lErr && ledgers && ledgers.length > 0) {
                dbPledges = ledgers.map((l) => {
                    const promised = Number(l.promised_amount) || 0;
                    const collected = Number(l.collected_amount) || 0;
                    return {
                        id: l.id,
                        donor_name: l.donors?.full_name || 'Anonymous Donor',
                        phone: l.donors?.phone || '',
                        promised_amount: promised,
                        collected_amount: collected,
                        pending_amount: Math.max(0, promised - collected),
                        due_date: l.due_date || null,
                        zone: l.physical_address_raw || 'Field Ward',
                        status: l.payment_status?.toUpperCase() || 'PENDING',
                        last_reminder: 'Recently flagged',
                        notes: 'From collection ledgers',
                    };
                });
            }
        } catch (dbErr) {
            console.warn('DB unpaid pledges fetch fallback:', dbErr?.message);
        }

        const seenNames = new Set(dbPledges.map((p) => p.donor_name?.toLowerCase()));
        const merged = [...dbPledges];

        for (const item of inMemoryUnpaidPledges) {
            if (!seenNames.has(item.donor_name?.toLowerCase())) {
                merged.push(item);
                seenNames.add(item.donor_name?.toLowerCase());
            }
        }

        const todayStr = new Date().toISOString().split('T')[0];
        const enriched = merged.map((p) => ({
            ...p,
            is_overdue: Boolean(p.due_date && p.due_date < todayStr && Number(p.pending_amount || 0) > 0),
        }));

        res.json({
            success: true,
            data: enriched,
            total_outstanding: enriched.reduce((sum, p) => sum + Number(p.pending_amount || 0), 0),
            overdue_count: enriched.filter((p) => p.is_overdue).length,
            count: enriched.length,
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/finance/treasury-summary
// Vault metrics and reconciliation summary
router.get('/treasury-summary', async (req, res, next) => {
    try {
        const declaredCashUnreconciled = inMemoryHandovers
            .filter((h) => h.handover_status === 'SUBMITTED')
            .reduce((s, h) => s + Number(h.amount_declared || 0), 0);

        const reconciledCashInVault = inMemoryHandovers
            .filter((h) => h.handover_status === 'RECONCILED')
            .reduce((s, h) => s + Number(h.amount_verified || h.amount_declared || 0), 0);

        const directUpi = inMemoryCollections
            .filter((c) => c.payment_mode === 'UPI' && c.payment_status !== 'PENDING')
            .reduce((s, c) => s + Number(c.amount || 0), 0);

        const directBank = inMemoryCollections
            .filter((c) => (c.payment_mode === 'BANK_TRANSFER' || c.payment_mode === 'CHEQUE') && c.payment_status !== 'PENDING')
            .reduce((s, c) => s + Number(c.amount || 0), 0);

        const totalExpenses = inMemoryExpenses.reduce((s, e) => s + Number(e.amount || 0), 0);
        const totalAdvancesPending = inMemoryExpenses
            .map(computeExpenseFields)
            .reduce((s, e) => s + Math.max(0, Number(e.balance_remaining || 0)), 0);
        const totalBudget = inMemoryBudgets.reduce((s, b) => s + Number(b.allocated_amount || 0), 0);
        const totalInflow = reconciledCashInVault + directUpi + directBank;
        const campaignTarget = getFallbackCampaignTarget();
        const emergencyFundBalance = inMemoryEmergencyFund.length > 0 ? Number(inMemoryEmergencyFund[0].balance_after || 0) : 0;

        const netVaultBalance = totalInflow - totalExpenses;

        res.json({
            success: true,
            data: {
                net_vault_balance: netVaultBalance,
                declared_cash_unreconciled: declaredCashUnreconciled,
                reconciled_cash_in_vault: reconciledCashInVault,
                direct_upi: directUpi,
                direct_bank: directBank,
                total_inflow: totalInflow,
                total_expenses: totalExpenses,
                total_advances_pending: totalAdvancesPending,
                total_budget: totalBudget,
                campaign_target: campaignTarget,
                excess_surplus: Math.max(0, totalInflow - Math.min(campaignTarget, totalBudget)),
                emergency_fund_balance: emergencyFundBalance,
                total_unpaid_pledges: inMemoryUnpaidPledges.reduce((s, p) => s + Number(p.pending_amount || 0), 0),
            },
        });
    } catch (err) {
        next(err);
    }
});

export default router;
