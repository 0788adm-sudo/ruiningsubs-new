#!/usr/bin/env node
'use strict';
/**
 * Two-account DM browser E2E:
 * - Account A sends 5 messages
 * - Account B receives them via reopen (API + client cache/paint)
 * - Close/reopen keeps history
 * - Simultaneous sends produce no duplicates
 */
var http = require('http');
var fs = require('fs');
var path = require('path');
var ROOT = path.join(__dirname, '..');
var PORT = 8811;
var dm = require('../api/dm.js');

var puppeteer;
try {
  puppeteer = require('puppeteer-core');
} catch (e) {
  console.log('SKIP · puppeteer-core not installed');
  process.exit(0);
}

function contentType(p) {
  if (p.endsWith('.html')) return 'text/html; charset=utf-8';
  if (p.endsWith('.js')) return 'application/javascript';
  if (p.endsWith('.json')) return 'application/json';
  if (p.endsWith('.css')) return 'text/css';
  return 'application/octet-stream';
}

var server = http.createServer(async function (req, res) {
  var u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/api/dm' || u.indexOf('/api/dm') === 0) {
    return dm(req, res);
  }
  var fp = path.join(ROOT, u === '/' ? 'index.html' : u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    res.end('missing');
    return;
  }
  res.writeHead(200, { 'Content-Type': contentType(fp), 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
  console.log('PASS ·', msg);
}

async function bootPage(browser, userName) {
  var page = await browser.newPage();
  page.setDefaultTimeout(90000);
  await page.goto('http://127.0.0.1:' + PORT + '/index.html', {
    waitUntil: 'domcontentloaded',
    timeout: 60000,
  });
  await page.evaluate(function (name) {
    try {
      localStorage.setItem('rs_age_ok', '1');
      localStorage.setItem('age_ok', '1');
      var gate = document.getElementById('age-gate');
      if (gate) {
        gate.classList.add('hidden');
        gate.style.display = 'none';
      }
      var app = document.getElementById('app');
      if (app) app.classList.add('show');
    } catch (e) {}
    window.__dmE2EUser = name;
  }, userName);

  // Wait for app chunks / helpers
  for (var i = 0; i < 80; i++) {
    var ready = await page.evaluate(function () {
      return !!(window.__rsAppChunksReady && window.openChat && window.loadChat && window.sendMessage && typeof window.__RS_APP_BUILD === 'string');
    });
    if (ready) break;
    await new Promise(function (r) {
      setTimeout(r, 250);
    });
  }
  var helpers = await page.evaluate(function () {
    return !!(window.openChat && window.loadChat && window.sendMessage);
  });
  assert(helpers, 'DM helpers available for ' + userName);

  var authed = await page.evaluate(function (name) {
    if (typeof window.__rsSetTestUser !== 'function') return false;
    window.__rsSetTestUser(name);
    if (typeof window.showPanel === 'function') window.showPanel('messages');
    return true;
  }, userName);
  assert(authed, 'test user hook set for ' + userName);
  return page;
}

async function openThread(page, peer) {
  await page.evaluate(async function (peerName) {
    await window.openChat(peerName);
  }, peer);
  await page.waitForFunction(
    function (peerName) {
      var box = document.getElementById('chat-msgs');
      return box && box.getAttribute('data-who') === peerName;
    },
    { timeout: 15000 },
    peer
  );
}

async function sendN(page, n, prefix) {
  for (var i = 1; i <= n; i++) {
    await page.evaluate(async function (text) {
      var input = document.getElementById('msg-text');
      if (input) input.value = text;
      await window.sendMessage();
    }, prefix + i);
    await new Promise(function (r) {
      setTimeout(r, 200);
    });
  }
}

async function bubbleBodies(page) {
  return page.evaluate(function () {
    return Array.prototype.map.call(document.querySelectorAll('#chat-msgs .wa-bubble'), function (el) {
      var clone = el.cloneNode(true);
      var time = clone.querySelector('.wa-time-in');
      if (time) time.remove();
      return (clone.textContent || '').trim();
    });
  });
}

async function backToInbox(page) {
  await page.evaluate(function () {
    var b = document.getElementById('btn-chat-back');
    if (b) b.click();
  });
  await page.waitForFunction(function () {
    var cv = document.getElementById('chat-view');
    return cv && cv.style.display === 'none';
  }, { timeout: 10000 });
}

(async function () {
  await new Promise(function (r) {
    server.listen(PORT, r);
  });
  var stamp = Date.now();
  var userA = 'UiA_' + String(stamp).slice(-6);
  var userB = 'UiB_' + String(stamp).slice(-6);
  var tag = 'ui_' + stamp + '_';

  var browser = await puppeteer.launch({
    executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-web-security'],
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  });

  try {
    var pageA = await bootPage(browser, userA);
    var pageB = await bootPage(browser, userB);

    await openThread(pageA, userB);
    // Opening empty chat should not stay blank forever — may show Loading or Say hi.
    await pageA.waitForFunction(function () {
      var box = document.getElementById('chat-msgs');
      return box && (box.querySelector('.wa-bubble') || box.querySelector('.empty'));
    }, { timeout: 12000 });

    await sendN(pageA, 5, tag + 'a');
    var aBodies = await bubbleBodies(pageA);
    for (var i = 1; i <= 5; i++) {
      assert(aBodies.indexOf(tag + 'a' + i) >= 0, 'A sees own message #' + i + ' immediately');
    }

    // B opens conversation — should load all 5 from API (and keep them on reopen).
    await openThread(pageB, userA);
    await pageB.waitForFunction(
      function (prefix) {
        var texts = Array.prototype.map.call(document.querySelectorAll('#chat-msgs .wa-bubble'), function (el) {
          var clone = el.cloneNode(true);
          var time = clone.querySelector('.wa-time-in');
          if (time) time.remove();
          return (clone.textContent || '').trim();
        });
        for (var n = 1; n <= 5; n++) if (texts.indexOf(prefix + 'a' + n) < 0) return false;
        return true;
      },
      { timeout: 20000 },
      tag
    );
    assert(true, 'B received all 5 messages without page reload');

    await sendN(pageB, 5, tag + 'b');

    // Close and reopen on A
    await backToInbox(pageA);
    await openThread(pageA, userB);
    await pageA.waitForFunction(
      function (prefix) {
        var texts = Array.prototype.map.call(document.querySelectorAll('#chat-msgs .wa-bubble'), function (el) {
          var clone = el.cloneNode(true);
          var time = clone.querySelector('.wa-time-in');
          if (time) time.remove();
          return (clone.textContent || '').trim();
        });
        var need = [];
        for (var n = 1; n <= 5; n++) {
          need.push(prefix + 'a' + n);
          need.push(prefix + 'b' + n);
        }
        return need.every(function (t) {
          return texts.indexOf(t) >= 0;
        });
      },
      { timeout: 20000 },
      tag
    );
    var reopenBodies = await bubbleBodies(pageA);
    assert(reopenBodies.length >= 10, 'A reopen keeps exchanged history (' + reopenBodies.length + ')');

    // Hard refresh B (new page) — history must still load from DB
    await pageB.close();
    pageB = await bootPage(browser, userB);
    await openThread(pageB, userA);
    await pageB.waitForFunction(
      function (prefix) {
        var texts = Array.prototype.map.call(document.querySelectorAll('#chat-msgs .wa-bubble'), function (el) {
          var clone = el.cloneNode(true);
          var time = clone.querySelector('.wa-time-in');
          if (time) time.remove();
          return (clone.textContent || '').trim();
        });
        var need = [];
        for (var n = 1; n <= 5; n++) {
          need.push(prefix + 'a' + n);
          need.push(prefix + 'b' + n);
        }
        return need.every(function (t) {
          return texts.indexOf(t) >= 0;
        });
      },
      { timeout: 25000 },
      tag
    );
    assert(true, 'B hard-refresh still shows full history');

    // Simultaneous send
    await Promise.all([
      pageA.evaluate(async function (text) {
        var input = document.getElementById('msg-text');
        if (input) input.value = text;
        await window.sendMessage();
      }, tag + 'simA'),
      pageB.evaluate(async function (text) {
        var input = document.getElementById('msg-text');
        if (input) input.value = text;
        await window.sendMessage();
      }, tag + 'simB'),
    ]);
    await new Promise(function (r) {
      setTimeout(r, 1500);
    });
    await pageA.evaluate(async function () {
      await window.loadChat({ force: false, background: true });
    });
    await pageB.evaluate(async function () {
      await window.loadChat({ force: false, background: true });
    });
    await new Promise(function (r) {
      setTimeout(r, 1500);
    });
    var finalA = await bubbleBodies(pageA);
    var finalB = await bubbleBodies(pageB);
    assert(finalA.indexOf(tag + 'simA') >= 0 && finalA.indexOf(tag + 'simB') >= 0, 'A sees both simultaneous messages');
    assert(finalB.indexOf(tag + 'simA') >= 0 && finalB.indexOf(tag + 'simB') >= 0, 'B sees both simultaneous messages');
    var counts = {};
    finalA.forEach(function (b) {
      counts[b] = (counts[b] || 0) + 1;
    });
    assert(counts[tag + 'simA'] === 1 && counts[tag + 'simB'] === 1, 'no duplicates for simultaneous messages');

    // Cache reopen should paint instantly without wiping to empty Loading-only state
    await backToInbox(pageA);
    var t0 = Date.now();
    await openThread(pageA, userB);
    await pageA.waitForFunction(function () {
      return document.querySelectorAll('#chat-msgs .wa-bubble').length >= 10;
    }, { timeout: 5000 });
    var dt = Date.now() - t0;
    assert(dt < 4000, 'cached reopen paints history quickly (' + dt + 'ms)');
    var loadingOnly = await pageA.evaluate(function () {
      var box = document.getElementById('chat-msgs');
      return !!(box.querySelector('[data-chat-loading]') && !box.querySelector('.wa-bubble'));
    });
    assert(!loadingOnly, 'reopen does not show empty Loading over known history');

    console.log('\nDM two-account browser E2E passed');
  } finally {
    try {
      await browser.close();
    } catch (e) {}
    try {
      server.close();
    } catch (e) {}
  }
})().catch(function (e) {
  console.error('FAIL ·', e && e.stack ? e.stack : e);
  process.exit(1);
});
