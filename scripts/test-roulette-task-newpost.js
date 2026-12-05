#!/usr/bin/env node
'use strict';
/**
 * Static checks: Ruin Roulette task picker ↔ New Post integration.
 * Does not alter spin economy — only navigation / selection / prefill / back.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var src = html + '\n' + app;
function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

assert(html.includes('id="roulette-task-picker"'), 'roulette task picker container');
assert(html.includes('id="roulette-task-list"'), 'roulette task list');
assert(app.includes('function pendingRouletteTasks'), 'pendingRouletteTasks helper');
assert(app.includes('function selectRouletteTask') || app.includes('function selectProgressiveTask'), 'selectRouletteTask / selectProgressiveTask opens selected task');
assert(app.includes('function renderRouletteTaskPicker'), 'renderRouletteTaskPicker UI');
assert(app.includes('function restoreRouletteChallengeUI'), 'restoreRouletteChallengeUI keeps result');
assert(app.includes('function backFromGameComposer'), 'backFromGameComposer returns to game');
assert(app.includes('function updatePostPanelBackBtn'), 'updatePostPanelBackBtn shows ←');
assert(html.includes('id="btn-post-back"'), 'New Post back button in panel header');
assert(app.includes("openRoulette({restore:true})"), 'back restores roulette context');
assert(app.includes("window.__composerReturn"), 'composer return context');
assert(app.includes('rs_composer_return'), 'persists composer return in localStorage');
assert(src.includes('data-roulette-task') || src.includes('data-prog-task'), 'task buttons are interactive');
assert(html.includes('choosing a task does not use another spin') || app.includes('choosing a task does not use another spin') || app.includes('Selecting this does not use another spin'), 'UX copy: select ≠ spin');
assert(app.includes("permanent:!!(task.permanent||delTier==='permanent')") || app.includes("permanent:!!(task.permanent||delTier===\"permanent\")"), 'pending publish keeps permanent flag');
assert(app.includes("free_delete:!!(task.free_delete||delTier==='deletable')") || app.includes('free_delete:!!(task.free_delete||delTier===\'deletable\')'), 'pending publish keeps free_delete flag');
assert(app.includes('deletion_tier:delTier||'), 'pending publish keeps deletion_tier');
assert(app.includes('permanent:!!opt.permanent'), 'last challenge persists permanent');
assert(app.includes('free_delete:!!opt.free_delete'), 'last challenge persists free_delete');
assert(app.includes('try{renderRouletteTaskPicker()}catch(e){}'), 'spin settle refreshes task picker');
assert(app.includes('if(rouletteSpinning)'), 'openRoulette only hides result while spinning');
assert(app.includes('restoreRouletteChallengeUI()'), 'openRoulette restores challenge UI');
assert(app.includes('GAME_FREE_USES=3'), 'keeps 3 free spins');
assert(app.includes('GAME_FREE_RECOVERY_MS=24*60*60*1000'), 'keeps 24h recovery');
assert(app.includes('function assignGameTask'), 'reuses central assignGameTask');
assert(app.includes('function openGameTaskPublish'), 'reuses openGameTaskPublish');
assert(app.includes('completeGameTask(tid') || app.includes('completeGameTask(task.id'), 'publish still completes task');
assert(!/function spinRoulette[\s\S]{0,200}selectRouletteTask/.test(app), 'select path is separate from spinRoulette definition start');
assert(app.includes('Selecting a task never consumes a spin') || app.includes('Selecting never consumes a play'), 'comment documents no spin on select');

console.log('\nRoulette task ↔ New Post integration checks passed');
