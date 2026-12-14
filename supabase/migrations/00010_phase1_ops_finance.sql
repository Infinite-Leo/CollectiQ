-- ============================================================================
-- CollectiQ — Migration 00010: Phase 1 Operational, Finance & Team Upgrades
-- Hardened multi-tenant RLS, least-privilege grants, and schema integrity
-- ============================================================================

-- 1. Pending record with date field
ALTER TABLE public.donations
    ADD COLUMN IF NOT EXISTS due_date DATE;

ALTER TABLE public.collection_ledgers
    ADD COLUMN IF NOT EXISTS due_date DATE;

CREATE INDEX IF NOT EXISTS idx_collection_ledgers_due_date
    ON public.collection_ledgers (club_id, due_date)
    WHERE payment_status != 'PAID';

-- 2. Partial / Advance Expenses with (+/-) adjustments
ALTER TABLE public.expenses
    ADD COLUMN IF NOT EXISTS paid_to TEXT,
    ADD COLUMN IF NOT EXISTS voucher_no TEXT,
    ADD COLUMN IF NOT EXISTS payment_mode TEXT DEFAULT 'CASH',
    ADD COLUMN IF NOT EXISTS total_agreed NUMERIC(14, 2),
    ADD COLUMN IF NOT EXISTS advance_paid NUMERIC(14, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS adjustment_amount NUMERIC(14, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS settlement_status TEXT DEFAULT 'SETTLED'
        CHECK (settlement_status IN ('ADVANCE_ONLY', 'PARTIAL', 'SETTLED', 'REFUND_DUE'));

ALTER TABLE public.expenditure_ledger
    ADD COLUMN IF NOT EXISTS total_agreed NUMERIC(15, 2),
    ADD COLUMN IF NOT EXISTS advance_paid NUMERIC(15, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS adjustment_amount NUMERIC(15, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS settlement_status VARCHAR(30) DEFAULT 'SETTLED'
        CHECK (settlement_status IN ('ADVANCE_ONLY', 'PARTIAL', 'SETTLED', 'REFUND_DUE'));

CREATE TABLE IF NOT EXISTS public.expense_adjustments (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id     UUID REFERENCES public.events(id) ON DELETE SET NULL,
    expense_id      UUID NOT NULL,
    expense_source  TEXT NOT NULL DEFAULT 'expenses' CHECK (expense_source IN ('expenses', 'expenditure_ledger')),
    adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('ADVANCE', 'ADDITION', 'REFUND', 'FINAL_SETTLEMENT')),
    signed_amount   NUMERIC(15, 2) NOT NULL,
    payment_mode    TEXT NOT NULL DEFAULT 'CASH',
    notes           TEXT,
    logged_by       UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expense_adjustments_club_expense
    ON public.expense_adjustments (club_id, expense_id, created_at DESC);

-- 3. Emergency / Reserve Fund Ledger for Excess Collection
CREATE TABLE IF NOT EXISTS public.emergency_fund_ledger (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id       UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id   UUID REFERENCES public.events(id) ON DELETE SET NULL,
    entry_type    TEXT NOT NULL CHECK (entry_type IN ('EXCESS_ALLOCATION', 'MANUAL_DEPOSIT', 'EMERGENCY_DRAWDOWN')),
    amount        NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    balance_after NUMERIC(15, 2) NOT NULL DEFAULT 0.00 CHECK (balance_after >= 0),
    reason        TEXT NOT NULL,
    approved_by   UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emergency_fund_club
    ON public.emergency_fund_ledger (club_id, created_at DESC);

-- 4. Dynamic Campaign Target History
CREATE TABLE IF NOT EXISTS public.campaign_target_history (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    previous_target NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    new_target      NUMERIC(14, 2) NOT NULL CHECK (new_target >= 0),
    reason          TEXT,
    changed_by      UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_target_history_club_event
    ON public.campaign_target_history (club_id, event_id, created_at DESC);

-- 5. Variable Teammates & Inactive Member Replacement
ALTER TABLE public.club_members
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS assigned_zone TEXT,
    ADD COLUMN IF NOT EXISTS replaced_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.collector_replacements (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id                  UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    outgoing_collector_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    replacement_collector_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reassigned_houses_count  INT NOT NULL DEFAULT 0,
    reassigned_pledges_count INT NOT NULL DEFAULT 0,
    reason                   TEXT,
    performed_by             UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_collector_replacements_club
    ON public.collector_replacements (club_id, created_at DESC);

-- 6. Strict Club-Scoped RLS & Least-Privilege Grants
ALTER TABLE public.expense_adjustments     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_fund_ledger   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_target_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collector_replacements  ENABLE ROW LEVEL SECURITY;

-- expense_adjustments (append-only)
DROP POLICY IF EXISTS expense_adjustments_select ON public.expense_adjustments;
CREATE POLICY expense_adjustments_select ON public.expense_adjustments FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS expense_adjustments_insert ON public.expense_adjustments;
CREATE POLICY expense_adjustments_insert ON public.expense_adjustments FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));

-- emergency_fund_ledger (append-only)
DROP POLICY IF EXISTS emergency_fund_select ON public.emergency_fund_ledger;
CREATE POLICY emergency_fund_select ON public.emergency_fund_ledger FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS emergency_fund_insert ON public.emergency_fund_ledger;
CREATE POLICY emergency_fund_insert ON public.emergency_fund_ledger FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'cashier'));

-- campaign_target_history (append-only)
DROP POLICY IF EXISTS campaign_target_history_select ON public.campaign_target_history;
CREATE POLICY campaign_target_history_select ON public.campaign_target_history FOR SELECT
    USING (club_id = public.auth_club_id());
DROP POLICY IF EXISTS campaign_target_history_insert ON public.campaign_target_history;
CREATE POLICY campaign_target_history_insert ON public.campaign_target_history FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary'));

-- collector_replacements (append-only)
DROP POLICY IF EXISTS collector_replacements_select ON public.collector_replacements;
CREATE POLICY collector_replacements_select ON public.collector_replacements FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary'));
DROP POLICY IF EXISTS collector_replacements_insert ON public.collector_replacements;
CREATE POLICY collector_replacements_insert ON public.collector_replacements FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary'));

REVOKE ALL ON public.expense_adjustments     FROM anon;
REVOKE ALL ON public.emergency_fund_ledger   FROM anon;
REVOKE ALL ON public.campaign_target_history FROM anon;
REVOKE ALL ON public.collector_replacements  FROM anon;

GRANT SELECT, INSERT ON public.expense_adjustments     TO authenticated;
GRANT SELECT, INSERT ON public.emergency_fund_ledger   TO authenticated;
GRANT SELECT, INSERT ON public.campaign_target_history TO authenticated;
GRANT SELECT, INSERT ON public.collector_replacements  TO authenticated;
