#!/usr/bin/env node
/**
 * Accessibility / infra audit guards + live probes.
 * Does not modify production. Fails on regressions in client circuit breaker / SW v8.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var failed = 0;

function ok(cond, msg) {
  if (cond) console.log('PASS', msg);
  else {
    console.error('FAIL', msg);
    failed++;
  }
}

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));

ok(/function cfFetch\(/.test(app), 'cfFetch helper present');
ok(/function cfLikelyDown\(/.test(app), 'cfLikelyDown present');
ok(/function probeCfHealth\(/.test(app), 'probeCfHealth present');
ok(/probeCfHealth\(\)/.test(app), 'boot calls probeCfHealth');
ok(/cfLikelyDown\(\)/.test(app) && /fetchCfFeed/.test(app), 'feed path aware of circuit breaker');
ok(/RS_SW_VERSION\s*=\s*8/.test(sw), 'SW version 8');
ok(/rs_sw_recovered_v8/.test(html), 'HTML recovery key v8');
ok(/RS_SW_ACK',\s*v:8/.test(html) || /RS_SW_ACK', v:8/.test(html), 'HTML ACK v8');
ok(fs.existsSync(path.join(root, 'manifest.webmanifest')), 'manifest.webmanifest exists');
ok(fs.existsSync(path.join(root, 'icon-192.png')), 'icon-192.png exists');
ok(fs.existsSync(path.join(root, 'api/access-health.js')), 'access-health API exists');
var healthSrc = fs.readFileSync(path.join(root, 'api/access-health.js'), 'utf8');
ok(healthSrc.indexOf("site + '/'") < 0 && healthSrc.indexOf("site + '/build.json'") < 0, 'access-health does not re-fetch origin HTML/build.json');
ok(fs.existsSync(path.join(root, 'workers/WORKER_LATENCY_PATCH.md')), 'Worker latency patch doc');
ok(/^20\d{10}$/.test(String(build.build || '')), 'build id stamped');

async function live() {
  var SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
  var CF = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
  function timed(url, ms) {
    var ctrl = new AbortController();
    var t = setTimeout(function () {
      try {
        ctrl.abort();
      } catch (e) {}
    }, ms);
    var t0 = Date.now();
    return fetch(url, { signal: ctrl.signal, cache: 'no-store', headers: { Origin: SITE } })
      .then(async function (r) {
        clearTimeout(t);
        var body = '';
        try {
          body = await r.text();
        } catch (e) {}
        return { ok: r.ok, status: r.status, ms: Date.now() - t0, body: body.slice(0, 80) };
      })
      .catch(function (err) {
        clearTimeout(t);
        return { ok: false, status: 0, ms: Date.now() - t0, error: String((err && err.message) || err) };
      });
  }

  var htmlR = await timed(SITE + '/', 8000);
  ok(htmlR.ok && htmlR.status === 200, 'live site HTML 200 (' + htmlR.ms + 'ms)');
  ok(!/Just a moment|Attention Required|cf-browser-verification/i.test(htmlR.body || ''), 'no CF challenge page');

  var man = await timed(SITE + '/manifest.webmanifest', 5000);
  // Pre-deploy may 404; after deploy must 200. Soft-check local file already covered.
  if (man.status === 200) ok(true, 'live manifest 200');
  else console.log('INFO live manifest status', man.status, '(ok if pre-deploy)');

  var health = await timed(CF + '/health', 3000);
  if (health.ok) console.log('INFO CF /health ok in', health.ms + 'ms');
  else console.log('INFO CF /health degraded', health.status || health.error, health.ms + 'ms');

  // France path: we cannot force CF PoP, but site must answer.
  ok(htmlR.ok, 'origin reachable (geo block not indicated)');
}

live()
  .catch(function (e) {
    console.error('LIVE_ERR', e);
    failed++;
  })
  .finally(function () {
    if (failed) {
      console.error('\n' + failed + ' failure(s)');
      process.exit(1);
    }
    console.log('\nAll access-infra audit checks passed');
  });
