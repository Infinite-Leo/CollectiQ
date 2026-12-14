import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';

const router = Router();

// GET /api/events — List events for current club
router.get('/', async (req, res, next) => {
    try {
        const { data, error } = await supabaseAdmin
            .from('events')
            .select('*')
            .eq('club_id', req.clubId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        res.json({ data });
    } catch (err) {
        next(err);
    }
});

// POST /api/events — Create event
router.post('/', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { name, description, type, start_date, end_date, target_amount } = req.body;

        if (!name || !String(name).trim()) {
            return res.status(400).json({ error: 'Event name is required' });
        }

        const payload = {
            club_id: req.clubId,
            name: String(name).trim(),
            description: description ?? (type ? String(type) : null),
            start_date: start_date || new Date().toISOString().split('T')[0],
            end_date: end_date || null,
            status: 'active',
            ...(target_amount !== undefined && { target_amount: Number(target_amount) }),
        };

        const { data, error } = await supabaseAdmin
            .from('events')
            .insert(payload)
            .select()
            .single();

        if (error) throw error;
        res.status(201).json({ data });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/events/:id — Update event (whitelisted fields only)
router.patch('/:id', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { name, description, start_date, end_date, status, target_amount } = req.body;
        const updates = {};
        if (name !== undefined) updates.name = String(name).trim();
        if (description !== undefined) updates.description = description;
        if (start_date !== undefined) updates.start_date = start_date;
        if (end_date !== undefined) updates.end_date = end_date;
        if (status !== undefined) {
            if (!['draft', 'active', 'closed'].includes(status)) {
                return res.status(400).json({ error: 'Invalid event status' });
            }
            updates.status = status;
        }
        if (target_amount !== undefined) {
            const parsedTarget = Number(target_amount);
            if (!Number.isFinite(parsedTarget) || parsedTarget < 0) {
                return res.status(400).json({ error: 'target_amount must be a non-negative number' });
            }
            updates.target_amount = parsedTarget;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'No valid event fields provided for update' });
        }

        const { data, error } = await supabaseAdmin
            .from('events')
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
