#!/usr/bin/env node
'use strict';
/**
 * Static validation: Triki / Tic-Tac-Toe 40-task content update.
 * Pins + 10-coin Claim work without admin; confessions 31–40 use Wall text.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var api = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var start = app.indexOf('var TRIKI_OPTIONS = [');
assert(start > 0, 'TRIKI_OPTIONS present');
var end = app.indexOf('];', start);
assert(end > start, 'TRIKI_OPTIONS array closes');
var block = app.slice(start, end + 2);

var opts = [];
var depth = 0;
var inStr = false;
var strQ = '';
var esc = false;
var objStart = -1;
for (var i = block.indexOf('[') + 1; i < block.length; i++) {
  var ch = block[i];
  if (inStr) {
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === '\\') {
      esc = true;
      continue;
    }
    if (ch === strQ) inStr = false;
    continue;
  }
  if (ch === '"' || ch === "'" || ch === '`') {
    inStr = true;
    strQ = ch;
    continue;
  }
  if (ch === '{') {
    if (depth === 0) objStart = i;
    depth++;
  } else if (ch === '}') {
    depth--;
    if (depth === 0 && objStart >= 0) {
      opts.push(block.slice(objStart, i + 1));
      objStart = -1;
    }
  }
}

assert(opts.length === 40, 'exactly 40 Triki positions (got ' + opts.length + ')');

var coinIdx = [];
var pinIdx = [];
var confessIdx = [];
opts.forEach(function (o, idx) {
  if (/coins_prize\s*:\s*true/.test(o) || /rewardKind\s*:\s*'coins_10'/.test(o)) coinIdx.push(idx + 1);
  if (/pin_prize\s*:\s*true/.test(o) || /pin\s*:\s*true/.test(o)) pinIdx.push(idx + 1);
  if (/confession\s*:\s*true/.test(o) || /loss_task\s*:\s*'confess_something'/.test(o)) confessIdx.push(idx + 1);
});

assert(coinIdx.length === 3, 'exactly 3 coin prizes (got ' + coinIdx.length + ')');
assert(coinIdx.join(',') === '3,10,18', 'coin prizes at positions 3,10,18');
assert(pinIdx.length === 7, 'exactly 7 pinned publication prizes (got ' + pinIdx.length + ')');
assert(pinIdx.join(',') === '5,8,12,15,20,24,30', 'pin prizes at 5,8,12,15,20,24,30');
assert(confessIdx.length === 10, 'exactly 10 confession positions (got ' + confessIdx.length + ')');
assert(confessIdx[0] === 31 && confessIdx[9] === 40, 'confessions occupy positions 31–40');

assert(/SMALL DICK/.test(opts[0]) && /PUBLIC MOCKERY/.test(opts[0]), 'task 1 SMALL DICK + PUBLIC MOCKERY');
assert(/walking joke/i.test(opts[1]), 'task 2 walking joke');
assert(/You win 10 coins/i.test(opts[2]), 'task 3 You win 10 coins');
assert(/pinned publication/i.test(opts[4]), 'task 5 pinned publication');
assert(/actually felt inferior/i.test(opts[30]), 'confession 31 text');
assert(/it was just a game/i.test(opts[39]), 'confession 40 text');

assert(app.includes('function pickTrikiTaskOption'), 'pickTrikiTaskOption helper');
assert(app.includes('unlockPinPublicationReward') && app.includes("unlockPinPublicationReward('tic_tac_toe'"), 'Triki pin unlock path');
assert(app.includes('unlockCoinsReward') && app.includes("unlockCoinsReward('tic_tac_toe'"), 'Triki coins unlock path');
assert(app.includes('function claimGameCoinsReward'), 'shared claimGameCoinsReward');
assert(app.includes("claimGameCoinsReward('tic_tac_toe'"), 'Triki Claim uses shared coin claim');
assert(app.includes('publishTextAsConfession') || app.includes('openConfessSomethingLossTask'), 'Wall confession path retained');
assert(api.includes("game === 'tic_tac_toe'") && api.includes("action === 'claim_coins'"), 'server claim_coins accepts Triki');
assert(api.includes('trikiCoinsPrize') || api.includes('coins_prize: !!trikiCoinsPrize'), 'server records Triki coin prize eligibility');
assert(api.includes('trikiPoolPinPrize') || api.includes('pin_prize: !!trikiPoolPinPrize'), 'server records Triki pool pin prize');
assert(app.includes('No admin approval'), 'UI states no admin for Triki rewards');

// Legacy 3-win bonus pin retained.
assert(app.includes('grantTrikiPinReward') && app.includes('ch.wins>=3'), '3-win bonus pin retained');

console.log('\nOK · triki-40-content');
