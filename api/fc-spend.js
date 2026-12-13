// Atomic FC spend with idempotency.
// Frontend must call this for delete / roulette / dice / custom games.
// Never trust browser-only balance mutations for these actions.
// Database (coin_wallets / CF ledger) is the source of truth — never invent balance 0
// from empty/failed lookups, and never lowercase CF wallet keys (MasterSan ≠ mastersan).

const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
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
  '';

var FC_COSTS = {
  delete: Number(process.env.FC_COST_DELETE || 10),
  roulette: Number(process.env.FC_COST_ROULETTE || 10),
  roulette_spin: Number(process.env.FC_COST_ROULETTE || 10),
  roulette_pack: Number(process.env.FC_COST_ROULETTE_PACK || 10),
  dice: Number(process.env.FC_COST_DICE || 10),
  dice_roll: Number(process.env.FC_COST_DICE || 10),
  dice_pack: Number(process.env.FC_COST_DICE_PACK || 10),
  tic_tac_toe_pack: Number(process.env.FC_COST_TTT_PACK || 10),
  triki_pack: Number(process.env.FC_COST_TTT_PACK || 10),
  custom_roulette: Number(process.env.FC_COST_CUSTOM_ROULETTE || 250),
  custom_dice: Number(process.env.FC_COST_CUSTOM_ROULETTE || 250),
  pin: Number(process.env.FC_COST_PIN || 10),
  pin7: Number(process.env.FC_COST_PIN || 10),
  pin30: Number(process.env.FC_COST_PIN || 10),
  print: 350,
  vanish: 200,
  page: 1000
};

var ACTION_ALIASES = {
  roulette_spin: 'roulette',
  buy_roulette_pack: 'roulette_pack',
  roulette_spins_pack: 'roulette_pack',
  dice_roll: 'dice',
  buy_dice_pack: 'dice_pack',
  buy_ttt_pack: 'tic_tac_toe_pack',
  buy_triki_pack: 'triki_pack',
  remove: 'delete',
  custom_wheel: 'custom_roulette',
  custom_die: 'custom_dice'
};

// In-process idempotency + double-click lock (best-effort on serverless).
var recentSpends = new Map();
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

/** Preserve CF wallet casing — do NOT lowercase. */
function walletUser(u) {
  return String(u || '')
    .replace(/^@+/, '')
    .trim()
    .slice(0, 40);
}

function normAction(a) {
  a = String(a || '')
    .trim()
    .toLowerCase();
  if (ACTION_ALIASES[a]) a = ACTION_ALIASES[a];
  return a;
}

function costFor(action) {
  return Number(FC_COSTS[action] || 0) || 0;
}

function idemKey(user, action, ref) {
  return user + '|' + action + '|' + String(ref || '');
}

function userLockKey(user) {
  return 'user:' + String(user || '').toLowerCase();
}

function walletUserCandidates(raw, extra) {
  var primary = walletUser(raw);
  var out = [];
  function push(v) {
    v = walletUser(v);
    if (!v) return;
    if (out.indexOf(v) < 0) out.push(v);
  }
  push(primary);
  if (primary) push(primary.toLowerCase());
  var list = Array.isArray(extra) ? extra : extra ? [extra] : [];
  for (var i = 0; i < list.length; i++) push(list[i]);
  return out;
}

async function cfFetch(path, opts) {
  var r = await fetch(CF_API + path, Object.assign({ cache: 'no-store' }, opts || {}));
  var j = await r.json().catch(function () {
    return null;
  });
  return { ok: r.ok, status: r.status, json: j && typeof j === 'object' ? j : {} };
}

async function sbRest(path, opts) {
  if (!SB_URL || !SB_KEY) return { ok: false, status: 0, data: null };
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
    data = null;
  }
  return { ok: r.ok, status: r.status, data: data };
}

/** null = probe failed/empty — never invent 0 from transport errors. */
async function cfWalletBalance(user) {
  try {
    var res = await cfFetch('/wallet?user=' + encodeURIComponent(user));
    if (!res.ok && !(res.json && res.json.ok !== false && res.json.balance != null)) return null;
    if (!res.json || res.json.balance == null) return null;
    var bal = Number(res.json.balance);
    return bal === bal && bal >= 0 ? bal : null;
  } catch (e) {
    return null;
  }
}

async function sbWalletBalance(user) {
  try {
    var rest = await sbRest(
      '/rest/v1/coin_wallets?select=user_id,balance&user_id=eq.' + encodeURIComponent(user) + '&limit=1',
      { method: 'GET' }
    );
    if (!rest.ok) return null;
    var rows = Array.isArray(rest.data) ? rest.data : [];
    if (!rows.length || rows[0].balance == null) return null;
    var bal = Number(rows[0].balance);
    return bal === bal && bal >= 0 ? bal : null;
  } catch (e) {
    return null;
  }
}

/**
 * Authoritative balance across CF case variants + Supabase coin_wallets.
 * Returns { user, balance, source, reliable }.
 * reliable=false means every probe failed — caller must NOT treat as have:0.
 */
async function resolveFcBalance(rawUser, extraUsers) {
  var candidates = walletUserCandidates(rawUser, extraUsers);
  var best = { user: candidates[0] || walletUser(rawUser), balance: 0, source: 'none', reliable: false };
  var jobs = [];
  for (var i = 0; i < candidates.length; i++) {
    (function (u) {
      jobs.push(
        cfWalletBalance(u).then(function (bal) {
          return { user: u, balance: bal, source: 'cf' };
        })
      );
      jobs.push(
        sbWalletBalance(u).then(function (bal) {
          return { user: u, balance: bal, source: 'supabase' };
        })
      );
    })(candidates[i]);
  }
  var results = await Promise.all(jobs);
  for (var j = 0; j < results.length; j++) {
    var r = results[j];
    if (r.balance == null) continue;
    if (!best.reliable || r.balance > best.balance) {
      best = { user: r.user, balance: Number(r.balance) || 0, source: r.source, reliable: true };
    }
  }
  return best;
}

async function spendSupabaseWallet(user, coins, action, ref) {
  var bal = await sbWalletBalance(user);
  if (bal == null) return { ok: false, error: 'sb_unavailable' };
  if (bal < coins) return { ok: false, error: 'insufficient', balance: bal, need: coins, user: user };
  var next = bal - coins;
  var rest = await sbRest(
    '/rest/v1/coin_wallets?user_id=eq.' + encodeURIComponent(user) + '&balance=gte.' + coins,
    {
      method: 'PATCH',
      body: JSON.stringify({ balance: next, updated_at: new Date().toISOString() })
    }
  );
  if (!rest.ok) return { ok: false, error: 'sb_spend_failed', status: rest.status, balance: bal };
  var rows = Array.isArray(rest.data) ? rest.data : [];
  if (!rows.length) return { ok: false, error: 'insufficient', balance: bal, need: coins, user: user };
  try {
    await sbRest('/rest/v1/coin_ledger', {
      method: 'POST',
      body: JSON.stringify({
        user_id: user,
        kind: 'spend',
        action: action,
        coins: coins,
        ref: ref || null
      })
    });
  } catch (_) {}
  return {
    ok: true,
    reused: false,
    balance: Number(rows[0].balance) || next,
    coins: coins,
    action: action,
    user: user,
    source: 'supabase'
  };
}

async function findLedgerSpendSupabase(user, action, ref, minCoins) {
  var reuseMs = 30 * 60 * 1000;
  var now = Date.now();
  try {
    var q =
      '/rest/v1/coin_ledger?select=user_id,kind,action,coins,ref,created_at' +
      '&user_id=eq.' +
      encodeURIComponent(user) +
      '&kind=eq.spend' +
      '&action=eq.' +
      encodeURIComponent(String(action || '')) +
      '&ref=eq.' +
      encodeURIComponent(String(ref || '')) +
      '&order=created_at.desc&limit=1';
    var rest = await sbRest(q, { method: 'GET' });
    if (!rest.ok || !Array.isArray(rest.data) || !rest.data.length) return null;
    var row = rest.data[0];
    if (Number(row.coins || 0) < Number(minCoins || 0)) return null;
    var at = row.created_at ? new Date(row.created_at).getTime() : 0;
    if (at && now - at > reuseMs) return null;
    return {
      kind: row.kind,
      action: row.action,
      ref_id: row.ref,
      ref: row.ref,
      coins: row.coins,
      created_at: at || now
    };
  } catch (_) {
    return null;
  }
}

async function findLedgerSpend(user, action, ref, minCoins) {
  var sbHit = await findLedgerSpendSupabase(user, action, ref, minCoins);
  if (sbHit) return sbHit;
  try {
    var res = await cfFetch('/wallet/ledger?user=' + encodeURIComponent(user));
    if (!res.ok || !res.json) return null;
    var rows = res.json.ledger || [];
    // Only short-window reuse (double-click / flaky network). A prior pin/delete days
    // ago for the same post id must NOT count as already paid — renewals charge again.
    var reuseMs = 30 * 60 * 1000;
    var now = Date.now();
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i] || {};
      if (String(row.kind || '') !== 'spend') continue;
      if (String(row.action || '') !== String(action)) continue;
      if (String(row.ref_id || row.ref || '') !== String(ref || '')) continue;
      if (Number(row.coins || 0) < Number(minCoins || 0)) continue;
      var at = Number(row.created_at || row.at || 0) || 0;
      if (at && at < 1e12) at = at * 1000;
      if (at && now - at > reuseMs) continue;
      return row;
    }
  } catch (_) {}
  return null;
}

async function spendFc(rawUser, action, ref, cost, extraUsers) {
  var candidates = walletUserCandidates(rawUser, extraUsers);
  var primary = candidates[0] || walletUser(rawUser);

  // Idempotency across case variants first.
  for (var ci = 0; ci < candidates.length; ci++) {
    var existing = await findLedgerSpend(candidates[ci], action, ref, cost);
    if (existing) {
      var balReuse = await resolveFcBalance(candidates[ci], candidates);
      return {
        ok: true,
        reused: true,
        balance: balReuse.reliable ? balReuse.balance : null,
        ledger: existing,
        coins: cost,
        action: action,
        user: candidates[ci],
        wallet_user: candidates[ci]
      };
    }
  }

  // Authoritative balance before any charge — DB / CF truth, not client cache.
  var resolved = await resolveFcBalance(primary, candidates);
  if (!resolved.reliable) {
    return { ok: false, error: 'balance_unavailable', need: cost, balance: null };
  }
  if ((Number(resolved.balance) || 0) < cost) {
    return {
      ok: false,
      error: 'insufficient',
      need: cost,
      balance: Number(resolved.balance) || 0,
      have: Number(resolved.balance) || 0,
      user: resolved.user,
      wallet_user: resolved.user
    };
  }

  // Prefer Supabase atomic gte debit when that wallet holds the funds.
  if (resolved.source === 'supabase' && resolved.balance >= cost) {
    var sbSpend = await spendSupabaseWallet(resolved.user, cost, action, ref);
    if (sbSpend.ok) return sbSpend;
    if (sbSpend.error === 'insufficient') return sbSpend;
  }

  // CF spend on highest-balance candidate first, then fall through variants.
  var ordered = [resolved.user].concat(candidates);
  var seen = {};
  var lastErr = '';
  var bestHave = Number(resolved.balance) || 0;
  for (var si = 0; si < ordered.length; si++) {
    var spendUser = walletUser(ordered[si]);
    if (!spendUser || seen[spendUser]) continue;
    seen[spendUser] = 1;
    var res;
    try {
      res = await cfFetch('/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: SITE },
        body: JSON.stringify({
          user: spendUser,
          spend: cost,
          action: action,
          ref: ref
        })
      });
    } catch (e) {
      lastErr = (e && e.message) || 'cf_fetch_failed';
      continue;
    }
    if (res.json && res.json.ok) {
      return {
        ok: true,
        reused: false,
        balance: res.json.balance != null ? Number(res.json.balance) : null,
        coins: cost,
        action: action,
        user: spendUser,
        wallet_user: spendUser,
        source: 'cf',
        spend: res.json
      };
    }
    var err = String((res.json && (res.json.error || res.json.message)) || '');
    var reported = res.json && res.json.balance != null ? Number(res.json.balance) : null;
    if (reported != null && reported === reported) bestHave = Math.max(bestHave, reported);
    if (/insufficient|not enough|balance/i.test(err) || res.status === 402 || res.status === 400) {
      lastErr = 'insufficient';
      continue;
    }
    lastErr = err || 'spend_failed';
  }

  // Re-resolve so we never report have:0 when the funded wallet still has coins.
  var again = await resolveFcBalance(primary, candidates);
  var have = Math.max(
    again.reliable ? Number(again.balance) || 0 : 0,
    bestHave,
    resolved.reliable ? Number(resolved.balance) || 0 : 0
  );
  if (!again.reliable && !resolved.reliable && lastErr !== 'insufficient') {
    return { ok: false, error: lastErr || 'spend_failed', need: cost, balance: null };
  }
  return {
    ok: false,
    error: have < cost ? 'insufficient' : lastErr || 'spend_failed',
    need: cost,
    balance: have,
    have: have,
    user: again.user || resolved.user,
    wallet_user: again.user || resolved.user
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});
  if (req.method === 'GET') {
    return json(res, 200, {
      ok: true,
      // Official economy: $5 = 60 Coins; Pin/Delete = 10 Coins each (6 actions per min pack).
      economy: {
        usd_per_pack: 5,
        coins_per_pack: 60,
        action_cost: 10,
        actions_per_min_pack: 6
      },
      costs: {
        pin: FC_COSTS.pin,
        delete: FC_COSTS.delete,
        roulette: FC_COSTS.roulette,
        dice: FC_COSTS.dice,
        custom_roulette: FC_COSTS.custom_roulette
      },
      packs: [
        { usd: 5, coins: 60 },
        { usd: 10, coins: 110 },
        { usd: 25, coins: 300 },
        { usd: 50, coins: 600 },
        { usd: 99, coins: 1200 }
      ]
    });
  }
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });

  var body;
  try {
    body = await readBody(req);
  } catch (e) {
    return json(res, 400, { ok: false, error: 'invalid_json' });
  }

  var user = walletUser(body.walletUser || body.wallet_user || body.user || body.username || '');
  var action = normAction(body.action || body.kind || '');
  var ref = String(body.ref || body.refId || body.idempotency_key || '')
    .trim()
    .slice(0, 120);
  var costOverride = Number(body.coins || body.cost || 0) || 0;
  var cost = costFor(action);
  var extras = []
    .concat(body.walletUsers || body.wallet_users || body.aliases || [])
    .concat(body.walletUser || body.wallet_user || [])
    .concat(body.user || body.username || []);

  // Stable anonymous wallets (anon_<id>) are allowed; bare placeholders are not.
  if (!user || user === 'anon' || user === 'guest') {
    return json(res, 401, { ok: false, error: 'login_required' });
  }
  if (/^anon[_:]/i.test(user)) {
    var anonPart = String(user)
      .replace(/^anon[_:]/i, '')
      .replace(/[^a-zA-Z0-9_-]/g, '');
    if (anonPart.length < 8) {
      return json(res, 401, { ok: false, error: 'login_required' });
    }
  }
  if (!action || !cost) {
    return json(res, 400, { ok: false, error: 'unknown_action', action: action });
  }
  // Never allow client to underpay; allow exact match only if equal to catalog.
  if (costOverride && costOverride !== cost) {
    return json(res, 400, { ok: false, error: 'cost_mismatch', need: cost });
  }
  if (!ref) {
    ref = action + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  var key = idemKey(user, action, ref);
  var uLock = userLockKey(user);
  var cached = recentSpends.get(key);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) {
    return json(
      res,
      200,
      Object.assign({ ok: true, reused: true, coins: cost, action: action, balance: cached.balance }, cached.body || {})
    );
  }
  if (locks.get(key) || locks.get(uLock)) {
    return json(res, 409, { ok: false, error: 'in_progress', message: 'Request already in progress' });
  }
  locks.set(key, Date.now());
  locks.set(uLock, Date.now());

  try {
    var result = await spendFc(user, action, ref, cost, extras);
    if (!result.ok) {
      if (result.error === 'insufficient') {
        return json(res, 402, {
          ok: false,
          error: 'insufficient',
          message: 'Insufficient Coins',
          need: cost,
          balance: result.balance != null ? result.balance : null,
          have: result.have != null ? result.have : result.balance,
          action: action,
          wallet_user: result.wallet_user || result.user || user
        });
      }
      if (result.error === 'balance_unavailable') {
        return json(res, 503, {
          ok: false,
          error: 'balance_unavailable',
          message: 'Could not verify Coins balance',
          need: cost,
          action: action
        });
      }
      return json(res, 502, { ok: false, error: result.error || 'spend_failed', action: action, need: cost });
    }

    var bodyOut = {
      ok: true,
      reused: !!result.reused,
      coins: cost,
      action: action,
      ref: ref,
      balance: result.balance,
      wallet_user: result.wallet_user || result.user || user,
      user: result.user || user,
      label: '-' + cost + ' Coins — ' + action
    };
    recentSpends.set(key, { at: Date.now(), balance: result.balance, body: bodyOut });
    // prune
    if (recentSpends.size > 500) {
      var now = Date.now();
      recentSpends.forEach(function (v, k) {
        if (now - v.at > 15 * 60 * 1000) recentSpends.delete(k);
      });
    }
    return json(res, 200, bodyOut);
  } catch (e) {
    return json(res, 500, { ok: false, error: (e && e.message) || 'server_error' });
  } finally {
    locks.delete(key);
    locks.delete(uLock);
  }
};
