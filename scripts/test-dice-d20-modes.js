#!/usr/bin/env node
'use strict';
/**
 * Exposure Dice d20 modes:
 * - one die 1–20, mode chosen before roll
 * - 6 modes × 20 tasks
 * - 5 free rolls, pack 10 for 10 coins
 * - daily reward after 5 published completions within 12h
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
var modes = require(path.join(root, 'dice-modes.js'));

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(Array.isArray(modes.DICE_MODES) && modes.DICE_MODES.length === 6, '6 dice modes');
modes.DICE_MODES.forEach(function (mode) {
  assert(mode.tasks && mode.tasks.length === 20, mode.id + ' has 20 tasks');
  assert(mode.tasks.every(function (t) { return t.n >= 1 && t.n <= 20 && t.text; }), mode.id + ' faces 1–20');
});
assert(modes.DICE_FREE_USES === 5, '5 free uses');
assert(modes.DICE_DAILY_TASK_GOAL === 5, 'daily goal 5');
assert(modes.DICE_DAILY_WINDOW_MS === 12 * 60 * 60 * 1000, '12h window');
assert(modes.DICE_DAILY_COINS === 10, '10 coin reward');

var basic7 = modes.pickDiceModeRoll('basic', 7);
assert(basic7.face === 7 && /suelo del baño/.test(basic7.text), 'basic face 7 catalog');
assert(basic7.proof === 'video', 'basic 7 proof video');

assert(html.includes('id="die-d20"'), 'single d20 die in HTML');
assert(html.includes('id="dice-mode-grid"'), 'mode grid in HTML');
assert(html.includes('claimDiceDailyReward'), 'daily claim buttons');
assert(html.includes('/dice-modes.js'), 'dice-modes preloaded in CHUNKS');
assert(!html.includes('id="die-wear"'), 'old wear die removed');

assert(app.includes('selectDiceMode'), 'client mode selector');
assert(app.includes("mode:modeId"), 'roll sends mode to API');
assert(app.includes('claimDiceDailyReward'), 'client daily claim');
assert(app.includes('DICE_FREE_USES'), 'client free uses = 5 path');
assert(app.includes('Never downgrade Exposure Dice evidence'), 'no self-confirm downgrade');
assert(!app.includes('var DICE_WEAR=['), 'old wear catalog removed');

assert(api.includes('freeUsesForGame'), 'API per-game free uses');
assert(api.includes('DICE_FREE_USES'), 'API dice free = 5');
assert(api.includes('pickCoherentDiceRoll'), 'API mode roll');
assert(api.includes("action === 'dice_daily_status'"), 'API daily status');
assert(api.includes("action === 'claim_dice_daily_reward'"), 'API daily claim');
assert(api.includes('evaluateDiceDailyProgress'), 'API progress evaluator');
assert(api.includes("BOARD_DICE_DAILY = '__DICE_DAILY_REWARD__'"), 'daily claim board');

console.log('\nOK · dice-d20-modes');
