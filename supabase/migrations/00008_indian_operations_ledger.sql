-- ============================================================================
-- CollectiQ — Migration 00008: Indian Operational Handovers & Finance Layers
-- Hardened multi-tenant schema, strict RLS, FKs, and atomic reconciliation RPC
-- ============================================================================

-- Types (Idempotent creation)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_state') THEN
        CREATE TYPE public.payment_state AS ENUM ('PAID', 'PARTIAL', 'PENDING');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'settlement_method') THEN
        CREATE TYPE public.settlement_method AS ENUM ('UPI', 'CASH', 'BANK_TRANSFER');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'anomaly_severity') THEN
        CREATE TYPE public.anomaly_severity AS ENUM ('LOW', 'MEDIUM', 'CRITICAL');
    END IF;
END $$;

-- A. Geographic Zone & Local Municipality Mapping (Club-scoped)
CREATE TABLE IF NOT EXISTS public.geo_localities (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id      UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    zone_name    VARCHAR(100) NOT NULL,
    ward_number  VARCHAR(50) NOT NULL,
    sector_block VARCHAR(100),
    city         VARCHAR(100) DEFAULT 'Kolkata',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unique_club_zone_ward_block UNIQUE (club_id, zone_name, ward_number, sector_block)
);

CREATE INDEX IF NOT EXISTS idx_geo_localities_club ON public.geo_localities(club_id);

-- B. Evolve Existing Donors Table (Preserve constraints, add spatial & regional traits)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'donors' AND column_name = 'locality_id'
    ) THEN
        ALTER TABLE public.donors
            ADD COLUMN locality_id UUID REFERENCES public.geo_localities(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'donors' AND column_name = 'gps_coordinates'
    ) THEN
        ALTER TABLE public.donors
            ADD COLUMN gps_coordinates POINT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'donors' AND column_name = 'secondary_mobile'
    ) THEN
        ALTER TABLE public.donors
            ADD COLUMN secondary_mobile VARCHAR(15);
    END IF;
END $$;

-- C. Transaction Allocation Ledger (Club-scoped, full FK integrity)
CREATE TABLE IF NOT EXISTS public.collection_ledgers (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id                 UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id             UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    donor_id                UUID NOT NULL REFERENCES public.donors(id) ON DELETE RESTRICT,
    collector_id            UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    promised_amount         NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (promised_amount >= 0),
    collected_amount        NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (collected_amount >= 0 AND collected_amount <= promised_amount),
    payment_status          public.payment_state NOT NULL DEFAULT 'PENDING',
    payment_mode            public.settlement_method,
    idempotency_key         UUID UNIQUE,
    gps_captured_at         POINT,
    physical_address_raw    TEXT,
    whatsapp_reminders_sent INT NOT NULL DEFAULT 0 CHECK (whatsapp_reminders_sent >= 0),
    last_reminder_at        TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_collection_ledgers_updated_at ON public.collection_ledgers;
CREATE TRIGGER trg_collection_ledgers_updated_at
    BEFORE UPDATE ON public.collection_ledgers
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at();

-- D. Cash Liquidity & Cashier Reconciliation Ledger (Club-scoped)
CREATE TABLE IF NOT EXISTS public.cash_handover_registry (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id              UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id          UUID REFERENCES public.events(id) ON DELETE SET NULL,
    collector_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    cashier_id           UUID REFERENCES public.users(id) ON DELETE RESTRICT,
    amount_declared      NUMERIC(15, 2) NOT NULL CHECK (amount_declared > 0),
    amount_verified      NUMERIC(15, 2) CHECK (amount_verified IS NULL OR amount_verified >= 0),
    discrepancy_detected BOOLEAN NOT NULL DEFAULT FALSE,
    handover_status      VARCHAR(50) NOT NULL DEFAULT 'SUBMITTED'
                         CHECK (handover_status IN ('SUBMITTED', 'RECONCILED', 'DISPUTED')),
    notes                TEXT,
    idempotency_key      UUID UNIQUE,
    submitted_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    reconciled_at        TIMESTAMPTZ
);

-- E. Anomaly Review Engine (Club-scoped)
CREATE TABLE IF NOT EXISTS public.anomaly_review_logs (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id           UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    target_table      VARCHAR(100) NOT NULL,
    target_record_id  UUID NOT NULL,
    flagged_by_system BOOLEAN NOT NULL DEFAULT TRUE,
    severity_level    public.anomaly_severity NOT NULL DEFAULT 'LOW',
    reason_code       TEXT NOT NULL,
    review_status     VARCHAR(50) NOT NULL DEFAULT 'OPEN'
                      CHECK (review_status IN ('OPEN', 'INVESTIGATING', 'RESOLVED_VALID', 'RESOLVED_ANOMALOUS')),
    assigned_admin_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- F. Event Expenditure & Budget Allocation Ledger (Club-scoped)
CREATE TABLE IF NOT EXISTS public.expenditure_ledger (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id          UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id      UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    allocated_budget NUMERIC(15, 2) NOT NULL CHECK (allocated_budget >= 0),
    amount_spent     NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (amount_spent >= 0),
    expense_category VARCHAR(100) NOT NULL,
    vendor_details   JSONB DEFAULT '{}'::jsonb,
    paid_via         public.settlement_method NOT NULL,
    logged_by        UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance and Tenant Indexes
CREATE INDEX IF NOT EXISTS idx_collection_ledgers_club     ON public.collection_ledgers(club_id);
CREATE INDEX IF NOT EXISTS idx_collection_ledgers_campaign ON public.collection_ledgers(campaign_id);
CREATE INDEX IF NOT EXISTS idx_collection_ledgers_collector ON public.collection_ledgers(collector_id);
CREATE INDEX IF NOT EXISTS idx_ledger_payment_status       ON public.collection_ledgers(club_id, payment_status) WHERE payment_status != 'PAID';

CREATE INDEX IF NOT EXISTS idx_cash_handover_club          ON public.cash_handover_registry(club_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_handover_unreconciled       ON public.cash_handover_registry(club_id, handover_status) WHERE handover_status = 'SUBMITTED';

CREATE INDEX IF NOT EXISTS idx_anomaly_review_club         ON public.anomaly_review_logs(club_id, review_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenditure_club            ON public.expenditure_ledger(club_id);
CREATE INDEX IF NOT EXISTS idx_expenditure_campaign        ON public.expenditure_ledger(campaign_id);

-- G. Stored Procedure for Atomic, Club-Scoped Handover Reconciliation
CREATE OR REPLACE FUNCTION public.reconcile_cash_handover(
    p_club_id UUID,
    p_handover_id UUID,
    p_cashier_id UUID,
    p_amount_verified NUMERIC(15, 2),
    p_action TEXT DEFAULT 'RECONCILE',
    p_discrepancy_reason TEXT DEFAULT NULL,
    p_campaign_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_handover public.cash_handover_registry;
    v_diff NUMERIC(15, 2);
    v_discrepancy BOOLEAN := FALSE;
    v_new_status VARCHAR(50);
    v_severity public.anomaly_severity := 'LOW';
    v_anomaly_id UUID := NULL;
    v_expense_id UUID := NULL;
    v_effective_campaign_id UUID;
BEGIN
    IF p_club_id IS NULL THEN
        RAISE EXCEPTION 'Missing club context';
    END IF;

    IF public.auth_club_id() IS NOT NULL AND public.auth_club_id() <> p_club_id THEN
        RAISE EXCEPTION 'Unauthorized club access';
    END IF;

    IF p_cashier_id IS NULL THEN
        RAISE EXCEPTION 'Cashier user id is required';
    END IF;

    IF p_amount_verified IS NULL OR p_amount_verified < 0 THEN
        RAISE EXCEPTION 'Verified amount must be non-negative';
    END IF;

    IF p_action NOT IN ('RECONCILE', 'DISPUTE', 'CLEAR_ANOMALY_EXPENSE') THEN
        RAISE EXCEPTION 'Invalid reconciliation action: %', p_action;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.club_members cm
        JOIN public.roles r ON r.id = cm.role_id
        WHERE cm.club_id = p_club_id
          AND cm.user_id = p_cashier_id
          AND r.name IN ('president', 'secretary', 'cashier')
    ) THEN
        RAISE EXCEPTION 'User % is not authorized to reconcile handovers for club %', p_cashier_id, p_club_id;
    END IF;

    SELECT * INTO v_handover
    FROM public.cash_handover_registry
    WHERE id = p_handover_id
      AND club_id = p_club_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Handover record % not found for club %', p_handover_id, p_club_id;
    END IF;

    IF v_handover.handover_status = 'RECONCILED' THEN
        RAISE EXCEPTION 'Handover record % is already reconciled', p_handover_id;
    END IF;

    v_effective_campaign_id := COALESCE(p_campaign_id, v_handover.campaign_id);
    IF v_effective_campaign_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.events WHERE id = v_effective_campaign_id AND club_id = p_club_id
    ) THEN
        RAISE EXCEPTION 'Campaign % does not belong to club %', v_effective_campaign_id, p_club_id;
    END IF;

    v_diff := ABS(v_handover.amount_declared - p_amount_verified);
    IF v_diff > 0.001 THEN
        v_discrepancy := TRUE;
    END IF;

    IF p_action = 'DISPUTE' THEN
        v_new_status := 'DISPUTED';
    ELSE
        v_new_status := 'RECONCILED';
    END IF;

    UPDATE public.cash_handover_registry
    SET cashier_id = p_cashier_id,
        amount_verified = p_amount_verified,
        discrepancy_detected = v_discrepancy,
        handover_status = v_new_status,
        reconciled_at = now()
    WHERE id = p_handover_id
      AND club_id = p_club_id;

    IF v_discrepancy THEN
        IF v_diff > 5000 THEN
            v_severity := 'CRITICAL';
        ELSIF v_diff > 1000 THEN
            v_severity := 'MEDIUM';
        ELSE
            v_severity := 'LOW';
        END IF;

        IF p_action = 'CLEAR_ANOMALY_EXPENSE' AND v_effective_campaign_id IS NOT NULL THEN
            INSERT INTO public.expenditure_ledger (
                club_id,
                campaign_id,
                allocated_budget,
                amount_spent,
                expense_category,
                vendor_details,
                paid_via,
                logged_by
            )
            VALUES (
                p_club_id,
                v_effective_campaign_id,
                v_diff,
                v_diff,
                'Out-of-pocket Campaign Cost',
                jsonb_build_object(
                    'note', COALESCE(p_discrepancy_reason, 'Collector out-of-pocket field cost verified during cash handover reconciliation'),
                    'collector_id', v_handover.collector_id,
                    'handover_id', p_handover_id
                ),
                'CASH',
                p_cashier_id
            )
            RETURNING id INTO v_expense_id;

            INSERT INTO public.anomaly_review_logs (
                club_id,
                target_table,
                target_record_id,
                flagged_by_system,
                severity_level,
                reason_code,
                review_status,
                assigned_admin_id
            )
            VALUES (
                p_club_id,
                'cash_handover_registry',
                p_handover_id,
                TRUE,
                v_severity,
                'CASH_DISCREPANCY_CLEARED_EXPENSE',
                'RESOLVED_VALID',
                p_cashier_id
            )
            RETURNING id INTO v_anomaly_id;
        ELSE
            INSERT INTO public.anomaly_review_logs (
                club_id,
                target_table,
                target_record_id,
                flagged_by_system,
                severity_level,
                reason_code,
                review_status,
                assigned_admin_id
            )
            VALUES (
                p_club_id,
                'cash_handover_registry',
                p_handover_id,
                TRUE,
                v_severity,
                COALESCE(p_discrepancy_reason, 'CASH_DISCREPANCY'),
                'OPEN',
                p_cashier_id
            )
            RETURNING id INTO v_anomaly_id;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'handover_id', p_handover_id,
        'club_id', p_club_id,
        'handover_status', v_new_status,
        'discrepancy_detected', v_discrepancy,
        'difference', v_diff,
        'anomaly_id', v_anomaly_id,
        'expense_id', v_expense_id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

REVOKE ALL ON FUNCTION public.reconcile_cash_handover(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_cash_handover(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, UUID) TO service_role;

-- H. Row-Level Security & Least-Privilege Grants
ALTER TABLE public.geo_localities          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_ledgers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_handover_registry  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anomaly_review_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenditure_ledger      ENABLE ROW LEVEL SECURITY;

-- geo_localities
DROP POLICY IF EXISTS geo_localities_select ON public.geo_localities;
CREATE POLICY geo_localities_select ON public.geo_localities FOR SELECT
    USING (club_id = public.auth_club_id());
DROP POLICY IF EXISTS geo_localities_insert ON public.geo_localities;
CREATE POLICY geo_localities_insert ON public.geo_localities FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'collector'));
DROP POLICY IF EXISTS geo_localities_update ON public.geo_localities;
CREATE POLICY geo_localities_update ON public.geo_localities FOR UPDATE
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary'))
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary'));

-- collection_ledgers
DROP POLICY IF EXISTS collection_ledgers_select_staff ON public.collection_ledgers;
CREATE POLICY collection_ledgers_select_staff ON public.collection_ledgers FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS collection_ledgers_select_own ON public.collection_ledgers;
CREATE POLICY collection_ledgers_select_own ON public.collection_ledgers FOR SELECT
    USING (
        club_id = public.auth_club_id()
        AND public.auth_role() = 'collector'
        AND collector_id = (SELECT id FROM public.users WHERE auth_uid = public.auth_uid())
    );
DROP POLICY IF EXISTS collection_ledgers_insert ON public.collection_ledgers;
CREATE POLICY collection_ledgers_insert ON public.collection_ledgers FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'collector'));
DROP POLICY IF EXISTS collection_ledgers_update ON public.collection_ledgers;
CREATE POLICY collection_ledgers_update ON public.collection_ledgers FOR UPDATE
    USING (
        club_id = public.auth_club_id()
        AND (
            public.auth_role() IN ('president', 'secretary', 'cashier')
            OR (public.auth_role() = 'collector' AND collector_id = (SELECT id FROM public.users WHERE auth_uid = public.auth_uid()))
        )
    )
    WITH CHECK (
        club_id = public.auth_club_id()
        AND public.auth_role() IN ('president', 'secretary', 'cashier', 'collector')
    );

-- cash_handover_registry
DROP POLICY IF EXISTS cash_handover_select_staff ON public.cash_handover_registry;
CREATE POLICY cash_handover_select_staff ON public.cash_handover_registry FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS cash_handover_select_own ON public.cash_handover_registry;
CREATE POLICY cash_handover_select_own ON public.cash_handover_registry FOR SELECT
    USING (
        club_id = public.auth_club_id()
        AND public.auth_role() = 'collector'
        AND collector_id = (SELECT id FROM public.users WHERE auth_uid = public.auth_uid())
    );
DROP POLICY IF EXISTS cash_handover_insert ON public.cash_handover_registry;
CREATE POLICY cash_handover_insert ON public.cash_handover_registry FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier', 'collector'));
DROP POLICY IF EXISTS cash_handover_update ON public.cash_handover_registry;
CREATE POLICY cash_handover_update ON public.cash_handover_registry FOR UPDATE
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'cashier'))
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'cashier'));

-- anomaly_review_logs
DROP POLICY IF EXISTS anomaly_review_select ON public.anomaly_review_logs;
CREATE POLICY anomaly_review_select ON public.anomaly_review_logs FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS anomaly_review_insert ON public.anomaly_review_logs;
CREATE POLICY anomaly_review_insert ON public.anomaly_review_logs FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'cashier'));
DROP POLICY IF EXISTS anomaly_review_update ON public.anomaly_review_logs;
CREATE POLICY anomaly_review_update ON public.anomaly_review_logs FOR UPDATE
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'cashier'))
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'cashier'));

-- expenditure_ledger
DROP POLICY IF EXISTS expenditure_ledger_select ON public.expenditure_ledger;
CREATE POLICY expenditure_ledger_select ON public.expenditure_ledger FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS expenditure_ledger_insert ON public.expenditure_ledger;
CREATE POLICY expenditure_ledger_insert ON public.expenditure_ledger FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS expenditure_ledger_update ON public.expenditure_ledger;
CREATE POLICY expenditure_ledger_update ON public.expenditure_ledger FOR UPDATE
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'))
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));

REVOKE ALL ON public.geo_localities         FROM anon;
REVOKE ALL ON public.collection_ledgers     FROM anon;
REVOKE ALL ON public.cash_handover_registry FROM anon;
REVOKE ALL ON public.anomaly_review_logs    FROM anon;
REVOKE ALL ON public.expenditure_ledger     FROM anon;

GRANT SELECT, INSERT, UPDATE ON public.geo_localities         TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.collection_ledgers     TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.cash_handover_registry TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.anomaly_review_logs    TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.expenditure_ledger     TO authenticated;
