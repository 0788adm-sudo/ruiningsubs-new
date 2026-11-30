-- Games Requests (external PayPal / Throne pack claims).
-- Safe to run multiple times. Until applied, /api/game-pack-request persists via public.reports.
-- Coins purchases do NOT use this table — they credit immediately via /api/game-play buy_pack.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.game_pack_requests (
  id bigserial PRIMARY KEY,
  request_id text NOT NULL,
  user_id text NOT NULL,
  game text NOT NULL DEFAULT 'roulette',
  package text NOT NULL DEFAULT '10 plays',
  uses integer NOT NULL DEFAULT 10,
  provider text NOT NULL DEFAULT 'external',
  amount text NOT NULL DEFAULT '$5',
  status text NOT NULL DEFAULT 'pending',
  account_type text DEFAULT '',
  idempotency_key text DEFAULT '',
  cf_request_id text DEFAULT '',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  approved_by text DEFAULT '',
  approved_at timestamptz,
  rejected_by text DEFAULT '',
  rejected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT game_pack_requests_status_chk CHECK (
    status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])
  ),
  CONSTRAINT game_pack_requests_game_chk CHECK (
    game = ANY (ARRAY['roulette'::text, 'dice'::text, 'tic_tac_toe'::text])
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS game_pack_requests_request_id_uidx
  ON public.game_pack_requests (request_id);

CREATE UNIQUE INDEX IF NOT EXISTS game_pack_requests_idem_uidx
  ON public.game_pack_requests (idempotency_key)
  WHERE idempotency_key IS NOT NULL AND btrim(idempotency_key) <> '';

CREATE INDEX IF NOT EXISTS game_pack_requests_status_idx
  ON public.game_pack_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS game_pack_requests_user_idx
  ON public.game_pack_requests (user_id, created_at DESC);

COMMENT ON TABLE public.game_pack_requests IS
  'External game pack payment claims (PayPal/Throne). status: pending|approved|rejected. Coins packs never appear here.';

ALTER TABLE public.game_pack_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'game_pack_requests'
      AND policyname = 'game_pack_requests_insert_all'
  ) THEN
    CREATE POLICY game_pack_requests_insert_all
      ON public.game_pack_requests FOR INSERT
      WITH CHECK (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'game_pack_requests'
      AND policyname = 'game_pack_requests_select_all'
  ) THEN
    CREATE POLICY game_pack_requests_select_all
      ON public.game_pack_requests FOR SELECT
      USING (true);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'game_pack_requests'
      AND policyname = 'game_pack_requests_update_all'
  ) THEN
    CREATE POLICY game_pack_requests_update_all
      ON public.game_pack_requests FOR UPDATE
      USING (true)
      WITH CHECK (true);
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'game_pack_requests RLS policies skipped: %', SQLERRM;
END $$;
