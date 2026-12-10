#!/usr/bin/env node
'use strict';
/**
 * Mandatory Exposure Dice scenarios (logic-level):
 * 1 mode roll · 2 mode match · 3 proof form · 4 reload stable · 5 no-repeat 20
 * 6 mode isolation · 7 proof↔task_id · 8 complete counter · 9 delete frees · 10 cap 15
 */
var modes = require('../dice-modes.js');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// Minimal in-memory store mirroring client progressive + game-task rules.
function makeStore() {
  var tasks = [];
  var progressive = [];
  var bagByMode = {};
  var MAX = 15;
  function capacityCount() {
    return tasks.filter(function (t) {
      if (!t || t.status === 'completed' || t.status === 'skipped' || t.status === 'deleted') return false;
      if (t.rewardKind === 'pin_new_publication' || t.autoPin) return false;
      return true;
    }).length;
  }
  function roll(modeId) {
    var bag = bagByMode[modeId] || null;
    var roll = modes.pickDiceModeRollFromBag(modeId, bag);
    bagByMode[modeId] = roll.bag;
    delete roll.bag;
    return roll;
  }
  function assign(modeId, playId) {
    if (capacityCount() >= MAX) return { ok: false, error: 'pending_cap', capacity: capacityCount() + '/' + MAX };
    var existing = tasks.filter(function (t) {
      return t.sessionId === playId && t.status !== 'deleted' && t.status !== 'skipped';
    })[0];
    if (existing) return { ok: true, reused: true, task: existing, capacity: capacityCount() + '/' + MAX };
    var r = roll(modeId);
    var schema = modes.buildDiceTaskSchema(r, { status: 'assigned' });
    var task = Object.assign({
      id: 'gt_' + playId,
      gameId: 'dice',
      sessionId: playId,
      status: 'assigned',
      postId: null,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }, schema);
    tasks.unshift(task);
    progressive.unshift({ playId: playId, taskId: task.id, mode_id: task.mode_id, status: 'assigned' });
    return { ok: true, reused: false, task: task, roll: r, capacity: capacityCount() + '/' + MAX };
  }
  function openForm(taskId) {
    var task = tasks.filter(function (t) { return t.id === taskId; })[0];
    if (!task) return null;
    var san = modes.sanitizeDiceTaskRecord(task);
    task = san.task;
    var isConfess = task.proof_type === 'confession' || task.taskKind === 'confess' || task.confession === true;
    return {
      task: task,
      form: isConfess ? 'confession' : (task.proof_type === 'video' ? 'video' : (task.proof_type === 'wall_post' ? 'wall_post' : 'photo')),
      proof_type: task.proof_type
    };
  }
  function complete(taskId, postId) {
    var task = tasks.filter(function (t) { return t.id === taskId; })[0];
    if (!task || !postId) return null;
    task.status = 'completed';
    task.postId = postId;
    task.completed_at = Date.now();
    return task;
  }
  function remove(taskId) {
    var task = tasks.filter(function (t) { return t.id === taskId; })[0];
    if (!task) return null;
    task.status = 'deleted';
    return task;
  }
  function dailyCount() {
    return tasks.filter(function (t) {
      return t.status === 'completed' && t.postId && t.proof_type !== 'confession' && t.gameId === 'dice';
    }).length;
  }
  return { assign: assign, openForm: openForm, complete: complete, remove: remove, capacityCount: capacityCount, dailyCount: dailyCount, tasks: function () { return tasks.slice(); }, bags: function () { return bagByMode; } };
}

var store = makeStore();

// 1 + 2: select mode and roll; result belongs to that mode
var a1 = store.assign('basic', 'play_1');
assert(a1.ok && a1.task.mode_id === 'basic', '1/2 roll belongs to selected modality');
assert(a1.task.task_id === 'dice_basic_' + a1.task.diceFace, 'catalog task_id matches face');

// 3: open task → correct form (never confession for video/photo)
var form1 = store.openForm(a1.task.id);
assert(form1.form !== 'confession', '3 form is not confession');
assert(form1.proof_type === a1.task.proof_type, '3 form follows proof_type');

// 4: reload / re-assign same playId does not create a new assignment
var a1b = store.assign('basic', 'play_1');
assert(a1b.reused && a1b.task.id === a1.task.id, '4 reload reuses same assignment');
assert(store.tasks().filter(function (t) { return t.sessionId === 'play_1' && t.status !== 'deleted'; }).length === 1, '4 no duplicate for play');

// 5: generate many tasks — no face repeat until 20 exhausted (bag level)
var faces = {};
var bag = null;
for (var i = 0; i < 20; i++) {
  var r = modes.pickDiceModeRollFromBag('toilet', bag);
  bag = r.bag;
  assert(!faces[r.face], '5 no repeat toilet face ' + r.face);
  faces[r.face] = 1;
}
assert(Object.keys(faces).length === 20, '5 exhausted all 20 toilet faces');

// 6: change modality → own set
var sissy = store.assign('sissy', 'play_sissy');
assert(sissy.ok && sissy.task.mode_id === 'sissy' && sissy.task.task_id.indexOf('dice_sissy_') === 0, '6 sissy uses own catalog');

// 7: proof linked to task_id
var opened = store.openForm(sissy.task.id);
assert(opened.task.task_id === sissy.task.task_id && opened.task.catalog_task_id === sissy.task.catalog_task_id, '7 proof bound to task_id');

// 8: complete updates daily counter
var before = store.dailyCount();
store.complete(sissy.task.id, 'post_99');
assert(store.dailyCount() === before + 1, '8 completed proof increments daily counter');
assert(store.dailyCount() === store.tasks().filter(function (t) { return t.status === 'completed' && t.postId; }).length, '8 only completed+posted count');

// 9: delete frees capacity
var beforeCap = store.capacityCount();
store.remove(a1.task.id);
assert(store.capacityCount() === beforeCap - 1, '9 delete frees capacity');

// 10: hard stop at 15
store = makeStore();
for (var n = 0; n < 15; n++) {
  var ax = store.assign('basic', 'cap_' + n);
  assert(ax.ok, '10 fill slot ' + (n + 1));
}
assert(store.capacityCount() === 15, '10 capacity exactly 15/15');
var blocked = store.assign('basic', 'cap_overflow');
assert(!blocked.ok && blocked.error === 'pending_cap', '10 reject 16th mission');
assert(store.capacityCount() === 15, '10 still 15 after rejected overflow');

// Bonus: polluted video task never opens confession
var polluted = modes.sanitizeDiceTaskRecord({
  gameId: 'dice', diceMode: 'basic', diceFace: 1,
  proof_type: 'confession', taskKind: 'confess', confession: true, challengeId: 'confess_something'
});
assert(polluted.task.proof_type !== 'confession' && polluted.task.challengeId == null, 'confession bug repaired for video catalog face');

console.log('\nOK · dice-mandatory-scenarios');
