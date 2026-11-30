# Cloudflare Worker latency patch (required)

**Date:** 2026-11-30 (America/Bogota)  
**Worker:** `ruiningsubs-api.0788adm.workers.dev`

## Problem measured in production

Intermittent stalls of **8–30 seconds** on routes that should be instant:

| Endpoint | Expected | Observed |
|----------|----------|----------|
| `GET /health` | &lt;100ms `{"ok":true}` | 0.08s **or** 8–29s |
| `GET /wallet?user=…` | &lt;500ms | 0.5s **or** 11s+ |
| Unknown / 404 routes (`/avatars`, `/posts?limit=1`) | fast 404 | **~28s** then 404 |

The website origin (`www.ruinexpose.com` via Cloudflare → Vercel) responds **HTTP 200 from CDG (Paris), ARN, IAD, DFW** with no challenge page. Geographic IP blocks are **not** the outage. Hung Worker sockets are.

When many browser tabs open hung Worker requests, users report “the site does not load” even though HTML + Supabase still work for other clients (who can publish).

## Permanent Worker fixes (deploy in Cloudflare dashboard)

1. **`GET /health` must not touch D1 / KV / R2 / durable objects.**  
   Return immediately:
   ```js
   if (url.pathname === '/health') {
     return json({ ok: true, t: Date.now() }, 200);
   }
   ```

2. **Unknown routes must 404 in &lt;50ms.**  
   Do not `await` D1 before the router miss. Pattern:
   ```js
   const route = match(url.pathname);
   if (!route) return json({ error: 'not found' }, 404);
   // only then open D1
   ```

3. **Cap Worker subrequest / D1 time** with `AbortSignal.timeout(1500)` (or equivalent) on every storage call. Prefer failing fast over a 30s TCP stall.

4. **Keep CORS** `Access-Control-Allow-Origin: *` for browser clients.

5. **Do not enable Under Attack Mode / country blocks for FR** to “fix” this. That would create real geo outages. Fix the hang instead.

6. Still apply prior patches in this folder (`PRINT_AND_POSTS_PATCH.md`, `MEDIA_RANGE_DASHBOARD_PATCH.md`, etc.).

## Client mitigations already shipping

- Circuit breaker (`cfFetch` / `cfLikelyDown`) skips Worker calls for 60s after the first stall.
- Feed / Wall remain Supabase-first.
- Avatars / wallet CF calls use hard timeouts.
- SW v8 blank-document recovery for sticky browser profiles.

These do **not** replace deploying the Worker latency patch above.
