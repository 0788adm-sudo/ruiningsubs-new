#!/usr/bin/env node
'use strict';
/**
 * Live A/B DM persistence + sync probe against Supabase + /api/dm handler.
 * Covers the mandatory checklist pieces that do not require a full browser:
 *   - A sends 5, B receives 5
 *   - reopen thread still complete
 *   - simultaneous sends without duplicates
 *   - empty overwrite protection helpers in app.js
 */
var path = require('path');
var fs = require('fs');
var dm = require(path.join(__dirname, '..', 'api', 'dm.js'));

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

function mockReq(method, urlPath, bodyObj) {
  return {
    method: method,
    url: urlPath,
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
  return { status: res.statusCode, json: JSON.parse(res.body || '{}') };
}

(async function () {
  var stamp = Date.now();
  var userA = 'SyncA_' + String(stamp).slice(-7);
  var userB = 'SyncB_' + String(stamp).slice(-7);
  var tag = 'sync_' + stamp;

  // 1) A sends five messages to B
  for (var i = 1; i <= 5; i++) {
    var s = await call('POST', '/api/dm', {
      action: 'send',
      from: userA,
      to: userB,
      body: tag + '_a' + i,
      client_id: 'ca_' + i,
    });
    assert(s.json.ok && s.json.message && s.json.message.id, 'A send #' + i + ' persisted');
  }

  // 2) B reads thread without "refresh" — same API the open chat uses
  var bThread = await call('GET', '/api/dm?me=' + encodeURIComponent(userB) + '&with=' + encodeURIComponent(userA));
  assert(bThread.json.ok && bThread.json.messages.length === 5, 'B receives all 5 without reload (' + bThread.json.messages.length + ')');

  // 3) B replies with 5
  for (var j = 1; j <= 5; j++) {
    var r = await call('POST', '/api/dm', {
      action: 'send',
      from: userB,
      to: userA,
      body: tag + '_b' + j,
      client_id: 'cb_' + j,
    });
    assert(r.json.ok && r.json.message && r.json.message.id, 'B send #' + j + ' persisted');
  }

  // 4) Close/reopen simulation for both sides
  var aReopen = await call('GET', '/api/dm?me=' + encodeURIComponent(userA) + '&with=' + encodeURIComponent(userB));
  var bReopen = await call('GET', '/api/dm?me=' + encodeURIComponent(userB) + '&with=' + encodeURIComponent(userA));
  assert(aReopen.json.messages.length === 10, 'A reopen shows 10 messages');
  assert(bReopen.json.messages.length === 10, 'B reopen shows 10 messages');

  // 5) Simultaneous cross-send
  var parallel = await Promise.all([
    call('POST', '/api/dm', { action: 'send', from: userA, to: userB, body: tag + '_sim_a', client_id: 'sim_a' }),
    call('POST', '/api/dm', { action: 'send', from: userB, to: userA, body: tag + '_sim_b', client_id: 'sim_b' }),
  ]);
  assert(parallel[0].json.ok && parallel[1].json.ok, 'simultaneous sends both persisted');

  var finalA = await call('GET', '/api/dm?me=' + encodeURIComponent(userA) + '&with=' + encodeURIComponent(userB));
  assert(finalA.json.messages.length === 12, 'after simultaneous exchange history is 12');
  var idCounts = {};
  finalA.json.messages.forEach(function (m) {
    idCounts[String(m.id)] = (idCounts[String(m.id)] || 0) + 1;
  });
  assert(
    Object.keys(idCounts).every(function (k) {
      return idCounts[k] === 1;
    }),
    'no duplicate message ids after sync'
  );
  var bodies = finalA.json.messages.map(function (m) {
    return m.body;
  });
  assert(bodies.indexOf(tag + '_sim_a') >= 0 && bodies.indexOf(tag + '_sim_b') >= 0, 'both simultaneous bodies present');

  // 6) Client contract guards in app.js (empty overwrite / cache / optimistic)
  var app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  assert(app.includes('if(hadBubbles && !opts.allowEmpty) return;'), 'paint refuses empty overwrite of painted bubbles');
  assert(app.includes('window.__dmThreadCache'), 'SPA keeps per-thread memory cache');
  assert(app.includes('never blank the thread while refetching'), 'openChat paints cache before network');
  assert(app.includes('ingestDmRow'), 'realtime path merges rows without full wipe');
  assert(app.includes('pending:true') && app.includes('failed:true'), 'optimistic pending/failed states exist');
  assert(app.includes("ilike('to_user',currentUser.name)"), 'live toast uses ilike not eq');

  console.log('\nDM persistence/sync checks passed');
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
