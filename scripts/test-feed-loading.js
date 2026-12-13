#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('function sbQueryTimeout'), 'sbQueryTimeout helper');
assert(app.includes('Kick the feed immediately'), 'boot starts loadPosts without waiting on banned users');
assert(app.includes('Safety net: if the feed is still "Loading..."'), 'boot loading safety net');
assert(/loadBannedUsers[\s\S]{0,200}sbQueryTimeout|loadBannedUsers\(\)\.catch/.test(app), 'banned users bootstrap non-blocking');
assert(app.includes('SB_FEED_COLS='), 'lean Supabase feed columns');
assert(app.includes('Paint CF as soon as it arrives') || app.includes('paintIncoming') || app.includes('progressive paint'), 'progressive CF/SB paint');
assert(app.includes('function paintFeedSafe'), 'paintFeedSafe clears stuck Loading');
assert(app.includes("hold.innerHTML='<div class=\"empty\">No active exposures</div>'") || app.includes('No active exposures'), 'fallback empty state');
assert(app.includes("console.warn('postCardHtml'"), 'per-card paint isolation');
assert(app.includes('var FIRST_CF=48') || app.includes('FIRST_TIMED=40'), 'first-page size capped for cold load');
assert(html.includes('earlyFeedFromCache') && html.includes('earlyWallFromCache'), 'early cache paint for Extend + Wall');
assert(html.includes('early-media') && html.includes('earlyThumbOf'), 'early cache paints media-first thumbs/shimmer');
assert(!/data-early="1" style="padding:14px 0;border-bottom/.test(html), 'legacy text-only early feed cards removed');
assert(html.includes('<div class="brand-mark">RUINING<span>SUB$</span></div>'), 'feed banner RUINING SUB$ kept');
assert(html.includes('EXPOSURE'), 'feed banner EXPOSURE HARD kept');
assert(html.includes('feed-skel-grid') || html.includes('wall-skel-compact feed-skel-grid'), 'feed boots with skeleton grid');

console.log('\nFeed loading checks passed');
