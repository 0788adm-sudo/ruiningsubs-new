#!/usr/bin/env node
'use strict';
/**
 * Guards for pin auto-activation, privacy route, and story thumb/ring fixes.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var game = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');
var stories = fs.readFileSync(path.join(root, 'lib', 'stories.js'), 'utf8');
var vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— 1. Auto-pin after publish ——
assert(game.indexOf('function patchFeaturedSupabase') >= 0, 'server dual-writes Spotlight via Supabase');
assert(game.indexOf('sbOk: !!(sbPin && sbPin.ok)') >= 0 || game.indexOf('sbOk:') >= 0, 'grantPinReward exposes sbOk');
assert(app.indexOf("action:'claim_pin_new'") >= 0, 'client claims pin_new on publish');
assert(app.indexOf('adminPinRes') >= 0, 'client adminPin for Spotlight after publish');
assert(app.indexOf('rs_pin_claim_') >= 0, 'idempotent local pin claim lock');
assert(/pinOk\s*=\s*!!\(adminPinOk\|\|claimOk\)/.test(app), 'pin succeeds if SB Spotlight OR server claim works');
assert(app.indexOf('reward stays pending') >= 0, 'failed pin keeps reward');
assert(app.indexOf('function unlockPinPublicationReward') >= 0, 'shared unlock for Roulette/Dice/Triki');
assert(app.indexOf("unlockPinPublicationReward('roulette'") >= 0, 'roulette unlock shared');
assert(app.indexOf("unlockPinPublicationReward('dice'") >= 0, 'dice unlock shared');
assert(app.indexOf("unlockPinPublicationReward('tic_tac_toe'") >= 0 || app.indexOf("unlockPinPublicationReward('triki'") >= 0, 'triki unlock shared');
assert(game.indexOf('DICE_PIN_PRIZE_RATE') >= 0, 'server dice pin prize');
assert(game.indexOf('PIN_PUBLICATION_HOURS') >= 0, 'unified 48h pin hours');
assert(game.indexOf('pin_publication_task') >= 0 || game.indexOf('pin_new_publication_pending') >= 0, 'triki grants pending pin task');

// —— Hide Match / tele from task UI ——
assert(app.indexOf('function sanitizeTaskPublicText') >= 0, 'sanitizeTaskPublicText');
assert(app.indexOf('function pinPublicationPublicCopy') >= 0, 'pinPublicationPublicCopy');
assert(app.indexOf("Do not choose an existing publication") >= 0, 'clean pin instructions copy');
assert(app.indexOf("lines.push('Match: '+String(task.sessionId))") < 0, 'caption no longer appends Match IDs');
assert(app.indexOf("'Match: '+esc(String(t.sessionId") < 0, 'Triki cards no longer show Match IDs');
assert(app.indexOf('tele(?:gram)?:') >= 0 || app.indexOf('\\btele(?:gram)?:') >= 0 || app.indexOf('telegram)?:') >= 0, 'sanitize strips tele/telegram identifiers');

// —— 2. Privacy independent page ——
assert(html.indexOf('id="panel-privacy"') >= 0, 'panel-privacy exists');
assert(html.indexOf('openPrivacyPage()') >= 0, 'menu/footer call openPrivacyPage');
assert(!/legal-end[\s\S]{0,80}scrollIntoView/.test(html) && html.indexOf("el.scrollIntoView({behavior:'smooth'})") < 0, 'no scroll-to-privacy-at-bottom');
assert(app.indexOf("function openPrivacyPage") >= 0, 'openPrivacyPage helper');
assert(app.indexOf("function goBackFromPrivacy") >= 0, 'goBackFromPrivacy helper');
assert(app.indexOf("'privacy':'privacy'") >= 0 || app.indexOf('"privacy":"privacy"') >= 0 || /privacy:'privacy'/.test(app), 'PANEL_ROUTE privacy');
assert(vercel.indexOf('"/privacy"') >= 0, 'vercel rewrite /privacy');
assert(app.indexOf('dx-privacy-compact') >= 0, 'compact privacy under publications');
assert(html.indexOf('Read our Privacy Policy') >= 0 || app.indexOf('Read our Privacy Policy') >= 0, 'compact privacy CTA copy');
assert(html.indexOf('id="legal-end"') >= 0, 'full privacy policy retained');

// —— 3. Story rings (Instagram-style purple) ——
assert(/\.ws-ring\{[\s\S]*?aspect-ratio:1\/1/.test(html) || html.indexOf('aspect-ratio:1/1') >= 0, '1:1 circular story ring');
assert(html.indexOf('#dd2a7b') >= 0 && html.indexOf('#8134af') >= 0, 'purple Instagram-style story ring');
assert(/width:64px;height:64px/.test(html) || /width:58px;height:58px/.test(html), 'proportional story ring size');
assert(html.indexOf('ws-ring-inner') >= 0, 'inner circle crop for avatars');
assert(html.indexOf('ws-glow-pulse') >= 0 || html.indexOf('rgba(129,52,175') >= 0, 'subtle purple glow on active stories');

// —— 4. Story avatars (profile pic or initial — not per-story thumbs) ——
assert(app.indexOf('function storyThumbSrc') >= 0, 'storyThumbSrc');
assert(app.indexOf('function storyProfileAvatarSrc') >= 0, 'storyProfileAvatarSrc prefers profile pics');
assert(app.indexOf('function storyAvatarLetter') >= 0, 'storyAvatarLetter for username initials');
assert(app.indexOf('function hydrateStoryVideoThumbs') >= 0, 'hydrateStoryVideoThumbs for legacy .mov thumbs');
assert(app.indexOf('Making thumbnail') >= 0, 'video publish captures first frame');
assert(stories.indexOf('function pickStoryThumb') >= 0, 'server pickStoryThumb');
assert(stories.indexOf('looksLikeVideoUrl') >= 0, 'server never returns video URL as thumb');

console.log('\nPin / privacy / stories fix checks passed');
