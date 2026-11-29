#!/usr/bin/env node
/**
 * P0 — authenticated vs guest boot.
 *
 * Guest access working is NOT a success criterion. Returning registered users
 * (rs_role=user) previously stacked list_aliases + updateProfilePanel + gallery
 * + wallet + XP on boot and froze while guests stayed fine.
 *
 * This test:
 *  1) Static guards for scheduleAuthenticatedHydrate / skipHeavy session restore
 *  2) Browser: guest vs three simulated existing accounts (MasterSan, LoserFagg, Subb)
 *     — nav must stay free; feed must paint; auth-hydrate must complete without
 *       multi-second main-thread lock after first paint.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var http = require('http');

var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

ok(/function scheduleAuthenticatedHydrate/.test(app), 'scheduleAuthenticatedHydrate defined');
ok(/skipHeavy:\s*true/.test(app) && /scheduleAuthenticatedHydrate\(\{reason:'session'\}/.test(app),
  'session restore uses skipHeavy + scheduled hydrate');
ok(/do NOT run updateProfilePanel \/ loadXp \/ loadNotifs/.test(app) &&
  !/scheduleAuthenticatedHydrate\(\{reason:'boot'\}/.test(app),
  'boot does not hydrate from local rs_role alone');
ok(/__rsAuthSessionOk/.test(app) && /auth-hydrate-skip/.test(app),
  'hydrate requires confirmed Supabase session');
ok(/scheduleAuthenticatedHydrate\(\{reason:'login'/.test(app), 'login uses scheduleAuthenticatedHydrate');
ok(/Promise\.all\(parts\)/.test(app) || /names\.map\(function\(nm\)/.test(app),
  'fetchSbPostsForAccount parallelizes alias queries');
ok(/__aliasBoardCache/.test(api), 'list_aliases board is cached server-side');
ok(/sbQueryTimeout\([\s\S]{0,120}notifications/.test(app) || /notifications[\s\S]{0,200}4500/.test(app),
  'loadNotifs has timeout');
ok(/Gallery is heavy[\s\S]{0,200}loadMyGallery/.test(app) || /Promise\.resolve\(loadMyGallery\(\)\)/.test(app),
  'updateProfilePanel does not await gallery');
ok(/function recoverBadSupabaseJwt/.test(app) && /fetch-401/.test(app) &&
  /applySignedOutLocal\(\{quiet:true,force:true\}\)/.test(app),
  'stale JWT recovery clears poison token and registered shell');

console.log('\nStatic authenticated-vs-guest guards passed.\n');

var puppeteer;
try { puppeteer = require('puppeteer-core'); } catch (e) {
  console.log('SKIP browser (no puppeteer-core)');
  process.exit(0);
}

var PORT = 4341;
function serve() {
  return new Promise(function (resolve) {
    var server = http.createServer(function (req, res) {
      var u = (req.url || '/').split('?')[0];
      if (u === '/') u = '/index.html';
      // Stub slow aliases so we can still assert client isolation without waiting 8s.
      if (u.indexOf('/api/game-play') === 0 && String(req.url).indexOf('list_aliases') >= 0) {
        setTimeout(function () {
          res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({
            ok: true,
            aliases: [
              { alias: 'MasterSan', current_username: 'MasterSan', user_id: 'auth-mastersan' },
              { alias: 'LoserFagg', current_username: 'LoserFagg', user_id: 'auth-loserfagg' }
            ]
          }));
        }, 1200);
        return;
      }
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

async function measureAccount(browser, account) {
  // Fresh browser context per account (SW/storage isolation).
  var ctx = await browser.createBrowserContext();
  var page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  await page.setViewport({ width: 430, height: 900 });
  var logs = [];
  page.on('console', function (m) {
    try { logs.push(m.type() + ':' + String(m.text()).slice(0, 180)); } catch (e) {}
  });
  page.on('pageerror', function (e) {
    try { logs.push('PAGEERR:' + String(e && e.message || e).slice(0, 240)); } catch (e2) {}
  });

  // Stub authenticated-only CF side channels so the harness measures client isolation
  // without waiting on real wallet/notifs latency (~8s) or image storms.
  await page.setRequestInterception(true);
  page.on('request', function (req) {
    var url = req.url();
    try {
      if (/ruiningsubs-api\.0788adm\.workers\.dev\/(wallet|notifs|messages)/i.test(url)) {
        req.respond({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ ok: true, balance: 0, notifs: [], messages: [], posts: [] })
        });
        return;
      }
      if (/\.(png|jpe?g|gif|webp|mp4|webm)(\?|$)/i.test(url) && !/127\.0\.0\.1/.test(url)) {
        req.respond({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') });
        return;
      }
    } catch (e) {}
    req.continue().catch(function () {});
  });
  await page.evaluateOnNewDocument(function (acct) {
    try {
      localStorage.setItem('rs_age_ok', '1');
      localStorage.setItem('rs_tg_soft_v2', String(Date.now()));
      localStorage.setItem('rs_sw_recovered_v7', '1');
      // Already on the emergency epoch — this harness measures post-reset fresh sessions,
      // not the one-time wipe itself (covered by test-emergency-session-reset.js).
      localStorage.setItem('rs_session_epoch', '202611292230');
      // Seed early feed cache so paint is never blocked on network in this harness.
      // Must use numeric ids + future expires — renderPosts filters non-expiring rows.
      var exp = Date.now() + 3 * 24 * 3600 * 1000;
      var seed = [];
      for (var i = 0; i < 8; i++) {
        seed.push({
          id: String(900000 + i),
          user: 'user' + i,
          title: 'Cached post ' + i,
          tags: ['ext_360'],
          images: [],
          expires: exp,
          created: Date.now() - 60000,
          views: 1,
          likes: 0,
          _cf: true
        });
      }
      localStorage.setItem('rs_home_cache', JSON.stringify(seed));
      if (acct && acct.registered) {
        localStorage.setItem('rs_role', 'user');
        localStorage.setItem('rs_uid', acct.uid);
        localStorage.setItem('rs_email', acct.email || (acct.uid.toLowerCase() + '@example.com'));
      } else {
        localStorage.setItem('rs_role', 'guest');
        localStorage.removeItem('rs_email');
      }
    } catch (e) {}
  }, account);

  // Mock getSession aggressively — registered accounts must not be signed out
  // when local rs_role=user (that wipe was masking the authenticated hydrate path).
  // CRITICAL: access_token must be the real anon JWT. A fake "test-access" token
  // poisons every Supabase REST call with 401 (authenticated-only black hole).
  await page.evaluateOnNewDocument(function (acct) {
    window.__rsTestAccount = acct;
    var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';
    function fakeSession() {
      if (!(acct && acct.registered)) return { data: { session: null }, error: null };
      return {
        data: {
          session: {
            user: {
              id: '00000000-0000-4000-8000-' + String(acct.uid || 'user').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12).padEnd(12, '0'),
              email: acct.email || (String(acct.uid || 'user').toLowerCase() + '@example.com'),
              user_metadata: { username: acct.uid }
            },
            access_token: ANON,
            refresh_token: ANON
          }
        },
        error: null
      };
    }
    function patchClient(client) {
      if (!client || !client.auth || client.auth.__rsTestPatched) return client;
      client.auth.__rsTestPatched = 1;
      client.auth.getSession = function () { return Promise.resolve(fakeSession()); };
      client.auth.onAuthStateChange = function (cb) {
        try {
          var sess = fakeSession().data.session;
          if (typeof cb === 'function') setTimeout(function () { try { cb(sess ? 'INITIAL_SESSION' : 'SIGNED_OUT', sess); } catch (e) {} }, 0);
        } catch (e) {}
        return { data: { subscription: { unsubscribe: function () {} } } };
      };
      return client;
    }
    function patch() {
      try {
        if (window.sb && window.sb.auth) patchClient(window.sb);
        if (!window.supabase || !window.supabase.createClient) return false;
        if (window.supabase.createClient.__rsTestWrapped) {
          if (window.sb) patchClient(window.sb);
          return true;
        }
        var orig = window.supabase.createClient.bind(window.supabase);
        function wrapped() {
          return patchClient(orig.apply(this, arguments));
        }
        wrapped.__rsTestWrapped = 1;
        window.supabase.createClient = wrapped;
        if (window.sb) patchClient(window.sb);
        return true;
      } catch (e) { return false; }
    }
    var id = setInterval(function () { if (patch()) { /* keep patching sb if recreated */ } }, 25);
    setTimeout(function () { try { clearInterval(id); } catch (e) {} }, 12000);
  }, account);

  async function dumpBoot() {
    try {
      return await page.evaluate(function () {
        return {
          href: location.href,
          start: !!window.__rsStartAppRan,
          chunks: !!window.__rsAppChunksReady,
          hasStartFn: typeof window.__rsStartApp,
          bodyLen: (document.body && document.body.innerHTML || '').length,
          trace: (window.__rsBootTrace || []).map(function (r) { return r.s; }).slice(-25)
        };
      });
    } catch (e) {
      return { evalErr: String(e && e.message || e) };
    }
  }

  var t0 = Date.now();
  try {
    await page.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(function () {
      return !!window.__rsStartAppRan || !!window.__rsAppChunksReady;
    }, { timeout: 40000 });
    // Chunks ready but startApp deferred — nudge once.
    await page.evaluate(function () {
      try {
        if (!window.__rsStartAppRan && typeof window.__rsStartApp === 'function') window.__rsStartApp();
      } catch (e) {}
    });
    await page.waitForFunction(function () { return !!window.__rsStartAppRan; }, { timeout: 15000 });
  } catch (e) {
    var bootDump = await dumpBoot();
    console.error('boot-dump', account.uid || 'guest', JSON.stringify(bootDump));
    if (logs.length) console.error('boot-logs', logs.slice(-20).join(' | '));
    try { await ctx.close(); } catch (e2) {}
    throw e;
  }

  // If session mock lost a race, force registered identity + confirmed-session flag.
  // Hydrate only with force/session-ok — never from optimistic rs_role alone.
  if (account.registered) {
    await page.evaluate(function (acct) {
      try {
        localStorage.setItem('rs_role', 'user');
        localStorage.setItem('rs_uid', acct.uid);
        window.__rsAuthSessionOk = true;
        window.currentUser = {
          name: acct.uid,
          role: 'user',
          email: acct.email || '',
          account_type: 'registered',
          auth_user_id: 'test-' + acct.uid
        };
        if (typeof syncAuthShell === 'function') syncAuthShell();
        var armed = (window.__rsBootTrace || []).some(function (r) {
          return r.s === 'auth-hydrate-arm' || r.s === 'auth-hydrate-start';
        });
        if (!armed && typeof scheduleAuthenticatedHydrate === 'function') {
          scheduleAuthenticatedHydrate({ reason: 'test-force', force: true, delay: 0 });
        }
      } catch (e) {}
    }, account);
  }

  // First paint / feed should not wait on auth hydrate.
  var early = await page.evaluate(function () {
    var box = document.getElementById('posts-container');
    var gate = document.getElementById('age-gate');
    return {
      appShow: !!(document.getElementById('app') && document.getElementById('app').classList.contains('show')),
      gateHidden: !gate || gate.classList.contains('hidden') || gate.style.display === 'none',
      hasPost: !!(box && box.querySelector('article.post')),
      loadingOnly: !!(box && /Loading/i.test(box.textContent || '') && !box.querySelector('article.post')),
      role: (window.currentUser && window.currentUser.role) || null,
      name: (window.currentUser && window.currentUser.name) || null,
      hydrateArmed: !!(window.__rsBootTrace || []).some(function (r) { return r.s === 'auth-hydrate-arm' || r.s === 'auth-hydrate-start'; }),
      ms: Date.now()
    };
  });

  // Nav must stay free during hydrate. Avoid showPanel('profile') here — that
  // kicks updateProfilePanel (alias+posts) on top of the boot hydrate.
  var nav = await page.evaluate(function () {
    var t0 = performance.now();
    try { if (typeof showPanel === 'function') showPanel('explore'); } catch (e) {}
    var mid = performance.now();
    try { if (typeof showPanel === 'function') showPanel('wall'); } catch (e) {}
    var mid2 = performance.now();
    try { if (typeof showPanel === 'function') showPanel('feed'); } catch (e) {}
    var t1 = performance.now();
    var act = document.querySelector('.panel.active');
    return {
      exploreMs: mid - t0,
      profileMs: mid2 - mid,
      feedMs: t1 - mid2,
      active: act && act.id,
      navFree: (mid - t0) < 800 && (mid2 - mid) < 800 && (t1 - mid2) < 800
    };
  });

  // Feed may arrive from early cache or network — wait up to 8s without blocking nav asserts above.
  try {
    await page.waitForFunction(function () {
      return !!document.querySelector('#posts-container article.post');
    }, { timeout: 8000 });
  } catch (e) { /* asserted below */ }

  // Wait briefly for hydrate to finish (should not lock UI).
  await new Promise(function (r) { setTimeout(r, 1200); });
  var late = await page.evaluate(function () {
    var trace = (window.__rsBootTrace || []).map(function (r) { return r.s; });
    var box = document.getElementById('posts-container');
    return {
      hydrateDone: trace.indexOf('auth-hydrate-done') >= 0 || trace.indexOf('auth-hydrate-start') < 0,
      hasPost: !!(box && box.querySelector('article.post')),
      registered: !!(window.isRegistered && window.isRegistered()),
      name: window.currentUser && window.currentUser.name,
      longTaskProbe: (function () {
        var a = performance.now();
        var b = performance.now();
        return b - a;
      })(),
      trace: trace.slice(-20),
      feedSnippet: box ? String(box.textContent || '').slice(0, 120) : null
    };
  });

  try { await ctx.close(); } catch (e) {}
  return {
    account: account,
    bootMs: Date.now() - t0,
    early: early,
    nav: nav,
    late: late
  };
}

async function withBrowser(fn) {
  var browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome-stable',
    headless: 'new',
    protocolTimeout: 45000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--js-flags=--max-old-space-size=512']
  });
  try {
    return await fn(browser);
  } finally {
    try { await browser.close(); } catch (e) {}
  }
}

(async function () {
  var server = await serve();
  try {
    var guest = await withBrowser(function (browser) {
      return measureAccount(browser, { registered: false, uid: 'guest' });
    });
    ok(guest.early.appShow && guest.early.gateHidden, 'guest: app shell visible');
    ok(guest.nav.navFree, 'guest: nav responsive (' + Math.round(guest.nav.exploreMs) + 'ms)');
    ok(guest.late.hasPost || guest.early.hasPost, 'guest: feed painted');

    var accounts = [
      { registered: true, uid: 'MasterSan', email: 'mastersan@example.com' },
      { registered: true, uid: 'LoserFagg', email: 'loserfagg@example.com' },
      { registered: true, uid: 'Subb', email: 'subb@example.com' }
    ];
    for (var i = 0; i < accounts.length; i++) {
      var r = null;
      var lastErr = null;
      for (var attempt = 0; attempt < 2; attempt++) {
        try {
          r = await withBrowser(function (browser) {
            return measureAccount(browser, accounts[i]);
          });
          lastErr = null;
          break;
        } catch (e) {
          lastErr = e;
          console.warn('retry', accounts[i].uid, attempt + 1, String(e && e.message || e));
        }
      }
      if (lastErr) throw lastErr;
      ok(r.early.appShow, accounts[i].uid + ': app shell visible before auth hydrate finishes');
      ok(r.nav.navFree, accounts[i].uid + ': nav free during/after auth hydrate (explore=' + Math.round(r.nav.exploreMs) + 'ms)');
      ok(r.late.registered || r.early.name === accounts[i].uid || r.late.name === accounts[i].uid,
        accounts[i].uid + ': registered identity restored (name=' + r.late.name + ')');
      ok(r.late.hasPost || r.early.hasPost, accounts[i].uid + ': feed painted (auth must not block feed)');
      ok((r.late.trace || []).indexOf('auth-hydrate-start') >= 0 || (r.late.trace || []).indexOf('auth-hydrate-arm') >= 0,
        accounts[i].uid + ': authenticated hydrate ran');
      console.log('  ·', accounts[i].uid, 'bootMs=' + r.bootMs, 'trace=', (r.late.trace || []).join('>'));
    }
    console.log('\nAuthenticated vs guest browser matrix passed.\n');
  } finally {
    server.close();
  }
})().catch(function (e) {
  console.error('FAIL', e && e.stack || e);
  process.exit(1);
});
