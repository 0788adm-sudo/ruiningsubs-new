#!/usr/bin/env node
'use strict';
/**
 * ALL POSTS compact preview layout:
 * confessions + photos share the 2-col discovery grid;
 * full content / actions open in detail — without breaking ID/PEA/Games.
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
assert(app.includes('previewClamp') || app.includes('Preview-only truncation'), 'description truncated in preview only');
assert(!/data-nf-act="lb"/.test(app.slice(app.indexOf('function normalFeedPostHtml'), app.indexOf('function interactionScore'))), 'preview does not open per-image lightbox');
assert(!/data-nf-act="expand-text"/.test(app.slice(app.indexOf('function normalFeedPostHtml'), app.indexOf('function interactionScore'))), 'preview does not inline-expand confessions');

assert(html.includes('article.nf-confession-card'), 'confession styles retained');
assert(html.includes('article.nf-photo-card') || html.includes('nf-compact-media'), 'photo/media preview styles present');
assert(!/#explore-normal-posts > article\.nf-confession-card\{\s*grid-column:1\/-1/.test(html), 'confessions are not full-bleed');
assert(!/#explore-normal-posts > article\.nf-photo-card\{\s*grid-column:1\/-1/.test(html), 'photos are not full-bleed');
assert(/#explore-normal-posts\s*\{[\s\S]*?grid-template-columns:\s*repeat\(2/.test(html), '2-column All Posts grid');
assert(html.includes('object-fit:cover'), 'uniform cover fit for thumbs');
assert(html.includes('article.nf-id-card') && html.includes('article.nf-pea-card'), 'ID/PEA card styles retained');

// Functionality anchors — live in detail / global handlers, not only on feed cards
assert(src.includes('openDetail') && (src.includes("data-nf-act=\"picker\"") || src.includes("act==='picker'") || src.includes('setReaction')) && (src.includes("data-nf-act=\"save\"") || src.includes("act==='save'") || src.includes('toggleSave')), 'react/save/detail retained in app');
assert(src.includes('hotBumpWall') || src.includes("data-nf-act=\"hot\"") || src.includes("act==='hot'"), 'hot action retained');
assert(html.includes('data-wall-filter="all"') && html.includes('data-wall-filter="text"') && html.includes('data-wall-filter="normal"'), 'wall filters retained');
assert(html.includes('id="feed-float-switch"') && html.includes('id="posts-container"'), 'EXTENDED + switch retained');
assert(app.includes('function interleaveWallConfessions'), 'confession distribution helper');

console.log('\nOK · allposts-confession-photo-layout');
