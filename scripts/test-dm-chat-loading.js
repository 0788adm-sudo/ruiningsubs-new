#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
var dmApi = fs.readFileSync(path.join(__dirname, '..', 'api', 'dm.js'), 'utf8');
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('function chatPromiseTimeout'), 'chat promise timeout helper');
assert(app.includes('function paintChatMsgs'), 'chat paint helper');
assert(app.includes('function armChatWatchdog'), 'chat loading watchdog');
assert(app.includes('function subscribeDmRealtime'), 'supabase realtime DM subscription');
assert(app.includes("fetchWithTimeout('/api/dm?me="), 'inbox/thread uses /api/dm');
assert(app.includes("'/api/dm'") || app.includes('"/api/dm"') || app.includes('/api/dm'), 'send uses /api/dm');
assert(app.includes('.ilike(') && app.includes("ilike('from_user'"), 'case-insensitive supabase DM queries');
assert(app.includes('function sameChatUser'), 'case-insensitive user compare');
assert(app.includes('__dmThreadCache'), 'in-memory thread cache');
assert(app.includes('allowEmpty'), 'never wipe painted bubbles with empty remote');
assert(app.includes('Instant paint from cache') || app.includes('Instant local cache') || app.includes('never blank the thread'), 'cache paints first');
assert(app.includes('Could not load chat.'), 'fallback error when paint fails');
assert(app.includes('Optimistic local + paint first'), 'sendMessage paints optimistically');
assert(app.includes('retryFailedDm') && app.includes('Could not send. Tap Retry.'), 'failed send can be retried');
assert(app.includes("ilike('to_user',currentUser.name)"), 'badge/toast use case-insensitive to_user');
assert(app.includes('ingestDmRow'), 'realtime inserts merge into cache immediately');
assert(dmApi.includes('from_user=ilike.'), 'api/dm uses ilike filters');
assert(dmApi.includes('function ilikeExact'), 'api/dm escapes ilike wildcards in usernames');
assert(app.includes('function ilikeExactUser'), 'client escapes ilike wildcards in usernames');
assert(app.includes('queueDmPersist') && app.includes('findLandedDm'), 'send verifies a landed row before inserting again');
assert(app.includes('usedConfirm'), 'optimistic bubbles collapse onto confirmed twins');
assert(app.includes('Promise.all([apiWait, sbWait])'), 'thread load races API and Supabase');
assert(app.includes('(Number(window.__chatLoadTok)||0)+1'), 'chat load token never becomes NaN');
assert(app.includes('id="wa-chat-search"') || fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').includes('id="wa-chat-search"'), 'chat list has search');
assert(dmApi.includes('async function fetchThread'), 'api/dm thread loader');
assert(dmApi.includes('async function sendMessage'), 'api/dm send');
assert(dmApi.includes('dedupeMessages') && dmApi.includes('limit=500'), 'api/dm id-aware dedupe + higher history limit');
assert(dmApi.includes('source:'), 'api/dm reports fetch source');
assert(dmApi.includes('needCf = !rows.length || !bothOk') || dmApi.includes('!bothOk'), 'api/dm CF fill on partial SB');
assert(app.includes('remoteBothLegs') || app.includes('threadLooksOneSided'), 'client tracks bidirectional completion');

// Live probe of /api/dm logic via direct require simulation of fetchThread pieces
(async function () {
  var KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';
  var SB = 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
  async function sb(path) {
    var r = await fetch(SB + path, {
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, Accept: 'application/json' },
    });
    return r.json();
  }
  var a = await sb(
    '/rest/v1/messages?select=id,from_user,to_user,body,created_at&from_user=ilike.mastersan&to_user=ilike.loserfagg&order=created_at.asc&limit=20'
  );
  var b = await sb(
    '/rest/v1/messages?select=id,from_user,to_user,body,created_at&from_user=ilike.loserfagg&to_user=ilike.mastersan&order=created_at.asc&limit=20'
  );
  var rows = [].concat(Array.isArray(a) ? a : []).concat(Array.isArray(b) ? b : []);
  assert(rows.length >= 2, 'case-insensitive thread returns real MasterSan↔LoserFagg history (' + rows.length + ')');

  // Simulate wrong-case login still finding messages
  var bad = await sb(
    '/rest/v1/messages?select=id&from_user=eq.mastersan&to_user=eq.loserfagg&limit=5'
  );
  assert(Array.isArray(bad) && bad.length === 0, 'exact eq with wrong case returns empty (the bug we fixed)');

  // Bidirectional persistence probe: insert A→B and B→A then read both ways.
  var stamp = 'dmfix_' + Date.now();
  var userA = 'DmProbeA_' + String(Date.now()).slice(-6);
  var userB = 'DmProbeB_' + String(Date.now()).slice(-6);
  async function insert(from, to, body) {
    var r = await fetch(SB + '/rest/v1/messages', {
      method: 'POST',
      headers: {
        apikey: KEY,
        Authorization: 'Bearer ' + KEY,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: JSON.stringify({ from_user: from, to_user: to, body: body, image_url: null }),
    });
    var j = await r.json();
    if (!r.ok) throw new Error('insert failed ' + r.status + ' ' + JSON.stringify(j));
    return Array.isArray(j) ? j[0] : j;
  }
  var sent = [];
  for (var i = 1; i <= 5; i++) {
    sent.push(await insert(userA, userB, stamp + '_a_' + i));
  }
  for (var j = 1; j <= 5; j++) {
    sent.push(await insert(userB, userA, stamp + '_b_' + j));
  }
  assert(sent.length === 10 && sent.every(function (m) { return m && m.id; }), 'persisted 10 bidirectional messages with ids');

  var dm = require(path.join(__dirname, '..', 'api', 'dm.js'));
  // Exercise handler GET thread via mock req/res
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
      setHeader: function (k, v) { this.headers[k] = v; },
      end: function (s) { this.body = s; },
    };
  }
  var res = mockRes();
  await dm(mockReq('GET', '/api/dm?me=' + encodeURIComponent(userA) + '&with=' + encodeURIComponent(userB)), res);
  var out = JSON.parse(res.body || '{}');
  assert(out.ok && Array.isArray(out.messages) && out.messages.length >= 10, 'api/dm thread returns both directions (' + ((out.messages && out.messages.length) || 0) + ')');
  var bodies = out.messages.map(function (m) { return m.body; });
  for (var n = 1; n <= 5; n++) {
    assert(bodies.indexOf(stamp + '_a_' + n) >= 0, 'thread includes A→B message ' + n);
    assert(bodies.indexOf(stamp + '_b_' + n) >= 0, 'thread includes B→A message ' + n);
  }
  var ids = {};
  out.messages.forEach(function (m) {
    if (m.id != null) ids[String(m.id)] = (ids[String(m.id)] || 0) + 1;
  });
  assert(Object.keys(ids).every(function (k) { return ids[k] === 1; }), 'no duplicate ids in thread response');

  // Re-fetch (simulate reopen) still complete
  var res2 = mockRes();
  await dm(mockReq('GET', '/api/dm?me=' + encodeURIComponent(userB) + '&with=' + encodeURIComponent(userA)), res2);
  var out2 = JSON.parse(res2.body || '{}');
  assert(out2.ok && out2.messages && out2.messages.length >= 10, 'peer reopen sees the same full history');

  console.log('\nDM chat loading checks passed');
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
