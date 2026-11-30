#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var src = html + '\n' + fs.readFileSync(appFile, 'utf8');
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(src.includes('function isWallNativePost'), 'wall-native classifier');
assert(/isWallTimedPost\(p\)\) return false/.test(src) && /Pure Extended \/ timed exposures live in Feed/.test(src), 'timed/Extended excluded from All Posts');
assert(src.includes("isVideoPost(p)) return false") && src.includes('Videos belong in GoonTok'), 'Extend excludes videos');
assert(!html.includes('wall-permanence-notice'), 'legacy Wall permanence notice id stays removed');
assert(/PUBLIC PHOTO POST/.test(src), 'pre-publish All Posts public photo copy');
assert(/All Posts, not in Extended/.test(src), 'All Posts destination clarified vs Extended');
assert(!/Log in to mark Hot/.test(src), 'Hot no longer requires login toast');
assert(/fromGoonTok:true/.test(src) && /skipTimer:true/.test(src), 'GoonTok Hot skips timer gate');
assert(/rs_videos/.test(src) && /hotBumpWall/.test(src), 'Hot looks up rs_videos');
assert(/__videoCache\|\|\[\], posts\|\|\[\], normalFeedPosts/.test(src) || src.includes("window.__videoCache||[]], posts||[], normalFeedPosts"), 'findPostAnywhere keeps video caches');

console.log('\nWall dedupe + Hot guest checks passed');
