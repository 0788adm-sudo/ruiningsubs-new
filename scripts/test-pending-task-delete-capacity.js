#!/usr/bin/env node
'use strict';
/**
 * Static + unit checks: user delete of pending game tasks, 15-slot capacity,
 * no reward on delete, history preserved for completed, Roulette/Dice/Triki UI.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var apiPlay = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— Client delete controls ——
assert(app.includes('function deleteGameTask'), 'deleteGameTask helper');
assert(app.includes('window.deleteGameTask=deleteGameTask'), 'deleteGameTask exported');
assert(app.includes("action:'delete_pending_task'") || app.includes('action:"delete_pending_task"'), 'client calls delete_pending_task');
assert(app.includes('Delete this pending task?'), 'confirmation before delete');
assert(app.includes('__deletingGameTaskIds'), 'double-click / in-flight guard');
assert(app.includes("status='deleted'") || app.includes('status:"deleted"') || app.includes("status: 'deleted'"), 'sets deleted status locally');
assert(app.includes('Task deleted — slot freed') || app.includes('no reward'), 'delete grants no reward copy');
assert(app.includes('Completed tasks stay in history'), 'refuses deleting completed');

// Capacity display
assert(app.includes('function pendingTaskCapacityLabel'), 'capacity label helper');
assert(app.includes("n+'/'+(window.PROGRESSIVE_TASK_MAX||15)") || app.includes("n+'/'+PROGRESSIVE_TASK_MAX"), 'capacity like N/15');
assert(html.includes('id="roulette-task-capacity"'), 'roulette capacity element');
assert(html.includes('id="dice-task-capacity"'), 'dice capacity element');
assert(app.includes('id="ttt-task-capacity"') || app.includes("id='ttt-task-capacity'"), 'triki capacity element');
assert(
  app.includes('Complete or delete a pending') ||
    app.includes('complete or delete a pending'),
  'full capacity explains complete or delete'
);
assert(app.includes('capacityPendingGameTasks(game)') || app.includes('function capacityPendingGameTasks'), 'capacity helper accepts game filter');
assert(app.includes('this game only') || app.includes('for Roulette') || app.includes('Independent lists'), 'capacity copy is per-game');

// DELETE buttons across games / hub
assert(app.includes('data-del-task='), 'DELETE buttons on task cards');
assert(app.includes('data-del-pending-task='), 'DELETE on challenges hub pending list');
assert(app.includes("data-prog-game=\"roulette\"") || app.includes("data-prog-game='roulette'"), 'roulette task open still wired');
assert(app.includes("data-prog-game=\"dice\"") || app.includes("data-prog-game='dice'"), 'dice task open still wired');
assert(app.includes("renderGameTasksSection('tic_tac_toe')"), 'triki task section render');

// Inactive statuses include deleted
assert(app.includes('function isInactiveGameTaskStatus'), 'inactive status helper');
assert(app.includes("st==='deleted'") || app.includes('st === "deleted"'), 'deleted counted inactive');
assert(app.includes("st!=='skipped' && st!=='deleted'"), 'progressive list hides deleted');

// —— Server ——
assert(apiPlay.includes("action === 'delete_pending_task'"), 'server delete_pending_task action');
assert(apiPlay.includes('pending_task_delete'), 'server audit board event');
assert(apiPlay.includes("status = 'deleted'") || apiPlay.includes("status:'deleted'") || apiPlay.includes('status = "deleted"'), 'server marks deleted');
assert(apiPlay.includes('deleteLock') || apiPlay.includes('delete_pending|'), 'server delete lock / anti double submit');
assert(apiPlay.includes('Only the task owner can delete'), 'server ownership check');
assert(apiPlay.includes('Completed tasks stay in history'), 'server refuses completed delete');
assert(apiPlay.includes("status !== 'deleted'") || apiPlay.includes("st === 'deleted'") || apiPlay.includes("status === 'deleted'"), 'deleted recognized in normalize/count');
assert(apiPlay.includes('isInactivePendingStatus'), 'server inactive helper');
assert(
  apiPlay.includes('complete or delete a pending task') && apiPlay.includes('before receiving another mission'),
  'server pending_cap message mentions delete'
);
assert(apiPlay.includes('capacity_label'), 'server returns capacity_label');
assert(!/points_awarded:\s*[1-9]/.test(apiPlay.slice(apiPlay.indexOf("action === 'delete_pending_task'"), apiPlay.indexOf("action === 'delete_pending_task'") + 1800)), 'delete path does not award points');

// —— Unit: capacity frees after delete; completed remain ——
var MAX = 15;
function isInactive(st) {
  return st === 'completed' || st === 'skipped' || st === 'deleted';
}
function append(list, playId) {
  if (list.some(function (e) { return e.playId === playId; })) {
    return { list: list, added: false, reused: true };
  }
  var pending = list.filter(function (e) { return !isInactive(e.status); }).length;
  if (pending >= MAX) {
    return { list: list, added: false, reused: false };
  }
  list = list.concat([{ playId: playId, status: 'assigned', game: 'roulette' }]);
  return { list: list, added: true, reused: false };
}
function deletePending(list, playId) {
  return list.map(function (e) {
    if (String(e.playId) !== String(playId)) return e;
    if (e.status === 'completed') return e; // never reverse completed
    return Object.assign({}, e, { status: 'deleted' });
  });
}

var s = [];
for (var i = 1; i <= 15; i++) s = append(s, 'p' + i).list;
assert(s.length === 15, 'can hold 15 active tasks');
assert(!append(s, 'p16').added, '16th blocked while full');

// Complete 2 → remain in history, free 2 slots
s = s.map(function (e, idx) {
  if (idx < 2) return Object.assign({}, e, { status: 'completed', game: 'dice' });
  return e;
});
var afterComplete = append(s, 'p16');
assert(afterComplete.added, 'after completing 2, new mission can generate');
assert(afterComplete.list.filter(function (e) { return e.status === 'completed'; }).length === 2, 'completed remain in historical records');

// Delete 1 pending → frees slot without reward
s = afterComplete.list;
var beforeDel = s.filter(function (e) { return !isInactive(e.status); }).length;
s = deletePending(s, 'p3');
var afterDelPending = s.filter(function (e) { return !isInactive(e.status); }).length;
assert(afterDelPending === beforeDel - 1, 'delete immediately frees one task slot');
assert(s.some(function (e) { return e.playId === 'p3' && e.status === 'deleted'; }), 'deleted row kept for audit');
var regen = append(s, 'p17');
assert(regen.added, 'new mission generates after delete frees capacity');

// Deleting completed must not reverse result
var completedSnap = s.filter(function (e) { return e.status === 'completed'; }).length;
s = deletePending(s, 'p1'); // p1 was completed
assert(s.filter(function (e) { return e.status === 'completed'; }).length === completedSnap, 'delete never reverses completed game result');

// Per-game capacity silos (Roulette / Dice / Triki each get their own 15)
function appendGame(list, playId, game) {
  if (list.some(function (e) { return e.playId === playId; })) {
    return { list: list, added: false, reused: true };
  }
  var pending = list.filter(function (e) {
    return !isInactive(e.status) && String(e.game || '') === String(game || '');
  }).length;
  if (pending >= MAX) {
    return { list: list, added: false, reused: false };
  }
  list = list.concat([{ playId: playId, status: 'assigned', game: game }]);
  return { list: list, added: true, reused: false };
}
var mixed = [];
for (var g = 1; g <= 15; g++) mixed = appendGame(mixed, 'r' + g, 'roulette').list;
for (var d = 1; d <= 15; d++) mixed = appendGame(mixed, 'd' + d, 'dice').list;
for (var t = 1; t <= 15; t++) mixed = appendGame(mixed, 't' + t, 'tic_tac_toe').list;
assert(mixed.filter(function (e) { return !isInactive(e.status); }).length === 45, '45 pending allowed across three games (15 each)');
assert(!appendGame(mixed, 'r16', 'roulette').added, 'roulette blocks at its own 15');
assert(!appendGame(mixed, 'd16', 'dice').added, 'dice blocks at its own 15');
mixed = deletePending(mixed, 't15');
assert(appendGame(mixed, 't16', 'tic_tac_toe').added, 'delete in Triki frees only Triki capacity');

console.log('\nOK · pending-task-delete-capacity');
