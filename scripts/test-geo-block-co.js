#!/usr/bin/env node
/**
 * Static checks for Colombia geo-block toggle in middleware.js.
 * CO country block is currently disabled; NG hard-block must remain.
 */
'use strict';

var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var mw = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

assert(mw.indexOf('CO_COUNTRY_BLOCK_ENABLED = false') >= 0, 'CO country block disabled');
assert(mw.indexOf("BLOCKED_COUNTRY = 'CO'") >= 0, 'CO block helper still present for re-enable');
assert(mw.indexOf('191.156.253.253') >= 0, 'allowlist includes mobile IP');
assert(mw.indexOf('186.82.87.128') >= 0, 'allowlist includes home IP');
assert(mw.indexOf('191.156.15.146') >= 0, 'allowlist includes Colombia IP 191.156.15.146');
assert(mw.indexOf('191.156.39.16') >= 0, 'allowlist includes Colombia IP 191.156.39.16');
assert(mw.indexOf('CO_ALLOW_IPS') >= 0, 'CO_ALLOW_IPS Set present');
assert(mw.indexOf('shouldBlockColombia') >= 0, 'shouldBlockColombia helper');
assert(mw.indexOf("HARD_BLOCKED_COUNTRIES = new Set(['NG'])") >= 0, 'Nigeria hard-block remains');
assert(mw.indexOf('shouldBlockHardCountry') >= 0, 'shouldBlockHardCountry helper');
assert(mw.indexOf('Access Denied') >= 0, 'Access Denied copy');
assert(/status:\s*403/.test(mw), 'HTTP 403');
assert(mw.indexOf('cf-ipcountry') >= 0, 'reads cf-ipcountry');
assert(mw.indexOf('x-vercel-ip-country') >= 0, 'reads x-vercel-ip-country');
assert(mw.indexOf('cf-connecting-ip') >= 0, 'reads cf-connecting-ip');
assert(mw.indexOf('x-vercel-cron') >= 0, 'cron bypass');
assert(mw.indexOf("matcher: '/:path*'") >= 0, 'matcher covers every path');
assert(
  /if\s*\(\s*shouldBlockColombia\s*\(\s*request\s*\)\s*\)\s*return\s+accessDeniedResponse\s*\(\s*\)/.test(mw),
  'middleware still wires shouldBlockColombia (no-op while disabled)'
);
assert(mw.indexOf('LOOKUP_BUDGET_MS') >= 0, 'existing post-lookup budget still present');

console.log('OK · geo-block-co');
