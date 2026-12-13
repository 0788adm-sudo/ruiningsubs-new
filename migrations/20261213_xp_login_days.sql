-- Durable login-day / streak tracking for Games XP rewards (America/Bogota).
-- Runtime still mirrors to CF board __GAME_LOGIN_DAYS__; these columns are the
-- durable source of truth for Print-in-Public "20 login days" and streak UI.
-- Does not wipe XP or alter coin_* tables.

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'profiles'
  ) THEN
    BEGIN
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS login_days integer NOT NULL DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN NULL;
    END;
    BEGIN
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS total_login_days integer NOT NULL DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN NULL;
    END;
    BEGIN
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS best_login_days integer NOT NULL DEFAULT 0;
    EXCEPTION WHEN duplicate_column THEN NULL;
    END;
    BEGIN
      -- Bogota calendar day key YYYY-MM-DD (not a timestamptz)
      ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_login_date text;
    EXCEPTION WHEN duplicate_column THEN NULL;
    END;
  END IF;
END $$;

-- Ensure optional ledger mirror exists (idempotent with 20261201 migration).
CREATE TABLE IF NOT EXISTS public.game_xp_ledger (
  event_id text PRIMARY KEY,
  username text NOT NULL,
  action text NOT NULL,
  amount integer NOT NULL,
  balance_after integer,
  day_key text NOT NULL,
  ref_id text,
  status text NOT NULL DEFAULT 'applied'
    CHECK (status IN ('applied','pending','reversed','rejected','blocked')),
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS game_xp_ledger_user_day_idx
  ON public.game_xp_ledger (username, day_key, created_at DESC);
CREATE INDEX IF NOT EXISTS game_xp_ledger_user_created_idx
  ON public.game_xp_ledger (username, created_at DESC);

CREATE TABLE IF NOT EXISTS public.game_daily_task_progress (
  id text PRIMARY KEY,
  username text NOT NULL,
  task_id text NOT NULL,
  day_key text NOT NULL,
  progress_count integer NOT NULL DEFAULT 0,
  unique_refs jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed boolean NOT NULL DEFAULT false,
  xp_awarded integer NOT NULL DEFAULT 0,
  completed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (username, task_id, day_key)
);
CREATE INDEX IF NOT EXISTS game_daily_task_progress_user_day_idx
  ON public.game_daily_task_progress (username, day_key);

COMMENT ON COLUMN public.profiles.login_days IS
  'Consecutive login streak (America/Bogota calendar days).';
COMMENT ON COLUMN public.profiles.total_login_days IS
  'Unique Bogota calendar days the user opened the app (for Print 20-day gate).';
COMMENT ON COLUMN public.profiles.last_login_date IS
  'Last counted login day_key YYYY-MM-DD in America/Bogota.';
