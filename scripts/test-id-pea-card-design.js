#!/usr/bin/env node
'use strict';
/**
 * ID / PEA card redesign guards:
 * share-first 3:4 canvases, collage thumbs, allowed fields only,
 * ruinexpose.com branding, and PEA photo-first hierarchy.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var chunks = JSON.parse(fs.readFileSync(path.join(root, '_app_chunks.json'), 'utf8'));

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

assert(chunks.build === build.build, 'chunk manifest matches build.json');
assert(html.indexOf('id="id-extra"') < 0, 'ID generator has no collage photo input');
assert(html.indexOf('id="id-face"') >= 0 && html.indexOf('id="id-body"') >= 0, 'face and body inputs remain');
assert(html.indexOf('id="id-social"') >= 0 && html.indexOf('id="id-loc"') >= 0, 'public handle and city inputs remain');
assert(/#id-canvas\{[\s\S]*border:2px solid #ff6a00/.test(html), 'preview canvas uses orange share border');

var idStart = app.indexOf('function renderIdCardLayout');
var peaStart = app.indexOf('function renderPeaCard');
var dlStart = app.indexOf('function downloadIdCard');
assert(idStart > 0 && peaStart > idStart && dlStart > peaStart, 'ID and PEA renderers present');
var idFn = app.slice(idStart, peaStart);
var peaFn = app.slice(peaStart, dlStart);

assert(idFn.indexOf('c.width=1200;c.height=756') >= 0, 'ID canvas is landscape card size 1200x756');
assert(idFn.indexOf('c.height=1440') < 0, 'ID canvas is not 3:4');
assert(peaFn.indexOf('c.width=1080;c.height=1440') >= 0, 'PEA canvas is 3:4 1080x1440');
assert(idFn.indexOf('IDENTIFICATION CARD') >= 0, 'ID header title present');
assert(idFn.indexOf('FILED PUBLIC  ·  CANNOT BE ERASED FOR FREE') >= 0, 'FILED PUBLIC banner present');
assert(idFn.indexOf('EXPOSED ON') >= 0 && idFn.indexOf('Ruin') >= 0, 'ID footer says EXPOSED ON RuinExpose');
assert(idFn.indexOf('ruinexpose.com') >= 0, 'ID card prints ruinexpose.com');
assert(idFn.indexOf('PUBLIC HANDLE') >= 0 && idFn.indexOf("'CITY'") >= 0 && idFn.indexOf('CONSENT') >= 0, 'ID keeps handle, city, consent');
assert(idFn.indexOf('WEIGHT') < 0 && idFn.indexOf('HEIGHT') < 0 && idFn.indexOf('DATE OF BIRTH') < 0, 'ID does not print disallowed fields');
assert(idFn.indexOf("drawCoverPhoto(ctx,main&&main.img,36,210,336,392") >= 0, 'ID draws a large face photo');
assert(idFn.indexOf("drawCoverPhoto(ctx,bodyShot&&bodyShot.img,384,210,332,392") >= 0, 'ID draws a large body photo');
assert(idFn.indexOf('thumbs.length<4') < 0 && idFn.indexOf('photos.slice(0,6)') < 0, 'ID card does not draw a collage grid');
assert(idFn.indexOf('drawThickOrangeFrame') >= 0, 'ID uses thick orange frame');
assert(idFn.indexOf('drawRuiningSubsLogo') >= 0, 'ID draws Ruining Subs logo');

assert(peaFn.indexOf('PUBLIC EXPOSURE AGREEMENT') >= 0, 'PEA header title present');
assert(peaFn.indexOf('phH=880') >= 0, 'PEA photos dominate the 3:4 card');
assert(peaFn.indexOf('ruinexpose.com') >= 0, 'PEA footer prints ruinexpose.com');
assert(peaFn.indexOf('EXPOSED ON RuinExpose') >= 0, 'PEA footer names RuinExpose');
assert(peaFn.indexOf('drawRuiningSubsLogo') >= 0, 'PEA footer draws Ruining Subs logo');
assert(peaFn.indexOf('Adult · self-published') >= 0, 'PEA consent stays a small secondary line');
assert(html.indexOf('Collage photos') < 0, 'collage upload copy removed from generator');
assert(app.indexOf("panel.classList.add('pea-mode')") >= 0, 'openIdCard toggles PEA preview mode');

var builtApp = path.join(root, 'app.' + build.build + '.js');
if (fs.existsSync(builtApp)) {
  var built = fs.readFileSync(builtApp, 'utf8');
  assert(built.indexOf('FILED PUBLIC  ·  CANNOT BE ERASED FOR FREE') >= 0, 'versioned bundle includes redesigned ID card');
  assert(built.indexOf('c.width=1200;c.height=756') >= 0, 'versioned bundle uses landscape ID card size');
  assert(built.indexOf('c.width=1080;c.height=1440') >= 0, 'versioned bundle keeps PEA 3:4');
}

console.log('OK · ID / PEA card design guards');
