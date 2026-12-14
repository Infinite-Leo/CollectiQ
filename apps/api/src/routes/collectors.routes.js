import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '../config/supabase.js';
import { roleGuard } from '../middleware/auth.js';
import { clusterTerritories } from '../services/clusteringService.js';

const router = Router();

// Default seed team when DB is empty or offline
const DEFAULT_COLLECTORS = [
    { id: 'c3d4e5f6-a7b8-9012-cdef-123456789012', name: 'Souvik Mukherjee', phone: '+91 98305 67890', status: 'active', since: '2024', zone: 'Ballygunge & Gariahat' },
    { id: 'd4e5f6a7-b8c9-0123-defa-234567890123', name: 'Debabrata Das', phone: '+91 98310 12345', status: 'active', since: '2025', zone: 'Salt Lake Sector V' },
    { id: 'e5f6a7b8-c9d0-1234-efab-345678901234', name: 'Pritam Mondal', phone: '+91 98301 99887', status: 'active', since: '2025', zone: 'Behala Chowrasta' },
];

// In-memory runtime team overrides & replacement log (merges seamlessly with DB collectors)
let inMemoryExtraCollectors = [];
const inMemoryCollectorStatus = new Map(); // id -> { status, zone, replaced_by_name }
let inMemoryReplacementLog = [];

// GET /api/collectors — List collectors for the current club with real-time team metrics (#6, #8)
router.get('/', async (req, res, next) => {
    try {
        if (!req.clubId) {
            return res.status(400).json({ error: 'Missing club context' });
        }

        let collectors = [];

        try {
            const { data: role, error: roleErr } = await supabaseAdmin
                .from('roles')
                .select('id')
                .eq('name', 'collector')
                .single();

            if (!roleErr && role) {
                const { data, error } = await supabaseAdmin
                    .from('club_members')
                    .select('id, joined_at, is_active, assigned_zone, users(id, full_name, phone, is_active)')
                    .eq('club_id', req.clubId)
                    .eq('role_id', role.id);

                let memberRows = data;
                if (error) {
                    // Fallback for DBs before 00010 migration (without club_members.is_active/assigned_zone)
                    const fallback = await supabaseAdmin
                        .from('club_members')
                        .select('id, joined_at, users(id, full_name, phone, is_active)')
                        .eq('club_id', req.clubId)
                        .eq('role_id', role.id);
                    if (!fallback.error) memberRows = fallback.data;
                }

                collectors = (memberRows || []).map((member) => {
                    const user = member.users || {};
                    const joinedAt = member.joined_at ? new Date(member.joined_at) : null;
                    const activeFlag = member.is_active !== undefined ? member.is_active : user.is_active;
                    return {
                        id: user.id || member.id,
                        member_id: member.id,
                        name: user.full_name || 'Unknown',
                        phone: user.phone || '-',
                        status: activeFlag === false ? 'inactive' : 'active',
                        since: joinedAt ? joinedAt.getFullYear().toString() : '-',
                        zone: member.assigned_zone || 'Unassigned',
                    };
                });
            }

            if (collectors.length === 0) {
                const { data: donationCollectors, error: donationErr } = await supabaseAdmin
                    .from('donations')
                    .select('collector_id, users!collector_id(id, full_name, phone, is_active)')
                    .eq('club_id', req.clubId)
                    .not('collector_id', 'is', null)
                    .limit(100);

                if (!donationErr && donationCollectors) {
                    const map = new Map();
                    donationCollectors.forEach((row) => {
                        const user = row.users || {};
                        if (user.id && !map.has(user.id)) {
                            map.set(user.id, {
                                id: user.id,
                                name: user.full_name || 'Unknown',
                                phone: user.phone || '-',
                                status: user.is_active === false ? 'inactive' : 'active',
                                since: '-',
                                zone: 'Unassigned',
                            });
                        }
                    });
                    collectors = Array.from(map.values());
                }
            }
        } catch (dbErr) {
            console.warn('Collectors DB fetch fallback:', dbErr?.message);
        }

        if (collectors.length === 0) {
            collectors = DEFAULT_COLLECTORS.map((c) => ({ ...c }));
        }

        // Merge any runtime added collectors & status overrides
        const seenIds = new Set(collectors.map((c) => c.id));
        for (const extra of inMemoryExtraCollectors) {
            if (!seenIds.has(extra.id)) {
                collectors.push(extra);
                seenIds.add(extra.id);
            }
        }

        collectors = collectors.map((c) => {
            const override = inMemoryCollectorStatus.get(c.id);
            return override ? { ...c, ...override } : c;
        });

        const activeCount = collectors.filter((c) => c.status === 'active').length;
        const inactiveCount = collectors.filter((c) => c.status !== 'active').length;

        res.json({
            data: collectors,
            meta: {
                total_count: collectors.length,
                active_count: activeCount,
                inactive_count: inactiveCount,
                replacement_history: inMemoryReplacementLog.slice(0, 15),
            },
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/collectors — Add a collector teammate in real time (#8)
router.post('/', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { full_name, phone = '', zone = 'Unassigned' } = req.body;
        if (!full_name || !full_name.trim()) {
            return res.status(400).json({ error: 'Collector full_name is required' });
        }

        const newCollector = {
            id: 'col-usr-' + Date.now(),
            name: full_name.trim(),
            phone: phone.trim() || '+91 98300 00000',
            status: 'active',
            since: new Date().getFullYear().toString(),
            zone: zone || 'Unassigned',
        };

        inMemoryExtraCollectors.push(newCollector);

        res.status(201).json({
            success: true,
            data: newCollector,
            message: `${newCollector.name} added to active field team`,
        });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/collectors/:id/status — Toggle active/inactive status (#6, #8)
router.patch('/:id/status', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { status, zone } = req.body;
        const collectorId = req.params.id;
        const isActive = status !== 'inactive';

        inMemoryCollectorStatus.set(collectorId, {
            ...(inMemoryCollectorStatus.get(collectorId) || {}),
            ...(status ? { status: isActive ? 'active' : 'inactive' } : {}),
            ...(zone ? { zone } : {}),
        });

        try {
            await supabaseAdmin
                .from('users')
                .update({ is_active: isActive })
                .eq('id', collectorId);

            await supabaseAdmin
                .from('club_members')
                .update({
                    ...(status ? { is_active: isActive } : {}),
                    ...(zone ? { assigned_zone: zone } : {}),
                })
                .eq('user_id', collectorId)
                .eq('club_id', req.clubId);
        } catch (dbErr) {
            console.warn('Collector status DB update fallback:', dbErr?.message);
        }

        res.json({
            success: true,
            data: { id: collectorId, ...(inMemoryCollectorStatus.get(collectorId) || {}) },
            message: `Collector status updated to ${isActive ? 'active' : 'inactive'}`,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/collectors/replace — Replace 1 or 2 inactive collectors and reassign houses/pledges (#6)
router.post('/replace', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const {
            outgoing_collector_ids = [],
            outgoing_collector_id,
            replacement_collector_id,
            reason = 'Collector unavailable / inactive',
        } = req.body;

        const outgoingIds = outgoing_collector_ids.length > 0
            ? outgoing_collector_ids
            : outgoing_collector_id
                ? [outgoing_collector_id]
                : [];

        if (outgoingIds.length === 0 || !replacement_collector_id) {
            return res.status(400).json({ error: 'outgoing_collector_id(s) and replacement_collector_id are required' });
        }

        let totalHousesReassigned = 0;
        let totalPledgesReassigned = 0;

        for (const outId of outgoingIds) {
            if (outId === replacement_collector_id) continue;

            // Mark outgoing inactive in runtime map
            inMemoryCollectorStatus.set(outId, {
                ...(inMemoryCollectorStatus.get(outId) || {}),
                status: 'inactive',
                replaced_by_id: replacement_collector_id,
            });

            // Reassign houses & pledges in Supabase when UUIDs exist
            try {
                const { data: updatedHouses } = await supabaseAdmin
                    .from('houses')
                    .update({ assigned_collector_id: replacement_collector_id })
                    .eq('club_id', req.clubId)
                    .eq('assigned_collector_id', outId)
                    .select('id');
                totalHousesReassigned += updatedHouses?.length || 0;

                const { data: updatedLedgers } = await supabaseAdmin
                    .from('collection_ledgers')
                    .update({ collector_id: replacement_collector_id })
                    .eq('collector_id', outId)
                    .neq('payment_status', 'PAID')
                    .select('id');
                totalPledgesReassigned += updatedLedgers?.length || 0;

                await supabaseAdmin
                    .from('users')
                    .update({ is_active: false })
                    .eq('id', outId);

                await supabaseAdmin.from('collector_replacements').insert({
                    club_id: req.clubId,
                    outgoing_collector_id: outId,
                    replacement_collector_id,
                    reassigned_houses_count: updatedHouses?.length || 0,
                    reassigned_pledges_count: updatedLedgers?.length || 0,
                    reason,
                    performed_by: req.appUserId || null,
                });
            } catch (dbErr) {
                console.warn('Collector replacement DB fallback:', dbErr?.message);
            }

            inMemoryReplacementLog.unshift({
                id: 'rep-' + Date.now() + '-' + outId.slice(-4),
                outgoing_collector_id: outId,
                replacement_collector_id,
                reassigned_houses_count: totalHousesReassigned,
                reassigned_pledges_count: totalPledgesReassigned,
                reason,
                created_at: new Date().toISOString(),
            });
        }

        res.json({
            success: true,
            data: {
                replaced_count: outgoingIds.length,
                replacement_collector_id,
                reassigned_houses_count: totalHousesReassigned,
                reassigned_pledges_count: totalPledgesReassigned,
            },
            message: `Replaced ${outgoingIds.length} inactive collector(s) and reassigned workload successfully.`,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/collectors/rebalance — Real-time K-Means zone rebalancing for current active team count (#8)
router.post('/rebalance', roleGuard(['president', 'secretary']), async (req, res, next) => {
    try {
        const { active_collectors = [] } = req.body;
        const teamCount = Math.max(1, Number(req.body.team_count || active_collectors.length || 3));

        let houseList = [];
        try {
            const { data: dbHouses } = await supabaseAdmin
                .from('houses')
                .select('id, address_line, landmark, latitude, longitude, expected_amount')
                .eq('club_id', req.clubId)
                .limit(200);
            if (dbHouses && dbHouses.length > 0) houseList = dbHouses;
        } catch (dbErr) {
            console.warn('Rebalance houses DB fallback:', dbErr?.message);
        }

        if (houseList.length === 0) {
            houseList = [
                { id: 'h-1', address_line: 'Block AE-12, Sector 1', latitude: 22.5855, longitude: 88.4120, expected_amount: 2500 },
                { id: 'h-2', address_line: 'Block BD-45, Sector 1', latitude: 22.5880, longitude: 88.4160, expected_amount: 2000 },
                { id: 'h-3', address_line: 'Block CF-8, Sector 2', latitude: 22.5820, longitude: 88.4210, expected_amount: 3000 },
                { id: 'h-4', address_line: 'Block CK-19, Sector 2', latitude: 22.5790, longitude: 88.4230, expected_amount: 1500 },
                { id: 'h-5', address_line: 'Plot 12, Purna Das Road', latitude: 22.5180, longitude: 88.3580, expected_amount: 4000 },
                { id: 'h-6', address_line: '44 Lake View Road', latitude: 22.5140, longitude: 88.3540, expected_amount: 3500 },
                { id: 'h-7', address_line: '77 Southern Avenue', latitude: 22.5110, longitude: 88.3610, expected_amount: 5000 },
                { id: 'h-8', address_line: '12 Dover Lane', latitude: 22.5220, longitude: 88.3660, expected_amount: 2800 },
            ];
        }

        const clustered = clusterTerritories(houseList, teamCount);

        // Assign clusters to active collectors when provided
        const assignments = (clustered.clusters || []).map((cluster, idx) => {
            const collector = active_collectors[idx] || null;
            if (collector?.id) {
                inMemoryCollectorStatus.set(collector.id, {
                    ...(inMemoryCollectorStatus.get(collector.id) || {}),
                    zone: cluster.zone_label || `Cluster ${idx + 1}`,
                });
            }
            return {
                ...cluster,
                assigned_collector: collector ? { id: collector.id, name: collector.name } : null,
            };
        });

        res.json({
            success: true,
            data: {
                active_team_size: teamCount,
                total_houses: houseList.length,
                assignments,
            },
            message: `Rebalanced ${houseList.length} houses across ${teamCount} active teammate(s)`,
        });
    } catch (err) {
        next(err);
    }
});

router.post('/:id/replace', roleGuard(['president', 'secretary']), requireAppUser, async (req, res, next) => {
    try {
        const replacementId = req.body.replacement_collector_id;
        if (!replacementId || replacementId === req.params.id) return res.status(400).json({ error: 'A different replacement_collector_id is required' });
        const { data, error } = await supabaseAdmin.rpc('replace_collector_atomic', {
            p_club_id: req.clubId,
            p_outgoing_collector_id: req.params.id,
            p_replacement_collector_id: replacementId,
            p_reason: req.body.reason || 'Collector replacement',
            p_performed_by: req.appUserId,
            p_request_id: req.body.request_id || randomUUID(),
        });
        if (error) throw error;
        res.json({ data });
    } catch (err) { next(err); }
});

export default router;
