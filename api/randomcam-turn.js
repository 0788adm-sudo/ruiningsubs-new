/**
 * Temporary Cloudflare TURN / STUN credentials for RandomCam WebRTC.
 *
 * Env (Vercel):
 *   CF_TURN_TOKEN_ID   — Cloudflare Calls TURN key id
 *   CF_TURN_API_TOKEN  — API token that can mint TURN credentials
 *   CF_TURN_TTL        — optional TTL seconds (default 3600)
 *
 * GET|POST /api/randomcam-turn
 * Authorization: Bearer <supabase access token>
 *
 * Types: see lib/randomcam/types.ts (TurnCredentialsResponse)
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

const STUN_FALLBACK = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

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

async function verifySupabaseJwt(token) {
  if (!token) return false;
  try {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl
      ? setTimeout(function () {
          try {
            ctrl.abort();
          } catch (e) {}
        }, 2000)
      : null;
    var r;
    try {
      r = await fetch(SUPABASE_URL + '/auth/v1/user', {
        headers: {
          apikey: SUPABASE_ANON,
          Authorization: 'Bearer ' + token,
        },
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined,
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
    return r.ok;
  } catch (e) {
    return false;
  }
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

  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = ctrl
    ? setTimeout(function () {
        try {
          ctrl.abort();
        } catch (e) {}
      }, 3000)
    : null;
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
      signal: ctrl ? ctrl.signal : undefined,
    });
  } finally {
    if (timer) clearTimeout(timer);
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

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    json(res, 204, { ok: true, iceServers: [] });
    return;
  }
  if (!RANDOM_CAM.RANDOM_CAM_ENABLED) {
    json(res, 503, { ok: false, iceServers: [], error: 'paused', paused: true });
    return;
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    json(res, 405, { ok: false, iceServers: STUN_FALLBACK, error: 'method_not_allowed' });
    return;
  }

  var token = bearer(req);
  var authed = await verifySupabaseJwt(token);
  if (!authed) {
    json(res, 401, { ok: false, iceServers: [], error: 'unauthorized' });
    return;
  }

  var ttl = Math.max(60, Math.min(86400, Number(process.env.CF_TURN_TTL || 3600) || 3600));

  try {
    var ice = await cloudflareIceServers(ttl);
    if (ice) {
      json(res, 200, { ok: true, iceServers: ice, ttl: ttl, provider: 'cloudflare' });
      return;
    }
    json(res, 200, {
      ok: true,
      iceServers: STUN_FALLBACK,
      ttl: ttl,
      provider: 'stun-fallback',
      error: 'cf_turn_env_missing',
    });
  } catch (e) {
    json(res, 200, {
      ok: true,
      iceServers: STUN_FALLBACK,
      ttl: ttl,
      provider: 'stun-fallback',
      error: String((e && e.message) || e || 'turn_failed'),
    });
  }
};
