-- Content Removal Requests (blackmail / harassment / non-consensual).
-- Public intake without accounts or email. Admin-only review + permanent media deletion.
-- Safe to run multiple times.
-- Apply in Supabase SQL editor (requires privileges to CREATE TABLE).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.removal_requests (
  id bigserial PRIMARY KEY,
  public_id uuid NOT NULL DEFAULT gen_random_uuid(),
  content_url text NOT NULL,
  contact_email text DEFAULT NULL,
  reason text NOT NULL,
  additional_info text DEFAULT '',
  post_id text DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  priority integer NOT NULL DEFAULT 0,
  hidden_during_review boolean NOT NULL DEFAULT false,
  media_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  deletion_result jsonb NOT NULL DEFAULT '{}'::jsonb,
  remaining_keys jsonb NOT NULL DEFAULT '[]'::jsonb,
  admin_notes text DEFAULT '',
  approved_by text DEFAULT '',
  approved_at timestamptz,
  rejected_by text DEFAULT '',
  rejected_at timestamptz,
  completed_at timestamptz,
  ip_hash text DEFAULT '',
  user_agent text DEFAULT '',
  cf_request_id text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT removal_requests_status_chk CHECK (
    status = ANY (ARRAY[
      'pending'::text,
      'under_review'::text,
      'approved'::text,
      'rejected'::text,
      'cleanup_pending'::text,
      'completed'::text,
      'resolved'::text
    ])
  ),
  CONSTRAINT removal_requests_reason_chk CHECK (
    reason = ANY (ARRAY[
      'posted_without_consent'::text,
      'intimate_without_permission'::text,
      'blackmail_extortion'::text,
      'harassment_threats'::text,
      'other_privacy'::text
    ])
  )
);

-- Repair older installs that required email (root cause of blocked anonymous submits).
DO $$
BEGIN
  ALTER TABLE public.removal_requests ALTER COLUMN contact_email DROP NOT NULL;
EXCEPTION WHEN undefined_table THEN
  NULL;
WHEN others THEN
  RAISE NOTICE 'contact_email nullability skipped: %', SQLERRM;
END $$;

DO $$
BEGIN
  ALTER TABLE public.removal_requests ADD COLUMN IF NOT EXISTS cf_request_id text DEFAULT '';
EXCEPTION WHEN others THEN
  RAISE NOTICE 'cf_request_id column skipped: %', SQLERRM;
END $$;

-- Allow resolved status on installs that already had the tighter CHECK.
DO $$
BEGIN
  ALTER TABLE public.removal_requests DROP CONSTRAINT IF EXISTS removal_requests_status_chk;
  ALTER TABLE public.removal_requests ADD CONSTRAINT removal_requests_status_chk CHECK (
    status = ANY (ARRAY[
      'pending'::text,
      'under_review'::text,
      'approved'::text,
      'rejected'::text,
      'cleanup_pending'::text,
      'completed'::text,
      'resolved'::text
    ])
  );
EXCEPTION WHEN others THEN
  RAISE NOTICE 'status check refresh skipped: %', SQLERRM;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS removal_requests_public_id_uidx
  ON public.removal_requests (public_id);

CREATE INDEX IF NOT EXISTS removal_requests_status_idx
  ON public.removal_requests (status, priority DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS removal_requests_post_idx
  ON public.removal_requests (post_id, created_at DESC)
  WHERE post_id IS NOT NULL AND btrim(post_id) <> '';

CREATE INDEX IF NOT EXISTS removal_requests_email_hash_idx
  ON public.removal_requests (contact_email, created_at DESC)
  WHERE contact_email IS NOT NULL AND btrim(contact_email) <> '';

CREATE INDEX IF NOT EXISTS removal_requests_ip_hash_idx
  ON public.removal_requests (ip_hash, created_at DESC)
  WHERE ip_hash IS NOT NULL AND btrim(ip_hash) <> '';

COMMENT ON TABLE public.removal_requests IS
  'Harassment/blackmail/non-consensual removal intake (no account, email optional). status: pending|under_review|approved|rejected|cleanup_pending|completed|resolved. Media keys + deletion_result document permanent R2 cleanup; do not store media bytes.';

COMMENT ON COLUMN public.removal_requests.contact_email IS
  'Optional contact email. NULL/empty is valid — never invent an address.';

-- RLS: public may INSERT (API submit via anon key). SELECT/UPDATE stay open for
-- server handlers that use the anon key when service role is unavailable.
-- Emails are never rendered in the public SPA; admin UI loads rows via /api/removal-request.
ALTER TABLE public.removal_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'removal_requests'
      AND policyname = 'removal_requests_insert_all'
  ) THEN
    CREATE POLICY removal_requests_insert_all
      ON public.removal_requests FOR INSERT
      WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'removal_requests'
      AND policyname = 'removal_requests_select_all'
  ) THEN
    CREATE POLICY removal_requests_select_all
      ON public.removal_requests FOR SELECT
      USING (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'removal_requests'
      AND policyname = 'removal_requests_update_all'
  ) THEN
    CREATE POLICY removal_requests_update_all
      ON public.removal_requests FOR UPDATE
      USING (true)
      WITH CHECK (true);
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'removal_requests RLS policies skipped: %', SQLERRM;
END $$;

-- Background cleanup queue for failed R2 deletes (retry safely).
CREATE TABLE IF NOT EXISTS public.removal_cleanup_jobs (
  id bigserial PRIMARY KEY,
  removal_request_id bigint NOT NULL REFERENCES public.removal_requests(id) ON DELETE CASCADE,
  object_key text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  last_error text DEFAULT '',
  status text NOT NULL DEFAULT 'pending',
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT removal_cleanup_jobs_status_chk CHECK (
    status = ANY (ARRAY['pending'::text, 'done'::text, 'failed'::text])
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS removal_cleanup_jobs_req_key_uidx
  ON public.removal_cleanup_jobs (removal_request_id, object_key);

CREATE INDEX IF NOT EXISTS removal_cleanup_jobs_pending_idx
  ON public.removal_cleanup_jobs (status, next_attempt_at ASC)
  WHERE status = 'pending';

ALTER TABLE public.removal_cleanup_jobs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'removal_cleanup_jobs'
      AND policyname = 'removal_cleanup_jobs_all'
  ) THEN
    CREATE POLICY removal_cleanup_jobs_all
      ON public.removal_cleanup_jobs FOR ALL
      USING (true)
      WITH CHECK (true);
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'removal_cleanup_jobs RLS policies skipped: %', SQLERRM;
END $$;
