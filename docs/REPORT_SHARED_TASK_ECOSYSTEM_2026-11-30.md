# Informe — Ecosistema compartido de tareas (Roulette · Dice · Triki)

Fecha: 2026-11-30 (America/Bogota) · Build `202611302015`

## Resumen

Se unificó Roulette, Exposure Dice y Triki bajo un mismo motor de pérdida/recompensa: pool compartido, verificación consistente, skip opcional, auto-publicación a Confessions, y bancos ampliados de movimiento / ropa / confesión / preguntas.

## Cambios principales

- Pool compartido de derrota ampliado (comment-3, confess, humiliating question, 7 movement, 6 clothing, defeat_*).
- `skipGameTask` + `skip_pending_task` (API) — skip no otorga recompensa.
- `publishTextAsConfession` — respuestas de confesión/pregunta se publican automáticamente en Wall → Confessions.
- Historial reciente de preguntas por usuario (`rs_hum_q_hist_*`, `rs_confess_q_hist_*`).
- Ruleta redirigida con `loss_task` / `forceId` hacia el pool compartido.
- Dice Wear/Pose diversificados en cliente **y** `api/game-play.js`.
- UI consistente: skip, categorías, CTAs, Open en Dice, redibujo del hub tras pull remoto.

## Pruebas

- Estáticas: `test-shared-task-ecosystem.js`, `test-shared-loss-tasks-confess-humiliate.js`, `test-comment-3-random-posts-loss.js`, `test-game-tasks-unify.js`, `test-js-syntax.js`
- Manual (cuenta 0788adm@gmail.com / local + producción): login, Triki loss → movement skip, humiliating answer → Confessions, hub cross-game, rueda diversificada. Roulette/Dice spins no re-probados por falta de free plays (sin compras).

## Alcance no tocado

Coins wallet, pagos PayPal/Throne, password/datos de la cuenta de prueba, compras.
