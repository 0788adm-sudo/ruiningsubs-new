#!/usr/bin/env node
'use strict';
/**
 * Wall — confessions/ID·PEA loading, POSTS chronology, VIDEOS button.
 * Static + live Supabase checks (no data mutation).
 */
var fs = require('fs');
var path = require('path');
var https = require('https');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

// —— Source: Wall SB page prefers permanent tagged rows ——
var wallLoad = app.slice(app.indexOf('async function loadNormalFeed'), app.indexOf('function applyPendingComposerPrefill'));
assert(wallLoad.indexOf('expires_at=is.null') >= 0, 'Wall SB page filters expires_at is null');
assert(wallLoad.indexOf('tags.cs.%7Bconfession%7D') >= 0 || wallLoad.indexOf('tags.cs.{confession}') >= 0, 'Wall SB page includes confession tags');
assert(wallLoad.indexOf('tags.cs.%7Bnormal_feed%7D') >= 0 || wallLoad.indexOf('tags.cs.{normal_feed}') >= 0, 'Wall SB page includes normal_feed');
assert(wallLoad.indexOf('ensureWallCategoryCorpus(\'normal\'') >= 0, 'POSTS corpus prefetched on Wall load');
assert(wallLoad.indexOf('softWallRefreshFromCorpus') >= 0 || wallLoad.indexOf('ensureWallCategoryCorpus(\'text\'') >= 0, 'confession corpus still prefetched');

// —— Corpora re-render ALL (not only their own chip) ——
var corpusFn = app.slice(app.indexOf('function ensureWallCategoryCorpus'), app.indexOf('window.ensureWallCategoryCorpus'));
assert(corpusFn.indexOf("wallFilter==='all'") >= 0, 'category corpus refreshes ALL feed');
assert(corpusFn.indexOf("kind!=='normal'") >= 0 || corpusFn.indexOf("kind!=='tasks' && kind!=='text' && kind!=='normal'") >= 0, 'POSTS (normal) corpus supported');

var idCorpus = app.slice(app.indexOf('function ensureIdPeaWallCorpus'), app.indexOf('window.ensureIdPeaWallCorpus'));
assert(idCorpus.indexOf('primaryTags') >= 0 && idCorpus.indexOf('maxPages:1') >= 0, 'ID/PEA fast first page before full archive');
assert(idCorpus.indexOf("wallFilter==='all'") >= 0, 'ID/PEA corpus refreshes ALL');

// —— POSTS must not swallow GoonTok catalog / video cache ——
assert(app.indexOf('function isWallCatalogVideoPost') >= 0, 'catalog video detector');
assert(/function isWallNormalPost\(p\)\{[\s\S]{0,900}isWallCatalogVideoPost/.test(app), 'POSTS excludes catalog videos');
var buildList = app.slice(app.indexOf('function buildWallFilteredList'), app.indexOf('function wallMoreHtml'));
assert(buildList.indexOf("wallFilter||'')==='videos'") >= 0 || buildList.indexOf('wallFilter') >= 0 && buildList.indexOf('__videoCache') >= 0, 'video cache only merged in VIDEOS view');
assert(buildList.indexOf('sortByCreated') >= 0 && buildList.indexOf('localeCompare') >= 0, 'Most Recent sorts by created (+ id tiebreak)');

// —— VIDEOS button under Permanent Posts ——
assert(html.indexOf('id="wall-videos-cta"') >= 0, 'VIDEOS CTA markup');
assert(html.indexOf('id="btn-wall-videos"') >= 0 && html.indexOf('>VIDEOS<') >= 0, 'VIDEOS button text');
assert(html.indexOf('id="btn-wall-videos-back"') >= 0, 'back to POSTS control');
assert(app.indexOf('function openWallVideosView') >= 0 && app.indexOf('function closeWallVideosView') >= 0, 'open/close videos helpers');
assert(/function openWallVideosView\(\)\{[\s\S]{0,400}showPanel\('videos'\)/.test(app), 'POSTS VIDEOS button opens Videos catalog at /videos');
assert(html.indexOf("location.href='/videos'") >= 0, 'VIDEOS CTA HTML fallback is /videos');
assert(app.indexOf("filter==='videos'") >= 0 || app.indexOf("filter==='videos'||filter==='video'") >= 0, 'videos filter matcher');
assert(app.indexOf('isWallVideoPublication') >= 0, 'video publication matcher');
assert(
  app.indexOf("allowed=['all','tasks','id_pea','normal','text','videos','prints']") >= 0 ||
  app.indexOf("allowed=['all','tasks','id_pea','normal','text','videos']") >= 0,
  'videos in setWallFilter allowlist'
);

// Still exactly 6 primary chips (PRINTS included; VIDEOS stays a sub-view)
var wallBar = html.slice(html.indexOf('id="wall-filter-bar"'), html.indexOf('id="wall-filter-bar"') + 2200);
assert((wallBar.match(/data-wall-filter="/g) || []).length === 6, 'still exactly 6 primary wall chips');
assert(wallBar.indexOf('data-wall-filter="videos"') < 0, 'VIDEOS is not a primary chip');

// VIDEOS CTA sits immediately after Permanent Posts banner
var introIdx = html.indexOf('id="wall-posts-intro"');
var videosIdx = html.indexOf('id="wall-videos-cta"');
var confessIdx = html.indexOf('id="wall-confessions-composer"');
assert(introIdx > 0 && videosIdx > introIdx && videosIdx < confessIdx, 'VIDEOS CTA immediately under Permanent Posts banner');

function fetchJson(url) {
  return new Promise(function (resolve, reject) {
    https
      .get(url, { headers: { Accept: 'application/json' }, timeout: 20000 }, function (res) {
        var buf = '';
        res.on('data', function (c) {
          buf += c;
        });
        res.on('end', function () {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(buf || '[]') });
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

var SB = 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
var KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

function sb(path) {
  return new Promise(function (resolve, reject) {
    https
      .get(
        SB + path,
        {
          headers: {
            apikey: KEY,
            Authorization: 'Bearer ' + KEY,
            Accept: 'application/json',
            Prefer: 'count=exact'
          },
          timeout: 25000
        },
        function (res) {
          var buf = '';
          res.on('data', function (c) {
            buf += c;
          });
          res.on('end', function () {
            var body;
            try {
              body = JSON.parse(buf || '[]');
            } catch (e) {
              return reject(e);
            }
            resolve({ status: res.statusCode, range: res.headers['content-range'], body: body });
          });
        }
      )
      .on('error', reject);
  });
}

(async function () {
  // Live: old global page vs permanent Wall-tagged page
  var globalPage = await sb(
    '/rest/v1/posts?select=id,tags,created_at,expires_at&order=created_at.desc&limit=40'
  );
  var wallPage = await sb(
    '/rest/v1/posts?select=id,tags,created_at,expires_at&expires_at=is.null&or=(tags.cs.%7Bnormal_feed%7D,tags.cs.%7Bconfession%7D,tags.cs.%7Bconfessions%7D,tags.cs.%7Bwall_text%7D,tags.cs.%7Bconfession_post%7D,tags.cs.%7Bgenerated_id%7D,tags.cs.%7Bgenerated_pea%7D,tags.cs.%7Bidcard%7D,tags.cs.%7Bpea%7D,tags.cs.%7Broulette%7D,tags.cs.%7Bdice%7D,tags.cs.%7Btic_tac_toe%7D,tags.cs.%7Bpublic_task%7D,tags.cs.%7Bchallenge_proof%7D,tags.cs.%7Bprofile_gallery%7D)&order=created_at.desc&limit=40'
  );
  assert(globalPage.status === 200 || globalPage.status === 206, 'global recent page ok');
  assert(wallPage.status === 200 || wallPage.status === 206, 'wall permanent page ok');
  assert(Array.isArray(wallPage.body) && wallPage.body.length >= 20, 'wall permanent page returns a full first page');

  function countConf(rows) {
    var n = 0;
    (rows || []).forEach(function (r) {
      var tags = (r.tags || []).map(function (t) {
        return String(t || '').toLowerCase();
      });
      if (
        tags.indexOf('confession') >= 0 ||
        tags.indexOf('confessions') >= 0 ||
        tags.indexOf('wall_text') >= 0 ||
        tags.indexOf('confession_post') >= 0
      )
        n++;
    });
    return n;
  }
  var gConf = countConf(globalPage.body);
  var wConf = countConf(wallPage.body);
  console.log('INFO · confessions in global/40=' + gConf + ' wall-tagged/40=' + wConf);
  assert(wConf >= gConf, 'wall-tagged page has at least as many confessions as raw global page');

  // Chronology of wall page
  var times = wallPage.body.map(function (r) {
    return new Date(r.created_at).getTime();
  });
  var chrono = true;
  for (var i = 1; i < times.length; i++) {
    if (times[i] > times[i - 1]) {
      chrono = false;
      break;
    }
  }
  assert(chrono, 'wall permanent page is created_at desc');

  // Permanent normal_feed posts must not all expire in ~24h
  var nf = await sb(
    '/rest/v1/posts?select=id,expires_at,created_at,tags&tags=cs.%7Bnormal_feed%7D&order=created_at.desc&limit=30'
  );
  var permanent = 0;
  (nf.body || []).forEach(function (r) {
    if (r.expires_at == null) permanent++;
  });
  assert(permanent >= 10, 'most recent normal_feed posts are permanent (expires_at null)');

  // Pagination page 2 continues
  var page2 = await sb(
    '/rest/v1/posts?select=id,created_at&expires_at=is.null&or=(tags.cs.%7Bnormal_feed%7D,tags.cs.%7Bconfession%7D,tags.cs.%7Bgenerated_id%7D,tags.cs.%7Bgenerated_pea%7D,tags.cs.%7Broulette%7D,tags.cs.%7Bdice%7D,tags.cs.%7Bprofile_gallery%7D)&order=created_at.desc&offset=40&limit=40'
  );
  assert(Array.isArray(page2.body) && page2.body.length > 0, 'wall page 2 (offset 40) returns more rows');
  var ids1 = {};
  wallPage.body.forEach(function (r) {
    ids1[String(r.id)] = 1;
  });
  var overlap = page2.body.filter(function (r) {
    return ids1[String(r.id)];
  }).length;
  assert(overlap === 0, 'wall page 2 has no duplicates vs page 1');

  // Video publications exist for VIDEOS view
  var vids = await sb(
    '/rest/v1/posts?select=id,tags,created_at,expires_at,image_url&expires_at=is.null&or=(tags.cs.%7Bvideo%7D,tags.cs.%7Bgoontok%7D)&order=created_at.desc&limit=20'
  );
  assert(Array.isArray(vids.body) && vids.body.length > 0, 'permanent video publications available for VIDEOS view');

  console.log('\nOK · wall-posts-loading-order-videos');
})().catch(function (e) {
  console.error('FAIL · live checks', e && e.message ? e.message : e);
  process.exit(1);
});
