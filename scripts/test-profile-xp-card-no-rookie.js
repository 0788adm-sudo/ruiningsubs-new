#!/usr/bin/env node
'use strict';
/**
 * Profile XP card: no cosmetic Rookie/Regular rank.
 * The functional bar is games/tasks next-reward progress (rs-g2-bar).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

var fails = 0;
function ok(cond, msg) {
  if (!cond) {
    fails++;
    console.error('FAIL ·', msg);
  } else {
    console.log('OK ·', msg);
  }
}

var retStart = app.indexOf('function retentionCardHtml');
var retEnd = app.indexOf('function bumpCommentsGiven');
ok(retStart >= 0 && retEnd > retStart, 'retentionCardHtml present');
var retFn = retStart >= 0 && retEnd > retStart ? app.slice(retStart, retEnd) : '';

ok(retFn.indexOf('rs-level-title') < 0, 'profile card has no Rookie rank title');
ok(retFn.indexOf('rs-level-meta') < 0, 'profile card has no Level N · Rookie meta');
ok(retFn.indexOf('numericLevelForXp') < 0, 'profile card does not show cosmetic numeric level');
ok(retFn.indexOf('rs-xp-bar') < 0, 'profile card dropped the rank XP bar');
ok(retFn.indexOf('rs-g2-bar') >= 0, 'profile card keeps games/tasks XP bar');
ok(retFn.indexOf('Next XP reward') >= 0, 'profile card keeps next XP reward line');
ok(retFn.indexOf('Open Challenges') >= 0, 'profile card keeps Open Challenges');
ok(retFn.indexOf('id="btn-profile-open-challenges"') >= 0, 'Open Challenges has stable id');
ok(!/onclick\s*=\s*["']openChallengesHub/.test(retFn), 'Open Challenges has no fragile inline onclick');
ok(app.indexOf('function bindProfileOpenChallenges') >= 0, 'bindProfileOpenChallenges helper present');
ok(app.indexOf('bindProfileOpenChallenges()') >= 0, 'paintProfileRetention wires Open Challenges');
ok(app.indexOf("openChallengesHub({from:'profile'})") >= 0, 'Open Challenges opens hub from profile');
ok(app.indexOf('rsTapOpen(btn') >= 0 || app.indexOf('rsTapOpen(btn,') >= 0, 'Open Challenges uses rsTapOpen on the button');
ok(app.indexOf('function rsTapOpen') >= 0, 'shared rsTapOpen helper present');
ok(app.indexOf("rsTapOpen(bep") >= 0 || /rsTapOpen\(\s*bep/.test(app), 'Edit profile uses rsTapOpen');
ok(app.indexOf("rsTapOpen(pen") >= 0 || /rsTapOpen\(\s*pen/.test(app), 'Avatar pencil uses rsTapOpen');
ok(app.indexOf("rsTapOpen(bap") >= 0 || /rsTapOpen\(\s*bap/.test(app), 'Add photos uses rsTapOpen');
ok(app.indexOf('pickNow') >= 0, 'avatar/banner pick keeps user-gesture for file input');
ok(app.indexOf('no calendar day-of-month numbers') >= 0 || app.indexOf('Dots only') >= 0, 'streak strip omits day-of-month numbers');
ok(app.indexOf("var lab=String(d.getDate())") < 0, 'streak cells no longer use calendar day labels');
ok(app.indexOf("ret==='profile'") >= 0 || app.indexOf('ret===\'profile\'') >= 0, 'Games back returns to profile');
ok(retFn.indexOf('XP earned today ') >= 0 && retFn.indexOf('RS_DAILY_XP_CAP') >= 0, 'profile card keeps daily XP cap');
ok(retFn.indexOf('XP total') >= 0 && retFn.indexOf('does not reset at midnight') >= 0, 'profile card says total XP does not reset');
ok(retFn.indexOf('Streak day ') >= 0 && retFn.indexOf('logged in') >= 0, 'profile card labels streak day and total login days');
ok(/no cosmetic Rookie/.test(retFn), 'comment explains ranks are gone');

var psStart = app.indexOf('function profileStatsHtml');
var psEnd = app.indexOf('var RS_LEVELS=');
ok(psStart >= 0 && psEnd > psStart, 'profileStatsHtml present');
var psFn = psStart >= 0 && psEnd > psStart ? app.slice(psStart, psEnd) : '';
ok(psFn.indexOf('lv.current.name') < 0, 'visitor stats do not render Rookie/Regular rank');
ok(psFn.indexOf('rs-xp-bar') < 0, 'visitor stats do not show rank XP bar');
ok(psFn.indexOf('profile-stats-grid') >= 0, 'stats grid still rendered');

ok(html.indexOf('id="profile-level-card"') >= 0, 'profile-level-card mount remains');
ok(html.indexOf('.rs-g2-bar') >= 0, 'games XP bar CSS remains');

if (fails) {
  console.error('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nProfile XP card Rookie-rank checks passed');
