#!/usr/bin/env node
'use strict';
/**
 * Profile Follow, Message, and Extend all use split capsule buttons.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(html.includes('id="btn-follow"'), 'profile follow button stays');
assert(html.includes('prof-cap-follow'), 'follow uses the capsule style');
assert(html.includes('prof-cap-msg'), 'message uses the capsule style');
assert(html.includes('prof-cap-extend'), 'extend all uses the capsule style');
assert(html.includes('class="prof-cap-lab">Follow</span>'), 'follow label lives in the capsule text');
assert(html.includes('class="prof-cap-lab">Message</span>'), 'message label lives in the capsule text');
assert(html.includes('class="prof-cap-lab">Extend all</span>'), 'extend all label lives in the capsule text');
assert(!html.includes('⚡ Extend all'), 'extend all no longer uses the emoji label');
assert(html.includes('border-radius:999px'), 'profile actions use capsule corners');
assert(html.includes('.prof-cap-ico{'), 'capsule buttons keep a separate icon cap');
assert(app.includes('function setFollowButtonLabel'), 'follow label updates keep the icon');
assert(!app.includes("btn-follow').textContent='Follow'"), 'follow reset does not wipe the capsule markup');
assert(!app.includes("fb.textContent='Follow'"), 'profile open does not wipe the follow capsule');
assert(app.includes("setFollowButtonLabel('Following')"), 'following state updates the capsule label');

console.log('\nOK · profile-capsule-buttons');
