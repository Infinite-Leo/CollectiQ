import { Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { auth, roleGuard } from '../middleware/auth.js';
import { resolveUserContext } from '../services/userContext.js';
import { DEMO_ACCOUNTS, seedDemoAccounts } from '../seed.js';

const router = Router();

// ── Persistent auth event logging (Supabase table) ──────────────
async function logAuthEvent(type, { email, fullName, ip, userAgent, userId, clubId }) {
    try {
        const payload = {
            type,
            email,
            full_name: fullName || null,
            user_id: userId || null,
            ip: ip || null,
            user_agent: userAgent || null,
            ...(clubId ? { club_id: clubId } : {}),
        };

        const { error } = await supabaseAdmin.from('auth_events').insert(payload);
        // Fallback if auth_events.club_id column does not exist yet prior to migration 00012
        if (error && clubId && error.code === '42703') {
            const { club_id: _ignored, ...legacyPayload } = payload;
            await supabaseAdmin.from('auth_events').insert(legacyPayload);
        }
    } catch (err) {
        console.error('Failed to log auth event:', err.message);
    }
}

// Helper to determine landing page based on role
function getRoleRedirect(role) {
    if (role === 'collector') return '/collector';
    if (role === 'cashier') return '/finance';
    return '/dashboard';
}

// GET /api/auth/demo-credentials — Public SRS Demo Role Credentials
router.get('/demo-credentials', (req, res) => {
    res.json({
        success: true,
        accounts: DEMO_ACCOUNTS.map(acc => ({
            role: acc.role,
            roleTitle: acc.roleTitle,
            name: acc.name,
            email: acc.email,
            password: acc.password,
            phone: acc.phone,
            icon: acc.icon,
            badge: acc.badge,
            scope: acc.scope,
            redirect: acc.redirect,
            description: acc.description,
        })),
    });
});

// POST /api/auth/demo-login — 1-click Instant Demo Role Sign In
router.post('/demo-login', async (req, res, next) => {
    try {
        const { role, email } = req.body;

        const target = DEMO_ACCOUNTS.find(
            acc => (role && acc.role === role) || (email && acc.email.toLowerCase() === email.toLowerCase())
        );

        if (!target) {
            return res.status(400).json({ error: 'Invalid or unsupported demo role' });
        }

        let { data, error } = await supabaseAdmin.auth.signInWithPassword({
            email: target.email,
            password: target.password,
        });

        // Self-healing: if login fails, seed demo accounts and retry once
        if (error) {
            console.warn(`⚠️ Demo sign-in for ${target.email} failed (${error.message}). Attempting self-healing...`);
            await seedDemoAccounts();

            const retry = await supabaseAdmin.auth.signInWithPassword({
                email: target.email,
                password: target.password,
            });

            if (retry.error) {
                return res.status(401).json({ error: `Demo authentication failed: ${retry.error.message}` });
            }

            data = retry.data;
        }

        let context = await resolveUserContext(data.user, { autoAssignIfSingleClub: true });

        if (context.membershipCreated || context.appMetadataUpdated) {
            const refreshed = await supabaseAdmin.auth.signInWithPassword({
                email: target.email,
                password: target.password,
            });

            if (!refreshed.error) {
                data = refreshed.data;
                context = await resolveUserContext(data.user, { autoAssignIfSingleClub: true });
            }
        }

        logAuthEvent('login', {
            email: target.email,
            fullName: target.name,
            userId: data.user.id,
            ip: req.ip,
            userAgent: req.headers['user-agent'],
        });

        const assignedRole = context.userRole || target.role;

        res.json({
            user: {
                id: data.user.id,
                email: data.user.email,
                full_name: data.user.user_metadata?.full_name || target.name,
                role: assignedRole,
                club_id: context.clubId,
            },
            session: data.session,
            redirect: target.redirect || getRoleRedirect(assignedRole),
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/auth/logs — Fetch auth event history from Supabase
router.get('/logs', async (req, res, next) => {
    try {
        if (!req.clubId) {
            return res.status(400).json({ error: 'Missing club context' });
        }

        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
        const { type } = req.query;
        const from = (page - 1) * limit;
        const to = from + limit - 1;

        // Gather club members' auth_uids and emails for strict tenant isolation
        const { data: members, error: membersErr } = await supabaseAdmin
            .from('club_members')
            .select('users(auth_uid, email)')
            .eq('club_id', req.clubId);

        if (membersErr) throw membersErr;

        const clubAuthUids = (members || [])
            .map((m) => m.users?.auth_uid)
            .filter(Boolean);
        const clubEmails = (members || [])
            .map((m) => m.users?.email?.toLowerCase())
            .filter(Boolean);

        if (clubAuthUids.length === 0 && clubEmails.length === 0) {
            return res.json({ data: [], total: 0, page, limit });
        }

        const orFilters = [];
        if (clubAuthUids.length > 0) {
            orFilters.push(`user_id.in.(${clubAuthUids.join(',')})`);
        }
        if (clubEmails.length > 0) {
            orFilters.push(`email.in.(${clubEmails.join(',')})`);
        }

        let query = supabaseAdmin
            .from('auth_events')
            .select('*', { count: 'exact' })
            .or(orFilters.join(','))
            .order('created_at', { ascending: false })
            .range(from, to);

        if (type) query = query.eq('type', type);

        const { data, error, count } = await query;
        if (error) throw error;

        res.json({ data: data || [], total: count || 0, page, limit });
    } catch (err) {
        next(err);
    }
});

// POST /api/auth/signup — Create a new user
router.post('/signup', async (req, res, next) => {
    try {
        const { email, password, full_name } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const { data, error } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true, // Auto-confirm for now
            user_metadata: { full_name: full_name || '' },
        });

        if (error) {
            logAuthEvent('signup_failed', {
                email,
                ip: req.ip,
                userAgent: req.headers['user-agent'],
            });
            return res.status(400).json({ error: error.message });
        }

        const context = await resolveUserContext(data.user, { autoAssignIfSingleClub: true });

        // Sign the user in immediately after signup
        const { data: session, error: loginError } = await supabaseAdmin.auth.signInWithPassword({
            email,
            password,
        });

        if (loginError) {
            return res.status(400).json({ error: loginError.message });
        }

        logAuthEvent('signup', {
            email,
            fullName: full_name,
            userId: data.user.id,
            clubId: context.clubId,
            ip: req.ip,
            userAgent: req.headers['user-agent'],
        });

        const assignedRole = context.userRole || 'member';

        res.status(201).json({
            user: {
                id: data.user.id,
                email: data.user.email,
                full_name: data.user.user_metadata?.full_name,
                role: assignedRole,
                club_id: context.clubId,
            },
            session: session.session,
            redirect: getRoleRedirect(assignedRole),
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/auth/login — Sign in with email + password
router.post('/login', async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        let { data, error } = await supabaseAdmin.auth.signInWithPassword({
            email,
            password,
        });

        // Self-healing: if sign in failed on a demo account, re-seed and retry once
        if (error) {
            const isDemo = DEMO_ACCOUNTS.some(d => d.email.toLowerCase() === email.toLowerCase());
            if (isDemo) {
                console.warn(`⚠️ Standard login failed for demo account ${email}. Attempting self-healing...`);
                await seedDemoAccounts();
                const retry = await supabaseAdmin.auth.signInWithPassword({
                    email,
                    password,
                });
                if (!retry.error) {
                    data = retry.data;
                    error = null;
                }
            }
        }

        if (error) {
            logAuthEvent('login_failed', {
                email,
                ip: req.ip,
                userAgent: req.headers['user-agent'],
            });
            return res.status(401).json({ error: error.message });
        }

        let context = await resolveUserContext(data.user, { autoAssignIfSingleClub: true });

        if (context.membershipCreated || context.appMetadataUpdated) {
            const refreshed = await supabaseAdmin.auth.signInWithPassword({
                email,
                password,
            });

            if (refreshed.error) {
                return res.status(401).json({ error: refreshed.error.message });
            }

            data = refreshed.data;
            context = await resolveUserContext(data.user, { autoAssignIfSingleClub: true });
        }

        logAuthEvent('login', {
            email,
            fullName: data.user.user_metadata?.full_name,
            userId: data.user.id,
            clubId: context.clubId,
            ip: req.ip,
            userAgent: req.headers['user-agent'],
        });

        const assignedRole = context.userRole || 'member';

        res.json({
            user: {
                id: data.user.id,
                email: data.user.email,
                full_name: data.user.user_metadata?.full_name,
                role: assignedRole,
                club_id: context.clubId,
            },
            session: data.session,
            redirect: getRoleRedirect(assignedRole),
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/auth/logout — Sign out (invalidate refresh token server-side)
router.post('/logout', async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        let email = 'unknown';
        if (authHeader?.startsWith('Bearer ')) {
            const token = authHeader.split(' ')[1];
            const { data: { user } } = await supabaseAdmin.auth.getUser(token);
            if (user) {
                email = user.email;
                await supabaseAdmin.auth.admin.signOut(user.id);
                logAuthEvent('logout', {
                    email: user.email,
                    fullName: user.user_metadata?.full_name,
                    userId: user.id,
                    ip: req.ip,
                    userAgent: req.headers['user-agent'],
                });
            }
        }

        res.json({ message: 'Signed out successfully' });
    } catch (err) {
        next(err);
    }
});

// GET /api/auth/me — Get current user from JWT
router.get('/me', async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith('Bearer ')) {
            return res.status(401).json({ error: 'No token provided' });
        }

        const token = authHeader.split(' ')[1];
        const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }

        const context = await resolveUserContext(user, { autoAssignIfSingleClub: true });

        res.json({
            user: {
                id: user.id,
                email: user.email,
                full_name: user.user_metadata?.full_name,
                role: context.userRole || 'member',
                club_id: context.clubId,
            },
        });
    } catch (err) {
        next(err);
    }
});

export default router;
