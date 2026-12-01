#!/usr/bin/env node
/**
 * Wall / Extended Feed — first-load performance & empty-card guards.
 *
 * Cold first visit must not:
 *   - race All Posts with loadNormalFeed(true)
 *   - wait on a 160-row payload before first paint
 *   - render giant solid black media voids
 *   - fan-out video catalog during first paint
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

// —— All Posts entry: no more=true race ——
var openAll = app.slice(app.indexOf('function openFeedAllPosts'), app.indexOf('window.openFeedAllPosts'));
assert(openAll.indexOf('showPanel(\'wall\')') >= 0, 'openFeedAllPosts shows wall panel');
assert(!/loadNormalFeed\s*\(\s*true\s*\)/.test(openAll.replace(/\/\/[^\n]*/g,'')), 'openFeedAllPosts does not call loadNormalFeed(true)');

// —— Shared anon SB helper + lean first page ——
assert(app.indexOf('async function fetchPublicSbPosts') >= 0, 'shared fetchPublicSbPosts');
assert(app.indexOf('var SB_FEED_COLS=') >= 0, 'lean SB_FEED_COLS');
assert(app.indexOf('var FIRST_CF=48') >= 0 && app.indexOf('FIRST_TIMED=40') >= 0, 'small first-page limits');
assert(app.indexOf('paintIncoming') >= 0, 'progressive paintIncoming');
assert(app.indexOf('__feedEnriching') >= 0, 'background feed enrich');

// —— Wall races CF + SB (offset-paged; CF empty must not end the feed) ——
var wallLoad = app.slice(app.indexOf('async function loadNormalFeed'), app.indexOf('function applyPendingComposerPrefill'));
assert(wallLoad.indexOf('fetchWallSbRecent') >= 0, 'Wall SB recent helper');
assert(wallLoad.indexOf('fetchWallSbPage') >= 0, 'Wall SB offset page helper');
assert(wallLoad.indexOf('Promise.all([cfP, sbPageP])') >= 0 || wallLoad.indexOf('Promise.all([cfP, sbFirstP])') >= 0, 'Wall races CF + SB');
assert(wallLoad.indexOf('__wallSbOffset') >= 0, 'Wall SB offset cursor');
assert(wallLoad.indexOf('mergeSbIdPeaInto') >= 0, 'ID/PEA deferred after first paint');

// —— No giant black empty cards ——
assert(app.indexOf('function feedMediaPendingHtml') >= 0, 'compact pending media helper');
assert(app.indexOf('nf-media-missing') >= 0, 'compact missing-photo UI');
assert(!/min-height:180px;display:flex;align-items:center;justify-content:center;color:#fff;background:#111/.test(app), 'no solid black video void');
assert(!/Photo slow/.test(app), 'Photo slow black card removed');
assert(html.indexOf('aspect-ratio:4/5') >= 0, 'media frame uses aspect-ratio');
assert(html.indexOf('nf-media-shimmer') >= 0, 'shimmer placeholder CSS');
assert(html.indexOf('content-visibility:auto') >= 0, 'offscreen card containment');
// Audit follow-up: feed media wells must not be solid #000/#111 while assets load.
assert(!/\.post-media\{[^}]*background:#111/.test(html), 'Extended .post-media not solid #111');
assert(!/\.normal-feed-post-media\{[^}]*background:#000/.test(html), 'Wall .normal-feed-post-media not solid #000');
assert(html.indexOf('.normal-feed-post-media{background:#16161c}') >= 0 || /normal-feed-post-media\{[^}]*background:#16161c/.test(html), 'Wall media uses neutral shell bg');

// —— Eager above-fold + deferred video catalog ——
assert(app.indexOf('__feedCardIdx') >= 0 && app.indexOf('__wallCardIdx') >= 0, 'above-fold card indices');
assert(app.indexOf('fetchpriority') >= 0, 'fetchpriority for LCP images');
assert(app.indexOf('__feedVideoPrefetchT') >= 0, 'deferred feed video prefetch');
assert(!/if\(name==='feed'\)\{try\{fetchVideoPosts\(\)\}catch\(e\)\{\}\}/.test(app), 'no duplicate feed video fetch');

// —— Early wall / skeleton ——
assert(html.indexOf('function earlyWallFromCache') >= 0, 'earlyWallFromCache');
assert(html.indexOf('earlyWallFromCache()') >= 0, 'earlyWallFromCache called on light enter');
assert(/wall-skel-media[\s\S]{0,80}aspect-ratio/.test(html), 'skeleton uses aspect-ratio not fixed 220px black');

// —— Narrow first paint window ——
assert(/baseInitial=\(window\.innerWidth>=1280\?32/.test(app), 'mobile-first smaller initial window');

console.log('\nWall feed first-load guards passed');
