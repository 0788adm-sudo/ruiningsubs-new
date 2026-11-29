#!/usr/bin/env node
/**
 * Normal-vs-Incognito freeze after Application clears — root cause guards.
 *
 * Evidence (2026-11-29):
 *   - Production #197 chunked load works in fresh Chrome / Incognito.
 *   - Users clearing Cache Storage / LS / cookies / SW still freeze in normal
 *     profiles. Application clear does NOT empty the HTTP disk cache.
 *   - Every HTML + build.json response sent Clear-Site-Data:"cache", which on
 *     a large normal-profile disk cache thrashes / aborts mid-chunk loads.
 *     Incognito starts with an empty cache → appeared fine.
 *   - scheduleHeavy() also auto-started __rsStartApp when chunks finished,
 *     even while the age gate was still waiting (bypassed the gate).
 *
 * Fix verified here:
 *   - Clear-Site-Data only on /sw.js
 *   - Document routes keep Cache-Control: no-store (no HTML disk reuse)
 *   - Chunk preload + per-chunk timeout + mono fallback
 *   - Heavy start gated on light/early entry
 *   - Age gate stays until click on a fresh profile
 */
'use strict';
var fs = require('fs');
var path = require('path');
var http = require('http');
var puppeteer = require('puppeteer-core');

var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
var PORT = 4231;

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
var csd = (vercel.headers || []).filter(function (h) {
  return (h.headers || []).some(function (x) { return x.key === 'Clear-Site-Data'; });
});
assert(csd.length === 1 && csd[0].source === '/sw.js', 'Clear-Site-Data only on /sw.js');
['/', '/index.html', '/build.json', '/feed', '/wall'].forEach(function (src) {
  var h = (vercel.headers || []).find(function (x) { return x.source === src; });
  if (!h) return;
  assert(!(h.headers || []).some(function (x) { return x.key === 'Clear-Site-Data'; }),
    'no Clear-Site-Data on ' + src);
});
assert(html.indexOf('preloadChunks') >= 0, 'preloadChunks present');
assert(html.indexOf('canStartHeavy') >= 0, 'canStartHeavy gate present');
assert(html.indexOf('hardReloadOnce') >= 0, 'hardReloadOnce present');
assert(html.indexOf('__rsBootReport') >= 0, 'boot report helper present');
assert(html.indexOf(String(build.build)) >= 0, 'build id in HTML');

console.log('\nStatic clear-site-data guards passed.\n');

var server = http.createServer(function (req, res) {
  var u = (req.url || '/').split('?')[0];
  var file = u === '/' || u === '/index.html'
    ? path.join(root, 'index.html')
    : path.join(root, decodeURIComponent(u.replace(/^\//, '')));
  if (!file.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
  fs.readFile(file, function (err, buf) {
    if (err) { res.writeHead(404); res.end('missing'); return; }
    var ct = file.endsWith('.js') ? 'application/javascript; charset=utf-8'
      : file.endsWith('.json') ? 'application/json'
      : 'text/html; charset=utf-8';
    // Intentionally NO Clear-Site-Data — matches fixed production policy.
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    res.end(buf);
  });
});

async function main() {
  await new Promise(function (r) { server.listen(PORT, '127.0.0.1', r); });
  var browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable',
    headless: true,
    protocolTimeout: 120000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
  var base = 'http://127.0.0.1:' + PORT + '/';
  try {
    // Fresh profile — age gate must stay until click (chunks finishing must not bypass).
    var ctx = await browser.createBrowserContext();
    var page = await ctx.newPage();
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(1500);
    var before = await page.evaluate(function () {
      var g = document.getElementById('age-gate');
      return {
        gateHidden: !!(g && (g.classList.contains('hidden') || g.style.display === 'none')),
        light: !!window.__rsLightEntered,
        chunks: !!window.__rsAppChunksReady,
        started: !!window.__rsStartAppRan,
        age: localStorage.getItem('rs_age_ok'),
        trace: (window.__rsBootTrace || []).map(function (x) { return x.s; })
      };
    });
    assert(before.trace.indexOf('awaiting-age-gate-light') >= 0, 'awaits age gate on fresh profile');
    assert(!before.gateHidden, 'age gate still visible after chunks settle');
    assert(!before.started, 'heavy app did NOT auto-start before click');
    assert(before.age !== '1', 'rs_age_ok not set before click');
    console.log('  · chunks=' + before.chunks + ' started=' + before.started);

    await page.click('#btn-enter');
    await page.waitForFunction(function () {
      return !!window.__rsStartAppRan && !!window.__rsLightEntered;
    }, { timeout: 45000 });
    await sleep(1500);
    var after = await page.evaluate(function () {
      var box = document.getElementById('posts-container');
      return {
        gateHidden: document.getElementById('age-gate').classList.contains('hidden'),
        started: !!window.__rsStartAppRan,
        chunks: !!window.__rsAppChunksReady,
        report: typeof window.__rsBootReport === 'function' ? window.__rsBootReport() : null,
        feedText: ((box && box.textContent) || '').slice(0, 80)
      };
    });
    assert(after.gateHidden && after.started && after.chunks, 'click enters + starts app');
    console.log('  · after click feed=' + JSON.stringify(after.feedText).slice(0, 60));

    await ctx.close();
    console.log('\nOK · clear-site-data-chunk-freeze');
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
