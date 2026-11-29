#!/usr/bin/env node
/**
 * Browser matrix for Ruinexpose normal-session blank bug (Incognito works / normal fails).
 *
 * 1) Existing Chrome session with old blank SW (cached assets)
 * 2) Fresh Chrome session (Incognito-like)
 * 3) Authenticated-ish return visit (rs_age_ok + rs_uid)
 * 4) Post-deploy soft update via build.json mismatch
 * 5) Navigate Feed → Explore → (Stories/logo area) → Wall
 * 6) Video panel mounts without blank shell
 */
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var puppeteer = require('puppeteer-core');

var PORT = 4199;
var root = path.join(__dirname, '..');
var HTML = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var SW = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
var BUILD = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));

var BLANK_SW =
  "self.addEventListener('install',e=>self.skipWaiting());" +
  "self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));" +
  "self.addEventListener('fetch',e=>{" +
  "  if(e.request.mode==='navigate'){" +
  "    e.respondWith(new Response('<!doctype html><html><body style=\"background:#050506\"></body></html>',{headers:{'Content-Type':'text/html'}}));" +
  "  }" +
  "});";

var mode = 'app'; // app | blank-sw | stale-build

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL · ' + msg);
  console.log('PASS · ' + msg);
}
function sleep(ms) {
  return new Promise(function (r) { setTimeout(r, ms); });
}

var server = http.createServer(function (req, res) {
  var u = (req.url || '/').split('?')[0];
  if (u === '/sw.js') {
    res.writeHead(200, {
      'Content-Type': 'application/javascript',
      'Cache-Control': 'no-store',
      'Service-Worker-Allowed': '/'
    });
    res.end(mode === 'blank-sw' ? BLANK_SW : SW);
    return;
  }
  if (u === '/build.json') {
    var body = mode === 'stale-build'
      ? JSON.stringify({ build: '209912312359', app: 'ruinexpose' })
      : JSON.stringify(BUILD);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(body);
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
  if (u === '/' || u === '/index.html' || u === '/wall' || u === '/feed' || u === '/explore' ||
      u === '/goontok' || u === '/videos' || u === '/profile') {
    if (mode === 'blank-sw') {
      // Only used while seeding the blank controller via a tiny page.
      res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
      res.end(
        '<!doctype html><html><body><script>' +
          'localStorage.setItem("rs_age_ok","1");' +
          'localStorage.setItem("rs_uid","matrix_user");' +
          'localStorage.setItem("rs_role","user");' +
          'localStorage.setItem("rs_session_probe","matrix");' +
          'navigator.serviceWorker.register("/sw.js").then(function(){setTimeout(function(){location.reload()},350)});' +
          '</script></body></html>'
      );
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Clear-Site-Data': '"cache"'
    });
    res.end(HTML);
    return;
  }
  res.writeHead(404);
  res.end('missing');
});

async function launch() {
  return puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable',
    headless: true,
    protocolTimeout: 90000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });
}

async function shellState(page) {
  return page.evaluate(function () {
    var gate = document.getElementById('age-gate');
    var app = document.getElementById('app');
    var feed = document.getElementById('posts-container');
    var panel = document.querySelector('.panel.active');
    return {
      hasGate: !!gate,
      gateHidden: !!(gate && gate.classList.contains('hidden')),
      hasApp: !!app,
      appShow: !!(app && app.classList.contains('show')),
      feedLen: feed ? (feed.querySelectorAll('article.post').length || feed.children.length) : 0,
      feedText: ((feed && feed.textContent) || '').trim().slice(0, 70),
      panel: panel && panel.id,
      build: window.__RS_APP_BUILD || '',
      age: localStorage.getItem('rs_age_ok'),
      probe: localStorage.getItem('rs_session_probe'),
      schema: localStorage.getItem('rs_storage_schema'),
      blank: !gate && !app
    };
  });
}

async function main() {
  await new Promise(function (r) { server.listen(PORT, '127.0.0.1', r); });
  var browser = await launch();
  var base = 'http://127.0.0.1:' + PORT + '/';
  try {
    // 1) Existing session with blank SW → auto recover (no harness goto)
    mode = 'blank-sw';
    var p1 = await browser.newPage();
    await p1.goto(base, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p1.waitForFunction(function () { return !!navigator.serviceWorker.controller; }, { timeout: 15000 });
    await p1.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
    var blank = await shellState(p1);
    assert(blank.blank, '1a · existing session stuck on blank SW document');
    mode = 'app';
    await p1.evaluate(function () {
      return navigator.serviceWorker.getRegistration().then(function (reg) {
        return reg ? reg.update() : null;
      });
    });
    await p1.waitForFunction(function () {
      return !!document.getElementById('age-gate') || !!document.getElementById('app');
    }, { timeout: 20000 });
    await sleep(2500);
    var rec = await shellState(p1);
    assert(!rec.blank && rec.hasApp, '1b · normal Chrome session auto-recovers without Incognito');
    assert(rec.age === '1' && rec.probe === 'matrix', '1c · session markers kept');
    assert(rec.appShow || rec.hasGate, '1d · age-gate or app visible');
    await p1.close();

    // 2) Fresh session (Incognito-like)
    var ctx2 = await browser.createBrowserContext();
    var p2 = await ctx2.newPage();
    mode = 'app';
    await p2.goto(base + '?fresh=1', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await sleep(1200);
    var fresh = await shellState(p2);
    assert(fresh.hasGate && !fresh.blank, '2 · fresh session paints age-gate');
    await ctx2.close();

    // 3) Authenticated return visit
    var ctx3 = await browser.createBrowserContext();
    var p3 = await ctx3.newPage();
    await p3.goto(base + '?auth=1', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p3.evaluate(function () {
      localStorage.setItem('rs_age_ok', '1');
      localStorage.setItem('rs_uid', 'matrix_user');
      localStorage.setItem('rs_role', 'user');
      localStorage.setItem('rs_session_probe', 'auth');
      location.reload();
    });
    await sleep(4000);
    var auth = await shellState(p3);
    assert(auth.appShow && auth.feedLen > 0, '3 · return visit paints feed (not infinite loader)');
    assert(auth.probe === 'auth', '3b · auth probe preserved');

    // 5) Navigate Feed → Explore → Wall
    await p3.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('explore'); } catch (e) {}
    });
    await sleep(800);
    var ex = await shellState(p3);
    assert(ex.panel === 'panel-explore' || /explore/i.test(ex.panel || ''), '5a · Explore panel');
    await p3.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('wall'); } catch (e) {}
    });
    await sleep(1200);
    var wall = await shellState(p3);
    assert(wall.panel === 'panel-wall' || /wall/i.test(wall.panel || ''), '5b · Wall/All Posts panel');
    await p3.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('feed'); } catch (e) {}
    });
    await sleep(800);
    var feed = await shellState(p3);
    assert(feed.panel === 'panel-feed' || /feed/i.test(feed.panel || ''), '5c · Feed panel');

    // 6) Videos / GoonTok shell
    await p3.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('goontok'); } catch (e) {}
    });
    await sleep(1500);
    var vid = await p3.evaluate(function () {
      var panel = document.getElementById('panel-goontok') || document.querySelector('.panel.active');
      var vids = document.querySelectorAll('video').length;
      return {
        panel: panel && panel.id,
        active: !!(panel && panel.classList.contains('active')),
        height: panel ? panel.offsetHeight : 0,
        vids: vids,
        blank: !document.getElementById('app')
      };
    });
    assert(vid.active && vid.height > 40 && !vid.blank, '6 · video panel mounts without blank shell');
    await ctx3.close();

    // 4) Post-deploy soft update
    var ctx4 = await browser.createBrowserContext();
    var p4 = await ctx4.newPage();
    mode = 'app';
    await p4.goto(base + '?deploy=1', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p4.evaluate(function () {
      localStorage.setItem('rs_age_ok', '1');
    });
    mode = 'stale-build';
    await p4.evaluate(function () {
      try {
        window.__rsFreshReloaded = 0;
        if (typeof checkAppFreshness === 'function') checkAppFreshness();
      } catch (e) {}
    });
    await sleep(2500);
    // Soft reload may navigate; either way shell must stay alive.
    var afterDeploy = await shellState(p4).catch(function () { return { blank: true }; });
    if (afterDeploy.blank) {
      await sleep(2000);
      afterDeploy = await shellState(p4);
    }
    assert(!afterDeploy.blank && (afterDeploy.hasApp || afterDeploy.hasGate),
      '4 · after deploy freshness check shell remains usable');
    await ctx4.close();

    console.log('OK · normal-session-matrix-e2e');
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
