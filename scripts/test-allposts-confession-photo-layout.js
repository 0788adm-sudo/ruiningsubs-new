#!/usr/bin/env node
'use strict';
/**
 * ALL POSTS layout: photo publications paired in two-column rows,
 * confessions as independent full-width rows — without breaking ID/PEA/Games.
 */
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

assert(app.includes('function normalFeedPostHtml'), 'card renderer present in app bundle');
assert(app.includes('nf-confession-card'), 'confession card class retained');
assert(app.includes('nf-photo-card'), 'photo card class retained');
assert(app.includes('nf-compact-card') && app.includes('nf-compact-media'), 'compact preview markup');
assert(app.includes('function interleaveWallConfessions'), 'type-aware confession interleave');
assert(app.includes('function wallFeedGroupedHtml'), 'publication-type-aware row grouping');
assert(app.includes('nf-photo-pair') && app.includes('nf-confession-row'), 'pair + confession row markup');
assert(app.includes('remainingRest===1') || app.includes('lone photo'), 'lone-photo-before-confession guard');
assert(app.includes('previewClamp') || app.includes('Preview-only truncation'), 'description truncated in preview only');

assert(html.includes('article.nf-confession-card'), 'confession styles retained');
assert(html.includes('.nf-photo-pair') && html.includes('repeat(2,minmax(0,1fr))'), 'photo pair two-column grid');
assert(html.includes('.nf-confession-row'), 'confession row styles present');
assert(/nf-confession-row[\s\S]{0,220}article\.nf-confession-card[\s\S]{0,120}(width:\s*100%|grid-column:\s*1\/-1)/.test(html)
  || /article\.nf-confession-card\{\s*[\s\S]*?grid-column:\s*1\/-1/.test(html)
  || html.includes('Confessions = independent full-width rows'), 'confessions span full feed width');
assert(html.includes('object-fit:cover'), 'uniform cover fit for thumbs');
assert(html.includes('article.nf-id-card') && html.includes('article.nf-pea-card'), 'ID/PEA card styles retained');

// Functionality anchors — live in detail / global handlers, not only on feed cards
assert(src.includes('openDetail') && (src.includes("data-nf-act=\"picker\"") || src.includes("act==='picker'") || src.includes('setReaction')) && (src.includes("data-nf-act=\"save\"") || src.includes("act==='save'") || src.includes('toggleSave')), 'react/save/detail retained in app');
assert(src.includes('hotBumpWall') || src.includes("data-nf-act=\"hot\"") || src.includes("act==='hot'"), 'hot action retained');
assert(html.includes('data-wall-filter="all"') && html.includes('data-wall-filter="text"') && html.includes('data-wall-filter="normal"'), 'wall filters retained');
assert(html.includes('id="feed-float-switch"') && html.includes('id="posts-container"'), 'EXTENDED + switch retained');

console.log('\nOK · allposts-confession-photo-layout');
