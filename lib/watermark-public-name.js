'use strict';

/**
 * Public name stamped on published photos.
 * Anonymous accounts use the same SubN alias as the feed, never anon_*.
 */
const { sanitizeUsername } = require('./photo-watermark');

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const BOARD_ANON_SUBS = '__ANON_SUBS__';
const BOARD_TTL_MS = 60000;

var boardCache = null;
var boardCacheAt = 0;

function rawWatermarkName(raw) {
  var s = String(raw || '').trim();
  try {
    s = decodeURIComponent(s);
  } catch (e) {}
  return s.replace(/^@+/, '').trim().slice(0, 80);
}

function isAnonymousWatermarkName(name) {
  var n = rawWatermarkName(name).toLowerCase();
  if (!n) return true;
  if (n === 'guest' || n === 'anon') return true;
  if (n.indexOf('anon_') === 0 || n.indexOf('anon:') === 0) return true;
  if (/^anon\d*$/.test(n) || /^anon_\d+$/.test(n)) return true;
  return false;
}

function anonIdFromWatermarkName(name) {
  var n = rawWatermarkName(name);
  if (/^anon[_:]/i.test(n)) n = n.replace(/^anon[_:]/i, '');
  return n
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
}

function subDisplayName(num) {
  var n = Number(num) || 0;
  return n > 0 ? 'Sub' + n : '';
}

/**
 * Names that can be stamped without a registry lookup.
 * Returns '' when an anonymous id still needs its SubN.
 */
function syncPublicWatermarkName(raw) {
  var name = rawWatermarkName(raw);
  if (/^Sub\d{1,8}$/i.test(name)) return 'Sub' + name.replace(/^Sub/i, '');
  var legacy = name.match(/^Anon_(\d{1,6})$/i);
  if (legacy) return 'Sub' + legacy[1];
  if (/^anon[_:]?\d{1,6}$/i.test(name)) return 'Sub' + name.replace(/^anon[_:]?/i, '');
  if (!isAnonymousWatermarkName(name)) return sanitizeUsername(name);
  var lower = name.toLowerCase();
  if (!name || lower === 'guest' || lower === 'anon') return 'Sub0';
  return '';
}

function parseBoardMsg(raw) {
  try {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    return JSON.parse(String(raw));
  } catch (e) {
    return null;
  }
}

function mapAnonSubRows(rows) {
  var byId = {};
  var max = 0;
  (rows || []).forEach(function (row) {
    var msg = parseBoardMsg(row && row.message);
    if (!msg || typeof msg !== 'object') return;
    var id = anonIdFromWatermarkName(msg.anonymous_user_id || msg.anon_id || msg.id || '');
    var num = Number(msg.sub_number || msg.n || 0) || 0;
    if (!id || id.length < 8 || num < 1) return;
    if (!byId[id] || num < byId[id]) byId[id] = num;
    if (num > max) max = num;
  });
  return { byId: byId, max: max };
}

async function cfJson(path, opts) {
  opts = Object.assign({ cache: 'no-store' }, opts || {});
  var ms = Math.max(1500, Number(opts.timeoutMs || 4000) || 4000);
  delete opts.timeoutMs;
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = null;
  if (ctrl) {
    opts.signal = ctrl.signal;
    timer = setTimeout(function () {
      try {
        ctrl.abort();
      } catch (eAbort) {}
    }, ms);
  }
  try {
    var r = await fetch(CF_API + path, opts);
    var j = await r.json().catch(function () {
      return {};
    });
    return { ok: r.ok, status: r.status, json: j };
  } catch (eFetch) {
    return { ok: false, status: 0, json: {} };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadAnonSubRows(deps) {
  if (deps && Array.isArray(deps.rows)) return { ok: true, rows: deps.rows };
  var now = Date.now();
  if (boardCache && now - boardCacheAt < BOARD_TTL_MS) return { ok: true, rows: boardCache };
  var res = await cfJson('/notifs?to=' + encodeURIComponent(BOARD_ANON_SUBS) + '&limit=2000');
  if (!res.ok) return { ok: false, rows: [] };
  var rows = (res.json && res.json.notifs) || [];
  boardCache = rows;
  boardCacheAt = now;
  return { ok: true, rows: rows };
}

async function resolvePublicWatermarkName(raw, deps) {
  var ready = syncPublicWatermarkName(raw);
  if (ready) return ready;
  var id = anonIdFromWatermarkName(raw);
  if (!id || id.length < 8) return 'Sub0';
  try {
    var loaded = await loadAnonSubRows(deps);
    if (!loaded.ok) return '';
    var board = mapAnonSubRows(loaded.rows);
    // The public registry page is capped, so a miss must not mint a new SubN.
    if (board.byId[id]) return subDisplayName(board.byId[id]);
    return '';
  } catch (e) {
    return '';
  }
}

module.exports = {
  rawWatermarkName: rawWatermarkName,
  isAnonymousWatermarkName: isAnonymousWatermarkName,
  anonIdFromWatermarkName: anonIdFromWatermarkName,
  syncPublicWatermarkName: syncPublicWatermarkName,
  mapAnonSubRows: mapAnonSubRows,
  resolvePublicWatermarkName: resolvePublicWatermarkName
};
