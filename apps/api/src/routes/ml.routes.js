import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { predictExpectedDonation, getModelInfo, runPreviousYearCaseStudy } from '../services/predictionService.js';
import { clusterTerritories } from '../services/clusteringService.js';
import { compareDonorNames } from '../services/phoneticMatcher.js';
import { predictRecoveryProbability } from '../services/pendingRecoveryService.js';
import { forecastEventAttendance } from '../services/attendancePredictionService.js';
import { analyzeDonorChurn, forecastCampaignPace } from '../services/donorIntelligenceService.js';
import { inMemoryCollections, inMemoryUnpaidPledges } from './finance.routes.js';
import { getFallbackCampaignTarget } from './events.routes.js';

const router = Router();

const FALLBACK_HEATMAP_HOUSES = [
    { id: 'hm-1', address_line: '14/2B Dover Lane, Ballygunge', donor_name: 'Aniruddha Roy & Family', zone: 'Zone A', latitude: 22.5218, longitude: 88.3634, donation_2023: 3800, donation_2024: 4200, donation_2025: 4500, expected_amount: 5000, is_collected: false },
    { id: 'hm-2', address_line: '38 Gariahat Road, Golpark', donor_name: 'Dr. Debabrata Sen', zone: 'Zone B', latitude: 22.5167, longitude: 88.3665, donation_2023: 7000, donation_2024: 7500, donation_2025: 8000, expected_amount: 10000, is_collected: true },
    { id: 'hm-3', address_line: '72/1 Rashbehari Avenue', donor_name: 'Smt. Minati Banerjee', zone: 'Zone A', latitude: 22.5185, longitude: 88.3542, donation_2023: 1500, donation_2024: 1800, donation_2025: 2000, expected_amount: 2500, is_collected: false },
    { id: 'hm-4', address_line: 'Block BD-45, Sector 1, Salt Lake', donor_name: 'Sunil Mukherjee', zone: 'Zone C', latitude: 22.5878, longitude: 88.4162, donation_2023: 3000, donation_2024: 3200, donation_2025: 3500, expected_amount: 4000, is_collected: false },
    { id: 'hm-5', address_line: '10/4 Southern Avenue', donor_name: 'Amitava Ganguly', zone: 'Zone B', latitude: 22.5112, longitude: 88.3578, donation_2023: 2000, donation_2024: 2200, donation_2025: 2500, expected_amount: 3000, is_collected: true },
    { id: 'hm-6', address_line: 'Block CF-8, Sector 2, Salt Lake', donor_name: 'Pranab Kumar Das', zone: 'Zone C', latitude: 22.5824, longitude: 88.4215, donation_2023: 1500, donation_2024: 1650, donation_2025: 1800, expected_amount: 2000, is_collected: false },
    { id: 'hm-7', address_line: '22 Purna Das Road, Hindustan Park', donor_name: 'Soumitra Chatterjee', zone: 'Zone A', latitude: 22.5204, longitude: 88.3611, donation_2023: 9500, donation_2024: 11000, donation_2025: 12000, expected_amount: 15000, is_collected: false },
    { id: 'hm-8', address_line: 'Block AE-12, Sector 1, Salt Lake', donor_name: 'Subhasis Ghosh', zone: 'Zone C', latitude: 22.5855, longitude: 88.4120, donation_2023: 2200, donation_2024: 2400, donation_2025: 2600, expected_amount: 3000, is_collected: true },
];

/**
 * POST /api/v1/ml/predict-expected
 */
router.post('/predict-expected', async (req, res, next) => {
    try {
        const result = predictExpectedDonation(req.body || {});
        res.json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
});

/**
 * GET /api/v1/ml/model-info
 */
router.get('/model-info', async (req, res, next) => {
    try {
        const info = getModelInfo();
        res.json({ success: true, model: info });
    } catch (err) {
        next(err);
    }
});

/**
 * POST /api/v1/ml/compare-names
 */
router.post('/compare-names', async (req, res, next) => {
    try {
        const { name1, name2 } = req.body;
        if (!name1 || !name2) {
            return res.status(400).json({ error: 'Both name1 and name2 are required' });
        }
        const comparison = compareDonorNames(name1, name2);
        res.json({ success: true, comparison });
    } catch (err) {
        next(err);
    }
});

/**
 * GET / POST /api/v1/ml/case-study
 * Previous Year Case Study & ML Model Benchmarking (#4)
 */
router.get('/case-study', async (req, res, next) => {
    try {
        const study = runPreviousYearCaseStudy();
        res.json({ success: true, data: study });
    } catch (err) {
        next(err);
    }
});

router.post('/case-study', async (req, res, next) => {
    try {
        const { rows } = req.body || {};
        const study = runPreviousYearCaseStudy(rows);
        res.json({ success: true, data: study });
    } catch (err) {
        next(err);
    }
});

/**
 * GET / POST /api/v1/ml/territory-heatmap
 * Territory K-Means++ clustering + multi-year historical donation heatmap
 */
async function buildTerritoryHeatmap(req, res, next) {
    try {
        const teamsCount = parseInt(req.body?.teams_count || req.query?.teams_count || 3, 10) || 3;
        let houses = Array.isArray(req.body?.houses) && req.body.houses.length > 0 ? req.body.houses : [];

        if (houses.length === 0 && req.clubId) {
            try {
                const { data: dbHouses } = await supabaseAdmin
                    .from('houses')
                    .select('id, address_line, latitude, longitude, expected_amount, last_year_amount, is_collected, donor_name, zones(name)')
                    .eq('club_id', req.clubId)
                    .limit(200);
                if (dbHouses && dbHouses.length > 0) {
                    houses = dbHouses.map((h) => ({
                        ...h,
                        zone: h.zones?.name || 'Ward Zone',
                    }));
                }
            } catch (dbErr) {
                console.warn('Heatmap DB houses fallback:', dbErr?.message);
            }
        }

        if (houses.length === 0) {
            houses = FALLBACK_HEATMAP_HOUSES;
        }

        const result = clusterTerritories(houses, teamsCount);
        res.json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
}

router.get('/territory-heatmap', buildTerritoryHeatmap);
router.post('/territory-heatmap', buildTerritoryHeatmap);

/**
 * POST /api/v1/ml/recovery-score
 * Logistic Regression pending recovery probability [0, 1] (ML-6.5)
 */
router.post('/recovery-score', async (req, res, next) => {
    try {
        const { pledges, ...single } = req.body || {};
        if (Array.isArray(pledges)) {
            const scored = pledges.map((p) => ({
                ...p,
                ml_recovery: predictRecoveryProbability(p),
            }));
            return res.json({ success: true, data: scored });
        }
        const score = predictRecoveryProbability(single);
        res.json({ success: true, data: score });
    } catch (err) {
        next(err);
    }
});

/**
 * GET / POST /api/v1/ml/attendance-forecast
 * Multiple Linear Regression turnout & Bhog plate forecast (ML-6.6)
 */
router.get('/attendance-forecast', async (req, res, next) => {
    try {
        const forecast = forecastEventAttendance({
            registered_households: Number(req.query.households) || 180,
            active_zones: Number(req.query.zones) || 4,
            collection_progress_pct: Number(req.query.progress) || 74,
            prior_year_attendance: Number(req.query.prior_attendance) || 2400,
            day_profile: req.query.day || 'ASHTAMI',
        });
        res.json({ success: true, data: forecast });
    } catch (err) {
        next(err);
    }
});

router.post('/attendance-forecast', async (req, res, next) => {
    try {
        const forecast = forecastEventAttendance(req.body || {});
        res.json({ success: true, data: forecast });
    } catch (err) {
        next(err);
    }
});

/**
 * GET /api/v1/ml/insights-summary
 * Combines Donor Churn Detector, Campaign Pace & Surplus Forecaster, Attendance, & Pending Recovery
 */
router.get('/insights-summary', async (req, res, next) => {
    try {
        let houses = FALLBACK_HEATMAP_HOUSES;
        let donations = inMemoryCollections;
        let donors = [];

        if (req.clubId) {
            try {
                const [hRes, dRes, donRes] = await Promise.all([
                    supabaseAdmin.from('houses').select('id, address_line, donor_name, phone, last_year_amount, expected_amount, is_collected, zones(name)').eq('club_id', req.clubId).limit(200),
                    supabaseAdmin.from('donations').select('id, amount, payment_status, is_void, created_at, donors(full_name)').eq('club_id', req.clubId).eq('is_void', false).limit(200),
                    supabaseAdmin.from('donors').select('id, full_name, phone').eq('club_id', req.clubId).limit(200),
                ]);
                if (hRes.data && hRes.data.length > 0) {
                    houses = hRes.data.map((h) => ({ ...h, zone: h.zones?.name || 'Ward Zone' }));
                }
                if (dRes.data && dRes.data.length > 0) donations = dRes.data;
                if (donRes.data) donors = donRes.data;
            } catch (dbErr) {
                console.warn('ML insights DB fallback:', dbErr?.message);
            }
        }

        const totalCollected = donations
            .filter((d) => !d.is_void && (d.payment_status || 'paid').toLowerCase() !== 'pending' && (d.payment_status || '').toLowerCase() !== 'due')
            .reduce((s, d) => s + Number(d.amount || 0), 0);

        const campaignTarget = getFallbackCampaignTarget();
        const progressPct = Math.round((totalCollected / (campaignTarget || 1)) * 100);

        const churn = analyzeDonorChurn({ donors, donations, houses });
        const pace = forecastCampaignPace({
            totalCollected,
            campaignTarget,
            daysRemaining: Number(req.query.days_remaining) || 12,
        });
        const attendance = forecastEventAttendance({
            registered_households: houses.length,
            active_zones: new Set(houses.map((h) => h.zone)).size || 4,
            collection_progress_pct: progressPct || 74,
            day_profile: req.query.day || 'ASHTAMI',
        });
        const recoveryQueue = inMemoryUnpaidPledges.map((p) => ({
            ...p,
            ml_recovery: predictRecoveryProbability(p),
        }));

        res.json({
            success: true,
            data: {
                churn,
                pace,
                attendance,
                recovery_queue: recoveryQueue,
            },
        });
    } catch (err) {
        next(err);
    }
});

export default router;
