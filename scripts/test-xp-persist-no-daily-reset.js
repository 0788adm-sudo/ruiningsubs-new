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

ok(/function applyXpFromServer/.test(app), 'client applies the server XP total');
ok(/applyXpFromServer\(j\.xp,\{allowDecrease:true\}\)/.test(app), 'status applies a lower server XP after a spend or repair');
ok(/setUserXp\(remote\)/.test(app), 'profile load trusts the saved server XP');
ok(!/local>remote/.test(app), 'profile load does not push a higher local XP back to the server');
ok(/if\(__rsGames2Cache&&__rsGames2Cache\.xp!=null\) xp=Math\.max\(0, Number\(__rsGames2Cache\.xp\)\|\|0\)/.test(app), 'profile card shows the server XP total');
ok(/st&&st\.xp!=null\?Math\.max\(0, Number\(st\.xp\)\|\|0\)/.test(app), 'games header shows the server XP total');
ok(/toLowerCase\(\)!==want/.test(app), 'local XP lookup is case-insensitive');
ok(/XP total/.test(app) && /does not reset at midnight/.test(app), 'UI says total XP does not reset');
ok(/Streak day /.test(app) && /days logged in/.test(app), 'day counter names streak day and total days');
ok(/Last 7 days/.test(app) && /weekday:'short'/.test(app), 'week strip labels weekdays');

var wiped = gx.wipedXpRestoreAmount({
  profileXp: 70,
  boardBal: 70,
  durableBal: 70,
  clientXp: 5778,
  clientDays: 20,
  spends: 0
});
ok(wiped.wiped && wiped.balance === 5778, 'multi-day history restores client XP minus spends, without adding the leftover window');

var spent = gx.wipedXpRestoreAmount({
  profileXp: 40,
  boardBal: 40,
  durableBal: 40,
  clientXp: 1000,
  clientDays: 8,
  spends: 200
});
ok(spent.wiped && spent.balance === 800, 'restore subtracts a known verified-badge spend');

var pinSpend = gx.wipedXpRestoreAmount({
  profileXp: 11,
  boardBal: 11,
  durableBal: 11,
  clientXp: 8560,
  clientDays: 54,
  spends: 700,
  hasRedeem: true
});
ok(!pinSpend.wiped && pinSpend.balance === 11, 'a PIN spend that leaves 11 XP is not treated as a wipe');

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
