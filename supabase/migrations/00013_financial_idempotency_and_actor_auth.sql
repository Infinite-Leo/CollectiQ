-- CollectiQ — Migration 00013: Financial RPC idempotency and actor authorization
-- This forward migration replaces service-role-only financial RPC entry points with
-- actor-aware signatures. The API may use service_role for persistence, but the
-- functions independently validate the authenticated application actor.

CREATE TABLE IF NOT EXISTS public.financial_rpc_idempotency (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    operation       TEXT NOT NULL,
    request_id      UUID NOT NULL,
    payload_hash    TEXT NOT NULL,
    result          JSONB,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at    TIMESTAMPTZ,
    CONSTRAINT uq_financial_rpc_request UNIQUE (club_id, operation, request_id)
);

CREATE INDEX IF NOT EXISTS idx_financial_rpc_idempotency_club
    ON public.financial_rpc_idempotency (club_id, operation, created_at DESC);

ALTER TABLE public.financial_rpc_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.financial_rpc_idempotency FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.financial_rpc_idempotency TO service_role;

-- The old signatures accepted arbitrary actor IDs and had no request identity.
-- Remove them so callers cannot bypass the new authorization contract.
DROP FUNCTION IF EXISTS public.reconcile_cash_handover(UUID, UUID, UUID, NUMERIC, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.record_emergency_fund_entry(UUID, UUID, TEXT, NUMERIC, TEXT, UUID);
DROP FUNCTION IF EXISTS public.adjust_expense_atomic(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT, UUID);
DROP FUNCTION IF EXISTS public.replace_collector_atomic(UUID, UUID, UUID, TEXT, UUID);

CREATE OR REPLACE FUNCTION public.financial_actor_authorized(
    p_club_id UUID,
    p_actor_user_id UUID,
    p_roles TEXT[]
)
RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.club_members cm
        JOIN public.roles r ON r.id = cm.role_id
        WHERE cm.club_id = p_club_id
          AND cm.user_id = p_actor_user_id
          AND COALESCE(cm.is_active, true)
          AND r.name = ANY(p_roles)
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.financial_actor_authorized(UUID, UUID, TEXT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.financial_actor_authorized(UUID, UUID, TEXT[]) TO service_role;

CREATE OR REPLACE FUNCTION public.reconcile_cash_handover(
    p_club_id UUID,
    p_handover_id UUID,
    p_cashier_id UUID,
    p_amount_verified NUMERIC(15, 2),
    p_actor_user_id UUID,
    p_request_id UUID,
    p_action TEXT DEFAULT 'RECONCILE',
    p_discrepancy_reason TEXT DEFAULT NULL,
    p_campaign_id UUID DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    v_handover public.cash_handover_registry;
    v_diff NUMERIC(15, 2);
    v_result JSONB;
    v_hash TEXT := md5(jsonb_build_object('handover', p_handover_id, 'cashier', p_cashier_id, 'amount', p_amount_verified, 'actor', p_actor_user_id, 'action', p_action, 'reason', p_discrepancy_reason, 'campaign', p_campaign_id)::text);
    v_claim public.financial_rpc_idempotency;
BEGIN
    IF p_club_id IS NULL OR p_request_id IS NULL OR p_actor_user_id IS NULL THEN RAISE EXCEPTION 'Missing club, actor, or request context'; END IF;
    IF NOT public.financial_actor_authorized(p_club_id, p_actor_user_id, ARRAY['president','secretary','cashier']) THEN RAISE EXCEPTION 'Actor is not authorized for club %', p_club_id; END IF;
    IF NOT public.financial_actor_authorized(p_club_id, p_cashier_id, ARRAY['president','secretary','cashier']) THEN RAISE EXCEPTION 'Cashier is not authorized for club %', p_club_id; END IF;
    INSERT INTO public.financial_rpc_idempotency(club_id, operation, request_id, payload_hash)
    VALUES (p_club_id, 'reconcile_cash_handover', p_request_id, v_hash) ON CONFLICT DO NOTHING;
    SELECT * INTO v_claim FROM public.financial_rpc_idempotency WHERE club_id=p_club_id AND operation='reconcile_cash_handover' AND request_id=p_request_id FOR UPDATE;
    IF v_claim.payload_hash <> v_hash THEN RAISE EXCEPTION 'Request id was already used with a different payload'; END IF;
    IF v_claim.result IS NOT NULL THEN RETURN v_claim.result; END IF;
    SELECT * INTO v_handover FROM public.cash_handover_registry WHERE id=p_handover_id AND club_id=p_club_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Handover record not found for club'; END IF;
    IF v_handover.handover_status = 'RECONCILED' THEN RAISE EXCEPTION 'Handover record is already reconciled'; END IF;
    IF p_amount_verified IS NULL OR p_amount_verified < 0 THEN RAISE EXCEPTION 'Verified amount must be non-negative'; END IF;
    IF p_action NOT IN ('RECONCILE','DISPUTE','CLEAR_ANOMALY_EXPENSE') THEN RAISE EXCEPTION 'Invalid reconciliation action'; END IF;
    IF p_campaign_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.events WHERE id=p_campaign_id AND club_id=p_club_id) THEN RAISE EXCEPTION 'Campaign does not belong to club'; END IF;
    v_diff := abs(v_handover.amount_declared-p_amount_verified);
    UPDATE public.cash_handover_registry SET cashier_id=p_cashier_id, amount_verified=p_amount_verified, discrepancy_detected=v_diff > .001, handover_status=CASE WHEN p_action='DISPUTE' THEN 'DISPUTED' ELSE 'RECONCILED' END, reconciled_at=now() WHERE id=p_handover_id AND club_id=p_club_id;
    v_result := jsonb_build_object('handover_id',p_handover_id,'club_id',p_club_id,'handover_status',CASE WHEN p_action='DISPUTE' THEN 'DISPUTED' ELSE 'RECONCILED' END,'discrepancy_detected',v_diff > .001,'difference',v_diff);
    UPDATE public.financial_rpc_idempotency SET result=v_result, completed_at=now() WHERE id=v_claim.id;
    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.record_emergency_fund_entry(
    p_club_id UUID, p_campaign_id UUID, p_entry_type TEXT, p_amount NUMERIC(15,2), p_reason TEXT,
    p_approved_by UUID, p_actor_user_id UUID, p_request_id UUID
) RETURNS JSONB AS $$
DECLARE v_balance NUMERIC(15,2); v_next NUMERIC(15,2); v_row public.emergency_fund_ledger; v_claim public.financial_rpc_idempotency; v_hash TEXT := md5(jsonb_build_object('campaign',p_campaign_id,'type',p_entry_type,'amount',p_amount,'reason',p_reason,'approved',p_approved_by,'actor',p_actor_user_id)::text); v_result JSONB;
BEGIN
    IF p_club_id IS NULL OR p_request_id IS NULL OR p_actor_user_id IS NULL THEN RAISE EXCEPTION 'Missing club, actor, or request context'; END IF;
    IF NOT public.financial_actor_authorized(p_club_id,p_actor_user_id,ARRAY['president','cashier']) THEN RAISE EXCEPTION 'Actor is not authorized for emergency fund'; END IF;
    IF p_approved_by <> p_actor_user_id THEN RAISE EXCEPTION 'Approver must be the requesting actor'; END IF;
    IF p_amount IS NULL OR p_amount <= 0 OR p_reason IS NULL OR btrim(p_reason)='' THEN RAISE EXCEPTION 'Invalid emergency fund entry'; END IF;
    IF p_entry_type NOT IN ('EXCESS_ALLOCATION','MANUAL_DEPOSIT','EMERGENCY_DRAWDOWN') THEN RAISE EXCEPTION 'Invalid entry type'; END IF;
    PERFORM 1 FROM public.clubs WHERE id=p_club_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Club not found'; END IF;
    INSERT INTO public.financial_rpc_idempotency(club_id,operation,request_id,payload_hash) VALUES(p_club_id,'record_emergency_fund_entry',p_request_id,v_hash) ON CONFLICT DO NOTHING;
    SELECT * INTO v_claim FROM public.financial_rpc_idempotency WHERE club_id=p_club_id AND operation='record_emergency_fund_entry' AND request_id=p_request_id FOR UPDATE;
    IF v_claim.payload_hash<>v_hash THEN RAISE EXCEPTION 'Request id was already used with a different payload'; END IF;
    IF v_claim.result IS NOT NULL THEN RETURN v_claim.result; END IF;
    PERFORM 1 FROM public.clubs WHERE id=p_club_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Club not found'; END IF;
    SELECT COALESCE(balance_after,0) INTO v_balance FROM public.emergency_fund_ledger WHERE club_id=p_club_id ORDER BY created_at DESC,id DESC LIMIT 1;
    IF p_entry_type='EMERGENCY_DRAWDOWN' THEN v_next:=COALESCE(v_balance,0)-p_amount; IF v_next<0 THEN RAISE EXCEPTION 'Insufficient emergency fund balance'; END IF; ELSE v_next:=COALESCE(v_balance,0)+p_amount; END IF;
    INSERT INTO public.emergency_fund_ledger(club_id,campaign_id,entry_type,amount,balance_after,reason,approved_by) VALUES(p_club_id,p_campaign_id,p_entry_type,p_amount,v_next,btrim(p_reason),p_approved_by) RETURNING * INTO v_row;
    v_result:=jsonb_build_object('id',v_row.id,'club_id',p_club_id,'balance_after',v_next,'amount',p_amount,'entry_type',p_entry_type);
    UPDATE public.financial_rpc_idempotency SET result=v_result,completed_at=now() WHERE id=v_claim.id; RETURN v_result;
END; $$ LANGUAGE plpgsql SECURITY DEFINER SET search_path=public;

CREATE OR REPLACE FUNCTION public.adjust_expense_atomic(
    p_club_id UUID,p_expense_id UUID,p_adjustment_type TEXT,p_signed_amount NUMERIC(15,2),p_payment_mode TEXT,p_notes TEXT,p_logged_by UUID,p_actor_user_id UUID,p_request_id UUID
) RETURNS JSONB AS $$
DECLARE v_expense public.expenses; v_claim public.financial_rpc_idempotency; v_hash TEXT:=md5(jsonb_build_object('expense',p_expense_id,'type',p_adjustment_type,'amount',p_signed_amount,'mode',p_payment_mode,'notes',p_notes,'logged',p_logged_by,'actor',p_actor_user_id)::text); v_result JSONB; v_next NUMERIC(14,2); v_status TEXT;
BEGIN
    IF p_club_id IS NULL OR p_request_id IS NULL OR p_actor_user_id IS NULL THEN RAISE EXCEPTION 'Missing club, actor, or request context'; END IF;
    IF NOT public.financial_actor_authorized(p_club_id,p_actor_user_id,ARRAY['president','secretary','cashier']) THEN RAISE EXCEPTION 'Actor is not authorized for expense adjustment'; END IF;
    IF p_logged_by<>p_actor_user_id THEN RAISE EXCEPTION 'Logger must be the requesting actor'; END IF;
    IF p_signed_amount IS NULL OR p_signed_amount=0 OR p_adjustment_type NOT IN ('ADVANCE','ADDITION','REFUND','FINAL_SETTLEMENT') THEN RAISE EXCEPTION 'Invalid expense adjustment'; END IF;
    INSERT INTO public.financial_rpc_idempotency(club_id,operation,request_id,payload_hash) VALUES(p_club_id,'adjust_expense_atomic',p_request_id,v_hash) ON CONFLICT DO NOTHING;
    SELECT * INTO v_claim FROM public.financial_rpc_idempotency WHERE club_id=p_club_id AND operation='adjust_expense_atomic' AND request_id=p_request_id FOR UPDATE;
    IF v_claim.payload_hash<>v_hash THEN RAISE EXCEPTION 'Request id was already used with a different payload'; END IF;
    IF v_claim.result IS NOT NULL THEN RETURN v_claim.result; END IF;
    SELECT * INTO v_expense FROM public.expenses WHERE id=p_expense_id AND club_id=p_club_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Expense not found for club'; END IF;
    v_next:=GREATEST(0,COALESCE(v_expense.advance_paid,v_expense.amount)+p_signed_amount);
    v_status:=CASE WHEN v_next>=COALESCE(v_expense.total_agreed,v_expense.amount) THEN 'SETTLED' WHEN v_next>0 THEN 'PARTIAL' ELSE 'ADVANCE_ONLY' END;
    UPDATE public.expenses SET advance_paid=v_next,amount=GREATEST(.01,v_next),settlement_status=v_status WHERE id=p_expense_id AND club_id=p_club_id;
    INSERT INTO public.expense_adjustments(club_id,campaign_id,expense_id,expense_source,adjustment_type,signed_amount,payment_mode,notes,logged_by) VALUES(p_club_id,v_expense.event_id,p_expense_id,'expenses',p_adjustment_type,p_signed_amount,COALESCE(p_payment_mode,'CASH'),p_notes,p_logged_by);
    v_result:=jsonb_build_object('expense_id',p_expense_id,'advance_paid',v_next,'settlement_status',v_status); UPDATE public.financial_rpc_idempotency SET result=v_result,completed_at=now() WHERE id=v_claim.id; RETURN v_result;
END; $$ LANGUAGE plpgsql SECURITY DEFINER SET search_path=public;

CREATE OR REPLACE FUNCTION public.replace_collector_atomic(
    p_club_id UUID,p_outgoing_collector_id UUID,p_replacement_collector_id UUID,p_reason TEXT,p_performed_by UUID,p_request_id UUID
) RETURNS JSONB AS $$
DECLARE v_claim public.financial_rpc_idempotency; v_hash TEXT:=md5(jsonb_build_object('outgoing',p_outgoing_collector_id,'replacement',p_replacement_collector_id,'reason',p_reason,'actor',p_performed_by)::text); v_id UUID;
BEGIN
    IF p_club_id IS NULL OR p_request_id IS NULL OR p_performed_by IS NULL THEN RAISE EXCEPTION 'Missing club, actor, or request context'; END IF;
    IF NOT public.financial_actor_authorized(p_club_id,p_performed_by,ARRAY['president','secretary']) THEN RAISE EXCEPTION 'Actor is not authorized for collector replacement'; END IF;
    INSERT INTO public.financial_rpc_idempotency(club_id,operation,request_id,payload_hash) VALUES(p_club_id,'replace_collector_atomic',p_request_id,v_hash) ON CONFLICT DO NOTHING;
    SELECT * INTO v_claim FROM public.financial_rpc_idempotency WHERE club_id=p_club_id AND operation='replace_collector_atomic' AND request_id=p_request_id FOR UPDATE;
    IF v_claim.payload_hash<>v_hash THEN RAISE EXCEPTION 'Request id was already used with a different payload'; END IF;
    IF v_claim.result IS NOT NULL THEN RETURN v_claim.result; END IF;
    IF p_outgoing_collector_id=p_replacement_collector_id THEN RAISE EXCEPTION 'Collectors must be different'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.club_members WHERE club_id=p_club_id AND user_id=p_outgoing_collector_id) THEN RAISE EXCEPTION 'Outgoing collector is not a club member'; END IF;
    IF NOT EXISTS(SELECT 1 FROM public.club_members WHERE club_id=p_club_id AND user_id=p_replacement_collector_id AND is_active) THEN RAISE EXCEPTION 'Replacement collector is not active'; END IF;
    UPDATE public.club_members SET is_active=false,replaced_by_user_id=p_replacement_collector_id WHERE club_id=p_club_id AND user_id=p_outgoing_collector_id;
    UPDATE public.houses SET assigned_collector_id=p_replacement_collector_id WHERE club_id=p_club_id AND assigned_collector_id=p_outgoing_collector_id;
    UPDATE public.collection_ledgers SET collector_id=p_replacement_collector_id WHERE club_id=p_club_id AND collector_id=p_outgoing_collector_id AND payment_status!='PAID';
    UPDATE public.visit_schedules SET collector_id=p_replacement_collector_id WHERE club_id=p_club_id AND collector_id=p_outgoing_collector_id AND status='SCHEDULED';
    INSERT INTO public.collector_replacements(club_id,outgoing_collector_id,replacement_collector_id,reason,performed_by) VALUES(p_club_id,p_outgoing_collector_id,p_replacement_collector_id,p_reason,p_performed_by) RETURNING id INTO v_id;
    UPDATE public.financial_rpc_idempotency SET result=jsonb_build_object('replacement_id',v_id),completed_at=now() WHERE id=v_claim.id; RETURN (SELECT result FROM public.financial_rpc_idempotency WHERE id=v_claim.id);
END; $$ LANGUAGE plpgsql SECURITY DEFINER SET search_path=public;

REVOKE ALL ON FUNCTION public.reconcile_cash_handover(UUID,UUID,UUID,NUMERIC,UUID,UUID,TEXT,TEXT,UUID) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.record_emergency_fund_entry(UUID,UUID,TEXT,NUMERIC,TEXT,UUID,UUID,UUID) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.adjust_expense_atomic(UUID,UUID,TEXT,NUMERIC,TEXT,TEXT,UUID,UUID,UUID) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.replace_collector_atomic(UUID,UUID,UUID,TEXT,UUID,UUID) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_cash_handover(UUID,UUID,UUID,NUMERIC,UUID,UUID,TEXT,TEXT,UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_emergency_fund_entry(UUID,UUID,TEXT,NUMERIC,TEXT,UUID,UUID,UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.adjust_expense_atomic(UUID,UUID,TEXT,NUMERIC,TEXT,TEXT,UUID,UUID,UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.replace_collector_atomic(UUID,UUID,UUID,TEXT,UUID,UUID) TO service_role;
