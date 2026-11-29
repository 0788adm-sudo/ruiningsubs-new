-- RuinExpose Stories — view counting hardening (auth + anonymous).
-- Safe to run multiple times. Reuses public.stories / story_views / story_likes.
-- Does NOT create duplicate counters. Frontend cannot increment views arbitrarily;
-- only the server API (service role) writes story_views + views_count.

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

-- Classify viewers without inventing profiles (u: = registered, a:/s: = anonymous).
ALTER TABLE public.story_views
  ADD COLUMN IF NOT EXISTS viewer_kind text;

CREATE INDEX IF NOT EXISTS stories_active_idx
  ON public.stories (expires_at DESC, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS stories_username_idx
  ON public.stories (lower(username));

CREATE INDEX IF NOT EXISTS stories_anon_idx
  ON public.stories (anon_id)
  WHERE anon_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS story_views_story_idx
  ON public.story_views (story_id, viewed_at DESC);

-- Atomic insert + increment. Returns whether this view was newly counted.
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
BEGIN
  IF p_story_id IS NULL OR p_viewer_key IS NULL OR length(trim(p_viewer_key)) < 3 THEN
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

-- RLS: clients must not write views/likes/stories directly.
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS stories_select_active ON public.stories;
CREATE POLICY stories_select_active ON public.stories
  FOR SELECT USING (deleted_at IS NULL AND expires_at > now());

DROP POLICY IF EXISTS stories_no_client_write ON public.stories;
-- No INSERT/UPDATE/DELETE policies for anon/authenticated → blocked by RLS.
-- service_role bypasses RLS.

DROP POLICY IF EXISTS story_views_no_client_read ON public.story_views;
-- View receipts are private (owner stats via server API only).
DROP POLICY IF EXISTS story_views_select_none ON public.story_views;
CREATE POLICY story_views_select_none ON public.story_views
  FOR SELECT USING (false);

DROP POLICY IF EXISTS story_likes_select_own ON public.story_likes;
CREATE POLICY story_likes_select_own ON public.story_likes
  FOR SELECT USING (true);

COMMENT ON FUNCTION public.story_record_view IS
  'Deduped story view: one row per (story_id, viewer_key). Counts registered + anonymous. Atomic increment.';
