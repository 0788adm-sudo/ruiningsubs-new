#!/usr/bin/env node
/**
 * Regression guards: report placement, video likes/comments, roulette unlock,
 * Tic-Tac-Toe rewards + defeat task UX.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
var code = html + '\n' + app;
var apiRemoval = fs.readFileSync(path.join(root, 'api/removal-request.js'), 'utf8');
var apiGame = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL · ' + m);
    process.exit(1);
  }
  console.log('PASS · ' + m);
}

// 1–2 Report only on posts / privacy — not explore/nav/global footer
assert(code.indexOf('Report this post') >= 0, 'discreet Report this post label');
assert(html.indexOf('site-free-removal-slot') < 0 || /site-free-removal-slot[\s\S]{0,80}innerHTML=''/.test(code) || html.indexOf('id="site-free-removal-slot"') < 0, 'global footer report slot removed');
assert(html.indexOf('openFreeRemovalForm(null)') < 0 || html.indexOf('sm-item" onclick="closeSideMenu();openFreeRemovalForm') < 0, 'side menu report entry removed');
assert(html.indexOf('legal-free-removal-slot') >= 0, 'privacy slot keeps accessible removal path');
assert(code.indexOf("freeRemovalCtaHtml({compact:true,context:'detail',postId:pid})") >= 0 || code.indexOf('postId:pid') >= 0, 'detail report tied to post id');
assert(!/function postCardHtml[\s\S]{0,2500}freeRemovalCtaHtml/.test(app), 'no report CTA in postCardHtml');
assert(!/function drawVideoGrid[\s\S]{0,800}freeRemovalCtaHtml/.test(app), 'no report CTA in video grid builder');

// 3–5 English reporting + compact confirm
assert(html.indexOf('Report submitted') >= 0, 'confirm title English');
assert(html.indexOf('Your request has been received. Our team will review it.') >= 0, 'confirm body English');
assert(html.indexOf('Submit report') >= 0, 'submit button English');
assert(html.indexOf('Privacy &amp; Security') >= 0 || html.indexOf('Privacy & Security') >= 0, 'Privacy & Security label');
assert(apiRemoval.indexOf('Your request has been received. Our team will review it.') >= 0, 'API ack English');
assert(html.indexOf('frc-confirm-ico') >= 0, 'compact confirm icon');

// 6–7 Video likes + comments
assert(/vid-acts/.test(code), 'video interaction row class');
assert((code.indexOf("'♡'") >= 0 || code.indexOf("'♥'") >= 0) && code.indexOf('💬 Comments') >= 0, 'video Like + Comments actions');
assert(/quickLike\(/.test(code) && /openDetail\([^,]+,\s*true\)/.test(code), 'video like + comments wired');
assert(code.indexOf('persistLikes') >= 0, 'likes persist helper intact');
assert(code.indexOf('__commentLock') >= 0, 'comment duplicate-tap lock');

// 8–9 Roulette unlock
assert(html.indexOf('Unlock 10 spins · 10 Coins') >= 0, 'unlock CTA present');
assert(html.indexOf('Check for approved unlock') < 0, 'old check unlock CTA gone');
assert(code.indexOf('Not enough Coins. Recharge your wallet to unlock 10 spins.') >= 0, 'insufficient coins message');
assert(/why:'roulette_pack'/.test(code) && /HIGHLIGHTED PACK/.test(code), 'insufficient balance highlights $5 pack');
assert(/ROULETTE_PACK_FC|roulette_pack:\s*10/.test(code) || apiGame.indexOf('FC_COST_ROULETTE_PACK') >= 0, '10 coin pack cost intact');

// 10–11 TTT rewards idempotent
assert(code.indexOf('Reward unlocked: 1 pinned post') >= 0, 'victory pin reward copy');
assert(code.indexOf('Congratulations! You won.') >= 0, 'victory congratulations copy');
assert(/ch\.wins\s*>=\s*3/.test(code) && /grantTrikiPinReward/.test(code), 'pin only after 3 wins');
assert(code.indexOf("playId=rewardKey") >= 0 || code.indexOf("triki_pin_'+") >= 0 || code.indexOf('triki_pin_') >= 0, 'idempotent pin play id');
assert(apiGame.indexOf('wins >= 3') >= 0 && apiGame.indexOf('pin_granted') >= 0, 'server pin gate intact');
assert(code.indexOf("result==='win' && ch.wins>=3") >= 0 || /result==='win'[\s\S]{0,80}ch\.wins>=3/.test(code), 'client grants pin only on win');

// 12–14 Defeat tasks
assert(code.indexOf('You lost this match.') >= 0, 'clear defeat copy');
assert(code.indexOf('Optional task:') >= 0 || code.indexOf('Optional defeat task') >= 0, 'optional task explanation');
assert(code.indexOf('View task') >= 0, 'single view-task action');
assert(code.indexOf('YOUR MATCH TASKS') >= 0, 'TTT section renamed away from pick-any catalog');
assert(/game==='tic_tac_toe'[\s\S]{0,400}pendingGameTasks/.test(code), 'TTT tasks filter to assigned only');
assert(code.indexOf('Defeat tasks appear only after a loss') >= 0, 'empty state explains assignment');

// 15 Mobile / identity
assert(html.indexOf('vid-acts') >= 0 || code.indexOf('.vid-acts') >= 0, 'video acts CSS for touch targets');
assert(html.indexOf('#free-removal-modal .modal{max-width:380px') >= 0 || html.indexOf('max-width:380px') >= 0, 'compact report modal');

console.log('\nUI cleanup / video / roulette / TTT regression checks passed');
