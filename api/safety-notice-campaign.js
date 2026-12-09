/**
 * Safety Notice 72h campaign — registered-user sync.
 * Stores campaign_start / last_shown_at / display_count per username on the
 * CF notifs board (__SAFETY_NOTICE_CAMPAIGN__). Does not touch profiles,
 * auth, payments, or posts.
 */
'use strict';

var campaign = require('../lib/safety-notice-campaign');

var CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
var SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
var BOARD = '__SAFETY_NOTICE_CAMPAIGN__';
var TYPE = 'safety_notice_campaign';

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
  return String(u || '')
    .replace(/^@/, '')
    .trim()
    .toLowerCase()
    .slice(0, 40);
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

async function fetchBoard() {
  var res = await cfFetch('/notifs?to=' + encodeURIComponent(BOARD) + '&limit=800', {
    cache: 'no-store'
  });
  return (res.json && (res.json.notifications || res.json.notifs || res.json.data)) || [];
}

function findUserState(rows, user) {
  user = normUser(user);
  var best = null;
  var bestAt = 0;
  (rows || []).forEach(function (n) {
    if (!n) return;
    if (String(n.type || '') !== TYPE && String(n.type || '') !== 'safety_notice') return;
    var msg = parseMsg(n.message);
    if (!msg || String(msg.campaign_id || '') !== campaign.CAMPAIGN_ID) return;
    var u = normUser(msg.username || msg.user || n.from_username || n.post_id);
    if (u !== user) return;
    var at = Number(msg.updated_at || msg.last_shown_at || n.created_at || 0) || 0;
    if (!best || at >= bestAt) {
      best = msg;
      bestAt = at;
    }
  });
  return best;
}

async function writeState(user, state) {
  var payload = Object.assign({}, state, {
    kind: TYPE,
    username: user,
    updated_at: Date.now()
  });
  return cfFetch('/notifs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: SITE },
    body: JSON.stringify({
      board: BOARD,
      to_username: BOARD,
      from_username: user,
      type: TYPE,
      post_id: user,
      message: JSON.stringify(payload)
    })
  });
}

function publicState(state, now) {
  now = Number(now) || Date.now();
  state = campaign.normalizeState(state, now);
  var decision = campaign.shouldShow(state, now);
  return {
    ok: true,
    campaign_id: campaign.CAMPAIGN_ID,
    campaign_start: state.campaign_start,
    last_shown_at: state.last_shown_at,
    display_count: state.display_count,
    max_displays: campaign.MAX_DISPLAYS,
    interval_ms: campaign.INTERVAL_MS,
    duration_ms: campaign.DURATION_MS,
    ended: campaign.campaignEnded(state, now),
    should_show: !!decision.show,
    reason: decision.reason,
    wait_ms: decision.wait_ms || 0
  };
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
      var qUser = normUser(req.query && (req.query.user || req.query.username));
      if (!qUser) return json(res, 400, { error: 'user_required' });
      var nowGet = Date.now();
      var rowsGet = [];
      try {
        rowsGet = await fetchBoard();
      } catch (eBoard) {
        console.warn('safety_notice_board_get', eBoard && eBoard.message);
      }
      var found = findUserState(rowsGet, qUser);
      var stateGet = campaign.normalizeState(found, nowGet);
      // Persist first touch so campaign_start is sticky across devices.
      if (!found) {
        try {
          await writeState(qUser, stateGet);
        } catch (eWrite) {
          console.warn('safety_notice_seed', eWrite && eWrite.message);
        }
      }
      return json(res, 200, Object.assign(publicState(stateGet, nowGet), { user: qUser }));
    }

    if (req.method !== 'POST') return json(res, 405, { error: 'method_not_allowed' });

    var body = await readBody(req);
    var user = normUser(body.user || body.username || body.from_username);
    if (!user) return json(res, 401, { error: 'login_required' });
    var action = String(body.action || 'mark_shown').toLowerCase();
    var now = Date.now();

    if (locks.get(user)) {
      return json(res, 429, { error: 'in_flight', message: 'Campaign update already in progress' });
    }
    locks.set(user, Date.now());

    try {
      var rows = [];
      try {
        rows = await fetchBoard();
      } catch (eBoard2) {
        console.warn('safety_notice_board_post', eBoard2 && eBoard2.message);
      }
      var existing = findUserState(rows, user);
      var state = campaign.normalizeState(existing, now);

      if (action === 'sync' || action === 'get') {
        if (body.state && typeof body.state === 'object') {
          state = campaign.mergeStates(state, body.state, now);
        }
        try {
          await writeState(user, state);
        } catch (eSync) {
          console.warn('safety_notice_sync_write', eSync && eSync.message);
        }
        return json(res, 200, Object.assign(publicState(state, now), { user: user, action: 'sync' }));
      }

      if (action === 'mark_shown' || action === 'shown' || action === 'close') {
        var marked = campaign.markShown(state, now);
        if (!marked.ok) {
          return json(
            res,
            200,
            Object.assign(publicState(marked.state, now), {
              user: user,
              action: action,
              marked: false,
              mark_reason: marked.reason
            })
          );
        }
        try {
          await writeState(user, marked.state);
        } catch (eMark) {
          console.warn('safety_notice_mark_write', eMark && eMark.message);
        }
        return json(
          res,
          200,
          Object.assign(publicState(marked.state, now), {
            user: user,
            action: action,
            marked: true,
            mark_reason: marked.reason
          })
        );
      }

      return json(res, 400, { error: 'unknown_action', action: action });
    } finally {
      locks.delete(user);
    }
  } catch (e) {
    console.error('safety-notice-campaign api', e);
    return json(res, 500, {
      error: 'safety_notice_failed',
      message: String((e && e.message) || e).slice(0, 200)
    });
  }
};
