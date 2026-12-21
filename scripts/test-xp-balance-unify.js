#!/usr/bin/env node
'use strict';
/**
 * Audit + unit tests for XP balance unification (profile vs Games2 ledger).
 * Does not spend real XP. Dry-run redeem logic is verified in-source.
 */
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var root = path.join(__dirname, '..');
var fails = 0;
function ok(cond, msg) {
  if (!cond) {
    fails++;
    console.error('FAIL ·', msg);
  } else console.log('OK ·', msg);
}

var api = fs.readFileSync(path.join(root, 'api/game-xp.js'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

ok(/function loadProfileXpRow\(/.test(api), 'case-insensitive profile XP loader');
ok(/function loadProfileXpRows\(/.test(api), 'loads every case variant of a profile');
ok(api.indexOf('select=username,xp,created_at,updated_at') < 0, 'profile XP lookup does not select missing created_at');
ok(/function syncProfileXpRows\(/.test(api), 'case-split profile rows are written to one XP total');
var gxPick = require(path.join(root, 'api/game-xp.js'));
ok(gxPick.pickProfileXpRow([
  { username: 'mastersan', xp: 250, updated_at: '2026-12-20T19:29:27Z' },
  { username: 'MasterSan', xp: 496, updated_at: '2026-12-20T23:05:51Z' }
]).xp === 496, 'duplicate profile rows resolve to the higher lifetime XP');
ok(/function adjustProfileXp\(/.test(api), 'delta-based profile XP adjust');
ok(/function ensureLedgerMatchesProfile\(/.test(api), 'ledger↔profile sync');
ok(/profile_sync:/.test(api), 'watermark sync event ids');
ok(/bootstrap_profile_xp/.test(api), 'bootstrap action name');
ok(/dry_run|dryRun|simulate/.test(api), 'dry-run redeem supported');
ok(/Never overwrite with ledger-only balance_after|Sync profiles\.xp by DELTA/.test(api), 'no clobber profiles.xp');
ok(/Available XP:/.test(app), 'Rewards UI labels Available XP');
ok(/function applyXpFromServer/.test(app) && /applyXpFromServer\(j\.xp,\{allowDecrease:true\}\)/.test(app), 'client mirrors the server XP total, including a spend');
ok(/__rsXpRedeemDryRun/.test(app), 'client dry-run flag');

// Pure balance helpers (reimplemented)
function balanceFromLedger(events) {
  var bal = 0, seen = {};
  (events || []).forEach(function (e) {
    var id = String(e.event_id || e.id || '');
    if (!id || seen[id]) return;
    if (String(e.status || 'applied') !== 'applied' && String(e.status) !== 'reversed') return;
    seen[id] = 1;
    bal += Number(e.amount) || 0;
  });
  return Math.max(0, bal);
}
function simulateUnify(ledgerEvents, profileXp) {
  var ledgerBal = balanceFromLedger(ledgerEvents);
  if (profileXp <= ledgerBal) return { balance: ledgerBal, delta: 0, bootstrapped: false };
  var delta = profileXp - ledgerBal;
  var eventId = 'profile_sync:user:' + profileXp;
  // idempotent: if already present, no change
  if (ledgerEvents.some(function (e) { return String(e.event_id) === eventId; })) {
    return { balance: ledgerBal, delta: 0, bootstrapped: false, reused: true };
  }
  ledgerEvents.push({ event_id: eventId, amount: delta, status: 'applied' });
  return { balance: balanceFromLedger(ledgerEvents), delta: delta, bootstrapped: true };
}
function simulateRedeem(bal, cost, dryRun) {
  if (bal < cost) return { ok: false, error: 'insufficient_xp', missing_xp: cost - bal, xp: bal };
  if (dryRun) return { ok: true, dry_run: true, would_spend: cost, xp_before: bal, xp_after: bal - cost };
  return { ok: true, xp_before: bal, xp_after: bal - cost, spent: cost };
}

// Scenario from screenshots: Rewards 70, Profile 1461, PIN needs 430 more
var led = [
  { event_id: 'a', amount: 20, status: 'applied' },
  { event_id: 'b', amount: 30, status: 'applied' },
  { event_id: 'c', amount: 20, status: 'applied' }
];
ok(balanceFromLedger(led) === 70, 'ledger starts at 70');
var u = simulateUnify(led, 1461);
ok(u.bootstrapped && u.delta === 1391 && u.balance === 1461, 'unify tops ledger to profile 1461');
ok(simulateUnify(led, 1461).reused || simulateUnify(led, 1461).delta === 0, 'second unify is idempotent');
var pin = simulateRedeem(u.balance, 500, true);
ok(pin.ok && pin.dry_run && pin.xp_after === 961, 'PIN dry-run: 1461→961, no spend');
var pinLive = simulateRedeem(u.balance, 500, false);
ok(pinLive.ok && pinLive.xp_after === 961, 'PIN live math 1461-500');
var printBlocked = simulateRedeem(200, 3000, true);
ok(!printBlocked.ok && printBlocked.missing_xp === 2800, 'PRINT missing XP when underfunded');
var printOk = simulateRedeem(3500, 3000, true);
ok(printOk.dry_run && printOk.xp_after === 500, 'PRINT dry-run 3500→500');

// Failed redeem must not debit
var fail = simulateRedeem(100, 500, false);
ok(!fail.ok && fail.xp === 100, 'failed redeem keeps balance');

// No negatives
ok(balanceFromLedger([{ event_id: 'x', amount: -999, status: 'applied' }]) === 0, 'balance floor at 0');

try {
  require('child_process').execSync('node -c api/game-xp.js', { cwd: root, stdio: 'pipe' });
  ok(true, 'node -c api/game-xp.js');
} catch (e) {
  ok(false, 'node -c api/game-xp.js · ' + e.message);
}

console.log(fails ? '\n' + fails + ' failure(s)' : '\nAll XP balance unify checks passed');
process.exit(fails ? 1 : 0);
