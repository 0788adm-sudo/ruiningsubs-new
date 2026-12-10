-- Comments must be publicly readable and insertable so every browser
-- (Safari / Chrome / guest / registered) sees the same thread.
-- Safe to run multiple times. Does NOT touch payment tables.

-- Ensure expected columns exist (older DBs may lack user_id).
ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS user_id text;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS username text;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS text text;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS post_id text;

ALTER TABLE public.comments
  ADD COLUMN IF NOT EXISTS created_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS comments_post_id_created_idx
  ON public.comments (post_id, created_at);

COMMENT ON TABLE public.comments IS
  'Public post comments. SELECT open to anon+authenticated; INSERT allowed for anon+authenticated.';

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  -- Public read: anyone who can view a post can read its comments.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'comments'
      AND policyname = 'comments_select_public'
  ) THEN
    CREATE POLICY comments_select_public
      ON public.comments
      FOR SELECT
      TO anon, authenticated
      USING (true);
  END IF;

  -- Public insert: guests and signed-in users can comment.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'comments'
      AND policyname = 'comments_insert_public'
  ) THEN
    CREATE POLICY comments_insert_public
      ON public.comments
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        text IS NOT NULL
        AND length(btrim(text)) > 0
        AND length(btrim(text)) <= 2000
        AND post_id IS NOT NULL
        AND length(btrim(post_id)) > 0
      );
  END IF;

  -- Authors (or service/admin paths) may delete their own rows when user_id matches.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'comments'
      AND policyname = 'comments_delete_own'
  ) THEN
    CREATE POLICY comments_delete_own
      ON public.comments
      FOR DELETE
      TO authenticated
      USING (
        user_id IS NOT NULL
        AND user_id = auth.uid()::text
      );
  END IF;
EXCEPTION
  WHEN undefined_table THEN
    RAISE NOTICE 'comments table missing — skipped RLS';
  WHEN OTHERS THEN
    RAISE NOTICE 'comments RLS policies skipped: %', SQLERRM;
END $$;

-- Drop overly-restrictive legacy policies that hide other users' comments
-- (only if they exist and conflict with public read). Keep this list conservative.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='comments' AND policyname='comments_select_own'
  ) THEN
    DROP POLICY comments_select_own ON public.comments;
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname='public' AND tablename='comments' AND policyname='Users can view own comments'
  ) THEN
    DROP POLICY "Users can view own comments" ON public.comments;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'legacy comments policy cleanup skipped: %', SQLERRM;
END $$;
