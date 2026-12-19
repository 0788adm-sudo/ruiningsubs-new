#!/usr/bin/env node
'use strict';
/**
 * @gerhardralf must show the public verified badge.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var src = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var BUILD = String(build.build || '');
var p0 = fs.readFileSync(path.join(root, 'app.' + BUILD + '.p0.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
  console.log('PASS ·', msg);
}

var m = src.match(/var VERIFIED_USERS = (\[[^\]]+\]);/);
assert(m, 'VERIFIED_USERS literal present');
var verified = Function('return ' + m[1])();
assert(verified.indexOf('gerhardralf') >= 0, 'gerhardralf is in VERIFIED_USERS');
assert(verified.indexOf('loserfagg') >= 0, 'loserfagg stays verified');
assert(verified.indexOf('mastersan') >= 0, 'mastersan stays verified');
assert(p0.indexOf("'gerhardralf'") >= 0, 'current p0 chunk includes gerhardralf');

function normProfileName(name) {
  return String(name || '').replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_]/g, '');
}
assert(verified.indexOf(normProfileName('@GerhardRalf')) >= 0, 'verified match is case-insensitive after normalize');

console.log('OK: gerhardralf verified');
