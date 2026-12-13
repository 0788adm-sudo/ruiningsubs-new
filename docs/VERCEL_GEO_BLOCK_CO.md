# RuinExpose — Vercel middleware Colombia geo-block

**Status:** Implemented in `middleware.js`  
**Date:** 2026-12-09 (America/Bogota)

## Behavior

| Visitor | Result |
|---------|--------|
| Country `CO`, IP **not** in allowlist | **403** — minimal “Access Denied” HTML |
| Country `CO`, IP `191.156.253.253`, `186.82.87.128`, `191.156.15.146`, or `191.156.39.16` | Full access |
| Any other country | Full access |
| Vercel Cron (`x-vercel-cron: 1`) | Always allowed |

Enforcement runs on **every route** (pages, `/api/*`, static assets) via `matcher: '/:path*'`.

Country is read in this order (first usable wins):

1. `cf-ipcountry` — real visitor when Cloudflare sits in front of Vercel  
2. `x-vercel-ip-country` — Vercel geo  
3. `request.geo.country` — Edge geo object  

Client IP is read from: `cf-connecting-ip` → `x-real-ip` → `x-vercel-forwarded-for` → `x-forwarded-for` (first hop).

Optional defense-in-depth: Cloudflare WAF rules in `docs/CLOUDFLARE_GEO_BLOCK_CO_RUNBOOK.md` (not required once this middleware is deployed).

---

## Allowlist (add / remove IPs)

Edit the Set near the top of `middleware.js`:

```js
const CO_ALLOW_IPS = new Set([
  '191.156.253.253',
  '186.82.87.128',
  '191.156.15.146',
  '191.156.39.16',
]);
```

- **Add:** put another IPv4 string in the Set, commit, deploy.  
- **Remove:** delete the string from the Set, commit, deploy.  
- Carrier NAT changes often — re-check public IP before relying on mobile allowlisting.

---

## Exact gate (reference)

```js
const CO_ALLOW_IPS = new Set([
  '191.156.253.253',
  '186.82.87.128',
  '191.156.15.146',
  '191.156.39.16',
]);
const BLOCKED_COUNTRY = 'CO';

function shouldBlockColombia(request) {
  if (request.headers.get('x-vercel-cron') === '1') return false;
  const country = clientCountry(request); // cf-ipcountry || x-vercel-ip-country || geo
  if (country !== BLOCKED_COUNTRY) return false;
  const ip = clientIp(request);
  if (ip && CO_ALLOW_IPS.has(ip)) return false;
  return true;
}
```

Full implementation lives in `middleware.js` (helpers + 403 HTML + existing OG/410 logic).

---

## How to test

### Automated (repo)

```bash
node scripts/test-geo-block-co.js
node scripts/test-middleware-lookup-budget.js
```

### After deploy (manual)

1. **Allowlisted home** (`186.82.87.128`): open `https://www.ruinexpose.com/` → expect **200** and normal app.  
2. **Allowlisted mobile** (`191.156.253.253`): same → **200**. Confirm public IP still matches.  
3. **Allowlisted Colombia IP** (`191.156.15.146`): same → **200**.  
4. **Other Colombian IP** (VPN / friend / second line): → **403** body “Access Denied”.  
5. **Non-CO** network: → **200**.  
6. Spot-check an API route from a blocked CO IP, e.g. `/api/access-health` → **403**.

### Header simulation (preview / direct Vercel URL)

Spoofing only works when you hit an origin that trusts these headers (local Edge / Vercel). Cloudflare overwrites `cf-*` on the public zone.

```bash
# Expect 403
curl -sI -H 'x-vercel-ip-country: CO' -H 'x-forwarded-for: 1.2.3.4' https://www.ruinexpose.com/

# Expect 200 (allowlisted IP)
curl -sI -H 'x-vercel-ip-country: CO' -H 'x-forwarded-for: 191.156.253.253' https://www.ruinexpose.com/

# Expect 200 (allowlisted Colombia IP)
curl -sI -H 'x-vercel-ip-country: CO' -H 'x-forwarded-for: 191.156.15.146' https://www.ruinexpose.com/

# Expect 200 (not CO)
curl -sI -H 'x-vercel-ip-country: US' https://www.ruinexpose.com/
```

On the live Cloudflare→Vercel path, prefer real-device checks from Colombia over header spoofing.

---

## Rollback

Revert or comment out the `shouldBlockColombia` early return in `middleware.js`, or empty `CO_ALLOW_IPS` and temporarily change `BLOCKED_COUNTRY` only if you intend to disable the country check entirely (prefer reverting the early return). Redeploy.
