#!/usr/bin/env node
'use strict';
/**
 * Login-day streak + Bogota daily claim + Print 20-day gate regressions.
 * Static + pure logic — does not hit production.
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
var api = fs.readFileSync(path.join(root, 'api/game-xp.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261213_xp_login_days.sql'), 'utf8');

ok(/BOARD_LOGIN/.test(api) && /__GAME_LOGIN_DAYS__/.test(api), 'login board constant');
ok(/function recordLoginDay/.test(api), 'recordLoginDay helper');
ok(/total_login_days/.test(api) && /last_login_date/.test(api), 'total + last login fields');
ok(/prevDayKeyBogota|shiftBogotaDayKey/.test(api), 'Bogota day arithmetic');
ok(/ping_login/.test(api), 'ping_login action');
ok(/bogota_midnight/.test(api), 'daily claim resets at bogota midnight');
ok(/daily_claim:' \+ user \+ ':' \+ String\(dayKey/.test(api) || /daily_claim:' \+ user \+ ':' \+ String\(dayKey \|\| dayKeyBogota\(\)\)/.test(api) || /daily_claim:' \+ user \+ ':'/.test(api), 'claim event id keyed by day');
ok(/mirrorLedgerToSupabase/.test(api) && /loadLedgerFromSupabase/.test(api), 'Supabase ledger mirror');
ok(/mirrorDailyProgressToSupabase/.test(api), 'daily progress mirror');
ok(/Login days:/.test(api) || /min_login_days/.test(api), 'print gate uses login days');
ok(/PRINT_MIN_LOGIN_DAYS/.test(api), 'print min login days constant');

ok(/login_days/.test(mig) && /total_login_days/.test(mig) && /last_login_date/.test(mig), 'migration adds login columns');
ok(/game_xp_ledger/.test(mig), 'migration ensures ledger table');

ok(/America\/Bogota/.test(app) && /rsDayKey/.test(app), 'client day key uses Bogota');
ok(/applyServerLoginToStreak/.test(app), 'client applies server login state');
ok(/ping_login/.test(app), 'client pings login on retention tick');
ok(/Streak day /.test(app) && /Print needs 20 consecutive days|Print needs 20-day streak/.test(app), 'UI shows streak + Print progress');
ok(/days logged in/.test(app) && /Streak day /.test(app), 'UI shows streak day and total login days');
ok(/resets at midnight America\/Bogota/.test(app), 'claim UI mentions Bogota midnight');
ok(/Balance synced from profile/.test(app), 'history explains profile-only balance');

// —— Pure Bogota day helpers (mirrors api/game-xp.js) ——
var TZ = 'America/Bogota';
function dayKeyBogota(ts) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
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
  if (!todayClaim) return { can_claim: true, day_key: dayKeyBogota(now) };
  return { can_claim: false, day_key: dayKeyBogota(now), claimed_at: todayClaim.at };
}
function dailyClaimEventId(user, dayKey) {
  return 'daily_claim:' + user + ':' + String(dayKey || dayKeyBogota());
}
function simulateLogin(state, today) {
  state = state || { login_days: 0, total_login_days: 0, best_login_days: 0, last_login_date: '', days: [] };
  if (state.last_login_date === today) return Object.assign({}, state, { incremented: false });
  var yest = shiftBogotaDayKey(today, -1);
  var streak = state.last_login_date === yest ? state.login_days + 1 : 1;
  var total = state.last_login_date ? state.total_login_days + 1 : Math.max(1, state.total_login_days);
  var days = (state.days || []).concat([today]);
  return {
    login_days: streak,
    total_login_days: total,
    best_login_days: Math.max(state.best_login_days || 0, streak),
    last_login_date: today,
    days: days,
    incremented: true
  };
}

var d0 = '2026-01-10';
var d1 = shiftBogotaDayKey(d0, 1);
var d2 = shiftBogotaDayKey(d0, 2);
ok(d1 === '2026-01-11', 'shift +1 day');
ok(shiftBogotaDayKey(d0, -1) === '2026-01-09', 'shift -1 day');

var s0 = simulateLogin(null, d0);
ok(s0.login_days === 1 && s0.total_login_days === 1 && s0.incremented, 'first login → day 1');
var sSame = simulateLogin(s0, d0);
ok(sSame.login_days === 1 && !sSame.incremented, 'same day does not double-count');
var s1 = simulateLogin(s0, d1);
ok(s1.login_days === 2 && s1.total_login_days === 2, 'consecutive day increments streak');
var sGap = simulateLogin(s1, shiftBogotaDayKey(d1, 3));
ok(sGap.login_days === 1 && sGap.total_login_days === 3, 'gap resets streak but keeps total');

// 20 unique days unlock path
var st = null;
var day = d0;
for (var i = 0; i < 20; i++) {
  st = simulateLogin(st, day);
  day = shiftBogotaDayKey(day, 1);
}
ok(st.total_login_days === 20 && st.login_days === 20, '20 consecutive logins → total 20');

var now = Date.parse('2026-06-15T18:00:00Z'); // afternoon Bogotá
var today = dayKeyBogota(now);
var eid = dailyClaimEventId('alice', today);
ok(eid === 'daily_claim:alice:' + today, 'claim event id uses Bogota day');
ok(dailyClaimStatusFromEvents([], now).can_claim, 'can claim with empty ledger');
ok(!dailyClaimStatusFromEvents([{
  event_id: eid, action: 'daily_claim', amount: 10, status: 'applied', at: now, day_key: today
}], now).can_claim, 'cannot reclaim same Bogota day');
var yestKey = shiftBogotaDayKey(today, -1);
var gx = require(path.join(root, 'api/game-xp.js'));
var back = gx.streakFromDayKeys(['2026-12-11', '2026-12-12'], '2026-12-13');
ok(back.streak === 3 && back.total === 3, 'activity days plus today continue the streak');
var gap2 = gx.streakFromDayKeys(['2026-12-01'], '2026-12-13');
ok(gap2.streak === 1 && gap2.total === 2, 'a gap keeps total days and resets streak');
ok(/Tasks /.test(app) && /Streak day /.test(app) && /days logged in/.test(app), 'games hero labels tasks and streak day separately');

ok(dailyClaimStatusFromEvents([{
  event_id: 'daily_claim:alice:' + yestKey,
  action: 'daily_claim',
  amount: 10,
  status: 'applied',
  at: now - 86400000,
  day_key: yestKey
}], now).can_claim, 'can claim again on next Bogota day even before 24h');

if (fails) {
  console.error('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nAll XP login-day tests passed');
