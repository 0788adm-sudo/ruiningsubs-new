# INCIDENTE — Congelamiento en navegación normal (Incógnito OK) tras limpiar Application

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/clear-site-data-chunk-freeze-f617`  
**Build:** `202611292015`

---

## 1. Evidencia (no asumir auth)

### Matriz observada

| Escenario | Resultado |
|-----------|-----------|
| Incógnito / perfil vacío | Feed carga (age-gate → posts) |
| Perfil normal recurrente | Congela / Loading… / “página no responde” |
| Tras borrar Cache Storage, LS, SS, IDB, Cookies, SW | **Sigue fallando** |
| Auth en Incógnito (misma cuenta) | OK |

Borrar Application **no** vacía el **HTTP disk cache** del navegador. Eso explica por qué el wipe “completo” del panel Application no igualaba Incógnito.

### Instrumentación / repro en esta VM

- `scripts/diag-normal-vs-incognito.js` contra producción `#197` (`202611291930`): A–F PASS en Chrome headless fresco.
- Computer-use headed Chrome: feed OK en normal e Incógnito **frescos**; sin SW; chunks `p0–p6` cargan.
- Cada respuesta HTML/`build.json` de producción enviaba `Clear-Site-Data: "cache"` (66 rutas).
- Bug adicional medido: con chunks listos, `scheduleHeavy()` llamaba `__rsStartApp()` **sin** click en age-gate (bypass a ~300 ms en perfil fresco).

### Causa raíz

1. **`Clear-Site-Data: "cache"` en documentos HTML y `/build.json`**  
   En perfiles normales con disk cache grande, el clear corre al recibir el HTML y puede abortar/atrasar la descarga de los 7 chunks inmutables. Incógnito parte con cache vacía → el clear es barato y no se nota.  
   Application → Cache Storage **≠** HTTP disk cache.

2. **Arranque pesado no gated**  
   Al terminar los chunks, `scheduleHeavy()` iniciaba la app aunque el age-gate siguiera esperando click.

Auth / listeners duplicados / stores persistidos **no** son el diferencial Incógnito (sesión autenticada funciona en privado).

---

## 2. Fix (mínimo)

| Pieza | Cambio |
|-------|--------|
| `vercel.json` | `Clear-Site-Data` **solo** en `/sw.js`. HTML/`build.json`/rutas SPA: `Cache-Control: no-store` sin CSD. |
| `index.html` | Preload paralelo de chunks; timeout por chunk + fallback mono; `canStartHeavy` exige light/early entry; `hardReloadOnce` si chunks no listos; `__rsBootReport`; build `202611292015`. |
| `sw.js` | v7 (bump + nota CSD). |
| App chunks | Copiados a `app.202611292015.p*.js`. |

**No tocado:** pagos, schemas, pricing, features de feed/auth.

---

## 3. Tests

- `scripts/test-clear-site-data-chunk-freeze.js` (nuevo)
- `scripts/test-feed-load-freeze-chunks.js`
- `scripts/test-blank-screen-rootfix.js`
- `scripts/test-age-gate-entry-freeze.js`
- SW / load-cache suites actualizados a v7

---

## 4. Criterio de cerrado en prod

1. `GET /build.json` → `"build":"202611292015"`
2. `GET /` **sin** header `Clear-Site-Data`
3. `GET /sw.js` **con** `Clear-Site-Data: "cache"` y `RS_SW_VERSION = 7`
4. Perfil fresco: age-gate permanece hasta click
5. Chrome/Safari normal recurrente: feed abre sin wipe manual  
