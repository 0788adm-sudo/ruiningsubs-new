#!/usr/bin/env node
/**
 * Live diagnostic: where normal browsing diverges from Incognito.
 * Hits production by default; set BASE=http://127.0.0.1:PORT for local.
 *
 * Scenarios:
 *   A) Clean / Incognito-like (empty storage, no SW)
 *   B) Returning visitor (rs_age_ok + empty feed cache)
 *   C) Returning + stale home cache
 *   D) Authenticated-shaped storage (supabase auth token stub + rs_uid)
 *   E) Pre-installed blank intercepting SW (classic normal-session failure)
 *   F) Cleared Application storage AFTER blank SW controlled the origin
 *      (simulates "we cleared everything" while HTTP/SW race remains)
 */
'use strict';
var puppeteer = require('puppeteer-core');

var BASE = process.env.BASE || 'https://www.ruinexpose.com/';
var CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome-stable';

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function launch() {
  return puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    protocolTimeout: 180000,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-extensions']
  });
}

async function collect(page, label) {
  return page.evaluate(function (label) {
    var box = document.getElementById('posts-container');
    var gate = document.getElementById('age-gate');
    var app = document.getElementById('app');
    var text = ((box && box.textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 160);
    var blockers = [];
    try {
      document.querySelectorAll('div,section,aside').forEach(function (el) {
        var st = getComputedStyle(el);
        if (st.position === 'fixed' && st.display !== 'none' && st.visibility !== 'hidden') {
          var op = parseFloat(st.opacity || '1');
          var z = parseInt(st.zIndex || '0', 10) || 0;
          if (z >= 40 && (op < 0.05 || el.id === 'modal-tg-group' || /overlay|modal|rescue/i.test(el.id + ' ' + el.className))) {
            blockers.push({ id: el.id || '', cls: String(el.className || '').slice(0, 60), op: op, z: z });
          }
        }
      });
    } catch (e) {}
    var sbKeys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/supabase|sb-|auth|rs_uid|rs_role|rs_age|rs_sw|rs_boot|rs_home/i.test(k || '')) sbKeys.push(k);
      }
    } catch (e) {}
    return {
      label: label,
      href: location.href,
      build: window.__RS_APP_BUILD || null,
      ageGateHidden: !!(gate && (gate.classList.contains('hidden') || gate.style.display === 'none')),
      appShow: !!(app && (app.classList.contains('show') || app.style.display === 'block')),
      hasCriticalPaint: !!document.getElementById('rs-critical-paint'),
      blankDoc: !document.getElementById('age-gate') && !document.getElementById('app'),
      feedText: text,
      stuckLoading: /Loading…|Loading\.\.\.|Still opening the feed/i.test(text) && !(box && box.querySelector('article.post:not([data-early])')),
      hasRealPost: !!(box && box.querySelector('article.post:not([data-early])')),
      hasEarlyPost: !!(box && box.querySelector('article.post[data-early]')),
      chunksReady: !!window.__rsAppChunksReady,
      startAppRan: !!window.__rsStartAppRan,
      bootPainted: !!window.__rsBootPainted,
      swController: !!(navigator.serviceWorker && navigator.serviceWorker.controller),
      trace: (window.__rsBootTrace || []).slice(-18),
      storageKeys: sbKeys.sort(),
      blockers: blockers.slice(0, 8),
      bodyClass: (document.body && document.body.className) || ''
    };
  }, label);
}

async function mainThreadProbe(page) {
  return page.evaluate(function () {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      setTimeout(function () {
        resolve(Math.round(performance.now() - t0));
      }, 50);
    });
  });
}

async function scenario(browser, name, setup) {
  var ctx = await browser.createBrowserContext();
  var page = await ctx.newPage();
  page.setDefaultTimeout(60000);
  var errors = [];
  page.on('pageerror', function (e) { errors.push(String(e && e.message || e).slice(0, 180)); });
  page.on('console', function (msg) {
    if (msg.type() === 'error') errors.push('console:' + String(msg.text()).slice(0, 160));
  });
  var result = { name: name };
  try {
    await setup(page, ctx);
    // Settle
    await sleep(2500);
    // Wait up to ~25s for either posts or timeout
    var deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      var snap = await collect(page, name);
      if (snap.hasRealPost || snap.blankDoc || (snap.startAppRan && snap.chunksReady && !snap.stuckLoading)) break;
      if (snap.ageGateHidden === false && !snap.startAppRan) {
        // first visit age gate — click enter
        try {
          await page.click('#btn-enter');
          await sleep(1500);
        } catch (e) {}
      }
      await sleep(1000);
    }
    result.snap = await collect(page, name);
    result.mainThreadMs = await mainThreadProbe(page);
    result.errors = errors.slice(0, 12);
    result.ok = !result.snap.blankDoc && !result.snap.stuckLoading && result.mainThreadMs < 1500 &&
      (result.snap.hasRealPost || result.snap.startAppRan || result.snap.ageGateHidden === false);
  } catch (e) {
    result.error = String(e && e.stack || e).slice(0, 500);
    result.ok = false;
  }
  try { await ctx.close(); } catch (e) {}
  return result;
}

async function main() {
  console.log('BASE=', BASE);
  var browser = await launch();
  var out = [];
  try {
    out.push(await scenario(browser, 'A_clean_incognito_like', async function (page) {
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    }));

    out.push(await scenario(browser, 'B_returning_empty_cache', async function (page) {
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.evaluate(function () {
        localStorage.clear();
        localStorage.setItem('rs_age_ok', '1');
        location.reload();
      });
      await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(function () {});
    }));

    out.push(await scenario(browser, 'C_returning_with_home_cache', async function (page) {
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.evaluate(function () {
        var sample = [];
        for (var i = 0; i < 6; i++) sample.push({ id: 'x' + i, title: 'Cached ' + i, user: 'u' + i });
        localStorage.setItem('rs_age_ok', '1');
        localStorage.setItem('rs_home_cache', JSON.stringify(sample));
        location.reload();
      });
      await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(function () {});
    }));

    out.push(await scenario(browser, 'D_auth_shaped_storage', async function (page) {
      await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.evaluate(function () {
        localStorage.setItem('rs_age_ok', '1');
        localStorage.setItem('rs_uid', '00000000-0000-4000-8000-000000000099');
        localStorage.setItem('rs_role', 'user');
        // Supabase-js v2 default storage key shape
        var fake = {
          access_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.invalid',
          refresh_token: 'invalid-refresh',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          token_type: 'bearer',
          user: { id: '00000000-0000-4000-8000-000000000099', email: 'probe@example.com' }
        };
        localStorage.setItem('sb-auth-token', JSON.stringify(fake));
        // Also common project-ref form
        try {
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && /^sb-.*-auth-token$/.test(k)) localStorage.setItem(k, JSON.stringify(fake));
          }
        } catch (e) {}
        location.reload();
      });
      await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(function () {});
    }));

  } catch (e) {
    console.error(e);
  }

  out.push(await scenario(browser, 'E_blank_sw_via_local_override', async function (page) {
    // Use CDP to intercept sw.js and serve blank worker, then navigate twice.
    await page.setRequestInterception(true);
    var serveBlank = true;
    page.on('request', function (req) {
      var u = req.url();
      if (serveBlank && /\/sw\.js(\?|$)/.test(u)) {
        req.respond({
          status: 200,
          contentType: 'application/javascript',
          headers: { 'Service-Worker-Allowed': '/', 'Cache-Control': 'no-store' },
          body:
            "self.addEventListener('install',e=>self.skipWaiting());" +
            "self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));" +
            "self.addEventListener('fetch',e=>{" +
            "  if(e.request.mode==='navigate'){" +
            "    e.respondWith(new Response('<!doctype html><html><body style=\"background:#050506\"></body></html>',{headers:{'Content-Type':'text/html'}}));" +
            "  }" +
            "});"
        });
        return;
      }
      req.continue();
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.evaluate(async function () {
      localStorage.setItem('rs_age_ok', '1');
      localStorage.setItem('rs_session_probe', 'blank-sw');
      await navigator.serviceWorker.register('/sw.js');
      await new Promise(function (r) { setTimeout(r, 900); });
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await sleep(1500);
    // Stop intercepting blank SW so real /sw.js can recover
    serveBlank = false;
    await sleep(500);
    // Force update path
    await page.evaluate(async function () {
      var regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(function (r) { return r.update().catch(function () {}); }));
      try { await navigator.serviceWorker.register('/sw.js'); } catch (e) {}
    });
    await sleep(2500);
    try { await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }); } catch (e) {}
  }));

  out.push(await scenario(browser, 'F_cleared_storage_after_blank', async function (page) {
    await page.setRequestInterception(true);
    var serveBlank = true;
    page.on('request', function (req) {
      var u = req.url();
      if (serveBlank && /\/sw\.js(\?|$)/.test(u)) {
        req.respond({
          status: 200,
          contentType: 'application/javascript',
          headers: { 'Service-Worker-Allowed': '/', 'Cache-Control': 'no-store' },
          body:
            "self.addEventListener('install',e=>self.skipWaiting());" +
            "self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));" +
            "self.addEventListener('fetch',e=>{" +
            "  if(e.request.mode==='navigate'){" +
            "    e.respondWith(new Response('<!doctype html><html><body style=\"background:#050506\"></body></html>',{headers:{'Content-Type':'text/html'}}));" +
            "  }" +
            "});"
        });
        return;
      }
      req.continue();
    });
    await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.evaluate(async function () {
      await navigator.serviceWorker.register('/sw.js');
      await new Promise(function (r) { setTimeout(r, 800); });
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    // User "clears everything"
    await page.evaluate(async function () {
      try { localStorage.clear(); } catch (e) {}
      try { sessionStorage.clear(); } catch (e) {}
      try {
        var regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map(function (r) { return r.unregister(); }));
      } catch (e) {}
      try {
        if (window.caches) {
          var keys = await caches.keys();
          await Promise.all(keys.map(function (k) { return caches.delete(k); }));
        }
      } catch (e) {}
    });
    serveBlank = false;
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  }));

  await browser.close();
  console.log(JSON.stringify(out, null, 2));
  var failed = out.filter(function (r) { return !r.ok; });
  console.log('\nSUMMARY');
  out.forEach(function (r) {
    var s = r.snap || {};
    console.log(
      (r.ok ? 'PASS' : 'FAIL') + ' · ' + r.name +
      ' · blank=' + !!s.blankDoc +
      ' · stuckLoading=' + !!s.stuckLoading +
      ' · posts=' + !!s.hasRealPost +
      ' · started=' + !!s.startAppRan +
      ' · chunks=' + !!s.chunksReady +
      ' · mt=' + r.mainThreadMs + 'ms' +
      (r.error ? ' · ERR=' + r.error.slice(0, 80) : '')
    );
  });
  process.exit(failed.length ? 2 : 0);
}

main().catch(function (e) {
  console.error(e);
  process.exit(1);
});
