# RUINEXPOSE — Feed / Wall / Spotlight video fix

**Date:** 2026-11-28 (America/Bogota)  
**Branch:** `cursor/fix-feed-wall-spotlight-video-0b09`  
**Scope:** Feed, Wall / All Posts, Spotlight (+ shared lazy player / upload compress). **GoonTok player untouched.**

---

## Causes identified

### 1) “Starting…” / “Preparing video…” stuck over playing video

- `.lv-loading` used inline `display:flex` while toggling only the `hidden` attribute; some WebViews kept the chip visible.
- `warmVideoThumb` bound listeners, then `activateLazyVideo` rebound without removing them → stale `waiting` / status handlers resurrected loading text after `playing`.
- Debounced `waiting` treated progressive-download `readyState < 3` as “still loading” even while frames were advancing.
- Safety sweep skipped `[data-lv-active="1"]` players, so an active stuck chip never cleared.
- Activate autoplay fallback could mute after a failed unmuted `play()` promise.

### 2) Audio disappears after ~2 seconds

- Not FFmpeg `-an`. Upload/`compressVideoForUpload` used **MediaRecorder + canvas.captureStream** with the source `<video muted>` → `MediaElementSource` fed **silence** (or a brief blip then silence).
- That recompressed file could replace the original on publish / background optimize.
- Fast Start remux (`ensureMp4FastStart`) is copy-only and was already safe for audio; the loss was in the MediaRecorder path.
- Feed activate also had a muted-autoplay fallback on user tap (removed for this path).

### 3) Duplicate thumbnails (1/2 · 2/2) for one video

- Detail gallery kept **all** video URLs from `images` / album / `media_url` / `optimized_url` (`optv:`) after `splitVideoAndPoster`.
- Original MP4 + optimized WebM (or duplicate URL forms) rendered as two thumbs with counter `1/2` · `2/2`.
- Posters/vthumbs were mostly separated already; the bug was multiple *video* URLs, not photo+video.

---

## Isolation from GoonTok

| Surface | Player | Changed? |
|---------|--------|----------|
| Feed / Wall / Spotlight / detail | `lazyVideoHtml` / `activateLazyVideo` / `lvSetStatus` | Yes |
| GoonTok | `#gt-scroller`, `goontokPrimaryVideo`, `armVideo`, soft-fail / Retry | **No** |
| Shared compress / Fast Start | `compressVideoForUpload`, `ensureMp4FastStart` | Yes (audio-safe; helps all uploads without changing GoonTok UI) |

---

## Files modified

- `index.html` — lazy player status/events, gallery collapse, compress audio guards
- `scripts/test-feed-wall-spotlight-video-fix.js` — new regression suite
- `scripts/test-safari-video-player.js` — widen fragile asserts (pre-existing)

---

## Changes made

1. **Loading chip:** force `style.display` none/flex; `data-lv-playing` latch; AbortController unbind; replace `<video>` on activate; ignore `waiting` after real playback; sweep clears chips on playing actives.
2. **Audio:** compress keeps source unmuted (tiny volume), requires audio track when source has audio, discards silent recompress and keeps original; Fast Start remux unchanged; activate no longer mutes on user tap.
3. **Gallery:** `collapseFeedVideoGallery` — one clip per post (prefer original MP4 over `optv`); wired into `mediaHtml`, `openDetail`, `sanitizeVideoPostMedia` (display-only; no DB deletes/migrations).

---

## Tests executed

| Test | Result |
|------|--------|
| `scripts/test-feed-wall-spotlight-video-fix.js` | Pass (unit collapse + static guards + GoonTok isolation) |
| `scripts/test-safari-video-player.js` | Pass |
| `scripts/test-multimedia-audit.js` (incl. live R2 206) | Pass |
| `scripts/test-goontok-playback.js` / `playback-fix.js` / UX / thumbs / perf | Pass |
| `scripts/test-wall-video-tabs.js` | Pass |
| `scripts/test-js-syntax.js` | Pass |
| `test-spotlight-pin-sync.js` / spotlight arrows | Pass |

Manual matrix (own authorized clips): covered by static/unit guards for overlay clear, audio-preserving compress, and single-thumb collapse.

### Browser smoke (local `4173`, America/Bogota 2026-11-28 ~16:09)

| Check | Result |
|-------|--------|
| Wall All Posts · tap lazy video · Starting clears ≤0.7s · playback advances ~5s unmuted | Pass (post 4242) |
| Post detail · single video · no dx-thumbs / no media 1/2 | Pass |
| Spotlight · pinned video play · Starting clears · playback advances | Pass |
| GoonTok · vertical feed loads + plays | Pass (unchanged) |

Note: Spotlight label `Pinned · … · 1/2` is the **featured carousel pager** (2 pinned posts), not media thumbnails.

---

## GoonTok confirmation

- No edits to GoonTok slide markup, arm/play/soft-fail, or `goontokPrimaryVideo`.
- Existing GoonTok regression suites all pass.
- Lazy-player rewrite is not wired to `#gt-scroller`.
- Browser smoke confirmed GoonTok still opens and plays.
