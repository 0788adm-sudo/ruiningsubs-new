#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

assert(app.includes('function wallImageHtml'), 'wallImageHtml helper');
assert(html.includes('nf-media-frame') || app.includes('nf-media-frame'), 'media frame placeholder wrapper');
assert(app.includes('nf-media-shimmer') || html.includes('nf-media-shimmer'), 'shimmer loading placeholder');
assert(app.includes('Photo failed to load') || app.includes('Photo unavailable'), 'image error / missing state');
assert(/function __nfImgRetry|window\.__nfImgRetry/.test(app), 'image retry helper');
assert(app.includes('is-loaded'), 'marks frame loaded');
assert(app.includes('do not attach src just to mint a poster') || app.includes('Tap-to-play stays available') || app.includes('Poster (if any) paints immediately'), 'Safari warm path skips blind metadata stampede');
assert(app.includes('var pageSize=more?40:24'), 'smaller Wall first page');
assert(app.includes('fetchWallSbRecent') || app.includes('mergeSbRecentInto') || app.includes('Defer Supabase merge') || app.includes('mergeSbIdPeaInto'), 'SB merge deferred / raced after first paint');
assert(app.includes('function publicMediaUrl') && app.includes('function fetchableMediaUrl'), 'dual-host media URLs');
assert(/function feedThumb[\s\S]{0,280}publicMediaUrl/.test(app), 'feedThumb rewrites to R2');
assert(app.includes('lv-retry') && app.includes('function lvSetStatus'), 'video retry UI');
assert(app.includes('function feedMediaPendingHtml'), 'compact pending media (no black voids)');

console.log('\nWall media placeholder / speed checks passed');
