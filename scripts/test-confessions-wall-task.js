#!/usr/bin/env node
'use strict';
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
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— Wall: TEXTS → CONFESSIONS (same filter key, restored chip) ——
var wallBar = html.slice(html.indexOf('id="wall-filter-bar"'), html.indexOf('id="wall-filter-bar"') + 2200);
assert(wallBar.includes('data-wall-filter="text"') && wallBar.includes('>CONFESSIONS<'), 'CONFESSIONS chip in Wall filter bar');
assert(!/>TEXTS</.test(wallBar) && !/>Text</.test(wallBar), 'TEXTS / Text label removed from chip');
assert(wallBar.includes('data-wall-filter="all"') && wallBar.includes('data-wall-filter="tasks"'), 'ALL + GAMES chips retained');
assert(wallBar.includes('data-wall-filter="normal"') && wallBar.includes('>POSTS<') && !wallBar.includes('data-wall-filter="timed"'), 'POSTS retained; TIMED chip removed');
assert(wallBar.indexOf('data-wall-filter="tasks"') < wallBar.indexOf('data-wall-filter="normal"') && wallBar.indexOf('data-wall-filter="normal"') < wallBar.indexOf('data-wall-filter="id_pea"'), 'order GAMES → POSTS → ID / PEA');
assert((wallBar.match(/data-wall-filter="/g) || []).length === 6, 'exactly 6 wall filter chips');
assert(
  app.includes("allowed=['all','tasks','id_pea','normal','text','videos','prints']") ||
  app.includes("allowed=['all','tasks','id_pea','normal','text','videos']") ||
  app.includes("allowed=['all','tasks','id_pea','normal','text']"),
  'setWallFilter allowlist includes text/confessions (no timed)'
);
assert(app.includes('rs_wall_filters_v5'), 'filters v5 migration for confessions');
assert(app.includes('rs_wall_filters_v6'), 'filters v6 migration drops TIMED chip');
assert(app.includes("cat-text\">CONFESSION</span>") || app.includes("cat-text\">CONFESSION"), 'badge reads CONFESSION');
assert(app.includes("text:'No confessions yet"), 'empty state copy for confessions');

// Separation: confessions not mixed into regular / games
assert(/function isWallNormalPost\(p\)\{[\s\S]{0,700}isConfessionTaggedPost/.test(app), 'POSTS exclude confessions');
assert(/function isGameTaskWallPost\(p\)\{[\s\S]{0,700}confession/.test(app), 'games filter excludes confession tags');
assert(app.includes("filter==='text'||filter==='confessions'||filter==='confession'"), 'matchesWallFilter confessions aliases');

// —— Games: still exactly 3 live main games ——
assert(app.includes("var allowedGames={roulette:1,dice:1,tic_tac_toe:1}"), 'only 3 main games in hub');
assert(app.includes(".slice(0,3)"), 'hub still slices to 3 featured games');
assert(!/allowedGames=\{[^}]*confession/.test(app), 'confession is not a 4th game');
assert(app.includes('CONFESSION TASK') && (app.includes('data-open-ch="confession_write"') || app.includes('btn-games-open-confessions')), 'confessions task card in Games hub');
assert(app.includes('Guest · anonymous') || app.includes('No account required'), 'guests can publish confessions without login CTA');
assert(!/Login to publish/.test(app) || app.includes('btn-games-open-confessions'), 'Games hub no longer forces LOGIN for confessions');

// —— Confession task system ——
assert(app.includes('var RS_CONFESSION_QUESTIONS=['), 'configurable confession questions');
assert(app.includes('How many years ago did you get started?'), 'sample question present');
assert(app.includes('What have you never dared to confess publicly?'), 'sample question present');
assert(app.includes("proof_type:'confession'") && app.includes('confession:true'), 'confession challenge defs');
assert(/id:'defeat_text'[\s\S]{0,400}proof_type:'confession'/.test(app), 'defeat_text transformed into confession task');
assert(app.includes('function renderConfessionPaper') && app.includes('function publishConfessionTask'), 'paper UI + publish helpers');
assert(app.includes('Write your confession here…') || app.includes("Write your confession here..."), 'paper placeholder');
assert(app.includes('PUBLISH CONFESSION'), 'explicit publish button');
assert(app.includes("tags=['normal_feed','confession','confessions','wall_text','confession_post'"), 'publishes via existing text-post tags');
assert(app.includes("setWallFilter('text')"), 'refreshes Wall → Confessions after publish');
assert(app.includes('isConfessionChallenge'), 'confession detector');

// —— PRINT · PUBLIC EXPOSURE redesign ——
assert(html.includes('id="btn-banner-print"') && html.includes('PRINT · PUBLIC EXPOSURE'), 'PRINT wording + id retained');
assert(/id="rs-board-black"[\s\S]*#btn-banner-print[\s\S]*border:1px solid #2a2a2a/i.test(html), 'print chip stays a flat board border');
assert(/id="rs-board-black"[\s\S]*#btn-banner-print[\s\S]*box-shadow:none/i.test(html), 'print chip has no glow');
assert(/id="rs-board-black"[\s\S]*#btn-banner-print[\s\S]*animation:none/i.test(html), 'print chip does not pulse');

// Paper surface styles
assert(html.includes('.rs-confession-paper') && html.includes('.rs-confession-publish'), 'paper UI styles present');

console.log('\nOK · confessions-wall-task');
