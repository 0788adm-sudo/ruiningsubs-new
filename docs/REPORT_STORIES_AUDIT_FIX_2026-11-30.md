# RuinExpose — Stories system audit & fix

**Date:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/fix-stories-system-2c0a`  
**Build:** `202611300900`

## Bugs found

| # | Bug | Root cause |
|---|-----|------------|
| 1 | Delete appeared to send users to Explore without deleting | Delete used `window.confirm()`. On mobile, the confirm dialog ghost-clicks the bottom-nav Explore button under the Delete control. Story viewer `z-index` was also below some chrome; actions sat over the nav hit area. |
| 2 | Next/previous story navigation unreliable | Tap L/R existed but had no visible arrows; ending a user’s queue always closed the viewer instead of advancing to the next publisher. |
| 3 | View counts private to owner | `mapPostStory` / `mapNativeStory` omitted `views` unless `is_owner`; UI only rendered the counter for owners. |
| 4 | Owner could not see who liked | Like totals existed; `stories_stats` did not return a `likers` list for the posts fallback. |
| 5 | Publisher name not clickable | `#sv-user` / avatar were plain text/divs with no `openUser` handler; clicks bubbled into story nav. |
| 6 | Logged-in users only saw their own stories | `stories_list` passed viewer `username` into `listStories`, and `listPostStories` treated `opts.username` as a **publisher filter**. Any authenticated pull hid everyone else’s stories. |
| 7 | Soft-delete only | Delete marked `story_deleted` + expired the row but did not remove media or hard-delete the row. |

## Fixes (reuse existing Stories stack)

### Backend — `lib/stories.js`
- Split **viewer identity** from **list filter** (`filter_username` / `for_user` only).
- Always return public `views` on list/map payloads.
- `getStoryStats` returns `likers` (registered usernames + anonymous labels) to owners only.
- Delete: remove media via Worker `DELETE /media/:key`, soft-hide, then hard-`DELETE` the row.
- New `stories_report` → `public.reports` (consent/abuse removal path).
- 24h expiry unchanged (`expires_at` filter + `STORY_MS`).

### API — `api/game-play.js`
- Route `stories_report` into `handleStoriesRequest`.

### Frontend — `app.js` + `index.html`
- In-viewer delete confirm (no `window.confirm`); `stopPropagation` on action buttons; `body.story-viewer-open` disables bottom-nav pointer events; viewer `z-index: 12050`.
- Visible ‹ › arrows + large left/right tap zones; cross-publisher `storyStep` via `storyPublisherOrder`.
- Public 👁 counter for everyone; live update from `stories_view`.
- Owner **Likes · who** sheet; visitors can like/unlike; duplicates blocked server-side.
- Avatar + `@username` open publisher profile (`openUser`) without hijacking nav.
- Non-owner **Report** button → `stories_report`.
- Cache bust after delete (`__storiesCacheAt=0`, queue filter, forced `pullStoriesRemote`).

## Files modified

- `lib/stories.js`
- `api/game-play.js`
- `app.js` (+ regenerated `app.202611300900.p*.js`)
- `index.html`
- `build.json` / `_app_chunks.json`
- `scripts/test-stories-system.js`
- `docs/REPORT_STORIES_AUDIT_FIX_2026-11-30.md` (this file)

## Database / RLS

- No new tables. Production still uses `posts` + `__story__` (native `stories` tables absent — `PGRST205`).
- Posts PATCH/DELETE remain reachable with the API key used by `lib/stories.js`.
- Optional native path still supported when `migrations/20261130_stories_views_hardening.sql` is applied.
- Expiration still enforced in list/view/like/delete (expired → omitted / 410).

## Tests completed

| Scenario | Result |
|----------|--------|
| Static syntax (`node --check`, `test-js-syntax`) | PASS |
| `scripts/test-stories-system.js` | PASS |
| Viewer username no longer filters public list | PASS (2 vs 2) |
| Public `views` on every listed story | PASS |
| Anon view + dedupe + second anon increments | PASS (sample 4582 → views 3) |
| Non-owner blocked from private stats/likers | PASS (403) |
| Like / duplicate like / unlike | PASS |
| Owner stats include `likers` array | PASS |
| Publish as User A → visible to User B list | PASS (id 4583) |
| Delete permanently → gone from public list | PASS |
| 24h TTL constants + expiry filters preserved | PASS (static + list filter) |

### Not claimed complete (honest)

- **Real iPhone / Android browser UI** for arrows, delete confirm, and profile tap: needs post-deploy device QA. Logic and CSS are in place; API multi-account paths above passed in Node against live Supabase.
- **Ghost-click Explore** cannot be fully reproduced in this VM without a touch WebView; mitigation is the in-viewer confirm + nav pointer-events lock.

## Non-goals respected

No redesign of Feed, Extended, Games, ID, Wallet, or unrelated nav. Stories carousel/viewer shell preserved and repaired.
