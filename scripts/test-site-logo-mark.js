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

['favicon.png', 'favicon.ico', 'favicon-32x32.png', 'favicon-48x48.png', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'logo-mark.png', 'logo-mark.svg'].forEach(function (f) {
  ok(fs.existsSync(path.join(root, f)), 'asset exists: ' + f);
  ok(fs.statSync(path.join(root, f)).size > 200, 'asset non-trivial: ' + f);
});

ok(html.indexOf('logo-mark.png') >= 0, 'HTML references logo-mark.png');
ok(html.indexOf('href="/icon.svg"') >= 0, 'HTML references the pig snout SVG favicon');
ok(html.indexOf('href="/favicon.ico"') >= 0, 'HTML references favicon.ico');
ok(html.indexOf('href="/favicon-48x48.png"') >= 0, 'HTML references the 48px favicon Google prefers');
ok(html.indexOf("fill='%23AE05F8'") < 0 && html.indexOf('logo-mark.svg') < 0, 'old R favicon declarations are gone');
ok(html.indexOf('rel="canonical" href="https://www.ruinexpose.com/"') >= 0, 'homepage canonical stays on the live www host');
ok(/btn-home-logo[\s\S]*site-mark/.test(html), 'header logo includes site-mark');
ok(/age-gate[\s\S]*site-mark/.test(html) || html.indexOf('id="age-gate"') >= 0 && html.indexOf('site-mark') >= 0, 'age-gate includes mark');
ok(man.indexOf('icon-512.png') >= 0 && man.indexOf('#000000') >= 0, 'manifest uses new icon + black board theme');
ok(html.indexOf('icon-512.png') >= 0, 'og/twitter prefer icon-512');
var robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
ok(robots.indexOf('Disallow: /favicon') < 0 && robots.indexOf('Disallow: /icon.svg') < 0, 'robots.txt does not block favicon files');
ok(robots.indexOf('Allow: /favicon.ico') >= 0, 'robots.txt allows favicon.ico');

if (fails) { console.error('\n' + fails + ' failure(s)'); process.exit(1); }
console.log('\nSite logo mark checks passed');
