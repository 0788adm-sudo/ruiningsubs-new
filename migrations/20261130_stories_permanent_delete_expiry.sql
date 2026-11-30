-- RuinExpose Stories — permanent deletion + 24h expiry cleanup.
-- Safe to run multiple times. Complements 20261128 / 20261130 view hardening.
--
-- Goals:
-- 1) Expired Stories (expires_at <= now()) and soft-deleted leftovers are hard-deleted.
-- 2) story_views / story_likes CASCADE when native stories rows are removed.
-- 3) story_record_view refuses expired / deleted Stories (server clock).

CREATE TABLE IF NOT EXISTS public.stories (
  id bigserial PRIMARY KEY,
  legacy_id text UNIQUE,
  username text NOT NULL,
  anon_id text,
  account_type text NOT NULL DEFAULT 'anonymous',
  media_url text NOT NULL,
  thumb_url text,
  avatar_url text,
  owner_token_hash text NOT NULL,
  views_count integer NOT NULL DEFAULT 0,
  likes_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  deleted_at timestamptz,
  deleted_by text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS public.story_views (
  story_id bigint NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  viewer_key text NOT NULL,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, viewer_key)
);

CREATE TABLE IF NOT EXISTS public.story_likes (
  story_id bigint NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  liker_key text NOT NULL,
  liked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (story_id, liker_key)
);

ALTER TABLE public.story_views
  ADD COLUMN IF NOT EXISTS viewer_kind text;

-- Atomic view: one row per (story_id, viewer_key). Rejects expired/deleted.
CREATE OR REPLACE FUNCTION public.story_record_view(p_story_id bigint, p_viewer_key text)
RETURNS TABLE(counted boolean, views integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_kind text;
  v_inserted boolean := false;
  v_views integer := 0;
  v_expires timestamptz;
  v_deleted timestamptz;
BEGIN
  IF p_story_id IS NULL OR p_viewer_key IS NULL OR length(trim(p_viewer_key)) < 3 THEN
    RETURN QUERY SELECT false, 0;
    RETURN;
  END IF;

  SELECT expires_at, deleted_at INTO v_expires, v_deleted
  FROM public.stories WHERE id = p_story_id;

  IF NOT FOUND OR v_deleted IS NOT NULL OR v_expires IS NULL OR v_expires <= now() THEN
    RETURN QUERY SELECT false, 0;
    RETURN;
  END IF;

  IF left(p_viewer_key, 2) = 'u:' THEN
    v_kind := 'registered';
  ELSIF left(p_viewer_key, 2) = 'a:' THEN
    v_kind := 'anonymous';
  ELSE
    v_kind := 'session';
  END IF;

  BEGIN
    INSERT INTO public.story_views (story_id, viewer_key, viewer_kind)
    VALUES (p_story_id, p_viewer_key, v_kind);
    v_inserted := true;
  EXCEPTION WHEN unique_violation THEN
    v_inserted := false;
  END;

  IF v_inserted THEN
    UPDATE public.stories
    SET views_count = COALESCE(views_count, 0) + 1
    WHERE id = p_story_id
    RETURNING views_count INTO v_views;
  ELSE
    SELECT COALESCE(views_count, 0) INTO v_views
    FROM public.stories
    WHERE id = p_story_id;
  END IF;

  RETURN QUERY SELECT v_inserted, COALESCE(v_views, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.story_record_view(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.story_record_view(bigint, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.story_record_view(bigint, text) TO anon;
GRANT EXECUTE ON FUNCTION public.story_record_view(bigint, text) TO authenticated;

-- Hard-delete expired / soft-deleted native Stories (CASCADE clears views/likes).
CREATE OR REPLACE FUNCTION public.stories_purge_expired(p_limit integer DEFAULT 100)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer := 0;
BEGIN
  WITH doomed AS (
    SELECT id FROM public.stories
    WHERE deleted_at IS NOT NULL OR expires_at <= now()
    ORDER BY expires_at ASC NULLS FIRST
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 500))
  ),
  deleted AS (
    DELETE FROM public.stories s
    USING doomed d
    WHERE s.id = d.id
    RETURNING s.id
  )
  SELECT COUNT(*) INTO v_count FROM deleted;
  RETURN COALESCE(v_count, 0);
END;
$$;

REVOKE ALL ON FUNCTION public.stories_purge_expired(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.stories_purge_expired(integer) TO service_role;

ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stories_select_active ON public.stories;
CREATE POLICY stories_select_active ON public.stories
  FOR SELECT USING (deleted_at IS NULL AND expires_at > now());

DROP POLICY IF EXISTS story_views_select_none ON public.story_views;
CREATE POLICY story_views_select_none ON public.story_views
  FOR SELECT USING (false);

DROP POLICY IF EXISTS story_likes_select_own ON public.story_likes;
CREATE POLICY story_likes_select_own ON public.story_likes
  FOR SELECT USING (true);

COMMENT ON FUNCTION public.stories_purge_expired IS
  'Permanently delete expired or soft-deleted native Stories. View/like rows CASCADE.';
COMMENT ON FUNCTION public.story_record_view IS
  'Deduped public story view counter. One view per viewer_key. Ignores expired/deleted.';
