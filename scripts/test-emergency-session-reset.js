#!/usr/bin/env node
/**
 * P0 emergency global session reset — static + browser guards.
 *
 * Validates:
 *  - Server API exists and never deletes users/data
 *  - Client session epoch clears auth tokens + rs_role
 *  - Poison JWT recovery force-signs out locally (clears registered shell)
 *  - Authenticated hydrate is gated on confirmed session (no boot hydrate)
 *  - Login UI can render without waiting on hydrate
 *  - No account/profile/wallet wipe keys in the epoch path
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
var api = fs.readFileSync(path.join(root, 'api/session-reset.js'), 'utf8');
var sql = fs.readFileSync(path.join(root, 'migrations/20261129_emergency_revoke_sessions.sql'), 'utf8');

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

/* —— Static —— */
ok(/RESET_ALL_SESSIONS/.test(api), 'API requires confirm token');
ok(/admin_required/.test(api), 'API requires CF admin bearer');
ok(/SUPABASE_SERVICE_ROLE_KEY/.test(api), 'API uses service role server-side only');
ok(!/deleteUser\(|\.delete\(\)|DELETE FROM auth\.users/i.test(api.replace(/\/\*[\s\S]*?\*\//g, '')),
  'API does not delete auth users');
ok(/deleted_users:\s*false/.test(api) && /passwords_changed:\s*false/.test(api),
  'API reports data preservation flags');
ok(/rs_emergency_revoke_all_sessions/.test(sql), 'SQL RPC migration present');
ok(/DELETE FROM auth\.sessions/.test(sql) && /DELETE FROM auth\.refresh_tokens/.test(sql),
  'SQL only deletes sessions/refresh tokens');
ok(!/DELETE FROM auth\.users/.test(sql) && !/DELETE FROM public\.profiles/.test(sql),
  'SQL does not delete users or profiles');

ok(/rs_session_epoch/.test(html) && /202611292230/.test(html),
  'index.html emergency session epoch wipe');
ok(/sb-snlpdolzhzcbbdyxqlnb-auth-token/.test(html), 'epoch clears Supabase auth token key');
ok(/localStorage\.setItem\('rs_role',\s*'guest'\)/.test(html), 'epoch forces guest role');
ok(!/localStorage\.clear\(/.test(html.match(/P0 emergency session epoch[\s\S]{0,2500}/)[0]),
  'epoch path does not localStorage.clear()');

ok(/__rsAuthSessionOk/.test(app), 'confirmed-session flag present');
ok(/Require a confirmed Supabase session/.test(app) || /auth-hydrate-skip/.test(app),
  'hydrate gated on confirmed session');
ok(!/scheduleAuthenticatedHydrate\(\{reason:'boot'\}\)/.test(app),
  'boot no longer schedules auth hydrate from local rs_role');
ok(/CRITICAL \(P0 emergency\): MUST clear rs_role/.test(app) ||
  /applySignedOutLocal\(\{quiet:true,force:true\}\)/.test(app),
  'poison JWT recovery force-signs out locally');
ok(/Login UI must render independently of session restore/.test(app),
  'showAuth independent of hydrate');
ok(String(build.session_epoch || '') === '202611292230' || /202611292230/.test(html),
  'session epoch stamped');

console.log('\nStatic emergency session-reset guards passed.\n');

/* —— Browser —— */
var PORT = 4327;
var CHROME = process.env.CHROME_PATH || 'google-chrome-stable';
var WebSocket;
try {
  WebSocket = require('ws');
} catch (e) {
  console.log('SKIP browser (no ws)');
  process.exit(0);
}

function serve() {
  return new Promise(function (resolve, reject) {
    var server = http.createServer(function (req, res) {
      var u = (req.url || '/').split('?')[0];
      if (u === '/') u = '/index.html';
      if (u === '/api/session-reset') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({
          ok: true,
          action: 'session_reset_probe',
          session_epoch: '202611292230',
          service_role_configured: false
        }));
        return;
      }
      var file = path.join(root, decodeURIComponent(u.replace(/^\//, '')));
      if (!file.startsWith(root)) {
        res.writeHead(403);
        res.end('x');
        return;
      }
      fs.readFile(file, function (err, buf) {
        if (err) {
          res.writeHead(404);
          res.end('missing');
          return;
        }
        var ct = file.endsWith('.js')
          ? 'application/javascript; charset=utf-8'
          : file.endsWith('.json')
            ? 'application/json'
            : 'text/html; charset=utf-8';
        res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    server.listen(PORT, '127.0.0.1', function () {
      resolve(server);
    });
    server.on('error', reject);
  });
}

function waitPort(n) {
  if (n > 50) return Promise.reject(new Error('CDP not ready'));
  return fetch('http://127.0.0.1:9222/json/version')
    .then(function (r) {
      if (!r.ok) throw new Error('bad');
      return r.json();
    })
    .catch(function () {
      return new Promise(function (r) {
        setTimeout(r, 150);
      }).then(function () {
        return waitPort(n + 1);
      });
    });
}

(async function () {
  var server = await serve();
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-sessreset-'));
  var chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--user-data-dir=' + tmp,
      '--remote-debugging-port=9222',
      'about:blank'
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  try {
    await waitPort(0);
    var targets = await fetch('http://127.0.0.1:9222/json/list').then(function (r) {
      return r.json();
    });
    var page = targets.find(function (t) {
      return t.type === 'page';
    }) || targets[0];
    var pageWs = new WebSocket(page.webSocketDebuggerUrl);
    var id = 0;
    var pending = {};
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
    await new Promise(function (res) {
      pageWs.onopen = res;
    });
    await psend('Runtime.enable');
    await psend('Page.enable');

    // Seed a poison "registered" session BEFORE first navigation so epoch must wipe it.
    await psend('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' });
    await new Promise(function (r) {
      setTimeout(r, 800);
    });
    await psend('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async function(){
        localStorage.clear();
        localStorage.setItem('rs_age_ok','1');
        localStorage.setItem('rs_tg_hide_v2','1');
        localStorage.setItem('rs_tg_group_hide_v1','1');
        localStorage.setItem('rs_sw_recovered_v7','1');
        localStorage.setItem('rs_role','user');
        localStorage.setItem('rs_uid','MasterSan');
        localStorage.setItem('rs_email','master@test.com');
        localStorage.setItem('sb-snlpdolzhzcbbdyxqlnb-auth-token', JSON.stringify({
          access_token:'poison.jwt.token',
          refresh_token:'poison-refresh',
          user:{id:'diag',email:'master@test.com',user_metadata:{username:'MasterSan'}}
        }));
        // Force epoch miss
        localStorage.removeItem('rs_session_epoch');
        return true;
      })()`
    });
    await psend('Page.reload', { ignoreCache: true });
    await new Promise(function (r) {
      setTimeout(r, 3500);
    });

    var result = await psend('Runtime.evaluate', {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async function(){
        for(var i=0;i<80;i++){
          if(window.__rsAppChunksReady && window.__rsStartAppRan) break;
          await new Promise(r=>setTimeout(r,100));
        }
        var role=localStorage.getItem('rs_role');
        var epoch=localStorage.getItem('rs_session_epoch');
        var tok=localStorage.getItem('sb-snlpdolzhzcbbdyxqlnb-auth-token');
        var uid=localStorage.getItem('rs_uid')||'';
        var authWrap=document.getElementById('auth-wrap');
        var login=document.getElementById('auth-login');
        // Simulate poison recover path
        if(typeof recoverBadSupabaseJwt==='function'){
          try{ await recoverBadSupabaseJwt('test'); }catch(e){}
        }
        await new Promise(r=>setTimeout(r,200));
        if(typeof showAuth==='function') showAuth('login',{noScroll:true});
        var loginVisible=!!(login && login.style.display!=='none');
        var authVisible=!!(authWrap && authWrap.style.display!=='none');
        // Hydrate must skip without confirmed session
        var skipped=false;
        window.__rsAuthSessionOk=false;
        if(typeof currentUser!=='undefined'){ try{ currentUser={name:'MasterSan',role:'user'}; }catch(e){} }
        var h=null;
        try{ h=typeof scheduleAuthenticatedHydrate==='function' ? scheduleAuthenticatedHydrate({reason:'test'}) : 'missing'; }catch(e){ h='err'; }
        skipped=(h===null);
        // Feed / nav must still work as guest
        function tap(sel){
          var b=document.querySelector(sel); if(!b) return null;
          b.click();
          return (document.querySelector('.panel.active')||{}).id;
        }
        var a1=tap('.nav-row [data-p="feed"]');
        await new Promise(r=>setTimeout(r,80));
        var a2=tap('.nav-row [data-p="explore"]');
        return {
          ready:!!window.__rsAppChunksReady,
          epoch:epoch,
          epochReset:!!window.__rsSessionEpochReset,
          role:role,
          tokenCleared:!tok,
          uidGuest:/^anon_/i.test(uid) || role==='guest',
          loginVisible:loginVisible,
          authVisible:authVisible,
          hydrateSkipped:skipped,
          panels:{feed:a1,explore:a2},
          build:window.__RS_APP_BUILD||''
        };
      })()`
    });

    var v = (result && result.result && result.result.value) || {};
    console.log('browser', JSON.stringify(v));
    ok(v.ready, 'app chunks ready');
    ok(v.epoch === '202611292230', 'epoch stamped after wipe');
    ok(v.role === 'guest', 'role forced to guest');
    ok(v.tokenCleared, 'poison supabase token cleared');
    ok(v.uidGuest, 'uid downgraded to guest/anon');
    ok(v.loginVisible && v.authVisible, 'login UI visible after epoch');
    ok(v.hydrateSkipped, 'hydrate skipped without confirmed session');
    ok(v.build === build.build, 'served build matches build.json');

    console.log('\nOK · emergency-session-reset');
    pageWs.close();
    chrome.kill();
    server.close();
    process.exit(0);
  } catch (e) {
    console.error(e);
    try {
      chrome.kill();
    } catch (e2) {}
    try {
      server.close();
    } catch (e3) {}
    process.exit(1);
  }
})();
