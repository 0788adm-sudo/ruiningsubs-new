#!/usr/bin/env node
'use strict';
/**
 * Guards for Triki post-match UX + coin claim atomicity (audit 2026-12-05).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.js');
var versioned = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile) && fs.existsSync(versioned)) appFile = versioned;
var app = fs.readFileSync(appFile, 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— Triki navigation stays in Triki ——
var finishStart = app.indexOf('async function finishTtt');
assert(finishStart > 0, 'finishTtt present');
var finishEnd = app.indexOf('window.RS_GAME_REGISTRY=RS_GAME_REGISTRY', finishStart);
var finishFn = app.slice(finishStart, finishEnd > finishStart ? finishEnd : finishStart + 12000);
assert(finishFn.includes("id=\"ttt-hub\""), 'end screen has hub button');
assert(finishFn.includes("← Triki hub"), 'hub button labeled Triki hub');
assert(/ttt-hub[\s\S]{0,80}startTicTacToeMenu/.test(finishFn), '← Triki hub returns to Triki menu');
assert(!/ttt-hub[\s\S]{0,80}renderChallengesHub/.test(finishFn), 'hub no longer dumps to general games');
assert(finishFn.includes('Open my Triki tasks'), 'end screen exposes Open my Triki tasks');
assert(finishFn.includes('MATCH RESULT · TASKS'), 'end screen shows match result / tasks strip');
assert(finishFn.includes('rs_ttt_last_result'), 'persists last Triki result');

var backStart = app.indexOf('function backFromGameComposer');
var backEnd = app.indexOf('window.updatePostPanelBackBtn', backStart);
var backFn = app.slice(backStart, backEnd > backStart ? backEnd : backStart + 1200);
assert(/tic_tac_toe[\s\S]{0,120}startTicTacToeMenu/.test(backFn), 'composer back returns to Triki');
assert(!/tic_tac_toe\|\|ret==='challenges'[\s\S]{0,80}openChallengesHub/.test(backFn), 'Triki composer back not aliased to general hub');

// —— Coin claim: sync before credit, never mark claimed on failure ——
var claimStart = app.indexOf('async function claimGameCoinsReward');
var claimEnd = app.indexOf('function claimRouletteCoinsReward', claimStart);
var claimFn = app.slice(claimStart, claimEnd > claimStart ? claimEnd : claimStart + 5000);
assert(claimFn.includes("action:'upsert_pending_task'"), 'claim upserts pending coin task first');
assert(claimFn.includes("error==='no_coin_prize'") || claimFn.includes('no_coin_prize'), 'retries after no_coin_prize race');
assert(claimFn.includes('Never mark local task completed when credit failed') || claimFn.includes('only after confirmed server credit'), 'documents atomic client mark');
assert(claimFn.indexOf("task.status='completed'") > claimFn.indexOf('if(j&&j.ok)'), 'client marks completed only inside ok branch');

assert(finishFn.includes('Preparing…') || finishFn.includes('Preparing'), 'coin Claim disabled until synced');
assert(/trikiIsCoins[\s\S]{0,200}await apiGamePlay\(resultPayload\)/.test(finishFn), 'awaits result before enabling Claim');

// —— Triki hub shows Claim for coin rewards ——
var tasksStart = app.indexOf("if(game==='tic_tac_toe'){");
var tasksBlock = app.slice(tasksStart, tasksStart + 4500);
assert(tasksBlock.includes('isCoinsRewardTask'), 'Triki task list detects coin rewards');
assert(tasksBlock.includes("'Claim'"), 'Triki task list Claim CTA');

assert(app.includes('LAST MATCH'), 'Triki hub shows last match banner');

// —— Server credit fallback + Triki eligibility ——
assert(api.includes('supabase_fallback'), 'creditViaWallet has Supabase fallback');
assert(api.includes("message: 'Could not credit coins'"), 'credit failure message preserved');
assert(api.includes('BOARD_TRIKI') && api.includes('coins_prize'), 'claim eligibility can use Triki board');
assert(api.includes('0788dm@gmail.com'), 'QA email allowlist includes 0788dm@gmail.com');

// Mark completed on server only after creditViaWallet ok
var claimApiStart = api.indexOf("action === 'claim_coins'");
var claimApi = api.slice(claimApiStart, claimApiStart + 7000);
assert(claimApi.indexOf('creditViaWallet') < claimApi.indexOf("pct.status = 'completed'"), 'server completes task after credit');
assert(claimApi.includes('BOARD_COIN_REWARDS'), 'writes coin reward board for idempotency');

console.log('\nOK · triki-postmatch-coins-audit');
