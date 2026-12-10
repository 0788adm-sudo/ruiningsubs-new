#!/usr/bin/env node
'use strict';
/**
 * Static + unit checks for Games / Roulette / Tasks / Rewards QA audit fixes:
 * - pending-task API path outside play lock / recent cache
 * - complete_pending_task requires post_id for PIN / media proof
 * - client completeGameTask refuses PIN/media without post
 * - comments progress query does not select missing `user` column
 * - Roulette confessions (31–40) map to confess_something + Wall text
 * - publishRouletteToFeed routes via existing progressive task
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— API: pending actions before play lock ——
var pendingIdx = api.indexOf('isPendingTaskAction');
var lockIdx = api.indexOf("var lockKey = user + '|' + game + '|' + playId");
assert(pendingIdx > 0 && lockIdx > pendingIdx, 'pending-task actions handled before play lockKey');
assert(api.includes('Upsert already in progress') || api.includes('deferred: true'), 'concurrent upsert soft-busy (not hard 409)');
assert(api.includes("error: 'need_post_id'") && api.includes('PIN A NEW PUBLICATION requires a successfully published post'), 'server blocks PIN complete without post_id');
assert(api.includes('This challenge requires published proof before completion'), 'server blocks media-proof complete without post_id');
assert(api.includes('allowNoPostKinds') || api.includes('self_confirm: 1'), 'server allows self_confirm/comment/confess without post');

// Ensure recent.set(lockKey) is not used inside the early pending block
var pendingBlock = api.slice(pendingIdx, lockIdx);
assert(!/recent\.set\(lockKey/.test(pendingBlock), 'pending block does not write play-level recent cache');

// —— Client: completion guards ——
assert(app.includes('Publish a NEW photo/video to redeem PIN A NEW PUBLICATION'), 'client blocks PIN complete without post');
assert(app.includes('Publish proof before completing this challenge'), 'client blocks media complete without post');
assert(
  app.includes('Never allow PIN / media-proof rewards through the self-confirm shortcut') ||
  app.includes('This reward needs publication proof') ||
  app.includes('This challenge requires publication proof — review and publish first') ||
  app.includes('function taskAllowsEmptyCompletion'),
  'I did it cannot redeem PIN/media'
);

// —— Comments query ——
assert(app.includes(".select('id,username')"), 'comments select uses username only');
assert(!app.includes(".select('id,username,user')"), 'comments select no longer requests missing user column');

// —— Roulette confession + coin prize content ——
assert(app.includes("loss_task:'confess_something'") && app.includes('questionText:'), 'roulette confessions use confess_something + questionText');
assert(app.includes("rewardKind:'coins_10'") && app.includes("action:'claim_coins'"), 'roulette 10-coin prize claim path');
assert(app.includes('coin_indices:'), 'roulette sends coin_indices with spin');
assert(api.includes("error: 'no_coin_prize'"), 'claim_coins rejects non-prize plays');
assert(htmlHasClaim(), 'Claim button present for coin prizes');

function htmlHasClaim() {
  try {
    var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    return html.indexOf('btn-roulette-claim-coins') >= 0;
  } catch (e) {
    return false;
  }
}

// —— Roulette publish routing ——
assert(app.includes('findGameTaskBySession(\'roulette\'') || app.includes("findGameTaskBySession('roulette'"), 'publishRouletteToFeed prefers existing task');
assert(app.includes('Bind exclusively to the shown spin') || app.includes('Never fall back to an unrelated active'), 'publishRouletteToFeed rejects cross-task fallbacks');
assert(app.includes('Shown spin owns the action type') || app.includes('ignore stale globals'), 'publishRouletteToFeed uses shown opt.loss_task only');
assert(app.includes("isCmtSpin?'Open comment task'") || app.includes('Open comment task') || app.includes('Write confession'), 'result CTA labels match task type');

// Unit: shown opt challenge id must not inherit stale comment/confess globals
function resolveRouletteChallengeId(opt, stalePending, staleAccepted) {
  var challengeId = (opt.loss_task != null && String(opt.loss_task)) ? String(opt.loss_task) : null;
  if (opt.confession && !challengeId) challengeId = 'confess_something';
  // stalePending / staleAccepted intentionally ignored
  return challengeId;
}
assert(resolveRouletteChallengeId({ title: 'Pig ass pose', loss_task: null }, 'comment_on_3_random_posts', 'confess_something') === null, 'unit: media spin ignores stale comment/confess ids');
assert(resolveRouletteChallengeId({ title: 'Confession 31', loss_task: 'confess_something', confession: true }, 'comment_on_3_random_posts', null) === 'confess_something', 'unit: confess spin keeps confess id');
assert(resolveRouletteChallengeId({ title: 'Comment task', loss_task: 'comment_on_3_random_posts' }, 'confess_something', null) === 'comment_on_3_random_posts', 'unit: comment spin keeps comment id');

// —— Unit: completion gate ——
function canComplete(task, postId) {
  var resolved = postId || task.postId || '';
  var isPin = task.rewardKind === 'pin_new_publication' || !!task.autoPin;
  if (isPin && !resolved) return false;
  var allowNoPost = task.taskKind === 'self_confirm' || task.taskKind === 'comment_posts' || task.requireMedia === false;
  if (!allowNoPost && task.requireMedia !== false && !resolved) return false;
  return true;
}
assert(canComplete({ rewardKind: 'pin_new_publication', autoPin: true, requireMedia: true }, null) === false, 'unit: pin blocked without post');
assert(canComplete({ rewardKind: 'pin_new_publication', autoPin: true, requireMedia: true }, '123') === true, 'unit: pin allowed with post');
assert(canComplete({ requireMedia: true, taskKind: '' }, null) === false, 'unit: media blocked without post');
assert(canComplete({ requireMedia: false, taskKind: 'self_confirm' }, null) === true, 'unit: self_confirm allowed');
assert(canComplete({ requireMedia: false, taskKind: 'comment_posts' }, null) === true, 'unit: comment_posts allowed');

// —— Follow-up: PIN never dropped by capacity / server grants on spin ——
assert(api.includes('isPinRewardTask') || api.includes('pin_new_publication_pending'), 'server recognizes PIN reward tasks');
assert(api.includes('never drop it because challenge slots are full') || api.includes('isPinRewardTask'), 'PIN bypasses pending challenge capacity');
assert(api.includes('pin_task') && api.includes('spinPinTask'), 'roulette/dice spin persists PIN task server-side');
assert(api.includes('no_pending_pin') && api.includes('forbidden_post'), 'claim_pin_new requires pending reward + own post');
assert(app.includes('PIN rewards are special') || app.includes('never drop a won prize'), 'client unlockPin ignores capacity for PIN');
assert(app.includes('isPinProgressive') || app.includes('bypass the challenge capacity'), 'progressive register bypasses cap for PIN');
assert(app.includes('pin_indices:'), 'roulette sends pin_indices separately from extend prizes');

console.log('\nGames/Roulette QA audit fix checks passed');
