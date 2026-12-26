/**
 * RandomCam guest/auth proxy — join/next/leave/signal/report/turn.
 * Guests (no Supabase session) are allowed while testing; matching uses
 * service role against waiting_queue / active_matches.
 *
 * POST /api/randomcam  { action, guestId?, username?, ... }
 * Authorization: Bearer <supabase jwt> optional
 */

const RANDOM_CAM = require('../lib/randomcam/enabled.js');

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';

const SUPABASE_ANON =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

const SUPABASE_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  '';

const STUN_FALLBACK = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(res, code, body) {
  if (res.__rcSent || res.headersSent) return;
  res.__rcSent = true;
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.end(JSON.stringify(body));
}

function bearer(req) {
  var h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  var m = h.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    var chunks = [];
    req.on('data', function (c) {
      chunks.push(c);
    });
    req.on('end', function () {
      try {
        var raw = Buffer.concat(chunks).toString('utf8') || '{}';
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

var SB_TIMEOUT_MS = 2500;
var PURGE_EVERY_MS = 20000;
var LOBBY_CACHE_MS = 1500;
var lastPurgeAt = 0;
var purgeInflight = null;
var lobbyCache = { at: 0, value: null, inflight: null };

function sbKey() {
  return SUPABASE_SERVICE || SUPABASE_ANON;
}

function abortAfter(ms) {
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = null;
  if (ctrl) {
    timer = setTimeout(function () {
      try {
        ctrl.abort();
      } catch (e) {}
    }, ms);
  }
  return {
    signal: ctrl ? ctrl.signal : undefined,
    clear: function () {
      if (timer) clearTimeout(timer);
    },
  };
}

function headerMap(r) {
  var out = {};
  try {
    if (r && r.headers && typeof r.headers.forEach === 'function') {
      r.headers.forEach(function (v, k) {
        out[String(k).toLowerCase()] = v;
      });
    }
  } catch (e) {}
  return out;
}

async function sb(path, opts) {
  opts = opts || {};
  var ms = Number(opts.timeoutMs) || SB_TIMEOUT_MS;
  var abort = abortAfter(ms);
  try {
    var r = await fetch(SUPABASE_URL + path, {
      method: opts.method || 'GET',
      headers: Object.assign(
        {
          apikey: sbKey(),
          Authorization: 'Bearer ' + sbKey(),
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Prefer: opts.prefer || 'return=representation',
        },
        opts.headers || {}
      ),
      body: opts.body != null ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
      signal: abort.signal,
    });
    var method = String(opts.method || 'GET').toUpperCase();
    var text = '';
    if (method !== 'HEAD') {
      text = await r.text();
    }
    var data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      data = { raw: text };
    }
    return { ok: r.ok, status: r.status, data: data, headers: headerMap(r) };
  } catch (e) {
    var aborted =
      (e && e.name === 'AbortError') || /abort/i.test(String((e && e.message) || e || ''));
    return {
      ok: false,
      status: 0,
      data: null,
      headers: {},
      error: aborted ? 'timeout' : String((e && e.message) || e || 'fetch_failed'),
    };
  } finally {
    abort.clear();
  }
}

async function authUser(token) {
  if (!token) return null;
  var abort = abortAfter(2000);
  try {
    var r = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + token },
      cache: 'no-store',
      signal: abort.signal,
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  } finally {
    abort.clear();
  }
}

function cleanUsername(u, fallback) {
  var s = String(u || '')
    .replace(/^@/, '')
    .replace(/[^\w.-]/g, '')
    .slice(0, 64);
  return s || fallback || 'guest';
}

function newUuid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
    var r = (Math.random() * 16) | 0;
    var v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

async function activeFor(uid) {
  var q =
    '/rest/v1/active_matches?status=eq.active&or=(user_a.eq.' +
    encodeURIComponent(uid) +
    ',user_b.eq.' +
    encodeURIComponent(uid) +
    ')&order=created_at.desc&limit=1';
  var r = await sb(q);
  if (!r.ok || !Array.isArray(r.data) || !r.data.length) return null;
  return r.data[0];
}

async function runPurge() {
  var cutoff = new Date(Date.now() - 45000).toISOString();
  var zombieCut = new Date(Date.now() - 20000).toISOString();
  var halfOpenCut = new Date(Date.now() - 30000).toISOString();
  var staleCut = new Date(Date.now() - 90000).toISOString();
  var ended = {
    status: 'ended',
    ended_at: new Date().toISOString(),
    ended_by: null,
  };
  await Promise.all([
    sb('/rest/v1/waiting_queue?heartbeat_at=lt.' + encodeURIComponent(cutoff), {
      method: 'DELETE',
      prefer: 'return=minimal',
      timeoutMs: 2000,
    }),
    // Zombie matches (no SDP / never connected) leave both sides on a black screen.
    sb(
      '/rest/v1/active_matches?status=eq.active&offer_sdp=is.null&created_at=lt.' +
        encodeURIComponent(zombieCut),
      { method: 'PATCH', prefer: 'return=minimal', body: ended, timeoutMs: 2000 }
    ),
    // Offer without answer for too long = dead peer / lost signaling.
    sb(
      '/rest/v1/active_matches?status=eq.active&answer_sdp=is.null&offer_sdp=not.is.null&created_at=lt.' +
        encodeURIComponent(halfOpenCut),
      { method: 'PATCH', prefer: 'return=minimal', body: ended, timeoutMs: 2000 }
    ),
    sb(
      '/rest/v1/active_matches?status=eq.active&created_at=lt.' + encodeURIComponent(staleCut),
      { method: 'PATCH', prefer: 'return=minimal', body: ended, timeoutMs: 2000 }
    ),
  ]);
}

function maybePurge() {
  var now = Date.now();
  if (now - lastPurgeAt < PURGE_EVERY_MS) return Promise.resolve({ skipped: true });
  if (purgeInflight) return purgeInflight;
  lastPurgeAt = now;
  purgeInflight = runPurge()
    .catch(function () {})
    .then(function (r) {
      purgeInflight = null;
      return r;
    });
  return purgeInflight;
}

function parseCount(r) {
  var cr = (r && r.headers && (r.headers['content-range'] || r.headers['contentrange'])) || '';
  var m = String(cr).match(/\/(\d+)\s*$/);
  if (m) return Number(m[1]) || 0;
  if (Array.isArray(r && r.data)) return r.data.length;
  return 0;
}

async function countRows(path) {
  var r = await sb(path, {
    method: 'GET',
    prefer: 'count=exact',
    headers: { Prefer: 'count=exact', Range: '0-0' },
    timeoutMs: 2000,
  });
  return parseCount(r);
}

function matchLooksAlive(m) {
  if (!m || m.status !== 'active') return false;
  var age = Date.now() - new Date(m.created_at || 0).getTime();
  if (!m.offer_sdp && age > 15000) return false;
  if (m.offer_sdp && !m.answer_sdp && age > 28000) return false;
  if (age > 90000) return false;
  return true;
}

async function joinQueue(uid, username) {
  await Promise.race([
    maybePurge(),
    new Promise(function (resolve) {
      setTimeout(resolve, 800);
    }),
  ]);
  var existing = await activeFor(uid);
  if (existing) {
    if (matchLooksAlive(existing)) {
      return { ok: true, matched: true, match: existing };
    }
    await endMatch(uid);
  }

  var cutoff = new Date(Date.now() - 30000).toISOString();
  var waiting = await sb(
    '/rest/v1/waiting_queue?status=eq.waiting&user_id=neq.' +
      encodeURIComponent(uid) +
      '&heartbeat_at=gt.' +
      encodeURIComponent(cutoff) +
      '&order=created_at.asc&limit=1'
  );
  var partner =
    waiting.ok && Array.isArray(waiting.data) && waiting.data.length ? waiting.data[0] : null;

  if (partner && partner.user_id) {
    var mid = newUuid();
    var ins = await sb('/rest/v1/active_matches', {
      method: 'POST',
      body: {
        id: mid,
        user_a: partner.user_id,
        user_b: uid,
        username_a: partner.username || 'guest',
        username_b: username,
        initiator: partner.user_id,
        status: 'active',
      },
    });
    if (!ins.ok) {
      return { ok: false, error: 'match_insert_failed', detail: ins.data };
    }
    await sb(
      '/rest/v1/waiting_queue?user_id=in.(' +
        encodeURIComponent(uid) +
        ',' +
        encodeURIComponent(partner.user_id) +
        ')',
      { method: 'DELETE', prefer: 'return=minimal' }
    );
    var match = Array.isArray(ins.data) ? ins.data[0] : ins.data;
    return { ok: true, matched: true, match: match || (await activeFor(uid)) };
  }

  var up = await sb('/rest/v1/waiting_queue?on_conflict=user_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
    body: {
      user_id: uid,
      username: username,
      status: 'waiting',
      match_id: null,
      heartbeat_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    },
  });
  if (!up.ok) {
    await sb('/rest/v1/waiting_queue?user_id=eq.' + encodeURIComponent(uid), {
      method: 'PATCH',
      body: {
        username: username,
        status: 'waiting',
        match_id: null,
        heartbeat_at: new Date().toISOString(),
      },
    });
  }
  return { ok: true, matched: false, waiting: true };
}

async function endMatch(uid) {
  var m = await activeFor(uid);
  if (!m) return null;
  await sb('/rest/v1/active_matches?id=eq.' + encodeURIComponent(m.id) + '&status=eq.active', {
    method: 'PATCH',
    body: { status: 'ended', ended_at: new Date().toISOString(), ended_by: uid },
  });
  return m;
}

async function fetchLobbyCounts() {
  var cutoff = new Date(Date.now() - 45000).toISOString();
  var waitingPath =
    '/rest/v1/waiting_queue?status=eq.waiting&heartbeat_at=gt.' +
    encodeURIComponent(cutoff) +
    '&select=user_id';
  var matchesPath = '/rest/v1/active_matches?status=eq.active&select=id';
  var pair = await Promise.all([countRows(waitingPath), countRows(matchesPath)]);
  var searching = pair[0] || 0;
  var pairs = pair[1] || 0;
  var live = pairs * 2;
  var online = searching + live;
  return {
    ok: true,
    searching: searching,
    live: live,
    online: online,
    connected: online,
  };
}

async function lobbyCounts() {
  var now = Date.now();
  if (lobbyCache.value && now - lobbyCache.at < LOBBY_CACHE_MS) return lobbyCache.value;
  if (lobbyCache.inflight) return lobbyCache.inflight;
  lobbyCache.inflight = fetchLobbyCounts()
    .then(function (v) {
      lobbyCache.value = v;
      lobbyCache.at = Date.now();
      return v;
    })
    .catch(function () {
      return (
        lobbyCache.value || {
          ok: true,
          searching: 0,
          live: 0,
          online: 0,
          connected: 0,
          degraded: true,
        }
      );
    })
    .then(function (v) {
      lobbyCache.inflight = null;
      return v;
    });
  return lobbyCache.inflight;
}

async function cloudflareIceServers(ttl) {
  var keyId = String(process.env.CF_TURN_TOKEN_ID || process.env.CLOUDFLARE_TURN_KEY_ID || '').trim();
  var apiToken = String(
    process.env.CF_TURN_API_TOKEN || process.env.CLOUDFLARE_TURN_API_TOKEN || ''
  ).trim();
  if (!keyId || !apiToken) return null;
  var endpoint =
    'https://rtc.live.cloudflare.com/v1/turn/keys/' +
    encodeURIComponent(keyId) +
    '/credentials/generate-ice-servers';
  var abort = abortAfter(3000);
  var r;
  try {
    r = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: ttl }),
      cache: 'no-store',
      signal: abort.signal,
    });
  } finally {
    abort.clear();
  }
  var data = {};
  try {
    data = await r.json();
  } catch (e) {
    data = {};
  }
  if (!r.ok || !Array.isArray(data.iceServers) || !data.iceServers.length) {
    throw new Error((data && data.error) || 'cloudflare_turn_http_' + r.status);
  }
  return data.iceServers;
}

function randomCamPaused() {
  return !RANDOM_CAM.RANDOM_CAM_ENABLED;
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    json(res, 204, { ok: true });
    return;
  }
  if (req.method !== 'POST' && req.method !== 'GET') {
    json(res, 405, { ok: false, error: 'method_not_allowed' });
    return;
  }

  var body = {};
  try {
    body = req.method === 'GET' ? req.query || {} : await readBody(req);
  } catch (e) {
    json(res, 400, { ok: false, error: 'bad_json' });
    return;
  }

  var action = String(body.action || (req.query && req.query.action) || 'status').toLowerCase();

  if (randomCamPaused()) {
    // Leave still works so anyone already in a call can drop cleanly.
    if (action !== 'leave') {
      if (action === 'lobby') {
        json(res, 200, {
          ok: true,
          paused: true,
          searching: 0,
          live: 0,
          online: 0,
          connected: 0,
        });
        return;
      }
      json(res, 503, { ok: false, error: 'paused', paused: true });
      return;
    }
  }

  // Public lobby counter — no auth required (service role preferred for accurate counts).
  if (action === 'lobby') {
    if (!SUPABASE_SERVICE) {
      json(res, 200, { ok: true, searching: 0, live: 0, online: 0, limited: true });
      return;
    }
    try {
      json(res, 200, await lobbyCounts());
    } catch (e) {
      json(res, 200, {
        ok: true,
        searching: 0,
        live: 0,
        online: 0,
        connected: 0,
        degraded: true,
      });
    }
    return;
  }

  var token = bearer(req);
  var user = await authUser(token);
  var guestId = String(body.guestId || body.guest_id || '').trim();
  var uid = user && user.id ? String(user.id) : '';
  var isGuest = !uid;

  if (isGuest) {
    if (!UUID_RE.test(guestId)) {
      json(res, 400, { ok: false, error: 'guest_id_required' });
      return;
    }
    uid = guestId;
  }

  if (!SUPABASE_SERVICE && isGuest) {
    // Guests need service role to bypass RLS / auth.uid() RPCs.
    json(res, 503, {
      ok: false,
      error: 'service_role_missing',
      note: 'Set SUPABASE_SERVICE_ROLE_KEY on Vercel to allow guest RandomCam.',
    });
    return;
  }

  var username = cleanUsername(
    body.username,
    isGuest ? 'guest_' + uid.slice(0, 8) : (user.email || 'user').split('@')[0]
  );

  try {
    if (action === 'turn') {
      var ttl = Math.max(60, Math.min(86400, Number(process.env.CF_TURN_TTL || 3600) || 3600));
      try {
        var ice = await cloudflareIceServers(ttl);
        if (ice) {
          json(res, 200, { ok: true, iceServers: ice, ttl: ttl, provider: 'cloudflare' });
          return;
        }
      } catch (e) {
        json(res, 200, {
          ok: true,
          iceServers: STUN_FALLBACK,
          ttl: ttl,
          provider: 'stun-fallback',
          error: String((e && e.message) || e),
        });
        return;
      }
      json(res, 200, {
        ok: true,
        iceServers: STUN_FALLBACK,
        ttl: ttl,
        provider: 'stun-fallback',
        error: 'cf_turn_env_missing',
      });
      return;
    }

    if (action === 'join') {
      json(res, 200, await joinQueue(uid, username));
      return;
    }

    if (action === 'heartbeat') {
      await sb('/rest/v1/waiting_queue?user_id=eq.' + encodeURIComponent(uid) + '&status=eq.waiting', {
        method: 'PATCH',
        body: { heartbeat_at: new Date().toISOString() },
      });
      var lobbyHb = await lobbyCounts();
      json(res, 200, {
        ok: true,
        searching: lobbyHb.searching,
        live: lobbyHb.live,
        online: lobbyHb.online,
      });
      return;
    }

    if (action === 'leave') {
      await sb('/rest/v1/waiting_queue?user_id=eq.' + encodeURIComponent(uid), {
        method: 'DELETE',
        prefer: 'return=minimal',
      });
      if (body.endMatch !== false && body.p_end_match !== false) await endMatch(uid);
      json(res, 200, { ok: true });
      return;
    }

    if (action === 'next') {
      await endMatch(uid);
      await sb('/rest/v1/waiting_queue?user_id=eq.' + encodeURIComponent(uid), {
        method: 'DELETE',
        prefer: 'return=minimal',
      });
      json(res, 200, await joinQueue(uid, username));
      return;
    }

    if (action === 'status') {
      maybePurge();
      var lobbySt = await lobbyCounts();
      var m = await activeFor(uid);
      if (m) {
        if (!matchLooksAlive(m)) {
          await endMatch(uid);
          json(res, 200, {
            ok: true,
            matched: false,
            waiting: false,
            expired: true,
            searching: lobbySt.searching,
            live: lobbySt.live,
            online: lobbySt.online,
          });
          return;
        }
        json(res, 200, {
          ok: true,
          matched: true,
          waiting: false,
          match: m,
          searching: lobbySt.searching,
          live: lobbySt.live,
          online: lobbySt.online,
        });
        return;
      }
      var w = await sb(
        '/rest/v1/waiting_queue?user_id=eq.' + encodeURIComponent(uid) + '&status=eq.waiting&select=user_id'
      );
      var waiting = !!(w.ok && Array.isArray(w.data) && w.data.length);
      json(res, 200, {
        ok: true,
        matched: false,
        waiting: waiting,
        searching: lobbySt.searching,
        live: lobbySt.live,
        online: lobbySt.online,
      });
      return;
    }

    if (action === 'set_sdp') {
      var matchId = String(body.matchId || body.p_match_id || '');
      var kind = String(body.kind || body.p_kind || '');
      var sdp = String(body.sdp || body.p_sdp || '');
      var cur = await activeFor(uid);
      if (!cur || cur.id !== matchId) {
        json(res, 404, { ok: false, error: 'match_not_found' });
        return;
      }
      var patch = {};
      if (kind === 'offer') {
        if (cur.initiator !== uid) {
          json(res, 403, { ok: false, error: 'not_initiator' });
          return;
        }
        patch.offer_sdp = sdp;
      } else if (kind === 'answer') {
        if (cur.initiator === uid) {
          json(res, 403, { ok: false, error: 'initiator_cannot_answer' });
          return;
        }
        patch.answer_sdp = sdp;
      } else {
        json(res, 400, { ok: false, error: 'bad_kind' });
        return;
      }
      await sb('/rest/v1/active_matches?id=eq.' + encodeURIComponent(matchId), {
        method: 'PATCH',
        body: patch,
      });
      json(res, 200, { ok: true });
      return;
    }

    if (action === 'add_ice') {
      var mid2 = String(body.matchId || body.p_match_id || '');
      var cand = body.candidate || body.p_candidate;
      var batch = Array.isArray(body.candidates) ? body.candidates : cand ? [cand] : [];
      var cur2 = await activeFor(uid);
      if (!cur2 || cur2.id !== mid2) {
        json(res, 404, { ok: false, error: 'match_not_found' });
        return;
      }
      if (!batch.length) {
        json(res, 200, { ok: true, skipped: true });
        return;
      }
      var field = uid === cur2.user_a ? 'ice_a' : 'ice_b';
      var list = Array.isArray(cur2[field]) ? cur2[field].slice() : [];
      for (var ci = 0; ci < batch.length; ci++) {
        if (batch[ci]) list.push(batch[ci]);
      }
      if (list.length > 40) list = list.slice(-40);
      var icePatch = {};
      icePatch[field] = list;
      await sb('/rest/v1/active_matches?id=eq.' + encodeURIComponent(mid2), {
        method: 'PATCH',
        body: icePatch,
      });
      json(res, 200, { ok: true, added: batch.length });
      return;
    }

    if (action === 'report') {
      var mid3 = String(body.matchId || body.p_match_id || '');
      var cur3 = await activeFor(uid);
      // allow report on just-ended match too
      if (!cur3 || cur3.id !== mid3) {
        var rfind = await sb(
          '/rest/v1/active_matches?id=eq.' +
            encodeURIComponent(mid3) +
            '&or=(user_a.eq.' +
            encodeURIComponent(uid) +
            ',user_b.eq.' +
            encodeURIComponent(uid) +
            ')&limit=1'
        );
        cur3 = rfind.ok && Array.isArray(rfind.data) ? rfind.data[0] : null;
      }
      if (!cur3) {
        json(res, 404, { ok: false, error: 'match_not_found' });
        return;
      }
      var reporter = uid === cur3.user_a ? cur3.username_a : cur3.username_b;
      await sb('/rest/v1/reports', {
        method: 'POST',
        body: {
          from_user: reporter,
          reported_user: String(body.reportedUser || body.p_reported_user || '').slice(0, 128),
          match_id: mid3,
          kind: 'randomcam',
          reason: String(body.reason || body.p_reason || 'abuse').slice(0, 2000),
        },
      });
      json(res, 200, { ok: true });
      return;
    }

    json(res, 400, { ok: false, error: 'unknown_action' });
  } catch (e) {
    var msg = String((e && e.message) || e || 'error');
    if (/timeout|abort/i.test(msg)) {
      json(res, 200, { ok: false, error: 'timeout', degraded: true });
      return;
    }
    json(res, 500, { ok: false, error: msg });
  }
};
