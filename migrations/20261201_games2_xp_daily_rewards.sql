-- Games 2.0 — XP ledger, daily tasks, reward redemptions (PIN / PRINT IN PUBLIC).
-- Runtime primary path: CF notification boards via api/game-xp.js.
-- These tables are an optional Supabase mirror for durability / admin queries.
-- Does NOT modify coin_* payment tables, Wall, Feed, or auth.

-- Append-only XP movement history (idempotent by event_id)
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

-- Daily task catalog (admin-configurable XP amounts)
CREATE TABLE IF NOT EXISTS public.game_daily_task_defs (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'interaction'
    CHECK (category IN ('interaction','games','extend')),
  target_count integer NOT NULL DEFAULT 1 CHECK (target_count >= 1 AND target_count <= 100),
  xp_reward integer NOT NULL DEFAULT 0 CHECK (xp_reward >= 0 AND xp_reward <= 10000),
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 100,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Per-user daily progress (server day_key = America/Bogota)
CREATE TABLE IF NOT EXISTS public.game_daily_task_progress (
  id text PRIMARY KEY,
  username text NOT NULL,
  task_id text NOT NULL REFERENCES public.game_daily_task_defs(id),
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

-- Reward catalog (exactly two live rewards: PIN + PRINT IN PUBLIC)
CREATE TABLE IF NOT EXISTS public.game_xp_reward_defs (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  xp_cost integer NOT NULL DEFAULT 0 CHECK (xp_cost >= 0),
  kind text NOT NULL CHECK (kind IN ('pin','print_in_public')),
  enabled boolean NOT NULL DEFAULT true,
  requirements jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Reward redemption requests (admin APPROVE / REJECT)
CREATE TABLE IF NOT EXISTS public.game_xp_reward_requests (
  id text PRIMARY KEY,
  username text NOT NULL,
  user_id text,
  reward_id text NOT NULL REFERENCES public.game_xp_reward_defs(id),
  reward_kind text NOT NULL CHECK (reward_kind IN ('pin','print_in_public')),
  post_id text NOT NULL,
  xp_before integer NOT NULL DEFAULT 0,
  xp_spent integer NOT NULL DEFAULT 0,
  account_age_days integer,
  active_days integer,
  extensions_count integer,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected')),
  reject_reason text,
  ledger_debit_event_id text,
  ledger_refund_event_id text,
  fulfillment jsonb NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS game_xp_reward_requests_status_idx
  ON public.game_xp_reward_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS game_xp_reward_requests_user_idx
  ON public.game_xp_reward_requests (username, created_at DESC);

-- User-facing Games notifications (reward availability + request status)
CREATE TABLE IF NOT EXISTS public.game_xp_notifications (
  id text PRIMARY KEY,
  username text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  reward_id text,
  request_id text,
  seen boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (username, kind, reward_id, request_id)
);
CREATE INDEX IF NOT EXISTS game_xp_notifications_user_idx
  ON public.game_xp_notifications (username, created_at DESC);

-- Suspicious / anti-exploit attempts
CREATE TABLE IF NOT EXISTS public.game_xp_suspicious (
  id text PRIMARY KEY,
  username text,
  reason text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS game_xp_suspicious_created_idx
  ON public.game_xp_suspicious (created_at DESC);

COMMENT ON TABLE public.game_xp_ledger IS
  'Games 2.0 XP movements — server authoritative; never trust client XP amounts.';
COMMENT ON TABLE public.game_xp_reward_requests IS
  'PIN / PRINT IN PUBLIC redemptions. Approve/reject must be transactional with XP.';
