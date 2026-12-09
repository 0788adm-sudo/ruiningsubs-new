#!/usr/bin/env node
'use strict';
/**
 * Game/challenge proofs must use Feed timed posts (expires_at + extend),
 * appear in Feed + WALL → GAMES as one posts.id, and expire from both.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

function sliceFn(name) {
  var re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    function ');
  var m = app.match(re);
  if (m) return m[0];
  // last fn before window. assign
  re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    window\\.' + name);
  m = app.match(re);
  return m ? m[0] : '';
}

var force = sliceFn('forceWallProofComposer');
assert(!!force, 'forceWallProofComposer present');
assert(force.indexOf("__gameTimedPublish=true") >= 0, 'composer sets __gameTimedPublish');
assert(force.indexOf("__profilePostMode=false") >= 0, 'composer does not force permanent Wall profileMode');
assert(force.indexOf("post-duration-group") >= 0 && force.indexOf("style.display='block'") >= 0, 'shows duration picker');
assert(force.indexOf("post-extend-group") >= 0, 'shows extend-amount picker');
assert(force.indexOf("setExposurePostMode") >= 0, 'reuses Feed exposure composer mode');
assert(force.indexOf("style.display='none'") < 0 || force.indexOf("hide=['post-duration-group'") < 0, 'does not hide duration group');

var createIdx = app.indexOf('async function createPost(');
assert(createIdx > 0, 'createPost present');
var createChunk = app.slice(createIdx, createIdx + 12000);
assert(createChunk.indexOf('isGameTimedPub') >= 0, 'createPost detects timed game publish');
assert(createChunk.indexOf('useTimedExpiry') >= 0, 'createPost uses useTimedExpiry');
assert(/useTimedExpiry\s*\?\s*new Date\(Date\.now\(\)\+Math\.max\(15,selectedCreateMin/.test(createChunk), 'expires_at from selectedCreateMin for timed game');
assert(/extend_amount:useTimedExpiry\s*\?\s*\(selectedExtendAmount\|\|1440\)/.test(createChunk), 'extend_amount from selectedExtendAmount');
assert(createChunk.indexOf('requireConsent') >= 0 || app.indexOf("if(!requireConsent('consent-publish')) return;") >= 0, 'consent required before publish');

assert(app.indexOf('syncPostExpiresEverywhere') >= 0, 'extend syncs Feed + WALL');
assert(app.indexOf('touch(posts); touch(normalFeedPosts)') >= 0 || /touch\(posts\);\s*touch\(normalFeedPosts\)/.test(app), 'extend updates both in-memory lists');

assert(app.indexOf("filter==='tasks') return !!(typeof isGameTaskWallPost") >= 0, 'WALL GAMES uses isGameTaskWallPost');
assert(app.indexOf('isGameTaskWallPost(p)) return true') >= 0, 'isWallUnifiedPost keeps game posts with timer');

assert(app.indexOf('fetchTimedGameWallPage') >= 0, 'WALL loader merges live timed game posts');
assert(app.indexOf('Same expiry purge for WALL memory') >= 0 || app.indexOf('normalFeedPosts=(normalFeedPosts||[]).filter') >= 0, 'expired timed posts purged from WALL list');

// Legacy permanent path still exists for non-game Wall composer
assert(app.indexOf('function setProfilePostMode') >= 0, 'permanent Wall composer kept for normal All Posts');
assert(/expires_at:useTimedExpiry \?/.test(createChunk) && createChunk.indexOf('profileMode') >= 0, 'non-game permanent path still gated by profileMode/useTimedExpiry');

// postHasActiveTimer allows game video proofs to keep Extend
var timerFn = sliceFn('postHasActiveTimer');
assert(timerFn.indexOf('isGameTaskWallPost') >= 0, 'postHasActiveTimer exception for game proofs');

// Extend feed must not drop eligible timed game pubs solely for normal_feed / category
assert(app.indexOf('isGameExtendFeedEligible') >= 0, 'game Extend feed eligibility helper present');
assert(app.indexOf("GAME_EXTEND_FEED_TAG='feat:game_extend_v1'") >= 0, 'new pubs get feature version tag');

console.log('\nGame timed Feed + WALL GAMES checks passed');
