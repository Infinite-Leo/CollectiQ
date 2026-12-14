import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';

const router = Router();

// GET /api/houses — List houses (with pagination + bbox filter for maps)
router.get('/', async (req, res, next) => {
    try {
        const { event_id, zone_id, is_collected, priority, page = 1, limit = 100 } = req.query;

        let query = supabaseAdmin
            .from('houses')
            .select('*, zones(name)', { count: 'exact' })
            .eq('club_id', req.clubId)
            .order('priority', { ascending: false })
            .range((page - 1) * limit, page * limit - 1);

        if (event_id) query = query.eq('event_id', event_id);
        if (zone_id) query = query.eq('zone_id', zone_id);
        if (is_collected !== undefined) query = query.eq('is_collected', is_collected === true || is_collected === 'true');
        if (priority) query = query.eq('priority', priority);

        const { data, error, count } = await query;
        if (error) throw error;

        res.json({ data, total: count, page: +page, limit: +limit });
    } catch (err) {
        next(err);
    }
});

const ALLOWED_HOUSE_FIELDS = [
    'zone_id',
    'event_id',
    'address_line',
    'landmark',
    'latitude',
    'longitude',
    'donor_name',
    'phone',
    'last_year_amount',
    'is_collected',
    'priority',
];

function pickHouseFields(body = {}) {
    const out = {};
    for (const key of ALLOWED_HOUSE_FIELDS) {
        if (body[key] !== undefined) out[key] = body[key];
    }
    return out;
}

// POST /api/houses — Add a single house
router.post('/', roleGuard(['president', 'secretary', 'collector', 'owner']), async (req, res, next) => {
    try {
        const payload = pickHouseFields(req.body);
        if (!payload.address_line || !String(payload.address_line).trim()) {
            return res.status(400).json({ error: 'address_line is required' });
        }

        const { data, error } = await supabaseAdmin
            .from('houses')
            .insert({ ...payload, address_line: String(payload.address_line).trim(), club_id: req.clubId })
            .select()
            .single();

        if (error) throw error;
        res.status(201).json({ data });
    } catch (err) {
        next(err);
    }
});

// POST /api/houses/bulk — Bulk import from CSV
router.post('/bulk', roleGuard(['president', 'secretary', 'owner']), async (req, res, next) => {
    try {
        const { houses } = req.body; // Array of house objects
        if (!Array.isArray(houses) || houses.length === 0) {
            return res.status(400).json({ error: 'houses must be a non-empty array' });
        }

        const withClub = houses.map((h) => ({ ...pickHouseFields(h), club_id: req.clubId }));
        const { data, error } = await supabaseAdmin
            .from('houses')
            .insert(withClub)
            .select();

        if (error) throw error;
        res.status(201).json({ data, imported: data.length });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/houses/:id — Update house (whitelisted fields, collector allowed for status/notes)
router.patch('/:id', roleGuard(['president', 'secretary', 'collector', 'owner']), async (req, res, next) => {
    try {
        const updates = pickHouseFields(req.body);
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No valid house fields provided for update' });
        }

        const { data, error } = await supabaseAdmin
            .from('houses')
            .update(updates)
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
