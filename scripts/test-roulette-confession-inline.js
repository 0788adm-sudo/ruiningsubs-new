#!/usr/bin/env node
'use strict';
/**
 * Ruin Roulette confession composer stays in-panel (no Games redirect).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.js');
var versioned = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile) && fs.existsSync(versioned)) appFile = versioned;
var app = fs.readFileSync(appFile, 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(html.includes('id="roulette-confession-composer"'), 'roulette confession composer host in HTML');
assert(html.includes('.roulette-result.is-confessing #btn-roulette-publish'), 'hides publish while composing');
assert(app.includes('function renderRouletteConfessionComposer'), 'inline roulette confession renderer');
assert(app.includes('function closeRouletteConfessionComposer'), 'close composer helper');
assert(app.includes('function isRouletteConfessTask'), 'roulette confess detector');

// Critical: roulette path must NOT call showPanel('challenges')
var fnStart = app.indexOf('function renderConfessSomethingLossTaskPanel');
assert(fnStart > 0, 'renderConfessSomethingLossTaskPanel present');
var fnEnd = app.indexOf('\n    async function submitConfessSomethingLossTask', fnStart);
assert(fnEnd > fnStart, 'submitConfess follows renderConfess panel');
var panelFn = app.slice(fnStart, fnEnd);
assert(panelFn.includes('isRouletteConfessTask(task)'), 'panel routes roulette to inline composer');
assert(panelFn.includes('renderRouletteConfessionComposer(task)'), 'panel calls inline composer');
assert(
  /if\(isRouletteConfessTask\(task\)\)\{[\s\S]*?return;[\s\S]*?(ensureGamesPlaySurface|showPanel\('challenges')/.test(panelFn),
  'non-roulette confess uses Games play surface only after roulette early-return'
);
assert(!/try\{showPanel\('challenges'\)\}/.test(panelFn), 'confess panel never bare-remounts Games hub');

var inlineStart = app.indexOf('function renderRouletteConfessionComposer');
var inlineEnd = app.indexOf('\n    function renderConfessSomethingLossTaskPanel', inlineStart);
var inlineFn = app.slice(inlineStart, inlineEnd > inlineStart ? inlineEnd : inlineStart + 3500);
assert(inlineFn.includes("showPanel('roulette')"), 'inline composer forces roulette panel');
assert(!inlineFn.includes("showPanel('challenges')"), 'inline composer never opens Games');
assert(inlineFn.includes('Publish confession') || inlineFn.includes('confess-task-submit'), 'publish confession button');
assert(inlineFn.includes('confess-task-text'), 'textarea for confession');
assert(inlineFn.includes('rs-confession-paper') || inlineFn.includes('rs-confession-q'), 'shows prompt/question UI');

assert(app.includes('publishTextAsConfession'), 'reuses WALL confession publish helper');
assert(app.includes("window.__savingConfessTask"), 'blocks duplicate concurrent publishes');
assert(app.includes('__lastConfessionDupKey'), 'blocks duplicate rapid submits');
assert(app.includes("rs_roulette_published"), 'marks spin published after confession');

assert(app.includes('ev.preventDefault();ev.stopPropagation()'), 'confession/roulette buttons stop navigation');
assert(app.includes('window.__rouletteConfessOpen'), 'tracks open composer state');
assert(
  app.includes('if(window.__rouletteConfessOpen)') && app.includes('setRouletteConfessingUi(true)'),
  'restoreRouletteChallengeUI preserves open composer'
);
assert(app.includes('closeRouletteConfessionComposer({restore:false})'), 'spin closes composer without leaving game');

console.log('\nOK · roulette-confession-inline');
