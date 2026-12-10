#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

// Mobile baselines must remain the default (no desktop override without min-width).
assert(
  /\.roulette-wheel-box\{[^}]*width:min\(92vw,340px\);height:min\(92vw,340px\)/.test(html),
  'mobile roulette wheel size preserved'
);
assert(/\.die\.d20\{width:88px;height:88px/.test(html), 'mobile d20 size preserved');
assert(/\.ttt-board\{[^}]*max-width:320px/.test(html), 'mobile ttt board max-width preserved');
assert(/\.ttt-cell\{[^}]*font-size:28px/.test(html), 'mobile ttt cell font preserved');

// Desktop-only two-column language shared by all three games.
assert(html.indexOf('rs-game-desktop-panel') >= 0, 'desktop panel class on games');
assert(html.indexOf('rs-g-stage-cluster') >= 0, 'stage cluster markup');
assert(/@media \(min-width:900px\)\{[\s\S]*#panel-roulette\.active\.rs-game-desktop-panel/.test(html), 'desktop roulette grid');
assert(/@media \(min-width:900px\)\{[\s\S]*#panel-dice\.active\.rs-game-desktop-panel/.test(html), 'desktop dice grid');
assert(/@media \(min-width:900px\)\{[\s\S]*#games-play\.rs-ttt-desktop \.rs-ttt-layout/.test(html), 'desktop ttt grid');

// Larger play surfaces on desktop breakpoints called out in the request.
assert(/min-width:1280px[\s\S]*roulette-wheel-box[\s\S]*580px/.test(html), '1280 roulette scale');
assert(/min-width:1440px[\s\S]*roulette-wheel-box[\s\S]*620px/.test(html), '1440 roulette scale');
assert(/min-width:1600px[\s\S]*roulette-wheel-box[\s\S]*660px/.test(html), '1600 roulette scale');
assert(/min-width:1920px[\s\S]*roulette-wheel-box[\s\S]*700px/.test(html), '1920 roulette scale');
assert(/#panel-dice \.die\.d20\{[\s\S]*width:168px/.test(html), 'desktop die enlarged');
assert(/#games-play\.rs-ttt-desktop \.ttt-cell[\s\S]*font-size:44px/.test(html), 'desktop ttt cells enlarged');

// PC regression: % height against indefinite parents flattens the wheel into a spindle.
assert(!/#panel-roulette \.roulette-wheel-box\{[^}]*height:min\(100%/.test(html), 'desktop wheel must not use height:min(100%,…)');
assert(/#panel-roulette \.roulette-wheel-box\{[^}]*aspect-ratio:1\s*\/\s*1/.test(html), 'desktop wheel uses aspect-ratio 1/1');
assert((html.match(/#panel-roulette \.roulette-wheel-box\{[^}]*aspect-ratio:1\s*\/\s*1/g) || []).length >= 5, 'all desktop wheel breakpoints keep aspect-ratio');

// JS presentation hooks only — game logic untouched.
assert(app.indexOf("span.className = 'roulette-seg-label'") >= 0, 'roulette labels use CSS class');
assert(app.indexOf('rs-ttt-layout') >= 0, 'ttt desktop layout wrapper');
assert(app.indexOf("classList.add('rs-ttt-desktop')") >= 0, 'ttt desktop class toggle');
assert(app.indexOf('class="ttt-board"') >= 0 || app.indexOf("class=\"ttt-board\"") >= 0, 'ttt board class');

assert(String(build.build) === '202612102230', 'build.json matches release');
assert(html.indexOf("var BUILD='202612102230'") >= 0, 'index build id');
assert(html.indexOf('/app.202612102145.p0.js') >= 0, 'chunk list still loads current app chunks');

console.log('OK games desktop layout');
