# INCIDENTE — Congelamiento app-wide tras login (MasterSan / Safari / Chrome)

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/fix-post-login-app-freeze-0fd3`  
**Síntoma:** Login OK → toast “Signed in @MasterSan” → My Profile pinta → Feed / notifs / bottom nav dejan de responder. Desktop Chrome “normal” también se congela; Incognito cargaba el feed; limpiar storage/SW no bastaba.

---

## 1. Causas raíz

Varias causas concurrentes; las dos críticas son autenticadas (por eso Incognito “funcionaba” como guest y el wipe de storage no evitaba el freeze al volver a entrar).

### A — `cfWalletGet` sin timeout + casefold secuencial (crítico)

`loadFagBalance()` tras login / boot hacía:

1. `GET …/wallet?user=MasterSan` (rápido, balance alto)
2. `GET …/wallet?user=mastersan` (miss / cold path CF → **~8–9s**)
3. aliases adicionales sin tope

Medición desde este entorno (2026-11-29):

| Request | Tiempo |
|---------|--------|
| `/wallet?user=MasterSan` | ~0.12s |
| `/wallet?user=mastersan` | **~8.7s** (intermitente; luego cacheado) |
| `/wallet/list` | **~8.6s** (404) |

Sin `fetchWithTimeout`, la cola de promesas del shell autenticado se quedaba colgada. Coincide con el reporte: mismo account, post-login, wipe local no ayuda.

### B — Tormenta `grantXp` → `updateProfilePanel` (crítico)

Con `#panel-profile` activo (pantalla exacta del screenshot):

`grantXp` → `updateProfilePanel()` → `loadXpFromProfile` → `tickDailyRetention` → `grantXp` → …

más `paintProfileRetention` ↔ `tickDailyRetention` en recursión síncrona el primer login del día. Diagnóstico headless: **18** llamadas a `grantXp` y varias `updateProfilePanel` tras un solo paint de retention.

### C — Overlays residuales (mitigado, reforzado)

Misma familia que #166: overlays a pantalla completa encima del bottom nav. Se refuerza el force-clear (edit-profile, boost, modal-bg) en login / `SIGNED_IN`.

---

## 2. Correcciones

| Área | Cambio |
|------|--------|
| `cfWalletGet` | `fetchWithTimeout(2500)` |
| `loadFagBalance` | coalesce in-flight; **no** casefold si exact ya tiene balance; tope aliases; SB con timeout |
| `grantXp` | ya no llama `updateProfilePanel`; paint diferido |
| `tickDailyRetention` / `paintProfileRetention` / `unlockBadge` | guards de re-entrancy |
| `updateProfilePanel` | coalesce in-flight |
| `doLogin` | toast + shell **antes** de wallet/XP/stats; heavy diferido |
| `onAuthStateChange` | debounce `TOKEN_REFRESHED` / re-SIGNED_IN |
| `releaseInteractionBlockers` | force limpia edit-profile / boost / modal-bg fantasma |
| chunks | rebuild `202611291955` |

**No tocado:** precios, pagos, schemas, delete/pin commercial paths.

---

## 3. Pruebas

| Test | Resultado |
|------|-----------|
| `scripts/test-post-login-app-freeze.js` | PASS (static + browser nav Flow) |
| `scripts/test-auth-nav-freeze.js` | PASS |
| `scripts/test-feed-load-freeze-chunks.js` | PASS |
| `scripts/test-js-syntax.js` | PASS |
| Device lab Safari/Chrome real | Pendiente post-deploy |
