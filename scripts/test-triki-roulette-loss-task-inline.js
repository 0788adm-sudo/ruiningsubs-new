#!/usr/bin/env node
'use strict';
/**
 * Guards: losing Triki / Roulette must open the assigned task in-place,
 * never bounce to the Games hub via showPanel('challenges') remounts.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.js');
var versioned = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile) && fs.existsSync(versioned)) appFile = versioned;
var app = fs.readFileSync(appFile, 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('function ensureGamesPlaySurface'), 'ensureGamesPlaySurface helper');
assert(app.includes("showPanel('challenges',{skipHub:true})"), 'skipHub option used for play surfaces');
assert(app.includes("!(opts&&opts.skipHub)"), 'showPanel respects skipHub for games/challenges');
assert(app.includes("try{__rsChallengeView='play'}catch(eV){}"), 'showGamePlay marks play view');

// Loss-task panels must not remount hub via bare showPanel('challenges')
function panelSlice(fnName) {
  var start = app.indexOf('function ' + fnName);
  assert(start > 0, fnName + ' present');
  var end = app.indexOf('\n    function ', start + 10);
  if (end < 0) end = start + 2500;
  return app.slice(start, end);
}

['renderCommentPostsLossTaskPanel', 'renderConfessSomethingLossTaskPanel', 'renderHumiliatingAnswerLossTaskPanel', 'renderSelfConfirmLossTaskPanel'].forEach(function (fn) {
  var body = panelSlice(fn);
  // Roulette confession path may still mention challenges in comments; bare remount call is forbidden.
  assert(!/try\{showPanel\('challenges'\)\}/.test(body), fn + ' does not bare-remount Games hub');
  assert(body.includes('ensureGamesPlaySurface') || body.includes('skipHub') || body.includes("showPanel('roulette')"), fn + ' uses play surface or roulette inline');
});

// Hub refresh guards while in play
assert(
  /pullPendingTasksFromServer[\s\S]{0,220}__rsChallengeView==='hub'/.test(app),
  'pending-task sync only remounts hub when view is hub'
);
assert(
  /function refreshGameTaskPanels[\s\S]{0,800}__rsChallengeView==='hub'/.test(app),
  'refreshGameTaskPanels does not remount hub during play'
);

// Triki auto-opens loss task
var finishStart = app.indexOf('async function finishTtt');
assert(finishStart > 0, 'finishTtt present');
var finishEnd = app.indexOf('window.RS_GAME_REGISTRY=RS_GAME_REGISTRY', finishStart);
var finishFn = app.slice(finishStart, finishEnd > finishStart ? finishEnd : finishStart + 14000);
assert(/result==='loss'\s*&&\s*lossTask/.test(finishFn), 'finishTtt auto-opens on loss with assigned task');
assert(finishFn.includes('openGameTaskPublish(lossTask)'), 'finishTtt calls openGameTaskPublish for loss task');
assert(/!trikiIsCoins\s*&&\s*!trikiIsPin/.test(finishFn), 'Triki loss auto-open skips pin/coin prize CTAs');

// Roulette auto-opens non-prize progressive task
assert(app.includes('var rouAssigned=registerProgressivePlayTask'), 'roulette stores progressive assignment');
assert(
  /rouAssigned[\s\S]{0,500}openGameTaskPublish\(rouAssigned\)/.test(app),
  'roulette auto-opens assigned task after spin'
);
assert(
  /rouAssigned[\s\S]{0,220}__rouletteAccepted/.test(app),
  'roulette marks spin accepted before auto-open'
);

console.log('\nOK · triki-roulette-loss-task-inline');
