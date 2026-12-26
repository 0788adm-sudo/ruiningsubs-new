# RandomCam (Omegle-style 1:1)

Live random video chat at `/randomcam` — Supabase matching + native WebRTC + Cloudflare TURN.

## Pause / relaunch

Random Video Chat is **paused**. The Explore card is hidden, `/randomcam` shows a paused screen, and matching APIs refuse new joins.

To relaunch:

1. Set `RANDOM_CAM_ENABLED: true` in `lib/randomcam/enabled.js`
2. Set `window.RANDOM_CAM_ENABLED=true` in `index.html`
3. Deploy

> This repo is a **Vercel SPA** (`index.html` + `api/*`), not a Next.js App Router project. RandomCam is integrated into that stack so deploy stays one project.

## What shipped

| Piece | Location |
| --- | --- |
| SQL tables + RLS + RPCs | `migrations/20261213_randomcam.sql` |
| TURN credentials API | `api/randomcam-turn.js` |
| Types | `lib/randomcam/types.ts`, `lib/randomcam/turn.ts` |
| UI + WebRTC client | `index.html` (`#panel-randomcam`, `#randomcam-client`) |
| Route | `/randomcam` (already in `vercel.json`) |

### Flow

1. Site age gate (`rs_age_ok`) + RandomCam 18+ gate (`rs_rc_age_ok`)
2. Guests allowed for cold start (`RC_ALLOW_GUESTS=true`) via `/api/randomcam` — needs `SUPABASE_SERVICE_ROLE_KEY` on Vercel
3. Logged-in users still use Supabase RPCs; `GET /api/randomcam-turn` for ICE (or guest `action:turn`)
4. Chat uses WebRTC DataChannel + Supabase Realtime broadcast fallback (mobile-safe local render)
4. `randomcam_join` RPC → atomic match via `waiting_queue` / `active_matches`
5. WebRTC offer/answer/ICE via match row + Realtime; chat via RTCDataChannel
6. **Next** ends match (`randomcam_next`), tears down `RTCPeerConnection`, rejoins queue
7. **Report** → `reports` with `kind=randomcam`

## You must do (once)

### 1. Run the migration in Supabase

Supabase Dashboard → **SQL Editor** → paste and run:

`migrations/20261213_randomcam.sql`

Then confirm **Database → Publications → supabase_realtime** includes `active_matches` (the migration tries to add it).

### 2. Vercel env vars

| Name | Required | Where to get it |
| --- | --- | --- |
| `SUPABASE_URL` | already used | Supabase project URL |
| `SUPABASE_ANON_KEY` | already used | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | optional for RandomCam | not required for join/next (RPCs use user JWT) |
| `CF_TURN_TOKEN_ID` | **yes for reliable NAT** | Cloudflare Dashboard → **Calls** → TURN → Key ID |
| `CF_TURN_API_TOKEN` | **yes for reliable NAT** | Cloudflare API token allowed to create TURN credentials |
| `CF_TURN_TTL` | optional | seconds (default `3600`) |

Without TURN env vars the API still returns `stun:stun.cloudflare.com` (works on many networks, fails on strict NATs).

### 3. Deploy

Push / merge → Vercel deploy. Open `https://www.ruinexpose.com/randomcam` with two logged-in accounts.

## Local smoke

```bash
node --check api/randomcam-turn.js
node scripts/test-randomcam-smoke.js
```
