#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var campaign = require('../lib/safety-notice-campaign');

var root = path.join(__dirname, '..');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

var HOUR = 60 * 60 * 1000;
var t0 = 1_700_000_000_000;

/* —— Pure scheduling (lib kept for API / history) —— */
var fresh = campaign.normalizeState(null, t0);
assert(fresh.campaign_id === campaign.CAMPAIGN_ID, 'fresh state uses campaign id');
assert(fresh.display_count === 0 && fresh.last_shown_at == null, 'fresh starts at 0 displays');
assert(campaign.shouldShow(fresh, t0).show === true, 'lib still schedules first visit (server-side helper)');

var m1 = campaign.markShown(fresh, t0);
assert(m1.ok && m1.state.display_count === 1, 'close/show marks display 1');
assert(campaign.shouldShow(m1.state, t0 + HOUR).show === false, 'refresh within 12h does not re-show');
assert(campaign.shouldShow(m1.state, t0 + 12 * HOUR).show === true, 'shows again after 12h');

var state = m1.state;
for (var i = 2; i <= 6; i++) {
  var at = t0 + (i - 1) * 12 * HOUR;
  var m = campaign.markShown(state, at);
  assert(m.ok && m.state.display_count === i, 'mark display #' + i);
  state = m.state;
}
assert(campaign.shouldShow(state, t0 + 72 * HOUR - 1000).show === false, 'sixth display stops further shows');
assert(state.display_count === 6, 'max six displays');

var late = campaign.normalizeState(
  { campaign_id: campaign.CAMPAIGN_ID, campaign_start: t0, last_shown_at: t0, display_count: 1 },
  t0
);
assert(campaign.shouldShow(late, t0 + 72 * HOUR).show === false, 'auto-stops after 72h from start');
assert(campaign.campaignEnded(late, t0 + 72 * HOUR) === true, 'campaignEnded at 72h');

var old = campaign.normalizeState(
  { campaign_id: 'legacy_popup_v0', campaign_start: t0 - 999 * HOUR, last_shown_at: t0 - 900 * HOUR, display_count: 99 },
  t0
);
assert(old.display_count === 0 && old.campaign_id === campaign.CAMPAIGN_ID, 'legacy dismissals do not exclude new campaign');
assert(campaign.shouldShow(old, t0).show === true, 'existing users still enter new campaign');

var dup = campaign.markShown(m1.state, t0 + 500);
assert(dup.ok === false && dup.reason === 'duplicate', 'race guard blocks duplicate marks');

var merged = campaign.mergeStates(
  { campaign_id: campaign.CAMPAIGN_ID, campaign_start: t0 + 1000, last_shown_at: t0 + 1000, display_count: 1 },
  { campaign_id: campaign.CAMPAIGN_ID, campaign_start: t0, last_shown_at: t0 + 12 * HOUR, display_count: 2 },
  t0 + 13 * HOUR
);
assert(merged.campaign_start === t0, 'merge keeps earlier campaign_start');
assert(merged.display_count === 2, 'merge keeps higher display_count');

/* —— Product wiring: popup retired —— */
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var api = fs.readFileSync(path.join(root, 'api/safety-notice-campaign.js'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));

assert(html.indexOf('id="modal-safety-notice"') < 0, 'safety notice modal markup removed');
assert(html.indexOf('id="btn-menu-safety-notice"') < 0, 'SAFETY NOTICE menu link removed');
assert(html.indexOf('data-sm="safety"') < 0, 'side-menu safety action removed');
assert(html.indexOf('assets/safety-notice-en.jpg') < 0, 'popup image no longer referenced in HTML');
assert(app.indexOf('Campaign retired') >= 0 || app.indexOf('Safety Notice campaign retired') >= 0, 'app marks campaign retired');
assert(/async function maybeShowSafetyNotice[\s\S]{0,400}return false/.test(app), 'maybeShowSafetyNotice no longer auto-opens');
assert(app.indexOf('maybeShowSafetyNotice();') < 0, 'boot no longer calls maybeShowSafetyNotice');
assert(api.indexOf('__SAFETY_NOTICE_CAMPAIGN__') >= 0, 'server board kept for historical sync');
assert(html.indexOf('app.' + build.build + '.p0.js') >= 0, 'index.html chunk build synced');
assert(app.indexOf("window.__RS_APP_BUILD=window.__RS_APP_BUILD||'" + build.build + "'") >= 0 ||
  app.indexOf("__RS_APP_BUILD=window.__RS_APP_BUILD||'" + build.build + "'") >= 0,
  'app.js build id synced');

console.log('\nSafety notice campaign tests passed.\n');
