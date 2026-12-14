import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { inMemoryCollections, inMemoryUnpaidPledges } from './finance.routes.js';

const router = Router();

// GET /api/dashboard/summary — KPI cards data
router.get('/summary', async (req, res, next) => {
    try {
        const { event_id } = req.query;
        const eventId = event_id || null;

        try {
            // Total collection
            const { data: totalData, error: totalErr } = await supabaseAdmin
                .rpc('dashboard_total_collection', {
                    p_club_id: req.clubId,
                    p_event_id: eventId,
                });
            if (totalErr) throw totalErr;

            // Today's collection
            const { data: todayData, error: todayErr } = await supabaseAdmin
                .rpc('dashboard_today_collection', {
                    p_club_id: req.clubId,
                    p_event_id: eventId,
                });
            if (todayErr) throw todayErr;

            // Pending houses
            let houseQuery = supabaseAdmin
                .from('houses')
                .select('is_collected', { count: 'exact' })
                .eq('club_id', req.clubId);
            if (eventId) houseQuery = houseQuery.eq('event_id', eventId);
            const { data: houseStats } = await houseQuery;

            const totalHouses = houseStats?.length || 0;
            const collectedHouses = houseStats?.filter((h) => h.is_collected).length || 0;

            return res.json({
                total_collection: totalData?.[0]?.total || 0,
                total_donations: totalData?.[0]?.count || 0,
                today_collection: todayData?.[0]?.total || 0,
                today_donations: todayData?.[0]?.count || 0,
                total_houses: totalHouses,
                collected_houses: collectedHouses,
                pending_houses: totalHouses - collectedHouses,
            });
        } catch (dbErr) {
            console.warn('Dashboard summary DB fallback:', dbErr?.message);
            const paidCols = inMemoryCollections.filter((c) => c.payment_status !== 'PENDING');
            const totalCol = paidCols.reduce((s, c) => s + Number(c.amount || 0), 0);
            return res.json({
                total_collection: totalCol,
                total_donations: paidCols.length,
                today_collection: totalCol,
                today_donations: paidCols.length,
                total_houses: paidCols.length + inMemoryUnpaidPledges.length,
                collected_houses: paidCols.length,
                pending_houses: inMemoryUnpaidPledges.length,
                fallback: true,
            });
        }
    } catch (err) {
        next(err);
    }
});

// GET /api/dashboard/collector-stats — Collector ranking
router.get('/collector-stats', async (req, res, next) => {
    try {
        const { event_id } = req.query;

        const { data, error } = await supabaseAdmin
            .rpc('dashboard_collector_ranking', {
                p_club_id: req.clubId,
                p_event_id: event_id || null,
            });

        if (error) throw error;
        res.json({ data });
    } catch (err) {
        next(err);
    }
});

// GET /api/dashboard/payment-split — Cash/UPI/Bank breakdown
router.get('/payment-split', async (req, res, next) => {
    try {
        const { event_id } = req.query;

        const { data, error } = await supabaseAdmin
            .rpc('dashboard_payment_split', {
                p_club_id: req.clubId,
                p_event_id: event_id || null,
            });

        if (error) throw error;
        res.json({ data });
    } catch (err) {
        next(err);
    }
});

// GET /api/dashboard/trend — Daily collection trend
router.get('/trend', async (req, res, next) => {
    try {
        const { event_id, days = 7 } = req.query;

        const { data, error } = await supabaseAdmin
            .rpc('dashboard_collection_trend', {
                p_club_id: req.clubId,
                p_event_id: event_id || null,
                p_days: +days,
            });

        if (error) throw error;
        res.json({ data });
    } catch (err) {
        next(err);
    }
});

// GET /api/dashboard/zone-collections — Zone-wise payment breakdown with ₹ amount (#11)
router.get('/zone-collections', async (req, res, next) => {
    try {
        const { event_id } = req.query;
        const zoneTotals = new Map();

        let query = supabaseAdmin
            .from('donations')
            .select('amount, payment_status, zones(name), houses(zones(name))')
            .eq('club_id', req.clubId)
            .eq('is_void', false);

        if (event_id) query = query.eq('event_id', event_id);
        const { data: donations, error } = await query;

        if (!error && donations && donations.length > 0) {
            for (const d of donations) {
                if ((d.payment_status || '').toLowerCase() === 'due') continue;
                const zoneName = d.zones?.name || d.houses?.zones?.name || 'Central Ward';
                const prev = zoneTotals.get(zoneName) || { zone: zoneName, amount: 0, count: 0 };
                prev.amount += Number(d.amount || 0);
                prev.count += 1;
                zoneTotals.set(zoneName, prev);
            }
        }

        // Supplement with live/in-memory field collections when DB has sparse zone labels
        if (zoneTotals.size <= 1) {
            for (const col of inMemoryCollections) {
                if (col.payment_status === 'PENDING') continue;
                const zoneName = col.zone || 'Field Ward';
                const prev = zoneTotals.get(zoneName) || { zone: zoneName, amount: 0, count: 0 };
                prev.amount += Number(col.amount || 0);
                prev.count += 1;
                zoneTotals.set(zoneName, prev);
            }
        }

        const list = Array.from(zoneTotals.values()).sort((a, b) => b.amount - a.amount);
        const grandTotal = list.reduce((s, z) => s + z.amount, 0) || 1;
        const palette = ['#D4AF37', '#C97B2A', '#2D8A58', '#38BDF8', '#A78BFA', '#F87171'];

        const data = list.map((z, idx) => ({
            ...z,
            percentage: Math.round((z.amount / grandTotal) * 100),
            color: palette[idx % palette.length],
        }));

        res.json({ success: true, data, total_amount: list.reduce((s, z) => s + z.amount, 0) });
    } catch (err) {
        next(err);
    }
});

export default router;
