# Stories — complete functionality audit & fix

**Date:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/stories-complete-audit-a3e0`  
**Build:** `202611300330`

## What was broken

| Area | Before |
|------|--------|
| Delete | Soft-delete only (`story_deleted` tag / `deleted_at`). Rows and media stayed in DB/storage and could linger. |
| Views | Total view count scrubbed from list/viewer for non-owners (owner-private). |
| Expiry cleanup | List filtered `expires_at > now()`, but expired rows + view receipts + media were not permanently cleaned. |
| Confirm copy | Delete confirm did not say the action was permanent. |

## What changed

1. **Permanent delete** (`lib/stories.js`)
   - Owner/admin delete hard-removes the Story row from `posts` (or native `stories`).
   - View receipts neutralized/removed (`__STORY_VIEW__*` → purged).
   - Best-effort R2/Worker media `DELETE` for `/media/…` keys.
   - Non-owners still get `403 forbidden`.
   - UI confirm: “Permanently delete… cannot be restored.”

2. **Public view counter**
   - `views` always included in story payloads.
   - Viewer shows `👁 N` to everyone; owner can still open detailed Stats.
   - `stories_view` returns the shared total; client updates the counter without a full page refresh.
   - Dedupe remains one view per viewer key (`u:` / `a:` / `s:`), server-side.

3. **24h server-side expiry**
   - Publish via API uses server clock only (`created_at` + 24h); clients cannot set TTL.
   - `purgeExpiredStories()` runs on list: hard-deletes expired/soft-deleted leftovers + media/receipts.
   - Migration `20261130_stories_permanent_delete_expiry.sql` adds `stories_purge_expired` + harder `story_record_view` (native path).

4. **Public visibility**
   - Unchanged list model: all active non-deleted Stories are returned to every caller (not follower-gated).

## Tests (executed)

`node scripts/test-stories-system.js` — **PASS**

| # | Scenario | Result |
|---|----------|--------|
| 1 | User A publishes | PASS |
| 2 | User B sees/opens immediately | PASS |
| 3 | User C sees same Story | PASS |
| 4 | Shared accumulated views (1→2→3) + dedupe | PASS |
| 5 | User A deletes | PASS (permanent) |
| 6 | B/C cannot see or open after delete | PASS |
| 7 | Refresh/DB lookup does not restore; receipts neutralized | PASS |
| 8 | Controlled `expires_at` in the past → invisible + purged from DB | PASS |
| 9 | Cross-user public visibility | PASS |
| 10 | Mobile/desktop UI | Static CSS/viewer checks PASS; live device browse not run in this VM |

Also: `node --check` on `app.js`, `lib/stories.js`, `api/game-play.js` — PASS.

## Deploy notes

- Apply `migrations/20261130_stories_permanent_delete_expiry.sql` on Supabase when promoting the native `stories` tables.
- Posts fallback (current production) is fully covered without that migration.
- Worker media DELETE may still require the admin media-delete patch for R2 object removal; DB permanence does not depend on it.
