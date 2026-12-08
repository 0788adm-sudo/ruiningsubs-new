-- XP system audit follow-up: daily claim notes + verified badge reward kind.
-- Runtime primary path remains CF boards via api/game-xp.js.
-- Optional Supabase mirror hardening only — does not wipe existing XP.

-- Allow verified_badge in reward catalog / requests (additive).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'game_xp_reward_defs'
  ) THEN
    BEGIN
      ALTER TABLE public.game_xp_reward_defs DROP CONSTRAINT IF EXISTS game_xp_reward_defs_kind_check;
    EXCEPTION WHEN undefined_object THEN NULL;
    END;
    ALTER TABLE public.game_xp_reward_defs
      ADD CONSTRAINT game_xp_reward_defs_kind_check
      CHECK (kind IN ('pin', 'print_in_public', 'verified_badge'));
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'game_xp_reward_requests'
  ) THEN
    BEGIN
      ALTER TABLE public.game_xp_reward_requests DROP CONSTRAINT IF EXISTS game_xp_reward_requests_reward_kind_check;
    EXCEPTION WHEN undefined_object THEN NULL;
    END;
    ALTER TABLE public.game_xp_reward_requests
      ADD CONSTRAINT game_xp_reward_requests_reward_kind_check
      CHECK (reward_kind IN ('pin', 'print_in_public', 'verified_badge'));
  END IF;
END $$;

-- Seed verified badge definition (idempotent).
INSERT INTO public.game_xp_reward_defs (id, name, description, xp_cost, kind, enabled, requirements)
VALUES (
  'verified_badge',
  'VERIFIED BADGE',
  'Redeem 300 XP once for a verified badge on your profile.',
  300,
  'verified_badge',
  true,
  '{"one_time":true}'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  xp_cost = EXCLUDED.xp_cost,
  kind = EXCLUDED.kind,
  enabled = EXCLUDED.enabled,
  requirements = EXCLUDED.requirements,
  updated_at = now();

-- Soft profile flags for verified badge persistence (ignore if columns exist).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    BEGIN
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS xp_verified boolean DEFAULT false;
    EXCEPTION WHEN duplicate_column THEN NULL;
    END;
    BEGIN
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verified_badge boolean DEFAULT false;
    EXCEPTION WHEN duplicate_column THEN NULL;
    END;
  END IF;
END $$;

COMMENT ON TABLE public.game_xp_reward_defs IS
  'PIN / PRINT IN PUBLIC / VERIFIED BADGE. Costs admin-overridable; server validates all redemptions.';
