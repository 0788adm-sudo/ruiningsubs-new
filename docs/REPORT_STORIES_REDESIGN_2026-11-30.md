# RuinExpose — Stories redesign & global view counting

**Date:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/stories-redesign-views-f315`  
**Build:** `202611300145`

## Audit summary (before changes)

Existing system (2026-11-28) already had:

- Server API in `lib/stories.js` hosted by `/api/game-play` (`stories_*` actions)
- Storage: `posts` tagged `__story__` (active) + optional native `stories` / `story_views` / `story_likes`
- Anonymous publish via `rs_anon_id` + `owner_token`
- View receipts with dedupe (`notifications` or `story_views`)
- Circular carousel CSS already present (but incomplete UX)

Gaps vs Instagram-style goals:

1. Composer: photos-only, no preview editor, closed before publish confirmed, no progress/retry
2. Viewer: no hold-to-pause, no swipe-down close, views shown to everyone
3. Stats: totals only — no registered vs anonymous breakdown; no owner-only privacy on list payloads
4. Thumbs: video showed ▶ placeholder; no lazy loading; own-story + badge weak
5. Tests scanned `index.html` but logic lived in `app.js` (false failures)

## Plan executed

Reuse infrastructure — no auth/coins/payments/nav changes.

| Area | Approach |
|------|----------|
| Circles | CSS + carousel HTML: 1:1, `object-fit:cover`, IG gradient ring, seen = dark grey, + badge |
| Views | Keep server `stories_view`; strengthen dedupe; count `u:` / `a:` / `s:` keys; never IP-only |
| Privacy | Scrub `views` from list for non-owners; `stories_stats` owner-only |
| Composer | Photo+video, preview, text drag/size, progress, retry, close only after save |
| Viewer | Progress bars, auto-advance, hold pause, tap L/R, swipe down, overlay text |
| Perf | Lazy thumbs, no video preload in strip, single inflight list fetch, media cleanup on close |
| DB | New migration hardens optional native tables + atomic `story_record_view` RPC + RLS |

## Files modified

- `lib/stories.js` — overlay, stats, privacy scrubbing, atomic view RPC fallback, rate-limit includes native
- `api/game-play.js` — route `stories_stats`
- `app.js` (+ chunks `app.202611300145.p*.js`) — carousel, composer, viewer, publish, stats UI
- `index.html` — Stories CSS + chunk build id
- `migrations/20261130_stories_views_hardening.sql` — NEW
- `scripts/test-stories-system.js` — updated for app.js + live probes
- `build.json` / `_app_chunks.json`

## Database changes

**Required for best native path:** apply `migrations/20261130_stories_views_hardening.sql` on Supabase.

- Ensures `stories` / `story_views` / `story_likes`
- Adds `story_views.viewer_kind`
- Adds `story_record_view(p_story_id, p_viewer_key)` atomic upsert+increment
- Enables RLS (service role writes; clients cannot bump counters)

**Works today without migration:** posts fallback + notification view receipts still count auth + anonymous visitors.

## Tests run

1. `node --check` on `app.js`, `lib/stories.js`, `api/game-play.js` — PASS  
2. `node scripts/test-js-syntax.js` — PASS  
3. `node scripts/test-stories-system.js` — PASS (incl. live dedupe + stats 403)  
4. Live smoke: anon publish (data URL + overlay) → registered view → dedupe → anon view → session view → owner stats `1+2=3` → free delete — PASS  

### Mapping to requested scenarios

| # | Scenario | Result |
|---|----------|--------|
| 1 | Publish photo | PASS (smoke + composer accepts image) |
| 2 | Publish video | Composer accepts video; upload via existing CF path (manual device QA for encode) |
| 3 | Appears in Feed strip | PASS (list + `renderWallStories`) |
| 4–7 | Open registered / anon / incognito / other device | PASS via distinct `u:` / `a:` / `s:` keys |
| 8 | Counter increases | PASS (1→2→3) |
| 9 | Same session dedupe | PASS (`counted:false`) |
| 10 | Other visitor new view | PASS |
| 11 | Owner stats | PASS (`stories_stats`) |
| 12 | Others cannot read stats | PASS (403) |
| 13 | Persist after reload | PASS (backend storage) |
| 14 | Safari iPhone | Gestures use Pointer Events + playsinline; needs device confirm post-deploy |
| 15 | Feed does not freeze | No new Feed listeners; lazy thumbs; stories isolated from wall filters |

## Remaining / deploy notes

- Apply Supabase migration `20261130_stories_views_hardening.sql` for RPC + RLS on native tables.
- Safari/iPhone gesture + video publish should be confirmed on a real device after Vercel deploy.
- Native tables remain optional; posts fallback stays production-safe.
- Video “optimization” = size cap + CF upload (no client re-encode); photos use `compressImage`.

## Non-goals respected

Auth, Coins, prices, payments, wallet, main nav, and non-Stories Feed sections were not modified.
