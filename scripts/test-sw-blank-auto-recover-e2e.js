#!/usr/bin/env node
/**
 * CRITICAL regression: blank navigate-intercepting SW must auto-recover
 * WITHOUT an external page.goto / manual refresh.
 *
 * Prior gap (#166): no-op SW only postMessage'd. Blank documents have no JS,
 * so they never reloaded — Incognito worked, normal Chrome/Safari stayed black/white.
 *
 * v5 fix: ACK from live pages; client.navigate only for no-ACK (blank) clients.
 */
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var puppeteer = require('puppeteer-core');

var PORT = 4195;
var root = path.join(__dirname, '..');
var NOOP_SW = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
var REAL_HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var BUILD = fs.readFileSync(path.join(root, 'build.json'), 'utf8');

var BLANK_SW =
  "self.addEventListener('install',e=>self.skipWaiting());" +
  "self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));" +
  "self.addEventListener('fetch',e=>{" +
  "  if(e.request.mode==='navigate'){" +
  "    e.respondWith(new Response('<!doctype html><html><body style=\"background:#050506\"></body></html>',{headers:{'Content-Type':'text/html'}}));" +
  "  }" +
  "});";

var mode = 'seed'; // seed | noop

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL · ' + msg);
  console.log('PASS · ' + msg);
}
function sleep(ms) {
  return new Promise(function (r) {
    setTimeout(r, ms);
  });
}

var server = http.createServer(function (req, res) {
  var u = (req.url || '/').split('?')[0];
  if (u === '/sw.js') {
    res.writeHead(200, {
      'Content-Type': 'application/javascript',
      'Cache-Control': 'no-store',
      'Service-Worker-Allowed': '/'
    });
    res.end(mode === 'seed' ? BLANK_SW : NOOP_SW);
    return;
  }
  if (u === '/build.json') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(BUILD);
    return;
  }
  if (u === '/app.js' || /^\/app\.[A-Za-z0-9_.-]+\.js$/.test(u)) {
    var appFile = path.join(root, u.replace(/^\//, ''));
    if (!appFile.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
    fs.readFile(appFile, function (err, buf) {
      if (err) { res.writeHead(404); res.end('missing app'); return; }
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(buf);
    });
    return;
  }
  if (u === '/' || u === '/index.html' || u === '/wall' || u === '/feed' || u === '/profile') {
    if (mode === 'seed') {
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      res.end(
        '<!doctype html><html><body><h1 id="seed">SEED</h1>' +
          '<script>try{localStorage.setItem("rs_age_ok","1");localStorage.setItem("rs_uid","testuser");localStorage.setItem("rs_role","user");localStorage.setItem("rs_session_probe","keep-me")}catch(e){}' +
          'navigator.serviceWorker.register("/sw.js").then(function(){setTimeout(function(){location.reload()},400)})</script>' +
          '</body></html>'
      );
      return;
    }
    // Real app HTML once no-op is active (network path after navigate).
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(REAL_HTML);
    return;
  }
  res.writeHead(404);
  res.end('no');
});

async function launch() {
  return puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable',
    headless: true,
    protocolTimeout: 90000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
}

async function main() {
  await new Promise(function (r) {
    server.listen(PORT, '127.0.0.1', r);
  });
  var browser = await launch();
  var base = 'http://127.0.0.1:' + PORT + '/';
  try {
    /* —— A) Blank SW tab auto-recovers via SW navigate (NO harness goto) —— */
    var page = await browser.newPage();
    page.setDefaultTimeout(45000);
    mode = 'seed';
    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForFunction(function () {
      return !!navigator.serviceWorker.controller;
    }, { timeout: 15000 });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
    var blank = await page.evaluate(function () {
      return {
        text: ((document.body && document.body.innerText) || '').trim(),
        hasGate: !!document.getElementById('age-gate'),
        hasApp: !!document.getElementById('app'),
        controlled: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
        age: localStorage.getItem('rs_age_ok'),
        uid: localStorage.getItem('rs_uid'),
        probe: localStorage.getItem('rs_session_probe')
      };
    });
    assert(blank.controlled, 'buggy SW controls page');
    assert(!blank.hasGate && blank.text === '', 'blank SW yields empty black document');
    assert(blank.age === '1' && blank.uid === 'testuser' && blank.probe === 'keep-me', 'session keys present');

    // Flip to no-op and trigger update — do NOT page.goto. Recovery must be SW-driven.
    mode = 'noop';
    await page.evaluate(function () {
      return navigator.serviceWorker.getRegistration().then(function (reg) {
        return reg ? reg.update() : null;
      });
    });

    // Wait for SW activate → no-ACK navigate → real HTML.
    await page.waitForFunction(
      function () {
        return !!document.getElementById('age-gate') || !!document.getElementById('app');
      },
      { timeout: 20000 }
    );
    await sleep(1500);

    var recovered = await page.evaluate(function () {
      return navigator.serviceWorker.getRegistrations().then(function (regs) {
        var gate = document.getElementById('age-gate');
        var app = document.getElementById('app');
        var feed = document.getElementById('posts-container');
        return {
          hasGate: !!gate,
          hasApp: !!app,
          appShow: !!(app && app.classList.contains('show')),
          feedText: ((feed && feed.textContent) || '').trim().slice(0, 80),
          build: window.__RS_APP_BUILD || '',
          age: localStorage.getItem('rs_age_ok'),
          uid: localStorage.getItem('rs_uid'),
          probe: localStorage.getItem('rs_session_probe'),
          schema: localStorage.getItem('rs_storage_schema'),
          regs: (regs || []).length,
          controlled: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
          bg: getComputedStyle(document.body).backgroundColor
        };
      });
    });
    assert(recovered.hasGate && recovered.hasApp, 'auto-recover loaded real HTML without harness goto');
    assert(recovered.build.length > 0, 'build id present');
    // Age gate + custom probe must survive. Boot may replace a fake rs_uid with a
    // real anon_* identity when there is no Supabase session — that is not a wipe.
    assert(recovered.age === '1' && recovered.probe === 'keep-me',
      'session markers preserved (no full storage wipe / no forced age re-gate): ' +
      JSON.stringify({ age: recovered.age, uid: recovered.uid, probe: recovered.probe }));
    assert(recovered.schema === '5', 'storage schema migrated');
    assert(!!recovered.uid, 'identity key still present after recovery boot');
    // After recovery, page should unregister; controller may briefly remain until navigate settles.
    console.log('  · recovered state', JSON.stringify({
      appShow: recovered.appShow,
      feedText: recovered.feedText,
      regs: recovered.regs,
      controlled: recovered.controlled
    }));
    await page.close();

    /* —— B) Live SPA ACKs — must NOT be force-navigated into a reload loop —— */
    var ctxB = await browser.createBrowserContext();
    var live = await ctxB.newPage();
    mode = 'noop';
    await live.goto(base + '?live=1', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(800);
    await live.evaluate(function () {
      try {
        localStorage.setItem('rs_age_ok', '1');
        localStorage.setItem('rs_session_probe', 'live-keep');
      } catch (e) {}
    });
    // Install blank first via evaluate register, then update to noop while on real page.
    mode = 'seed';
    await live.evaluate(function () {
      return navigator.serviceWorker.register('/sw.js');
    });
    await sleep(600);
    mode = 'noop';
    var beforeUrl = live.url();
    await live.evaluate(function () {
      return navigator.serviceWorker.getRegistration().then(function (reg) {
        return reg ? reg.update() : null;
      });
    });
    await sleep(2500);
    var after = await live.evaluate(function () {
      return {
        hasGate: !!document.getElementById('age-gate'),
        hasApp: !!document.getElementById('app'),
        probe: localStorage.getItem('rs_session_probe'),
        ackKey: localStorage.getItem('rs_sw_recovered_v7') || localStorage.getItem('rs_sw_recovered_v6') || localStorage.getItem('rs_sw_recovered_v5') || localStorage.getItem('rs_sw_recovered_v4')
      };
    });
    assert(after.hasGate && after.hasApp, 'live SPA still has real shell after SW update');
    assert(after.probe === 'live-keep', 'live session preserved');
    // URL may change via soft recovery but must not loop forever — page is complete.
    assert(await live.evaluate(function () { return document.readyState; }) === 'complete',
      'live page readyState complete (no reload loop)');
    console.log('  · live ACK path ok', beforeUrl, '→', live.url());
    await ctxB.close();

    /* —— C) Fresh session (Incognito-like) —— */
    var ctxC = await browser.createBrowserContext();
    var fresh = await ctxC.newPage();
    mode = 'noop';
    await fresh.goto(base + '?fresh=1', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(1000);
    var freshState = await fresh.evaluate(function () {
      return navigator.serviceWorker.getRegistrations().then(function (regs) {
        return {
          hasGate: !!document.getElementById('age-gate'),
          regs: (regs || []).length,
          controlled: !!(navigator.serviceWorker && navigator.serviceWorker.controller)
        };
      });
    });
    assert(freshState.hasGate, 'fresh session paints age-gate');
    assert(freshState.regs === 0 && !freshState.controlled, 'fresh session does not keep a SW');
    await ctxC.close();

    console.log('OK · sw-blank-auto-recover-e2e');
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(function (e) {
  console.error(e && e.stack ? e.stack : e);
  try {
    server.close();
  } catch (err) {}
  process.exit(1);
});
