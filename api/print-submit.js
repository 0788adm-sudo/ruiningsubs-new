// Secure Street Print intake.
// Frontend must call this endpoint — do not trust browser-only payment flags.
// Atomic FC flow: create the Admin print request FIRST, then charge package Coins
// (Normal $40 = 350 Coins, Premium $50 = 450 Coins).
// If charge fails, the request stays unpaid (not "paid") and Coins are not deducted.
// Throne orders are always Pending Payment Verification until an admin reviews the screenshot.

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
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';
const PRINT_FC_COST = Number(process.env.PRINT_FC_COST || 350);
const PRINT_FC_COST_PREMIUM = Number(process.env.PRINT_FC_COST_PREMIUM || 450);
const PRINT_FC_COST_WOMEN = Number(process.env.PRINT_FC_COST_WOMEN || 700);
const ALLOWED_PROOF_HOSTS = (
  process.env.PRINT_PROOF_HOSTS ||
  'pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev,ruiningsubs-api.0788adm.workers.dev,snlpdolzhzcbbdyxqlnb.supabase.co,www.ruiningsubs.com,ruiningsubs.com,www.ruinexpose.com,ruinexpose.com'
).split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);

// In-process idempotency + double-click locks (best-effort on serverless).
var recentOrders = new Map();
var locks = new Map();

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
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
  return String(u || '').replace(/^@/, '').trim().slice(0, 40);
}

function isHttpsUrl(u) {
  try {
    var x = new URL(String(u || ''));
    return x.protocol === 'https:';
  } catch (e) {
    return false;
  }
}

function hostAllowed(u) {
  try {
    var h = new URL(String(u)).hostname.toLowerCase();
    return ALLOWED_PROOF_HOSTS.some(function (allowed) {
      return h === allowed || h.endsWith('.' + allowed);
    });
  } catch (e) {
    return false;
  }
}

function validOrderCode(code) {
  return /^PR-[A-Z0-9]{4,16}$/i.test(String(code || ''));
}

function cleanPhotos(arr) {
  if (!Array.isArray(arr)) return [];
  var out = [];
  for (var i = 0; i < arr.length; i++) {
    var u = String(arr[i] || '').trim();
    if (!isHttpsUrl(u)) continue;
    if (/^data:/i.test(u)) continue;
    out.push(u);
    if (out.length > 5) break;
  }
  return out;
}

var PRINT_PACKAGES = {
  normal: { id: 'normal', label: 'NORMAL', price: 40, coins: PRINT_FC_COST },
  premium: { id: 'premium', label: 'PREMIUM', price: 50, coins: PRINT_FC_COST_PREMIUM },
  women: { id: 'women', label: 'WOMEN', price: 80, coins: PRINT_FC_COST_WOMEN }
};

function printFcCost(pack) {
  var coins = Number(pack && pack.coins);
  if (coins === coins && coins > 0) return coins;
  if (pack && String(pack.id || '') === 'premium') return PRINT_FC_COST_PREMIUM;
  if (pack && String(pack.id || '') === 'women') return PRINT_FC_COST_WOMEN;
  return PRINT_FC_COST;
}

function parsePrintPackage(body) {
  var raw = String(
    (body && (body.package || body.package_id || body.pack || body.packageId)) || ''
  ).trim().toLowerCase();
  if (raw === 'vip') return null;
  if (PRINT_PACKAGES[raw]) return PRINT_PACKAGES[raw];
  var priceHint = Number(body && (body.package_price || body.packagePrice || body.price));
  if (priceHint === 40) return PRINT_PACKAGES.normal;
  if (priceHint === 50) return PRINT_PACKAGES.premium;
  if (priceHint === 80) return PRINT_PACKAGES.women;
  return null;
}

function parsePublishPreference(body) {
  var raw = String(
    (body && (body.publish_public != null ? body.publish_public : body.publication_preference)) || ''
  ).trim().toLowerCase();
  if (raw === 'yes' || raw === 'true' || raw === '1' || raw === 'public') return 'yes';
  if (raw === 'no' || raw === 'false' || raw === '0' || raw === 'private') return 'no';
  return '';
}

function cleanContact(v, max) {
  return String(v || '').trim().slice(0, max || 180);
}

async function cfFetch(path, opts, timeoutMs) {
  var ms = timeoutMs == null ? 20000 : Number(timeoutMs) || 20000;
  var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = null;
  if (ctrl) timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms);
  try {
    var init = Object.assign({ cache: 'no-store' }, opts || {});
    if (ctrl) init.signal = ctrl.signal;
    var r = await fetch(CF_API + path, init);
    var j = await r.json().catch(function () { return {}; });
    return { ok: r.ok, status: r.status, json: j };
  } catch (e) {
    return {
      ok: false,
      status: 0,
      json: { error: 'cf_timeout', detail: String((e && e.message) || e || 'timeout') }
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function findLedgerPrintSpend(user, orderCode, minCoins) {
  var need = Number(minCoins);
  if (!(need === need && need > 0)) need = 1;
  var res = await cfFetch('/wallet/ledger?user=' + encodeURIComponent(user));
  var rows = (res.json && res.json.ledger) || [];
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i] || {};
    if (String(row.kind || '') !== 'spend') continue;
    if (String(row.action || '') !== 'print') continue;
    if (String(row.ref_id || row.ref || '') !== String(orderCode)) continue;
    if (Number(row.coins || 0) < need) continue;
    return row;
  }
  return null;
}

async function getBalance(user) {
  var res = await cfFetch('/wallet?user=' + encodeURIComponent(user), null, 12000);
  if (!res.ok && res.json && res.json.error) return { ok: false, balance: 0, error: res.json.error };
  return {
    ok: true,
    balance: Number((res.json && (res.json.balance != null ? res.json.balance : res.json.coins)) || 0) || 0
  };
}

async function spendPrintFc(user, orderCode, cost) {
  cost = Number(cost) || PRINT_FC_COST;
  var existing = await findLedgerPrintSpend(user, orderCode, cost);
  if (existing) return { ok: true, reused: true, ledger: existing };

  var prior = await findLedgerPrintSpend(user, orderCode, 1);
  if (prior && Number(prior.coins || 0) < cost) {
    return {
      ok: false,
      error: 'fc_undercharged',
      balance: null,
      charged: Number(prior.coins || 0) || 0
    };
  }

  var res = await cfFetch('/wallet', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      user: user,
      spend: cost,
      action: 'print',
      ref: orderCode
    })
  }, 20000);

  if (res.json && res.json.ok) {
    var ledger = await findLedgerPrintSpend(user, orderCode, 1);
    if (ledger && Number(ledger.coins || 0) < cost) {
      return {
        ok: false,
        error: 'fc_undercharged',
        balance: res.json.balance,
        charged: Number(ledger.coins || 0) || 0
      };
    }
    return { ok: true, reused: false, spend: res.json, balance: res.json.balance, ledger: ledger };
  }

  var err = String((res.json && (res.json.error || res.json.message)) || '');
  if (/insufficient|not enough|balance/i.test(err) || res.status === 402 || res.status === 400) {
    return {
      ok: false,
      error: 'insufficient',
      balance: Number((res.json && res.json.balance) || 0) || 0
    };
  }
  return {
    ok: false,
    error: err || 'fc_spend_failed',
    balance: res.json && res.json.balance
  };
}

async function findIdempotentPrint(orderCode) {
  var res = await cfFetch(
    '/notifs?to=' + encodeURIComponent('__PRINT_IDEMP__'),
    null,
    10000
  );
  var rows = (res.json && (res.json.notifs || res.json.notifications)) || [];
  for (var i = 0; i < rows.length; i++) {
    var n = rows[i] || {};
    if (String(n.post_id || '') !== String(orderCode)) continue;
    try {
      var msg = typeof n.message === 'string' ? JSON.parse(n.message || '{}') : (n.message || {});
      if (msg && msg.ok && msg.order_code) return msg;
    } catch (e) {}
  }
  return null;
}

async function saveIdempotentPrint(orderCode, out) {
  await cfFetch('/notifs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      to: '__PRINT_IDEMP__',
      to_username: '__PRINT_IDEMP__',
      from: out.user || 'system',
      from_username: out.user || 'system',
      type: 'print_idem',
      post_id: orderCode,
      message: JSON.stringify(out),
      created_at: new Date().toISOString(),
      read: false
    })
  }, 10000).catch(function () { return null; });
}

function parseRequestPayload(req) {
  if (!req) return {};
  var raw = req.payload;
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try { return JSON.parse(raw || '{}') || {}; } catch (e) { return {}; }
  }
  return {};
}

function cfQueueUserId(user, orderCode) {
  // Live Worker collapses pending print_request rows by user_id and returns
  // duplicate:true with the OLD payload. Namespace by order code so each
  // submission creates a real Admin row. Real identity stays in payload.author.
  return String(user || 'anon').slice(0, 24) + '#' + String(orderCode || '').slice(0, 16);
}

async function createCfPrintRequest(payload, expectedOrderCode) {
  var attemptPayload = Object.assign({}, payload || {});
  var attempts = 0;
  while (attempts < 3) {
    attempts += 1;
    var res = await cfFetch('/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify(attemptPayload)
    }, 20000);
    if (!res.ok || res.json.ok === false) {
      throw new Error((res.json && (res.json.error || res.json.message)) || ('CF request HTTP ' + res.status));
    }
    var req = res.json.request || res.json;
    var gotCode = String((parseRequestPayload(req).order_code) || '');
    var wantCode = String(expectedOrderCode || (attemptPayload.payload && attemptPayload.payload.order_code) || '');
    var isDup = !!res.json.duplicate;
    if (!isDup && (!wantCode || gotCode === wantCode)) {
      return { request: req, duplicate: false, attempts: attempts };
    }
    // Worker reused an older pending row for this user — retry with a fresher unique key.
    attemptPayload.user_id = cfQueueUserId(
      String(attemptPayload.user_id || 'print').split('#')[0],
      wantCode + 'X' + attempts + Date.now().toString(36).slice(-3).toUpperCase()
    );
    attemptPayload.label = String(attemptPayload.label || 'PRINT') + ' ·' + attempts;
  }
  throw new Error('cf_print_duplicate_collapsed');
}

async function persistPrintSbNotif(to, order, message) {
  if (!SB_URL || !SB_KEY) return false;
  try {
    var r = await fetch(SB_URL + '/rest/v1/notifications', {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({
        to_username: to,
        from_username: order.user || 'system',
        type: 'print_order',
        message: String(message || '').slice(0, 500),
        read: false,
        created_at: new Date().toISOString()
      }),
      cache: 'no-store'
    });
    return !!r.ok;
  } catch (_) {
    return false;
  }
}

async function notifyMastersan(order) {
  var message =
    '🖨️ NEW PRINT ORDER\n\n' +
    'Order: ' + order.order_code + '\n' +
    'User: @' + order.user + '\n' +
    'Package: ' + (order.package_label || 'n/a') + (order.package_price != null ? (' · $' + order.package_price) : '') + '\n' +
    'Exposed by: ' + (order.exposed_by || 'n/a') + '\n' +
    'Publish: ' + (order.publish_label || 'n/a') + '\n' +
    'Payment: ' + order.payment_label + '\n' +
    'Status: ' + order.status_label + '\n' +
    'Photos: ' + order.photo_count + '\n\n' +
    'New print request received.\n' +
    'Open Admin → Requests → Print · ' + (order.request_id || order.order_code);

  // mastersan inbox reads Supabase; CF /notifs is the backup channel.
  var aliases = ['mastersan', 'MasterSan', 'mastersan01', 'admin'];
  for (var i = 0; i < aliases.length; i++) {
    await cfFetch('/notifs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE },
      body: JSON.stringify({
        to: aliases[i],
        to_username: aliases[i],
        from: order.user,
        from_username: order.user,
        type: 'print_order',
        post_id: order.request_id || '',
        message: message
      })
    }, 8000).catch(function () { return null; });
    await persistPrintSbNotif(aliases[i], order, message);
  }
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
    return res.end();
  }
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method_not_allowed' });

  var idem = '';
  try {
    var body = await readBody(req);
    var orderCode = String(body.order_code || body.orderCode || '').trim().toUpperCase();
    var user = normUser(body.user || body.username || body.author || 'anon');
    var name = String(body.name || '').trim().slice(0, 120);
    var socials = String(body.socials || '').trim().slice(0, 800);
    var age = String(body.age || '').trim().slice(0, 40);
    var city = String(body.city || '').trim().slice(0, 80);
    var pack = parsePrintPackage(body);
    var exposedBy = String(body.exposed_by || body.exposedBy || '').trim().toLowerCase();
    if (pack && pack.id === 'women') exposedBy = 'women';
    else if (pack && (pack.id === 'normal' || pack.id === 'premium') && exposedBy !== 'women') exposedBy = exposedBy === 'men' ? 'men' : (exposedBy || 'men');
    if (pack && pack.id === 'women' && exposedBy !== 'women') pack = null;
    if (pack && (pack.id === 'normal' || pack.id === 'premium') && exposedBy === 'women') pack = null;
    var publishPref = parsePublishPreference(body);
    var contactEmail = cleanContact(body.contact_email || body.email, 180);
    var contactTelegram = cleanContact(body.contact_telegram || body.telegram, 180);
    var contactOther = cleanContact(body.contact_other || body.other_contact, 180);
    var rawPhotos = Array.isArray(body.photos) ? body.photos : [];
    if (rawPhotos.length > 5) {
      return json(res, 400, {
        ok: false,
        error: 'invalid_photo_count',
        message: 'Maximum 5 flyer photos (got ' + rawPhotos.length + ')'
      });
    }
    var photos = cleanPhotos(rawPhotos);
    var paymentMethod = String(body.payment_method || body.paid_via || '').toLowerCase();
    var paymentProof = String(body.payment_proof || body.proof || '').trim();
    idem = String(
      (req.headers && (req.headers['idempotency-key'] || req.headers['Idempotency-Key'])) || orderCode
    ).trim().toUpperCase();

    if (!validOrderCode(orderCode)) {
      return json(res, 400, { ok: false, error: 'invalid_order_code', message: 'Order code PR-XXXX is required' });
    }
    if (!name) {
      return json(res, 400, {
        ok: false,
        error: 'name_required',
        message: 'Name / @ / Telegram is required'
      });
    }
    if (!pack) {
      return json(res, 400, {
        ok: false,
        error: 'package_required',
        message: 'Select a print package (Normal $40, Premium $50, or Women $80)'
      });
    }
    if (!publishPref) {
      return json(res, 400, {
        ok: false,
        error: 'publication_preference_required',
        message: 'Choose whether your content may be published publicly'
      });
    }
    if (publishPref === 'no' && !contactEmail && !contactTelegram && !contactOther) {
      return json(res, 400, {
        ok: false,
        error: 'private_contact_required',
        message: 'Private orders need at least one contact (email, Telegram, or other)'
      });
    }
    if (publishPref === 'yes') {
      contactEmail = '';
      contactTelegram = '';
      contactOther = '';
    }
    if (photos.length < 1 || photos.length > 5) {
      return json(res, 400, {
        ok: false,
        error: 'invalid_photo_count',
        message: 'Send between 1 and 5 flyer photos (got ' + photos.length + ')'
      });
    }

    if (recentOrders.has(idem)) {
      return json(res, 200, Object.assign({ ok: true, deduped: true }, recentOrders.get(idem)));
    }

    var prior = await findIdempotentPrint(orderCode);
    if (prior && prior.ok) {
      recentOrders.set(idem, prior);
      return json(res, 200, Object.assign({ ok: true, deduped: true }, prior));
    }

    if (locks.get(idem)) {
      return json(res, 409, {
        ok: false,
        error: 'in_progress',
        message: 'This print order is already being processed — wait a moment'
      });
    }
    locks.set(idem, Date.now());

    var paidVia = '';
    var amountLabel = '';
    var paymentStatus = 'pending';
    var statusLabel = 'Pending';
    var fcMeta = null;
    var fcCost = printFcCost(pack);
    var wantFc = paymentMethod === 'fc' || paymentMethod === 'coins' || paymentMethod === 'fag';
    var wantThrone = paymentMethod === 'throne' || paymentMethod === 'throne_proof' || paymentMethod === 'manual';

    if (wantFc) {
      var bal = await getBalance(user);
      if (!bal.ok || Number(bal.balance || 0) < fcCost) {
        locks.delete(idem);
        return json(res, 402, {
          ok: false,
          error: 'insufficient_fc',
          message: 'Not enough Coins (need ' + fcCost + ' for ' + pack.label + ' $' + pack.price + ')',
          balance: Number(bal.balance || 0) || 0,
          need: fcCost,
          package: pack.id
        });
      }
      paidVia = 'fc';
      amountLabel = fcCost + ' Coins';
      paymentStatus = 'pending';
      statusLabel = 'Pending';
    } else if (wantThrone) {
      if (!paymentProof || !isHttpsUrl(paymentProof)) {
        locks.delete(idem);
        return json(res, 402, {
          ok: false,
          error: 'payment_proof_required',
          message: 'Upload a Throne payment screenshot before sending'
        });
      }
      if (!hostAllowed(paymentProof)) {
        locks.delete(idem);
        return json(res, 400, {
          ok: false,
          error: 'payment_proof_host_blocked',
          message: 'Payment screenshot must be uploaded through the site'
        });
      }
      paidVia = 'throne_proof';
      // Package price is metadata for admin review; Throne proof still needs manual verification.
      amountLabel = '$' + pack.price;
      // Never auto-verify Throne screenshots — admin reviews manually.
      paymentStatus = 'pending_payment_verification';
      statusLabel = 'Pending Payment Verification';
    } else {
      locks.delete(idem);
      return json(res, 402, {
        ok: false,
        error: 'payment_required',
        message: 'Pay ' + printFcCost(pack) + ' Coins or upload a Throne payment screenshot'
      });
    }

    var requestPayload = {
      name: name,
      age: age,
      city: city,
      socials: socials,
      photos: photos,
      payment_proof: paidVia === 'throne_proof' ? paymentProof : '',
      order_code: orderCode,
      paid_via: paidVia,
      payment_status: paymentStatus,
      amount: amountLabel,
      author: user,
      user_id: user,
      consent: true,
      photo_count: photos.length,
      submitted_via: 'api/print-submit',
      coins_charged: false,
      package: pack.id,
      package_id: pack.id,
      package_label: pack.label,
      package_price: pack.price,
      package_coins: fcCost,
      exposed_by: exposedBy || (pack.id === 'women' ? 'women' : 'men'),
      publish_public: publishPref,
      publication_preference: publishPref,
      publication_authorized: publishPref === 'yes',
      publication_scope: 'reaction_compilations_and_print_uses_explained_on_page',
      contact_email: contactEmail,
      contact_telegram: contactTelegram,
      contact_other: contactOther,
      created_at: new Date().toISOString()
    };

    // 1) Persist the order BEFORE charging Coins so a failed create never drains the wallet.
    // CF queue user_id is namespaced by order code to bypass Worker pending-row dedupe by user.
    var created = await createCfPrintRequest({
      kind: 'print_request',
      user_id: cfQueueUserId(user, orderCode),
      amount: amountLabel,
      coins: wantFc ? fcCost : 0,
      provider: paidVia,
      label: 'PRINT ' + pack.label + ' ' + orderCode + (String(name).indexOf('TEST') === 0 ? ' TEST' : ''),
      payload: requestPayload
    }, orderCode);

    var cfReq = created && created.request ? created.request : created;
    var requestId = cfReq && cfReq.id ? String(cfReq.id) : '';
    if (!requestId) throw new Error('cf_print_missing_id');

    // 2) Charge Coins only after the Admin row exists.
    if (wantFc) {
      var spend = await spendPrintFc(user, orderCode, fcCost);
      if (!spend.ok) {
        locks.delete(idem);
        return json(res, 402, {
          ok: false,
          error: spend.error === 'insufficient' ? 'insufficient_fc' : 'fc_payment_failed',
          message: spend.error === 'insufficient'
            ? ('Not enough Coins (need ' + fcCost + ')')
            : (spend.error === 'fc_undercharged'
              ? ('Coin charge did not match ' + pack.label + ' (' + fcCost + ' Coins) — order saved as unpaid for admin review')
              : 'Could not charge Coins — order saved as unpaid for admin review'),
          balance: spend.balance,
          request_id: requestId,
          order_code: orderCode,
          payment_status: 'pending_payment',
          coins_charged: false
        });
      }
      fcMeta = { reused: !!spend.reused, ledger: spend.ledger || null, spend: spend.spend || null };
      requestPayload.coins_charged = true;
      requestPayload.payment_status = 'pending';
      paymentStatus = 'pending';
      statusLabel = 'Pending';
    }

    var out = {
      ok: true,
      order_code: orderCode,
      request_id: requestId,
      status: 'submitted',
      payment_status: paymentStatus,
      paid_via: paidVia,
      amount: amountLabel,
      photo_count: photos.length,
      user: user,
      package: pack.id,
      package_label: pack.label,
      package_price: pack.price,
      package_coins: fcCost,
      publish_public: publishPref,
      coins_charged: !!(wantFc && requestPayload.coins_charged),
      fc: fcMeta
    };

    recentOrders.set(idem, out);
    setTimeout(function () { recentOrders.delete(idem); }, 15 * 60 * 1000);
    await saveIdempotentPrint(orderCode, out);

    await notifyMastersan({
      order_code: orderCode,
      user: user,
      package_label: pack.label,
      package_price: pack.price,
      exposed_by: exposedBy || (pack.id === 'women' ? 'women' : 'men'),
      publish_label: publishPref === 'yes' ? 'YES (authorized)' : 'NO (private)',
      payment_label: wantFc
        ? (fcCost + ' Coins · ' + pack.label + ' $' + pack.price)
        : ('Throne $' + pack.price + ' (manual verify)'),
      status_label: statusLabel,
      photo_count: photos.length,
      request_id: requestId
    });

    locks.delete(idem);
    return json(res, 200, out);
  } catch (e) {
    if (idem) locks.delete(idem);
    return json(res, 500, {
      ok: false,
      error: 'print_submit_failed',
      message: String((e && e.message) || e || 'error')
    });
  }
};
