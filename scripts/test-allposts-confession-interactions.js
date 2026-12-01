#!/usr/bin/env node
'use strict';
/**
 * ALL POSTS: confession question + answer on cards,
 * compact Like / Hot / Comment wired to existing backends,
 * FEED/EXTENDED layouts untouched.
 */
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

function extractFn(name) {
  var re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    \\}\\n');
  var m = app.match(re);
  if (!m) throw new Error('missing ' + name);
  return m[0];
}

assert(app.includes('function parseConfessionQuestion'), 'confession question parser');
assert(app.includes('nf-confession-label') && app.includes('nf-confession-q') && app.includes('nf-confession-a'), 'confession Q+A markup');
assert(app.includes('nf-compact-acts') && app.includes('nf-compact-act'), 'compact interaction row');
assert(app.includes('data-nf-compact-hot="1"') || app.includes("data-nf-compact-hot=\"1\""), 'HOT toggle flag on ALL POSTS');
assert(app.includes('allowToggle') && app.includes('clearIHotted') && app.includes('paintHotDom'), 'HOT activate/deactivate helpers');
assert(app.includes('data-likes-id') && app.includes('data-hot-id') && app.includes('data-comments-id'), 'interaction counters');
assert(app.includes("data-nf-act=\"comment\"") || app.includes("data-nf-act='comment'"), 'comment opens detail');
assert(app.includes('function quickLike') && app.includes('function setReaction') && app.includes('function hotBumpWall') && app.includes('function addComment'), 'backends retained');

// FEED / EXTENDED containers must still exist unchanged at the structural level.
assert(html.includes('id="posts-container"') && html.includes('id="feed-float-switch"'), 'EXTENDED + switch retained');
assert(html.includes('id="explore-normal-posts"'), 'ALL POSTS container retained');
assert(html.includes('nf-photo-pair') && html.includes('nf-confession-row'), 'photo pair + confession row layout retained');
assert(html.includes('.nf-compact-acts') && html.includes('min-height:32px'), 'compact tap targets styled');
assert(!/#posts-container\s+\.nf-compact-acts/.test(html), 'compact acts CSS scoped away from EXTENDED');

var cardSlice = app.slice(app.indexOf('function normalFeedPostHtml'), app.indexOf('function interactionScore'));
assert(cardSlice.includes('nf-compact-acts'), 'actions live on ALL POSTS cards');
assert(cardSlice.includes('parseConfessionQuestion') || app.includes('parseConfessionQuestion(safeTitle)'), 'cards parse confession question');
assert(!cardSlice.includes('data-nf-act="picker"'), 'no react picker on compact cards');
assert(!cardSlice.includes('nf-action-hint'), 'no action hint on compact cards');

var sandbox = { console: console };
vm.createContext(sandbox);
vm.runInContext(extractFn('parseConfessionQuestion'), sandbox);

assert(sandbox.parseConfessionQuestion('Confession · What habit would you hate strangers to discover?') === 'What habit would you hate strangers to discover?', 'parses Confession · question');
assert(sandbox.parseConfessionQuestion('confession: secret fear') === 'secret fear', 'parses confession: question');
assert(sandbox.parseConfessionQuestion('') === '', 'empty title → no question');
assert(sandbox.parseConfessionQuestion('Just a title') === '', 'plain title is not a question');

console.log('\nOK · allposts-confession-interactions');
