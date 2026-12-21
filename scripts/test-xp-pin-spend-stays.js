#!/usr/bin/env node
'use strict';
/**
 * A PIN spend must stay spent.
 * The 2026-12-21 incident: redeem left 11 XP, wipe-restore wrote 7871,
 * bootstrap credited +7860, and the same account pinned again.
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

ok(/function repairPhantomXpIfNeeded/.test(api), 'status repairs XP minted after a redeem');
ok(/function profileTopUpAllowed/.test(api), 'profile top-up is gated');
ok(/debit uses|before = balanceFromLedger/.test(api) || /var before = balanceFromLedger\(events\);\n  if \(before < amount\)/.test(api), 'redeem debit uses the ledger balance');
ok(api.indexOf('if (profileBefore > before) before = profileBefore') < 0, 'redeem no longer spends a higher profile total');
ok(/syncProfileXpRows\(user, after\)/.test(api), 'redeem writes the post-spend total to every profile row');
ok(!/local>remote/.test(app), 'client does not restore pre-spend XP onto the profile');

var incident = gx.wipedXpRestoreAmount({
  profileXp: 11,
  durableBal: 11,
  clientXp: 8560,
  clientDays: 54,
  spends: 700,
  hasRedeem: true
});
ok(!incident.wiped && incident.balance === 11, 'incident balances stay at 11 XP after the PIN');

var rollbackEvents = [
  { event_id: 'daily:1', action: 'daily_like_5', amount: 511, at: 1 },
  { event_id: 'redeem_debit:pin1', action: 'redeem_pin', amount: -500, balance_before: 511, at: 2 },
  { event_id: 'profile_sync:mastersan:7871', action: 'bootstrap_profile_xp', amount: 7860, at: 3, meta: { profile_xp: 7871, ledger_before: 11 } }
];
ok(!gx.profileTopUpAllowed(7871, 11, rollbackEvents.slice(0, 2)), 'pre-spend profile total cannot top the ledger back up');
ok(gx.profileTopUpAllowed(516, 511, [{ event_id: 'profile_sync:u:511', action: 'bootstrap_profile_xp', amount: 5, at: 1 }]), 'a small later legacy grant can still sync');
ok(!gx.profileTopUpAllowed(1200, 520, [
  { event_id: 'profile_sync:u:520', action: 'bootstrap_profile_xp', amount: 400, at: 1 }
]), 'a second large profile jump is not minted after the first unify');

var plan = gx.phantomXpRepairPlan([
  { event_id: 'boot0', action: 'bootstrap_profile_xp', amount: 496, at: 1 },
  { event_id: 'earn', action: 'daily_roulette_complete', amount: 15, at: 2 },
  { event_id: 'pin1', action: 'redeem_pin', amount: -500, balance_before: 511, at: 3 },
  { event_id: 'bad1', action: 'bootstrap_profile_xp', amount: 7860, at: 4 },
  { event_id: 'pin2', action: 'redeem_pin', amount: -500, balance_before: 7871, at: 5 },
  { event_id: 'bad2', action: 'bootstrap_profile_xp', amount: 510, at: 6 },
  { event_id: 'claim', action: 'daily_claim', amount: 10, at: 7 },
  { event_id: 'pin3', action: 'redeem_pin', amount: -500, balance_before: 7914, at: 8 }
]);
ok(plan.reverse.length === 2, 'both post-redeem bootstrap grants are reversed');
ok(plan.refund.length === 2, 'PIN spends that only worked with minted XP are refunded on the ledger');
ok(plan.balance === 21, 'repaired balance keeps the first PIN spend and the later daily claim');

if (fails) {
  console.error('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nXP PIN spend checks passed');
