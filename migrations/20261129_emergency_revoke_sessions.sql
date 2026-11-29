-- P0 emergency recovery — revoke ALL auth sessions / refresh tokens.
-- DOES NOT delete users, profiles, posts, messages, notifications, coins, XP, or passwords.
--
-- Apply once in Supabase SQL Editor (service role / postgres), then optional:
--   POST /api/session-reset  { "confirm": "RESET_ALL_SESSIONS" }
-- will prefer this RPC.
--
-- Safe to re-run: deletes only session material, not accounts.

CREATE OR REPLACE FUNCTION public.rs_emergency_revoke_all_sessions()
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = auth, public
AS $$
DECLARE
  sess_count bigint := 0;
  tok_count bigint := 0;
BEGIN
  -- Refresh tokens first (some schemas FK to sessions).
  BEGIN
    DELETE FROM auth.refresh_tokens;
    GET DIAGNOSTICS tok_count = ROW_COUNT;
  EXCEPTION WHEN undefined_table THEN
    tok_count := 0;
  END;

  BEGIN
    DELETE FROM auth.sessions;
    GET DIAGNOSTICS sess_count = ROW_COUNT;
  EXCEPTION WHEN undefined_table THEN
    sess_count := 0;
  END;

  RETURN json_build_object(
    'ok', true,
    'sessions_deleted', sess_count,
    'refresh_tokens_deleted', tok_count,
    'users_deleted', false,
    'profiles_deleted', false,
    'passwords_changed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.rs_emergency_revoke_all_sessions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rs_emergency_revoke_all_sessions() TO service_role;

-- One-shot direct revoke (also safe):
-- DELETE FROM auth.refresh_tokens;
-- DELETE FROM auth.sessions;
