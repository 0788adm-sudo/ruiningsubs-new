#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8') + '\n' + fs.readFileSync(appFile, 'utf8');
function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

assert(
  html.includes("title.textContent='Publish Challenge'") || html.includes("title.textContent='New Post'"),
  'game proof opens Publish Challenge / New Post panel title'
);
assert(html.includes("btn.textContent='Publish'") || html.includes("btn:'Publish'"), 'Publish button label for proofs');
assert(html.includes('validateGameProofBeforePublish'), 'createPost gates on challenge validation');
assert(
  html.includes('isGameTimedPub && titleInput') || html.includes('window.__pendingGamePublish && titleInput'),
  'keeps generated challenge title on publish'
);
assert(html.includes('buildGameProofTags'), 'auto tags include game + challenge + match ids');
assert(html.includes('play:'), 'match/play id embedded in tags');
assert(html.includes('WHERE:'), 'dice WHERE included when present');
assert(html.includes("label:'ROULETTE'") || html.includes('Ruin Roulette'), 'Wall badge Roulette');
assert(html.includes("label:'TIC-TAC-TOE'") || html.includes('Tic-Tac-Toe'), 'Wall badge Tic-Tac-Toe');
assert(html.includes("label:'CHALLENGE'") || html.includes('Challenge'), 'Wall badge Challenge');
assert(html.includes('openGameTaskPublish'), 'all games route through openGameTaskPublish');
assert((html.match(/openGameTaskPublish\(/g) || []).length >= 4, 'openGameTaskPublish used across games');
assert(html.includes('__gameTimedPublish'), 'timed Feed publish flag for game proofs');
assert(html.includes('useTimedExpiry'), 'game proofs write Feed expires_at');

console.log('\nGame proof → New Post checks passed');
