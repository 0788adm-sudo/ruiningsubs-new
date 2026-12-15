-- Administrator purge record for post #4432 (https://www.ruinexpose.com/post/4432).
-- The posts row was already absent (permalink returns HTTP 410).
-- Cloudflare Worker notifs were deleted 2026-11-29 via scripts/purge-post-4432.js.
-- Supabase notification content was scrubbed the same day; this migration hard-deletes
-- the emptied shells that anon-key RLS could not remove.

-- 1) Drop any notifications still keyed to post 4432
DELETE FROM public.notifications
WHERE post_id = 4432
   OR post_id::text = '4432';

-- 2) Drop known emptied shells from the 2026-11-29 residual wipe
DELETE FROM public.notifications
WHERE id IN (
  43188, 43189, 43190, 43191, 43192, 43193, 43194, 43195, 43196,
  43289, 43290, 43291, 43292
);

-- 3) Safety: no post row should remain
DELETE FROM public.posts
WHERE id = 4432;
