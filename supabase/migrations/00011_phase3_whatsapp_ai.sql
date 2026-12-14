-- ============================================================================
-- CollectiQ — Migration 00011: Phase 3 WhatsApp Automation & Role-Wise NLP Logs
-- Hardened multi-tenant RLS and least-privilege grants
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_automation_rules (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id       UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    rule_code     TEXT NOT NULL,
    title         TEXT NOT NULL,
    trigger_type  TEXT NOT NULL CHECK (trigger_type IN ('BEFORE_DUE', 'OVERDUE', 'PARTIAL_BALANCE', 'INSTANT_RECEIPT', 'LAPSED_VIP')),
    days_offset   INT NOT NULL DEFAULT 0,
    is_enabled    BOOLEAN NOT NULL DEFAULT true,
    template_text TEXT NOT NULL,
    updated_by    UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_whatsapp_rule_per_club UNIQUE (club_id, rule_code)
);

DROP TRIGGER IF EXISTS trg_whatsapp_rules_updated_at ON public.whatsapp_automation_rules;
CREATE TRIGGER trg_whatsapp_rules_updated_at
    BEFORE UPDATE ON public.whatsapp_automation_rules
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at();

CREATE TABLE IF NOT EXISTS public.whatsapp_message_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id       UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    rule_code     TEXT,
    pledge_id     TEXT,
    donor_name    TEXT NOT NULL,
    phone         TEXT,
    message_text  TEXT NOT NULL,
    wa_link       TEXT,
    delivery_mode TEXT NOT NULL DEFAULT 'WA_ME_QUEUE' CHECK (delivery_mode IN ('CLOUD_API', 'WA_ME_QUEUE')),
    status        TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'SENT', 'OPENED', 'FAILED')),
    triggered_by  UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nlp_interactions (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id            UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    user_id            UUID REFERENCES public.users(id) ON DELETE SET NULL,
    user_role          TEXT NOT NULL DEFAULT 'collector',
    prompt_text        TEXT NOT NULL,
    detected_intent    TEXT NOT NULL,
    extracted_entities JSONB DEFAULT '{}'::jsonb,
    response_text      TEXT NOT NULL,
    provider           TEXT NOT NULL DEFAULT 'LOCAL_ENGINE',
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_rules_club        ON public.whatsapp_automation_rules (club_id);
CREATE INDEX IF NOT EXISTS idx_wa_logs_club         ON public.whatsapp_message_logs (club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nlp_interactions_club ON public.nlp_interactions (club_id, created_at DESC);

ALTER TABLE public.whatsapp_automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_message_logs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nlp_interactions          ENABLE ROW LEVEL SECURITY;

-- whatsapp_automation_rules
DROP POLICY IF EXISTS wa_rules_select ON public.whatsapp_automation_rules;
CREATE POLICY wa_rules_select ON public.whatsapp_automation_rules FOR SELECT
    USING (club_id = public.auth_club_id());
DROP POLICY IF EXISTS wa_rules_insert ON public.whatsapp_automation_rules;
CREATE POLICY wa_rules_insert ON public.whatsapp_automation_rules FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));
DROP POLICY IF EXISTS wa_rules_update ON public.whatsapp_automation_rules;
CREATE POLICY wa_rules_update ON public.whatsapp_automation_rules FOR UPDATE
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'))
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));

-- whatsapp_message_logs
DROP POLICY IF EXISTS wa_logs_select ON public.whatsapp_message_logs;
CREATE POLICY wa_logs_select ON public.whatsapp_message_logs FOR SELECT
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier', 'collector'));
DROP POLICY IF EXISTS wa_logs_insert ON public.whatsapp_message_logs;
CREATE POLICY wa_logs_insert ON public.whatsapp_message_logs FOR INSERT
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier', 'collector'));
DROP POLICY IF EXISTS wa_logs_update ON public.whatsapp_message_logs;
CREATE POLICY wa_logs_update ON public.whatsapp_message_logs FOR UPDATE
    USING (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'))
    WITH CHECK (club_id = public.auth_club_id() AND public.auth_role() IN ('president', 'secretary', 'cashier'));

-- nlp_interactions
DROP POLICY IF EXISTS nlp_interactions_select ON public.nlp_interactions;
CREATE POLICY nlp_interactions_select ON public.nlp_interactions FOR SELECT
    USING (
        club_id = public.auth_club_id()
        AND (
            public.auth_role() IN ('president', 'secretary', 'cashier')
            OR user_id = (SELECT id FROM public.users WHERE auth_uid = public.auth_uid())
        )
    );
DROP POLICY IF EXISTS nlp_interactions_insert ON public.nlp_interactions;
CREATE POLICY nlp_interactions_insert ON public.nlp_interactions FOR INSERT
    WITH CHECK (club_id = public.auth_club_id());

REVOKE ALL ON public.whatsapp_automation_rules FROM anon;
REVOKE ALL ON public.whatsapp_message_logs     FROM anon;
REVOKE ALL ON public.nlp_interactions          FROM anon;

GRANT SELECT, INSERT, UPDATE ON public.whatsapp_automation_rules TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.whatsapp_message_logs     TO authenticated;
GRANT SELECT, INSERT         ON public.nlp_interactions          TO authenticated;
