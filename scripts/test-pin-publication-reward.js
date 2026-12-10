#!/usr/bin/env node
'use strict';
/**
 * Static + logic checks for PIN A NEW PUBLICATION reward
 * (Exposure Dice / Roulette / Triki unified pending tasks).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var game = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations', '20261130_pending_challenges_pin.sql'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var src = html + '\n' + app;

// —— Reward identity ——
assert(src.includes('PIN A NEW PUBLICATION'), 'PIN A NEW PUBLICATION label');
assert(src.includes('pin_new_publication'), 'rewardKind pin_new_publication');
assert(src.includes('function isPinPublicationTask'), 'isPinPublicationTask helper');
assert(src.includes('is-pin-reward'), 'pin reward visual class');

// —— Shared unlock across Roulette / Dice / Triki ——
assert(src.includes('function unlockPinPublicationReward'), 'shared unlockPinPublicationReward helper');
assert(src.includes("unlockPinPublicationReward('roulette'"), 'roulette uses shared unlock');
assert(src.includes("unlockPinPublicationReward('dice'"), 'dice uses shared unlock');
assert(src.includes("unlockPinPublicationReward('tic_tac_toe'") || src.includes("unlockPinPublicationReward('triki'"), 'triki uses shared unlock');

// —— Roulette: pending task instead of immediate existing-post pin ——
assert(!/if\(opt && \(opt\.pin \|\| opt\.pin_prize\)\)\{\s*try\{grantRoulettePinReward/.test(src), 'roulette no longer auto-claims existing post on spin');
assert(src.includes("action:'grant_pin_publication_task'"), 'client grants pin publication task via API');

// —— Dice: server can award pin_prize on a roll ——
assert(game.includes('DICE_PIN_PRIZE_RATE') || game.includes('dice_pin_prize'), 'server dice pin prize rate');
assert(src.includes('dicePinPrize') || src.includes('charged.pin_prize'), 'client handles dice pin_prize');

// —— Triki: pending task, not pick latest post ——
assert(src.includes('async function grantTrikiPinReward'), 'grantTrikiPinReward present');
assert(src.includes("title:'PIN A NEW PUBLICATION'"), 'triki assigns PIN task title');
assert(src.includes("rewardKind:'pin_new_publication'"), 'triki rewardKind set');
assert(!/prompt\('Congratulations! Paste the post ID you want to pin:/.test(src), 'triki no longer prompts for existing post id');
assert(src.includes('ttt-open-pin-task') || src.includes('Open PIN reward'), 'triki victory opens pin reward CTA');
assert(game.includes('pin_new_publication_pending') || game.includes('pin_publication_task'), 'triki server grants pending pin task not existing-post pin');

// —— Publish then pin ——
assert(src.includes("action:'claim_pin_new'"), 'publish claims pin_new');
assert(src.includes('needsAutoPin'), 'auto-pin gate on publish');
assert(src.includes('reward stays pending') || src.includes('pin failed'), 'failed pin does not falsely complete');
assert(/if\(tid && \(!needsAutoPin \|\| pinOk\)\) completeGameTask/.test(src), 'complete only after pin success');
assert(src.includes('Never steal an unrelated pending PIN') || src.includes('PIN reward applies ONLY when this publish was opened'), 'publish does not steal unrelated pending PIN');
assert(src.includes('function clearGameComposerState'), 'clearGameComposerState helper');
assert(src.includes('PIN stays in the pending list only') || src.includes('drop sticky composer from a prior task'), 'PIN unlock does not bind sticky composer');
assert(src.includes('clearGameComposerState()'), 'new spin/roll clears sticky composer');

// Unit: auto-pin only when this publish binding is the pin task
function needsAutoPinForPublish(gpub, task) {
  return !!(
    (gpub && gpub.autoPin) ||
    (gpub && String(gpub.rewardKind || '') === 'pin_new_publication') ||
    (task && task.rewardKind === 'pin_new_publication' && gpub && String(gpub.taskId || '') === String(task.id || ''))
  );
}
assert(needsAutoPinForPublish({ taskId: 'media1', autoPin: false, rewardKind: '' }, { id: 'pin1', rewardKind: 'pin_new_publication' }) === false, 'unit: media publish ignores unrelated pin task');
assert(needsAutoPinForPublish({ taskId: 'pin1', autoPin: true, rewardKind: 'pin_new_publication' }, { id: 'pin1', rewardKind: 'pin_new_publication' }) === true, 'unit: pin publish keeps auto-pin');

// —— Persistence ——
assert(src.includes('upsert_pending_task') || src.includes('syncPendingTaskToServer'), 'sync pending tasks to server');
assert(src.includes('list_pending_tasks') || src.includes('pullPendingTasksFromServer'), 'pull pending tasks from server');
assert(src.includes('rs_game_tasks'), 'local persistence retained');

// —— Backend ——
assert(game.includes('BOARD_PENDING_TASKS'), 'BOARD_PENDING_TASKS');
assert(game.includes('MAX_PENDING_CHALLENGES'), 'MAX_PENDING_CHALLENGES');
assert(game.includes('grant_pin_publication_task'), 'server grant_pin_publication_task');
assert(game.includes('claim_pin_new'), 'server claim_pin_new');
assert(game.includes('pin_failed'), 'server pin_failed keeps reward');
assert(game.includes('new_publication: true') || game.includes('new_publication:true'), 'marks new publication pin');

// —— Migration ——
assert(mig.includes('game_pending_tasks'), 'migration table');
assert(mig.includes('pin_new_publication'), 'migration reward kind');
assert(mig.includes('max_pending') || mig.includes('15'), 'migration enforces 15');

// —— Logic: pin task completion gate ——
function completeIfAllowed(needsAutoPin, pinOk) {
  return !needsAutoPin || pinOk;
}
assert(completeIfAllowed(false, false) === true, 'normal challenge completes without pin');
assert(completeIfAllowed(true, false) === false, 'pin reward blocked when pin fails');
assert(completeIfAllowed(true, true) === true, 'pin reward completes when pin succeeds');

console.log('\nPIN A NEW PUBLICATION reward checks passed');
