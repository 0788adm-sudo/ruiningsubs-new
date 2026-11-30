#!/usr/bin/env node
/**
 * Static + unit guards for Removal Requests, Games Requests, Coins pack spend,
 * and America/Bogota admin timestamps.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');

function assert(c, m) {
  if (!c) throw new Error('FAIL · ' + m);
  console.log('PASS · ' + m);
}

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
const appPath = path.join(root, 'app.' + build.build + '.js');
const app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
const code = html + '\n' + app;
const removal = fs.readFileSync(path.join(root, 'api/removal-request.js'), 'utf8');
const gamePlay = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
const gamePack = fs.readFileSync(path.join(root, 'api/game-pack-request.js'), 'utf8');
const mig = fs.readFileSync(path.join(root, 'migrations/20261130_game_pack_requests.sql'), 'utf8');
const vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');

// —— Removal Requests ——
assert(removal.indexOf('__adminTokenCache') >= 0, 'admin token cache for CF verify');
assert(removal.indexOf("verified === 'soft'") >= 0 || removal.indexOf('cf_soft') >= 0, 'soft admin accept when CF verify times out');
assert(removal.indexOf('content_removal_status') >= 0, 'status overlay via INSERT (no RLS UPDATE)');
assert(removal.indexOf('idempotency_key') >= 0, 'removal idempotency key');
assert(removal.indexOf('listReportsMirrors') >= 0, 'reports mirror listing');
assert(code.indexOf('formatAdminBogotaDateTime') >= 0, 'Bogota formatter');
assert(code.indexOf('Arrived (Colombia)') >= 0, 'Colombia label on removal cards');
assert(code.indexOf('loadFreeRemovalsFromReports') >= 0 || code.indexOf("from_user','content_removal'") >= 0 || code.indexOf('from_user","content_removal"') >= 0 || code.indexOf("eq('from_user','content_removal')") >= 0, 'SB reports fallback for admin list');
assert(code.indexOf('idempotency_key:idemKey') >= 0, 'client sends removal idempotency key');

// —— Games Requests ——
assert(html.indexOf('data-asec="gamesreq"') >= 0, 'Games Requests admin tab');
assert(html.indexOf('id="asec-gamesreq"') >= 0, 'Games Requests section');
assert(html.indexOf('id="admin-games-request-list"') >= 0, 'Games Requests list container');
assert(code.indexOf('renderAdminGamesRequests') >= 0, 'Games Requests renderer');
assert(code.indexOf('approveAdminGamesRequest') >= 0, 'approve handler');
assert(code.indexOf('rejectAdminGamesRequest') >= 0, 'reject handler');
assert(code.indexOf('/api/game-pack-request') >= 0, 'client posts to game-pack-request API');
assert(gamePack.indexOf("from_user: 'game_pack_request'") >= 0 || gamePack.indexOf('game_pack_request') >= 0, 'durable reports from_user');
assert(gamePack.indexOf("action === 'approve'") >= 0, 'approve action');
assert(gamePack.indexOf("action === 'reject'") >= 0, 'reject action');
assert(gamePack.indexOf('idempotency_key') >= 0, 'games request idempotency');
assert(mig.indexOf('CREATE TABLE IF NOT EXISTS public.game_pack_requests') >= 0, 'migration for dedicated table');
assert(vercel.indexOf('api/game-pack-request.js') >= 0, 'vercel maxDuration for game-pack-request');

// claimGamePackPaid must require API ok
(function () {
  var start = code.indexOf('async function claimGamePackPaid');
  var end = code.indexOf('window.claimGamePackPaid=claimGamePackPaid', start);
  assert(start >= 0 && end > start, 'claimGamePackPaid located');
  var block = code.slice(start, end);
  assert(block.indexOf('/api/game-pack-request') >= 0, 'claim uses durable API');
  assert(block.indexOf('PAYMENT UNDER REVIEW') >= 0, 'under review toast after success');
  assert(block.indexOf('Could not save payment request') >= 0 || block.indexOf('not saved') >= 0, 'error when persist fails');
})();

// —— Coins multi-wallet ——
assert(gamePlay.indexOf('walletUserCandidates') >= 0, 'wallet case candidates');
assert(gamePlay.indexOf('resolveWalletBalance') >= 0, 'resolve wallet balance');
assert(gamePlay.indexOf('wallet_user') >= 0, 'buy_pack accepts wallet_user');
assert(gamePlay.indexOf('MasterSan') >= 0 || gamePlay.indexOf('case-sensitive') >= 0, 'documents CF case sensitivity');
assert(code.indexOf('wallet_user') >= 0, 'client sends wallet_user');
assert(code.indexOf('__fcWalletUser') >= 0, 'client tracks funded wallet key');

// Coins vs external separation
assert(gamePack.indexOf('Coins pack buys must use') >= 0 || gamePack.indexOf('Coins purchases') >= 0, 'docs: coins separate from games requests');
assert(html.indexOf('Coins purchases credit instantly') >= 0 || html.indexOf('Coins purchases do not') >= 0, 'admin copy separates coins');

// —— Bogota unit ——
function adminRequestTimestamp(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number' && isFinite(v)) {
    if (v <= 0) return 0;
    return v < 1e12 ? Math.round(v * 1000) : Math.round(v);
  }
  var s = String(v).trim();
  if (!s) return 0;
  if (/^\d+(\.\d+)?$/.test(s)) {
    var n = Number(s);
    if (!isFinite(n) || n <= 0) return 0;
    return n < 1e12 ? Math.round(n * 1000) : Math.round(n);
  }
  var t = Date.parse(s);
  return isFinite(t) && t > 0 ? t : 0;
}
function formatAdminBogotaDateTime(v) {
  var ms = adminRequestTimestamp(v);
  if (!ms) return '';
  var d = new Date(ms);
  var date = d.toLocaleDateString('es-CO', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  var time = d.toLocaleTimeString('es-CO', {
    timeZone: 'America/Bogota',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  return date + ' · ' + time + ' (America/Bogota)';
}
var iso = '2026-11-20T23:51:07.000Z';
var out = formatAdminBogotaDateTime(iso);
assert(/18:51:07/.test(out), 'UTC→Bogota: ' + out);
assert(/America\/Bogota/.test(out), 'timezone label present');

// —— Live durable channels (read-only / insert test rows marked AUDIT) ——
async function liveProbes() {
  const SB_URL = 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
  const SB_KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

  // Reports table holds content_removal rows
  const rr = await fetch(
    SB_URL + '/rest/v1/reports?from_user=eq.content_removal&select=id&limit=5',
    { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } }
  );
  assert(rr.ok, 'live reports content_removal readable');
  const rows = await rr.json();
  assert(Array.isArray(rows) && rows.length > 0, 'live content_removal rows exist (' + rows.length + '+)');

  // Status overlay INSERT works (RLS UPDATE does not)
  const ov = await fetch(SB_URL + '/rest/v1/reports', {
    method: 'POST',
    headers: {
      apikey: SB_KEY,
      Authorization: 'Bearer ' + SB_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    },
    body: JSON.stringify({
      post_id: null,
      from_user: 'content_removal_status',
      reason: JSON.stringify({
        v: 1,
        type: 'content_removal_status',
        public_id: 'audit-overlay-test',
        status: 'under_review',
        updated_at: new Date().toISOString()
      })
    })
  });
  assert(ov.ok, 'status overlay INSERT works (HTTP ' + ov.status + ')');

  // Game pack request handler unit via local server
  const handler = require('../api/game-pack-request.js');
  await new Promise(function (resolve, reject) {
    const server = http.createServer(function (req, res) {
      handler(req, res);
    });
    server.listen(0, '127.0.0.1', async function () {
      try {
        const port = server.address().port;
        const submit = await fetch('http://127.0.0.1:' + port + '/api/game-pack-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'submit',
            user: 'audit_probe_user',
            game: 'roulette',
            provider: 'paypal',
            amount: '$5',
            uses: 10,
            idempotency_key: 'audit_gp_' + Date.now().toString(36)
          })
        });
        const sj = await submit.json();
        assert(submit.ok && sj.ok, 'local submit game pack request persists: ' + JSON.stringify(sj).slice(0, 180));
        assert(sj.request_id, 'returns request_id');
        assert(sj.channels && sj.channels.reports, 'reports channel true');

        // Duplicate idempotency
        const dup = await fetch('http://127.0.0.1:' + port + '/api/game-pack-request', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'submit',
            user: 'audit_probe_user',
            game: 'roulette',
            provider: 'paypal',
            amount: '$5',
            uses: 10,
            idempotency_key: sj.request_id
          })
        });
        const dj = await dup.json();
        assert(dup.ok && dj.ok && dj.duplicate, 'duplicate idempotency returns same request');

        // Wallet case: CF MasterSan has balance; lowercasing must not be used for spend key
        const bal = await fetch('https://ruiningsubs-api.0788adm.workers.dev/wallet?user=MasterSan', {
          headers: { Origin: 'https://www.ruinexpose.com' }
        }).then(function (r) { return r.json(); });
        const balLow = await fetch('https://ruiningsubs-api.0788adm.workers.dev/wallet?user=mastersan', {
          headers: { Origin: 'https://www.ruinexpose.com' }
        }).then(function (r) { return r.json(); });
        assert(Number(bal.balance) > 0, 'MasterSan CF wallet funded');
        // Document the case split when present
        console.log(
          'INFO · MasterSan bal=' +
            bal.balance +
            ' mastersan bal=' +
            (balLow.balance != null ? balLow.balance : '?')
        );

        server.close();
        resolve();
      } catch (e) {
        try {
          server.close();
        } catch (_) {}
        reject(e);
      }
    });
  });
}

liveProbes()
  .then(function () {
    console.log('\nReports / Games / Coins audit checks passed');
  })
  .catch(function (e) {
    console.error(e && e.stack ? e.stack : e);
    process.exit(1);
  });
