#!/usr/bin/env node
'use strict';
/**
 * Triki defeat confessions: 10 text-only prompts assigned on loss via confess_something.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('var RS_TRIKI_CONFESSION_QUESTIONS=['), 'Triki confession bank present');
assert(app.includes('function pickTrikiConfessionQuestion'), 'pickTrikiConfessionQuestion helper');
assert(app.includes('window.RS_TRIKI_CONFESSION_QUESTIONS=RS_TRIKI_CONFESSION_QUESTIONS'), 'Triki bank exported');
assert(app.includes('window.pickTrikiConfessionQuestion=pickTrikiConfessionQuestion'), 'picker exported');

var start = app.indexOf('var RS_TRIKI_CONFESSION_QUESTIONS=[');
assert(start > 0, 'bank start found');
var end = app.indexOf('];', start);
assert(end > start, 'bank closes');
var block = app.slice(start, end + 2);
var ids = block.match(/id:'triki_[a-z0-9_]+'/g) || [];
assert(ids.length === 10, 'exactly 10 Triki confession prompts (got ' + ids.length + ')');
assert(block.indexOf('actually felt inferior') >= 0, 'inferior-moment prompt present');
assert(block.indexOf('findom debt') >= 0 || block.indexOf('findom debt'.replace(' ', '')) >= 0 || /findom debt/i.test(block), 'findom debt prompt present');
assert(/it was just a game/i.test(block), 'not-just-a-game prompt present');

assert(app.includes("session.forceId='confess_something'"), 'Triki loss forces confess_something');
assert(app.includes('pickTrikiConfessionQuestion(session.id)'), 'Triki loss picks from Triki bank');
assert(app.includes("gameId:'tic_tac_toe'") && app.includes('confession:true'), 'Triki loss task marked confession');
assert(app.includes('ensureConfessSomethingAssignment(lossTask)'), 'Triki loss ensures confess assignment');
assert(
  app.includes("gid==='tic_tac_toe'") && app.includes('pickTrikiConfessionQuestion(task.sessionId'),
  'ensureConfess prefers Triki bank for tic_tac_toe'
);

// Roulette confessions still intact.
assert(app.includes("title:'Confession 31'"), 'roulette confession 31 retained');
assert(app.includes("title:'Confession 40'"), 'roulette confession 40 retained');
assert(app.includes("loss_task:'confess_something'") && app.includes('questionText:'), 'roulette confession mapping retained');

console.log('\nOK · triki-confession-tasks');
