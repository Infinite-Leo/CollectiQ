import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { detectCollectionAnomalies } from '../services/anomalyService.js';
import { forecastEventAttendance } from '../services/attendancePredictionService.js';
import { clusterTerritories } from '../services/clusteringService.js';
import { analyzeDonorChurn, forecastCampaignPace } from '../services/donorIntelligenceService.js';
import { predictRecoveryProbability } from '../services/pendingRecoveryService.js';
import { getModelInfo, predictExpectedDonation } from '../services/predictionService.js';

const router = Router();

async function clubData(clubId) {
    const [houses, donors, donations, ledgers, events, handovers] = await Promise.all([
        supabaseAdmin.from('houses').select('*').eq('club_id', clubId),
        supabaseAdmin.from('donors').select('*').eq('club_id', clubId),
        supabaseAdmin.from('donations').select('*').eq('club_id', clubId).eq('is_void', false),
        supabaseAdmin.from('collection_ledgers').select('*').eq('club_id', clubId),
        supabaseAdmin.from('events').select('*').eq('club_id', clubId),
        supabaseAdmin.from('cash_handover_registry').select('*').eq('club_id', clubId),
    ]);
    for (const result of [houses, donors, donations, ledgers, events, handovers]) if (result.error) throw result.error;
    return { houses: houses.data || [], donors: donors.data || [], donations: donations.data || [], ledgers: ledgers.data || [], events: events.data || [], handovers: handovers.data || [] };
}

router.get('/model-info', (_req, res) => res.json({ data: getModelInfo() }));

router.get('/territory-heatmap', async (req, res, next) => {
    try {
        const { houses, donations } = await clubData(req.clubId);
        const enriched = houses.map((house) => ({ ...house, expected_amount: Number(house.last_year_amount || 0), historical_total_amount: donations.filter((d) => d.house_id === house.id).reduce((sum, d) => sum + Number(d.amount || 0), 0) }));
        res.json({ data: clusterTerritories(enriched, Math.min(8, Math.max(1, Number(req.query.k) || 4))) });
    } catch (err) { next(err); }
});

router.get('/donor-intelligence', async (req, res, next) => {
    try {
        const data = await clubData(req.clubId);
        res.json({ data: analyzeDonorChurn(data), pace: forecastCampaignPace({ donations: data.donations, events: data.events }) });
    } catch (err) { next(err); }
});

router.get('/anomalies', async (req, res, next) => {
    try {
        const data = await clubData(req.clubId);
        res.json({ data: detectCollectionAnomalies({ collections: data.donations, houses: data.houses, handovers: data.handovers }) });
    } catch (err) { next(err); }
});

router.get('/recovery-queue', async (req, res, next) => {
    try {
        const { ledgers, donors, houses } = await clubData(req.clubId);
        const donorMap = new Map(donors.map((donor) => [donor.id, donor]));
        const houseMap = new Map(houses.map((house) => [house.id, house]));
        const data = ledgers.filter((ledger) => ledger.payment_status !== 'PAID').map((ledger) => {
            const prediction = predictRecoveryProbability(ledger);
            return { ...ledger, donor: donorMap.get(ledger.donor_id) || null, house: houseMap.get(ledger.house_id) || null, ...prediction };
        }).sort((a, b) => Number(b.recovery_probability || 0) - Number(a.recovery_probability || 0));
        res.json({ data });
    } catch (err) { next(err); }
});

router.post('/donation-prediction', async (req, res, next) => {
    try {
        res.json({ data: predictExpectedDonation({ ...req.body, club_id: req.clubId }) });
    } catch (err) { next(err); }
});

router.get('/attendance', async (req, res, next) => {
    try {
        const { events, donations, houses } = await clubData(req.clubId);
        const latestEvent = events.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0];
        const collected = donations.reduce((sum, donation) => sum + Number(donation.amount || 0), 0);
        const target = Number(latestEvent?.target_amount || 0);
        res.json({ data: forecastEventAttendance({ registered_households: houses.length, active_zones: new Set(houses.map((house) => house.zone_id).filter(Boolean)).size || 1, collection_progress_pct: target ? (collected / target) * 100 : 0, prior_year_attendance: Number(req.query.prior_year_attendance) || 2400, day_profile: req.query.day_profile || 'ASHTAMI' }) });
    } catch (err) { next(err); }
});

export default router;
