'use strict';

const { watermarkPhotoBuffer, sanitizeUsername, MAX_INPUT_BYTES } = require('./photo-watermark');
const { rawWatermarkName, resolvePublicWatermarkName } = require('./watermark-public-name');

function header(req, name) {
  if (!req || !req.headers) return '';
  var v = req.headers[name] || req.headers[String(name).toLowerCase()] || req.headers[String(name).toUpperCase()];
  if (Array.isArray(v)) v = v[0];
  return String(v || '').trim();
}

function queryUsername(req) {
  var raw = '';
  try {
    var u = new URL(String((req && req.url) || ''), 'http://localhost');
    raw = u.searchParams.get('u') || u.searchParams.get('username') || '';
  } catch (e) {}
  if (!raw && req && req.query) raw = req.query.u || req.query.username || '';
  if (!raw) {
    raw = header(req, 'x-username');
    try {
      raw = decodeURIComponent(raw);
    } catch (e) {}
  }
  // Keep the full anon id. Truncating it would miss the SubN registry.
  return rawWatermarkName(raw) || sanitizeUsername(raw);
}

function readRawBody(req) {
  return new Promise(function (resolve, reject) {
    if (req && Buffer.isBuffer(req.body)) return resolve(req.body);
    if (req && req.body instanceof Uint8Array) return resolve(Buffer.from(req.body));
    if (req && typeof req.body === 'string' && req.body.length) {
      return resolve(Buffer.from(req.body, 'binary'));
    }
    var chunks = [];
    var total = 0;
    var done = false;
    function fail(err) {
      if (done) return;
      done = true;
      reject(err);
    }
    req.on('data', function (c) {
      if (done) return;
      var buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
      total += buf.length;
      if (total > MAX_INPUT_BYTES) {
        var big = new Error('image_too_large');
        big.code = 'image_too_large';
        fail(big);
        try {
          req.destroy && req.destroy();
        } catch (e) {}
        return;
      }
      chunks.push(buf);
    });
    req.on('end', function () {
      if (done) return;
      done = true;
      resolve(Buffer.concat(chunks));
    });
    req.on('error', fail);
  });
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Username');
  res.end(JSON.stringify(body));
}

async function handleWatermarkPhoto(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Username');
    res.setHeader('Access-Control-Max-Age', '86400');
    res.end();
    return;
  }
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  var input;
  try {
    input = await readRawBody(req);
  } catch (e) {
    var code = (e && e.code) || 'read_failed';
    return sendJson(res, code === 'image_too_large' ? 413 : 400, { ok: false, error: code });
  }

  try {
    var publicName = await resolvePublicWatermarkName(queryUsername(req));
    var out = await watermarkPhotoBuffer(input, publicName);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Expose-Headers', 'X-Watermark, Content-Length');
    res.setHeader('X-Watermark', 'ruinexpose');
    res.setHeader('Content-Length', String(out.buffer.length));
    res.end(out.buffer);
  } catch (e) {
    var err = (e && e.code) || 'watermark_failed';
    var status = err === 'image_too_large' ? 413 : err === 'empty_image' || err === 'unsupported_image' || err === 'undecodable_image' ? 400 : 500;
    return sendJson(res, status, { ok: false, error: err });
  }
}

module.exports = {
  handleWatermarkPhoto: handleWatermarkPhoto,
  queryUsername: queryUsername
};
