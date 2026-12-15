#!/usr/bin/env node
'use strict';
/**
 * Compact feed + content restoration guards.
 * - SB offset pagination (CF empty must not end the wall)
 * - Compact clickable previews (actions in detail)
 * - Confession interleave on ALL
 * - ID/PEA/Wall/confessions still match ALL
 */
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appPath)) appPath = path.join(root, 'app.js');
var app = fs.readFileSync(appPath, 'utf8');
var code = html + '\n' + app;

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

function extractFn(name) {
  var re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    \\}\\n');
  var m = code.match(re) || app.match(re);
  if (!m) throw new Error('missing ' + name);
  return m[0];
}

// —— Static structure ——
assert(app.includes('function fetchWallSbPage'), 'SB offset page helper');
assert(app.includes("offset='+offset") || app.includes('offset=') && app.includes('fetchWallSbPage'), 'SB offset query');
assert(app.includes('window.__wallSbOffset'), 'wall SB offset cursor');
assert(app.includes('sbRawCount<40'), 'done flag uses SB page length');
assert(!/var sbFirstP=!more \? fetchWallSbRecent/.test(app), 'load-more no longer skips SB');
assert(app.includes('function interleaveWallConfessions'), 'confession interleave helper');
assert(app.includes('function wallFeedGroupedHtml'), 'grouped row renderer');
assert(app.includes('nf-photo-pair') && app.includes('nf-confession-row'), 'pair + confession row classes');
assert(app.includes('nf-compact-card'), 'compact card class');
assert(app.includes('nf-compact-media') && app.includes('nf-compact-foot'), 'compact media + foot');
assert(app.includes('Compact ALL POSTS card') || app.includes('nf-compact-acts'), 'compact ALL POSTS card with interactions');
assert(!/nf-action-hint/.test(app.slice(app.indexOf('function normalFeedPostHtml'), app.indexOf('function interactionScore'))), 'preview card has no action hint');
assert(!/data-nf-act="picker"/.test(app.slice(app.indexOf('function normalFeedPostHtml'), app.indexOf('function interactionScore'))), 'preview card has no react picker');
assert(app.includes('nf-confession-q') && app.includes('parseConfessionQuestion'), 'confession question shown on card');
assert(app.includes('nf-compact-acts') && app.includes('data-nf-compact-hot'), 'compact Like/Hot/Comment row');
assert(html.includes('nf-compact-card') || html.includes('nf-compact-media'), 'compact CSS present');
assert(html.includes('nf-photo-pair') && html.includes('nf-confession-row'), 'pair/confession row CSS present');
assert(html.includes('Confessions = independent full-width rows') || /nf-confession-row[\s\S]{0,260}(width:\s*100%|grid-column:\s*1\/-1)/.test(html), 'confessions are full-width rows');
assert(!/#explore-normal-posts > article\.nf-photo-card\{\s*grid-column:1\/-1/.test(html), 'photos no longer force full width');
assert(html.includes('nf-compact-acts') && html.includes('.normal-feed-post-actions:not(.nf-compact-acts)'), 'legacy action bars hidden; compact acts visible');
assert(html.includes('safe-area-inset-bottom'), 'safe-area padding retained');
assert(app.includes('Most Interaction') || html.includes('Most Interaction'), 'sort retained');
assert(html.includes('data-wall-filter="all"') && html.includes('data-wall-filter="id_pea"') && html.includes('data-wall-filter="text"'), 'category chips retained');
assert(app.includes('ensureIdPeaWallCorpus') && app.includes('mergeSbIdPeaInto'), 'ID/PEA corpus loaders retained');
assert(app.includes('openDetail'), 'detail open retained');

// —— Logic: matchers + interleave ——
var sandbox = {
  isVideoPost: function (p) {
    var tg = (p && p.tags) || [];
    return tg.indexOf('goontok') >= 0 || (tg.indexOf('video') >= 0 && tg.indexOf('normal_feed') < 0) || p._kind === 'video';
  },
  detectGameOrigin: function () { return ''; },
  isTimelessWallPost: function (p) {
    var exp = Number(p && p.expires || 0);
    if (!exp || !isFinite(exp)) return true;
    return exp > Date.now() + 60 * 24 * 3600 * 1000;
  },
  wallPostHasMedia: function (p) {
    return !!(p && ((p.images && p.images.length) || p.image));
  },
  console: console,
  window: {},
  Date: Date
};

var src =
  extractFn('isPeaOrIdPost') +
  extractFn('isPeaPost') +
  extractFn('isIdPost') +
  extractFn('isRouletteWallPost') +
  extractFn('isGameTaskWallPost') +
  'function isWallTimedPost(p){if(!p)return false;if(typeof isPeaOrIdPost===\'function\'&&isPeaOrIdPost(p))return false;if(typeof isVideoPost===\'function\'&&isVideoPost(p))return false;var exp=Number(p.expires||0);if(!exp||!isFinite(exp))return false;var now=Date.now();return exp>now&&exp<=now+60*24*3600*1000;}\n' +
  'function wallPostTagList(p){var tg=p&&p.tags||[];if(typeof tg===\'string\'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}if(!Array.isArray(tg))tg=[];return tg.map(function(x){return String(x||\'\').toLowerCase().replace(/^#/,\'\')});}\n' +
  extractFn('isConfessionTaggedPost') +
  'function isWallTextPost(p){if(!p)return false;if(isPeaOrIdPost(p))return false;if(isConfessionTaggedPost(p))return true;if(isWallTimedPost(p))return false;if(isGameTaskWallPost(p))return false;if(!isTimelessWallPost(p))return false;return !wallPostHasMedia(p);}\n' +
  'function isWallNormalPost(p){if(!p)return false;if(isPeaOrIdPost(p))return false;if(isGameTaskWallPost(p))return false;if(isRouletteWallPost(p))return false;if(isWallTimedPost(p))return false;if(isConfessionTaggedPost(p))return false;if(!isTimelessWallPost(p))return false;return !!wallPostHasMedia(p);}\n' +
  'function isWallNativePost(p){if(!p)return false;if(isPeaOrIdPost(p))return true;if(isGameTaskWallPost(p))return true;var tg=p.tags||[];if(tg.indexOf(\'normal_feed\')>=0||tg.indexOf(\'profile_gallery\')>=0)return true;if(isVideoPost(p))return false;return true;}\n' +
  extractFn('isWallUnifiedPost') +
  extractFn('isWallCatalogVideoPost') +
  extractFn('matchesWallFilter') +
  extractFn('isAllPostsConfessionPost') +
  extractFn('interleaveWallConfessions');

sandbox.wallFilter = 'all';
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

var now = Date.now();
var samples = [
  { id: 1, title: 'Wall photo', tags: ['normal_feed'], created: now, expires: 0, images: ['a.jpg'], user: 'a' },
  { id: 2, title: 'Extend me', tags: ['exposed', 'ext_360'], created: now - 1000, expires: now + 3600000, images: ['b.jpg'], user: 'b' },
  { id: 3, title: 'Published ID', tags: ['generated_id', 'idcard', 'id', 'normal_feed'], created: now - 2000, expires: 0, images: ['c.jpg'], user: 'c' },
  { id: 4, title: 'Published PEA', tags: ['generated_pea', 'pea', 'normal_feed'], created: now - 3000, expires: 0, images: ['d.jpg'], user: 'd' },
  { id: 5, title: 'Status', tags: ['confession', 'confessions', 'wall_text', 'normal_feed'], created: now - 4000, expires: 0, desc: 'I confess', user: 'e' },
  { id: 6, title: 'Wall photo 2', tags: ['normal_feed'], created: now - 5000, expires: 0, images: ['e.jpg'], user: 'f' },
  { id: 7, title: 'Wall photo 3', tags: ['normal_feed'], created: now - 6000, expires: 0, images: ['f.jpg'], user: 'g' },
  { id: 8, title: 'Status 2', tags: ['confession', 'wall_text', 'normal_feed'], created: now - 7000, expires: 0, desc: 'Second', user: 'h' },
  { id: 9, title: 'GoonTok clip', tags: ['goontok', 'video'], created: now - 8000, expires: 0, images: ['v.mp4'], user: 'i', _kind: 'video' }
];

assert(sandbox.matchesWallFilter(samples[0], 'all'), 'ALL includes Wall photo');
assert(sandbox.matchesWallFilter(samples[2], 'all') && sandbox.matchesWallFilter(samples[3], 'all'), 'ALL includes ID and PEA');
assert(sandbox.matchesWallFilter(samples[4], 'all'), 'ALL includes confession');
assert(!sandbox.matchesWallFilter(samples[1], 'all'), 'ALL excludes Extended timed');
assert(!sandbox.matchesWallFilter(samples[8], 'all'), 'ALL excludes GoonTok catalog');
assert(sandbox.matchesWallFilter(samples[2], 'id_pea') && sandbox.matchesWallFilter(samples[3], 'id_pea'), 'ID/PEA chip works');
assert(sandbox.matchesWallFilter(samples[4], 'text'), 'CONFESSIONS chip works');
assert(sandbox.matchesWallFilter(samples[0], 'normal') && !sandbox.matchesWallFilter(samples[4], 'normal'), 'POSTS chip excludes confessions');

var mixed = [samples[0], samples[6], samples[4], samples[7], samples[1], samples[2], samples[3]].filter(function (p) {
  return sandbox.matchesWallFilter(p, 'all');
});
// chronological-ish order for interleave input
mixed.sort(function (a, b) { return b.created - a.created; });
var interleaved = sandbox.interleaveWallConfessions(mixed);
var ids = interleaved.map(function (p) { return p.id; });
assert(ids.length === new Set(ids).size, 'interleave never duplicates');
assert(ids.indexOf(3) >= 0 && ids.indexOf(4) >= 0, 'interleave keeps ID and PEA');
assert(ids.indexOf(1) >= 0 && ids.indexOf(7) >= 0, 'interleave keeps wall photos');
assert(ids.indexOf(5) >= 0 && ids.indexOf(8) >= 0, 'interleave keeps confessions');
// Pattern: exactly 4 regulars then 1 confession when enough exist (ALL POSTS 4-col rows)
var firstConfAt = interleaved.findIndex(function (p) { return sandbox.isConfessionTaggedPost(p); });
assert(firstConfAt === 4, 'confession appears after exactly 4 regulars when available');
assert(
  !sandbox.isConfessionTaggedPost(interleaved[0]) &&
  !sandbox.isConfessionTaggedPost(interleaved[1]) &&
  !sandbox.isConfessionTaggedPost(interleaved[2]) &&
  !sandbox.isConfessionTaggedPost(interleaved[3]),
  'first row is four photo/regular pubs'
);

// Never leave one photo alone followed by a confession
var odd = [
  { id: 10, title: 'Solo photo', tags: ['normal_feed'], created: now, expires: 0, images: ['x.jpg'], user: 'x' },
  { id: 11, title: 'Solo confession', tags: ['confession', 'wall_text', 'normal_feed'], created: now - 1, expires: 0, desc: 'alone', user: 'y' }
];
var oddOut = sandbox.interleaveWallConfessions(odd);
assert(oddOut.length === 2, 'odd interleave keeps both items');
assert(sandbox.isConfessionTaggedPost(oddOut[0]) && !sandbox.isConfessionTaggedPost(oddOut[1]), 'lone photo is not followed by confession');

console.log('\nOK · feed-compact-restore');
