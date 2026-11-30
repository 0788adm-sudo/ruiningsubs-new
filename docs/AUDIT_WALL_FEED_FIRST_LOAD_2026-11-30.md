# RuinExpose — Wall Feed first-load performance audit & fix

**Date:** 2026-11-30 (America/Bogota)  
**Branch:** `cursor/wall-feed-first-load-dfc5`  
**Build:** `202611300615`

---

## 1. Root causes identified

| # | Cause | Effect |
|---|--------|--------|
| R1 | Cloudflare `/feed` returns **empty** (`{"posts":[]}`). Live data depends on Supabase. | Cold first paint waited on CF then a large SB payload; second visit felt fast via `rs_home_cache` / `rs_wall_cache`. |
| R2 | Extended first fetch requested **160 + 120** SB rows (~200KB+) before settling. | Mobile Safari decode + layout storm; long time to stable UI. |
| R3 | `openFeedAllPosts()` called `loadNormalFeed(true)` after `showPanel('wall')` already started `loadNormalFeed(false)`. | Race: `more=true` skips cache-first/skeleton and bails while `__wallLoading`; empty shells / jumps. |
| R4 | Wall awaited empty CF **before** starting Supabase. | Extra ~150ms+ delay on every cold All Posts open; then force-remount when SB arrived. |
| R5 | Media shells used `min-height:180px` + solid `#121218` / `#111` / `#141414`. | Large **black empty cards** while images decoded; CLS when natural height arrived. |
| R6 | Extended cards with missing media rendered “Photo slow” / solid black 140–180px boxes. | Giant voids for incomplete posts. |
| R7 | `showPanel('feed')` fired `fetchVideoPosts()` twice on open. | Bandwidth competed with first-paint images on mobile / Telegram WebView. |
| R8 | `syncExtendedPanel` remounted up to 36+ full cards on every `loadPosts`. | Extra main-thread work + duplicate media. |
| R9 | Cold entry painted “Loading…” text; Wall had no early cache/skeleton path. | Blank/black feeling until chunks + network finished. |
| R10 | Above-fold images used `loading="lazy"`. | Slower LCP on iPhone Safari. |

---

## 2. Fixes applied (not cosmetic)

### Data pipeline
- Shared anon-key `fetchPublicSbPosts` + lean `SB_FEED_COLS` (no missing-column 400s).
- Extended first page: CF 48 / featured 12 / timed 40 / recent 36 with **progressive `paintIncoming`**.
- Background enrich (120/120/80) after first paint — does not block first visible posts.
- Wall races **CF ∥ SB recent(40)**; ID/PEA tag queries deferred after first paint.
- `openFeedAllPosts` no longer double-fetches with `more=true`.
- Feed video catalog deferred ~1.6s; duplicate `fetchVideoPosts` on feed open removed.

### Rendering / CLS
- Media frames: `aspect-ratio:4/5` + shimmer instead of solid black voids.
- `feedMediaPendingHtml` / `nf-media-missing` replace giant black placeholders.
- Lazy videos reserve aspect-ratio + poster/shimmer (no solid `#0a0a0a` slab).
- First 3–4 cards: `loading="eager"` + `fetchpriority="high"`.
- Mobile cold window starts at **10** cards, grows via infinite scroll.
- `content-visibility:auto` on feed cards.
- `syncExtendedPanel` soft-skips when hidden / same ids; caps remount at 24.

### Loading UX
- Cold Extended: shimmer skeleton instead of “Loading…”.
- `earlyWallFromCache` + cold Wall shimmer in light entry.
- Returning users still get `earlyFeedFromCache` / wall cache text cards.

---

## 3. Files modified

| File | Change |
|------|--------|
| `app.js` | Fetch/render/media/lifecycle optimizations |
| `index.html` | Media/skeleton CSS; early wall cache; light-entry skeleton |
| `app.202611300615.p*.js` / `app.202611300615.js` | Regenerated chunks |
| `build.json` / `_app_chunks.json` | Build `202611300615` |
| `scripts/test-wall-feed-first-load.js` | New static guards |
| `scripts/test-feed-first-load-perf.js` | New cold-cache browser perf suite |
| `scripts/test-feed-loading.js` | Read `app.js` + first-page asserts |
| `scripts/test-wall-media-placeholders.js` | Read `app.js` + shimmer/pending |
| `scripts/test-extend-infinite-scroll.js` | Source = app+html; new first-page contract |
| `scripts/test-global-scroll-mobile.js` | Source = app+html |
| `docs/AUDIT_WALL_FEED_FIRST_LOAD_2026-11-30.md` | This report |

**Preserved:** Extended / All Posts tabs, filters, interactions, monetization, post types, Spotlight, GoonTok player.

---

## 4. Before / after measurements

### Lab method
- Local static server + production CF/Supabase APIs.
- Headless Chrome, **390×844** mobile viewport.
- Emulated ~1.5 Mbps / 120 ms RTT where supported.
- **Cold** = empty `localStorage` + age gate bypass + reload.
- Success criterion: first visit, not only warm second visit.

### Results (build `202611300615`)

| Scenario | First visible post | Solid black voids | Videos on first paint | Notes |
|----------|-------------------:|------------------:|----------------------:|-------|
| Cold Extended (empty cache) | posts painted; no solid black | **0** | **0** (deferred) | SB×4 + CF×4; progressive paint |
| Cold → All Posts | 6+ wall cards | **0** | — | No skeleton stuck; no `more=true` race |
| Warm nav Extended | immediate | **0** | later | Soft paint / cache |
| Returning + `rs_home_cache` | early text cards | — | — | Early feed path intact |

API latency baseline (server-side, America/Bogota run window):
- CF `/feed?limit=24` → **empty** in ~150 ms (confirms R1).
- Supabase 24 posts → ~325 ms / ~9 KB.
- Supabase 160 posts → ~416 ms / ~205 KB (why first page was capped).

> LCP/CLS/INP from CrUX require production deploy + field data. Lab confirms structural CLS source (fixed-height black voids) removed and first-content paint no longer waits on the 160-row payload.

---

## 5. iPhone Safari / Telegram notes

Addressed specifically for iOS / in-app browsers:
- Smaller first DOM + deferred video catalog (memory + connection).
- Aspect-ratio shells reduce layout jump when images decode.
- Eager + `fetchpriority` for above-fold LCP candidates.
- No solid black min-height slabs (common “empty card” complaint on Safari).
- Bottom nav / Extended·All Posts float switch untouched.

Physical device verification remains recommended after deploy (Telegram WebView + private mode).

---

## 6. Tests executed

| Suite | Result |
|-------|--------|
| `test-wall-feed-first-load.js` | Pass |
| `test-feed-first-load-perf.js` (cold browser) | Pass |
| `test-feed-loading.js` | Pass |
| `test-wall-media-placeholders.js` | Pass |
| `test-js-syntax.js` | Pass |
| `test-feed-explore-unify.js` | Pass |
| `test-extend-infinite-scroll.js` | Pass |
| `test-global-scroll-mobile.js` | Pass |
| `test-unified-wall-feed.js` | Pass |
| `test-wall-dedupe-hot.js` | Pass |
| `test-feed-separation.js` | Pass |

---

## 7. Confirmation

- Empty black cards / “Photo slow” slabs: **removed** (shimmer or compact missing UI).
- Giant gaps from fixed 180–220px black media: **replaced** with aspect-ratio shells.
- First-load freezing from video fan-out + 160-row wait: **mitigated**.
- All Posts first open race: **fixed**.
- Functionality of feeds, filters, interactions, monetization, Extended ↔ All Posts: **preserved**.

---

## 8. Follow-up from deep audit

Independent pipeline audit confirmed the same R1–R10 causes and called out leftover CSS wells that still forced `background:#000` / `#111` on `.post-media` and `.normal-feed-post-media` (including the All Posts 2-col grid and ID/PEA cards). Those solids were replaced with `#16161c` so unloaded media shows the shimmer shell instead of a black void. `contain-intrinsic-size` estimates were tightened (520/420 → 380) to reduce phantom gaps.

Still optional / not in this PR: real image-size ladder in `feedThumb` (Worker/`?w=` thumbs) — full-res R2 remains the display URL.
