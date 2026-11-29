# P0 EMERGENCY — Global session reset + authenticated freeze rootfix

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/emergency-global-session-reset-d6ce`  
**Build:** `202611292230`  
**Session epoch:** `202611292230`

---

## 1. Why build `202611292100` still froze

Production served `202611292100` (#201) correctly. Guests worked. Existing sessions still froze because:

1. **Optimistic `rs_role=user`** made `isRegistered()` true before `getSession`.
2. **`scheduleAuthenticatedHydrate({reason:'boot'})`** still ran on that optimistic shell.
3. **Poison / stale JWTs** made every Supabase REST call `401` while guests (anon key) worked.
4. **`recoverBadSupabaseJwt` cleared the token but kept `rs_role=user`**, so hydrate re-armed and the shell stayed “registered without a valid session”.

A global logout alone is not the permanent fix — the hydrate/JWT path had to change too.

---

## 2. Controlled one-time session reset

### Client (automatic on deploy)

`index.html` applies `rs_session_epoch=202611292230` **before** app chunks load:

- Removes Supabase `sb-*-auth-token*` keys
- Forces `rs_role=guest` + stable `anon_*` uid
- Does **not** wipe age gate, Telegram prefs, coins, XP, posts, messages, profiles

Everyone with an old epoch must sign in again with existing credentials.

### Server (admin, service role only)

`POST /api/session-reset` with:

```json
{ "confirm": "RESET_ALL_SESSIONS" }
```

Header: `Authorization: Bearer <cf_admin_token>`

Strategies:

1. RPC `public.rs_emergency_revoke_all_sessions()` (migration SQL)
2. Per-user admin logout / sessions delete via GoTrue
3. Dry-run list via `{ "confirm":"RESET_ALL_SESSIONS", "dry_run": true }`

`GET /api/session-reset` returns the epoch + whether the service role is configured (no secrets).

**Never:** delete users, profiles, publications, messages, notifications, coins, XP, purchases, or passwords. Service role key stays server-side.

SQL one-shot (Supabase SQL Editor):

`migrations/20261129_emergency_revoke_sessions.sql`

---

## 3. Root-cause code changes

| Area | Change |
|------|--------|
| `index.html` | Emergency session epoch wipe (auth only) |
| `app.js` | No boot hydrate from local `rs_role` |
| `app.js` | Hydrate requires `__rsAuthSessionOk` (or login `force`) |
| `app.js` | Poison JWT → local sign-out + guest shell + login UI |
| `app.js` | `showAuth` independent of hydrate / blockers |
| `api/session-reset.js` | Admin global session revoke + counts |
| `migrations/…sql` | RPC / direct `auth.sessions` + `auth.refresh_tokens` delete |
| `build.json` | `202611292230` + `session_epoch` |

---

## 4. Validation checklist

1. `GET /build.json` → `"build":"202611292230"`
2. `GET /api/session-reset` → `session_epoch: 202611292230`
3. Guest: Feed / Explore / Profile login form reachable
4. Existing accounts (MasterSan, etc.): prompted to log in again
5. After fresh login: Feed, Profile, Explore, Notifications without freeze
6. Chrome desktop / Chrome mobile / Safari: refresh restores **new** sessions only
7. Confirm profiles / coins / XP / posts unchanged

---

## 5. Recovery completion report fields

Fill after deploy + admin POST:

- Users/sessions processed: _(from API `users_seen` / `succeeded`)_
- Session invalidation succeeded: _(API `ok`)_
- Users asked to log in again: **yes** (client epoch)
- Account/user data deleted: **no**
- Root cause: poison JWT + boot hydrate on optimistic `rs_role`
- Code changes: this branch
- Production tests: _(device lab)_
