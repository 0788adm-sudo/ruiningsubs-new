#!/usr/bin/env node
'use strict';

var assert = require('assert');
var path = require('path');

process.env.SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'test-service-role';

// Hung upstream must not become a Vercel 504. The handler should abort
// Supabase fetches and still return 200 for public lobby counts.
global.fetch = function hungFetch(url, opts) {
  return new Promise(function (resolve, reject) {
    var sig = opts && opts.signal;
    function fail() {
      var err = new Error('The operation was aborted');
      err.name = 'AbortError';
      reject(err);
    }
    if (sig) {
      if (sig.aborted) return fail();
      sig.addEventListener('abort', fail);
    }
  });
};

var flag = require(path.join(__dirname, '..', 'lib', 'randomcam', 'enabled.js'));
flag.RANDOM_CAM_ENABLED = true;
var handler = require(path.join(__dirname, '..', 'api', 'randomcam.js'));

function invoke(body, method) {
  return new Promise(function (resolve, reject) {
    var req = {
      method: method || 'POST',
      headers: { 'content-type': 'application/json' },
      body: body,
    };
    var res = {
      statusCode: 0,
      headers: {},
      setHeader: function (k, v) {
        this.headers[k] = v;
      },
      end: function (s) {
        var parsed = {};
        try {
          parsed = JSON.parse(s || '{}');
        } catch (e) {
          parsed = { raw: s };
        }
        resolve({ status: this.statusCode, body: parsed });
      },
    };
    Promise.resolve(handler(req, res)).catch(reject);
  });
}

(async function () {
  var t0 = Date.now();
  var out = await invoke({ action: 'lobby' });
  var dt = Date.now() - t0;
  assert.strictEqual(out.status, 200, 'lobby must not 5xx when supabase hangs, got ' + out.status);
  assert.strictEqual(out.body.ok, true, 'lobby ok on timeout');
  assert(dt < 8000, 'lobby must finish well under Vercel 15s, took ' + dt + 'ms');

  var options = await invoke({}, 'OPTIONS');
  assert.strictEqual(options.status, 204);

  var bad = await invoke({ action: 'join' });
  assert.strictEqual(bad.status, 400);
  assert.strictEqual(bad.body.error, 'guest_id_required');

  global.fetch = function countedFetch() {
    var headers = {
      forEach: function (cb) {
        cb('0-0/3', 'content-range');
      },
    };
    return Promise.resolve({
      ok: true,
      status: 200,
      headers: headers,
      text: async function () {
        return '[]';
      },
    });
  };
  await new Promise(function (resolve) {
    setTimeout(resolve, 1600);
  });
  var counted = await invoke({ action: 'lobby' });
  assert.strictEqual(counted.status, 200);
  assert.strictEqual(counted.body.searching, 3);
  assert.strictEqual(counted.body.live, 6);
  assert.strictEqual(counted.body.online, 9);

  console.log('test-randomcam-timeout: ok (' + dt + 'ms lobby)');
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
