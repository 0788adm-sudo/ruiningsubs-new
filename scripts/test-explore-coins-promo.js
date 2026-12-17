#!/usr/bin/env node
/**
 * Explore Coins promo card — action prices + $5→60 promo.
 * Opens existing openCoinShop(); economy unchanged ($5→60, actions 10 each / print 350).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = '';
try {
  var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
  var appFile = path.join(root, 'app.' + build.build + '.js');
  if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
  app = fs.readFileSync(appFile, 'utf8');
} catch (e) {
  app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
}
var src = html + '\n' + app;
var failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed++;
    console.error('FAIL · ' + msg);
  } else {
    console.log('PASS · ' + msg);
  }
}

var exploreStart = html.indexOf('id="panel-explore"');
var exploreEnd = html.indexOf('id="panel-profile"', exploreStart);
if (exploreEnd < 0) exploreEnd = html.indexOf('id="panel-doms"', exploreStart);
assert(exploreStart >= 0 && exploreEnd > exploreStart, 'Explore panel bounds');
var explore = html.slice(exploreStart, exploreEnd);

assert(!/explore-allposts-card|btn-explore-allposts|Discover all community publications/.test(explore), 'no ALL POSTS card in Explore');
assert(/id="btn-explore-coins-promo"/.test(explore), 'promo button id');
assert(/class="explore-coins-promo"/.test(explore), 'promo card class');
assert(/onclick="openCoinShop\(\)"/.test(explore), 'opens existing coin shop');
assert(/UNLOCK ACTIONS/.test(explore), 'unlock actions headline');
assert(/Delete:\s*10 Coins/.test(explore) && /Pin:\s*10 Coins/.test(explore), 'Delete/Pin prices shown');
assert(/Roulette:\s*10 Coins/.test(explore) && /Print:\s*350\s*\/\s*450 Coins/.test(explore), 'Roulette/Print prices shown');
assert((explore.match(/Delete:\s*10 Coins|Pin:\s*10 Coins|Roulette:\s*10 Coins|Print:\s*350\s*\/\s*450 Coins/g) || []).length >= 4, 'four action price lines');
assert(/\$1 USD = 10 Coins/.test(explore), 'base rate shown');
assert(/60 Coins PROMO/.test(explore) && /\$5 USD/.test(explore), '60 Coins · $5 promo');
assert(/\+10 Coins extra/.test(explore), 'promo bonus called out');
assert(/explore-coins-promo-icon/.test(explore) && /explore-coins-promo-side/.test(explore), 'coin icon + promo side');

assert(/\.explore-coins-promo\{/.test(html), 'promo CSS present');
assert(/radial-gradient[\s\S]{0,80}124,58,237/.test(html) && /255,106,0/.test(html), 'purple + orange gradient accents');

// Feed ALL POSTS untouched
assert(html.includes('data-feed-tab="all"') && html.includes('>ALL POSTS<'), 'Feed ALL POSTS tab kept');
assert(src.includes('function openFeedAllPosts') || html.includes('onclick="openFeedAllPosts()"'), 'openFeedAllPosts kept');
assert(html.includes('id="panel-wall"') && html.includes('id="explore-normal-posts"'), 'All Posts panel kept');

// Economy unchanged
assert(/usd:\s*5,\s*coins:\s*60/.test(src) || src.indexOf('{usd:5,coins:60') >= 0 || /usd:5,\s*coins:60/.test(src), '$5 → 60 pack');
assert(/pin:\s*10/.test(src) && /delete:\s*10/.test(src), 'Pin/Delete still 10');
assert(/print:\s*350/.test(src), 'Print still 350');
assert(src.includes('function openCoinShop'), 'openCoinShop retained');
assert(/return id==='panel-wall';/.test(app) && !/return id==='panel-wall'\|\|id==='panel-explore';/.test(app), 'Explore not treated as wall feed');

// Soft Browse All Posts only — no competing hero card
assert(!/btn-explore-allposts|explore-allposts-card/.test(html), 'no hero All Posts explore card');
assert(/btn-explore-browse-all/.test(html), 'soft Browse All Posts link present');

// Popular + Games visual anchors
assert(/explore-card-trend-ico/.test(explore), 'Popular content trend icon');
assert(/explore-games-ico/.test(explore) && /🐽/.test(explore), 'Games gamepad + pig icons');
assert(/Genuine recent engagement/.test(explore), 'Popular content subtitle kept');
assert(/Ruin Roulette · Exposure Dice · Triki/.test(explore), 'Games subtitle kept');

// Scroll stability guards in Explore markup
assert(/content-visibility:visible/.test(html), 'Explore content-visibility kept visible');
assert(/explore-map-preview-wrap\{[\s\S]{0,500}?contain:strict/.test(html), 'map preview contain:strict');
assert(/bumpExploreMapPreview|bindExploreMapPreviewKeepAlive/.test(html), 'map preview keep-alive helpers');

if (failed) {
  console.error('\n' + failed + ' explore coins promo check(s) failed');
  process.exit(1);
}
console.log('\nExplore Coins promo checks passed');
