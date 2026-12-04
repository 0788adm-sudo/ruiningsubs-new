# RuinExpose — Stories 24h permanent expiry & purge

**Date:** 2026-12-04 (America/Bogota)  
**Branch:** `cursor/stories-expire-purge-5b4e`  
**Build:** `202612040800`

## Problem

Stories already had `expires_at = created_at + 24h` and the Stories carousel filtered
`expires_at > now()`. Expired rows were **not** deleted.

Live audit found **~33k** `__story__` posts with `expires_at <= now` still in Supabase.
Those rows (and their media) could still appear in other surfaces — notably **Print Public**,
which built its completed-jobs gallery from video pools **without** `isStoryPost` exclusion.

## Fix (physical deletion, not hide-only)

| Layer | Change |
|-------|--------|
| `lib/stories.js` | `purgeExpiredStories` / `purgeOneExpiredPostStory`: soft-hide → delete exclusive R2 keys → hard `DELETE` row; retry on media failure; skip shared keys |
| `api/stories-purge.js` | Cron/admin endpoint (60s) |
| `api/game-play.js` | Routes `stories_purge_expired` |
| `vercel.json` | Hourly cron → `/api/stories-purge` |
| `workers/stories-expire-cron.js` | CF Cron Trigger patch (`*/10`) calling the Vercel purge URL |
| `app.js` | `collectVideos` + `loadPrintJobs` exclude `__story__` |

## Safety

- Only `__story__` / native `stories` rows past `expires_at` (or soft-deleted leftovers)
- Does **not** delete normal posts, Goontok videos, or Print jobs that are not Stories
- Media keys still referenced by another post/native story are skipped
- Uses server time (`Date.now()` / DB `expires_at`), never device clock
- Cron requires `CRON_SECRET` / `STORIES_PURGE_SECRET` or CF admin bearer

## Ops

1. Set Vercel env `CRON_SECRET` (or `STORIES_PURGE_SECRET`)
2. Optional: `MEDIA_DELETE_TOKEN` / `CF_ADMIN_TOKEN` for authenticated R2 DELETE
3. Deploy Worker cron from `workers/STORIES_EXPIRE_CRON_PATCH.md` for faster backlog drain (`*/10`)
4. Hourly Vercel cron keeps steady-state clean after backlog clears

## Tests

| Check | Result |
|-------|--------|
| `node --check` lib/api | PASS |
| `scripts/test-stories-expire-purge.js` | PASS |
| `scripts/test-js-syntax.js` | PASS |
| Live dry-run purge | PASS (scanned expired rows) |
| Live purge 1 + batch 15 | PASS (rows removed) |
| Publish → force-expire → gone from list → hard delete | PASS |
| Shared media URL preserved | PASS (200 after purge) |
| Active stories still listed | PASS |

## Non-goals

No Feed/Games/ID redesign. No change to Goontok or non-Story Print fulfillment.
