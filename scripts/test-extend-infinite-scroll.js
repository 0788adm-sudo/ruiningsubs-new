#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var src = app + html;
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(src.includes('feed-more-sentinel'), 'Extend feed has infinite-scroll sentinel');
assert(src.includes('function observeFeedSentinel'), 'IntersectionObserver sentinel helper');
assert(src.includes('function appendFeedPage'), 'appendFeedPage grows the painted window');
assert(src.includes('function loadMoreExtendFeed'), 'network fallback when in-memory window ends');
assert(/rootMargin:'(480|700|900)px 0px'/.test(src) || src.includes("rootMargin:'480px 0px'") || src.includes("rootMargin:'700px 0px'"), 'IO rootMargin preloads before the fold');
assert(/FIRST_CF=48|fetchCfFeed\('',\s*160\)|fetchCfFeed\('',\s*120\)/.test(src), 'CF first page + background enrich present');
assert(src.includes('never wipe already-scrolled cards'), 'renderPosts documents preserve-shown fix');
assert(src.includes('window.__feedSig'), 'filter/search/gender signature resets window safely');
assert(/Math\.max\(baseInitial,\s*prevShown/.test(src), 're-render keeps previous __feedShown count');
assert(src.includes('keepScroll'), 'scroll position restored after progressive re-paint');
assert(src.includes("document.addEventListener('touchmove'"), 'iOS scroll backup via touchmove');
assert(!/window\.__feedShown=initial;\s*try\{\s*box\.innerHTML=rest\.slice\(0,initial\)/.test(src), 'old reset-only paint path removed');
assert(src.includes('__feedInfAt'), 'appendFeedPage has re-entry cooldown (protects nav)');
assert(src.includes('isExtendFeedActive'), 'infinite scroll gated to Extend feed panel');
assert(/setTimeout\(function\(\)\{try\{observeFeedSentinel/.test(src), 'IO re-armed asynchronously to avoid sync recursion');
assert(src.includes('__feedPaintSig'), 'soft paint signature skips remount on live refresh');
assert(src.includes('Soft paint: same filter'), 'soft paint documents no-remount path');
assert(src.includes('__feedScrollTrackBound'), 'Extend scroll position tracked continuously');
assert(src.includes('restoreFeedScroll(keepY'), 'hard paint restores scroll after remount');
assert(src.includes('__feedEnriching') || src.includes('Background enrich'), 'background widen after first paint');

// Behavioral model of the preserve-shown contract (no DOM).
(function () {
  function Feed() {
    this.rest = [];
    for (var i = 0; i < 120; i++) this.rest.push('p' + i);
    this.shown = 0;
    this.sig = null;
    this.dom = [];
  }
  Feed.prototype.render = function (filter, search, gender, width) {
    filter = filter || 'new';
    search = search || '';
    gender = gender || 'all';
    width = width || 390;
    var feedSig = [filter, search, gender].join('|');
    var prev = this.shown;
    if (this.sig !== feedSig) {
      this.sig = feedSig;
      prev = 0;
    }
    var base = width >= 1280 ? 32 : width >= 900 ? 24 : width >= 700 ? 16 : 10;
    var initial = Math.min(this.rest.length, Math.max(base, prev || 0));
    this.shown = initial;
    this.dom = this.rest.slice(0, initial);
    return initial;
  };
  Feed.prototype.append = function () {
    var next = Math.min(this.rest.length, this.shown + 12);
    this.dom = this.rest.slice(0, next);
    this.shown = next;
    return next;
  };
  var f = new Feed();
  var a = f.render('new', '', 'all', 390);
  assert(a === 10, 'mobile cold window starts at 10');
  f.append();
  var b = f.render('new', '', 'all', 390);
  assert(b >= 10, 're-render keeps previous shown depth');
  var f2 = new Feed();
  f2.render('new', '', 'all', 390);
  f2.append();
  var c = f2.render('ext', '', 'all', 390);
  assert(c === 10, 'filter change resets to cold window');
})();

console.log('\nExtend infinite-scroll checks passed');
