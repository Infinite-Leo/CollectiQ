import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';

const router = Router();

router.get('/:id', async (req, res, next) => {
    try {
        const { data, error } = await supabaseAdmin.rpc('get_donor_profile', { p_donor_id: req.params.id, p_club_id: req.clubId });
        if (error) throw error;
        res.json({ data: Array.isArray(data) ? data[0] || null : data });
    } catch (err) { next(err); }
});

export default router;
