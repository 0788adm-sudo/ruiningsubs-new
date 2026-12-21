/**
 * Publish audit: stamp IP + country on each publication (anonymous + registered).
 *
 * POST /api/publish-audit
 *   { action: 'stamp', post_id, username?, anon_id?, account_type? }
 *   Server reads real client IP/country from CF/Vercel headers (ignores body.ip).
 *   Rejects with 403 ip_banned when the client IP is on the deny list.
 *   Registered stamps also best-effort update profiles.ip_address.
 *
 * GET/POST lookup (admin Bearer required):
 *   ?action=lookup&q=<post URL | post id | @Sub#### | anon_id | IP>
 *   also accepts &post_id= | &anon_id= | &username= | &ip=
 *   or POST { action:'lookup', q:'…' }
 *
 * Admin IP deny (goal: stop anon blackmail publishers):
 *   POST { action:'ban_ip', ip, reason? }   — admin Bearer
 *   POST { action:'unban_ip', ip }          — admin Bearer
 *   GET/POST action=list_bans               — admin Bearer
 *   GET/POST action=check_ban | banned_ips  — public; uses request IP for check_ban;
 *                                            banned_ips returns { ips: string[] } for edge cache
 *
 * Prefers Supabase publish_audit / ip_bans when migrations are applied.
 * Falls back to CF boards __PUBLISH_AUDIT__ / __IP_BANS__.
 *
 * Optional (durable): migrations/20261211_publish_audit.sql,
 *                     migrations/20261212_ip_bans.sql in Supabase.
 */
'use strict';

const ipBans = require('../lib/ip-bans');

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const BOARD_PUBLISH_AUDIT = '__PUBLISH_AUDIT__';
const BOARD_IP_BANS = '__IP_BANS__';
/** Seed bans (also mirrored in middleware.js) — anon abuse IPs known before dynamic store. */
const SEED_BLOCKED_IPS = [
  // anon_amwjk3jpmjcjhel8c78wmbcpv — blackmail/expose spam from post #151099 lineage (NG IPv6)
  '2c0f:f5c0:b00:3087:5c38:f1ff:fe32:123a',
  // anon_amxcaeam86yqj7al5 / Masterdominance — NG IPv4 posts #160111/#160378 (+ #165280 registered)
  '102.89.83.180',
  // anon_amxfzigkxuntzitht — NG IPv6 from post #170763
  '2c0f:f5c0:b24:35d1:1cbd:26ff:fe9a:c37d',
  // anon_amwjk3jpmjcjhel8c78wmbcpv — NG IPv4 from post #170764 (permanent seed)
  '197.211.59.200',
  // Masterdominance / anon_amxcaeam86yqj7al5 — US VPN IPv4 from post #208687
  '104.234.53.129',
  // Masterdominance profiles.ip_address companion to post #208687
  '104.234.53.104'
];
/**
 * Hard-blocked countries (Access Denied for everyone from these ISO codes).
 * Keep in sync with HARD_BLOCKED_COUNTRIES in middleware.js — no IP exceptions.
 */
const HARD_BLOCKED_COUNTRIES = { NG: true };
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
/** Short TTL caches to avoid repeated D1 board reads per admin lookup / Sub#### resolve. */
var __cfBoardCache = {
  anonSubs: { at: 0, rows: [] },
  publishAudit: { at: 0, rows: [] }
};
const CF_BOARD_CACHE_MS = 60000;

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

function isIpv4(s) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(String(s || '').trim());
}

function isIpv6(s) {
  var t = String(s || '').trim();
  // IPv6 only — never treat https://… URLs as addresses just because they contain ':'.
  return /^[0-9a-f:]+$/i.test(t) && t.indexOf(':') >= 0 && t.length >= 3;
}

/**
 * Extract a post id from freeform admin input:
 *   155215 | /post/155215 | https://www.ruinexpose.com/post/155215 | post 155215
 */
function extractPostIdFromQuery(raw) {
  var s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{1,18}$/.test(s)) return s;
  var m =
    s.match(/\/post\/(\d{1,18})\b/i) ||
    s.match(/[?&#](?:id|post_id|postId)=(\d{1,18})\b/i) ||
    s.match(/\bpost(?:\s*[#:/]|\s+)(\d{1,18})\b/i);
  return m ? String(m[1]) : '';
}

/**
 * Normalize freeform lookup input into structured fields.
 * Fixes: pasted post URLs were classified as IP because they contain ':'.
 */
function normalizeLookupQuery(query) {
  query = query || {};
  var out = {
    post_id: sanitizePostId(query.post_id || query.postId || ''),
    anon_id: sanitizeAnonId(query.anon_id || query.anonymous_user_id || query.anonId || ''),
    username: sanitizeUsername(query.username || query.user || ''),
    ip: String(query.ip || query.ip_address || '')
      .trim()
      .slice(0, 80),
    sub_number: 0,
    parsed_from: ''
  };

  var raw = String(query.q || query.query || query.search || '').trim();
  if (!raw) return out;

  out.parsed_from = raw;

  var fromUrl = extractPostIdFromQuery(raw);
  if (fromUrl) {
    out.post_id = out.post_id || fromUrl;
    return out;
  }

  if (isIpv4(raw) || isIpv6(raw)) {
    out.ip = out.ip || raw;
    return out;
  }

  var sub = raw.match(/^@?Sub(\d{1,8})$/i);
  if (sub) {
    out.sub_number = Number(sub[1]) || 0;
    out.username = out.username || 'Sub' + out.sub_number;
    return out;
  }

  if (/^@?anon[_:]/i.test(raw) || /^anon_/i.test(raw)) {
    var stripped = sanitizeAnonId(raw);
    out.anon_id = out.anon_id || stripped;
    out.username = out.username || sanitizeUsername(raw);
    return out;
  }

  // Bare anon session ids look like a-z0-9_- length 8–48 (not Sub####).
  if (/^[a-z0-9_-]{8,48}$/i.test(raw) && !/^Sub\d+$/i.test(raw)) {
    out.anon_id = out.anon_id || sanitizeAnonId(raw);
    return out;
  }

  out.username = out.username || sanitizeUsername(raw);
  return out;
}

async function loadAnonSubsNotifsCached() {
  var now = Date.now();
  if (__cfBoardCache.anonSubs.rows.length && now - __cfBoardCache.anonSubs.at < CF_BOARD_CACHE_MS) {
    return __cfBoardCache.anonSubs.rows;
  }
  var res = await cfFetch('/notifs?to=' + encodeURIComponent('__ANON_SUBS__') + '&limit=800');
  var rows = (res.json && res.json.notifs) || [];
  __cfBoardCache.anonSubs = { at: now, rows: rows };
  return rows;
}

async function resolveAnonIdFromSubNumber(subNumber) {
  var n = Number(subNumber) || 0;
  if (n < 1) return '';
  try {
    var rows = await loadAnonSubsNotifsCached();
    var best = '';
    for (var i = 0; i < rows.length; i++) {
      var msg = rows[i] && rows[i].message;
      try {
        if (typeof msg === 'string') msg = JSON.parse(msg);
      } catch (_) {
        msg = null;
      }
      if (!msg || typeof msg !== 'object') continue;
      var num = Number(msg.sub_number || msg.n || 0) || 0;
      if (num !== n) continue;
      var id = sanitizeAnonId(msg.anonymous_user_id || msg.anon_id || msg.id || '');
      if (id) {
        best = id;
        break;
      }
    }
    return best;
  } catch (_) {
    return '';
  }
}

/**
 * When a post has no publish_audit row (published before stamping existed),
 * resolve its anon_id / username from the posts table so Lookup can show
 * later stamps from the same anonymous publisher.
 */
function anonIdFromPostRow(post) {
  if (!post || typeof post !== 'object') return { anon_id: '', username: '' };
  var username = sanitizeUsername(post.username || '');
  var anonId = sanitizeAnonId(post.anon_id || post.anonymous_user_id || '');
  if (!anonId && username) {
    var m = username.match(/^anon[_:](.+)$/i);
    if (m) anonId = sanitizeAnonId(m[1]);
  }
  if (!anonId && Array.isArray(post.tags)) {
    for (var i = 0; i < post.tags.length; i++) {
      var tag = String(post.tags[i] || '');
      var tm = tag.match(/^anon_id:(.+)$/i) || tag.match(/^uid:anon[_:](.+)$/i);
      if (tm) {
        anonId = sanitizeAnonId(tm[1]);
        if (anonId) break;
      }
    }
  }
  if (!username && anonId) username = 'anon_' + anonId;
  return { anon_id: anonId, username: username };
}

async function resolvePublisherFromPostId(postId) {
  var id = sanitizePostId(postId);
  if (!id) return { anon_id: '', username: '' };
  try {
    var res = await sb(
      '/rest/v1/posts?select=id,username,tags&id=eq.' + encodeURIComponent(id) + '&limit=1'
    );
    if (res.ok && Array.isArray(res.data) && res.data[0]) {
      return anonIdFromPostRow(res.data[0]);
    }
  } catch (_) {}
  try {
    var cf = await cfFetch('/posts/' + encodeURIComponent(id));
    var row = (cf.json && cf.json.post) || cf.json;
    if (row && row.id) return anonIdFromPostRow(row);
  } catch (_) {}
  return { anon_id: '', username: '' };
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

function parseBoardMsg(raw) {
  try {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    return JSON.parse(String(raw));
  } catch (_) {
    return null;
  }
}

async function stampToCfBoard(row) {
  var res = await cfFetch('/notifs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      to_username: BOARD_PUBLISH_AUDIT,
      from_username: String(row.username || (row.anon_id ? 'anon_' + row.anon_id : 'anon')).slice(0, 80),
      type: 'publish_audit',
      post_id: String(row.post_id || ''),
      message: JSON.stringify({
        post_id: String(row.post_id || ''),
        username: String(row.username || ''),
        anon_id: String(row.anon_id || ''),
        ip_address: String(row.ip_address || ''),
        country: String(row.country || ''),
        user_agent: String(row.user_agent || '').slice(0, 300),
        account_type: String(row.account_type || 'anonymous'),
        created_at: row.created_at || new Date().toISOString(),
        store: 'cf_board'
      })
    })
  });
  var ok = !!(res.ok && res.json && res.json.ok !== false);
  if (ok) __cfBoardCache.publishAudit = { at: 0, rows: [] };
  return ok;
}

async function loadCfAuditRows() {
  var now = Date.now();
  if (__cfBoardCache.publishAudit.rows.length && now - __cfBoardCache.publishAudit.at < CF_BOARD_CACHE_MS) {
    return __cfBoardCache.publishAudit.rows.slice();
  }
  var res = await cfFetch('/notifs?to=' + encodeURIComponent(BOARD_PUBLISH_AUDIT) + '&limit=200');
  var notifs = (res.json && res.json.notifs) || [];
  var byPost = Object.create(null);
  for (var i = 0; i < notifs.length; i++) {
    var n = notifs[i] || {};
    var msg = parseBoardMsg(n.message);
    if (!msg || typeof msg !== 'object') continue;
    var postId = sanitizePostId(msg.post_id || n.post_id || '');
    if (!postId) continue;
    var row = {
      id: 'cf_' + String(n.id || postId),
      post_id: postId,
      username: sanitizeUsername(msg.username || n.from_username || ''),
      anon_id: sanitizeAnonId(msg.anon_id || ''),
      ip_address: String(msg.ip_address || msg.ip || '').slice(0, 80),
      country: String(msg.country || '').toUpperCase().slice(0, 8),
      user_agent: String(msg.user_agent || '').slice(0, 300),
      account_type: String(msg.account_type || 'anonymous').slice(0, 24),
      created_at: msg.created_at || n.created_at || null,
      store: 'cf_board'
    };
    var prev = byPost[postId];
    if (!prev || String(row.created_at || '') >= String(prev.created_at || '')) {
      byPost[postId] = row;
    }
  }
  var out = Object.keys(byPost)
    .map(function (k) {
      return byPost[k];
    })
    .sort(function (a, b) {
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
  __cfBoardCache.publishAudit = { at: now, rows: out };
  return out;
}

function filterAuditRows(rows, opts) {
  opts = opts || {};
  var postId = opts.post_id || '';
  var anonId = opts.anon_id || '';
  var username = opts.username || '';
  var ip = opts.ip || '';
  return (rows || []).filter(function (row) {
    if (postId) return String(row.post_id) === String(postId);
    if (anonId) return String(row.anon_id || '') === String(anonId);
    if (username) {
      var u = String(row.username || '').replace(/^@/, '');
      return u.toLowerCase() === String(username).replace(/^@/, '').toLowerCase();
    }
    if (ip) return String(row.ip_address || '') === String(ip);
    return false;
  });
}

async function verifyAdminToken(token) {
  if (!token) return false;
  var res = await cfFetch('/admin/requests?limit=1', {
    headers: { Authorization: 'Bearer ' + token, Origin: SITE }
  });
  return !!(res.ok && res.json && res.json.ok !== false);
}

function ipBansTableMissing(res) {
  var msg = '';
  try {
    msg = typeof res.data === 'object' ? JSON.stringify(res.data) : String(res.data || res.text || '');
  } catch (_) {
    msg = String(res.text || '');
  }
  return /ip_bans|PGRST205|does not exist|schema cache/i.test(msg);
}

async function writeIpBanToCfBoard(row) {
  var res = await cfFetch('/notifs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      to_username: BOARD_IP_BANS,
      from_username: String(row.banned_by || 'admin').slice(0, 80),
      type: 'ip_ban',
      message: JSON.stringify({
        ip: ipBans.normalizeIp(row.ip),
        banned: row.banned !== false,
        reason: String(row.reason || '').slice(0, 200),
        created_at: row.created_at || new Date().toISOString(),
        banned_by: String(row.banned_by || 'admin').slice(0, 80),
        store: 'cf_board'
      })
    })
  });
  return !!(res.ok && res.json && res.json.ok !== false);
}

async function loadCfIpBanRows() {
  var res = await cfFetch('/notifs?to=' + encodeURIComponent(BOARD_IP_BANS));
  var notifs = (res.json && res.json.notifs) || [];
  var byIp = Object.create(null);
  for (var i = 0; i < notifs.length; i++) {
    var n = notifs[i] || {};
    var msg = parseBoardMsg(n.message);
    if (!msg || typeof msg !== 'object') continue;
    var ip = ipBans.normalizeIp(msg.ip || msg.ip_address || '');
    if (!ip) continue;
    var row = {
      ip: ip,
      banned: msg.banned !== false && msg.banned !== 'false' && msg.banned !== 0,
      reason: String(msg.reason || '').slice(0, 200),
      created_at: msg.created_at || n.created_at || null,
      banned_by: String(msg.banned_by || n.from_username || '').slice(0, 80),
      store: 'cf_board'
    };
    var prev = byIp[ip];
    if (!prev || String(row.created_at || '') >= String(prev.created_at || '')) {
      byIp[ip] = row;
    }
  }
  return Object.keys(byIp)
    .map(function (k) {
      return byIp[k];
    })
    .filter(function (r) {
      return r.banned;
    });
}

async function loadAllBannedIpRows() {
  var rows = [];
  var store = 'seed';
  var sbRes = await sb(
    '/rest/v1/ip_bans?select=ip,reason,created_at,banned_by,banned&banned=eq.true&order=created_at.desc&limit=500'
  );
  if (sbRes.ok && Array.isArray(sbRes.data)) {
    rows = sbRes.data.map(function (r) {
      return {
        ip: ipBans.normalizeIp(r.ip),
        reason: String(r.reason || '').slice(0, 200),
        created_at: r.created_at || null,
        banned_by: String(r.banned_by || '').slice(0, 80),
        banned: true,
        store: 'supabase'
      };
    });
    store = 'supabase';
  } else {
    try {
      rows = await loadCfIpBanRows();
      store = 'cf_board';
    } catch (_) {
      rows = [];
      store = 'cf_board';
    }
  }

  var seen = Object.create(null);
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var ip = ipBans.normalizeIp(rows[i].ip);
    if (!ip || seen[ip]) continue;
    seen[ip] = true;
    out.push(rows[i]);
  }
  for (var s = 0; s < SEED_BLOCKED_IPS.length; s++) {
    var seed = ipBans.normalizeIp(SEED_BLOCKED_IPS[s]);
    if (!seed || seen[seed]) continue;
    seen[seed] = true;
    out.push({
      ip: seed,
      reason: 'seed_blocked_ip',
      created_at: null,
      banned_by: 'seed',
      banned: true,
      store: 'seed'
    });
  }
  return { rows: out, store: store };
}

function isHardBlockedCountry(country) {
  var c = String(country || '')
    .trim()
    .toUpperCase();
  return !!(c && HARD_BLOCKED_COUNTRIES[c]);
}

async function isClientIpBanned(ip) {
  var n = ipBans.normalizeIp(ip);
  if (!n) return null;
  // Fast path: seed list (no network).
  for (var i = 0; i < SEED_BLOCKED_IPS.length; i++) {
    if (ipBans.ipMatchesBan(n, SEED_BLOCKED_IPS[i])) {
      return { ip: ipBans.normalizeIp(SEED_BLOCKED_IPS[i]), reason: 'seed_blocked_ip', store: 'seed' };
    }
  }
  var all = await loadAllBannedIpRows();
  return ipBans.findMatchingBan(n, all.rows);
}

async function banIp(ipRaw, opts) {
  opts = opts || {};
  var ip = ipBans.normalizeIp(ipRaw);
  if (!ip || !(ipBans.isIpv4(ip) || ipBans.isIpv6(ip))) {
    return { status: 400, body: { ok: false, error: 'need_valid_ip' } };
  }
  var row = {
    ip: ip,
    banned: true,
    reason: String(opts.reason || 'admin_ban').slice(0, 200),
    banned_by: String(opts.banned_by || 'admin').slice(0, 80),
    created_at: new Date().toISOString()
  };

  var up = await sb('/rest/v1/ip_bans?on_conflict=ip', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=representation',
    headers: {
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation'
    },
    body: JSON.stringify({
      ip: row.ip,
      banned: true,
      reason: row.reason,
      banned_by: row.banned_by,
      created_at: row.created_at,
      updated_at: row.created_at
    })
  });

  var store = 'supabase';
  if (ipBansTableMissing(up) || !up.ok) {
    var cfOk = false;
    try {
      cfOk = await writeIpBanToCfBoard(row);
    } catch (_) {
      cfOk = false;
    }
    if (!cfOk && ipBansTableMissing(up)) {
      return {
        status: 503,
        body: {
          ok: false,
          error: 'ban_store_unavailable',
          message: 'Run migrations/20261212_ip_bans.sql (CF __IP_BANS__ fallback also failed)'
        }
      };
    }
    store = cfOk ? 'cf_board' : 'supabase';
    if (!cfOk && !up.ok) {
      return {
        status: 500,
        body: { ok: false, error: 'ban_failed', detail: String(JSON.stringify(up.data || '')).slice(0, 200) }
      };
    }
  }

  // Best-effort: also flip profiles.ip_banned for any registered rows with this IP.
  try {
    await sb('/rest/v1/profiles?ip_address=eq.' + encodeURIComponent(ip), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip_banned: true })
    });
  } catch (_) {}

  return {
    status: 200,
    body: { ok: true, banned: true, ip: ip, store: store, reason: row.reason }
  };
}

async function unbanIp(ipRaw) {
  var ip = ipBans.normalizeIp(ipRaw);
  if (!ip) return { status: 400, body: { ok: false, error: 'need_valid_ip' } };

  var patch = await sb('/rest/v1/ip_bans?ip=eq.' + encodeURIComponent(ip), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ banned: false, updated_at: new Date().toISOString() })
  });

  var store = 'supabase';
  if (ipBansTableMissing(patch) || !patch.ok) {
    try {
      await writeIpBanToCfBoard({
        ip: ip,
        banned: false,
        reason: 'admin_unban',
        banned_by: 'admin',
        created_at: new Date().toISOString()
      });
      store = 'cf_board';
    } catch (_) {
      if (ipBansTableMissing(patch)) {
        return {
          status: 503,
          body: { ok: false, error: 'ban_store_unavailable' }
        };
      }
    }
  }

  try {
    await sb('/rest/v1/profiles?ip_address=eq.' + encodeURIComponent(ip), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ip_banned: false })
    });
  } catch (_) {}

  return { status: 200, body: { ok: true, banned: false, ip: ip, store: store } };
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
  if (!accountType) accountType = isAnonUsername(username) || (!username && anonId) ? 'anonymous' : 'registered';
  // Keep a stable label even if the client omits account_type.
  if (accountType !== 'anonymous' && accountType !== 'registered') {
    accountType = isAnonUsername(username) ? 'anonymous' : 'registered';
  }

  var ip = clientIp(req);
  var country = clientCountry(req);
  var ua = clientUa(req);

  if (isHardBlockedCountry(country)) {
    return {
      status: 403,
      body: {
        ok: false,
        error: 'country_banned',
        message: 'Access denied'
      }
    };
  }

  var bannedHit = null;
  try {
    bannedHit = await isClientIpBanned(ip);
  } catch (_) {
    bannedHit = null;
  }
  if (bannedHit) {
    return {
      status: 403,
      body: {
        ok: false,
        error: 'ip_banned',
        message: 'Access denied',
        matched_ip: bannedHit.ip || null
      }
    };
  }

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
    account_type: accountType,
    created_at: new Date().toISOString()
  };

  async function persistRegisteredProfileIp() {
    if (accountType !== 'registered' || !username || !ip) return;
    try {
      await sb('/rest/v1/profiles?username=eq.' + encodeURIComponent(username), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip_address: ip })
      });
    } catch (_) {}
  }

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
    // Supabase migration not applied yet — keep publishing audited via CF board.
    var cfOk = false;
    try {
      cfOk = await stampToCfBoard(row);
    } catch (_) {
      cfOk = false;
    }
    if (cfOk) {
      await persistRegisteredProfileIp();
      return {
        status: 200,
        body: {
          ok: true,
          post_id: postId,
          country: country || null,
          ip_recorded: !!ip,
          stamped: true,
          account_type: accountType,
          store: 'cf_board',
          supabase: 'table_missing'
        }
      };
    }
    return {
      status: 503,
      body: {
        ok: false,
        error: 'table_missing',
        message: 'Run migrations/20261211_publish_audit.sql in Supabase (CF fallback also failed)'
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
          anon_id: anonId || undefined,
          account_type: accountType || undefined
        })
      });
      if (patch.ok) {
        await persistRegisteredProfileIp();
        return {
          status: 200,
          body: {
            ok: true,
            reused: true,
            post_id: postId,
            country: country || null,
            ip_recorded: !!ip,
            account_type: accountType,
            store: 'supabase'
          }
        };
      }
    }
    // Soft-fallback to CF if Supabase write failed for another reason.
    try {
      if (await stampToCfBoard(row)) {
        await persistRegisteredProfileIp();
        return {
          status: 200,
          body: {
            ok: true,
            post_id: postId,
            country: country || null,
            ip_recorded: !!ip,
            stamped: true,
            account_type: accountType,
            store: 'cf_board',
            supabase: 'write_failed'
          }
        };
      }
    } catch (_) {}
    return {
      status: 500,
      body: { ok: false, error: 'stamp_failed', detail: String(JSON.stringify(up.data || '')).slice(0, 200) }
    };
  }

  await persistRegisteredProfileIp();
  return {
    status: 200,
    body: {
      ok: true,
      post_id: postId,
      country: country || null,
      ip_recorded: !!ip,
      // Never echo full IP back to the client.
      stamped: true,
      account_type: accountType,
      store: 'supabase'
    }
  };
}

async function lookupPublish(query) {
  var norm = normalizeLookupQuery(query);
  var postId = norm.post_id;
  var anonId = norm.anon_id;
  var username = norm.username;
  var ip = norm.ip;
  var subNumber = norm.sub_number || 0;

  // Display handles like @Sub6482 are not stored in publish_audit — resolve to anon_id.
  if (!anonId && subNumber) {
    anonId = await resolveAnonIdFromSubNumber(subNumber);
  }

  // Also accept /post/URL pasted into post_id / username fields by mistake.
  if (!postId) {
    postId = extractPostIdFromQuery(query.post_id || query.username || query.q || '');
  }

  if (!postId && !anonId && !username && !ip) {
    return {
      status: 400,
      body: {
        ok: false,
        error: 'need_post_id_or_anon_id_or_username_or_ip',
        hint: 'Paste a post URL, post id, @Sub####, anon_id, or IP'
      }
    };
  }

  var path =
    '/rest/v1/publish_audit?select=id,post_id,username,anon_id,ip_address,country,user_agent,account_type,created_at&order=created_at.desc&limit=100';
  var used = '';
  if (postId) {
    path += '&post_id=eq.' + encodeURIComponent(postId);
    used = 'post_id=' + postId;
  } else if (anonId) {
    path += '&anon_id=eq.' + encodeURIComponent(anonId);
    used = 'anon_id=' + anonId;
  } else if (username) {
    // Match stored anon_<id> or exact display username.
    if (/^Sub\d+$/i.test(username) && !anonId) {
      // Last resort: username filter will usually miss; still try exact + anon_ prefix.
      path += '&username=eq.' + encodeURIComponent(username);
      used = 'username=' + username;
    } else {
      path += '&username=eq.' + encodeURIComponent(username);
      used = 'username=' + username;
    }
  } else if (ip) {
    path += '&ip_address=eq.' + encodeURIComponent(ip);
    used = 'ip=' + ip;
  }

  var rows = [];
  var store = 'supabase';
  var res = await sb(path);
  if (tableMissing(res)) {
    store = 'cf_board';
  } else if (!res.ok) {
    // Prefer CF fallback over hard-failing admin Lookup.
    store = 'cf_board';
  } else {
    rows = Array.isArray(res.data) ? res.data : [];
  }

  // If Sub#### username lookup missed but we later got anon_id, retry once on Supabase.
  if (store === 'supabase' && !rows.length && !postId && !ip && subNumber && anonId && used.indexOf('anon_id=') !== 0) {
    var retry = await sb(
      '/rest/v1/publish_audit?select=id,post_id,username,anon_id,ip_address,country,user_agent,account_type,created_at&order=created_at.desc&limit=100&anon_id=eq.' +
        encodeURIComponent(anonId)
    );
    if (retry.ok && Array.isArray(retry.data)) {
      rows = retry.data;
      used = 'anon_id=' + anonId + ' (from Sub' + subNumber + ')';
    }
  }

  if (store === 'cf_board' || !rows.length) {
    try {
      var cfRows = filterAuditRows(await loadCfAuditRows(), {
        post_id: postId,
        anon_id: anonId,
        username: username,
        ip: ip
      });
      if (cfRows.length) {
        rows = cfRows;
        store = 'cf_board';
        if (postId) used = 'post_id=' + postId;
        else if (anonId) used = 'anon_id=' + anonId;
        else if (username) used = 'username=' + username;
        else if (ip) used = 'ip=' + ip;
      } else if (store === 'cf_board') {
        rows = [];
      }
    } catch (_) {
      if (store === 'cf_board' && tableMissing(res)) {
        return {
          status: 503,
          body: {
            ok: false,
            error: 'table_missing',
            message: 'Run migrations/20261211_publish_audit.sql in Supabase (CF fallback also failed)'
          }
        };
      }
    }
  }

  // Post predates publish_audit (or stamp never fired): fall back to later
  // stamps from the same anonymous publisher resolved via the posts table.
  var relatedVia = null;
  var sourcePostId = postId || null;
  if (!rows.length && postId && !ip) {
    var fromPost = await resolvePublisherFromPostId(postId);
    if (fromPost.anon_id && fromPost.anon_id !== anonId) {
      anonId = fromPost.anon_id;
    }
    if (!username && fromPost.username) username = fromPost.username;
    if (anonId) {
      var related = [];
      if (store === 'supabase' || !tableMissing(res)) {
        var relatedSb = await sb(
          '/rest/v1/publish_audit?select=id,post_id,username,anon_id,ip_address,country,user_agent,account_type,created_at&order=created_at.desc&limit=100&anon_id=eq.' +
            encodeURIComponent(anonId)
        );
        if (relatedSb.ok && Array.isArray(relatedSb.data) && relatedSb.data.length) {
          related = relatedSb.data;
          store = 'supabase';
        }
      }
      if (!related.length) {
        try {
          related = filterAuditRows(await loadCfAuditRows(), { anon_id: anonId });
          if (related.length) store = 'cf_board';
        } catch (_) {
          related = [];
        }
      }
      if (related.length) {
        rows = related;
        relatedVia = 'anon_id';
        used = 'anon_id=' + anonId + ' (post #' + postId + ' has no direct stamp)';
      }
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      count: rows.length,
      rows: rows,
      query_used: used,
      resolved_anon_id: anonId || null,
      resolved_post_id: sourcePostId,
      resolved_sub_number: subNumber || null,
      related_via: relatedVia,
      input: norm.parsed_from || null,
      store: store,
      hint: !rows.length && sourcePostId
        ? 'No stamp for this post — it may predate publish_audit. If you know the @Sub#### / anon_id, look that up instead.'
        : null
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
  var queryEarly = parseQuery(req);
  if (req && req.query && req.query.action && !queryEarly.action) queryEarly.action = req.query.action;
  var urlEarly = String((req && req.url) || '');
  if (
    String(queryEarly.action || '').toLowerCase() === 'watermark' ||
    /(?:\?|&)action=watermark(?:&|$)/i.test(urlEarly) ||
    /\/api\/watermark-photo(?:\?|$)/i.test(urlEarly)
  ) {
    return require('../lib/watermark-photo-api').handleWatermarkPhoto(req, res);
  }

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

  // Public: edge/middleware + pre-publish gate. Never echoes unrelated ban reasons.
  if (action === 'check_ban' || action === 'check') {
    var checkCountry = clientCountry(req);
    if (isHardBlockedCountry(checkCountry)) {
      return json(res, 200, {
        ok: true,
        banned: true,
        matched: true,
        reason: 'country_banned'
      });
    }
    var checkIp = clientIp(req);
    var hit = null;
    try {
      hit = await isClientIpBanned(checkIp);
    } catch (_) {
      hit = null;
    }
    return json(res, 200, {
      ok: true,
      banned: !!hit,
      // Do not echo the visitor's IP back to anonymous clients.
      matched: hit ? true : false
    });
  }

  if (action === 'banned_ips') {
    // Compact list for edge cache / middleware refresh. IPs only — no reasons.
    var allBanned = await loadAllBannedIpRows();
    var ips = allBanned.rows.map(function (r) {
      return r.ip;
    });
    res.statusCode = 200;
    Object.keys(cors).forEach(function (k) {
      res.setHeader(k, cors[k]);
    });
    res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=30');
    res.end(JSON.stringify({ ok: true, ips: ips, count: ips.length, store: allBanned.store }));
    return;
  }

  if (
    action === 'lookup' ||
    action === 'search' ||
    action === 'get' ||
    action === 'ban_ip' ||
    action === 'unban_ip' ||
    action === 'list_bans'
  ) {
    var token = bearerToken(req);
    var adminOk = false;
    try {
      adminOk = await verifyAdminToken(token);
    } catch (_) {
      adminOk = false;
    }
    if (!adminOk) return json(res, 401, { ok: false, error: 'admin_required' });
    var q = Object.assign({}, query, body || {});

    if (action === 'ban_ip') {
      var banRes = await banIp(q.ip || q.ip_address || q.q, {
        reason: q.reason || 'admin_ban',
        banned_by: q.banned_by || 'admin'
      });
      return json(res, banRes.status, banRes.body);
    }
    if (action === 'unban_ip') {
      var unbanRes = await unbanIp(q.ip || q.ip_address || q.q);
      return json(res, unbanRes.status, unbanRes.body);
    }
    if (action === 'list_bans') {
      var listed = await loadAllBannedIpRows();
      return json(res, 200, {
        ok: true,
        count: listed.rows.length,
        rows: listed.rows,
        store: listed.store
      });
    }

    var looked = await lookupPublish(q);
    if (looked.status === 200 && looked.body && Array.isArray(looked.body.rows) && looked.body.rows.length) {
      try {
        var banList = await loadAllBannedIpRows();
        looked.body.rows = looked.body.rows.map(function (row) {
          var match = ipBans.findMatchingBan(row.ip_address, banList.rows);
          return Object.assign({}, row, { ip_banned: !!match });
        });
        looked.body.ban_actions = true;
      } catch (_) {}
    }
    return json(res, looked.status, looked.body);
  }

  return json(res, 400, { ok: false, error: 'unknown_action' });
};
