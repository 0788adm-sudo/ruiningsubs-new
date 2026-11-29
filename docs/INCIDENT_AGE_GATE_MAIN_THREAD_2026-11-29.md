# INCIDENTE — Age gate congela Chrome / iPhone blanco (post-#194)

**Fecha:** 2026-11-29 (America/Bogota)  
**Branch:** `cursor/age-gate-entry-freeze-df78`  
**Evidencia:** Chrome desktop «La página no responde» con el botón «I am 18 or older» visible; Chrome iOS pantalla blanca.

---

## 1. Causa raíz (no es solo el Service Worker)

#194 corrigió pestañas atrapadas en documentos vacíos del SW. **No** eliminó el freeze del age-gate.

### Causa — script monolítico síncrono (~1.7MB) tras el age-gate

1. El HTML pintaba `#age-gate` pronto (CSS crítico + markup).
2. A continuación el navegador parseaba/compilaba **~1.7MB de JS inline** en un solo `<script>`.
3. Durante ese parseo el hilo principal no procesa clics → Chrome muestra «La página no responde».
4. El `onclick` llamaba `enterSite()` → `boot()` en esa misma unidad de compilación: incluso tras el parseo, el primer clic podía arrancar trabajo pesado en el stack del evento.

| Escenario | Síntoma |
|-----------|---------|
| Chrome normal (1ª visita) | Age-gate visible + diálogo «página no responde» |
| Chrome iOS | Blanco / progress stuck (CPU/red + mismo parseo) |
| Incógnito | A veces «mejor» por cold cache / timing, no por lógica distinta |

### Por qué #194 no bastaba

El recovery del SW solo ayuda cuando el documento llega vacío. Aquí el HTML **sí llega** y el age-gate **sí se pinta**; el bloqueo es de **main-thread JS**.

---

## 2. Fix permanente

| Pieza | Cambio |
|-------|--------|
| `index.html` | Slim HTML (~430KB). Entry **ligero**: solo CSS + `localStorage` + agenda `__rsStartApp`. Sin `boot()` en el click. |
| `app.<build>.js` / `app.js` | Bundle async con `boot` diferido vía `setTimeout(0)`. |
| Head | Visitantes recurrentes: CSS `#age-gate{display:none}` antes del body. |
| `vercel.json` | Headers para `/app.js` (no-store) y `/app.:build.js` (immutable). |
| `build.json` | `202611291900` |

**No tocado:** pagos, monedas, publicaciones, auth architecture, feed business logic.

---

## 3. Pruebas

| Test | Resultado |
|------|-----------|
| `scripts/test-age-gate-entry-freeze.js` | Click age-gate &lt; 1.5s; return visit; blank SW; private; nav |
| SW / blank / load-cache suites | Actualizados para servir `app.*.js` |
| Safari / WebKit en esta VM | **No disponible — no verificado aquí** |

---

## 4. Criterio de cerrado en prod

1. `GET /build.json` → `202611291900`
2. HTML sin `function enterSite(){` / `function boot(){` inline
3. Network: `app.202611291900.js` async
4. Chrome 1ª visita: clic «I am 18» responde al instante (sin diálogo unresponsive)
5. Chrome recurrente / iPhone: no blanco eterno; sesión conservada
