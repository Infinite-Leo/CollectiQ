import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAppUser, roleGuard } from '../middleware/auth.js';
import { detectCollectionAnomalies } from '../services/anomalyService.js';
import { inMemoryCollections, inMemoryHandovers } from './finance.routes.js';

const router = Router();

// Runtime resolution overrides for ML-detected flags in dev/offline mode
const mlFlagStatusOverrides = new Map();

async function runLiveAnomalyScan(clubId) {
    let collections = [...inMemoryCollections];
    let houses = [];
    let handovers = [...inMemoryHandovers];

    if (clubId) {
        try {
            const [donRes, houseRes, hndRes] = await Promise.all([
                supabaseAdmin
                    .from('donations')
                    .select('id, receipt_number, amount, payment_mode, payment_status, collection_lat, collection_lng, house_id, created_at, donors(full_name), users!collector_id(full_name)')
                    .eq('club_id', clubId)
                    .eq('is_void', false)
                    .order('created_at', { ascending: false })
                    .limit(150),
                supabaseAdmin
                    .from('houses')
                    .select('id, address_line, donor_name, latitude, longitude')
                    .eq('club_id', clubId)
                    .limit(200),
                supabaseAdmin
                    .from('cash_handover_registry')
                    .select('*')
                    .order('submitted_at', { ascending: false })
                    .limit(50),
            ]);

            if (!donRes.error && donRes.data && donRes.data.length > 0) {
                collections = donRes.data.map((d) => ({
                    id: d.id,
                    receipt_number: d.receipt_number,
                    donor_name: d.donors?.full_name || 'Donor',
                    collector_name: d.users?.full_name || 'Field Collector',
                    amount: Number(d.amount || 0),
                    collection_lat: d.collection_lat,
                    collection_lng: d.collection_lng,
                    house_id: d.house_id,
                    created_at: d.created_at,
                }));
            }
            if (!houseRes.error && houseRes.data) houses = houseRes.data;
            if (!hndRes.error && hndRes.data && hndRes.data.length > 0) handovers = hndRes.data;
        } catch (dbErr) {
            console.warn('Anomaly scan DB fallback:', dbErr?.message);
        }
    }

    const scan = detectCollectionAnomalies({ collections, houses, handovers });
    const flagsWithOverrides = scan.anomalies.map((flag) => {
        const override = mlFlagStatusOverrides.get(flag.id);
        return override ? { ...flag, ...override } : flag;
    });

    return { flags: flagsWithOverrides, stats: scan.stats };
}

// GET /api/fraud — List DB fraud flags merged with ML statistical anomaly detections (ADM-2.5 + ML-6.4)
router.get('/', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const { status, severity } = req.query;
        let dbFlags = [];

        try {
            let query = supabaseAdmin
                .from('fraud_flags')
                .select('*, donations(receipt_number, amount), users!flagged_user_id(full_name)')
                .eq('club_id', req.clubId)
                .order('created_at', { ascending: false });

            if (status) query = query.eq('status', status);
            if (severity) query = query.eq('severity', severity);

            const { data, error } = await query;
            if (!error && data) {
                dbFlags = data.map((f) => ({
                    id: f.id,
                    source: 'DB_FRAUD_FLAG',
                    type: f.flag_type || 'Audit Flag',
                    description: f.description || f.resolution_notes || 'Flagged by database rule',
                    severity: f.severity || 'medium',
                    collector: f.users?.full_name || 'Collector',
                    receipt: f.donations?.receipt_number || '—',
                    amount: Number(f.donations?.amount || 0),
                    status: f.status || 'open',
                    created_at: f.created_at,
                }));
            }
        } catch (dbErr) {
            console.warn('Fraud flags DB fetch fallback:', dbErr?.message);
        }

        const mlScan = await runLiveAnomalyScan(req.clubId);
        let merged = [...dbFlags, ...mlScan.flags];

        if (status) merged = merged.filter((f) => f.status === status);
        if (severity) merged = merged.filter((f) => f.severity === severity);

        res.json({
            data: merged,
            ml_stats: mlScan.stats,
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/fraud/ml-scan — Run on-demand IQR/Z-score anomaly scan (ML-6.4)
router.get('/ml-scan', roleGuard(['president', 'secretary', 'cashier']), async (req, res, next) => {
    try {
        const mlScan = await runLiveAnomalyScan(req.clubId);
        res.json({ success: true, data: mlScan.flags, ml_stats: mlScan.stats });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/fraud/:id — Resolve/investigate/dismiss a DB or ML anomaly flag (president/secretary)
router.patch('/:id', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { status = 'resolved', resolution_notes = '' } = req.body;
        const flagId = req.params.id;

        if (flagId.startsWith('ml-')) {
            const updated = {
                id: flagId,
                status,
                resolution_notes,
                resolved_at: new Date().toISOString(),
            };
            mlFlagStatusOverrides.set(flagId, updated);
            return res.json({ data: updated, message: `ML notice marked as ${status}` });
        }

        const { data, error } = await supabaseAdmin
            .from('fraud_flags')
            .update({
                status,
                resolution_notes,
                resolved_by: req.appUserId || null,
                resolved_at: new Date().toISOString(),
            })
            .eq('id', flagId)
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
