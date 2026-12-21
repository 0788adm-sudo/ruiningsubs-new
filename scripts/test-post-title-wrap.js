#!/usr/bin/env node
'use strict';
/**
 * Publish title must wrap downward so the full task or typed title stays readable.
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

assert(html.includes('<textarea id="new-title"'), 'publish title is a wrapping textarea');
assert(!html.includes('<input type="text" id="new-title"'), 'publish title is no longer a single-line input');
assert(html.includes('id="new-title" rows="2" maxlength="90"'), 'title keeps the 90 character limit');
assert(html.includes('#post-title-group #new-title{'), 'title box has wrap styles');
assert(html.includes('white-space:pre-wrap'), 'title text wraps inside the box');
assert(html.includes('min-height:76px'), 'title box starts tall enough for two lines');
assert(app.includes('function fitPostTitleBox'), 'title box grows with the text');
assert(app.includes('function bindPostTitleBox'), 'title box listens while typing');
assert(app.includes("if(name==='post')"), 'opening the publish panel refits the title');
assert(app.includes('fitPostTitleBox()'), 'prefill and publish paths refit the title');

console.log('\nOK · post-title-wrap');
