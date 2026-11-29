# INCIDENTE — Congelamiento autenticado por recursión de aliases (P0)

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/auth-alias-recursion-freeze-f937`  
**Build:** `202611292345`  
**Cuenta de reproducción:** MasterSan (login real en producción)

---

## 1. Síntoma

| Camino | Resultado |
|--------|-----------|
| Anónimo / Incógnito | Feed + nav OK |
| Login autenticado (MasterSan) | Toast “Signed in” → UI pinta → **main thread muerto** ~4–8s después |
| Refresh con sesión | Congela de inmediato (aliases ya en `localStorage`) |
| Notifs / Messages / Profile edit / Nav | Clicks nunca llegan al handler |

No es overlay. No es un exception visible. `page.evaluate`, screenshots y clicks hacen timeout.

---

## 2. Reproducción (producción)

1. Abrir https://www.ruinexpose.com (Chrome normal, no Incógnito).
2. Login con cuenta registrada.
3. Esperar `GET /api/game-play?action=list_aliases` → 200 con aliases.
4. ~1–2s después: primer heartbeat no responde.
5. CDP `Debugger.pause` muestra el stack:

```
isPermanentlyDeletedAccount
  → resolveCurrentUsername
    → seedKnownUsernameAliases
      → isPermanentlyDeletedAccount
        → resolveCurrentUsername …
```

Sembrar `localStorage.rs_username_aliases` con cualquier mapa no vacío en un tab anónimo también congela al recargar. Vaciar esa clave recupera la página.

---

## 3. Causa raíz

Ciclo infinito síncrono:

1. `isPermanentlyDeletedAccount(name)` llamaba `resolveCurrentUsername(name)`.
2. `resolveCurrentUsername` llamaba `seedKnownUsernameAliases()` en **cada** resolve.
3. `seedKnownUsernameAliases` iteraba el mapa local y llamaba `isPermanentlyDeletedAccount(k/cur)`.
4. Con `rs_username_aliases` vacío el `forEach` no corre → guests OK.
5. Tras login, `refreshUsernameAliasMap` / `list_aliases` llena el mapa → el ciclo arranca y **nunca termina**.
6. Los `try/catch` tragan el `RangeError: Maximum call stack size exceeded` → consola limpia, UI “congelada”.

Por eso Incógnito / anónimos funcionaban: no disparan `list_aliases` con mapa persistido, o no entran al cleanup con claves.

---

## 4. Fix

| Cambio | Detalle |
|--------|---------|
| `isPermanentlyDeletedUsernameRaw` / `AuthIdRaw` | Checks estáticos sin alias resolve |
| `isPermanentlyDeletedAccount` | Lookup directo de mapa local; **no** llama `resolveCurrentUsername` |
| `seedKnownUsernameAliases` | Usa raw checks + guard `__rsAliasSeedBusy` |
| `resolveCurrentUsername` | Seed **una vez** por página (`__rsAliasSeedOnce`) |
| Build | `202611292345` |
| Test | `scripts/test-alias-recursion-freeze.js` |

**No tocado:** pagos, RLS, logout global, borrado de datos, diseño.

---

## 5. Pruebas

| Test | Resultado |
|------|-----------|
| `test-alias-recursion-freeze.js` | PASS (static + browser stress con mapa envenenado, 3ms) |
| `test-js-syntax.js` | PASS |
| `test-post-login-app-freeze.js` | PASS (static) |
| `test-authenticated-vs-guest-freeze.js` | PASS (static) |
| `test-p0-outage-remaining.js` | PASS |
| `test-auth-nav-freeze.js` | PASS |
| Login real MasterSan en prod (build 2330) | Freeze confirmado; stack = alias recursion |
| Login real MasterSan en build fijo local 2345 | PASS — 19 aliases; responsive 18s+; Feed/Explore/GoonTok/Profile/Notifs/Messages/Wallet/Edit Profile |
| Reload autenticado (build fijo) | PASS — session + 19 aliases; nav OK |

---

## 6. Criterio de cerrado en producción

1. `GET /build.json` → `"build":"202611292345"`
2. Login MasterSan: nav / notifs / messages / edit profile responden tras `list_aliases`
3. Refresh autenticado sigue usable
4. Guest / Incógnito sin regresión
5. Sembrar `rs_username_aliases` ya no congela el boot

**Estado:** fix en PR #204. Producción sigue en `202611292345` pendiente de merge/deploy.
