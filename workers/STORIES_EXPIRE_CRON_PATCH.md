# Cloudflare Worker — Stories 24h expiry cron

## Why

Stories were only **filtered** from the Stories carousel after 24h. Expired `__story__`
rows stayed in `posts` (~tens of thousands) and could still surface in Print Public /
video pools. This cron permanently deletes expired Story rows + exclusive R2 media.

## Deploy

1. Add `workers/stories-expire-cron.js` as a Worker module (standalone cron Worker is fine).
2. Configure:

```toml
name = "ruiningsubs-stories-expire"
main = "stories-expire-cron.js"
compatibility_date = "2024-11-01"

[triggers]
crons = ["*/10 * * * *"]

[vars]
PURGE_URL = "https://www.ruinexpose.com/api/stories-purge"
PURGE_LIMIT = "100"
```

3. Set the shared secret (must match Vercel `CRON_SECRET` or `STORIES_PURGE_SECRET`):

```bash
wrangler secret put CRON_SECRET
```

4. Deploy: `wrangler deploy`

## Vercel side (already in repo)

- Endpoint: `GET|POST /api/stories-purge`
- Also: `POST /api/game-play` with `action=stories_purge_expired`
- `vercel.json` cron: hourly `0 * * * *` → `/api/stories-purge`

Prefer the CF `*/10` trigger for draining large backlogs; Vercel hourly covers the steady state.

## Auth

Request must include one of:

- `Authorization: Bearer <CRON_SECRET>`
- `x-cron-secret: <CRON_SECRET>`
- CF admin bearer (same as `/admin/requests`)

## Safety

- Only rows tagged `__story__` / native `stories` with `expires_at <= now` (or soft-deleted leftovers)
- Media keys shared with other posts are skipped
- Soft-hides first, then hard-deletes after media cleanup; failed media deletes retry next run
