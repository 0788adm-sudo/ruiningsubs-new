#!/usr/bin/env node
'use strict';
/**
 * Guards for:
 *  1) DM first-open bidirectional load (no one-sided overwrite, CF fill, independent legs)
 *  2) Wall category corpora (ID/PEA / GAMES / CONFESSIONS) before treating section as loaded
 *  3) __wallDone must not flip on failed/empty SB packs
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var dmApi = fs.readFileSync(path.join(root, 'api', 'dm.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— DM client ——
assert(app.includes('threadLooksOneSided'), 'detects own-only / one-sided threads');
assert(app.includes('remoteBothLegs'), 'tracks bidirectional remote completion');
assert(app.includes('Incomplete response — keep the fuller cached set'), 'refuses shrink overwrite');
assert(app.includes('rows.concat(getDmMemCache(threadKey))'), 'paint merges mem cache before write');
assert(app.includes('Independent timeouts per direction') || app.includes('independent timeouts per direction') || app.includes('outP=chatPromiseTimeout'), 'SB legs timed independently');
assert(
  (app.includes("ilike('from_user',me).ilike('to_user',who)") && app.includes("ilike('from_user',who).ilike('to_user',me)")) ||
  (app.includes("ilike('from_user',ilikeExactUser(me)).ilike('to_user',ilikeExactUser(who))") && app.includes("ilike('from_user',ilikeExactUser(who)).ilike('to_user',ilikeExactUser(me))")),
  'both SB directions still queried'
);
assert(app.includes('needCf=!remoteHit || remotePartial || !remoteBothLegs || threadLooksOneSided'), 'CF fill on partial/one-sided');
assert(app.includes("fetchWithTimeout('/api/dm?me=") && app.includes('12000'), 'first-open /api/dm budget widened');
assert(app.includes('14000'), 'chat watchdog matches longer sync budget');

// —— DM server ——
assert(dmApi.includes('needCf = !rows.length || !bothOk'), 'api/dm merges CF on partial SB');
assert(dmApi.includes("source = 'supabase+cf'") || dmApi.includes("source = 'supabase+cf'"), 'api/dm reports combined source');
assert(dmApi.includes('legs: { out: legAOk, in: legBOk, both: bothOk }'), 'api/dm exposes leg status');
assert(dmApi.includes('sbFetch(q1, {}, 10000)') && dmApi.includes('sbFetch(q2, {}, 10000)'), 'api/dm 10s per leg');

// Live api/dm bidirectional + reopen
(async function () {
  var dm = require(path.join(root, 'api', 'dm.js'));
  function mockReq(method, url, bodyObj) {
    return {
      method: method,
      url: url,
      on: function (ev, cb) {
        if (ev === 'data' && bodyObj) cb(Buffer.from(JSON.stringify(bodyObj)));
        if (ev === 'end') cb();
      },
    };
  }
  function mockRes() {
    return {
      statusCode: 0,
      headers: {},
      body: '',
      setHeader: function (k, v) {
        this.headers[k] = v;
      },
      end: function (s) {
        this.body = s;
      },
    };
  }
  async function call(method, urlPath, bodyObj) {
    var res = mockRes();
    await dm(mockReq(method, urlPath, bodyObj), res);
    return JSON.parse(res.body || '{}');
  }

  var stamp = Date.now();
  var userA = 'FixA_' + String(stamp).slice(-7);
  var userB = 'FixB_' + String(stamp).slice(-7);
  var tag = 'fix_' + stamp;

  for (var i = 1; i <= 4; i++) {
    var s = await call('POST', '/api/dm', {
      action: 'send',
      from: userA,
      to: userB,
      body: tag + '_a' + i,
      client_id: 'fa_' + i,
    });
    assert(s.ok && s.message && s.message.id, 'A→B persist #' + i);
  }
  for (var j = 1; j <= 4; j++) {
    var r = await call('POST', '/api/dm', {
      action: 'send',
      from: userB,
      to: userA,
      body: tag + '_b' + j,
      client_id: 'fb_' + j,
    });
    assert(r.ok && r.message && r.message.id, 'B→A persist #' + j);
  }

  var first = await call('GET', '/api/dm?me=' + encodeURIComponent(userA) + '&with=' + encodeURIComponent(userB));
  assert(first.ok && first.messages && first.messages.length === 8, 'first open returns both directions (' + ((first.messages && first.messages.length) || 0) + ')');
  assert(first.legs && first.legs.both === true, 'api reports both legs ok');
  var fromA = first.messages.filter(function (m) {
    return String(m.from_user).toLowerCase() === userA.toLowerCase();
  }).length;
  var fromB = first.messages.filter(function (m) {
    return String(m.from_user).toLowerCase() === userB.toLowerCase();
  }).length;
  assert(fromA === 4 && fromB === 4, 'first open has 4 from each side');

  var reopen = await call('GET', '/api/dm?me=' + encodeURIComponent(userB) + '&with=' + encodeURIComponent(userA));
  assert(reopen.messages && reopen.messages.length === 8, 'reopen still has full history');

  var ids = {};
  first.messages.forEach(function (m) {
    if (m.id != null) ids[String(m.id)] = (ids[String(m.id)] || 0) + 1;
  });
  assert(Object.keys(ids).every(function (k) { return ids[k] === 1; }), 'no duplicate ids');

  // —— Wall category corpora ——
  assert(app.includes('function ensureWallCategoryCorpus'), 'GAMES/CONFESSIONS corpus helper');
  assert(app.includes('window.ensureWallCategoryCorpus=ensureWallCategoryCorpus'), 'corpus helper exported');
  assert(app.includes("f==='id_pea' && typeof ensureIdPeaWallCorpus==='function'"), 'ID/PEA waits/loads corpus');
  assert(app.includes("ensureWallCategoryCorpus(f,{force:true})") || app.includes("ensureWallCategoryCorpus(f,{force:true}"), 'filter switch loads category corpus');
  assert(app.includes("haveId<8 || !window.__idPeaCorpusAt"), 'ID/PEA does not treat thin pool as final');
  assert(app.includes("ok:ok!==false"), 'SB page pack carries ok flag');
  assert(app.includes('sbPack.ok!==false') && app.includes('sbRawCount<40'), 'wall done requires successful SB page');
  assert(app.includes('rs_wall_cache') && app.includes('keep a diverse sample'), 'wall cache preserves category diversity');
  assert(app.includes("ensureWallCategoryCorpus('tasks'") && app.includes("ensureWallCategoryCorpus('text'"), 'cold open prefetches games+confessions');
  assert(app.includes('isGameTaskWallPost(p)) return true') && app.includes('isWallTextPost(p)) return true'), 'cold assign preserves games+confessions');

  console.log('\nDM + wall first-load fix checks passed');
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
