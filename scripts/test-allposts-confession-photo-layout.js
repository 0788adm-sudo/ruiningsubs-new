#!/usr/bin/env node
'use strict';
/**
 * ALL POSTS visual layout: confessions as full-width status posts,
 * photo posts as internal 2-column grids — without breaking ID/PEA/Games.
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
assert(app.includes('nf-photo-card'), 'photo card class added');
assert(app.includes('nf-wall-photo-grid'), 'wall photo grid markup');
assert(app.includes("nf-photos-1") && app.includes('nf-photos-many'), 'single vs many photo grid modes');
assert(app.includes("data-nf-act=\"lb\""), 'per-image lightbox action');
assert(app.includes("data-nf-act=\"expand-text\""), 'confession expand action');
assert(app.includes('nf-confession-more'), 'see more control for long confessions');
assert(app.includes('keepLegacyThumb') || /isPeaOrIdPost[\s\S]{0,200}isGameTaskWallPost/.test(app), 'ID/PEA/Games keep legacy thumbs');

assert(html.includes('grid-column:1/-1') && html.includes('article.nf-confession-card'), 'confessions span full feed width');
assert(html.includes('article.nf-photo-card') && /nf-photo-card\{[\s\S]*?grid-column:\s*1\/-1/.test(html), 'photo cards span full feed width');
assert(html.includes('.nf-wall-photo-grid') && html.includes('repeat(2,minmax(0,1fr))'), 'photo grid is two columns');
assert(html.includes('.nf-wall-photo-grid.nf-photos-1'), 'single photo avoids empty column');
assert(html.includes('object-fit:cover'), 'uniform cover fit for photo cells');
assert(html.includes('.nf-confession-text.is-clamped') && html.includes('.nf-confession-text.is-expanded'), 'clamp + expand confession text');
assert(html.includes('article.nf-confession-card .normal-feed-reacts'), 'confession reactions stay visible');
assert(html.includes('article.nf-id-card') && html.includes('article.nf-pea-card'), 'ID/PEA card styles retained');

// Functionality anchors
assert(src.includes("data-nf-act=\"picker\"") && src.includes("data-nf-act=\"comment\"") && src.includes("data-nf-act=\"save\""), 'react/comment/pin actions retained');
assert(src.includes('data-nf-act="hot"') || src.includes("data-nf-act=\"hot\""), 'hot action retained');
assert(html.includes('data-wall-filter="all"') && html.includes('data-wall-filter="text"') && html.includes('data-wall-filter="normal"'), 'wall filters retained');
assert(html.includes('id="feed-float-switch"') && html.includes('id="posts-container"'), 'EXTENDED + switch retained');
assert(app.includes('.photo-grid, .nf-wall-photo-grid') || app.includes(".photo-grid, .nf-wall-photo-grid"), 'lightbox discovers wall photo grid');

console.log('\nOK · allposts-confession-photo-layout');
