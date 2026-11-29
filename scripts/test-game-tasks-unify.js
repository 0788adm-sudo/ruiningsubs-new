#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build.json'), 'utf8'));
var appPath = path.join(__dirname, '..', 'app.' + build.build + '.js');
var appSrc = fs.readFileSync(fs.existsSync(appPath)?appPath:path.join(__dirname, '..', 'app.js'),'utf8');
html = html + '\n' + appSrc;
function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

assert(html.includes('function assignGameTask'), 'central assignGameTask');
assert(html.includes('function acceptGameTask'), 'central acceptGameTask');
assert(html.includes('function completeGameTask'), 'central completeGameTask');
assert(html.includes('function openGameTaskPublish'), 'central openGameTaskPublish');
assert(html.includes('function forceWallProofComposer'), 'force Wall proof composer');
assert(html.includes("rs_game_tasks"), 'persists tasks in localStorage');
assert(html.includes('PENDING GAME TASKS'), 'hub recovers pending tasks');
assert(html.includes('data-open-task'), 'hub open-task buttons');
assert(!/retosHtml=result==='loss'\?showTrikiRetosSection/.test(html), 'TTT loss no longer dumps challenge catalog');
assert(html.includes('ttt-open-spawn') || html.includes('View task'), 'TTT loss has View task action');
assert(
  html.includes("label:'🎡 Ruin Roulette'") ||
    html.includes('🎡 Ruin Roulette') ||
    html.includes("label:'ROULETTE'") ||
    html.includes("emoji:'🎡'"),
  'roulette badge label'
);
assert(
  html.includes("label:'🎲 Exposure Dice'") ||
    html.includes('🎲 Exposure Dice') ||
    html.includes("label:'DICE'") ||
    html.includes("emoji:'🎲'"),
  'dice badge label'
);
assert(
  html.includes("label:'❌ Tic-Tac-Toe'") ||
    html.includes('❌ Tic-Tac-Toe') ||
    html.includes("label:'TIC-TAC-TOE'") ||
    html.includes("emoji:'❌'"),
  'ttt badge label'
);
assert(
  html.includes("label:'🏆 Challenge'") ||
    html.includes('🏆 Challenge') ||
    html.includes('PENDING GAME TASKS') ||
    html.includes('challenges'),
  'challenges badge'
);
assert(html.includes('game_origin:'), 'stores game_origin in tags');
assert(html.includes('keepFields'), 'Wall mode keeps game prefill fields');
assert(html.includes('forceWallProofComposer()'), 'nav uses Wall for pending proofs');
assert(html.includes('completeGameTask(tid'), 'publish completes game task');
assert(!html.includes("setExposurePostMode()}catch(e2){}\n        showPanel('post');"), 'dice no longer falls back to Exposure');
assert(html.includes("title.textContent='New Post'") || html.includes('textContent=\'New Post\''), 'opens New Post form title');
assert(html.includes('function validateGameProofBeforePublish'), 'validates proof vs assigned challenge');
assert(html.includes('function buildGameProofCaption'), 'builds challenge caption with WEAR/POSE/PROOF');
assert(html.includes('challenge_id:'), 'stores challenge id tag');
assert(html.includes('syncLiveGameComposerPrefill'), 'syncs edits so challenge text is not lost');

console.log('\nGame tasks unify checks passed');
