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
  REASON_LABELS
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
  'completed'
]);

/** In-memory rate buckets (per isolate). DB also enforces recent-email / IP windows. */
const __rateBuckets = Object.create(null);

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
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await cfFetch(
        '/admin/requests?limit=1',
        { headers: { Authorization: 'Bearer ' + token, Origin: SITE } },
        6000
      );
      if (res.ok && res.json && res.json.ok !== false) return true;
      if (res.status === 401 || res.status === 403) return false;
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
    '🚨 FREE REMOVAL · #' +
    row.id +
    ' · ' +
    label +
    (row.post_id ? ' · post #' + row.post_id : '') +
    ' · priority ' +
    (row.priority || 0);
  const targets = ['admin', 'MasterSan', 'mastersan'];
  for (let i = 0; i < targets.length; i++) {
    try {
      await cfFetch(
        '/notifs',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: SITE },
          body: JSON.stringify({
            to_username: targets[i],
            from_username: 'system',
            type: 'free_removal',
            post_id: String(row.post_id || ''),
            message: msg
          })
        },
        6000
      );
    } catch (_) {}
  }
  try {
    await sbRest('/rest/v1/notifications', {
      method: 'POST',
      body: JSON.stringify({
        to_username: 'admin',
        from_username: 'system',
        type: 'free_removal',
        post_id: row.post_id || null,
        message: msg,
        read: false
      })
    });
  } catch (_) {}
}

async function getRequestById(id) {
  if (!id) return null;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id));
  const path = isUuid
    ? '/rest/v1/removal_requests?public_id=eq.' + encodeURIComponent(String(id)) + '&limit=1'
    : '/rest/v1/removal_requests?id=eq.' + encodeURIComponent(String(id)) + '&limit=1';
  const rest = await sbRest(path);
  if (rest.ok && Array.isArray(rest.data) && rest.data[0]) return rest.data[0];
  return null;
}

async function patchRequest(id, fields) {
  fields = Object.assign({}, fields, { updated_at: new Date().toISOString() });
  const rest = await sbRest('/rest/v1/removal_requests?id=eq.' + encodeURIComponent(String(id)), {
    method: 'PATCH',
    body: JSON.stringify(fields)
  });
  if (rest.ok && Array.isArray(rest.data) && rest.data[0]) return rest.data[0];
  return null;
}

function publicSubmitAck(row) {
  return {
    ok: true,
    id: row.id,
    public_id: row.public_id,
    status: row.status,
    message:
      'Your removal request has been received. Our team will review it as soon as possible. Requests involving non-consensual intimate content, blackmail or threats receive priority attention.'
  };
}

async function handleSubmit(req, body) {
  // Honeypot — bots fill hidden "website" field.
  if (String(body.website || body.company || body.hp || '').trim()) {
    return { status: 200, body: { ok: true, id: 0, public_id: crypto.randomUUID(), status: 'pending', message: publicSubmitAck({ id: 0, public_id: crypto.randomUUID(), status: 'pending' }).message } };
  }

  const contentUrl = String(body.content_url || body.url || body.link || '').trim().slice(0, 800);
  const email = validEmail(body.contact_email || body.email);
  const reason = String(body.reason || '').trim();
  const additional = String(body.additional_info || body.details || body.message || '').trim().slice(0, 2000);

  if (!contentUrl || contentUrl.length < 4) {
    return { status: 400, body: { ok: false, error: 'content_url_required' } };
  }
  if (!email) {
    return { status: 400, body: { ok: false, error: 'contact_email_required' } };
  }
  if (!ALLOWED_REASONS.has(reason)) {
    return { status: 400, body: { ok: false, error: 'invalid_reason', allowed: Object.keys(REASON_LABELS) } };
  }

  const ip = clientIp(req);
  const ipH = hashIp(ip);
  if (!rateLimit('ip:' + ipH, 8, 60 * 60 * 1000)) {
    return { status: 429, body: { ok: false, error: 'rate_limited' } };
  }
  if (!rateLimit('email:' + email, 5, 60 * 60 * 1000)) {
    return { status: 429, body: { ok: false, error: 'rate_limited' } };
  }

  // DB-side recent duplicate window (same email + url within 30m).
  try {
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const dup = await sbRest(
      '/rest/v1/removal_requests?select=id,public_id,status&contact_email=eq.' +
        encodeURIComponent(email) +
        '&content_url=eq.' +
        encodeURIComponent(contentUrl) +
        '&created_at=gte.' +
        encodeURIComponent(since) +
        '&limit=1'
    );
    if (dup.ok && Array.isArray(dup.data) && dup.data[0]) {
      return { status: 200, body: publicSubmitAck(dup.data[0]) };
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

  const row = {
    content_url: contentUrl,
    contact_email: email,
    reason: reason,
    additional_info: additional,
    post_id: postId || '',
    status: 'pending',
    priority: priority,
    media_keys: mediaKeys,
    ip_hash: ipH,
    user_agent: ua,
    updated_at: new Date().toISOString()
  };

  const ins = await sbRest('/rest/v1/removal_requests', {
    method: 'POST',
    body: JSON.stringify(row)
  });
  if (!ins.ok || !Array.isArray(ins.data) || !ins.data[0]) {
    return {
      status: 500,
      body: {
        ok: false,
        error: 'persist_failed',
        detail: ins.data,
        hint: 'Ensure migration 20261129_free_removal_requests.sql has been applied.'
      }
    };
  }
  const saved = ins.data[0];
  try {
    await notifyAdmins(saved);
  } catch (_) {}
  return { status: 200, body: publicSubmitAck(saved) };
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
  let status = 'completed';
  if (!dbOk || remaining.length) {
    status = 'cleanup_pending';
    await enqueueCleanupJobs(row.id, remaining, 'pending_after_approve');
  }

  const patched = await patchRequest(row.id, {
    status: status,
    media_keys: keys,
    remaining_keys: remaining,
    deletion_result: result,
    approved_by: String((admin && admin.user) || 'admin'),
    approved_at: new Date().toISOString(),
    completed_at: status === 'completed' ? new Date().toISOString() : null,
    hidden_during_review: false
  });

  return {
    ok: status === 'completed',
    status: status,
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
  const status = still.length ? 'cleanup_pending' : 'completed';
  if (still.length) await enqueueCleanupJobs(row.id, still, 'retry_still_remaining');
  const patched = await patchRequest(row.id, {
    status: status,
    remaining_keys: still,
    deletion_result: result,
    completed_at: status === 'completed' ? new Date().toISOString() : null
  });
  return { ok: status === 'completed', status: status, request: patched, remaining_keys: still, deletion_result: result };
}

async function listRequests(query) {
  const status = String(query.status || '').trim();
  const limit = Math.min(100, Math.max(1, parseInt(query.limit || '50', 10) || 50));
  let path =
    '/rest/v1/removal_requests?select=*&order=priority.desc,created_at.desc&limit=' + limit;
  if (status && ALLOWED_STATUSES.has(status)) {
    path =
      '/rest/v1/removal_requests?select=*&status=eq.' +
      encodeURIComponent(status) +
      '&order=priority.desc,created_at.desc&limit=' +
      limit;
  } else if (status === 'open') {
    path =
      '/rest/v1/removal_requests?select=*&status=in.(pending,under_review,approved,cleanup_pending)&order=priority.desc,created_at.desc&limit=' +
      limit;
  }
  const rest = await sbRest(path);
  if (!rest.ok) return { ok: false, error: 'list_failed', detail: rest.data };
  return { ok: true, requests: rest.data || [], reason_labels: REASON_LABELS };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  if (req.method === 'GET') {
    const admin = await requireAdmin(req, {});
    if (!admin.ok) return json(res, 401, { ok: false, error: 'admin_required' });
    const host = (req.headers && (req.headers.host || 'localhost')) || 'localhost';
    const u = new URL(req.url || '/', 'http://' + host);
    const id = u.searchParams.get('id') || u.searchParams.get('public_id') || '';
    if (id) {
      const row = await getRequestById(id);
      if (!row) return json(res, 404, { ok: false, error: 'not_found' });
      let post = null;
      let media = [];
      if (row.post_id) {
        post = await loadPostRow(row.post_id);
        media = post ? inventoryPostMedia(post) : row.media_keys || [];
      }
      return json(res, 200, {
        ok: true,
        request: row,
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
        reason_labels: REASON_LABELS
      });
    }
    const listed = await listRequests({
      status: u.searchParams.get('status') || 'open',
      limit: u.searchParams.get('limit') || '50'
    });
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
  if (!admin.ok) return json(res, 401, { ok: false, error: 'admin_required' });
  admin.user = String(body.admin_user || body.adminUser || 'admin').slice(0, 40);

  const row = await getRequestById(body.id || body.request_id || body.public_id);
  if (!row && action !== 'process_cleanup_queue') {
    return json(res, 404, { ok: false, error: 'not_found' });
  }

  if (action === 'update_status') {
    const st = String(body.status || '').trim();
    if (!ALLOWED_STATUSES.has(st)) return json(res, 400, { ok: false, error: 'invalid_status' });
    if (st === 'completed') {
      return json(res, 400, {
        ok: false,
        error: 'use_approve_delete',
        detail: 'COMPLETED is only set after verified permanent deletion.'
      });
    }
    const patched = await patchRequest(row.id, { status: st });
    return json(res, 200, { ok: true, request: patched });
  }

  if (action === 'add_note') {
    const note = String(body.note || body.admin_notes || '').slice(0, 4000);
    const merged = (row.admin_notes ? row.admin_notes + '\n' : '') + '[' + new Date().toISOString() + '] ' + note;
    const patched = await patchRequest(row.id, { admin_notes: merged.slice(0, 8000) });
    return json(res, 200, { ok: true, request: patched });
  }

  if (action === 'hide') {
    if (!row.post_id) return json(res, 400, { ok: false, error: 'no_post_id' });
    const h = await hidePost(row.post_id);
    const patched = await patchRequest(row.id, {
      hidden_during_review: !!h.ok,
      status: row.status === 'pending' ? 'under_review' : row.status
    });
    return json(res, h.ok ? 200 : 500, { ok: !!h.ok, hide: h, request: patched });
  }

  if (action === 'unhide') {
    if (!row.post_id) return json(res, 400, { ok: false, error: 'no_post_id' });
    const u = await unhidePost(row.post_id, body.restore_expires || null);
    const patched = await patchRequest(row.id, { hidden_during_review: false });
    return json(res, u.ok ? 200 : 500, { ok: !!u.ok, unhide: u, request: patched });
  }

  if (action === 'reject') {
    if (row.hidden_during_review && row.post_id) {
      try {
        await unhidePost(row.post_id, null);
      } catch (_) {}
    }
    const patched = await patchRequest(row.id, {
      status: 'rejected',
      rejected_by: admin.user,
      rejected_at: new Date().toISOString(),
      hidden_during_review: false,
      admin_notes: body.note
        ? ((row.admin_notes ? row.admin_notes + '\n' : '') + '[reject] ' + String(body.note).slice(0, 1000)).slice(0, 8000)
        : row.admin_notes
    });
    return json(res, 200, { ok: true, request: patched });
  }

  if (action === 'approve_delete') {
    // Mark approved first so UI shows progress if the client disconnects mid-delete.
    await patchRequest(row.id, {
      status: 'approved',
      approved_by: admin.user,
      approved_at: new Date().toISOString()
    });
    const fresh = (await getRequestById(row.id)) || row;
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
      const reqRow = await getRequestById(job.removal_request_id);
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
