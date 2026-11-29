# INCIDENTE P0 — Acceso restante tras #194–#199 (Telegram trap + profiles 400 + anon_subs)

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/p0-outage-remaining-freeze-0641`  
**Build:** `202611292100` (supersedes `202611292030`; see also `INCIDENT_AUTH_VS_GUEST_FREEZE_2026-11-29.md`)

---

## 1. Contexto

Producción ya tenía #194–#199 (SW recovery, age-gate async, chunks, wallet timeout, grantXp).  
Reproducción headless en Chrome **guest** pintaba Feed y navegaba. El outage reportado por usuarios existentes seguía alineado con fallas **restantes** medidas en prod.

---

## 2. Causas raíz confirmadas (esta iteración)

### A — Invite Telegram a pantalla completa (crítico UX / “pantalla negra”)

`#modal-tg` es `position:fixed; inset:0` con fondo `rgba(0,0,0,.88)`. Tras wipe de storage (troubleshooting previo) se borran `rs_tg_soft_v2` / hide keys → el invite vuelve ~1.2s después del boot y **bloquea todos los taps** del bottom nav.

`releaseInteractionBlockers` / `showPanel` solo quitaban overlays *fantasma* (opacity≈0); el invite **visible** no se liberaba con la navegación.

Coincide con: UI parcialmente pintada + imposible interactuar; en fondo oscuro se percibe como pantalla negra.

### B — `profiles.created_at` inexistente → HTTP 400 en cada `loadProfile`

Select vivo pedía `created_at` → PostgREST `42703` → fallback `select('*')`. Ruidoso y suma latencia en cada paint de feed/profile (peor con sesión / muchas pintadas).

### C — `/api/game-play?action=list_anon_subs` sin timeout (~9s)

`refreshAnonSubMap` en `initUser` usaba `fetch` desnudo. Cold board ~9s. No congelaba el paint (fire-and-forget), pero dejaba requests pendientes y saturaba el camino de boot autenticado/anónimo.

### D — `profiles.user_id` inexistente (post-login)

Tras login se hacía `profiles.update({user_id})` → 42703. Mitigado con dead-flag tras el primer miss.

### Ya confirmado en iters previas (sigue vigente)

| Causa | Estado |
|-------|--------|
| SW blank document | Mitigado v7 no-op + ACK |
| Parse 1.7MB síncrono | Mitigado chunks + light entry |
| Wallet casefold ~8s | Mitigado timeout + skip casefold |
| grantXp ↔ updateProfilePanel | Mitigado |

### Infra observada (no “arreglada” en este PR de app)

| Hallazgo | Nota |
|----------|------|
| CF `/feed` → `{"posts":[]}` | Feed depende de Supabase (OK medido) |
| CF `/avatars` 404 ~8s | Cliente ya timeout + dead-flag |
| CF `/health` ~8s | Worker lento / cold |
| CF wallet miss ~8s | Cliente timeout 2.5s |

---

## 3. Por qué empezó “de golpe” / por qué Incógnito difería

1. Deploys + SW viejo + HTML monolítico → blanks (Incógnito sin SW).  
2. Usuarios limpiaron storage → perdieron soft-dismiss Telegram + early feed cache → invite negro + Loading.  
3. Cuentas existentes (MasterSan) disparaban wallet casefold + profile/XP loops (mitigado #199).  
4. Safari/Chrome móvil: mismo JS; peores timeouts / SW / overlay.

---

## 4. Cambios

| Archivo | Cambio |
|---------|--------|
| `app.js` (+ chunks) | PROFILE_COLS sin `created_at`; timeouts anon_subs; softDismissTelegram (nav/login/auto-8s); nav-probe invite; skip `user_id` tras miss; boot traces |
| `api/game-play.js` | Cache 60s `loadAnonSubBoard` |
| `sw.js` / `index.html` | SW v7 + recovery key v7 |
| `build.json` | `202611292100` |
| Tests / docs | `test-p0-outage-remaining.js`, este informe |

**No tocado:** pagos, precios, monedas/saldos, borrado de posts/mensajes, schema migratorio, RLS.

---

## 5. Pruebas

| Test | Resultado |
|------|-----------|
| `node scripts/test-js-syntax.js` | esperado PASS |
| `node scripts/test-p0-outage-remaining.js` | esperado PASS |
| `node scripts/test-post-login-app-freeze.js` | esperado PASS |
| `node scripts/test-feed-load-freeze-chunks.js` | esperado PASS (con puppeteer) |
| Headless Chrome guest prod (previo) | Feed 24 posts; nav OK tras dismiss TG |
| Safari / iPhone real | **Pendiente device lab post-deploy** |
| Login MasterSan real | **Pendiente** (sin credenciales en CI) |

---

## 6. Criterio de cerrado en producción

1. `GET /build.json` → `"build":"202611292100"`  
2. Network: chunks `app.202611292100.p*.js`  
3. Profiles select **sin** `created_at` (no 400 de schema)  
4. Telegram invite: auto-cierra ≤8s **o** se cierra al tocar nav  
5. Usuarios existentes: Feed + nav sin freeze app-wide; login alcanzable  
6. Sesiones válidas se conservan (sin logout global)
