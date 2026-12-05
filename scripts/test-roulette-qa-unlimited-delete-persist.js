#!/usr/bin/env node
'use strict';
/**
 * Static + unit checks:
 * - QA unlimited plays only for allowlisted @mastermaster with verified bearer
 * - Pending task delete persistence (no resurrection via stale upsert / pull)
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
// Prefer live app.js (source of truth) over a possibly-stale versioned mono while iterating.
var appFile = path.join(root, 'app.js');
var versioned = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile) && fs.existsSync(versioned)) appFile = versioned;
var app = fs.readFileSync(appFile, 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— QA unlimited allowlist (server) ——
assert(api.includes('QA_UNLIMITED_PLAY_USERS'), 'QA username allowlist constant');
assert(api.includes('QA_UNLIMITED_PLAY_EMAILS'), 'QA email allowlist constant');
assert(api.includes("mastermaster"), 'allowlist includes mastermaster');
assert(api.includes('0788adm@gmail.com'), 'allowlist includes test email');
assert(api.includes('function isQaUnlimitedPlayUser'), 'isQaUnlimitedPlayUser helper');
assert(api.includes('verifySupabaseBearer(req)'), 'unlimited path verifies bearer');
assert(api.includes('applyQaUnlimitedSnapshot'), 'QA snapshot helper');
assert(api.includes('if (!qaUnlimited) await recordFreeUse'), 'QA spins do not burn free counters');
assert(api.includes('qa_unlimited: !!qaUnlimited') || api.includes('qa_unlimited:!!qaUnlimited') || api.includes('out.qa_unlimited'), 'responses expose qa_unlimited');
assert(!/QA_UNLIMITED_PLAY_USERS[\s\S]{0,200}anyone|all users/i.test(api), 'no public unlimited wording');

// Spoof guard: claimed user alone is insufficient
assert(api.includes('QA_UNLIMITED_PLAY_USERS.indexOf(claimed) < 0'), 'claimed user must be allowlisted');
assert(api.includes('auth.id'), 'requires authenticated identity');

// —— Delete persistence (server) ——
assert(api.includes('Never resurrect deleted/skipped/completed') || api.includes('status preserved'), 'upsert refuses to resurrect deleted');
assert(api.includes("priorStatus === 'deleted'") || api.includes("priorStatus==='deleted'"), 'deleted prior is sticky');
assert(api.includes("priorStatus === 'skipped'") || api.includes("priorStatus==='skipped'"), 'skipped prior is sticky');

// —— Client auth + delete ——
assert(app.includes('function getSbAccessTokenForGames'), 'client reads Supabase access token');
assert(app.includes("headers.Authorization='Bearer '+tok") || app.includes('Authorization:\'Bearer \'+tok'), 'apiGamePlay sends bearer');
assert(app.includes('__qaUnlimitedPlays'), 'client QA unlimited flag');
assert(app.includes('QA unlimited plays'), 'roulette UI labels QA unlimited');
assert(app.includes("action:'upsert_pending_task'") && app.includes("status:'deleted'"), 'delete fallback upserts deleted status');
assert(app.includes('user_delete_resync') || app.includes('redelete'), 'pull re-asserts local deletes on server');
assert(app.includes('Never revive deleted/skipped') || app.includes('isInactiveGameTaskStatus(existing.status)'), 'assignGameTask does not revive deleted');

// —— Unit: sticky terminal merge ——
function isInactive(st) {
  return st === 'completed' || st === 'skipped' || st === 'deleted';
}
function upsertMerge(prior, incoming) {
  var priorStatus = String(prior.status || '');
  var nextStatus = String(incoming.status || priorStatus || 'assigned');
  if ((priorStatus === 'deleted' || priorStatus === 'skipped') && nextStatus !== priorStatus) {
    return { ignored: true, task: prior };
  }
  if (priorStatus === 'completed' && nextStatus !== 'completed') {
    return { ignored: true, task: prior };
  }
  return { ignored: false, task: Object.assign({}, prior, incoming, { status: nextStatus }) };
}

var deleted = { id: 't1', status: 'deleted', updatedAt: 100 };
var resurrect = upsertMerge(deleted, { id: 't1', status: 'assigned', updatedAt: 200 });
assert(resurrect.ignored === true && resurrect.task.status === 'deleted', 'unit: upsert cannot resurrect deleted');

var skipped = { id: 't2', status: 'skipped', updatedAt: 100 };
assert(upsertMerge(skipped, { status: 'accepted' }).ignored === true, 'unit: upsert cannot un-skip');

var active = { id: 't3', status: 'assigned', updatedAt: 100 };
var delNow = upsertMerge(active, { status: 'deleted', updatedAt: 200 });
assert(delNow.ignored === false && delNow.task.status === 'deleted', 'unit: active can become deleted');

function pullMerge(local, remote) {
  var localSt = String(local.status || '');
  var remoteSt = String(remote.status || '');
  if (localSt === 'deleted' || localSt === 'skipped') {
    if (remoteSt !== localSt) return Object.assign({}, remote, local, { status: localSt });
  }
  if (Number(remote.updatedAt || 0) >= Number(local.updatedAt || 0)) {
    return Object.assign({}, local, remote);
  }
  return local;
}
var kept = pullMerge(
  { id: 't4', status: 'deleted', updatedAt: 500 },
  { id: 't4', status: 'assigned', updatedAt: 100 }
);
assert(kept.status === 'deleted', 'unit: local deleted wins over stale remote assigned');

console.log('\nRoulette QA unlimited + delete persistence checks passed');
