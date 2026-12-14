-- ============================================================================
-- CollectiQ — Migration 00011: Phase 3 WhatsApp Automation & Role-Wise NLP Logs
-- Covers:
--   2. WhatsApp Automation Rules & Dispatch Audit Log (COL-4.4)
--   3. Role-Wise Gemini AI / NLP Interactions Audit Log (DON-3.2)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.whatsapp_automation_rules (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    rule_code       TEXT NOT NULL,
    title           TEXT NOT NULL,
    trigger_type    TEXT NOT NULL CHECK (trigger_type IN ('BEFORE_DUE', 'OVERDUE', 'PARTIAL_BALANCE', 'INSTANT_RECEIPT', 'LAPSED_VIP')),
    days_offset     INT NOT NULL DEFAULT 0,
    is_enabled      BOOLEAN NOT NULL DEFAULT true,
    template_text   TEXT NOT NULL,
    updated_by      UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_whatsapp_rule_per_club UNIQUE (club_id, rule_code)
);

CREATE TABLE IF NOT EXISTS public.whatsapp_message_logs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id         UUID NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
    rule_code       TEXT,
    pledge_id       TEXT,
    donor_name      TEXT NOT NULL,
    phone           TEXT,
    message_text    TEXT NOT NULL,
    wa_link         TEXT,
    delivery_mode   TEXT NOT NULL DEFAULT 'WA_ME_QUEUE' CHECK (delivery_mode IN ('CLOUD_API', 'WA_ME_QUEUE')),
    status          TEXT NOT NULL DEFAULT 'QUEUED' CHECK (status IN ('QUEUED', 'SENT', 'OPENED', 'FAILED')),
    triggered_by    UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nlp_interactions (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    club_id             UUID REFERENCES public.clubs(id) ON DELETE SET NULL,
    user_id             UUID REFERENCES public.users(id) ON DELETE SET NULL,
    user_role           TEXT NOT NULL DEFAULT 'public',
    prompt_text         TEXT NOT NULL,
    detected_intent     TEXT NOT NULL,
    extracted_entities  JSONB DEFAULT '{}'::jsonb,
    response_text       TEXT NOT NULL,
    provider            TEXT NOT NULL DEFAULT 'LOCAL_ENGINE',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wa_logs_club ON public.whatsapp_message_logs (club_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_nlp_interactions_club ON public.nlp_interactions (club_id, created_at DESC);

ALTER TABLE public.whatsapp_automation_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_message_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nlp_interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY wa_rules_all ON public.whatsapp_automation_rules FOR ALL USING (true);
CREATE POLICY wa_logs_all ON public.whatsapp_message_logs FOR ALL USING (true);
CREATE POLICY nlp_interactions_all ON public.nlp_interactions FOR ALL USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_automation_rules TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.whatsapp_message_logs TO authenticated, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nlp_interactions TO authenticated, anon;
