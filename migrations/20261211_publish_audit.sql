-- Anonymous (and optional registered) publish audit: IP + country per post.
-- Written only by /api/publish-audit (server reads CF/Vercel headers — never trust client IP).
-- Safe to run multiple times.

CREATE TABLE IF NOT EXISTS public.publish_audit (
  id bigserial PRIMARY KEY,
  post_id text NOT NULL,
  username text NOT NULL DEFAULT '',
  anon_id text NOT NULL DEFAULT '',
  ip_address text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  user_agent text NOT NULL DEFAULT '',
  account_type text NOT NULL DEFAULT 'anonymous',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS publish_audit_post_id_uidx
  ON public.publish_audit (post_id);

CREATE INDEX IF NOT EXISTS publish_audit_anon_id_idx
  ON public.publish_audit (anon_id, created_at DESC)
  WHERE anon_id <> '';

CREATE INDEX IF NOT EXISTS publish_audit_username_idx
  ON public.publish_audit (username, created_at DESC)
  WHERE username <> '';

CREATE INDEX IF NOT EXISTS publish_audit_ip_idx
  ON public.publish_audit (ip_address, created_at DESC)
  WHERE ip_address <> '';

CREATE INDEX IF NOT EXISTS publish_audit_country_idx
  ON public.publish_audit (country, created_at DESC)
  WHERE country <> '';

COMMENT ON TABLE public.publish_audit IS
  'Server-stamped publisher IP/country for abuse investigations. Prefer admin API over direct REST.';

ALTER TABLE public.publish_audit ENABLE ROW LEVEL SECURITY;

-- Inserts: Vercel /api/publish-audit with anon or service key.
DO $$
BEGIN
  CREATE POLICY publish_audit_insert_anon
    ON public.publish_audit
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- SELECT allowed for anon/authenticated so /api/publish-audit lookup works with the
-- same key already shipped for profiles.ip_address. Do not query this table from the
-- public SPA — admin UI goes through /api/publish-audit with a CF admin Bearer.

DO $$
BEGIN
  CREATE POLICY publish_audit_select_anon
    ON public.publish_audit
    FOR SELECT
    TO anon, authenticated
    USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
