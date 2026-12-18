#!/usr/bin/env node
'use strict';
/**
 * Regression: Supabase CPU alert mitigation — background poll throttle.
 * Ensures idle tabs stop thrashing messages/notifs/feed and views are debounced.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
  console.log('PASS ·', msg);
}

assert(typeof src === 'string' && src.length > 1000, 'app.js readable');
assert(/function sbBackgroundPollOk\s*\(/.test(src), 'sbBackgroundPollOk helper present');
assert(/document\.hidden/.test(src) && /sbBackgroundPollOk/.test(src), 'hidden-tab gate wired');

assert(/setInterval\(function\(\)\{\s*try\{\s*if\(typeof sbBackgroundPollOk/.test(src.replace(/\n/g, '')) ||
  /pollMessagesLive\(\);\s*\}\s*catch\(e\)\{\}\s*\},\s*30000\)/.test(src),
  'messages poll interval is 30s');
assert(/,\s*30000\);/.test(src) && /pollMessagesLive/.test(src), 'pollMessagesLive armed at 30000ms');
assert(!/pollMessagesLive\(\)\s*\}\s*catch\(e\)\{\}\s*\},\s*8000\)/.test(src), 'old 8s messages poll removed');
assert(!/setInterval\(loadNotifs,\s*20000\)/.test(src), 'old 20s loadNotifs interval removed');
assert(!/setInterval\(updateMsgBadge,\s*15000\)/.test(src), 'old 15s updateMsgBadge interval removed');
assert(/loadNotifs\(\);\s*\}\s*catch\(e\)\{\}\s*\},\s*45000\)/.test(src) ||
  /},\s*45000\);\s*setInterval\(function\(\)\{\s*try\{\s*if\(typeof sbBackgroundPollOk[\s\S]*?updateMsgBadge/.test(src),
  'notifs/badge polls at 45s');
assert(/},\s*60000\);/.test(src) && /loadPosts\(\)/.test(src), 'live feed refresh at 60s');
assert(/},\s*30000\);[\s\S]*?__detailLiveCheckBusy|__detailLiveCheckBusy[\s\S]*?},\s*30000\)/.test(src) ||
  /detailLiveCheckBusy[\s\S]{0,400}?},\s*30000\)/.test(src),
  'detail delete probe at 30s');

assert(/function flushPersistViewsSb\s*\(/.test(src), 'views SB flush helper present');
assert(/__viewPendingSb/.test(src), 'pending views map present');
assert(/setTimeout\(function\(\)\{\s*flushPersistViewsSb\(id\);\s*\},\s*4000\)/.test(src),
  'views SB writes debounced 4s');
assert(/sb\.from\('posts'\)\.update\(\{views:total\}\)/.test(src), 'absolute views write still present');
assert(/visibilitychange/.test(src), 'visibilitychange catch-up / flush wired');

assert(/\.ilike\('to_user',currentUser\.name\)[\s\S]{0,80}?limit\(40\)/.test(src),
  'msg badge limit reduced to 40');
assert(!/setInterval\(loadNotifs,20000\);setInterval\(updateMsgBadge,15000\)/.test(src),
  'legacy combined notifs/badge arming gone');

assert(html.indexOf('app.' + build.build + '.p0.js') >= 0, 'index.html chunk build synced');
assert(fs.existsSync(path.join(root, 'app.' + build.build + '.p0.js')), 'chunk p0 exists for build');

console.log('\nSupabase CPU poll throttle checks passed');
