# Running Subs — Feed compact redesign & content restoration

**Date:** 2026-12-01 (America/Bogota)  
**Build:** `202612011520`

## Root cause of missing publications

`loadNormalFeed(true)` (infinite scroll / Load more) only re-fetched Cloudflare `/feed`, which returns `posts:[]` in production. Supabase was queried on cold open (recent 40 + background 80) but **not offset-paged**, so:

- Older Wall / confession / game publications beyond the recent window never arrived.
- Empty CF responses could mark `__wallDone=true`, stopping further loads.
- ID/PEA still had a dedicated tag corpus loader; regular Wall posts did not.

No database records were deleted. Visibility was a client fetch/pagination bug.

## Fixes

1. **`fetchWallSbPage(offset, limit)`** — progressive anon Supabase paging; `__wallDone` uses SB page length, never CF emptiness.
2. **Compact clickable preview cards** — avatar, type badge, Permanent/Deletable, time, thumb, short text, views/reactions. Full Hot / React / Save / Comments remain in `openDetail`.
3. **Confession interleave on ALL** — target pattern 2 media + 1 confession when enough exist; no duplicates; never hides other types.
4. **CSS** — removed full-bleed confession/photo cards from #238; 2-col discovery grid; safe-area bottom padding; thumbs lazy-loaded (no full video in preview).

## Preserved

Category chips (ALL / GAMES / POSTS / ID·PEA / CONFESSIONS), Most Recent / Most Interaction, EXTENDED feed, ID/PEA corpus loader, permissions/moderation filters, media URLs.

## Verification

Static suites: `test-feed-compact-restore`, `test-id-pea-*`, `test-unified-wall-feed`, first-load / grid / dual-feeds / explore reorg.  
Live SB smoke: page0/page1 = 40/40, overlap 0.  
Mobile browser (390×844): compact 2-col, ID/PEA + Confessions chips, detail opens with actions, infinite scroll to 100+ cards.
