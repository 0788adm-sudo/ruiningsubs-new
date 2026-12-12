/**
 * Secure post deletion with Deletion Tier + FC spend.
 *
 * POST /api/delete-post
 * Body: {
 *   user: string,
 *   postId: string,
 *   reason?: 'owner'|'paid'|'moderation'|'privacy',
 *   adminKey?: string,
 *   ownerToken?: string,
 *   idempotencyKey?: string
 * }
 *
 * - deletable / free_deletion_enabled: verified owner deletes free (even with timer)
 * - locked / permanent: owner pays 10 FC (server-side price only)
 * - legacy timed (no explicit free flag): owner pays 10 FC
 * - non-owner / reason=paid: ALWAYS 10 FC then immediate delete (no admin request)
 * - moderation / privacy: free for admins — Permanent never blocks these
 * - spend is idempotent via CF wallet ledger; if DB delete fails after a NEW charge, refund
 * - FC auto-delete never creates admin notifications or pending requests
 */
const crypto = require('crypto');
const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
// Prefer service role (can DELETE). Fall back to the same anon key used by /api/extend
// so the function still boots when the npm package or env wiring is incomplete.
const SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';
const DELETE_COST_FC = Number(process.env.FC_COST_DELETE || 10) || 10;
const ALLOWED_TIERS = new Set(['deletable', 'locked', 'permanent']);
const FREE_REASONS = new Set(['moderation', 'privacy']);

let createClient = null;
try {
  createClient = require('@supabase/supabase-js').createClient;
} catch (_) {
  createClient = null;
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store'
};

function json(res, status, body) {
  res.statusCode = status;
  Object.entries(cors).forEach(([k, v]) => res.setHeader(k, v));
  res.end(JSON.stringify(body));
}

function sbClient() {
  if (!createClient || !SB_URL || !SB_KEY) return null;
  return createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
}

async function sbRest(path, opts) {
  if (!SB_URL || !SB_KEY) throw new Error('Missing Supabase env');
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

/** Case-insensitive identity for ownership / admin checks. */
function normUser(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

/**
 * Wallet identity must match the header /admin credit key.
 * CF wallets are case-sensitive; lowercasing here caused "Insufficient FC"
 * while the header still showed the real balance under the original casing.
 * Same shape as /api/fc-spend + client coinUserId().
 */
function walletUser(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .slice(0, 40);
}

function walletUserCandidates(raw, extra) {
  const primary = walletUser(raw);
  const lower = primary.toLowerCase();
  const out = [];
  function push(v) {
    v = walletUser(v);
    if (!v) return;
    if (out.indexOf(v) < 0) out.push(v);
  }
  push(primary);
  push(lower);
  const list = Array.isArray(extra) ? extra : extra ? [extra] : [];
  for (let i = 0; i < list.length; i++) push(list[i]);
  return out;
}

function parseTags(raw) {
  if (Array.isArray(raw)) return raw.map((t) => String(t || '').trim()).filter(Boolean);
  if (typeof raw === 'string') {
    try {
      const j = JSON.parse(raw);
      if (Array.isArray(j)) return j.map((t) => String(t || '').trim()).filter(Boolean);
    } catch (_) {}
    return raw
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

function tierFromTags(tags) {
  const hit = (tags || []).map((t) => String(t).toLowerCase()).find((t) => t.startsWith('del:'));
  if (!hit) return null;
  const v = hit.slice(4);
  return ALLOWED_TIERS.has(v) ? v : null;
}

function resolveTier(row) {
  const col = String(row?.deletion_tier || '')
    .trim()
    .toLowerCase();
  if (ALLOWED_TIERS.has(col)) return col;
  const fromTag = tierFromTags(parseTags(row?.tags));
  if (fromTag) return fromTag;
  return 'legacy';
}

function freeDeletionEnabled(row) {
  if (row && (row.free_deletion_enabled === true || row.free_deletion_enabled === 'true' || row.free_deletion_enabled === 1)) {
    return true;
  }
  if (resolveTier(row) === 'deletable') return true;
  const tags = parseTags(row?.tags).map((t) => String(t).toLowerCase());
  if (tags.some((t) => t === 'remove:free' || t === 'delete:free' || t === 'free-remove')) return true;
  return false;
}

function hashOwnerToken(token) {
  return crypto.createHash('sha256').update(String(token || ''), 'utf8').digest('hex');
}

/** Legacy timed-remove detection (only when free deletion was NOT explicitly chosen). */
function legacyRequiresFc(row) {
  if (freeDeletionEnabled(row)) return false;
  const tags = parseTags(row?.tags).map((t) => t.toLowerCase());
  if (tags.some((t) => t === 'profile_gallery' || t === 'profile_only' || t === 'normal_feed' || t === 'generated_id')) {
    return false;
  }
  if (Number(row?.extend_amount || 0) > 0 && row?.expires_at) return true;
  if (row?.expires_at) return true;
  if (tags.some((t) => /^(timed|expires?|countdown|t\d+|exp\d+)$/.test(t))) return true;
  return false;
}

function ownerDeleteCost(row) {
  // Universal rule: verified owners always delete free (tiers only affect messaging / third-party paid remove).
  // Non-owners pay via reason=paid (DELETE_COST_FC) or admin moderation/privacy.
  void row;
  return 0;
}

function isAdminUser(username) {
  const list = String(process.env.ADMIN_USERNAMES || process.env.ADMIN_USERS || 'admin,ruinexpose')
    .split(/[,;\s]+/)
    .map(normUser)
    .filter(Boolean);
  return list.includes(normUser(username));
}

function adminKeyOk(provided) {
  const expected = String(process.env.ADMIN_KEY || process.env.RUIN_ADMIN_KEY || '').trim();
  if (!expected) return false;
  return String(provided || '').trim() === expected;
}

function bearerToken(req) {
  const h = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? String(m[1] || '').trim() : '';
}

/** Verify Cloudflare Worker admin session — never trust client isAdmin flags alone. */
async function verifyCfAdminToken(token) {
  if (!token) return false;
  // Keep this short: APPROVE & DELETE used to stall 45s+ on CF cold starts.
  // Two quick probes beat three long ones; client also has a direct SB delete fallback.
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

/** CF wallet/ledger currently takes ~10s per call. Bound every call; wallet spend uses a longer default. */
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
    return { ok: r.ok, status: r.status, json: j };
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

async function findLedgerRow(user, kind, action, ref, minCoins, timeoutMs) {
  // Production CF wallet/ledger from Vercel regularly needs ~8–12s (same as /api/fc-spend).
  // A 3s cap caused false awaiting_spend_verify while the spend already existed (MasterSan/3251).
  const res = await cfFetch(
    '/wallet/ledger?user=' + encodeURIComponent(user),
    null,
    timeoutMs == null ? 12000 : Number(timeoutMs) || 12000
  );
  const rows = (res.json && res.json.ledger) || [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    if (kind && String(row.kind || '') !== String(kind)) continue;
    if (action && String(row.action || '') !== String(action)) continue;
    if (String(row.ref_id || row.ref || '') !== String(ref || '')) continue;
    if (minCoins != null && Number(row.coins || 0) < Number(minCoins || 0)) continue;
    return row;
  }
  return null;
}

async function findLedgerSpend(user, action, ref, minCoins, timeoutMs) {
  return findLedgerRow(user, 'spend', action, ref, minCoins, timeoutMs);
}

/** Match any delete spend for this post (exact txn ref OR legacy/random-suffix refs). */
function refMatchesDeletePost(ref, postId, idemRef) {
  const r = String(ref || '');
  const id = String(postId || '');
  const want = String(idemRef || '');
  if (want && r === want) return true;
  if (!id) return false;
  // delete-post:3251:mastersan:50 or delete-post:3251:mastersan:50:mwl6m5kc
  if (r.indexOf('delete-post:' + id + ':') === 0) return true;
  if (r === 'delete-post:' + id) return true;
  return false;
}

async function findCfDeleteSpendForPost(user, postId, idemRef, minCoins, timeoutMs) {
  const need = Number(minCoins || DELETE_COST_FC) || DELETE_COST_FC;
  const res = await cfFetch(
    '/wallet/ledger?user=' + encodeURIComponent(user),
    null,
    timeoutMs == null ? 12000 : Number(timeoutMs) || 12000
  );
  const rows = (res.json && res.json.ledger) || [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || {};
    if (String(row.kind || '') !== 'spend') continue;
    if (String(row.action || '') !== 'delete') continue;
    if (Number(row.coins || 0) < need) continue;
    const ref = String(row.ref_id || row.ref || '');
    if (!refMatchesDeletePost(ref, postId, idemRef)) continue;
    return row;
  }
  return null;
}

/** Parallel ledger probe across wallet case/alias candidates (Pin-speed CF budget). */
async function findAnyDeleteSpend(candidates, postId, idemRef, minCoins, timeoutMs) {
  const need = Number(minCoins || DELETE_COST_FC) || DELETE_COST_FC;
  const users = Array.isArray(candidates) ? candidates : [];
  const cfMs = timeoutMs == null ? 12000 : Number(timeoutMs) || 12000;
  const jobs = [];
  for (let i = 0; i < users.length; i++) {
    const u = users[i];
    const spendRef = deleteSpendRef(u, postId, idemRef);
    jobs.push(
      findSbDeleteSpend(u, spendRef, need)
        .then((row) => (row ? { user: u, ref: spendRef, row: row, source: 'supabase' } : null))
        .catch(() => null)
    );
    // Prefer exact ref, but also accept any delete-post:<postId>:… spend so
    // random-suffix retries (mwl6m5kc / mwlalx9n) still finish without re-charging.
    jobs.push(
      findCfDeleteSpendForPost(u, postId, idemRef || spendRef, need, cfMs)
        .then((row) =>
          row
            ? {
                user: u,
                ref: String(row.ref_id || row.ref || spendRef),
                row: row,
                source: 'cf'
              }
            : null
        )
        .catch(() => null)
    );
  }
  const results = await Promise.all(jobs);
  for (let i = 0; i < results.length; i++) {
    if (results[i]) return results[i];
  }
  return null;
}

function deleteSpendRef(user, postId, idemRef) {
  return String(idemRef || `delete-post:${postId}:${user}`).slice(0, 120);
}

function deleteRefundRef(user, postId) {
  return String(`delete-refund:${postId}:${user}`).slice(0, 120);
}

/** null = probe failed/empty — never invent balance 0 from transport errors. */
async function cfWalletBalance(user, timeoutMs) {
  try {
    const res = await cfFetch(
      '/wallet?user=' + encodeURIComponent(user),
      null,
      timeoutMs == null ? 12000 : Number(timeoutMs) || 12000
    );
    if (!(res.json && res.json.ok !== false) && !res.ok) return null;
    if (!res.json || res.json.balance == null) return null;
    const bal = Number(res.json.balance);
    return bal === bal && bal >= 0 ? bal : null;
  } catch (_) {
    return null;
  }
}

async function sbWalletBalance(user) {
  try {
    const client = sbClient();
    if (client) {
      const q = await client.from('coin_wallets').select('balance').eq('user_id', user).maybeSingle();
      if (q.error) return null;
      if (!q.data || q.data.balance == null) return null;
      const bal = Number(q.data.balance);
      return bal === bal && bal >= 0 ? bal : null;
    }
    const rest = await sbRest(
      '/rest/v1/coin_wallets?select=balance&user_id=eq.' + encodeURIComponent(user) + '&limit=1'
    );
    if (!rest.ok) return null;
    const rows = Array.isArray(rest.data) ? rest.data : [];
    if (!rows.length || rows[0].balance == null) return null;
    const bal = Number(rows[0].balance);
    return bal === bal && bal >= 0 ? bal : null;
  } catch (_) {
    return null;
  }
}

/**
 * Same numeric FC the header should show: pick the highest available wallet
 * across CF case variants, optional aliases, and Supabase coin_wallets (never
 * hide SB coins behind a near-empty CF key). Parallel short lookups.
 * reliable=false → every probe failed; callers must NOT treat as have:0.
 */
async function resolveFcBalance(rawUser, extraUsers) {
  const candidates = walletUserCandidates(rawUser, extraUsers);
  let best = {
    user: candidates[0] || walletUser(rawUser),
    balance: 0,
    source: 'none',
    reliable: false
  };
  const jobs = [];
  for (let i = 0; i < candidates.length; i++) {
    const u = candidates[i];
    jobs.push(
      cfWalletBalance(u, 12000)
        .then((bal) => ({ user: u, balance: bal, source: 'cf' }))
        .catch(() => ({ user: u, balance: null, source: 'cf' }))
    );
    jobs.push(
      sbWalletBalance(u)
        .then((bal) => ({ user: u, balance: bal, source: 'supabase' }))
        .catch(() => ({ user: u, balance: null, source: 'supabase' }))
    );
  }
  const results = await Promise.all(jobs);
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.balance == null) continue;
    if (!best.reliable || r.balance > best.balance) {
      best = {
        user: r.user,
        balance: Number(r.balance) || 0,
        source: r.source,
        reliable: true
      };
    }
  }
  return best;
}

/**
 * Claim an idempotent spend slot in coin_ledger BEFORE debiting the wallet.
 * Unique (user_id, ref) → concurrent clicks cannot double-charge.
 * Returns { claimed:true } on fresh insert, { reused:true } if ref already spent,
 * or { skipped:true } when the ledger table is missing (legacy prod).
 */
async function claimSbSpendRef(user, cost, ref) {
  if (!ref) return { skipped: true };
  const client = sbClient();
  const row = {
    user_id: user,
    kind: 'spend',
    action: 'delete',
    coins: cost,
    ref: String(ref)
  };
  if (client) {
    try {
      const prior = await findSbDeleteSpend(user, ref, cost);
      if (prior) return { reused: true, row: prior };
      const ins = await client.from('coin_ledger').insert(row).select('user_id,kind,action,coins,ref').maybeSingle();
      if (ins.error) {
        const msg = String(ins.error.message || ins.error.code || '');
        if (/duplicate|unique|23505/i.test(msg)) return { reused: true };
        if (/PGRST205|does not exist|schema cache/i.test(msg)) return { skipped: true };
        return { skipped: true, error: msg };
      }
      return { claimed: true, row: ins.data };
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      if (/PGRST205|does not exist/i.test(msg)) return { skipped: true };
      return { skipped: true, error: msg };
    }
  }
  try {
    const prior = await findSbDeleteSpend(user, ref, cost);
    if (prior) return { reused: true, row: prior };
    const rest = await sbRest('/rest/v1/coin_ledger', {
      method: 'POST',
      body: JSON.stringify(row)
    });
    if (rest.ok) return { claimed: true };
    const detail = JSON.stringify(rest.data || {});
    if (/duplicate|unique|23505/i.test(detail)) return { reused: true };
    if (/PGRST205|does not exist/i.test(detail)) return { skipped: true };
    return { skipped: true, error: detail.slice(0, 160) };
  } catch (e) {
    return { skipped: true, error: String(e && e.message ? e.message : e) };
  }
}

async function spendSupabaseFc(user, cost, ref) {
  const client = sbClient();
  let bal = 0;

  // Balance check BEFORE claiming the idempotency slot — never leave a
  // ledger row that blocks a later real spend after an insufficient attempt.
  bal = await sbWalletBalance(user);
  if (bal == null) {
    const priorMiss = ref ? await findSbDeleteSpend(user, ref, cost) : null;
    if (priorMiss) {
      return { ok: true, reused: true, balance: null, source: 'supabase', user, coins: cost };
    }
    return { ok: false, error: 'sb_unavailable', balance: null, need: cost };
  }
  if (bal < cost) {
    // Still honor an existing successful claim (double-click after real spend).
    const prior = ref ? await findSbDeleteSpend(user, ref, cost) : null;
    if (prior) {
      return { ok: true, reused: true, balance: bal, source: 'supabase', user, coins: cost };
    }
    return { ok: false, error: 'insufficient', balance: bal, need: cost };
  }

  const claim = await claimSbSpendRef(user, cost, ref);
  if (claim.reused) {
    bal = await sbWalletBalance(user);
    return { ok: true, reused: true, balance: bal, source: 'supabase', user, coins: cost };
  }

  if (client) {
    const q = await client.from('coin_wallets').select('balance').eq('user_id', user).maybeSingle();
    if (q.error) return { ok: false, error: 'sb_load_failed', detail: q.error.message };
    bal = Number((q.data && q.data.balance) || 0) || 0;
    if (bal < cost) return { ok: false, error: 'insufficient', balance: bal, need: cost };
    const next = bal - cost;
    const upd = await client
      .from('coin_wallets')
      .update({ balance: next })
      .eq('user_id', user)
      .gte('balance', cost)
      .select('balance')
      .maybeSingle();
    if (upd.error) return { ok: false, error: 'sb_spend_failed', detail: upd.error.message, balance: bal };
    if (!upd.data) return { ok: false, error: 'insufficient', balance: bal, need: cost };
    // Ledger claim already inserted when table exists; best-effort insert if claim was skipped.
    if (claim.skipped && ref) {
      try {
        await client.from('coin_ledger').insert({
          user_id: user,
          kind: 'spend',
          action: 'delete',
          coins: cost,
          ref: ref || null
        });
      } catch (_) {}
    }
    return { ok: true, reused: false, balance: Number(upd.data.balance) || next, source: 'supabase', user };
  }

  bal = await sbWalletBalance(user);
  if (bal == null) return { ok: false, error: 'sb_unavailable', balance: null, need: cost };
  if (bal < cost) return { ok: false, error: 'insufficient', balance: bal, need: cost };
  const next = bal - cost;
  const rest = await sbRest('/rest/v1/coin_wallets?user_id=eq.' + encodeURIComponent(user) + '&balance=gte.' + cost, {
    method: 'PATCH',
    headers: {
      apikey: SB_KEY,
      Authorization: 'Bearer ' + SB_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify({ balance: next })
  });
  if (!rest.ok) {
    return { ok: false, error: 'sb_spend_failed', status: rest.status, balance: bal };
  }
  const rows = Array.isArray(rest.data) ? rest.data : [];
  if (!rows.length) return { ok: false, error: 'insufficient', balance: bal, need: cost };
  if (claim.skipped && ref) {
    try {
      await sbRest('/rest/v1/coin_ledger', {
        method: 'POST',
        body: JSON.stringify({
          user_id: user,
          kind: 'spend',
          action: 'delete',
          coins: cost,
          ref: ref || null
        })
      });
    } catch (_) {}
  }
  return {
    ok: true,
    reused: false,
    balance: Number(rows[0].balance) || next,
    source: 'supabase',
    user
  };
}

/**
 * Charge DELETE_COST_FC from the SAME wallet the header / Pin path uses.
 *
 * Order:
 *  1) Reuse an existing spend for this transaction id (SB + short CF ledger).
 *  2) Supabase coin_wallets (fast).
 *  3) CF wallet spend on the highest-balance candidate (CF refs are NOT
 *     idempotent — always check ledger/reuse before a new POST).
 *
 * Never report "insufficient · have 0" when resolveFcBalance shows coins —
 * CF timeouts must not be masked as an empty wallet.
 */
async function spendDeleteFc(rawUser, postId, idemRef, extraUsers) {
  const action = 'delete';
  const cost = DELETE_COST_FC;
  const candidates = walletUserCandidates(rawUser, extraUsers);
  const primary = candidates[0] || walletUser(rawUser);
  const ref = deleteSpendRef(primary, postId, idemRef);

  // --- Idempotent reuse (CF wallet POST double-charges the same ref!) ---
  const prior = await findAnyDeleteSpend(candidates, postId, idemRef, cost);
  if (prior) {
    return {
      ok: true,
      reused: true,
      balance: null,
      coins: cost,
      ref: prior.ref,
      user: prior.user,
      source: prior.source === 'supabase' ? 'ledger_sb' : 'ledger'
    };
  }

  // --- Authoritative balance (same truth as header) ---
  const resolved = await resolveFcBalance(rawUser, extraUsers);
  if (!resolved.reliable) {
    // Never report "insufficient · have 0" when every wallet probe failed.
    return {
      ok: false,
      error: 'balance_unavailable',
      need: cost,
      balance: null,
      have: null,
      ref,
      user: resolved.user || primary,
      source: null
    };
  }
  if ((Number(resolved.balance) || 0) < cost) {
    return {
      ok: false,
      error: 'insufficient',
      need: cost,
      balance: Number(resolved.balance) || 0,
      have: Number(resolved.balance) || 0,
      ref,
      user: resolved.user || primary,
      source: resolved.source || null
    };
  }

  // --- Fast path: Supabase when that wallet holds the funds ---
  let bestSb = { user: primary, balance: 0 };
  const sbBalances = await Promise.all(
    candidates.map(async (u) => {
      try {
        const bal = await sbWalletBalance(u);
        return { user: u, balance: bal == null ? 0 : Number(bal) || 0 };
      } catch (_) {
        return { user: u, balance: 0 };
      }
    })
  );
  for (let i = 0; i < sbBalances.length; i++) {
    if (sbBalances[i].balance > bestSb.balance) bestSb = sbBalances[i];
  }
  if (bestSb.balance >= cost) {
    const spendRef = deleteSpendRef(bestSb.user, postId, idemRef);
    const sb = await spendSupabaseFc(bestSb.user, cost, spendRef);
    if (sb.ok) return Object.assign({ coins: cost, ref: spendRef }, sb);
    if (sb.error && sb.error !== 'insufficient') {
      return Object.assign({ need: cost, ref: spendRef, have: bestSb.balance }, sb);
    }
  }

  // --- CF path: spend on the resolved wallet first, then other candidates ---
  const ordered = [];
  function pushUser(u) {
    u = walletUser(u);
    if (!u) return;
    if (ordered.indexOf(u) < 0) ordered.push(u);
  }
  pushUser(resolved.user);
  for (let i = 0; i < candidates.length; i++) pushUser(candidates[i]);

  let bestCfHave = 0;
  let bestCfUser = ordered[0] || primary;
  let lastCfError = null;
  let sawTimeout = false;

  for (let i = 0; i < ordered.length; i++) {
    const u = ordered[i];
    const spendRef = deleteSpendRef(u, postId, idemRef);

    // Re-check this exact ref quickly (race with a parallel tab).
    try {
      const existing = await findLedgerSpend(u, action, spendRef, cost, 12000);
      if (existing) {
        return {
          ok: true,
          reused: true,
          balance: null,
          coins: cost,
          ref: spendRef,
          user: u,
          source: 'ledger'
        };
      }
    } catch (_) {}

    const res = await cfFetch(
      '/wallet',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: SITE },
        body: JSON.stringify({ user: u, spend: cost, action, ref: spendRef })
      },
      12000
    );

    if (res.json && res.json.ok) {
      return {
        ok: true,
        reused: false,
        balance: res.json.balance != null ? Number(res.json.balance) : null,
        coins: cost,
        ref: spendRef,
        user: u,
        source: 'cf'
      };
    }

    const err = String((res.json && (res.json.error || res.json.message)) || '');
    const reported = Number((res.json && res.json.balance) || 0) || 0;
    if (reported > bestCfHave) {
      bestCfHave = reported;
      bestCfUser = u;
    }
    if (res.status === 0 || /cf_timeout|aborted|timeout/i.test(err)) {
      sawTimeout = true;
      lastCfError = 'spend_timeout';
      continue;
    }
    if (/insufficient|not enough|balance/i.test(err) || res.status === 402 || res.status === 400) {
      lastCfError = 'insufficient';
      continue;
    }
    lastCfError = err || (res.json && res.json.error) || 'spend_failed';
  }

  // Re-resolve after failures — never claim have:0 when the header wallet still has FC.
  const again = await resolveFcBalance(rawUser, extraUsers);
  const have = Math.max(
    again.reliable ? Number(again.balance) || 0 : 0,
    resolved.reliable ? Number(resolved.balance) || 0 : 0,
    bestSb.balance,
    bestCfHave
  );
  const anyReliable = !!(again.reliable || resolved.reliable || bestSb.balance > 0 || bestCfHave > 0);

  if (have >= cost && (sawTimeout || lastCfError === 'spend_timeout')) {
    return {
      ok: false,
      error: 'spend_timeout',
      detail: 'Wallet spend timed out. Retry the same transaction — you will not be charged twice if the first spend landed.',
      need: cost,
      balance: have,
      have: have,
      ref,
      user: again.user || bestCfUser || primary,
      source: again.source || 'cf'
    };
  }

  if (!anyReliable && lastCfError !== 'insufficient') {
    return {
      ok: false,
      error: lastCfError === 'spend_timeout' ? 'spend_timeout' : 'balance_unavailable',
      need: cost,
      balance: null,
      have: null,
      ref,
      user: again.user || bestCfUser || primary,
      source: again.source || null
    };
  }

  return {
    ok: false,
    error: have < cost ? 'insufficient' : lastCfError || 'spend_failed',
    need: cost,
    balance: have,
    have: have,
    ref,
    user: again.user || (have === bestCfHave && bestCfHave >= bestSb.balance ? bestCfUser : bestSb.user),
    source: again.source || (bestCfHave >= bestSb.balance ? 'cf' : 'supabase')
  };
}

/**
 * Verify a browser-side CF spend for this delete transaction.
 * CF wallet POST is NOT idempotent on ref — client charges once, server only verifies.
 */
async function verifyClientDeleteSpend(rawUser, postId, idemRef, extraUsers) {
  const candidates = walletUserCandidates(rawUser, extraUsers);
  const hit = await findAnyDeleteSpend(candidates, postId, idemRef, DELETE_COST_FC);
  if (hit) {
    return {
      ok: true,
      reused: true,
      balance: null,
      coins: DELETE_COST_FC,
      ref: hit.ref,
      user: hit.user,
      source: hit.source === 'supabase' ? 'client_cf_sb' : 'client_cf'
    };
  }
  return {
    ok: false,
    error: 'spend_not_found',
    need: DELETE_COST_FC,
    ref: deleteSpendRef(candidates[0] || walletUser(rawUser), postId, idemRef)
  };
}

/** Refund DELETE_COST_FC if DB delete fails after a NEW charge — idempotent. */
async function refundDeleteFc(user, postId) {
  const ref = deleteRefundRef(user, postId);
  const existing =
    (await findLedgerRow(user, null, 'delete_refund', ref, DELETE_COST_FC)) ||
    (await findLedgerRow(user, 'add', null, ref, DELETE_COST_FC));
  if (existing) {
    return { ok: true, reused: true, balance: null, coins: DELETE_COST_FC, ref };
  }

  const res = await cfFetch(
    '/wallet',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({
        user,
        add: DELETE_COST_FC,
        action: 'delete_refund',
        ref,
        admin: true
      })
    },
    15000
  );

  if (res.json && res.json.ok) {
    return {
      ok: true,
      reused: false,
      balance: res.json.balance != null ? Number(res.json.balance) : null,
      coins: DELETE_COST_FC,
      ref
    };
  }
  return {
    ok: false,
    error: (res.json && (res.json.error || res.json.message)) || 'refund_failed',
    status: res.status,
    ref
  };
}

/**
 * Canonicalize a client/request post id to the Supabase posts.id form.
 * Never treat request IDs, video keys, or storage object names as post ids.
 * Numeric posts are bigint — reject "3065.0" junk and non-id strings early.
 */
function canonicalPostId(raw) {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'number' && isFinite(raw)) return String(Math.trunc(raw));
  var s = String(raw).trim();
  if (!s) return '';
  if (/^\d+\.0+$/.test(s)) return String(parseInt(s, 10));
  if (/^\d+$/.test(s)) return s;
  var m = s.match(/^(?:post\s*#|id[=:]\s*)([A-Za-z0-9_-]+)/i);
  if (m) return canonicalPostId(m[1]);
  // Opaque CF / legacy string ids (keep short test ids like p-u0).
  if (/^[A-Za-z0-9_-]{1,80}$/.test(s)) return s;
  return '';
}

function postIdLookupVariants(postId) {
  var id = canonicalPostId(postId);
  var out = [];
  function push(v) {
    if (v == null || v === '') return;
    var s = String(v);
    if (out.indexOf(s) < 0) out.push(s);
  }
  push(id);
  if (/^\d+$/.test(id)) push(Number(id));
  return out;
}

async function loadPostRow(postId) {
  // Live DB may lack deletion_tier / free_deletion_enabled / owner_token_hash —
  // select only columns that exist so we don't burn a failed round-trip.
  const colsBase = 'id,username,tags,expires_at,extend_amount';
  const variants = postIdLookupVariants(postId);
  if (!variants.length) return null;
  const client = sbClient();
  if (client) {
    for (let i = 0; i < variants.length; i++) {
      const q = await client.from('posts').select(colsBase).eq('id', variants[i]).maybeSingle();
      if (q.error) throw new Error(q.error.message || 'load_failed');
      if (q.data) return q.data;
    }
    return null;
  }
  for (let i = 0; i < variants.length; i++) {
    const rest = await sbRest(
      '/rest/v1/posts?select=' +
        encodeURIComponent(colsBase) +
        '&id=eq.' +
        encodeURIComponent(String(variants[i])) +
        '&limit=1'
    );
    if (!rest.ok) throw new Error('load_failed_http_' + rest.status);
    const rows = Array.isArray(rest.data) ? rest.data : [];
    if (rows[0]) return rows[0];
  }
  return null;
}

async function deletePostRow(postId) {
  const variants = postIdLookupVariants(postId);
  if (!variants.length) return { message: 'missing_post_id', code: 'MISSING_ID' };
  const client = sbClient();
  let deleted = false;
  if (client) {
    for (let i = 0; i < variants.length && !deleted; i++) {
      const { data, error } = await client.from('posts').delete().eq('id', variants[i]).select('id');
      if (error) return error;
      if (data && data.length) deleted = true;
    }
    // RLS can return success with 0 rows — treat that as failure so we refund.
    if (!deleted) {
      const still = await loadPostRow(postId);
      if (still) return { message: 'delete_blocked_or_noop', code: 'DELETE_NOOP' };
    }
  } else {
    for (let i = 0; i < variants.length && !deleted; i++) {
      const rest = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(String(variants[i])), {
        method: 'DELETE'
      });
      if (!rest.ok) {
        return { message: 'delete_failed_http_' + rest.status, details: rest.data };
      }
      const rows = Array.isArray(rest.data) ? rest.data : [];
      if (rows.length) deleted = true;
    }
    const still = await loadPostRow(postId).catch(() => null);
    if (still) return { message: 'delete_blocked_or_noop', code: 'DELETE_NOOP' };
  }
  // Also drop CF mirror so feed/search cannot resurrect the post.
  // Best-effort only — never fails the Supabase delete. Do not broad-scan R2.
  try {
    await cfFetch('/posts/' + encodeURIComponent(String(canonicalPostId(postId) || postId)), {
      method: 'DELETE',
      headers: { Origin: SITE }
    });
  } catch (_) {}
  return null;
}

/** Supabase coin_ledger may hold the delete spend when CF ledger does not. */
async function findSbDeleteSpend(user, ref, minCoins) {
  const client = sbClient();
  const need = Number(minCoins || 0) || 0;
  if (client) {
    try {
      const q = await client
        .from('coin_ledger')
        .select('user_id,kind,action,coins,ref')
        .eq('user_id', user)
        .eq('kind', 'spend')
        .eq('action', 'delete')
        .eq('ref', String(ref || ''))
        .limit(5);
      const rows = (q && q.data) || [];
      for (let i = 0; i < rows.length; i++) {
        if (Number(rows[i].coins || 0) >= need) return rows[i];
      }
    } catch (_) {}
    return null;
  }
  try {
    const rest = await sbRest(
      '/rest/v1/coin_ledger?select=user_id,kind,action,coins,ref&user_id=eq.' +
        encodeURIComponent(user) +
        '&kind=eq.spend&action=eq.delete&ref=eq.' +
        encodeURIComponent(String(ref || '')) +
        '&limit=5'
    );
    const rows = Array.isArray(rest.data) ? rest.data : [];
    for (let i = 0; i < rows.length; i++) {
      if (Number(rows[i].coins || 0) >= need) return rows[i];
    }
  } catch (_) {}
  return null;
}

/** Best-effort Cloudflare purge for deleted post URLs + sitemap. Never fails the delete. */
async function purgeDeletedPostCaches(postId) {
  const zone = String(process.env.CF_ZONE_ID || process.env.CLOUDFLARE_ZONE_ID || '').trim();
  const token = String(process.env.CF_API_TOKEN || process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const files = [
    SITE + '/post/' + encodeURIComponent(String(postId)),
    SITE + '/p/' + encodeURIComponent(String(postId)),
    SITE + '/?p=' + encodeURIComponent(String(postId)),
    SITE + '/api/og?p=' + encodeURIComponent(String(postId)),
    SITE + '/sitemap.xml'
  ];
  if (!zone || !token) {
    return { skipped: true, reason: 'missing_cf_credentials', files };
  }
  try {
    const r = await fetch('https://api.cloudflare.com/client/v4/zones/' + encodeURIComponent(zone) + '/purge_cache', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ files })
    });
    const j = await r.json().catch(function () {
      return {};
    });
    return { ok: !!(r.ok && j && j.success), status: r.status, files, result: j };
  } catch (e) {
    return { ok: false, error: String(e && e.message ? e.message : e), files };
  }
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

/**
 * Fast pin invalidation only.
 * NEVER scan full __PIN_BOARD__ / __PIN_REWARDS__ lists — that took 30s+ in production
 * and caused mobile clients to abort with a generic "Could not delete" while the
 * charge/delete may already have completed on the server.
 */
async function retirePinsForDeletedPost(postId) {
  const boards = ['__PIN_BOARD__', '__PIN_REWARDS__'];
  const summary = { boards: {}, removed: 0, mode: 'fast_invalidate' };
  await Promise.all(
    boards.map(async (board) => {
      try {
        await cfFetch('/notifs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: SITE },
          body: JSON.stringify({
            to_username: board,
            from_username: 'system',
            type: 'pin_invalidated',
            post_id: String(postId),
            message: JSON.stringify({
              post_id: String(postId),
              invalidated: true,
              reason: 'post_deleted',
              at: Date.now()
            })
          })
        });
        summary.boards[board] = 0;
      } catch (_) {
        summary.boards[board] = -1;
      }
    })
  );
  try {
    await cfFetch('/posts/' + encodeURIComponent(String(postId)), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({ featured_until: 0 })
    });
  } catch (_) {}
  return summary;
}

function withTimeout(promise, ms, fallback) {
  return new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => {
      if (done) return;
      done = true;
      resolve(fallback);
    }, ms);
    Promise.resolve(promise)
      .then((v) => {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(v);
      })
      .catch(() => {
        if (done) return;
        done = true;
        clearTimeout(t);
        resolve(fallback);
      });
  });
}

/** Best-effort same-isolate lock against double-click races on one serverless instance. */
const __deleteLocks = new Map();
function acquireDeleteLock(key) {
  const k = String(key || '');
  if (!k) return true;
  const now = Date.now();
  const prev = __deleteLocks.get(k) || 0;
  if (prev && now - prev < 45000) return false;
  __deleteLocks.set(k, now);
  return true;
}
function releaseDeleteLock(key) {
  try {
    __deleteLocks.delete(String(key || ''));
  } catch (_) {}
}

/**
 * Wipe residual rows that still reference a deleted post (notifications, etc.).
 * Uses service role when available so RLS cannot leave remove_request ghosts.
 * Never throws — best-effort only.
 */
async function purgePostResidualRows(postId) {
  const canonical = String(canonicalPostId(postId) || postId || '').trim();
  const summary = { sbDeleted: 0, sbScrubbed: 0, cfDeleted: 0, postId: canonical };
  if (!canonical) return summary;

  const keys = [];
  if (/^\d+$/.test(canonical)) keys.push(Number(canonical));
  keys.push(canonical);

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    try {
      const client = sbClient();
      if (client) {
        const del = await client.from('notifications').delete().eq('post_id', key).select('id');
        if (!del.error && Array.isArray(del.data)) summary.sbDeleted += del.data.length;
      } else {
        const rest = await sbRest(
          '/rest/v1/notifications?post_id=eq.' + encodeURIComponent(String(key)) + '&select=id',
          { method: 'DELETE' }
        );
        if (rest.ok && Array.isArray(rest.data)) summary.sbDeleted += rest.data.length;
      }
    } catch (_) {}
  }

  // If RLS blocked hard delete, scrub any remaining rows so post id / copy cannot resurface.
  if (summary.sbDeleted === 0) {
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      try {
        const client = sbClient();
        const patch = {
          message: '',
          post_id: null,
          read: true,
          type: 'purged',
          from_username: '',
          to_username: 'purged'
        };
        if (client) {
          const upd = await client.from('notifications').update(patch).eq('post_id', key).select('id');
          if (!upd.error && Array.isArray(upd.data)) summary.sbScrubbed += upd.data.length;
        } else {
          const rest = await sbRest(
            '/rest/v1/notifications?post_id=eq.' + encodeURIComponent(String(key)) + '&select=id',
            { method: 'PATCH', body: JSON.stringify(patch) }
          );
          if (rest.ok && Array.isArray(rest.data)) summary.sbScrubbed += rest.data.length;
        }
      } catch (_) {}
    }
  }

  // CF mirror notifs for admin aliases + common boards.
  const cfTargets = ['admin', 'MasterSan', 'mastersan', 'mastersan01', '__PIN_BOARD__', '__PIN_REWARDS__'];
  for (let t = 0; t < cfTargets.length; t++) {
    try {
      const listed = await cfFetch(
        '/notifs?to=' + encodeURIComponent(cfTargets[t]),
        { headers: { Origin: SITE } },
        6000
      );
      const notifs = (listed && listed.json && listed.json.notifs) || [];
      for (let n = 0; n < notifs.length; n++) {
        const row = notifs[n] || {};
        const pid = String(row.post_id || '');
        const msg = String(row.message || '');
        if (pid !== canonical && msg.indexOf('post #' + canonical) < 0) continue;
        if (!row.id) continue;
        try {
          const dr = await cfFetch('/notifs/' + encodeURIComponent(String(row.id)), {
            method: 'DELETE',
            headers: { Origin: SITE }
          }, 4000);
          if (dr && dr.ok) summary.cfDeleted++;
        } catch (_) {}
      }
    } catch (_) {}
  }

  return summary;
}

/** Durable moderation audit trail (CF notif board). Never fails the delete. */
async function recordModerationAudit(meta) {
  meta = meta || {};
  try {
    await cfFetch('/notifs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({
        to_username: '__MOD_AUDIT__',
        from_username: String(meta.admin || 'admin'),
        type: 'moderation_delete',
        post_id: String(meta.postId || ''),
        message: JSON.stringify({
          post_id: String(meta.postId || ''),
          admin: String(meta.admin || ''),
          reason: String(meta.reason || 'moderation'),
          owner: String(meta.owner || ''),
          at: Date.now()
        })
      })
    });
  } catch (_) {}
}

/** Durable status for a delete transaction — never invent infinite pending. */
async function statusForDeleteTxn(rawUser, postId, spendIdem, walletExtras) {
  const candidates = walletUserCandidates(rawUser, walletExtras);
  const canonicalId = canonicalPostId(postId);
  let row = null;
  let loadError = null;
  try {
    row = await loadPostRow(canonicalId);
  } catch (e) {
    loadError = String(e && e.message ? e.message : e);
    row = null;
  }
  const hit = await findAnyDeleteSpend(candidates, canonicalId, spendIdem, DELETE_COST_FC, 12000);
  // Supabase outage must NOT look like a successful delete (false completed).
  if (loadError) {
    return {
      ok: false,
      status: 'unavailable',
      error: 'load_failed',
      detail: loadError,
      postId: canonicalId,
      charged: hit ? DELETE_COST_FC : 0,
      transactionId: spendIdem,
      wallet_user: (hit && hit.user) || candidates[0] || rawUser
    };
  }
  if (!row) {
    return {
      ok: true,
      status: 'completed',
      postId: canonicalId,
      already_deleted: true,
      charged: hit ? DELETE_COST_FC : 0,
      reused: !!hit,
      transactionId: spendIdem,
      wallet_user: (hit && hit.user) || candidates[0] || rawUser
    };
  }
  if (hit) {
    return {
      ok: true,
      status: 'charged',
      postId: canonicalId,
      detail: 'Coins spend found — post still present. Retry delete to finish without a second charge.',
      charged: DELETE_COST_FC,
      transactionId: String((hit && hit.ref) || spendIdem),
      wallet_user: hit.user,
      source: hit.source
    };
  }
  const resolved = await resolveFcBalance(rawUser, walletExtras);
  return {
    ok: true,
    status: 'pending',
    postId: canonicalId,
    have: resolved.reliable ? Number(resolved.balance) || 0 : null,
    balance: resolved.reliable ? Number(resolved.balance) || 0 : null,
    wallet_user: resolved.user || candidates[0] || rawUser,
    transactionId: spendIdem,
    detail: 'No completed spend for this transaction yet.'
  };
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return json(res, 204, {});

  // GET /api/delete-post?txn=&user=&postId= — recover real status (no new charge).
  if (req.method === 'GET') {
    const q = req.query || {};
    const url = String(req.url || '');
    const sp = new URL(url, 'http://localhost').searchParams;
    const rawUser = walletUser(q.user || q.username || sp.get('user') || sp.get('username'));
    const postId = canonicalPostId(q.postId || q.post_id || q.id || sp.get('postId') || sp.get('post_id') || sp.get('id'));
    const spendIdem = String(q.txn || q.transactionId || q.idempotencyKey || sp.get('txn') || sp.get('transactionId') || '').trim();
    const extras = []
      .concat(String(q.walletUsers || sp.get('walletUsers') || '').split(','))
      .map(walletUser)
      .filter(Boolean);
    if (!rawUser || !postId || !spendIdem) {
      return json(res, 400, { error: 'missing_params', detail: 'user, postId, txn required' });
    }
    try {
      const st = await statusForDeleteTxn(rawUser, postId, spendIdem, extras);
      return json(res, 200, st);
    } catch (e) {
      return json(res, 500, { error: 'status_failed', detail: String(e && e.message ? e.message : e) });
    }
  }

  if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

  let body;
  try {
    body = await readBody(req);
  } catch (_) {
    return json(res, 400, { error: 'bad_json' });
  }

  const rawUser = walletUser(body.user || body.username || body.walletUser || body.wallet_user);
  const userKey = normUser(rawUser); // ownership comparisons only
  // Prefer explicit postId. Never fall back to requestId / notification id fields.
  const postId = canonicalPostId(body.postId || body.post_id || body.id);
  const reason = String(body.reason || 'owner')
    .trim()
    .toLowerCase();
  const idempotencyKey = String(body.idempotencyKey || body.ref || body.transactionId || '').trim() || null;
  const walletExtras = []
    .concat(body.walletUsers || body.wallet_users || body.aliases || [])
    .map(walletUser)
    .filter(Boolean);
  const precharged =
    body.precharged === true ||
    body.precharged === 'true' ||
    body.clientCharged === true ||
    String(body.chargeMode || '').toLowerCase() === 'client';

  if (!rawUser) return json(res, 400, { error: 'missing_user' });
  if (!postId) return json(res, 400, { error: 'missing_post_id' });
  if (!SB_URL || !SB_KEY) {
    return json(res, 500, { error: 'supabase_env', detail: 'Missing SUPABASE_URL / key' });
  }

  let row = null;
  try {
    row = await loadPostRow(postId);
  } catch (e) {
    return json(res, 500, { error: 'load_failed', detail: String(e && e.message ? e.message : e) });
  }

  // Always operate on the canonical DB id when the row exists.
  const canonicalId = row && row.id != null ? canonicalPostId(row.id) || postId : postId;
  const spendIdem =
    idempotencyKey || `delete-post:${canonicalId}:${userKey}:${DELETE_COST_FC}`;
  const lockKey = userKey + '|' + canonicalId + '|' + String(reason || 'owner');
  if (!acquireDeleteLock(lockKey)) {
    // Client timed out and retried while the first delete still runs.
    // Poll DB briefly — if the post is already gone, return SUCCESS (never a false failure).
    for (let i = 0; i < 8; i++) {
      await new Promise(function (r) {
        setTimeout(r, 350);
      });
      let still = null;
      try {
        still = await loadPostRow(canonicalId);
      } catch (_) {
        still = null;
      }
      if (!still) {
        return json(res, 200, {
          ok: true,
          postId: canonicalId,
          already_deleted: true,
          charged: 0,
          reused: true,
          balance: null,
          free: false,
          reason: 'already_deleted',
          transactionId: spendIdem,
          waited_for_inflight: true
        });
      }
    }
    return json(res, 409, {
      error: 'delete_in_progress',
      detail: 'A delete for this post is already running. Wait a moment and refresh.',
      postId: canonicalId,
      transactionId: spendIdem
    });
  }
  try {
    return await handleDeletePost(req, res, {
      rawUser,
      userKey,
      postId,
      canonicalId,
      reason,
      spendIdem,
      row,
      body,
      idempotencyKey,
      walletExtras,
      precharged
    });
  } finally {
    releaseDeleteLock(lockKey);
  }
};

async function handleDeletePost(req, res, ctx) {
  const rawUser = ctx.rawUser;
  const userKey = ctx.userKey;
  let canonicalId = ctx.canonicalId;
  const reason = ctx.reason;
  const spendIdem = ctx.spendIdem;
  let row = ctx.row;
  const body = ctx.body;
  const walletExtras = ctx.walletExtras || [];
  const precharged = !!ctx.precharged;

  // Idempotent DELETE: missing post ⇒ success, never charge again.
  if (!row) {
    let reused = false;
    try {
      // Pin-speed CF budget so a prior charge is recognized (not truncated at 2.5s).
      const hit = await findAnyDeleteSpend(
        walletUserCandidates(rawUser, walletExtras),
        canonicalId,
        spendIdem,
        DELETE_COST_FC,
        12000
      );
      reused = !!hit;
    } catch (_) {
      reused = false;
    }
    // Admin-only residual wipe (remove_request ghosts, CF mirrors) for already-gone posts.
    let residuals = null;
    let cfAdminOkEarly = false;
    try {
      cfAdminOkEarly = await verifyCfAdminToken(bearerToken(req));
    } catch (_) {
      cfAdminOkEarly = false;
    }
    if (adminKeyOk(body.adminKey) || cfAdminOkEarly) {
      residuals = await withTimeout(
        purgePostResidualRows(canonicalId),
        8000,
        { skipped: true, reason: 'residual_purge_timeout' }
      );
      await withTimeout(purgeDeletedPostCaches(canonicalId), 1500, null);
    }
    return json(res, 200, {
      ok: true,
      postId: canonicalId,
      already_deleted: true,
      charged: 0,
      reused: reused,
      balance: null,
      free: !reused,
      reason: 'already_deleted',
      status: 'completed',
      transactionId: spendIdem,
      residuals: residuals
    });
  }

  const owner = normUser(row.username);
  const tier = resolveTier(row);
  const ownerToken = String(body.ownerToken || body.owner_token || '').trim();
  let tokenOk = false;
  if (ownerToken && row.owner_token_hash) {
    try {
      tokenOk = hashOwnerToken(ownerToken) === String(row.owner_token_hash || '').trim().toLowerCase();
    } catch (_) {
      tokenOk = false;
    }
  }
  // Anonymous visitors may publish but never delete — even with a local owner token.
  function isAnonymousIdentity(u) {
    const n = normUser(u);
    return (
      !n ||
      n === 'guest' ||
      n === 'anon' ||
      n.indexOf('anon_') === 0 ||
      n.indexOf('anon:') === 0 ||
      /^anon\d*$/i.test(n)
    );
  }
  const accountType = String(body.account_type || body.accountType || '').toLowerCase();
  const requesterAnon =
    accountType === 'anonymous' ||
    isAnonymousIdentity(rawUser) ||
    String(body.role || '').toLowerCase() === 'guest';
  // Owner = matching username OR valid owner token (anon publishers may free-delete their own posts).
  const isOwner = owner === userKey || tokenOk;
  // Anonymous non-owners cannot free-delete; they must use paid FC (reason=paid) or external admin path.
  if (requesterAnon && !isOwner) {
    // Allow paid FC path for anon wallets that somehow have balance; otherwise forbid free delete.
    if (!(reason === 'paid' || reason === 'paid_remove' || reason === 'fc')) {
      return json(res, 403, {
        error: 'anonymous_cannot_delete',
        detail: 'Anonymous accounts can only delete their own posts for free, or pay 10 Coins / $5 for others.'
      });
    }
  }
  let cfAdminOk = false;
  try {
    cfAdminOk = await verifyCfAdminToken(bearerToken(req));
  } catch (_) {
    cfAdminOk = false;
  }
  // CRITICAL: never trust body.user alone (e.g. user:"admin") for moderation deletes.
  // Require ADMIN_KEY or a verified Cloudflare Worker admin bearer token.
  const adminCredOk = adminKeyOk(body.adminKey) || cfAdminOk;
  const freeOverride = FREE_REASONS.has(reason) && adminCredOk;
  const paidForce = reason === 'paid' || reason === 'paid_remove' || reason === 'fc';

  // Non-owners may delete ONLY by paying DELETE_COST_FC (automatic — no admin queue).
  // Free owner deletes and admin moderation stay unchanged.
  if (!freeOverride && !isOwner && !paidForce) {
    // Distinguish expired admin sessions from plain ownership failures —
    // APPROVE & DELETE used to surface a generic "Could not delete post".
    if (FREE_REASONS.has(reason) && !adminCredOk) {
      return json(res, 401, {
        error: 'admin_auth_required',
        detail: 'Admin session expired or missing. Unlock the admin panel and retry APPROVE & DELETE.',
        postId: canonicalId
      });
    }
    return json(res, 403, {
      error: 'forbidden',
      detail: 'Only the owner, a paid Coins removal, or admin moderation/privacy can delete.',
      postId: canonicalId
    });
  }

  let charged = 0;
  let spend = null;
  let deleteReason = freeOverride ? reason : isOwner ? 'owner' : 'paid';

  if (!freeOverride) {
    let cost = 0;
    if (!isOwner || paidForce) {
      // Paid automatic removal — always DELETE_COST_FC (server price).
      cost = DELETE_COST_FC;
      deleteReason = 'paid';
    } else {
      cost = ownerDeleteCost(row);
    }
    if (cost > 0) {
      if (precharged) {
        // Browser /api/fc-spend (Pin path) already charged. CF POST is NOT
        // idempotent — verify ledger with Pin-speed timeout, never re-charge.
        spend = await verifyClientDeleteSpend(rawUser, canonicalId, spendIdem, walletExtras);
        if (!spend.ok) {
          // One short lag retry only (ledger write can trail the spend POST).
          await new Promise(function (r) {
            setTimeout(r, 600);
          });
          spend = await verifyClientDeleteSpend(rawUser, canonicalId, spendIdem, walletExtras);
        }
        if (!spend.ok) {
          // Do NOT leave the client in infinite pending. Report terminal failed
          // so the UI can recover via GET status / retry of the SAME txn.
          const st = await statusForDeleteTxn(rawUser, canonicalId, spendIdem, walletExtras);
          if (st.status === 'completed') {
            return json(res, 200, Object.assign({}, st, { ok: true, free: false, reason: 'already_deleted' }));
          }
          return json(res, 409, {
            error: 'spend_not_found',
            status: st.status || 'failed',
            detail:
              'Could not confirm the 10 Coins charge for this transaction. Retry with the same id — you will not be charged twice if the first spend landed.',
            need: cost,
            have: st.have != null ? st.have : st.balance,
            balance: st.balance,
            cost,
            tier,
            wallet_user: st.wallet_user || rawUser,
            transactionId: spendIdem,
            postId: canonicalId
          });
        }
      } else {
        spend = await spendDeleteFc(rawUser, canonicalId, spendIdem, walletExtras);
      }
      if (!spend.ok) {
        const code = spend.error || 'spend_failed';
        const status =
          code === 'insufficient'
            ? 402
            : code === 'spend_timeout' || code === 'balance_unavailable' || code === 'sb_unavailable'
              ? 503
              : spend.status || 400;
        return json(res, status, {
          error: code,
          detail:
            spend.detail ||
            (code === 'balance_unavailable' || code === 'sb_unavailable'
              ? 'Could not verify Coins balance. Try again — no charge yet.'
              : null),
          need: spend.need ?? cost,
          have: spend.have != null ? spend.have : spend.balance,
          balance: spend.balance,
          cost,
          tier,
          wallet_user: spend.user || rawUser,
          source: spend.source || null,
          buyUrl: '/coins',
          transactionId: spendIdem,
          postId: canonicalId
        });
      }
      charged = cost;
    }
  }

  const delErr = await deletePostRow(canonicalId);
  if (delErr) {
    let refund = null;
    if (charged > 0 && spend && !spend.reused) {
      try {
        const refundUser = walletUser((spend && spend.user) || rawUser);
        if (spend.source === 'supabase') {
          // Restore Supabase wallet if that is where we charged.
          const client = sbClient();
          if (client) {
            const q = await client.from('coin_wallets').select('balance').eq('user_id', refundUser).maybeSingle();
            const bal = Number((q.data && q.data.balance) || 0) || 0;
            const upd = await client
              .from('coin_wallets')
              .update({ balance: bal + DELETE_COST_FC })
              .eq('user_id', refundUser)
              .select('balance')
              .maybeSingle();
            refund = {
              ok: !upd.error,
              balance: upd.data ? Number(upd.data.balance) : bal + DELETE_COST_FC,
              source: 'supabase'
            };
          } else {
            const bal = await sbWalletBalance(refundUser);
            const rest = await sbRest('/rest/v1/coin_wallets?user_id=eq.' + encodeURIComponent(refundUser), {
              method: 'PATCH',
              body: JSON.stringify({ balance: bal + DELETE_COST_FC })
            });
            refund = { ok: rest.ok, balance: bal + DELETE_COST_FC, source: 'supabase' };
          }
        } else {
          refund = await refundDeleteFc(refundUser, canonicalId);
        }
      } catch (e) {
        refund = { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    return json(res, 500, {
      error: 'delete_failed',
      detail: delErr.message || String(delErr),
      charged: refund && refund.ok ? 0 : charged,
      refunded: !!(refund && refund.ok),
      refund,
      tier,
      balance: (refund && refund.balance != null ? refund.balance : null) ?? (spend && spend.balance)
    });
  }

  // Best-effort cleanup with hard caps — never block the client past a few seconds.
  // (Full pin-board scans previously made this endpoint ~30s and mobile aborted.)
  // Media/R2 objects are NOT bulk-deleted here — ownership is not re-verified in this path.
  const pinCleanup = await withTimeout(
    retirePinsForDeletedPost(canonicalId),
    2500,
    { skipped: true, reason: 'pin_cleanup_timeout', mode: 'fast_invalidate' }
  );
  const residualCleanup = await withTimeout(
    purgePostResidualRows(canonicalId),
    8000,
    { skipped: true, reason: 'residual_purge_timeout' }
  );
  const cachePurge = await withTimeout(
    purgeDeletedPostCaches(canonicalId),
    1500,
    { skipped: true, reason: 'cache_purge_timeout' }
  );

  // Hint for Google Search Console Removals (manual): list the URL that must drop.
  const removalUrl = SITE + '/post/' + encodeURIComponent(String(canonicalId));

  if (freeOverride) {
    await withTimeout(
      recordModerationAudit({
        postId: canonicalId,
        admin: rawUser,
        reason: deleteReason,
        owner: row && row.username
      }),
      1500,
      null
    );
  }

  return json(res, 200, {
    ok: true,
    status: 'completed',
    postId: canonicalId,
    tier,
    free_deletion_enabled: freeDeletionEnabled(row),
    charged,
    reason: deleteReason,
    balance: spend && spend.balance,
    wallet_user: (spend && spend.user) || rawUser,
    source: (spend && spend.source) || null,
    free: !!freeOverride || charged === 0,
    reused: !!(spend && spend.reused),
    via_owner_token: !!tokenOk,
    auto_deleted: true,
    admin_notified: false,
    moderated: !!freeOverride,
    transactionId: spendIdem,
    pinCleanup,
    residualCleanup,
    cachePurge,
    removalUrl,
    gscHint: 'Request temporary removal for ' + removalUrl + ' in Google Search Console if it still appears in search.'
  });
}

// Allow slow CF wallet paths on Vercel without killing mid-charge.
try {
  module.exports.maxDuration = 60;
} catch (_) {}
