/**
 * P0 emergency — global auth session invalidation (ONE-TIME recovery).
 *
 * POST /api/session-reset
 * Headers: Authorization: Bearer <cf_admin_token>
 * Body: { "confirm": "RESET_ALL_SESSIONS", "dry_run": false }
 *
 * What this does:
 *  - Revokes Supabase Auth refresh sessions for every auth user (best-effort).
 *  - Logs processed / succeeded / failed counts.
 *
 * What this NEVER does:
 *  - Delete auth.users / profiles / posts / messages / notifications
 *  - Reset coins, XP, purchases, or passwords
 *  - Expose the service role key to the client
 *
 * Strategies (in order):
 *  1) RPC public.rs_emergency_revoke_all_sessions() if migration applied
 *  2) Per-user POST /auth/v1/admin/users/:id/logout (hosted GoTrue)
 *  3) Per-user DELETE /auth/v1/admin/users/:id/sessions (fallback)
 *
 * Client-side session epoch (index.html / app.js) still forces local logout
 * even when server revoke is partial — access JWTs remain valid until exp.
 */
const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';

let createClient = null;
try {
  createClient = require('@supabase/supabase-js').createClient;
} catch (_) {
  createClient = null;
}

const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';

const SB_SERVICE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  '';

const SESSION_EPOCH =
  process.env.RS_SESSION_EPOCH ||
  '202611292230';

const CONFIRM = 'RESET_ALL_SESSIONS';
const PER_PAGE = 200;
const CONCURRENCY = 8;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

function json(res, status, body) {
  res.statusCode = status;
  Object.entries(cors).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(body));
}

function bearerToken(req) {
  const h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    const chunks = [];
    req.on('data', function (c) {
      chunks.push(c);
    });
    req.on('end', function () {
      try {
        const raw = Buffer.concat(chunks).toString('utf8') || '{}';
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

async function cfFetch(path, opts) {
  const r = await fetch(CF_API + path, Object.assign({ cache: 'no-store' }, opts || {}));
  let j = {};
  try {
    j = await r.json();
  } catch (_) {
    j = {};
  }
  return { ok: r.ok, status: r.status, json: j };
}

async function verifyAdminToken(token) {
  if (!token) return false;
  const res = await cfFetch('/admin/requests?limit=1', {
    headers: { Authorization: 'Bearer ' + token, Origin: SITE }
  });
  return !!(res.ok && res.json && res.json.ok !== false);
}

function hasServiceRole() {
  if (!SB_SERVICE) return false;
  try {
    const parts = String(SB_SERVICE).split('.');
    if (parts.length < 2) return /service_role/i.test(SB_SERVICE);
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return String(payload.role || '') === 'service_role';
  } catch (_) {
    return SB_SERVICE.length > 80;
  }
}

function authHeaders() {
  return {
    apikey: SB_SERVICE,
    Authorization: 'Bearer ' + SB_SERVICE,
    Accept: 'application/json',
    'Content-Type': 'application/json'
  };
}

async function listUsersPage(page) {
  const url =
    SB_URL +
    '/auth/v1/admin/users?page=' +
    encodeURIComponent(String(page)) +
    '&per_page=' +
    encodeURIComponent(String(PER_PAGE));
  const r = await fetch(url, { headers: authHeaders(), cache: 'no-store' });
  const text = await r.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (_) {
    data = { raw: text.slice(0, 200) };
  }
  const total = parseInt(r.headers.get('x-total-count') || '0', 10) || 0;
  const users = Array.isArray(data && data.users) ? data.users : Array.isArray(data) ? data : [];
  return { ok: r.ok, status: r.status, users: users, total: total, error: r.ok ? null : text.slice(0, 240) };
}

async function revokeUserSessions(userId) {
  const id = String(userId || '');
  if (!id) return { ok: false, method: 'none', error: 'missing_id' };

  // Hosted GoTrue accepts admin logout-by-id (403 not_admin without service role).
  const attempts = [
    { method: 'POST', path: '/auth/v1/admin/users/' + encodeURIComponent(id) + '/logout' },
    { method: 'DELETE', path: '/auth/v1/admin/users/' + encodeURIComponent(id) + '/sessions' },
    { method: 'POST', path: '/auth/v1/admin/users/' + encodeURIComponent(id) + '/sessions' }
  ];

  let last = { ok: false, method: 'none', status: 0, error: 'no_attempt' };
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    try {
      const r = await fetch(SB_URL + a.path, {
        method: a.method,
        headers: authHeaders(),
        cache: 'no-store',
        body: a.method === 'GET' ? undefined : '{}'
      });
      const text = await r.text().catch(function () {
        return '';
      });
      // 404 user / 200 / 204 = success for our purposes. 401/403 = hard fail.
      if (r.ok || r.status === 204 || r.status === 404) {
        return { ok: true, method: a.method + ' ' + a.path, status: r.status };
      }
      last = {
        ok: false,
        method: a.method + ' ' + a.path,
        status: r.status,
        error: text.slice(0, 160)
      };
      // If route missing, try next. If forbidden, stop early.
      if (r.status === 401 || r.status === 403) break;
    } catch (e) {
      last = { ok: false, method: a.method + ' ' + a.path, error: String(e && e.message || e) };
    }
  }
  return last;
}

async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      out[i] = await fn(items[i], i);
    }
  }
  const n = Math.max(1, Math.min(limit, items.length || 1));
  const workers = [];
  for (let w = 0; w < n; w++) workers.push(worker());
  await Promise.all(workers);
  return out;
}

async function tryRpcRevoke(client) {
  if (!client) return null;
  try {
    const res = await client.rpc('rs_emergency_revoke_all_sessions');
    if (res.error) {
      return { ok: false, error: res.error.message || String(res.error) };
    }
    return { ok: true, data: res.data };
  } catch (e) {
    return { ok: false, error: String(e && e.message || e) };
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  // Public probe — epoch only, no secrets, no mutation.
  if (req.method === 'GET') {
    return json(res, 200, {
      ok: true,
      action: 'session_reset_probe',
      session_epoch: SESSION_EPOCH,
      confirm_required: CONFIRM,
      service_role_configured: hasServiceRole(),
      note: 'POST with admin Bearer + confirm to revoke server sessions. Client epoch clears local auth on deploy.'
    });
  }

  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });

  const token = bearerToken(req);
  let adminOk = false;
  try {
    adminOk = await verifyAdminToken(token);
  } catch (_) {
    adminOk = false;
  }
  if (!adminOk) return json(res, 401, { ok: false, error: 'admin_required' });

  let body = {};
  try {
    body = await readBody(req);
  } catch (_) {
    body = {};
  }

  if (String(body.confirm || '') !== CONFIRM) {
    return json(res, 400, {
      ok: false,
      error: 'confirm_required',
      hint: 'Send JSON { "confirm": "RESET_ALL_SESSIONS" }'
    });
  }

  if (!hasServiceRole()) {
    return json(res, 503, {
      ok: false,
      error: 'service_role_missing',
      session_epoch: SESSION_EPOCH,
      note: 'Set SUPABASE_SERVICE_ROLE_KEY on the server. Client epoch still forces local re-login on deploy.'
    });
  }

  const dryRun = !!(body.dry_run || body.dryRun);
  const startedAt = new Date().toISOString();
  const summary = {
    ok: false,
    dry_run: dryRun,
    session_epoch: SESSION_EPOCH,
    started_at: startedAt,
    strategy: null,
    users_seen: 0,
    sessions_processed: 0,
    succeeded: 0,
    failed: 0,
    failures: [],
    data_preserved: true,
    deleted_users: false,
    deleted_profiles: false,
    passwords_changed: false
  };

  // Strategy 1 — SQL RPC (preferred when migration applied).
  let client = null;
  try {
    if (createClient) {
      client = createClient(SB_URL, SB_SERVICE, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
    }
  } catch (_) {
    client = null;
  }

  if (!dryRun) {
    const rpc = await tryRpcRevoke(client);
    if (rpc && rpc.ok) {
      summary.ok = true;
      summary.strategy = 'rpc_rs_emergency_revoke_all_sessions';
      summary.rpc = rpc.data;
      summary.finished_at = new Date().toISOString();
      console.log('[session-reset]', JSON.stringify(summary));
      return json(res, 200, summary);
    }
    if (rpc && rpc.error && !/could not find|does not exist|PGRST202|42883/i.test(String(rpc.error))) {
      summary.strategy = 'rpc_failed';
      summary.rpc_error = rpc.error;
    }
  }

  // Strategy 2/3 — paginate auth users and revoke sessions per id.
  summary.strategy = dryRun ? 'dry_run_list_users' : 'admin_logout_per_user';
  let page = 1;
  let totalHint = null;
  const allIds = [];

  while (page < 500) {
    const batch = await listUsersPage(page);
    if (!batch.ok) {
      summary.error = 'list_users_failed';
      summary.detail = batch.error;
      summary.status = batch.status;
      console.warn('[session-reset] list failed', batch.status, batch.error);
      return json(res, 502, summary);
    }
    if (totalHint == null && batch.total) totalHint = batch.total;
    const ids = (batch.users || [])
      .map(function (u) {
        return u && u.id;
      })
      .filter(Boolean);
    if (!ids.length) break;
    for (let i = 0; i < ids.length; i++) allIds.push(ids[i]);
    if (ids.length < PER_PAGE) break;
    page += 1;
  }

  summary.users_seen = allIds.length;
  summary.auth_users_total_hint = totalHint;

  if (dryRun) {
    summary.ok = true;
    summary.sessions_processed = allIds.length;
    summary.finished_at = new Date().toISOString();
    console.log('[session-reset]', JSON.stringify(summary));
    return json(res, 200, summary);
  }

  const results = await mapPool(allIds, CONCURRENCY, async function (id) {
    const r = await revokeUserSessions(id);
    return Object.assign({ id: id }, r);
  });

  summary.sessions_processed = results.length;
  for (let i = 0; i < results.length; i++) {
    if (results[i] && results[i].ok) summary.succeeded += 1;
    else {
      summary.failed += 1;
      if (summary.failures.length < 25) {
        summary.failures.push({
          id: results[i] && results[i].id,
          status: results[i] && results[i].status,
          error: results[i] && results[i].error,
          method: results[i] && results[i].method
        });
      }
    }
  }

  summary.ok = summary.failed === 0 || summary.succeeded > 0;
  summary.finished_at = new Date().toISOString();
  console.log('[session-reset]', JSON.stringify({
    ok: summary.ok,
    users_seen: summary.users_seen,
    succeeded: summary.succeeded,
    failed: summary.failed,
    strategy: summary.strategy
  }));
  return json(res, summary.ok ? 200 : 207, summary);
};
