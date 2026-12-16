#!/usr/bin/env node
'use strict';
/**
 * Admin requests must land as notifications on the mastersan account,
 * including blackmail / content-removal delete requests.
 */
const fs = require('fs');
const path = require('path');

function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

const root = path.join(__dirname, '..');
const build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
const appPath = path.join(root, 'app.' + build.build + '.js');
const app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
const removal = fs.readFileSync(path.join(root, 'api/removal-request.js'), 'utf8');
const adminReq = fs.readFileSync(path.join(root, 'api/admin-request.js'), 'utf8');
const printApi = fs.readFileSync(path.join(root, 'api/print-submit.js'), 'utf8');
const gamePack = fs.readFileSync(path.join(root, 'api/game-pack-request.js'), 'utf8');

assert(removal.indexOf("to_username: to") >= 0 || removal.indexOf('to_username: to') >= 0, 'removal notify writes each alias');
assert(removal.indexOf("'mastersan'") >= 0, 'removal notify includes mastersan');
assert(removal.indexOf("to_username: 'admin'") < 0 || removal.indexOf("to_username: to") >= 0, 'removal SB notifs are not admin-only');
assert(/sbRest\('\/rest\/v1\/notifications'[\s\S]{0,400}to_username: to/.test(removal), 'removal persists SB notification per alias');
assert(removal.indexOf('blackmail_extortion') >= 0 || fs.readFileSync(path.join(root, 'lib/removal-media.js'), 'utf8').indexOf('blackmail_extortion') >= 0, 'blackmail reason exists');

assert(adminReq.indexOf("'mastersan'") >= 0, 'admin-request aliases include mastersan');
assert(adminReq.indexOf('persistSbNotification(aliases[si]') >= 0, 'admin-request SB notifs for every kind');

assert(printApi.indexOf("type: 'print_order'") >= 0, 'print submit notifies print_order');
assert(printApi.indexOf('persistPrintSbNotif') >= 0, 'print submit persists SB inbox rows');
assert(printApi.indexOf("'mastersan'") >= 0, 'print submit targets mastersan');

assert(gamePack.indexOf("'mastersan'") >= 0, 'game pack requests notify mastersan');

assert(app.indexOf("to_username:'mastersan'") >= 0 || app.indexOf("'mastersan'") >= 0, 'SPA knows mastersan recipient');
assert(app.indexOf('cfTargets=[\'admin\',\'MasterSan\',\'mastersan\',\'mastersan01\']') >= 0, 'notifyAdminPayment CF fan-out includes mastersan');
assert(app.indexOf("targets=['admin','MasterSan','mastersan','mastersan01']") >= 0, 'notifyAdminPayment SB fan-out includes mastersan');
assert(app.indexOf('isAdminRequestNotifType') >= 0, 'inbox classifies admin request notif types');
assert(app.indexOf('content_removal') >= 0, 'inbox handles content_removal');
assert(app.indexOf('fetchCfNotifs(cfNames[ni])') >= 0, 'mastersan inbox merges CF admin-request notifs');
assert(app.indexOf("openAdminSection('freeremoval')") >= 0, 'blackmail removal notif opens free-removal admin queue');
assert(app.indexOf("kind:'remove_request'") >= 0 && app.indexOf('notifyAdminPayment') >= 0, 'paid delete still notifies admin');
assert(app.indexOf("reason:reason") >= 0 || app.indexOf('reason:reason') >= 0, 'free removal form submits reason');
assert(app.indexOf('blackmail_extortion') >= 0, 'SPA lists blackmail_extortion');

console.log('\nMasterSan admin-request notification checks passed');
