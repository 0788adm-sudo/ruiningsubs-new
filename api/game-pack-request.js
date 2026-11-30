/**
 * Games Requests — external PayPal/Throne pack claims (NOT Coins purchases).
 *
 * POST /api/game-pack-request
 *   action: submit | list | approve | reject
 *
 * Durable storage (production currently lacks dedicated tables):
 *   1) public.reports  from_user='game_pack_request' (JSON in reason)
 *   2) Cloudflare /requests via /api/admin-request kinds
 *   3) notifications fan-out for admin inbox
 *
 * Coins pack buys must use /api/game-play action=buy_pack — they never create
 * a pending Games Request.
 */
'use strict';

const crypto = require('crypto');

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
const SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

const GAME_PACK_USES = Number(process.env.GAME_PACK_USES || 10) || 10;
const LIVE_GAMES = { roulette: 1, dice: 1, tic_tac_toe: 1 };
const FROM_USER = 'game_pack_request';
const STATUS_FROM = 'game_pack_status';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

const __adminTokenCache = Object.create(null);
const __idemCache = Object.create(null);

function json(res, status, body) {
  res.statusCode = status;
  Object.entries(cors).forEach(function (kv) {
    res.setHeader(kv[0], kv[1]);
  });
  res.end(JSON.stringify(body));
}

function bearerToken(req) {
  const h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8') || '{}';
  try {
    return JSON.parse(raw);
  } catch (_) {
    return {};
  }
}

function walletUser(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .slice(0, 40);
}

function normalizeGame(game) {
  game = String(game || 'roulette').toLowerCase().trim();
  if (game === 'triki') return 'tic_tac_toe';
  if (!LIVE_GAMES[game]) return 'roulette';
  return game;
}

function packKind(game) {
  game = normalizeGame(game);
  if (game === 'dice') return 'dice_pack_request';
  if (game === 'tic_tac_toe') return 'tic_tac_toe_pack_request';
  return 'roulette_pack_request';
}

function unitLabel(game) {
  game = normalizeGame(game);
  if (game === 'dice') return 'rolls';
  if (game === 'tic_tac_toe') return 'games';
  return 'spins';
}

function gameName(game) {
  game = normalizeGame(game);
  if (game === 'dice') return 'Exposure Dice';
  if (game === 'tic_tac_toe') return 'Tic-Tac-Toe';
  return 'Ruin Roulette';
}

async function cfFetch(path, opts, timeoutMs) {
  const ms = timeoutMs == null ? 12000 : Number(timeoutMs) || 12000;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, ms);
  try {
    const init = Object.assign({ cache: 'no-store' }, opts || {});
    if (ctrl) init.signal = ctrl.signal;
    const r = await fetch(CF_API + path, init);
    let j = {};
    try {
      j = await r.json();
    } catch (_) {
      j = {};
    }
    return { ok: r.ok, status: r.status, json: j };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      json: { error: 'cf_timeout', detail: String(e && e.message ? e.message : e) }
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function sbRest(path, opts) {
  if (!SB_URL || !SB_KEY) return { ok: false, status: 0, data: { error: 'missing_sb' } };
  const r = await fetch(
    SB_URL + path,
    Object.assign(
      {
        headers: {
          apikey: SB_KEY,
          Authorization: 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        cache: 'no-store'
      },
      opts || {}
    )
  );
  const text = await r.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { ok: r.ok, status: r.status, data: data };
}

async function verifyCfAdminToken(token) {
  if (!token) return false;
  const cached = __adminTokenCache[token];
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return !!cached.ok;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await cfFetch(
        '/admin/requests?limit=1',
        { headers: { Authorization: 'Bearer ' + token, Origin: SITE } },
        10000
      );
      if (res.ok && res.json && res.json.ok !== false) {
        __adminTokenCache[token] = { at: Date.now(), ok: true };
        return true;
      }
      if (res.status === 401 || res.status === 403) {
        __adminTokenCache[token] = { at: Date.now(), ok: false };
        return false;
      }
    } catch (_) {}
  }
  return false;
}

function adminKeyOk(provided) {
  const expected = String(process.env.ADMIN_KEY || process.env.RUIN_ADMIN_KEY || '').trim();
  if (!expected) return false;
  return String(provided || '').trim() === expected;
}

async function requireAdmin(req, body) {
  const token = bearerToken(req);
  if (token && (await verifyCfAdminToken(token))) {
    return { ok: true, token: token, via: 'cf' };
  }
  if (adminKeyOk(body && body.adminKey)) {
    return { ok: true, token: token || '', via: 'key' };
  }
  const hdrKey = String(
    (req.headers && (req.headers['x-admin-key'] || req.headers['X-Admin-Key'])) || ''
  ).trim();
  if (adminKeyOk(hdrKey)) {
    return { ok: true, token: token || '', via: 'key' };
  }
  return { ok: false };
}

function mapReportRow(rep) {
  if (!rep) return null;
  let payload = {};
  try {
    payload = JSON.parse(String(rep.reason || '{}'));
  } catch (_) {
    return null;
  }
  if (!payload || payload.type !== 'game_pack_request') return null;
  return {
    id: payload.request_id || ('GPR-' + rep.id),
    report_id: rep.id,
    request_id: payload.request_id || ('GPR-' + rep.id),
    user_id: payload.user_id || payload.user || '',
    username: payload.username || payload.user || payload.user_id || '',
    game: normalizeGame(payload.game || 'roulette'),
    game_name: payload.game_name || gameName(payload.game),
    package: payload.package || ('10 ' + unitLabel(payload.game)),
    uses: Number(payload.uses || GAME_PACK_USES) || GAME_PACK_USES,
    provider: payload.provider || 'external',
    amount: payload.amount || '$5',
    status: payload.status || 'pending',
    account_type: payload.account_type || '',
    idempotency_key: payload.idempotency_key || '',
    cf_request_id: payload.cf_request_id || '',
    approved_by: payload.approved_by || '',
    approved_at: payload.approved_at || null,
    rejected_by: payload.rejected_by || '',
    rejected_at: payload.rejected_at || null,
    created_at: payload.created_at || rep.created_at,
    updated_at: payload.updated_at || rep.created_at,
    storage: 'reports'
  };
}

async function listStatusOverlays(limit) {
  const res = await sbRest(
    '/rest/v1/reports?from_user=eq.' +
      encodeURIComponent(STATUS_FROM) +
      '&select=*&order=created_at.desc&limit=' +
      Math.min(200, Math.max(1, limit || 100))
  );
  if (!res.ok || !Array.isArray(res.data)) return {};
  const byId = Object.create(null);
  for (let i = 0; i < res.data.length; i++) {
    let p = {};
    try {
      p = JSON.parse(String(res.data[i].reason || '{}'));
    } catch (_) {
      continue;
    }
    const rid = String(p.request_id || '');
    if (!rid || byId[rid]) continue;
    byId[rid] = p;
  }
  return byId;
}

async function listGameRequests(status, limit) {
  const res = await sbRest(
    '/rest/v1/reports?from_user=eq.' +
      encodeURIComponent(FROM_USER) +
      '&select=*&order=created_at.desc&limit=' +
      Math.min(100, Math.max(1, limit || 50))
  );
  if (!res.ok || !Array.isArray(res.data)) {
    return { ok: false, error: 'list_failed', detail: res.data, requests: [] };
  }
  const overlays = await listStatusOverlays(150);
  const byKey = Object.create(null);
  for (let i = 0; i < res.data.length; i++) {
    const row = mapReportRow(res.data[i]);
    if (!row) continue;
    const key = String(row.request_id);
    if (byKey[key]) continue; // newest first
    const ov = overlays[key];
    if (ov) {
      if (ov.status) row.status = ov.status;
      if (ov.approved_by) row.approved_by = ov.approved_by;
      if (ov.approved_at) row.approved_at = ov.approved_at;
      if (ov.rejected_by) row.rejected_by = ov.rejected_by;
      if (ov.rejected_at) row.rejected_at = ov.rejected_at;
      if (ov.updated_at) row.updated_at = ov.updated_at;
    }
    byKey[key] = row;
  }
  let rows = Object.keys(byKey).map(function (k) { return byKey[k]; });
  const st = String(status || 'open').toLowerCase();
  if (st === 'open' || st === 'pending') {
    rows = rows.filter(function (r) { return r.status === 'pending'; });
  } else if (st === 'all') {
    // keep all
  } else if (st) {
    rows = rows.filter(function (r) { return r.status === st; });
  }
  rows.sort(function (a, b) {
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
  return { ok: true, requests: rows.slice(0, limit || 50) };
}

async function findByRequestId(requestId) {
  const listed = await listGameRequests('all', 100);
  if (!listed.ok) return null;
  return (listed.requests || []).find(function (r) {
    return String(r.request_id) === String(requestId) || String(r.id) === String(requestId);
  }) || null;
}

async function persistReport(payload) {
  const res = await sbRest('/rest/v1/reports', {
    method: 'POST',
    body: JSON.stringify({
      post_id: null,
      from_user: FROM_USER,
      reason: JSON.stringify(payload).slice(0, 8000)
    })
  });
  if (res.ok && Array.isArray(res.data) && res.data[0]) {
    return { ok: true, row: mapReportRow(res.data[0]) };
  }
  return { ok: false, detail: res.data };
}

async function persistStatusOverlay(requestId, fields) {
  const payload = Object.assign(
    {
      v: 1,
      type: 'game_pack_status',
      request_id: requestId,
      updated_at: new Date().toISOString()
    },
    fields || {}
  );
  const res = await sbRest('/rest/v1/reports', {
    method: 'POST',
    body: JSON.stringify({
      post_id: null,
      from_user: STATUS_FROM,
      reason: JSON.stringify(payload).slice(0, 8000)
    })
  });
  return { ok: !!res.ok, detail: res.data };
}

async function fanoutNotifs(user, kind, requestId, message, payload) {
  const targets = ['admin', 'MasterSan', 'mastersan', 'mastersan01'];
  let ok = false;
  for (let i = 0; i < targets.length; i++) {
    try {
      const cf = await cfFetch(
        '/notifs',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: SITE },
          body: JSON.stringify({
            to_username: targets[i],
            from_username: user,
            type: kind,
            post_id: requestId,
            message: message
          })
        },
        6000
      );
      if (cf.ok) ok = true;
    } catch (_) {}
    try {
      const sb = await sbRest('/rest/v1/notifications', {
        method: 'POST',
        body: JSON.stringify({
          to_username: targets[i],
          from_username: user,
          type: kind,
          message: JSON.stringify(
            Object.assign({}, payload || {}, { message: message, request_id: requestId })
          ).slice(0, 500),
          read: false,
          created_at: new Date().toISOString()
        })
      });
      if (sb.ok) ok = true;
    } catch (_) {}
  }
  return ok;
}

async function createCfRequest(body) {
  const payload = {
    kind: body.kind,
    user_id: body.user,
    amount: body.amount || '$5',
    coins: 0,
    post_id: body.request_id,
    provider: body.provider || 'external',
    label: body.label || '',
    payload: body.payload || {}
  };
  let last = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    last = await cfFetch(
      '/requests',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: SITE },
        body: JSON.stringify(payload)
      },
      14000
    );
    if (last.ok && last.json && last.json.ok !== false) return last;
    const err = String((last.json && (last.json.error || last.json.detail)) || '');
    if (!/timeout|abort|cf_timeout|fetch failed|network/i.test(err) && last.status !== 0) break;
  }
  return last;
}

async function grantPackViaGamePlay(admin, row) {
  const body = {
    action: 'grant_pack',
    game: row.game,
    target_user: row.user_id || row.username,
    user: row.user_id || row.username,
    request_id: row.request_id,
    play_id: row.request_id,
    provider: row.provider || 'external'
  };
  // Call grantGamePack logic by invoking the same worker path the SPA uses.
  // Inline require of game-play is heavy; hit CF board via local helper instead.
  const gamePlay = require('./game-play.js');
  // game-play exports only the handler — synthesize an internal POST.
  return new Promise(function (resolve) {
    const req = {
      method: 'POST',
      headers: {
        authorization: admin.token ? 'Bearer ' + admin.token : '',
        'content-type': 'application/json'
      },
      body: body,
      async *[Symbol.asyncIterator]() {}
    };
    const chunks = [];
    const res = {
      statusCode: 200,
      setHeader: function () {},
      end: function (s) {
        try {
          resolve(JSON.parse(s || '{}'));
        } catch (_) {
          resolve({ ok: false, error: 'grant_parse_failed' });
        }
      }
    };
    Promise.resolve(gamePlay(req, res)).catch(function (e) {
      resolve({ ok: false, error: String((e && e.message) || e) });
    });
  });
}

async function handleSubmit(body) {
  const user = walletUser(body.user || body.user_id || body.username);
  if (!user || user === 'guest' || user === 'anon') {
    return { status: 401, body: { ok: false, error: 'login_required' } };
  }
  const game = normalizeGame(body.game || 'roulette');
  const provider = String(body.provider || 'external').toLowerCase().slice(0, 40);
  const amount = String(body.amount || '$5').slice(0, 40);
  const uses = Number(body.uses || body.spins || GAME_PACK_USES) || GAME_PACK_USES;
  const idem =
    String(body.idempotency_key || body.request_id || body.ref || '').trim().slice(0, 120) ||
    ('gp_' + game.slice(0, 4) + '_' + Date.now().toString(36) + '_' + crypto.randomBytes(3).toString('hex'));

  const cacheKey = [user.toLowerCase(), game, provider, idem].join('|');
  if (__idemCache[cacheKey] && Date.now() - __idemCache[cacheKey].at < 30 * 60 * 1000) {
    return { status: 200, body: Object.assign({ ok: true, duplicate: true }, __idemCache[cacheKey].body) };
  }

  // Dedupe against durable reports (same idempotency_key or recent same user+game+provider).
  try {
    const existing = await listGameRequests('all', 80);
    if (existing.ok) {
      const hit = (existing.requests || []).find(function (r) {
        if (String(r.idempotency_key || '') === idem) return true;
        if (String(r.request_id) === idem) return true;
        return false;
      });
      if (hit) {
        const out = { ok: true, duplicate: true, request: hit, request_id: hit.request_id };
        __idemCache[cacheKey] = { at: Date.now(), body: out };
        return { status: 200, body: out };
      }
    }
  } catch (_) {}

  const requestId = idem;
  const acct = String(body.account_type || (/^anon_/i.test(user) ? 'anonymous' : 'registered'));
  const createdAt = new Date().toISOString();
  const kind = packKind(game);
  const payload = {
    v: 1,
    type: 'game_pack_request',
    request_id: requestId,
    idempotency_key: idem,
    user: user,
    user_id: user,
    username: user,
    game: game,
    game_name: gameName(game),
    package: '10 ' + unitLabel(game),
    uses: uses,
    spins: uses,
    provider: provider,
    amount: amount,
    status: 'pending',
    account_type: acct,
    anonymous_user_id: String(body.anonymous_user_id || body.anon_id || '').slice(0, 80),
    created_at: createdAt,
    message:
      String(gameName(game)).toUpperCase() +
      ' PACK · @' +
      user +
      ' · ' +
      acct +
      ' · ' +
      provider +
      ' ' +
      amount +
      ' · ' +
      unitLabel(game) +
      ' ×' +
      uses +
      ' · request ' +
      requestId
  };

  const channels = { reports: false, cf: false, notifs: false };
  const report = await persistReport(payload);
  if (!report.ok || !report.row) {
    return {
      status: 500,
      body: { ok: false, error: 'persist_failed', detail: report.detail, channels: channels }
    };
  }
  channels.reports = true;

  try {
    const cf = await createCfRequest({
      kind: kind,
      user: user,
      amount: amount,
      provider: provider,
      request_id: requestId,
      label: gameName(game) + ' 10 ' + unitLabel(game),
      payload: payload
    });
    if (cf && cf.ok && cf.json && cf.json.ok !== false) {
      channels.cf = true;
      const req = cf.json.request || cf.json;
      if (req && req.id) {
        payload.cf_request_id = String(req.id);
        try {
          await persistStatusOverlay(requestId, { cf_request_id: String(req.id), status: 'pending' });
        } catch (_) {}
      }
    }
  } catch (_) {}

  try {
    channels.notifs = !!(await fanoutNotifs(user, kind, requestId, payload.message, payload));
  } catch (_) {}

  const out = {
    ok: true,
    request_id: requestId,
    request: report.row,
    status: 'pending',
    channels: channels,
    message: 'PAYMENT UNDER REVIEW — admin will unlock ' + uses + ' ' + unitLabel(game) + ' after verified payment'
  };
  __idemCache[cacheKey] = { at: Date.now(), body: out };
  return { status: 200, body: out };
}

async function handleApprove(admin, body) {
  const requestId = String(body.request_id || body.id || body.ref || '').trim();
  if (!requestId) return { status: 400, body: { ok: false, error: 'missing_request_id' } };
  const row = await findByRequestId(requestId);
  if (!row) return { status: 404, body: { ok: false, error: 'not_found' } };
  if (row.status === 'approved') {
    return {
      status: 200,
      body: { ok: true, reused: true, status: 'approved', request: row, spins_granted: 0 }
    };
  }
  if (row.status === 'rejected') {
    return { status: 409, body: { ok: false, error: 'already_rejected', request: row } };
  }

  const grant = await grantPackViaGamePlay(admin, row);
  if (!grant || !grant.ok) {
    return {
      status: 502,
      body: { ok: false, error: (grant && grant.error) || 'grant_failed', detail: grant }
    };
  }

  const approvedBy = String(body.admin_user || admin.user || 'admin').slice(0, 40);
  const approvedAt = new Date().toISOString();
  await persistStatusOverlay(requestId, {
    status: 'approved',
    approved_by: approvedBy,
    approved_at: approvedAt,
    game: row.game,
    user: row.user_id || row.username
  });

  return {
    status: 200,
    body: {
      ok: true,
      status: 'approved',
      reused: !!grant.reused,
      request_id: requestId,
      user: row.user_id || row.username,
      game: row.game,
      spins_granted: grant.reused ? 0 : Number(grant.spins_granted || GAME_PACK_USES) || GAME_PACK_USES,
      pack_spins: grant.pack_spins,
      approved_by: approvedBy,
      approved_at: approvedAt
    }
  };
}

async function handleReject(admin, body) {
  const requestId = String(body.request_id || body.id || body.ref || '').trim();
  if (!requestId) return { status: 400, body: { ok: false, error: 'missing_request_id' } };
  const row = await findByRequestId(requestId);
  if (!row) return { status: 404, body: { ok: false, error: 'not_found' } };
  if (row.status === 'approved') {
    return { status: 409, body: { ok: false, error: 'already_approved', request: row } };
  }
  if (row.status === 'rejected') {
    return { status: 200, body: { ok: true, reused: true, status: 'rejected', request: row } };
  }

  // Soft-reject via game-play reject_pack when admin token available.
  try {
    const gamePlay = require('./game-play.js');
    await new Promise(function (resolve) {
      const req = {
        method: 'POST',
        headers: {
          authorization: admin.token ? 'Bearer ' + admin.token : '',
          'content-type': 'application/json'
        },
        body: {
          action: 'reject_pack',
          game: row.game,
          target_user: row.user_id || row.username,
          user: row.user_id || row.username,
          request_id: requestId,
          reason: String(body.reason || body.note || 'rejected')
        },
        async *[Symbol.asyncIterator]() {}
      };
      const res = {
        statusCode: 200,
        setHeader: function () {},
        end: function () { resolve(); }
      };
      Promise.resolve(gamePlay(req, res)).catch(function () { resolve(); });
    });
  } catch (_) {}

  const rejectedBy = String(body.admin_user || admin.user || 'admin').slice(0, 40);
  const rejectedAt = new Date().toISOString();
  await persistStatusOverlay(requestId, {
    status: 'rejected',
    rejected_by: rejectedBy,
    rejected_at: rejectedAt,
    reason: String(body.reason || body.note || 'rejected').slice(0, 500)
  });

  return {
    status: 200,
    body: {
      ok: true,
      status: 'rejected',
      request_id: requestId,
      user: row.user_id || row.username,
      game: row.game,
      rejected_by: rejectedBy,
      rejected_at: rejectedAt
    }
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  if (req.method === 'GET') {
    const admin = await requireAdmin(req, {});
    if (!admin.ok) return json(res, 401, { ok: false, error: 'admin_required' });
    const host = (req.headers && (req.headers.host || 'localhost')) || 'localhost';
    const u = new URL(req.url || '/', 'http://' + host);
    const listed = await listGameRequests(u.searchParams.get('status') || 'open', u.searchParams.get('limit') || 50);
    return json(res, listed.ok ? 200 : 500, listed);
  }

  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });

  const body = await readBody(req);
  const action = String(body.action || 'submit').trim().toLowerCase();

  if (action === 'submit' || action === 'claim' || action === 'i_paid') {
    const out = await handleSubmit(body);
    return json(res, out.status, out.body);
  }

  const admin = await requireAdmin(req, body);
  if (!admin.ok) return json(res, 401, { ok: false, error: 'admin_required' });
  admin.user = String(body.admin_user || body.adminUser || 'admin').slice(0, 40);

  if (action === 'list') {
    const listed = await listGameRequests(body.status || 'open', body.limit || 50);
    return json(res, listed.ok ? 200 : 500, listed);
  }
  if (action === 'approve' || action === 'grant') {
    const out = await handleApprove(admin, body);
    return json(res, out.status, out.body);
  }
  if (action === 'reject' || action === 'dismiss') {
    const out = await handleReject(admin, body);
    return json(res, out.status, out.body);
  }

  return json(res, 400, { ok: false, error: 'unknown_action', action: action });
};

try {
  module.exports.maxDuration = 30;
} catch (_) {}
