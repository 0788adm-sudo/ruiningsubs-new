#!/usr/bin/env node
'use strict';
/**
 * Static guards for cold first-impression boot:
 * - early SB feed prefetch + R2 thumbs
 * - chunk preloads
 * - RandomCam / Map deferred off the critical path
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function read(p) {
  return fs.readFileSync(path.join(root, p), 'utf8');
}
function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

var build = JSON.parse(read('build.json'));
var html = read('index.html');
var app = read('app.js');
var chunks = JSON.parse(read('_app_chunks.json'));

assert(chunks.build === build.build, 'chunk manifest matches build.json');
assert(html.indexOf("var BUILD='" + build.build + "'") >= 0, 'index BUILD synced');
assert(html.indexOf('prefetchFeedEarly') >= 0, 'prefetchFeedEarly in light entry');
assert(html.indexOf('preloadAppChunks') >= 0, 'preloadAppChunks in light entry');
assert(html.indexOf('earlyPublicMedia') >= 0, 'earlyPublicMedia rewrites to R2');
assert(html.indexOf('__rsFeedPrefetchRows') >= 0, 'exposes prefetch rows for loadPosts');
assert(html.indexOf('snlpdolzhzcbbdyxqlnb.supabase.co') >= 0, 'preconnect/prefetch to Supabase');
assert(html.indexOf('pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev') >= 0, 'preconnect to R2');

assert(html.indexOf('id="randomcam-client-loader"') >= 0, 'RandomCam lazy loader present');
assert(html.indexOf('id="exposure-map-loader"') >= 0, 'Map lazy loader present');
assert(html.indexOf('RandomCam — Supabase RPC') < 0, 'RandomCam body not inline in index.html');
assert(html.indexOf('var MAP_API=') < 0, 'Map body not inline in index.html');
assert(fs.existsSync(path.join(root, 'randomcam.js')), 'randomcam.js extracted');
assert(fs.existsSync(path.join(root, 'exposure-map.js')), 'exposure-map.js extracted');
assert(read('randomcam.js').indexOf('window.openRandomCam=') >= 0, 'randomcam defines openRandomCam');
assert(read('exposure-map.js').indexOf('window.openExposureMap=') >= 0, 'map defines openExposureMap');

assert(app.indexOf('__rsFeedPrefetchRows') >= 0, 'loadPosts consumes light-entry prefetch');
assert(app.indexOf('window.__rsFeedPrefetch') >= 0, 'loadPosts reuses prefetch promise for recent');

assert(html.length < 580000, 'index.html under ~580KB after defer (got ' + html.length + ')');

console.log('OK · first-paint boot guards');
