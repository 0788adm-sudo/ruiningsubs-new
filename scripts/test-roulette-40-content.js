#!/usr/bin/env node
'use strict';
/**
 * Static validation: Ruin Roulette 40-position content update.
 * Confessions 31–40 use Wall text format; coin prizes claim immediately; pin prizes intact.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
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

var start = app.indexOf('var ROULETTE_OPTIONS = [');
assert(start > 0, 'ROULETTE_OPTIONS present');
var end = app.indexOf('];', start);
assert(end > start, 'ROULETTE_OPTIONS array closes');
var block = app.slice(start, end + 2);

// Extract option objects by counting top-level `{...}` entries inside the array.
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

assert(opts.length === 40, 'exactly 40 roulette positions (got ' + opts.length + ')');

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

assert(opts[30].indexOf('Tell the exact moment you realized you were inferior') >= 0, 'confession 31 text present');
assert(opts[39].indexOf('most degrading phrase') >= 0, 'confession 40 text present');
assert(opts[0].indexOf('public toilet') >= 0 || opts[0].indexOf('public toilet'.toUpperCase()) >= 0 || opts[0].indexOf('I’m a public toilet') >= 0 || opts[0].indexOf("I'm a public toilet") >= 0 || opts[0].indexOf('public toilet') >= 0, 'task 1 content present');
// Curly/smart quote tolerant check for task 1
assert(/public toilet/i.test(opts[0]), 'task 1 mentions public toilet');
assert(/SMALL DICK/i.test(opts[1]), 'task 2 SMALL DICK text');
assert(/You win 10 coins/i.test(opts[2]), 'task 3 You win 10 coins');
assert(/pinned publication/i.test(opts[4]), 'task 5 pinned publication');

assert(app.includes("loss_task:'confess_something'") && app.includes('questionText:'), 'confessions mapped with fixed questionText');
assert(app.includes('function buildConfessSomethingLossTaskOpts') && app.includes('fixedQ'), 'confession builder keeps fixed prompt');
assert(app.includes('publishTextAsConfession') && app.includes("tags=['normal_feed','confession','confessions','wall_text','confession_post'"), 'Wall text confession publish path retained');
assert(app.includes('function claimRouletteCoinsReward') && app.includes("action:'claim_coins'"), 'client claim coins wired');
assert(html.includes('id="btn-roulette-claim-coins"') && html.includes('>Claim<'), 'Claim button in roulette result UI');
assert(app.includes('function unlockCoinsReward') && app.includes("rewardKind:'coins_10'"), 'coin reward task unlock');
assert(app.includes('function isCoinsRewardTask'), 'coins reward detector');
assert(app.includes('coin_indices:'), 'client sends coin_indices on spin');
assert(api.includes("action === 'claim_coins'") && api.includes('creditViaWallet') && api.includes('BOARD_COIN_REWARDS'), 'server claim_coins + creditViaWallet');
assert(api.includes("label: credited.reused ? 'Already claimed'"), 'server prevents double coin claim');
assert(api.includes("error: 'no_coin_prize'") && api.includes('coin_indices'), 'server requires a won coin prize before credit');
assert(api.includes('coins_prize: !!coinsPrize') || api.includes('coins_prize:!!coinsPrize'), 'spin records coins_prize eligibility');
assert(/So small it only serves for laughs/.test(opts[16]), 'task 17 uses for laughs wording');
assert(/For being a fucking small one/.test(opts[22]), 'task 23 uses small one wording');
assert(/“SMALL” on your chest|"SMALL" on your chest|“SMALL” on your chest/.test(opts[26]) || /SHIT PIG[\s\S]{0,80}SMALL/.test(opts[26]), 'task 27 writes SMALL on chest');
assert(app.includes('unlockPinPublicationReward') && app.includes('pin_new_publication'), 'pinned publication reward path intact');
assert(app.includes('function spinRoulette') && app.includes('settleRouletteOnIndex'), 'existing spin/animation system retained');
assert(!/var ROULETTE_OPTIONS = \[[\s\S]*Custom 30/.test(app.slice(start, start + 200)), 'no second custom roulette list at options head');

console.log('\nOK · roulette-40-content');
