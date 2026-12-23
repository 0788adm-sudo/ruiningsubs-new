#!/usr/bin/env node
'use strict';
/**
 * Photos pinned by redeeming XP must show the Canjeada label.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var fails = 0;
function ok(cond, msg) {
  if (!cond) {
    fails++;
    console.error('FAIL ·', msg);
  } else console.log('PASS ·', msg);
}

var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/game-xp.js'), 'utf8');
var bundled = fs.readFileSync(path.join(root, 'app.' + build.build + '.js'), 'utf8');

ok(app.indexOf("var XP_REDEEMED_PIN_LABEL='Canjeada'") >= 0, 'label copy is Canjeada');
ok(app.indexOf('function isXpRedeemedPin') >= 0, 'isXpRedeemedPin helper');
ok(app.indexOf('function rememberXpRedeemedPin') >= 0, 'rememberXpRedeemedPin helper');
ok(app.indexOf('function loadXpRedeemedPinMap') >= 0, 'loads XP redeem provenance');
ok(app.indexOf("__GAME_XP_REWARD_REQS__") >= 0, 'reads approved XP pin requests');
ok(app.indexOf('for(var attempt=0;attempt<3;attempt++)') >= 0 && app.indexOf('12000') >= 0, 'retries slow XP pin provenance fetches');
ok(app.indexOf("localStorage.setItem('rs_xp_redeemed_pins'") >= 0, 'caches redeemed pin map');
ok(app.indexOf("pinned-badge xp-redeemed") >= 0, 'photo badge class');
ok(app.indexOf('pinSpotlightLabel') >= 0, 'Spotlight uses redeemed label helper');
ok(app.indexOf("pin:xp_redeem") >= 0, 'client recognizes persisted redeem tag');
ok(html.indexOf('.pinned-badge.xp-redeemed') >= 0, 'badge CSS');
ok(api.indexOf("label: 'Canjeada'") >= 0, 'server pin board label');
ok(api.indexOf('stampXpRedeemedPinTag') >= 0, 'server stamps redeem tag');
ok(api.indexOf("action === 'pin_sources'") >= 0, 'public pin_sources action');
ok(app.indexOf('/api/game-xp?action=pin_sources') >= 0, 'client reads pin_sources');
ok(api.indexOf("tags.indexOf('pin:xp_redeem')") >= 0, 'stamp is idempotent');
ok(bundled.indexOf("XP_REDEEMED_PIN_LABEL='Canjeada'") >= 0, 'versioned bundle includes label');
ok(html.indexOf('app.' + build.build + '.p0.js') >= 0, 'index loads current chunks');

if (fails) {
  console.error('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nXP redeemed pin label checks passed');
