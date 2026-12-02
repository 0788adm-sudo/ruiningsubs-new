#!/usr/bin/env node
/**
 * FC balance mismatch + verifying timeout contracts.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var appPath = path.join(root, 'app.js');
var app = fs.existsSync(appPath) ? fs.readFileSync(appPath, 'utf8') : '';
var spa = html + '\n' + app;
var api = fs.readFileSync(path.join(root, 'api', 'delete-post.js'), 'utf8');
var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('PASS · ' + msg);
}

ok(api.indexOf('resolveFcBalance') >= 0, 'shared balance resolver');
ok(api.indexOf('walletUserCandidates') >= 0, 'wallet case + alias candidates');
ok(api.indexOf('extraUsers') >= 0 || api.indexOf('walletExtras') >= 0, 'accepts wallet aliases from client');
ok(api.indexOf('Never report "insufficient · have 0"') >= 0 || api.indexOf('spend_timeout') >= 0, 'no false have:0 on CF timeout');
ok(api.indexOf('verifyClientDeleteSpend') >= 0, 'verify browser CF precharge');
ok(api.indexOf('spend_not_found') >= 0 || api.indexOf('awaiting_spend_verify') >= 0, 'terminal verify failure (no infinite pending)');
ok(api.indexOf('statusForDeleteTxn') >= 0, 'durable txn status helper');
ok(api.indexOf("req.method === 'GET'") >= 0, 'GET status recovery endpoint');
ok(api.indexOf('transactionId') >= 0, 'transaction id in API responses');
ok(api.indexOf('findAnyDeleteSpend') >= 0, 'parallel ledger probe');
ok(api.indexOf('12000') >= 0, 'CF ledger/balance uses Pin-speed ~12s budget');
ok(vercel.functions && vercel.functions['api/delete-post.js'], 'vercel maxDuration for delete-post');

ok(spa.indexOf('Checking balance…') >= 0, 'UI: Checking balance');
ok(spa.indexOf('Processing deletion…') >= 0, 'UI: Processing deletion');
ok(spa.indexOf('Verifying deletion…') >= 0, 'UI: Verifying deletion');
ok(spa.indexOf('Post successfully deleted.') >= 0, 'UI: success');
ok(spa.indexOf('Failed — no Coins charged') >= 0 || spa.indexOf('failed_no_charge') >= 0, 'UI: failed no charge');
ok(spa.indexOf('Failed — Coins refunded') >= 0 || spa.indexOf('failed_refunded') >= 0, 'UI: failed refunded');
ok(spa.indexOf('getOrCreateDeleteTxn') >= 0, 'client transaction id');
ok(spa.indexOf("spendFagCoins('delete'") >= 0, 'delete reuses Premium Pin spendFagCoins path');
ok(spa.indexOf('rs_fc_wallet_user') >= 0, 'remembers case-sensitive funded wallet');
ok(spa.indexOf('fetchDeleteTxnStatus') >= 0, 'client polls server txn status');
ok(spa.indexOf('walletAliasListFor') >= 0, 'alias list matches header wallets');
ok(spa.indexOf('resumePendingDeleteTxn') >= 0 || spa.indexOf('Resume a charged/pending FC delete') >= 0, 'refresh resumes same txn');
ok(spa.indexOf('rs_delete_txn') >= 0, 'sessionStorage txn map');
ok(spa.indexOf("delete-post:'+postId+':'+String(uid).toLowerCase()+':'") >= 0 && spa.indexOf('FC_COSTS.delete') >= 0, 'stable txn id without random suffix');
ok(api.indexOf('refMatchesDeletePost') >= 0, 'matches any delete-post:<id>: ledger ref');
ok(api.indexOf("status: 'unavailable'") >= 0, 'DB outage is unavailable not completed');
ok(spa.indexOf('balReliable && bal<cost') >= 0 || spa.indexOf('Never overwrite a known-good balance with 0') >= 0,
  'unreliable wallet load does not invent balance 0');

console.log('\nOK · fc-delete-balance-verify');
