#!/usr/bin/env node
/**
 * Feed load freeze — post-#196 regression.
 *
 * Symptoms (production 2026-11-29):
 *   - Age gate gone; shell shows "Loading…" forever
 *   - Chrome "La página no responde" on normal sessions
 *   - Incognito works (no SW / empty storage / cold JS cache)
 *
 * Root cause: light entry painted the shell, then a single ~1.7MB app.js
 * parse/compile blocked the main thread before boot/loadPosts could run.
 *
 * Fix verified here:
 *   - app loads as sequential chunks with yields between scripts
 *   - returning users paint early feed from rs_home_cache
 *   - boot yields initUser → setupUI → feed
 *   - SW v6 still recovers blank documents
 *   - page stays responsive while chunks load
 */
'use strict';
var fs = require('fs');
var path = require('path');
var http = require('http');
var puppeteer = require('puppeteer-core');

var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
var chunksMeta = JSON.parse(fs.readFileSync(path.join(root, '_app_chunks.json'), 'utf8'));
var PORT = 4228;

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}
function sleep(ms) {
  return new Promise(function (r) { setTimeout(r, ms); });
}

/* —— Static —— */
assert(chunksMeta.build === build.build, 'chunk manifest build matches build.json');
var chunkFiles = chunksMeta.files || chunksMeta.chunks || [];
assert(Array.isArray(chunkFiles) && chunkFiles.length >= 4, 'chunk manifest lists parts');
chunkFiles.forEach(function (f) {
  assert(fs.existsSync(path.join(root, f)), 'chunk file exists: ' + f);
  assert(html.indexOf('/' + f) >= 0, 'index.html references ' + f);
});
assert(html.indexOf('loadAppChunks') >= 0, 'index uses loadAppChunks');
assert(html.indexOf('earlyFeedFromCache') >= 0, 'earlyFeedFromCache present');
assert(html.indexOf('__rsAppChunksReady') >= 0, 'gates start on __rsAppChunksReady');
assert(/function boot\(\)\s*\{[\s\S]{0,200}setTimeout/.test(fs.readFileSync(path.join(root, 'app.js'), 'utf8')),
  'boot yields via setTimeout');
assert(/RS_SW_VERSION\s*=\s*7/.test(sw), 'SW is v7');
assert(html.indexOf('rs_sw_recovered_v7') >= 0, 'page recovery key is v7');
assert(html.indexOf('chunk-preload') >= 0 || html.indexOf('preloadChunks') >= 0, 'chunk preload present');
assert(html.indexOf('canStartHeavy') >= 0 || html.indexOf('__rsLightEntered') >= 0, 'heavy start gated on light entry');
assert(html.indexOf('hardReloadOnce') >= 0, 'stuck-boot hard reload present');

var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
assert((vercel.headers || []).some(function (h) { return h.source === '/app.:build.p:part.js'; }),
  'vercel immutable headers for chunks');
var csdSources = (vercel.headers || []).filter(function (h) {
  return (h.headers || []).some(function (x) { return /clear-site-data/i.test(x.key || ''); });
}).map(function (h) { return h.source; });
assert(csdSources.length === 1 && csdSources[0] === '/sw.js',
  'Clear-Site-Data only on /sw.js (not HTML/build): ' + csdSources.join(','));

console.log('\nStatic feed-freeze guards passed.\n');

var server = http.createServer(function (req, res) {
  var u = (req.url || '/').split('?')[0];
  var file = u === '/' || u === '/index.html' || u === '/feed'
    ? path.join(root, 'index.html')
    : path.join(root, decodeURIComponent(u.replace(/^\//, '')));
  if (!file.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
  fs.readFile(file, function (err, buf) {
    if (err) { res.writeHead(404); res.end('missing ' + u); return; }
    var ct = file.endsWith('.js') ? 'application/javascript; charset=utf-8'
      : file.endsWith('.json') ? 'application/json'
      : 'text/html; charset=utf-8';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});

async function launch() {
  return puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable',
    headless: true,
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
}

async function main() {
  await new Promise(function (r) { server.listen(PORT, '127.0.0.1', r); });
  var browser = await launch();
  var base = 'http://127.0.0.1:' + PORT + '/';
  try {
    // Returning user with cached feed — must paint early posts before full parse.
    var ctx = await browser.createBrowserContext();
    var page = await ctx.newPage();
    await page.goto(base + '?seed=cache', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(function () {
      var sample = [];
      for (var i = 0; i < 8; i++) {
        sample.push({ id: 'c' + i, title: 'Cached post ' + i, user: 'user' + i });
      }
      localStorage.setItem('rs_age_ok', '1');
      localStorage.setItem('rs_home_cache', JSON.stringify(sample));
      localStorage.setItem('rs_session_probe', 'feed-freeze');
      location.reload();
    });
    await page.waitForFunction(function () {
      var box = document.getElementById('posts-container');
      return box && /Cached post/.test(box.textContent || '');
    }, { timeout: 12000 });
    var early = await page.evaluate(function () {
      var box = document.getElementById('posts-container');
      return {
        earlyFlag: !!window.__rsEarlyFeed,
        text: ((box && box.textContent) || '').slice(0, 120),
        gateHidden: document.getElementById('age-gate').classList.contains('hidden'),
        appShow: document.getElementById('app').classList.contains('show')
      };
    });
    assert(early.gateHidden && early.appShow, 'returning shell visible');
    assert(/Cached post/.test(early.text), 'early feed paints from rs_home_cache');
    console.log('  · early feed text=' + JSON.stringify(early.text).slice(0, 80));

    // Page must stay responsive while remaining chunks / boot settle.
    var responsive = await page.evaluate(function () {
      return new Promise(function (resolve) {
        var t0 = performance.now();
        setTimeout(function () {
          resolve({ delayMs: performance.now() - t0, ready: !!window.__rsAppChunksReady, started: !!window.__rsStartAppRan });
        }, 50);
      });
    });
    assert(responsive.delayMs < 800, 'main thread responds to timer within 800ms (' + Math.round(responsive.delayMs) + 'ms)');

    // Wait for full boot
    await page.waitForFunction(function () {
      return !!window.__rsStartAppRan && !!window.__rsAppChunksReady;
    }, { timeout: 45000 });
    await sleep(2500);
    var after = await page.evaluate(function () {
      var box = document.getElementById('posts-container');
      return {
        started: !!window.__rsStartAppRan,
        chunks: !!window.__rsAppChunksReady,
        probe: localStorage.getItem('rs_session_probe'),
        age: localStorage.getItem('rs_age_ok'),
        blank: !document.getElementById('app'),
        stuckLoading: /Loading…|Loading\.\.\./i.test((box && box.textContent) || '') && !box.querySelector('article.post'),
        hasPost: !!(box && box.querySelector('article.post'))
      };
    });
    assert(after.started && after.chunks && !after.blank, 'chunks ready + app started');
    assert(after.probe === 'feed-freeze' && after.age === '1', 'session preserved');
    assert(!after.stuckLoading || after.hasPost, 'feed not stuck on eternal Loading…');
    console.log('  · started=' + after.started + ' hasPost=' + after.hasPost);

    // Chunk size guard — no single part near the old monolith size
    var sizes = chunkFiles.map(function (f) { return fs.statSync(path.join(root, f)).size; });
    var max = Math.max.apply(null, sizes);
    assert(max < 450000, 'largest chunk under 450KB (was 1.7MB): ' + max);
    assert(sizes.reduce(function (a, b) { return a + b; }, 0) > 1000000, 'chunks cover full app');

    await ctx.close();
    console.log('\nOK · feed-load-freeze-chunks');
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
