/**
 * Restricted words for anonymous publications.
 * POST actions: check | list_terms | admin_list | admin_upsert | admin_delete | admin_blocks
 * Auth for check: optional Supabase Bearer (registered users bypass).
 * Admin actions require CF admin Bearer.
 */
'use strict';

var rw = require('../lib/restricted-words');

var CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
var SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
var SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
var SB_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

var BOARD_TERMS = '__RESTRICTED_WORDS__';
var BOARD_BLOCKS = '__RESTRICTED_WORDS_BLOCKS__';
var TYPE_TERMS = 'restricted_words_config';
var TYPE_BLOCK = 'restricted_words_block';

var locks = new Map();

function json(res, code, body) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Vary', 'Origin');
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

function parseMsg(raw) {
  try {
    if (!raw) return null;
    if (typeof raw === 'object') return raw;
    return JSON.parse(String(raw));
  } catch (e) {
    return null;
  }
}

async function cfFetch(path, opts) {
  var r = await fetch(CF_API + path, opts);
  var j = await r.json().catch(function () {
    return {};
  });
  return { ok: r.ok, status: r.status, json: j };
}

async function fetchBoard(board) {
  var res = await cfFetch('/notifs?to=' + encodeURIComponent(board) + '&limit=800', {
    cache: 'no-store'
  });
  return (res.json && (res.json.notifications || res.json.notifs || res.json.data)) || [];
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

async function verifyAdminToken(token) {
  if (!token) return false;
  var res = await cfFetch('/admin/requests?limit=1', {
    headers: { Authorization: 'Bearer ' + token, Origin: SITE }
  });
  return !!(res.ok && res.json && res.json.ok !== false);
}

async function verifySupabaseBearer(req) {
  var token = bearerToken(req);
  if (!token || token.length < 20) return null;
  try {
    var r = await fetch(SB_URL + '/auth/v1/user', {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token },
      cache: 'no-store'
    });
    if (!r.ok) return null;
    var j = await r.json().catch(function () {
      return null;
    });
    if (!j || !j.id) return null;
    var meta = j.user_metadata || {};
    return {
      id: String(j.id),
      email: String(j.email || ''),
      username: String(meta.username || '')
        .replace(/[^a-zA-Z0-9_]/g, '')
        .slice(0, 40)
    };
  } catch (e) {
    return null;
  }
}

function sanitizeUsername(u) {
  return String(u || '')
    .replace(/^@/, '')
    .trim()
    .toLowerCase()
    .slice(0, 40);
}

function loadTermsFromRows(rows) {
  var best = null;
  var bestAt = 0;
  (rows || []).forEach(function (n) {
    if (!n) return;
    if (String(n.type || '') !== TYPE_TERMS && String(n.type || '') !== 'restricted_words') return;
    var msg = parseMsg(n.message);
    if (!msg || !Array.isArray(msg.terms)) return;
    var at = Number(msg.updated_at || n.created_at || 0) || 0;
    if (!best || at >= bestAt) {
      best = msg;
      bestAt = at;
    }
  });
  if (!best || !Array.isArray(best.terms) || !best.terms.length) {
    return rw.DEFAULT_TERMS.map(function (t) {
      return Object.assign({}, t);
    });
  }
  var out = [];
  best.terms.forEach(function (raw, i) {
    var rec = rw.normalizeTermRecord(raw, i);
    if (rec) out.push(rec);
  });
  return out.length
    ? out
    : rw.DEFAULT_TERMS.map(function (t) {
        return Object.assign({}, t);
      });
}

async function getTerms() {
  try {
    var rows = await fetchBoard(BOARD_TERMS);
    return loadTermsFromRows(rows);
  } catch (e) {
    return rw.DEFAULT_TERMS.map(function (t) {
      return Object.assign({}, t);
    });
  }
}

async function saveTerms(terms, adminUser) {
  var payload = {
    kind: TYPE_TERMS,
    terms: terms,
    updated_at: Date.now(),
    updated_by: adminUser || 'admin'
  };
  await postBoard(BOARD_TERMS, adminUser || 'admin', TYPE_TERMS, 'config', payload);
  return payload;
}

async function logBlock(entry) {
  try {
    await postBoard(BOARD_BLOCKS, entry.username || 'anon', TYPE_BLOCK, entry.matched_id || 'block', entry);
  } catch (e) {
    console.warn('restricted_words_log_block', e && e.message);
  }
}

function publicTerms(terms) {
  // Never expose inactive/internal lists to anonymous clients beyond what's needed.
  // Admin list returns full records; public check does not need the dictionary.
  return (terms || []).filter(function (t) {
    return t && t.active !== false;
  }).map(function (t) {
    return { id: t.id, term: t.term, active: true };
  });
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    return res.end();
  }

  try {
    if (req.method === 'GET') {
      var termsGet = await getTerms();
      return json(res, 200, {
        ok: true,
        terms: publicTerms(termsGet),
        message: rw.USER_MESSAGE
      });
    }

    if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

    var body = await readBody(req);
    var action = String(body.action || 'check').toLowerCase();

    if (action === 'check' || action === 'validate' || action === 'publish_check') {
      var authUser = await verifySupabaseBearer(req);
      var terms = await getTerms();
      var fields = {
        title: body.title,
        description: body.description != null ? body.description : body.desc,
        text: body.text,
        content: body.content,
        body: body.body,
        caption: body.caption,
        question: body.question,
        tags: body.tags || body.hashtags,
        subtitle: body.subtitle,
        note: body.note || body.notes,
        message: body.message
      };
      var result = rw.evaluatePublish(fields, terms, {
        authUser: authUser,
        username: sanitizeUsername(body.username || body.user)
      });
      if (result.blocked) {
        var blockEntry = {
          kind: TYPE_BLOCK,
          at: Date.now(),
          username: sanitizeUsername(body.username || (authUser && authUser.username) || 'anon') || 'anon',
          auth_user_id: authUser && authUser.id ? authUser.id : null,
          matched_term: result.matched_term,
          matched_id: result.matched_id,
          title: String(fields.title || '').slice(0, 120),
          snippet: rw.normalizeText(rw.collectPublishText(fields)).slice(0, 180)
        };
        // Fire-and-forget log; never delay the reject on board flaps.
        logBlock(blockEntry);
        return json(res, 403, {
          ok: false,
          error: 'restricted_term',
          message: rw.USER_MESSAGE,
          blocked: true,
          anonymous: true
        });
      }
      return json(res, 200, {
        ok: true,
        blocked: false,
        anonymous: !!result.anonymous,
        registered: !result.anonymous
      });
    }

    if (action === 'list_terms') {
      var termsList = await getTerms();
      return json(res, 200, { ok: true, terms: publicTerms(termsList), message: rw.USER_MESSAGE });
    }

    // —— Admin ——
    var adminTok = bearerToken(req) || String(body.admin_token || '');
    if (!(await verifyAdminToken(adminTok))) {
      return json(res, 401, { ok: false, error: 'admin_required' });
    }

    if (action === 'admin_list' || action === 'admin_get') {
      var all = await getTerms();
      return json(res, 200, { ok: true, terms: all, message: rw.USER_MESSAGE });
    }

    if (action === 'admin_upsert' || action === 'admin_save' || action === 'admin_add') {
      if (locks.get('terms')) return json(res, 429, { error: 'in_flight' });
      locks.set('terms', Date.now());
      try {
        var cur = await getTerms();
        var incoming = Array.isArray(body.terms) ? body.terms : [body.term || body];
        incoming.forEach(function (raw) {
          var rec = rw.normalizeTermRecord(raw);
          if (!rec) return;
          var idx = -1;
          for (var i = 0; i < cur.length; i++) {
            if (cur[i].id === rec.id || rw.termCompact(cur[i].term) === rw.termCompact(rec.term)) {
              idx = i;
              break;
            }
          }
          if (idx >= 0) cur[idx] = Object.assign({}, cur[idx], rec);
          else cur.push(rec);
        });
        await saveTerms(cur, 'admin');
        return json(res, 200, { ok: true, terms: cur });
      } finally {
        locks.delete('terms');
      }
    }

    if (action === 'admin_delete' || action === 'admin_remove') {
      if (locks.get('terms')) return json(res, 429, { error: 'in_flight' });
      locks.set('terms', Date.now());
      try {
        var curDel = await getTerms();
        var removeId = String(body.id || body.term_id || '').toLowerCase();
        var removeTerm = rw.termCompact(body.term || body.word || '');
        var next = curDel.filter(function (t) {
          if (removeId && t.id === removeId) return false;
          if (removeTerm && rw.termCompact(t.term) === removeTerm) return false;
          return true;
        });
        if (!next.length) {
          // Keep defaults rather than an empty deny-all/allow-all ambiguous config.
          next = rw.DEFAULT_TERMS.map(function (t) {
            return Object.assign({}, t);
          });
        }
        await saveTerms(next, 'admin');
        return json(res, 200, { ok: true, terms: next });
      } finally {
        locks.delete('terms');
      }
    }

    if (action === 'admin_set_active' || action === 'admin_toggle') {
      if (locks.get('terms')) return json(res, 429, { error: 'in_flight' });
      locks.set('terms', Date.now());
      try {
        var curT = await getTerms();
        var tid = String(body.id || body.term_id || rw.termCompact(body.term || '')).toLowerCase();
        var active = body.active !== false && body.active !== 0 && body.active !== '0' && body.active !== 'false';
        if (body.toggle) {
          // flip
          curT.forEach(function (t) {
            if (t.id === tid || rw.termCompact(t.term) === rw.termCompact(tid)) {
              active = !t.active;
            }
          });
        }
        curT = curT.map(function (t) {
          if (t.id === tid || rw.termCompact(t.term) === rw.termCompact(tid)) {
            return Object.assign({}, t, { active: !!active });
          }
          return t;
        });
        await saveTerms(curT, 'admin');
        return json(res, 200, { ok: true, terms: curT });
      } finally {
        locks.delete('terms');
      }
    }

    if (action === 'admin_blocks' || action === 'admin_list_blocks') {
      var blocks = [];
      try {
        var brows = await fetchBoard(BOARD_BLOCKS);
        (brows || []).forEach(function (n) {
          if (!n) return;
          if (String(n.type || '') !== TYPE_BLOCK && String(n.type || '') !== 'restricted_words_block') return;
          var msg = parseMsg(n.message) || {};
          blocks.push({
            at: Number(msg.at || n.created_at || 0) || 0,
            username: msg.username || n.from_username || 'anon',
            matched_term: msg.matched_term || '',
            matched_id: msg.matched_id || '',
            title: msg.title || '',
            snippet: msg.snippet || ''
          });
        });
      } catch (eB) {}
      blocks.sort(function (a, b) {
        return (b.at || 0) - (a.at || 0);
      });
      return json(res, 200, { ok: true, blocks: blocks.slice(0, 200) });
    }

    return json(res, 400, { error: 'unknown_action', action: action });
  } catch (e) {
    console.error('restricted-words api', e);
    return json(res, 500, {
      error: 'restricted_words_failed',
      message: String((e && e.message) || e).slice(0, 200)
    });
  }
};
