#!/usr/bin/env node
/**
 * Post Detail contact notice — only in individual post view.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
var code = html + '\n' + app;

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

assert(code.indexOf('function postDetailContactNoticeHtml') >= 0, 'reusable helper exists');
assert(code.indexOf('class="dx-contact"') >= 0, 'dx-contact markup');
assert(code.indexOf('Problems with this post? Contact us:') >= 0, 'exact English copy');
assert(code.indexOf('mailto:ruiningsubs@gmail.com') >= 0, 'mailto link');
assert(code.indexOf('https://t.me/mastersan01') >= 0, 'Telegram profile link');
assert(code.indexOf('Telegram: @mastersan01') >= 0, 'Telegram label');
assert(/acts\s*\+\s*contactNotice|acts\+contactNotice/.test(code), 'notice injected after action bar');
assert(
  /var contactNotice=postDetailContactNoticeHtml\(\s*post\.id\s*\)/.test(code),
  'called from openDetail with post id'
);

// Must NOT appear in feed/card builders that are not openDetail.
var feedBuilders = [
  'function postCardHtml',
  'function wallCardHtml',
  'normal-feed-post-actions',
  'home-strip-card'
];
feedBuilders.forEach(function (needle) {
  var idx = app.indexOf(needle);
  if (idx < 0) return;
  var slice = app.slice(idx, idx + 2500);
  assert(slice.indexOf('dx-contact') < 0 && slice.indexOf('postDetailContactNoticeHtml') < 0,
    'no contact notice near ' + needle);
});

// Only one openDetail injection (ignore any self-test / assignment noise).
var injectCalls = (code.match(/contactNotice\s*=\s*postDetailContactNoticeHtml\(/g) || []).length;
assert(injectCalls === 1, 'single openDetail injection (got ' + injectCalls + ')');

assert(html.indexOf('.dx-contact{') >= 0, 'discreet CSS present');
assert(html.indexOf('background:transparent') >= 0 || html.indexOf('.dx-contact{\n      margin:10px 0 0;padding:0;background:transparent') >= 0, 'transparent background');
assert(
  code.indexOf('Report / Request removal') >= 0 || code.indexOf('Report this post') >= 0,
  'discreet report link on post detail'
);

console.log('\nPost detail contact notice checks passed');
