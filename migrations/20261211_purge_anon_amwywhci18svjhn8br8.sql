-- Administrator permanent purge for anonymous Sub13930
-- (anon_amwywhci18svjhn8br8 / anon_id:amwywhci18svjhn8br8).
-- Content rows removed by scripts/purge-anon-amwywhci18svjhn8br8.js on 2026-12-11.
-- Idempotent tombstone + residual cleanup.

-- 1) Ban tombstone so client loadBannedUsers blocks publish/hide
INSERT INTO public.profiles (username, status, banned, suspended, avatar_url, telegram, twitter, link, xp, updated_at)
VALUES (
  'anon_amwywhci18svjhn8br8',
  'deleted',
  true,
  false,
  null,
  '',
  '',
  '',
  0,
  now()
)
ON CONFLICT (username) DO UPDATE
SET status = 'deleted',
    banned = true,
    suspended = false,
    avatar_url = null,
    xp = 0,
    updated_at = now();

-- 2) Drop any residual posts for this anon session only
DELETE FROM public.posts
WHERE lower(username) = 'anon_amwywhci18svjhn8br8'
   OR tags @> ARRAY['anon_id:amwywhci18svjhn8br8']::text[]
   OR tags @> ARRAY['uid:anon_amwywhci18svjhn8br8']::text[];
