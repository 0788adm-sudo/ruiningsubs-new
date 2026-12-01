# ALL POSTS — Confession context + compact interactions

**Date:** 2026-12-01 (America/Bogota)  
**Build:** `202612011640`

## Scope

Changes are isolated to **ALL POSTS** (`#explore-normal-posts` / `normalFeedPostHtml`).  
**FEED / EXTENDED** (`#posts-container`, `renderPosts`) layouts and behavior are unchanged.

## Changes

1. **Confession cards show original question + answer**
   - Parse `title` patterns like `Confession · …`
   - Render `CONFESSION` label, question (`.nf-confession-q`), then answer
   - Free-form Wall confessions without a stored question still show the answer under the label

2. **Compact Like / Hot / Comment on every ALL POSTS card**
   - Small horizontal row (`.nf-compact-acts`) at the bottom of each card
   - Like → existing `quickLike` / `setReaction` / Supabase+CF persistence
   - Hot → existing `hotBumpWall` with `allowToggle` for activate/deactivate on ALL POSTS only
   - Comment → `openDetail(id, true)` to read/write comments; counter updates after `addComment`

3. **Density**
   - Tighter padding/spacing on ALL POSTS cards
   - Preserves photo-pair 2-column rows and full-width confession rows

## Verification

- `node scripts/test-allposts-confession-interactions.js`
- `node scripts/test-feed-compact-restore.js`
- `node scripts/test-allposts-confession-photo-layout.js`
- `node scripts/test-all-posts-grid.js`
