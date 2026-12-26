#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function read(p) {
  return fs.readFileSync(path.join(root, p), 'utf8');
}
function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

var ipBans = require(path.join(root, 'lib/ip-bans.js'));
var api = read('api/publish-audit.js');
var mw = read('middleware.js');
var mig = read('migrations/20261212_ip_bans.sql');
var html = read('index.html');
var app = read('app.js');
var TARGET_V6 = '2c0f:f5c0:b00:3087:5c38:f1ff:fe32:123a';
var TARGET_V4 = '102.89.83.180';
var TARGET_V6_170763 = '2c0f:f5c0:b24:35d1:1cbd:26ff:fe9a:c37d';
var TARGET_V4_170764 = '197.211.59.200';
var TARGET_V4_208687 = '104.234.53.129';
var TARGET_V4_208687_PROFILE = '104.234.53.104';

assert(ipBans.normalizeIp(TARGET_V6) === TARGET_V6, 'normalize keeps NG IPv6');
assert(ipBans.ipMatchesBan(TARGET_V6, TARGET_V6), 'exact IPv6 match');
assert(
  ipBans.ipMatchesBan('2c0f:f5c0:b00:3087:aaaa:bbbb:cccc:dddd', TARGET_V6),
  'same /64 matches for residential IPv6'
);
assert(
  !ipBans.ipMatchesBan('2c0f:f5c0:b00:3088:5c38:f1ff:fe32:123a', TARGET_V6),
  'different /64 does not match'
);
assert(ipBans.ipMatchesBan(TARGET_V4, TARGET_V4), 'NG IPv4 exact match');
assert(ipBans.ipMatchesBan(TARGET_V6_170763, TARGET_V6_170763), 'post 170763 IPv6 exact match');
assert(
  ipBans.ipMatchesBan('2c0f:f5c0:b24:35d1:aaaa:bbbb:cccc:dddd', TARGET_V6_170763),
  'post 170763 same /64 matches'
);
assert(ipBans.ipMatchesBan(TARGET_V4_170764, TARGET_V4_170764), 'post 170764 NG IPv4 exact match');
assert(ipBans.ipMatchesBan(TARGET_V4_208687, TARGET_V4_208687), 'post 208687 US VPN IPv4 exact match');
assert(
  ipBans.ipMatchesBan(TARGET_V4_208687_PROFILE, TARGET_V4_208687_PROFILE),
  'post 208687 profile companion IPv4 exact match'
);
assert(ipBans.ipMatchesBan('1.2.3.4', '1.2.3.4'), 'IPv4 exact match');
assert(!ipBans.ipMatchesBan('1.2.3.4', '1.2.3.5'), 'IPv4 different no match');

assert(api.includes('SEED_BLOCKED_IPS'), 'API seeds blocked IPs');
assert(api.includes(TARGET_V6), 'API seeds the NG abuse IPv6');
assert(api.includes(TARGET_V4), 'API seeds the NG abuse IPv4');
assert(api.includes(TARGET_V6_170763), 'API seeds post 170763 NG IPv6');
assert(api.includes(TARGET_V4_170764), 'API seeds post 170764 NG IPv4');
assert(api.includes(TARGET_V4_208687), 'API seeds post 208687 US VPN IPv4');
assert(api.includes(TARGET_V4_208687_PROFILE), 'API seeds post 208687 profile companion IPv4');
assert(api.includes("action === 'ban_ip'") || api.includes("'ban_ip'"), 'API ban_ip action');
assert(api.includes("action === 'unban_ip'") || api.includes("'unban_ip'"), 'API unban_ip action');
assert(api.includes('check_ban') || api.includes("'check_ban'"), 'API check_ban action');
assert(api.includes('BOARD_IP_BANS') || api.includes('__IP_BANS__'), 'API IP bans board');
assert(api.includes("error: 'ip_banned'") || api.includes("error: \"ip_banned\""), 'stamp rejects banned IP');

assert(mw.includes('SEED_BLOCKED_IPS'), 'middleware seeds blocked IPs');
assert(mw.includes(TARGET_V6), 'middleware seeds the NG abuse IPv6');
assert(mw.includes(TARGET_V4), 'middleware seeds the NG abuse IPv4');
assert(mw.includes(TARGET_V6_170763), 'middleware seeds post 170763 NG IPv6');
assert(mw.includes(TARGET_V4_170764), 'middleware seeds post 170764 NG IPv4');
assert(mw.includes(TARGET_V4_208687), 'middleware seeds post 208687 US VPN IPv4');
assert(mw.includes(TARGET_V4_208687_PROFILE), 'middleware seeds post 208687 profile companion IPv4');
assert(mw.includes('shouldBlockBannedIp'), 'middleware has banned-IP gate');
assert(
  /if\s*\(\s*await\s+shouldBlockBannedIp\s*\(\s*request\s*\)\s*\)\s*return\s+accessDeniedResponse\s*\(\s*\)/.test(mw),
  'middleware returns Access Denied for banned IPs before SPA'
);
assert(mw.indexOf('if (await shouldBlockBannedIp(request))') < mw.indexOf('if (shouldBlockColombia(request))'), 'banned IP check before CO geo');
assert(mw.indexOf('shouldBlockHardCountry') >= 0, 'middleware has NG hard country gate');
assert(mw.indexOf('if (await shouldBlockBannedIp(request))') < mw.indexOf('if (shouldBlockHardCountry(request))'), 'banned IP check before NG geo');
assert(mw.indexOf('if (shouldBlockHardCountry(request))') < mw.indexOf('if (shouldBlockColombia(request))'), 'NG hard geo before CO geo');
assert(api.includes('HARD_BLOCKED_COUNTRIES') && api.includes('isHardBlockedCountry'), 'API hard-blocks countries (NG)');
assert(api.includes('country_banned'), 'API country_banned deny');

assert(mig.includes('CREATE TABLE IF NOT EXISTS public.ip_bans'), 'migration creates ip_bans');
assert(mig.includes(TARGET_V6), 'migration seeds NG abuse IPv6');
assert(mig.includes(TARGET_V4), 'migration seeds NG abuse IPv4');
assert(mig.includes(TARGET_V6_170763), 'migration seeds post 170763 NG IPv6');
assert(mig.includes(TARGET_V4_170764), 'migration seeds post 170764 NG IPv4');
assert(mig.includes(TARGET_V4_208687), 'migration seeds post 208687 US VPN IPv4');
assert(mig.includes(TARGET_V4_208687_PROFILE), 'migration seeds post 208687 profile companion IPv4');

assert(html.includes('adminBanPublishIp'), 'inline Lookup has Ban IP');
assert(html.includes('Ban IP · Access Denied'), 'Ban IP button copy');
assert(app.includes('adminBanPublishIp'), 'app has Ban IP helper');
assert(app.includes('assertIpNotBanned'), 'createCfPost checks IP ban');
assert(app.includes("action:'check_ban'") || app.includes('action:"check_ban"') || app.includes("action: 'check_ban'"), 'client check_ban call');

console.log('\nIP ban checks passed');
