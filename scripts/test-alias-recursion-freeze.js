#!/usr/bin/env node
/**
 * P0 — authenticated main-thread freeze via username-alias recursion.
 *
 * Repro (production 2026-11-29 MasterSan login):
 *   list_aliases → saveLocalUsernameAlias → rs_username_aliases populated
 *   → isPermanentlyDeletedAccount → resolveCurrentUsername → seedKnownUsernameAliases
 *   → isPermanentlyDeletedAccount(k) → resolveCurrentUsername → … infinite recursion
 *   try/catch swallows RangeError → page appears frozen with no console exception.
 *
 * This harness:
 *  1) Static guards in app.js
 *  2) Headless Chrome: seed a non-empty alias map and call the three functions
 *     many times — must stay responsive (no main-thread lock).
 */
'use strict';
var fs = require('fs');
var path = require('path');
var http = require('http');
var assert = require('assert');
var { spawn } = require('child_process');
var os = require('os');

var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appPath)) appPath = path.join(root, 'app.js');
var app = fs.readFileSync(appPath, 'utf8');

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

ok(/function isPermanentlyDeletedUsernameRaw/.test(app), 'raw deleted-username helper exists');
ok(/function isPermanentlyDeletedAuthIdRaw/.test(app), 'raw deleted-auth-id helper exists');
ok(/__rsAliasSeedBusy/.test(app), 'seedKnownUsernameAliases has re-entrancy guard');
ok(/__rsAliasSeedOnce/.test(app), 'resolveCurrentUsername seeds at most once');
ok(!/resolveCurrentUsername\(username\)/.test(app.match(/function isPermanentlyDeletedAccount[\s\S]{0,900}/)[0]),
  'isPermanentlyDeletedAccount does not call resolveCurrentUsername');
ok(/isPermanentlyDeletedUsernameRaw\(k\)/.test(app) && /isPermanentlyDeletedUsernameRaw\(cur\)/.test(app),
  'seedKnownUsernameAliases uses raw deleted checks');

console.log('\nStatic alias-recursion guards passed.\n');

var PORT = 4357;
var CHROME = process.env.CHROME_PATH || 'google-chrome-stable';
var WebSocket;
try { WebSocket = require('ws'); } catch (e) {
  console.log('SKIP browser (no ws)');
  process.exit(0);
}

function serve() {
  return new Promise(function (resolve, reject) {
    var server = http.createServer(function (req, res) {
      var u = (req.url || '/').split('?')[0];
      if (u === '/') u = '/index.html';
      var file = path.join(root, decodeURIComponent(u.replace(/^\//, '')));
      if (!file.startsWith(root)) { res.writeHead(403); res.end('x'); return; }
      fs.readFile(file, function (err, buf) {
        if (err) { res.writeHead(404); res.end('missing'); return; }
        var ct = file.endsWith('.js') ? 'application/javascript; charset=utf-8'
          : file.endsWith('.json') ? 'application/json'
          : 'text/html; charset=utf-8';
        res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    server.listen(PORT, '127.0.0.1', function () { resolve(server); });
    server.on('error', reject);
  });
}

function waitPort(n) {
  if (n > 50) return Promise.reject(new Error('CDP not ready'));
  return fetch('http://127.0.0.1:9222/json/version').then(function (r) {
    if (!r.ok) throw new Error('bad');
    return r.json();
  }).catch(function () {
    return new Promise(function (r) { setTimeout(r, 150); }).then(function () { return waitPort(n + 1); });
  });
}

(async function () {
  var server = await serve();
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-alias-rec-'));
  var chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    '--user-data-dir=' + tmp, '--remote-debugging-port=9222', 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await waitPort(0);
    var targets = await fetch('http://127.0.0.1:9222/json/list').then(function (r) { return r.json(); });
    var page = targets.find(function (t) { return t.type === 'page'; }) || targets[0];
    var pageWs = new WebSocket(page.webSocketDebuggerUrl);
    var id = 0, pending = {};
    function psend(method, params) {
      var mid = ++id;
      return new Promise(function (res, rej) {
        pending[mid] = { res: res, rej: rej };
        pageWs.send(JSON.stringify({ id: mid, method: method, params: params || {} }));
      });
    }
    pageWs.onmessage = function (ev) {
      var msg = JSON.parse(ev.data);
      if (msg.id && pending[msg.id]) {
        var p = pending[msg.id];
        delete pending[msg.id];
        if (msg.error) p.rej(new Error(JSON.stringify(msg.error)));
        else p.res(msg.result);
      }
    };
    await new Promise(function (res) { pageWs.onopen = res; });
    await psend('Runtime.enable');
    await psend('Page.enable');
    await psend('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' });
    await new Promise(function (r) { setTimeout(r, 3500); });

    var result = await psend('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async function(){
        try{
          localStorage.setItem('rs_age_ok','1');
          localStorage.setItem('rs_tg_hide_v2','1');
          localStorage.setItem('rs_tg_group_hide_v1','1');
          localStorage.setItem('rs_sw_recovered_v7','1');
          // Poison map like list_aliases after MasterSan login (non-empty aliases).
          var poison={
            johnsaltacct:{current:'JohnsALTAcct',user_id:'u1',at:Date.now()},
            sub321:{current:'Sub321',user_id:'u2',at:Date.now()},
            gone:{current:'GONE',user_id:'u3',at:Date.now()},
            mastersan:{current:'MasterSan',user_id:'u4',at:Date.now()}
          };
          localStorage.setItem('rs_username_aliases', JSON.stringify(poison));
        }catch(e){}
        for(var i=0;i<100;i++){
          if(window.__rsAppChunksReady && typeof isPermanentlyDeletedAccount==='function' && typeof resolveCurrentUsername==='function' && typeof seedKnownUsernameAliases==='function') break;
          await new Promise(r=>setTimeout(r,100));
        }
        if(typeof isPermanentlyDeletedAccount!=='function'){
          return {ok:false,err:'fns-missing',ready:!!window.__rsAppChunksReady};
        }
        var t0=Date.now();
        var alive=true;
        var heart=0;
        var timer=setInterval(function(){ heart++; }, 50);
        try{
          for(var n=0;n<200;n++){
            isPermanentlyDeletedAccount('JohnsALTAcct');
            isPermanentlyDeletedAccount('Sub321');
            isPermanentlyDeletedAccount('MasterSan');
            resolveCurrentUsername('JohnsALTAcct');
            resolveCurrentUsername('sub321');
            seedKnownUsernameAliases();
          }
        }catch(e){
          clearInterval(timer);
          return {ok:false,err:String(e&&e.message||e),ms:Date.now()-t0,heart:heart};
        }
        clearInterval(timer);
        var ms=Date.now()-t0;
        // Fixed path finishes in a few ms. Recursion locks the thread so evaluate hangs
        // or ms/heart explode — hang is caught by CDP awaitPromise timeout elsewhere.
        alive = ms < 5000;
        return {
          ok: alive,
          ms: ms,
          heart: heart,
          delCheck: isPermanentlyDeletedAccount('ukpaki29')===true,
          resolve: String(resolveCurrentUsername('mastersan')||''),
          seedBusy: !!window.__rsAliasSeedBusy
        };
      })()`
    });

    var v = result && result.result && result.result.value;
    console.log('browser result', JSON.stringify(v));
    ok(v && v.ok, 'alias recursion stress stays responsive (ms=' + (v && v.ms) + ')');
    ok(v && v.delCheck === true, 'raw permanent-delete still works for ukpaki29');
    ok(v && /mastersan/i.test(v.resolve || ''), 'resolveCurrentUsername still resolves alias');

    console.log('\nAlias recursion freeze regression PASSED.\n');
    pageWs.close();
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) {}
    try { server.close(); } catch (e) {}
  }
})().catch(function (e) {
  console.error('FAIL', e);
  process.exit(1);
});
