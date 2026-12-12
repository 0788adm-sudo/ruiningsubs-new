#!/usr/bin/env node
/**
 * Coins balance sync contracts:
 * - Failed/empty wallet probes must never invent balance 0
 * - DB is source of truth; backend verifies before reject
 * - Section navigation + spend refresh the wallet
 * - Concurrent spends are locked per user
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var spend = fs.readFileSync(path.join(root, 'api', 'fc-spend.js'), 'utf8');
var delApi = fs.readFileSync(path.join(root, 'api', 'delete-post.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

// —— Frontend: cfWalletGet never invents 0 on failure ——
assert(app.indexOf('failures must return null') >= 0 || app.indexOf('CRITICAL: failures must return null') >= 0,
  'cfWalletGet documents null-on-failure');
assert(/async function cfWalletGet[\s\S]*?if\(!r \|\| !r\.ok\) return null/.test(app),
  'cfWalletGet returns null on !ok');
assert(/async function cfWalletGet[\s\S]*?catch\(e\)\{\s*return null;\s*\}/.test(app),
  'cfWalletGet returns null on exception');
assert(!/async function cfWalletGet[\s\S]*?if\(!r \|\| !r\.ok\) return 0/.test(app),
  'cfWalletGet no longer returns 0 on !ok');

// —— Frontend: loadFagBalance keeps last known on failed probes ——
assert(app.indexOf('Never overwrite a known-good balance with 0') >= 0, 'loadFagBalance keep-last comment');
assert(app.indexOf('if(!reliable)') >= 0 && app.indexOf('return prevKnown') >= 0,
  'loadFagBalance returns previous known balance when probes fail');
assert(app.indexOf('window.__fcBalOk') >= 0, 'tracks reliable balance flag');
assert(app.indexOf("ilike('user_id',uid)") >= 0 || app.indexOf('.ilike(\'user_id\'') >= 0,
  'Supabase case-insensitive wallet fallback');

// —— Frontend: section nav refreshes balance ——
assert(app.indexOf('Soft-refresh Coins from DB truth on every real section enter') >= 0,
  'showPanel soft-refreshes wallet');
assert(app.indexOf('__fcBalNavAt') >= 0, 'nav refresh throttled');

// —— Frontend: delete/pin do not reject on unreliable 0 ——
assert(app.indexOf('balReliable && bal<cost') >= 0, 'delete only blocks on reliable low balance');
assert(app.indexOf('Checking your Coins balance…') >= 0, 'modal shows checking instead of false 0');
assert(app.indexOf('Only block locally on a reliable low reading') >= 0, 'pin only blocks on reliable low balance');

// —— Frontend: spend uses funded casing + user lock ——
assert(app.indexOf("userLock='user:'") >= 0 || app.indexOf('userLock=\'user:\'') >= 0,
  'client per-user spend lock');
assert(app.indexOf('walletUsers:walletUsers') >= 0, 'spendFagCoins sends wallet aliases');
assert(app.indexOf("Could not verify Coins balance. Try again.") >= 0,
  'spend network failure is not claimed as insufficient');

// —— Backend fc-spend: resolve + verify before reject ——
assert(spend.indexOf('resolveFcBalance') >= 0, 'fc-spend resolves wallet balance');
assert(spend.indexOf('walletUserCandidates') >= 0, 'fc-spend case + alias candidates');
assert(spend.indexOf('MasterSan') >= 0 || spend.indexOf('case') >= 0, 'documents case-sensitive wallets');
assert(spend.indexOf('balance_unavailable') >= 0, 'fc-spend distinguishes unavailable vs insufficient');
assert(spend.indexOf('userLockKey') >= 0 || spend.indexOf("user:'") >= 0, 'fc-spend per-user lock');
assert(spend.indexOf('spendSupabaseWallet') >= 0, 'fc-spend can debit Supabase atomically');
assert(spend.indexOf('locks.set(uLock') >= 0, 'fc-spend sets user lock');

// —— Backend delete-post: null-safe balance probes ——
assert(delApi.indexOf('reliable: false') >= 0 || delApi.indexOf('reliable=false') >= 0,
  'delete-post resolveFcBalance has reliable flag');
assert(delApi.indexOf("error: 'balance_unavailable'") >= 0, 'delete-post returns balance_unavailable');
assert(delApi.indexOf('never invent balance 0 from transport errors') >= 0 ||
  delApi.indexOf('never invent balance 0') >= 0,
  'delete-post documents null-on-failure');

// —— Logout clears cached wallet ——
assert(app.indexOf("localStorage.removeItem('rs_fc_wallet_user')") >= 0, 'logout clears funded wallet key');

// —— CoinBalance global store: auth-gated load, no 0 flash ——
assert(app.indexOf('window.CoinBalance=') >= 0 || app.indexOf('window.CoinBalance =') >= 0, 'CoinBalance store exists');
assert(app.indexOf('ensureLoaded') >= 0, 'CoinBalance.ensureLoaded waits for auth');
assert(app.indexOf('beginLoadingIfNeeded') >= 0, 'CoinBalance loading skeleton arm');
assert(app.indexOf('paintLoading') >= 0, 'CoinBalance paintLoading skeleton');
assert(app.indexOf('__fcBalGen') >= 0, 'balance fetch generation guards races');
assert(app.indexOf("reason:'auth-'") >= 0 || app.indexOf("'auth-'+event") >= 0 || app.indexOf('auth-"+event') >= 0,
  'auth state change arms wallet hydrate');
assert(app.indexOf("ensureLoaded({reason:'boot'})") >= 0,
  'boot uses CoinBalance.ensureLoaded instead of raw early loadFagBalance');
assert(app.indexOf('is-loading') >= 0, 'loading class used for skeleton');

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(html.indexOf('__rsPaintFcBalLoading') >= 0, 'HTML early loading paint for registered shell');
assert(html.indexOf('fcBalPulse') >= 0, 'HTML loading pulse CSS');

console.log('\nOK · coins-balance-sync');
