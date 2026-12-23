// Games 2.0 — server-authoritative XP ledger, daily tasks, reward redemptions.
// Never trust client-sent XP amounts. All grants/debits are server-validated,
// idempotent by event_id, and locked against concurrent duplicates.
// Runtime: CF notification boards. Optional Supabase mirror via migration.
// Does NOT touch Coins wallet / PayPal / Throne payment flows.

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
// Prefer service role when available; fall back to the public anon key already
 // shipped in the client. Without a key, fetchPost() always fails → comment/like
 // daily tasks stay stuck at 0/N (production regression).
const SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

const BOARD_LEDGER = '__GAME_XP_LEDGER__';
const BOARD_DAILY = '__GAME_DAILY_PROGRESS__';
const BOARD_CONFIG = '__GAME_XP_CONFIG__';
const BOARD_REQS = '__GAME_XP_REWARD_REQS__';
const BOARD_NOTIFS = '__GAME_XP_NOTIFS__';
const BOARD_SUSPICIOUS = '__GAME_XP_SUSPICIOUS__';
const BOARD_PRINT_PUBLIC = '__PRINT_IN_PUBLIC__';
const BOARD_PIN = '__PIN_BOARD__';
const BOARD_PIN_REWARDS = '__PIN_REWARDS__';
const BOARD_VERIFIED = '__XP_VERIFIED__';
const BOARD_LOGIN = '__GAME_LOGIN_DAYS__';

const PIN_HOURS = Number(process.env.XP_PIN_HOURS || 48);
const PRINT_PUBLIC_HOURS = Number(process.env.XP_PRINT_PUBLIC_HOURS || 72);
// Legacy alias — daily claim now resets at America/Bogota midnight (calendar day).
const DAILY_CLAIM_MS = 24 * 60 * 60 * 1000;
const DEFAULT_DAILY_CLAIM_XP = Number(process.env.XP_DAILY_CLAIM_XP || 10);
const TZ = 'America/Bogota';
const PRINT_MIN_LOGIN_DAYS = 20;

/** Default daily task definitions — XP amounts admin-overridable via BOARD_CONFIG. */
var DEFAULT_TASKS = [
  { id: 'comment_3', name: 'Comment on 3 different posts', description: 'Leave a real comment on 3 different publications.', category: 'interaction', target_count: 3, xp_reward: 30, activity: 'comment', sort_order: 10 },
  { id: 'like_5', name: 'Like 5 different posts', description: 'Like 5 different publications (toggle off/on does not re-earn).', category: 'interaction', target_count: 5, xp_reward: 20, activity: 'like', sort_order: 20 },
  { id: 'repost_5', name: 'Repost 5 different posts', description: 'Repost 5 different publications.', category: 'interaction', target_count: 5, xp_reward: 35, activity: 'repost', sort_order: 30 },
  { id: 'visit_3_profiles', name: 'Visit 3 different profiles', description: 'Open 3 different user profiles.', category: 'interaction', target_count: 3, xp_reward: 15, activity: 'profile_visit', sort_order: 40 },
  { id: 'explore_3_sections', name: 'Explore 3 different platform sections', description: 'Visit 3 different sections (Wall, Explore, Games, Map, etc.).', category: 'interaction', target_count: 3, xp_reward: 15, activity: 'section_explore', sort_order: 50 },
  { id: 'dice_complete', name: 'Complete a Dice game', description: 'Finish one Exposure Dice round (server-confirmed).', category: 'games', target_count: 1, xp_reward: 10, activity: 'dice_complete', sort_order: 60 },
  { id: 'ttt_play', name: 'Participate in a Tic Tac Toe game', description: 'Finish one Tic-Tac-Toe / Triki match (server-confirmed).', category: 'games', target_count: 1, xp_reward: 15, activity: 'ttt_complete', sort_order: 70 },
  { id: 'roulette_complete', name: 'Complete a Roulette round', description: 'Finish one Ruin Roulette spin (server-confirmed).', category: 'games', target_count: 1, xp_reward: 10, activity: 'roulette_complete', sort_order: 80 },
  { id: 'extend_1', name: 'Successfully extend a post', description: 'Extend a post after backend confirms the new expiry.', category: 'extend', target_count: 1, xp_reward: 20, activity: 'extend', sort_order: 90 },
  { id: 'extend_3_bonus', name: 'Extend 3 different posts', description: 'Bonus for extending 3 different posts today.', category: 'extend', target_count: 3, xp_reward: 40, activity: 'extend', sort_order: 100, bonus: true }
];

var DEFAULT_REWARDS = [
  {
    id: 'verified_badge',
    name: 'VERIFIED BADGE',
    description: 'Redeem 200 XP once for a verified badge on your profile. Permanent · one-time.',
    xp_cost: 200,
    kind: 'verified_badge',
    enabled: true,
    requirements: { one_time: true }
  },
  {
    id: 'pin',
    name: 'PIN',
    description: 'Redeem 500 XP to pin one eligible post.',
    xp_cost: 500,
    kind: 'pin',
    enabled: true,
    requirements: {}
  },
  {
    id: 'print_in_public',
    name: 'PRINT IN PUBLIC',
    description: 'Redeem 3,000 XP + min 20-day login streak (America/Bogota) to feature one eligible post in the Public section.',
    xp_cost: 3000,
    kind: 'print_in_public',
    enabled: true,
    requirements: {
      min_streak_days: 20,
      min_login_days: 20,
      min_active_days: 20,
      no_fraud: true
    }
  }
];

var ACTIVITY_TO_TASKS = {
  comment: ['comment_3'],
  like: ['like_5'],
  repost: ['repost_5'],
  profile_visit: ['visit_3_profiles'],
  section_explore: ['explore_3_sections'],
  dice_complete: ['dice_complete'],
  ttt_complete: ['ttt_play'],
  roulette_complete: ['roulette_complete'],
  extend: ['extend_1', 'extend_3_bonus']
};

var SECTION_ALLOW = {
  wall: 1, explore: 1, feed: 1, games: 1, challenges: 1, map: 1,
  roulette: 1, dice: 1, spotlight: 1, goontok: 1, videos: 1, print: 1, coins: 1, profile: 1
};

var locks = new Map();

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    var chunks = [];
    req.on('data', function (c) { chunks.push(c); });
    req.on('end', function () {
      try {
        var raw = Buffer.concat(chunks).toString('utf8') || '{}';
        resolve(JSON.parse(raw));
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

function normPost(id) {
  return String(id || '').trim().slice(0, 80);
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

function dayKeyBogota(ts) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(ts || Date.now()));
  } catch (e) {
    var d = new Date(ts || Date.now());
    // Fallback approximate: UTC-5
    d = new Date(d.getTime() - 5 * 60 * 60 * 1000);
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
}

/** Shift a Bogota YYYY-MM-DD key by deltaDays (calendar arithmetic in TZ). */
function shiftBogotaDayKey(dayKey, deltaDays) {
  var parts = String(dayKey || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return '';
  // 17:00 UTC ≈ noon America/Bogota on that calendar date (no DST in Colombia).
  var utc = Date.UTC(parts[0], parts[1] - 1, parts[2], 17, 0, 0);
  return dayKeyBogota(utc + (Number(deltaDays) || 0) * 86400000);
}

function prevDayKeyBogota(dayKey) {
  return shiftBogotaDayKey(dayKey, -1);
}

function userLoginBoard(user) {
  return '__GAME_LOGIN_U__' + normUser(user);
}

function userDailyBoard(user) {
  return '__GAME_DAILY_U__' + normUser(user);
}

/** Per-user XP ledger. The shared board only keeps the newest ~120 site-wide rows. */
function userXpBoard(user) {
  return '__GAME_XP_U__' + normUser(user);
}

/** Consecutive Bogota streak ending on `today`, plus unique day count. */
function streakFromDayKeys(dayKeys, today) {
  var set = {};
  (dayKeys || []).forEach(function (d) {
    d = String(d || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) set[d] = 1;
  });
  if (today && /^\d{4}-\d{2}-\d{2}$/.test(String(today))) set[String(today)] = 1;
  var keys = Object.keys(set).sort();
  var streak = 0;
  var cursor = String(today || '');
  while (cursor && set[cursor]) {
    streak++;
    cursor = prevDayKeyBogota(cursor);
    if (streak > 5000) break;
  }
  return {
    streak: streak,
    total: keys.length,
    days: keys.slice(-90),
    last: today && set[String(today)] ? String(today) : (keys.length ? keys[keys.length - 1] : '')
  };
}

function msUntilNextBogotaMidnight(now) {
  now = Number(now) || Date.now();
  var today = dayKeyBogota(now);
  // Probe forward minute-by-minute until day flips (cheap + timezone-safe).
  for (var add = 60 * 1000; add <= 36 * 60 * 60 * 1000; add += 60 * 1000) {
    if (dayKeyBogota(now + add) !== today) return add;
  }
  return 24 * 60 * 60 * 1000;
}

async function cfFetch(path, opts) {
  var r = await fetch(CF_API + path, opts);
  var j = await r.json().catch(function () { return {}; });
  return { ok: r.ok, status: r.status, json: j };
}

async function fetchBoard(board) {
  // CF Worker ignores `board=` and returns the default admin inbox — use `to=`
  // (to_username), same as api/game-play.js / api/extend.js / api/admin-unpin.js.
  // Production ignores limit and returns at most ~120 newest rows.
  var res = await cfFetch('/notifs?to=' + encodeURIComponent(board) + '&limit=800', { cache: 'no-store' });
  return (res.json && (res.json.notifications || res.json.notifs || res.json.data)) || [];
}

/**
 * XP history for one user. Shared __GAME_XP_LEDGER__ is a site-wide window of
 * ~120 rows (~1 day), so lifetime balance must also read the per-user board.
 */
async function fetchLedgerRows(user) {
  user = normUser(user);
  var mine = [];
  var shared = [];
  if (user) {
    try { mine = await fetchBoard(userXpBoard(user)); } catch (eMine) { mine = []; }
  }
  try { shared = await fetchBoard(BOARD_LEDGER); } catch (eShared) { shared = []; }
  return (mine || []).concat(shared || []);
}

function sharedLedgerBalance(rows, user) {
  var sharedOnly = (rows || []).filter(function (n) {
    return String((n && n.to_username) || '') === BOARD_LEDGER;
  });
  return balanceFromLedger(ledgerEvents(sharedOnly, user));
}

async function postBoard(board, from, type, postId, message) {
  return cfFetch('/notifs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      board: board,
      to_username: board,
      from_username: from || 'system',
      type: type,
      post_id: postId || null,
      message: typeof message === 'string' ? message : JSON.stringify(message || {})
    })
  });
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

async function sbRest(path, opts) {
  if (!SB_URL || !SB_KEY) return { ok: false, error: 'missing_sb' };
  opts = opts || {};
  var headers = Object.assign({
    apikey: SB_KEY,
    Authorization: 'Bearer ' + SB_KEY,
    'Content-Type': 'application/json',
    Prefer: opts.prefer || 'return=representation'
  }, opts.headers || {});
  try {
    var r = await fetch(SB_URL + path, {
      method: opts.method || 'GET',
      headers: headers,
      body: opts.body
    });
    var data = await r.json().catch(function () { return null; });
    return { ok: r.ok, status: r.status, data: data, error: r.ok ? null : (data && (data.message || data.error)) || 'sb_error' };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e || 'sb_error') };
  }
}

function withLock(key, ttlMs) {
  var now = Date.now();
  var cur = locks.get(key);
  if (cur && (now - cur) < (ttlMs || 8000)) return false;
  locks.set(key, now);
  return true;
}

function unlock(key) {
  locks.delete(key);
}

function ledgerEvents(rows, user) {
  var byId = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'xp_event') return;
    if (user && normUser(msg.username || msg.user || n.from_username) !== user) return;
    var id = String(msg.event_id || msg.id || '');
    if (!id) return;
    var prev = byId[id];
    if (!prev || Number(msg.at || 0) >= Number(prev.at || 0)) byId[id] = msg;
  });
  var out = Object.keys(byId).map(function (k) { return byId[k]; });
  out.sort(function (a, b) { return Number(a.at || 0) - Number(b.at || 0); });
  return out;
}

function findLedgerEvent(rows, eventId) {
  eventId = String(eventId || '');
  for (var i = 0; i < (rows || []).length; i++) {
    var msg = parseMsg(rows[i] && rows[i].message);
    if (!msg || msg.kind !== 'xp_event') continue;
    if (String(msg.event_id || msg.id) === eventId) return msg;
  }
  return null;
}

function balanceFromLedger(events) {
  var bal = 0;
  var seen = {};
  (events || []).forEach(function (e) {
    var id = String(e.event_id || e.id || '');
    if (!id || seen[id]) return;
    if (String(e.status || 'applied') !== 'applied' && String(e.status) !== 'reversed') return;
    seen[id] = 1;
    bal += Number(e.amount) || 0;
  });
  return Math.max(0, bal);
}

function configFromBoard(rows) {
  var cfg = {
    tasks: DEFAULT_TASKS.map(function (t) { return Object.assign({}, t); }),
    rewards: DEFAULT_REWARDS.map(function (r) { return Object.assign({}, r, { requirements: Object.assign({}, r.requirements || {}) }); }),
    daily_claim_xp: DEFAULT_DAILY_CLAIM_XP
  };
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'xp_config') return;
    if (msg.daily_claim_xp != null) {
      cfg.daily_claim_xp = Math.max(0, Math.min(10000, Number(msg.daily_claim_xp) || 0));
    }
    if (msg.tasks && typeof msg.tasks === 'object') {
      Object.keys(msg.tasks).forEach(function (tid) {
        for (var i = 0; i < cfg.tasks.length; i++) {
          if (cfg.tasks[i].id === tid) {
            var patch = msg.tasks[tid] || {};
            if (patch.xp_reward != null) cfg.tasks[i].xp_reward = Math.max(0, Math.min(10000, Number(patch.xp_reward) || 0));
            if (patch.target_count != null) cfg.tasks[i].target_count = Math.max(1, Math.min(100, Number(patch.target_count) || 1));
            if (patch.active === false) cfg.tasks[i].active = false;
            if (patch.active === true) cfg.tasks[i].active = true;
            if (patch.name) cfg.tasks[i].name = String(patch.name).slice(0, 120);
            if (patch.description) cfg.tasks[i].description = String(patch.description).slice(0, 500);
          }
        }
      });
    }
    if (msg.rewards && typeof msg.rewards === 'object') {
      Object.keys(msg.rewards).forEach(function (rid) {
        for (var j = 0; j < cfg.rewards.length; j++) {
          if (cfg.rewards[j].id === rid) {
            var rp = msg.rewards[rid] || {};
            if (rp.xp_cost != null) cfg.rewards[j].xp_cost = Math.max(0, Number(rp.xp_cost) || 0);
            if (rp.enabled === false) cfg.rewards[j].enabled = false;
            if (rp.enabled === true) cfg.rewards[j].enabled = true;
            if (rp.requirements) cfg.rewards[j].requirements = Object.assign({}, cfg.rewards[j].requirements, rp.requirements);
          }
        }
      });
    }
  });
  return cfg;
}

function isDailyClaimAction(action) {
  action = String(action || '');
  // Only explicit daily claim / devotion events gate the Bogota calendar-day window.
  // Legacy silent daily_login must NOT block claim_daily (and is no longer auto-granted).
  return action === 'daily_claim' || action === 'daily_reward';
}

function lastDailyClaimEvent(events) {
  var last = null;
  (events || []).forEach(function (e) {
    if (!e || !isDailyClaimAction(e.action)) return;
    if (String(e.status || 'applied') !== 'applied') return;
    if (!last || Number(e.at || 0) >= Number(last.at || 0)) last = e;
  });
  return last;
}

/** Today's claim row if already claimed on this Bogota calendar day. */
function todayDailyClaimEvent(events, now) {
  var today = dayKeyBogota(now);
  var last = null;
  (events || []).forEach(function (e) {
    if (!e || !isDailyClaimAction(e.action)) return;
    if (String(e.status || 'applied') !== 'applied') return;
    var dk = String(e.day_key || dayKeyBogota(e.at));
    if (dk !== today) return;
    if (!last || Number(e.at || 0) >= Number(last.at || 0)) last = e;
  });
  return last;
}

function dailyClaimStatusFromEvents(events, now) {
  now = Number(now) || Date.now();
  var today = dayKeyBogota(now);
  var todayClaim = todayDailyClaimEvent(events, now);
  if (!todayClaim) {
    return {
      can_claim: true,
      claimed_at: null,
      next_claim_at: null,
      next_claim_in_ms: 0,
      last_event_id: null,
      day_key: today,
      reset: 'bogota_midnight'
    };
  }
  var claimedAt = Number(todayClaim.at || 0) || 0;
  var remaining = msUntilNextBogotaMidnight(now);
  return {
    can_claim: false,
    claimed_at: claimedAt || null,
    next_claim_at: now + remaining,
    next_claim_in_ms: remaining,
    last_event_id: String(todayClaim.event_id || todayClaim.id || '') || null,
    day_key: today,
    reset: 'bogota_midnight'
  };
}

function dailyClaimEventId(user, dayKey) {
  // One claim per Bogota calendar day — stable id → concurrent duplicates reuse.
  return ('daily_claim:' + user + ':' + String(dayKey || dayKeyBogota())).slice(0, 160);
}

function emptyLoginState(user) {
  return {
    username: normUser(user),
    login_days: 0,
    total_login_days: 0,
    best_login_days: 0,
    last_login_date: '',
    days: [],
    already_counted: false,
    incremented: false
  };
}

function loginStateFromMsg(msg, user) {
  if (!msg || (msg.kind !== 'login_day_state' && msg.kind !== 'login_days')) return null;
  var u = normUser(msg.username || msg.user);
  if (user && u !== user) return null;
  var days = Array.isArray(msg.days) ? msg.days.map(String).filter(Boolean) : [];
  return {
    username: u,
    login_days: Math.max(0, Number(msg.login_days) || 0),
    total_login_days: Math.max(0, Number(msg.total_login_days) || 0),
    best_login_days: Math.max(0, Number(msg.best_login_days) || 0),
    last_login_date: String(msg.last_login_date || msg.last_day || '') || '',
    days: days.slice(-60),
    at: Number(msg.at || msg.updated_at || 0) || 0
  };
}

async function loadLoginStateFromBoard(user, rows) {
  user = normUser(user);
  var list = rows;
  if (list == null) {
    var mine = [];
    var shared = [];
    try { mine = await fetchBoard(userLoginBoard(user)); } catch (eMine) { mine = []; }
    try { shared = await fetchBoard(BOARD_LOGIN); } catch (eShared) { shared = []; }
    list = (mine || []).concat(shared || []);
  }
  var best = null;
  (list || []).forEach(function (n) {
    var st = loginStateFromMsg(parseMsg(n && n.message), user);
    if (!st) return;
    if (!best || Number(st.at || 0) >= Number(best.at || 0)) best = st;
  });
  return best;
}

async function loadLoginStateFromProfile(user) {
  user = normUser(user);
  try {
    var row = await loadProfileXpRow(user);
    if (!row) return null;
    var canon = row.username || user;
    // Re-select login columns (loadProfileXpRow may not include them yet).
    var sel = await sbRest(
      '/rest/v1/profiles?username=eq.' +
        encodeURIComponent(canon) +
        '&select=username,login_days,total_login_days,best_login_days,last_login_date&limit=1'
    );
    if (!sel.ok || !Array.isArray(sel.data) || !sel.data[0]) {
      // Columns may not exist yet — ignore.
      return null;
    }
    var p = sel.data[0];
    if (p.login_days == null && p.total_login_days == null && !p.last_login_date) return null;
    return {
      username: normUser(p.username || user),
      login_days: Math.max(0, Number(p.login_days) || 0),
      total_login_days: Math.max(0, Number(p.total_login_days) || 0),
      best_login_days: Math.max(0, Number(p.best_login_days) || 0),
      last_login_date: String(p.last_login_date || '') || '',
      days: [],
      at: 0,
      source: 'profiles'
    };
  } catch (e) {
    return null;
  }
}

function mergeLoginStates(a, b) {
  a = a || emptyLoginState('');
  b = b || emptyLoginState('');
  var lastA = String(a.last_login_date || '');
  var lastB = String(b.last_login_date || '');
  // Prefer the state with the later last_login_date; tie-break on totals.
  var pick = a;
  if (lastB && (!lastA || lastB > lastA)) pick = b;
  else if (lastA && lastB && lastA === lastB) {
    if ((Number(b.total_login_days) || 0) > (Number(a.total_login_days) || 0)) pick = b;
    else if ((Number(b.login_days) || 0) > (Number(a.login_days) || 0)) pick = b;
  } else if (!lastA && (Number(b.total_login_days) || 0) > (Number(a.total_login_days) || 0)) {
    pick = b;
  }
  var days = [];
  var seen = {};
  (a.days || []).concat(b.days || []).forEach(function (d) {
    d = String(d || '');
    if (!d || seen[d]) return;
    seen[d] = 1;
    days.push(d);
  });
  days.sort();
  return {
    username: pick.username || a.username || b.username,
    login_days: Math.max(0, Number(pick.login_days) || 0),
    total_login_days: Math.max(
      Number(a.total_login_days) || 0,
      Number(b.total_login_days) || 0,
      days.length
    ),
    best_login_days: Math.max(Number(a.best_login_days) || 0, Number(b.best_login_days) || 0, Number(pick.login_days) || 0),
    last_login_date: pick.last_login_date || '',
    days: days.slice(-60),
    at: Math.max(Number(a.at) || 0, Number(b.at) || 0)
  };
}

async function persistLoginState(user, state) {
  user = normUser(user);
  state = state || emptyLoginState(user);
  var payload = {
    kind: 'login_day_state',
    username: user,
    user: user,
    login_days: Math.max(0, Number(state.login_days) || 0),
    total_login_days: Math.max(0, Number(state.total_login_days) || 0),
    best_login_days: Math.max(0, Number(state.best_login_days) || 0),
    last_login_date: String(state.last_login_date || '') || '',
    days: Array.isArray(state.days) ? state.days.slice(-60) : [],
    at: Date.now(),
    updated_at: Date.now()
  };
  try {
    // Per-user inbox so a busy shared board cannot drop this user's streak.
    await postBoard(userLoginBoard(user), user, 'login_day_state', user, payload);
  } catch (eUserBoard) {}
  try {
    await postBoard(BOARD_LOGIN, user, 'login_day_state', user, payload);
  } catch (eBoard) {}
  try {
    var row = await loadProfileXpRow(user);
    var canon = (row && row.username) || user;
    await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(canon), {
      method: 'PATCH',
      body: JSON.stringify({
        login_days: payload.login_days,
        total_login_days: payload.total_login_days,
        best_login_days: payload.best_login_days,
        last_login_date: payload.last_login_date || null,
        updated_at: new Date().toISOString()
      })
    });
  } catch (eProf) {}
  return payload;
}

async function collectActivityDayKeys(user, ledgerRows) {
  user = normUser(user);
  var days = [];
  try {
    var events = ledgerEvents(ledgerRows || await fetchLedgerRows(user), user);
    try {
      events = mergeLedgerEvents(events, await loadLedgerFromSupabase(user, 200));
    } catch (eSb) {}
    events.forEach(function (e) {
      var dk = String((e && (e.day_key || dayKeyBogota(e.at))) || '').slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(dk)) days.push(dk);
    });
  } catch (eLed) {}
  try {
    var row = await loadProfileXpRow(user);
    var postUser = (row && row.username) || user;
    var posts = await sbRest(
      '/rest/v1/posts?username=eq.' +
        encodeURIComponent(postUser) +
        '&select=created_at&order=created_at.desc&limit=200'
    );
    if (posts.ok && Array.isArray(posts.data)) {
      posts.data.forEach(function (p) {
        if (p && p.created_at) days.push(dayKeyBogota(new Date(p.created_at).getTime()));
      });
    }
  } catch (ePosts) {}
  return days;
}

/**
 * Count today's login once (America/Bogota). Idempotent per day.
 * Streak is the consecutive run of real days ending today (stored days +
 * ledger/post activity), so a missed write yesterday does not freeze the user on day 1.
 */
async function recordLoginDay(user, opts) {
  opts = opts || {};
  user = normUser(user);
  if (!user || isAnonymousUsername(user)) {
    return Object.assign(emptyLoginState(user), { ok: false, error: 'registered_only' });
  }
  var today = dayKeyBogota(opts.now);
  var lockKey = 'login|' + user + '|' + today;
  if (!withLock(lockKey, 8000)) {
    var busy = mergeLoginStates(
      await loadLoginStateFromProfile(user),
      await loadLoginStateFromBoard(user)
    );
    return Object.assign(busy, { ok: true, already_counted: busy.last_login_date === today, incremented: false, busy: true });
  }
  try {
    var fromProf = await loadLoginStateFromProfile(user);
    var fromBoard = await loadLoginStateFromBoard(user);
    var cur = mergeLoginStates(fromProf, fromBoard);
    var extra = await collectActivityDayKeys(user, opts.ledgerRows);
    var calc = streakFromDayKeys((cur.days || []).concat(extra || [], [cur.last_login_date || '']), today);
    var already = cur.last_login_date === today;
    var next = {
      username: user,
      login_days: calc.streak,
      total_login_days: Math.max(calc.total, Number(cur.total_login_days) || 0),
      best_login_days: Math.max(Number(cur.best_login_days) || 0, calc.streak),
      last_login_date: today,
      days: calc.days,
      at: Date.now()
    };
    var changed = !already
      || next.login_days !== (Number(cur.login_days) || 0)
      || next.total_login_days !== (Number(cur.total_login_days) || 0)
      || next.best_login_days !== (Number(cur.best_login_days) || 0);
    if (changed) await persistLoginState(user, next);
    return Object.assign(next, {
      ok: true,
      already_counted: already,
      incremented: !already,
      day_key: today
    });
  } finally {
    unlock(lockKey);
  }
}

async function fetchDailyRows(user) {
  user = normUser(user);
  var mine = [];
  var shared = [];
  try { mine = await fetchBoard(userDailyBoard(user)); } catch (eMine) { mine = []; }
  try { shared = await fetchBoard(BOARD_DAILY); } catch (eShared) { shared = []; }
  return (mine || []).concat(shared || []);
}

async function saveDailyProgress(user, cur) {
  user = normUser(user);
  try {
    await postBoard(userDailyBoard(user), user, 'daily_progress', cur.id, cur);
  } catch (eUser) {}
  try {
    await postBoard(BOARD_DAILY, user, 'daily_progress', cur.id, cur);
  } catch (eShared) {}
  try { await mirrorDailyProgressToSupabase(cur); } catch (eSb) {}
}

async function mirrorLedgerToSupabase(ev) {
  if (!ev || !ev.event_id) return;
  try {
    await sbRest('/rest/v1/game_xp_ledger', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: JSON.stringify({
        event_id: String(ev.event_id).slice(0, 160),
        username: normUser(ev.username || ev.user),
        action: String(ev.action || 'xp').slice(0, 80),
        amount: Number(ev.amount) || 0,
        balance_after: ev.balance_after != null ? Number(ev.balance_after) : null,
        day_key: String(ev.day_key || dayKeyBogota(ev.at)),
        ref_id: ev.ref_id ? String(ev.ref_id).slice(0, 120) : null,
        status: String(ev.status || 'applied'),
        meta: ev.meta && typeof ev.meta === 'object' ? ev.meta : {},
        created_at: ev.at ? new Date(Number(ev.at)).toISOString() : new Date().toISOString()
      })
    });
  } catch (e) {}
}

async function loadLedgerFromSupabase(user, limit) {
  user = normUser(user);
  limit = Math.max(1, Math.min(200, Number(limit) || 100));
  try {
    var res = await sbRest(
      '/rest/v1/game_xp_ledger?username=eq.' +
        encodeURIComponent(user) +
        '&select=event_id,username,action,amount,balance_after,day_key,ref_id,status,meta,created_at&order=created_at.desc&limit=' +
        limit
    );
    if (!res.ok || !Array.isArray(res.data)) return [];
    return res.data.map(function (row) {
      var at = row.created_at ? new Date(row.created_at).getTime() : 0;
      return {
        kind: 'xp_event',
        event_id: row.event_id,
        id: row.event_id,
        username: normUser(row.username),
        user: normUser(row.username),
        action: row.action,
        amount: Number(row.amount) || 0,
        balance_after: row.balance_after != null ? Number(row.balance_after) : null,
        day_key: row.day_key,
        ref_id: row.ref_id || null,
        status: row.status || 'applied',
        meta: row.meta || {},
        at: at,
        source: 'supabase'
      };
    }).filter(function (e) { return e.event_id; });
  } catch (e) {
    return [];
  }
}

function mergeLedgerEvents(primary, secondary) {
  var byId = {};
  (primary || []).concat(secondary || []).forEach(function (e) {
    if (!e) return;
    var id = String(e.event_id || e.id || '');
    if (!id) return;
    var prev = byId[id];
    if (!prev || Number(e.at || 0) >= Number(prev.at || 0)) byId[id] = e;
  });
  return Object.keys(byId).map(function (k) { return byId[k]; })
    .sort(function (a, b) { return Number(a.at || 0) - Number(b.at || 0); });
}

async function mirrorDailyProgressToSupabase(progress) {
  if (!progress || !progress.id || !progress.task_id) return;
  try {
    await sbRest('/rest/v1/game_daily_task_progress', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: JSON.stringify({
        id: String(progress.id).slice(0, 160),
        username: normUser(progress.username || progress.user),
        task_id: String(progress.task_id),
        day_key: String(progress.day_key || dayKeyBogota()),
        progress_count: Math.max(0, Number(progress.progress_count) || 0),
        unique_refs: Array.isArray(progress.unique_refs) ? progress.unique_refs : [],
        completed: !!progress.completed,
        xp_awarded: Math.max(0, Number(progress.xp_awarded) || 0),
        completed_at: progress.completed_at ? new Date(Number(progress.completed_at)).toISOString() : null,
        updated_at: new Date().toISOString()
      })
    });
  } catch (e) {}
}

async function loadDailyProgressFromSupabase(user, day) {
  user = normUser(user);
  day = String(day || dayKeyBogota());
  try {
    var res = await sbRest(
      '/rest/v1/game_daily_task_progress?username=eq.' +
        encodeURIComponent(user) +
        '&day_key=eq.' +
        encodeURIComponent(day) +
        '&select=id,username,task_id,day_key,progress_count,unique_refs,completed,xp_awarded,completed_at,updated_at'
    );
    if (!res.ok || !Array.isArray(res.data)) return {};
    var map = {};
    res.data.forEach(function (row) {
      if (!row || !row.task_id) return;
      map[row.task_id] = {
        kind: 'daily_progress',
        id: row.id,
        username: normUser(row.username),
        user: normUser(row.username),
        task_id: row.task_id,
        day_key: row.day_key,
        progress_count: Number(row.progress_count) || 0,
        unique_refs: Array.isArray(row.unique_refs) ? row.unique_refs : [],
        completed: !!row.completed,
        xp_awarded: Number(row.xp_awarded) || 0,
        completed_at: row.completed_at ? new Date(row.completed_at).getTime() : null,
        updated_at: row.updated_at ? new Date(row.updated_at).getTime() : 0,
        source: 'supabase'
      };
    });
    return map;
  } catch (e) {
    return {};
  }
}

function mergeProgressMaps(a, b) {
  var out = Object.assign({}, a || {});
  Object.keys(b || {}).forEach(function (tid) {
    var x = out[tid];
    var y = b[tid];
    if (!x) {
      out[tid] = y;
      return;
    }
    var refs = [];
    var seen = {};
    (Array.isArray(x.unique_refs) ? x.unique_refs : []).concat(Array.isArray(y.unique_refs) ? y.unique_refs : []).forEach(function (r) {
      r = String(r || '');
      if (!r || seen[r]) return;
      seen[r] = 1;
      refs.push(r);
    });
    out[tid] = Object.assign({}, Number(y.updated_at || 0) >= Number(x.updated_at || 0) ? y : x, {
      unique_refs: refs,
      progress_count: Math.max(Number(x.progress_count) || 0, Number(y.progress_count) || 0, refs.length),
      completed: !!(x.completed || y.completed),
      xp_awarded: Math.max(Number(x.xp_awarded) || 0, Number(y.xp_awarded) || 0)
    });
  });
  return out;
}

async function loadVerifiedMap(rows) {
  var map = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || (msg.kind !== 'xp_verified' && msg.kind !== 'verified_badge')) return;
    var u = normUser(msg.username || msg.user || n.from_username);
    if (!u) return;
    var at = Number(msg.at || msg.activated_at || 0) || 0;
    if (!map[u] || at >= Number(map[u].at || 0)) {
      map[u] = {
        username: u,
        verified: msg.verified !== false,
        source: msg.source || 'xp_reward',
        request_id: msg.request_id || null,
        at: at || Date.now()
      };
    }
  });
  return map;
}

async function userHasVerifiedBadge(user, ledgerRows, verifiedRows) {
  user = normUser(user);
  var map = await loadVerifiedMap(verifiedRows != null ? verifiedRows : await fetchBoard(BOARD_VERIFIED));
  if (map[user] && map[user].verified) return true;
  var events = ledgerEvents(ledgerRows != null ? ledgerRows : await fetchLedgerRows(user), user);
  for (var i = 0; i < events.length; i++) {
    var a = String(events[i].action || '');
    if (a === 'redeem_verified_badge' || a === 'verified_badge') {
      if (Number(events[i].amount || 0) < 0) return true;
    }
  }
  var reqs = rewardRequests(await fetchBoard(BOARD_REQS), { user: user, status: 'all' });
  for (var j = 0; j < reqs.length; j++) {
    if ((reqs[j].reward_kind === 'verified_badge' || reqs[j].reward_id === 'verified_badge') &&
        (reqs[j].status === 'approved' || reqs[j].status === 'pending')) {
      return true;
    }
  }
  return false;
}

async function activateVerifiedBadge(user, meta) {
  user = normUser(user);
  meta = meta || {};
  var payload = {
    kind: 'xp_verified',
    username: user,
    user: user,
    verified: true,
    source: meta.source || 'xp_reward',
    request_id: meta.request_id || null,
    activated_at: Date.now(),
    at: Date.now()
  };
  var boardOk = false;
  try {
    var br = await postBoard(BOARD_VERIFIED, user, 'xp_verified', user, payload);
    boardOk = !!(br && br.ok);
  } catch (e) {}
  // Best-effort profile flag (column may not exist — ignore failure).
  try {
    var row = await loadProfileXpRow(user);
    var canon = (row && row.username) || user;
    await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(canon), {
      method: 'PATCH',
      body: JSON.stringify({
        xp_verified: true,
        verified_badge: true,
        updated_at: new Date().toISOString()
      })
    });
  } catch (e2) {}
  return { ok: boardOk || true, verified: true, username: user, at: payload.at };
}

function progressRows(rows, user, day) {
  // Union unique_refs across all progress messages for the same task/day.
  // The broken board= fetch used to write many single-ref rows; merging recovers
  // real progress (e.g. section visits that each saved as progress_count:1).
  var byTask = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'daily_progress') return;
    if (normUser(msg.username || msg.user || n.from_username) !== user) return;
    if (day && String(msg.day_key || '') !== String(day)) return;
    var tid = String(msg.task_id || '');
    if (!tid) return;
    var refs = Array.isArray(msg.unique_refs) ? msg.unique_refs.map(String) : [];
    var prev = byTask[tid];
    if (!prev) {
      byTask[tid] = Object.assign({}, msg, {
        unique_refs: refs.slice(),
        progress_count: Math.max(Number(msg.progress_count) || 0, refs.length)
      });
      return;
    }
    var merged = Array.isArray(prev.unique_refs) ? prev.unique_refs.slice() : [];
    refs.forEach(function (r) {
      if (r && merged.indexOf(r) < 0) merged.push(r);
    });
    var newer = Number(msg.updated_at || 0) >= Number(prev.updated_at || 0);
    byTask[tid] = Object.assign({}, newer ? msg : prev, {
      unique_refs: merged,
      progress_count: Math.max(
        Number(prev.progress_count) || 0,
        Number(msg.progress_count) || 0,
        merged.length
      ),
      completed: !!(prev.completed || msg.completed),
      xp_awarded: Math.max(Number(prev.xp_awarded) || 0, Number(msg.xp_awarded) || 0),
      updated_at: Math.max(Number(prev.updated_at) || 0, Number(msg.updated_at) || 0)
    });
  });
  return byTask;
}

function rewardRequests(rows, filter) {
  filter = filter || {};
  var byId = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'reward_request') return;
    var id = String(msg.id || '');
    if (!id) return;
    if (filter.user && normUser(msg.username || msg.user) !== filter.user) return;
    if (filter.status && filter.status !== 'all' && String(msg.status) !== String(filter.status)) return;
    var prev = byId[id];
    if (!prev || Number(msg.updated_at || msg.at || 0) >= Number(prev.updated_at || prev.at || 0)) {
      byId[id] = msg;
    }
  });
  return Object.keys(byId).map(function (k) { return byId[k]; })
    .sort(function (a, b) { return Number(b.created_at || b.at || 0) - Number(a.created_at || a.at || 0); });
}

function notifsForUser(rows, user) {
  var byId = {};
  (rows || []).forEach(function (n) {
    var msg = parseMsg(n && n.message);
    if (!msg || msg.kind !== 'xp_notif') return;
    if (normUser(msg.username || msg.user || n.from_username) !== user) return;
    var id = String(msg.id || '');
    if (!id) return;
    var prev = byId[id];
    if (!prev || Number(msg.at || 0) >= Number(prev.at || 0)) byId[id] = msg;
  });
  return Object.keys(byId).map(function (k) { return byId[k]; })
    .sort(function (a, b) { return Number(b.at || 0) - Number(a.at || 0); })
    .slice(0, 40);
}

async function logSuspicious(username, reason, detail) {
  var id = 'sus_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  try {
    await postBoard(BOARD_SUSPICIOUS, username || 'system', 'suspicious', id, {
      kind: 'suspicious',
      id: id,
      username: username || null,
      reason: String(reason || 'unknown').slice(0, 120),
      detail: detail || {},
      at: Date.now()
    });
  } catch (e) {}
  return id;
}

function isAnonymousUsername(u) {
  u = normUser(u);
  return !u || u === 'guest' || u === 'anon' || /^anon[_:]/i.test(u) || /^anon\d*$/i.test(u) || /^anon_\d+$/i.test(u);
}

/** XP rewards / ledger mutations: registered accounts only (never anon session). */
async function requireRegisteredXpUser(req, body, opts) {
  opts = opts || {};
  var user = normUser((body && (body.user || body.username)) || '');
  var userId = String((body && (body.user_id || body.userId)) || '').trim().slice(0, 80);
  if (isAnonymousUsername(user)) {
    await logSuspicious(user || 'anon', 'anon_xp_blocked', { action: opts.action || 'xp', userId: userId || null });
    return { ok: false, status: 403, error: 'registered_only', message: 'XP rewards require a registered account' };
  }
  if (!user) return { ok: false, status: 401, error: 'need_user' };

  // Prefer auth-bound identity when a Supabase access token is present (blocks XP theft / transfers).
  var token = bearerToken(req);
  if (token && SB_URL && SB_KEY) {
    try {
      var ar = await fetch(SB_URL + '/auth/v1/user', {
        headers: { Authorization: 'Bearer ' + token, apikey: SB_KEY },
        cache: 'no-store'
      });
      if (ar.ok) {
        var authUser = await ar.json().catch(function () { return null; });
        var authId = authUser && authUser.id ? String(authUser.id) : '';
        if (authId) {
          var byId = await sbRest('/rest/v1/profiles?user_id=eq.' + encodeURIComponent(authId) + '&select=username,user_id&limit=1');
          var row = byId.ok && Array.isArray(byId.data) && byId.data[0] ? byId.data[0] : null;
          if (!row) {
            var byName = await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(user) + '&select=username,user_id&limit=1');
            row = byName.ok && Array.isArray(byName.data) && byName.data[0] ? byName.data[0] : null;
            if (row && row.user_id && String(row.user_id) !== authId) {
              await logSuspicious(user, 'xp_auth_user_mismatch', { authId: authId, profile_user_id: row.user_id });
              return { ok: false, status: 403, error: 'auth_mismatch', message: 'Authenticated account does not own this XP balance' };
            }
          }
          if (row && row.username) {
            var authName = normUser(row.username);
            if (authName && user && authName !== user) {
              await logSuspicious(user, 'xp_username_spoof', { authName: authName, claimed: user, authId: authId });
              return { ok: false, status: 403, error: 'auth_mismatch', message: 'Cannot redeem XP for another account' };
            }
            user = authName || user;
            userId = authId;
          } else {
            userId = authId;
          }
        }
      } else if (opts.requireAuth) {
        return { ok: false, status: 401, error: 'auth_required', message: 'Sign in to redeem XP rewards' };
      }
    } catch (eAuth) {
      if (opts.requireAuth) {
        return { ok: false, status: 401, error: 'auth_required', message: 'Sign in to redeem XP rewards' };
      }
    }
  } else if (opts.requireAuth) {
    return { ok: false, status: 401, error: 'auth_required', message: 'Sign in to redeem XP rewards' };
  }

  // Attach permanent profile user_id when known (may still be anon_<session> for linked accounts).
  try {
    var prof = await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(user) + '&select=username,user_id&limit=1');
    if (prof.ok && Array.isArray(prof.data) && prof.data[0] && prof.data[0].user_id) {
      var pud = String(prof.data[0].user_id || '');
      if (!userId && pud) userId = pud;
    }
  } catch (eProf) {}

  return { ok: true, user: user, user_id: userId || null };
}

/**
 * Resolve profiles.xp with case-insensitive username match.
 * Live DB stores casing like MasterSan while the Games ledger keys are lowercased.
 */
async function loadProfileXpRows(user) {
  user = normUser(user);
  if (!user) return [];
  // profiles has no created_at. Selecting it makes PostgREST return 400, and
  // Games then ignores the real profile total (MasterSan 496 vs ledger 250).
  try {
    var soft = await sbRest(
      '/rest/v1/profiles?username=ilike.' +
        encodeURIComponent(user) +
        '&select=username,xp,updated_at&limit=8'
    );
    if (!soft.ok || !Array.isArray(soft.data)) return [];
    return soft.data.filter(function (row) {
      return row && normUser(row.username) === user;
    });
  } catch (e1) {
    return [];
  }
}

function pickProfileXpRow(rows) {
  var best = null;
  (rows || []).forEach(function (row) {
    if (!row) return;
    if (!best) {
      best = row;
      return;
    }
    var xp = Math.max(0, Number(row.xp) || 0);
    var bestXp = Math.max(0, Number(best.xp) || 0);
    if (xp > bestXp) best = row;
    else if (xp === bestXp && String(row.updated_at || '') > String(best.updated_at || '')) best = row;
  });
  return best;
}

async function loadProfileXpRow(user) {
  return pickProfileXpRow(await loadProfileXpRows(user));
}

async function syncProfileXpRows(user, xp) {
  xp = Math.max(0, Number(xp) || 0);
  var rows = await loadProfileXpRows(user);
  if (!rows.length) {
    await setProfileXpAbsolute(user, xp);
    return;
  }
  for (var i = 0; i < rows.length; i++) {
    var name = rows[i] && rows[i].username;
    if (!name) continue;
    if (Math.max(0, Number(rows[i].xp) || 0) === xp) continue;
    try {
      await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(name), {
        method: 'PATCH',
        body: JSON.stringify({ xp: xp, updated_at: new Date().toISOString() })
      });
    } catch (eSync) {}
  }
}

async function adjustProfileXp(user, delta, absoluteFloor) {
  delta = Number(delta) || 0;
  if (!delta) return null;
  var rows = await loadProfileXpRows(user);
  var row = pickProfileXpRow(rows);
  var canon = (row && row.username) || user;
  var before = row && row.xp != null ? Math.max(0, Number(row.xp) || 0) : null;
  var after;
  if (before == null) {
    // No profile row — best-effort upsert with non-negative absolute.
    after = Math.max(0, Number(absoluteFloor != null ? absoluteFloor : Math.max(0, delta)) || 0);
  } else {
    after = Math.max(0, before + delta);
  }
  try {
    if (rows.length) await syncProfileXpRows(user, after);
    else {
      await sbRest('/rest/v1/profiles', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: JSON.stringify({ username: canon, xp: after, updated_at: new Date().toISOString() })
      });
    }
  } catch (e) {}
  return { username: canon, xp_before: before, xp_after: after, delta: delta };
}

/**
 * Client grantXp writes each award to notifications (type xp_event).
 * Those rows survive after the shared XP board drops yesterday's ledger.
 */
async function loadClientXpHistory(user) {
  var out = { xp: 0, events: 0, days: 0 };
  user = normUser(user);
  if (!user) return out;
  var row = await loadProfileXpRow(user);
  var names = [];
  if (row && row.username) names.push(String(row.username));
  names.push(user);
  var seenName = {};
  var best = out;
  for (var n = 0; n < names.length; n++) {
    var name = String(names[n] || '');
    var key = name.toLowerCase();
    if (!name || seenName[key]) continue;
    seenName[key] = 1;
    var ids = {};
    var days = {};
    var total = 0;
    var events = 0;
    for (var page = 0; page < 5; page++) {
      var res = await sbRest(
        '/rest/v1/notifications?to_username=eq.' +
          encodeURIComponent(name) +
          '&type=eq.xp_event&select=message&order=created_at.desc&limit=1000&offset=' +
          page * 1000
      );
      if (!res.ok || !Array.isArray(res.data) || !res.data.length) break;
      res.data.forEach(function (item) {
        var msg = parseMsg(item && item.message);
        if (!msg) return;
        var id = String(msg.id || msg.event_id || '');
        if (!id || ids[id]) return;
        ids[id] = 1;
        events++;
        total += Math.max(0, Number(msg.xp != null ? msg.xp : msg.amount) || 0);
        var day = String(msg.day || '').slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(day)) days[day] = 1;
      });
      if (res.data.length < 1000) break;
    }
    if (events > best.events || (events === best.events && total > best.xp)) {
      best = { xp: total, events: events, days: Object.keys(days).length };
    }
  }
  return best;
}

async function knownXpSpends(user) {
  user = normUser(user);
  var spent = 0;
  var sawVerifiedSpend = false;
  try {
    var reqs = rewardRequests(await fetchBoard(BOARD_REQS), { user: user, status: 'all' });
    (reqs || []).forEach(function (q) {
      var st = String(q.status || '').toLowerCase();
      if (st === 'rejected' || st === 'refunded' || st === 'cancelled') return;
      var cost = Math.max(0, Number(q.xp_spent != null ? q.xp_spent : q.xp_cost) || 0);
      if (!cost && String(q.reward_kind || q.reward_id || '') === 'verified_badge') cost = 200;
      spent += cost;
      if (String(q.reward_kind || q.reward_id || '') === 'verified_badge') sawVerifiedSpend = true;
    });
  } catch (eReq) {}
  try {
    if (!sawVerifiedSpend && (await userHasVerifiedBadge(user))) spent += 200;
  } catch (eBadge) {}
  return spent;
}

function ledgerHasRedeem(events) {
  return (events || []).some(function (e) {
    var action = String((e && e.action) || '');
    return action.indexOf('redeem_') === 0 && Number(e && e.amount) < 0;
  });
}

function lastRedeemDebit(events) {
  var last = null;
  (events || []).forEach(function (e) {
    var action = String((e && e.action) || '');
    if (action.indexOf('redeem_') !== 0 || Number(e && e.amount) >= 0) return;
    if (!last || Number(e.at || 0) >= Number(last.at || 0)) last = e;
  });
  return last;
}

function isBootstrapEvent(e) {
  var action = String((e && e.action) || '');
  var eid = String((e && (e.event_id || e.id)) || '');
  return action === 'bootstrap_profile_xp' || eid.indexOf('profile_sync:') === 0 || eid.indexOf('bootstrap_profile_xp:') === 0;
}

/**
 * A profile total may top the ledger up only for real missing earnings.
 * After a PIN/badge spend, a client rewrite of the pre-spend total is not earnings.
 */
function profileTopUpAllowed(profileXp, ledgerBal, events) {
  profileXp = Math.max(0, Number(profileXp) || 0);
  ledgerBal = Math.max(0, Number(ledgerBal) || 0);
  if (profileXp <= ledgerBal) return false;
  var delta = profileXp - ledgerBal;
  var last = lastRedeemDebit(events);
  if (last) {
    var pre = Math.max(0, Number(last.balance_before) || 0);
    if (pre > 0 && profileXp >= pre - 25 && ledgerBal < pre - 25) return false;
    var age = Date.now() - Number(last.at || 0);
    if (age >= 0 && age < 6 * 60 * 60 * 1000 && delta >= 100) return false;
  }
  if (delta >= 500) {
    var already = (events || []).some(isBootstrapEvent);
    if (already) return false;
  }
  return true;
}

/**
 * Replay the durable ledger and drop XP that a spend accidentally minted.
 * A large bootstrap after a redeem is reversed. A later redeem that the
 * repaired balance could not afford is refunded on the ledger only.
 */
function phantomXpRepairPlan(events) {
  var list = (events || []).slice().sort(function (a, b) {
    return Number(a && a.at || 0) - Number(b && b.at || 0);
  });
  var seenRedeem = false;
  var illegitimate = {};
  list.forEach(function (e) {
    var amt = Number(e && e.amount) || 0;
    var action = String((e && e.action) || '');
    if (action.indexOf('redeem_') === 0 && amt < 0) seenRedeem = true;
    if (!seenRedeem || !isBootstrapEvent(e) || amt < 100) return;
    var id = String(e.event_id || e.id || '');
    if (id) illegitimate[id] = e;
  });
  var bal = 0;
  var refundDebits = [];
  list.forEach(function (e) {
    var id = String((e && (e.event_id || e.id)) || '');
    var amt = Number(e && e.amount) || 0;
    var action = String((e && e.action) || '');
    if (id && illegitimate[id]) return;
    if (action.indexOf('xp_repair_') === 0) {
      bal = Math.max(0, bal + amt);
      return;
    }
    if (action.indexOf('redeem_') === 0 && amt < 0 && bal < Math.abs(amt)) {
      refundDebits.push(e);
      return;
    }
    bal = Math.max(0, bal + amt);
  });
  return {
    balance: bal,
    reverse: Object.keys(illegitimate).map(function (k) { return illegitimate[k]; }),
    refund: refundDebits
  };
}

/**
 * Detect a real wipe: both the profile and the durable per-user ledger fell
 * far below multi-day client history. A PIN spend that leaves a small remainder
 * is not a wipe, and the restored total is client awards minus spends.
 * Adding the leftover server window on top double-counted XP (8560 − 700 + 11).
 */
function wipedXpRestoreAmount(opts) {
  opts = opts || {};
  var profileXp = Math.max(0, Number(opts.profileXp) || 0);
  var boardBal = Math.max(0, Number(opts.durableBal != null ? opts.durableBal : opts.boardBal) || 0);
  var clientXp = Math.max(0, Number(opts.clientXp) || 0);
  var clientDays = Math.max(0, Number(opts.clientDays) || 0);
  var spends = Math.max(0, Number(opts.spends) || 0);
  var clientNet = Math.max(0, clientXp - spends);
  if (opts.hasRedeem) {
    return { wiped: false, balance: Math.max(profileXp, boardBal) };
  }
  var wiped =
    clientDays >= 2 &&
    clientNet > profileXp + 50 &&
    clientNet > boardBal + 50 &&
    profileXp <= boardBal + 40;
  if (!wiped) {
    return { wiped: false, balance: Math.max(profileXp, boardBal) };
  }
  return {
    wiped: true,
    balance: clientNet
  };
}

async function setProfileXpAbsolute(user, xp) {
  xp = Math.max(0, Number(xp) || 0);
  var rows = await loadProfileXpRows(user);
  var row = pickProfileXpRow(rows);
  var canon = (row && row.username) || normUser(user);
  try {
    if (rows.length) {
      for (var i = 0; i < rows.length; i++) {
        var name = rows[i] && rows[i].username;
        if (!name) continue;
        await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(name), {
          method: 'PATCH',
          body: JSON.stringify({ xp: xp, updated_at: new Date().toISOString() })
        });
      }
    } else {
      await sbRest('/rest/v1/profiles', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=representation',
        body: JSON.stringify({ username: canon, xp: xp, updated_at: new Date().toISOString() })
      });
    }
  } catch (e) {}
  return { username: canon, xp: xp };
}

async function restoreWipedXpIfNeeded(user, rowsLedger) {
  user = normUser(user);
  var row = await loadProfileXpRow(user);
  var profileXp = row && row.xp != null ? Math.max(0, Number(row.xp) || 0) : 0;
  var eventsNow = ledgerEvents(rowsLedger, user);
  var durableBal = balanceFromLedger(eventsNow);
  var hist = { xp: 0, events: 0, days: 0 };
  try { hist = await loadClientXpHistory(user); } catch (eHist) {}
  var spends = 0;
  try { spends = await knownXpSpends(user); } catch (eSpend) {}
  var decision = wipedXpRestoreAmount({
    profileXp: profileXp,
    boardBal: durableBal,
    durableBal: durableBal,
    clientXp: hist.xp,
    clientDays: hist.days,
    spends: spends,
    hasRedeem: ledgerHasRedeem(eventsNow)
  });
  if (!decision.wiped || decision.balance <= profileXp) {
    return {
      restored: false,
      profile_xp: profileXp,
      board_xp: durableBal,
      client_xp: hist.xp,
      client_days: hist.days,
      spends: spends
    };
  }
  await setProfileXpAbsolute(user, decision.balance);
  return {
    restored: true,
    profile_xp: decision.balance,
    previous_xp: profileXp,
    board_xp: durableBal,
    client_xp: hist.xp,
    client_days: hist.days,
    spends: spends
  };
}

async function appendRepairEvent(rowsLedger, user, action, amount, eventId, meta) {
  amount = Number(amount) || 0;
  if (!user || !eventId || !amount) return null;
  if (findLedgerEvent(rowsLedger, eventId)) return { reused: true };
  var events = ledgerEvents(rowsLedger, user);
  var before = balanceFromLedger(events);
  var after = Math.max(0, before + amount);
  var ev = {
    kind: 'xp_event',
    event_id: String(eventId).slice(0, 160),
    id: String(eventId).slice(0, 160),
    username: user,
    user: user,
    action: String(action || 'xp_repair').slice(0, 80),
    amount: amount,
    balance_before: before,
    balance_after: after,
    day_key: dayKeyBogota(),
    ref_id: meta && meta.ref_id ? String(meta.ref_id).slice(0, 120) : null,
    status: 'applied',
    meta: meta || {},
    at: Date.now()
  };
  await writeLedgerEvent(ev);
  rowsLedger.push({ message: JSON.stringify(ev), from_username: user });
  return { ok: true, event: ev, balance: after };
}

/**
 * Undo XP that a redeem minted back through wipe-restore / profile rollback.
 * Safe to run on every status read: repair event ids are stable.
 */
async function repairPhantomXpIfNeeded(user, rowsLedger) {
  user = normUser(user);
  var events = ledgerEvents(rowsLedger, user);
  var plan = phantomXpRepairPlan(events);
  if (!plan.reverse.length && !plan.refund.length) {
    return { repaired: false, balance: balanceFromLedger(events) };
  }
  var wrote = 0;
  for (var i = 0; i < plan.reverse.length; i++) {
    var boot = plan.reverse[i];
    var bootId = String(boot.event_id || boot.id || '');
    var revId = ('xp_repair:reverse:' + bootId).slice(0, 160);
    if (findLedgerEvent(rowsLedger, revId)) continue;
    await appendRepairEvent(rowsLedger, user, 'xp_repair_reverse', -Math.abs(Number(boot.amount) || 0), revId, {
      ref_id: bootId,
      note: 'Reverse XP minted after a redeem'
    });
    wrote++;
  }
  for (var r = 0; r < plan.refund.length; r++) {
    var debit = plan.refund[r];
    var debitId = String(debit.event_id || debit.id || '');
    var refundId = ('xp_repair:refund:' + debitId).slice(0, 160);
    if (findLedgerEvent(rowsLedger, refundId)) continue;
    await appendRepairEvent(rowsLedger, user, 'xp_repair_refund', Math.abs(Number(debit.amount) || 0), refundId, {
      ref_id: debitId,
      note: 'Refund redeem that only succeeded with minted XP'
    });
    wrote++;
  }
  var afterEvents = ledgerEvents(rowsLedger, user);
  var balance = balanceFromLedger(afterEvents);
  try { await setProfileXpAbsolute(user, balance); } catch (eAbs) {}
  return { repaired: wrote > 0, balance: balance, reversed: plan.reverse.length, refunded: plan.refund.length };
}

/**
 * Durable ledger is the redeemable balance. Profile is a mirror.
 * A higher profile may top the ledger up only when that gap is real earnings.
 */
async function resolveUserXp(user, rowsLedger) {
  user = normUser(user);
  rowsLedger = rowsLedger || (await fetchLedgerRows(user));
  var lockKey = 'xp.resolve|' + user;
  var locked = withLock(lockKey, 8000);
  try {
    if (locked) {
      try {
        var freshRows = await fetchLedgerRows(user);
        rowsLedger.length = 0;
        (freshRows || []).forEach(function (row) { rowsLedger.push(row); });
      } catch (eReload) {}
    }
    var repair = null;
    try { repair = await repairPhantomXpIfNeeded(user, rowsLedger); } catch (eRepair) { repair = { repaired: false, error: String(eRepair && eRepair.message || eRepair) }; }
    var restore = await restoreWipedXpIfNeeded(user, rowsLedger);
    var boot = await ensureLedgerMatchesProfile(rowsLedger, user);
    var events = ledgerEvents(rowsLedger, user);
    try {
      events = mergeLedgerEvents(events, await loadLedgerFromSupabase(user, 200));
    } catch (eSb) {}
    var ledgerBal = balanceFromLedger(events);
    if (boot && boot.balance != null) ledgerBal = Math.max(0, Number(boot.balance) || 0);
    // Ledger wins. A stale higher profile must not become spendable XP again.
    var balance = ledgerBal;
    try { await syncProfileXpRows(user, balance); } catch (eSyncBal) {}
    return {
      balance: balance,
      profile_xp: balance,
      ledger_xp: ledgerBal,
      boot: boot,
      restore: restore,
      repair: repair,
      events: events,
      rows: rowsLedger
    };
  } finally {
    if (locked) unlock(lockKey);
  }
}

/**
 * Keep Games ledger redeemable XP aligned with profiles.xp (lifetime/UI balance).
 * When profile is ahead (legacy grantXp / levels), credit the delta into the ledger.
 * Idempotent per watermark: event_id profile_sync:{user}:{profileXp}.
 * Does not reset balances — only tops the ledger up to the profile total.
 */
async function ensureLedgerMatchesProfile(rowsLedger, user) {
  user = normUser(user);
  var events = ledgerEvents(rowsLedger, user);
  var ledgerBal = balanceFromLedger(events);
  var row = await loadProfileXpRow(user);
  var profileXp = row && row.xp != null ? Math.max(0, Number(row.xp) || 0) : 0;
  var canon = (row && row.username) || user;
  if (profileXp <= ledgerBal) {
    return {
      ok: true,
      bootstrapped: false,
      balance: ledgerBal,
      profile_xp: profileXp,
      ledger_xp: ledgerBal,
      username_canon: canon
    };
  }
  var delta = profileXp - ledgerBal;
  if (!profileTopUpAllowed(profileXp, ledgerBal, events)) {
    try { await syncProfileXpRows(user, ledgerBal); } catch (eRefuse) {}
    return {
      ok: true,
      bootstrapped: false,
      refused_topup: true,
      balance: ledgerBal,
      profile_xp: ledgerBal,
      ledger_xp: ledgerBal,
      username_canon: canon
    };
  }
  try {
    var freshLed = await fetchLedgerRows(user);
    rowsLedger.length = 0;
    (freshLed || []).forEach(function (row) { rowsLedger.push(row); });
  } catch (eRefetch) {}
  events = ledgerEvents(rowsLedger, user);
  ledgerBal = balanceFromLedger(events);
  if (profileXp <= ledgerBal) {
    return {
      ok: true,
      bootstrapped: false,
      balance: ledgerBal,
      profile_xp: profileXp,
      ledger_xp: ledgerBal,
      username_canon: canon
    };
  }
  delta = profileXp - ledgerBal;
  if (!profileTopUpAllowed(profileXp, ledgerBal, events)) {
    try { await syncProfileXpRows(user, ledgerBal); } catch (eRefuse2) {}
    return {
      ok: true,
      bootstrapped: false,
      refused_topup: true,
      balance: ledgerBal,
      profile_xp: ledgerBal,
      ledger_xp: ledgerBal,
      username_canon: canon
    };
  }
  var eventId = 'profile_sync:' + user + ':' + profileXp;
  var grant = await grantXpServer(rowsLedger, user, 'bootstrap_profile_xp', delta, eventId, {
    ref_id: 'profiles.xp',
    profile_xp: profileXp,
    ledger_before: ledgerBal,
    note: 'Unify redeemable XP with profiles.xp (no balance reset)'
  });
  // Sync credit must NOT double-increment profiles.xp (see writeLedgerEvent skip).
  return {
    ok: !!(grant && grant.ok),
    bootstrapped: !(grant && grant.reused),
    reused: !!(grant && grant.reused),
    balance: grant && grant.balance != null ? grant.balance : profileXp,
    profile_xp: profileXp,
    ledger_xp: ledgerBal,
    delta: delta,
    username_canon: canon,
    event: grant && grant.event
  };
}

async function writeLedgerEvent(ev) {
  await postBoard(BOARD_LEDGER, ev.username, 'xp_event', ev.event_id, ev);
  // Per-user board survives the shared inbox cap (~120 rows for the whole site).
  try {
    await postBoard(userXpBoard(ev.username), ev.username, 'xp_event', ev.event_id, ev);
  } catch (eUserLed) {}
  // Durable per-user mirror (survives shared CF board truncation).
  try { await mirrorLedgerToSupabase(ev); } catch (eMirror) {}
  // Sync profiles.xp by DELTA — never overwrite with ledger-only balance_after.
  // Overwriting previously wiped lifetime XP (e.g. 1461 → 70) whenever casing matched.
  try {
    if (ev.status === 'applied') {
      var amt = Number(ev.amount) || 0;
      var action = String(ev.action || '');
      var eid = String(ev.event_id || '');
      // Profile→ledger sync credits must not bump profiles.xp again.
      if (action === 'bootstrap_profile_xp' || eid.indexOf('bootstrap_profile_xp:') === 0 || eid.indexOf('profile_sync:') === 0) {
        return ev;
      }
      if (amt !== 0) {
        await adjustProfileXp(ev.username, amt, ev.balance_after);
      }
    }
  } catch (e) {}
  return ev;
}

async function grantXpServer(rowsLedger, user, action, amount, eventId, meta) {
  amount = Number(amount) || 0;
  if (!user || !eventId || !amount) return { ok: false, error: 'invalid_grant' };
  var existing = findLedgerEvent(rowsLedger, eventId);
  if (existing) {
    return {
      ok: true,
      reused: true,
      event: existing,
      balance: balanceFromLedger(ledgerEvents(rowsLedger, user))
    };
  }
  var events = ledgerEvents(rowsLedger, user);
  var before = balanceFromLedger(events);
  var after = Math.max(0, before + amount);
  var ev = {
    kind: 'xp_event',
    event_id: String(eventId).slice(0, 160),
    id: String(eventId).slice(0, 160),
    username: user,
    user: user,
    action: String(action || 'grant').slice(0, 80),
    amount: amount,
    balance_before: before,
    balance_after: after,
    day_key: dayKeyBogota(),
    ref_id: meta && meta.ref_id ? String(meta.ref_id).slice(0, 120) : null,
    status: 'applied',
    meta: meta || {},
    at: Date.now()
  };
  await writeLedgerEvent(ev);
  rowsLedger.push({ message: JSON.stringify(ev), from_username: user });
  return { ok: true, event: ev, balance: after, xp_before: before };
}

async function debitXpServer(rowsLedger, user, action, amount, eventId, meta) {
  amount = Math.abs(Number(amount) || 0);
  if (!user || !eventId || !amount) return { ok: false, error: 'invalid_debit' };
  var existing = findLedgerEvent(rowsLedger, eventId);
  if (existing) {
    return {
      ok: true,
      reused: true,
      event: existing,
      balance: balanceFromLedger(ledgerEvents(rowsLedger, user))
    };
  }
  var events = ledgerEvents(rowsLedger, user);
  var before = balanceFromLedger(events);
  if (before < amount) return { ok: false, error: 'insufficient_xp', balance: before, need: amount };
  var after = before - amount;
  var ev = {
    kind: 'xp_event',
    event_id: String(eventId).slice(0, 160),
    id: String(eventId).slice(0, 160),
    username: user,
    user: user,
    action: String(action || 'debit').slice(0, 80),
    amount: -amount,
    balance_before: before,
    balance_after: after,
    day_key: dayKeyBogota(),
    ref_id: meta && meta.ref_id ? String(meta.ref_id).slice(0, 120) : null,
    status: 'applied',
    meta: meta || {},
    at: Date.now()
  };
  await writeLedgerEvent(ev);
  rowsLedger.push({ message: JSON.stringify(ev), from_username: user });
  // Force every casing of the profile down to the post-spend ledger.
  try { await syncProfileXpRows(user, after); } catch (eDebitSync) {}
  return { ok: true, event: ev, balance: after, xp_before: before };
}

async function fetchPost(postId) {
  postId = normPost(postId);
  if (!postId) return null;
  // Prefer Supabase (Spotlight / Wall source of truth for many posts).
  try {
    var sb = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(postId) + '&select=id,username,expires_at,featured_until,extensions_count,created_at,tags&limit=1');
    if (sb.ok && Array.isArray(sb.data) && sb.data[0]) return sb.data[0];
  } catch (e) {}
  try {
    var cf = await cfFetch('/posts/' + encodeURIComponent(postId), { cache: 'no-store' });
    if (cf.ok && cf.json && (cf.json.post || cf.json.data || cf.json.id)) {
      return cf.json.post || cf.json.data || cf.json;
    }
  } catch (e2) {}
  return null;
}

async function patchFeatured(postId, untilMs, meta) {
  var featuredUntil = Number(untilMs) || 0;
  var iso = featuredUntil ? new Date(featuredUntil).toISOString() : null;
  var cfOk = false;
  try {
    var cf = await cfFetch('/posts/' + encodeURIComponent(String(postId)), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({ featured_until: featuredUntil, pin_source: (meta && meta.source) || 'xp_reward' })
    });
    cfOk = !!(cf.ok && cf.json && cf.json.ok !== false);
  } catch (e) {}
  var sbOk = false;
  try {
    var sb = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(String(postId)), {
      method: 'PATCH',
      body: JSON.stringify({ featured_until: iso, featured: !!featuredUntil })
    });
    if (!sb.ok) {
      sb = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(String(postId)), {
        method: 'PATCH',
        body: JSON.stringify({ featured_until: iso })
      });
    }
    sbOk = !!(sb.ok && Array.isArray(sb.data) && sb.data.length);
  } catch (e2) {}
  return { cfOk: cfOk, sbOk: sbOk, until: featuredUntil };
}

async function stampXpRedeemedPinTag(postId) {
  // Persist provenance on the post so Spotlight can label XP-redeemed pins
  // even after the CF pin board window rolls over.
  try {
    var sb = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(String(postId)) + '&select=id,tags&limit=1');
    if (!(sb.ok && Array.isArray(sb.data) && sb.data[0])) return;
    var tags = sb.data[0].tags || [];
    if (typeof tags === 'string') {
      try { tags = JSON.parse(tags); } catch (eParse) { tags = []; }
    }
    if (!Array.isArray(tags)) tags = [];
    if (tags.indexOf('pin:xp_redeem') >= 0) return;
    tags.push('pin:xp_redeem');
    await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(String(postId)), {
      method: 'PATCH',
      body: JSON.stringify({ tags: tags })
    });
  } catch (eStamp) {}
}

async function activatePin(user, postId, source) {
  var until = Date.now() + PIN_HOURS * 60 * 60 * 1000;
  var pin = await patchFeatured(postId, until, { source: source || 'xp_pin' });
  try { await stampXpRedeemedPinTag(postId); } catch (eTag) {}
  var boardOk = false;
  try {
    var br = await postBoard(BOARD_PIN, user, 'pin', postId, {
      id: String(postId),
      until: until,
      user: user,
      source: source || 'xp_pin',
      badge: 'xp_pin',
      label: 'Canjeada',
      at: Date.now()
    });
    boardOk = !!(br && br.ok);
  } catch (e) {}
  try {
    await postBoard(BOARD_PIN_REWARDS, user, 'xp_pin_reward', postId, {
      user: user,
      post_id: postId,
      source: source || 'xp_pin',
      badge: 'xp_pin',
      label: 'Canjeada',
      until: until,
      at: Date.now(),
      granted: !!(pin.sbOk || pin.cfOk || boardOk)
    });
  } catch (e2) {}
  return {
    ok: !!(pin.sbOk || pin.cfOk || boardOk),
    until: until,
    cfOk: pin.cfOk,
    sbOk: pin.sbOk,
    boardOk: boardOk
  };
}

async function activatePrintInPublic(user, postId) {
  var until = Date.now() + PRINT_PUBLIC_HOURS * 60 * 60 * 1000;
  // Feature in Public section board + dual pin write (no Coins charged).
  var pin = await patchFeatured(postId, until, { source: 'print_in_public' });
  var boardOk = false;
  try {
    var br = await postBoard(BOARD_PRINT_PUBLIC, user, 'print_in_public', postId, {
      id: String(postId),
      post_id: String(postId),
      until: until,
      user: user,
      source: 'print_in_public',
      label: 'PRINT IN PUBLIC',
      at: Date.now()
    });
    boardOk = !!(br && br.ok);
  } catch (e) {}
  try {
    await postBoard(BOARD_PIN, user, 'print_in_public', postId, {
      id: String(postId),
      until: until,
      user: user,
      source: 'print_in_public',
      badge: 'print_in_public',
      label: 'PRINT IN PUBLIC',
      at: Date.now()
    });
  } catch (e2) {}
  // Soft-tag post for Public section consumers.
  try {
    var post = await fetchPost(postId);
    var tags = [];
    try {
      if (Array.isArray(post && post.tags)) tags = post.tags.slice();
      else if (typeof (post && post.tags) === 'string') tags = JSON.parse(post.tags) || [];
    } catch (eT) { tags = []; }
    if (tags.indexOf('print_in_public') < 0) tags.push('print_in_public');
    if (tags.indexOf('public') < 0) tags.push('public');
    await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(String(postId)), {
      method: 'PATCH',
      body: JSON.stringify({ tags: tags })
    });
  } catch (e3) {}
  return {
    ok: !!(pin.sbOk || pin.cfOk || boardOk),
    until: until,
    cfOk: pin.cfOk,
    sbOk: pin.sbOk,
    boardOk: boardOk
  };
}

async function loadUserEligibility(user, loginState) {
  var out = {
    account_age_days: 0,
    active_days: 0,
    login_days: 0,
    total_login_days: 0,
    best_login_days: 0,
    last_login_date: '',
    extensions_count: 0,
    fraud_flag: false,
    created_at: null,
    print_login_progress: '0/' + PRINT_MIN_LOGIN_DAYS
  };
  try {
    var profRow = await loadProfileXpRow(user);
    if (profRow) {
      out.created_at = profRow.created_at || null;
      // created_at may be absent from select — fetch if needed
      if (!out.created_at) {
        var prof = await sbRest(
          '/rest/v1/profiles?username=eq.' +
            encodeURIComponent(profRow.username || user) +
            '&select=username,created_at,xp,updated_at&limit=1'
        );
        if (prof.ok && Array.isArray(prof.data) && prof.data[0]) out.created_at = prof.data[0].created_at || null;
      }
      if (out.created_at) {
        var ageMs = Date.now() - new Date(out.created_at).getTime();
        out.account_age_days = Math.max(0, Math.floor(ageMs / 86400000));
      }
    }
  } catch (e) {}
  // Prefer durable login-day tracker (profiles + board); fall back to ledger/posts days.
  try {
    if (!loginState) {
      loginState = mergeLoginStates(
        await loadLoginStateFromProfile(user),
        await loadLoginStateFromBoard(user)
      );
    }
    out.login_days = Math.max(0, Number(loginState.login_days) || 0);
    out.total_login_days = Math.max(0, Number(loginState.total_login_days) || 0);
    out.best_login_days = Math.max(0, Number(loginState.best_login_days) || 0);
    out.last_login_date = String(loginState.last_login_date || '') || '';
  } catch (eLogin) {}
  try {
    var days = {};
    if (loginState && Array.isArray(loginState.days)) {
      loginState.days.forEach(function (dk) {
        if (dk) days[String(dk)] = 1;
      });
    }
    if (out.last_login_date) days[out.last_login_date] = 1;
    var led = ledgerEvents(await fetchLedgerRows(user), user);
    try {
      var sbLed = await loadLedgerFromSupabase(user, 200);
      led = mergeLedgerEvents(led, sbLed);
    } catch (eSbLed) {}
    led.forEach(function (e) {
      var dk = String(e.day_key || dayKeyBogota(e.at));
      if (dk) days[dk] = 1;
    });
    var canon = (await loadProfileXpRow(user));
    var postUser = (canon && canon.username) || user;
    var posts = await sbRest(
      '/rest/v1/posts?username=eq.' +
        encodeURIComponent(postUser) +
        '&select=id,created_at,extensions_count&order=created_at.desc&limit=200'
    );
    if ((!posts.ok || !posts.data || !posts.data.length) && postUser !== user) {
      posts = await sbRest(
        '/rest/v1/posts?username=ilike.' +
          encodeURIComponent(user) +
          '&select=id,created_at,extensions_count&order=created_at.desc&limit=200'
      );
    }
    if (posts.ok && Array.isArray(posts.data)) {
      posts.data.forEach(function (p) {
        if (p.created_at) days[dayKeyBogota(new Date(p.created_at).getTime())] = 1;
        out.extensions_count += Number(p.extensions_count) || 0;
      });
    }
    // Also count extend ledger actions as extensions performed by this user.
    led.forEach(function (e) {
      if (String(e.action || '') === 'daily_extend' || String(e.action || '') === 'extend') {
        out.extensions_count += 1;
      }
    });
    var derivedDays = Object.keys(days).length;
    // active_days / total_login_days = unique Bogota login (or activity) days for Print gate.
    out.active_days = Math.max(derivedDays, Number(out.total_login_days) || 0);
    out.total_login_days = Math.max(Number(out.total_login_days) || 0, derivedDays);
    // Print gate progress uses consecutive streak (login_days), not lifetime totals.
    out.print_login_progress = Math.min(Number(out.login_days) || 0, PRINT_MIN_LOGIN_DAYS) + '/' + PRINT_MIN_LOGIN_DAYS;
  } catch (e2) {}
  // Fraud heuristic: many blocked/suspicious rows
  try {
    var sus = await fetchBoard(BOARD_SUSPICIOUS);
    var hits = 0;
    (sus || []).forEach(function (n) {
      var msg = parseMsg(n && n.message);
      if (!msg) return;
      if (normUser(msg.username || n.from_username) === user) hits++;
    });
    if (hits >= 8) out.fraud_flag = true;
  } catch (e3) {}
  return out;
}

function missingPrintRequirements(elig, reqs) {
  reqs = reqs || {};
  var missing = [];
  // Print gate: 3,000 XP (checked separately) + consecutive login streak (America/Bogota).
  var needStreak = Number(
    reqs.min_streak_days != null
      ? reqs.min_streak_days
      : (reqs.min_login_days != null
        ? reqs.min_login_days
        : (reqs.min_active_days != null ? reqs.min_active_days : PRINT_MIN_LOGIN_DAYS))
  );
  var haveStreak = Math.max(0, Number(elig.login_days) || 0);
  var needAge = Number(reqs.min_account_age_days != null ? reqs.min_account_age_days : 0);
  var needExt = Number(reqs.min_extensions != null ? reqs.min_extensions : 0);
  if (needAge > 0 && (elig.account_age_days || 0) < needAge) {
    missing.push('Account age: ' + (elig.account_age_days || 0) + '/' + needAge + ' days');
  }
  if (haveStreak < needStreak) {
    missing.push('Streak: ' + haveStreak + '/' + needStreak + ' days');
  }
  if (needExt > 0 && (elig.extensions_count || 0) < needExt) {
    missing.push('Valid extensions: ' + (elig.extensions_count || 0) + '/' + needExt);
  }
  if (reqs.no_fraud !== false && elig.fraud_flag) {
    missing.push('Account flagged for fraudulent activity');
  }
  return missing;
}

async function pushUserNotif(user, kind, title, body, extra) {
  extra = extra || {};
  var stable = 'n_' + user + '_' + kind + '_' + String(extra.reward_id || '') + '_' + String(extra.request_id || 'na');
  // Dedupe: skip if identical notif already exists
  try {
    var existing = notifsForUser(await fetchBoard(BOARD_NOTIFS), user);
    for (var i = 0; i < existing.length; i++) {
      if (String(existing[i].id) === stable) return existing[i];
      if (existing[i].kind === kind && String(existing[i].reward_id || '') === String(extra.reward_id || '') && !extra.request_id && !existing[i].request_id) {
        return existing[i];
      }
    }
  } catch (e) {}
  var payload = {
    kind: 'xp_notif',
    id: stable,
    username: user,
    user: user,
    notif_kind: kind,
    title: String(title || '').slice(0, 120),
    body: String(body || '').slice(0, 500),
    reward_id: extra.reward_id || null,
    request_id: extra.request_id || null,
    cta: extra.cta || null,
    status: extra.status || null,
    seen: false,
    at: Date.now()
  };
  await postBoard(BOARD_NOTIFS, user, kind, stable, payload);
  return payload;
}

function buildTaskSnapshot(cfg, progressMap, day) {
  return (cfg.tasks || []).filter(function (t) { return t.active !== false; }).map(function (t) {
    var p = progressMap[t.id] || null;
    var count = p ? (Number(p.progress_count) || 0) : 0;
    var done = !!(p && p.completed);
    return {
      id: t.id,
      name: t.name,
      description: t.description,
      category: t.category,
      target_count: t.target_count,
      xp_reward: t.xp_reward,
      progress_count: Math.min(count, t.target_count),
      completed: done,
      xp_awarded: p ? (Number(p.xp_awarded) || 0) : 0,
      unique_refs: p && Array.isArray(p.unique_refs) ? p.unique_refs : [],
      day_key: day,
      bonus: !!t.bonus
    };
  });
}

function nextRewardProgress(balance, rewards) {
  var list = (rewards || []).filter(function (r) { return r.enabled !== false; })
    .slice()
    .sort(function (a, b) { return (a.xp_cost || 0) - (b.xp_cost || 0); });
  var next = null;
  for (var i = 0; i < list.length; i++) {
    if (balance < list[i].xp_cost) { next = list[i]; break; }
  }
  if (!next && list.length) next = list[list.length - 1];
  if (!next) return { next: null, have: balance, need: 0, pct: 100 };
  var need = Math.max(0, next.xp_cost - balance);
  var pct = Math.max(0, Math.min(100, Math.round((balance / Math.max(1, next.xp_cost)) * 100)));
  return { next: next, have: balance, need: need, pct: pct };
}

async function applyActivity(user, activity, refId, meta, boards) {
  activity = String(activity || '').toLowerCase().trim();
  refId = String(refId || '').trim().slice(0, 120);
  meta = meta || {};
  if (!ACTIVITY_TO_TASKS[activity]) {
    await logSuspicious(user, 'unknown_activity', { activity: activity, refId: refId });
    return { ok: false, error: 'unknown_activity' };
  }
  if (!refId) return { ok: false, error: 'need_ref_id' };

  if (activity === 'section_explore') {
    refId = String(refId || '').toLowerCase().trim();
    // Normalize aliases so Games / Challenges don't double-count the same UI.
    if (refId === 'challenges') refId = 'games';
    if (refId === 'idcard' || refId === 'id' || refId === 'pea') refId = 'explore';
    if (!SECTION_ALLOW[refId]) {
      return { ok: false, error: 'invalid_section' };
    }
  }
  if (activity === 'profile_visit') {
    var visited = normUser(refId);
    if (!visited || visited === user) return { ok: false, error: 'invalid_profile' };
    refId = visited;
  }

  // Server-side confirmation for high-value activities
  if (activity === 'like' || activity === 'comment' || activity === 'repost' || activity === 'extend') {
    var post = await fetchPost(refId);
    if (!post) {
      await logSuspicious(user, 'missing_post', { activity: activity, refId: refId });
      return { ok: false, error: 'post_not_found' };
    }
    if (activity === 'extend') {
      // Require proof that expiry was updated (client must send confirmed_expires_at from /api/extend).
      var confirmed = Number(meta.confirmed_expires_at || meta.expires_at || 0) || 0;
      var remoteExp = 0;
      try {
        remoteExp = post.expires_at ? new Date(post.expires_at).getTime() : Number(post.expires_at) || 0;
      } catch (e) { remoteExp = 0; }
      if (!confirmed || confirmed < Date.now() - 60000) {
        return { ok: false, error: 'extend_not_confirmed' };
      }
      // Allow small clock skew; require remote expiry roughly matching confirmation when available.
      if (remoteExp && Math.abs(remoteExp - confirmed) > 48 * 60 * 60 * 1000) {
        await logSuspicious(user, 'extend_mismatch', { refId: refId, confirmed: confirmed, remoteExp: remoteExp });
        return { ok: false, error: 'extend_mismatch' };
      }
    }
  }

  if (activity === 'dice_complete' || activity === 'roulette_complete' || activity === 'ttt_complete') {
    // Require server play/session id — never trust raw browser "I finished".
    if (!/^([a-z0-9_\-:.]{6,120})$/i.test(refId)) {
      await logSuspicious(user, 'bad_game_ref', { activity: activity, refId: refId });
      return { ok: false, error: 'invalid_game_ref' };
    }
    if (meta.client_xp != null) {
      await logSuspicious(user, 'client_xp_ignored', { activity: activity, client_xp: meta.client_xp });
    }
  }

  var day = dayKeyBogota();
  var cfg = configFromBoard(boards.configRows);
  var taskIds = ACTIVITY_TO_TASKS[activity] || [];
  var progressMap = progressRows(boards.dailyRows, user, day);
  try {
    progressMap = mergeProgressMaps(progressMap, await loadDailyProgressFromSupabase(user, day));
  } catch (eProgSb) {}
  var awarded = [];
  var updated = [];

  for (var ti = 0; ti < taskIds.length; ti++) {
    var taskId = taskIds[ti];
    var taskDef = null;
    for (var di = 0; di < cfg.tasks.length; di++) {
      if (cfg.tasks[di].id === taskId && cfg.tasks[di].active !== false) { taskDef = cfg.tasks[di]; break; }
    }
    if (!taskDef) continue;

    var cur = progressMap[taskId] || {
      kind: 'daily_progress',
      id: 'dp_' + user + '_' + taskId + '_' + day,
      username: user,
      user: user,
      task_id: taskId,
      day_key: day,
      progress_count: 0,
      unique_refs: [],
      completed: false,
      xp_awarded: 0,
      created_at: Date.now(),
      updated_at: 0
    };
    var refs = Array.isArray(cur.unique_refs) ? cur.unique_refs.map(String) : [];
    // Heal recovered multi-ref progress that never got XP (board= fetch bug).
    async function maybeCompleteAndGrant() {
      if (cur.completed) return false;
      if (refs.length < taskDef.target_count) return false;
      cur.unique_refs = refs.slice(0, taskDef.target_count);
      cur.progress_count = cur.unique_refs.length;
      cur.completed = true;
      cur.completed_at = cur.completed_at || Date.now();
      cur.updated_at = Date.now();
      var eventId = 'daily:' + user + ':' + taskId + ':' + day;
      var grant = await grantXpServer(
        boards.ledgerRows,
        user,
        'daily_' + taskId,
        taskDef.xp_reward,
        eventId,
        { ref_id: refId, task_id: taskId, day_key: day, healed: true }
      );
      if (grant.ok) {
        cur.xp_awarded = taskDef.xp_reward;
        if (!grant.reused) awarded.push({ task_id: taskId, xp: taskDef.xp_reward, event_id: eventId });
      }
      return true;
    }

    if (refs.indexOf(refId) >= 0) {
      var healedDup = await maybeCompleteAndGrant();
      if (healedDup) {
        await saveDailyProgress(user, cur);
        progressMap[taskId] = cur;
        boards.dailyRows.push({ message: JSON.stringify(cur), from_username: user });
      }
      updated.push({
        task_id: taskId,
        progress_count: Math.max(refs.length, Number(cur.progress_count) || 0),
        completed: !!cur.completed,
        duplicate_ref: true,
        healed: !!healedDup,
        xp_awarded: cur.xp_awarded || 0
      });
      continue;
    }
    if (cur.completed) {
      updated.push({ task_id: taskId, progress_count: Number(cur.progress_count) || refs.length, completed: true, already_complete: true });
      continue;
    }

    refs.push(refId);
    if (refs.length > taskDef.target_count) refs = refs.slice(0, taskDef.target_count);
    cur.unique_refs = refs;
    cur.progress_count = refs.length;
    cur.updated_at = Date.now();
    var justCompleted = refs.length >= taskDef.target_count;
    if (justCompleted) {
      await maybeCompleteAndGrant();
    }
    await saveDailyProgress(user, cur);
    progressMap[taskId] = cur;
    boards.dailyRows.push({ message: JSON.stringify(cur), from_username: user });
    updated.push({
      task_id: taskId,
      progress_count: cur.progress_count,
      completed: !!cur.completed,
      xp_awarded: cur.xp_awarded || 0
    });
  }

  var resolvedAct = await resolveUserXp(user, boards.ledgerRows);
  var balance = resolvedAct.balance;
  // Threshold notifications (deduped)
  try {
    var rewards = cfg.rewards || [];
    for (var ri = 0; ri < rewards.length; ri++) {
      var rw = rewards[ri];
      if (rw.enabled === false) continue;
      if (balance >= rw.xp_cost) {
        if (rw.kind === 'verified_badge') {
          var alreadyV = false;
          try { alreadyV = await userHasVerifiedBadge(user); } catch (eV) {}
          if (!alreadyV) {
            await pushUserNotif(user, 'reward_available_verified', 'Reward available · VERIFIED BADGE', 'You reached 200 XP. Redeem once for a verified badge.', { reward_id: 'verified_badge', cta: 'redeem_verified_badge' });
          }
        }
        if (rw.kind === 'pin') {
          await pushUserNotif(user, 'reward_available_pin', 'Reward available · PIN', 'You reached 500 XP. Redeem for PIN.', { reward_id: 'pin', cta: 'redeem_pin' });
        }
        if (rw.kind === 'print_in_public') {
          var elig = await loadUserEligibility(user);
          var missing = missingPrintRequirements(elig, rw.requirements);
          if (!missing.length) {
            await pushUserNotif(user, 'reward_available_print', 'Reward available · PRINT IN PUBLIC', 'You reached 3,000 XP and meet all requirements.', { reward_id: 'print_in_public', cta: 'redeem_print_in_public' });
          } else {
            await pushUserNotif(user, 'reward_available_print_partial', 'Almost ready · PRINT IN PUBLIC', 'You have 3,000 XP. Missing: ' + missing.join('; '), { reward_id: 'print_in_public', cta: null });
          }
        }
      }
    }
  } catch (eN) {}

  return {
    ok: true,
    day_key: day,
    activity: activity,
    ref_id: refId,
    updated: updated,
    awarded: awarded,
    balance: balance,
    tasks: buildTaskSnapshot(cfg, progressMap, day),
    resets_in_ms: msUntilNextBogotaMidnight()
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  var query = req.query || {};
  var body = {};
  if (req.method === 'POST') {
    try { body = await readBody(req); } catch (e) {
      return json(res, 400, { ok: false, error: 'invalid_json' });
    }
  }

  var action = String(body.action || query.action || (req.method === 'GET' ? 'status' : '')).toLowerCase();
  var user = normUser(body.user || body.username || query.user || query.username || '');

  try {
    // Public provenance for Spotlight labels. Only post id + pin window.
    if (action === 'pin_sources' || action === 'xp_pin_sources') {
      var srcRows = await fetchBoard(BOARD_REQS);
      var approved = rewardRequests(srcRows, { status: 'approved' });
      var pins = [];
      var seenPin = {};
      approved.forEach(function (reqRow) {
        if (String(reqRow.reward_kind || '') !== 'pin') return;
        var pid = String(reqRow.post_id || '');
        if (!pid || seenPin[pid]) return;
        var until = Number((reqRow.fulfillment && reqRow.fulfillment.until) || 0) || 0;
        if (until && until < Date.now()) return;
        seenPin[pid] = 1;
        pins.push({ post_id: pid, until: until, source: 'xp_pin', badge: 'xp_pin', label: 'Canjeada' });
      });
      return json(res, 200, { ok: true, pins: pins });
    }

    // —— Status / history (user) ——
    if (action === 'status' || action === 'sync' || action === 'dashboard' || action === 'ping_login') {
      var regSt = await requireRegisteredXpUser(req, body, { action: action });
      if (!regSt.ok) return json(res, regSt.status || 403, { ok: false, error: regSt.error, message: regSt.message });
      user = regSt.user;
      var day = dayKeyBogota();
      // Count today's login once (America/Bogota) — drives streak + Print 20-day gate.
      var loginTick = await recordLoginDay(user);
      var configRows = await fetchBoard(BOARD_CONFIG);
      var cfg = configFromBoard(configRows);
      var ledgerRows = await fetchLedgerRows(user);
      var resolved = await resolveUserXp(user, ledgerRows);
      var boot = resolved.boot;
      var events = resolved.events || [];
      var balance = resolved.balance;
      var dailyRows = await fetchDailyRows(user);
      var progressMap = progressRows(dailyRows, user, day);
      try {
        progressMap = mergeProgressMaps(progressMap, await loadDailyProgressFromSupabase(user, day));
      } catch (eStProg) {}
      var tasks = buildTaskSnapshot(cfg, progressMap, day);
      var completedCount = tasks.filter(function (t) { return t.completed; }).length;
      var rewards = cfg.rewards.filter(function (r) { return r.enabled !== false; });
      var elig = await loadUserEligibility(user, loginTick);
      var verifiedRows = await fetchBoard(BOARD_VERIFIED);
      var hasVerified = await userHasVerifiedBadge(user, ledgerRows, verifiedRows);
      var claimInfo = dailyClaimStatusFromEvents(events);
      var rewardCards = [];
      for (var i = 0; i < rewards.length; i++) {
        var r = rewards[i];
        var missing = r.kind === 'print_in_public' ? missingPrintRequirements(elig, r.requirements) : [];
        if (r.kind === 'verified_badge' && hasVerified) missing = ['Verified badge already unlocked'];
        var canAfford = balance >= r.xp_cost;
        var loginNeed = PRINT_MIN_LOGIN_DAYS;
        if (r.kind === 'print_in_public' && r.requirements) {
          if (r.requirements.min_streak_days != null) loginNeed = Number(r.requirements.min_streak_days) || PRINT_MIN_LOGIN_DAYS;
          else if (r.requirements.min_login_days != null) loginNeed = Number(r.requirements.min_login_days) || PRINT_MIN_LOGIN_DAYS;
          else if (r.requirements.min_active_days != null) loginNeed = Number(r.requirements.min_active_days) || PRINT_MIN_LOGIN_DAYS;
        }
        var haveStreakDays = Math.max(0, Number(elig.login_days) || 0);
        rewardCards.push({
          id: r.id,
          name: r.name,
          description: r.description,
          xp_cost: r.xp_cost,
          kind: r.kind,
          user_xp: balance,
          missing_xp: Math.max(0, r.xp_cost - balance),
          progress_pct: Math.max(0, Math.min(100, Math.round((balance / Math.max(1, r.xp_cost)) * 100))),
          requirements_missing: missing,
          can_redeem: canAfford && missing.length === 0,
          owned: r.kind === 'verified_badge' ? hasVerified : false,
          label: r.xp_cost.toLocaleString() + ' XP — ' + r.name,
          login_days: elig.login_days,
          total_login_days: elig.total_login_days,
          login_progress: r.kind === 'print_in_public'
            ? (Math.min(haveStreakDays, loginNeed) + '/' + loginNeed)
            : null
        });
      }
      var reqRows = await fetchBoard(BOARD_REQS);
      var myReqs = rewardRequests(reqRows, { user: user, status: 'all' }).slice(0, 20);
      var notifRows = await fetchBoard(BOARD_NOTIFS);
      var notifs = notifsForUser(notifRows, user);
      var prog = nextRewardProgress(balance, rewards);
      var histOut = events.slice().reverse().slice(0, 50);
      return json(res, 200, {
        ok: true,
        username: user,
        username_canon: boot && boot.username_canon ? boot.username_canon : user,
        xp: balance,
        profile_xp: boot ? boot.profile_xp : null,
        ledger_xp_before_bootstrap: boot ? boot.ledger_xp : null,
        xp_bootstrapped: !!(boot && boot.bootstrapped),
        day_key: day,
        timezone: TZ,
        resets_in_ms: msUntilNextBogotaMidnight(),
        login: {
          login_days: Number(loginTick.login_days) || 0,
          total_login_days: Number(loginTick.total_login_days) || 0,
          best_login_days: Number(loginTick.best_login_days) || 0,
          last_login_date: loginTick.last_login_date || '',
          days: Array.isArray(loginTick.days) ? loginTick.days : [],
          incremented: !!loginTick.incremented,
          already_counted: !!loginTick.already_counted,
          day_key: day,
          print_progress: elig.print_login_progress
        },
        daily_claim: {
          amount: cfg.daily_claim_xp,
          can_claim: claimInfo.can_claim,
          claimed_at: claimInfo.claimed_at,
          next_claim_at: claimInfo.next_claim_at,
          next_claim_in_ms: claimInfo.next_claim_in_ms,
          cooldown_ms: claimInfo.next_claim_in_ms || msUntilNextBogotaMidnight(),
          day_key: claimInfo.day_key || day,
          reset: 'bogota_midnight'
        },
        verified_badge: hasVerified,
        tasks_completed: completedCount,
        tasks_total: tasks.length,
        tasks: tasks,
        rewards: rewardCards,
        next_reward: prog.next ? { id: prog.next.id, name: prog.next.name, xp_cost: prog.next.xp_cost, need: prog.need, pct: prog.pct } : null,
        requests: myReqs,
        notifications: notifs,
        eligibility: elig,
        history: histOut
      });
    }

    if (action === 'history' || action === 'xp_history') {
      var regH = await requireRegisteredXpUser(req, body, { action: action });
      if (!regH.ok) return json(res, regH.status || 403, { ok: false, error: regH.error, message: regH.message });
      user = regH.user;
      var ledH = await fetchLedgerRows(user);
      var resolvedH = await resolveUserXp(user, ledH);
      var hist = (resolvedH.events || []).slice().reverse().slice(0, 100);
      return json(res, 200, { ok: true, xp: resolvedH.balance, history: hist });
    }

    // —— Daily XP claim (server-authoritative, once every 24h, anti-duplicate) ——
    if (action === 'claim_daily' || action === 'daily_claim' || action === 'claim_daily_xp') {
      var regC = await requireRegisteredXpUser(req, body, { action: 'claim_daily', requireAuth: true });
      if (!regC.ok) return json(res, regC.status || 403, { ok: false, error: regC.error, message: regC.message });
      user = regC.user;
      if (body.xp != null || body.amount != null || body.client_xp != null) {
        await logSuspicious(user, 'client_xp_sent_daily_claim', { body_xp: body.xp, amount: body.amount });
      }
      var lockC = 'claim_daily|' + user;
      if (!withLock(lockC, 12000)) return json(res, 409, { ok: false, error: 'in_progress', message: 'Claim already in progress' });
      try {
        var cfgC = configFromBoard(await fetchBoard(BOARD_CONFIG));
        var amountC = Math.max(0, Number(cfgC.daily_claim_xp) || 0);
        if (!amountC) return json(res, 400, { ok: false, error: 'daily_claim_disabled' });
        var ledC = await fetchLedgerRows(user);
        var resolvedC = await resolveUserXp(user, ledC);
        var sbClaimRows = await loadLedgerFromSupabase(user, 50);
        // Seed CF-shaped rows so grantXpServer idempotency sees Supabase history too.
        (sbClaimRows || []).forEach(function (ev) {
          if (!ev || !ev.event_id) return;
          if (findLedgerEvent(ledC, ev.event_id)) return;
          ledC.push({ message: JSON.stringify(ev), from_username: user, to_username: userXpBoard(user) });
        });
        var eventsC = mergeLedgerEvents(ledgerEvents(ledC, user), sbClaimRows);
        var claimDay = dayKeyBogota();
        var claimSt = dailyClaimStatusFromEvents(eventsC);
        if (!claimSt.can_claim) {
          return json(res, 409, {
            ok: false,
            error: 'already_claimed',
            message: 'Daily XP already claimed today. Resets at midnight America/Bogota.',
            daily_claim: {
              amount: amountC,
              can_claim: false,
              claimed_at: claimSt.claimed_at,
              next_claim_at: claimSt.next_claim_at,
              next_claim_in_ms: claimSt.next_claim_in_ms,
              cooldown_ms: claimSt.next_claim_in_ms,
              day_key: claimDay,
              reset: 'bogota_midnight'
            },
            xp: resolvedC.balance
          });
        }
        try { await recordLoginDay(user); } catch (eLoginC) {}
        var eventIdC = dailyClaimEventId(user, claimDay);
        var grantC = await grantXpServer(ledC, user, 'daily_claim', amountC, eventIdC, {
          ref_id: 'daily_claim',
          day_key: claimDay,
          window: 'bogota_calendar_day',
          reset: 'bogota_midnight'
        });
        if (!grantC.ok) return json(res, 400, grantC);
        var balAfter = Math.max(Number(grantC.balance) || 0, Number(resolvedC.balance) || 0) + (grantC.reused ? 0 : 0);
        try {
          var resolvedAfter = await resolveUserXp(user, ledC);
          if (resolvedAfter && resolvedAfter.balance != null) balAfter = resolvedAfter.balance;
        } catch (eBalC) {
          balAfter = Math.max(Number(grantC.balance) || 0, (Number(resolvedC.balance) || 0) + (grantC.reused ? 0 : amountC));
        }
        var claimedAt = (grantC.event && grantC.event.at) || Date.now();
        var remC = msUntilNextBogotaMidnight();
        return json(res, 200, {
          ok: true,
          reused: !!grantC.reused,
          xp: balAfter,
          granted: grantC.reused ? 0 : amountC,
          event: grantC.event,
          daily_claim: {
            amount: amountC,
            can_claim: false,
            claimed_at: claimedAt,
            next_claim_at: Date.now() + remC,
            next_claim_in_ms: remC,
            cooldown_ms: remC,
            day_key: claimDay,
            reset: 'bogota_midnight'
          },
          message: grantC.reused ? 'Already claimed today' : ('+' + amountC + ' XP claimed')
        });
      } finally {
        unlock(lockC);
      }
    }

    // —— Activity report (daily tasks) ——
    if (action === 'report_activity' || action === 'activity') {
      var regA = await requireRegisteredXpUser(req, body, { action: action });
      if (!regA.ok) return json(res, regA.status || 403, { ok: false, error: regA.error, message: regA.message });
      user = regA.user;
      // Ignore any client-provided XP.
      if (body.xp != null || body.amount != null || body.client_xp != null) {
        await logSuspicious(user, 'client_xp_sent', { body_xp: body.xp, amount: body.amount, client_xp: body.client_xp });
      }
      var activity = String(body.activity || body.type || '').toLowerCase();
      var refId = String(body.ref_id || body.refId || body.post_id || body.postId || body.section || body.profile || '').trim();
      var lockKey = 'act|' + user + '|' + activity + '|' + refId;
      if (!withLock(lockKey, 6000)) return json(res, 409, { ok: false, error: 'in_progress' });
      try {
        var boards = {
          configRows: await fetchBoard(BOARD_CONFIG),
          dailyRows: await fetchDailyRows(user),
          ledgerRows: await fetchLedgerRows(user)
        };
        var result = await applyActivity(user, activity, refId, body.meta || body, boards);
        return json(res, result.ok ? 200 : 400, result);
      } finally {
        unlock(lockKey);
      }
    }

    // —— Explicit server grant for legacy/game XP sync (amount from SERVER map only) ——
    if (action === 'sync_grant') {
      var regG = await requireRegisteredXpUser(req, body, { action: action });
      if (!regG.ok) return json(res, regG.status || 403, { ok: false, error: regG.error, message: regG.message });
      user = regG.user;
      var grantAction = String(body.grant_action || body.xp_action || '').slice(0, 80);
      var grantRef = String(body.ref_id || body.refId || '').slice(0, 120);
      // Server decides XP — never trust body.xp. Small allowlist for non-daily grants.
      var SERVER_GRANT_MAP = {
        game_ttt_win: 25,
        game_ttt_draw: 10,
        game_play: 5,
        daily_login: 10,
        extend_legacy: 3
      };
      if (!SERVER_GRANT_MAP[grantAction]) {
        await logSuspicious(user, 'blocked_sync_grant', { grantAction: grantAction });
        return json(res, 400, { ok: false, error: 'grant_not_allowed' });
      }
      var gAmount = SERVER_GRANT_MAP[grantAction];
      var gEvent = String(body.event_id || ('sync:' + user + ':' + grantAction + ':' + grantRef + ':' + dayKeyBogota())).slice(0, 160);
      var lockG = 'grant|' + user + '|' + gEvent;
      if (!withLock(lockG, 8000)) return json(res, 409, { ok: false, error: 'in_progress' });
      try {
        var ledRows = await fetchLedgerRows(user);
        await resolveUserXp(user, ledRows);
        var g = await grantXpServer(ledRows, user, grantAction, gAmount, gEvent, { ref_id: grantRef });
        if (g && g.ok) {
          try {
            var resolvedG = await resolveUserXp(user, ledRows);
            if (resolvedG && resolvedG.balance != null) g.balance = resolvedG.balance;
          } catch (eGBal) {}
        }
        return json(res, g.ok ? 200 : 400, g);
      } finally {
        unlock(lockG);
      }
    }

    // —— Redeem reward ——
    if (action === 'redeem' || action === 'redeem_reward') {
      var regR = await requireRegisteredXpUser(req, body, { action: 'redeem', requireAuth: true });
      if (!regR.ok) return json(res, regR.status || 403, { ok: false, error: regR.error, message: regR.message });
      user = regR.user;
      var rewardId = String(body.reward_id || body.rewardId || '').toLowerCase().trim();
      var postId = normPost(body.post_id || body.postId);
      if (!rewardId) return json(res, 400, { ok: false, error: 'need_reward_id' });
      var lockR = 'redeem|' + user + '|' + rewardId;
      if (!withLock(lockR, 12000)) return json(res, 409, { ok: false, error: 'in_progress' });
      try {
        var cfgR = configFromBoard(await fetchBoard(BOARD_CONFIG));
        var reward = null;
        for (var ri = 0; ri < cfgR.rewards.length; ri++) {
          if (cfgR.rewards[ri].id === rewardId || cfgR.rewards[ri].kind === rewardId) {
            reward = cfgR.rewards[ri];
            break;
          }
        }
        if (!reward || reward.enabled === false) return json(res, 404, { ok: false, error: 'reward_not_found' });

        var needsPost = reward.kind !== 'verified_badge';
        if (needsPost && !postId) return json(res, 400, { ok: false, error: 'need_post_id' });

        var post = null;
        if (needsPost) {
          post = await fetchPost(postId);
          if (!post) return json(res, 404, { ok: false, error: 'post_not_found' });
          var owner = normUser(post.username || post.user || '');
          if (owner && owner !== user) {
            await logSuspicious(user, 'redeem_not_owner', { postId: postId, owner: owner });
            return json(res, 403, { ok: false, error: 'not_post_owner' });
          }
        }

        var elig = await loadUserEligibility(user);
        if (reward.kind === 'print_in_public') {
          var missing = missingPrintRequirements(elig, reward.requirements);
          if (missing.length) {
            return json(res, 400, { ok: false, error: 'requirements_not_met', missing: missing, eligibility: elig });
          }
        }

        var led = await fetchLedgerRows(user);
        var verifiedRowsR = await fetchBoard(BOARD_VERIFIED);
        if (reward.kind === 'verified_badge') {
          var alreadyBadge = await userHasVerifiedBadge(user, led, verifiedRowsR);
          if (alreadyBadge) {
            return json(res, 409, {
              ok: false,
              error: 'already_owned',
              message: 'Verified badge already unlocked — cannot redeem again'
            });
          }
        }

        var reqBoard = await fetchBoard(BOARD_REQS);
        var existingPending = rewardRequests(reqBoard, { user: user, status: 'pending' }).filter(function (q) {
          return String(q.reward_id) === reward.id || String(q.reward_kind) === reward.kind;
        });
        if (existingPending.length) {
          return json(res, 409, { ok: false, error: 'already_pending', request: existingPending[0] });
        }
        if (reward.kind === 'verified_badge') {
          var existingApproved = rewardRequests(reqBoard, { user: user, status: 'all' }).filter(function (q) {
            return (String(q.reward_id) === reward.id || String(q.reward_kind) === reward.kind) &&
              (q.status === 'approved' || q.status === 'pending');
          });
          if (existingApproved.length) {
            return json(res, 409, { ok: false, error: 'already_owned', request: existingApproved[0] });
          }
        }

        var resolvedR = await resolveUserXp(user, led);
        var bootR = resolvedR.boot;
        var bal = resolvedR.balance;
        if (bal < reward.xp_cost) {
          return json(res, 400, {
            ok: false,
            error: 'insufficient_xp',
            xp: bal,
            need: reward.xp_cost,
            missing_xp: reward.xp_cost - bal
          });
        }

        // Safe simulation — validates ownership / XP / requirements without debit or request write.
        var dryRun = !!(body.dry_run || body.simulate || body.dryRun || query.dry_run);
        if (dryRun) {
          return json(res, 200, {
            ok: true,
            dry_run: true,
            would_spend: reward.xp_cost,
            xp_before: bal,
            xp_after: Math.max(0, bal - reward.xp_cost),
            missing_xp: 0,
            reward_id: reward.id,
            reward_kind: reward.kind,
            reward_name: reward.name,
            post_id: postId || null,
            status: 'SIMULATED',
            message: 'Dry run only — XP not deducted, no admin request created'
          });
        }

        // Stable debit id for one-time badge prevents double spend across instances.
        var requestId = reward.kind === 'verified_badge'
          ? ('rr_' + user.slice(0, 16) + '_verified_badge_once')
          : ('rr_' + user.slice(0, 12) + '_' + reward.id + '_' + Date.now().toString(36));
        var debitEventId = reward.kind === 'verified_badge'
          ? ('redeem_debit:verified_badge:' + user)
          : ('redeem_debit:' + requestId);
        var debit = await debitXpServer(led, user, 'redeem_' + reward.kind, reward.xp_cost, debitEventId, {
          ref_id: postId || reward.id,
          request_id: requestId,
          reward_id: reward.id
        });
        if (!debit.ok) return json(res, 400, debit);
        if (debit.reused && reward.kind === 'verified_badge') {
          await activateVerifiedBadge(user, { request_id: requestId, source: 'xp_reward_reused' });
          return json(res, 200, {
            ok: true,
            reused: true,
            xp: debit.balance,
            status: 'APPROVED',
            verified_badge: true,
            message: 'Verified badge already redeemed'
          });
        }

        // Auto-fulfill: verified badge + PIN activate immediately. PRINT stays admin-reviewed
        // (public diffusion requires express authorization / removal path).
        var autoFulfill = reward.kind === 'verified_badge' || reward.kind === 'pin';
        var fulfill = null;
        var statusOut = 'pending';
        if (autoFulfill) {
          if (reward.kind === 'verified_badge') {
            fulfill = await activateVerifiedBadge(user, { request_id: requestId, source: 'xp_reward' });
          } else if (reward.kind === 'pin') {
            fulfill = await activatePin(user, postId, 'xp_pin');
          }
          if (!fulfill || !fulfill.ok) {
            // Refund XP once if fulfillment failed after debit.
            var refundFailId = 'redeem_refund_fail:' + requestId;
            await grantXpServer(led, user, 'redeem_refund_' + reward.kind, reward.xp_cost, refundFailId, {
              ref_id: postId || reward.id,
              request_id: requestId,
              reason: 'fulfillment_failed'
            });
            return json(res, 500, { ok: false, error: 'fulfillment_failed', detail: fulfill });
          }
          statusOut = 'approved';
        }

        var reqPayload = {
          kind: 'reward_request',
          id: requestId,
          username: user,
          user: user,
          user_id: String(regR.user_id || body.user_id || body.userId || '').slice(0, 80) || null,
          reward_id: reward.id,
          reward_kind: reward.kind,
          reward_name: reward.name,
          post_id: postId || null,
          xp_before: debit.xp_before,
          xp_spent: reward.xp_cost,
          xp_after: debit.balance,
          account_age_days: elig.account_age_days,
          active_days: elig.active_days,
          extensions_count: elig.extensions_count,
          status: statusOut,
          ledger_debit_event_id: debitEventId,
          fulfillment: fulfill,
          reviewed_by: autoFulfill ? 'system_auto' : null,
          reviewed_at: autoFulfill ? Date.now() : null,
          created_at: Date.now(),
          updated_at: Date.now(),
          at: Date.now()
        };
        await postBoard(BOARD_REQS, user, autoFulfill ? 'reward_approved' : 'reward_request', requestId, reqPayload);
        await postBoard('admin', user, 'xp_reward_request', requestId, {
          message: (autoFulfill ? 'REWARD AUTO · ' : 'REWARD REQUEST · ') + reward.name + ' · @' + user +
            (postId ? (' · post #' + postId) : '') + ' · -' + reward.xp_cost + ' XP',
          username: user,
          reward_id: reward.id,
          reward_kind: reward.kind,
          post_id: postId || null,
          request_id: requestId,
          xp_spent: reward.xp_cost,
          status: statusOut,
          at: Date.now()
        });
        if (autoFulfill) {
          await pushUserNotif(user, 'reward_approved', 'Reward unlocked · ' + reward.name,
            reward.kind === 'verified_badge'
              ? 'Your verified badge is now active on your profile.'
              : ('Your post was pinned for ' + PIN_HOURS + 'h.'),
            { reward_id: reward.id, request_id: requestId, status: 'APPROVED' });
        } else {
          await pushUserNotif(user, 'reward_pending', 'Request PENDING · ' + reward.name, 'Your ' + reward.name + ' request is pending admin review.', {
            reward_id: reward.id,
            request_id: requestId,
            status: 'PENDING'
          });
        }

        return json(res, 200, {
          ok: true,
          request: reqPayload,
          xp: debit.balance,
          status: statusOut.toUpperCase(),
          verified_badge: reward.kind === 'verified_badge' ? true : undefined,
          fulfillment: fulfill
        });
      } finally {
        unlock(lockR);
      }
    }

    // —— Admin: list / approve / reject ——
    if (action === 'admin_list_requests' || action === 'list_reward_requests') {
      var token = bearerToken(req) || String(body.admin_token || '');
      if (!(await verifyAdminToken(token))) return json(res, 403, { ok: false, error: 'admin_required' });
      var st = String(body.status || query.status || 'pending').toLowerCase();
      var list = rewardRequests(await fetchBoard(BOARD_REQS), { status: st === 'all' ? 'all' : st });
      return json(res, 200, { ok: true, requests: list });
    }

    if (action === 'admin_approve' || action === 'approve_reward') {
      var tokenA = bearerToken(req) || String(body.admin_token || '');
      if (!(await verifyAdminToken(tokenA))) return json(res, 403, { ok: false, error: 'admin_required' });
      var reqIdA = String(body.request_id || body.id || '').trim();
      if (!reqIdA) return json(res, 400, { ok: false, error: 'need_request_id' });
      var lockA = 'approve|' + reqIdA;
      if (!withLock(lockA, 15000)) return json(res, 409, { ok: false, error: 'in_progress' });
      try {
        var allReq = rewardRequests(await fetchBoard(BOARD_REQS), { status: 'all' });
        var target = null;
        for (var ai = 0; ai < allReq.length; ai++) if (allReq[ai].id === reqIdA) { target = allReq[ai]; break; }
        if (!target) return json(res, 404, { ok: false, error: 'request_not_found' });
        if (target.status === 'approved') {
          return json(res, 200, { ok: true, reused: true, request: target, message: 'Already approved — reward not re-delivered' });
        }
        if (target.status === 'rejected') {
          return json(res, 400, { ok: false, error: 'already_rejected' });
        }

        var fulfill = null;
        if (target.reward_kind === 'pin') {
          fulfill = await activatePin(normUser(target.username), target.post_id, 'xp_pin');
        } else if (target.reward_kind === 'print_in_public') {
          fulfill = await activatePrintInPublic(normUser(target.username), target.post_id);
        } else if (target.reward_kind === 'verified_badge') {
          fulfill = await activateVerifiedBadge(normUser(target.username), { request_id: target.id, source: 'admin_approve' });
        } else {
          return json(res, 400, { ok: false, error: 'unknown_reward_kind' });
        }
        if (!fulfill || !fulfill.ok) {
          return json(res, 500, { ok: false, error: 'fulfillment_failed', detail: fulfill });
        }

        target.status = 'approved';
        target.reviewed_at = Date.now();
        target.updated_at = Date.now();
        target.reviewed_by = 'admin';
        target.fulfillment = fulfill;
        await postBoard(BOARD_REQS, target.username, 'reward_approved', target.id, target);
        await pushUserNotif(normUser(target.username), 'reward_approved', 'Request APPROVED · ' + (target.reward_name || target.reward_kind), 'Your ' + (target.reward_name || '') + ' request was approved.', {
          reward_id: target.reward_id,
          request_id: target.id,
          status: 'APPROVED'
        });
        return json(res, 200, { ok: true, request: target, fulfillment: fulfill });
      } finally {
        unlock(lockA);
      }
    }

    if (action === 'admin_reject' || action === 'reject_reward') {
      var tokenB = bearerToken(req) || String(body.admin_token || '');
      if (!(await verifyAdminToken(tokenB))) return json(res, 403, { ok: false, error: 'admin_required' });
      var reqIdB = String(body.request_id || body.id || '').trim();
      var reason = String(body.reason || body.reject_reason || 'Rejected by admin').slice(0, 500);
      if (!reqIdB) return json(res, 400, { ok: false, error: 'need_request_id' });
      var lockB = 'reject|' + reqIdB;
      if (!withLock(lockB, 15000)) return json(res, 409, { ok: false, error: 'in_progress' });
      try {
        var allReqB = rewardRequests(await fetchBoard(BOARD_REQS), { status: 'all' });
        var targetB = null;
        for (var bi = 0; bi < allReqB.length; bi++) if (allReqB[bi].id === reqIdB) { targetB = allReqB[bi]; break; }
        if (!targetB) return json(res, 404, { ok: false, error: 'request_not_found' });
        if (targetB.status === 'rejected') {
          return json(res, 200, { ok: true, reused: true, request: targetB, message: 'Already rejected — XP not re-refunded' });
        }
        if (targetB.status === 'approved') {
          return json(res, 400, { ok: false, error: 'already_approved' });
        }

        var refundEventId = 'redeem_refund:' + targetB.id;
        var ledB = await fetchLedgerRows(normUser(targetB.username));
        try { await resolveUserXp(normUser(targetB.username), ledB); } catch (eRefBal) {}
        var refund = await grantXpServer(
          ledB,
          normUser(targetB.username),
          'redeem_refund_' + targetB.reward_kind,
          Number(targetB.xp_spent) || 0,
          refundEventId,
          { ref_id: targetB.post_id, request_id: targetB.id, reason: reason }
        );
        targetB.status = 'rejected';
        targetB.reject_reason = reason;
        targetB.ledger_refund_event_id = refundEventId;
        targetB.reviewed_at = Date.now();
        targetB.updated_at = Date.now();
        targetB.reviewed_by = 'admin';
        await postBoard(BOARD_REQS, targetB.username, 'reward_rejected', targetB.id, targetB);
        await pushUserNotif(normUser(targetB.username), 'reward_rejected', 'Request REJECTED · ' + (targetB.reward_name || targetB.reward_kind), reason || 'Your request was rejected. XP refunded.', {
          reward_id: targetB.reward_id,
          request_id: targetB.id,
          status: 'REJECTED'
        });
        return json(res, 200, { ok: true, request: targetB, refund: refund });
      } finally {
        unlock(lockB);
      }
    }

    if (action === 'admin_set_config') {
      var tokenC = bearerToken(req) || String(body.admin_token || '');
      if (!(await verifyAdminToken(tokenC))) return json(res, 403, { ok: false, error: 'admin_required' });
      var payload = {
        kind: 'xp_config',
        tasks: body.tasks || {},
        rewards: body.rewards || {},
        at: Date.now(),
        updated_by: 'admin'
      };
      if (body.daily_claim_xp != null) {
        payload.daily_claim_xp = Math.max(0, Math.min(10000, Number(body.daily_claim_xp) || 0));
      }
      await postBoard(BOARD_CONFIG, 'admin', 'xp_config', 'config_' + Date.now().toString(36), payload);
      return json(res, 200, { ok: true, config: configFromBoard([].concat(await fetchBoard(BOARD_CONFIG), [{ message: JSON.stringify(payload) }])) });
    }

    if (action === 'admin_get_config') {
      var tokenCfg = bearerToken(req) || String(body.admin_token || '');
      if (!(await verifyAdminToken(tokenCfg))) return json(res, 403, { ok: false, error: 'admin_required' });
      return json(res, 200, { ok: true, config: configFromBoard(await fetchBoard(BOARD_CONFIG)) });
    }

    if (action === 'admin_list_ledger' || action === 'admin_transactions' || action === 'admin_xp_history') {
      var tokenL = bearerToken(req) || String(body.admin_token || '');
      if (!(await verifyAdminToken(tokenL))) return json(res, 403, { ok: false, error: 'admin_required' });
      var filterUser = normUser(body.user || body.username || query.user || '');
      var ledAll = filterUser ? await fetchLedgerRows(filterUser) : await fetchBoard(BOARD_LEDGER);
      var eventsAll = ledgerEvents(ledAll, filterUser || null).slice().reverse();
      var limitL = Math.max(1, Math.min(200, Number(body.limit || query.limit || 100) || 100));
      // Duplicate event_id scan for admin diagnostics
      var seenIds = {};
      var duplicates = [];
      eventsAll.forEach(function (e) {
        var id = String(e.event_id || e.id || '');
        if (!id) return;
        if (seenIds[id]) duplicates.push(e);
        else seenIds[id] = 1;
      });
      var susRows = await fetchBoard(BOARD_SUSPICIOUS);
      var suspicious = (susRows || []).map(function (n) {
        return parseMsg(n && n.message) || { raw: n && n.message };
      }).filter(function (m) {
        if (!filterUser) return !!m;
        return normUser(m.username || m.user) === filterUser;
      }).slice(0, 50);
      return json(res, 200, {
        ok: true,
        username: filterUser || null,
        xp: filterUser ? (await resolveUserXp(filterUser, ledAll)).balance : null,
        history: eventsAll.slice(0, limitL),
        duplicates: duplicates.slice(0, 50),
        suspicious: suspicious,
        total_events: eventsAll.length
      });
    }

    if (action === 'mark_notif_seen') {
      if (!user) return json(res, 401, { ok: false, error: 'need_user' });
      var nid = String(body.notif_id || body.id || '').trim();
      if (!nid) return json(res, 400, { ok: false, error: 'need_notif_id' });
      var nlist = notifsForUser(await fetchBoard(BOARD_NOTIFS), user);
      var found = null;
      for (var ni = 0; ni < nlist.length; ni++) if (nlist[ni].id === nid) { found = nlist[ni]; break; }
      if (!found) return json(res, 404, { ok: false, error: 'notif_not_found' });
      found.seen = true;
      found.updated_at = Date.now();
      await postBoard(BOARD_NOTIFS, user, 'xp_notif_seen', nid, found);
      return json(res, 200, { ok: true, notification: found });
    }

    // Catalog defaults (no auth)
    if (action === 'catalog' || action === 'defs') {
      var cfg0 = configFromBoard(await fetchBoard(BOARD_CONFIG));
      return json(res, 200, {
        ok: true,
        daily_claim_xp: cfg0.daily_claim_xp,
        daily_claim_cooldown_ms: DAILY_CLAIM_MS,
        tasks: cfg0.tasks,
        rewards: cfg0.rewards.map(function (r) {
          return {
            id: r.id,
            name: r.name,
            description: r.description,
            xp_cost: r.xp_cost,
            kind: r.kind,
            label: r.xp_cost.toLocaleString() + ' XP — ' + r.name
          };
        }),
        day_key: dayKeyBogota(),
        resets_in_ms: msUntilNextBogotaMidnight()
      });
    }

    return json(res, 400, { ok: false, error: 'unknown_action', action: action });
  } catch (e) {
    return json(res, 500, { ok: false, error: 'server_error', message: String((e && e.message) || e) });
  }
};
module.exports.streakFromDayKeys = streakFromDayKeys;
module.exports.prevDayKeyBogota = prevDayKeyBogota;
module.exports.wipedXpRestoreAmount = wipedXpRestoreAmount;
module.exports.userXpBoard = userXpBoard;
module.exports.pickProfileXpRow = pickProfileXpRow;
module.exports.profileTopUpAllowed = profileTopUpAllowed;
module.exports.phantomXpRepairPlan = phantomXpRepairPlan;
module.exports.ledgerHasRedeem = ledgerHasRedeem;
