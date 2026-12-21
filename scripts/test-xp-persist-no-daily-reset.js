#!/usr/bin/env node
'use strict';
/**
 * Lifetime XP must survive the next Bogotá day.
 * The shared CF ledger only keeps ~120 site-wide rows, so a later status/task
 * response must not rewrite profiles.xp down to that short window.
 */
var fs = require('fs');
var path = require('path');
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
var gx = require(path.join(root, 'api/game-xp.js'));

ok(/function userXpBoard/.test(api) && /__GAME_XP_U__/.test(api), 'per-user XP ledger board');
ok(/function fetchLedgerRows/.test(api), 'ledger reads per-user board plus shared board');
ok(/function resolveUserXp/.test(api), 'status resolves lifetime XP');
ok(/function restoreWipedXpIfNeeded/.test(api), 'wiped balances are restored from client XP history');
ok(/report_activity[\s\S]{0,1800}resolveUserXp/.test(api) || /var resolvedAct = await resolveUserXp/.test(api), 'daily task grants return lifetime balance');
ok(/userXpBoard\(ev\.username\)/.test(api), 'ledger writes land on the per-user board');

ok(/function applyXpFromServer/.test(app), 'client has non-shrinking XP apply');
ok(/allowDecrease:true/.test(app), 'only redeem may lower XP');
ok(!/setUserXp\(Math\.max\(0, Number\(j\.xp\)\|\|0\)\)/.test(app), 'status no longer blindly overwrites XP');
ok(/Math\.max\(xp, Math\.max\(0, Number\(__rsGames2Cache\.xp\)/.test(app), 'profile card keeps the higher saved XP');
ok(/Math\.max\(Number\(fallbackXp\)\|\|0, st&&st\.xp!=null\?Number\(st\.xp\)\|\|0:0\)/.test(app), 'games header keeps the higher saved XP');
ok(/toLowerCase\(\)!==want/.test(app), 'local XP lookup is case-insensitive');
ok(/XP total/.test(app) && /does not reset at midnight/.test(app), 'UI says total XP does not reset');
ok(/Streak day /.test(app) && /days logged in/.test(app), 'day counter names streak day and total days');
ok(/Last 7 days/.test(app) && /weekday:'short'/.test(app), 'week strip labels weekdays');

var wiped = gx.wipedXpRestoreAmount({
  profileXp: 70,
  boardBal: 70,
  clientXp: 5778,
  clientDays: 20,
  spends: 0
});
ok(wiped.wiped && wiped.balance === 5848, 'multi-day history restores client XP plus the XP still on the server window');

var spent = gx.wipedXpRestoreAmount({
  profileXp: 40,
  boardBal: 40,
  clientXp: 1000,
  clientDays: 8,
  spends: 200
});
ok(spent.wiped && spent.balance === 840, 'restore subtracts a known verified-badge spend');

var intact = gx.wipedXpRestoreAmount({
  profileXp: 1461,
  boardBal: 70,
  clientXp: 1200,
  clientDays: 12,
  spends: 0
});
ok(!intact.wiped && intact.balance === 1461, 'intact lifetime profile is left unchanged');

var fresh = gx.wipedXpRestoreAmount({
  profileXp: 15,
  boardBal: 15,
  clientXp: 15,
  clientDays: 1,
  spends: 0
});
ok(!fresh.wiped, 'a first-day account is not treated as wiped');

ok(gx.userXpBoard('Alice') === '__GAME_XP_U__alice', 'per-user board key is normalized');

if (fails) {
  console.error('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nXP persistence tests passed');
