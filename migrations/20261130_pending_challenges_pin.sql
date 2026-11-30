-- Raise pending challenge capacity to 15 and support PIN A NEW PUBLICATION rewards.
-- Runtime primary path: CF notification boards via api/game-play.js
-- (__GAME_PENDING_TASKS__, __PIN_REWARDS__). These tables are an optional
-- Supabase mirror. Does NOT modify coin_* payment tables.

-- Optional mirror of pending game challenges / rewards (Dice · Roulette · Triki)
CREATE TABLE IF NOT EXISTS public.game_pending_tasks (
  id text PRIMARY KEY,
  username text NOT NULL,
  game text NOT NULL CHECK (game IN ('roulette','dice','tic_tac_toe','challenges','all')),
  session_id text,
  challenge_id text,
  title text NOT NULL DEFAULT 'Game task',
  description text NOT NULL DEFAULT '',
  instructions text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned','accepted','pending_review','completed','rejected')),
  reward_kind text NOT NULL DEFAULT ''
    CHECK (reward_kind IN ('','pin_new_publication')),
  auto_pin boolean NOT NULL DEFAULT false,
  require_media boolean NOT NULL DEFAULT true,
  post_id text,
  wear text,
  pose text,
  proof text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS game_pending_tasks_user_status_idx
  ON public.game_pending_tasks (username, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS game_pending_tasks_session_idx
  ON public.game_pending_tasks (username, game, session_id);

-- Enforce max 15 active (non-completed) pending challenges per user.
CREATE OR REPLACE FUNCTION public.game_pending_tasks_cap_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  active_count integer;
  max_pending integer := 15;
BEGIN
  IF NEW.status = 'completed' THEN
    RETURN NEW;
  END IF;
  SELECT COUNT(*) INTO active_count
  FROM public.game_pending_tasks
  WHERE username = NEW.username
    AND status <> 'completed'
    AND id <> NEW.id;
  IF active_count >= max_pending THEN
    RAISE EXCEPTION 'pending_cap: max % pending challenges', max_pending
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS game_pending_tasks_cap_trg ON public.game_pending_tasks;
CREATE TRIGGER game_pending_tasks_cap_trg
  BEFORE INSERT OR UPDATE OF status ON public.game_pending_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.game_pending_tasks_cap_check();

-- Extend game_rewards kinds to include pin-new-publication pending/fulfilled records
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'game_rewards'
  ) THEN
    BEGIN
      ALTER TABLE public.game_rewards DROP CONSTRAINT IF EXISTS game_rewards_kind_check;
    EXCEPTION WHEN undefined_object THEN
      NULL;
    END;
    BEGIN
      ALTER TABLE public.game_rewards
        ADD CONSTRAINT game_rewards_kind_check
        CHECK (kind IN ('pin','extend_10d','pin_new_publication'));
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END IF;
END $$;

COMMENT ON TABLE public.game_pending_tasks IS
  'Pending challenges/rewards for Exposure Dice, Ruin Roulette, and Triki. Cap: 15 active per user.';
COMMENT ON COLUMN public.game_pending_tasks.reward_kind IS
  'pin_new_publication = publish a NEW post that auto-pins after success.';
