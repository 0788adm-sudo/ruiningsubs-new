/**
 * Anonymous public display names: anon_* → SubN (stable), normal usernames untouched.
 * shortDisplayUser lives in app.js (chunked bundle), not index.html.
 */
var fs = require('fs');
var path = require('path');
var assert = require('assert');

var app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

assert(app.indexOf('function shortDisplayUser') >= 0, 'shortDisplayUser exists');
assert(/Registered \/ normal usernames are returned unchanged/.test(app), 'documents normal usernames preserved');
assert(app.indexOf('ensure_anon_subs') >= 0, 'client can ensure consecutive Sub numbers');
assert(app.indexOf('list_anon_subs') >= 0, 'client loads Sub registry');
assert(app.indexOf('rs_anon_sub_map') >= 0, 'local permanent Sub cache');
assert(app.indexOf('Never invent a hash Sub') >= 0 || app.indexOf("return 'Sub…'") >= 0, 'stable Sub fallback (no random hash)');

var game = fs.readFileSync(path.join(__dirname, '..', 'api', 'game-play.js'), 'utf8');
assert(game.indexOf('BOARD_ANON_SUBS') >= 0, 'server Sub board');
assert(game.indexOf('getOrAssignSubNumber') >= 0, 'server assigns Sub numbers');
assert(game.indexOf("display_name: 'Sub'") >= 0 || game.indexOf("display_name: 'Sub' +") >= 0, 'server returns Sub display_name');
assert(game.indexOf('ANON_SUB_FLOOR') >= 0, 'Sub floor for new assignments');

var start = app.indexOf('function shortDisplayUser(name){');
var end = app.indexOf('window.shortDisplayUser=shortDisplayUser;', start);
assert(start > 0 && end > start, 'extract bounds for shortDisplayUser');
var chunk = app.slice(start, end + 'window.shortDisplayUser=shortDisplayUser;'.length);

var __anonSubMap = {};
var sandbox = {
  console: console,
  Math: Math,
  String: String,
  Number: Number,
  RegExp: RegExp,
  window: {},
  __anonSubMap: __anonSubMap,
  loadLocalAnonSubMap: function () { return __anonSubMap; },
  ensureAnonSubNumbers: function () { return Promise.resolve(__anonSubMap); },
  isAnonymousAccountName: function (name) {
    name = String(name || '').replace(/^@/, '').trim().toLowerCase();
    return !name || name === 'guest' || name === 'anon' || name.indexOf('anon_') === 0 || name.indexOf('anon:') === 0 || /^anon\d*$/i.test(name) || /^anon_\d+$/i.test(name);
  }
};
sandbox.window = sandbox;
var fn = new Function(
  'window', 'Math', 'String', 'console', '__anonSubMap', 'loadLocalAnonSubMap', 'ensureAnonSubNumbers', 'isAnonymousAccountName',
  chunk + '\n; return shortDisplayUser;'
);
var shortDisplayUser = fn(
  sandbox, Math, String, console, __anonSubMap,
  sandbox.loadLocalAnonSubMap, sandbox.ensureAnonSubNumbers, sandbox.isAnonymousAccountName
);
var isAnonymousAccountName = sandbox.isAnonymousAccountName;

assert.strictEqual(isAnonymousAccountName('anon_amwk2a8nj29r3kaxny6'), true, 'anon_id is anonymous');
assert.strictEqual(isAnonymousAccountName('UkPakiUmayr29'), false, 'normal username not anonymous');
assert.strictEqual(isAnonymousAccountName('Anon_1234'), true, 'legacy Anon_ is anonymous');

assert.strictEqual(shortDisplayUser('UkPakiUmayr29'), 'UkPakiUmayr29', 'normal username unchanged');
assert.strictEqual(shortDisplayUser('@CoolUser'), 'CoolUser', 'strips @ but keeps normal name');
assert.strictEqual(shortDisplayUser('Anon_1234'), 'Sub1234', 'legacy Anon_#### → Sub####');
assert.strictEqual(shortDisplayUser('anon_1234'), 'Sub1234', 'anon_digits → Sub####');
assert.strictEqual(shortDisplayUser('guest'), 'Sub0', 'guest → Sub0');
assert.strictEqual(shortDisplayUser(''), 'Sub0', 'empty → Sub0');

__anonSubMap.amwk2a8nj29r3kaxny6 = 6482;
var a = shortDisplayUser('anon_amwk2a8nj29r3kaxny6');
var b = shortDisplayUser('anon_amwk2a8nj29r3kaxny6');
assert.strictEqual(a, 'Sub6482', 'mapped anon_id → Sub6482');
assert.strictEqual(a, b, 'Sub assignment permanent for same anon id');

__anonSubMap.zzzzzzzzzzzzzzzz = 6483;
var other = shortDisplayUser('anon_zzzzzzzzzzzzzzzz');
assert.strictEqual(other, 'Sub6483', 'other mapped anon → Sub6483');
assert.notStrictEqual(a, other, 'different anon ids get different Sub numbers');

delete __anonSubMap.unmappedaaaaaaaa;
var pending = shortDisplayUser('anon_unmappedaaaaaaaa');
assert.strictEqual(pending, 'Sub…', 'unmapped anon shows Sub… until registry loads');
assert.strictEqual(String(pending).indexOf('anon_'), -1, 'never show anon_ publicly');

assert.strictEqual(shortDisplayUser('MasterSan'), 'MasterSan', 'registered-looking name unchanged');
assert.strictEqual(shortDisplayUser('some_normal_user'), 'some_normal_user', 'underscore normal name unchanged');

// Comment cards must use the same public alias (never leak anon_* in the thread).\nassert(/function commentCardHtml[\s\S]{0,900}shortDisplayUser/.test(app), 'commentCardHtml uses shortDisplayUser');
assert(String(shortDisplayUser('anon_amwjjt1d3v72z1896gxon363f')).indexOf('anon_') === -1, 'comment-length anon id never shown raw');

console.log('\nAnon Sub display checks passed');
