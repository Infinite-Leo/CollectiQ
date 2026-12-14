import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { requireAppUser, roleGuard } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res, next) => {
    try {
        let query = supabaseAdmin.from('visit_schedules').select('*').eq('club_id', req.clubId).order('scheduled_at', { ascending: true });
        if (req.userRole === 'collector') query = query.eq('collector_id', req.appUserId);
        const { data, error } = await query;
        if (error) throw error;
        res.json({ data: data || [] });
    } catch (err) { next(err); }
});

router.post('/', roleGuard(['president', 'secretary', 'collector']), requireAppUser, async (req, res, next) => {
    try {
        const { house_id, donor_id, scheduled_at, notes } = req.body;
        if (!scheduled_at || (!house_id && !donor_id)) return res.status(400).json({ error: 'scheduled_at and a house_id or donor_id are required' });
        const collectorId = req.userRole === 'collector' ? req.appUserId : (req.body.collector_id || req.appUserId);
        const payload = { club_id: req.clubId, house_id: house_id || null, donor_id: donor_id || null, collector_id: collectorId, scheduled_at, notes: notes || null, status: 'SCHEDULED' };
        const { data, error } = await supabaseAdmin.from('visit_schedules').insert(payload).select().single();
        if (error) throw error;
        res.status(201).json({ data });
    } catch (err) { next(err); }
});

router.patch('/:id', roleGuard(['president', 'secretary', 'collector']), requireAppUser, async (req, res, next) => {
    try {
        const allowed = ['scheduled_at', 'status', 'notes'];
        const changes = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
        if (!Object.keys(changes).length) return res.status(400).json({ error: 'No editable fields supplied' });
        let query = supabaseAdmin.from('visit_schedules').update(changes).eq('id', req.params.id).eq('club_id', req.clubId);
        if (req.userRole === 'collector') query = query.eq('collector_id', req.appUserId);
        const { data, error } = await query.select().single();
        if (error) throw error;
        res.json({ data });
    } catch (err) { next(err); }
});

export default router;
