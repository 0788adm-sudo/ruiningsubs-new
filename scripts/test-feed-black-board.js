#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var man = fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8');
var fails = 0;
function ok(name, cond) {
  if (cond) console.log('PASS · ' + name);
  else {
    fails++;
    console.log('FAIL · ' + name);
  }
}

ok('black theme color', /name="theme-color" content="#000000"/.test(html));
ok('manifest theme is black', man.indexOf('"theme_color": "#000000"') >= 0);
ok('board stylesheet present', html.indexOf('id="rs-board-black"') >= 0);
ok('wordmark kept', /class="brand-mark">Ruin<span>Expose<\/span>/.test(html));
ok('EXPOSURE HARD kept', /class="brand-sub">EXPOSURE[\s\S]*?HARD/.test(html));
ok('coin bar is black', /id="fc-ad"[^>]*background:#000/.test(html));
ok('coin bar is not yellow', html.indexOf('background:#ffe600') < 0);
ok('banner is flat black', /\.banner\{background:#000;border:1px solid #222/.test(html));
ok('stories ring is flat orange', /\.ws-ring\{[\s\S]*?background:#ff6a00/.test(html));
ok('go public has no glow', /#btn-go-public\{[\s\S]*?box-shadow:none!important/.test(html));
ok('feed switch active is flat orange', /\.feed-float-switch button\.active\{[^}]*background:#ff6a00/.test(html));
ok('center nav is orange', /\.nav-center\{\s*background:#ff6a00!important/.test(html));
ok('print chip is flat', /id="rs-board-black"[\s\S]*#btn-banner-print[\s\S]*box-shadow:none/.test(html));
ok('placeholder avatars are flat', /\.av\{[^}]*background:#1a1a1a/.test(html));

if (fails) {
  console.log('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nBlack board feed checks passed');
