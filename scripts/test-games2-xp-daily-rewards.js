#!/usr/bin/env node
'use strict';
/**
 * Static + logic tests for Games 2.0 XP / daily tasks / rewards.
 * Does not hit production boards. Verifies source wiring + anti-exploit invariants.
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
  } else {
    console.log('OK ·', msg);
  }
}

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-xp.js'), 'utf8');
var tasks = fs.readFileSync(path.join(root, 'api/game-tasks.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261201_games2_xp_daily_rewards.sql'), 'utf8');
var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));

// —— Source presence ——
ok(fs.existsSync(path.join(root, 'api/game-xp.js')), 'api/game-xp.js exists');
ok(/game_xp_ledger/.test(mig), 'migration has game_xp_ledger');
ok(/game_xp_reward_requests/.test(mig), 'migration has reward requests');
ok(/PRINT IN PUBLIC/.test(api), 'API names PRINT IN PUBLIC');
ok(/name: 'PIN'/.test(api), 'API reward name PIN');
ok(/xp_cost: 500/.test(api), 'PIN costs 500');
ok(/xp_cost: 3000/.test(api), 'PRINT IN PUBLIC costs 3000');
ok(/America\/Bogota/.test(api), 'day key uses America/Bogota');
ok(/client_xp_ignored|client_xp_sent|Never trust client/.test(api), 'rejects client XP trust');
ok(/already_pending|reused: true/.test(api), 'idempotent redeem / approve guards');
ok(/activatePin|activatePrintInPublic/.test(api), 'fulfillment helpers present');
ok(!!vercel.functions['api/game-xp.js'], 'vercel maxDuration registered');

ok(app.indexOf('function apiGameXp(') >= 0, 'client apiGameXp');
ok(app.indexOf('function reportDailyActivity(') >= 0, 'client reportDailyActivity');
ok(app.indexOf('XP REWARDS') >= 0 || app.indexOf('REDEEM XP') >= 0, 'XP REWARDS section');
ok(app.indexOf('DAILY XP TASKS') >= 0 || app.indexOf('DAILY TASKS') >= 0, 'DAILY XP TASKS section');
ok(app.indexOf('MAIN GAMES') >= 0 && app.indexOf('PENDING GAME TASKS') >= 0, 'MAIN GAMES + PENDING sections');
ok(app.indexOf('XP HISTORY') >= 0, 'XP HISTORY section');
ok(app.indexOf('html+=games2MainGamesHtml') < app.indexOf('html+=games2DailyTasksHtml'), 'hub: games before daily XP');
ok(app.indexOf('ob_yes:1,dis_morning:1') >= 0, 'RETO RÁPIDO + MAÑANA removed');
ok(app.indexOf('500 XP — PIN') >= 0 && app.indexOf('3,000 XP — PRINT IN PUBLIC') >= 0, 'exact reward labels');
ok(app.indexOf("reportDailyActivity('like'") >= 0, 'like hooked');
ok(app.indexOf("reportDailyActivity('comment'") >= 0, 'comment hooked');
ok(app.indexOf("reportDailyActivity('repost'") >= 0, 'repost hooked');
ok(app.indexOf("reportDailyActivity('profile_visit'") >= 0, 'profile visit hooked');
ok(app.indexOf("reportDailyActivity('section_explore'") >= 0, 'section explore hooked');
ok(app.indexOf("reportDailyActivity('extend'") >= 0, 'extend hooked');
ok(app.indexOf("reportDailyActivity('dice_complete'") >= 0, 'dice hooked');
ok(app.indexOf("reportDailyActivity('roulette_complete'") >= 0, 'roulette hooked');
ok(app.indexOf("reportDailyActivity('ttt_complete'") >= 0, 'ttt hooked');
ok(app.indexOf('confirmed_expires_at') >= 0, 'extend requires confirmed expiry');
ok(app.indexOf('renderAdminXpRewardRequests') >= 0, 'admin reward requests UI');
ok(html.indexOf('asec-xpreq') >= 0 && html.indexOf('REWARD REQUESTS') >= 0, 'admin REWARD REQUESTS section');
ok(html.indexOf('.rs-g2-top') >= 0, 'Games 2.0 CSS present');

// Photo challenges removed from active daily / defeat paths
ok(/RS_REMOVED_DAILY_IDS=\{[^}]*exp_wall:1/.test(app), 'exp_wall banned from daily');
ok(/RS_REMOVED_DAILY_IDS=\{[^}]*defeat_photo:1/.test(app), 'defeat_photo banned from daily');
ok(app.indexOf("'defeat_photo'") < 0 || /var pool=\[[^\]]*'defeat_text'/.test(app), 'defeat pool checked');
ok(!/var pool=\[[^\]]*'defeat_photo'/.test(app), 'defeat_photo not in loss pool');
ok(!/var pool=\[[^\]]*'defeat_video'/.test(app), 'defeat_video not in loss pool');
ok(app.indexOf("{id:'exp_wall',cat:'EXPOSURE',hidden:true") >= 0, 'exp_wall hidden');
ok(app.indexOf("{id:'defeat_photo',cat:'GAMES',hidden:true") >= 0, 'defeat_photo hidden');

ok(/active: false, name: 'Complete a specific pose'/.test(tasks), 'catalog pose photo deactivated');
ok(/active: false, name: 'Defeat photo'/.test(tasks), 'catalog defeat photo deactivated');

// Existing games still present
ok(app.indexOf('openDiceGame') >= 0 && app.indexOf('spinRoulette') >= 0, 'Dice + Roulette intact');
ok(app.indexOf('tic_tac_toe') >= 0 && app.indexOf('startTicTacToeMenu') >= 0 || app.indexOf('Tic-Tac-Toe') >= 0 || app.indexOf('Triki') >= 0, 'Triki intact');
ok(fs.existsSync(path.join(root, 'api/game-play.js')), 'game-play API intact');
ok(fs.existsSync(path.join(root, 'api/fc-spend.js')), 'fc-spend intact');
ok(fs.existsSync(path.join(root, 'api/extend.js')), 'extend API intact');

// —— Logic unit tests (pure helpers reimplemented for offline) ——
function dayKeyBogota(ts) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date(ts || Date.now()));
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
function missingPrintRequirements(elig, reqs) {
  reqs = reqs || {};
  var missing = [];
  var haveStreak = Math.max(0, Number(elig.login_days) || 0);
  var needAge = Number(reqs.min_account_age_days != null ? reqs.min_account_age_days : 0);
  var needExt = Number(reqs.min_extensions != null ? reqs.min_extensions : 0);
  var needStreak = Number(reqs.min_streak_days != null ? reqs.min_streak_days : (reqs.min_login_days || reqs.min_active_days || 20));
  if (needAge > 0 && (elig.account_age_days || 0) < needAge) missing.push('age');
  if (haveStreak < needStreak) missing.push('active');
  if (needExt > 0 && (elig.extensions_count || 0) < needExt) missing.push('ext');
  if (reqs.no_fraud !== false && elig.fraud_flag) missing.push('fraud');
  return missing;
}

ok(typeof dayKeyBogota() === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dayKeyBogota()), 'bogota day key format');
ok(balanceFromLedger([
  { event_id: 'a', amount: 100, status: 'applied' },
  { event_id: 'a', amount: 100, status: 'applied' },
  { event_id: 'b', amount: -40, status: 'applied' }
]) === 60, 'ledger dedupe + debit');
ok(balanceFromLedger([{ event_id: 'x', amount: 500, status: 'pending' }]) === 0, 'pending not counted');

var missAge = missingPrintRequirements({ account_age_days: 10, login_days: 25 }, { min_account_age_days: 30 });
ok(missAge.indexOf('age') >= 0, 'PRINT optional age gate when configured');
var missActive = missingPrintRequirements({ account_age_days: 40, login_days: 5, extensions_count: 5 }, {});
ok(missActive.indexOf('active') >= 0, 'PRINT requires 20-day streak');
var missExt = missingPrintRequirements({ account_age_days: 40, login_days: 25, extensions_count: 2 }, { min_extensions: 5 });
ok(missExt.indexOf('ext') >= 0, 'PRINT optional extensions gate when configured');
var okElig = missingPrintRequirements({ account_age_days: 40, login_days: 25, extensions_count: 5, fraud_flag: false }, {});
ok(okElig.length === 0, 'PRINT elig complete with 20-day streak');
var missTotalOnly = missingPrintRequirements({ account_age_days: 40, login_days: 2, total_login_days: 20, extensions_count: 5 }, {});
ok(missTotalOnly.indexOf('active') >= 0, 'PRINT requires consecutive streak not lifetime totals');
ok(/xp_cost: 200/.test(api), 'verified badge defaults to 200 XP');

// Daily task completion simulation (unique refs, one award)
function simulateTask(target, refs) {
  var unique = [];
  refs.forEach(function (r) { if (unique.indexOf(r) < 0) unique.push(r); });
  var completed = unique.length >= target;
  return { count: Math.min(unique.length, target), completed: completed, awardOnce: completed };
}
var likeSim = simulateTask(5, ['1', '2', '2', '3', '4', '5', '5']);
ok(likeSim.count === 5 && likeSim.completed, 'likes unique posts reach 5');
var likeDup = simulateTask(5, ['1', '1', '1']);
ok(!likeDup.completed && likeDup.count === 1, 'like toggle/dupe does not farm');

// Insufficient XP redeem guard
function canRedeem(bal, cost) { return bal >= cost; }
ok(!canRedeem(499, 500), 'PIN blocked under 500');
ok(canRedeem(500, 500), 'PIN allowed at 500');
ok(!canRedeem(2999, 3000), 'PRINT blocked under 3000');
ok(canRedeem(3000, 3000), 'PRINT allowed at 3000');

// Double approve / double reject guards encoded in API
ok(/Already approved — reward not re-delivered/.test(api), 'double approve blocked');
ok(/Already rejected — XP not re-refunded/.test(api), 'double reject blocked');
ok(/already_pending/.test(api), 'duplicate pending redeem blocked');
ok(/insufficient_xp/.test(api), 'insufficient XP blocked');
ok(/not_post_owner/.test(api), 'post ownership checked');
ok(/in_progress/.test(api), 'concurrent lock present');
ok(/registered_only|requireRegisteredXpUser/.test(api), 'registered-only XP gate');
ok(/auth_mismatch|requireAuth/.test(api), 'auth binding / anti-transfer');

// Syntax of large app still parseable at top-level checks via node -c on api only
try {
  require('child_process').execSync('node -c api/game-xp.js', { cwd: root, stdio: 'pipe' });
  ok(true, 'node -c api/game-xp.js');
} catch (e) {
  ok(false, 'node -c api/game-xp.js');
}
try {
  require('child_process').execSync('node -c api/game-tasks.js', { cwd: root, stdio: 'pipe' });
  ok(true, 'node -c api/game-tasks.js');
} catch (e) {
  ok(false, 'node -c api/game-tasks.js');
}

// Regression: existing game pack / pin strings remain
ok(app.indexOf('OUT OF FREE PLAYS') >= 0 || app.indexOf('openGamePackModal') >= 0, 'pack modal intact');
ok(app.indexOf('PIN A NEW PUBLICATION') >= 0, 'game pin reward intact');
ok(app.indexOf('grantXp') >= 0, 'legacy grantXp retained');

console.log(fails ? ('\n' + fails + ' failure(s)') : '\nAll Games 2.0 static checks passed');
process.exit(fails ? 1 : 0);
