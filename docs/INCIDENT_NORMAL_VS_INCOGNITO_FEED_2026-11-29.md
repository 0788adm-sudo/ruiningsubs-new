# INCIDENTE — Normal browser stuck on “Loading…”; Incognito shows feed

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/normal-vs-incognito-feed-loading-d6ce`  
**Build:** `202611292330`

---

## 1. Evidence

| Environment | UI | Feed publications |
|-------------|----|-------------------|
| Incognito / clean profile | OK | Posts visible |
| Normal browser (persisted storage) | Shell paints | Stuck on **Loading…** |

Backend/data are fine: Incognito proves publications exist.

---

## 2. Exact root cause

Measured against production:

| Request | Result |
|---------|--------|
| CF `GET /feed?limit=5` | `{"posts":[]}` (empty) |
| SB `GET /rest/v1/posts` with **anon** key | **200** + rows |
| SB `GET /rest/v1/posts` with **poison/stale user JWT** | **401** `PGRST301` |

The live Extend feed merges CF + Supabase. CF is empty, so the feed **depends on Supabase**.

`loadPosts` used the session-bound `sb` client (`sb.from('posts')`), which sends:

`Authorization: Bearer <restored user JWT>`

Normal browsers restore a stale/malformed JWT from `localStorage` (`sb-*-auth-token`).  
Incognito has no session → anon key → feed works.

Also observed: poison refresh hits `POST /auth/v1/token?grant_type=refresh_token` → **400**, which can delay/auth-lock queries before recovery.

**Not the cause:** feed architecture redesign, DB schema, or missing publications.

---

## 3. Fix (surgical)

| Change | Why |
|--------|-----|
| Public feed posts via **anon-key REST** (`fetchPublicSbPosts`) | Feed never depends on user JWT |
| Scrub undecodeable auth tokens before `createClient` | Stop restoring poison sessions |
| Early scrub in `index.html` (malformed JWT only) | Same, before app chunks |
| Recover on `/auth/v1/token` **400** | Dead refresh → local sign-out |
| Preserve refreshable/valid sessions | No global wipe |

**Not done:** global `localStorage.clear`, disable auth, redesign feed, tell users to use Incognito permanently.

---

## 4. Tests

| Test | Result |
|------|--------|
| `scripts/test-normal-vs-incognito-feed.js` | PASS |
| Existing freeze / syntax suites | PASS |

---

## 5. Close criteria

1. `build.json` → `202611292330`
2. Normal Chrome/Safari (dirty profile with old JWT): Feed posts appear (not eternal Loading)
3. Incognito still works
4. Valid logged-in sessions still restore when tokens are good
5. Users are not told to “just use Incognito”
