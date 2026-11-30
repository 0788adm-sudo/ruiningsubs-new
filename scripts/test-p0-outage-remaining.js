#!/usr/bin/env node
/**
 * P0 remaining outage guards (post #199):
 *  - profiles select must not request created_at (42703 storm)
 *  - list_anon_subs / ensure_anon_subs use fetchWithTimeout
 *  - Telegram invite cannot trap nav forever (soft dismiss + auto)
 *  - SW v8+ + build chunk wiring
 */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var http = require('http');
var { spawn } = require('child_process');

var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var chunksMeta = JSON.parse(fs.readFileSync(path.join(root, '_app_chunks.json'), 'utf8'));
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

ok(!/profiles'\)\.select\([^)]*created_at/.test(app), 'loadProfile does not select profiles.created_at');
ok(/PROFILE_COLS='username,bio,avatar_url,twitter,telegram,link,xp,updated_at'/.test(app), 'PROFILE_COLS matches live schema');
ok(/fetchWithTimeout\('\/api\/game-play\?action=list_anon_subs'/.test(app), 'list_anon_subs uses fetchWithTimeout');
ok(/action:'ensure_anon_subs'[\s\S]{0,120}3500\)/.test(app) || /ensure_anon_subs[\s\S]{0,200}fetchWithTimeout/.test(app),
  'ensure_anon_subs uses fetchWithTimeout');
ok(/function softDismissTelegram/.test(app), 'softDismissTelegram defined');
ok(/softDismissTelegram\('auto-8s'\)/.test(app), 'telegram auto soft-dismiss armed');
ok(/softDismissTelegram\('nav'\)/.test(app), 'showPanel soft-dismisses telegram');
ok(/softDismissTelegram\('login'\)/.test(app), 'login soft-dismisses telegram');
ok(/inviteBlocking/.test(app), 'nav probe clears invite overlays');
ok(/__rsProfilesUserIdDead/.test(app), 'profiles.user_id miss is cached');
ok(/__anonSubBoardCache/.test(api), 'server caches anon sub board');
ok(/RS_SW_VERSION = [89]/.test(sw) || /RS_SW_VERSION = [1-9]\d/.test(sw), 'service worker bumped to v8+');
ok(/rs_sw_recovered_v8/.test(html) || /rs_sw_recovered_v7/.test(html), 'HTML recovery key is v7+');
ok(html.indexOf('app.' + build.build + '.p0.js') >= 0, 'HTML points at current chunk build');
ok(/^20\d{10}$/.test(String(build.build)), 'build.json has timestamp build id');
ok(html.indexOf(String(build.build)) >= 0, 'HTML references current build id');
ok(fs.existsSync(path.join(root, 'app.' + build.build + '.p0.js')), 'chunk p0 exists');
var lastChunk = (chunksMeta.chunks && chunksMeta.chunks[chunksMeta.chunks.length - 1]) || ('app.' + build.build + '.p6.js');
ok(fs.existsSync(path.join(root, lastChunk)), 'final chunk exists');

console.log('\nStatic P0 remaining-outage guards passed.\n');

/* Optional browser: telegram soft-dismiss + feed paint */
var PORT = 4329;
var WebSocket;
try { WebSocket = require('ws'); } catch (e) {
  console.log('SKIP browser (no ws)');
  process.exit(0);
}

function serve() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var u = (req.url || '/').split('?')[0];
      if (u === '/') u = '/index.html';
      var file = path.join(root, decodeURIComponent(u.replace(/^\//, '')));
      if (!file.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
      fs.readFile(file, function (err, buf) {
        if (err) { res.writeHead(404); res.end('missing'); return; }
        var ct = file.endsWith('.js') ? 'application/javascript; charset=utf-8'
          : file.endsWith('.json') ? 'application/json'
          : 'text/html; charset=utf-8';
        res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    server.listen(PORT, '127.0.0.1', function () { resolve(server); });
  });
}

function chromeDebug() {
  return new Promise(function (resolve, reject) {
    var chrome = process.env.CHROME_PATH || 'google-chrome';
    var args = [
      '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
      '--remote-debugging-port=0', '--user-data-dir=/tmp/rs-p0-outage-' + Date.now(),
      'about:blank'
    ];
    var child = spawn(chrome, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    var err = '';
    var done = false;
    child.stderr.on('data', function (d) {
      err += d.toString();
      var m = err.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m && !done) { done = true; resolve({ child: child, ws: m[1] }); }
    });
    child.on('exit', function (code) {
      if (!done) reject(new Error('chrome exited ' + code + ' ' + err.slice(0, 200)));
    });
    setTimeout(function () {
      if (!done) reject(new Error('chrome debug timeout'));
    }, 15000);
  });
}

function cdp(wsUrl) {
  return new Promise(function (resolve, reject) {
    var ws = new WebSocket(wsUrl);
    var id = 0;
    var pending = {};
    ws.on('open', function () { resolve({
      ws: ws,
      send: function (method, params) {
        return new Promise(function (res, rej) {
          var i = ++id;
          pending[i] = { res: res, rej: rej };
          ws.send(JSON.stringify({ id: i, method: method, params: params || {} }));
        });
      }
    }); });
    ws.on('message', function (raw) {
      var msg = JSON.parse(raw);
      if (msg.id && pending[msg.id]) {
        var p = pending[msg.id];
        delete pending[msg.id];
        if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
        else p.res(msg.result);
      }
    });
    ws.on('error', reject);
  });
}

(async function () {
  var server = await serve();
  var chrome;
  try {
    chrome = await chromeDebug();
    var list = await fetch('http://127.0.0.1:' + (chrome.ws.match(/:(\d+)/)[1]) + '/json/list').then(function (r) { return r.json(); });
    // Node 22 has fetch; fallback unused
  } catch (e) {
    // Use ws endpoint from chrome.ws — need page target
  }
  try {
    var puppeteer;
    try { puppeteer = require('puppeteer-core'); } catch (e) { puppeteer = null; }
    if (!puppeteer) {
      console.log('SKIP browser puppeteer path');
      if (chrome && chrome.child) chrome.child.kill();
      server.close();
      process.exit(0);
    }
    if (chrome && chrome.child) chrome.child.kill();
    var chromePath = process.env.CHROME_PATH || '/usr/bin/google-chrome-stable';
    var browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-dev-shm-usage']
    });
    var page = await browser.newPage();
    await page.setViewport({ width: 430, height: 900 });
    await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(function () {
      try { localStorage.removeItem('rs_tg_soft_v2'); localStorage.removeItem('rs_tg_hide_v2'); localStorage.setItem('rs_age_ok', '1'); } catch (e) {}
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForFunction(function () { return !!window.__rsStartAppRan; }, { timeout: 25000 });
    // Force show telegram then navigate — must soft-dismiss
    await page.evaluate(function () {
      var m = document.getElementById('modal-tg');
      if (m) m.classList.add('show');
      window.__tgShownThisLife = true;
      if (typeof showPanel === 'function') showPanel('explore');
    });
    var cleared = await page.evaluate(function () {
      var m = document.getElementById('modal-tg');
      return !m || !m.classList.contains('show');
    });
    ok(cleared, 'showPanel soft-dismisses visible telegram modal');
    await browser.close();
    server.close();
    console.log('\nBrowser P0 remaining-outage checks passed.\n');
    process.exit(0);
  } catch (e) {
    console.error('Browser check failed:', e && e.message || e);
    try { if (chrome && chrome.child) chrome.child.kill(); } catch (e2) {}
    try { server.close(); } catch (e3) {}
    process.exit(1);
  }
})();
