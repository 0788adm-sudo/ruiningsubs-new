#!/usr/bin/env node
'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');

var root = path.join(__dirname, '..');
var flag = require(path.join(root, 'lib/randomcam/enabled.js'));
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var client = fs.readFileSync(path.join(root, 'randomcam.js'), 'utf8');

assert.strictEqual(flag.RANDOM_CAM_ENABLED, false, 'server flag paused');
assert(html.includes('window.RANDOM_CAM_ENABLED=false'), 'client flag paused');
assert(html.includes('id="rc-paused-gate"'), 'paused overlay exists');
assert(html.includes('html.rc-paused #btn-explore-randomcam'), 'Explore card hidden while paused');
assert(client.includes('randomCamPaused()'), 'client refuses to start while paused');
assert(client.includes("throw new Error('paused')"), 'client RPC blocked while paused');

function invoke(handler, body, method) {
  return new Promise(function (resolve, reject) {
    var req = {
      method: method || 'POST',
      headers: { 'content-type': 'application/json' },
      body: body,
      query: {},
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
  var api = require(path.join(root, 'api/randomcam.js'));
  var turn = require(path.join(root, 'api/randomcam-turn.js'));

  var lobby = await invoke(api, { action: 'lobby' });
  assert.strictEqual(lobby.status, 200);
  assert.strictEqual(lobby.body.paused, true);
  assert.strictEqual(lobby.body.online, 0);

  var join = await invoke(api, {
    action: 'join',
    guestId: '11111111-1111-4111-8111-111111111111',
  });
  assert.strictEqual(join.status, 503);
  assert.strictEqual(join.body.error, 'paused');

  var next = await invoke(api, {
    action: 'next',
    guestId: '11111111-1111-4111-8111-111111111111',
  });
  assert.strictEqual(next.status, 503);

  var turnOut = await invoke(turn, {}, 'GET');
  assert.strictEqual(turnOut.status, 503);
  assert.strictEqual(turnOut.body.error, 'paused');

  console.log('test-randomcam-paused: ok');
})().catch(function (e) {
  console.error(e);
  process.exit(1);
});
