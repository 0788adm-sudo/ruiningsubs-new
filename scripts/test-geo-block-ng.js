#!/usr/bin/env node
/**
 * Static checks for Nigeria hard country block (Access Denied, no IP exceptions).
 * Covers middleware edge gate + /api/publish-audit stamp/check_ban.
 */
'use strict';

var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var mw = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/publish-audit.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

assert(mw.indexOf('HARD_BLOCKED_COUNTRIES') >= 0, 'middleware HARD_BLOCKED_COUNTRIES');
assert(/HARD_BLOCKED_COUNTRIES\s*=\s*new Set\(\s*\[[^\]]*['"]NG['"]/.test(mw), 'middleware hard-blocks NG');
assert(mw.indexOf('shouldBlockHardCountry') >= 0, 'shouldBlockHardCountry helper');
assert(
  /if\s*\(\s*shouldBlockHardCountry\s*\(\s*request\s*\)\s*\)\s*return\s+accessDeniedResponse\s*\(\s*\)/.test(mw),
  'middleware returns Access Denied for hard-blocked countries'
);
assert(
  mw.indexOf('if (shouldBlockHardCountry(request))') < mw.indexOf('if (shouldBlockColombia(request))'),
  'NG hard country check before CO allowlist geo'
);
assert(mw.indexOf('if (await shouldBlockBannedIp(request))') < mw.indexOf('if (shouldBlockHardCountry(request))'), 'banned IP before NG geo');
assert(mw.indexOf('Access Denied') >= 0, 'Access Denied copy');
assert(/status:\s*403/.test(mw), 'HTTP 403');
assert(mw.indexOf('cf-ipcountry') >= 0, 'reads cf-ipcountry');
assert(mw.indexOf('x-vercel-ip-country') >= 0, 'reads x-vercel-ip-country');
// No NG allowlist — hard block means every NG visitor is denied.
assert(!/NG_ALLOW_IPS/.test(mw), 'no NG IP allowlist');
assert(
  /function shouldBlockHardCountry[\s\S]*?HARD_BLOCKED_COUNTRIES\.has\(country\)/.test(mw),
  'hard country gate uses Set.has(country) with no IP exception'
);

assert(api.indexOf('HARD_BLOCKED_COUNTRIES') >= 0, 'API HARD_BLOCKED_COUNTRIES');
assert(/HARD_BLOCKED_COUNTRIES\s*=\s*\{[^}]*NG\s*:\s*true/.test(api), 'API hard-blocks NG');
assert(api.indexOf('isHardBlockedCountry') >= 0, 'API isHardBlockedCountry helper');
assert(api.indexOf("error: 'country_banned'") >= 0 || api.indexOf('error: "country_banned"') >= 0, 'stamp rejects country_banned');
assert(api.indexOf("reason: 'country_banned'") >= 0 || api.indexOf('reason: "country_banned"') >= 0, 'check_ban reports country_banned');
assert(
  api.indexOf('isHardBlockedCountry(country)') < api.indexOf('isClientIpBanned(ip)'),
  'stamp checks country before IP ban'
);
assert(
  api.indexOf('isHardBlockedCountry(checkCountry)') < api.indexOf('isClientIpBanned(checkIp)'),
  'check_ban checks country before IP ban'
);

console.log('OK · geo-block-ng');
