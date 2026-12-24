#!/usr/bin/env node
'use strict';
/**
 * Confessions feed continuity, profile confession layout, and print 549704.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var videosApi = fs.readFileSync(path.join(root, 'api/videos.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

assert(app.indexOf("PRINT_PUBLIC_POST_IDS=['549704'") >= 0, 'client print allowlist includes 549704');
assert(videosApi.indexOf('549704') >= 0, 'videos API print allowlist includes 549704');

assert(app.indexOf('function fetchWallConfessionsPaged') >= 0, 'confession cursor pager exists');
assert(app.indexOf('created_at=lt.') >= 0, 'confession pager uses created_at cursor');
assert(app.indexOf('function loadMoreWallConfessions') >= 0, 'confessions infinite scroll loads older pages');
assert(app.indexOf('!window.__confessDone') >= 0, 'confessions feed does not stop at the recent window');
assert(app.indexOf('offset=100') < 0, 'confession corpus no longer depends on offset=100 pages');

var confessFn = app.slice(app.indexOf('function ensureWallCategoryCorpus'), app.indexOf('window.ensureWallCategoryCorpus'));
assert(confessFn.indexOf('fetchWallConfessionsPaged') >= 0, 'confession corpus uses cursor pager');
assert(confessFn.indexOf("['confession','confessions','wall_text','confession_post']") >= 0, 'legacy confession tag list retained for non-cursor fallback');

assert(app.indexOf('function profileConfessionCardHtml') >= 0, 'profile confession text card helper');
assert(app.indexOf('function isProfileTextPublication') >= 0, 'profile text publication detector');
assert(app.indexOf('if(isProfileTextPublication(p)) return profileConfessionCardHtml(p)') >= 0, 'profile history renders confessions as text cards');
assert(html.indexOf('.profile-confession-card') >= 0, 'profile confession card styles');
assert(html.indexOf('.user-posts-grid > .profile-confession-card') >= 0, 'profile confessions span the full grid width');
assert(html.indexOf('grid-column:1/-1') >= 0, 'full-width confession row');

var acct = app.slice(app.indexOf('async function fetchSbPostsForAccount'), app.indexOf('window.fetchSbPostsForAccount'));
assert(acct.indexOf("username=eq.") >= 0, 'profile posts use username equality');
assert(acct.indexOf("cols+',user_id'") < 0 && acct.indexOf('cols+",user_id"') < 0, 'profile posts do not select missing user_id');
assert(acct.indexOf(".ilike('username', nm)") >= 0, 'case-insensitive username fallback retained');
assert(acct.indexOf('fetchWallConfessionsPaged') >= 0, 'profile falls back to confession cursor pages');
assert(acct.indexOf('created_at=lt.') >= 0, 'profile can recover publications with a created_at walk');

console.log('PASS · confessions continuity, profile text cards, print 549704');
