#!/usr/bin/env node
/**
 * Split app.js into sequential chunks with yields between loads.
 * Cuts only at top-level `function` / `async function` / `var ` boundaries.
 */
'use strict';
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var buildPath = path.join(root, 'build.json');
var build = JSON.parse(fs.readFileSync(buildPath, 'utf8'));
var BUILD = String(process.argv[2] || build.build || 'dev');
var TARGET = Number(process.argv[3] || 280000);
var appPath = path.join(root, 'app.js');
var src = fs.readFileSync(appPath, 'utf8');

// Normalize header for versioned build.
src = src.replace(
  /^\/\* Ruinexpose app bundle[\s\S]*?\*\/\nwindow\.__RS_APP_BUILD=window\.__RS_APP_BUILD\|\|'[^']*';\n/,
  '/* Ruinexpose app bundle build ' + BUILD + ' — fallback monolithic */\nwindow.__RS_APP_BUILD=window.__RS_APP_BUILD||\'' + BUILD + '\';\n'
);
fs.writeFileSync(appPath, src);

var body = src;
var cuts = [0];
// Indent-tolerant: app source uses 4-space indented top-level declarations.
var re =
  /\n(?=[ \t]{0,4}(?:async\s+)?function\s+[A-Za-z_$]|[ \t]{0,4}var\s+[A-Za-z_$]|[ \t]{0,4}window\.[A-Za-z_$][\w$]*\s*=)/g;
var m;
while ((m = re.exec(body))) {
  if (m.index > 0) cuts.push(m.index + 1);
}
cuts.push(body.length);

var parts = [];
var acc = '';
for (var i = 1; i < cuts.length; i++) {
  var slice = body.slice(cuts[i - 1], cuts[i]);
  if (acc.length && acc.length + slice.length > TARGET) {
    parts.push(acc);
    acc = slice;
  } else {
    acc += slice;
  }
}
if (acc) parts.push(acc);
if (parts.length < 2) {
  console.error('Failed to split into multiple chunks');
  process.exit(1);
}

var names = [];
parts.forEach(function (part, idx) {
  var name = 'app.' + BUILD + '.p' + idx + '.js';
  names.push(name);
  var header = '/* Ruinexpose app chunk ' + (idx + 1) + '/' + parts.length + ' build ' + BUILD + ' */\n';
  var footer = '';
  if (idx === parts.length - 1) {
    footer =
      '\n/* —— chunk complete: mark app ready and start if light entry already happened —— */\n' +
      'try{\n' +
      '  window.__rsAppChunksReady=1;\n' +
      "  window.__RS_APP_BUILD=window.__RS_APP_BUILD||'" + BUILD + "';\n" +
      "  if(window.__rsLightEntered || window.__rsEarlyEntered || (function(){try{return localStorage.getItem('rs_age_ok')==='1'}catch(e){return false}})()){\n" +
      '    setTimeout(function(){ try{ if(typeof window.__rsStartApp===\'function\') window.__rsStartApp(); }catch(e){} }, 0);\n' +
      '  }\n' +
      "  try{window.__rsTrace && window.__rsTrace('app-chunks-ready', " + parts.length + ')}catch(e){}\n' +
      '}catch(e){}\n';
  }
  // Strip prior chunk-complete footer if re-splitting from an already-footer'd mono.
  var clean = part.replace(/\n\/\* —— chunk complete:[\s\S]*$/, '');
  fs.writeFileSync(path.join(root, name), header + clean + footer);
  console.log('wrote', name, clean.length);
});

var monoName = 'app.' + BUILD + '.js';
fs.writeFileSync(path.join(root, monoName), src);
fs.writeFileSync(
  path.join(root, '_app_chunks.json'),
  JSON.stringify({ build: BUILD, chunks: names }, null, 2) + '\n'
);

build.build = BUILD;
build.app = build.app || 'ruinexpose';
fs.writeFileSync(buildPath, JSON.stringify(build, null, 2) + '\n');

// Patch index.html chunk list + build meta.
var htmlPath = path.join(root, 'index.html');
var html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(/content="20\d{10}"/g, 'content="' + BUILD + '"');
html = html.replace(/window\.__RS_APP_BUILD='20\d{10}'/g, "window.__RS_APP_BUILD='" + BUILD + "'");
html = html.replace(/var BUILD='20\d{10}'/, "var BUILD='" + BUILD + "'");
var chunkArr = ['"/dice-modes.js"'].concat(names.map(function (n) { return '"/' + n + '"'; })).join(', ');
html = html.replace(/var CHUNKS=\[[^\]]+\]/, 'var CHUNKS=[' + chunkArr + ']');
fs.writeFileSync(htmlPath, html);

console.log('OK · build', BUILD, '· chunks', names.length);
