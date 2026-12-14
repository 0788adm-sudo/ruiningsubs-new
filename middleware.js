// Edge gate:
// 1) Block banned abuse IPs (anon blackmail publishers, etc.) — Access Denied, site does not load.
// 2) Hard-block Nigeria (NG) with no IP exceptions — every route.
// 3) Colombia (CO) country block is OFF — visitors from CO are allowed (keep helper for re-enable).
// 4) /post/:id — bots get OG HTML; deleted posts get HTTP 410 for everyone.
// Never 410 an active post: lookup failures fall through to the SPA.
import { rewrite } from '@vercel/edge';

const BOT_UA =
  /TelegramBot|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|vkShare|Pinterest|redditbot|Applebot|Googlebot|bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|Embedly|Quora Link Preview|Showyoubot|outbrain|Viber|Snapchat|Iframely|BitlyBot/i;

const SITE = 'https://www.ruinexpose.com';
const CF_API = 'https://ruiningsubs-api.0788adm.workers.dev';
const SUPABASE_URL = 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
const SUPABASE_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

/**
 * Colombian IPs that were allowlisted while CO was blocked.
 * CO country block is currently disabled (shouldBlockColombia → false).
 * Keep this list so re-enabling CO is one flip away.
 */
const CO_ALLOW_IPS = new Set([
  '191.156.253.253',
  '186.82.87.128',
  '191.156.15.146',
  '191.156.39.16',
]);
/** Set true to restore Colombia country block (allowlist still applies). */
const CO_COUNTRY_BLOCK_ENABLED = false;

/**
 * Hard-denied visitor IPs (site must not load — Access Denied).
 * Keep in sync with SEED_BLOCKED_IPS in api/publish-audit.js.
 * - anon_amwjk3jpmjcjhel8c78wmbcpv — NG IPv6 from posts #159419/#159980/#160311 (post #151099 lineage).
 * - anon_amxcaeam86yqj7al5 / Masterdominance — NG IPv4 from posts #160111/#160378 (also #165280 registered).
 * - anon_amxfzigkxuntzitht — NG IPv6 from post #170763.
 * - anon_amwjk3jpmjcjhel8c78wmbcpv — NG IPv4 from post #170764 (permanent).
 * - Masterdominance / anon_amxcaeam86yqj7al5 — US VPN IPv4 from post #208687 (+ profile companion IP).
 */
const SEED_BLOCKED_IPS = [
  '2c0f:f5c0:b00:3087:5c38:f1ff:fe32:123a',
  '102.89.83.180',
  '2c0f:f5c0:b24:35d1:1cbd:26ff:fe9a:c37d',
  '197.211.59.200',
  '104.234.53.129',
  '104.234.53.104'
];

const BLOCKED_COUNTRY = 'CO';
/** Countries denied for everyone — no IP allowlist. ISO 3166-1 alpha-2. */
const HARD_BLOCKED_COUNTRIES = new Set(['NG']);
const BOARD_IP_BANS = '__IP_BANS__';
/** Longer TTL — bans change rarely; avoids D1 __IP_BANS__ on every edge request. */
const BANNED_IP_CACHE_MS = 120000;

/** @type {{ at: number, ips: string[] }} */
let bannedIpCache = { at: 0, ips: SEED_BLOCKED_IPS.slice() };

export const config = {
  // Run on every path so CO / banned IPs are blocked for pages, API, and static assets.
  matcher: '/:path*'
};

function normalizeIp(raw) {
  var s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s) return '';
  if (s.indexOf('::ffff:') === 0) s = s.slice(7);
  var zone = s.indexOf('%');
  if (zone >= 0) s = s.slice(0, zone);
  return s.slice(0, 80);
}

function isIpv6(s) {
  var t = String(s || '');
  return /^[0-9a-f:]+$/i.test(t) && t.indexOf(':') >= 0 && t.length >= 3;
}

function ipv6Prefix64(ip) {
  var n = normalizeIp(ip);
  if (!isIpv6(n)) return '';
  var parts;
  if (n.indexOf('::') >= 0) {
    var sides = n.split('::');
    var left = sides[0] ? sides[0].split(':').filter(Boolean) : [];
    var right = sides[1] ? sides[1].split(':').filter(Boolean) : [];
    var missing = 8 - left.length - right.length;
    if (missing < 0) missing = 0;
    parts = left.concat(Array(missing).fill('0')).concat(right);
  } else {
    parts = n.split(':');
  }
  while (parts.length < 8) parts.push('0');
  return parts
    .slice(0, 4)
    .map(function (h) {
      return (h || '0').toLowerCase();
    })
    .join(':');
}

function ipMatchesBan(visitorIp, bannedIp) {
  var a = normalizeIp(visitorIp);
  var b = normalizeIp(bannedIp);
  if (!a || !b) return false;
  if (a === b) return true;
  if (isIpv6(a) && isIpv6(b)) {
    var pa = ipv6Prefix64(a);
    var pb = ipv6Prefix64(b);
    return !!(pa && pb && pa === pb);
  }
  return false;
}

function clientIp(request) {
  const cf = (request.headers.get('cf-connecting-ip') || '').trim();
  if (cf) return cf;
  const real = (request.headers.get('x-real-ip') || '').trim();
  if (real) return real;
  const vercelFwd = (request.headers.get('x-vercel-forwarded-for') || '').split(',')[0].trim();
  if (vercelFwd) return vercelFwd;
  const xff = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (xff) return xff;
  return '';
}

function clientCountry(request) {
  // Prefer Cloudflare country when CF sits in front of Vercel (real visitor).
  const cf = (request.headers.get('cf-ipcountry') || '').trim().toUpperCase();
  if (cf && cf !== 'XX' && cf !== 'T1') return cf;
  const vercel = (request.headers.get('x-vercel-ip-country') || '').trim().toUpperCase();
  if (vercel) return vercel;
  try {
    const geo = request.geo && request.geo.country;
    if (geo) return String(geo).trim().toUpperCase();
  } catch (e) {}
  return '';
}

function accessDeniedResponse() {
  return new Response(
    '<!DOCTYPE html><html lang="en"><head>' +
      '<meta charset="UTF-8"/>' +
      '<meta name="viewport" content="width=device-width, initial-scale=1"/>' +
      '<meta name="robots" content="noindex,nofollow"/>' +
      '<title>Access Denied</title>' +
      '</head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0a0a0b;color:#ececef;font-family:system-ui,sans-serif">' +
      '<p style="font-size:1.15rem;letter-spacing:.02em;margin:0">Access Denied</p>' +
      '</body></html>',
    {
      status: 403,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'CDN-Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow'
      }
    }
  );
}

/** Merge seed + Supabase ip_bans (preferred) + CF __IP_BANS__ fallback. Cached ~120s. */
async function loadBannedIps() {
  const now = Date.now();
  if (now - bannedIpCache.at < BANNED_IP_CACHE_MS && bannedIpCache.ips && bannedIpCache.ips.length) {
    return bannedIpCache.ips;
  }
  const merged = Object.create(null);
  for (var i = 0; i < SEED_BLOCKED_IPS.length; i++) {
    var seed = normalizeIp(SEED_BLOCKED_IPS[i]);
    if (seed) merged[seed] = true;
  }
  var gotRemote = false;
  // Primary: durable Supabase ip_bans — no Worker D1 read on every site request.
  try {
    const sbUrl =
      SUPABASE_URL +
      '/rest/v1/ip_bans?select=ip&banned=eq.true&order=updated_at.desc&limit=500';
    const rows = await fetchJson(
      sbUrl,
      {
        apikey: SUPABASE_ANON,
        Authorization: 'Bearer ' + SUPABASE_ANON,
        Accept: 'application/json'
      },
      1500
    );
    if (Array.isArray(rows)) {
      gotRemote = true;
      for (var ri = 0; ri < rows.length; ri++) {
        var sip = normalizeIp(rows[ri] && rows[ri].ip);
        if (sip) merged[sip] = true;
      }
    }
  } catch (e) {}
  // Fallback only when Supabase is unreachable — keeps bans working pre-migration.
  if (!gotRemote) {
    try {
      const j = await fetchJson(
        CF_API + '/notifs?to=' + encodeURIComponent(BOARD_IP_BANS),
        { Accept: 'application/json', Origin: SITE, 'User-Agent': 'Mozilla/5.0 RuiningSubsEdge/1.0' },
        1200
      );
      const notifs = (j && j.notifs) || [];
      const byIp = Object.create(null);
      for (var n = 0; n < notifs.length; n++) {
        var row = notifs[n] || {};
        var msg = row.message;
        try {
          if (typeof msg === 'string') msg = JSON.parse(msg);
        } catch (e) {
          msg = null;
        }
        if (!msg || typeof msg !== 'object') continue;
        var ip = normalizeIp(msg.ip || msg.ip_address || '');
        if (!ip) continue;
        var created = String(msg.created_at || row.created_at || '');
        var prev = byIp[ip];
        if (!prev || created >= String(prev.created || '')) {
          byIp[ip] = {
            created: created,
            banned: msg.banned !== false && msg.banned !== 'false' && msg.banned !== 0
          };
        }
      }
      Object.keys(byIp).forEach(function (ipKey) {
        if (byIp[ipKey].banned) merged[ipKey] = true;
        else delete merged[ipKey];
      });
    } catch (e) {}
  }
  const list = Object.keys(merged);
  bannedIpCache = { at: now, ips: list.length ? list : SEED_BLOCKED_IPS.slice() };
  return bannedIpCache.ips;
}

function visitorMatchesBannedList(ip, list) {
  var visitor = normalizeIp(ip);
  if (!visitor || !list || !list.length) return false;
  for (var i = 0; i < list.length; i++) {
    if (ipMatchesBan(visitor, list[i])) return true;
  }
  return false;
}

/** true → 403 Access Denied for banned abuse IPs (site must not load). */
async function shouldBlockBannedIp(request) {
  if (request.headers.get('x-vercel-cron') === '1') return false;
  const ip = clientIp(request);
  if (!ip) return false;
  // Fast path: seed list (no network) so this IP is denied even if CF board is down.
  if (visitorMatchesBannedList(ip, SEED_BLOCKED_IPS)) return true;
  try {
    const list = await loadBannedIps();
    return visitorMatchesBannedList(ip, list);
  } catch (e) {
    return visitorMatchesBannedList(ip, SEED_BLOCKED_IPS);
  }
}

/**
 * true → 403 Access Denied for hard-blocked countries (NG).
 * No IP exceptions — every visitor geo-tagged as that country is denied.
 */
function shouldBlockHardCountry(request) {
  if (request.headers.get('x-vercel-cron') === '1') return false;
  const country = clientCountry(request);
  return !!(country && HARD_BLOCKED_COUNTRIES.has(country));
}

/** true → return 403 Access Denied for this request. */
function shouldBlockColombia(request) {
  if (!CO_COUNTRY_BLOCK_ENABLED) return false;
  // Vercel Cron (e.g. /api/stories-purge) must always run.
  if (request.headers.get('x-vercel-cron') === '1') return false;

  const country = clientCountry(request);
  if (country !== BLOCKED_COUNTRY) return false;

  const ip = clientIp(request);
  if (ip && CO_ALLOW_IPS.has(ip)) return false;

  return true;
}

function postIdFrom(request) {
  const url = new URL(request.url);
  const q = url.searchParams.get('p') || url.searchParams.get('post') || url.searchParams.get('id');
  if (q) return String(q).trim();
  const m = url.pathname.match(/^\/(?:post|p)\/([^\/?#]+)/i);
  if (m && m[1]) {
    try {
      return decodeURIComponent(m[1]).trim();
    } catch (e) {
      return String(m[1]).trim();
    }
  }
  if (/^\/\d+$/.test(url.pathname)) return url.pathname.slice(1);
  return '';
}

function goneHtml(id) {
  const path = '/post/' + encodeURIComponent(String(id || ''));
  const title = 'This post is no longer available';
  const desc = 'This post was deleted and is no longer available on Ruinexpose.';
  return (
    '<!DOCTYPE html><html lang="en"><head>' +
    '<meta charset="UTF-8"/>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"/>' +
    '<title>' +
    title +
    '</title>' +
    '<meta name="description" content="' +
    desc +
    '"/>' +
    '<meta name="robots" content="noindex,nofollow"/>' +
    '<meta name="googlebot" content="noindex,nofollow"/>' +
    '<meta name="googlebot-image" content="noindex"/>' +
    '<link rel="canonical" href="' +
    SITE +
    path +
    '"/>' +
    '<meta property="og:title" content="' +
    title +
    '"/>' +
    '<meta property="og:description" content="' +
    desc +
    '"/>' +
    '<meta property="og:url" content="' +
    SITE +
    path +
    '"/>' +
    '<meta property="og:type" content="website"/>' +
    '</head><body style="background:#050506;color:#ececef;font-family:system-ui,sans-serif;padding:28px;max-width:640px;margin:0 auto;text-align:center">' +
    '<p style="color:#9a9aa3;font-size:13px;letter-spacing:.4px">RUINEXPOSE</p>' +
    '<h1 style="font-size:1.4rem;margin:18px 0 10px">' +
    title +
    '</h1>' +
    '<p style="color:#9a9aa3;line-height:1.45;margin:0 0 22px">' +
    desc +
    '</p>' +
    '<p><a href="/" style="color:#ff6a00;text-decoration:none;font-weight:700">Back to feed</a></p>' +
    '</body></html>'
  );
}

function goneResponse(id) {
  return new Response(goneHtml(id), {
    status: 410,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'CDN-Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow, noimageindex',
      Vary: 'User-Agent'
    }
  });
}

/**
 * Edge lookup must never hang Telegram/Safari on /post/:id.
 * CF worker /posts/:id can stall 10s+ — keep budgets short and skip CF for
 * numeric Supabase ids when SB already returned a definitive empty set.
 */
const LOOKUP_TIMEOUT_MS = 2000;
const LOOKUP_BUDGET_MS = 2800;

async function fetchJson(url, headers, ms) {
  const timeoutMs = Number(ms) || LOOKUP_TIMEOUT_MS;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  let timer = null;
  try {
    if (ctrl) {
      timer = setTimeout(function () {
        try {
          ctrl.abort();
        } catch (e) {}
      }, timeoutMs);
    }
    const r = await fetch(url, {
      headers: headers || {},
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined
    });
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isNumericPostId(id) {
  return /^\d+$/.test(String(id || '').trim());
}

function isUuidPostId(id) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    String(id || '').trim()
  );
}

function tagsIncludeAdminHidden(tags) {
  try {
    if (!tags) return false;
    var arr = tags;
    if (typeof tags === 'string') {
      try {
        arr = JSON.parse(tags);
      } catch (e) {
        return String(tags).indexOf('admin_hidden') >= 0;
      }
    }
    if (!Array.isArray(arr)) return false;
    for (var i = 0; i < arr.length; i++) {
      if (String(arr[i]) === 'admin_hidden') return true;
    }
  } catch (e) {}
  return false;
}

async function lookupSupabase(id) {
  const sbUrl =
    SUPABASE_URL +
    '/rest/v1/posts?id=eq.' +
    encodeURIComponent(id) +
    '&select=id,tags&limit=1';
  const rows = await fetchJson(sbUrl, {
    apikey: SUPABASE_ANON,
    Authorization: 'Bearer ' + SUPABASE_ANON,
    Accept: 'application/json'
  });
  if (!Array.isArray(rows)) return null; // request failed
  if (rows.length > 0 && rows[0] && rows[0].id != null) {
    // Temporarily hidden during free-removal review → treat as unavailable.
    if (tagsIncludeAdminHidden(rows[0].tags)) return false;
    return true;
  }
  return false; // confirmed empty
}

async function lookupCloudflare(id) {
  const cf =
    (await fetchJson(
      CF_API + '/posts/' + encodeURIComponent(id),
      {
        Accept: 'application/json',
        Origin: SITE,
        'User-Agent': 'Mozilla/5.0 RuiningSubsEdge/1.0'
      },
      1500
    )) ||
    (await fetchJson(
      CF_API + '/feed?id=' + encodeURIComponent(id) + '&limit=1',
      {
        Accept: 'application/json',
        Origin: SITE,
        'User-Agent': 'Mozilla/5.0 RuiningSubsEdge/1.0'
      },
      1500
    ));
  if (!cf) return null;
  const row = cf.post || (cf.posts && cf.posts[0]) || (cf.id != null ? cf : null);
  if (row && row.id != null) return true;
  // CF answered but no row — not a hard miss for UUID (feed may be empty).
  return false;
}

/** true = exists, false = confirmed missing, null = lookup failed (do not 410). */
async function postExists(id) {
  id = String(id || '').trim();
  if (!id) return null;

  const numeric = isNumericPostId(id);
  const uuid = isUuidPostId(id);

  const work = (async function () {
    // 1) Supabase first — source of truth for numeric posts.
    try {
      const sb = await lookupSupabase(id);
      if (sb === true) return true;
      if (sb === false) {
        // Numeric SB ids live only in Supabase. Do NOT wait on CF (often 10s+).
        if (numeric) return false;
        // UUID / other: check CF for worker-only posts.
      }
    } catch (e) {}

    // 2) CF only when UUID (or SB failed / non-numeric).
    if (uuid || !numeric) {
      try {
        const cf = await lookupCloudflare(id);
        if (cf === true) return true;
        if (cf === false && uuid) return false;
      } catch (e) {}
    }

    // 3) SB failed earlier — one last short SB probe before refusing to 410.
    try {
      const again = await lookupSupabase(id);
      if (again === true) return true;
      if (again === false && numeric) return false;
    } catch (e) {}

    return null;
  })();

  // Hard budget so Telegram never sits on a white spinner waiting for Edge.
  return await Promise.race([
    work,
    new Promise(function (resolve) {
      setTimeout(function () {
        resolve(null);
      }, LOOKUP_BUDGET_MS);
    })
  ]);
}

export default async function middleware(request) {
  // Banned abuse IPs first — Access Denied, do not load the SPA/API/assets.
  if (await shouldBlockBannedIp(request)) return accessDeniedResponse();

  // Hard country block (Nigeria) — no IP allowlist; Access Denied for all NG visitors.
  if (shouldBlockHardCountry(request)) return accessDeniedResponse();

  // Colombia country block (optional; currently disabled — CO visitors allowed).
  if (shouldBlockColombia(request)) return accessDeniedResponse();

  const ua = request.headers.get('user-agent') || '';
  const isBot = BOT_UA.test(ua);
  const url = new URL(request.url);
  const isPostPath = /^\/(?:post|p)\//i.test(url.pathname);
  const id = postIdFrom(request);

  // Humans + bots opening a post permalink: confirm it still exists.
  if (id && isPostPath) {
    const exists = await postExists(id);
    if (exists === false) return goneResponse(id);
  }

  if (!isBot) return;

  if (!id) return;

  const dest = new URL('/api/og', request.url);
  dest.search = '';
  dest.searchParams.set('p', id);
  return rewrite(dest);
}
