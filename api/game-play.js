// Game play intake: roulette / dice / tic_tac_toe.
// Free uses: 3 per game per cycle, then 24h recovery (independent counters).
// Anonymous sessions, pin rewards, XP-safe. Does NOT touch PayPal / Throne payment flows.
// Also hosts Stories actions (Hobby serverless cap — no extra /api file).

const path = require('path');
let storiesApi = null;
try {
  storiesApi = require(path.join(__dirname, '..', 'lib', 'stories'));
} catch (e) {
  storiesApi = null;
}

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const FC_ROULETTE = Number(process.env.FC_COST_ROULETTE || 10);
const FC_ROULETTE_PACK = Number(process.env.FC_COST_ROULETTE_PACK || 10);
const ROULETTE_PACK_SPINS = Number(process.env.ROULETTE_PACK_SPINS || 10);
const GAME_PACK_USES = Number(process.env.GAME_PACK_USES || ROULETTE_PACK_SPINS || 10);
const FREE_USES_PER_GAME = Number(process.env.FREE_USES_PER_GAME || 3);
const FREE_RECOVERY_MS = Number(process.env.FREE_RECOVERY_MS || (24 * 60 * 60 * 1000));
/** Hard allowlist for QA unlimited free plays — never grant without verified Supabase bearer. */
const QA_UNLIMITED_PLAY_USERS = String(process.env.QA_UNLIMITED_PLAY_USERS || 'mastermaster')
  .split(',')
  .map(function (s) { return String(s || '').replace(/^@/, '').trim().toLowerCase(); })
  .filter(Boolean);
const QA_UNLIMITED_PLAY_EMAILS = String(
  process.env.QA_UNLIMITED_PLAY_EMAILS || '0788adm@gmail.com,0788dm@gmail.com'
)
  .split(',')
  .map(function (s) { return String(s || '').trim().toLowerCase(); })
  .filter(Boolean);
const QA_UNLIMITED_FREE_LEFT = Math.max(50, Number(process.env.QA_UNLIMITED_FREE_LEFT || 999) || 999);
const FC_DICE = Number(process.env.FC_COST_DICE || 10);
const FC_DICE_PACK = Number(process.env.FC_COST_DICE_PACK || 10);
const FC_TTT_PACK = Number(process.env.FC_COST_TTT_PACK || 10);
/** Custom 30-option purchases removed — kept only so old env vars do not break boot. */
const FC_CUSTOM = Number(process.env.FC_COST_CUSTOM_ROULETTE || 250);
const CUSTOM_GAMES_ENABLED = false;
/** Prize slots (pin / +10d) are weighted higher so users win more often without guaranteeing wins. */
const ROULETTE_PRIZE_WEIGHT = Math.max(1, Number(process.env.ROULETTE_PRIZE_WEIGHT || 4) || 4);
const TRIKI_PIN_HOURS = Number(process.env.TRIKI_PIN_HOURS || 48);
const ROULETTE_PIN_HOURS = Number(process.env.ROULETTE_PIN_HOURS || 48);
const DICE_PIN_HOURS = Number(process.env.DICE_PIN_HOURS || 48);
/** Unified 48h pin duration for PIN A NEW PUBLICATION across Roulette / Dice / Triki. */
const PIN_PUBLICATION_HOURS = Number(process.env.PIN_PUBLICATION_HOURS || 48) || 48;
/** Dice rare prize: chance to unlock PIN A NEW PUBLICATION on a completed roll (halved vs prior 10% default). */
const DICE_PIN_PRIZE_RATE = Math.max(0, Math.min(0.35, Number(process.env.DICE_PIN_PRIZE_RATE || 0.05) || 0.05));
const EXTEND_10D_MS = 10 * 24 * 60 * 60 * 1000;
const BOARD_PLAYS = '__GAME_PLAYS__';
const BOARD_FREE = '__GAME_FREE_USES__';
const BOARD_FREE_LEGACY = '__GAME_FREE_DAY__';
const BOARD_PACKS = '__ROULETTE_PACKS__';
const BOARD_TRIKI = '__TRIKI_SESSIONS__';
const BOARD_PIN_REWARDS = '__PIN_REWARDS__';
const BOARD_EXTEND_REWARDS = '__GAME_EXTEND_REWARDS__';
const BOARD_COIN_REWARDS = '__GAME_COIN_REWARDS__';
const BOARD_PENDING_TASKS = '__GAME_PENDING_TASKS__';
const ROULETTE_COIN_PRIZE = Math.max(1, Number(process.env.ROULETTE_COIN_PRIZE || 10) || 10);
/** Max simultaneous pending challenges PER GAME (Roulette / Dice / Triki each have their own 15). */
const MAX_PENDING_CHALLENGES = Math.max(1, Number(process.env.MAX_PENDING_CHALLENGES || 15) || 15);
const LIVE_GAMES = { roulette: 1, dice: 1, tic_tac_toe: 1, triki: 1 };
let diceModesApi = null;
try { diceModesApi = require(path.join(__dirname, '..', 'dice-modes.js')); } catch (eDiceMod) { diceModesApi = null; }
const DICE_FREE_USES = Number((diceModesApi && diceModesApi.DICE_FREE_USES) || process.env.DICE_FREE_USES || 5) || 5;
const DICE_DAILY_TASK_GOAL = Number((diceModesApi && diceModesApi.DICE_DAILY_TASK_GOAL) || 1) || 1;
const DICE_DAILY_WINDOW_MS = Number((diceModesApi && diceModesApi.DICE_DAILY_WINDOW_MS) || (12 * 60 * 60 * 1000)) || (12 * 60 * 60 * 1000);
const DICE_DAILY_COINS = Number((diceModesApi && diceModesApi.DICE_DAILY_COINS) || 10) || 10;
const BOARD_DICE_DAILY = '__DICE_DAILY_REWARD__';
const BOARD_DICE_BAGS = '__DICE_MODE_BAGS__';

function freeUsesForGame(game) {
  game = normalizeGame(game) || 'roulette';
  if (game === 'dice') return DICE_FREE_USES;
  return FREE_USES_PER_GAME;
}

function pickCoherentDiceRoll(modeId, faceHint) {
  if (diceModesApi && typeof diceModesApi.pickDiceModeRoll === 'function') {
    return diceModesApi.pickDiceModeRoll(modeId || 'basic', faceHint);
  }
  var face = Math.max(1, Math.min(20, Math.floor(Number(faceHint) || 0) || (1 + Math.floor(Math.random() * 20))));
  return {
    mode: String(modeId || 'basic'),
    mode_id: String(modeId || 'basic'),
    mode_label: String(modeId || 'basic'),
    face: face,
    face_idx: face,
    text: 'Dice face ' + face,
    proof: 'photo',
    proof_type: 'photo',
    submission_type: 'photo_upload',
    destination: 'private',
    publish: 'upload',
    say: '',
    task: 'Dice face ' + face,
    task_id: 'dice_' + String(modeId || 'basic') + '_' + face,
    catalog_task_id: 'dice_' + String(modeId || 'basic') + '_' + face,
    wear: String(modeId || 'basic'),
    pose: 'Face ' + face,
    proof_text: 'Dice face ' + face
  };
}

async function loadDiceModeBag(user, modeId) {
  var mode = String(modeId || 'basic').toLowerCase();
  var rows = await fetchBoard(BOARD_DICE_BAGS);
  var best = null;
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'dice_shuffle_bag') return;
    if (normUser(msg.user || n.from_username) !== normUser(user)) return;
    if (String(msg.mode_id || msg.mode || '').toLowerCase() !== mode) return;
    if (!best || Number(msg.updatedAt || 0) >= Number(best.updatedAt || 0)) best = msg;
  });
  if (!best) return null;
  return {
    mode_id: mode,
    remaining: Array.isArray(best.remaining) ? best.remaining.map(Number) : [],
    drawn: Array.isArray(best.drawn) ? best.drawn.map(Number) : [],
    cycle: Number(best.cycle) || 1,
    updatedAt: Number(best.updatedAt || 0) || 0
  };
}

async function saveDiceModeBag(user, bag) {
  if (!bag || !bag.mode_id) return;
  var payload = {
    kind: 'dice_shuffle_bag',
    user: user,
    mode_id: String(bag.mode_id),
    remaining: Array.isArray(bag.remaining) ? bag.remaining.map(Number) : [],
    drawn: Array.isArray(bag.drawn) ? bag.drawn.map(Number) : [],
    cycle: Number(bag.cycle) || 1,
    updatedAt: Date.now()
  };
  await postBoard(BOARD_DICE_BAGS, user, 'dice_shuffle_bag', String(bag.mode_id), payload);
  return payload;
}

/** Server-authoritative without-replacement draw for one user + modality. */
async function pickCoherentDiceRollFromBag(user, modeId) {
  var mode = String(modeId || 'basic');
  var bag = await loadDiceModeBag(user, mode);
  var roll;
  if (diceModesApi && typeof diceModesApi.pickDiceModeRollFromBag === 'function') {
    roll = diceModesApi.pickDiceModeRollFromBag(mode, bag);
  } else {
    roll = pickCoherentDiceRoll(mode);
  }
  if (roll && roll.bag) {
    try { await saveDiceModeBag(user, roll.bag); } catch (eBagSave) {}
    // Do not leak mutable bag internals to the client response payload.
    var bagMeta = {
      bag_remaining: Number(roll.bag_remaining) || (roll.bag.remaining && roll.bag.remaining.length) || 0,
      bag_cycle: Number(roll.bag.cycle) || 1,
      bag_reshuffled: !!roll.bag_reshuffled
    };
    delete roll.bag;
    Object.assign(roll, bagMeta);
  }
  return roll;
}

function isCapacityExemptPendingTask(task) {
  if (!task) return false;
  var kind = String(task.rewardKind || task.reward_kind || '').toLowerCase();
  if (kind === 'pin_new_publication' || kind === 'pin_new' || kind === 'pin_publication') return true;
  if (kind === 'coins_10' || kind === 'coins' || kind === 'coin_prize') return true;
  if (task.autoPin || task.auto_pin) return true;
  if (task.coins_prize || task.coinsPrize) return true;
  var title = String(task.title || '').toUpperCase();
  if (title.indexOf('PIN A NEW PUBLICATION') >= 0) return true;
  if (title.indexOf('WIN 10 COINS') >= 0) return true;
  return false;
}

function normalizeCapacityGameId(game) {
  game = String(game || '').toLowerCase();
  if (game === 'triki' || game === 'ttt') return 'tic_tac_toe';
  return game;
}

function countCapacityPendingTasks(tasks, game) {
  game = normalizeCapacityGameId(game);
  return (tasks || []).filter(function (t) {
    if (!t) return false;
    if (isInactivePendingStatus(t.status)) return false;
    if (isCapacityExemptPendingTask(t)) return false;
    if (game && normalizeCapacityGameId(t.gameId || t.game) !== game) return false;
    return true;
  }).length;
}

function auditSanitizeDicePendingTasks(tasks) {
  var out = [];
  var report = { scanned: 0, repaired: 0, duplicates: 0, issues: [] };
  var seenSession = {};
  (tasks || []).forEach(function (t) {
    if (!t) return;
    report.scanned += 1;
    var cur = t;
    if (diceModesApi && typeof diceModesApi.sanitizeDiceTaskRecord === 'function' && String(t.gameId || t.game || '') === 'dice') {
      var sanitized = diceModesApi.sanitizeDiceTaskRecord(t);
      if (sanitized && sanitized.changed) {
        report.repaired += 1;
        report.issues = report.issues.concat(sanitized.issues || []);
        cur = sanitized.task;
      }
    }
    var sessKey = String(cur.gameId || cur.game || '') + '::' + String(cur.sessionId || '');
    if (sessKey !== '::' && !isInactivePendingStatus(cur.status)) {
      if (seenSession[sessKey]) {
        report.duplicates += 1;
        report.issues.push('duplicate_session:' + sessKey);
        // Keep newest active row; mark older duplicate deleted in the audit view only.
        var prev = seenSession[sessKey];
        if (Number(cur.updatedAt || 0) >= Number(prev.updatedAt || 0)) {
          prev.status = 'deleted';
          prev.deleteReason = prev.deleteReason || 'audit_duplicate';
          seenSession[sessKey] = cur;
        } else {
          cur = Object.assign({}, cur, { status: 'deleted', deleteReason: 'audit_duplicate' });
        }
      } else {
        seenSession[sessKey] = cur;
      }
    }
    out.push(cur);
  });
  report.capacity_count = countCapacityPendingTasks(out);
  report.capacity_max = MAX_PENDING_CHALLENGES;
  report.capacity_label = report.capacity_count + '/' + MAX_PENDING_CHALLENGES;
  return { tasks: out, report: report };
}

/** Server-authoritative weighted roulette index. Prize indices get elevated weight. */
function pickWeightedRouletteIdx(optionCount, prizeIndices) {
  optionCount = Math.max(2, Math.min(120, Math.floor(Number(optionCount) || 30)));
  var prizes = [];
  var seen = {};
  (Array.isArray(prizeIndices) ? prizeIndices : []).forEach(function (raw) {
    var idx = Math.floor(Number(raw));
    if (!isFinite(idx) || idx < 0 || idx >= optionCount || seen[idx]) return;
    seen[idx] = 1;
    prizes.push(idx);
  });
  if (!prizes.length) {
    return Math.floor(Math.random() * optionCount);
  }
  var weights = [];
  var total = 0;
  for (var i = 0; i < optionCount; i++) {
    var w = seen[i] ? ROULETTE_PRIZE_WEIGHT : 1;
    weights.push(w);
    total += w;
  }
  var roll = Math.random() * total;
  var acc = 0;
  for (var j = 0; j < optionCount; j++) {
    acc += weights[j];
    if (roll < acc) return j;
  }
  return optionCount - 1;
}

function packCostForGame(game) {
  game = normalizeGame(game);
  if (game === 'dice') return FC_DICE_PACK;
  if (game === 'tic_tac_toe') return FC_TTT_PACK;
  return FC_ROULETTE_PACK;
}

function packActionForGame(game) {
  game = normalizeGame(game);
  if (game === 'dice') return 'dice_pack';
  if (game === 'tic_tac_toe') return 'tic_tac_toe_pack';
  return 'roulette_pack';
}

var locks = new Map();
var recent = new Map();

function json(res, code, body, extraHeaders) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (extraHeaders && typeof extraHeaders === 'object') {
    Object.keys(extraHeaders).forEach(function (k) {
      res.setHeader(k, extraHeaders[k]);
    });
  }
  res.end(JSON.stringify(body));
}

var ANON_COOKIE = 'rs_anon_id';
var ANON_MAX_AGE = 60 * 60 * 24 * 365;
var BOARD_ANON_LINKS = '__ANON_LINKS__';
var BOARD_USERNAME_ALIASES = '__USERNAME_ALIASES__';
/** Permanent public SubN labels for anonymous users (display-only; does not rewrite posts). */
var BOARD_ANON_SUBS = '__ANON_SUBS__';
/** New Sub numbers start at this floor when the registry is empty / below it (existing keep their number). */
var ANON_SUB_FLOOR = Number(process.env.ANON_SUB_FLOOR || 6482);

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

function parseCookies(req) {
  var raw = String((req.headers && (req.headers.cookie || req.headers.Cookie)) || '');
  var out = {};
  raw.split(';').forEach(function (part) {
    var i = part.indexOf('=');
    if (i < 0) return;
    var k = part.slice(0, i).trim();
    var v = part.slice(i + 1).trim();
    if (k) {
      try { out[k] = decodeURIComponent(v || ''); } catch (e) { out[k] = v || ''; }
    }
  });
  return out;
}

function sanitizeAnonId(v) {
  // Lowercase so wallet / pack boards stay consistent across user= and anon_id=.
  return String(v || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
}

function mintAnonId() {
  return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 8);
}

function isValidAnonId(id) {
  id = sanitizeAnonId(id);
  return id.length >= 8 && id.length <= 48;
}

function anonCookieHeader(id, secure) {
  var parts = [
    ANON_COOKIE + '=' + encodeURIComponent(id),
    'Path=/',
    'Max-Age=' + ANON_MAX_AGE,
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function resolveAnonIdentity(req, body, query) {
  body = body || {};
  query = query || {};
  var cookies = parseCookies(req);
  var fromCookie = sanitizeAnonId(cookies[ANON_COOKIE]);
  var fromClient = sanitizeAnonId(
    body.anon_id || body.anonId || body.anonymous_user_id || query.anon_id || query.anonId || ''
  );
  var id = '';
  if (isValidAnonId(fromCookie)) id = fromCookie;
  else if (isValidAnonId(fromClient)) id = fromClient;
  else id = mintAnonId();
  var created = !(isValidAnonId(fromCookie) || isValidAnonId(fromClient));
  return { id: id, created: created, username: 'anon_' + id };
}

function isSecureReq(req) {
  var proto = String((req.headers && (req.headers['x-forwarded-proto'] || req.headers['X-Forwarded-Proto'])) || '').toLowerCase();
  return proto.indexOf('https') === 0 || String(process.env.VERCEL || '') === '1';
}

var __anonSubBoardCache = null;
var __anonSubBoardCacheAt = 0;
var ANON_SUB_BOARD_TTL_MS = 60000;

async function loadAnonSubBoard(opts) {
  opts = opts || {};
  var now = Date.now();
  if (!opts.force && __anonSubBoardCache && (now - __anonSubBoardCacheAt) < ANON_SUB_BOARD_TTL_MS) {
    return __anonSubBoardCache;
  }
  var rows = [];
  var fetchOk = false;
  try {
    var fetched = await cfFetch('/notifs?to=' + encodeURIComponent(BOARD_ANON_SUBS));
    fetchOk = !!(fetched && fetched.ok);
    rows = (fetched && fetched.json && fetched.json.notifs) || [];
  } catch (e) {
    rows = [];
    fetchOk = false;
  }
  var byId = {};
  var max = 0;
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg) return;
    var id = sanitizeAnonId(msg.anonymous_user_id || msg.anon_id || msg.id || '');
    var num = Number(msg.sub_number || msg.n || 0) || 0;
    if (!id || num < 1) return;
    if (!byId[id] || num < byId[id]) byId[id] = num;
    if (num > max) max = num;
  });
  var board = { byId: byId, max: max, fetchOk: fetchOk };
  // Do not remember a failed board fetch — a later CDN cache of [] would hide every Sub name.
  if (fetchOk) {
    __anonSubBoardCache = board;
    __anonSubBoardCacheAt = now;
  }
  return board;
}

async function getOrAssignSubNumber(anonId) {
  anonId = sanitizeAnonId(anonId);
  if (!isValidAnonId(anonId)) return null;
  var board = await loadAnonSubBoard();
  if (board.byId[anonId]) {
    return { sub_number: board.byId[anonId], display_name: 'Sub' + board.byId[anonId], created: false };
  }
  var next = Math.max(Number(board.max) || 0, (ANON_SUB_FLOOR || 6482) - 1) + 1;
  try {
    await postBoard(BOARD_ANON_SUBS, 'anon_' + anonId, 'anon_sub', String(next), {
      anonymous_user_id: anonId,
      sub_number: next,
      display_name: 'Sub' + next,
      at: Date.now()
    });
  } catch (e) {}
  // Invalidate cache then re-read in case of a concurrent assign.
  __anonSubBoardCache = null;
  __anonSubBoardCacheAt = 0;
  try {
    board = await loadAnonSubBoard({ force: true });
    if (board.byId[anonId]) {
      return { sub_number: board.byId[anonId], display_name: 'Sub' + board.byId[anonId], created: board.byId[anonId] === next };
    }
  } catch (e2) {}
  return { sub_number: next, display_name: 'Sub' + next, created: true };
}

async function ensureAnonSubNumbers(ids) {
  var list = Array.isArray(ids) ? ids : [];
  var out = {};
  var seen = {};
  for (var i = 0; i < list.length; i++) {
    var id = sanitizeAnonId(list[i]);
    if (!isValidAnonId(id) || seen[id]) continue;
    seen[id] = 1;
    var row = await getOrAssignSubNumber(id);
    if (row && row.sub_number) out[id] = row.sub_number;
  }
  return out;
}

async function handleAnonSubs(req, res, body, query) {
  body = body || {};
  query = query || {};
  var action = String(body.action || query.action || '').toLowerCase();
  if (action === 'list_anon_subs' || action === 'anon_subs') {
    var board = await loadAnonSubBoard();
    var subs = Object.keys(board.byId).map(function (id) {
      return {
        anonymous_user_id: id,
        sub_number: board.byId[id],
        display_name: 'Sub' + board.byId[id]
      };
    });
    subs.sort(function (a, b) { return a.sub_number - b.sub_number; });
    // Public Sub registry — identical for every visitor. GET only; never cache writes or a failed fetch.
    var cachePublic =
      String((req && req.method) || 'GET').toUpperCase() === 'GET' &&
      !!board.fetchOk &&
      subs.length > 0;
    return json(
      res,
      200,
      { ok: true, subs: subs, max: board.max || 0 },
      cachePublic
        ? {
            'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
            'CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60',
            'Cloudflare-CDN-Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60'
          }
        : null
    );
  }
  var rawIds = body.anon_ids || body.ids || body.anonymous_user_ids || query.anon_ids || '';
  var ids = Array.isArray(rawIds)
    ? rawIds
    : String(rawIds || '')
        .split(',')
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
  if (body.anon_id || body.anonymous_user_id || query.anon_id) {
    ids.push(body.anon_id || body.anonymous_user_id || query.anon_id);
  }
  var map = await ensureAnonSubNumbers(ids);
  var subs = Object.keys(map).map(function (id) {
    return { anonymous_user_id: id, sub_number: map[id], display_name: 'Sub' + map[id] };
  });
  return json(res, 200, { ok: true, subs: subs, map: map });
}

async function handleAnonIdentity(req, res, body, query) {
  body = body || {};
  query = query || {};
  var action = String(body.action || query.action || '').toLowerCase();
  var resolved = resolveAnonIdentity(req, body, query);
  var cookie = anonCookieHeader(resolved.id, isSecureReq(req));
  if (action === 'link_anon') {
    var registered = String(body.registered_user || body.user || body.username || '')
      .replace(/^@/, '')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .slice(0, 40);
    if (!registered || isAnonUser(normUser(registered))) {
      return json(res, 400, { ok: false, error: 'invalid_registered_user' }, { 'Set-Cookie': cookie });
    }
    try {
      await postBoard(BOARD_ANON_LINKS, registered, 'anon_link', resolved.id, {
        anonymous_user_id: resolved.id,
        registered_user: registered,
        at: Date.now()
      });
    } catch (e) {}
    var linkedSub = null;
    try { linkedSub = await getOrAssignSubNumber(resolved.id); } catch (e) {}
    return json(res, 200, {
      ok: true,
      anonymous_user_id: resolved.id,
      account_type: 'anonymous',
      linked_to: registered,
      username: resolved.username,
      sub_number: linkedSub && linkedSub.sub_number ? linkedSub.sub_number : null,
      display_name: linkedSub && linkedSub.display_name ? linkedSub.display_name : null
    }, { 'Set-Cookie': cookie });
  }
  var sub = null;
  try { sub = await getOrAssignSubNumber(resolved.id); } catch (e) {}
  return json(res, 200, {
    ok: true,
    anonymous_user_id: resolved.id,
    account_type: 'anonymous',
    username: resolved.username,
    created: !!resolved.created,
    sub_number: sub && sub.sub_number ? sub.sub_number : null,
    display_name: sub && sub.display_name ? sub.display_name : null
  }, { 'Set-Cookie': cookie });
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    var chunks = [];
    req.on('data', function (c) { chunks.push(c); });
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

function normUser(u) {
  return String(u || '').replace(/^@/, '').trim().toLowerCase().slice(0, 64);
}

function dayKey(d) {
  d = d || new Date();
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}

function parseMsg(raw) {
  try {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    return JSON.parse(String(raw));
  } catch (e) {
    return null;
  }
}

function normalizeGame(game) {
  game = String(game || '').toLowerCase().trim();
  if (game === 'triki') return 'tic_tac_toe';
  return game;
}

function isAnonUser(user) {
  return !user || user === 'anon' || user === 'guest' || user.indexOf('anon_') === 0 || user.indexOf('anon:') === 0;
}

function resolvePlayer(body, query, req) {
  var registered = normUser((body && (body.user || body.username)) || (query && (query.user || query.username)) || '');
  var anonRaw = String((body && (body.anon_id || body.anonId || body.anonymous_user_id || body.session_token)) || (query && (query.anon_id || query.anonId || query.anonymous_user_id)) || '').trim();
  anonRaw = sanitizeAnonId(anonRaw);
  // Prefer HttpOnly cookie over client-supplied id (anti-spoof for same browser).
  if (req) {
    try {
      var fromCookie = sanitizeAnonId(parseCookies(req)[ANON_COOKIE]);
      if (isValidAnonId(fromCookie)) anonRaw = fromCookie;
    } catch (e) {}
  }
  if (registered && !isAnonUser(registered)) {
    return { user: registered, anon: false, registered: true };
  }
  // Registered-looking payload that is actually anon_<id>
  if (registered && isAnonUser(registered)) {
    var stripped = sanitizeAnonId(registered.replace(/^anon[_:]/i, ''));
    if (isValidAnonId(stripped)) {
      return { user: 'anon_' + stripped, anon: true, registered: false, anonId: stripped };
    }
  }
  if (isValidAnonId(anonRaw)) {
    return { user: 'anon_' + anonRaw, anon: true, registered: false, anonId: anonRaw };
  }
  return { user: '', anon: true, registered: false };
}

async function cfFetch(path, opts) {
  opts = Object.assign({ cache: 'no-store' }, opts || {});
  var ms = Math.max(1500, Number(opts.timeoutMs || 8000) || 8000);
  delete opts.timeoutMs;
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = null;
  if (ctrl) {
    opts.signal = ctrl.signal;
    timer = setTimeout(function () {
      try { ctrl.abort(); } catch (eAbort) {}
    }, ms);
  }
  try {
    var r = await fetch(CF_API + path, opts);
    var j = await r.json().catch(function () { return {}; });
    return { ok: r.ok, status: r.status, json: j };
  } catch (eFetch) {
    return { ok: false, status: 0, json: {}, error: String((eFetch && eFetch.message) || eFetch || 'cf_fetch_failed') };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function fetchBoard(board) {
  var res = await cfFetch('/notifs?to=' + encodeURIComponent(board));
  return (res.json && res.json.notifs) || [];
}

async function postBoard(board, from, type, postId, message) {
  return cfFetch('/notifs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      to_username: board,
      from_username: from,
      type: type,
      post_id: String(postId || ''),
      message: typeof message === 'string' ? message : JSON.stringify(message)
    })
  });
}

function sanitizeUsername(v) {
  return String(v || '')
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '')
    .slice(0, 40);
}

function permanentAccountId(body) {
  body = body || {};
  var authId = String(body.auth_user_id || body.user_id || body.uid || '').trim();
  if (/^[0-9a-f-]{16,}$/i.test(authId)) return authId.slice(0, 64);
  var anon = sanitizeAnonId(body.anon_id || body.anonymous_user_id || body.anonId || '');
  if (isValidAnonId(anon)) return 'anon_' + anon;
  return '';
}

async function sbRestIdentity(path, opts) {
  if (!SB_URL || !SB_KEY) throw new Error('Missing Supabase env');
  var r = await fetch(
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
  var text = await r.text();
  var data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { ok: r.ok, status: r.status, data: data, error: r.ok ? null : String(text || '').slice(0, 240) };
}

async function verifySupabaseBearer(req) {
  var h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  var m = h.match(/^Bearer\s+(.+)$/i);
  var token = m ? String(m[1] || '').trim() : '';
  if (!token || token.length < 20) return null;
  try {
    var r = await fetch(SB_URL + '/auth/v1/user', {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token },
      cache: 'no-store'
    });
    if (!r.ok) return null;
    var j = await r.json().catch(function () { return null; });
    if (!j || !j.id) return null;
    var meta = j.user_metadata || {};
    return {
      id: String(j.id),
      email: String(j.email || ''),
      username: sanitizeUsername(meta.username || '')
    };
  } catch (e) {
    return null;
  }
}

/**
 * QA-only unlimited free plays. Requires:
 * 1) claimed player.user on hard allowlist
 * 2) verified Supabase bearer for that same account (username or email)
 * Spoofing body.user without a matching session token never grants unlimited plays.
 */
async function isQaUnlimitedPlayUser(req, player) {
  try {
    if (!req || !player || player.anon || !player.user) return false;
    var claimed = normUser(player.user);
    if (!claimed || QA_UNLIMITED_PLAY_USERS.indexOf(claimed) < 0) return false;
    var auth = await verifySupabaseBearer(req);
    if (!auth || !auth.id) return false;
    var authName = normUser(auth.username || '');
    var authEmail = String(auth.email || '').trim().toLowerCase();
    var nameOk = !!authName && authName === claimed && QA_UNLIMITED_PLAY_USERS.indexOf(authName) >= 0;
    var emailOk = !!authEmail && QA_UNLIMITED_PLAY_EMAILS.indexOf(authEmail) >= 0;
    return !!(nameOk || emailOk);
  } catch (e) {
    return false;
  }
}

function applyQaUnlimitedSnapshot(snap) {
  snap = snap || freeSnapshot([], '');
  snap.free_left = {
    roulette: QA_UNLIMITED_FREE_LEFT,
    dice: QA_UNLIMITED_FREE_LEFT,
    tic_tac_toe: QA_UNLIMITED_FREE_LEFT
  };
  snap.free_used = { roulette: 0, dice: 0, tic_tac_toe: 0 };
  snap.recovery_ends_at = { roulette: 0, dice: 0, tic_tac_toe: 0 };
  snap.recovery_ms = { roulette: 0, dice: 0, tic_tac_toe: 0 };
  snap.qa_unlimited = true;
  snap.qa_unlimited_user = true;
  return snap;
}

var __aliasBoardCache = null;
var __aliasBoardCacheAt = 0;
var ALIAS_BOARD_TTL_MS = 60000;

async function loadAliasBoardMap(opts) {
  opts = opts || {};
  var now = Date.now();
  if (!opts.force && __aliasBoardCache && (now - __aliasBoardCacheAt) < ALIAS_BOARD_TTL_MS) {
    return __aliasBoardCache;
  }
  var rows = await fetchBoard(BOARD_USERNAME_ALIASES);
  var map = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg) return;
    var alias = sanitizeUsername(msg.alias || msg.from || msg.old || '');
    var current = sanitizeUsername(msg.current_username || msg.to || msg.username || '');
    var uid = String(msg.user_id || '').trim();
    if (!alias || !current) return;
    map[normUser(alias)] = {
      alias: alias,
      current_username: current,
      user_id: uid || null,
      previous_username: sanitizeUsername(msg.previous_username || msg.from || alias) || alias
    };
  });
  __aliasBoardCache = map;
  __aliasBoardCacheAt = now;
  return map;
}

async function recordUsernameAlias(alias, current, userId, previous) {
  alias = sanitizeUsername(alias);
  current = sanitizeUsername(current);
  if (!alias || !current) return;
  var payload = {
    alias: alias,
    current_username: current,
    user_id: userId || null,
    previous_username: sanitizeUsername(previous || alias) || alias,
    at: Date.now()
  };
  try {
    await postBoard(BOARD_USERNAME_ALIASES, current, 'username_alias', alias, payload);
  } catch (e) {}
  __aliasBoardCache = null;
  __aliasBoardCacheAt = 0;
  // Optional SQL table (migration 20261118). Ignore if missing.
  try {
    await sbRestIdentity('/rest/v1/username_aliases', {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        alias: alias,
        user_id: userId || ('name:' + normUser(current)),
        current_username: current,
        previous_username: sanitizeUsername(previous || alias) || alias,
        updated_at: new Date().toISOString()
      })
    });
  } catch (e) {}
}

async function sbUpdateByUsername(table, col, fromName, toName) {
  var path =
    '/rest/v1/' +
    encodeURIComponent(table) +
    '?' +
    encodeURIComponent(col) +
    '=eq.' +
    encodeURIComponent(fromName);
  var body = {};
  body[col] = toName;
  return sbRestIdentity(path, { method: 'PATCH', body: JSON.stringify(body) });
}

async function migrateUsernameRecords(fromName, toName, userId) {
  fromName = sanitizeUsername(fromName);
  toName = sanitizeUsername(toName);
  userId = String(userId || '').trim();
  var report = { from: fromName, to: toName, user_id: userId || null, steps: [] };

  function note(step, res) {
    report.steps.push({
      step: step,
      ok: !!(res && res.ok),
      status: res ? res.status : 0,
      error: res && res.error ? res.error : null,
      count: Array.isArray(res && res.data) ? res.data.length : null
    });
  }

  // Stamp + rename posts (do not delete). Prefer user_id when column exists.
  if (userId) {
    try {
      var stamp = await sbRestIdentity(
        '/rest/v1/posts?or=(username.eq.' +
          encodeURIComponent(fromName) +
          ',username.eq.' +
          encodeURIComponent(toName) +
          ',username.ilike.' +
          encodeURIComponent(fromName) +
          ')',
        {
          method: 'PATCH',
          body: JSON.stringify({ user_id: userId, username: toName })
        }
      );
      // If user_id column missing, fall back to username-only rename.
      if (!stamp.ok && /user_id/i.test(String(stamp.error || ''))) {
        stamp = await sbUpdateByUsername('posts', 'username', fromName, toName);
        try {
          await sbUpdateByUsername('posts', 'username', fromName.toLowerCase(), toName);
        } catch (e) {}
      }
      note('posts_stamp_rename', stamp);
    } catch (e) {
      note('posts_stamp_rename', { ok: false, status: 0, error: String(e && e.message || e) });
    }
  } else {
    note('posts_rename', await sbUpdateByUsername('posts', 'username', fromName, toName));
  }

  // Case-insensitive leftover posts under old handle
  try {
    var left = await sbRestIdentity(
      '/rest/v1/posts?username=ilike.' + encodeURIComponent(fromName) + '&select=id,username',
      { method: 'GET' }
    );
    if (left.ok && Array.isArray(left.data)) {
      for (var i = 0; i < left.data.length; i++) {
        var row = left.data[i];
        if (!row || normUser(row.username) === normUser(toName)) continue;
        var patch = { username: toName };
        if (userId) patch.user_id = userId;
        var up = await sbRestIdentity('/rest/v1/posts?id=eq.' + encodeURIComponent(String(row.id)), {
          method: 'PATCH',
          body: JSON.stringify(patch)
        });
        if (!up.ok && userId && /user_id/i.test(String(up.error || ''))) {
          up = await sbRestIdentity('/rest/v1/posts?id=eq.' + encodeURIComponent(String(row.id)), {
            method: 'PATCH',
            body: JSON.stringify({ username: toName })
          });
        }
        note('post_' + row.id, up);
      }
    }
  } catch (e) {}

  note('comments_username', await sbUpdateByUsername('comments', 'username', fromName, toName));
  try {
    await sbUpdateByUsername('comments', 'user', fromName, toName);
  } catch (e) {}
  note('user_saves', await sbUpdateByUsername('user_saves', 'username', fromName, toName));
  note('messages_from', await sbUpdateByUsername('messages', 'from_user', fromName, toName));
  note('messages_to', await sbUpdateByUsername('messages', 'to_user', fromName, toName));
  note('notifs_to', await sbUpdateByUsername('notifications', 'to_username', fromName, toName));
  note('notifs_from', await sbUpdateByUsername('notifications', 'from_username', fromName, toName));

  // Follows: rewrite endpoints (no bulk username column)
  try {
    var f1 = await sbRestIdentity(
      '/rest/v1/follows?follower=eq.' + encodeURIComponent(fromName) + '&select=follower,following',
      { method: 'GET' }
    );
    var rows1 = (f1.ok && Array.isArray(f1.data) ? f1.data : []) || [];
    for (var fi = 0; fi < rows1.length; fi++) {
      var fr = rows1[fi];
      await sbRestIdentity('/rest/v1/follows', {
        method: 'POST',
        headers: {
          apikey: SB_KEY,
          Authorization: 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({ follower: toName, following: fr.following })
      });
      await sbRestIdentity(
        '/rest/v1/follows?follower=eq.' +
          encodeURIComponent(fromName) +
          '&following=eq.' +
          encodeURIComponent(fr.following),
        { method: 'DELETE' }
      );
    }
    var f2 = await sbRestIdentity(
      '/rest/v1/follows?following=eq.' + encodeURIComponent(fromName) + '&select=follower,following',
      { method: 'GET' }
    );
    var rows2 = (f2.ok && Array.isArray(f2.data) ? f2.data : []) || [];
    for (var fj = 0; fj < rows2.length; fj++) {
      var fr2 = rows2[fj];
      await sbRestIdentity('/rest/v1/follows', {
        method: 'POST',
        headers: {
          apikey: SB_KEY,
          Authorization: 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify({ follower: fr2.follower, following: toName })
      });
      await sbRestIdentity(
        '/rest/v1/follows?follower=eq.' +
          encodeURIComponent(fr2.follower) +
          '&following=eq.' +
          encodeURIComponent(fromName),
        { method: 'DELETE' }
      );
    }
    note('follows', { ok: true, status: 200, data: rows1.concat(rows2) });
  } catch (e) {
    note('follows', { ok: false, status: 0, error: String(e && e.message || e) });
  }

  // Profiles: rename in place by permanent user_id when possible, then free old handle.
  try {
    var renamedInPlace = false;
    if (userId && String(userId).indexOf('name:') !== 0) {
      var byUid = await sbRestIdentity(
        '/rest/v1/profiles?user_id=eq.' + encodeURIComponent(userId),
        {
          method: 'PATCH',
          body: JSON.stringify({
            username: toName,
            user_id: userId,
            updated_at: new Date().toISOString()
          })
        }
      );
      if (byUid.ok) {
        renamedInPlace = true;
        note('profile_rename_by_user_id', byUid);
      } else if (/user_id/i.test(String(byUid.error || ''))) {
        note('profile_rename_by_user_id', byUid);
      } else {
        note('profile_rename_by_user_id', byUid);
      }
    }
    if (!renamedInPlace) {
      var pup = await sbRestIdentity('/rest/v1/profiles?username=eq.' + encodeURIComponent(toName), {
        method: 'PATCH',
        body: JSON.stringify(
          userId
            ? { user_id: userId, updated_at: new Date().toISOString() }
            : { updated_at: new Date().toISOString() }
        )
      });
      if (!pup.ok && userId && /user_id/i.test(String(pup.error || ''))) {
        pup = await sbRestIdentity('/rest/v1/profiles?username=eq.' + encodeURIComponent(toName), {
          method: 'PATCH',
          body: JSON.stringify({ updated_at: new Date().toISOString() })
        });
      }
      note('profile_stamp', pup);
      // Fallback: rename the old row's username column in place
      if (normUser(fromName) !== normUser(toName)) {
        var ren = await sbRestIdentity('/rest/v1/profiles?username=eq.' + encodeURIComponent(fromName), {
          method: 'PATCH',
          body: JSON.stringify(
            userId
              ? { username: toName, user_id: userId, updated_at: new Date().toISOString() }
              : { username: toName, updated_at: new Date().toISOString() }
          )
        });
        note('profile_rename_old_row', ren);
      }
    }
    if (normUser(fromName) !== normUser(toName)) {
      // Delete orphan old-username rows that are NOT this account (frees the handle).
      var left = await sbRestIdentity(
        '/rest/v1/profiles?username=ilike.' +
          encodeURIComponent(fromName) +
          '&select=username,user_id&limit=10',
        { method: 'GET' }
      );
      if (left.ok && Array.isArray(left.data)) {
        for (var pi = 0; pi < left.data.length; pi++) {
          var prow = left.data[pi];
          if (!prow || !prow.username) continue;
          if (normUser(prow.username) === normUser(toName)) continue;
          if (userId && prow.user_id && String(prow.user_id) === String(userId)) continue;
          var delOne = await sbRestIdentity(
            '/rest/v1/profiles?username=eq.' + encodeURIComponent(prow.username),
            { method: 'DELETE' }
          );
          note('profile_delete_orphan_' + prow.username, delOne);
        }
      }
    }
  } catch (e) {
    note('profiles', { ok: false, status: 0, error: String(e && e.message || e) });
  }

  // Wallet keys still use username strings — migrate when possible
  try {
    note('coin_wallets', await sbUpdateByUsername('coin_wallets', 'user_id', fromName, toName));
  } catch (e) {}
  try {
    await cfFetch('/wallet/rename', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({ from: fromName, to: toName })
    });
  } catch (e) {}

  await recordUsernameAlias(fromName, toName, userId, fromName);
  await recordUsernameAlias(fromName.toLowerCase(), toName, userId, fromName);
  await recordUsernameAlias(toName, toName, userId, fromName);
  await recordUsernameAlias(toName.toLowerCase(), toName, userId, fromName);

  return report;
}

async function resolveUsernameIdentity(queryName) {
  var q = sanitizeUsername(queryName);
  var out = {
    ok: true,
    query: q,
    current_username: q,
    user_id: null,
    aliases: [],
    posts_count: 0
  };
  if (!q) return out;

  var aliasMap = await loadAliasBoardMap();
  var hit = aliasMap[normUser(q)];
  if (hit) {
    out.current_username = hit.current_username;
    out.user_id = hit.user_id || null;
  }

  try {
    var ar = await sbRestIdentity(
      '/rest/v1/username_aliases?or=(alias.ilike.' +
        encodeURIComponent(q) +
        ',current_username.ilike.' +
        encodeURIComponent(q) +
        ')&select=alias,user_id,current_username,previous_username&limit=40',
      { method: 'GET' }
    );
    if (ar.ok && Array.isArray(ar.data) && ar.data.length) {
      out.aliases = ar.data;
      out.current_username = ar.data[0].current_username || out.current_username;
      out.user_id = ar.data[0].user_id || out.user_id;
    }
  } catch (e) {}

  // Collect alias list from board for this account
  Object.keys(aliasMap).forEach(function (k) {
    var row = aliasMap[k];
    if (!row) return;
    if (normUser(row.current_username) === normUser(out.current_username) || (out.user_id && row.user_id === out.user_id)) {
      if (out.aliases.every(function (a) { return normUser(a.alias) !== normUser(row.alias); })) {
        out.aliases.push(row);
      }
    }
  });

  // Profile lookup (current display name)
  try {
    var pr = await sbRestIdentity(
      '/rest/v1/profiles?username=ilike.' + encodeURIComponent(out.current_username) + '&select=*&limit=1',
      { method: 'GET' }
    );
    if (pr.ok && Array.isArray(pr.data) && pr.data[0]) {
      out.profile = pr.data[0];
      out.current_username = pr.data[0].username || out.current_username;
      if (pr.data[0].user_id) out.user_id = pr.data[0].user_id;
    }
  } catch (e) {}

  // Count posts for current + aliases (username match; user_id when column exists)
  try {
    var names = [out.current_username]
      .concat(
        (out.aliases || []).map(function (a) {
          return a.alias || a.previous_username;
        })
      )
      .filter(Boolean);
    var uniq = [];
    names.forEach(function (n) {
      if (uniq.every(function (x) { return normUser(x) !== normUser(n); })) uniq.push(n);
    });
    var orParts = uniq.map(function (n) {
      return 'username.ilike.' + encodeURIComponent(n);
    });
    async function countWith(parts) {
      var list = await sbRestIdentity(
        '/rest/v1/posts?or=(' + parts.join(',') + ')&select=id&limit=200',
        { method: 'GET' }
      );
      if (list.ok && Array.isArray(list.data)) return list.data.length;
      return -1;
    }
    var nCount = await countWith(orParts);
    if (nCount < 0 && out.user_id) {
      // ignore
    } else if (nCount >= 0) {
      out.posts_count = nCount;
    }
    if (out.user_id) {
      var withUid = orParts.concat(['user_id.eq.' + encodeURIComponent(out.user_id)]);
      var n2 = await countWith(withUid);
      if (n2 >= 0) out.posts_count = n2;
    }
  } catch (e) {}

  return out;
}

async function handleUsernameIdentity(req, res, body, query) {
  body = body || {};
  query = query || {};
  var action = String(body.action || query.action || '').toLowerCase();

  if (action === 'resolve_username' || action === 'username_resolve') {
    var q = sanitizeUsername(body.username || body.user || query.username || query.user || '');
    var resolved = await resolveUsernameIdentity(q);
    return json(res, 200, resolved);
  }

  if (action === 'list_aliases' || action === 'username_aliases') {
    var map = await loadAliasBoardMap();
    return json(res, 200, { ok: true, aliases: Object.keys(map).map(function (k) { return map[k]; }) });
  }

  if (
    action === 'rename_username' ||
    action === 'sync_username' ||
    action === 'repair_username' ||
    action === 'username_rename'
  ) {
    var fromName = sanitizeUsername(body.from || body.old_username || body.old || '');
    var toName = sanitizeUsername(body.to || body.new_username || body.username || body.new || '');
    var userId = permanentAccountId(body);
    var authUser = await verifySupabaseBearer(req);
    var adminTok = bearerToken(req);
    var adminOk = false;
    try {
      adminOk = await verifyAdminToken(adminTok);
    } catch (e) {
      adminOk = false;
    }

    // Permanent admin purge (2026-11-24): UkPaki29 / UkPakiUmayr29 are closed —
    // do not auto-repair those handles. Explicit from/to still required.

    if (!fromName || !toName) {
      return json(res, 400, { ok: false, error: 'need_from_and_to' });
    }
    if (toName.length < 3) {
      return json(res, 400, { ok: false, error: 'username_too_short' });
    }

    // Authorize: admin, or Supabase session whose username/id matches the rename.
    var allowed = !!adminOk;
    if (!allowed && authUser) {
      if (!userId && authUser.id) userId = authUser.id;
      if (
        normUser(authUser.username) === normUser(fromName) ||
        normUser(authUser.username) === normUser(toName) ||
        (body.auth_user_id && String(body.auth_user_id) === String(authUser.id))
      ) {
        allowed = true;
      }
    }
    // Local/dev fallback: allow when caller proves anon permanent id already stamped on posts.
    if (!allowed && userId && String(userId).indexOf('anon_') === 0) {
      try {
        var probe = await sbRestIdentity(
          '/rest/v1/posts?tags=cs.{"anon_id:' +
            encodeURIComponent(userId.replace(/^anon_/, '')) +
            '"}&select=id&limit=1',
          { method: 'GET' }
        );
        if (probe.ok && Array.isArray(probe.data) && probe.data.length) allowed = true;
      } catch (e) {}
    }
    if (!allowed) {
      return json(res, 401, { ok: false, error: 'auth_required' });
    }

    if (!userId) userId = authUser && authUser.id ? authUser.id : 'name:' + normUser(toName);

    // Case-insensitive uniqueness after auth — blocks races on the same handle.
    if (normUser(fromName) !== normUser(toName)) {
      try {
        var takenProbe = await sbRestIdentity(
          '/rest/v1/profiles?username=ilike.' +
            encodeURIComponent(toName) +
            '&select=username,user_id&limit=5',
          { method: 'GET' }
        );
        if (takenProbe.ok && Array.isArray(takenProbe.data)) {
          for (var ti = 0; ti < takenProbe.data.length; ti++) {
            var trow = takenProbe.data[ti];
            if (!trow || !trow.username) continue;
            if (normUser(trow.username) !== normUser(toName)) continue;
            var sameAccount =
              (userId && trow.user_id && String(trow.user_id) === String(userId)) ||
              normUser(trow.username) === normUser(fromName);
            if (!sameAccount) {
              return json(res, 409, { ok: false, error: 'username_taken', username: trow.username });
            }
          }
        }
      } catch (eTaken) {}
      try {
        var aliasTaken = await sbRestIdentity(
          '/rest/v1/username_aliases?or=(alias.ilike.' +
            encodeURIComponent(toName) +
            ',current_username.ilike.' +
            encodeURIComponent(toName) +
            ')&select=alias,user_id,current_username&limit=10',
          { method: 'GET' }
        );
        if (aliasTaken.ok && Array.isArray(aliasTaken.data)) {
          for (var ai = 0; ai < aliasTaken.data.length; ai++) {
            var arow = aliasTaken.data[ai];
            if (!arow) continue;
            var pointsHere =
              normUser(arow.current_username) === normUser(fromName) ||
              (userId && arow.user_id && String(arow.user_id) === String(userId));
            if (pointsHere) continue;
            if (
              normUser(arow.alias) === normUser(toName) ||
              normUser(arow.current_username) === normUser(toName)
            ) {
              return json(res, 409, {
                ok: false,
                error: 'username_taken',
                username: arow.current_username || arow.alias
              });
            }
          }
        }
      } catch (eAlias) {}
    }

    var report = await migrateUsernameRecords(fromName, toName, userId);
    var after = await resolveUsernameIdentity(toName);
    return json(res, 200, {
      ok: true,
      renamed: true,
      from: fromName,
      to: toName,
      user_id: userId,
      report: report,
      identity: after
    });
  }

  return json(res, 400, { ok: false, error: 'unknown_identity_action' });
}

/**
 * CF wallets are case-sensitive (MasterSan ≠ mastersan). Never lowercase before spend.
 * Same resolve order as /api/delete-post: probe CF + coin_wallets across case variants,
 * spend from the funded key. Prevents false "insufficient" when the header shows coins.
 */
function walletUserKey(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .slice(0, 40);
}

function walletUserCandidates(raw, extra) {
  var primary = walletUserKey(raw);
  var out = [];
  function push(v) {
    v = walletUserKey(v);
    if (!v) return;
    if (out.indexOf(v) < 0) out.push(v);
  }
  push(primary);
  push(primary.toLowerCase());
  var list = Array.isArray(extra) ? extra : extra ? [extra] : [];
  for (var i = 0; i < list.length; i++) push(list[i]);
  return out;
}

async function cfWalletBalance(user) {
  try {
    var res = await cfFetch('/wallet?user=' + encodeURIComponent(user));
    if (!(res.json && res.json.ok !== false) && !res.ok) return 0;
    return Number((res.json && res.json.balance) || 0) || 0;
  } catch (e) {
    return 0;
  }
}

async function sbWalletBalance(user) {
  try {
    var rest = await sbRestIdentity(
      '/rest/v1/coin_wallets?select=balance&user_id=eq.' + encodeURIComponent(user) + '&limit=1',
      { method: 'GET' }
    );
    if (!rest || !rest.ok) return 0;
    var rows = Array.isArray(rest.data) ? rest.data : [];
    return Number((rows[0] && rows[0].balance) || 0) || 0;
  } catch (e) {
    return 0;
  }
}

async function resolveWalletBalance(rawUser, extraUsers) {
  var candidates = walletUserCandidates(rawUser, extraUsers);
  var best = { user: candidates[0] || walletUserKey(rawUser), balance: 0, source: 'cf' };
  var jobs = [];
  for (var i = 0; i < candidates.length; i++) {
    (function (u) {
      jobs.push(
        cfWalletBalance(u).then(function (bal) {
          return { user: u, balance: Number(bal) || 0, source: 'cf' };
        })
      );
      jobs.push(
        sbWalletBalance(u).then(function (bal) {
          return { user: u, balance: Number(bal) || 0, source: 'supabase' };
        })
      );
    })(candidates[i]);
  }
  var results = await Promise.all(jobs);
  for (var j = 0; j < results.length; j++) {
    if (results[j].balance > best.balance) best = results[j];
  }
  return best;
}

async function spendSupabaseWallet(user, coins, action, ref) {
  var bal = await sbWalletBalance(user);
  if (bal < coins) return { ok: false, error: 'insufficient', balance: bal, need: coins };
  var next = bal - coins;
  try {
    var r = await fetch(
      SB_URL +
        '/rest/v1/coin_wallets?user_id=eq.' +
        encodeURIComponent(user) +
        '&balance=gte.' +
        coins,
      {
        method: 'PATCH',
        headers: {
          apikey: SB_KEY,
          Authorization: 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify({ balance: next, updated_at: new Date().toISOString() }),
        cache: 'no-store'
      }
    );
    var j = await r.json().catch(function () { return []; });
    var rows = Array.isArray(j) ? j : [];
    if (!r.ok || !rows.length) {
      return { ok: false, error: 'insufficient', balance: bal, need: coins };
    }
    return {
      ok: true,
      reused: false,
      balance: Number(rows[0].balance) || next,
      coins: coins,
      user: user,
      source: 'supabase'
    };
  } catch (e) {
    return { ok: false, error: 'sb_spend_failed', balance: bal };
  }
}

async function creditViaWallet(user, coins, action, ref, extraUsers) {
  coins = Math.max(0, Math.floor(Number(coins) || 0));
  action = String(action || 'roulette_coins').slice(0, 64);
  ref = String(ref || '').slice(0, 120);
  var primary = walletUserKey(user);
  if (!primary || primary === 'anon' || primary === 'guest') {
    return { ok: false, error: 'login_required_for_reward' };
  }
  if (isAnonUser(primary.toLowerCase())) {
    return { ok: false, error: 'anon_no_rewards', message: 'Anonymous players cannot receive coin rewards' };
  }
  if (!coins || !ref) {
    return { ok: false, error: 'bad_request' };
  }
  var candidates = walletUserCandidates(primary, extraUsers);
  // Idempotent reuse across case variants.
  for (var ci = 0; ci < candidates.length; ci++) {
    try {
      var led = await cfFetch('/wallet/ledger?user=' + encodeURIComponent(candidates[ci]));
      var rows = (led.json && led.json.ledger) || [];
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i] || {};
        var kind = String(row.kind || '');
        if (
          (kind === 'add' || kind === 'credit' || !kind) &&
          String(row.action || '') === action &&
          String(row.ref_id || row.ref || '') === String(ref)
        ) {
          var balReuse = null;
          try {
            balReuse = await cfWalletBalance(candidates[ci]);
          } catch (eBal) {}
          return {
            ok: true,
            reused: true,
            balance: balReuse,
            coins: coins,
            user: candidates[ci],
            source: 'ledger'
          };
        }
      }
    } catch (eLed) {}
  }

  var resolved = await resolveWalletBalance(primary, extraUsers);
  var creditUser = walletUserKey(resolved.user || primary);
  var res = await cfFetch('/wallet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      user: creditUser,
      add: coins,
      action: action,
      ref: ref,
      admin: true
    })
  });
  var cfOk = !!(res.json && res.json.ok);
  var nextBal = null;
  var creditSource = 'cf';
  if (cfOk) {
    nextBal =
      res.json.balance != null ? Number(res.json.balance) : Number(resolved.balance || 0) + coins;
  } else {
    // Atomic fallback: when CF wallet rejects, credit Supabase coin_wallets directly.
    // Ledger idempotency above still prevents double-credit on retry.
    try {
      var sbBalNow = Number(await sbWalletBalance(creditUser)) || 0;
      var sbTargetFb = sbBalNow + coins;
      var sbPatchFb = await fetch(
        SB_URL +
          '/rest/v1/coin_wallets?user_id=eq.' +
          encodeURIComponent(creditUser),
        {
          method: 'PATCH',
          headers: {
            apikey: SB_KEY,
            Authorization: 'Bearer ' + SB_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify({ balance: sbTargetFb, updated_at: new Date().toISOString() }),
          cache: 'no-store'
        }
      );
      var sbRowsFb = await sbPatchFb.json().catch(function () { return []; });
      if (sbPatchFb.ok && Array.isArray(sbRowsFb) && sbRowsFb.length) {
        nextBal = Number(sbRowsFb[0].balance);
        if (!isFinite(nextBal)) nextBal = sbTargetFb;
        creditSource = 'supabase_fallback';
      } else {
        var sbIns = await fetch(SB_URL + '/rest/v1/coin_wallets', {
          method: 'POST',
          headers: {
            apikey: SB_KEY,
            Authorization: 'Bearer ' + SB_KEY,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=representation'
          },
          body: JSON.stringify({
            user_id: creditUser,
            balance: sbTargetFb,
            updated_at: new Date().toISOString()
          }),
          cache: 'no-store'
        });
        var sbInsRows = await sbIns.json().catch(function () { return []; });
        if (sbIns.ok) {
          nextBal =
            Array.isArray(sbInsRows) && sbInsRows[0] && sbInsRows[0].balance != null
              ? Number(sbInsRows[0].balance)
              : sbTargetFb;
          creditSource = 'supabase_fallback';
        }
      }
    } catch (eSbFb) {}
    if (nextBal == null || !isFinite(nextBal)) {
      return {
        ok: false,
        error: (res.json && (res.json.error || res.json.message)) || 'credit_failed',
        message: 'Could not credit coins',
        balance: Number(resolved.balance) || 0,
        user: creditUser
      };
    }
  }

  // Best-effort Supabase mirror so loadFagBalance sees the same total (when CF path won).
  if (creditSource === 'cf') {
    try {
      var sbTarget = nextBal != null ? Number(nextBal) : null;
      if (sbTarget == null || !isFinite(sbTarget)) {
        sbTarget = (Number(await sbWalletBalance(creditUser)) || 0) + coins;
      }
      var sbPatch = await fetch(
        SB_URL +
          '/rest/v1/coin_wallets?user_id=eq.' +
          encodeURIComponent(creditUser),
        {
          method: 'PATCH',
          headers: {
            apikey: SB_KEY,
            Authorization: 'Bearer ' + SB_KEY,
            'Content-Type': 'application/json',
            Prefer: 'return=representation'
          },
          body: JSON.stringify({ balance: sbTarget, updated_at: new Date().toISOString() }),
          cache: 'no-store'
        }
      );
      var sbRows = await sbPatch.json().catch(function () { return []; });
      if (!sbPatch.ok || !Array.isArray(sbRows) || !sbRows.length) {
        await fetch(SB_URL + '/rest/v1/coin_wallets', {
          method: 'POST',
          headers: {
            apikey: SB_KEY,
            Authorization: 'Bearer ' + SB_KEY,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=minimal'
          },
          body: JSON.stringify({
            user_id: creditUser,
            balance: sbTarget,
            updated_at: new Date().toISOString()
          }),
          cache: 'no-store'
        });
      }
    } catch (eSb) {}
  }

  return {
    ok: true,
    reused: false,
    balance: nextBal,
    coins: coins,
    user: creditUser,
    source: creditSource
  };
}

async function spendViaWallet(user, coins, action, ref, extraUsers) {
  // Preserve original casing for CF. Also accept explicit wallet_user aliases.
  var primary = walletUserKey(user);
  if (!primary || primary === 'anon' || primary === 'guest') {
    return { ok: false, error: 'login_required_for_paid' };
  }
  if (isAnonUser(primary.toLowerCase())) {
    var aid = sanitizeAnonId(primary.replace(/^anon[_:]/i, ''));
    if (!isValidAnonId(aid)) {
      return { ok: false, error: 'login_required_for_paid' };
    }
  }

  var candidates = walletUserCandidates(primary, extraUsers);
  // Idempotent reuse across case variants (short window).
  for (var ci = 0; ci < candidates.length; ci++) {
    try {
      var led = await cfFetch('/wallet/ledger?user=' + encodeURIComponent(candidates[ci]));
      var rows = (led.json && led.json.ledger) || [];
      for (var i = 0; i < rows.length; i++) {
        var row = rows[i] || {};
        if (
          String(row.kind || '') === 'spend' &&
          String(row.action || '') === action &&
          String(row.ref_id || row.ref || '') === String(ref)
        ) {
          return { ok: true, reused: true, balance: null, coins: coins, user: candidates[ci], source: 'ledger' };
        }
      }
    } catch (e) {}
  }

  var resolved = await resolveWalletBalance(primary, extraUsers);
  if ((Number(resolved.balance) || 0) < coins) {
    return {
      ok: false,
      error: 'insufficient',
      need: coins,
      balance: Number(resolved.balance) || 0,
      user: resolved.user || primary,
      source: resolved.source || null
    };
  }

  // Prefer Supabase when that wallet holds the funds (fast + atomic gte check).
  if (resolved.source === 'supabase' && resolved.balance >= coins) {
    var sbSpend = await spendSupabaseWallet(resolved.user, coins, action, ref);
    if (sbSpend.ok) return sbSpend;
  }

  // CF spend on highest-balance candidate first, then fall through variants.
  var ordered = [];
  function pushUser(u) {
    u = walletUserKey(u);
    if (!u) return;
    if (ordered.indexOf(u) < 0) ordered.push(u);
  }
  pushUser(resolved.user);
  for (var oi = 0; oi < candidates.length; oi++) pushUser(candidates[oi]);

  var lastErr = '';
  var bestHave = Number(resolved.balance) || 0;
  for (var si = 0; si < ordered.length; si++) {
    var spendUser = ordered[si];
    var res = await cfFetch('/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({ user: spendUser, spend: coins, action: action, ref: ref })
    });
    if (res.json && res.json.ok) {
      return {
        ok: true,
        reused: false,
        balance: res.json.balance != null ? Number(res.json.balance) : null,
        coins: coins,
        user: spendUser,
        source: 'cf'
      };
    }
    var err = String((res.json && (res.json.error || res.json.message)) || '');
    var reported = Number((res.json && res.json.balance) || 0) || 0;
    if (reported > bestHave) bestHave = reported;
    if (/insufficient|not enough|balance/i.test(err) || res.status === 402 || res.status === 400) {
      lastErr = 'insufficient';
      continue;
    }
    lastErr = err || 'spend_failed';
  }

  // Re-resolve so we never report have:0 when the header wallet still has coins.
  var again = await resolveWalletBalance(primary, extraUsers);
  var have = Math.max(Number(again.balance) || 0, bestHave);
  return {
    ok: false,
    error: have < coins ? 'insufficient' : lastErr || 'spend_failed',
    need: coins,
    balance: have,
    user: again.user || primary,
    source: again.source || null
  };
}

function bearerToken(req) {
  var h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  var m = h.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

async function verifyAdminToken(token) {
  if (!token) return false;
  var res = await cfFetch('/admin/requests?limit=1', {
    headers: { Authorization: 'Bearer ' + token, Origin: SITE }
  });
  return !!(res.ok && res.json && res.json.ok !== false);
}

/** Idempotent pack credit — returns { granted, reused, pack_spins }. Supports roulette/dice/tic_tac_toe. */
async function grantGamePack(user, game, playId, meta) {
  meta = meta || {};
  game = normalizeGame(game) || 'roulette';
  var uses = Number(meta.spins || meta.uses || GAME_PACK_USES) || GAME_PACK_USES;
  var packs = await fetchBoard(BOARD_PACKS);
  for (var i = 0; i < packs.length; i++) {
    var msg = parseMsg(packs[i] && packs[i].message);
    if (!msg) continue;
    if (normUser(msg.user || packs[i].from_username) !== normUser(user)) continue;
    if (msg.kind !== 'pack_purchase') continue;
    if (normalizeGame(msg.game || 'roulette') !== game) continue;
    var pid = String(msg.play_id || msg.request_id || packs[i].post_id || '');
    if (pid && (pid === String(playId) || pid === String(meta.request_id || ''))) {
      return {
        ok: true,
        reused: true,
        spins_granted: 0,
        pack_spins: gamePackBalance(packs, user, game)
      };
    }
  }
  var boardKind = packActionForGame(game);
  await postBoard(BOARD_PACKS, user, boardKind, playId, {
    user: user,
    game: game,
    kind: 'pack_purchase',
    spins: uses,
    uses: uses,
    coins: Number(meta.coins || 0) || 0,
    play_id: playId,
    request_id: meta.request_id || playId,
    source: meta.source || 'purchase',
    provider: meta.provider || '',
    at: Date.now(),
    usd: meta.usd != null ? meta.usd : 1,
    account_type: isAnonUser(user) ? 'anonymous' : 'registered'
  });
  await postBoard(BOARD_PLAYS, user, boardKind, playId, {
    id: playId,
    user: user,
    game: game,
    kind: 'pack_purchase',
    spins: uses,
    uses: uses,
    coins: Number(meta.coins || 0) || 0,
    source: meta.source || 'purchase',
    at: Date.now()
  });
  var after = await fetchBoard(BOARD_PACKS);
  return {
    ok: true,
    reused: false,
    spins_granted: uses,
    pack_spins: gamePackBalance(after, user, game)
  };
}

/** Backward-compatible alias used by admin grant_pack paths. */
async function grantRoulettePack(user, playId, meta) {
  return grantGamePack(user, 'roulette', playId, meta);
}

/** Collect unique free-use timestamps for a user+game (legacy daily board merged). */
function collectFreeUseTimes(notifs, user, game) {
  var times = [];
  var seen = {};
  for (var i = 0; i < notifs.length; i++) {
    var msg = parseMsg(notifs[i] && notifs[i].message);
    if (!msg) continue;
    if (normUser(msg.user || notifs[i].from_username) !== user) continue;
    if (normalizeGame(msg.game) !== game) continue;
    if (msg.paid) continue;
    var pid = String(msg.play_id || msg.id || notifs[i].id || i);
    if (seen[pid]) continue;
    seen[pid] = 1;
    var at = Number(msg.at) || Date.parse(String(notifs[i].created_at || '')) || 0;
    times.push(at || 0);
  }
  times.sort(function (a, b) { return a - b; });
  return times;
}

/**
 * Free uses per cycle → 24h recovery → restore.
 * Dice: 5 free / day cycle. Other games: FREE_USES_PER_GAME (default 3).
 */
function freeCycleState(notifs, user, game, now) {
  now = now || Date.now();
  var cap = freeUsesForGame(game);
  var times = collectFreeUseTimes(notifs, user, game);
  var cycleUsed = 0;
  var recoveryEnds = 0;
  for (var i = 0; i < times.length; i++) {
    var t = times[i];
    if (recoveryEnds && t < recoveryEnds) continue;
    if (recoveryEnds && t >= recoveryEnds) {
      recoveryEnds = 0;
      cycleUsed = 0;
    }
    cycleUsed++;
    if (cycleUsed >= cap) {
      recoveryEnds = t + FREE_RECOVERY_MS;
    }
  }
  if (recoveryEnds && now < recoveryEnds) {
    return {
      free_used: cap,
      free_left: 0,
      recovery_ends_at: recoveryEnds,
      recovery_ms: Math.max(0, recoveryEnds - now),
      cycle_used: cap
    };
  }
  if (recoveryEnds && now >= recoveryEnds) {
    return {
      free_used: 0,
      free_left: cap,
      recovery_ends_at: 0,
      recovery_ms: 0,
      cycle_used: 0
    };
  }
  return {
    free_used: cycleUsed,
    free_left: Math.max(0, cap - cycleUsed),
    recovery_ends_at: 0,
    recovery_ms: 0,
    cycle_used: cycleUsed
  };
}

/** Lifetime-style count of free rows (debug / tests). Prefer freeCycleState. */
function countFreeUses(notifs, user, game) {
  return collectFreeUseTimes(notifs, user, game).length;
}

function gamePackBalance(notifs, user, game) {
  game = normalizeGame(game) || 'roulette';
  var granted = 0;
  var used = 0;
  var defaultUses = GAME_PACK_USES || ROULETTE_PACK_SPINS || 10;
  for (var i = 0; i < notifs.length; i++) {
    var msg = parseMsg(notifs[i] && notifs[i].message);
    if (!msg) continue;
    if (normUser(msg.user || notifs[i].from_username) !== user) continue;
    if (normalizeGame(msg.game || '') !== game) continue;
    if (msg.kind === 'pack_purchase') granted += Number(msg.spins || msg.uses || defaultUses) || 0;
    if (msg.kind === 'pack_spin' || msg.kind === 'pack_use') used += 1;
  }
  return Math.max(0, granted - used);
}

function roulettePackBalance(notifs, user) {
  return gamePackBalance(notifs, user, 'roulette');
}

async function patchFeatured(postId, until, meta) {
  var body = { featured_until: until || 0 };
  if (meta && meta.source) body.pin_source = meta.source;
  var res = await cfFetch('/posts/' + encodeURIComponent(String(postId)), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify(body)
  });
  return res;
}

/** Spotlight source of truth is Supabase posts.featured_until — also pin there. */
async function patchFeaturedSupabase(postId, untilMs) {
  var raw = String(postId || '').trim();
  if (!raw) return { ok: false, error: 'missing_post_id' };
  var keys = [];
  if (/^\d+$/.test(raw)) {
    keys.push(raw);
    keys.push(Number(raw));
  } else {
    keys.push(raw);
  }
  var iso = untilMs ? new Date(Number(untilMs)).toISOString() : null;
  var patch = { featured_until: iso, featured: !!untilMs };
  var lastError = null;
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i];
    try {
      var rest = await sbRestIdentity('/rest/v1/posts?id=eq.' + encodeURIComponent(String(key)), {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      if (!rest.ok && /featured[^_]|column.*featured/i.test(String(rest.error || ''))) {
        rest = await sbRestIdentity('/rest/v1/posts?id=eq.' + encodeURIComponent(String(key)), {
          method: 'PATCH',
          body: JSON.stringify({ featured_until: iso })
        });
      }
      if (!rest.ok) {
        lastError = rest.error || 'sb_patch_failed';
        continue;
      }
      var rows = Array.isArray(rest.data) ? rest.data : [];
      if (rows.length > 0) return { ok: true, rows: rows, error: null };
      lastError = 'no_row_updated';
    } catch (e) {
      lastError = String((e && e.message) || e || 'sb_patch_error');
    }
  }
  return { ok: false, error: lastError || 'no_row_updated', rows: [] };
}

async function loadFreeBoards() {
  var a = await fetchBoard(BOARD_FREE);
  var b = await fetchBoard(BOARD_FREE_LEGACY);
  return (a || []).concat(b || []);
}

function freeSnapshot(freeBoard, user, now) {
  now = now || Date.now();
  var r = freeCycleState(freeBoard, user, 'roulette', now);
  var d = freeCycleState(freeBoard, user, 'dice', now);
  var t = freeCycleState(freeBoard, user, 'tic_tac_toe', now);
  return {
    free_used: { roulette: r.free_used, dice: d.free_used, tic_tac_toe: t.free_used },
    free_left: { roulette: r.free_left, dice: d.free_left, tic_tac_toe: t.free_left },
    recovery_ends_at: {
      roulette: r.recovery_ends_at || 0,
      dice: d.recovery_ends_at || 0,
      tic_tac_toe: t.recovery_ends_at || 0
    },
    recovery_ms: {
      roulette: r.recovery_ms || 0,
      dice: d.recovery_ms || 0,
      tic_tac_toe: t.recovery_ms || 0
    },
    free_per_game: FREE_USES_PER_GAME,
    free_dice_uses: DICE_FREE_USES,
    free_per_game_map: {
      roulette: FREE_USES_PER_GAME,
      dice: DICE_FREE_USES,
      tic_tac_toe: FREE_USES_PER_GAME
    },
    free_recovery_ms: FREE_RECOVERY_MS
  };
}

async function recordFreeUse(user, game, playId) {
  await postBoard(BOARD_FREE, user, 'free_play', playId, {
    user: user,
    game: game,
    day: dayKey(),
    play_id: playId,
    at: Date.now(),
    paid: false,
    cycle: true
  });
}

async function patchPostExpires(postId, expiresAtMs, meta) {
  var body = { expires_at: expiresAtMs || 0 };
  if (meta && meta.source) body.extend_source = meta.source;
  if (meta && meta.add_ms) body.extend_ms = meta.add_ms;
  var res = await cfFetch('/posts/' + encodeURIComponent(String(postId)), {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify(body)
  });
  return res;
}

async function grantPinReward(user, postId, source, hours, extra) {
  extra = extra || {};
  var featuredUntil = Date.now() + (Number(hours) || 48) * 60 * 60 * 1000;
  // Dual-write: Cloudflare (legacy) + Supabase (Spotlight source of truth).
  // Wall / Games posts often exist only in Supabase — CF PATCH "not found" must not block the pin.
  var pinRes = null;
  var cfOk = false;
  try {
    pinRes = await patchFeatured(postId, featuredUntil, { source: source });
    cfOk = !!(pinRes && pinRes.ok && pinRes.json && pinRes.json.ok !== false);
  } catch (eCf) {
    cfOk = false;
  }
  var sbPin = { ok: false };
  try {
    sbPin = await patchFeaturedSupabase(postId, featuredUntil);
  } catch (eSb) {
    sbPin = { ok: false, error: String((eSb && eSb.message) || eSb || 'sb_error') };
  }
  var boardOk = false;
  try {
    var boardRes = await postBoard('__PIN_BOARD__', user, 'pin', postId, {
      id: String(postId),
      until: featuredUntil,
      user: user,
      source: source,
      rouletteWon: source === 'roulette',
      badge: source === 'roulette' ? 'roulette_won' : (source === 'dice' ? 'dice_pin' : (source === 'triki' || source === 'tic_tac_toe' ? 'triki_pin' : '')),
      label: source === 'roulette'
        ? '🏆 Fijada ganada en la ruleta'
        : (source === 'dice' || source === 'triki' || source === 'tic_tac_toe' ? '📌 PIN A NEW PUBLICATION' : ''),
      at: Date.now(),
      new_publication: !!(extra && extra.new_publication)
    });
    boardOk = !!(boardRes && boardRes.ok);
  } catch (eBoard) {
    boardOk = false;
  }
  // Success if Spotlight (SB) OR CF OR public pin board was written.
  var pinGranted = !!(sbPin.ok || cfOk || boardOk);
  var reward = {
    user: user,
    post_id: postId,
    source: source,
    until: featuredUntil,
    at: Date.now(),
    granted: pinGranted,
    hours: hours,
    cf_ok: !!cfOk,
    sb_ok: !!(sbPin && sbPin.ok),
    board_ok: !!boardOk,
    label: source === 'roulette'
      ? '🏆 Fijada ganada en la ruleta'
      : (source === 'triki' || source === 'tic_tac_toe' || source === 'dice'
        ? '📌 PIN A NEW PUBLICATION'
        : 'Pinned publication'),
    badge: source === 'roulette' ? 'roulette_won' : (source === 'dice' ? 'dice_pin' : (source === 'triki' || source === 'tic_tac_toe' ? 'triki_pin' : source))
  };
  Object.keys(extra).forEach(function (k) { reward[k] = extra[k]; });
  await postBoard(BOARD_PIN_REWARDS, user, source + '_pin_reward', postId, reward);
  await postBoard('admin', user, source + '_pin_reward', postId, {
    message: String(source).toUpperCase() + ' PIN REWARD · @' + user + ' · post #' + postId + ' · until ' + new Date(featuredUntil).toISOString()
      + (sbPin.ok ? ' · sb_ok' : '') + (cfOk ? ' · cf_ok' : '') + (boardOk ? ' · board_ok' : '')
  });
  return {
    pinGranted: pinGranted,
    featuredUntil: featuredUntil,
    reward: reward,
    sbOk: !!(sbPin && sbPin.ok),
    cfOk: !!cfOk,
    boardOk: !!boardOk
  };
}

function normalizePendingTask(raw, user) {
  if (!raw || typeof raw !== 'object') return null;
  var id = String(raw.id || '').trim().slice(0, 80);
  if (!id) return null;
  var status = String(raw.status || 'assigned').toLowerCase();
  if (
    status !== 'completed' &&
    status !== 'accepted' &&
    status !== 'pending_review' &&
    status !== 'assigned' &&
    status !== 'skipped' &&
    status !== 'deleted'
  ) {
    status = 'assigned';
  }
  var rewardKind = String(raw.rewardKind || raw.reward_kind || '').trim();
  if (rewardKind === 'pin' || rewardKind === 'pin_new' || rewardKind === 'pin_publication') {
    rewardKind = 'pin_new_publication';
  }
  var assignedPostIds = Array.isArray(raw.assignedPostIds)
    ? raw.assignedPostIds.map(function (x) { return String(x); }).filter(Boolean).slice(0, 12)
    : (Array.isArray(raw.assigned_post_ids)
      ? raw.assigned_post_ids.map(function (x) { return String(x); }).filter(Boolean).slice(0, 12)
      : []);
  var commentedPostIds = {};
  var rawCommented = raw.commentedPostIds || raw.commented_post_ids || {};
  if (rawCommented && typeof rawCommented === 'object' && !Array.isArray(rawCommented)) {
    Object.keys(rawCommented).slice(0, 12).forEach(function (k) {
      commentedPostIds[String(k)] = rawCommented[k] ? 1 : 0;
    });
  }
  var taskKind = String(raw.taskKind || raw.task_kind || '').slice(0, 40);
  var challengeId = raw.challengeId || raw.challenge_id || null;
  if (!taskKind && (String(challengeId || '') === 'comment_on_3_random_posts' || assignedPostIds.length)) {
    taskKind = 'comment_posts';
  }
  if (!taskKind && String(challengeId || '') === 'confess_something') {
    taskKind = 'confess';
  }
  if (!taskKind && String(challengeId || '') === 'answer_humiliating_question') {
    taskKind = 'humiliating_answer';
  }
  var noMediaKinds = { comment_posts: 1, confess: 1, humiliating_answer: 1 };
  var gameIdNorm = normalizeGame(raw.gameId || raw.game || 'challenges') || 'challenges';
  // Exposure Dice catalog evidence must never collapse into confession / comment kinds.
  if (
    gameIdNorm === 'dice' &&
    (raw.diceMode || raw.mode_id || raw.mode || raw.diceFace || raw.catalog_task_id || raw.task_id) &&
    (taskKind === 'confess' || taskKind === 'comment_posts' || String(challengeId || '') === 'confess_something' || String(challengeId || '') === 'comment_on_3_random_posts')
  ) {
    taskKind = '';
    challengeId = null;
  }
  if (status === 'in_progress') status = 'accepted';
  if (status === 'submitted') status = 'pending_review';
  var diceMode = (raw.diceMode || raw.mode_id || raw.mode) ? String(raw.diceMode || raw.mode_id || raw.mode).slice(0, 40) : '';
  var diceFace = raw.diceFace != null || raw.face != null ? Math.max(0, Math.min(20, Number(raw.diceFace != null ? raw.diceFace : raw.face) || 0)) : 0;
  var catalogTaskId = (raw.catalog_task_id || raw.task_id || raw.catalogTaskId)
    ? String(raw.catalog_task_id || raw.task_id || raw.catalogTaskId).slice(0, 80)
    : '';
  if (!catalogTaskId && gameIdNorm === 'dice' && diceMode && diceFace) {
    catalogTaskId = 'dice_' + diceMode + '_' + diceFace;
  }
  var proofType = (raw.proof_type || raw.proofType) ? String(raw.proof_type || raw.proofType).slice(0, 40) : '';
  var submissionType = (raw.submission_type || raw.submissionType) ? String(raw.submission_type || raw.submissionType).slice(0, 40) : '';
  var destination = (raw.destination || '') ? String(raw.destination).slice(0, 40) : '';
  if (gameIdNorm === 'dice' && diceModesApi && typeof diceModesApi.sanitizeDiceTaskRecord === 'function') {
    var sanitizedNorm = diceModesApi.sanitizeDiceTaskRecord({
      gameId: gameIdNorm,
      diceMode: diceMode,
      diceFace: diceFace,
      catalog_task_id: catalogTaskId,
      task_id: catalogTaskId,
      proof_type: proofType,
      submission_type: submissionType,
      destination: destination,
      proof: raw.proof,
      title: raw.title,
      desc: raw.desc,
      challengeId: challengeId,
      taskKind: taskKind,
      confession: raw.confession,
      requireMedia: raw.requireMedia,
      wear: raw.wear,
      pose: raw.pose,
      say: raw.say,
      publish: raw.publish,
      status: status,
      createdAt: raw.createdAt || raw.created_at,
      completedAt: raw.completedAt || raw.completed_at
    });
    if (sanitizedNorm && sanitizedNorm.task) {
      diceMode = sanitizedNorm.task.diceMode || diceMode;
      diceFace = sanitizedNorm.task.diceFace || diceFace;
      catalogTaskId = sanitizedNorm.task.catalog_task_id || catalogTaskId;
      proofType = sanitizedNorm.task.proof_type || proofType;
      submissionType = sanitizedNorm.task.submission_type || submissionType;
      destination = sanitizedNorm.task.destination || destination;
      taskKind = sanitizedNorm.task.taskKind || '';
      challengeId = sanitizedNorm.task.challengeId || null;
    }
  }
  return {
    kind: 'pending_task',
    id: id,
    user: user,
    username: user,
    gameId: gameIdNorm,
    sessionId: String(raw.sessionId || raw.session_id || raw.play_id || id).slice(0, 80),
    challengeId: challengeId,
    title: String(raw.title || raw.task_title || 'Game task').slice(0, 200),
    desc: String(raw.desc || raw.task_description || '').slice(0, 4000),
    instructions: String(raw.instructions || raw.desc || raw.task_description || '').slice(0, 4000),
    wear: raw.wear ? String(raw.wear).slice(0, 500) : '',
    pose: raw.pose ? String(raw.pose).slice(0, 500) : '',
    proof: raw.proof ? String(raw.proof).slice(0, 500) : '',
    where: raw.where ? String(raw.where).slice(0, 500) : '',
    diceMode: diceMode,
    mode_id: diceMode,
    diceFace: diceFace,
    say: raw.say ? String(raw.say).slice(0, 500) : '',
    publish: raw.publish ? String(raw.publish).slice(0, 40) : '',
    task_id: catalogTaskId,
    catalog_task_id: catalogTaskId,
    task_title: String(raw.task_title || raw.title || 'Game task').slice(0, 200),
    task_description: String(raw.task_description || raw.desc || '').slice(0, 4000),
    submission_type: submissionType,
    destination: destination,
    status: status,
    badge: String(raw.badge || raw.gameId || raw.game || 'challenges').slice(0, 40),
    requireMedia: noMediaKinds[taskKind] ? false : raw.requireMedia !== false,
    permanent: !!raw.permanent,
    free_delete: !!raw.free_delete,
    deletion_tier: String(raw.deletion_tier || '').slice(0, 40),
    rewardKind: rewardKind,
    autoPin: !!(raw.autoPin || raw.auto_pin || rewardKind === 'pin_new_publication'),
    coins: Math.max(0, Math.floor(Number(raw.coins || raw.coin_amount || 0) || 0)),
    coins_prize: !!(raw.coins_prize || raw.coinsPrize || rewardKind === 'coins_10' || rewardKind === 'coins' || taskKind === 'coins_reward'),
    coinsClaimed: !!(raw.coinsClaimed || raw.coins_claimed),
    claimed: !!(raw.claimed || raw.coinsClaimed || raw.coins_claimed),
    taskKind: taskKind,
    assignedPostIds: assignedPostIds,
    commentNeed: Math.max(1, Math.min(12, Number(raw.commentNeed || raw.comment_need || (assignedPostIds.length ? assignedPostIds.length : 3)) || 3)),
    commentedPostIds: commentedPostIds,
    commentProgress: Math.max(0, Number(raw.commentProgress || raw.comment_progress || 0) || 0),
    questionId: (raw.questionId || raw.question_id) ? String(raw.questionId || raw.question_id).slice(0, 80) : '',
    questionText: (raw.questionText || raw.question_text) ? String(raw.questionText || raw.question_text).slice(0, 1000) : '',
    answerText: (raw.answerText || raw.answer_text) ? String(raw.answerText || raw.answer_text).slice(0, 4000) : '',
    answerSaved: !!(raw.answerSaved || raw.answer_saved),
    proof_type: proofType,
    postId: raw.postId || raw.post_id || null,
    createdAt: Number(raw.createdAt || raw.created_at || Date.now()) || Date.now(),
    created_at: Number(raw.created_at || raw.createdAt || Date.now()) || Date.now(),
    updatedAt: Number(raw.updatedAt || raw.updated_at || Date.now()) || Date.now(),
    acceptedAt: raw.acceptedAt || raw.accepted_at || null,
    completedAt: raw.completedAt || raw.completed_at || null,
    completed_at: raw.completed_at || raw.completedAt || null,
    deletedAt: raw.deletedAt || raw.deleted_at || null,
    deleteReason: raw.deleteReason || raw.delete_reason || null,
    skippedAt: raw.skippedAt || raw.skipped_at || null,
    skipReason: raw.skipReason || raw.skip_reason || null,
    confession: gameIdNorm === 'dice' && !!catalogTaskId
      ? false
      : !!(raw.confession || taskKind === 'confess')
  };
}

async function listPendingTasksForUser(user) {
  var rows = await fetchBoard(BOARD_PENDING_TASKS);
  var byId = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'pending_task') return;
    if (normUser(msg.user || msg.username || n.from_username) !== user) return;
    var id = String(msg.id || '');
    if (!id) return;
    var prev = byId[id];
    if (!prev || Number(msg.updatedAt || 0) >= Number(prev.updatedAt || 0)) byId[id] = msg;
  });
  return Object.keys(byId).map(function (k) { return byId[k]; })
    .sort(function (a, b) { return Number(b.updatedAt || 0) - Number(a.updatedAt || 0); });
}

function isInactivePendingStatus(status) {
  var st = String(status || '');
  return st === 'completed' || st === 'skipped' || st === 'deleted';
}

function countActivePendingTasks(tasks) {
  // Capacity numerator excludes PIN / coin rewards so the label never reads 16/15.
  return countCapacityPendingTasks(tasks);
}

async function upsertPendingTaskRecord(user, taskPayload, opts) {
  opts = opts || {};
  var existing = await listPendingTasksForUser(user);
  var normalized = normalizePendingTask(taskPayload, user);
  if (!normalized) return { ok: false, error: 'need_task' };
  var prior = null;
  for (var i = 0; i < existing.length; i++) {
    if (String(existing[i].id) === normalized.id) { prior = existing[i]; break; }
    if (
      String(existing[i].sessionId || '') === String(normalized.sessionId || '') &&
      String(existing[i].gameId || '') === String(normalized.gameId || '') &&
      !isInactivePendingStatus(existing[i].status)
    ) {
      prior = existing[i];
      break;
    }
  }
  if (prior) {
    var priorStatus = String(prior.status || '');
    var nextStatus = String(normalized.status || priorStatus || 'assigned');
    // Terminal statuses are sticky. Never resurrect deleted/skipped/completed via a stale upsert.
    if (priorStatus === 'deleted' || priorStatus === 'skipped') {
      if (nextStatus !== priorStatus) {
        return {
          ok: true,
          reused: true,
          ignored: true,
          task: prior,
          pending_count: countActivePendingTasks(existing),
          max_pending: MAX_PENDING_CHALLENGES,
          capacity_label: countActivePendingTasks(existing) + '/' + MAX_PENDING_CHALLENGES,
          message: 'Task already ' + priorStatus + ' — status preserved'
        };
      }
    }
    if (priorStatus === 'completed' && nextStatus !== 'completed') {
      return {
        ok: true,
        reused: true,
        ignored: true,
        task: prior,
        pending_count: countActivePendingTasks(existing),
        max_pending: MAX_PENDING_CHALLENGES,
        capacity_label: countActivePendingTasks(existing) + '/' + MAX_PENDING_CHALLENGES,
        message: 'Completed tasks stay in history'
      };
    }
    normalized = Object.assign({}, prior, normalized, {
      id: prior.id,
      createdAt: prior.createdAt || normalized.createdAt,
      updatedAt: Date.now()
    });
    // Keep delete/skip audit fields when re-upserting the same terminal status.
    if (priorStatus === 'deleted') {
      normalized.status = 'deleted';
      normalized.deletedAt = prior.deletedAt || normalized.deletedAt || Date.now();
      normalized.deleteReason = prior.deleteReason || normalized.deleteReason || 'user_delete';
    }
    if (priorStatus === 'skipped') {
      normalized.status = 'skipped';
      normalized.skippedAt = prior.skippedAt || normalized.skippedAt || Date.now();
      normalized.skipReason = prior.skipReason || normalized.skipReason || 'user_decline';
    }
    if (priorStatus === 'completed') {
      normalized.status = 'completed';
      normalized.completedAt = prior.completedAt || normalized.completedAt || Date.now();
    }
    await postBoard(BOARD_PENDING_TASKS, user, 'pending_task_upsert', normalized.id, normalized);
    return { ok: true, reused: true, task: normalized, pending_count: countActivePendingTasks(existing) };
  }
  var gameKey = normalizeCapacityGameId(normalized.gameId || normalized.game || '');
  var active = countCapacityPendingTasks(existing, gameKey || null);
  // PIN A NEW PUBLICATION is a special reward — never drop it because challenge slots are full.
  var isPinRewardTask = String(normalized.rewardKind || '') === 'pin_new_publication' || !!normalized.autoPin;
  var isCoinRewardTask = String(normalized.rewardKind || '') === 'coins_10' || !!normalized.coins_prize;
  if (active >= MAX_PENDING_CHALLENGES && !isInactivePendingStatus(normalized.status) && !isPinRewardTask && !isCoinRewardTask) {
    return {
      ok: false,
      error: 'pending_cap',
      message: 'You already have ' + MAX_PENDING_CHALLENGES + ' pending ' + (gameKey || 'game') + ' challenges — complete or delete a pending task for this game before receiving another mission.',
      max_pending: MAX_PENDING_CHALLENGES,
      pending_count: active,
      game: gameKey || null,
      capacity_label: active + '/' + MAX_PENDING_CHALLENGES
    };
  }
  normalized.updatedAt = Date.now();
  await postBoard(BOARD_PENDING_TASKS, user, 'pending_task_upsert', normalized.id, normalized);
  return {
    ok: true,
    reused: false,
    task: normalized,
    pending_count: active + (!isInactivePendingStatus(normalized.status) ? 1 : 0),
    max_pending: MAX_PENDING_CHALLENGES,
    game: gameKey || null,
    capacity_label: (active + (!isInactivePendingStatus(normalized.status) ? 1 : 0)) + '/' + MAX_PENDING_CHALLENGES
  };
}


async function evaluateDiceDailyProgress(user) {
  var now = Date.now();
  var tasks = await listPendingTasksForUser(user);
  var published = [];
  var seenIds = {};
  for (var i = 0; i < tasks.length; i++) {
    var t = tasks[i];
    if (!t) continue;
    if (String(t.gameId || t.game || '') !== 'dice') continue;
    if (String(t.status || '') !== 'completed') continue;
    if (!t.postId) continue;
    // Count only valid completed dice catalog proofs — never generated/pending/deleted/duplicates/confess pollution.
    if (isCapacityExemptPendingTask(t)) continue;
    if (String(t.taskKind || '') === 'confess' || t.confession === true || String(t.proof_type || '') === 'confession') continue;
    if (String(t.challengeId || '') === 'confess_something' || String(t.challengeId || '') === 'comment_on_3_random_posts') continue;
    var pt = String(t.proof_type || '').toLowerCase();
    var validProof = !pt || pt === 'photo' || pt === 'video' || pt === 'wall_post' || pt === 'private_proof';
    if (!validProof) continue;
    if (!(t.diceMode || t.mode_id || t.catalog_task_id || t.task_id || t.diceFace)) continue;
    var dedupeKey = String(t.id || '') + '::' + String(t.postId || '');
    if (seenIds[dedupeKey]) continue;
    seenIds[dedupeKey] = 1;
    var at = Number(t.completedAt || t.completed_at || t.updatedAt || t.createdAt || 0) || 0;
    if (!at) continue;
    published.push({
      id: String(t.id),
      postId: String(t.postId),
      at: at,
      mode: t.diceMode || t.mode_id || t.mode || '',
      face: t.diceFace || t.face || '',
      task_id: t.catalog_task_id || t.task_id || '',
      proof_type: pt
    });
  }
  published.sort(function (a, b) { return a.at - b.at; });
  // Find best window of DICE_DAILY_TASK_GOAL completions within 12h.
  var best = [];
  for (var s = 0; s < published.length; s++) {
    var window = [published[s]];
    for (var e = s + 1; e < published.length; e++) {
      if (published[e].at - published[s].at <= DICE_DAILY_WINDOW_MS) window.push(published[e]);
      else break;
    }
    if (window.length > best.length) best = window;
  }
  var ready = best.length >= DICE_DAILY_TASK_GOAL;
  var firstAt = best.length ? best[0].at : 0;
  var lastAt = best.length ? best[best.length - 1].at : 0;
  var claimed = null;
  try {
    var rows = await fetchBoard(BOARD_DICE_DAILY);
    for (var r = 0; r < rows.length; r++) {
      var msg = parseMsg(rows[r] && rows[r].message);
      if (!msg) continue;
      if (normUser(msg.user || rows[r].from_username) !== normUser(user)) continue;
      if (String(msg.kind || '') !== 'dice_daily_claim') continue;
      var claimAt = Number(msg.at || 0) || Date.parse(String(rows[r].created_at || '')) || 0;
      // Block only if a claim sits inside / after the current 12h completion window,
      // or any claim still inside the active cooldown from now.
      var overlapsWindow = !!(ready && claimAt && lastAt && claimAt >= firstAt - 60000 && claimAt <= lastAt + DICE_DAILY_WINDOW_MS);
      var recentClaim = !!(claimAt && now - claimAt < DICE_DAILY_WINDOW_MS);
      if (overlapsWindow || recentClaim) {
        claimed = msg;
        break;
      }
    }
  } catch (eClaimLook) {}
  return {
    ok: true,
    goal: DICE_DAILY_TASK_GOAL,
    count: Math.min(best.length, DICE_DAILY_TASK_GOAL),
    total_published: published.length,
    window_ms: DICE_DAILY_WINDOW_MS,
    coins: DICE_DAILY_COINS,
    ready: ready && !claimed,
    claimed: claimed,
    tasks: best.slice(0, DICE_DAILY_TASK_GOAL),
    first_at: firstAt,
    last_at: lastAt
  };
}


module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  if (req.method === 'GET') {
    var qAction = String((req.query && req.query.action) || '').toLowerCase();
    if (
      storiesApi &&
      (qAction === 'stories' ||
        qAction === 'story' ||
        /^stories?_/.test(qAction) ||
        qAction === 'stories_list' ||
        qAction === 'story_list' ||
        qAction === 'stories_users' ||
        qAction === 'stories_migrate' ||
        qAction === 'stories_stats' ||
        qAction === 'story_stats' ||
        qAction === 'stories_purge_expired' ||
        qAction === 'stories_purge' ||
        qAction === 'purge_expired')
    ) {
      return storiesApi.handleStoriesRequest(req, res, null, req.query || {}, {
        json: json,
        verifyAdminToken: verifyAdminToken,
        bearerToken: bearerToken
      });
    }
    if (qAction === 'anon_identity' || qAction === 'anon' || qAction === 'identity') {
      return handleAnonIdentity(req, res, null, req.query || {});
    }
    if (
      qAction === 'list_anon_subs' ||
      qAction === 'anon_subs' ||
      qAction === 'ensure_anon_subs'
    ) {
      return handleAnonSubs(req, res, null, req.query || {});
    }
    if (
      qAction === 'resolve_username' ||
      qAction === 'username_resolve' ||
      qAction === 'list_aliases' ||
      qAction === 'username_aliases'
    ) {
      return handleUsernameIdentity(req, res, null, req.query || {});
    }
    var player = resolvePlayer(null, req.query || {}, req);
    var qGame = normalizeGame((req.query && req.query.game) || '');
    try {
      var plays = await fetchBoard(BOARD_PLAYS);
      var free = await loadFreeBoards();
      var packs = await fetchBoard(BOARD_PACKS);
      var out = {
        ok: true,
        costs: {
          roulette: FC_ROULETTE,
          dice: FC_DICE,
          roulette_pack: FC_ROULETTE_PACK,
          dice_pack: FC_DICE_PACK,
          tic_tac_toe_pack: FC_TTT_PACK,
          pin: 10,
          delete: 10,
          print: 350,
          print_premium: 450
        },
        custom_games_enabled: false,
        packs: [
          { usd: 5, coins: 60 },
          { usd: 10, coins: 110 },
          { usd: 25, coins: 300 },
          { usd: 50, coins: 600 },
          { usd: 99, coins: 1200 }
        ],
        free_per_game: FREE_USES_PER_GAME,
        free_per_day: FREE_USES_PER_GAME, // legacy alias — 3 per recovery cycle
        free_dice_uses: DICE_FREE_USES,
        free_recovery_ms: FREE_RECOVERY_MS,
        roulette_pack_spins: ROULETTE_PACK_SPINS,
        game_pack_uses: GAME_PACK_USES,
        live_games: ['roulette', 'dice', 'tic_tac_toe'],
        triki_max_games: 3,
        triki_wins_for_pin: 3,
        triki_pin_hours: TRIKI_PIN_HOURS,
        roulette_pin_hours: ROULETTE_PIN_HOURS,
        dice_pin_hours: DICE_PIN_HOURS,
        pin_publication_hours: PIN_PUBLICATION_HOURS,
        dice_pin_prize_rate: DICE_PIN_PRIZE_RATE,
        extend_10d_ms: EXTEND_10D_MS,
        max_pending_challenges: MAX_PENDING_CHALLENGES
      };
      if (player.user) {
        var snapGet = freeSnapshot(free, player.user);
        var qaGet = await isQaUnlimitedPlayUser(req, player);
        if (qaGet) snapGet = applyQaUnlimitedSnapshot(snapGet);
        Object.assign(out, snapGet);
        out.qa_unlimited = !!qaGet;
        out.anon = !!player.anon;
        out.account_type = player.anon ? 'anonymous' : 'registered';
        out.anonymous_user_id = player.anonId || null;
        out.pack_spins = roulettePackBalance(packs, player.user);
        out.pack_spins_map = {
          roulette: gamePackBalance(packs, player.user, 'roulette'),
          dice: gamePackBalance(packs, player.user, 'dice'),
          tic_tac_toe: gamePackBalance(packs, player.user, 'tic_tac_toe')
        };
        out.plays = plays
          .map(function (n) { return parseMsg(n.message); })
          .filter(function (m) {
            if (!m) return false;
            if (normUser(m.user) !== player.user) return false;
            if (qGame && normalizeGame(m.game) !== qGame) return false;
            return true;
          })
          .slice(0, 40);
        try {
          var pendingAll = await listPendingTasksForUser(player.user);
          out.pending_tasks = pendingAll.slice(0, 40);
          out.pending_count = countActivePendingTasks(pendingAll);
        } catch (ePend) {
          out.pending_tasks = [];
          out.pending_count = 0;
        }
      }
      return json(res, 200, out);
    } catch (e) {
      return json(res, 500, { ok: false, error: (e && e.message) || 'server_error' });
    }
  }

  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });

  var body;
  try {
    body = await readBody(req);
  } catch (e) {
    return json(res, 400, { ok: false, error: 'invalid_json' });
  }

  var player = resolvePlayer(body, null, req);
  var user = player.user;
  var game = normalizeGame(body.game || body.kind || '');
  var playId = String(body.play_id || body.ref || body.idempotency_key || '').trim().slice(0, 80);
  var result = body.result || null;
  var paid = !!body.paid;
  var forcePaid = !!body.force_paid;
  var options = Array.isArray(body.options) ? body.options.slice(0, 30) : null;
  var postId = String(body.post_id || body.postId || '').trim();
  var sessionId = String(body.session_id || body.sessionId || '').trim().slice(0, 80);
  var wins = Number(body.wins || 0) || 0;
  var gamesPlayed = Number(body.games || body.games_played || 0) || 0;
  var action = String(body.action || '').toLowerCase();
  if (
    storiesApi &&
    (action === 'stories' ||
      action === 'story' ||
      /^stories?_/.test(action) ||
      action === 'story_publish' ||
      action === 'story_view' ||
      action === 'story_like' ||
      action === 'story_unlike' ||
      action === 'story_delete' ||
      action === 'story_list' ||
      action === 'stories_list' ||
      action === 'stories_publish' ||
      action === 'stories_view' ||
      action === 'stories_like' ||
      action === 'stories_unlike' ||
      action === 'stories_delete' ||
      action === 'stories_migrate' ||
      action === 'stories_users' ||
      action === 'stories_stats' ||
      action === 'story_stats' ||
      action === 'stories_report' ||
      action === 'stories_purge_expired' ||
      action === 'stories_purge' ||
      action === 'purge_expired')
  ) {
    return storiesApi.handleStoriesRequest(req, res, body, null, {
      json: json,
      verifyAdminToken: verifyAdminToken,
      bearerToken: bearerToken
    });
  }
  if (action === 'anon_identity' || action === 'link_anon') {
    return handleAnonIdentity(req, res, body, null);
  }
  if (
    action === 'list_anon_subs' ||
    action === 'anon_subs' ||
    action === 'ensure_anon_subs'
  ) {
    return handleAnonSubs(req, res, body, null);
  }
  if (
    action === 'rename_username' ||
    action === 'sync_username' ||
    action === 'repair_username' ||
    action === 'username_rename' ||
    action === 'resolve_username' ||
    action === 'username_resolve' ||
    action === 'list_aliases' ||
    action === 'username_aliases'
  ) {
    return handleUsernameIdentity(req, res, body, null);
  }

  // Admin grant / reject of external game pack payments (PayPal / Throne / BTC).
  // Supports roulette, dice, and tic_tac_toe — 10 plays credited immediately on approve.
  if (action === 'grant_pack' || action === 'approve_pack' || action === 'reject_pack') {
    var adminTok = bearerToken(req);
    var adminOk = false;
    try { adminOk = await verifyAdminToken(adminTok); } catch (e) { adminOk = false; }
    if (!adminOk) return json(res, 401, { ok: false, error: 'admin_required' });
    var target = normUser(body.target_user || body.user || body.username || '');
    if (!target) return json(res, 400, { ok: false, error: 'need_user' });
    var reqId = String(body.request_id || body.play_id || body.ref || playId || '').trim().slice(0, 80);
    if (!reqId) reqId = 'admin_pack_' + Date.now().toString(36);
    var grantGame = normalizeGame(body.game || body.pack_game || game || 'roulette') || 'roulette';
    if (grantGame === 'triki') grantGame = 'tic_tac_toe';
    if (!LIVE_GAMES[grantGame]) grantGame = 'roulette';
    var unitLabel = grantGame === 'dice' ? 'rolls' : (grantGame === 'tic_tac_toe' ? 'games' : 'spins');
    if (action === 'reject_pack') {
      await postBoard(BOARD_PLAYS, target, packActionForGame(grantGame) + '_reject', reqId, {
        user: target, game: grantGame, kind: 'pack_reject',
        request_id: reqId, at: Date.now(), reason: String(body.reason || 'rejected')
      });
      try {
        await postBoard(target, 'admin', grantGame + '_pack_rejected', reqId, {
          user: target, game: grantGame, request_id: reqId, status: 'rejected', at: Date.now(),
          message: String(grantGame).toUpperCase() + ' pack payment rejected — no ' + unitLabel + ' credited.'
        });
      } catch (e) {}
      return json(res, 200, { ok: true, status: 'rejected', request_id: reqId, user: target, game: grantGame });
    }
    var granted = await grantGamePack(target, grantGame, reqId, {
      source: 'admin_approve',
      provider: String(body.provider || 'external'),
      request_id: reqId,
      coins: 0,
      usd: 5,
      spins: GAME_PACK_USES
    });
    try {
      await postBoard(target, 'admin', grantGame + '_unlock', reqId, {
        user: target, game: grantGame, request_id: reqId, status: 'approved',
        spins: GAME_PACK_USES, at: Date.now(),
        message: 'Payment verified — ' + GAME_PACK_USES + ' ' + grantGame + ' ' + unitLabel + ' unlocked.'
      });
    } catch (e) {}
    return json(res, 200, {
      ok: true,
      status: 'approved',
      reused: !!granted.reused,
      user: target,
      game: grantGame,
      request_id: reqId,
      spins_granted: granted.spins_granted,
      pack_spins: granted.pack_spins,
      account_type: isAnonUser(target) ? 'anonymous' : 'registered'
    });
  }

  if (!user) {
    return json(res, 401, { ok: false, error: 'session_required', message: 'Missing anonymous session or login' });
  }
  var isPendingTaskAction = (
    action === 'list_pending_tasks' ||
    action === 'pending_tasks' ||
    action === 'upsert_pending_task' ||
    action === 'save_pending_task' ||
    action === 'complete_pending_task' ||
    action === 'skip_pending_task' ||
    action === 'delete_pending_task' ||
    action === 'remove_pending_task' ||
    action === 'grant_pin_publication_task' ||
    action === 'claim_pin_new' ||
    action === 'dice_daily_status' ||
    action === 'claim_dice_daily_reward' ||
    action === 'audit_dice_tasks'
  );
  // Pending task sync may send game=challenges / empty — do not reject before handling.
  if (game && !LIVE_GAMES[game] && !isPendingTaskAction) {
    if (game === 'custom_roulette' || game === 'custom_dice') {
      return json(res, 410, {
        ok: false,
        error: 'custom_removed',
        message: 'Custom 30 options purchases have been removed. Buy 10 plays for 10 Coins instead.'
      });
    }
    return json(res, 400, { ok: false, error: 'game_disabled', game: game });
  }
  // Pending challenge/reward actions: dedicated path WITHOUT the play-level
  // lockKey/recent cache. Concurrent upserts were returning 409 in_progress
  // and status updates were swallowed by the 8-minute recent reuse cache.
  // —— Unified pending challenge / reward tasks (Dice · Roulette · Triki) ——
  if (isPendingTaskAction) {
    if (!user) return json(res, 401, { ok: false, error: 'need_user' });

    if (action === 'dice_daily_status') {
      if (player.anon || isAnonUser(user)) {
        return json(res, 200, {
          ok: true,
          ready: false,
          count: 0,
          goal: DICE_DAILY_TASK_GOAL,
          coins: DICE_DAILY_COINS,
          window_ms: DICE_DAILY_WINDOW_MS,
          anon: true,
          message: 'Daily dice reward requires a registered account'
        });
      }
      var dailyStatus = await evaluateDiceDailyProgress(user);
      return json(res, 200, dailyStatus);
    }

    if (action === 'claim_dice_daily_reward') {
      if (player.anon || isAnonUser(user)) {
        return json(res, 403, {
          ok: false,
          error: 'login_required',
          message: 'Register to claim the daily dice reward'
        });
      }
      var rewardKind = String(body.reward || body.reward_kind || body.kind || 'coins').toLowerCase();
      if (rewardKind === 'verify' || rewardKind === 'verified' || rewardKind === 'badge') rewardKind = 'verification';
      if (rewardKind !== 'coins' && rewardKind !== 'verification') {
        return json(res, 400, { ok: false, error: 'bad_reward', message: 'Choose coins or verification' });
      }
      var claimLock = 'dice_daily_claim|' + user;
      if (locks.get(claimLock)) {
        return json(res, 409, { ok: false, error: 'in_progress', message: 'Claim already in progress' });
      }
      locks.set(claimLock, Date.now());
      try {
        var progress = await evaluateDiceDailyProgress(user);
        if (!progress.ready) {
          return json(res, 409, {
            ok: false,
            error: progress.claimed ? 'already_claimed' : 'not_ready',
            message: progress.claimed
              ? 'Daily dice reward already claimed for this window'
              : ('Publish ' + DICE_DAILY_TASK_GOAL + ' dice proof' + (DICE_DAILY_TASK_GOAL === 1 ? '' : 's') + ' within 12 hours first'),
            progress: progress
          });
        }
        var taskIds = (progress.tasks || []).map(function (t) { return String(t.id || ''); }).filter(Boolean);
        var claimId = ('dice_daily_' + user + '_' + String(progress.first_at || Date.now()) + '_' + rewardKind).slice(0, 120);
        var claimPayload = {
          kind: 'dice_daily_claim',
          user: user,
          reward: rewardKind,
          coins: rewardKind === 'coins' ? DICE_DAILY_COINS : 0,
          task_ids: taskIds,
          first_at: progress.first_at || 0,
          last_at: progress.last_at || 0,
          at: Date.now()
        };
        await postBoard(BOARD_DICE_DAILY, user, 'dice_daily_claim', claimId, claimPayload);

        if (rewardKind === 'coins') {
          var creditedDaily = await creditViaWallet(
            user,
            DICE_DAILY_COINS,
            'dice_daily_reward',
            claimId,
            [body.wallet_user, player.user]
          );
          if (!creditedDaily || !creditedDaily.ok) {
            return json(res, 502, {
              ok: false,
              error: (creditedDaily && creditedDaily.error) || 'credit_failed',
              message: 'Could not credit coins — try again',
              progress: progress
            });
          }
          return json(res, 200, {
            ok: true,
            reward: 'coins',
            coins: DICE_DAILY_COINS,
            balance: creditedDaily.balance,
            reused: !!creditedDaily.reused,
            progress: await evaluateDiceDailyProgress(user),
            message: '+' + DICE_DAILY_COINS + ' Coins claimed'
          });
        }

        // Verification badge — same board as XP redeem path.
        var verifiedPayload = {
          kind: 'xp_verified',
          username: user,
          user: user,
          verified: true,
          source: 'dice_daily_reward',
          request_id: claimId,
          activated_at: Date.now(),
          at: Date.now()
        };
        await postBoard('__XP_VERIFIED__', user, 'xp_verified', user, verifiedPayload);
        try {
          await sbRestIdentity('/rest/v1/profiles?username=eq.' + encodeURIComponent(user), {
            method: 'PATCH',
            body: JSON.stringify({
              xp_verified: true,
              verified_badge: true,
              updated_at: new Date().toISOString()
            })
          });
        } catch (eVerProf) {}
        return json(res, 200, {
          ok: true,
          reward: 'verification',
          verified: true,
          progress: await evaluateDiceDailyProgress(user),
          message: 'Verification badge unlocked'
        });
      } finally {
        locks.delete(claimLock);
      }
    }

    if (action === 'list_pending_tasks' || action === 'pending_tasks' || action === 'audit_dice_tasks') {
      var listed = await listPendingTasksForUser(user);
      var audited = auditSanitizeDicePendingTasks(listed);
      // Persist repaired dice rows (confession pollution / missing task_id) without touching other modules.
      if (action === 'audit_dice_tasks' || (audited.report && audited.report.repaired)) {
        for (var ai = 0; ai < audited.tasks.length; ai++) {
          var atask = audited.tasks[ai];
          if (!atask || String(atask.gameId || '') !== 'dice') continue;
          if (diceModesApi && typeof diceModesApi.isDiceCatalogEvidenceTask === 'function' && !diceModesApi.isDiceCatalogEvidenceTask(atask)) continue;
          try {
            await upsertPendingTaskRecord(user, atask, {});
          } catch (eAuditPersist) {}
        }
      }
      return json(res, 200, {
        ok: true,
        tasks: audited.tasks,
        pending_count: countActivePendingTasks(audited.tasks),
        max_pending: MAX_PENDING_CHALLENGES,
        capacity_label: countActivePendingTasks(audited.tasks) + '/' + MAX_PENDING_CHALLENGES,
        audit: audited.report || null
      });
    }

    if (action === 'upsert_pending_task' || action === 'save_pending_task') {
      var incomingTask = body.task || body.pending_task || body;
      var upsertTaskId = String((incomingTask && (incomingTask.id || incomingTask.task_id)) || playId || '').trim().slice(0, 80);
      var upsertLock = 'upsert_pending|' + user + '|' + (upsertTaskId || 'new');
      if (locks.get(upsertLock)) {
        // Soft-busy: do not fail the client sync storm with a hard error.
        return json(res, 200, {
          ok: true,
          reused: true,
          deferred: true,
          message: 'Upsert already in progress'
        });
      }
      locks.set(upsertLock, Date.now());
      try {
        var upserted = await upsertPendingTaskRecord(user, incomingTask, {});
        if (!upserted.ok) {
          return json(res, upserted.error === 'pending_cap' ? 409 : 400, upserted);
        }
        return json(res, 200, upserted);
      } finally {
        locks.delete(upsertLock);
      }
    }

    if (action === 'complete_pending_task') {
      var completeId = String(body.task_id || body.taskId || (body.task && body.task.id) || '').trim().slice(0, 80);
      if (!completeId) return json(res, 400, { ok: false, error: 'need_task_id' });
      var allPend = await listPendingTasksForUser(user);
      var foundPend = null;
      for (var pi = 0; pi < allPend.length; pi++) {
        if (String(allPend[pi].id) === completeId) { foundPend = allPend[pi]; break; }
      }
      if (!foundPend) return json(res, 404, { ok: false, error: 'task_not_found' });
      // Ownership: only the authenticated owner's board rows are returned above.
      if (normUser(foundPend.user || foundPend.username) !== user) {
        return json(res, 403, { ok: false, error: 'forbidden', message: 'Only the task owner can complete this task' });
      }
      if (String(foundPend.status) === 'completed') {
        return json(res, 200, { ok: true, reused: true, task: foundPend });
      }
      if (String(foundPend.status) === 'skipped' || String(foundPend.status) === 'deleted') {
        return json(res, 409, {
          ok: false,
          error: String(foundPend.status) === 'deleted' ? 'already_deleted' : 'already_skipped',
          message: 'Inactive tasks cannot be completed for a reward'
        });
      }
      var completePostId = postId || foundPend.postId || null;
      var allowNoPostKinds = {
        self_confirm: 1,
        comment_posts: 1,
        coins_reward: 1
      };
      var isPinReward = String(foundPend.rewardKind || '') === 'pin_new_publication' || !!foundPend.autoPin;
      var isCoinsRewardPend =
        String(foundPend.rewardKind || '') === 'coins_10' ||
        !!foundPend.coins_prize ||
        String(foundPend.taskKind || '') === 'coins_reward';
      var taskKindPend = String(foundPend.taskKind || '');
      var proofTypePend = String(foundPend.proof_type || '').toLowerCase();
      var isDiceEvidence =
        String(foundPend.gameId || '') === 'dice' &&
        !!(foundPend.wear || foundPend.pose || foundPend.proof || foundPend.diceMode || foundPend.mode || foundPend.diceFace);
      var needsPublishedProof =
        isPinReward ||
        foundPend.requireMedia === true ||
        isDiceEvidence ||
        proofTypePend === 'photo' ||
        proofTypePend === 'video' ||
        proofTypePend === 'wall_post' ||
        proofTypePend === 'link' ||
        proofTypePend === 'admin_verify' ||
        taskKindPend === 'confess' ||
        taskKindPend === 'humiliating_answer' ||
        proofTypePend === 'confession' ||
        proofTypePend === 'humiliating_answer';
      if (isPinReward && !completePostId) {
        return json(res, 400, {
          ok: false,
          error: 'need_post_id',
          message: 'PIN A NEW PUBLICATION requires a successfully published post before redemption'
        });
      }
      // Self-confirm may skip post_id only when media is not required and it is not dice evidence.
      var allowNoPost =
        !needsPublishedProof &&
        !isPinReward &&
        (isCoinsRewardPend ||
          (!!allowNoPostKinds[taskKindPend] && foundPend.requireMedia === false) ||
          (foundPend.requireMedia === false && taskKindPend === 'comment_posts'));
      if (!allowNoPost && !completePostId) {
        return json(res, 400, {
          ok: false,
          error: 'need_post_id',
          message: 'This challenge requires published proof before completion'
        });
      }
      foundPend.status = 'completed';
      foundPend.postId = completePostId;
      foundPend.completedAt = Date.now();
      foundPend.updatedAt = Date.now();
      await postBoard(BOARD_PENDING_TASKS, user, 'pending_task_complete', foundPend.id, foundPend);
      return json(res, 200, { ok: true, task: foundPend, pending_count: countActivePendingTasks(allPend) - 1 });
    }

    if (action === 'skip_pending_task') {
      var skipId = String(body.task_id || body.taskId || (body.task && body.task.id) || '').trim().slice(0, 80);
      if (!skipId) return json(res, 400, { ok: false, error: 'need_task_id' });
      var allSkip = await listPendingTasksForUser(user);
      var foundSkip = null;
      for (var si = 0; si < allSkip.length; si++) {
        if (String(allSkip[si].id) === skipId) { foundSkip = allSkip[si]; break; }
      }
      if (!foundSkip) return json(res, 404, { ok: false, error: 'task_not_found' });
      if (normUser(foundSkip.user || foundSkip.username) !== user) {
        return json(res, 403, { ok: false, error: 'forbidden', message: 'Only the task owner can skip this task' });
      }
      if (String(foundSkip.status) === 'completed') {
        return json(res, 409, { ok: false, error: 'already_completed', message: 'Completed tasks cannot be skipped' });
      }
      if (String(foundSkip.status) === 'deleted') {
        return json(res, 200, {
          ok: true,
          reused: true,
          task: foundSkip,
          pending_count: countActivePendingTasks(allSkip),
          message: 'Already deleted — no reward'
        });
      }
      if (String(foundSkip.status) === 'skipped') {
        return json(res, 200, { ok: true, reused: true, task: foundSkip, message: 'Already skipped — no reward' });
      }
      foundSkip.status = 'skipped';
      foundSkip.skippedAt = Date.now();
      foundSkip.skipReason = String(body.reason || 'user_decline').slice(0, 80);
      foundSkip.updatedAt = Date.now();
      await postBoard(BOARD_PENDING_TASKS, user, 'pending_task_skip', foundSkip.id, foundSkip);
      return json(res, 200, {
        ok: true,
        task: foundSkip,
        pending_count: countActivePendingTasks(allSkip) - 1,
        message: 'Challenge skipped — no reward'
      });
    }

    if (action === 'delete_pending_task' || action === 'remove_pending_task') {
      var deleteId = String(body.task_id || body.taskId || (body.task && body.task.id) || '').trim().slice(0, 80);
      if (!deleteId) return json(res, 400, { ok: false, error: 'need_task_id' });
      var deleteLock = 'delete_pending|' + user + '|' + deleteId;
      if (locks.get(deleteLock)) {
        return json(res, 409, { ok: false, error: 'in_progress', message: 'Delete already in progress' });
      }
      locks.set(deleteLock, Date.now());
      try {
        var allDel = await listPendingTasksForUser(user);
        var foundDel = null;
        for (var di = 0; di < allDel.length; di++) {
          if (String(allDel[di].id) === deleteId) { foundDel = allDel[di]; break; }
        }
        if (!foundDel) return json(res, 404, { ok: false, error: 'task_not_found' });
        // Server-side ownership: only the authenticated owner's tasks are listed.
        if (normUser(foundDel.user || foundDel.username) !== user) {
          return json(res, 403, { ok: false, error: 'forbidden', message: 'Only the task owner can delete this task' });
        }
        if (String(foundDel.status) === 'completed') {
          return json(res, 409, {
            ok: false,
            error: 'already_completed',
            message: 'Completed tasks stay in history and cannot be deleted'
          });
        }
        if (String(foundDel.status) === 'deleted') {
          return json(res, 200, {
            ok: true,
            reused: true,
            task: foundDel,
            pending_count: countActivePendingTasks(allDel),
            max_pending: MAX_PENDING_CHALLENGES,
            capacity_label: countActivePendingTasks(allDel) + '/' + MAX_PENDING_CHALLENGES,
            message: 'Already deleted — no reward'
          });
        }
        var wasActive = !isInactivePendingStatus(foundDel.status);
        foundDel.status = 'deleted';
        foundDel.deletedAt = Date.now();
        foundDel.deleteReason = String(body.reason || 'user_delete').slice(0, 80);
        foundDel.updatedAt = Date.now();
        // Soft-delete keeps the audit/history row; never awards XP/coins and never reverses game results.
        await postBoard(BOARD_PENDING_TASKS, user, 'pending_task_delete', foundDel.id, foundDel);
        var pendingAfterDelete = countActivePendingTasks(allDel) - (wasActive ? 1 : 0);
        var outDelete = {
          ok: true,
          task: foundDel,
          pending_count: Math.max(0, pendingAfterDelete),
          max_pending: MAX_PENDING_CHALLENGES,
          capacity_label: Math.max(0, pendingAfterDelete) + '/' + MAX_PENDING_CHALLENGES,
          message: 'Task deleted — slot freed · no reward'
        };
        recent.set(user + '|delete_pending|' + deleteId, { at: Date.now(), body: outDelete });
        return json(res, 200, outDelete);
      } finally {
        locks.delete(deleteLock);
      }
    }

    if (action === 'grant_pin_publication_task') {
      var pinGame = normalizeGame(body.game || game || 'tic_tac_toe') || 'tic_tac_toe';
      var pinSession = String(body.session_id || body.sessionId || playId || ('pin_' + Date.now())).slice(0, 80);
      var pinTaskId = String(body.task_id || body.taskId || ('pinpub_' + pinGame + '_' + pinSession)).slice(0, 80);
      var existingPinTasks = await listPendingTasksForUser(user);
      for (var ep = 0; ep < existingPinTasks.length; ep++) {
        var et = existingPinTasks[ep];
        if (!et) continue;
        if (String(et.rewardKind || '') !== 'pin_new_publication') continue;
        if (String(et.sessionId || '') === pinSession || String(et.id) === pinTaskId) {
          return json(res, 200, {
            ok: true,
            reused: true,
            task: et,
            pending_count: countActivePendingTasks(existingPinTasks),
            max_pending: MAX_PENDING_CHALLENGES,
            message: 'PIN A NEW PUBLICATION already pending'
          });
        }
      }
      var pinTaskPayload = {
        id: pinTaskId,
        gameId: pinGame,
        sessionId: pinSession,
        title: 'PIN A NEW PUBLICATION',
        desc: 'Create a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
        instructions: 'PIN A NEW PUBLICATION\nCreate a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
        status: 'assigned',
        badge: pinGame,
        requireMedia: true,
        rewardKind: 'pin_new_publication',
        autoPin: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      var grantedPinTask = await upsertPendingTaskRecord(user, pinTaskPayload, {});
      if (!grantedPinTask.ok) {
        return json(res, grantedPinTask.error === 'pending_cap' ? 409 : 400, grantedPinTask);
      }
      await postBoard(BOARD_PIN_REWARDS, user, pinGame + '_pin_task', pinTaskId, {
        user: user,
        kind: 'pin_new_publication_pending',
        task_id: pinTaskId,
        session_id: pinSession,
        game: pinGame,
        status: 'pending',
        at: Date.now()
      });
      return json(res, 200, Object.assign({}, grantedPinTask, {
        message: 'PIN A NEW PUBLICATION unlocked — complete whenever you want'
      }));
    }

    if (action === 'claim_pin_new') {
      if (player.anon) {
        return json(res, 403, { ok: false, error: 'anon_no_rewards', message: 'Anonymous players cannot receive pin rewards' });
      }
      if (!postId) return json(res, 400, { ok: false, error: 'need_post_id' });
      var claimGame = normalizeGame(body.game || game || 'roulette') || 'roulette';
      // Same 48h PIN A NEW PUBLICATION duration for Roulette, Dice, and Triki.
      var hours = PIN_PUBLICATION_HOURS
        || (claimGame === 'dice' ? DICE_PIN_HOURS : (claimGame === 'triki' || claimGame === 'tic_tac_toe' ? TRIKI_PIN_HOURS : ROULETTE_PIN_HOURS))
        || 48;
      var taskIdClaim = String(body.task_id || body.taskId || '').trim().slice(0, 80);
      // Require an open PIN A NEW PUBLICATION pending reward for this user.
      var pendingForClaim = await listPendingTasksForUser(user);
      var openPinTask = null;
      for (var opi = 0; opi < pendingForClaim.length; opi++) {
        var optask = pendingForClaim[opi];
        if (!optask) continue;
        if (String(optask.rewardKind || '') !== 'pin_new_publication' && !optask.autoPin) continue;
        if (isInactivePendingStatus(optask.status)) continue;
        if (taskIdClaim && String(optask.id) !== taskIdClaim) continue;
        openPinTask = optask;
        break;
      }
      if (!openPinTask && taskIdClaim) {
        // Allow idempotent reclaim if this task was just completed for the same post.
        for (var opj = 0; opj < pendingForClaim.length; opj++) {
          var donePin = pendingForClaim[opj];
          if (!donePin) continue;
          if (String(donePin.id) !== taskIdClaim) continue;
          if (String(donePin.status) === 'completed' && String(donePin.postId || '') === String(postId)) {
            openPinTask = donePin;
            break;
          }
        }
      }
      if (!openPinTask) {
        return json(res, 403, {
          ok: false,
          error: 'no_pending_pin',
          message: 'No pending PIN A NEW PUBLICATION reward to redeem'
        });
      }
      if (!taskIdClaim) taskIdClaim = String(openPinTask.id || '');
      // Ownership: post must belong to the claiming user when metadata is available.
      try {
        var claimPostRes = await cfFetch('/posts/' + encodeURIComponent(String(postId)), { cache: 'no-store' });
        var claimPostObj = (claimPostRes.json && (claimPostRes.json.post || claimPostRes.json.data || claimPostRes.json)) || {};
        var postOwner = normUser(claimPostObj.username || claimPostObj.user || claimPostObj.owner || '');
        if (postOwner && postOwner !== user) {
          return json(res, 403, {
            ok: false,
            error: 'forbidden_post',
            message: 'You can only pin your own new publication'
          });
        }
      } catch (eOwn) {}
      // Idempotent: same post already pinned for this user/source
      var pinBoardRows = await fetchBoard(BOARD_PIN_REWARDS);
      for (var pr = 0; pr < pinBoardRows.length; pr++) {
        var prm = parseMsg(pinBoardRows[pr] && pinBoardRows[pr].message);
        if (!prm) continue;
        if (normUser(prm.user || pinBoardRows[pr].from_username) !== user) continue;
        if (String(prm.post_id || pinBoardRows[pr].post_id) !== String(postId)) continue;
        if (prm.granted) {
          if (taskIdClaim) {
            try {
              await upsertPendingTaskRecord(user, {
                id: taskIdClaim,
                gameId: claimGame,
                sessionId: body.session_id || playId || taskIdClaim,
                title: 'PIN A NEW PUBLICATION',
                status: 'completed',
                rewardKind: 'pin_new_publication',
                autoPin: true,
                postId: postId,
                completedAt: Date.now()
              }, {});
            } catch (eDone) {}
          }
          return json(res, 200, {
            ok: true,
            reused: true,
            pin_granted: true,
            featured_until: prm.until || null,
            post_id: postId,
            source: claimGame,
            task_id: taskIdClaim || null
          });
        }
      }
      var pinNew = await grantPinReward(user, postId, claimGame === 'tic_tac_toe' ? 'triki' : claimGame, hours, {
        play_id: playId,
        task_id: taskIdClaim || null,
        session_id: body.session_id || null,
        new_publication: true
      });
      if (!pinNew.pinGranted) {
        return json(res, 502, {
          ok: false,
          error: 'pin_failed',
          message: 'Publication saved but pin failed — reward not consumed',
          post_id: postId,
          task_id: taskIdClaim || null
        });
      }
      if (taskIdClaim) {
        await upsertPendingTaskRecord(user, {
          id: taskIdClaim,
          gameId: claimGame,
          sessionId: body.session_id || playId || taskIdClaim,
          title: 'PIN A NEW PUBLICATION',
          status: 'completed',
          rewardKind: 'pin_new_publication',
          autoPin: true,
          postId: postId,
          completedAt: Date.now()
        }, {});
      }
      var outClaimNew = {
        ok: true,
        pin_granted: true,
        featured_until: pinNew.featuredUntil,
        post_id: postId,
        source: claimGame === 'tic_tac_toe' ? 'triki' : claimGame,
        task_id: taskIdClaim || null,
        badge: claimGame === 'roulette' ? 'roulette_won' : 'pin_new_publication',
        label: 'PIN A NEW PUBLICATION · pinned',
        sb_ok: !!(pinNew && pinNew.sbOk),
        cf_ok: !!(pinNew && pinNew.cfOk),
        board_ok: !!(pinNew && pinNew.boardOk),
        hours: hours
      };
      return json(res, 200, outClaimNew);
    }
  }


  if (!playId) {
    playId = game + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  var lockKey = user + '|' + game + '|' + playId;
  if (locks.get(lockKey)) return json(res, 409, { ok: false, error: 'in_progress' });
  var isRewardClaimAction = (
    action === 'claim_coins' || action === 'coins_reward' || action === 'claim_coin_prize' ||
    action === 'claim_verification' || action === 'verification_reward' ||
    action === 'claim_pin' || action === 'pin_reward' || action === 'claim_pin_new'
  );
  if (!isRewardClaimAction && recent.get(lockKey) && Date.now() - recent.get(lockKey).at < 8 * 60 * 1000) {
    return json(res, 200, Object.assign({ ok: true, reused: true }, recent.get(lockKey).body || {}));
  }
  locks.set(lockKey, Date.now());

  try {
    // Custom 30-option purchases permanently removed (CUSTOM_GAMES_ENABLED=false).
    if (!CUSTOM_GAMES_ENABLED && (game === 'custom_roulette' || game === 'custom_dice')) {
      return json(res, 410, {
        ok: false,
        error: 'custom_removed',
        message: 'Custom 30 options purchases have been removed.'
      });
    }

    // —— Game packs: 10 Coins → 10 prepaid uses (roulette / dice / tic_tac_toe) ——
    if (
      (game === 'roulette' || game === 'dice' || game === 'tic_tac_toe') &&
      (action === 'buy_pack' || action === 'roulette_pack' || action === 'dice_pack' || action === 'tic_tac_toe_pack' || action === 'triki_pack')
    ) {
      var packGame = game === 'tic_tac_toe' ? 'tic_tac_toe' : game;
      if (action === 'dice_pack') packGame = 'dice';
      if (action === 'tic_tac_toe_pack' || action === 'triki_pack') packGame = 'tic_tac_toe';
      if (action === 'roulette_pack') packGame = 'roulette';
      var packCost = packCostForGame(packGame);
      var packSpendAction = packActionForGame(packGame);
      // Prefer original-cased wallet keys from the client (header / __fcWalletUser).
      // resolvePlayer lowercases for board identity — CF wallets do NOT.
      var walletRaw =
        walletUserKey(body.wallet_user || body.walletUser || body.user || body.username || '') ||
        walletUserKey(user);
      var walletExtras = [];
      try {
        if (Array.isArray(body.wallet_aliases)) walletExtras = body.wallet_aliases;
        else if (body.wallet_alias) walletExtras = [body.wallet_alias];
      } catch (e) {}
      walletExtras.push(user);
      var packSpend = await spendViaWallet(walletRaw, packCost, packSpendAction, playId, walletExtras);
      if (!packSpend.ok) {
        if (packSpend.error === 'insufficient') {
          return json(res, 402, {
            ok: false,
            error: 'insufficient',
            message: 'Insufficient Coins',
            need: packCost,
            balance: packSpend.balance || 0,
            wallet_user: packSpend.user || walletRaw
          });
        }
        if (packSpend.error === 'login_required_for_paid') {
          return json(res, 401, { ok: false, error: 'session_required', message: 'Anonymous identity required' });
        }
        return json(res, 502, {
          ok: false,
          error: packSpend.error || 'spend_failed',
          need: packCost,
          balance: packSpend.balance,
          wallet_user: packSpend.user || walletRaw
        });
      }
      // Credit packs under the game identity (lowercase board key) AND the wallet key.
      var grantUser = user || normUser(packSpend.user || walletRaw);
      var grantedPack = { ok: true, reused: true, spins_granted: 0, pack_spins: 0 };
      if (!packSpend.reused) {
        grantedPack = await grantGamePack(grantUser, packGame, playId, {
          source: 'fc',
          provider: 'fc',
          coins: packCost,
          usd: 1,
          spins: GAME_PACK_USES,
          request_id: playId
        });
        // If grant fails after a fresh spend, do not pretend success.
        if (!grantedPack || !grantedPack.ok) {
          return json(res, 502, {
            ok: false,
            error: 'grant_failed_after_spend',
            message: 'Coins were charged but plays could not be credited. Contact admin with play_id ' + playId,
            play_id: playId,
            balance: packSpend.balance,
            coins: packCost
          });
        }
      } else {
        grantedPack.pack_spins = gamePackBalance(await fetchBoard(BOARD_PACKS), grantUser, packGame);
      }
      var outPack = {
        ok: true,
        reused: !!packSpend.reused || !!grantedPack.reused,
        game: packGame,
        action: 'buy_pack',
        play_id: playId,
        coins: packCost,
        spins_granted: packSpend.reused ? 0 : (grantedPack.spins_granted || GAME_PACK_USES),
        pack_spins: grantedPack.pack_spins,
        balance: packSpend.balance,
        wallet_user: packSpend.user || walletRaw,
        spend_source: packSpend.source || null,
        anon: !!player.anon,
        account_type: player.anon ? 'anonymous' : 'registered',
        anonymous_user_id: player.anonId || null,
        label: packSpend.reused
          ? 'Already credited'
          : ('-' + packCost + ' Coins — ' + GAME_PACK_USES + ' ' + packGame + ' uses')
      };
      recent.set(lockKey, { at: Date.now(), body: outPack });
      return json(res, 200, outPack);
    }

    // —— Roulette pin claim (registered only; linked to reward record) ——
    if (game === 'roulette' && (action === 'claim_pin' || action === 'pin_reward' || body.pin === true || body.pin_reward === true)) {
      if (player.anon) {
        return json(res, 403, { ok: false, error: 'anon_no_rewards', message: 'Anonymous players cannot receive pin rewards' });
      }
      if (!postId) return json(res, 400, { ok: false, error: 'need_post_id' });
      // Idempotent: reuse existing reward for this post+user
      var existingRewards = await fetchBoard(BOARD_PIN_REWARDS);
      for (var ri = 0; ri < existingRewards.length; ri++) {
        var em = parseMsg(existingRewards[ri] && existingRewards[ri].message);
        if (!em) continue;
        if (normUser(em.user || existingRewards[ri].from_username) !== user) continue;
        if (String(em.post_id || existingRewards[ri].post_id) !== String(postId)) continue;
        if (String(em.source || '') === 'roulette' || String(existingRewards[ri].type || '').indexOf('roulette') >= 0) {
          var reusedOut = {
            ok: true,
            reused: true,
            game: 'roulette',
            play_id: playId,
            pin_granted: !!em.granted || true,
            featured_until: em.until || null,
            source: 'roulette',
            badge: 'roulette_won',
            label: '🏆 Fijada ganada en la ruleta'
          };
          recent.set(lockKey, { at: Date.now(), body: reusedOut });
          return json(res, 200, reusedOut);
        }
      }
      var granted = await grantPinReward(user, postId, 'roulette', ROULETTE_PIN_HOURS, {
        play_id: playId,
        result: result
      });
      await postBoard(BOARD_PLAYS, user, 'roulette_pin', playId, {
        id: playId, user: user, game: 'roulette', kind: 'pin_reward',
        post_id: postId, at: Date.now(), until: granted.featuredUntil
      });
      var outPin = {
        ok: true,
        game: 'roulette',
        play_id: playId,
        pin_granted: granted.pinGranted,
        featured_until: granted.featuredUntil,
        source: 'roulette',
        badge: 'roulette_won',
        label: '🏆 Fijada ganada en la ruleta'
      };
      recent.set(lockKey, { at: Date.now(), body: outPin });
      return json(res, 200, outPin);
    }

    // —— Coin prize claim (Roulette / Triki; immediate credit; idempotent by play_id) ——
    if (
      (game === 'roulette' || game === 'tic_tac_toe') &&
      (action === 'claim_coins' || action === 'coins_reward' || action === 'claim_coin_prize')
    ) {
      if (player.anon) {
        return json(res, 403, { ok: false, error: 'anon_no_rewards', message: 'Anonymous players cannot receive coin rewards' });
      }
      var coinAmount = Math.max(
        1,
        Math.min(100, Math.floor(Number(body.coins || body.amount || (result && result.coins) || ROULETTE_COIN_PRIZE) || ROULETTE_COIN_PRIZE))
      );
      // Always credit the official prize size — never trust a larger client amount.
      coinAmount = ROULETTE_COIN_PRIZE;
      var coinGame = game === 'tic_tac_toe' ? 'tic_tac_toe' : 'roulette';
      var coinRef = coinGame + '_coins_' + String(playId || '').slice(0, 80);
      if (!playId) {
        return json(res, 400, { ok: false, error: 'need_play_id' });
      }

      // Board-level idempotency first (survives CF ledger gaps).
      try {
        var existingCoinRewards = await fetchBoard(BOARD_COIN_REWARDS);
        for (var cri = 0; cri < existingCoinRewards.length; cri++) {
          var crm = parseMsg(existingCoinRewards[cri] && existingCoinRewards[cri].message);
          if (!crm) continue;
          if (normUser(crm.user || existingCoinRewards[cri].from_username) !== user) continue;
          if (String(crm.play_id || crm.ref || existingCoinRewards[cri].post_id || '') !== String(playId) &&
              String(crm.ref || '') !== coinRef) continue;
          var reusedBal = null;
          try {
            var reusedWallet = await resolveWalletBalance(user, [body.wallet_user || body.walletUser || ''].concat(body.walletUsers || body.wallet_users || []));
            reusedBal = Number(reusedWallet.balance);
          } catch (eRb) {}
          var reusedCoinOut = {
            ok: true,
            reused: true,
            game: coinGame,
            play_id: playId,
            coins: Number(crm.coins || coinAmount) || coinAmount,
            balance: reusedBal,
            source: coinGame,
            label: 'Already claimed'
          };
          recent.set(lockKey, { at: Date.now(), body: reusedCoinOut });
          return json(res, 200, reusedCoinOut);
        }
      } catch (eCoinBoard) {}

      // Eligibility: this play must have won a coins prize (spin/match record or pending coins task).
      var coinEligible = false;
      try {
        var playRows = await fetchBoard(BOARD_PLAYS);
        for (var pri = 0; pri < playRows.length; pri++) {
          var prm = parseMsg(playRows[pri] && playRows[pri].message);
          if (!prm) continue;
          if (normUser(prm.user || playRows[pri].from_username) !== user) continue;
          if (String(prm.id || prm.play_id || playRows[pri].post_id || '') !== String(playId)) continue;
          if (prm.coins_prize || prm.coinsPrize || String(prm.kind || '') === 'coins_reward') {
            coinEligible = true;
            break;
          }
        }
      } catch (ePlayCoin) {}
      // Triki session board may carry coins_prize before / independently of BOARD_PLAYS race.
      if (!coinEligible && coinGame === 'tic_tac_toe') {
        try {
          var trikiRows = await fetchBoard(BOARD_TRIKI);
          for (var tri = 0; tri < trikiRows.length; tri++) {
            var trm = parseMsg(trikiRows[tri] && trikiRows[tri].message);
            if (!trm) continue;
            if (normUser(trm.user || trikiRows[tri].from_username) !== user) continue;
            if (
              String(trm.play_id || '') !== String(playId) &&
              String(trm.session_id || '') !== String(playId) &&
              String(trikiRows[tri].post_id || '') !== String(playId)
            ) {
              continue;
            }
            if (trm.coins_prize || trm.coinsPrize) {
              coinEligible = true;
              break;
            }
          }
        } catch (eTrikiElig) {}
      }
      if (!coinEligible) {
        try {
          var pendCoinCheck = await listPendingTasksForUser(user);
          for (var pce = 0; pce < pendCoinCheck.length; pce++) {
            var pctElig = pendCoinCheck[pce];
            if (!pctElig) continue;
            if (String(pctElig.sessionId || pctElig.session_id || '') !== String(playId)) continue;
            // Never treat already-claimed / deleted rows as fresh eligibility alone —
            // board idempotency above already returns reused:true for prior credits.
            if (String(pctElig.status || '') === 'deleted' || String(pctElig.status || '') === 'skipped') continue;
            var eligKind = String(pctElig.rewardKind || pctElig.reward_kind || '').toLowerCase();
            if (
              eligKind === 'coins_10' ||
              eligKind === 'coins' ||
              pctElig.coins_prize ||
              String(pctElig.taskKind || '') === 'coins_reward'
            ) {
              coinEligible = true;
              break;
            }
          }
        } catch (ePendElig) {}
      }
      if (!coinEligible) {
        return json(res, 403, {
          ok: false,
          error: 'no_coin_prize',
          message: 'This play did not win a coin prize'
        });
      }

      var creditUsers = [];
      function pushCreditUser(v) {
        v = walletUserKey(v);
        if (v && creditUsers.indexOf(v) < 0) creditUsers.push(v);
      }
      pushCreditUser(body.wallet_user || body.walletUser || '');
      var extraCredit = body.walletUsers || body.wallet_users || body.aliases || [];
      if (!Array.isArray(extraCredit)) extraCredit = [extraCredit];
      for (var ecu = 0; ecu < extraCredit.length; ecu++) pushCreditUser(extraCredit[ecu]);
      var credited = await creditViaWallet(
        user,
        coinAmount,
        coinGame + '_coins',
        coinRef,
        creditUsers
      );
      if (!(credited && credited.ok)) {
        return json(res, 400, {
          ok: false,
          error: (credited && credited.error) || 'credit_failed',
          message: (credited && credited.message) || 'Could not credit coins'
        });
      }

      await postBoard(BOARD_COIN_REWARDS, user, coinGame + '_coins', playId, {
        user: user,
        game: coinGame,
        kind: 'coins_10',
        play_id: playId,
        ref: coinRef,
        coins: coinAmount,
        balance: credited.balance,
        reused: !!credited.reused,
        at: Date.now()
      });
      await postBoard(BOARD_PLAYS, user, coinGame + '_coins', playId, {
        id: playId,
        user: user,
        game: coinGame,
        kind: 'coins_reward',
        coins: coinAmount,
        at: Date.now(),
        reused: !!credited.reused
      });

      // Mark matching pending coin task completed when present.
      try {
        var pendingCoins = await listPendingTasksForUser(user);
        for (var pci = 0; pci < pendingCoins.length; pci++) {
          var pct = pendingCoins[pci];
          if (!pct) continue;
          var pKind = String(pct.rewardKind || pct.reward_kind || '').toLowerCase();
          if (String(pct.sessionId || pct.session_id || '') !== String(playId)) continue;
          if (pKind !== 'coins_10' && pKind !== 'coins' && !pct.coins_prize && String(pct.taskKind || '') !== 'coins_reward') continue;
          pct.status = 'completed';
          pct.coinsClaimed = true;
          pct.claimed = true;
          pct.claimedAt = Date.now();
          pct.updatedAt = Date.now();
          await upsertPendingTaskRecord(user, pct, {});
        }
      } catch (ePendCoin) {}

      var outCoins = {
        ok: true,
        reused: !!credited.reused,
        game: coinGame,
        play_id: playId,
        coins: coinAmount,
        balance: credited.balance != null ? Number(credited.balance) : null,
        wallet_user: credited.user || user,
        source: coinGame,
        label: credited.reused ? 'Already claimed' : ('+' + coinAmount + ' Coins credited')
      };
      recent.set(lockKey, { at: Date.now(), body: outCoins });
      return json(res, 200, outCoins);
    }

    // —— Verification prize claim (Roulette; registered only; idempotent by play_id) ——
    if (game === 'roulette' && (action === 'claim_verification' || action === 'verification_reward')) {
      if (player.anon) {
        return json(res, 403, { ok: false, error: 'anon_no_rewards', message: 'Anonymous players cannot receive verification' });
      }
      if (!playId) {
        return json(res, 400, { ok: false, error: 'need_play_id' });
      }
      var verifyEligible = false;
      try {
        var verifyPlayRows = await fetchBoard(BOARD_PLAYS);
        for (var vpi = 0; vpi < verifyPlayRows.length; vpi++) {
          var vpm = parseMsg(verifyPlayRows[vpi] && verifyPlayRows[vpi].message);
          if (!vpm) continue;
          if (normUser(vpm.user || verifyPlayRows[vpi].from_username) !== user) continue;
          if (String(vpm.id || vpm.play_id || verifyPlayRows[vpi].post_id || '') !== String(playId)) continue;
          if (vpm.verification_prize || vpm.verificationPrize) {
            verifyEligible = true;
            break;
          }
        }
      } catch (eVerifyPlay) {}
      if (!verifyEligible) {
        return json(res, 403, {
          ok: false,
          error: 'no_verification_prize',
          message: 'This play did not win free verification'
        });
      }
      var alreadyVerified = false;
      try {
        var verifiedRows = await fetchBoard('__XP_VERIFIED__');
        for (var vri = 0; vri < verifiedRows.length; vri++) {
          var vrm = parseMsg(verifiedRows[vri] && verifiedRows[vri].message);
          if (!vrm) continue;
          if (normUser(vrm.user || vrm.username || verifiedRows[vri].from_username) !== user) continue;
          if (vrm.verified || vrm.xp_verified || vrm.verified_badge) {
            alreadyVerified = true;
            break;
          }
        }
      } catch (eAlreadyVer) {}
      var verifiedClaimPayload = {
        kind: 'xp_verified',
        username: user,
        user: user,
        verified: true,
        source: 'roulette_verification_prize',
        request_id: 'roulette_verify_' + String(playId).slice(0, 80),
        play_id: playId,
        activated_at: Date.now(),
        at: Date.now()
      };
      await postBoard('__XP_VERIFIED__', user, 'xp_verified', verifiedClaimPayload.request_id, verifiedClaimPayload);
      try {
        await sbRestIdentity('/rest/v1/profiles?username=eq.' + encodeURIComponent(user), {
          method: 'PATCH',
          body: JSON.stringify({
            xp_verified: true,
            verified_badge: true,
            updated_at: new Date().toISOString()
          })
        });
      } catch (eVerProf) {}
      var outVerify = {
        ok: true,
        reused: !!alreadyVerified,
        game: 'roulette',
        play_id: playId,
        verified: true,
        verified_badge: true,
        label: alreadyVerified ? 'Already verified' : 'Verification granted'
      };
      recent.set(lockKey, { at: Date.now(), body: outVerify });
      return json(res, 200, outVerify);
    }

    // —— Claim +10 days extend reward (registered only) ——
    if ((game === 'roulette' || game === 'dice' || game === 'tic_tac_toe') && (action === 'claim_extend' || action === 'extend_10d')) {
      if (player.anon) {
        return json(res, 403, { ok: false, error: 'anon_no_rewards', message: 'Anonymous players cannot receive extend rewards' });
      }
      if (!postId) return json(res, 400, { ok: false, error: 'need_post_id' });
      var existingExt = await fetchBoard(BOARD_EXTEND_REWARDS);
      for (var ei = 0; ei < existingExt.length; ei++) {
        var exm = parseMsg(existingExt[ei] && existingExt[ei].message);
        if (!exm) continue;
        if (normUser(exm.user || existingExt[ei].from_username) !== user) continue;
        if (String(exm.post_id || '') !== String(postId)) continue;
        if (String(exm.play_id || '') === String(playId) || String(exm.source_play || '') === String(playId)) {
          var reusedExt = {
            ok: true, reused: true, game: game, play_id: playId,
            post_id: postId, expires_at: exm.expires_at || null,
            extended_ms: EXTEND_10D_MS, label: 'Extended +10 days (already claimed)'
          };
          recent.set(lockKey, { at: Date.now(), body: reusedExt });
          return json(res, 200, reusedExt);
        }
      }
      var postRes = await cfFetch('/posts/' + encodeURIComponent(String(postId)), { cache: 'no-store' });
      var postObj = (postRes.json && (postRes.json.post || postRes.json.data || postRes.json)) || {};
      var curExp = Number(postObj.expires_at || postObj.expires || 0) || 0;
      if (curExp > 0 && curExp < 1e12) curExp = curExp * 1000; // seconds → ms
      if (!curExp || curExp < Date.now()) curExp = Date.now();
      var newExp = curExp + EXTEND_10D_MS;
      var patchExt = await patchPostExpires(postId, newExp, { source: game + '_win', add_ms: EXTEND_10D_MS });
      var extOk = !!(patchExt.ok && patchExt.json && patchExt.json.ok !== false);
      await postBoard(BOARD_EXTEND_REWARDS, user, 'extend_10d', playId, {
        user: user, game: game, post_id: postId, play_id: playId,
        source_play: playId, expires_at: newExp, add_ms: EXTEND_10D_MS,
        granted: extOk, at: Date.now()
      });
      await postBoard(BOARD_PLAYS, user, game + '_extend', playId, {
        id: playId, user: user, game: game, kind: 'extend_10d',
        post_id: postId, expires_at: newExp, at: Date.now()
      });
      var outExt = {
        ok: true, game: game, play_id: playId, post_id: postId,
        expires_at: newExp, extended_ms: EXTEND_10D_MS, granted: extOk,
        label: '+10 days applied to post #' + postId
      };
      recent.set(lockKey, { at: Date.now(), body: outExt });
      return json(res, 200, outExt);
    }

    // —— Roulette / Dice spin ——
    if (game === 'roulette' || game === 'dice') {
      var freeBoard = await loadFreeBoards();
      var snap = freeSnapshot(freeBoard, user);
      var qaUnlimited = await isQaUnlimitedPlayUser(req, player);
      if (qaUnlimited) snap = applyQaUnlimitedSnapshot(snap);
      var freeLeftNow = snap.free_left[game] || 0;
      var recoveryEndsNow = (snap.recovery_ends_at && snap.recovery_ends_at[game]) || 0;
      var packBoard = await fetchBoard(BOARD_PACKS);
      var packLeft = gamePackBalance(packBoard, user, game);
      var useFree = !forcePaid && freeLeftNow > 0;
      var usePack = !useFree && packLeft > 0;
      var packNeed = packCostForGame(game);
      var balance = null;
      var reused = false;
      var coinsCharged = 0;

      if (useFree) {
        paid = false;
        // QA unlimited accounts do not burn free-cycle counters (no public exploit without bearer).
        if (!qaUnlimited) await recordFreeUse(user, game, playId);
      } else if (usePack) {
        paid = true;
        coinsCharged = 0;
        await postBoard(BOARD_PACKS, user, packActionForGame(game) + '_spin', playId, {
          user: user, game: game, kind: 'pack_spin', play_id: playId, at: Date.now(),
          account_type: player.anon ? 'anonymous' : 'registered'
        });
      } else {
        // Prefer buying a 10-use pack (10 Coins) — no per-play charges for roulette/dice.
        return json(res, 402, {
          ok: false,
          error: 'free_exhausted',
          message: 'Free uses exhausted. Get 10 additional uses for ' + packNeed + ' Coins.',
          free_left: 0,
          recovery_ends_at: recoveryEndsNow || null,
          recovery_ms: recoveryEndsNow ? Math.max(0, recoveryEndsNow - Date.now()) : 0,
          pack_spins: packLeft,
          need: packNeed,
          pack_available: true,
          anon: !!player.anon
        });
      }

      // Server-authoritative outcome (client animates to these indices)
      var resultIdx = null;
      var diceRoll = null;
      if (game === 'roulette') {
        var optionCount = Number(body.option_count || body.options_count || 100) || 100;
        optionCount = Math.max(2, Math.min(120, Math.floor(optionCount)));
        if (result && result.idx != null && Number(result.idx) >= 0 && Number(result.idx) < optionCount) {
          // Ignore client-suggested idx — always server pick
        }
        resultIdx = pickWeightedRouletteIdx(optionCount, body.prize_indices || body.prizeIndices || []);
      } else if (game === 'dice') {
        var modeId = String(body.mode || body.dice_mode || (result && result.mode) || 'basic');
        // Without-replacement shuffle bag per user + modality (server authoritative).
        diceRoll = await pickCoherentDiceRollFromBag(user, modeId);
        if (diceModesApi && typeof diceModesApi.buildDiceTaskCaption === 'function') {
          diceRoll.task = diceModesApi.buildDiceTaskCaption(diceRoll);
        }
      }

      // Server-authoritative pin / coin prizes:
      // - Roulette: result_idx lands on a pin_indices / coin_indices slot
      // - Dice: rare server roll grants PIN A NEW PUBLICATION (pending task; pin after new publish)
      var pinPrize = !!(body.pin_prize || (result && result.pin) || (result && result.pin_prize));
      var coinsPrize = !!(body.coins_prize || (result && result.coins_prize) || (result && result.coins));
      if (game === 'roulette' && resultIdx != null) {
        var pinIdxList = Array.isArray(body.pin_indices || body.pinIndices) ? (body.pin_indices || body.pinIndices) : [];
        var pinHit = false;
        for (var pii = 0; pii < pinIdxList.length; pii++) {
          if (Math.floor(Number(pinIdxList[pii])) === Math.floor(Number(resultIdx))) { pinHit = true; break; }
        }
        // Prefer explicit pin_indices; fall back to body hint only when none provided.
        pinPrize = pinIdxList.length ? pinHit : pinPrize;

        var coinIdxList = Array.isArray(body.coin_indices || body.coinIndices) ? (body.coin_indices || body.coinIndices) : [];
        var coinHit = false;
        for (var cii = 0; cii < coinIdxList.length; cii++) {
          if (Math.floor(Number(coinIdxList[cii])) === Math.floor(Number(resultIdx))) { coinHit = true; break; }
        }
        coinsPrize = coinIdxList.length ? coinHit : coinsPrize;
        // A single slot cannot be both pin and coins.
        if (pinPrize) coinsPrize = false;
      }
      var verificationPrize = !!(body.verification_prize || (result && result.verification) || (result && result.verification_prize));
      if (game === 'roulette' && resultIdx != null) {
        var verifyIdxList = Array.isArray(body.verification_indices || body.verificationIndices) ? (body.verification_indices || body.verificationIndices) : [];
        var verifyHit = false;
        for (var vii = 0; vii < verifyIdxList.length; vii++) {
          if (Math.floor(Number(verifyIdxList[vii])) === Math.floor(Number(resultIdx))) { verifyHit = true; break; }
        }
        verificationPrize = verifyIdxList.length ? verifyHit : verificationPrize;
        if (pinPrize || coinsPrize) verificationPrize = false;
      }
      if (game === 'dice' && !player.anon) {
        pinPrize = Math.random() < DICE_PIN_PRIZE_RATE;
        coinsPrize = false;
        verificationPrize = false;
      }
      if (diceRoll) {
        diceRoll.pin_prize = !!pinPrize;
      }
      // Persist the PIN pending reward on the server immediately so a full capacity /
      // client crash cannot erase a won prize after the spin was consumed.
      var spinPinTask = null;
      if (pinPrize && !player.anon) {
        try {
          var spinPinId = 'pinpub_' + game + '_' + String(playId).slice(0, 48);
          var spinPinPayload = {
            id: spinPinId,
            gameId: game,
            sessionId: playId,
            title: 'PIN A NEW PUBLICATION',
            desc: 'Create a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
            instructions: 'PIN A NEW PUBLICATION\nCreate a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
            status: 'assigned',
            badge: game,
            requireMedia: true,
            rewardKind: 'pin_new_publication',
            autoPin: true,
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
          var spinPinGranted = await upsertPendingTaskRecord(user, spinPinPayload, {});
          if (spinPinGranted && spinPinGranted.ok) {
            spinPinTask = spinPinGranted.task || spinPinPayload;
            await postBoard(BOARD_PIN_REWARDS, user, game + '_pin_task', spinPinId, {
              user: user,
              kind: 'pin_new_publication_pending',
              task_id: spinPinId,
              session_id: playId,
              game: game,
              status: 'pending',
              at: Date.now()
            });
          }
        } catch (eSpinPin) {
          spinPinTask = null;
        }
      }
      // Persist coin prize eligibility on spin so Claim cannot invent rewards.
      var spinCoinTask = null;
      if (coinsPrize && !player.anon && game === 'roulette') {
        try {
          var spinCoinId = 'coins_' + game + '_' + String(playId).slice(0, 48);
          var spinCoinPayload = {
            id: spinCoinId,
            gameId: game,
            sessionId: playId,
            title: 'You win 10 coins',
            desc: 'You win 10 coins. Tap Claim to credit them to your account immediately.',
            instructions: 'You win 10 coins.\nTap Claim — coins are credited immediately. No admin approval.',
            status: 'assigned',
            badge: game,
            requireMedia: false,
            rewardKind: 'coins_10',
            coins: ROULETTE_COIN_PRIZE,
            coins_prize: true,
            coinsClaimed: false,
            taskKind: 'coins_reward',
            createdAt: Date.now(),
            updatedAt: Date.now()
          };
          var spinCoinGranted = await upsertPendingTaskRecord(user, spinCoinPayload, {});
          if (spinCoinGranted && spinCoinGranted.ok) {
            spinCoinTask = spinCoinGranted.task || spinCoinPayload;
          }
        } catch (eSpinCoin) {
          spinCoinTask = null;
        }
      }
      var playPayload = {
        id: playId,
        user: user,
        game: game,
        paid: paid,
        free: !!useFree,
        pack: !!usePack,
        coins: coinsCharged,
        result: result || null,
        result_idx: resultIdx,
        dice: diceRoll,
        pin_prize: pinPrize,
        pin_task_id: spinPinTask && spinPinTask.id || null,
        coins_prize: !!coinsPrize,
        coin_task_id: spinCoinTask && spinCoinTask.id || null,
        verification_prize: !!verificationPrize,
        anon: !!player.anon,
        at: Date.now()
      };
      await postBoard(BOARD_PLAYS, user, game + '_play', playId, playPayload);

      var packsLeftAfter = gamePackBalance(await fetchBoard(BOARD_PACKS), user, game);
      var snapAfter = useFree && !qaUnlimited ? freeSnapshot(await loadFreeBoards(), user) : snap;
      if (qaUnlimited) snapAfter = applyQaUnlimitedSnapshot(snapAfter);
      var freeLeftAfter = snapAfter.free_left[game] != null ? snapAfter.free_left[game] : (useFree ? Math.max(0, freeLeftNow - 1) : freeLeftNow);
      var recoveryAfter = (snapAfter.recovery_ends_at && snapAfter.recovery_ends_at[game]) || 0;
      var outSpin = {
        ok: true,
        reused: reused,
        game: game,
        play_id: playId,
        paid: paid,
        free: !!useFree,
        pack: !!usePack,
        coins: coinsCharged,
        balance: balance,
        free_left: freeLeftAfter,
        free_left_map: Object.assign({}, snapAfter.free_left),
        recovery_ends_at: recoveryAfter || 0,
        recovery_ms: recoveryAfter ? Math.max(0, recoveryAfter - Date.now()) : 0,
        recovery_ends_at_map: Object.assign({}, snapAfter.recovery_ends_at || {}),
        pack_spins: packsLeftAfter,
        qa_unlimited: !!qaUnlimited,
        anon: !!player.anon,
        xp_eligible: !player.anon,
        pin_prize: pinPrize,
        pin_task: spinPinTask,
        pin_task_id: spinPinTask && spinPinTask.id || null,
        coins_prize: !!coinsPrize,
        coin_task: spinCoinTask,
        coin_task_id: spinCoinTask && spinCoinTask.id || null,
        verification_prize: !!verificationPrize,
        result_idx: resultIdx,
        dice: diceRoll,
        label: qaUnlimited
          ? ('QA unlimited · ' + game)
          : (useFree
            ? ('Free ' + game + ' · ' + freeLeftAfter + ' free left')
            : (usePack
              ? ('Pack spin · ' + packsLeftAfter + ' left')
              : ('-' + coinsCharged + ' Coins — ' + game)))
      };
      recent.set(lockKey, { at: Date.now(), body: outSpin });
      return json(res, 200, outSpin);
    }

    // —— Tic-Tac-Toe / Triki ——
    if (game === 'tic_tac_toe') {
      action = action || 'play';
      if (!sessionId) sessionId = 'ttt_' + user + '_' + dayKey();

      if (action === 'consume_free' || action === 'start' || action === 'play' || action === 'result') {
        var freeBoardT = await loadFreeBoards();
        var snapT = freeSnapshot(freeBoardT, user);
        var qaUnlimitedT = await isQaUnlimitedPlayUser(req, player);
        if (qaUnlimitedT) snapT = applyQaUnlimitedSnapshot(snapT);
        var freeLeftT = snapT.free_left.tic_tac_toe;
        var packBoardT = await fetchBoard(BOARD_PACKS);
        var packLeftT = gamePackBalance(packBoardT, user, 'tic_tac_toe');
        var consumeFree = action === 'consume_free' || action === 'start' || (action === 'play' && !body.skip_free);
        var usePackT = false;

        // First play of a challenge session consumes one free use (unless paid / already counted)
        var usedThisPlay = false;
        if (consumeFree && !forcePaid && !body.paid) {
          if (freeLeftT <= 0 && packLeftT <= 0 && action !== 'result') {
            var recT = (snapT.recovery_ends_at && snapT.recovery_ends_at.tic_tac_toe) || 0;
            return json(res, 402, {
              ok: false,
              error: 'free_exhausted',
              message: 'Free Tic-Tac-Toe uses exhausted. Get 10 games for ' + FC_TTT_PACK + ' Coins.',
              free_left: 0,
              free_left_map: snapT.free_left,
              recovery_ends_at: recT || null,
              recovery_ms: recT ? Math.max(0, recT - Date.now()) : 0,
              recovery_ends_at_map: snapT.recovery_ends_at || {},
              pack_spins: packLeftT,
              need: FC_TTT_PACK,
              pack_available: true
            });
          }
          if (action === 'consume_free' || action === 'start' || (action === 'play' && gamesPlayed <= 1)) {
            // Deduplicate by session: only one free/pack charge per challenge session
            var alreadySession = false;
            for (var fi = 0; fi < freeBoardT.length; fi++) {
              var fm = parseMsg(freeBoardT[fi] && freeBoardT[fi].message);
              if (!fm) continue;
              if (normUser(fm.user || freeBoardT[fi].from_username) !== user) continue;
              if (normalizeGame(fm.game) !== 'tic_tac_toe') continue;
              if (String(fm.session_id || '') === sessionId) { alreadySession = true; break; }
            }
            if (!alreadySession && freeLeftT > 0) {
              if (!qaUnlimitedT) {
                await postBoard(BOARD_FREE, user, 'free_play', playId, {
                  user: user, game: 'tic_tac_toe', day: dayKey(), play_id: playId,
                  session_id: sessionId, at: Date.now(), paid: false, cycle: true
                });
              }
              usedThisPlay = true;
              var snapT2 = qaUnlimitedT ? applyQaUnlimitedSnapshot(snapT) : freeSnapshot(await loadFreeBoards(), user);
              freeLeftT = snapT2.free_left.tic_tac_toe;
              snapT = snapT2;
            } else if (freeLeftT <= 0 && packLeftT > 0 && (action === 'consume_free' || action === 'start' || body.consume_pack)) {
              // Pack grants individual games (partidas), not whole sessions.
              usePackT = true;
              await postBoard(BOARD_PACKS, user, 'tic_tac_toe_pack_spin', playId, {
                user: user, game: 'tic_tac_toe', kind: 'pack_spin', play_id: playId,
                session_id: sessionId, at: Date.now(),
                account_type: player.anon ? 'anonymous' : 'registered'
              });
              packLeftT = Math.max(0, packLeftT - 1);
            }
          }
        }

        if (gamesPlayed > 3) {
          return json(res, 400, { ok: false, error: 'max_games', message: 'Max 3 games per challenge session', max: 3 });
        }

        var trikiCoinsPrize = !!(body.coins_prize || body.coinsPrize || (result && result.coins_prize) || (typeof result === 'object' && result && result.coins));
        var trikiPoolPinPrize = !!(body.pin_prize || body.pinPrize);
        await postBoard(BOARD_PLAYS, user, 'triki_play', playId, {
          id: playId, user: user, game: 'tic_tac_toe', session_id: sessionId,
          result: result, wins: wins, games: gamesPlayed, anon: !!player.anon, at: Date.now(),
          coins_prize: !!trikiCoinsPrize,
          pin_prize: !!trikiPoolPinPrize,
          result_idx: body.result_idx != null ? Number(body.result_idx) : null
        });
        await postBoard(BOARD_TRIKI, user, 'triki_session', sessionId, {
          user: user, session_id: sessionId, wins: wins, games: gamesPlayed,
          result: result, play_id: playId, at: Date.now(),
          coins_prize: !!trikiCoinsPrize,
          pin_prize: !!trikiPoolPinPrize
        });

        // Persist Triki coin-prize eligibility as a pending claimable task.
        if (trikiCoinsPrize && !player.anon) {
          try {
            var trikiCoinTaskId = 'coins_tic_tac_toe_' + String(playId).slice(0, 48);
            await upsertPendingTaskRecord(user, {
              id: trikiCoinTaskId,
              gameId: 'tic_tac_toe',
              sessionId: playId,
              title: 'You win 10 coins',
              desc: 'You win 10 coins. Tap Claim to credit them to your account immediately.',
              instructions: 'You win 10 coins.\nTap Claim — coins are credited immediately. No admin approval.',
              status: 'assigned',
              badge: 'tic_tac_toe',
              requireMedia: false,
              rewardKind: 'coins_10',
              coins: ROULETTE_COIN_PRIZE,
              coins_prize: true,
              coinsClaimed: false,
              taskKind: 'coins_reward',
              createdAt: Date.now(),
              updatedAt: Date.now()
            }, {});
          } catch (eTrikiCoin) {}
        }

        var pinGranted = false;
        var featuredUntil = 0;
        var pinLabel = '';
        var pinTaskGranted = null;
        // Pool pin prize from the 40-task list (same PIN A NEW PUBLICATION path).
        if (!player.anon && trikiPoolPinPrize && (action === 'result' || action === 'play')) {
          try {
            var poolPinId = 'pinpub_tic_tac_toe_' + String(playId).slice(0, 48);
            var poolPinPayload = {
              id: poolPinId,
              gameId: 'tic_tac_toe',
              sessionId: playId,
              title: 'PIN A NEW PUBLICATION',
              desc: 'Create a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
              instructions: 'PIN A NEW PUBLICATION\nCreate a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
              status: 'assigned',
              badge: 'tic_tac_toe',
              requireMedia: true,
              rewardKind: 'pin_new_publication',
              autoPin: true,
              createdAt: Date.now(),
              updatedAt: Date.now()
            };
            var poolPinGranted = await upsertPendingTaskRecord(user, poolPinPayload, {});
            if (poolPinGranted && poolPinGranted.ok) {
              pinTaskGranted = poolPinGranted;
              pinLabel = 'PIN A NEW PUBLICATION unlocked';
              await postBoard(BOARD_PIN_REWARDS, user, 'triki_pin_task', poolPinId, {
                user: user,
                kind: 'pin_new_publication_pending',
                task_id: poolPinId,
                session_id: playId,
                game: 'tic_tac_toe',
                status: 'pending',
                at: Date.now()
              });
            }
          } catch (ePoolPin) {}
        }
        // Triki 3-win bonus = pending PIN A NEW PUBLICATION (same as Roulette/Dice).
        // Do NOT pin an existing post_id here — user must publish a NEW photo/video, then claim_pin_new.
        if (!player.anon && wins >= 3 && (action === 'result' || action === 'play')) {
          try {
            var trikiPinSession = String(sessionId || playId || ('triki_pin_' + Date.now())).slice(0, 80);
            var trikiPinTaskId = String(body.task_id || body.taskId || ('pinpub_tic_tac_toe_' + trikiPinSession)).slice(0, 80);
            var trikiPinPayload = {
              id: trikiPinTaskId,
              gameId: 'tic_tac_toe',
              sessionId: trikiPinSession,
              title: 'PIN A NEW PUBLICATION',
              desc: 'Create a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
              instructions: 'PIN A NEW PUBLICATION\nCreate a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.',
              status: 'assigned',
              badge: 'tic_tac_toe',
              requireMedia: true,
              rewardKind: 'pin_new_publication',
              autoPin: true,
              createdAt: Date.now(),
              updatedAt: Date.now()
            };
            pinTaskGranted = await upsertPendingTaskRecord(user, trikiPinPayload, {});
            if (pinTaskGranted && pinTaskGranted.ok) {
              pinLabel = 'PIN A NEW PUBLICATION unlocked';
              await postBoard(BOARD_PIN_REWARDS, user, 'triki_pin_task', trikiPinTaskId, {
                user: user,
                kind: 'pin_new_publication_pending',
                task_id: trikiPinTaskId,
                session_id: trikiPinSession,
                game: 'tic_tac_toe',
                wins: wins,
                status: 'pending',
                at: Date.now()
              });
            }
          } catch (eTrikiPin) {
            pinTaskGranted = { ok: false, error: String((eTrikiPin && eTrikiPin.message) || eTrikiPin || 'triki_pin_task_failed') };
          }
        }

        var outT = {
          ok: true,
          game: 'tic_tac_toe',
          play_id: playId,
          session_id: sessionId,
          wins: wins,
          games: gamesPlayed,
          max_games: 3,
          pin_granted: pinGranted,
          pin_publication_task: !!(pinTaskGranted && pinTaskGranted.ok),
          pin_task: (pinTaskGranted && pinTaskGranted.task) || null,
          pin_label: pinLabel || '',
          featured_until: featuredUntil || null,
          free_left: freeLeftT,
          free_left_map: snapT.free_left,
          recovery_ends_at: (snapT.recovery_ends_at && snapT.recovery_ends_at.tic_tac_toe) || 0,
          recovery_ends_at_map: snapT.recovery_ends_at || {},
          free_consumed: usedThisPlay,
          pack: !!usePackT,
          pack_spins: packLeftT,
          anon: !!player.anon,
          xp_eligible: !player.anon,
          show_challenges: String(result) === 'loss',
          opponent: 'ruiningsubs'
        };
        recent.set(lockKey, { at: Date.now(), body: outT });
        return json(res, 200, outT);
      }

      return json(res, 400, { ok: false, error: 'unknown_triki_action' });
    }

    return json(res, 400, { ok: false, error: 'unknown_game', game: game });
  } catch (e) {
    return json(res, 500, { ok: false, error: (e && e.message) || 'server_error' });
  } finally {
    locks.delete(lockKey);
  }
};

module.exports.MAX_PENDING_CHALLENGES = MAX_PENDING_CHALLENGES;
module.exports.BOARD_PENDING_TASKS = BOARD_PENDING_TASKS;
module.exports.normalizePendingTask = normalizePendingTask;
module.exports.countActivePendingTasks = countActivePendingTasks;
module.exports.isInactivePendingStatus = isInactivePendingStatus;
module.exports.isQaUnlimitedPlayUser = isQaUnlimitedPlayUser;
module.exports.QA_UNLIMITED_PLAY_USERS = QA_UNLIMITED_PLAY_USERS;
module.exports.QA_UNLIMITED_PLAY_EMAILS = QA_UNLIMITED_PLAY_EMAILS;
