# Informe — Games 2.0 · XP, Daily Tasks, Rewards & Anti-Exploit

Fecha: 2026-12-01 (America/Bogota)

## Resumen

Se implementó Games 2.0 sobre la infraestructura existente (CF boards + Vercel `/api` + `grantXp` legacy). XP de tareas diarias y canjes es **server-authoritative** vía `api/game-xp.js`. Se eliminaron desafíos activos que exigían foto/screenshot/aprobación manual. Se conservaron Dice, Roulette, Tic Tac Toe, Coins, pins de juegos y Extend.

## Tablas creadas / modificadas

**Nueva migración opcional** `migrations/20261201_games2_xp_daily_rewards.sql`:

- `game_xp_ledger` — historial de movimientos XP (idempotente por `event_id`)
- `game_daily_task_defs` — catálogo configurable de tareas diarias
- `game_daily_task_progress` — progreso diario por usuario (`day_key` America/Bogota)
- `game_xp_reward_defs` — PIN / PRINT IN PUBLIC
- `game_xp_reward_requests` — solicitudes admin
- `game_xp_notifications` — notificaciones Games
- `game_xp_suspicious` — intentos sospechosos

**Runtime primario (CF boards):**

- `__GAME_XP_LEDGER__`
- `__GAME_DAILY_PROGRESS__`
- `__GAME_XP_CONFIG__`
- `__GAME_XP_REWARD_REQS__`
- `__GAME_XP_NOTIFS__`
- `__GAME_XP_SUSPICIOUS__`
- `__PRINT_IN_PUBLIC__`
- Reutiliza `__PIN_BOARD__` / `__PIN_REWARDS__` para entrega de PIN

No se modificaron tablas `coin_*` ni flujos PayPal/Throne.

## Backend modificado / creado

| Archivo | Cambio |
|---------|--------|
| `api/game-xp.js` | **Nuevo** — status, report_activity, redeem, admin approve/reject, config, historial |
| `api/game-tasks.js` | Seed: tareas photo/video `active:false` |
| `vercel.json` | `api/game-xp.js` maxDuration 30 |
| `app.js` | Módulo Games 2.0, hub UI, hooks de actividad, admin REWARD REQUESTS, hide photo challenges |
| `index.html` | CSS Games 2.0 + sección admin REWARD REQUESTS |

## Funcionalidades eliminadas / desactivadas

- Daily Challenges con evidencia PHOTO / SCREENSHOT / IMAGE (ocultos + ban en `RS_REMOVED_DAILY_IDS`)
- Defeat pool: `defeat_photo`, `defeat_video`, `defeat_response` fuera del pool de pérdida
- Catálogo game-tasks photo/video marcado `active:false` (server + client seed)
- Formularios de evidencia fotográfica de esos desafíos dejan de aparecer en la UI activa
- **No** se borraron media de publicaciones de usuarios ni storage de posts activos

## Tareas diarias implementadas

| ID | Descripción | XP |
|----|-------------|-----|
| `comment_3` | Comment on 3 different posts | 30 |
| `like_5` | Like 5 different posts | 20 |
| `repost_5` | Repost 5 different posts | 35 |
| `visit_3_profiles` | Visit 3 different profiles | 15 |
| `explore_3_sections` | Explore 3 sections | 15 |
| `dice_complete` | Complete Dice | 10 |
| `ttt_play` | Participate Tic Tac Toe | 15 |
| `roulette_complete` | Complete Roulette | 10 |
| `extend_1` | Successfully extend a post | 20 |
| `extend_3_bonus` | Extend 3 different posts | 40 |

Valores admin-configurables vía `admin_set_config` → board `__GAME_XP_CONFIG__`.

Validaciones anti-exploit: refs únicos/día, locks concurrentes, event_id idempotente, extend solo con `confirmed_expires_at`, juegos con ref server, XP del cliente ignorado/logueado como sospechoso, día por America/Bogota (no reloj del dispositivo).

## Recompensas implementadas

1. **500 XP — PIN** — descuenta 500 XP, crea solicitud PENDING; al APPROVE activa pin existente (`featured_until` + `__PIN_BOARD__`); sin Coins.
2. **3,000 XP — PRINT IN PUBLIC** — requiere ≥30 días de cuenta, ≥20 días activos, ≥5 extensiones, sin fraude; descuenta 3000 XP; al APPROVE destaca en Public (`__PRINT_IN_PUBLIC__` + pin/tag); sin Coins.
3. REJECT — motiva rechazo, **refund** XP una sola vez; double approve/reject bloqueados.

## Pruebas realizadas

Ejecutadas localmente (estáticas / unitarias):

- `node scripts/test-games2-xp-daily-rewards.js` — PASS (wiring, anti-exploit, eligibilidad, caps)
- `node scripts/test-js-syntax.js` — PASS
- `node scripts/test-shared-task-ecosystem.js` — PASS
- `node scripts/test-games-plays-tasks-system.js` — PASS
- `node scripts/test-pin-publication-reward.js` — PASS
- `node scripts/test-game-play-free-uses.js` — PASS
- `node scripts/test-fc-hot-games.js` — PASS
- `node -c api/game-xp.js` / `api/game-tasks.js` — PASS

### Matriz pedida (estado)

| # | Escenario | Cómo se verificó |
|---|-----------|------------------|
| 1–5 | Comment/Like/Repost/Profile/Explore | Hooks en `app.js` + lógica unique-ref en API/tests |
| 6–8 | Dice / Triki / Roulette complete | Hooks post-resultado server playId |
| 9 | Extend | Solo tras `extendOk()` + `confirmed_expires_at` |
| 10–11 | Reload / double claim | event_id diario idempotente |
| 12 | XP falsificado | body.xp logueado; amount server-only |
| 13–14 | PIN sin/con XP | `insufficient_xp` / debit path |
| 15–18 | PRINT requisitos | `missingPrintRequirements` unit tests |
| 19–23 | Admin approve/reject/doble | guards `Already approved/rejected` + refund event_id |
| 24 | Concurrente | locks `in_progress` |

**No afirmado como E2E live contra boards de producción** en este entorno (sin credenciales admin/CF de escritura garantizadas). La lógica de idempotencia y validación está en código y cubierta por tests estáticos/unitarios.

## Errores encontrados y corregidos

1. Hub UI en `main` ya no usa tabs horizontales (stack) — parche adaptado.
2. Test `promo three games` esperaba `TIC-TAC-TOE` en el promo strip — sub actualizado.
3. Handlers `data-g2-redeem` y tab admin `xpreq` añadidos tras el primer intento de patch incompleto.

## Alcance no tocado

Coins wallet, PayPal/Throne, Street Print (`/api/print-submit`), auth, Wall/Feed core, pins ganados por juegos (`PIN A NEW PUBLICATION`).
