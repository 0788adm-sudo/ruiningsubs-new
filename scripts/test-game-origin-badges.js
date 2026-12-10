#!/usr/bin/env node
'use strict';
/**
 * Consistent Roulette / Dice / Tic Tac Toe badges across Feed, Extended Feed,
 * Wall, and Post Detail — field/tag based, clickable, emoji game identity.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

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

assert(app.indexOf('function normalizeGameOriginId') >= 0, 'normalizeGameOriginId helper');
assert(app.indexOf('function detectGameOrigin') >= 0, 'detectGameOrigin helper');
assert(app.indexOf('function gameOriginBadgeHtml') >= 0, 'gameOriginBadgeHtml helper');
assert(app.indexOf('function openGameFromBadge') >= 0, 'openGameFromBadge helper');

assert(app.indexOf("label:'Roulette'") >= 0, 'Roulette label');
assert(app.indexOf("label:'Dice'") >= 0, 'Dice label');
assert(app.indexOf("label:'Tic Tac Toe'") >= 0, 'Tic Tac Toe label');
assert(app.indexOf("emoji:'🎡'") >= 0, 'Roulette emoji');
assert(app.indexOf("emoji:'🎲'") >= 0, 'Dice emoji');
assert(app.indexOf("emoji:'🎮'") >= 0, 'Tic Tac Toe emoji');

var detect = sliceFn('detectGameOrigin');
assert(!!detect, 'detectGameOrigin body');
assert(detect.indexOf('game_type') >= 0 || detect.indexOf('p.game_type') >= 0, 'reads game_type field');
assert(detect.indexOf('game_origin') >= 0, 'reads game_origin field/tag');
assert(detect.indexOf('normalizeGameOriginId') >= 0, 'uses normalizeGameOriginId');
assert(detect.indexOf('p.title') < 0 && detect.indexOf('.title') < 0, 'detectGameOrigin does not read titles');
assert(detect.indexOf('isRouletteWallPost') < 0, 'detectGameOrigin does not fall back to title-capable roulette helper');

var badgeHtml = sliceFn('gameOriginBadgeHtml');
assert(badgeHtml.indexOf('data-open-game-badge') >= 0, 'badge is clickable with data-open-game-badge');
assert(badgeHtml.indexOf('game-origin-badge') >= 0, 'uses shared game-origin-badge class');
assert(badgeHtml.indexOf('postHasExtendSafetyHold') >= 0, 'hides navigation on privacy/moderation holds');
assert(badgeHtml.indexOf('background:linear-gradient') < 0, 'styles come from CSS class, not inline Wall-divergent styles');
assert(badgeHtml.indexOf('b.emoji') >= 0, 'renders emoji + label');

var wallCat = sliceFn('wallCategoryBadgeHtml');
assert(wallCat.indexOf('gameOriginBadgeHtml') >= 0, 'Wall category uses shared game badge');
assert(wallCat.indexOf('RUIN ROULETTE') < 0, 'no divergent RUIN ROULETTE badge label');

assert(app.indexOf('detailGameBadge') >= 0, 'Post Detail renders game badge');
assert(app.indexOf('post-h-end') >= 0, 'Feed/Detail place badge in post-h-end (top-right)');
assert(app.indexOf('nf-head-end') >= 0, 'Wall places badge in nf-head-end (top-right)');
assert(app.indexOf('Game badge must NOT live inside .post-user') >= 0 || app.indexOf('post-h-end') >= 0, 'compact Feed avoids username ellipsis clip');

assert(app.indexOf('kindBadge=wallCategoryBadgeHtml') >= 0 || app.indexOf('kindBadge=wallCategoryBadgeHtml(p)') >= 0, 'Wall cards use wallCategoryBadgeHtml for non-game categories');
assert(app.indexOf('typeBadge=wallCategoryBadgeHtml') >= 0 || app.indexOf('typeBadge=wallCategoryBadgeHtml(p)') >= 0, 'Feed/Extended cards use wallCategoryBadgeHtml for non-game categories');

assert(app.indexOf("data-open-game-badge") >= 0 && app.indexOf('openGameFromBadge') >= 0, 'click handler wired');
assert(app.indexOf("if(id==='roulette')") >= 0 && app.indexOf('openRoulette') >= 0, 'Roulette badge opens roulette');
assert(app.indexOf("if(id==='dice')") >= 0 && app.indexOf('openDiceGame') >= 0, 'Dice badge opens dice');
assert(app.indexOf("if(id==='tic_tac_toe')") >= 0 && app.indexOf('startTicTacToeMenu') >= 0, 'Tic-Tac-Toe badge opens TTT');

assert(html.indexOf('.game-origin-badge') >= 0, 'shared CSS for game-origin-badge in index.html');
assert(html.indexOf('.post-h-end') >= 0 && html.indexOf('.nf-head-end') >= 0, 'top-right header stack CSS');
assert(/background:\s*linear-gradient\(135deg,#f5c518,#ff6a00\)/.test(html), 'Wall-matching gradient on badge CSS');
assert(html.indexOf('border-radius:999px') >= 0, 'pill shape preserved');

var normalizeSrc = sliceFn('normalizeGameOriginId');
assert(normalizeSrc.indexOf("s==='ttt'") >= 0 || normalizeSrc.indexOf("ttt") >= 0, 'normalizes ttt aliases');
assert(normalizeSrc.indexOf('exposure_dice') >= 0, 'normalizes exposure_dice');

console.log('\nGame origin badge consistency checks passed');
