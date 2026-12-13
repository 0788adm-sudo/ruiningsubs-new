/**
 * RandomCam guest/auth proxy — join/next/leave/signal/report/turn.
 * Guests (no Supabase session) are allowed while testing; matching uses
 * service role against waiting_queue / active_matches.
 *
 * POST /api/randomcam  { action, guestId?, username?, ... }
 * Authorization: Bearer <supabase jwt> optional
 */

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

function sbKey() {
  return SUPABASE_SERVICE || SUPABASE_ANON;
}

async function sb(path, opts) {
  opts = opts || {};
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
  });
  var text = await r.text();
  var data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = { raw: text };
  }
  return { ok: r.ok, status: r.status, data: data };
}

async function authUser(token) {
  if (!token) return null;
  try {
    var r = await fetch(SUPABASE_URL + '/auth/v1/user', {
      headers: { apikey: SUPABASE_ANON, Authorization: 'Bearer ' + token },
      cache: 'no-store',
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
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

async function purgeStale() {
  var cutoff = new Date(Date.now() - 45000).toISOString();
  await sb('/rest/v1/waiting_queue?heartbeat_at=lt.' + encodeURIComponent(cutoff), {
    method: 'DELETE',
    prefer: 'return=minimal',
  });
  // Zombie matches (no SDP / never connected) leave both sides on a black screen.
  var zombieCut = new Date(Date.now() - 20000).toISOString();
  await sb(
    '/rest/v1/active_matches?status=eq.active&offer_sdp=is.null&created_at=lt.' +
      encodeURIComponent(zombieCut),
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        status: 'ended',
        ended_at: new Date().toISOString(),
        ended_by: null,
      },
    }
  );
  // Offer without answer for too long = dead peer / lost signaling.
  var halfOpenCut = new Date(Date.now() - 30000).toISOString();
  await sb(
    '/rest/v1/active_matches?status=eq.active&answer_sdp=is.null&offer_sdp=not.is.null&created_at=lt.' +
      encodeURIComponent(halfOpenCut),
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        status: 'ended',
        ended_at: new Date().toISOString(),
        ended_by: null,
      },
    }
  );
  var staleCut = new Date(Date.now() - 90000).toISOString();
  await sb(
    '/rest/v1/active_matches?status=eq.active&created_at=lt.' + encodeURIComponent(staleCut),
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        status: 'ended',
        ended_at: new Date().toISOString(),
        ended_by: null,
      },
    }
  );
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
  await purgeStale();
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

async function lobbyCounts() {
  // Soft cleanup so zombie rows don't inflate the public counter.
  try {
    await purgeStale();
  } catch (e) {}

  var cutoff = new Date(Date.now() - 45000).toISOString();
  var waiting = await sb(
    '/rest/v1/waiting_queue?status=eq.waiting&heartbeat_at=gt.' +
      encodeURIComponent(cutoff) +
      '&select=user_id'
  );
  var searching =
    waiting.ok && Array.isArray(waiting.data) ? waiting.data.length : 0;

  // Total connected = people searching OR already in a call.
  // Count every active match as 2 people (do NOT use matchLooksAlive here —
  // that filter is for resume/join and was zeroing the counter mid-call).
  var matches = await sb('/rest/v1/active_matches?status=eq.active&select=id');
  var pairs =
    matches.ok && Array.isArray(matches.data) ? matches.data.length : 0;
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
  var r = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + apiToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ttl: ttl }),
    cache: 'no-store',
  });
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

  // Public lobby counter — no auth required (service role preferred for accurate counts).
  if (action === 'lobby') {
    if (!SUPABASE_SERVICE) {
      json(res, 200, { ok: true, searching: 0, live: 0, online: 0, limited: true });
      return;
    }
    try {
      json(res, 200, await lobbyCounts());
    } catch (e) {
      json(res, 500, { ok: false, error: String((e && e.message) || e || 'error') });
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
      await purgeStale();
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
      var cur2 = await activeFor(uid);
      if (!cur2 || cur2.id !== mid2) {
        json(res, 404, { ok: false, error: 'match_not_found' });
        return;
      }
      if (!cand) {
        json(res, 200, { ok: true, skipped: true });
        return;
      }
      var field = uid === cur2.user_a ? 'ice_a' : 'ice_b';
      var list = Array.isArray(cur2[field]) ? cur2[field].slice() : [];
      list.push(cand);
      if (list.length > 40) list = list.slice(-40);
      var icePatch = {};
      icePatch[field] = list;
      await sb('/rest/v1/active_matches?id=eq.' + encodeURIComponent(mid2), {
        method: 'PATCH',
        body: icePatch,
      });
      json(res, 200, { ok: true });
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
    json(res, 500, { ok: false, error: String((e && e.message) || e || 'error') });
  }
};
