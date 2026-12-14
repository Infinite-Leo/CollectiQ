import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';

const router = Router();

// Fallback in-memory target store when operating in demo/unseeded mode
let fallbackCampaignState = {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'Durga Puja 2026',
    target_amount: 2500000,
};

let inMemoryTargetHistory = [
    {
        id: 'tgt-init-1',
        previous_target: 2200000,
        new_target: 2500000,
        reason: 'Initial Puja committee budget revision for illumination gates',
        changed_by_name: 'Amitava Mukherjee',
        created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    },
];

export function getFallbackCampaignTarget() {
    return fallbackCampaignState.target_amount;
}

export function getFallbackFestivalName() {
    return fallbackCampaignState.name;
}

export const FESTIVAL_PRESETS = [
    'Durga Puja 2026',
    'Ganesh Chaturthi 2026',
    'Navratri & Garba 2026',
    'Diwali Mahotsav 2026',
    'Kali Puja 2026',
    'Chhath Puja 2026',
    'Saraswati Puja 2026',
    'Pongal Festival 2026',
    'Onam Celebration 2026',
    'Bihu Utsav 2026',
    'Holi Milan 2026',
    'Eid Milan 2026',
    'Christmas Carnival 2026',
    'Ugadi Utsav 2026',
];

// PATCH /api/events/active-festival — Switch active festival name across the platform
router.patch('/active-festival', roleGuard(['president', 'secretary', 'cashier', 'collector']), async (req, res, next) => {
    try {
        const { festival_name } = req.body || {};
        if (!festival_name || !String(festival_name).trim()) {
            return res.status(400).json({ error: 'festival_name is required' });
        }
        const trimmed = String(festival_name).trim();
        fallbackCampaignState.name = trimmed;

        if (req.clubId) {
            try {
                await supabaseAdmin
                    .from('events')
                    .update({ name: trimmed })
                    .eq('club_id', req.clubId)
                    .eq('status', 'active');
            } catch (dbErr) {
                console.warn('Active festival DB update fallback:', dbErr?.message);
            }
        }

        res.json({
            success: true,
            data: { festival_name: trimmed, presets: FESTIVAL_PRESETS },
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/events/active-target — Get active campaign target & revision history (#7)
router.get('/active-target', async (req, res, next) => {
    try {
        let activeEvent = null;
        let history = [];

        if (req.clubId) {
            const { data: ev } = await supabaseAdmin
                .from('events')
                .select('id, name, target_amount, status, start_date, end_date')
                .eq('club_id', req.clubId)
                .eq('status', 'active')
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (ev) {
                activeEvent = ev;
                if (ev.target_amount && Number(ev.target_amount) > 0) {
                    fallbackCampaignState.target_amount = Number(ev.target_amount);
                }
                const { data: hist } = await supabaseAdmin
                    .from('campaign_target_history')
                    .select('*, users!changed_by(full_name)')
                    .eq('event_id', ev.id)
                    .order('created_at', { ascending: false })
                    .limit(20);
                if (hist && hist.length > 0) {
                    history = hist.map((h) => ({
                        ...h,
                        changed_by_name: h.users?.full_name || 'Committee Admin',
                    }));
                }
            }
        }

        res.json({
            success: true,
            data: {
                event_id: activeEvent?.id || fallbackCampaignState.id,
                event_name: activeEvent?.name || fallbackCampaignState.name,
                target_amount: Number(activeEvent?.target_amount || fallbackCampaignState.target_amount),
                history: history.length > 0 ? history : inMemoryTargetHistory,
            },
        });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/events/:id/target — Dynamically update campaign target with audit log (#7)
router.patch('/:id/target', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { target_amount, reason = 'Committee target revision' } = req.body;
        const newTarget = Number(target_amount);

        if (!Number.isFinite(newTarget) || newTarget < 0) {
            return res.status(400).json({ error: 'Valid non-negative target_amount is required' });
        }

        const eventId = req.params.id;
        let previousTarget = fallbackCampaignState.target_amount;
        let updatedEvent = null;

        if (req.clubId && eventId && eventId !== fallbackCampaignState.id) {
            const { data: existing } = await supabaseAdmin
                .from('events')
                .select('id, name, target_amount')
                .eq('id', eventId)
                .eq('club_id', req.clubId)
                .maybeSingle();

            if (existing) {
                previousTarget = Number(existing.target_amount || 0);
                const { data: upd, error: updErr } = await supabaseAdmin
                    .from('events')
                    .update({ target_amount: newTarget })
                    .eq('id', eventId)
                    .eq('club_id', req.clubId)
                    .select()
                    .single();

                if (!updErr && upd) {
                    updatedEvent = upd;
                }

                try {
                    await supabaseAdmin.from('campaign_target_history').insert({
                        club_id: req.clubId,
                        event_id: eventId,
                        previous_target: previousTarget,
                        new_target: newTarget,
                        reason,
                        changed_by: req.appUserId || null,
                    });
                } catch (histErr) {
                    console.warn('Target history DB insert fallback:', histErr?.message);
                }
            }
        }

        const historyEntry = {
            id: 'tgt-' + Date.now(),
            event_id: updatedEvent?.id || eventId,
            previous_target: previousTarget,
            new_target: newTarget,
            reason,
            changed_by_name: req.appUser?.full_name || 'Committee Admin',
            created_at: new Date().toISOString(),
        };

        fallbackCampaignState.target_amount = newTarget;
        inMemoryTargetHistory.unshift(historyEntry);

        res.json({
            success: true,
            data: {
                event_id: updatedEvent?.id || eventId,
                previous_target: previousTarget,
                target_amount: newTarget,
                history_entry: historyEntry,
            },
            message: `Campaign target updated to ₹${newTarget.toLocaleString('en-IN')}`,
        });
    } catch (err) {
        next(err);
    }
});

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
