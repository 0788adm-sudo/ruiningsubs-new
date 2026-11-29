# INCIDENTE — Ruinexpose falla en sesiones normales (Chrome/Safari); Incógnito sí carga

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/ruinexpose-stale-session-rootfix-df78`  
**Síntoma:** Sitio OK en Incógnito/Privado; falla en Chrome y Safari normales para visitantes recurrentes.

---

## 1. Causa raíz exacta

### Causa A (crítica) — Documento en blanco controlado por SW sin vía de recuperación

Un Service Worker antiguo con `fetch` + `respondWith` en navegaciones sirve un documento vacío (`<body style="background:#050506">`).

| Navegador | Síntoma |
|-----------|---------|
| Chrome normal | Pantalla negra |
| Safari normal | Pantalla blanca / progress stuck |
| Incógnito | Sin SW → HTML real → OK |

El HTML de recuperación **nunca llega** a esas pestañas mientras el SW siga interceptando.

### Causa B (regresión) — El no-op SW solo hacía `postMessage`

Tras #166 se quitó `client.navigate` del activate (congelaba Safari con SPA ya pintada). Quedó solo:

1. Browser update-check de `/sw.js` → instala no-op  
2. `claim` + `postMessage(RS_SW_NOOP_READY)`  
3. La página viva hace `oneReload()`

Pero un documento en blanco **no tiene JS** → no escucha el mensaje → **nunca se recupera** sin refresh manual o Incógnito.

Los tests e2e anteriores enmascaraban el hueco haciendo `page.goto()` tras el update.

### Causa B2 — `await client.navigate` dentro de `activate.waitUntil` deadlock

Si se vuelve a poner `navigate` *dentro* de `event.waitUntil`, Chrome deja el worker en `activating` para siempre (`navigate` espera `activated`; `activated` espera `waitUntil`). El fix v5 arma el navigate con `setTimeout` **después** de que activate termine.

### Causa C (agravante) — Caché efímera / schema viejo

HTML monolítico + caches `rs_*_cache` en localStorage podían pintar estado incompatible tras deploys. No borra sesiones; solo caches efímeras.

---

## 2. Por qué Incógnito funcionaba

Incógnito/Privado no reutiliza Service Workers ni Cache Storage del perfil normal. Siempre pide el HTML de red. El perfil normal sigue controlado por el SW viejo hasta que un worker nuevo lo desplace **y** fuerce una navegación de red en pestañas en blanco.

---

## 3. Fix permanente (v5)

| Pieza | Cambio |
|-------|--------|
| `sw.js` | ACK protocol: páginas vivas responden `RS_SW_ACK`; solo clientes sin ACK reciben `client.navigate` |
| `index.html` | ACK inmediato; no mid-session reload si el shell real ya está; `rs_sw_recovered_v5`; migración `rs_storage_schema=5` (solo caches efímeras) |
| `build.json` | `202611291745` |
| Tests | Nuevo `test-sw-blank-auto-recover-e2e.js` exige recuperación **sin** `page.goto` del harness |

**No tocado:** pagos, monedas, registro, UI de feed/player (más allá de recuperación de boot).

### Preservación de usuarios

- No `Clear-Site-Data: "storage"`  
- No wipe de localStorage/IndexedDB de auth  
- No logout forzado  
- Se conservan `rs_uid`, `rs_role`, `rs_age_ok`, tokens Supabase, etc.  
- Solo se limpian caches efímeras de feed al bump de schema  

---

## 4. Verificación

| Prueba | Resultado esperado |
|--------|--------------------|
| `node scripts/test-sw-blank-auto-recover-e2e.js` | Blank SW → auto HTML real; sesión intacta |
| `node scripts/test-blank-screen-rootfix.js` | Guards estáticos v5 |
| `node scripts/test-sw-kill-incognito-blank.js` | PASS |
| `node scripts/test-load-cache-freeze-audit.js` | PASS |
| Chrome normal (perfil con SW blank) | Recupera sola |
| Chrome “incógnito” (contexto limpio) | Age-gate / app OK |
| Safari (WebKit device lab) | Pendiente post-deploy en dispositivo |

---

## 5. Criterio de cerrado en producción

Tras merge + deploy:

1. `GET /build.json` → `"build":"202611291745"`  
2. `GET /sw.js` contiene `RS_SW_ACK` / `__rsAcked` / `RS_SW_VERSION = 5`  
3. Usuario recurrente en Chrome/Safari **normal** ve age-gate o feed (no blanco/negro eterno) sin borrar datos  
4. Segunda visita con sesión: sigue logueado  
