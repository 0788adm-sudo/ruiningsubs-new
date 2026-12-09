-- NOTE (optional / documentation only)
-- Anonymous restricted-word filtering is enforced in /api/restricted-words
-- before publish (verified via Supabase JWT). Registered users are unaffected.
--
-- This migration intentionally does NOT delete posts, ban users, or alter
-- existing publication / expiration / media settings.
--
-- If you later add a DB trigger, keep it anonymous-username scoped only and
-- never rewrite historical rows.
SELECT 1;
