# RuinExpose — Vercel middleware Colombia geo-block

**Status:** DISABLED (2026-12-12, America/Bogota) — Colombia visitors are allowed  
**Toggle:** `CO_COUNTRY_BLOCK_ENABLED` in `middleware.js` (set `true` to restore)  
**Nigeria (NG):** still hard-blocked site-wide with no exceptions

## Current behavior

| Visitor | Result |
|---------|--------|
| Country `CO` (any IP) | Full access — country block off |
| Country `NG` | **403** Access Denied (hard block) |
| Banned abuse IPs | **403** Access Denied |
| Any other country | Full access |
| Vercel Cron (`x-vercel-cron: 1`) | Always allowed |

## Re-enable Colombia block

In `middleware.js`:

```js
const CO_COUNTRY_BLOCK_ENABLED = true;
```

Allowlisted IPs (still in `CO_ALLOW_IPS`) remain exempt when the block is on:

- `191.156.253.253`
- `186.82.87.128`
- `191.156.15.146`
- `191.156.39.16`

Commit + redeploy.

## Cloudflare WAF

If Access Denied persists from Colombia after this middleware change, disable or update any Cloudflare WAF “block country CO” rules (see `docs/CLOUDFLARE_GEO_BLOCK_CO_RUNBOOK.md`). Middleware alone cannot override a CF edge block.
