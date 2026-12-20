#!/usr/bin/env node
'use strict';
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

// 1) Video thumb must never be packed into image_url album
assert(src.includes('must never be packed into the media album'), 'createCfPost no longer packs thumb into image_url');
assert(!/imageField=JSON\.stringify\(\[imageField,row\.thumb_url\]\)/.test(src), 'legacy thumb pack removed');
assert(src.includes('function splitVideoAndPoster'), 'splitVideoAndPoster helper');
assert(src.includes('function sanitizeVideoPostMedia'), 'sanitizeVideoPostMedia helper');
assert(src.includes('Video posts: only the original clip in the gallery'), 'openDetail strips thumb from gallery');

// 2) Videos are permanent — no timer on publish / UI
assert(/expires_at:\s*null/.test(src) && src.includes('Videos are permanent'), 'publishVideoPost sets expires_at null');
assert(src.includes('Videos are permanent on GoonTok — never show Extend'), 'goontokTimed always false');
assert(/function postHasActiveTimer\(p\)\{[\s\S]{0,900}isVideoPost/.test(src), 'postHasActiveTimer excludes videos');
assert(src.includes('Permanent on GoonTok — no timer'), 'composer copy says permanent');

// 3) All Posts primary filters — ALL / GAMES / POSTS / ID / PEA / CONFESSIONS
// (Timed/Extended exposures stay on Feed → EXTENDED)
var wallBar = html.slice(html.indexOf('id="wall-filter-bar"'), html.indexOf('id="wall-filter-bar"') + 2200);
assert(wallBar.includes('data-wall-filter="all"') && wallBar.includes('>ALL<'), 'ALL tab');
assert(wallBar.includes('data-wall-filter="tasks"') && wallBar.includes('>GAMES<'), 'GAMES tab');
assert(wallBar.includes('data-wall-filter="id_pea"') && wallBar.includes('>ID / PEA<'), 'unified ID / PEA tab');
assert(!wallBar.includes('data-wall-filter="id"') && !wallBar.includes('data-wall-filter="pea"'), 'separate ID/PEA tabs removed');
assert(wallBar.includes('data-wall-filter="normal"') && wallBar.includes('>POSTS<'), 'POSTS tab (renamed REGULAR POSTS)');
assert(!wallBar.includes('>REGULAR POSTS<'), 'REGULAR POSTS label removed');
assert(wallBar.includes('data-wall-filter="text"') && wallBar.includes('>CONFESSIONS<'), 'CONFESSIONS tab (former TEXTS)');
assert(!wallBar.includes('data-wall-filter="timed"') && !wallBar.includes('>TIMED POSTS<'), 'TIMED POSTS tab removed');
assert(!wallBar.includes('data-wall-filter="dominants"'), 'Dominants no longer primary chip');
assert(!wallBar.includes('data-wall-filter="generated"'), 'legacy generated chip not present');
assert(!wallBar.includes('data-wall-filter="roulette"'), 'Roulette tab replaced by Games');
assert((wallBar.match(/data-wall-filter="/g) || []).length === 6, 'exactly 6 wall filter chips');
assert(wallBar.includes('data-wall-filter="prints"'), 'PRINTS chip present');
assert(wallBar.indexOf('data-wall-filter="tasks"') < wallBar.indexOf('data-wall-filter="normal"'), 'GAMES before POSTS');
assert(wallBar.indexOf('data-wall-filter="normal"') < wallBar.indexOf('data-wall-filter="id_pea"'), 'POSTS before ID / PEA');
assert(wallBar.indexOf('data-wall-filter="id_pea"') < wallBar.indexOf('data-wall-filter="text"'), 'ID / PEA before CONFESSIONS');
assert(html.includes('id="wall-posts-intro"') && html.includes('Permanent Posts') && html.includes('Posts with no time limit.'), 'POSTS permanent intro');
assert(html.includes('id="wall-videos-cta"') && html.includes('id="btn-wall-videos"') && html.includes('>VIDEOS<'), 'VIDEOS button under Permanent Posts');
assert(html.includes('id="btn-wall-videos-back"'), 'VIDEOS back-to-POSTS control');
assert(app.includes('syncWallPostsIntro'), 'POSTS intro sync helper');
assert(app.includes('openWallVideosView') && app.includes('closeWallVideosView'), 'VIDEOS open/close helpers');
assert(/function openWallVideosView\(\)\{[\s\S]{0,400}showPanel\('videos'\)/.test(app), 'POSTS VIDEOS button opens Videos catalog');
assert(app.includes("location.assign('/videos')"), 'POSTS VIDEOS button falls back to /videos');
assert(html.includes("location.href='/videos'") || html.includes("openWallVideosView()"), 'VIDEOS CTA navigates to /videos');
assert(
  app.includes("allowed=['all','tasks','id_pea','normal','text','videos','prints']") ||
  app.includes("allowed=['all','tasks','id_pea','normal','text','videos']"),
  'setWallFilter allowlist includes videos sub-view'
);
assert(app.includes('rs_wall_filters_v4'), 'filters v4 migration');
assert(app.includes('rs_wall_filters_v5'), 'filters v5 migration');
assert(app.includes('rs_wall_filters_v6'), 'filters v6 drops TIMED');

// Sort controls + Games CTA
assert(html.includes('id="wall-sort-bar"') && html.includes('data-wall-sort="recent"') && html.includes('data-wall-sort="interaction"'), 'per-category Most Recent / Most Interaction');
assert(app.includes('wallInteractionScore') && app.includes("wallSortMode==='interaction'"), 'interaction sort uses dynamic score');
assert(html.includes('id="wall-tasks-cta"') && html.includes('openRoulette()') && html.includes('openDiceGame()'), 'Games feed CTAs');
assert(app.includes('function isGameTaskWallPost') && app.includes("filter==='tasks'"), 'Games posts unified by category');
assert(app.includes('function isWallUnifiedPost') && app.includes("filter==='all'"), 'All Posts unified matcher');
assert(app.includes('function isRouletteWallPost'), 'legacy roulette detector kept');
assert(app.includes('function wallCategoryBadgeHtml'), 'category badges for mixed feed');
assert(app.includes('rs_wall_unified_v1'), 'one-time migration to All Posts');

// Topics discovery removed from Explore; All Posts topic open retained
assert(!html.includes('id="explore-topics-panel"') && src.includes('function openTopicInAllPosts'), 'Topics panel removed; openTopicInAllPosts retained');
assert(html.includes('data-feed-tab="extended"') && html.includes('data-feed-tab="all"'), 'FEED tabs');

// Videos catalog
assert(html.includes('vid-catalog') && html.includes('Most Viewed'), 'Videos catalog sorts');
assert(!/vid-catalog-card[\s\S]{0,1200}downloadPost/.test(html), 'no Download on catalog cards');

console.log('\nWall / video / tabs checks passed');
