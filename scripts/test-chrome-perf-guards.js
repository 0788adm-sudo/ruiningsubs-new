#!/usr/bin/env node
'use strict';
/**
 * Static guards for Chrome performance + Extend first-click fixes.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var buildId = 'unknown';
try { buildId = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8')).build; } catch (e) {}
var appPath = path.join(root, 'app.' + buildId + '.js');
if (!fs.existsSync(appPath)) appPath = path.join(root, 'app.js');
var app = fs.readFileSync(appPath, 'utf8');
var code = html + '\n' + app;

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(html.includes('content-visibility:auto'), 'feed cards use content-visibility');
assert(html.includes('contain-intrinsic-size'), 'intrinsic size for content-visibility');
assert(code.includes('__suppressModalClose'), 'Chrome modal ghost-click suppress');
assert(code.includes('fireExtendFromEl'), 'shared Extend fire helper');
assert(code.includes('is-arming'), 'Extend press visual feedback');
assert(code.includes("document.addEventListener('pointerdown',function(e){") && /addEventListener\('pointerdown',function\(e\)\{[\s\S]*?\},\{passive:true,capture:true\}\)/.test(code), 'fast-tap pointerdown stays passive for Chrome scroll');
assert(code.includes("if(v.textContent!==txt) v.textContent=txt"), 'updateTimers skips unchanged text');
assert(code.includes('requestAnimationFrame(function()') && code.includes('stopAllMedia'), 'nav defers media stop');
assert(code.includes('Action buttons first') || code.includes('never lose Extend'), 'Extend before movement gate');
assert(!/el\.closest\('\.modal-bg[\s\S]{0,80}\.gt-keep/.test(code.split('Action buttons first')[1] || ''), 'gt-keep not excluded before Extend handler');
assert(/\.bottom-nav\{[^}]*z-index:5000/.test(html), 'bottom nav stacks above Explore map hit layer');
assert(/\.explore-map-preview-hit\{[^}]*z-index:2/.test(html), 'map preview hit layer stays local');

console.log('\nChrome perf / Extend guards passed');
