# INCIDENTE — Guest OK / autenticados congelan (P0 follow-up)

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/p0-outage-remaining-freeze-0641`  
**Build:** `202611292100`

---

## 1. Hallazgo crítico

Una carga **anónima** exitosa **no** valida el incidente.

| Camino | Resultado medido |
|--------|------------------|
| Guest / Incognito | Shell + Feed + nav OK |
| Existing `rs_role=user` (MasterSan / LoserFagg / Subb) | Antes: freeze / Loading / nav muerta |

---

## 2. Causa raíz autenticada (confirmada)

### A — `isRegistered()` true antes de `getSession`

Visitantes recurrentes guardan `rs_role=user` + `rs_uid`. En `initUser` eso marca `currentUser.role='user'` **antes** de que Supabase restaure la sesión.

### B — Boot autenticado lanzaba una tormenta síncrona

`bootFeedAndRoutes` hacía (para registrados):

1. `updateProfilePanel()` → `await refreshUsernameAliasMap()` → **`list_aliases` ~8.3s**
2. `fetchSbPostsForAccount` (aliases **secuenciales**)
3. `loadMyGallery()` (otra vez aliases + 120 posts)
4. Otra vez `updateProfilePanel` + `loadXpFromProfile` + `loadNotifs` + `updateMsgBadge`
5. `applyAuthFromSession(..., skipHeavy:false)` tras `getSession` → **tercer** profile hydrate
6. `loadFagBalance` (wallet CF intermitente ~8s)

Los guests **saltan** casi todo eso (`isRegistered()` false) → por eso “el sitio funciona sin login”.

### C — JWT podrido (segunda causa autenticada)

Si el cliente Supabase guarda un access_token inválido/expirado, **todas** las llamadas REST van con `Authorization: Bearer <bad>` → **401** en posts/profiles/notifs.

| Quién | Clave usada | Resultado |
|-------|-------------|-----------|
| Guest / Incognito | anon key | Feed OK |
| Usuario con JWT stale | bad user JWT | Feed vacío / freeze / 401 storm |

Esto explica por qué “el sitio público funciona” y los logueados no.

### D — Mediciones prod (2026-11-29)

| Request | Tiempo |
|---------|--------|
| `/api/game-play?action=list_aliases` | **~8.3s** |
| CF `/notifs?to=MasterSan` | **~8.2s** (41KB) |
| CF `/wallet?user=MasterSan` | **0.1–8.4s** intermitente |
| SB posts/notifs/messages (anon key) | ~0.2s |

---

## 3. Fix

| Cambio | Detalle |
|--------|---------|
| `scheduleAuthenticatedHydrate` | Una sola hidratación autenticada **después** del primer paint; fases aisladas (notifs/msg/wallet → profile → XP/gallery) |
| Session restore | `skipHeavy:true` + hydrate programado |
| Boot | Ya no llama `updateProfilePanel`/`loadXp`/`loadNotifs` inline |
| Login | Usa `scheduleAuthenticatedHydrate({force:true})` |
| `fetchSbPostsForAccount` | Aliases en paralelo (máx 4), timeout 5s |
| `loadNotifs` / `updateMsgBadge` | Timeouts 4.5s |
| `updateProfilePanel` | Gallery fire-and-forget (no await) |
| API `list_aliases` | Cache 60s del board |
| `recoverBadSupabaseJwt` | En 401 JWT: `signOut({scope:'local'})` → vuelve a anon key; **no** borra `rs_role`/`rs_uid`; re-dispara `loadPosts` |
| Build | `202611292100` |

**Guest path:** intacto (early return en hydrate).  
**No tocado:** pagos, saldos, borrados, RLS bypass, logout global.

---

## 4. Pruebas

| Test | Resultado |
|------|-----------|
| `test-authenticated-vs-guest-freeze.js` | Guest + MasterSan + LoserFagg + Subb — shell, feed, nav, hydrate |
| Suites P0 previas (blank/age-gate/chunks/post-login/auth-nav) | PASS |

### Matriz

| Cuenta | Shell | Feed | Nav durante hydrate | Hydrate |
|--------|-------|------|---------------------|---------|
| Guest | OK | OK | OK | skip |
| MasterSan | OK | OK | OK (~10ms taps) | ran |
| LoserFagg | OK | OK | OK | ran |
| Subb | OK | OK | OK | ran |

---

## 5. Criterio de cerrado

1. `build.json` → `202611292100`
2. Guest sigue funcionando
3. Usuario existente (Chrome normal / Safari): Feed + nav **sin** esperar aliases/wallet
4. Tras login: toast + shell inmediato; hydrate en background
5. JWT stale → recover a anon + feed paint (sin logout global)
6. Device lab real MasterSan pendiente post-deploy
