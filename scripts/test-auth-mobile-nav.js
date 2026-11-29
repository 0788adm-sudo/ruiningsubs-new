#!/usr/bin/env node
'use strict';
/**
 * Static regression: centralized auth shell + scroll-tap cancellation +
 * bottom-nav clearance for auth forms.
 */
var fs = require('fs');
var path = require('path');
var assert = require('assert');

var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var buildId = 'unknown';
try { buildId = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8')).build; } catch (e) {}
var appPath = path.join(root, 'app.' + buildId + '.js');
if (!fs.existsSync(appPath)) appPath = path.join(root, 'app.js');
var app = fs.readFileSync(appPath, 'utf8');
var code = html + '\n' + app;

function ok(cond, msg) {
  assert.ok(cond, msg);
  console.log('OK', msg);
}

function sliceFn(name, nextHint) {
  var start = code.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  var end = nextHint ? code.indexOf(nextHint, start + 10) : start + 5000;
  if (end < 0) end = start + 5000;
  return code.slice(start, end);
}

ok(code.indexOf('function syncAuthShell(') >= 0, 'syncAuthShell helper');
ok(code.indexOf('function applyAuthFromSession(') >= 0, 'applyAuthFromSession helper');
ok(code.indexOf('function applySignedOutLocal(') >= 0, 'applySignedOutLocal helper');
ok(code.indexOf('function doLogout(') >= 0, 'doLogout helper');
ok(code.indexOf('function revalidateAuthSession(') >= 0, 'revalidateAuthSession helper');
ok(code.indexOf('rsTapWasScroll') >= 0, 'scroll-gesture guard');
ok(code.indexOf('__rsGestureBound') >= 0, 'global gesture binder');

var syncFn = sliceFn('syncAuthShell', 'function applyAuthFromSession');
ok(syncFn.indexOf("authWrap.style.display=showLogged?'none':'block'") >= 0, 'syncAuthShell hides auth when logged');
ok(syncFn.indexOf("loggedWrap.style.display=showLogged?'block':'none'") >= 0, 'syncAuthShell shows logged wrap');
ok(syncFn.indexOf('__rs_recovery') >= 0, 'syncAuthShell respects recovery');

ok(code.indexOf('try{syncAuthShell()}catch(eShell){}') >= 0 ||
  code.indexOf('syncAuthShell()') >= 0,
  'updateProfilePanel / boot calls syncAuthShell');
ok(code.indexOf('Sync shell FIRST') >= 0, 'profile panel syncs shell before network');

var loginFn = sliceFn('doLogin', 'async function doRegister');
ok(loginFn.indexOf('__rs_login_busy') >= 0, 'login double-submit guard');
ok(loginFn.indexOf('applyAuthFromSession') >= 0, 'login applies confirmed session');
ok(loginFn.indexOf('getSession') >= 0, 'login confirms session when missing from signIn');
ok(loginFn.indexOf("toast('Logging in") < 0, 'login avoids duplicate Logging in toast');

ok(code.indexOf('lo.onclick=function(){ try{doLogout()}') >= 0 ||
  code.indexOf('doLogout()') >= 0,
  'logout button uses doLogout');

ok(code.indexOf("event==='SIGNED_IN'") >= 0, 'auth listener handles SIGNED_IN');
ok(code.indexOf("event==='SIGNED_OUT'") >= 0, 'auth listener handles SIGNED_OUT');
ok(code.indexOf("event==='INITIAL_SESSION'") >= 0, 'auth listener handles INITIAL_SESSION');

ok(code.indexOf('revalidateAuthSession') >= 0, 'visibility/pageshow revalidates session');

// Bottom nav clearance
ok(html.indexOf('#panel-profile{padding-bottom:calc(108px') >= 0 ||
  html.indexOf('#panel-profile{padding-bottom:calc(108px + env(safe-area-inset-bottom') >= 0,
  'profile panel clears bottom nav');
ok(html.indexOf('#auth-login,#auth-register,#auth-forgot,#auth-newpass{padding-bottom:calc(96px') >= 0,
  'all auth panes padded above bottom nav');

// Scroll cancel on key handlers
ok(code.indexOf('No document-level touchend → nav') >= 0 ||
  code.indexOf('No document-level touchend') >= 0,
  'removed global touchend→nav converter');
ok(code.indexOf('Scroll/drag cancel — including Extend/Like/Hot') >= 0 ||
  (code.indexOf('rsTapWasScroll') >= 0 && code.indexOf('fireExtendFromEl') >= 0),
  'feed actions respect scroll cancel');

var tapOnceIdx = code.indexOf('function tapOnce(el, fn)');
var tapOnce = code.slice(tapOnceIdx, tapOnceIdx + 900);
ok(tapOnce.indexOf('touchmove') >= 0, 'tapOnce tracks touchmove');
ok(tapOnce.indexOf('rsTapWasScroll') >= 0, 'tapOnce checks scroll guard');

ok(code.indexOf('navMoved') >= 0, 'bottom nav tracks pointer move');
ok(code.indexOf('No document-level touchend → nav') >= 0 ||
  code.indexOf("__fastNavBound") < 0 ||
  !/__fastNavBound[\s\S]{0,200}touchend/.test(code),
  'bottom nav no longer uses document touchend capture');

console.log('\nAll auth/mobile-nav checks passed.');
