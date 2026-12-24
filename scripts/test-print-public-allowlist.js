#!/usr/bin/env node
'use strict';
/**
 * Verifies /api/videos?print_public=1 returns exactly the curated MasterSan jobs.
 */
var assert = require('assert');
var handler = require('../api/videos.js');

var EXPECTED = [549704, 402611, 169199, 3235, 37602, 4685, 4416, 59996];
var EXPECTED_TITLES = [
  /publicly exposed in front of women/i,
  /no hiding it/i,
  /available for public use/i,
  /Compilation of the biggest/i,
  /got out of your hands/i,
  /destroying the dignity/i,
  /no turning back/i,
  /Once you.?re exposed/i
];

function mockRes() {
  var r = { statusCode: 0, headers: {}, body: '' };
  r.setHeader = function (k, v) { r.headers[k] = v; };
  r.end = function (b) { r.body = b || ''; };
  return r;
}

async function call(url) {
  var res = mockRes();
  await handler({ method: 'GET', url: url, query: {}, headers: {} }, res);
  var json = {};
  try { json = JSON.parse(res.body || '{}'); } catch (e) {}
  return { status: res.statusCode, json: json };
}

(async function () {
  var filtered = await call('/api/videos?print_public=1');
  assert.strictEqual(filtered.status, 200, 'print_public status');
  assert.strictEqual(filtered.json.source, 'print-public-allowlist');
  assert.ok(Array.isArray(filtered.json.posts), 'posts array');
  assert.strictEqual(filtered.json.posts.length, EXPECTED.length, 'exactly ' + EXPECTED.length + ' posts');
  assert.strictEqual(filtered.json.count, EXPECTED.length);

  var ids = filtered.json.posts.map(function (p) { return Number(p.id); });
  assert.deepStrictEqual(ids, EXPECTED, 'curated id order');

  filtered.json.posts.forEach(function (p, i) {
    assert.ok(/mastersan/i.test(String(p.username || '')), 'owner mastersan #' + i);
    assert.ok(EXPECTED_TITLES[i].test(String(p.title || '')), 'title match #' + i + ' got ' + p.title);
    assert.ok(p.media_url || p.image_url, 'has media #' + i);
    assert.ok(Number(p.views) >= 0, 'views present #' + i);
  });

  var scoped = await call('/api/videos?scope=print_public');
  assert.strictEqual(scoped.status, 200);
  assert.strictEqual(scoped.json.posts.length, EXPECTED.length);

  var full = await call('/api/videos');
  assert.strictEqual(full.status, 200);
  assert.ok((full.json.posts || []).length > EXPECTED.length, 'full catalog unchanged and larger');
  assert.notStrictEqual(full.json.source, 'print-public-allowlist');

  console.log('PASS · print public allowlist returns exactly', ids.join(','));
})().catch(function (e) {
  console.error('FAIL ·', e && e.stack || e);
  process.exit(1);
});
