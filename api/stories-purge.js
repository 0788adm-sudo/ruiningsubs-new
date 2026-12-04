/**
 * Scheduled permanent purge of expired Stories (24h TTL).
 *
 * GET|POST /api/stories-purge
 * Auth: Authorization: Bearer <CRON_SECRET|STORIES_PURGE_SECRET>
 *    or  x-cron-secret: <secret>
 *    or  Authorization: Bearer <CF admin token>
 *
 * Query/body:
 *   limit?: number (1–150, default 75)
 *   dry_run?: 1|true
 *
 * Deletes Story rows + exclusive R2 media only. Never touches normal posts,
 * Goontok videos, or Print jobs that are not tagged __story__.
 */
'use strict';

const path = require('path');
const storiesApi = require(path.join(__dirname, '..', 'lib', 'stories'));

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-cron-secret',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

function json(res, status, body) {
  res.statusCode = status;
  Object.keys(cors).forEach(function (k) {
    res.setHeader(k, cors[k]);
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    if (req.method === 'GET' || req.method === 'HEAD') return resolve({});
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    var chunks = [];
    req.on('data', function (c) {
      chunks.push(c);
    });
    req.on('end', function () {
      var raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function bearerToken(req) {
  try {
    var auth = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
    var m = auth.match(/^Bearer\s+(.+)$/i);
    return m ? String(m[1] || '').trim() : '';
  } catch (e) {
    return '';
  }
}

async function verifyAdminToken(token) {
  token = String(token || '').trim();
  if (!token) return false;
  var CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
  var SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
  try {
    var r = await fetch(CF_API + '/admin/requests?status=pending&limit=1', {
      headers: { Authorization: 'Bearer ' + token, Origin: SITE },
      cache: 'no-store'
    });
    return r.ok;
  } catch (e) {
    return false;
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method !== 'GET' && req.method !== 'POST') {
    return json(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  var body = {};
  try {
    body = await readBody(req);
  } catch (e) {
    return json(res, 400, { ok: false, error: 'invalid_json' });
  }

  var cronOk = typeof storiesApi.cronSecretOk === 'function' && storiesApi.cronSecretOk(req, body);
  var adminOk = false;
  if (!cronOk) {
    try {
      adminOk = await verifyAdminToken(bearerToken(req));
    } catch (e) {
      adminOk = false;
    }
  }
  if (!cronOk && !adminOk) {
    return json(res, 401, { ok: false, error: 'cron_or_admin_required' });
  }

  var q = req.query || {};
  var limit = Number((body && body.limit) || q.limit || 75) || 75;
  var dryRun = !!(
    (body && (body.dry_run || body.dryRun)) ||
    q.dry_run === '1' ||
    q.dry_run === 'true' ||
    q.dryRun
  );

  try {
    var result = await storiesApi.purgeExpiredStories({ limit: limit, dry_run: dryRun });
    return json(res, 200, Object.assign({ source: 'stories-purge' }, result));
  } catch (e) {
    return json(res, 500, {
      ok: false,
      error: 'purge_failed',
      detail: String((e && e.message) || e).slice(0, 240)
    });
  }
};
