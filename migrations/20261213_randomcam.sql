-- RandomCam (Omegle-style 1:1) — waiting queue, matches, reports, RPCs.
-- Safe to run multiple times. Run in Supabase SQL Editor, then enable Realtime
-- for public.active_matches (Database → Replication) if not auto-added below.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── waiting_queue ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.waiting_queue (
  user_id uuid PRIMARY KEY,
  username text NOT NULL,
  status text NOT NULL DEFAULT 'waiting'
    CHECK (status IN ('waiting', 'matched')),
  match_id uuid,
  heartbeat_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS waiting_queue_status_hb_idx
  ON public.waiting_queue (status, heartbeat_at DESC);

COMMENT ON TABLE public.waiting_queue IS
  'RandomCam lobby. Rows older than ~45s are treated as stale and removed by join RPC.';

-- ─── active_matches ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.active_matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a uuid NOT NULL,
  user_b uuid NOT NULL,
  username_a text NOT NULL DEFAULT '',
  username_b text NOT NULL DEFAULT '',
  initiator uuid NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'ended')),
  offer_sdp text,
  answer_sdp text,
  ice_a jsonb NOT NULL DEFAULT '[]'::jsonb,
  ice_b jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  ended_by uuid,
  CONSTRAINT active_matches_users_distinct CHECK (user_a <> user_b)
);

CREATE INDEX IF NOT EXISTS active_matches_user_a_active_idx
  ON public.active_matches (user_a) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS active_matches_user_b_active_idx
  ON public.active_matches (user_b) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS active_matches_created_idx
  ON public.active_matches (created_at DESC);

COMMENT ON TABLE public.active_matches IS
  'RandomCam 1:1 sessions. initiator creates the WebRTC offer. Signaling fields updated by participants.';

-- ─── reports (existing table) — extend for RandomCam ─────────────────────────
CREATE TABLE IF NOT EXISTS public.reports (
  id bigserial PRIMARY KEY,
  post_id bigint,
  from_user text,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS reported_user text;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS match_id uuid;
ALTER TABLE public.reports ADD COLUMN IF NOT EXISTS kind text;

CREATE INDEX IF NOT EXISTS reports_kind_created_idx
  ON public.reports (kind, created_at DESC)
  WHERE kind IS NOT NULL;

COMMENT ON COLUMN public.reports.kind IS
  'Optional classifier: randomcam | content_removal | post | …';

-- ─── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.waiting_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.active_matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY waiting_queue_select_own ON public.waiting_queue
    FOR SELECT TO authenticated
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY waiting_queue_insert_own ON public.waiting_queue
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY waiting_queue_update_own ON public.waiting_queue
    FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY waiting_queue_delete_own ON public.waiting_queue
    FOR DELETE TO authenticated
    USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY active_matches_select_participant ON public.active_matches
    FOR SELECT TO authenticated
    USING (auth.uid() = user_a OR auth.uid() = user_b);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY active_matches_update_participant ON public.active_matches
    FOR UPDATE TO authenticated
    USING (auth.uid() = user_a OR auth.uid() = user_b)
    WITH CHECK (auth.uid() = user_a OR auth.uid() = user_b);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY reports_insert_auth ON public.reports
    FOR INSERT TO authenticated
    WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY reports_select_own ON public.reports
    FOR SELECT TO authenticated
    USING (
      from_user IS NOT NULL
      AND lower(from_user) = lower(coalesce(auth.jwt() ->> 'email', ''))
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ─── Realtime ────────────────────────────────────────────────────────────────
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.active_matches;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL;
END $$;

-- ─── Helpers / RPCs (SECURITY DEFINER, locked to caller uid) ─────────────────
CREATE OR REPLACE FUNCTION public.randomcam_active_for(p_uid uuid)
RETURNS public.active_matches
LANGUAGE sql
STABLE
AS $$
  SELECT * FROM public.active_matches
  WHERE status = 'active' AND (user_a = p_uid OR user_b = p_uid)
  ORDER BY created_at DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_join(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  uname text := left(regexp_replace(coalesce(p_username, ''), '^@', '', 'g'), 64);
  existing public.active_matches;
  partner public.waiting_queue;
  mid uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF uname = '' THEN
    uname := 'user_' || substr(uid::text, 1, 8);
  END IF;

  -- Drop stale waiters
  DELETE FROM public.waiting_queue
  WHERE heartbeat_at < now() - interval '45 seconds';

  -- Already matched?
  existing := public.randomcam_active_for(uid);
  IF existing.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'matched', true,
      'match', to_jsonb(existing)
    );
  END IF;

  -- Claim oldest waiting peer (skip locked for concurrency)
  SELECT * INTO partner
  FROM public.waiting_queue w
  WHERE w.status = 'waiting'
    AND w.user_id <> uid
    AND w.heartbeat_at > now() - interval '30 seconds'
  ORDER BY w.created_at ASC
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF partner.user_id IS NOT NULL THEN
    mid := gen_random_uuid();
    INSERT INTO public.active_matches (
      id, user_a, user_b, username_a, username_b, initiator, status
    ) VALUES (
      mid,
      partner.user_id,
      uid,
      partner.username,
      uname,
      partner.user_id, -- first in queue creates the offer
      'active'
    );

    DELETE FROM public.waiting_queue WHERE user_id IN (uid, partner.user_id);

    existing := public.randomcam_active_for(uid);
    RETURN jsonb_build_object(
      'ok', true,
      'matched', true,
      'match', to_jsonb(existing)
    );
  END IF;

  INSERT INTO public.waiting_queue (user_id, username, status, heartbeat_at, created_at)
  VALUES (uid, uname, 'waiting', now(), now())
  ON CONFLICT (user_id) DO UPDATE
    SET username = EXCLUDED.username,
        status = 'waiting',
        match_id = NULL,
        heartbeat_at = now();

  RETURN jsonb_build_object('ok', true, 'matched', false, 'waiting', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_heartbeat()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  UPDATE public.waiting_queue
  SET heartbeat_at = now()
  WHERE user_id = uid AND status = 'waiting';
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_leave(p_end_match boolean DEFAULT true)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  m public.active_matches;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  DELETE FROM public.waiting_queue WHERE user_id = uid;

  IF coalesce(p_end_match, true) THEN
    m := public.randomcam_active_for(uid);
    IF m.id IS NOT NULL THEN
      UPDATE public.active_matches
      SET status = 'ended', ended_at = now(), ended_by = uid
      WHERE id = m.id AND status = 'active';
    END IF;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_next(p_username text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  m public.active_matches;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  m := public.randomcam_active_for(uid);
  IF m.id IS NOT NULL THEN
    UPDATE public.active_matches
    SET status = 'ended', ended_at = now(), ended_by = uid
    WHERE id = m.id AND status = 'active';
  END IF;

  DELETE FROM public.waiting_queue WHERE user_id = uid;

  RETURN public.randomcam_join(p_username);
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_set_sdp(
  p_match_id uuid,
  p_kind text,
  p_sdp text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  m public.active_matches;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF p_kind NOT IN ('offer', 'answer') THEN
    RAISE EXCEPTION 'bad_kind';
  END IF;

  SELECT * INTO m FROM public.active_matches
  WHERE id = p_match_id AND status = 'active'
    AND (user_a = uid OR user_b = uid)
  FOR UPDATE;

  IF m.id IS NULL THEN
    RAISE EXCEPTION 'match_not_found';
  END IF;

  IF p_kind = 'offer' THEN
    IF uid <> m.initiator THEN
      RAISE EXCEPTION 'not_initiator';
    END IF;
    UPDATE public.active_matches SET offer_sdp = p_sdp WHERE id = m.id;
  ELSE
    IF uid = m.initiator THEN
      RAISE EXCEPTION 'initiator_cannot_answer';
    END IF;
    UPDATE public.active_matches SET answer_sdp = p_sdp WHERE id = m.id;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_add_ice(
  p_match_id uuid,
  p_candidate jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  m public.active_matches;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF p_candidate IS NULL OR p_candidate = 'null'::jsonb THEN
    RETURN jsonb_build_object('ok', true, 'skipped', true);
  END IF;

  SELECT * INTO m FROM public.active_matches
  WHERE id = p_match_id AND status = 'active'
    AND (user_a = uid OR user_b = uid)
  FOR UPDATE;

  IF m.id IS NULL THEN
    RAISE EXCEPTION 'match_not_found';
  END IF;

  IF uid = m.user_a THEN
    UPDATE public.active_matches
    SET ice_a = (
      SELECT jsonb_agg(x) FROM (
        SELECT x FROM jsonb_array_elements(coalesce(ice_a, '[]'::jsonb) || jsonb_build_array(p_candidate)) AS t(x)
        LIMIT 40
      ) s
    )
    WHERE id = m.id;
  ELSE
    UPDATE public.active_matches
    SET ice_b = (
      SELECT jsonb_agg(x) FROM (
        SELECT x FROM jsonb_array_elements(coalesce(ice_b, '[]'::jsonb) || jsonb_build_array(p_candidate)) AS t(x)
        LIMIT 40
      ) s
    )
    WHERE id = m.id;
  END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  m public.active_matches;
  waiting boolean := false;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  m := public.randomcam_active_for(uid);
  SELECT EXISTS(
    SELECT 1 FROM public.waiting_queue WHERE user_id = uid AND status = 'waiting'
  ) INTO waiting;

  IF m.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'matched', true,
      'waiting', false,
      'match', to_jsonb(m)
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'matched', false,
    'waiting', waiting
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.randomcam_report(
  p_match_id uuid,
  p_reported_user text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  m public.active_matches;
  reporter text;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO m FROM public.active_matches
  WHERE id = p_match_id
    AND (user_a = uid OR user_b = uid);

  IF m.id IS NULL THEN
    RAISE EXCEPTION 'match_not_found';
  END IF;

  reporter := CASE WHEN uid = m.user_a THEN m.username_a ELSE m.username_b END;

  INSERT INTO public.reports (from_user, reported_user, match_id, kind, reason, created_at)
  VALUES (
    reporter,
    left(coalesce(p_reported_user, ''), 128),
    p_match_id,
    'randomcam',
    left(coalesce(NULLIF(trim(p_reason), ''), 'abuse'), 2000),
    now()
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.randomcam_join(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_heartbeat() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_leave(boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_next(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_set_sdp(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_add_ice(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_status() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.randomcam_report(uuid, text, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.randomcam_join(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_heartbeat() TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_leave(boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_next(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_set_sdp(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_add_ice(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.randomcam_report(uuid, text, text) TO authenticated;

-- service_role can also call (API routes / admin)
GRANT EXECUTE ON FUNCTION public.randomcam_join(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_heartbeat() TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_leave(boolean) TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_next(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_set_sdp(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_add_ice(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_status() TO service_role;
GRANT EXECUTE ON FUNCTION public.randomcam_report(uuid, text, text) TO service_role;
