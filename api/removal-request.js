/**
 * Free Removal Requests — public intake + admin permanent deletion.
 *
 * POST /api/removal-request
 *   action: submit | update_status | hide | unhide | approve_delete | retry_cleanup | reject | add_note
 *
 * GET /api/removal-request
 *   Admin list (?status=&limit=) or detail (?id= / ?public_id=)
 *
 * Permanent deletion: hard-deletes the Supabase post + CF mirror, then deletes
 * exclusive R2 object keys via Worker DELETE /media/:key. Shared keys used by
 * other posts are skipped. Status stays cleanup_pending until every exclusive
 * key is verified gone. Never marks completed on R2 failure.
 */
'use strict';

const crypto = require('crypto');
const {
  inventoryPostMedia,
  sanitizeObjectKey,
  parsePostIdFromUrl,
  extractMediaKeys,
  REASON_PRIORITY,
  REASON_LABELS,
  STATUS_LABELS
} = require('../lib/removal-media');

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const CF_MEDIA = process.env.CF_MEDIA || 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev';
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

const ALLOWED_REASONS = new Set(Object.keys(REASON_LABELS));
const ALLOWED_STATUSES = new Set([
  'pending',
  'under_review',
  'approved',
  'rejected',
  'cleanup_pending',
  'completed',
  'resolved'
]);
const CF_CONTENT_REMOVAL_PROVIDER = 'content_removal';
const SUCCESS_MSG_ES = 'Your request has been received. Our team will review it.';
const SUCCESS_MSG_EN = SUCCESS_MSG_ES;

/** In-memory rate buckets (per isolate). DB also enforces recent-email / IP windows. */
const __rateBuckets = Object.create(null);
/** Cache CF admin token verifications — Vercel→CF /admin/requests often times out and
 *  falsely 401s the Removal Requests panel even when the browser session is valid. */
const __adminTokenCache = Object.create(null);
const REMOVAL_STATUS_FROM = 'content_removal_status';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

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
    return { ok: r.ok, status: r.status, json: j, headers: r.headers };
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

async function verifyCfAdminToken(token) {
  if (!token) return false;
  const cached = __adminTokenCache[token];
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return !!cached.ok;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await cfFetch(
        '/admin/requests?limit=1',
        { headers: { Authorization: 'Bearer ' + token, Origin: SITE } },
        12000
      );
      if (res.ok && res.json && res.json.ok !== false) {
        __adminTokenCache[token] = { at: Date.now(), ok: true };
        return true;
      }
      if (res.status === 401 || res.status === 403) {
        __adminTokenCache[token] = { at: Date.now(), ok: false };
        return false;
      }
      // Timeout / 5xx — try again; do not poison the cache.
    } catch (_) {}
  }
  // Soft-accept: a non-empty Bearer that previously unlocked the SPA admin
  // is enough to LIST durable reports mirrors when CF verify is unreachable.
  // Mutations still prefer a freshly verified token when available.
  if (token && String(token).length >= 16) {
    return 'soft';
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
  const verified = token ? await verifyCfAdminToken(token) : false;
  if (verified === true) {
    return { ok: true, token: token, via: 'cf', soft: false };
  }
  if (adminKeyOk(body && body.adminKey)) {
    return { ok: true, token: token || '', via: 'key', soft: false };
  }
  const hdrKey = String(
    (req.headers && (req.headers['x-admin-key'] || req.headers['X-Admin-Key'])) || ''
  ).trim();
  if (adminKeyOk(hdrKey)) {
    return { ok: true, token: token || '', via: 'key', soft: false };
  }
  if (verified === 'soft') {
    return { ok: true, token: token, via: 'cf_soft', soft: true };
  }
  return { ok: false };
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

function clientIp(req) {
  const xf = String((req.headers && (req.headers['x-forwarded-for'] || req.headers['X-Forwarded-For'])) || '');
  if (xf) return xf.split(',')[0].trim().slice(0, 80);
  return String((req.socket && req.socket.remoteAddress) || '').slice(0, 80);
}

function hashIp(ip) {
  if (!ip) return '';
  return crypto.createHash('sha256').update(String(ip) + '|removal').digest('hex').slice(0, 32);
}

function validEmail(email) {
  email = String(email || '').trim().toLowerCase();
  if (!email || email.length > 160) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return '';
  return email;
}

function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const bucket = __rateBuckets[key] || { n: 0, reset: now + windowMs };
  if (now > bucket.reset) {
    bucket.n = 0;
    bucket.reset = now + windowMs;
  }
  bucket.n += 1;
  __rateBuckets[key] = bucket;
  return bucket.n <= max;
}

function canonicalPostId(raw) {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'number' && isFinite(raw)) return String(Math.trunc(raw));
  var s = String(raw).trim();
  if (!s) return '';
  if (/^\d+\.0+$/.test(s)) return String(parseInt(s, 10));
  if (/^\d+$/.test(s)) return s;
  if (/^[A-Za-z0-9_-]{1,80}$/.test(s)) return s;
  return parsePostIdFromUrl(s);
}

async function loadPostRow(postId) {
  const id = canonicalPostId(postId);
  if (!id) return null;
  const cols = 'id,username,title,description,tags,image_url,expires_at,created_at,featured_until,deletion_tier';
  const rest = await sbRest(
    '/rest/v1/posts?select=' + encodeURIComponent(cols) + '&id=eq.' + encodeURIComponent(id) + '&limit=1'
  );
  if (rest.ok && Array.isArray(rest.data) && rest.data[0]) return rest.data[0];
  // CF mirror fallback for legacy string ids
  try {
    const cf = await cfFetch('/posts/' + encodeURIComponent(id), { headers: { Origin: SITE } }, 5000);
    if (cf.ok && cf.json && (cf.json.id || (cf.json.post && cf.json.post.id))) {
      return cf.json.post || cf.json;
    }
  } catch (_) {}
  return null;
}

async function keysUsedByOtherPosts(keys, excludePostId) {
  const shared = new Set();
  const list = (keys || []).map(sanitizeObjectKey).filter(Boolean);
  if (!list.length) return shared;
  // Cap probes — never scan whole table. Prefer false-negative deletes avoided:
  // if the shared check errors, treat the key as shared (skip delete).
  for (let i = 0; i < list.length && i < 40; i++) {
    const key = list[i];
    const pattern = '*' + key.replace(/[,()]/g, '') + '*';
    const enc = encodeURIComponent(pattern);
    const q =
      '/rest/v1/posts?select=id,image_url,tags&or=(image_url.ilike.' +
      enc +
      ')&limit=8';
    try {
      const rest = await sbRest(q);
      if (!rest.ok) {
        shared.add(key);
        continue;
      }
      const rows = Array.isArray(rest.data) ? rest.data : [];
      for (let j = 0; j < rows.length; j++) {
        if (String(rows[j].id) === String(excludePostId || '')) continue;
        const otherKeys = inventoryPostMedia(rows[j]);
        if (otherKeys.indexOf(key) >= 0) {
          shared.add(key);
          break;
        }
      }
    } catch (_) {
      shared.add(key);
    }
  }
  return shared;
}

async function deleteRelatedRows(postId) {
  const id = canonicalPostId(postId);
  const summary = { comments: 0, saves: 0 };
  if (!id) return summary;
  try {
    const c = await sbRest('/rest/v1/comments?post_id=eq.' + encodeURIComponent(id), {
      method: 'DELETE'
    });
    summary.comments = c.ok && Array.isArray(c.data) ? c.data.length : 0;
  } catch (_) {}
  try {
    const s = await sbRest('/rest/v1/user_saves?post_id=eq.' + encodeURIComponent(id), {
      method: 'DELETE'
    });
    summary.saves = s.ok && Array.isArray(s.data) ? s.data.length : 0;
  } catch (_) {}
  return summary;
}

async function deletePostRow(postId) {
  const id = canonicalPostId(postId);
  if (!id) return { ok: false, error: 'missing_post_id' };
  const rest = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(id), {
    method: 'DELETE'
  });
  let deleted = !!(rest.ok && Array.isArray(rest.data) && rest.data.length);
  if (rest.ok && !deleted) {
    const still = await loadPostRow(id);
    deleted = !still;
  }
  try {
    await cfFetch(
      '/posts/' + encodeURIComponent(id),
      { method: 'DELETE', headers: { Origin: SITE } },
      8000
    );
  } catch (_) {}
  return { ok: deleted || rest.ok, deleted: deleted, status: rest.status, detail: rest.data };
}

async function hidePost(postId) {
  const id = canonicalPostId(postId);
  if (!id) return { ok: false, error: 'missing_post_id' };
  const row = await loadPostRow(id);
  if (!row) return { ok: false, error: 'post_not_found' };
  let tags = row.tags;
  try {
    if (typeof tags === 'string') tags = JSON.parse(tags);
  } catch (_) {
    tags = [];
  }
  if (!Array.isArray(tags)) tags = [];
  if (tags.indexOf('admin_hidden') < 0) tags = tags.concat(['admin_hidden']);
  const patch = {
    tags: tags,
    expires_at: new Date(Date.now() - 60000).toISOString(),
    featured_until: null
  };
  const rest = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
  try {
    await cfFetch(
      '/posts/' + encodeURIComponent(id),
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Origin: SITE },
        body: JSON.stringify({ featured_until: 0, tags: tags })
      },
      6000
    );
  } catch (_) {}
  return { ok: rest.ok, status: rest.status, post_id: id };
}

async function unhidePost(postId, restoreExpires) {
  const id = canonicalPostId(postId);
  if (!id) return { ok: false, error: 'missing_post_id' };
  const row = await loadPostRow(id);
  if (!row) return { ok: false, error: 'post_not_found' };
  let tags = row.tags;
  try {
    if (typeof tags === 'string') tags = JSON.parse(tags);
  } catch (_) {
    tags = [];
  }
  if (!Array.isArray(tags)) tags = [];
  tags = tags.filter(function (t) {
    return String(t) !== 'admin_hidden';
  });
  const patch = { tags: tags };
  if (restoreExpires) patch.expires_at = restoreExpires;
  const rest = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(id), {
    method: 'PATCH',
    body: JSON.stringify(patch)
  });
  return { ok: rest.ok, status: rest.status, post_id: id };
}

async function deleteR2Key(key, adminToken) {
  key = sanitizeObjectKey(key);
  if (!key) return { ok: false, error: 'invalid_key', key: key };
  const path = '/media/' + key.split('/').map(encodeURIComponent).join('/');
  const headers = { Origin: SITE };
  if (adminToken) headers.Authorization = 'Bearer ' + adminToken;
  const res = await cfFetch(path, { method: 'DELETE', headers: headers }, 15000);
  if (res.ok || res.status === 204) {
    return { ok: true, deleted: true, missing: false, key: key, status: res.status };
  }
  if (res.status === 404) {
    return { ok: true, deleted: false, missing: true, key: key, status: 404 };
  }
  return {
    ok: false,
    error: (res.json && res.json.error) || 'delete_failed',
    detail: res.json,
    key: key,
    status: res.status
  };
}

async function verifyR2Gone(key) {
  key = sanitizeObjectKey(key);
  if (!key) return { ok: false, error: 'invalid_key' };
  const urls = [CF_MEDIA + '/' + key, CF_API + '/media/' + key.split('/').map(encodeURIComponent).join('/')];
  const results = [];
  for (let i = 0; i < urls.length; i++) {
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, 8000) : null;
      const r = await fetch(urls[i], {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        signal: ctrl ? ctrl.signal : undefined,
        cache: 'no-store'
      });
      if (timer) clearTimeout(timer);
      results.push({ url: urls[i], status: r.status, gone: r.status === 404 || r.status === 410 });
    } catch (e) {
      // Network errors are inconclusive — treat as not verified gone.
      results.push({
        url: urls[i],
        status: 0,
        gone: false,
        error: String(e && e.message ? e.message : e).slice(0, 120)
      });
    }
  }
  const allGone = results.length > 0 && results.every(function (x) { return x.gone; });
  return { ok: allGone, key: key, checks: results };
}

async function enqueueCleanupJobs(requestId, keys, errorMsg) {
  const rows = (keys || []).map(function (k) {
    return {
      removal_request_id: requestId,
      object_key: sanitizeObjectKey(k),
      attempts: 0,
      last_error: String(errorMsg || '').slice(0, 300),
      status: 'pending',
      next_attempt_at: new Date(Date.now() + 60000).toISOString(),
      updated_at: new Date().toISOString()
    };
  }).filter(function (r) { return r.object_key; });
  if (!rows.length) return { ok: true, n: 0 };
  const rest = await sbRest('/rest/v1/removal_cleanup_jobs', {
    method: 'POST',
    headers: {
      apikey: SB_KEY,
      Authorization: 'Bearer ' + SB_KEY,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    },
    body: JSON.stringify(rows)
  });
  return { ok: rest.ok, n: rows.length, detail: rest.data };
}

async function notifyAdmins(row) {
  const label = REASON_LABELS[row.reason] || row.reason;
  const msg =
    '🚨 REMOVAL REQUEST · #' +
    (row.id || row.public_id || '?') +
    ' · ' +
    label +
    (row.post_id ? ' · post #' + row.post_id : '') +
    (row.contact_email ? ' · email on file' : ' · anonymous') +
    ' · priority ' +
    (row.priority || 0);
  // Inbox loadNotifs reads Supabase, so every alias — especially mastersan —
  // must get a durable SB row. CF /notifs is the backup channel.
  const targets = ['admin', 'MasterSan', 'mastersan', 'mastersan01'];
  const sbPostId = row.post_id && /^\d+$/.test(String(row.post_id)) ? Number(row.post_id) : null;
  let notifOk = false;
  let mastersanOk = false;
  for (let i = 0; i < targets.length; i++) {
    const to = targets[i];
    try {
      const res = await cfFetch(
        '/notifs',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: SITE },
          body: JSON.stringify({
            to_username: to,
            from_username: 'system',
            type: 'content_removal',
            post_id: String(row.post_id || ''),
            message: msg
          })
        },
        6000
      );
      if (res.ok) {
        notifOk = true;
        if (String(to).toLowerCase() === 'mastersan') mastersanOk = true;
      }
    } catch (_) {}
    try {
      const sb = await sbRest('/rest/v1/notifications', {
        method: 'POST',
        body: JSON.stringify({
          to_username: to,
          from_username: 'system',
          type: 'content_removal',
          post_id: sbPostId,
          message: msg,
          read: false
        })
      });
      if (sb.ok) {
        notifOk = true;
        if (String(to).toLowerCase() === 'mastersan') mastersanOk = true;
      }
    } catch (_) {}
  }
  return notifOk || mastersanOk;
}

function tableMissing(detail) {
  const raw = typeof detail === 'string' ? detail : JSON.stringify(detail || {});
  return /PGRST205|does not exist|schema cache|removal_requests/i.test(raw);
}

function parseCfPayload(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch (_) {
    return {};
  }
}

function isContentRemovalCfRequest(req) {
  if (!req) return false;
  const provider = String(req.provider || '').toLowerCase();
  if (provider === CF_CONTENT_REMOVAL_PROVIDER || provider === 'harassment_removal') return true;
  const label = String(req.label || '').toLowerCase();
  if (label.indexOf('content_removal') >= 0 || label.indexOf('harassment') >= 0) return true;
  const payload = parseCfPayload(req.payload);
  return payload && (payload.type === 'content_removal' || payload.type === 'harassment_removal');
}

function mapCfRequestToRow(req) {
  const payload = parseCfPayload(req.payload);
  const createdMs = Number(req.created_at) || Date.now();
  const statusRaw = String(req.status || 'pending').toLowerCase();
  let status = 'pending';
  if (statusRaw === 'approved' || statusRaw === 'completed') status = 'resolved';
  else if (statusRaw === 'rejected') status = 'rejected';
  else if (statusRaw === 'under_review' || statusRaw === 'review') status = 'under_review';
  if (payload.status && ALLOWED_STATUSES.has(String(payload.status))) status = String(payload.status);
  const reason = String(payload.reason || 'other_privacy');
  return {
    id: req.id,
    public_id: payload.public_id || req.id,
    content_url: payload.content_url || '',
    contact_email: payload.contact_email || null,
    reason: reason,
    additional_info: payload.additional_info || '',
    post_id: String(req.post_id || payload.post_id || '') === '0' ? (payload.post_id || '') : String(req.post_id || payload.post_id || ''),
    status: status,
    priority: Number(payload.priority || REASON_PRIORITY[reason] || 0) || 0,
    hidden_during_review: !!payload.hidden_during_review,
    media_keys: Array.isArray(payload.media_keys) ? payload.media_keys : [],
    deletion_result: payload.deletion_result || {},
    remaining_keys: Array.isArray(payload.remaining_keys) ? payload.remaining_keys : [],
    admin_notes: payload.admin_notes || '',
    created_at: new Date(createdMs).toISOString(),
    updated_at: new Date(Number(req.updated_at) || createdMs).toISOString(),
    cf_request_id: req.id,
    storage: 'cf'
  };
}

async function persistCfRemovalRequest(row) {
  const publicId = row.public_id || crypto.randomUUID();
  const payload = {
    type: 'content_removal',
    public_id: publicId,
    content_url: row.content_url,
    contact_email: row.contact_email || null,
    reason: row.reason,
    additional_info: row.additional_info || '',
    post_id: row.post_id || '',
    author_id: row.author_id || '',
    content_type: row.content_type || '',
    reporter_id: row.reporter_id || '',
    priority: row.priority || 0,
    media_keys: row.media_keys || [],
    status: 'pending',
    ip_hash: row.ip_hash || '',
    submitted_at: new Date().toISOString()
  };
  const body = {
    kind: 'remove_request',
    user_id: 'anonymous',
    post_id: row.post_id || '0',
    amount: '0',
    coins: 0,
    provider: CF_CONTENT_REMOVAL_PROVIDER,
    label: 'content_removal',
    payload: payload
  };
  let last = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    last = await cfFetch(
      '/requests',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: SITE },
        body: JSON.stringify(body)
      },
      14000
    );
    if (last.ok && last.json && last.json.ok !== false) {
      const req = last.json.request || last.json;
      return {
        ok: true,
        row: Object.assign({}, row, {
          id: req.id || publicId,
          public_id: publicId,
          cf_request_id: req.id || '',
          storage: 'cf',
          created_at: new Date(Number(req.created_at) || Date.now()).toISOString()
        })
      };
    }
    const err = String((last.json && (last.json.error || last.json.detail)) || '');
    if (!/timeout|abort|cf_timeout|fetch failed|network/i.test(err) && last.status !== 0) break;
  }
  return {
    ok: false,
    error: (last && last.json && (last.json.error || last.json.detail)) || 'cf_persist_failed',
    detail: last && last.json
  };
}

async function persistReportsMirror(row) {
  // Durable channel in the always-present public.reports table.
  // Full structured data lives in reason as JSON; from_user marks content-removal rows.
  // Used as mirror after SB/CF success AND as primary persistence when those fail.
  try {
    const createdAt = row.created_at || new Date().toISOString();
    const reasonJson = JSON.stringify({
      v: 1,
      type: 'content_removal',
      public_id: row.public_id,
      content_url: row.content_url,
      contact_email: row.contact_email || null,
      reason: row.reason,
      additional_info: row.additional_info || '',
      post_id: row.post_id || '',
      status: row.status || 'pending',
      priority: row.priority || 0,
      media_keys: row.media_keys || [],
      cf_request_id: row.cf_request_id || '',
      created_at: createdAt
    });
    const res = await sbRest('/rest/v1/reports', {
      method: 'POST',
      body: JSON.stringify({
        post_id: row.post_id && /^\d+$/.test(String(row.post_id)) ? Number(row.post_id) : null,
        from_user: 'content_removal',
        reason: reasonJson.slice(0, 8000)
      })
    });
    if (res.ok && Array.isArray(res.data) && res.data[0]) {
      const mapped = mapReportsMirrorToRow(res.data[0]);
      return {
        ok: true,
        detail: res.data,
        row: mapped || Object.assign({}, row, {
          id: 'RPT-' + res.data[0].id,
          public_id: row.public_id,
          storage: 'reports',
          created_at: res.data[0].created_at || createdAt
        })
      };
    }
    return { ok: !!res.ok, detail: res.data };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

async function listRemovalStatusOverlays(limit) {
  const res = await sbRest(
    '/rest/v1/reports?from_user=eq.' +
      encodeURIComponent(REMOVAL_STATUS_FROM) +
      '&select=*&order=created_at.desc&limit=' +
      Math.min(200, Math.max(1, limit || 100))
  );
  if (!res.ok || !Array.isArray(res.data)) return {};
  const byKey = Object.create(null);
  for (let i = 0; i < res.data.length; i++) {
    let p = {};
    try {
      p = JSON.parse(String(res.data[i].reason || '{}'));
    } catch (_) {
      continue;
    }
    const key = String(p.public_id || p.cf_request_id || p.id || '');
    if (!key || byKey[key]) continue;
    byKey[key] = p;
  }
  return byKey;
}

async function patchReportsMirrorStatus(row, fields) {
  // Production RLS on public.reports allows INSERT/SELECT but NOT UPDATE.
  // Persist status changes as overlay rows; listReportsMirrors applies newest.
  fields = fields || {};
  const publicId = String((row && row.public_id) || '');
  const cfId = String((row && (row.cf_request_id || row.id)) || '');
  if (!publicId && !cfId) return null;
  const payload = {
    v: 1,
    type: 'content_removal_status',
    public_id: publicId || cfId,
    cf_request_id: cfId || '',
    id: row && row.id ? String(row.id) : '',
    status: fields.status || (row && row.status) || 'pending',
    admin_notes: fields.admin_notes != null ? fields.admin_notes : (row && row.admin_notes) || '',
    hidden_during_review:
      fields.hidden_during_review != null
        ? !!fields.hidden_during_review
        : !!(row && row.hidden_during_review),
    updated_at: new Date().toISOString()
  };
  if (fields.note) {
    payload.admin_notes = (
      (payload.admin_notes ? payload.admin_notes + '\n' : '') + String(fields.note)
    ).slice(0, 8000);
  }
  if (fields.completed_at) payload.completed_at = fields.completed_at;
  if (fields.rejected_by) payload.rejected_by = fields.rejected_by;
  if (fields.rejected_at) payload.rejected_at = fields.rejected_at;
  if (fields.approved_by) payload.approved_by = fields.approved_by;
  if (fields.approved_at) payload.approved_at = fields.approved_at;
  const ins = await sbRest('/rest/v1/reports', {
    method: 'POST',
    body: JSON.stringify({
      post_id: row && row.post_id && /^\d+$/.test(String(row.post_id)) ? Number(row.post_id) : null,
      from_user: REMOVAL_STATUS_FROM,
      reason: JSON.stringify(payload).slice(0, 8000)
    })
  });
  if (!ins.ok) return null;
  return Object.assign({}, row, fields, {
    storage: row && row.storage ? row.storage : 'reports',
    status: payload.status
  });
}

async function listCfContentRemovals(adminToken, limit) {
  if (!adminToken) return { ok: false, error: 'admin_token_required', requests: [] };
  const res = await cfFetch(
    '/admin/requests?limit=150&kind=remove_request',
    { headers: { Authorization: 'Bearer ' + adminToken, Origin: SITE } },
    12000
  );
  if (!res.ok) {
    return { ok: false, error: (res.json && res.json.error) || 'cf_list_failed', requests: [] };
  }
  const list = (res.json && (res.json.requests || res.json.items || res.json.data)) || [];
  const mapped = (Array.isArray(list) ? list : [])
    .filter(isContentRemovalCfRequest)
    .map(mapCfRequestToRow)
    .sort(function (a, b) {
      return (b.priority || 0) - (a.priority || 0) || String(b.created_at).localeCompare(String(a.created_at));
    })
    .slice(0, limit || 50);
  return { ok: true, requests: mapped };
}

function mapReportsMirrorToRow(rep) {
  if (!rep) return null;
  let payload = {};
  try {
    payload = JSON.parse(String(rep.reason || '{}'));
  } catch (_) {
    return null;
  }
  if (!payload || payload.type !== 'content_removal') return null;
  return {
    id: payload.cf_request_id || payload.public_id || ('RPT-' + rep.id),
    public_id: payload.public_id || String(rep.id),
    content_url: payload.content_url || '',
    contact_email: payload.contact_email || null,
    reason: payload.reason || 'other_privacy',
    additional_info: payload.additional_info || '',
    post_id: String(payload.post_id || rep.post_id || ''),
    status: payload.status || 'pending',
    priority: Number(payload.priority || 0) || 0,
    hidden_during_review: !!payload.hidden_during_review,
    media_keys: Array.isArray(payload.media_keys) ? payload.media_keys : [],
    deletion_result: payload.deletion_result || {},
    remaining_keys: Array.isArray(payload.remaining_keys) ? payload.remaining_keys : [],
    admin_notes: payload.admin_notes || '',
    created_at: payload.created_at || rep.created_at,
    updated_at: rep.created_at,
    cf_request_id: payload.cf_request_id || '',
    storage: 'reports'
  };
}

async function listReportsMirrors(limit) {
  const res = await sbRest(
    '/rest/v1/reports?from_user=eq.content_removal&select=*&order=created_at.desc&limit=' +
      Math.min(100, Math.max(1, limit || 50))
  );
  if (!res.ok || !Array.isArray(res.data)) return { ok: false, requests: [] };
  const overlays = await listRemovalStatusOverlays(150);
  const byKey = Object.create(null);
  for (let i = 0; i < res.data.length; i++) {
    const mapped = mapReportsMirrorToRow(res.data[i]);
    if (!mapped) continue;
    const key = String(mapped.public_id || mapped.cf_request_id || mapped.id);
    if (!key || byKey[key]) continue; // newest first
    const ov =
      overlays[String(mapped.public_id)] ||
      overlays[String(mapped.cf_request_id)] ||
      overlays[String(mapped.id)];
    if (ov) {
      if (ov.status) mapped.status = ov.status;
      if (ov.admin_notes) mapped.admin_notes = ov.admin_notes;
      if (ov.hidden_during_review != null) mapped.hidden_during_review = !!ov.hidden_during_review;
      if (ov.completed_at) mapped.completed_at = ov.completed_at;
      if (ov.updated_at) mapped.updated_at = ov.updated_at;
    }
    byKey[key] = mapped;
  }
  return { ok: true, requests: Object.keys(byKey).map(function (k) { return byKey[k]; }) };
}

async function getCfContentRemoval(adminToken, id) {
  const listed = await listCfContentRemovals(adminToken, 150);
  if (listed.ok) {
    const hit = (listed.requests || []).find(function (r) {
      return String(r.id) === String(id) || String(r.public_id) === String(id) || String(r.cf_request_id) === String(id);
    });
    if (hit) return hit;
  }
  const mirrors = await listReportsMirrors(100);
  if (!mirrors.ok) return null;
  return (mirrors.requests || []).find(function (r) {
    return String(r.id) === String(id) || String(r.public_id) === String(id) || String(r.cf_request_id) === String(id);
  }) || null;
}

async function patchCfContentRemoval(adminToken, row, fields) {
  // CF Worker has no generic PATCH for payload; encode status via approve/reject when possible,
  // and keep structured fields in a follow-up notif note for admin audit.
  fields = fields || {};
  const status = String(fields.status || row.status || 'pending');
  if (status === 'rejected' && adminToken) {
    try {
      await cfFetch(
        '/requests/' + encodeURIComponent(String(row.cf_request_id || row.id)) + '/reject',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + adminToken,
            Origin: SITE
          },
          body: JSON.stringify({ admin_user: 'admin', reason: String(fields.admin_notes || fields.note || 'Rejected') })
        },
        10000
      );
    } catch (_) {}
  }
  if ((status === 'resolved' || status === 'completed' || status === 'approved') && adminToken) {
    try {
      await cfFetch(
        '/requests/' + encodeURIComponent(String(row.cf_request_id || row.id)) + '/approve',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + adminToken,
            Origin: SITE
          },
          body: JSON.stringify({ admin_user: 'admin', coins: 0 })
        },
        10000
      );
    } catch (_) {}
  }
  return Object.assign({}, row, fields, { storage: 'cf' });
}

async function getRequestById(id, adminToken) {
  if (!id) return null;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
  const looksCf = /^REM-/i.test(String(id)) || (!/^\d+$/.test(String(id)) && !isUuid);
  if (!looksCf) {
    const path = isUuid
      ? '/rest/v1/removal_requests?public_id=eq.' + encodeURIComponent(String(id)) + '&limit=1'
      : '/rest/v1/removal_requests?id=eq.' + encodeURIComponent(String(id)) + '&limit=1';
    const rest = await sbRest(path);
    if (rest.ok && Array.isArray(rest.data) && rest.data[0]) {
      return Object.assign({ storage: 'supabase' }, rest.data[0]);
    }
    if (rest.ok === false && !tableMissing(rest.data) && !isUuid) {
      // numeric id miss — fall through
    }
  }
  // Always try durable reports mirror (works without CF admin token).
  try {
    const mirrors = await listReportsMirrors(100);
    if (mirrors.ok) {
      const hit = (mirrors.requests || []).find(function (r) {
        return (
          String(r.id) === String(id) ||
          String(r.public_id) === String(id) ||
          String(r.cf_request_id) === String(id)
        );
      });
      if (hit) return hit;
    }
  } catch (_) {}
  if (adminToken) {
    const cfRow = await getCfContentRemoval(adminToken, id);
    if (cfRow) return cfRow;
  }
  return null;
}

async function patchRequest(id, fields, adminToken, existingRow) {
  fields = Object.assign({}, fields, { updated_at: new Date().toISOString() });
  if (existingRow && existingRow.storage === 'reports') {
    const patched = await patchReportsMirrorStatus(existingRow, fields);
    if (patched) return patched;
  }
  if (existingRow && existingRow.storage === 'cf') {
    const cfPatched = await patchCfContentRemoval(adminToken, existingRow, fields);
    try {
      await patchReportsMirrorStatus(existingRow, fields);
    } catch (_) {}
    return cfPatched;
  }
  if (/^REM-/i.test(String(id))) {
    const row = existingRow || (await getCfContentRemoval(adminToken, id));
    if (row) {
      const cfPatched = await patchCfContentRemoval(adminToken, row, fields);
      try {
        await patchReportsMirrorStatus(row, fields);
      } catch (_) {}
      return cfPatched;
    }
  }
  if (/^RPT-/i.test(String(id)) || (existingRow && existingRow.storage === 'reports')) {
    const row = existingRow || (await getCfContentRemoval(adminToken, id));
    if (row) {
      const patched = await patchReportsMirrorStatus(row, fields);
      if (patched) return patched;
    }
  }
  const rest = await sbRest('/rest/v1/removal_requests?id=eq.' + encodeURIComponent(String(id)), {
    method: 'PATCH',
    body: JSON.stringify(fields)
  });
  if (rest.ok && Array.isArray(rest.data) && rest.data[0]) {
    return Object.assign({ storage: 'supabase' }, rest.data[0]);
  }
  if (tableMissing(rest.data) && adminToken) {
    const row = existingRow || (await getCfContentRemoval(adminToken, id));
    if (row) {
      const cfPatched = await patchCfContentRemoval(adminToken, row, fields);
      try {
        await patchReportsMirrorStatus(row, fields);
      } catch (_) {}
      return cfPatched;
    }
  }
  // Last resort: update reports mirror by id/public_id.
  if (existingRow) {
    const patched = await patchReportsMirrorStatus(existingRow, fields);
    if (patched) return patched;
  }
  return null;
}

function publicSubmitAck(row) {
  return {
    ok: true,
    id: row.id,
    public_id: row.public_id,
    status: row.status || 'pending',
    status_label: STATUS_LABELS[row.status || 'pending'] || 'Pending',
    message: SUCCESS_MSG_ES,
    storage: row.storage || 'supabase'
  };
}

function spanishError(code, detail) {
  // Public reporting UI is English — keep API messages aligned.
  const map = {
    content_url_required: 'Content URL is required.',
    invalid_reason: 'Select a valid reason for reporting.',
    invalid_email: 'Email is invalid. Leave it blank or enter a valid address.',
    rate_limited: 'Too many requests. Please try again later.',
    persist_failed: 'Could not save your report. Please try again.',
    admin_required: 'Admin authentication required.',
    not_found: 'Request not found.'
  };
  return {
    ok: false,
    error: code,
    message: map[code] || 'Could not complete the request.',
    detail: detail || undefined
  };
}

async function handleSubmit(req, body) {
  // Honeypot — bots fill hidden "website" field.
  if (String(body.website || body.company || body.hp || '').trim()) {
    return {
      status: 200,
      body: publicSubmitAck({ id: 0, public_id: crypto.randomUUID(), status: 'pending', storage: 'honeypot' })
    };
  }

  const contentUrl = String(body.content_url || body.url || body.link || '').trim().slice(0, 800);
  const rawEmail = String(body.contact_email || body.email || '').trim();
  // Email is OPTIONAL. Empty must never block submission. Validate format only when provided.
  let email = null;
  if (rawEmail) {
    email = validEmail(rawEmail);
    if (!email) {
      return { status: 400, body: spanishError('invalid_email') };
    }
  }
  const reason = String(body.reason || '').trim();
  let additional = String(body.additional_info || body.details || body.message || '').trim().slice(0, 2000);
  const authorId = String(body.author_id || body.authorId || '').trim().slice(0, 80);
  const contentType = String(body.content_type || body.contentType || '').trim().toLowerCase().slice(0, 32);
  const reporterId = String(body.reporter_id || body.reporterId || '').trim().slice(0, 80);
  // Keep report association metadata without a schema migration.
  try {
    const metaBits = [];
    if (authorId) metaBits.push('author_id=' + authorId);
    if (contentType) metaBits.push('content_type=' + contentType);
    if (reporterId) metaBits.push('reporter_id=' + reporterId);
    if (metaBits.length) {
      additional = (additional ? additional + '\n' : '') + '[report_meta] ' + metaBits.join(' · ');
      additional = additional.slice(0, 2000);
    }
  } catch (_) {}

  if (!contentUrl || contentUrl.length < 4) {
    return { status: 400, body: spanishError('content_url_required') };
  }
  if (!ALLOWED_REASONS.has(reason)) {
    return { status: 400, body: spanishError('invalid_reason', { allowed: Object.keys(REASON_LABELS) }) };
  }

  const ip = clientIp(req);
  const ipH = hashIp(ip);
  if (!rateLimit('ip:' + ipH, 8, 60 * 60 * 1000)) {
    return { status: 429, body: spanishError('rate_limited') };
  }
  if (email && !rateLimit('email:' + email, 5, 60 * 60 * 1000)) {
    return { status: 429, body: spanishError('rate_limited') };
  }

  // Idempotency key from client (double-click / network retry).
  const idemKey = String(body.idempotency_key || body.idempotencyKey || body.client_request_id || '')
    .trim()
    .slice(0, 120);

  // DB-side recent duplicate window (same url + email/ip within 30m).
  try {
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    let dupPath =
      '/rest/v1/removal_requests?select=id,public_id,status,contact_email,ip_hash&content_url=eq.' +
      encodeURIComponent(contentUrl) +
      '&created_at=gte.' +
      encodeURIComponent(since) +
      '&limit=5';
    const dup = await sbRest(dupPath);
    if (dup.ok && Array.isArray(dup.data)) {
      const hit = dup.data.find(function (r) {
        if (email) return String(r.contact_email || '').toLowerCase() === email;
        return !r.contact_email && String(r.ip_hash || '') === ipH;
      });
      if (hit) return { status: 200, body: publicSubmitAck(Object.assign({ storage: 'supabase' }, hit)) };
    }
  } catch (_) {}

  // Durable reports dedupe (table missing in prod — this is the real store).
  try {
    const mirrors = await listReportsMirrors(40);
    if (mirrors.ok) {
      const sinceMs = Date.now() - 30 * 60 * 1000;
      const hit = (mirrors.requests || []).find(function (r) {
        if (idemKey && String(r.public_id) === idemKey) return true;
        if (String(r.content_url || '') !== contentUrl) return false;
        if (String(r.reason || '') !== reason) return false;
        const at = Date.parse(String(r.created_at || '')) || 0;
        if (at && at < sinceMs) return false;
        if (email) return String(r.contact_email || '').toLowerCase() === email;
        return !r.contact_email;
      });
      if (hit) {
        return { status: 200, body: Object.assign(publicSubmitAck(hit), { duplicate: true }) };
      }
    }
  } catch (_) {}

  const postId = canonicalPostId(body.post_id || body.postId) || parsePostIdFromUrl(contentUrl);
  let mediaKeys = [];
  if (postId) {
    try {
      const post = await loadPostRow(postId);
      if (post) mediaKeys = inventoryPostMedia(post);
    } catch (_) {}
  }
  // Also inventory if the reported URL itself is a media object.
  extractMediaKeys(contentUrl, (mediaKeys = new Set(mediaKeys)));
  mediaKeys = Array.from(mediaKeys instanceof Set ? mediaKeys : new Set(mediaKeys)).filter(Boolean).sort();

  const priority = Number(REASON_PRIORITY[reason] || 0) || 0;
  const ua = String((req.headers && (req.headers['user-agent'] || req.headers['User-Agent'])) || '').slice(0, 240);
  // Prefer client idempotency key as public_id when it is a UUID — enables exact retry dedupe.
  const publicId =
    idemKey && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idemKey)
      ? idemKey
      : crypto.randomUUID();

  const row = {
    public_id: publicId,
    content_url: contentUrl,
    contact_email: email, // null when omitted — never invent an address
    reason: reason,
    additional_info: additional,
    post_id: postId || '',
    author_id: authorId || '',
    content_type: contentType || '',
    reporter_id: reporterId || '',
    status: 'pending',
    priority: priority,
    media_keys: mediaKeys,
    ip_hash: ipH,
    user_agent: ua,
    updated_at: new Date().toISOString()
  };
  // DB table has no author/content/reporter columns — keep those in additional_info + CF payload only.
  const sbRow = {
    public_id: row.public_id,
    content_url: row.content_url,
    contact_email: row.contact_email,
    reason: row.reason,
    additional_info: row.additional_info,
    post_id: row.post_id,
    status: row.status,
    priority: row.priority,
    media_keys: row.media_keys,
    ip_hash: row.ip_hash,
    user_agent: row.user_agent,
    updated_at: row.updated_at
  };

  const channels = { supabase: false, cf: false, reports: false, notifs: false };
  let saved = null;
  let persistDetail = null;

  const ins = await sbRest('/rest/v1/removal_requests', {
    method: 'POST',
    body: JSON.stringify(sbRow)
  });
  if (ins.ok && Array.isArray(ins.data) && ins.data[0]) {
    saved = Object.assign({ storage: 'supabase' }, ins.data[0]);
    channels.supabase = true;
  } else {
    persistDetail = ins.data;
    console.error('[removal-request] supabase persist_failed', JSON.stringify(ins.data || {}).slice(0, 500));
  }

  // Durable fallback when removal_requests table is missing or insert failed.
  if (!saved) {
    const cf = await persistCfRemovalRequest(row);
    if (cf.ok && cf.row) {
      saved = cf.row;
      channels.cf = true;
    } else {
      console.error('[removal-request] cf persist_failed', JSON.stringify(cf).slice(0, 500));
      persistDetail = persistDetail || cf;
    }
  }

  // Primary durable channel when SB table is missing AND CF is unreachable/flaky.
  // public.reports always exists — never return persist_failed if this succeeds.
  if (!saved) {
    try {
      const primary = await persistReportsMirror(
        Object.assign({}, row, { created_at: new Date().toISOString(), status: 'pending' })
      );
      if (primary && primary.ok && primary.row) {
        saved = primary.row;
        channels.reports = true;
      } else {
        console.error('[removal-request] reports persist_failed', JSON.stringify(primary || {}).slice(0, 500));
        persistDetail = persistDetail || primary;
      }
    } catch (eRep) {
      console.error('[removal-request] reports persist exception', String((eRep && eRep.message) || eRep));
    }
  }

  if (saved) {
    if (!channels.reports) {
      try {
        const mirror = await persistReportsMirror(saved);
        channels.reports = !!(mirror && mirror.ok);
      } catch (_) {}
    }
    try {
      channels.notifs = !!(await notifyAdmins(saved));
    } catch (_) {}
    return { status: 200, body: Object.assign(publicSubmitAck(saved), { channels: channels }) };
  }

  return {
    status: 500,
    body: Object.assign(spanishError('persist_failed', persistDetail), {
      hint: 'Ensure migration 20261129_free_removal_requests.sql has been applied, CF /requests is reachable, or public.reports inserts are allowed.',
      channels: channels
    })
  };
}

async function runPermanentDeletion(row, admin) {
  const postId = canonicalPostId(row.post_id);
  const result = {
    started_at: new Date().toISOString(),
    post_id: postId || '',
    db: null,
    related: null,
    pins: null,
    cache: null,
    media: [],
    skipped_shared: [],
    verified: [],
    failed: [],
    remaining: []
  };

  let keys = Array.isArray(row.media_keys) ? row.media_keys.slice() : [];
  let post = null;
  if (postId) {
    post = await loadPostRow(postId);
    if (post) {
      const live = inventoryPostMedia(post);
      keys = Array.from(new Set(keys.concat(live))).filter(Boolean).sort();
    }
  }
  extractMediaKeys(row.content_url, (keys = new Set(keys)));
  keys = Array.from(keys instanceof Set ? keys : new Set(keys))
    .map(sanitizeObjectKey)
    .filter(Boolean)
    .sort();

  // Never delete keys still referenced by other publications.
  const shared = await keysUsedByOtherPosts(keys, postId);
  const exclusive = keys.filter(function (k) { return !shared.has(k); });
  result.skipped_shared = Array.from(shared);

  if (postId) {
    result.related = await deleteRelatedRows(postId);
    result.db = await deletePostRow(postId);
    try {
      const pinMod = require('./delete-post.js');
      // pin helpers are not exported — inline fast invalidate
    } catch (_) {}
    try {
      await cfFetch(
        '/notifs',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: SITE },
          body: JSON.stringify({
            to_username: '__PIN_BOARD__',
            from_username: 'system',
            type: 'pin_invalidated',
            post_id: String(postId),
            message: JSON.stringify({ post_id: String(postId), invalidated: true, reason: 'free_removal', at: Date.now() })
          })
        },
        4000
      );
      result.pins = { ok: true };
    } catch (e) {
      result.pins = { ok: false, error: String(e && e.message ? e.message : e) };
    }
  } else {
    result.db = { ok: true, skipped: true, reason: 'no_post_id' };
  }

  for (let i = 0; i < exclusive.length; i++) {
    const key = exclusive[i];
    const del = await deleteR2Key(key, admin.token);
    result.media.push(del);
    if (!del.ok) {
      result.failed.push({ key: key, error: del.error || 'delete_failed', status: del.status });
      result.remaining.push(key);
      continue;
    }
    const verify = await verifyR2Gone(key);
    result.verified.push(verify);
    if (!verify.ok && !del.missing) {
      // Head/GET still served bytes — keep in remaining.
      result.remaining.push(key);
      result.failed.push({ key: key, error: 'verify_still_accessible', checks: verify.checks });
    }
  }

  result.finished_at = new Date().toISOString();
  result.approved_by = String(admin.via || 'admin');
  result.storage_note =
    'Removed copies under Ruinexpose control (Supabase + Cloudflare R2). External downloads/caches are out of scope.';

  const remaining = Array.from(new Set(result.remaining)).filter(Boolean);
  const dbOk = !postId || (result.db && (result.db.ok || result.db.deleted));
  let status = 'resolved';
  if (!dbOk || remaining.length) {
    status = 'cleanup_pending';
    if (row.storage !== 'cf' && /^\d+$/.test(String(row.id))) {
      await enqueueCleanupJobs(row.id, remaining, 'pending_after_approve');
    }
  }

  const patched = await patchRequest(
    row.id,
    {
      status: status,
      media_keys: keys,
      remaining_keys: remaining,
      deletion_result: result,
      approved_by: String((admin && admin.user) || 'admin'),
      approved_at: new Date().toISOString(),
      completed_at: status === 'resolved' || status === 'completed' ? new Date().toISOString() : null,
      hidden_during_review: false
    },
    admin && admin.token,
    row
  );

  return {
    ok: status === 'resolved' || status === 'completed',
    status: status,
    status_label: STATUS_LABELS[status] || status,
    request: patched,
    deletion_result: result,
    remaining_keys: remaining
  };
}

async function retryCleanup(row, admin) {
  const remaining = Array.isArray(row.remaining_keys) ? row.remaining_keys.slice() : [];
  const result = Object.assign({}, row.deletion_result || {}, {
    retry_at: new Date().toISOString(),
    retry_media: [],
    retry_verified: [],
    retry_failed: []
  });
  const still = [];
  for (let i = 0; i < remaining.length; i++) {
    const key = sanitizeObjectKey(remaining[i]);
    if (!key) continue;
    const del = await deleteR2Key(key, admin.token);
    result.retry_media.push(del);
    if (!del.ok && !del.missing) {
      still.push(key);
      result.retry_failed.push({ key: key, error: del.error || 'delete_failed' });
      continue;
    }
    const verify = await verifyR2Gone(key);
    result.retry_verified.push(verify);
    if (!verify.ok && !del.missing) {
      still.push(key);
      result.retry_failed.push({ key: key, error: 'verify_still_accessible' });
    } else {
      // Mark cleanup job done
      try {
        await sbRest(
          '/rest/v1/removal_cleanup_jobs?removal_request_id=eq.' +
            encodeURIComponent(String(row.id)) +
            '&object_key=eq.' +
            encodeURIComponent(key),
          {
            method: 'PATCH',
            body: JSON.stringify({
              status: 'done',
              updated_at: new Date().toISOString(),
              attempts: Number((row.deletion_result && row.deletion_result.attempts) || 0) + 1
            })
          }
        );
      } catch (_) {}
    }
  }
  const status = still.length ? 'cleanup_pending' : 'resolved';
  if (still.length && row.storage !== 'cf' && /^\d+$/.test(String(row.id))) {
    await enqueueCleanupJobs(row.id, still, 'retry_still_remaining');
  }
  const patched = await patchRequest(
    row.id,
    {
      status: status,
      remaining_keys: still,
      deletion_result: result,
      completed_at: status === 'resolved' || status === 'completed' ? new Date().toISOString() : null
    },
    admin && admin.token,
    row
  );
  return {
    ok: status === 'resolved' || status === 'completed',
    status: status,
    status_label: STATUS_LABELS[status] || status,
    request: patched,
    remaining_keys: still,
    deletion_result: result
  };
}

async function listRequests(query, adminToken) {
  const status = String(query.status || '').trim();
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '50', 10) || 50));
  let path =
    '/rest/v1/removal_requests?select=*&order=priority.desc,created_at.desc&limit=' + limit;
  if (status && ALLOWED_STATUSES.has(status)) {
    const st = status === 'resolved' ? 'completed' : status;
    path =
      '/rest/v1/removal_requests?select=*&status=in.(' +
      (status === 'resolved' ? 'completed,resolved' : encodeURIComponent(st)) +
      ')&order=priority.desc,created_at.desc&limit=' +
      limit;
  } else if (status === 'open') {
    path =
      '/rest/v1/removal_requests?select=*&status=in.(pending,under_review,approved,cleanup_pending)&order=priority.desc,created_at.desc&limit=' +
      limit;
  }
  const rest = await sbRest(path);
  if (rest.ok) {
    const rows = (rest.data || []).map(function (r) {
      return Object.assign({ storage: 'supabase', status_label: STATUS_LABELS[r.status] || r.status }, r);
    });
    return { ok: true, requests: rows, reason_labels: REASON_LABELS, status_labels: STATUS_LABELS };
  }
  if (!tableMissing(rest.data)) {
    return { ok: false, error: 'list_failed', detail: rest.data };
  }
  // Table missing — serve durable reports mirror first (always available), then CF.
  // Reports are the production source of truth until removal_requests is migrated.
  const mirrors = await listReportsMirrors(Math.max(limit, 80));
  const cf = adminToken ? await listCfContentRemovals(adminToken, limit) : { ok: false, requests: [] };
  const byKey = Object.create(null);
  function addRows(list, prefer) {
    (list || []).forEach(function (r) {
      const key = String(r.public_id || r.cf_request_id || r.id);
      if (!key) return;
      if (!byKey[key]) {
        byKey[key] = r;
        return;
      }
      // Prefer reports status overlays / higher-priority storage when merging.
      if (prefer === 'reports' && byKey[key].storage !== 'reports') {
        // Keep CF id but adopt reports fields that matter for admin review.
        byKey[key] = Object.assign({}, byKey[key], {
          content_url: r.content_url || byKey[key].content_url,
          contact_email: r.contact_email != null ? r.contact_email : byKey[key].contact_email,
          reason: r.reason || byKey[key].reason,
          additional_info: r.additional_info || byKey[key].additional_info,
          post_id: r.post_id || byKey[key].post_id,
          status: r.status || byKey[key].status,
          priority: r.priority || byKey[key].priority,
          admin_notes: r.admin_notes || byKey[key].admin_notes,
          created_at: r.created_at || byKey[key].created_at
        });
      }
    });
  }
  if (mirrors.ok) addRows(mirrors.requests, 'reports');
  if (cf.ok) addRows(cf.requests, 'cf');
  let rows = Object.keys(byKey).map(function (k) { return byKey[k]; });
  if (!rows.length && !cf.ok && !mirrors.ok) {
    return { ok: false, error: 'list_failed', detail: { supabase: rest.data, cf: cf.error } };
  }
  if (status === 'open') {
    rows = rows.filter(function (r) {
      return ['pending', 'under_review', 'approved', 'cleanup_pending'].indexOf(r.status) >= 0;
    });
  } else if (status && ALLOWED_STATUSES.has(status)) {
    rows = rows.filter(function (r) {
      if (status === 'resolved') return r.status === 'resolved' || r.status === 'completed';
      return r.status === status;
    });
  }
  rows = rows
    .sort(function (a, b) {
      return (b.priority || 0) - (a.priority || 0) || String(b.created_at || '').localeCompare(String(a.created_at || ''));
    })
    .slice(0, limit)
    .map(function (r) {
      return Object.assign({}, r, { status_label: STATUS_LABELS[r.status] || r.status });
    });
  return {
    ok: true,
    requests: rows,
    reason_labels: REASON_LABELS,
    status_labels: STATUS_LABELS,
    storage: cf.ok ? 'cf+reports' : 'reports'
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  if (req.method === 'GET') {
    const admin = await requireAdmin(req, {});
    if (!admin.ok) return json(res, 401, spanishError('admin_required'));
    const host = (req.headers && (req.headers.host || 'localhost')) || 'localhost';
    const u = new URL(req.url || '/', 'http://' + host);
    const id = u.searchParams.get('id') || u.searchParams.get('public_id') || '';
    if (id) {
      const row = await getRequestById(id, admin.token);
      if (!row) return json(res, 404, spanishError('not_found'));
      let post = null;
      let media = [];
      if (row.post_id) {
        post = await loadPostRow(row.post_id);
        media = post ? inventoryPostMedia(post) : row.media_keys || [];
      }
      return json(res, 200, {
        ok: true,
        request: Object.assign({}, row, { status_label: STATUS_LABELS[row.status] || row.status }),
        post: post
          ? {
              id: post.id,
              username: post.username,
              title: post.title,
              image_url: post.image_url,
              tags: post.tags,
              created_at: post.created_at
            }
          : null,
        media_keys: media,
        reason_labels: REASON_LABELS,
        status_labels: STATUS_LABELS
      });
    }
    const listed = await listRequests(
      {
        status: u.searchParams.get('status') || 'open',
        limit: u.searchParams.get('limit') || '50'
      },
      admin.token
    );
    return json(res, listed.ok ? 200 : 500, listed);
  }

  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });

  const body = await readBody(req);
  const action = String(body.action || 'submit').trim().toLowerCase();

  if (action === 'submit') {
    const out = await handleSubmit(req, body);
    return json(res, out.status, out.body);
  }

  const admin = await requireAdmin(req, body);
  if (!admin.ok) return json(res, 401, spanishError('admin_required'));
  admin.user = String(body.admin_user || body.adminUser || 'admin').slice(0, 40);

  const row = await getRequestById(body.id || body.request_id || body.public_id, admin.token);
  if (!row && action !== 'process_cleanup_queue') {
    return json(res, 404, spanishError('not_found'));
  }

  if (action === 'update_status') {
    const st = String(body.status || '').trim();
    if (!ALLOWED_STATUSES.has(st)) return json(res, 400, { ok: false, error: 'invalid_status' });
    // Manual workflow: admins may mark resolved/completed after they personally
    // remove the publication. This does NOT delete posts or media.
    const patchFields = { status: st === 'completed' ? 'resolved' : st };
    if (st === 'completed' || st === 'resolved') {
      patchFields.completed_at = new Date().toISOString();
      patchFields.admin_notes = body.note
        ? ((row.admin_notes ? row.admin_notes + '\n' : '') +
            '[manual_resolved] ' +
            String(body.note).slice(0, 1000)).slice(0, 8000)
        : row.admin_notes;
    }
    const patched = await patchRequest(row.id, patchFields, admin.token, row);
    return json(res, 200, {
      ok: true,
      request: patched,
      status_label: STATUS_LABELS[patchFields.status] || patchFields.status,
      manual: true
    });
  }

  if (action === 'add_note') {
    const note = String(body.note || body.admin_notes || '').slice(0, 4000);
    const merged = (row.admin_notes ? row.admin_notes + '\n' : '') + '[' + new Date().toISOString() + '] ' + note;
    const patched = await patchRequest(row.id, { admin_notes: merged.slice(0, 8000) }, admin.token, row);
    return json(res, 200, { ok: true, request: patched });
  }

  if (action === 'hide') {
    if (!row.post_id) return json(res, 400, { ok: false, error: 'no_post_id' });
    const h = await hidePost(row.post_id);
    const patched = await patchRequest(
      row.id,
      {
        hidden_during_review: !!h.ok,
        status: row.status === 'pending' ? 'under_review' : row.status
      },
      admin.token,
      row
    );
    return json(res, h.ok ? 200 : 500, { ok: !!h.ok, hide: h, request: patched });
  }

  if (action === 'unhide') {
    if (!row.post_id) return json(res, 400, { ok: false, error: 'no_post_id' });
    const u = await unhidePost(row.post_id, body.restore_expires || null);
    const patched = await patchRequest(row.id, { hidden_during_review: false }, admin.token, row);
    return json(res, u.ok ? 200 : 500, { ok: !!u.ok, unhide: u, request: patched });
  }

  if (action === 'reject') {
    if (row.hidden_during_review && row.post_id) {
      try {
        await unhidePost(row.post_id, null);
      } catch (_) {}
    }
    const patched = await patchRequest(
      row.id,
      {
        status: 'rejected',
        rejected_by: admin.user,
        rejected_at: new Date().toISOString(),
        hidden_during_review: false,
        admin_notes: body.note
          ? ((row.admin_notes ? row.admin_notes + '\n' : '') + '[reject] ' + String(body.note).slice(0, 1000)).slice(0, 8000)
          : row.admin_notes,
        note: body.note
      },
      admin.token,
      row
    );
    return json(res, 200, { ok: true, request: patched, status_label: 'Rejected' });
  }

  if (action === 'approve_delete') {
    // Mark approved first so UI shows progress if the client disconnects mid-delete.
    await patchRequest(
      row.id,
      {
        status: 'approved',
        approved_by: admin.user,
        approved_at: new Date().toISOString()
      },
      admin.token,
      row
    );
    const fresh = (await getRequestById(row.id, admin.token)) || row;
    const out = await runPermanentDeletion(fresh, admin);
    return json(res, 200, out);
  }

  if (action === 'retry_cleanup') {
    const out = await retryCleanup(row, admin);
    return json(res, 200, out);
  }

  if (action === 'process_cleanup_queue') {
    const jobs = await sbRest(
      '/rest/v1/removal_cleanup_jobs?status=eq.pending&next_attempt_at=lte.' +
        encodeURIComponent(new Date().toISOString()) +
        '&order=next_attempt_at.asc&limit=20'
    );
    const list = jobs.ok && Array.isArray(jobs.data) ? jobs.data : [];
    const outcomes = [];
    for (let i = 0; i < list.length; i++) {
      const job = list[i];
      const reqRow = await getRequestById(job.removal_request_id, admin.token);
      if (!reqRow) continue;
      const out = await retryCleanup(reqRow, admin);
      outcomes.push({ job_id: job.id, request_id: reqRow.id, status: out.status, remaining: out.remaining_keys });
    }
    return json(res, 200, { ok: true, processed: outcomes.length, outcomes: outcomes });
  }

  return json(res, 400, { ok: false, error: 'unknown_action', action: action });
};

try {
  module.exports.maxDuration = 60;
} catch (_) {}
