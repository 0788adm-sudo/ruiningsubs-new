-- Lower verified badge cost default to 200 XP (was 300).
-- Runtime DEFAULT_REWARDS in api/game-xp.js is authoritative when no admin override exists.
-- This updates the optional Supabase catalog mirror only.

UPDATE public.game_xp_reward_defs
SET
  xp_cost = 200,
  description = 'Redeem 200 XP once for a verified badge on your profile.',
  requirements = '{"one_time":true}'::jsonb,
  updated_at = now()
WHERE id = 'verified_badge';

UPDATE public.game_xp_reward_defs
SET
  description = 'Redeem 3,000 XP + min 20-day login streak (America/Bogota) to feature one eligible post.',
  requirements = '{"min_streak_days":20,"min_login_days":20,"min_active_days":20,"no_fraud":true}'::jsonb,
  updated_at = now()
WHERE id = 'print_in_public';
