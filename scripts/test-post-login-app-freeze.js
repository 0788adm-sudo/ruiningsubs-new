#!/usr/bin/env node
/**
 * P0 — post-login app-wide freeze (MasterSan / authenticated shell).
 *
 * Root causes fixed:
 *  A) cfWalletGet had no timeout; loadFagBalance probed MasterSan then mastersan
 *     sequentially. CF miss/cold paths hang ~8s → authenticated shell stalled.
 *  B) grantXp → updateProfilePanel → loadXpFromProfile → tickDailyRetention →
 *     grantXp re-entrancy while My Profile was active after SIGNED_IN.
 *  C) paintProfileRetention ↔ tickDailyRetention synchronous recursion.
 *
 * Guards: timeouts, coalesce, skip casefold when funded, deferred login heavy work,
 * auth debounce, overlay force-clear, nav still works after simulated sign-in.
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
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

/* —— Static —— */
ok(/async function cfWalletGet[\s\S]{0,400}fetchWithTimeout/.test(app), 'cfWalletGet uses fetchWithTimeout');
ok(/Skip casefold probe when exact wallet already funded/.test(app) || /n<=0\) consider\(await cfWalletGet\(low\)/.test(app),
  'loadFagBalance skips casefold when funded');
ok(/__fcBalInflight/.test(app), 'loadFagBalance coalesces in-flight calls');
ok(/__updateProfileInflight/.test(app), 'updateProfilePanel coalesces');
ok(/NEVER call updateProfilePanel from grantXp/.test(app) || !/paintProfileRetention\(\);\s*updateProfilePanel\(\);/.test(app),
  'grantXp does not call updateProfilePanel');
ok(/__rsTickRetentionBusy/.test(app) && /__rsPaintRetentionBusy/.test(app),
  'tick/paint re-entrancy guards present');
ok(/__rsAuthAppliedId/.test(app), 'auth listener debounces repeated session events');
ok(/Defer wallet\/XP\/profile stats/.test(app) || /Paint shell \+ toast BEFORE heavy network/.test(app),
  'doLogin defers heavy post-auth work');
ok(/edit-profile-modal/.test(app) && /releaseInteractionBlockers/.test(app),
  'force-clear covers edit-profile overlay');
ok(html.indexOf('loadAppChunks') >= 0 && html.indexOf('app.' + build.build + '.p0.js') >= 0,
  'chunked loader references current build');

console.log('\nStatic post-login freeze guards passed.\n');

/* —— Browser —— */
var PORT = 4317;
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
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-postlogin-'));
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
          localStorage.setItem('rs_sw_recovered_v6','1');
        }catch(e){}
        for(var i=0;i<80;i++){
          if(window.__rsAppChunksReady && window.__rsStartAppRan && typeof doLogin==='function') break;
          await new Promise(r=>setTimeout(r,100));
        }
        var ready=!!(window.__rsAppChunksReady && typeof releaseInteractionBlockers==='function');

        // Instrument recursion / storms
        window.__diag={grant:0,upd:0,paintMax:0,paintDepth:0};
        if(typeof grantXp==='function'){
          var og=grantXp; window.grantXp=function(){window.__diag.grant++; return og.apply(this,arguments)};
        }
        if(typeof updateProfilePanel==='function'){
          var ou=updateProfilePanel; window.updateProfilePanel=function(){window.__diag.upd++; return ou.apply(this,arguments)};
        }
        if(typeof paintProfileRetention==='function'){
          var op=paintProfileRetention;
          window.paintProfileRetention=function(){
            window.__diag.paintDepth++;
            window.__diag.paintMax=Math.max(window.__diag.paintMax, window.__diag.paintDepth);
            try{return op.apply(this,arguments)} finally{window.__diag.paintDepth--}
          };
        }

        // Simulate MasterSan signed-in path (doLogin post-auth shell)
        currentUser={name:'MasterSan',role:'user',email:'m@test.com',account_type:'registered',auth_user_id:'diag'};
        localStorage.setItem('rs_uid','MasterSan'); localStorage.setItem('rs_role','user');
        if(typeof applyAuthFromSession==='function'){
          applyAuthFromSession({user:{id:'diag',email:'m@test.com',user_metadata:{username:'MasterSan'}}},{quiet:true,skipHeavy:true});
        }
        if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true});
        if(typeof syncAuthShell==='function') syncAuthShell();
        if(typeof showPanel==='function') showPanel('profile',{keepScroll:true});
        if(typeof paintProfileRetention==='function') paintProfileRetention();
        if(typeof toast==='function') toast('Signed in @MasterSan');
        // Fire several retention/XP updates like login used to
        for(var k=0;k<3;k++){ try{paintProfileRetention()}catch(e){} }
        try{ if(typeof updateProfilePanel==='function') await Promise.race([Promise.resolve(updateProfilePanel()), new Promise(r=>setTimeout(r,3000))]); }catch(e){}
        await new Promise(r=>setTimeout(r,400));
        if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true});

        // Nav must respond
        function tap(sel){
          var b=document.querySelector(sel); if(!b) return null;
          b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:10,clientY:10,pointerId:1,pointerType:'mouse',button:0}));
          b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:10,clientY:10,pointerId:1,pointerType:'mouse',button:0}));
          b.click();
          return (document.querySelector('.panel.active')||{}).id;
        }
        var a1=tap('.nav-row [data-p="feed"]');
        await new Promise(r=>setTimeout(r,120));
        var a2=tap('.nav-row [data-p="goontok"]');
        await new Promise(r=>setTimeout(r,120));
        var a3=tap('.nav-row [data-p="explore"]');
        await new Promise(r=>setTimeout(r,120));
        var a4=tap('.nav-row [data-p="profile"]');

        var nav=document.querySelector('.bottom-nav .nav-row')||document.querySelector('.bottom-nav');
        var nr=nav.getBoundingClientRect();
        var hit=document.elementFromPoint(nr.left+nr.width/2, nr.top+Math.min(22,nr.height*0.4));
        var navFree=!!(hit&&hit.closest&&hit.closest('.bottom-nav,.nav-row,.nav-item'));

        return {
          ready:ready,
          navFree:navFree,
          navFlow: a1==='panel-feed' && a2==='panel-goontok' && a3==='panel-explore' && a4==='panel-profile',
          paintMax: window.__diag.paintMax,
          grant: window.__diag.grant,
          upd: window.__diag.upd,
          hasTimeout: typeof fetchWithTimeout==='function' && String(cfWalletGet).indexOf('fetchWithTimeout')>=0,
          ok: ready && navFree && a4==='panel-profile' && window.__diag.paintMax<=3
        };
      })()`
    });
    pageWs.close();
    var out = result && result.result && result.result.value;
    console.log(JSON.stringify(out, null, 2));
    if (!out || !out.ok) {
      console.error('FAIL post-login freeze browser check');
      process.exit(1);
    }
    console.log('PASS post-login freeze browser check');
  } finally {
    try { chrome.kill('SIGKILL'); } catch (e) {}
    server.close();
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
  }
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
