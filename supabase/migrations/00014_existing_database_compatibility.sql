-- CollectiQ — Migration 00014: Existing database compatibility
-- Forward-only corrections for installations that already applied 00001–00013.
-- Historical migrations remain unchanged.

-- 1. Make the existing composite donation/event FK valid on fresh installs and
-- compatible with already-created events tables.
-- NOTE: This runs only after the historical baseline has completed. The original
-- 00001 migration has a pre-existing fresh-install ordering defect: its composite
-- FK is declared before this prerequisite unique key can exist.
DO $$
BEGIN
    IF to_regclass('public.events') IS NULL THEN
        RAISE EXCEPTION 'public.events must exist before migration 00014';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.events'::regclass
          AND conname = 'events_club_id_id_key'
    ) THEN
        IF EXISTS (
            SELECT 1 FROM public.events
            GROUP BY club_id, id
            HAVING COUNT(*) > 1
        ) THEN
            RAISE EXCEPTION 'Cannot create events_club_id_id_key: duplicate (club_id,id) data exists';
        END IF;
        ALTER TABLE public.events
            ADD CONSTRAINT events_club_id_id_key UNIQUE (club_id, id);
    END IF;
END $$;

-- 2. Harden JWT claim helpers without requiring direct users-table access.
CREATE OR REPLACE FUNCTION public.auth_club_id() RETURNS UUID AS $$
    SELECT COALESCE(
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'club_id')::uuid,
        (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'club_id')::uuid
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.auth_role() RETURNS TEXT AS $$
    SELECT COALESCE(
        NULLIF(current_setting('request.jwt.claims', true), '')::jsonb -> 'app_metadata' ->> 'role',
        NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.auth_uid() RETURNS UUID AS $$
    SELECT (NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.auth_app_user_id() RETURNS UUID AS $$
    SELECT u.id FROM public.users AS u
    WHERE u.auth_uid = public.auth_uid()
    LIMIT 1;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.auth_app_user_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_app_user_id() TO authenticated, service_role;

-- 3. Existing Phase 1 policies originally contained direct users-table
-- subqueries. Replace only those policy expressions that use the helper.
DO $$
BEGIN
    IF to_regclass('public.collection_ledgers') IS NOT NULL THEN
        DROP POLICY IF EXISTS collection_ledgers_select_own ON public.collection_ledgers;
        CREATE POLICY collection_ledgers_select_own ON public.collection_ledgers FOR SELECT
            USING (club_id = public.auth_club_id()
                AND public.auth_role() = 'collector'
                AND collector_id = public.auth_app_user_id());

        DROP POLICY IF EXISTS collection_ledgers_update ON public.collection_ledgers;
        CREATE POLICY collection_ledgers_update ON public.collection_ledgers FOR UPDATE
            USING (club_id = public.auth_club_id() AND (
                public.auth_role() IN ('president', 'secretary', 'cashier')
                OR (public.auth_role() = 'collector' AND collector_id = public.auth_app_user_id())
            ))
            WITH CHECK (club_id = public.auth_club_id()
                AND public.auth_role() IN ('president', 'secretary', 'cashier', 'collector'));
    END IF;

    IF to_regclass('public.cash_handover_registry') IS NOT NULL THEN
        DROP POLICY IF EXISTS cash_handover_select_own ON public.cash_handover_registry;
        CREATE POLICY cash_handover_select_own ON public.cash_handover_registry FOR SELECT
            USING (club_id = public.auth_club_id()
                AND public.auth_role() = 'collector'
                AND collector_id = public.auth_app_user_id());
    END IF;

    IF to_regclass('public.visit_schedules') IS NOT NULL THEN
        DROP POLICY IF EXISTS visit_schedules_update ON public.visit_schedules;
        CREATE POLICY visit_schedules_update ON public.visit_schedules FOR UPDATE
            USING (club_id = public.auth_club_id() AND (
                public.auth_role() IN ('president', 'secretary')
                OR (public.auth_role() = 'collector' AND collector_id = public.auth_app_user_id())
            ))
            WITH CHECK (club_id = public.auth_club_id() AND (
                public.auth_role() IN ('president', 'secretary')
                OR (public.auth_role() = 'collector' AND collector_id = public.auth_app_user_id())
            ));
    END IF;

    IF to_regclass('public.approval_requests') IS NOT NULL THEN
        DROP POLICY IF EXISTS approval_requests_select ON public.approval_requests;
        CREATE POLICY approval_requests_select ON public.approval_requests FOR SELECT
            USING (club_id = public.auth_club_id() AND (
                public.auth_role() IN ('president', 'secretary', 'cashier')
                OR requested_by = public.auth_app_user_id()
            ));
    END IF;
END $$;

-- 4. Harden auth_events membership lookup without exposing users directly.
CREATE OR REPLACE FUNCTION public.auth_user_belongs_to_club(
    p_auth_uid UUID,
    p_club_id UUID
)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.users u
        JOIN public.club_members cm ON cm.user_id = u.id
        WHERE u.auth_uid = p_auth_uid
          AND cm.club_id = p_club_id
          AND COALESCE(cm.is_active, true)
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.auth_user_belongs_to_club(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_user_belongs_to_club(UUID, UUID) TO authenticated, service_role;

DO $$
BEGIN
    IF to_regclass('public.auth_events') IS NOT NULL THEN
        DROP POLICY IF EXISTS auth_events_select_club ON public.auth_events;
        CREATE POLICY auth_events_select_club ON public.auth_events FOR SELECT
            USING (public.auth_role() IN ('president', 'secretary') AND (
                club_id = public.auth_club_id()
                OR (club_id IS NULL AND public.auth_user_belongs_to_club(user_id, public.auth_club_id()))
            ));
        REVOKE ALL ON public.auth_events FROM PUBLIC, anon;
        GRANT SELECT ON public.auth_events TO authenticated;
    END IF;
END $$;
