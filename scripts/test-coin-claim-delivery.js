#!/usr/bin/env node
'use strict';
/**
 * Coin prize Claim must credit the wallet.
 * A reused roulette spin reply is not a successful claim, the button must leave
 * Claiming…, and credit must follow the funded wallet key (MasterSan ≠ mastersan).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var claimStart = api.indexOf("// —— Coin prize claim");
assert(claimStart > 0, 'server claim_coins handler exists');
var lockBlock = api.slice(api.indexOf('var lockKey = user'), api.indexOf('locks.set(lockKey'));
assert(lockBlock.includes('isRewardClaimAction'), 'claim actions skip the spin reuse cache');
assert(/!isRewardClaimAction && recent\.get\(lockKey\)/.test(lockBlock), 'spin reuse cache does not swallow claim_coins');

var claimApi = api.slice(claimStart, claimStart + 9000);
assert(claimApi.includes('body.wallet_user'), 'claim credit considers the funded wallet_user');
assert(claimApi.includes('creditViaWallet'), 'claim credits through the wallet');
assert(api.includes('coins_prize: !!('), 'pending coin tasks keep coins_prize after normalize');
assert(api.includes('timeoutMs || 8000'), 'CF board/wallet calls time out instead of hanging Claim');

var fnStart = app.indexOf('async function claimGameCoinsReward');
var fnEnd = app.indexOf('function claimRouletteCoinsReward', fnStart);
var fn = app.slice(fnStart, fnEnd);
assert(fn.includes('coinClaimCredited'), 'client accepts only a real coin-claim reply');
assert(fn.includes('resp.result_idx!=null || resp.free_left!=null'), 'client rejects a replayed spin payload');
assert(!/if\(task&&isCoinsRewardTask\(task\)&&\(task\.coinsClaimed/.test(fn), 'local completed flag does not block a server re-claim');
assert(fn.includes("btn.textContent='Claim'"), 'failed claim restores the Claim button');
assert(fn.includes("String(btn.textContent||'')==='Claiming"), 'finally clears a stuck Claiming button');
assert(fn.includes('walletUsers:walletUsers'), 'client sends funded wallet aliases with the claim');
assert(app.includes("fetchWithTimeout('/api/game-play'"), 'game-play requests time out');
assert(!/await loadFagBalance\(\)/.test(app.slice(app.indexOf('async function apiGamePlay'), app.indexOf('window.apiGamePlay=apiGamePlay'))), 'claim response is not blocked on balance refresh');

console.log('\nOK · coin-claim-delivery');
