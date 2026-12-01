#!/usr/bin/env node
'use strict';
/**
 * ID / PEA load-all: paged Supabase tag fetch must replace hard .limit(40) caps
 * so archives and Wall ID/PEA show every available record without dupes.
 */
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var root = path.join(__dirname, '..');
var appPath = path.join(root, 'app.js');
var app = fs.readFileSync(appPath, 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('async function fetchSbPostsByTagsPaged'), 'fetchSbPostsByTagsPaged defined');
assert(app.includes('function ensureIdPeaWallCorpus'), 'ensureIdPeaWallCorpus defined');
assert(app.includes('window.fetchSbPostsByTagsPaged=fetchSbPostsByTagsPaged'), 'paged helper exported');
assert(app.includes('window.ensureIdPeaWallCorpus=ensureIdPeaWallCorpus'), 'corpus helper exported');

// loadIdArchive must page tags, not stop at 40
var archIdx = app.indexOf('async function loadIdArchive');
assert(archIdx > 0, 'loadIdArchive present');
var archEnd = app.indexOf('function openIdCard', archIdx);
var archSlice = app.slice(archIdx, archEnd > archIdx ? archEnd : archIdx + 12000);
assert(archSlice.includes('fetchSbPostsByTagsPaged'), 'loadIdArchive uses paged tag fetch');
assert(!/\.limit\(40\)/.test(archSlice), 'loadIdArchive has no .limit(40)');

// Wall merge path
var mergeIdx = app.indexOf('function mergeSbIdPeaInto');
assert(mergeIdx > 0, 'mergeSbIdPeaInto present');
var mergeSlice = app.slice(mergeIdx, mergeIdx + 900);
assert(mergeSlice.includes('fetchSbPostsByTagsPaged'), 'mergeSbIdPeaInto uses paged tag fetch');
assert(!/\.limit\(40\)/.test(mergeSlice), 'mergeSbIdPeaInto has no .limit(40)');

// setWallFilter id_pea path pulls full corpus
assert(app.includes("f==='id_pea' && typeof ensureIdPeaWallCorpus==='function'"), 'id_pea filter triggers full corpus load');

// PEA archive matcher no longer treats any title containing "pea" as a hit
assert(archSlice.includes("title.indexOf('published pea')") || archSlice.includes('published pea'), 'PEA archive prefers explicit PEA wording');
assert(!/idRenderMode==='pea'[\s\S]{0,220}?title\.indexOf\('pea'\)>=0/.test(archSlice), 'PEA archive dropped broad title.indexOf(pea) false-positive');

// —— Runtime: paged helper dedupes across tags and pages ——
function extractFn(name) {
  var re = new RegExp('async function ' + name + '\\([\\s\\S]*?\\n    \\}\\n');
  var m = app.match(re);
  if (!m) {
    re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    \\}\\n');
    m = app.match(re);
  }
  if (!m) throw new Error('missing ' + name);
  return m[0];
}

var calls = [];
var sandbox = {
  console: console,
  window: {},
  Math: Math,
  Number: Number,
  String: String,
  Array: Array,
  Date: Date,
  encodeURIComponent: encodeURIComponent,
  SB_FEED_COLS: 'id,username,title,tags,created_at',
  fetchPublicSbPosts: async function (qs, limit) {
    calls.push({ qs: qs, limit: limit });
    var offset = 0;
    var m = String(qs || '').match(/offset=(\d+)/);
    if (m) offset = Number(m[1]) || 0;
    var tag = '';
    var tm = String(qs || '').match(/tags=cs\.\{([^}]+)\}/);
    if (tm) tag = decodeURIComponent(tm[1]);
    // Simulate 125 generated_id rows and 25 pea rows; idcard overlaps first 10 of generated_id.
    var total = tag === 'generated_id' ? 125 : tag === 'idcard' ? 10 : tag === 'pea' || tag === 'generated_pea' ? 25 : tag === 'id' ? 5 : 0;
    var page = [];
    for (var i = offset; i < Math.min(offset + limit, total); i++) {
      var id = tag === 'idcard' ? 'id-' + i : tag.indexOf('pea') >= 0 ? 'pea-' + i : tag === 'id' ? 'bare-' + i : 'gid-' + i;
      page.push({ id: id, tags: [tag], created_at: new Date(Date.now() - i * 1000).toISOString(), title: tag });
    }
    return page;
  }
};

vm.createContext(sandbox);
vm.runInContext(extractFn('fetchSbPostsByTagsPaged') + '\nwindow.fetchSbPostsByTagsPaged=fetchSbPostsByTagsPaged;\n', sandbox);

sandbox.fetchSbPostsByTagsPaged(['generated_id', 'idcard', 'id', 'generated_pea', 'pea'], { pageSize: 100, maxPages: 5 }).then(function (rows) {
  var ids = rows.map(function (r) { return String(r.id); });
  assert(ids.length === new Set(ids).size, 'paged fetch dedupes across overlapping tags');
  assert(ids.filter(function (id) { return id.indexOf('gid-') === 0; }).length === 125, 'loads all 125 generated_id rows across pages');
  assert(ids.filter(function (id) { return id.indexOf('pea-') === 0; }).length === 25, 'loads all 25 pea rows');
  assert(ids.length >= 125 + 25 + 5, 'combined ID+PEA corpus exceeds old 40-cap');
  assert(calls.some(function (c) { return c.qs.indexOf('offset=100') >= 0; }), 'requests page 2 via offset when >pageSize rows');
  console.log('\nID/PEA load-all checks passed');
}).catch(function (err) {
  console.error('FAIL:', err && err.message || err);
  process.exit(1);
});
