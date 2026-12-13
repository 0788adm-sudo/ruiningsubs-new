# D1 usage reduction — 2026-12-13

## Repo changes (this PR)

| Area | Change |
|------|--------|
| `middleware.js` | Banned IPs from **Supabase `ip_bans`**; CF `__IP_BANS__` only if SB fails; cache 120s |
| `app.js` | Skip CF `/feed` after repeated empty responses; one CF feed call per `loadPosts`; featured via SB; no CF enrich; wallet SB-first; pin board cache 90s; fast pin retire POST; numeric posts skip D1 comments |
| `api/fc-spend.js` | Idempotency via **Supabase `coin_ledger`** before CF `/wallet/ledger` |
| `api/og.js` | Cache `__ANON_SUBS__` map 5 min |
| `api/publish-audit.js` | Cache anon-subs + publish-audit boards 60s |
| `workers/d1-indexes.sql` | Indexes to apply in Cloudflare D1 console |

## Still required on Cloudflare Worker

Deploy `workers/WORKER_LATENCY_PATCH.md` and run `workers/d1-indexes.sql` on the live D1 database.

Worker source is not in this repository; SQL/router fixes must be pasted in the dashboard.