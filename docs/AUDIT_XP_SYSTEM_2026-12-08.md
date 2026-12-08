# Auditoría XP — 2026-12-08 (America/Bogota)

## Arquitectura encontrada (sin reconstruir)

Sistema dual ya existente:

1. **Legacy client** (`grantXp` / `rs_xp` / `rs_xp_ledger` en localStorage + upsert `profiles.xp`)
2. **Games 2.0 server** (`api/game-xp.js` + boards CF `__GAME_XP_*__` + sync a `profiles.xp`)

El hub de Games ya tenía tareas diarias, canjes PIN/PRINT, historial y admin de solicitudes.

## Problemas identificados

| Área | Hallazgo |
|------|----------|
| Reclamación diaria | `claimDailyReward()` era solo cliente; botón desconectado del hub; dedupe en localStorage; día local (no 24h server) |
| Persistencia | Saldo OK vía `profiles.xp` + ledger, pero claim diario no quedaba en ledger server |
| Recompensas | PIN/PRINT existían; faltaba insignia verificada 300 XP; PIN dependía de approve manual |
| Verificado | Solo lista hardcodeada `VERIFIED_USERS` |
| Admin | Solo listado approve/reject; sin UI de costes / XP diario / ledger / duplicados |
| Anti-duplicado claim | Vulnerable a multi-dispositivo / clear storage |

## Correcciones aplicadas

- `claim_daily` server-authoritative · cooldown 24h · event_id estable · lock concurrente
- UI **DAILY XP CLAIM** con countdown
- Recompensa **VERIFIED BADGE (300 XP)** one-time · auto-activa · persiste en board + flag local/`profiles`
- PIN auto-activa al canjear; PRINT sigue en review admin (difusión pública + retirada)
- Historial con fechas + saldo actual
- Admin: config daily XP / costes, ledger, duplicados, suspicious
- Migración opcional `20261208_xp_daily_claim_verified_badge.sql`
- **Follow-up audit:** `tickDailyRetention` ya no auto-otorga `daily_login` XP (evita doble grant con `claim_daily`; el streak se mantiene)

## Pruebas

- `node scripts/test-xp-system-audit-fix.js`
- `node scripts/test-games2-xp-daily-rewards.js`
- `node scripts/test-xp-balance-unify.js`
- `node scripts/test-js-syntax.js`
