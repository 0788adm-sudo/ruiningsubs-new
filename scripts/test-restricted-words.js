#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var rw = require('../lib/restricted-words');

var root = path.join(__dirname, '..');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

/* —— Matching —— */
assert(rw.textContainsTerm('Beware of WANTED posts', 'wanted'), 'WANTED matches');
assert(rw.textContainsTerm('Wanted!!!', 'wanted'), 'Wanted!!! matches');
assert(rw.textContainsTerm('#wanted', 'wanted'), '#wanted matches');
assert(rw.textContainsTerm('wanted and reshare', 'wanted'), 'wanted in sentence');
assert(rw.textContainsTerm('wanted and reshare', 'reshare'), 'reshare in sentence');
assert(rw.textContainsTerm('RESHARE', 'reshare'), 'RESHARE matches');
assert(rw.textContainsTerm('Re-share this', 'reshare'), 'Re-share matches');
assert(rw.textContainsTerm('please re share now', 'reshare'), 're share matches');
assert(rw.textContainsTerm('#reshare', 'reshare'), '#reshare matches');
assert(!rw.textContainsTerm('unwanted attention', 'wanted'), 'unwanted does not match wanted');
assert(!rw.textContainsTerm('reshared yesterday', 'reshare'), 'reshared does not match reshare');
assert(!rw.textContainsTerm('share only', 'reshare'), 'share alone does not match reshare');

var fieldsHit = {
  title: 'Hello',
  description: 'This is #Wanted content',
  tags: ['exposed', 'fun']
};
assert(!!rw.findRestrictedMatch(fieldsHit, rw.DEFAULT_TERMS), 'finds wanted in description/hashtag');

var fieldsMiss = { title: 'Photo', description: 'normal post', tags: ['exposed'] };
assert(!rw.findRestrictedMatch(fieldsMiss, rw.DEFAULT_TERMS), 'clean post not blocked');

/* —— Auth gate —— */
var anonBlock = rw.evaluatePublish(
  { title: 'WANTED', description: 'x' },
  rw.DEFAULT_TERMS,
  { authUser: null, username: 'anon_abc' }
);
assert(anonBlock.ok === false && anonBlock.blocked === true, 'anonymous blocked');
assert(anonBlock.message === rw.USER_MESSAGE, 'user-facing message exact');

var regAllow = rw.evaluatePublish(
  { title: 'WANTED reshare', description: 'allowed for registered' },
  rw.DEFAULT_TERMS,
  { authUser: { id: 'uuid-1', username: 'alice' }, username: 'alice' }
);
assert(regAllow.ok === true && regAllow.blocked === false, 'registered user bypasses filter');

var spoof = rw.evaluatePublish(
  { title: 'wanted' },
  rw.DEFAULT_TERMS,
  { authUser: null, username: 'alice' } // client-claimed registered name without JWT
);
assert(spoof.blocked === true, 'username spoof without JWT still filtered');

/* —— Wiring —— */
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/restricted-words.js'), 'utf8');

assert(api.indexOf('verifySupabaseBearer') >= 0, 'API verifies Supabase bearer');
assert(api.indexOf('evaluatePublish') >= 0 || api.indexOf('rw.evaluatePublish') >= 0, 'API uses shared evaluatePublish');
assert(api.indexOf('admin_upsert') >= 0 && api.indexOf('admin_blocks') >= 0, 'admin term + blocks actions');
assert(app.indexOf('assertRestrictedWordsAllowed') >= 0, 'client publish gate helper');
assert(app.indexOf('/api/restricted-words') >= 0, 'client calls restricted-words API');
assert(app.indexOf(rw.USER_MESSAGE) >= 0, 'client shows exact user message');
assert(/async function createCfPost[\s\S]{0,400}assertRestrictedWordsAllowed/.test(app), 'createCfPost gated');
assert(/async function createPost[\s\S]{0,1200}assertRestrictedWordsAllowed/.test(app), 'createPost gated early');
assert(html.indexOf('data-asec="restricted"') >= 0, 'admin Words tab present');
assert(html.indexOf('admin-rw-terms') >= 0 && html.indexOf('admin-rw-blocks') >= 0, 'admin terms + blocks UI');
assert(app.indexOf('renderAdminRestrictedWords') >= 0, 'admin render wired');

console.log('\nRestricted words tests passed.\n');
