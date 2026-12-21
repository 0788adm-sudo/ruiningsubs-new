#!/usr/bin/env node
'use strict';
/**
 * Roulette confessions open an inline text box on the roulette panel.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(html.includes('id="roulette-confession-composer"'), 'roulette confession composer host exists');
assert(app.includes('function renderRouletteConfessionComposer'), 'inline roulette confession composer exists');
assert(app.includes('function isRouletteConfessTask'), 'roulette confess detector');

var fnStart = app.indexOf('function renderConfessSomethingLossTaskPanel');
assert(fnStart > 0, 'renderConfessSomethingLossTaskPanel present');
var fnEnd = app.indexOf('\n    async function submitConfessSomethingLossTask', fnStart);
assert(fnEnd > fnStart, 'submitConfess follows renderConfess panel');
var panelFn = app.slice(fnStart, fnEnd);
assert(panelFn.includes('isRouletteConfessTask(task)'), 'panel routes roulette confessions');
assert(panelFn.includes('renderRouletteConfessionComposer(task)'), 'roulette confession stays on the wheel');
assert(!panelFn.includes('openRouletteWallConfessionPanel(task)'), 'roulette confession does not leave for Wall');
assert(!/try\{showPanel\('challenges'\)\}/.test(panelFn), 'confess panel never bare-remounts Games hub');

var inlineStart = app.indexOf('function renderRouletteConfessionComposer');
var inlineFn = app.slice(inlineStart, inlineStart + 2800);
assert(inlineFn.includes("showPanel('roulette')"), 'inline composer stays on roulette');
assert(inlineFn.includes('confess-task-text'), 'inline composer has a confession text box');
assert(inlineFn.includes('Publish confession'), 'inline composer can publish');
assert(app.includes('renderRouletteConfessionComposer(rouAssigned)'), 'landing a confession opens the inline box');
assert(!app.includes('openRouletteWallConfessionPanel(rouAssigned)'), 'landing a confession does not open Wall');

assert(app.includes('onConfessionPublishedForLossTasks'), 'publishing a confession can complete the roulette task');
assert(app.includes("taskKind:opt.confession?'confess':''") || app.includes("taskKind:'confess'"), 'confession tasks use confess kind');

console.log('\nOK · roulette-confession-inline');
