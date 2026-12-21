#!/usr/bin/env node
'use strict';
/**
 * Roulette confessions open the existing Wall Confessions panel.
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

assert(html.includes('id="wall-confessions-composer"'), 'Wall Confessions composer exists');
assert(app.includes('function openRouletteWallConfessionPanel'), 'roulette confession panel opener');
assert(app.includes('function isRouletteConfessTask'), 'roulette confess detector');

var fnStart = app.indexOf('function renderConfessSomethingLossTaskPanel');
assert(fnStart > 0, 'renderConfessSomethingLossTaskPanel present');
var fnEnd = app.indexOf('\n    async function submitConfessSomethingLossTask', fnStart);
assert(fnEnd > fnStart, 'submitConfess follows renderConfess panel');
var panelFn = app.slice(fnStart, fnEnd);
assert(panelFn.includes('isRouletteConfessTask(task)'), 'panel routes roulette confessions');
assert(panelFn.includes('openRouletteWallConfessionPanel(task)'), 'roulette confession opens Wall Confessions');
assert(!/try\{showPanel\('challenges'\)\}/.test(panelFn), 'confess panel never bare-remounts Games hub');

var openStart = app.indexOf('function openRouletteWallConfessionPanel');
var openFn = app.slice(openStart, openStart + 2200);
assert(openFn.includes("showPanel('wall')"), 'opener shows Wall');
assert(openFn.includes("setWallFilter('text')"), 'opener selects Confessions');
assert(openFn.includes('wall-confessions-composer'), 'opener targets the Confessions composer');
assert(openFn.includes('wallConfessionActiveQuestion'), 'opener sets the landed confession prompt');

assert(app.includes('onConfessionPublishedForLossTasks'), 'publishing a confession can complete the roulette task');
assert(app.includes("taskKind:opt.confession?'confess':''") || app.includes("taskKind:'confess'"), 'confession tasks use confess kind');

console.log('\nOK · roulette-confession-wall-panel');
