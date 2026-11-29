#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');

var scripts = [];
var re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
var m;
while ((m = re.exec(html))) scripts.push(m[1]);

try {
  // eslint-disable-next-line no-new-func
  new Function(app);
  console.log('PASS · app.js bundle parses');
} catch (e) {
  console.error('FAIL · app.js SyntaxError:', e.message);
  process.exit(1);
}

scripts.forEach(function (body, i) {
  if (!body || body.length < 20) return;
  if (/^\s*\{/.test(body) && body.indexOf('"@context"') >= 0) return; // JSON-LD
  try {
    // eslint-disable-next-line no-new-func
    new Function(body);
  } catch (e) {
    console.error('FAIL · inline script #' + i + ' SyntaxError:', e.message);
    process.exit(1);
  }
});
console.log('PASS · inline scripts parse (' + scripts.length + ')');

if (/\btoast\(\s*'[^']*;/.test(html + app)) {
  console.error('FAIL · toast(...; missing closing paren');
  process.exit(1);
}
console.log('PASS · no toast(\'...\'; pattern');
console.log('\nJS syntax checks passed');
