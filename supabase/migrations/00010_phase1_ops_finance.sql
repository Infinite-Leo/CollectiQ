-- ============================================================================
-- CollectiQ — Migration 00010: Phase 1 Operational, Finance & Team Upgrades
-- Covers:
--   1. Pending record due_date tracking
--   6. Team member replacement & inactive reassignment
--   7. Dynamic campaign target history
--   8. Real-time variable teammate tracking
--   9. Partial/Advance expenses with (+/-) adjustments
--  10. Excess / Emergency Fund reserve ledger
-- ============================================================================

-- 1. Pending record with date field (#1)
ALTER TABLE public.donations
    ADD COLUMN IF NOT EXISTS due_date DATE;

ALTER TABLE public.collection_ledgers
    ADD COLUMN IF NOT EXISTS due_date DATE;

CREATE INDEX IF NOT EXISTS idx_collection_ledgers_due_date
    ON public.collection_ledgers (due_date)
    WHERE payment_status != 'PAID';

-- 2. Partial / Advance Expenses with (+/-) adjustments (#9)
ALTER TABLE public.expenses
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
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id     UUID REFERENCES public.events(id) ON DELETE SET NULL,
    expense_id      UUID NOT NULL,
    adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('ADVANCE', 'ADDITION', 'REFUND', 'FINAL_SETTLEMENT')),
    signed_amount   NUMERIC(15, 2) NOT NULL, -- positive (+) for extra payout/advance, negative (-) for refund/discount
    payment_mode    TEXT DEFAULT 'CASH',
    notes           TEXT,
    logged_by       UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expense_adjustments_expense ON public.expense_adjustments (expense_id);

-- 3. Emergency / Reserve Fund Ledger for Excess Collection (#10)
CREATE TABLE IF NOT EXISTS public.emergency_fund_ledger (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    campaign_id     UUID REFERENCES public.events(id) ON DELETE SET NULL,
    entry_type      TEXT NOT NULL CHECK (entry_type IN ('EXCESS_ALLOCATION', 'MANUAL_DEPOSIT', 'EMERGENCY_DRAWDOWN')),
    amount          NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    balance_after   NUMERIC(15, 2) NOT NULL DEFAULT 0.00,
    reason          TEXT NOT NULL,
    approved_by     UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emergency_fund_club ON public.emergency_fund_ledger (club_id, created_at DESC);

-- 4. Dynamic Campaign Target History (#7)
CREATE TABLE IF NOT EXISTS public.campaign_target_history (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    event_id        UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    previous_target NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
    new_target      NUMERIC(14, 2) NOT NULL CHECK (new_target >= 0),
    reason          TEXT,
    changed_by      UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_target_history_event ON public.campaign_target_history (event_id, created_at DESC);

-- 5. Variable Teammates & Inactive Member Replacement (#6, #8)
ALTER TABLE public.club_members
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS assigned_zone TEXT,
    ADD COLUMN IF NOT EXISTS replaced_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.collector_replacements (
    id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id                     UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    outgoing_collector_id       UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    replacement_collector_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    reassigned_houses_count     INT NOT NULL DEFAULT 0,
    reassigned_pledges_count    INT NOT NULL DEFAULT 0,
    reason                      TEXT,
    performed_by                UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_collector_replacements_club ON public.collector_replacements (club_id, created_at DESC);

-- 6. RLS & Grants for new Phase 1 tables
ALTER TABLE public.expense_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_fund_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_target_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collector_replacements ENABLE ROW LEVEL SECURITY;

CREATE POLICY expense_adjustments_all ON public.expense_adjustments FOR ALL USING (true);
CREATE POLICY emergency_fund_ledger_all ON public.emergency_fund_ledger FOR ALL USING (true);
CREATE POLICY campaign_target_history_all ON public.campaign_target_history FOR ALL USING (true);
CREATE POLICY collector_replacements_all ON public.collector_replacements FOR ALL USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expense_adjustments TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.emergency_fund_ledger TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaign_target_history TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.collector_replacements TO authenticated, anon;
