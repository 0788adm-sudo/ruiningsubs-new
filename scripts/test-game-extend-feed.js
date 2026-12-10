#!/usr/bin/env node
'use strict';
/**
 * Roulette / Dice / Tic Tac Toe timed publications share one Extend feed lifecycle:
 * eligibility, feature tag on publish, countdown, Wall Add Time, no moderation holds.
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
assert(eligible.indexOf('postHasActiveTimer') >= 0, 'eligibility reuses timer rules');
assert(eligible.indexOf('postHasExtendSafetyHold') >= 0, 'eligibility blocks held/reported content');
assert(eligible.indexOf('isGameTaskWallPost') >= 0, 'eligibility covers game categories');
assert(
  !/if\s*\(\s*!postHasGameExtendFeature/.test(eligible) &&
    !/postHasGameExtendFeature\s*\(\s*p\s*\)/.test(eligible),
  'live timed game proofs are not blocked solely by feature-tag cutoff'
);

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
assert(app.indexOf('Eligible timed game pubs → Add Time only') >= 0 || app.indexOf('eligible timed game pubs') >= 0 || app.indexOf('Never show Fire and Add Time') >= 0 || app.indexOf('Game pubs + timed posts → Add Time') >= 0 || app.indexOf('games pubs always Extend') >= 0 || app.indexOf('if(isGame) return true') >= 0, 'Fire/Add Time exclusivity documented');
var showAct = sliceFn('postShowsExtendAction');
assert(showAct.indexOf('if(isGame) return true') >= 0, 'Wall/Feed: all game pubs show Extend (never Hot)');
assert(app.indexOf("Game pubs never show Hot") >= 0 || app.indexOf("nf-timer-chip\">⏱ +") >= 0, 'Wall head chip uses ⏱ +amount for timeless games');
assert(app.indexOf("if(isGameCard) return extBtn") >= 0, 'Feed cards: game pubs return Extend only');

assert(api.indexOf('tagsHaveExtendSafetyHold') >= 0, 'API extend refuses held/reported tags');
assert(api.indexOf('extend_blocked_moderation') >= 0, 'API returns moderation block error');

assert(app.indexOf('postHasGameExtendFeature') >= 0, 'creation/feature gate helper retained');

// Parity: Roulette / Dice / Tic Tac Toe share publish → Extend navigation + identity tags.
assert(app.indexOf("gameId==='roulette'") >= 0 && app.indexOf("tags.push('roulette','roulette_task')") >= 0, 'Roulette tags stamped');
assert(app.indexOf("gameId==='dice'") >= 0 && app.indexOf("tags.push('dice','exposure_dice')") >= 0, 'Dice tags stamped');
assert(app.indexOf("gameId==='tic_tac_toe'") >= 0 && app.indexOf("tags.push('tic_tac_toe','ttt_challenge')") >= 0, 'Tic Tac Toe tags stamped');
assert(app.indexOf('Feed to Extend') >= 0, 'Feed to Extend copy present for game proofs');
assert(app.indexOf("currentFilter='new'") >= 0 && app.indexOf('Same post-publish surface as regular Extend') >= 0, 'game publish jumps to Newest Extend');
assert(app.indexOf('function markGamePlayPublished') >= 0 && app.indexOf('wasGamePlayPublished') >= 0, 'cross-game duplicate publish guard');
assert(app.indexOf('This result was already published') >= 0, 'duplicate publish blocked before create');
assert(app.indexOf('isTimedGameWrite') >= 0, 'CF/SB fallback keeps expires_at for timed game videos');
assert(app.indexOf('function videoPostKeepsExtendTimer') >= 0, 'videoPostKeepsExtendTimer helper for timed game videos');
assert(app.indexOf('videoPostKeepsExtendTimer(p)') >= 0 || app.indexOf('videoPostKeepsExtendTimer(mapped)') >= 0, 'sanitize/lookup keep game video timers');
var sanitize = sliceFn('sanitizeVideoPostMedia');
assert(sanitize.indexOf('videoPostKeepsExtendTimer') >= 0, 'sanitizeVideoPostMedia does not strip timed game video expiry');
assert(sanitize.indexOf("t==='tic_tac_toe'") >= 0 || app.indexOf("t==='tic_tac_toe'||t==='ttt_challenge'") >= 0, 'TTT tags keep Extend timer on video proofs');

// Badge identity required by product: emoji + game name.
assert(app.indexOf("emoji:'🎡'") >= 0 && app.indexOf("label:'Roulette'") >= 0, '🎡 Roulette identity');
assert(app.indexOf("emoji:'🎲'") >= 0 && app.indexOf("label:'Dice'") >= 0, '🎲 Dice identity');
assert(app.indexOf("emoji:'🎮'") >= 0 && app.indexOf("label:'Tic Tac Toe'") >= 0, '🎮 Tic Tac Toe identity');
var badgeHtml = sliceFn('gameOriginBadgeHtml');
assert(badgeHtml.indexOf('b.emoji') >= 0, 'badge HTML includes emoji prefix');

console.log('\nGame Extend feed + Wall Add Time checks passed');
