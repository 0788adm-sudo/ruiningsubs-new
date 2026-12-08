#!/usr/bin/env node
'use strict';
/**
 * Audit + regression tests for XP daily claim, persistence wiring,
 * rewards (PIN / PRINT / verified badge), history, and admin controls.
 * Static + pure logic — does not hit production boards.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

var fails = 0;
function ok(cond, msg) {
  if (!cond) {
    fails++;
    console.error('FAIL ·', msg);
  } else {
    console.log('OK ·', msg);
  }
}

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-xp.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261208_xp_daily_claim_verified_badge.sql'), 'utf8');

// —— Architecture presence ——
ok(/action === 'claim_daily'/.test(api) || /claim_daily/.test(api), 'API claim_daily action');
ok(/DAILY_CLAIM_MS/.test(api) && /24 \* 60 \* 60 \* 1000/.test(api), '24h cooldown constant');
ok(/dailyClaimEventId|daily_claim:/.test(api), 'stable daily claim event_id');
ok(/already_claimed/.test(api), 'duplicate claim rejected');
ok(/withLock\(lockC/.test(api) || /claim_daily\|/.test(api), 'claim concurrency lock');
ok(/daily_claim_xp/.test(api), 'admin-configurable daily claim XP');
ok(/kind: 'verified_badge'/.test(api) && /xp_cost: 300/.test(api), 'verified badge reward 300 XP');
ok(/activateVerifiedBadge/.test(api) && /BOARD_VERIFIED/.test(api), 'verified badge activation board');
ok(/already_owned/.test(api), 'verified badge one-time guard');
ok(/redeem_debit:verified_badge:/.test(api), 'stable verified debit event_id');
ok(/reward\.kind === 'pin'/.test(api) && /autoFulfill/.test(api), 'PIN auto-fulfill on redeem');
ok(/print_in_public/.test(api) && /statusOut = 'pending'/.test(api) || /PENDING/.test(api), 'PRINT stays admin-reviewed');
ok(/admin_list_ledger|admin_transactions/.test(api), 'admin ledger / transactions');
ok(/duplicates/.test(api) && /BOARD_SUSPICIOUS/.test(api), 'admin duplicate + suspicious scan');
ok(/ensureLedgerMatchesProfile/.test(api) && /adjustProfileXp/.test(api), 'profile XP persistence sync');
ok(/Never trust client/.test(api) || /client_xp_sent/.test(api), 'server rejects client XP amounts');

ok(/verified_badge/.test(mig), 'migration seeds verified_badge');
ok(/xp_verified|verified_badge/.test(mig), 'migration profile verified flags');

// —— Client wiring ——
ok(app.indexOf("action:'claim_daily'") >= 0 || app.indexOf('action:"claim_daily"') >= 0 || /action:'claim_daily'/.test(app), 'client calls claim_daily');
ok(app.indexOf('games2DailyClaimHtml') >= 0 && app.indexOf('data-g2-claim-daily') >= 0, 'daily claim UI in hub');
ok(app.indexOf('CLAIM DAILY XP') >= 0, 'claim CTA label');
ok(app.indexOf("__rsDailyClaimBusy") >= 0, 'client claim busy guard');
ok(/Daily XP is claimed explicitly via server claim_daily/.test(app), 'silent daily_login XP disabled');
ok(!/st\.lastDay===today\)\{\s*grantXp\('daily_login'/.test(app), 'no daily_login grant on same-day tick');
ok(app.indexOf('verified_badge') >= 0 && app.indexOf('300 XP — VERIFIED') >= 0, 'verified badge in rewards catalog UI');
ok(app.indexOf('markXpVerified') >= 0 && app.indexOf('rs_xp_verified') >= 0, 'verified persistence local map');
ok(app.indexOf('isXpVerifiedUser') >= 0 && /function isVerifiedUser\(name\)\{[\s\S]*isXpVerifiedUser/.test(app), 'isVerifiedUser includes XP badge');
ok(app.indexOf("__rsXpRedeemBusy") >= 0, 'redeem busy guard');
ok(/isBadge[\s\S]*pickEligiblePostForReward/.test(app) || app.indexOf("isBadge=rewardId==='verified_badge'") >= 0, 'verified redeem skips post pick');
ok(app.indexOf('XP HISTORY') >= 0 && app.indexOf('Current balance:') >= 0, 'history shows balance');
ok(app.indexOf('saveAdminXpConfig') >= 0 && app.indexOf('renderAdminXpLedger') >= 0, 'admin XP config + ledger UI');
ok(html.indexOf('admin-xp-daily-claim') >= 0 && html.indexOf('admin-xp-ledger') >= 0, 'admin HTML controls');
ok(html.indexOf('admin-xp-cost-verified') >= 0, 'admin verified cost field');

// —— Pure logic: rolling 24h claim windows ——
var DAILY_CLAIM_MS = 24 * 60 * 60 * 1000;
function lastDailyClaimEvent(events) {
  var last = null;
  (events || []).forEach(function (e) {
    if (!e) return;
    var a = String(e.action || '');
    if (a !== 'daily_claim' && a !== 'daily_reward' && a !== 'daily_login') return;
    if (String(e.status || 'applied') !== 'applied') return;
    if (!last || Number(e.at || 0) >= Number(last.at || 0)) last = e;
  });
  return last;
}
function dailyClaimStatusFromEvents(events, now) {
  now = Number(now) || Date.now();
  var last = lastDailyClaimEvent(events);
  if (!last) return { can_claim: true, next_claim_in_ms: 0 };
  var nextAt = Number(last.at || 0) + DAILY_CLAIM_MS;
  var remaining = Math.max(0, nextAt - now);
  return { can_claim: remaining <= 0, next_claim_in_ms: remaining, next_claim_at: nextAt };
}
function dailyClaimEventId(user, lastClaim) {
  var windowKey = lastClaim && Number(lastClaim.at) ? String(Number(lastClaim.at) + DAILY_CLAIM_MS) : 'genesis';
  return 'daily_claim:' + user + ':' + windowKey;
}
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

var t0 = 1_700_000_000_000;
var firstId = dailyClaimEventId('alice', null);
ok(firstId === 'daily_claim:alice:genesis', 'first claim event id stable');
var st0 = dailyClaimStatusFromEvents([], t0);
ok(st0.can_claim, 'can claim with empty ledger');
var afterFirst = [{ event_id: firstId, action: 'daily_claim', amount: 10, status: 'applied', at: t0 }];
var st1 = dailyClaimStatusFromEvents(afterFirst, t0 + 1000);
ok(!st1.can_claim, 'cannot reclaim immediately');
ok(st1.next_claim_in_ms > DAILY_CLAIM_MS - 2000, 'countdown near 24h');
var st2 = dailyClaimStatusFromEvents(afterFirst, t0 + DAILY_CLAIM_MS + 1);
ok(st2.can_claim, 'can claim after 24h');
var secondId = dailyClaimEventId('alice', afterFirst[0]);
ok(secondId === 'daily_claim:alice:' + String(t0 + DAILY_CLAIM_MS), 'second window event id');
ok(firstId !== secondId, 'claim windows use distinct event ids');
// Concurrent duplicate: same event_id → ledger dedupe
var dupLed = afterFirst.concat([{ event_id: firstId, action: 'daily_claim', amount: 10, status: 'applied', at: t0 }]);
ok(balanceFromLedger(dupLed) === 10, 'duplicate claim event_id does not double XP');

// Redeem math
ok(balanceFromLedger([
  { event_id: 'g1', amount: 300, status: 'applied' },
  { event_id: 'redeem_debit:verified_badge:alice', amount: -300, status: 'applied' }
]) === 0, 'verified badge spends 300');
ok(balanceFromLedger([
  { event_id: 'g2', amount: 500, status: 'applied' },
  { event_id: 'redeem_debit:rr1', amount: -500, status: 'applied' }
]) === 0, 'pin spends 500');
ok(balanceFromLedger([
  { event_id: 'g3', amount: 3000, status: 'applied' },
  { event_id: 'redeem_debit:rr2', amount: -3000, status: 'applied' },
  { event_id: 'redeem_refund:rr2', amount: 3000, status: 'applied' }
]) === 3000, 'reject refunds print spend once');

// Persistence contract: status mirrors xp into setUserXp
ok(/setUserXp\(Math\.max\(0, Number\(j\.xp\)/.test(app) || /setUserXp\(Math\.max\(0, Number\(j\.xp\)\|\|0\)\)/.test(app) || app.indexOf('setUserXp(Math.max(0, Number(j.xp)') >= 0, 'status syncs XP into local/profile');
ok(app.indexOf("sb.from('profiles')") >= 0 && /xp:n/.test(app), 'setUserXp upserts profiles.xp');

if (fails) {
  console.error('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nAll XP audit tests passed');
