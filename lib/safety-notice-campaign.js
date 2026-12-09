/**
 * Temporary 72-hour Safety Notice campaign helpers.
 * Shared by api/safety-notice-campaign.js and scripts/test-safety-notice-campaign.js.
 * Client mirrors these rules in app.js (no module bundler).
 */
'use strict';

var CAMPAIGN_ID = 'safety_notice_72h_v1';
var INTERVAL_MS = 12 * 60 * 60 * 1000;
var DURATION_MS = 72 * 60 * 60 * 1000;
var MAX_DISPLAYS = 6;
var DUPLICATE_GUARD_MS = 2000;

function normalizeState(raw, now) {
  now = Number(now) || Date.now();
  if (!raw || typeof raw !== 'object' || String(raw.campaign_id || '') !== CAMPAIGN_ID) {
    return {
      campaign_id: CAMPAIGN_ID,
      campaign_start: now,
      last_shown_at: null,
      display_count: 0
    };
  }
  var start = Number(raw.campaign_start);
  if (!isFinite(start) || start <= 0) start = now;
  var last = raw.last_shown_at == null || raw.last_shown_at === '' ? null : Number(raw.last_shown_at);
  if (last != null && (!isFinite(last) || last <= 0)) last = null;
  var count = Math.floor(Number(raw.display_count) || 0);
  if (!isFinite(count) || count < 0) count = 0;
  if (count > MAX_DISPLAYS) count = MAX_DISPLAYS;
  return {
    campaign_id: CAMPAIGN_ID,
    campaign_start: start,
    last_shown_at: last,
    display_count: count
  };
}

function campaignEnded(state, now) {
  state = normalizeState(state, now);
  now = Number(now) || Date.now();
  return now - state.campaign_start >= DURATION_MS;
}

function shouldShow(state, now) {
  now = Number(now) || Date.now();
  state = normalizeState(state, now);
  if (campaignEnded(state, now)) {
    return { show: false, reason: 'ended', state: state, wait_ms: 0 };
  }
  if (state.display_count >= MAX_DISPLAYS) {
    return { show: false, reason: 'max', state: state, wait_ms: 0 };
  }
  if (state.display_count === 0 || state.last_shown_at == null) {
    return { show: true, reason: state.display_count === 0 ? 'first' : 'pending', state: state, wait_ms: 0 };
  }
  var elapsed = now - state.last_shown_at;
  if (elapsed >= INTERVAL_MS) {
    return { show: true, reason: 'interval', state: state, wait_ms: 0 };
  }
  return {
    show: false,
    reason: 'wait',
    state: state,
    wait_ms: Math.max(0, INTERVAL_MS - elapsed)
  };
}

function markShown(state, now) {
  now = Number(now) || Date.now();
  state = normalizeState(state, now);
  if (campaignEnded(state, now)) {
    return { ok: false, reason: 'ended', state: state };
  }
  if (state.display_count >= MAX_DISPLAYS) {
    return { ok: false, reason: 'max', state: state };
  }
  if (
    state.display_count > 0 &&
    state.last_shown_at != null &&
    now - state.last_shown_at < DUPLICATE_GUARD_MS
  ) {
    return { ok: false, reason: 'duplicate', state: state };
  }
  if (
    state.display_count > 0 &&
    state.last_shown_at != null &&
    now - state.last_shown_at < INTERVAL_MS
  ) {
    return { ok: false, reason: 'wait', state: state };
  }
  return {
    ok: true,
    reason: 'marked',
    state: {
      campaign_id: CAMPAIGN_ID,
      campaign_start: state.campaign_start,
      last_shown_at: now,
      display_count: state.display_count + 1
    }
  };
}

/** Prefer the more progressed of two states for the same campaign id. */
function mergeStates(a, b, now) {
  now = Number(now) || Date.now();
  var sa = normalizeState(a, now);
  var sb = normalizeState(b, now);
  // Same fresh campaign → keep the earlier start so the 72h window is not extended.
  var start = Math.min(sa.campaign_start, sb.campaign_start);
  var count = Math.max(sa.display_count, sb.display_count);
  var last = null;
  if (sa.last_shown_at != null && sb.last_shown_at != null) {
    last = Math.max(sa.last_shown_at, sb.last_shown_at);
  } else {
    last = sa.last_shown_at != null ? sa.last_shown_at : sb.last_shown_at;
  }
  // If counts disagree, keep last_shown from the side with the higher count when possible.
  if (sa.display_count > sb.display_count && sa.last_shown_at != null) last = sa.last_shown_at;
  if (sb.display_count > sa.display_count && sb.last_shown_at != null) last = sb.last_shown_at;
  return normalizeState(
    {
      campaign_id: CAMPAIGN_ID,
      campaign_start: start,
      last_shown_at: last,
      display_count: count
    },
    now
  );
}

module.exports = {
  CAMPAIGN_ID: CAMPAIGN_ID,
  INTERVAL_MS: INTERVAL_MS,
  DURATION_MS: DURATION_MS,
  MAX_DISPLAYS: MAX_DISPLAYS,
  DUPLICATE_GUARD_MS: DUPLICATE_GUARD_MS,
  normalizeState: normalizeState,
  campaignEnded: campaignEnded,
  shouldShow: shouldShow,
  markShown: markShown,
  mergeStates: mergeStates
};
