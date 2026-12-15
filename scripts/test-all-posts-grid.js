#!/usr/bin/env node
'use strict';
/**
 * ALL POSTS photo-pair + full-width confession layout — scoped to #explore-normal-posts.
 * EXTENDED (#posts-container) and the floating feed switch must stay intact.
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

assert(html.includes('id="explore-normal-posts"'), 'All Posts container present');
assert(html.includes('.nf-photo-pair') && /nf-photo-pair\{[\s\S]*?grid-template-columns:\s*repeat\(2/.test(html), 'photo pairs use 2-column grid');
assert(
  /#explore-normal-posts:not\(\.wall-text-mode\)\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/.test(html) ||
  /#explore-normal-posts:not\(\.wall-text-mode\)\{[\s\S]*?grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/.test(html),
  'All Posts desktop uses 4-column grid'
);
// The late WALL override (after compact-acts CSS) must be 4-col — a leftover 3-col !important here
// wins over earlier rules and leaves three cards per row with one wrapping below.
assert(
  /WALL ALL POSTS: exactly 4 cards per row[\s\S]{0,280}grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important/.test(html),
  'late WALL All Posts override is 4-col'
);
assert(
  !/WALL → ALL \/ GAMES \/ POSTS: 3 equal columns/.test(html) &&
  !/WALL ALL POSTS: exactly 4 cards per row[\s\S]{0,280}repeat\(3,minmax\(0,1fr\)\)!important/.test(html),
  'late All Posts override is not stuck at 3-col'
);
assert(app.includes('var groupSize=4') || /groupSize\s*=\s*4/.test(app), 'confession cadence is 4 regulars then 1');
assert(app.includes('function normalFeedPostHtml'), 'card renderer retained');
assert(src.includes('nf-compact-card') && src.includes('nf-compact-media'), 'compact preview cards');
assert(src.includes('normal-feed-post-stats') || src.includes('nf-compact-foot'), 'views/likes stats row');
assert(src.includes('openDetail'), 'detail open retained');
assert(src.includes('toggleSave') || src.includes("act==='save'"), 'save retained for detail');
assert(src.includes('setReaction') || src.includes("act==='picker'") || src.includes('[data-nf-act="picker"]'), 'react retained for detail');
assert(src.includes('function openUser') || src.includes('openUser('), 'profile navigation retained');
assert(app.includes('function renderNormalFeed') && app.includes('appendWallPage'), 'infinite scroll path retained');
assert(app.includes('wallFeedGroupedHtml') && app.includes('interleaveWallConfessions'), 'type-aware grouping retained');
assert(app.includes('wallImageHtml') || app.includes('feedThumb'), 'thumb helpers retained');
assert(html.includes('object-fit:cover'), 'cover fit for thumbs');
assert(html.includes('article.nf-confession-card') && html.includes('nf-confession-row'), 'confession full-width row layout');
assert(app.includes('nf-compact-media') && html.includes('nf-compact-media'), 'photo/video thumbs in compact media');

// Categories / filters — ID + PEA unified as id_pea; CONFESSIONS = text (TIMED removed)
['all', 'tasks', 'id_pea', 'normal', 'text'].forEach(function (f) {
  assert(html.includes('data-wall-filter="' + f + '"'), 'filter ' + f + ' retained');
});
assert(!html.includes('data-wall-filter="id"') && !html.includes('data-wall-filter="pea"'), 'separate ID/PEA chips removed');
assert(!html.includes('data-wall-filter="timed"'), 'TIMED chip removed from All Posts');


// EXTENDED untouched structurally
assert(html.includes('id="posts-container"'), 'Extended posts container');
assert(/#posts-container\{display:grid;grid-template-columns:1fr 1fr/.test(html), 'Extended original 2-column posts');
assert(html.includes('id="feed-search"') && html.includes('feed-sort-row'), 'Extended search/sort chrome');
assert(html.includes('id="feed-float-switch"'), 'floating EXTENDED/ALL POSTS switch');
assert((html.match(/id="feed-float-switch"/g) || []).length === 1, 'single floating switch');

// Scope: All Posts card chrome must not rewrite Extended article.post rules as the only grid
assert(html.includes('#explore-normal-posts > article.normal-feed-post') || html.includes('#explore-normal-posts > .nf-photo-pair > article.normal-feed-post'), 'All Posts card rules scoped');
assert(!/#posts-container\s*>\s*article\.normal-feed-post/.test(html), 'does not force normal-feed-post into Extended container');

console.log('\nAll Posts 2-column grid checks passed');
