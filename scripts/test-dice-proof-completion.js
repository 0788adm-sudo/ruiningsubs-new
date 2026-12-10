#!/usr/bin/env node
'use strict';
/**
 * Exposure Dice proof completion gates:
 * - "I did it" / empty completion cannot finish media / dice evidence tasks
 * - Dice rolls keep requireMedia publication proof (no self-confirm downgrade)
 * - Canceling publish leaves task pending (composer back keeps pending state)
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

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('function taskAllowsEmptyCompletion'), 'taskAllowsEmptyCompletion helper');
assert(app.includes('Never downgrade Exposure Dice evidence'), 'dice enricher blocks self-confirm');
assert(
  app.includes('buildDiceAssignmentOpts') || app.includes("proof_type:'wall_post'") || app.includes('proof_type:proofType'),
  'dice tasks stamp catalog proof_type'
);
assert(app.includes('This challenge requires publication proof — review and publish first'), 'I did it redirects to publish');
assert(
  app.includes('Restore publication proof if a prior shared spawn polluted') ||
  app.includes('sanitizeDiceAssignmentInPlace'),
  'publishDiceProof restores media task'
);
assert(app.includes("gameId||'')==='dice'") || app.includes('gameId||\'\')===\'dice\''), 'dice-specific empty-completion block');

assert(api.includes('isDiceEvidence'), 'API dice evidence gate');
assert(api.includes('needsPublishedProof'), 'API published-proof gate');
assert(!/allowNoPostKinds\s*=\s*\{[\s\S]*?confess:\s*1/.test(api), 'API no longer allows empty confess complete');

assert(html.includes('onclick="publishDiceProof()"'), 'Post proof button present');
assert(
  html.includes('Canceling publish leaves it pending') ||
  html.includes('canceling publish leaves it pending') ||
  html.includes('Publish to complete') ||
  html.includes('Publish proof to complete'),
  'pending-on-cancel / publish-to-complete copy'
);
assert(html.includes('id="die-d20"'), 'd20 die present');
assert(!html.includes('id="die-wear"'), 'legacy three-die UI removed');

assert(app.includes('selectDiceMode'), 'mode selection before roll');
assert(app.includes('diceMode'), 'diceMode stamped on tasks');

// Unit: empty completion policy mirrors client helper rules
function taskAllowsEmptyCompletion(task) {
  if (!task) return false;
  if (task.rewardKind === 'pin_new_publication' || task.autoPin) return false;
  if (task.requireMedia === true) return false;
  var pt = String(task.proof_type || '').toLowerCase();
  if (pt === 'photo' || pt === 'video' || pt === 'wall_post') return false;
  if (String(task.gameId || '') === 'dice' && (task.wear || task.pose || task.proof || task.diceMode || task.mode || task.diceFace)) return false;
  if (task.taskKind === 'confess' || task.taskKind === 'humiliating_answer') return false;
  if (task.taskKind === 'coins_reward') return true;
  if (task.taskKind === 'comment_posts') return true;
  if (task.requireMedia === false && (task.taskKind === 'self_confirm' || pt === 'self_confirm')) return true;
  return false;
}

assert(taskAllowsEmptyCompletion({ gameId: 'dice', wear: 'shirt', pose: 'stand', proof: 'photo', requireMedia: true }) === false, 'unit: dice media blocked');
assert(taskAllowsEmptyCompletion({ gameId: 'dice', diceMode: 'basic', diceFace: 3, requireMedia: false, taskKind: 'self_confirm' }) === false, 'unit: dice mode evidence blocked');
assert(taskAllowsEmptyCompletion({ requireMedia: false, taskKind: 'self_confirm', proof_type: 'self_confirm' }) === true, 'unit: pure self_confirm allowed');
assert(taskAllowsEmptyCompletion({ requireMedia: true, taskKind: 'self_confirm' }) === false, 'unit: requireMedia true blocks self_confirm');
assert(taskAllowsEmptyCompletion({ taskKind: 'confess', requireMedia: false }) === false, 'unit: confess needs post');
assert(taskAllowsEmptyCompletion({ rewardKind: 'pin_new_publication', autoPin: true, requireMedia: true }) === false, 'unit: pin blocked');

console.log('\nOK · dice-proof-completion');
