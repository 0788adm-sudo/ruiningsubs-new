#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
var fails = 0;
function ok(name, cond, detail) {
  if (cond) console.log('PASS · ' + name);
  else {
    fails++;
    console.log('FAIL · ' + name + (detail ? ' · ' + detail : ''));
  }
}

ok('banner wordmark is RuinExpose', /class="brand-mark">Ruin<span>Expose<\/span>/.test(html));
ok('header logo is RuinExpose', /id="btn-home-logo"[^>]*>[\s\S]*?Ruin<span>Expose<\/span>/.test(html));
ok('no live banner RUINING SUB$', !/class="brand-mark">RUINING<span>SUB\$<\/span>/.test(html));
ok('EXPOSURE HARD subtitle kept', /class="brand-sub">EXPOSURE[\s\S]*?HARD/.test(html));
ok('stories strip centers', /\.wall-stories\{[^}]*justify-content:\s*safe center/.test(html));
ok('home-random-strip centers', /#home-random-strip\.wall-stories,#home-random-strip\{[^}]*justify-content:\s*safe center/.test(html));
ok('desktop stories use full banner width', /#home-random-strip\.wall-stories\{[^}]*max-width:\s*none/.test(html));
ok('brand-mark uses Oswald first', /\.brand-mark\{[^}]*font-family:\s*Oswald/.test(html));

if (fails) {
  console.log('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nAll stories/wordmark checks passed');
