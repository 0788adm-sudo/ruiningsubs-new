#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var appSrc = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
html = html + '\n' + appSrc;
var game = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');
var spend = fs.readFileSync(path.join(root, 'api', 'fc-spend.js'), 'utf8');
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(/FREE_USES_PER_GAME\s*=\s*Number\([^)]*\|\|\s*3\)/.test(game), 'server free uses = 3');
assert(/ROULETTE_PACK_SPINS\s*=\s*Number\([^)]*\|\|\s*10\)/.test(game), 'server pack = 10 spins');
assert(/FC_ROULETTE_PACK\s*=\s*Number\([^)]*\|\|\s*10\)/.test(game), 'server pack cost = 10 FC');
assert(game.includes("action === 'buy_pack'") && game.includes('!packSpend.reused'), 'buy_pack skips duplicate pack credit');
assert(game.includes("kind: 'pack_spin'") && game.includes('roulettePackBalance'), 'pack spins consumed server-side');
assert(spend.includes('roulette_pack: Number(process.env.FC_COST_ROULETTE_PACK || 10)'), 'fc-spend roulette_pack cost');

assert(html.includes('var ROULETTE_FREE_PER_DAY=3') || html.includes('var GAME_FREE_USES=3'), 'client free = 3');
assert(html.includes('var ROULETTE_PACK_SPINS=10') && html.includes('var ROULETTE_PACK_FC=10'), 'client pack constants');
assert(html.includes('lastRoulettePlayId') && html.includes('rs_roulette_last_challenge'), 'spin ↔ challenge association');
assert(html.includes('rs_roulette_published') && html.includes('__pendingRoulettePublish'), 'duplicate publish guard');
assert(html.includes("tags.push('roulette','roulette_task')") || html.includes("tagsEl.value = 'roulette, roulette_task"), 'publish tags roulette category');
assert(html.includes("setWallFilter('tasks')") || html.includes("setWallFilter('roulette')"), 'after publish jump to Tasks feed');
assert(
  (html.includes('roulette-wall-badge') || html.includes('game_badge_roulette')) &&
    (html.includes('🎲 Roulette') ||
      html.includes('🎡 Ruin Roulette') ||
      html.includes("label:'🎡 Ruin Roulette'") ||
      html.includes("label:'ROULETTE'") ||
      html.includes("emoji:'🎡'")),
  'Roulette badge on cards'
);
assert(html.includes('wallSortMode') && html.includes('rs_wall_sort_'), 'independent per-category sort memory');
assert(html.includes('(Number(b.created)||0)-(Number(a.created)||0)'), 'Most Recent = created DESC');
assert(html.includes('PayPal $5 · MartinJimenez205') || html.includes('paypal.me/MartinJimenez205/5'), 'PayPal Jimenez CTAs remain for Coins recharge');
assert(html.includes('function requestPinAction') && html.includes('10 Coins'), 'Pin spends 10 Coins (not $5 per pin)');
assert(html.includes('Paid delete ·') && html.includes('10 Coins'), 'Delete uses Coins balance');
assert(html.includes('Recharge Coins') && html.includes('60 Coins — $5 USD'), 'Recharge pack $5 → 60 Coins');
assert(html.includes('requestRoulettePackPayPal') && html.includes('roulette_pack_request'), 'Roulette PayPal pending approval');
assert((html.includes('claimRoulettePackPaid')||html.includes('claimGamePackPaid')) && (html.includes("I've Paid")||html.includes('YA PAGUÉ')||html.includes('I PAID')), 'I PAID claim spins');
assert(html.includes('BUY 10 EXTRA SPINS'), 'buy extra spins CTA');
assert(html.includes('does <strong style="color:#fff">not</strong> auto-credit') || html.includes('does not auto-pin'), 'no auto-grant messaging');

console.log('\nRoulette / Wall / payments checks passed');
