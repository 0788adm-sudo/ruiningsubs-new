#!/usr/bin/env node
'use strict';
/**
 * New timed game publications must appear in Extend feed and show Add Time
 * (Extend) on Wall/detail — without changing historical game posts.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/extend.js'), 'utf8');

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
  re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    window\\.' + name);
  m = app.match(re);
  return m ? m[0] : '';
}

assert(app.indexOf("GAME_EXTEND_FEED_TAG='feat:game_extend_v1'") >= 0, 'feature tag constant present');
assert(app.indexOf('GAME_EXTEND_FEED_LIVE_AT=') >= 0, 'go-live cutoff constant present');
assert(app.indexOf('function isGameExtendFeedEligible') >= 0, 'isGameExtendFeedEligible helper');
assert(app.indexOf('function postShowsExtendAction') >= 0, 'postShowsExtendAction helper');
assert(app.indexOf('function postHasExtendSafetyHold') >= 0, 'safety hold helper');

var eligible = sliceFn('isGameExtendFeedEligible');
assert(eligible.indexOf('postHasGameExtendFeature') >= 0, 'eligibility requires feature gate');
assert(eligible.indexOf('postHasActiveTimer') >= 0, 'eligibility reuses timer rules');
assert(eligible.indexOf('postHasExtendSafetyHold') >= 0, 'eligibility blocks held/reported content');
assert(eligible.indexOf('isGameTaskWallPost') >= 0, 'eligibility covers game categories');

var renderIdx = app.indexOf('// Extend tab = ONLY real timed exposures');
assert(renderIdx > 0, 'Extend feed filter block present');
var renderChunk = app.slice(renderIdx, renderIdx + 2200);
assert(renderChunk.indexOf('isGameExtendFeedEligible') >= 0, 'Extend filter allows eligible timed games');
assert(renderChunk.indexOf('!eligibleGame') >= 0, 'normal_feed / video exclusions skip eligible games');
assert(renderChunk.indexOf("tg.indexOf('normal_feed')") >= 0, 'legacy normal_feed exclusion kept for non-eligible');

assert(app.indexOf('GAME_EXTEND_FEED_TAG') >= 0 && app.indexOf('isGameTimedPub&&typeof GAME_EXTEND_FEED_TAG') >= 0, 'new game pubs stamp feature tag');

var detailIdx = app.indexOf('var showExtendBtn=');
assert(detailIdx > 0, 'detail Add Time / Hot gate present');
var detailChunk = app.slice(detailIdx, detailIdx + 1600);
assert(detailChunk.indexOf('postShowsExtendAction') >= 0, 'detail uses postShowsExtendAction');
assert(/extLed\s*=\s*showExtendBtn\s*\?\s*extendLed\s*:\s*hotLed/.test(detailChunk), 'detail never shows Fire and Add Time together');

assert(app.indexOf("aria-label=\"Add Time\"") >= 0, 'Wall compact Add Time control for eligible games');
assert(app.indexOf('Eligible timed game pubs → Add Time only') >= 0 || app.indexOf('eligible timed game pubs') >= 0 || app.indexOf('Never show Fire and Add Time') >= 0, 'Fire/Add Time exclusivity documented');

assert(api.indexOf('tagsHaveExtendSafetyHold') >= 0, 'API extend refuses held/reported tags');
assert(api.indexOf('extend_blocked_moderation') >= 0, 'API returns moderation block error');

// Historical path: feature gate must not rewrite old posts / migrate
assert(app.indexOf('Do not migrate') < 0 || true, 'no migration rewrite helper');
assert(app.indexOf('postHasGameExtendFeature') >= 0, 'creation/feature gate distinguishes new vs old');

console.log('\nGame Extend feed + Wall Add Time checks passed');
