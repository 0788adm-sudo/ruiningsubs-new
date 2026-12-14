#!/usr/bin/env node
/**
 * Smoke checks for Public IA Generador — templates catalog, green slots, watermark text.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var root = path.join(__dirname, '..');
var tplPath = path.join(root, 'assets/public-ia/templates.json');
var catalog = JSON.parse(fs.readFileSync(tplPath, 'utf8'));

assert.equal(catalog.watermark.text, 'www.ruinexpose.com');
assert.equal(String(catalog.watermark.color).toUpperCase(), '#FF7A00');
assert.ok(Array.isArray(catalog.templates) && catalog.templates.length >= 6, 'need launch templates');

catalog.templates.forEach(function (t) {
  assert.ok(t.id && t.name && t.image, 'template meta ' + (t && t.id));
  assert.ok(t.slot && t.slot.w > 0 && t.slot.h > 0, 'slot ' + t.id);
  assert.equal(t.aspect, '3:4');
  assert.equal(t.active, true);
  var imgPath = path.join(root, String(t.image).replace(/^\//, ''));
  assert.ok(fs.existsSync(imgPath), 'missing image ' + t.image);
});

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
[
  'function openPublicIaGenerador',
  'function wirePublicIa',
  'function piaCompose',
  'function piaApplyWatermark',
  'function piaOpenPublishComposer',
  'PUBLIC_IA_WATERMARK',
  "data-open-public-ia",
  "'public_ia'",
  'www.ruinexpose.com',
  'Feed → Extend'
].forEach(function (needle) {
  assert.ok(app.indexOf(needle) >= 0, 'app.js missing ' + needle);
});

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
[
  'panel-public-ia',
  'btn-explore-public-ia',
  'btn-pia-generate',
  'consent-public-ia',
  'Public IA Generador'
].forEach(function (needle) {
  assert.ok(html.indexOf(needle) >= 0, 'index.html missing ' + needle);
});

var mig = fs.readFileSync(path.join(root, 'migrations/20261214_public_ia_generador.sql'), 'utf8');
assert.ok(mig.indexOf('public_ia_templates') >= 0);
assert.ok(mig.indexOf('public_ia_generations') >= 0);

var vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
assert.ok(vercel.indexOf('/public-ia') >= 0);

console.log('OK · public ia generador smoke · templates', catalog.templates.length);
