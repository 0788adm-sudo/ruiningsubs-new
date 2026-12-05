#!/usr/bin/env node
'use strict';
/**
 * Static checks: XP redeem registered-only + Sub public identifiers.
 */
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var root = path.join(__dirname, '..');

var fails = 0;
function ok(cond, msg) {
  if (!cond) {
    fails++;
    console.error('FAIL ·', msg);
  } else {
    console.log('OK ·', msg);
  }
}

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-xp.js'), 'utf8');
var play = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
var og = fs.readFileSync(path.join(root, 'api/og.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261205_anon_public_subs.sql'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

ok(/function isAnonymousUsername\(/.test(api), 'game-xp rejects anonymous usernames helper');
ok(/function requireRegisteredXpUser\(/.test(api), 'game-xp requireRegisteredXpUser');
ok(/registered_only/.test(api), 'registered_only error');
ok(/auth_mismatch/.test(api), 'auth_mismatch blocks XP transfer/spoof');
ok(/requireAuth:\s*true/.test(api), 'redeem requires auth token');
ok(/anon_xp_blocked/.test(api), 'anon redeem attempts logged');

ok(app.indexOf('pickEligiblePostForReward') >= 0, 'post picker for PIN/PRINT');
ok(app.indexOf('Authorization from session for XP') >= 0, 'client sends session bearer');
ok(app.indexOf('Need ' ) >= 0 && /missing_xp/.test(app), 'shows missing XP');
ok(app.indexOf('data-g2-redeem="pin"') >= 0, 'Redeem button on PIN');
ok(app.indexOf('data-g2-redeem="print_in_public"') >= 0, 'Redeem button on PRINT');
ok(app.indexOf('games2RedeemHtml(g2st,{registered:registered})') >= 0, 'rewards shown to guests locked');
ok(app.indexOf("Register / sign in to redeem XP") >= 0, 'anonymous redeem blocked in UI');
ok(app.indexOf('Never invent a hash Sub') >= 0, 'no unstable hash Sub fallback');
ok(app.indexOf("return 'Sub…'") >= 0, 'provisional Sub… until registry loads');

ok(/ANON_SUB_FLOOR/.test(play), 'Sub floor configured');
ok(/6482/.test(play), 'Sub floor defaults to 6482');
ok(/getOrAssignSubNumber/.test(play), 'server assigns Sub once');
ok(/BOARD_ANON_SUBS/.test(play), 'Sub registry board');

ok(/function publicDisplayUser\(/.test(og), 'OG publicDisplayUser');
ok(/lookupAnonSubNumber/.test(og), 'OG looks up Sub registry');
ok(/Never leak long anon_/.test(og), 'OG never leaks anon_*');

ok(/anon_public_subs/.test(mig), 'migration anon_public_subs');
ok(/next_sub_number integer NOT NULL DEFAULT 6482/.test(mig), 'migration floor 6482');
ok(html.indexOf('.rs-game-btn.is-locked') >= 0, 'locked redeem CSS');

ok(/xp_cost: 500/.test(api) && /xp_cost: 3000/.test(api), 'PIN 500 / PRINT 3000 unchanged');
ok(/activatePin|activatePrintInPublic/.test(api), 'fulfillment helpers intact');
ok(/already_pending/.test(api) && /insufficient_xp/.test(api), 'duplicate + insufficient guards');

try {
  require('child_process').execSync('node -c api/game-xp.js', { cwd: root, stdio: 'pipe' });
  ok(true, 'node -c api/game-xp.js');
} catch (e) {
  ok(false, 'node -c api/game-xp.js');
}
try {
  require('child_process').execSync('node -c api/og.js', { cwd: root, stdio: 'pipe' });
  ok(true, 'node -c api/og.js');
} catch (e) {
  ok(false, 'node -c api/og.js');
}
try {
  require('child_process').execSync('node -c api/game-play.js', { cwd: root, stdio: 'pipe' });
  ok(true, 'node -c api/game-play.js');
} catch (e) {
  ok(false, 'node -c api/game-play.js');
}

// Unit: anonymous username detection
var isAnonChunk = api.slice(api.indexOf('function isAnonymousUsername'), api.indexOf('async function requireRegisteredXpUser'));
var fn = new Function(
  'function normUser(u){return String(u||"").replace(/^@/,"").trim().toLowerCase().slice(0,64);}\n' +
    isAnonChunk +
    '; return isAnonymousUsername;'
);
var isAnonymousUsername = fn();
assert.strictEqual(isAnonymousUsername('anon_amx2w9fwj5prmfp04'), true);
assert.strictEqual(isAnonymousUsername('guest'), true);
assert.strictEqual(isAnonymousUsername('MasterSan'), false);
assert.strictEqual(isAnonymousUsername('cool_user'), false);
ok(true, 'isAnonymousUsername unit checks');

// Unit: shortDisplayUser from app.js (isolated extract + stubs)
var start = app.indexOf('function shortDisplayUser(name){');
var end = app.indexOf('window.shortDisplayUser=shortDisplayUser;', start);
ok(start > 0 && end > start, 'shortDisplayUser extractable from app.js');
var chunk = app.slice(start, end + 'window.shortDisplayUser=shortDisplayUser;'.length);
var sandbox = {
  console: console,
  Math: Math,
  String: String,
  Number: Number,
  RegExp: RegExp,
  window: {},
  __anonSubMap: {},
  loadLocalAnonSubMap: function () { return {}; },
  ensureAnonSubNumbers: function () { return Promise.resolve({}); },
  isAnonymousAccountName: function (name) {
    name = String(name || '').replace(/^@/, '').trim().toLowerCase();
    return !name || name === 'guest' || name === 'anon' || name.indexOf('anon_') === 0 || name.indexOf('anon:') === 0 || /^anon\d*$/i.test(name);
  }
};
sandbox.window = sandbox;
var apiFn = new Function(
  'window', 'Math', 'String', 'console', '__anonSubMap', 'loadLocalAnonSubMap', 'ensureAnonSubNumbers', 'isAnonymousAccountName',
  chunk + '\n; return shortDisplayUser;'
);
var shortDisplayUser = apiFn(
  sandbox, Math, String, console, sandbox.__anonSubMap,
  sandbox.loadLocalAnonSubMap, sandbox.ensureAnonSubNumbers, sandbox.isAnonymousAccountName
);
assert.strictEqual(shortDisplayUser('UkPakiUmayr29'), 'UkPakiUmayr29');
assert.strictEqual(shortDisplayUser('Anon_6482'), 'Sub6482');
assert.strictEqual(shortDisplayUser('anon_6483'), 'Sub6483');
sandbox.__anonSubMap.amx2w9fwj5prmfp04 = 6484;
assert.strictEqual(shortDisplayUser('anon_amx2w9fwj5prmfp04'), 'Sub6484');
delete sandbox.__anonSubMap.amx2w9fwj5prmfp04;
var pending = shortDisplayUser('anon_zzzzzzzzzzzzzzzz');
ok(pending === 'Sub…' || /^Sub\d+$/.test(pending), 'unmapped long anon → Sub… (not anon_*): ' + pending);
ok(String(pending).indexOf('anon_') < 0, 'public label never contains anon_');
ok(true, 'shortDisplayUser unit checks');

console.log(fails ? ('\n' + fails + ' failure(s)') : '\nAll XP redeem / Sub identifier checks passed');
process.exit(fails ? 1 : 0);
