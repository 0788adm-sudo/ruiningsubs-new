/**
 * Publish audit: stamp IP + country on each anonymous publication.
 *
 * POST /api/publish-audit
 *   { action: 'stamp', post_id, username?, anon_id?, account_type? }
 *   Server reads real client IP/country from CF/Vercel headers (ignores body.ip).
 *
 * GET/POST lookup (admin Bearer required):
 *   ?action=lookup&post_id= | &anon_id= | &username= | &ip=
 *   or POST { action:'lookup', ... }
 *
 * Soft-fails with table_missing when migration not applied yet.
 *
 * Requires migrations/20261211_publish_audit.sql applied in Supabase.
 */
'use strict';

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
const SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store'
};

const __rate = Object.create(null);

function json(res, status, body) {
  res.statusCode = status;
  Object.keys(cors).forEach(function (k) {
    res.setHeader(k, cors[k]);
  });
  res.end(JSON.stringify(body));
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
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function bearerToken(req) {
  var h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  var m = h.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

function header(req, name) {
  if (!req || !req.headers) return '';
  var v = req.headers[name] || req.headers[name.toLowerCase()] || req.headers[String(name).toUpperCase()];
  if (Array.isArray(v)) v = v[0];
  return String(v || '').trim();
}

function clientIp(req) {
  var cf = header(req, 'cf-connecting-ip');
  if (cf) return cf.slice(0, 80);
  var real = header(req, 'x-real-ip');
  if (real) return real.slice(0, 80);
  var vercelFwd = header(req, 'x-vercel-forwarded-for').split(',')[0].trim();
  if (vercelFwd) return vercelFwd.slice(0, 80);
  var xff = header(req, 'x-forwarded-for').split(',')[0].trim();
  if (xff) return xff.slice(0, 80);
  return String((req.socket && req.socket.remoteAddress) || '').slice(0, 80);
}

function clientCountry(req) {
  var cf = header(req, 'cf-ipcountry').toUpperCase();
  if (cf && cf !== 'XX' && cf !== 'T1') return cf.slice(0, 8);
  var vercel = header(req, 'x-vercel-ip-country').toUpperCase();
  if (vercel) return vercel.slice(0, 8);
  return '';
}

function clientUa(req) {
  return header(req, 'user-agent').slice(0, 300);
}

function rateLimit(key, max, windowMs) {
  var now = Date.now();
  var bucket = __rate[key] || { n: 0, reset: now + windowMs };
  if (now > bucket.reset) {
    bucket.n = 0;
    bucket.reset = now + windowMs;
  }
  bucket.n += 1;
  __rate[key] = bucket;
  return bucket.n <= max;
}

function sanitizePostId(v) {
  return String(v || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-.:]/g, '')
    .slice(0, 80);
}

function sanitizeUsername(v) {
  return String(v || '')
    .replace(/^@/, '')
    .trim()
    .slice(0, 80);
}

function sanitizeAnonId(v) {
  var s = String(v || '')
    .trim()
    .toLowerCase()
    .replace(/^anon[_:]/, '')
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
  return s;
}

function isAnonUsername(name) {
  var n = String(name || '')
    .replace(/^@/, '')
    .trim()
    .toLowerCase();
  return !n || n === 'guest' || n === 'anon' || n.indexOf('anon_') === 0 || n.indexOf('anon:') === 0;
}

async function sb(path, opts) {
  opts = opts || {};
  var headers = Object.assign(
    {
      apikey: SB_KEY,
      Authorization: 'Bearer ' + SB_KEY,
      Accept: 'application/json',
      Prefer: opts.prefer || 'return=representation'
    },
    opts.headers || {}
  );
  var r = await fetch(SB_URL + path, {
    method: opts.method || 'GET',
    headers: headers,
    body: opts.body,
    cache: 'no-store'
  });
  var text = await r.text();
  var data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { ok: r.ok, status: r.status, data: data, text: text };
}

function tableMissing(res) {
  var msg = '';
  try {
    msg = typeof res.data === 'object' ? JSON.stringify(res.data) : String(res.data || res.text || '');
  } catch (_) {
    msg = String(res.text || '');
  }
  return /publish_audit|PGRST205|does not exist|schema cache/i.test(msg);
}

async function cfFetch(path, opts) {
  var r = await fetch(CF_API + path, Object.assign({ cache: 'no-store' }, opts || {}));
  var j = {};
  try {
    j = await r.json();
  } catch (_) {
    j = {};
  }
  return { ok: r.ok, status: r.status, json: j };
}

async function verifyAdminToken(token) {
  if (!token) return false;
  var res = await cfFetch('/admin/requests?limit=1', {
    headers: { Authorization: 'Bearer ' + token, Origin: SITE }
  });
  return !!(res.ok && res.json && res.json.ok !== false);
}

async function stampPublish(req, body) {
  var postId = sanitizePostId(body.post_id || body.postId || body.id);
  if (!postId) return { status: 400, body: { ok: false, error: 'need_post_id' } };

  var username = sanitizeUsername(body.username || body.user || '');
  var anonId = sanitizeAnonId(body.anon_id || body.anonymous_user_id || body.anonId || '');
  if (!anonId && isAnonUsername(username)) {
    anonId = sanitizeAnonId(username);
  }
  var accountType = String(body.account_type || body.accountType || '')
    .trim()
    .toLowerCase()
    .slice(0, 24);
  if (!accountType) accountType = isAnonUsername(username) || anonId ? 'anonymous' : 'registered';

  // Only stamp anonymous publishes by default (registered already have profiles.ip_address).
  if (accountType !== 'anonymous' && !isAnonUsername(username) && !anonId) {
    return { status: 200, body: { ok: true, skipped: true, reason: 'registered_no_anon' } };
  }

  var ip = clientIp(req);
  var country = clientCountry(req);
  var ua = clientUa(req);

  var ipKey = 'stamp:' + (ip || 'unknown');
  if (!rateLimit(ipKey, 40, 10 * 60 * 1000)) {
    return { status: 429, body: { ok: false, error: 'rate_limited' } };
  }

  var row = {
    post_id: postId,
    username: username || (anonId ? 'anon_' + anonId : ''),
    anon_id: anonId,
    ip_address: ip,
    country: country,
    user_agent: ua,
    account_type: 'anonymous',
    created_at: new Date().toISOString()
  };

  // Upsert on post_id — first stamp wins for IP (re-stamps refresh country/ua lightly).
  var up = await sb('/rest/v1/publish_audit?on_conflict=post_id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    },
    body: JSON.stringify(row)
  });

  if (tableMissing(up)) {
    return {
      status: 503,
      body: {
        ok: false,
        error: 'table_missing',
        message: 'Run migrations/20261211_publish_audit.sql in Supabase'
      }
    };
  }

  if (!up.ok) {
    // Unique race → PATCH existing
    if (up.status === 409 || /duplicate|unique/i.test(JSON.stringify(up.data || ''))) {
      var patch = await sb('/rest/v1/publish_audit?post_id=eq.' + encodeURIComponent(postId), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ip_address: ip || undefined,
          country: country || undefined,
          user_agent: ua || undefined,
          username: row.username || undefined,
          anon_id: anonId || undefined
        })
      });
      if (patch.ok) {
        return {
          status: 200,
          body: {
            ok: true,
            reused: true,
            post_id: postId,
            country: country || null,
            ip_recorded: !!ip
          }
        };
      }
    }
    return {
      status: 500,
      body: { ok: false, error: 'stamp_failed', detail: String(JSON.stringify(up.data || '')).slice(0, 200) }
    };
  }

  return {
    status: 200,
    body: {
      ok: true,
      post_id: postId,
      country: country || null,
      ip_recorded: !!ip,
      // Never echo full IP back to the anonymous client.
      stamped: true
    }
  };
}

async function lookupPublish(query) {
  var postId = sanitizePostId(query.post_id || query.postId || '');
  var anonId = sanitizeAnonId(query.anon_id || query.anonymous_user_id || query.anonId || '');
  var username = sanitizeUsername(query.username || query.user || '');
  var ip = String(query.ip || query.ip_address || '')
    .trim()
    .slice(0, 80);

  if (!postId && !anonId && !username && !ip) {
    return { status: 400, body: { ok: false, error: 'need_post_id_or_anon_id_or_username_or_ip' } };
  }

  var path = '/rest/v1/publish_audit?select=id,post_id,username,anon_id,ip_address,country,user_agent,account_type,created_at&order=created_at.desc&limit=100';
  if (postId) path += '&post_id=eq.' + encodeURIComponent(postId);
  else if (anonId) path += '&anon_id=eq.' + encodeURIComponent(anonId);
  else if (username) path += '&username=eq.' + encodeURIComponent(username);
  else if (ip) path += '&ip_address=eq.' + encodeURIComponent(ip);

  var res = await sb(path);
  if (tableMissing(res)) {
    return {
      status: 503,
      body: {
        ok: false,
        error: 'table_missing',
        message: 'Run migrations/20261211_publish_audit.sql in Supabase'
      }
    };
  }
  if (!res.ok) {
    var detail = String(JSON.stringify(res.data || '')).slice(0, 220);
    return { status: 500, body: { ok: false, error: 'lookup_failed', detail: detail } };
  }

  var rows = Array.isArray(res.data) ? res.data : [];
  return {
    status: 200,
    body: {
      ok: true,
      count: rows.length,
      rows: rows
    }
  };
}

function parseQuery(req) {
  try {
    var host = (req.headers && (req.headers.host || 'localhost')) || 'localhost';
    var u = new URL(req.url || '/', 'http://' + host);
    var out = {};
    u.searchParams.forEach(function (v, k) {
      out[k] = v;
    });
    return out;
  } catch (_) {
    return {};
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  var query = parseQuery(req);
  var body = {};
  if (req.method === 'POST') {
    try {
      body = await readBody(req);
    } catch (_) {
      return json(res, 400, { ok: false, error: 'invalid_json' });
    }
  }

  var action = String((body && body.action) || query.action || '')
    .trim()
    .toLowerCase();
  if (!action) {
    if (req.method === 'GET') action = 'lookup';
    else action = 'stamp';
  }

  if (action === 'stamp' || action === 'record' || action === 'publish_stamp') {
    if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });
    var stamped = await stampPublish(req, body || {});
    return json(res, stamped.status, stamped.body);
  }

  if (action === 'lookup' || action === 'search' || action === 'get') {
    var token = bearerToken(req);
    var adminOk = false;
    try {
      adminOk = await verifyAdminToken(token);
    } catch (_) {
      adminOk = false;
    }
    if (!adminOk) return json(res, 401, { ok: false, error: 'admin_required' });
    var q = Object.assign({}, query, body || {});
    var looked = await lookupPublish(q);
    return json(res, looked.status, looked.body);
  }

  return json(res, 400, { ok: false, error: 'unknown_action' });
};
