#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

var script = fs.readFileSync(path.join(root, 'scripts/purge-post-4432.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261129_purge_post_4432.sql'), 'utf8');
var del = fs.readFileSync(path.join(root, 'api/delete-post.js'), 'utf8');

assert(script.indexOf("POST_ID = '4432'") >= 0, 'purge script targets 4432');
assert(script.indexOf('--execute') >= 0, 'purge script has execute mode');
assert(script.indexOf('SHELL_IDS') >= 0, 'purge script lists emptied shells');
assert(mig.indexOf('43188') >= 0 && mig.indexOf('43292') >= 0, 'migration deletes shell ids');
assert(mig.indexOf('post_id = 4432') >= 0, 'migration deletes by post_id');
assert(del.indexOf('purgePostResidualRows') >= 0, 'delete-post residual helper present');

console.log('OK · purge-post-4432');
