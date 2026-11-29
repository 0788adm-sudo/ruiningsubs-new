#!/usr/bin/env node
/**
 * Normal browser vs Incognito feed Loading differential.
 *
 * Root cause:
 *  - CF /feed often returns []
 *  - Live feed therefore depends on Supabase posts
 *  - Session-bound sb client sends Authorization: <user JWT>
 *  - Stale/malformed JWT → 401/PGRST301 on posts (Incognito uses anon → OK)
 *
 * Fix guards:
 *  - Public feed reads use anon key REST (Bearer SUPABASE_KEY)
 *  - Corrupt JWT scrub before createClient
 *  - refresh_token 400 triggers recoverBadSupabaseJwt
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

ok(/fetchPublicSbPosts/.test(app), 'loadPosts has anon public posts helper');
ok(/Authorization:'Bearer '\+SUPABASE_KEY/.test(app) && /fetchPublicSbPosts/.test(app),
  'public feed uses anon Bearer key');
ok(!/timedP=sbQueryTimeout\(\s*sb\.from\('posts'\)/.test(app),
  'timed feed no longer uses session-bound sb.from(posts)');
ok(/scrubCorruptSupabaseSession|storedSupabaseSessionCorrupt/.test(app),
  'corrupt session scrub before createClient');
ok(/refresh-400/.test(app) || /\/auth\/v1\/token/.test(app),
  'failed refresh_token grant triggers JWT recovery');
ok(/jwt-scrub-early|__rsCorruptJwtScrubbed/.test(html),
  'index.html early scrub for undecodeable auth tokens');
ok(!/localStorage\.clear\(/.test(html.match(/Scrub undecodeable[\s\S]{0,1200}/)[0]),
  'early scrub does not localStorage.clear()');

console.log('\nStatic normal-vs-incognito guards passed.\n');

var PORT = 4331;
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
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-nvi-'));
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
    await new Promise(function (r) { setTimeout(r, 1200); });

    // Seed poison JWT WITH epoch already stamped (the differential case).
    await psend('Runtime.evaluate', {
      awaitPromise: true, returnByValue: true,
      expression: `(function(){
        localStorage.setItem('rs_age_ok','1');
        localStorage.setItem('rs_tg_hide_v2','1');
        localStorage.setItem('rs_tg_group_hide_v1','1');
        localStorage.setItem('rs_sw_recovered_v7','1');
        localStorage.setItem('rs_session_epoch','${build.session_epoch || build.build}');
        localStorage.setItem('rs_role','user');
        localStorage.setItem('rs_uid','MasterSan');
        localStorage.setItem('rs_home_cache','[]');
        localStorage.setItem('sb-snlpdolzhzcbbdyxqlnb-auth-token', JSON.stringify({
          access_token:'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwb2lzb24iLCJyb2xlIjoidXNlciIsImV4cCI6MTAwfQ.sig',
          refresh_token:'poison-refresh',
          user:{id:'11111111-1111-1111-1111-111111111111',email:'m@t.com',user_metadata:{username:'MasterSan'}}
        }));
        return true;
      })()`
    });
    await psend('Page.reload', { ignoreCache: true });
    await new Promise(function (r) { setTimeout(r, 4500); });

    var result = await psend('Runtime.evaluate', {
      awaitPromise: true, returnByValue: true,
      expression: `(async function(){
        try{
          for(var i=0;i<80;i++){
            if(window.__rsAppChunksReady && window.__rsStartAppRan) break;
            await new Promise(function(r){setTimeout(r,100)});
          }
          await new Promise(function(r){setTimeout(r,1200)});
          try{
            if(typeof loadPosts==='function'){
              await Promise.race([
                Promise.resolve(loadPosts()).catch(function(){}),
                new Promise(function(r){setTimeout(r,8000)})
              ]);
            }
          }catch(eLoad){}
          await new Promise(function(r){setTimeout(r,400)});
          var box=document.getElementById('posts-container');
          var text=box?String(box.textContent||'').trim().slice(0,100):'';
          var stuck=/Loading/i.test(text) && !(box&&box.querySelector('article.post'));
          return {
            ready:!!(window.__rsAppChunksReady||window.__rsStartAppRan),
            scrubbed:!!window.__rsCorruptJwtScrubbed,
            role:localStorage.getItem('rs_role'),
            token:localStorage.getItem('sb-snlpdolzhzcbbdyxqlnb-auth-token'),
            loading:stuck,
            notStuckLoading:!stuck,
            feedText:text,
            build:window.__RS_APP_BUILD||''
          };
        }catch(e){
          return {ready:false, err:String(e&&e.message||e)};
        }
      })()`
    });
    var v = (result && result.result && result.result.value) || {};
    console.log('browser', JSON.stringify(v));
    ok(v.ready, 'app ready with poison+epoch profile');
    ok(v.scrubbed || !v.token, 'corrupt JWT scrubbed or cleared');
    ok(v.role === 'guest', 'role downgraded to guest after scrub');
    ok(v.notStuckLoading, 'feed not stuck on Loading…');
    ok(v.build === build.build, 'build matches');

    console.log('\nOK · normal-vs-incognito-feed');
    pageWs.close();
    chrome.kill();
    server.close();
    process.exit(0);
  } catch (e) {
    console.error(e);
    try { chrome.kill(); } catch (e2) {}
    try { server.close(); } catch (e3) {}
    process.exit(1);
  }
})();
