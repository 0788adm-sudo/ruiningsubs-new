/**
 * Guards for emergency @Sub3063 purge + anti-resurrection blocklist.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');

var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var purge = fs.readFileSync(path.join(root, 'scripts/purge-user-sub3063.js'), 'utf8');
var gamePlay = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
var videos = fs.readFileSync(path.join(root, 'api/videos.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261129_purge_sub3063.sql'), 'utf8');
var evidence = fs.readFileSync(
  path.join(root, 'docs/MODERATION_EVIDENCE_SUB3063_2026-11-29.json'),
  'utf8'
);

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

ok(html.indexOf('PERMANENTLY_DELETED_ANON_IDS') >= 0, 'anon id blocklist present');
ok(html.indexOf('amwywnn3ojr3t623r82:true') >= 0, 'Sub3063 anon id blocked');
ok(html.indexOf('anon_amwywnn3ojr3t623r82:true') >= 0, 'anon username blocked');
ok(html.indexOf('sub3063:true') >= 0, 'Sub3063 display handle blocked');
ok(html.indexOf('function isPermanentlyDeletedAnonId') >= 0, 'anon helper present');
ok(html.indexOf('isPermanentlyDeletedAnonId(existing)') >= 0, 'ensureAnonIdentity invalidates session');
ok(html.indexOf('isPermanentlyDeletedAnonId(pubAnon)') >= 0, 'createPost blocks suspended anon');

ok(purge.indexOf('amwywnn3ojr3t623r82') >= 0 && purge.indexOf('Sub3063') >= 0, 'purge targets Sub3063');
ok(purge.indexOf('isTargetPost') >= 0, 'ownership guard in purge');
ok(purge.indexOf('mediaStillPublic') >= 0, 'purge reports residual media');
ok(purge.indexOf('--execute') >= 0, 'purge requires execute flag');

ok(gamePlay.indexOf('PERMANENTLY_DELETED_ANON_IDS') >= 0, 'server anon blocklist');
ok(gamePlay.indexOf('isPermanentlyDeletedAnonId(fromCookie)') >= 0, 'server invalidates cookie');

ok(videos.indexOf('BLOCKED_MEDIA_KEYS') >= 0, 'media proxy blocklist');
ok(videos.indexOf('1795933734789-b2431b37-c696-4f5d-8f49-e42e85242d50.jpg') >= 0, 'sample media key blocked');
ok(videos.indexOf("error: 'media_removed'") >= 0, 'proxy returns 410 for blocked media');

ok(mig.indexOf('anon_amwywnn3ojr3t623r82') >= 0, 'migration tombstones account');
ok(mig.indexOf('4279') >= 0 && mig.indexOf('4437') >= 0, 'migration lists publication ids');

var ev = JSON.parse(evidence);
ok(ev.account && ev.account.anonymous_user_id === 'amwywnn3ojr3t623r82', 'evidence has anon id');
ok(Array.isArray(ev.publication_ids) && ev.publication_ids.length === 9, 'evidence has 9 publication ids');
ok(ev.access === 'admin_only_repo_record', 'evidence marked admin-only');

console.log('\nAll purge-sub3063 checks passed.');
