#!/usr/bin/env node
'use strict';
/**
 * Ruin Roulette 100-position catalog.
 * Slots 1-5 free pin, 6-9 claim 10 coins, 10 verification,
 * 11-25 confessions that open an inline text box on the roulette panel,
 * 26-100 proof tasks.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var EXPECTED = [
  'Pin a public post for free',
  'Pin a public post for free',
  'Pin a public post for free',
  'Pin a public post for free',
  'Pin a public post for free',
  'Claim 10 coins',
  'Claim 10 coins',
  'Claim 10 coins',
  'Claim 10 coins',
  'Win free verification',
  'Confess your dirtiest adult diaper fantasy',
  'Confess that you love drinking piss',
  'Confess how small and pathetic your dick is',
  "Confess you're a complete cuckold loser",
  'Confess your foot fetish in graphic detail',
  'Confess you love wearing dirty socks for days',
  'Confess you shit yourself and get off on it',
  'Confess your most humiliating bathroom moment',
  "Confess you're a sissy who worships feet and socks",
  'Confess your scat play desires',
  'Confess your micropenis humiliation',
  'Confess you get hard being publicly exposed',
  'Confess your cuckold fantasy involving your girlfriend',
  'Confess you piss yourself at work or in public',
  'Confess your ultimate humiliation fantasy',
  'Take a photo of your dirty socks and post it',
  'Write "I have a tiny dick" on your body and post proof',
  'Post a video sniffing your own dirty feet',
  'Wear an adult diaper and post a photo of it',
  'Record yourself saying "I\'m a worthless cuck" and post it',
  'Post a clear photo of your small penis',
  'Lick your dirty socks on camera and post the video',
  'Take a piss selfie in the bathroom and post it',
  'Write a humiliating caption on a photo of yourself and post it',
  'Post a photo of your feet after a long day (dirty)',
  'Post a video of you begging for foot worship',
  'Post a photo of your dirty underwear',
  'Take a bathroom photo showing how small your cock is',
  'Record a video saying "I\'m a marica with a micro penis"',
  'Post a photo of yourself in an adult diaper',
  'Sniff your own piss-soaked socks on camera',
  'Write "tiny dick loser" on your forehead and post a selfie',
  'Post a video of you smelling your own shit-stained underwear',
  'Take a photo of your feet in dirty socks and post it',
  "Record yourself confessing you're a cuck while looking at the camera",
  'Post a photo of your small dick next to a ruler',
  'Wear dirty socks for 24h and post a close-up',
  'Post a video of you drinking your own piss',
  'Write "I\'m a pathetic diaper pig" on paper and hold it while posting',
  'Post a photo of your face with "cuck" written on it',
  'Record a video of you licking the floor or something dirty',
  'Post a photo of your ass in a diaper',
  'Take a photo of your feet and say "worship these" in the caption',
  'Post a video of you saying "I love being a sissy loser"',
  'Write "small dick" on your cock and post a photo',
  'Post a photo of your dirty socks with "sniff me" written',
  'Record yourself begging to be exposed more',
  'Post a photo of yourself pissing in a diaper',
  'Take a close-up of your micropenis and post it',
  'Post a video of you smelling your own feet for 30 seconds',
  'Write "I\'m a cornudo" 10 times on paper and post the photo',
  'Post a photo of your bathroom with your dirty underwear on the floor',
  'Record a video of you saying "my dick is useless"',
  'Post a photo of your feet after stepping on something dirty',
  'Take a photo of your face while wearing a diaper',
  'Post a video of you licking dirty socks',
  'Write "piss pig" on your body and post proof',
  'Post a photo of your small cock in a bathroom mirror',
  'Record yourself saying "I deserve to be ruined"',
  'Post a photo of your dirty socks with cum on them (or pretend)',
  'Take a photo of your ass and say "cuck me"',
  'Post a video of you confessing your scat fetish',
  'Write "diaper baby" on your chest and post a selfie',
  'Post a photo of your feet in used socks',
  'Record a video of you pissing yourself',
  'Post a photo of your face with "tiny dick faggot" written',
  'Take a photo of your dirty underwear after wearing it for days',
  'Post a video of you begging for more humiliation',
  'Write "I\'m a loser with a micro penis" and hold it up',
  'Post a photo of your feet and toes close-up',
  'Record yourself saying "I love being a cuckold"',
  'Post a photo of yourself in a bathroom looking pathetic',
  'Take a photo of your small dick and post it with a humiliating caption',
  'Post a video of you sniffing your own dirty socks',
  'Write "exposed forever" on your body and post it',
  'Post a photo of your ass in dirty underwear',
  'Record a video of you saying "my girlfriend would laugh at my dick"',
  'Post a photo of your feet after a long day of work',
  'Take a photo of your face while pissing or in the bathroom',
  'Post a video of you licking your own feet',
  'Write "I\'m a pathetic sissy" on paper and post the photo',
  'Post a photo of your dirty socks with "worship these"',
  'Record yourself confessing you get off on being ruined',
  'Post a photo of your micropenis with a measuring tape',
  'Take a photo of your diapered ass and post it',
  'Post a video of you saying "I deserve public exposure"',
  'Write "cuck loser" on your forehead and take a selfie',
  'Post a photo of your feet in the dirtiest socks you have',
  'Record a video of you begging to be treated like a toilet',
  'Post a photo of yourself looking as pathetic as possible with a humiliating caption'
];

assert(EXPECTED.length === 100, 'fixture has 100 titles');

var start = app.indexOf('var ROULETTE_OPTIONS = [');
assert(start > 0, 'ROULETTE_OPTIONS present');
var end = app.indexOf('window.ROULETTE_OPTIONS=ROULETTE_OPTIONS;', start);
assert(end > start, 'ROULETTE_OPTIONS assignment follows array');
var block = app.slice(start, end);
var titles = [];
var re = /title:'((?:\\'|[^'])*)'/g;
var m;
while ((m = re.exec(block))) titles.push(m[1].replace(/\\'/g, "'"));
assert(titles.length === 100, 'exactly 100 roulette titles (got ' + titles.length + ')');
for (var i = 0; i < 100; i++) {
  assert(titles[i] === EXPECTED[i], 'slot ' + (i + 1) + ' matches exact list');
}

var objs = block.split(/\n\s*\{/).slice(1);
assert(objs.length === 100, '100 option objects');
for (var p = 0; p < 5; p++) {
  assert(/pin_prize\s*:\s*true/.test(objs[p]) && /rewardKind:'pin_new_publication'/.test(objs[p]), 'slot ' + (p + 1) + ' is free pin');
}
for (var c = 5; c < 9; c++) {
  assert(/coins_prize\s*:\s*true/.test(objs[c]) && /coins:10/.test(objs[c]), 'slot ' + (c + 1) + ' claims 10 coins');
}
assert(/verification_prize\s*:\s*true/.test(objs[9]) && /rewardKind:'verification'/.test(objs[9]), 'slot 10 is free verification');
for (var k = 10; k < 25; k++) {
  assert(/confession\s*:\s*true/.test(objs[k]) && /wall_confessions\s*:\s*true/.test(objs[k]), 'slot ' + (k + 1) + ' is a confession');
  assert(objs[k].indexOf("questionText:'" + EXPECTED[k].replace(/'/g, "\\'") + "'") >= 0, 'slot ' + (k + 1) + ' keeps confession prompt');
}
for (var n = 25; n < 100; n++) {
  assert(/requireMedia\s*:\s*true/.test(objs[n]), 'slot ' + (n + 1) + ' requires proof media');
  assert(!/confession\s*:\s*true/.test(objs[n]), 'slot ' + (n + 1) + ' is a normal proof task');
}

assert(/100 tasks on the wheel/.test(html), 'roulette panel says 100 tasks');
assert(/Ruin Roulette[\s\S]{0,120}100 tasks/.test(html), 'menu roulette 100 tasks');
assert(html.includes('id="btn-roulette-claim-verification"'), 'verification claim button exists');
assert(html.includes('id="wall-confessions-composer"'), 'Wall Confessions panel exists');
assert(app.includes('function renderRouletteConfessionComposer'), 'roulette confession composer stays on the wheel');
assert(app.includes('renderRouletteConfessionComposer(rouAssigned)'), 'landing a confession opens the inline text box');
assert(!app.includes('openRouletteWallConfessionPanel(rouAssigned)'), 'landing a confession does not leave roulette');
assert(app.includes('function claimRouletteVerificationReward'), 'verification claim helper');
assert(app.includes('claimRouletteCoinsReward(playId, opt)'), 'coin prize credits on land');
assert(app.includes('unlockPinPublicationReward(\'roulette\''), 'pin prize uses free pin publication flow');
assert(/option_count:ROULETTE_OPTIONS\.length\|\|100/.test(app), 'client sends 100 option count');
assert(api.includes('Math.min(120'), 'server accepts 100-slot wheels');
assert(api.includes("action === 'claim_verification'"), 'server grants verification prizes');
assert(api.includes('verification_prize'), 'spin records verification eligibility');
assert(app.includes('requireMedia:opt.requireMedia!==false && !opt.confession'), 'normal tasks still require proof media');
assert(app.includes('ROULETTE_FREE_PER_DAY=3') || app.includes('GAME_FREE_USES=3'), '3 free spins retained');
assert(app.includes('ROULETTE_PACK_SPINS=10') && app.includes('ROULETTE_PACK_FC=10'), '10 coins for 10 spins retained');

console.log('\nOK · roulette-100-content');
