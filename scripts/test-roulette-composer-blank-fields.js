#!/usr/bin/env node
'use strict';
/**
 * Roulette proof tasks must not be copied into the public Title / Description fields.
 * The task text stays in the challenge note; the publisher writes the post.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var start = app.indexOf('function openGameTaskPublish');
assert(start > 0, 'openGameTaskPublish present');
var end = app.indexOf('function updatePostPanelBackBtn', start);
var fn = app.slice(start, end > start ? end : start + 8000);
assert(fn.includes("rouletteProof=String(task.gameId||'')==='roulette' && !isPinReward"), 'roulette proof composer is detected');
assert(fn.includes("rouletteProof?'':task.title"), 'roulette proof leaves Title empty');
assert(fn.includes("rouletteProof?'':caption"), 'roulette proof leaves Description empty');
assert(fn.includes('write your own title and description'), 'challenge note keeps the roulette task visible');
assert(fn.includes("title:isPinReward?'PIN A NEW PUBLICATION'"), 'pin reward title prefill stays');
assert(!fn.includes("title:isPinReward?'PIN A NEW PUBLICATION':task.title"), 'non-pin title is no longer always the task title');

assert(!app.includes("instructions:('Roulette task: '+(opt.title||'')"), 'spin instructions do not prefix Roulette task');
assert(!app.includes("var caption = 'Roulette task: '+(opt.title||'')"), 'publish caption does not prefix Roulette task');

console.log('\nOK · roulette-composer-blank-fields');
