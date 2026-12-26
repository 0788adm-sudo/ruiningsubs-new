#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var assert = require('assert');
var { EventEmitter } = require('events');
var sharp = require('sharp');
var root = path.join(__dirname, '..');
var { watermarkPhotoBuffer, sanitizeUsername, stampUsername, layoutWatermark, MAX_EDGE } = require('../lib/photo-watermark');
var { handleWatermarkPhoto } = require('../lib/watermark-photo-api');
var {
  syncPublicWatermarkName,
  resolvePublicWatermarkName,
  isAnonymousWatermarkName
} = require('../lib/watermark-public-name');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

async function samplePhoto(w, h) {
  return sharp({
    create: { width: w, height: h, channels: 3, background: { r: 36, g: 64, b: 98 } }
  })
    .jpeg({ quality: 84 })
    .toBuffer();
}

function fakeRes() {
  var out = { statusCode: 200, headers: {}, body: null };
  return {
    out: out,
    statusCode: 200,
    setHeader: function (k, v) {
      out.headers[String(k).toLowerCase()] = v;
    },
    end: function (body) {
      out.statusCode = this.statusCode;
      out.body = body;
    }
  };
}

function fakeReq(buf, url) {
  var req = new EventEmitter();
  req.method = 'POST';
  req.url = url || '/api/watermark-photo?u=mastersan';
  req.headers = { 'content-type': 'image/jpeg', host: 'localhost' };
  req.query = {};
  process.nextTick(function () {
    req.emit('data', buf);
    req.emit('end');
  });
  return req;
}

async function orangePixels(buf) {
  var raw = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  var w = raw.info.width;
  var h = raw.info.height;
  var data = raw.data;
  var hits = 0;
  var x0 = Math.floor(w * 0.55);
  var y0 = Math.floor(h * 0.7);
  for (var y = y0; y < h; y++) {
    for (var x = x0; x < w; x++) {
      var i = (y * w + x) * 3;
      var r = data[i];
      var g = data[i + 1];
      var b = data[i + 2];
      if (r > 180 && g > 60 && g < 160 && b < 80) hits++;
    }
  }
  return hits;
}

(async function () {
  assert.equal(sanitizeUsername('@MasterSan!!'), 'MasterSan');
  assert.equal(stampUsername('anon_amxwrgrflrkwsuxis'), '');
  assert.equal(stampUsername('Sub6482'), 'Sub6482');
  assert.equal(layoutWatermark(1280, 860, 'anon_amxwrgrflrkwsuxis').userLabel, '');
  assert.equal(layoutWatermark(1280, 860, 'Sub6482').userLabel, '@Sub6482');
  var compact = layoutWatermark(1280, 860, 'mastersan');
  assert.ok(compact.brandSize <= 42, 'photo logo stays compact, brandSize=' + compact.brandSize);
  assert.ok(compact.blockW <= 320, 'photo logo covers less width, blockW=' + compact.blockW);
  assert.ok(compact.blockH <= 90, 'photo logo covers less height, blockH=' + compact.blockH);
  assert.equal(syncPublicWatermarkName('mastersan'), 'mastersan');
  assert.equal(syncPublicWatermarkName('Sub6482'), 'Sub6482');
  assert.equal(syncPublicWatermarkName('guest'), 'Sub0');
  assert.equal(syncPublicWatermarkName('Anon_6482'), 'Sub6482');
  assert.equal(syncPublicWatermarkName('anon_amxwrgrflrkwsuxis'), '');
  assert.equal(isAnonymousWatermarkName('anon_amxwrgrflrkwsuxis'), true);
  assert.equal(isAnonymousWatermarkName('mastersan'), false);
  var resolved = await resolvePublicWatermarkName('anon_amxwrgrflrkwsuxis', {
    rows: [
      {
        message: JSON.stringify({
          anonymous_user_id: 'amxwrgrflrkwsuxis',
          sub_number: 6482
        })
      }
    ],
  });
  assert.equal(resolved, 'Sub6482');
  var missing = await resolvePublicWatermarkName('anon_missingid99', { rows: [] });
  assert.equal(missing, '');
  assert.ok(fs.existsSync(path.join(root, 'assets/fonts/Anton-Regular.ttf')), 'Anton font bundled');

  var src = await samplePhoto(1280, 860);
  var t0 = Date.now();
  var marked = await watermarkPhotoBuffer(src, 'Sub6482');
  var ms = Date.now() - t0;
  assert.equal(marked.contentType, 'image/jpeg');
  assert.equal(marked.width, 1280);
  assert.equal(marked.height, 860);
  assert.ok(marked.bytes > 1000, 'watermarked jpeg has bytes');
  assert.ok(marked.bytes < src.length * 1.35 + 20000, 'watermark should not inflate size much');
  assert.ok(ms < 1500, 'watermark stayed light, took ' + ms + 'ms');
  var hits = await orangePixels(marked.buffer);
  assert.ok(hits > 40, 'orange .com chip visible in bottom-right, hits=' + hits);

  var big = await samplePhoto(2400, 1800);
  var shrunk = await watermarkPhotoBuffer(big, 'anon_amxwrgrflrkwsuxis');
  assert.ok(Math.max(shrunk.width, shrunk.height) <= MAX_EDGE, 'optimized edge stays within ' + MAX_EDGE);

  var req = fakeReq(src);
  var res = fakeRes();
  await handleWatermarkPhoto(req, res);
  assert.equal(res.out.statusCode, 200);
  assert.equal(res.out.headers['content-type'], 'image/jpeg');
  assert.equal(res.out.headers['x-watermark'], 'ruinexpose');
  assert.ok(Buffer.isBuffer(res.out.body) && res.out.body.length > 1000);

  var app = read('app.js');
  assert.ok(app.indexOf('/api/watermark-photo') >= 0, 'client posts photos to watermark API');
  assert.ok(app.indexOf('function watermarkPublishedPhoto') >= 0, 'client watermark helper');
  assert.ok(app.indexOf('function watermarkPublicName') >= 0, 'client resolves the public watermark name');
  assert.ok(app.indexOf('shortDisplayUser(raw)') >= 0, 'anonymous watermark uses the public Sub name');
  assert.ok(app.indexOf('file=await watermarkPublishedPhoto(file)') >= 0, 'uploads stamp photos before storage');
  assert.ok(app.indexOf("avatar|cover") >= 0, 'profile avatar and banner stay unmarked');

  var vercel = read('vercel.json');
  assert.ok(vercel.indexOf('/api/watermark-photo') >= 0, 'watermark route rewritten without a new Hobby function');
  assert.ok(read('api/publish-audit.js').indexOf('handleWatermarkPhoto') >= 0, 'publish-audit serves watermark');

  console.log('PASS · photo watermark', { ms: ms, inBytes: src.length, outBytes: marked.bytes, orange: hits });
})().catch(function (e) {
  console.error('FAIL · photo watermark', e && e.stack ? e.stack : e);
  process.exit(1);
});
