#!/usr/bin/env node
/**
 * Share / SEO meta must use the same public Sub alias as the post page.
 * Never put anon_* into share text or client OG titles. Registered names untouched.
 */
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var vm = require('vm');

var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var og = fs.readFileSync(path.join(root, 'api/og.js'), 'utf8');

function ok(cond, msg) {
  if (!cond) throw new Error('FAIL · ' + msg);
  console.log('OK · ' + msg);
}

ok(app.indexOf('function shareHookFor(post)') >= 0, 'shareHookFor exists');
ok(/shortDisplayUser\(rawWho\)/.test(app), 'shareHookFor uses shortDisplayUser');
ok(app.indexOf('ensureAnonSubNumbers([anonRest])') >= 0, 'sharePost awaits ensureAnonSubNumbers');
ok(/applyPostSeoMeta[\s\S]{0,400}shortDisplayUser/.test(app), 'applyPostSeoMeta uses shortDisplayUser');

// Extract shortDisplayUser + shareHookFor with stubs
var start = app.indexOf('function shortDisplayUser(name){');
var end = app.indexOf('window.shortDisplayUser=shortDisplayUser;', start);
ok(start > 0 && end > start, 'shortDisplayUser extractable');
var sdu = app.slice(start, end + 'window.shortDisplayUser=shortDisplayUser;'.length);

var hStart = app.indexOf('function shareHookFor(post){');
var hEnd = app.indexOf('async function sharePost(id){', hStart);
ok(hStart > 0 && hEnd > hStart, 'shareHookFor extractable');
var hookFn = app.slice(hStart, hEnd);

var sandbox = {
  window: {},
  __anonSubMap: { amxaizao7l2k016r4: 7071, amx3bev4rit46iae0: 7054, amxacyggs9tqbo6tc: 6995 },
  loadLocalAnonSubMap: function () {},
  ensureAnonSubNumbers: function () {
    return Promise.resolve();
  },
  isAnonymousAccountName: function (name) {
    name = String(name || '')
      .replace(/^@/, '')
      .trim()
      .toLowerCase();
    return (
      !name ||
      name === 'guest' ||
      name === 'anon' ||
      name.indexOf('anon_') === 0 ||
      name.indexOf('anon:') === 0 ||
      /^anon\d*$/i.test(name) ||
      /^anon_\d+$/i.test(name)
    );
  },
  console: console
};
vm.createContext(sandbox);
vm.runInContext(
  sdu +
    '\n' +
    hookFn +
    '\nthis.shortDisplayUser=shortDisplayUser;this.shareHookFor=shareHookFor;',
  sandbox
);

var shortDisplayUser = sandbox.shortDisplayUser;
var shareHookFor = sandbox.shareHookFor;

assert.strictEqual(shortDisplayUser('MasterSan'), 'MasterSan', 'registered unchanged');
assert.strictEqual(shortDisplayUser('anon_amxaizao7l2k016r4'), 'Sub7071', 'mapped anon → Sub7071');

var samples = [
  { id: '59029', user: 'anon_amxaizao7l2k016r4', expect: 'Sub7071' },
  { id: '58963', user: 'anon_amx3bev4rit46iae0', expect: 'Sub7054' },
  { id: '56808', user: 'anon_amxacyggs9tqbo6tc', expect: 'Sub6995' },
  { id: '1', user: 'MasterSan', expect: 'MasterSan' }
];

samples.forEach(function (s) {
  var pageAlias = shortDisplayUser(s.user);
  var hook = shareHookFor({ id: s.id, user: s.user, title: 'Photo', tags: [] });
  assert.strictEqual(pageAlias, s.expect, 'page alias ' + s.id);
  assert.strictEqual(hook.indexOf('anon_'), -1, 'share hook has no anon_ for ' + s.id);
  assert.ok(hook.indexOf('@' + s.expect) >= 0, 'share hook uses @' + s.expect + ' for ' + s.id + ' → ' + hook.slice(0, 80));
  console.log('OK · post', s.id, 'page=@' + pageAlias, 'share matches');
});

// OG: registered username with leftover anon_id tag must stay registered
ok(/if \(!isAnonPublicName\(raw\)\) return raw;/.test(og), 'OG keeps registered usernames');
ok(!/if \(!isAnonPublicName\(raw\) && !anonIdFromNameOrTags/.test(og), 'OG no longer remaps registered via anon_id tags');

console.log('\nAll share anon-alias checks passed');
