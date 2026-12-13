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
ok(/DAILY_CLAIM_MS/.test(api) && /24 \* 60 \* 60 \* 1000/.test(api), 'legacy day-ms constant retained');
ok(/bogota_midnight/.test(api) && /dayKeyBogota/.test(api), 'daily claim uses Bogota midnight');
ok(/dailyClaimEventId|daily_claim:/.test(api), 'stable daily claim event_id');
ok(/already_claimed/.test(api), 'duplicate claim rejected');
ok(/withLock\(lockC/.test(api) || /claim_daily\|/.test(api), 'claim concurrency lock');
ok(/daily_claim_xp/.test(api), 'admin-configurable daily claim XP');
ok(/recordLoginDay/.test(api) && /total_login_days/.test(api), 'server login-day tracker');
ok(/kind: 'verified_badge'/.test(api) && /xp_cost: 200/.test(api), 'verified badge reward 200 XP');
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
ok(/do not auto-grant daily_login XP|Daily XP is claimed explicitly via server claim_daily/.test(app), 'silent daily_login XP disabled');
ok(!/st\.lastDay===today\)\{\s*grantXp\('daily_login'/.test(app), 'no daily_login grant on same-day tick');
ok(/applyServerLoginToStreak/.test(app) && /America\/Bogota/.test(app), 'client syncs Bogota login streak');
ok(app.indexOf('verified_badge') >= 0 && app.indexOf('200 XP — VERIFIED') >= 0, 'verified badge in rewards catalog UI');
ok(app.indexOf('next reward @') < 0, 'no next reward @ streak day promise in UI');
ok(/nextXpRewardInfo/.test(app), 'profile shows next XP reward progress');
ok(app.indexOf('markXpVerified') >= 0 && app.indexOf('rs_xp_verified') >= 0, 'verified persistence local map');
ok(app.indexOf('isXpVerifiedUser') >= 0 && /function isVerifiedUser\(name\)\{[\s\S]*isXpVerifiedUser/.test(app), 'isVerifiedUser includes XP badge');
ok(app.indexOf("__rsXpRedeemBusy") >= 0, 'redeem busy guard');
ok(/isBadge[\s\S]*pickEligiblePostForReward/.test(app) || app.indexOf("isBadge=rewardId==='verified_badge'") >= 0, 'verified redeem skips post pick');
ok(app.indexOf('XP HISTORY') >= 0 && app.indexOf('Current balance:') >= 0, 'history shows balance');
ok(app.indexOf('saveAdminXpConfig') >= 0 && app.indexOf('renderAdminXpLedger') >= 0, 'admin XP config + ledger UI');
ok(html.indexOf('admin-xp-daily-claim') >= 0 && html.indexOf('admin-xp-ledger') >= 0, 'admin HTML controls');
ok(html.indexOf('admin-xp-cost-verified') >= 0, 'admin verified cost field');

// —— Pure logic: Bogota calendar-day claim windows ——
function dayKeyBogota(ts) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date(ts || Date.now()));
}
function shiftBogotaDayKey(dayKey, deltaDays) {
  var parts = String(dayKey || '').split('-').map(Number);
  var utc = Date.UTC(parts[0], parts[1] - 1, parts[2], 17, 0, 0);
  return dayKeyBogota(utc + (Number(deltaDays) || 0) * 86400000);
}
function todayDailyClaimEvent(events, now) {
  var today = dayKeyBogota(now);
  var last = null;
  (events || []).forEach(function (e) {
    if (!e) return;
    var a = String(e.action || '');
    if (a !== 'daily_claim' && a !== 'daily_reward') return;
    if (String(e.status || 'applied') !== 'applied') return;
    var dk = String(e.day_key || dayKeyBogota(e.at));
    if (dk !== today) return;
    if (!last || Number(e.at || 0) >= Number(last.at || 0)) last = e;
  });
  return last;
}
function dailyClaimStatusFromEvents(events, now) {
  now = Number(now) || Date.now();
  var todayClaim = todayDailyClaimEvent(events, now);
  if (!todayClaim) return { can_claim: true, next_claim_in_ms: 0 };
  return { can_claim: false, next_claim_in_ms: 1, claimed_at: todayClaim.at };
}
function dailyClaimEventId(user, dayKey) {
  return 'daily_claim:' + user + ':' + String(dayKey || dayKeyBogota());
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

var t0 = Date.parse('2026-06-15T18:00:00Z');
var today = dayKeyBogota(t0);
var firstId = dailyClaimEventId('alice', today);
ok(firstId === 'daily_claim:alice:' + today, 'first claim event id stable by day');
var st0 = dailyClaimStatusFromEvents([], t0);
ok(st0.can_claim, 'can claim with empty ledger');
var afterFirst = [{ event_id: firstId, action: 'daily_claim', amount: 10, status: 'applied', at: t0, day_key: today }];
var st1 = dailyClaimStatusFromEvents(afterFirst, t0 + 1000);
ok(!st1.can_claim, 'cannot reclaim same Bogota day');
var nextDay = shiftBogotaDayKey(today, 1);
var tNext = Date.parse(nextDay + 'T17:00:00Z');
var st2 = dailyClaimStatusFromEvents(afterFirst, tNext);
ok(st2.can_claim, 'can claim on next Bogota calendar day');
var secondId = dailyClaimEventId('alice', nextDay);
ok(secondId === 'daily_claim:alice:' + nextDay, 'second day event id');
ok(firstId !== secondId, 'claim days use distinct event ids');
// Concurrent duplicate: same event_id → ledger dedupe
var dupLed = afterFirst.concat([{ event_id: firstId, action: 'daily_claim', amount: 10, status: 'applied', at: t0, day_key: today }]);
ok(balanceFromLedger(dupLed) === 10, 'duplicate claim event_id does not double XP');

// Redeem math
ok(balanceFromLedger([
  { event_id: 'g1', amount: 200, status: 'applied' },
  { event_id: 'redeem_debit:verified_badge:alice', amount: -200, status: 'applied' }
]) === 0, 'verified badge spends 200');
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
