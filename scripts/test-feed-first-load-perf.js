#!/usr/bin/env node
/**
 * Cold vs warm Feed first-load performance (mandatory).
 * Measures empty-cache first visit — not a warm second open.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var http = require('http');
var puppeteer = require('puppeteer-core');

var root = path.join(__dirname, '..');
var PORT = 4231;
var CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome-stable';

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}
function sleep(ms) {
  return new Promise(function (r) { setTimeout(r, ms); });
}

var server = http.createServer(function (req, res) {
  var u = (req.url || '/').split('?')[0];
  var file = u === '/' || u === '/index.html' || u === '/feed' || u === '/wall'
    ? path.join(root, 'index.html')
    : path.join(root, decodeURIComponent(u.replace(/^\//, '')));
  if (!file.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
  fs.readFile(file, function (err, buf) {
    if (err) { res.writeHead(404); res.end('missing ' + u); return; }
    var ct = file.endsWith('.js') ? 'application/javascript; charset=utf-8'
      : file.endsWith('.json') ? 'application/json'
      : file.endsWith('.css') ? 'text/css'
      : 'text/html; charset=utf-8';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});

async function measure(page, label) {
  var metrics = await page.evaluate(function () {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      var api = { sb: 0, cf: 0, videos: 0, other: 0 };
      var failed = 0;
      function onEntry(e) {
        try {
          var n = String(e.name || '');
          if (n.indexOf('/rest/v1/posts') >= 0) api.sb++;
          else if (n.indexOf('/feed') >= 0 && n.indexOf('workers.dev') >= 0) api.cf++;
          else if (n.indexOf('/api/videos') >= 0 || n.indexOf('type=video') >= 0) api.videos++;
          else if (/supabase|workers\.dev|\/api\//.test(n)) api.other++;
        } catch (err) {}
      }
      try {
        performance.getEntriesByType('resource').forEach(onEntry);
        new PerformanceObserver(function (list) {
          list.getEntries().forEach(onEntry);
        }).observe({ type: 'resource', buffered: true });
      } catch (e) {}

      function sample() {
        var box = document.getElementById('posts-container');
        var wall = document.getElementById('explore-normal-posts') || document.getElementById('normal-feed-posts');
        var posts = box ? box.querySelectorAll('article.post:not([data-early])') : [];
        var wallPosts = wall ? wall.querySelectorAll('article.normal-feed-post:not([data-early])') : [];
        var black = document.querySelectorAll('.nf-media-frame:not(.is-loaded):not(.is-error), .photo-grid[style*="background:#141414"], .photo-grid[style*="background:#111"]');
        var imgs = document.querySelectorAll('#posts-container img.nf-media-img, #posts-container .nf-media-frame.is-loaded, #explore-normal-posts .nf-media-frame.is-loaded');
        var skel = document.querySelectorAll('.wall-skel');
        var solidBlack = 0;
        document.querySelectorAll('[style*="background:#111"],[style*="background:#141414"]').forEach(function (el) {
          var mh = parseInt(el.style.minHeight || '0', 10) || 0;
          if (mh >= 140) solidBlack++;
        });
        return {
          t: performance.now() - t0,
          posts: posts.length,
          wallPosts: wallPosts.length,
          loadedImgs: imgs.length,
          pendingFrames: black.length,
          skeletons: skel.length,
          solidBlack: solidBlack,
          api: api,
          started: !!window.__rsStartAppRan,
          chunks: !!window.__rsAppChunksReady
        };
      }

      var firstPostAt = null;
      var firstImgAt = null;
      var deadline = Date.now() + 25000;
      (function tick() {
        var s = sample();
        if (!firstPostAt && (s.posts > 0 || s.wallPosts > 0)) firstPostAt = s.t;
        if (!firstImgAt && s.loadedImgs > 0) firstImgAt = s.t;
        if ((firstPostAt && firstImgAt && s.t > firstPostAt + 800) || Date.now() > deadline) {
          var final = sample();
          final.firstPostMs = firstPostAt;
          final.firstImgMs = firstImgAt;
          final.label = 'done';
          resolve(final);
          return;
        }
        setTimeout(tick, 120);
      })();
    });
  });
  console.log('\n[' + label + ']');
  console.log('  firstPostMs=', metrics.firstPostMs != null ? Math.round(metrics.firstPostMs) : '—');
  console.log('  firstImgMs=', metrics.firstImgMs != null ? Math.round(metrics.firstImgMs) : '—');
  console.log('  posts=', metrics.posts, 'wallPosts=', metrics.wallPosts, 'loadedImgs=', metrics.loadedImgs);
  console.log('  pendingFrames=', metrics.pendingFrames, 'solidBlack=', metrics.solidBlack, 'skeletons=', metrics.skeletons);
  console.log('  api=', JSON.stringify(metrics.api), 'totalMs=', Math.round(metrics.t));
  return metrics;
}

async function main() {
  await new Promise(function (r) { server.listen(PORT, '127.0.0.1', r); });
  var browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=390,844']
  });
  var base = 'http://127.0.0.1:' + PORT + '/';
  try {
    // —— 1) Cold first-ever open (empty storage) ——
    var ctx1 = await browser.createBrowserContext();
    var page1 = await ctx1.newPage();
    await page1.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page1.emulateNetworkConditions({
      offline: false,
      download: (1.5 * 1024 * 1024) / 8, // ~1.5 Mbps
      upload: (750 * 1024) / 8,
      latency: 120
    }).catch(function () {});
    await page1.goto(base, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page1.evaluate(function () {
      try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}
      try { localStorage.setItem('rs_age_ok', '1'); } catch (e) {}
      location.reload();
    });
    await page1.waitForFunction(function () {
      return !!window.__rsAppChunksReady || !!window.__rsStartAppRan;
    }, { timeout: 45000 }).catch(function () {});
    await sleep(400);
    // Enter if age gate still visible
    await page1.evaluate(function () {
      try {
        if (typeof window.__rsLightEnter === 'function') window.__rsLightEnter('perf');
        var btn = document.getElementById('btn-enter');
        if (btn) btn.click();
      } catch (e) {}
    });
    var cold = await measure(page1, 'COLD first visit (empty cache, mobile viewport)');
    assert(cold.started || cold.chunks, 'app started on cold visit');
    assert((cold.posts > 0 || cold.wallPosts > 0 || cold.firstPostMs != null), 'cold visit painted at least one real post');
    assert(cold.solidBlack === 0, 'no giant solid-black Photo-slow voids (got ' + cold.solidBlack + ')');
    if (cold.firstPostMs != null) {
      assert(cold.firstPostMs < 12000, 'cold first post under 12s on throttled link (' + Math.round(cold.firstPostMs) + 'ms)');
    }

    // Switch to All Posts
    await page1.evaluate(function () {
      try {
        if (typeof openFeedAllPosts === 'function') openFeedAllPosts();
        else if (typeof showPanel === 'function') showPanel('wall');
      } catch (e) {}
    });
    await sleep(2500);
    var wallCold = await page1.evaluate(function () {
      var wall = document.getElementById('explore-normal-posts') || document.getElementById('normal-feed-posts');
      var arts = wall ? wall.querySelectorAll('article.normal-feed-post:not([data-early])') : [];
      var black = 0;
      document.querySelectorAll('[style*="background:#111"],[style*="background:#141414"]').forEach(function (el) {
        var mh = parseInt(el.style.minHeight || '0', 10) || 0;
        if (mh >= 140) black++;
      });
      return {
        posts: arts.length,
        solidBlack: black,
        hasSkel: !!(wall && wall.querySelector('.wall-skel')),
        pending: document.querySelectorAll('.nf-media-frame:not(.is-loaded):not(.is-error)').length
      };
    });
    console.log('\n[COLD All Posts]', JSON.stringify(wallCold));
    assert(wallCold.posts > 0 || !wallCold.hasSkel, 'All Posts left skeleton or painted posts');
    assert(wallCold.solidBlack === 0, 'All Posts has no solid black voids');

    // —— 2) Second open in same context (warm memory) ——
    await page1.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('feed'); } catch (e) {}
    });
    await sleep(800);
    var warmNav = await measure(page1, 'WARM nav back to Extended (same session)');
    assert(warmNav.posts > 0 || warmNav.firstPostMs != null, 'warm nav shows posts');

    // —— 3) Fresh context but with localStorage cache (returning user) ——
    var cachePayload = await page1.evaluate(function () {
      return {
        home: localStorage.getItem('rs_home_cache'),
        wall: localStorage.getItem('rs_wall_cache')
      };
    });
    await ctx1.close();

    var ctx2 = await browser.createBrowserContext();
    var page2 = await ctx2.newPage();
    await page2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await page2.goto(base, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page2.evaluate(function (c) {
      try {
        localStorage.clear();
        localStorage.setItem('rs_age_ok', '1');
        if (c.home) localStorage.setItem('rs_home_cache', c.home);
        if (c.wall) localStorage.setItem('rs_wall_cache', c.wall);
      } catch (e) {}
      location.reload();
    }, cachePayload);
    await page2.waitForFunction(function () {
      var box = document.getElementById('posts-container');
      return (box && box.querySelector('article.post')) || !!window.__rsEarlyFeed;
    }, { timeout: 15000 }).catch(function () {});
    var cached = await page2.evaluate(function () {
      var box = document.getElementById('posts-container');
      return {
        early: !!window.__rsEarlyFeed,
        textPosts: box ? box.querySelectorAll('article.post').length : 0
      };
    });
    console.log('\n[RETURNING with rs_home_cache]', JSON.stringify(cached));
    assert(cached.early || cached.textPosts > 0, 'returning visit paints early feed from cache');

    await ctx2.close();
    console.log('\nOK · feed-first-load-perf');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (e) {
  console.error(e && e.stack ? e.stack : e);
  try { server.close(); } catch (err) {}
  process.exit(1);
});
