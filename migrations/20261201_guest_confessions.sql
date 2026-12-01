-- RuinExpose — guest confessions (Wall → Confessions) without account.
-- Narrow write path only: text confession posts. Does NOT open other tables.
-- Does NOT disable RLS. Safe to run multiple times.

CREATE TABLE IF NOT EXISTS public.confession_publish_log (
  id bigserial PRIMARY KEY,
  publisher_key text NOT NULL,
  anon_id text,
  post_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS confession_publish_log_key_time_idx
  ON public.confession_publish_log (publisher_key, created_at DESC);

COMMENT ON TABLE public.confession_publish_log IS
  'Audit + rate-limit trail for guest/anonymous Wall confessions. Not a public feed.';

ALTER TABLE public.confession_publish_log ENABLE ROW LEVEL SECURITY;

-- No anon INSERT/SELECT policies on the log table. Only SECURITY DEFINER RPC writes.

CREATE OR REPLACE FUNCTION public.publish_guest_confession(
  p_username text,
  p_description text,
  p_title text DEFAULT '',
  p_deletion_tier text DEFAULT 'deletable',
  p_anon_id text DEFAULT NULL,
  p_user_id text DEFAULT NULL
)
RETURNS SETOF public.posts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_text text := trim(coalesce(p_description, ''));
  v_user text := left(trim(both FROM coalesce(p_username, '')), 64);
  v_title text := left(trim(both FROM coalesce(p_title, '')), 90);
  v_tier text := lower(trim(both FROM coalesce(p_deletion_tier, 'deletable')));
  v_anon text := lower(regexp_replace(coalesce(p_anon_id, ''), '[^a-z0-9_-]', '', 'g'));
  v_key text;
  v_tags text[];
  v_last timestamptz;
  v_hour int;
  v_day int;
  v_row public.posts%ROWTYPE;
  v_sql text;
BEGIN
  IF length(v_text) < 3 THEN
    RAISE EXCEPTION 'Write something first';
  END IF;
  IF length(v_text) > 4000 THEN
    RAISE EXCEPTION 'Confession too long (4000 max)';
  END IF;
  IF v_user = '' THEN
    RAISE EXCEPTION 'Identity required';
  END IF;
  IF v_tier NOT IN ('deletable', 'locked', 'permanent') THEN
    v_tier := 'deletable';
  END IF;
  IF length(v_anon) < 8 THEN
    v_anon := NULL;
  ELSE
    v_anon := left(v_anon, 48);
  END IF;

  v_key := left(coalesce(v_anon, lower(v_user)), 64);

  SELECT max(created_at) INTO v_last
  FROM public.confession_publish_log
  WHERE publisher_key = v_key;

  IF v_last IS NOT NULL AND v_last > now() - interval '45 seconds' THEN
    RAISE EXCEPTION 'Wait before another confession';
  END IF;

  SELECT count(*) INTO v_hour
  FROM public.confession_publish_log
  WHERE publisher_key = v_key
    AND created_at > now() - interval '1 hour';
  IF v_hour >= 6 THEN
    RAISE EXCEPTION 'Confession limit: 6/hour';
  END IF;

  SELECT count(*) INTO v_day
  FROM public.confession_publish_log
  WHERE publisher_key = v_key
    AND created_at > now() - interval '24 hours';
  IF v_day >= 20 THEN
    RAISE EXCEPTION 'Confession limit: 20/day';
  END IF;

  v_tags := ARRAY[
    'normal_feed',
    'confession',
    'confessions',
    'wall_text',
    'confession_post',
    'status',
    'account:anonymous',
    'del:' || v_tier
  ];
  IF v_anon IS NOT NULL THEN
    v_tags := v_tags || ARRAY['anon_id:' || v_anon];
  END IF;

  -- Prefer richer columns when present; fall back for older schemas.
  BEGIN
    INSERT INTO public.posts (
      username, title, description, tags, image_url, expires_at, extend_amount,
      deletion_tier, free_deletion_enabled, user_id
    ) VALUES (
      v_user, v_title, v_text, v_tags, NULL, NULL, 0,
      v_tier, (v_tier = 'deletable'), NULLIF(left(coalesce(p_user_id, ''), 64), '')
    )
    RETURNING * INTO v_row;
  EXCEPTION WHEN undefined_column THEN
    INSERT INTO public.posts (
      username, title, description, tags, image_url, expires_at, extend_amount
    ) VALUES (
      v_user, v_title, v_text, v_tags, NULL, NULL, 0
    )
    RETURNING * INTO v_row;
  END;

  INSERT INTO public.confession_publish_log (publisher_key, anon_id, post_id)
  VALUES (v_key, v_anon, v_row.id::text);

  RETURN NEXT v_row;
END;
$$;

COMMENT ON FUNCTION public.publish_guest_confession(text, text, text, text, text, text) IS
  'Guest/anonymous Wall confession publisher. Text-only confession tags. Rate-limited. Does not open other tables.';

REVOKE ALL ON FUNCTION public.publish_guest_confession(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_guest_confession(text, text, text, text, text, text) TO anon, authenticated;
