#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var apiTasks = fs.readFileSync(path.join(root, 'api/game-tasks.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// Shared engine
assert(app.includes('function skipGameTask'), 'skipGameTask');
assert(app.includes('function publishTextAsConfession'), 'publishTextAsConfession');
assert(app.includes('function isSelfConfirmLossTask'), 'isSelfConfirmLossTask');
assert(app.includes('function openSelfConfirmLossTask'), 'openSelfConfirmLossTask');
assert(app.includes('function enrichLossTaskOptsFromSpawn'), 'shared enricher');
assert(app.includes("status!=='skipped'") || app.includes('st!==\'skipped\'') || app.includes('isInactiveGameTaskStatus'), 'pending excludes skipped/deleted');
assert(app.includes('function deleteGameTask') || app.includes('delete_pending_task'), 'manual pending delete supported');

// Pool covers all categories
[
  'comment_on_3_random_posts',
  'confess_something',
  'answer_humiliating_question',
  'move_living_room',
  'move_bedroom',
  'move_bathroom',
  'move_another_room',
  'move_elsewhere',
  'move_step_outside',
  'move_short_walk',
  'wear_change_shirt',
  'wear_different_outfit',
  'wear_unusual_look',
  'wear_change_combo',
  'wear_remove_accessory',
  'wear_new_look'
].forEach(function (id) {
  assert(app.includes("'" + id + "'") || app.includes('"' + id + '"') || app.includes("id:'" + id + "'"), 'pool/def ' + id);
});

assert(app.includes("loss_task:'confess_something'"), 'roulette maps confession');
assert(app.includes("HUMILIATING_ANSWER_CHALLENGE_ID='answer_humiliating_question'") || app.includes("id:'answer_humiliating_question'"), 'humiliating answer challenge defined');
assert(app.includes("COMMENT_POSTS_CHALLENGE_ID='comment_on_3_random_posts'") || app.includes("id:'comment_on_3_random_posts'"), 'comment-3 challenge defined');
assert(app.includes("id:'move_living_room'"), 'movement challenge defined');
assert(app.includes("id:'wear_change_shirt'"), 'clothing challenge defined');
assert(app.includes('forceId:spawnId') || app.includes('session.forceId'), 'forceId for wheel-directed tasks');

// Auto-publish
assert(app.includes('Publish answer to Confessions') || app.includes('publishes automatically to Confessions'), 'humiliate auto-publish UX');
assert(app.includes('Publish confession'), 'confess publish button');
assert(/publishTextAsConfession\([\s\S]{0,200}question:task\.questionText/.test(app), 'humiliate publishes with question');
assert(app.includes('Duplicate submission blocked'), 'blocks duplicate confession submits');

// Skip UI
assert(html.includes('id="btn-roulette-skip"'), 'roulette skip button in HTML');
assert(app.includes("id=\"confess-task-skip\"") || app.includes("id='confess-task-skip'") || app.includes('confess-task-skip'), 'confess skip');
assert(app.includes('hum-answer-skip'), 'humiliate skip');
assert(app.includes('cmt-task-skip'), 'comment-3 skip');
assert(app.includes('self-confirm-skip'), 'self-confirm skip');
assert(app.includes('no reward') || app.includes('No reward') || app.includes('Challenge skipped — no reward'), 'skip grants no reward');

// Question banks expanded
assert((app.match(/id:'hum_/g) || []).length >= 20, '≥20 humiliating questions');
assert((app.match(/id:'[a-z_]+',\s*text:'/g) || []).length >= 20, 'expanded confession/question texts present');
assert(app.includes('loadRecentHumiliatingQuestionIds'), 'recent question history');
assert(app.includes('rs_hum_q_hist_'), 'persists hum question history');
assert(app.includes('rs_confess_q_hist_'), 'persists confession question history');

// Dice voluntary safe catalogs + publication completion gates
assert(app.includes('Change into a different shirt'), 'dice wear safe catalog');
assert(app.includes('Go to the living room and stand facing the camera.'), 'dice pose safe catalog');
assert(app.includes('function buildDiceTaskText'), 'client buildDiceTaskText');
assert(app.includes("Wear: '+String(wear||'')+' | Pose:"), 'combined task format');
assert(app.includes('function taskAllowsEmptyCompletion'), 'empty-completion gate');
assert(app.includes('Never downgrade Exposure Dice evidence'), 'dice never self-confirm downgrade');
assert(!app.includes('Used dirty panties'), 'no degrading dice wear catalog');
assert(!app.includes('licking the toilet seat'), 'no degrading dice pose catalog');
assert(!app.includes("'Hoodie only — nothing underneath'"), 'removed forced undress hoodie face');

// API catalog
assert(apiTasks.includes("self_confirm: 1"), 'api proof type self_confirm');
assert(apiTasks.includes("id: 'move_living_room'"), 'api seed movement');
assert(apiTasks.includes("id: 'wear_change_shirt'"), 'api seed clothing');
var apiPlay = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
assert(apiPlay.includes('Change into a different shirt'), 'server dice wear safe catalog');
assert(apiPlay.includes('function buildDiceTaskText'), 'server buildDiceTaskText');
assert(apiPlay.includes("Wear: ' + wear + ' | Pose: ' + pose + ' | Proof: ' + proof"), 'server combined task format');
assert(apiPlay.includes('isDiceEvidence'), 'server blocks dice evidence without post');
assert(!apiPlay.includes('Used dirty panties'), 'server has no degrading dice wear');
assert(!apiPlay.includes('Hoodie only — nothing underneath'), 'server dice removed forced undress hoodie');
assert(apiPlay.includes('skip_pending_task'), 'server skip_pending_task action');
assert(apiPlay.includes('delete_pending_task'), 'server delete_pending_task action');
assert(apiPlay.includes("status !== 'skipped'") || apiPlay.includes('st !== \'skipped\'') || apiPlay.includes('isInactivePendingStatus'), 'server pending count excludes skipped/deleted');

// All three games still use enricher
assert(app.includes('enrichLossTaskOptsFromSpawn(Object.assign({}, diceTaskOpts), spawnId)') || app.includes('enrichLossTaskOptsFromSpawn(diceTaskOpts'), 'dice enricher');
assert(app.includes('enrichLossTaskOptsFromSpawn(rouTaskOpts'), 'roulette enricher');
assert(
  /enrichLossTaskOptsFromSpawn\(lossOpts,/.test(app) ||
  /enrichLossTaskOptsFromSpawn\(confessOpts,/.test(app),
  'triki enricher'
);

// Pin reward path retained
assert(app.includes('function unlockPinPublicationReward'), 'shared pin reward');
assert(app.includes("rewardKind:'pin_new_publication'"), 'pin reward kind');

console.log('\nOK · shared-task-ecosystem');
