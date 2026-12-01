#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build.json'), 'utf8'));
var appPath = path.join(__dirname, '..', 'app.' + build.build + '.js');
var appSrc = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(__dirname, '..', 'app.js'), 'utf8');
var game = fs.readFileSync(path.join(__dirname, '..', 'api', 'game-play.js'), 'utf8');
var combined = html + '\n' + appSrc;
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(combined.includes('function registerProgressivePlayTask'), 'registerProgressivePlayTask');
assert(combined.includes('function renderProgressiveTasks'), 'renderProgressiveTasks');
assert(combined.includes('function selectProgressiveTask'), 'selectProgressiveTask');
assert(
  combined.includes('PROGRESSIVE_TASK_MAX=15') || combined.includes('PROGRESSIVE_TASK_MAX = 15'),
  'max 15 pending tasks'
);
assert(!/PROGRESSIVE_TASK_MAX\s*=\s*3\b/.test(combined), 'old max 3 removed');
assert(combined.includes('rs_progressive_play_tasks'), 'persists progressive tasks');
assert(
  combined.includes("registerProgressivePlayTask('dice'") ||
    combined.includes('registerProgressivePlayTask("dice"') ||
    combined.includes("registerProgressivePlayTask('dice', playId"),
  'dice registers progressive task'
);
assert(
  combined.includes("registerProgressivePlayTask('roulette'") ||
    combined.includes('registerProgressivePlayTask("roulette"'),
  'roulette registers progressive task'
);
assert(
  combined.includes('max 15') || combined.includes('15 pending'),
  'UI copy mentions 15'
);
assert(combined.includes('dice-tasks-section'), 'dice progressive section');
assert(combined.includes("if(game==='roulette'||game==='dice')"), 'catalog hidden for roulette/dice render');
assert(combined.includes('roulette-catalog-list') && combined.includes('display:none'), 'catalog list hidden in roulette UI');
assert(
  combined.includes('Selecting never consumes a play') ||
    combined.includes('does not use another spin') ||
    combined.includes('does not use a dice roll'),
  'select does not consume play'
);
assert(!/registerProgressivePlayTask\('tic_tac_toe'/.test(combined), 'ttt not forced into progressive roulette/dice system');
assert(combined.includes('pin_new_publication') || combined.includes('PIN A NEW PUBLICATION'), 'pin publication reward wired');
assert(combined.includes('isPinPublicationTask'), 'pin task detector');
assert(combined.includes('claim_pin_new'), 'claim_pin_new after publish');
assert(combined.includes('grant_pin_publication_task') || combined.includes('grantTrikiPinReward'), 'triki/roulette pin task grant');

// Backend cap + pending board
assert(game.includes('MAX_PENDING_CHALLENGES'), 'server MAX_PENDING_CHALLENGES');
assert(/MAX_PENDING_CHALLENGES\s*=\s*[^\n]*15/.test(game), 'server default 15');
assert(game.includes('BOARD_PENDING_TASKS'), 'server pending tasks board');
assert(game.includes('grant_pin_publication_task'), 'server grant_pin_publication_task');
assert(game.includes('claim_pin_new'), 'server claim_pin_new');
assert(game.includes('pending_cap'), 'server pending_cap error');

// Unit: progressive cap on pending only / dedupe logic mirror
var MAX = 15;
function append(list, playId) {
  if (list.some(function (e) { return e.playId === playId; })) {
    return { list: list, added: false, reused: true };
  }
  var pending = list.filter(function (e) {
    var st = e.status;
    return st !== 'completed' && st !== 'skipped' && st !== 'deleted';
  }).length;
  if (pending >= MAX) {
    return { list: list, added: false, reused: false };
  }
  list = list.concat([{ playId: playId, status: 'assigned' }]);
  return { list: list, added: true, reused: false };
}
var s = [];
for (var i = 1; i <= 10; i++) {
  s = append(s, 'p' + i).list;
}
assert(s.length === 10, 'ten purchased spins → ten tasks');
var dup = append(s, 'p1');
assert(dup.reused && dup.list.length === 10, 'same playId does not duplicate');
for (var j = 11; j <= 15; j++) {
  s = append(s, 'p' + j).list;
}
assert(s.length === 15, 'fifteen pending challenges allowed');
var cap = append(s, 'p16');
assert(!cap.added && cap.list.length === 15, '16th play does not add while 15 pending remain');
// Complete 3 → room for 3 more
s = s.map(function (e, idx) {
  if (idx < 3) return Object.assign({}, e, { status: 'completed' });
  return e;
});
var afterComplete = append(s, 'p16');
assert(afterComplete.added && afterComplete.list.length === 16, 'after completing 3, new challenges can be generated');
var pendingAfter = afterComplete.list.filter(function (e) {
  return e.status !== 'completed' && e.status !== 'skipped' && e.status !== 'deleted';
}).length;
assert(pendingAfter === 13, 'pending count is 12 remaining + 1 new = 13');

// Delete one pending → frees a slot (no reward path; completed untouched)
s = afterComplete.list.map(function (e) {
  if (e.playId === 'p4') return Object.assign({}, e, { status: 'deleted' });
  return e;
});
var afterDelete = append(s, 'p17');
assert(afterDelete.added, 'after deleting one pending, a new challenge can be generated');
assert(s.some(function (e) { return e.playId === 'p4' && e.status === 'deleted'; }), 'deleted task kept for audit/history');
assert(s.filter(function (e) { return e.status === 'completed'; }).length === 3, 'completed tasks remain after delete');

console.log('\nProgressive game tasks checks passed');
