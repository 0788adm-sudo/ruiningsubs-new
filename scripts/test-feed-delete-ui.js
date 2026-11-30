#!/usr/bin/env node
/**
 * Feed/wall cards hide Delete (detail-only); Comment stays;
 * detail keeps Delete + $5 / 50 Coins flow (PayPal · Throne · Coins · admin verify).
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
var code = html + '\n' + app;

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

function fnBody(name) {
  var re = new RegExp('function ' + name + '\\([\\s\\S]*?\\n    function ');
  var m = code.match(re);
  return m ? m[0] : '';
}

var cardBtns = fnBody('postCardActionButtons');
var normalFeed = fnBody('normalFeedPostHtml');

assert(cardBtns.indexOf('universalDeleteButtonHtml') < 0, 'postCardActionButtons has no Delete');
assert(cardBtns.indexOf('openRemove') < 0, 'postCardActionButtons does not openRemove');
assert(normalFeed.indexOf('universalDeleteButtonHtml') < 0, 'normalFeedPostHtml has no Delete');
assert(normalFeed.indexOf('openRemove') < 0, 'normalFeedPostHtml does not openRemove');
assert(/function postCardActionButtons[\s\S]*?feed-cmt-span/.test(code), 'Comment centering helper in postCardActionButtons');
assert(/nf-feed-comment/.test(code), 'normal feed Comment marked for balanced layout');
assert(/id="btn-remove-led-label"/.test(code), 'detail Delete button id present');
assert(/universalDeleteButtonHtml\(post,\s*\{\s*style:\s*'dx'\s*\}/.test(code), 'Delete remains inside post detail');
assert(html.indexOf('btn-remove-paypal') >= 0 && html.indexOf('btn-remove-throne') >= 0, 'PayPal + Throne kept');
assert(html.indexOf('I paid $5 — pending admin verification') >= 0 || html.indexOf('I paid $5 — pending admin verify') >= 0, 'I paid kept');
assert(html.indexOf('id="btn-remove-rights"') < 0, 'rights button element removed');
assert(html.indexOf('onclick="confirmRemoveRights()"') < 0, 'no rights onclick in UI');
assert(code.indexOf('Problems with this post? Contact us:') >= 0, 'contact notice copy');
assert(code.indexOf('mailto:ruiningsubs@gmail.com') >= 0, 'contact email');
assert(code.indexOf('Telegram: @mastersan01') >= 0, 'contact Telegram');
assert(code.indexOf('universalDeleteButtonHtml') >= 0, 'universal Delete helper');
assert(html.indexOf('10 Coins') >= 0 || html.indexOf('Coins or $5') >= 0, 'third-party paid delete path');
assert(code.indexOf('You already have a pending delete request') >= 0, 'duplicate remove request blocked');
assert(code.indexOf('function shortDisplayUser') >= 0, 'anon names shortened for display');
assert(code.indexOf("return 'Sub'+num") >= 0 || /Sub\d+/.test(code), 'anon display uses SubN numbers');

console.log('\nFeed delete UI checks passed');
