#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var fails = 0;
function ok(cond, msg) {
  if (!cond) { fails++; console.error('FAIL ·', msg); }
  else console.log('OK ·', msg);
}

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var man = fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8');

['favicon.png', 'favicon.ico', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'logo-mark.png', 'logo-mark.svg'].forEach(function (f) {
  ok(fs.existsSync(path.join(root, f)), 'asset exists: ' + f);
  ok(fs.statSync(path.join(root, f)).size > 200, 'asset non-trivial: ' + f);
});

ok(html.indexOf('logo-mark.png') >= 0, 'HTML references logo-mark.png');
ok(html.indexOf('logo-mark.svg') >= 0 || html.indexOf('AE05F8') >= 0, 'SVG/purple mark wired');
ok(/btn-home-logo[\s\S]*site-mark/.test(html), 'header logo includes site-mark');
ok(/age-gate[\s\S]*site-mark/.test(html) || html.indexOf('id="age-gate"') >= 0 && html.indexOf('site-mark') >= 0, 'age-gate includes mark');
ok(man.indexOf('icon-512.png') >= 0 && man.indexOf('AE05F8') >= 0, 'manifest uses new icon + purple theme');
ok(html.indexOf('icon-512.png') >= 0, 'og/twitter prefer icon-512');

if (fails) { console.error('\n' + fails + ' failure(s)'); process.exit(1); }
console.log('\nSite logo mark checks passed');
