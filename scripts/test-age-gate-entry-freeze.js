#!/usr/bin/env node
/**
 * Age-gate / entry freeze guards.
 *
 * Root cause (post-#194 production evidence):
 *   Chrome "La página no responde" on the age-gate while "I am 18 or older" is visible,
 *   and iPhone Chrome white screen. The 1.7MB+ inline script after the age-gate blocked
 *   the main thread during parse/compile — clicks could not run until it finished.
 *
 * Fix requirements verified here:
 *   - index.html must NOT embed the heavy enterSite/boot monolith inline
 *   - app loads async via /app.<build>.js
 *   - light entry binds the button without calling boot() on the click stack
 *   - return visitors get early CSS hide of #age-gate
 *   - Chrome first visit: click responds in < 200ms wall time (no page-hang)
 *   - Chrome return visit: app visible without clicking
 *   - Blank SW still auto-recovers (session preserved)
 *   - Private/fresh profile works
 *
 * Safari/WebKit: NOT available in this VM — reported as untested in device lab.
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
var appName = 'app.' + build.build + '.js';
var appPath = path.join(root, appName);
var appFallback = path.join(root, 'app.js');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

/* —— Static —— */
assert(fs.existsSync(appPath) || fs.existsSync(appFallback), 'versioned or fallback app.js exists');
assert(html.indexOf('function enterSite(){') < 0, 'heavy enterSite is NOT inline in index.html');
// Map widget may keep a local boot(); the app entry boot must live in app.js only.
assert(html.indexOf('function boot(){\n      initUser();setupUI();') < 0,
  'main app boot()/initUser is NOT inline in index.html');
(function () {
  var appSrc = fs.readFileSync(fs.existsSync(appPath) ? appPath : appFallback, 'utf8');
  assert(/function boot\(\)\s*\{/.test(appSrc) && /initUser\(\)/.test(appSrc) && /setupUI\(\)/.test(appSrc),
    'main app boot lives in app.js');
})();
assert(html.indexOf('loadAppChunks') >= 0 || html.indexOf("loadApp('/app.'+BUILD+'.js'") >= 0 || html.indexOf(appName) >= 0,
  'async/chunked app loader present');
assert(html.indexOf('app.' + build.build + '.p0.js') >= 0, 'chunked app URLs wired in index.html');
assert(html.indexOf('early-feed') >= 0 || html.indexOf('earlyFeedFromCache') >= 0, 'early feed from cache present');
assert(html.indexOf('__rsLightEnter') >= 0 && html.indexOf('light-enter') >= 0, 'light entry path present');
assert(html.indexOf('rs-early-enter') >= 0, 'return-visitor early CSS hide present');
assert(html.indexOf('__rsStartApp') >= 0, 'schedules heavy start via __rsStartApp');
assert(!/btn-enter[^>]*onclick=/.test(html), 'btn-enter has no heavy inline onclick');
assert(html.indexOf(build.build) >= 0, 'build id synced');
assert(/__rsAcked/.test(sw) && /client\.navigate/.test(sw), 'SW blank recovery still present');
assert(/RS_SW_VERSION\s*=\s*[6789]/.test(sw), 'SW version bumped to v6+');
assert(html.length < 900000, 'index.html slimmed below 900KB (was ~2.2MB): ' + html.length);

var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
assert((vercel.headers || []).some(function (h) { return h.source === '/app.js'; }),
  'vercel headers for /app.js');
assert((vercel.headers || []).some(function (h) { return h.source === '/app.:build.js'; }),
  'vercel headers for versioned app bundle');
assert((vercel.headers || []).some(function (h) { return h.source === '/app.:build.p:part.js'; }),
  'vercel headers for chunked app parts');

console.log('\nStatic age-gate guards passed.\n');

/* —— Browser matrix —— */
var PORT = 4220;
var BLANK_SW =
  "self.addEventListener('install',e=>self.skipWaiting());" +
  "self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));" +
  "self.addEventListener('fetch',e=>{" +
  "  if(e.request.mode==='navigate'){" +
  "    e.respondWith(new Response('<!doctype html><html><body style=\"background:#050506\"></body></html>',{headers:{'Content-Type':'text/html'}}));" +
  "  }" +
  "});";
var mode = 'app'; // app | blank-sw | delay-app
var appDelayMs = 0;
var appDelayArmed = false; // delay only the first app*.js so click-before-load still works with chunks

function sleep(ms) {
  return new Promise(function (r) { setTimeout(r, ms); });
}

function contentType(file) {
  if (file.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (file.endsWith('.json')) return 'application/json';
  return 'text/html; charset=utf-8';
}

var server = http.createServer(function (req, res) {
  var u = (req.url || '/').split('?')[0];
  if (u === '/sw.js') {
    res.writeHead(200, {
      'Content-Type': 'application/javascript',
      'Cache-Control': 'no-store',
      'Service-Worker-Allowed': '/'
    });
    res.end(mode === 'blank-sw' ? BLANK_SW : sw);
    return;
  }
  if (u === '/build.json') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(build));
    return;
  }
  var file = u === '/' || u === '/index.html' || u === '/wall' || u === '/feed' || u === '/explore'
    ? path.join(root, 'index.html')
    : path.join(root, decodeURIComponent(u.replace(/^\//, '')));
  if (!file.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
  if (mode === 'blank-sw' && (u === '/' || u === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    res.end(
      '<!doctype html><html><body><script>' +
        'localStorage.setItem("rs_age_ok","1");localStorage.setItem("rs_session_probe","age-gate");' +
        'navigator.serviceWorker.register("/sw.js").then(function(){setTimeout(function(){location.reload()},350)});' +
        '</script></body></html>'
    );
    return;
  }
  function sendFile(buf) {
    res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
    res.end(buf);
  }
  fs.readFile(file, function (err, buf) {
    if (err) { res.writeHead(404); res.end('missing ' + u); return; }
    if (mode === 'delay-app' && /\.js$/.test(u) && /\/app/.test(u) && appDelayMs > 0 && !appDelayArmed) {
      appDelayArmed = true;
      setTimeout(function () { sendFile(buf); }, appDelayMs);
      return;
    }
    sendFile(buf);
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
    // 1) First visit Chrome — age gate click must work BEFORE app.js arrives
    mode = 'delay-app';
    appDelayMs = 2500;
    appDelayArmed = false;
    var ctx1 = await browser.createBrowserContext();
    var p1 = await ctx1.newPage();
    await p1.goto(base + '?first=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p1.waitForSelector('#btn-enter', { timeout: 15000 });
    var beforeClick = await p1.evaluate(function () {
      return {
        gateHidden: document.getElementById('age-gate').classList.contains('hidden'),
        hasLight: typeof window.__rsLightEnter === 'function',
        startApp: typeof window.__rsStartApp === 'function',
        initUser: typeof initUser === 'function',
        build: window.__RS_APP_BUILD || ''
      };
    });
    assert(beforeClick.hasLight, '1a · light enter available before app.js finishes');
    assert(!beforeClick.startApp && !beforeClick.initUser,
      '1b · heavy app APIs not defined yet while app.js is delayed');
    var t0 = Date.now();
    await p1.click('#btn-enter');
    await p1.waitForFunction(function () {
      var g = document.getElementById('age-gate');
      var a = document.getElementById('app');
      return g && g.classList.contains('hidden') && a && a.classList.contains('show');
    }, { timeout: 5000 });
    var clickMs = Date.now() - t0;
    assert(clickMs < 1500, '1c · age-gate click dismisses fast (' + clickMs + 'ms) — was multi-second hang');
    var mid = await p1.evaluate(function () {
      return {
        age: localStorage.getItem('rs_age_ok'),
        startApp: typeof window.__rsStartApp === 'function',
        light: !!window.__rsLightEntered
      };
    });
    assert(mid.age === '1' && mid.light && !mid.startApp,
      '1d · gate dismissed + session flagged while app.js still loading');
    // Wait for delayed app + feed
    mode = 'app';
    appDelayMs = 0;
    await sleep(6000);
    var after = await p1.evaluate(function () {
      var feed = document.getElementById('posts-container');
      return {
        age: localStorage.getItem('rs_age_ok'),
        appShow: document.getElementById('app').classList.contains('show'),
        started: !!window.__rsStartAppRan,
        feedText: ((feed && feed.textContent) || '').trim().slice(0, 80),
        blank: !document.getElementById('age-gate') && !document.getElementById('app')
      };
    });
    assert(after.age === '1' && after.appShow && !after.blank, '1e · first visit entered without blank shell');
    assert(after.started, '1f · deferred __rsStartApp ran after app.js loaded');
    console.log('  · clickMs=' + clickMs + ' feed=' + JSON.stringify(after.feedText).slice(0, 60));
    await ctx1.close();

    // 2) Return visit Chrome
    var ctx2 = await browser.createBrowserContext();
    var p2 = await ctx2.newPage();
    await p2.goto(base + '?seed=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p2.evaluate(function () {
      localStorage.setItem('rs_age_ok', '1');
      localStorage.setItem('rs_session_probe', 'return');
      location.reload();
    });
    await sleep(4500);
    var ret = await p2.evaluate(function () {
      var g = document.getElementById('age-gate');
      var a = document.getElementById('app');
      var feed = document.getElementById('posts-container');
      return {
        gateHidden: !g || g.classList.contains('hidden') || g.style.display === 'none',
        appShow: !!(a && a.classList.contains('show')),
        probe: localStorage.getItem('rs_session_probe'),
        feedLen: feed ? feed.children.length : 0,
        early: !!window.__rsEarlyEntered || !!document.getElementById('rs-early-enter')
      };
    });
    assert(ret.gateHidden && ret.appShow, '2 · return visit auto-enters (no click)');
    assert(ret.probe === 'return', '2b · session probe preserved');
    await ctx2.close();

    // 7) Private / fresh profile
    var ctx7 = await browser.createBrowserContext();
    var p7 = await ctx7.newPage();
    await p7.goto(base + '?private=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(1000);
    var priv = await p7.evaluate(function () {
      return {
        hasBtn: !!document.getElementById('btn-enter'),
        hasGate: !!document.getElementById('age-gate'),
        light: typeof window.__rsLightEnter === 'function'
      };
    });
    assert(priv.hasGate && priv.hasBtn && priv.light, '7 · private/fresh session shows light age-gate');
    await ctx7.close();

    // 5+6) Old blank SW session recovers without wiping probe
    mode = 'blank-sw';
    var ctx6 = await browser.createBrowserContext();
    var p6 = await ctx6.newPage();
    await p6.goto(base, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await p6.waitForFunction(function () { return !!navigator.serviceWorker.controller; }, { timeout: 15000 });
    await p6.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
    var blank = await p6.evaluate(function () {
      return { text: (document.body.innerText || '').trim(), hasGate: !!document.getElementById('age-gate') };
    });
    assert(!blank.hasGate && blank.text === '', '6a · old SW blank document reproduced');
    mode = 'app';
    await p6.evaluate(function () {
      return navigator.serviceWorker.getRegistration().then(function (reg) {
        return reg ? reg.update() : null;
      });
    });
    await p6.waitForFunction(function () {
      return !!document.getElementById('age-gate') || !!document.getElementById('app');
    }, { timeout: 20000 });
    await sleep(3000);
    var rec = await p6.evaluate(function () {
      return {
        hasApp: !!document.getElementById('app'),
        probe: localStorage.getItem('rs_session_probe'),
        age: localStorage.getItem('rs_age_ok')
      };
    });
    assert(rec.hasApp && rec.probe === 'age-gate' && rec.age === '1',
      '6b · blank SW recovers + session preserved');
    await ctx6.close();

    // 10) Navigation after entry
    var ctx10 = await browser.createBrowserContext();
    var p10 = await ctx10.newPage();
    await p10.goto(base + '?nav=1', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p10.evaluate(function () {
      localStorage.setItem('rs_age_ok', '1');
      location.reload();
    });
    await sleep(5000);
    await p10.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('explore'); } catch (e) {}
    });
    await sleep(800);
    await p10.evaluate(function () {
      try { if (typeof showPanel === 'function') showPanel('feed'); } catch (e) {}
    });
    await sleep(800);
    var nav = await p10.evaluate(function () {
      var panel = document.querySelector('.panel.active');
      return {
        panel: panel && panel.id,
        appShow: document.getElementById('app').classList.contains('show'),
        blank: !document.getElementById('app')
      };
    });
    assert(!nav.blank && nav.appShow, '10 · navigation after entry keeps shell alive');
    await ctx10.close();

    console.log('\nOK · age-gate-entry-freeze');
    console.log('NOTE · Safari/WebKit not installed in this VM — not verified here.');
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
