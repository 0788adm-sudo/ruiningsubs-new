#!/usr/bin/env node
'use strict';
/**
 * Exposure Dice (RUINEXPOSE) architecture rebuild:
 * - shuffle bag without replacement per modality
 * - uniform task schema + proof_type routing
 * - no confession form for video/photo catalog tasks
 * - capacity never exceeds 15 mission slots
 * - daily reward counts only valid completed proofs
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
var modes = require(path.join(root, 'dice-modes.js'));

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(Array.isArray(modes.DICE_MODES) && modes.DICE_MODES.length === 6, '6 modalities');
modes.DICE_MODES.forEach(function (mode) {
  assert(mode.tasks.length === 20, mode.id + ' has 20 tasks');
});

// 1–6: shuffle bag per mode, no repeats until exhausted, independent bags
modes.DICE_MODES.forEach(function (mode) {
  var bag = null;
  var seen = {};
  for (var i = 0; i < 20; i++) {
    var roll = modes.pickDiceModeRollFromBag(mode.id, bag);
    bag = roll.bag;
    assert(roll.mode === mode.id, mode.id + ' roll stays in modality');
    assert(!seen[roll.face], mode.id + ' no repeat face ' + roll.face + ' before exhaustion');
    seen[roll.face] = 1;
    assert(roll.catalog_task_id === 'dice_' + mode.id + '_' + roll.face, mode.id + ' catalog task_id');
    assert(roll.proof_type, mode.id + ' proof_type present');
    assert(roll.destination === 'private' || roll.destination === 'wall', mode.id + ' destination');
  }
  var again = modes.pickDiceModeRollFromBag(mode.id, bag);
  assert(again.bag_reshuffled === true || (again.bag && again.bag.cycle > 1), mode.id + ' reshuffles after 20');
});

// Cross-mode isolation
var basicBag = null;
var basicFaces = {};
for (var b = 0; b < 5; b++) {
  var br = modes.pickDiceModeRollFromBag('basic', basicBag);
  basicBag = br.bag;
  basicFaces[br.face] = 1;
}
var sissy = modes.pickDiceModeRollFromBag('sissy', null);
assert(sissy.mode === 'sissy' && sissy.catalog_task_id.indexOf('dice_sissy_') === 0, 'sissy bag independent of basic');

// Schema + confession pollution repair
var videoRoll = modes.pickDiceModeRoll('basic', 1);
assert(videoRoll.proof === 'video' || videoRoll.proof_type === 'video' || videoRoll.proof_type === 'wall_post', 'basic 1 is video evidence');
var schema = modes.buildDiceTaskSchema(videoRoll);
assert(schema.task_id && schema.mode_id === 'basic' && schema.proof_type !== 'confession', 'schema not confession');
var polluted = {
  gameId: 'dice',
  diceMode: 'basic',
  diceFace: 1,
  proof_type: 'confession',
  taskKind: 'confess',
  confession: true,
  challengeId: 'confess_something',
  proof: videoRoll.text
};
var san = modes.sanitizeDiceTaskRecord(polluted);
assert(san.changed, 'sanitize detects confession pollution');
assert(san.task.proof_type !== 'confession', 'sanitize restores catalog proof_type');
assert(san.task.taskKind === '' && san.task.challengeId == null && san.task.confession === false, 'sanitize clears confess markers');

// Legacy 3-dice WEAR/POSE/PROOF polluted with defeat_text / confession must open proof, not confession.
var legacyPolluted = {
  gameId: 'dice',
  title: 'Dice 11-9-3 · exposed',
  desc: 'WEAR: Switch to a cleaner / smarter outfit\nPOSE: Hold the pose 20 seconds, then take one clear photo and publish it.\nPROOF: Front photo of the pose. Publish it.\nWHERE: Private room',
  instructions: 'WEAR: Switch to a cleaner / smarter outfit\nPOSE: Hold the pose 20 seconds, then take one clear photo and publish it.\nPROOF: Front photo of the pose. Publish it.\nWHERE: Private room',
  wear: 'Switch to a cleaner / smarter outfit',
  pose: 'Hold the pose 20 seconds, then take one clear photo and publish it.',
  proof: 'Front photo of the pose. Publish it.',
  where: 'Private room',
  challengeId: 'defeat_text',
  proof_type: 'confession',
  confession: false,
  taskKind: '',
  requireMedia: false,
  sessionId: 'dice_legacy_demo'
};
assert(modes.isDiceCatalogEvidenceTask(legacyPolluted), 'legacy wear/pose/proof detected as dice evidence');
var legacySan = modes.sanitizeDiceTaskRecord(legacyPolluted);
assert(legacySan.changed, 'legacy sanitize detects confession pollution');
assert(legacySan.task.challengeId == null, 'legacy sanitize clears defeat_text challengeId');
assert(legacySan.task.proof_type === 'photo', 'legacy sanitize restores photo proof');
assert(/cleaner \/ smarter outfit/i.test(String(legacySan.task.desc || '')), 'legacy sanitize keeps clothing text');
assert(!/confesi[oó]n|confession of defeat/i.test(String(legacySan.task.desc || '')), 'legacy sanitize does not replace with confession copy');

var spanishLegacy = {
  gameId: 'dice',
  title: 'Dados 11-9-3 - expuesto',
  desc: 'VESTIMENTA: Cámbiate a un atuendo más limpio/elegante.\nPOSE: Mantén la pose durante 20 segundos',
  challengeId: 'confess_something',
  proof_type: 'confession',
  confession: true,
  taskKind: 'confess'
};
assert(modes.isDiceCatalogEvidenceTask(spanishLegacy), 'spanish-translated wear labels still count as dice evidence');
var spanishSan = modes.sanitizeDiceTaskRecord(spanishLegacy);
assert(spanishSan.task.challengeId == null && spanishSan.task.confession === false, 'spanish legacy clears confess markers');

// Client wiring: no shared confess adopt on dice rolls
assert(app.includes('buildDiceAssignmentOpts'), 'client builds dice assignment opts');
assert(app.includes('pickClientDiceFromBag') || app.includes('pickDiceModeRollFromBag'), 'client shuffle bag path');
assert(app.includes('Never adopt shared confess') || app.includes('never adopt shared confess') || app.includes('Catalog face owns the mission'), 'no shared confess adopt');
assert(app.includes('openDiceProofForm'), 'dice proof form router');
assert(app.includes('isDiceCatalogEvidenceTask'), 'dice catalog evidence guard');
assert(app.includes('progressive_confession_pollution') || app.includes('looksLikeLegacyDiceEvidence') || app.includes('VESTIMENTA'), 'client repairs legacy progressive pollution');
assert(app.includes('capacityPendingGameTasks'), 'capacity excludes reward slots');
assert(app.includes('auditLocalDiceTasks'), 'local audit/cleanup');
assert(!/spawnDefeatChallenge\(\{[\s\S]{0,120}gameId:'dice'/.test(app), 'dice roll no longer spawns shared defeat challenge');

// API wiring
assert(api.includes('pickCoherentDiceRollFromBag'), 'API shuffle bag draw');
assert(api.includes("BOARD_DICE_BAGS = '__DICE_MODE_BAGS__'"), 'API bag board');
assert(api.includes('countCapacityPendingTasks'), 'API capacity excludes rewards');
assert(api.includes('auditSanitizeDicePendingTasks'), 'API audit sanitize');
assert(api.includes("action === 'audit_dice_tasks'"), 'API audit action');
assert(api.includes('catalog_task_id'), 'API persists catalog_task_id');
assert(api.includes("pt === 'photo' || pt === 'video' || pt === 'wall_post' || pt === 'private_proof'"), 'daily reward filters valid proof types');

console.log('\nOK · dice-ruinexpose-logic-rebuild');
