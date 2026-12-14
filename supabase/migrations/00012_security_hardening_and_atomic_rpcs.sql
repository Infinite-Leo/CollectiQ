-- ============================================================================
-- CollectiQ — Migration 00012: Security Hardening & Atomic Financial RPCs
-- 1. Secures auth_events with club-scoped RLS (no anon access)
-- 2. Pins search_path on existing SECURITY DEFINER functions & restricts RPCs
-- 3. Provides atomic PostgreSQL RPCs for emergency fund, expense adjustments,
--    and collector replacement so multi-table financial/ops updates stay consistent
-- ============================================================================

-- 1. Ensure auth_events table has club_id & strict RLS
-- SECURITY DEFINER keeps the policy from requiring direct SELECT on users or
-- club_members, both of which are intentionally not exposed to raw callers.
CREATE OR REPLACE FUNCTION public.auth_user_belongs_to_club(
    p_auth_uid UUID,
    p_club_id UUID
)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.users u
        JOIN public.club_members cm ON cm.user_id = u.id
        WHERE u.auth_uid = p_auth_uid
          AND cm.club_id = p_club_id
          AND COALESCE(cm.is_active, true)
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.auth_user_belongs_to_club(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.auth_user_belongs_to_club(UUID, UUID) TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.auth_events (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    club_id    UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
    type       TEXT NOT NULL,
    email      TEXT,
    full_name  TEXT,
    user_id    UUID,
    ip         TEXT,
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.auth_events
    ADD COLUMN IF NOT EXISTS club_id UUID REFERENCES public.clubs(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_auth_events_club_created
    ON public.auth_events (club_id, created_at DESC);

ALTER TABLE public.auth_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS auth_events_select_club ON public.auth_events;
CREATE POLICY auth_events_select_club ON public.auth_events FOR SELECT
    USING (
        public.auth_role() IN ('president', 'secretary')
        AND (
            club_id = public.auth_club_id()
            OR (
                club_id IS NULL
                AND public.auth_user_belongs_to_club(user_id, public.auth_club_id())
            )
        )
    );

REVOKE ALL ON public.auth_events FROM PUBLIC, anon;
GRANT SELECT ON public.auth_events TO authenticated;

-- 2. Harden existing SECURITY DEFINER functions with explicit search_path & execution scope
ALTER FUNCTION public.auth_club_id() SET search_path = public;
ALTER FUNCTION public.auth_role()    SET search_path = public;
ALTER FUNCTION public.auth_uid()     SET search_path = public;
ALTER FUNCTION public.audit_log_fn() SET search_path = public;
ALTER FUNCTION public.handle_new_user() SET search_path = public, auth;

ALTER FUNCTION public.dashboard_total_collection(UUID, UUID)       SET search_path = public;
ALTER FUNCTION public.dashboard_today_collection(UUID, UUID)       SET search_path = public;
ALTER FUNCTION public.dashboard_payment_split(UUID, UUID)          SET search_path = public;
ALTER FUNCTION public.dashboard_collector_ranking(UUID, UUID)      SET search_path = public;
ALTER FUNCTION public.dashboard_collection_trend(UUID, UUID, INT)  SET search_path = public;
ALTER FUNCTION public.next_receipt_number(UUID, UUID)              SET search_path = public;

REVOKE ALL ON FUNCTION public.dashboard_total_collection(UUID, UUID)      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dashboard_today_collection(UUID, UUID)      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dashboard_payment_split(UUID, UUID)         FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dashboard_collector_ranking(UUID, UUID)     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.dashboard_collection_trend(UUID, UUID, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.next_receipt_number(UUID, UUID)             FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.dashboard_total_collection(UUID, UUID)      TO service_role;
GRANT EXECUTE ON FUNCTION public.dashboard_today_collection(UUID, UUID)      TO service_role;
GRANT EXECUTE ON FUNCTION public.dashboard_payment_split(UUID, UUID)         TO service_role;
GRANT EXECUTE ON FUNCTION public.dashboard_collector_ranking(UUID, UUID)     TO service_role;
GRANT EXECUTE ON FUNCTION public.dashboard_collection_trend(UUID, UUID, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.next_receipt_number(UUID, UUID)             TO service_role;

-- 3. Atomic Emergency / Reserve Fund Entry (serializes on club row lock)
CREATE OR REPLACE FUNCTION public.record_emergency_fund_entry(
    p_club_id UUID,
    p_campaign_id UUID,
    p_entry_type TEXT,
    p_amount NUMERIC(15, 2),
    p_reason TEXT,
    p_approved_by UUID
)
RETURNS public.emergency_fund_ledger AS $$
DECLARE
    v_current_balance NUMERIC(15, 2) := 0.00;
    v_next_balance NUMERIC(15, 2);
    v_entry public.emergency_fund_ledger;
BEGIN
    IF p_club_id IS NULL THEN
        RAISE EXCEPTION 'Missing club context';
    END IF;

    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'Amount must be greater than zero';
    END IF;

    IF p_reason IS NULL OR btrim(p_reason) = '' THEN
        RAISE EXCEPTION 'Reason is required';
    END IF;

    IF p_entry_type NOT IN ('EXCESS_ALLOCATION', 'MANUAL_DEPOSIT', 'EMERGENCY_DRAWDOWN') THEN
        RAISE EXCEPTION 'Invalid entry_type: %', p_entry_type;
    END IF;

    -- Serialize concurrent ledger writes per club
    PERFORM 1 FROM public.clubs WHERE id = p_club_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Club % not found', p_club_id;
    END IF;

    IF p_campaign_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM public.events WHERE id = p_campaign_id AND club_id = p_club_id
    ) THEN
        RAISE EXCEPTION 'Campaign % does not belong to club %', p_campaign_id, p_club_id;
    END IF;

    SELECT COALESCE(balance_after, 0.00)
    INTO v_current_balance
    FROM public.emergency_fund_ledger
    WHERE club_id = p_club_id
    ORDER BY created_at DESC, id DESC
    LIMIT 1;

    IF v_current_balance IS NULL THEN
        v_current_balance := 0.00;
    END IF;

    IF p_entry_type = 'EMERGENCY_DRAWDOWN' THEN
        v_next_balance := v_current_balance - p_amount;
        IF v_next_balance < 0 THEN
            RAISE EXCEPTION 'Insufficient emergency fund balance (available: %, requested: %)', v_current_balance, p_amount;
        END IF;
    ELSE
        v_next_balance := v_current_balance + p_amount;
    END IF;

    INSERT INTO public.emergency_fund_ledger (
        club_id,
        campaign_id,
        entry_type,
        amount,
        balance_after,
        reason,
        approved_by
    )
    VALUES (
        p_club_id,
        p_campaign_id,
        p_entry_type,
        p_amount,
        v_next_balance,
        btrim(p_reason),
        p_approved_by
    )
    RETURNING * INTO v_entry;

    RETURN v_entry;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

REVOKE ALL ON FUNCTION public.record_emergency_fund_entry(UUID, UUID, TEXT, NUMERIC, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_emergency_fund_entry(UUID, UUID, TEXT, NUMERIC, TEXT, UUID) TO service_role;

-- 4. Atomic Expense Adjustment (updates expense + budget spent + adjustment audit row)
CREATE OR REPLACE FUNCTION public.adjust_expense_atomic(
    p_club_id UUID,
    p_expense_id UUID,
    p_adjustment_type TEXT,
    p_signed_amount NUMERIC(15, 2),
    p_payment_mode TEXT DEFAULT 'CASH',
    p_notes TEXT DEFAULT NULL,
    p_logged_by UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_expense public.expenses;
    v_agreed NUMERIC(14, 2);
    v_prev_paid NUMERIC(14, 2);
    v_next_paid NUMERIC(14, 2);
    v_next_adj NUMERIC(14, 2);
    v_net_contract NUMERIC(14, 2);
    v_status TEXT;
    v_paid_delta NUMERIC(14, 2);
    v_adj_row public.expense_adjustments;
BEGIN
    IF p_club_id IS NULL OR p_expense_id IS NULL THEN
        RAISE EXCEPTION 'Missing club or expense context';
    END IF;

    IF p_signed_amount IS NULL OR p_signed_amount = 0 THEN
        RAISE EXCEPTION 'Non-zero signed_amount is required';
    END IF;

    IF p_adjustment_type NOT IN ('ADVANCE', 'ADDITION', 'REFUND', 'FINAL_SETTLEMENT') THEN
        RAISE EXCEPTION 'Invalid adjustment_type: %', p_adjustment_type;
    END IF;

    SELECT * INTO v_expense
    FROM public.expenses
    WHERE id = p_expense_id
      AND club_id = p_club_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Expense % not found for club %', p_expense_id, p_club_id;
    END IF;

    v_agreed := COALESCE(v_expense.total_agreed, v_expense.amount);
    v_prev_paid := COALESCE(v_expense.advance_paid, v_expense.amount);
    v_next_paid := v_prev_paid;
    v_next_adj := COALESCE(v_expense.adjustment_amount, 0.00);

    IF p_adjustment_type IN ('FINAL_SETTLEMENT', 'ADVANCE') THEN
        v_next_paid := GREATEST(0, v_prev_paid + p_signed_amount);
    ELSIF p_signed_amount > 0 THEN
        v_next_paid := v_prev_paid + p_signed_amount;
        v_next_adj := v_next_adj + p_signed_amount;
    ELSE
        v_next_adj := v_next_adj + p_signed_amount;
        IF p_adjustment_type = 'REFUND' THEN
            v_next_paid := GREATEST(0, v_prev_paid + p_signed_amount);
        END IF;
    END IF;

    v_net_contract := GREATEST(0, v_agreed + v_next_adj);
    IF v_next_paid > v_net_contract THEN
        v_status := 'REFUND_DUE';
    ELSIF v_next_paid = v_net_contract THEN
        v_status := 'SETTLED';
    ELSIF v_next_paid > 0 AND v_prev_paid = v_next_paid AND v_next_adj = 0 THEN
        v_status := 'ADVANCE_ONLY';
    ELSE
        v_status := 'PARTIAL';
    END IF;

    v_paid_delta := v_next_paid - v_prev_paid;

    UPDATE public.expenses
    SET total_agreed = v_agreed,
        advance_paid = v_next_paid,
        amount = GREATEST(0.01, v_next_paid),
        adjustment_amount = v_next_adj,
        settlement_status = v_status
    WHERE id = p_expense_id
      AND club_id = p_club_id;

    IF v_expense.event_id IS NOT NULL AND v_paid_delta <> 0 THEN
        UPDATE public.campaign_budget_allocations
        SET spent_amount = GREATEST(0, spent_amount + v_paid_delta)
        WHERE club_id = p_club_id
          AND campaign_id = v_expense.event_id
          AND lower(category) = lower(v_expense.category);
    END IF;

    INSERT INTO public.expense_adjustments (
        club_id,
        campaign_id,
        expense_id,
        expense_source,
        adjustment_type,
        signed_amount,
        payment_mode,
        notes,
        logged_by
    )
    VALUES (
        p_club_id,
        v_expense.event_id,
        p_expense_id,
        'expenses',
        p_adjustment_type,
        p_signed_amount,
        COALESCE(p_payment_mode, 'CASH'),
        p_notes,
        p_logged_by
    )
    RETURNING * INTO v_adj_row;

    RETURN jsonb_build_object(
        'expense_id', p_expense_id,
        'total_agreed', v_agreed,
        'advance_paid', v_next_paid,
        'adjustment_amount', v_next_adj,
        'net_contract', v_net_contract,
        'balance_remaining', GREATEST(0, v_net_contract - v_next_paid),
        'settlement_status', v_status,
        'adjustment_id', v_adj_row.id
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

REVOKE ALL ON FUNCTION public.adjust_expense_atomic(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_expense_atomic(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT, UUID) TO service_role;

-- 5. Atomic Collector Replacement (reassigns houses, ledgers, schedules & logs audit)
CREATE OR REPLACE FUNCTION public.replace_collector_atomic(
    p_club_id UUID,
    p_outgoing_collector_id UUID,
    p_replacement_collector_id UUID,
    p_reason TEXT DEFAULT NULL,
    p_performed_by UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_houses_count INT := 0;
    v_ledgers_count INT := 0;
    v_visits_count INT := 0;
    v_replacement_id UUID;
BEGIN
    IF p_club_id IS NULL OR p_outgoing_collector_id IS NULL OR p_replacement_collector_id IS NULL THEN
        RAISE EXCEPTION 'Club, outgoing collector, and replacement collector are required';
    END IF;

    IF p_outgoing_collector_id = p_replacement_collector_id THEN
        RAISE EXCEPTION 'Outgoing and replacement collectors must be different';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.club_members
        WHERE club_id = p_club_id AND user_id = p_outgoing_collector_id
    ) THEN
        RAISE EXCEPTION 'Outgoing collector is not a member of this club';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.club_members
        WHERE club_id = p_club_id AND user_id = p_replacement_collector_id AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Replacement collector is not an active member of this club';
    END IF;

    UPDATE public.club_members
    SET is_active = false,
        replaced_by_user_id = p_replacement_collector_id
    WHERE club_id = p_club_id
      AND user_id = p_outgoing_collector_id;

    UPDATE public.houses
    SET assigned_collector_id = p_replacement_collector_id
    WHERE club_id = p_club_id
      AND assigned_collector_id = p_outgoing_collector_id;
    GET DIAGNOSTICS v_houses_count = ROW_COUNT;

    UPDATE public.collection_ledgers
    SET collector_id = p_replacement_collector_id
    WHERE club_id = p_club_id
      AND collector_id = p_outgoing_collector_id
      AND payment_status != 'PAID';
    GET DIAGNOSTICS v_ledgers_count = ROW_COUNT;

    UPDATE public.visit_schedules
    SET collector_id = p_replacement_collector_id
    WHERE club_id = p_club_id
      AND collector_id = p_outgoing_collector_id
      AND status = 'SCHEDULED';
    GET DIAGNOSTICS v_visits_count = ROW_COUNT;

    INSERT INTO public.collector_replacements (
        club_id,
        outgoing_collector_id,
        replacement_collector_id,
        reassigned_houses_count,
        reassigned_pledges_count,
        reason,
        performed_by
    )
    VALUES (
        p_club_id,
        p_outgoing_collector_id,
        p_replacement_collector_id,
        v_houses_count,
        v_ledgers_count,
        p_reason,
        p_performed_by
    )
    RETURNING id INTO v_replacement_id;

    RETURN jsonb_build_object(
        'replacement_id', v_replacement_id,
        'reassigned_houses_count', v_houses_count,
        'reassigned_pledges_count', v_ledgers_count,
        'reassigned_visits_count', v_visits_count
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;

REVOKE ALL ON FUNCTION public.replace_collector_atomic(UUID, UUID, UUID, TEXT, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_collector_atomic(UUID, UUID, UUID, TEXT, UUID) TO service_role;
