# RuinExpose — Cloudflare Colombia geo-block runbook

**Status:** OPTIONAL — Vercel CO country block is **DISABLED** (`CO_COUNTRY_BLOCK_ENABLED = false`).  
If this WAF rule is still enabled, it can block Colombia even when Vercel allows CO — **disable `block-country-co` in Cloudflare** if Colombians still see Access Denied.  
**Primary enforcement (when CO block is on):** `middleware.js` (see `docs/VERCEL_GEO_BLOCK_CO.md`)  
**Date:** 2026-12-12 (America/Bogota)  
**Scope:** Cloudflare WAF only. Optional complement to the Vercel Edge gate; no database/payment changes.

---

## 1. Objective

Block visitors whose country code is **CO**, except these public IPv4 addresses:

| Role | IPv4 |
|------|------|
| Home internet | `186.82.87.128` |
| Mobile data | `191.156.253.253` |
| Colombia allow | `191.156.15.146` |
| Colombia allow | `191.156.39.16` |

All other countries remain allowed. No fingerprinting. No extra personal data collection.

---

## 2. Activation blockers (this environment)

Do **not** enable the rules until every item below is true.

| Requirement | Current state |
|-------------|---------------|
| Cloudflare dashboard or API access for zone `ruinexpose.com` | **Missing** in this agent (no `CLOUDFLARE_API_TOKEN`, Zone ID, or Account ID) |
| Ability to create/edit WAF custom rules | **Unavailable** without the credentials above |
| Live verification from both authorized Colombian IPs | **Must be done by the admin** from home + mobile |
| Live verification that a different Colombian IP is blocked | **Must be done by the admin** (VPN/friend/second line) |
| Confirmed rollback path | Documented in §7 — practice once before enabling |

Until those are satisfied, leave the rules **disabled / not created**.

### Secrets to add (Cloud Agent / ops — not app runtime)

If an agent should apply or audit the rules later, add environment secrets (never commit them, never put them in the published web app):

- `CLOUDFLARE_API_TOKEN` — Zone WAF Edit (or Account WAF) for `ruinexpose.com` only  
- `CLOUDFLARE_ZONE_ID` — zone id for `ruinexpose.com`  
- Optional: `CLOUDFLARE_ACCOUNT_ID`

Minimum token permissions: **Zone → WAF → Edit**, **Zone → Zone → Read**.

---

## 3. Where the rule must live

| Hostname | Behind Cloudflare zone WAF? | Covered by this geo-block? |
|----------|-----------------------------|----------------------------|
| `www.ruinexpose.com` | Yes (proxied → Vercel) | **Yes — primary target** |
| `ruinexpose.com` | Yes (308 → www) | **Yes** if orange-cloud / proxied |
| `ruiningsubs-api.0788adm.workers.dev` | Workers subdomain (not your zone custom rules) | **No** — not covered by zone WAF |
| `pub-….r2.dev` | R2 public.dev host | **No** |

**Implication:** Zone WAF on `ruinexpose.com` blocks the website SPA for Colombia. Direct hits to the Worker API / R2 public host are outside this rule set. Closing that gap later needs a custom API hostname under the same zone (preferred) or a separate Worker-side country check — **out of scope for this activation** and not required for “block Colombia from opening the site.”

Cloudflare **dashboard** (`dash.cloudflare.com`) is not evaluated by zone WAF. Admin access to Cloudflare stays available even when CO is blocked.

---

## 4. Recommended WAF custom rules (priority order)

In **Security → Security rules → Custom rules** for zone `ruinexpose.com`, create rules in this order (top = highest priority). First matching action wins for custom rules.

### Rule 1 — Allow home IP (Skip remaining custom rules)

- **Name:** `allow-admin-home-186-82-87-128`
- **Expression:**

```txt
(ip.src eq 186.82.87.128)
```

- **Action:** **Skip** → select **All remaining custom rules**
- **Enabled:** Yes (when activating)

### Rule 2 — Allow mobile IP (Skip remaining custom rules)

- **Name:** `allow-admin-mobile-191-156-253-253`
- **Expression:**

```txt
(ip.src eq 191.156.253.253)
```

- **Action:** **Skip** → select **All remaining custom rules**
- **Enabled:** Yes (when activating)

### Rule 3 — Allow Colombia IP (Skip remaining custom rules)

- **Name:** `allow-colombia-191-156-15-146`
- **Expression:**

```txt
(ip.src eq 191.156.15.146)
```

- **Action:** **Skip** → select **All remaining custom rules**
- **Enabled:** Yes (when activating)

### Rule 3b — Allow Colombia IP `191.156.39.16` (Skip remaining custom rules)

- **Name:** `allow-colombia-191-156-39-16`
- **Expression:**

```txt
(ip.src eq 191.156.39.16)
```

- **Action:** **Skip** → select **All remaining custom rules**
- **Enabled:** Yes (when activating)

### Rule 4 — Block Colombia

- **Name:** `block-country-co`
- **Expression:**

```txt
(ip.src.country eq "CO")
```

- **Action:** **Block** (HTTP 403)
- **Enabled:** Yes (when activating)

### Implicit Rule 5 — Allow everyone else

No rule needed. Requests that do not match Rules 1–4 continue normally (other countries allowed).

### Why Skip (not IP Access “Allow”)

IP Access Rules with **Allow** bypass custom rules **and** broader WAF/rate-limit layers and hide matches from Security Events. **Skip → All remaining custom rules** only bypasses the Colombia block while keeping other protections.

### Optional single-rule equivalent

If you prefer one atomic rule instead of four:

```txt
(ip.src.country eq "CO" and not ip.src in {186.82.87.128 191.156.253.253 191.156.15.146 191.156.39.16})
```

Action: **Block**. Behavior matches the ordered set above.

### IP list (optional, recommended for churn)

Because the admin IPs are **not permanent**:

1. Create an IP list (Account → Configurations → Lists), e.g. `ruinexpose_admin_co_allow`.
2. Put all allowlisted IPv4s in the list.
3. Replace Rules 1–3 with one Skip rule:

```txt
(ip.src in $ruinexpose_admin_co_allow)
```

Updating the list is then the only change when home/mobile IPs rotate.

---

## 5. Safe activation sequence (admin)

1. Confirm you can open `https://dash.cloudflare.com` (independent of the site).
2. Create Rules 1–3 **first**, leave Rule 4 **disabled** or create Rule 4 last.
3. From **home** (`186.82.87.128`): open `https://www.ruinexpose.com/` → expect **200**.
4. From **mobile data** (`191.156.253.253`): same check → expect **200**. Confirm public IP still matches (carrier NAT changes).
5. From **Colombia allow** (`191.156.15.146`): same check → expect **200**.
6. Enable Rule 4 (`block-country-co`).
7. From a **different Colombian IP** (not the allowlisted ones): expect **403** / Cloudflare block page.
8. From a **non-CO** network (VPN abroad or friend abroad): expect **200**.
9. Confirm dashboard still opens.
10. Keep this runbook bookmarked for rollback (§7).

Do **not** enable Rule 4 before steps 3–5 succeed.

---

## 6. Verification checklist

| Check | Expected |
|-------|----------|
| Home IP exempt | `200` on `/` and normal app shell |
| Mobile IP exempt | `200` on `/` and normal app shell |
| Colombia allow IP (`191.156.15.146`) exempt | `200` on `/` and normal app shell |
| Other CO IP | `403` (or CF block) on `/` |
| Non-CO visitor | `200` |
| Cloudflare dashboard | Reachable |
| Other countries | Not blocked |
| App code / DB / payments | Unchanged |

Agent-side probe (from non-CO egress only):

```bash
node scripts/verify-cf-geo-block-co.js
```

That script **cannot** prove CO blocking or the allowlisted IP exceptions by itself. It only confirms the public site still answers from the agent’s location and prints the manual checklist.

---

## 7. Immediate rollback

Any one of these restores worldwide access including Colombia:

### Fastest (dashboard)

1. Open **Security → Security rules**.
2. Toggle **Off** on `block-country-co` (Rule 4).  
   Leave Skip rules as-is or disable them too.

### Delete

Delete `block-country-co`. Site behaves as before for CO.

### API (only when credentials exist)

```bash
# List custom rules, find the block-country-co rule id, then:
curl -X PATCH "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/rulesets/<ruleset_id>/rules/<rule_id>" \
  -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"enabled":false}'
```

Or disable the entire custom ruleset entry for that rule via the dashboard in one click.

**Practice:** Before first activation, create Rule 4 **disabled**, confirm you can find the Off toggle in under 30 seconds.

---

## 8. Updating rotating IPs

1. Discover current public IPv4 (from the device that must stay allowed).
2. Edit Rule 1 / Rule 2 / Rule 3 expressions, **or** update the IP list `$ruinexpose_admin_co_allow`.
3. Re-test from that network before relying on it.
4. Remove stale IPs promptly so they do not remain allowlisted.

---

## 9. Explicit non-goals

- No changes to website application code, anonymous publishing, accounts, posts, games, databases, or payments.
- No browser fingerprinting.
- No blocking of countries other than `CO`.
- No activation from this repository alone without Cloudflare credentials and admin IP tests.

---

## 10. Decision

| Question | Answer |
|----------|--------|
| Can Cloudflare WAF support this safely? | **Yes**, with ordered Skip + Block custom rules on zone `ruinexpose.com`. |
| Can this agent activate it now? | **No** — missing Cloudflare API/dashboard credentials and live CO IP verification. |
| Next step | Admin adds credentials (optional for automation) **or** applies §4 in the dashboard following §5, then records pass/fail of §6. |
