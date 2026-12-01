#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var { createCommentEngine } = require('../lib/comment-engine');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var mem = {};
var storage = {
  getItem: function (k) { return mem[k] == null ? null : mem[k]; },
  setItem: function (k, v) { mem[k] = String(v); }
};

var fixedNow = Date.UTC(2026, 11, 1, 12, 0, 0);
var engine = createCommentEngine({
  now: function () { return fixedNow; },
  storage: storage
});

assert(typeof engine.seedCommentsFor === 'function', 'seedCommentsFor exported');
assert(engine.SEED_LINES.length > 60, 'wide phrase library (>60), got ' + engine.SEED_LINES.length);
assert(engine.STYLE_ORDER.length >= 10, 'at least 10 styles');
assert(engine.AUTO_HANDLES.every(function (h) {
  return /^(rx_|board_|feed_|auto_|pulse_bot)/.test(h);
}), 'handles are auto-labeled (no real-user impersonation)');

// Old generic-only list should no longer be the sole source.
var legacy = [
  'another one already',
  'public looks right on him',
  'feed material',
  'he looks nervous',
  'ugly and still up'
];
var stillOnlyLegacy = legacy.every(function (l) { return engine.SEED_LINES.indexOf(l) >= 0; }) && engine.SEED_LINES.length <= 30;
assert(!stillOnlyLegacy, 'engine is not the old 24-phrase list');

var videoPost = {
  id: 9001,
  created: fixedNow - 3 * 3600000,
  media_type: 'video',
  media_url: 'https://cdn.example/a.mp4',
  desc: 'first time posting this clip tonight',
  tags: ['video', 'goontok', 'exposed'],
  expires: fixedNow + 3600000
};
var imagePost = {
  id: 9002,
  created: fixedNow - 4 * 3600000,
  media_type: 'image',
  image: 'https://cdn.example/a.jpg',
  images: ['https://cdn.example/a.jpg', 'https://cdn.example/b.jpg'],
  desc: 'album from the weekend',
  tags: ['album:2', 'public'],
  expires: 0
};
var textPost = {
  id: 9003,
  created: fixedNow - 5 * 3600000,
  desc: 'I lied to everyone about where I was',
  tags: ['confession', 'wall_text']
};

var vctx = engine.extractContext(videoPost);
assert(vctx.hasVideo && vctx.hasTimer && vctx.hasDesc, 'video context flags');
assert(!/nervous|ugly|face|pants/i.test(JSON.stringify(vctx)), 'context has no invented visual claims');

var ictx = engine.extractContext(imagePost);
assert(ictx.hasAlbum && ictx.hasImage && !ictx.hasVideo, 'album/image context');

var tctx = engine.extractContext(textPost);
assert(tctx.textOnly && tctx.isConfession, 'confession/text context');

function collect(n, baseId, kind) {
  var texts = [];
  var styles = {};
  var bands = {};
  var starts = {};
  for (var i = 0; i < n; i++) {
    engine.clearCache();
    var post = {
      id: baseId + i,
      created: fixedNow - (2 + (i % 5)) * 3600000,
      media_type: kind === 'video' ? 'video' : kind === 'image' ? 'image' : '',
      media_url: kind === 'video' ? 'https://cdn.example/' + i + '.mp4' : '',
      image: kind === 'image' ? 'https://cdn.example/' + i + '.jpg' : '',
      images: kind === 'image' ? ['https://cdn.example/' + i + '.jpg'] : [],
      desc: kind === 'text' ? 'confession number ' + i + ' about a secret' : 'post caption ' + i,
      tags: kind === 'video' ? ['video'] : kind === 'text' ? ['confession'] : ['photo'],
      expires: kind === 'video' ? fixedNow + 7200000 : 0,
      __rememberAutoComments: true
    };
    var list = engine.seedCommentsFor(post);
    list.forEach(function (c) {
      texts.push(c.text);
      styles[c._style] = (styles[c._style] || 0) + 1;
      bands[c._band] = (bands[c._band] || 0) + 1;
      var first = String(c.text).trim().split(/\s+/)[0].toLowerCase();
      starts[first] = (starts[first] || 0) + 1;
      assert(c._seed === 1 && c._auto === 1, 'auto markers on generated comment');
      assert(engine.AUTO_HANDLES.indexOf(c.username) >= 0, 'auto handle used: ' + c.username);
    });
  }
  return { texts: texts, styles: styles, bands: bands, starts: starts };
}

mem = {};
var batch = collect(40, 50000, 'video');
assert(batch.texts.length >= 20, 'generated a meaningful sample (' + batch.texts.length + ')');

var uniq = Object.create(null);
batch.texts.forEach(function (t) { uniq[String(t).toLowerCase()] = 1; });
var uniqCount = Object.keys(uniq).length;
assert(uniqCount / batch.texts.length >= 0.7, 'high unique ratio ' + uniqCount + '/' + batch.texts.length);

var styleCount = Object.keys(batch.styles).length;
assert(styleCount >= 5, 'multiple styles used (' + styleCount + ')');

var bandCount = Object.keys(batch.bands).length;
assert(bandCount >= 2, 'multiple length bands used (' + bandCount + ')');

var startKeys = Object.keys(batch.starts);
var maxStart = 0;
startKeys.forEach(function (k) { if (batch.starts[k] > maxStart) maxStart = batch.starts[k]; });
assert(maxStart / batch.texts.length <= 0.35, 'no single opening word dominates (' + maxStart + '/' + batch.texts.length + ')');

// Anti-repetition: consecutive generations should not reuse exact recent lines.
mem = {};
engine.clearCache();
var e2 = createCommentEngine({ now: function () { return fixedNow; }, storage: storage });
var seen = [];
var exactDup = 0;
for (var i = 0; i < 25; i++) {
  e2.clearCache();
  var p = {
    id: 70000 + i,
    created: fixedNow - 3 * 3600000,
    media_type: 'image',
    image: 'https://cdn.example/x' + i + '.jpg',
    desc: 'sample drop ' + i,
    tags: ['photo'],
    __rememberAutoComments: true
  };
  var cs = e2.mergeSeedComments(p, []);
  cs.filter(function (c) { return c._auto; }).forEach(function (c) {
    var norm = String(c.text).toLowerCase();
    if (seen.indexOf(norm) >= 0) exactDup++;
    seen.push(norm);
  });
}
assert(exactDup === 0, 'no exact repeats across recent session merges');

// Contextual: video comments should sometimes reference clip/video language more than confession posts.
mem = {};
engine.clearCache();
var videoHits = 0, textHits = 0, videoN = 0, textN = 0;
for (var j = 0; j < 30; j++) {
  engine.clearCache();
  var vp = engine.seedCommentsFor({
    id: 80000 + j,
    created: fixedNow - 4 * 3600000,
    media_type: 'video',
    media_url: 'https://cdn.example/v' + j + '.mp4',
    desc: 'clip caption ' + j,
    tags: ['video'],
    expires: fixedNow + 5000000
  });
  vp.forEach(function (c) {
    videoN++;
    if (/\b(clip|video|vid|replay)\b/i.test(c.text)) videoHits++;
  });
  engine.clearCache();
  var tp = engine.seedCommentsFor({
    id: 81000 + j,
    created: fixedNow - 4 * 3600000,
    desc: 'I kept lying about it ' + j,
    tags: ['confession', 'wall_text']
  });
  tp.forEach(function (c) {
    textN++;
    if (/\b(confession|writing|caption|text)\b/i.test(c.text)) textHits++;
  });
}
assert(videoN > 0 && textN > 0, 'both video and text samples generated');
assert(videoHits > 0, 'video-aware wording appears');
assert(textHits > 0, 'confession/text-aware wording appears');

// Scheduling irregularity: delays should not be identical fixed intervals.
var plans = [];
for (var k = 0; k < 30; k++) {
  plans.push(engine.schedulePlan(92000 + k, fixedNow - 86400000));
}
var withSlots = plans.filter(function (p) { return p.length; });
assert(withSlots.length > 10, 'many posts get scheduled slots');
var delays = {};
withSlots.forEach(function (p) {
  p.forEach(function (s) {
    var mins = Math.round((s.at - (fixedNow - 86400000)) / 60000);
    delays[mins] = (delays[mins] || 0) + 1;
  });
});
assert(Object.keys(delays).length >= 8, 'irregular delay distribution (' + Object.keys(delays).length + ' distinct minute offsets)');

// Similarity helper sanity
assert(engine.jaccard('keep the timer going', 'keep the timer going') === 1, 'jaccard identical');
assert(engine.tooSimilar('leave it up', ['leave it up'], { texts: [], structs: [] }), 'exact tooSimilar');
assert(!engine.tooSimilar('completely different wording here', ['leave it up'], { texts: [], structs: [] }), 'distinct not tooSimilar');

// App.js wiring checks
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
assert(app.indexOf('createCommentEngine') >= 0, 'app bundle includes createCommentEngine');
assert(app.indexOf('cmt-auto-badge') >= 0, 'app renders auto badge');
assert(app.indexOf("data-auto=\"1\"") >= 0 || app.indexOf("data-auto='1'") >= 0 || app.indexOf('data-auto="1"') >= 0, 'auto data attribute');
assert(app.indexOf('mike_44') < 0 || app.indexOf('__rsCommentEngine') >= 0, 'legacy fake handles retired or engine wired');
assert(app.indexOf('he looks nervous') < 0 || app.indexOf('createCommentEngine') >= 0, 'engine present even if legacy phrase remains in banks');
// Empty comments must NOT fall back to inventing SEED_LINES text
assert(!/if\(!line\) line=SEED_LINES\[/.test(app), 'no SEED_LINES fallback for empty real comments');
assert(/if\(!line\) return '';/.test(app), 'empty comments skipped instead of fabricated');

var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(html.indexOf('.cmt-auto-badge') >= 0, 'auto badge CSS present');

console.log('OK · contextual comment engine tests passed');
