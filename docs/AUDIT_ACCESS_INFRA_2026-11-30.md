# Ruinexpose — Accessibility & infrastructure audit

**Date:** 2026-11-30 (America/Bogota)  
**Branch:** `cursor/access-infra-audit-3961`  
**Build:** `202611301920`  
**Scope:** Accessibility / infrastructure only. No design, games, coins, DB schema, or feature changes.

---

## 1. Executive verdict

The website origin is **up**. Cloudflare CDN is **not** geo-blocking France (or other probed regions). New publishes continue through **Supabase** (~96 posts since 2026-11-29).

Users who still “cannot load” the site while others publish match a **split-brain failure**:

1. **Cloudflare Worker API** (`ruiningsubs-api.0788adm.workers.dev`) intermittently hangs **8–30s** even on `/health`.
2. **Sticky client state** (legacy Service Worker / corrupt session) still explains multi-day failures that **VPN cannot fix**.

This is **not** a global outage and **not** solved by whitelisting individual IPs or disabling WAF globally.

---

## 2. Investigation checklist

### 2.1 Previously affected / recovering users

| Signal | Result |
|--------|--------|
| Named user list from Cloudflare/WAF logs | **Unavailable** in this repo / agent (no Cloudflare API credentials). |
| Active publishing (Supabase `posts` since 2026-11-29) | **96** posts — those accounts/sessions can reach the platform. |
| Corrupt JWT + missing session epoch (lab) | Epoch wipe → guest shell → **feed paints** (recovered). |
| Clean guest cold + warm load (lab) | **46** posts painted; SW regs = 0. |

Accounts that remain unable to load after deploy are almost certainly on a **device profile** that never received network HTML (old SW) or never completed epoch/JWT recovery. Incognito / another browser is the diagnostic; SW v8 + circuit breaker is the permanent client fix.

### 2.2 Server / Cloudflare / CDN

| Check | Result |
|-------|--------|
| `GET https://www.ruinexpose.com/` | HTTP **200**, no “Just a moment” / challenge HTML |
| PoPs observed | **CDG (Paris)**, ARN, IAD, DFW, CLE — all 200 |
| Apex `ruinexpose.com` | 308 → `www` |
| WAF / Firewall / rate-limit event export | **No API access** from this environment |
| HTTP 403 / 429 on HTML | **Not observed** (bot UA, empty UA, legacy IE UA all 200) |
| CF Worker `/health` | **Intermittent 8–29s** (root infra defect) |
| CF Worker `/feed` | 200 `{"posts":[]}` (known; app uses Supabase) |
| CF Worker `/avatars`, unknown routes | **404 after ~8–28s** |
| Supabase REST posts | **200**, ~170ms |
| Failed API (site) | `/manifest.webmanifest`, icons were **404** (fixed this PR) |

### 2.3 Geographic accessibility (France)

- Paris Cloudflare PoP (`cf-ray: …-CDG`) served HTML **200** with `no-store` + `Clear-Site-Data: cache`.
- VPN failing across countries is **expected** if the failure is sticky SW/session or Worker hang on the device — changing egress country does not clear browser storage and does not heal a hung Worker isolate the browser already contacted.

### 2.4 Accessibility report (lab window 2026-11-30)

| Metric | Value |
|--------|-------|
| Users successfully loading (headless guest cold/warm) | **Yes** (46 posts) |
| Users with loading failures (lab clean profile) | **0** |
| Countries with CDN blocks (probed) | **None** |
| Networks with recurring problems | **CF Worker** host (not Vercel origin) |
| Previously affected → recovered (epoch/JWT lab) | **Recovered** |
| Still affected | Devices with blank SW that never update; users blocked behind hung Worker socket storms before circuit breaker |

Without Cloudflare Analytics Logpush / dashboard access we **cannot** attach real usernames/IPs to “still affected”. Use `/api/access-health` + user `localStorage.rs_boot_trace` for field triage.

---

## 3. Root causes

### R1 — Cloudflare Worker stalls (critical, infra)

`/health` and miss routes hang for tens of seconds. Browser connection pools fill with aborted/hung calls to `*.workers.dev` → app feels dead. Other users on warm Worker isolates keep publishing via Supabase.

**Permanent fix:** deploy `workers/WORKER_LATENCY_PATCH.md` in the Cloudflare dashboard (instant `/health`, fast 404 router, D1 timeouts).

### R2 — Client piled onto hung Worker (critical, app)

Even with per-call timeouts, first-paint paths still *started* many CF requests. This PR adds a **circuit breaker** (`probeCfHealth` / `cfFetch` / `cfLikelyDown`) so after the first stall the client skips CF for 60s and stays on Supabase/Vercel.

### R3 — Sticky blank Service Worker / session (high, returning users)

Documented in prior incidents (2026-11-26 … 11-29). VPN irrelevant. SW bumped to **v8**; recovery keys updated. Epoch `202611292230` + JWT scrub remain.

### R4 — Missing PWA assets (low)

`/manifest.webmanifest`, `/icon-192.png`, `/apple-touch-icon.png`, `/favicon` returned 404 → console noise / broken install. Restored.

---

## 4. Changes in this PR

| File | Change |
|------|--------|
| `app.js` (+ chunks) | CF circuit breaker; boot probe; CF feed/avatars/wallet use breaker |
| `sw.js` / `index.html` | SW v8 recovery |
| `manifest.webmanifest`, icons | Restore missing PWA assets |
| `api/access-health.js` | Public infra health JSON |
| `workers/WORKER_LATENCY_PATCH.md` | Required Worker deploy steps |
| `scripts/test-access-infra-audit.js` | Static + live probes |
| `docs/AUDIT_ACCESS_INFRA_2026-11-30.md` | This report |

**Not modified:** games, coins/balances, payments, DB schema, feed/game UI design.

---

## 5. Confirmation

1. `GET /build.json` → `"build":"202611301920"`
2. `GET /api/access-health` → `verdict` is `ok` or `cloudflare_worker_degraded` (site+SB still ok)
3. `GET /sw.js` contains `RS_SW_VERSION = 8`
4. Guest cold load paints posts without rescue overlay
5. Corrupt JWT returning profile recovers to guest feed
6. After Worker patch: `/health` p95 &lt; 200ms
