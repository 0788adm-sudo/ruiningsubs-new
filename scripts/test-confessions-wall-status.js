#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var src = html + '\n' + app;

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— CONFESSIONS chip after POSTS (and ID / PEA) ——
var wallBar = html.slice(html.indexOf('id="wall-filter-bar"'), html.indexOf('id="wall-filter-bar"') + 2200);
assert(wallBar.includes('data-wall-filter="text"') && wallBar.includes('>CONFESSIONS<'), 'CONFESSIONS chip present');
assert(wallBar.includes('data-wall-filter="normal"') && wallBar.includes('>POSTS<'), 'POSTS chip present');
assert(wallBar.indexOf('data-wall-filter="id_pea"') < wallBar.indexOf('data-wall-filter="text"'), 'CONFESSIONS sits after ID / PEA');

// —— Facebook-style composer ——
assert(html.includes('id="wall-confessions-composer"'), 'confessions composer markup');
assert(html.includes('What’s on your mind?') || html.includes("What's on your mind?"), 'composer prompt');
assert(html.includes('Write something…') || html.includes('Write something...'), 'composer placeholder');
assert(html.includes('id="btn-wall-confession-publish"') && html.includes('>PUBLISH<'), 'PUBLISH button');
assert(html.includes('id="btn-wall-confession-cancel"'), 'Cancel option');
assert(html.includes('id="btn-wall-confession-enter-q"') && /Next question/.test(html), 'enter question-mode control');
assert(html.includes('id="btn-wall-confession-next-q"') && html.includes('id="btn-wall-confession-skip"'), 'next + close controls');
assert(/Close question/.test(html), 'X closes question (does not advance)');
assert(html.includes('id="btn-wall-confession-free"') && /Write freely/.test(html), 'back to free-text control');
assert(html.includes('FREE DELETE') && html.includes('LOCKED') && html.includes('PERMANENT'), 'three publication management options');
assert(html.includes('id="btn-wall-confession-tier"') && html.includes('id="wall-conf-tier-sheet"'), 'deletion tier bottom sheet trigger + panel');
assert(app.includes('openWallConfessionTierSheet') && app.includes('closeWallConfessionTierSheet'), 'tier sheet helpers');
assert(/setWallConfessionComposerMode\('free'/.test(app) && /btn-wall-confession-skip/.test(app), 'X returns to free mode');
assert(!/skipQ\.addEventListener\([\s\S]{0,120}advanceWallConfessionQuestion\(\{skip:true/.test(app), 'X no longer advances to next question');
assert(html.includes('Text only · no expiration') || html.includes('no expiration'), 'no-expiration copy');
assert(!/No photo required/.test(html), 'composer hint does not say No photo');
assert(app.includes('function publishConfessionStatus') && app.includes('function setupWallConfessionsComposer'), 'status publish + wire helpers');
assert(app.includes('WALL_CONFESSION_CYCLE_QUESTIONS') && app.includes('setWallConfessionComposerMode') && app.includes('advanceWallConfessionQuestion'), 'question-mode helpers');
assert(/How do you feel when they humiliate you in public\?/.test(app), 'includes provided cycle questions');
assert(app.includes('syncWallConfessionsComposer'), 'composer visibility sync');
assert(app.includes("expires_at:null") && app.includes('isConfessionWrite'), 'confessions force no expiration on write');
assert(app.includes('ensureConfessionPublisherIdentity') && app.includes('validateConfessionText'), 'guest identity + content validation');
assert(app.includes('confessionRateGuard') && app.includes('CONFESSION_HOURLY_LIMIT'), 'confession rate limits');
assert(html.includes('wall-confession-hp') || app.includes('wall-confession-hp'), 'honeypot anti-bot field');
assert(html.includes('Guests can publish anonymously') || html.includes('wall-confessions-guest-note'), 'guest publish note on composer');
assert(!/Sign in or continue as guest to publish/.test(app), 'no login-required toast for wall confessions');

// —— No "No photo" placeholder for empty media ——
assert(!/if\(!images\.length\)return '<div class="photo-grid[^']*No photo/.test(app), 'mediaHtml no longer returns No photo block');
assert(/function wallImageHtml[\s\S]{0,400}if\(!playable\)\{[\s\S]{0,120}return ''/.test(app), 'wallImageHtml returns empty for missing src');
assert(app.includes('nf-confession-card') && app.includes('isTextOnly) imgs=[]'), 'text-only cards skip media');

// —— UUID / internal ids hidden ——
assert(app.includes('function sanitizePublicPostText'), 'sanitizePublicPostText helper');
assert(/uid:\/i\.test\(t\)|\^uid:/i.test(app), 'publicTags hides uid:');
assert(app.includes("showTechId") || app.includes('Post ID:') && app.includes('isAdmin'), 'Post ID only for admin in detail');

// —— Card CSS ——
assert(html.includes('.nf-confession-card') || html.includes('article.nf-confession-card'), 'confession card styles');
assert(html.includes('.wall-text-mode'), 'single-column confessions layout');

// —— Separation preserved ——
assert(app.includes("filter==='text'||filter==='confessions'||filter==='confession'"), 'confessions filter aliases');
assert(/function isWallNormalPost\(p\)\{[\s\S]{0,900}wallPostHasMedia\(p\)/.test(app), 'regular posts require media');
assert(/function isWallNormalPost\(p\)\{[\s\S]{0,900}isConfessionTaggedPost/.test(app), 'regular posts exclude confession tags');

console.log('\nOK · confessions-wall-status');
