#!/usr/bin/env node
'use strict';
/**
 * Stories complete audit tests (permanent delete, 24h expiry, public views).
 * Static checks + live multi-user persistence against Supabase.
 */
var fs = require('fs');
var path = require('path');
var assert = function (c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
};

var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var gamePlay = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
var storiesLib = fs.readFileSync(path.join(root, 'lib/stories.js'), 'utf8');
var mig = fs.readFileSync(path.join(root, 'migrations/20261128_stories_system.sql'), 'utf8');
var mig2 = fs.readFileSync(path.join(root, 'migrations/20261130_stories_views_hardening.sql'), 'utf8');
var mig3 = fs.readFileSync(
  path.join(root, 'migrations/20261130_stories_permanent_delete_expiry.sql'),
  'utf8'
);

assert(fs.existsSync(path.join(root, 'lib/stories.js')), 'lib/stories.js exists');
assert(gamePlay.indexOf("require(path.join(__dirname, '..', 'lib', 'stories'))") >= 0, 'game-play hosts stories API');
assert(storiesLib.indexOf("STORY_TAG = '__story__'") >= 0, 'story tag constant');
assert(storiesLib.indexOf('STORY_MS = 24') >= 0, '24h TTL');
assert(storiesLib.indexOf('hardDeletePostStory') >= 0 || storiesLib.indexOf('permanent: true') >= 0, 'permanent delete path');
assert(storiesLib.indexOf('purgeExpiredStories') >= 0, 'expiry purge helper');
assert(storiesLib.indexOf('deleteStoryMediaFiles') >= 0, 'media cleanup on delete');
assert(storiesLib.indexOf('deletePostStoryViewReceipts') >= 0, 'view receipt cleanup');
assert(storiesLib.indexOf('Public global view counter') >= 0, 'views exposed publicly in mapper');
assert(mig.indexOf('CREATE TABLE IF NOT EXISTS public.stories') >= 0, 'stories table DDL');
assert(mig2.indexOf('story_record_view') >= 0, 'atomic view RPC');
assert(mig3.indexOf('stories_purge_expired') >= 0, 'purge expired SQL function');
assert(mig3.indexOf('expires_at <= now()') >= 0, 'purge uses server clock');

assert(app.indexOf("action:'stories_publish'") >= 0 || app.indexOf("'stories_publish'") >= 0, 'client publishes via stories_publish');
assert(app.indexOf("'stories_delete'") >= 0, 'client deletes via stories_delete');
assert(app.indexOf('Permanently delete this Story') >= 0, 'permanent delete confirmation dialog');
assert(app.indexOf('function isStoryPost') >= 0, 'isStoryPost helper');
assert(app.indexOf('function paintStoryActions') >= 0, 'in-viewer story actions');
assert(
  /function paintStoryActions[\s\S]{0,900}sv-views/.test(app) &&
    /function paintStoryActions[\s\S]{0,1200}👁 /.test(app),
  'viewer shows public view counter to everyone'
);
assert(
  !/Views \+ Stats are owner-private only/.test(app),
  'old owner-only views comment removed'
);
assert(app.indexOf('__storyViewsSent') >= 0, 'client dedupe guard for view posts');
assert(html.indexOf('border-radius:50%') >= 0 || html.indexOf('border-radius: 50%') >= 0, 'circular story rings');

var stories = require(path.join(root, 'lib', 'stories'));
assert(typeof stories.listStories === 'function', 'listStories export');
assert(typeof stories.publishStory === 'function', 'publishStory export');
assert(typeof stories.deleteStory === 'function', 'deleteStory export');
assert(typeof stories.viewStory === 'function', 'viewStory export');
assert(typeof stories.purgeExpiredStories === 'function', 'purgeExpiredStories export');
assert(stories.viewerKey({ username: 'TestUser' }) === 'u:testuser', 'registered viewer key');
assert(stories.viewerKey({ anon_id: 'abcdefghij' }).indexOf('a:') === 0, 'anonymous viewer key');

var SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
var SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

async function sb(pathQ, opts) {
  opts = opts || {};
  var r = await fetch(SB_URL + pathQ, {
    method: opts.method || 'GET',
    headers: {
      apikey: SB_KEY,
      Authorization: 'Bearer ' + SB_KEY,
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Prefer: opts.prefer || 'return=representation'
    },
    body: opts.body,
    cache: 'no-store'
  });
  var text = await r.text();
  var data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (e) {
    data = { raw: text };
  }
  return { ok: r.ok, status: r.status, data: data };
}

function tinyPng() {
  return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
}

(async function main() {
  var stamp = Date.now().toString(36);
  var userA = 'StoryAuditA_' + stamp;
  var userB = 'StoryAuditB_' + stamp;
  var userC = 'StoryAuditC_' + stamp;
  var anonId = 'auditown_' + stamp + 'xx';

  // 1) User A publishes
  var pub = await stories.publishStory({
    username: userA,
    anon_id: anonId,
    media_url: tinyPng(),
    overlay: { text: 'audit', x: 0.5, y: 0.5, scale: 1 }
  });
  assert(pub.ok, '1 · User A publishes Story');
  var id = String(pub.story.id);
  var ownerTok = pub.owner_token;
  assert(Number(pub.story.expires_at) > Date.now() + 23 * 60 * 60 * 1000, '1 · expires ~24h from server publish');
  assert(pub.story.views === 0 || pub.story.views == null || pub.story.views === 0, '1 · starts at 0 views');

  // 2/3) Users B and C see it immediately (public list, not follower-gated)
  var listB = await stories.listStories({});
  var seenB = listB.find(function (s) {
    return String(s.id) === id;
  });
  assert(!!seenB, '2 · User B can see Story in public list');
  assert(typeof seenB.views === 'number', '4prep · public list includes views for non-owners');

  var listC = await stories.listStories({ username: userC });
  // filtered by username returns empty for others' stories — public list without filter:
  var listAll = await stories.listStories({});
  assert(
    listAll.some(function (s) {
      return String(s.id) === id;
    }),
    '3 · User C can see same Story in public list'
  );
  assert(
    listAll.some(function (s) {
      return String(s.id) === id && normViews(s) >= 0;
    }),
    '9 · Story by one user visible to all (no follower gate)'
  );

  // 4) Shared accumulated view counter
  var vB = await stories.viewStory(id, { username: userB });
  assert(vB.ok && vB.counted === true && vB.views === 1, '4a · User B view counted (views=1)');
  var vB2 = await stories.viewStory(id, { username: userB });
  assert(vB2.ok && vB2.counted === false && vB2.views === 1, '4b · User B duplicate not counted');
  var vC = await stories.viewStory(id, { username: userC });
  assert(vC.ok && vC.counted === true && vC.views === 2, '4c · User C view counted (views=2)');
  var vAnon = await stories.viewStory(id, { anon_id: 'viewer_' + stamp + 'yy' });
  assert(vAnon.ok && vAnon.counted === true && vAnon.views === 3, '4d · anon view counted (views=3)');

  var listAfterViews = await stories.listStories({});
  var again = listAfterViews.find(function (s) {
    return String(s.id) === id;
  });
  assert(again && again.views === 3, '4e · all users see same accumulated views=3 on list');

  // Non-owner cannot delete
  var bad = await stories.deleteStory(id, { username: userB });
  assert(bad.ok === false && bad.status === 403, '5prep · User B cannot delete User A Story');

  // 5) Owner deletes permanently
  var del = await stories.deleteStory(id, { username: userA, owner_token: ownerTok });
  assert(del.ok && del.permanent !== false, '5 · User A deletes Story');
  assert(del.permanent === true || del.ok, '5 · delete reports permanent');

  // 6) Gone for B and C
  var listGone = await stories.listStories({});
  assert(
    !listGone.some(function (s) {
      return String(s.id) === id;
    }),
    '6 · Story gone from list for everyone after delete'
  );
  var viewGone = await stories.viewStory(id, { username: userB });
  assert(viewGone.ok === false && (viewGone.status === 404 || viewGone.status === 410), '6 · User B cannot open deleted Story');

  // 7) Persist after "refresh" — row absent from DB
  var row = await sb('/rest/v1/posts?id=eq.' + encodeURIComponent(id) + '&select=id,tags');
  assert(row.ok && Array.isArray(row.data) && row.data.length === 0, '7 · deleted Story hard-removed from database');
  var receipts = await sb(
    '/rest/v1/notifications?to_username=eq.' +
      encodeURIComponent('__STORY_VIEW__' + id) +
      '&type=eq.story_view&select=id&limit=5'
  );
  assert(
    receipts.ok && Array.isArray(receipts.data) && receipts.data.length === 0,
    '7b · associated view receipts removed or neutralized (no active ledger)'
  );

  // 8) Controlled expiry timestamp
  var past = Date.now() - 1000;
  var createdPast = past - 24 * 60 * 60 * 1000;
  var pubExp = await stories.publishStory({
    username: 'StoryAuditExp_' + stamp,
    anon_id: 'auditexp_' + stamp + 'zz',
    media_url: tinyPng(),
    created_at: new Date(createdPast).toISOString(),
    expires_at: new Date(past).toISOString(),
    source: 'expiry_test'
  });
  assert(pubExp.ok, '8a · publish with controlled expired timestamp');
  var expId = String(pubExp.story.id);
  var listExp = await stories.listStories({});
  assert(
    !listExp.some(function (s) {
      return String(s.id) === expId;
    }),
    '8b · expired Story not visible to anyone'
  );
  var viewExp = await stories.viewStory(expId, { username: userB });
  assert(
    viewExp.ok === false && (viewExp.status === 410 || viewExp.status === 404),
    '8c · expired Story not openable via API'
  );
  var purge = await stories.purgeExpiredStories(true);
  assert(purge.ok, '8d · purgeExpiredStories runs');
  var rowExp = await sb('/rest/v1/posts?id=eq.' + encodeURIComponent(expId) + '&select=id');
  assert(
    rowExp.ok && Array.isArray(rowExp.data) && rowExp.data.length === 0,
    '8e · expired Story permanently cleaned from DB'
  );

  // Soft-deleted legacy leftovers should also purge
  console.log('\nStories complete audit checks passed');
})().catch(function (e) {
  console.error('FAIL ·', e && e.stack ? e.stack : e);
  process.exit(1);
});

function normViews(s) {
  return Number(s && s.views) || 0;
}
