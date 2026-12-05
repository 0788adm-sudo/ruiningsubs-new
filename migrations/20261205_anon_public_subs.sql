-- Permanent public SubN labels for anonymous users (display-only).
-- Runtime primary path remains CF board __ANON_SUBS__ via api/game-play.js.
-- This optional Supabase mirror keeps consecutive Sub numbers durable / queryable.
-- Does NOT rewrite posts.username, profiles.username, auth ids, or XP balances.

CREATE TABLE IF NOT EXISTS public.anon_public_subs (
  anonymous_user_id text PRIMARY KEY,
  sub_number integer NOT NULL UNIQUE CHECK (sub_number >= 1),
  display_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS anon_public_subs_sub_number_uidx
  ON public.anon_public_subs (sub_number);

CREATE INDEX IF NOT EXISTS anon_public_subs_created_idx
  ON public.anon_public_subs (created_at DESC);

COMMENT ON TABLE public.anon_public_subs IS
  'Display-only SubN registry for anonymous users. Internal anon_<id> / auth ids stay unchanged.';

-- Sequence helper for allocating the next Sub number (floor 6482 when empty).
CREATE TABLE IF NOT EXISTS public.anon_public_sub_meta (
  id text PRIMARY KEY DEFAULT 'default',
  next_sub_number integer NOT NULL DEFAULT 6482,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.anon_public_sub_meta (id, next_sub_number)
VALUES ('default', 6482)
ON CONFLICT (id) DO NOTHING;
