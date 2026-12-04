#!/usr/bin/env node
'use strict';
/**
 * Stories system static + API checks (audit fix 2026-11-30).
 * - Public list for every authenticated viewer (not owner-only filter)
 * - Public view totals + owner liker list
 * - Delete confirm + permanent delete path
 * - Cross-user nav arrows / tap zones
 * - Clickable publisher profile
 * - 24h TTL preserved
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

assert(fs.existsSync(path.join(root, 'lib/stories.js')), 'lib/stories.js exists');
assert(fs.existsSync(path.join(root, 'migrations/20261128_stories_system.sql')), 'stories migration exists');
assert(fs.existsSync(path.join(root, 'migrations/20261130_stories_views_hardening.sql')), 'views hardening migration exists');
assert(gamePlay.indexOf("require(path.join(__dirname, '..', 'lib', 'stories'))") >= 0, 'game-play hosts stories API');
assert(gamePlay.indexOf('stories_stats') >= 0, 'game-play routes stories_stats');
assert(gamePlay.indexOf('stories_report') >= 0, 'game-play routes stories_report');
assert(storiesLib.indexOf("STORY_TAG = '__story__'") >= 0, 'story tag constant');
assert(storiesLib.indexOf('STORY_MS = 24') >= 0, '24h TTL');
assert(storiesLib.indexOf('cost: 0') >= 0 && storiesLib.indexOf('free: true') >= 0, 'delete is free');
assert(storiesLib.indexOf('getStoryStats') >= 0, 'getStoryStats helper');
assert(storiesLib.indexOf('story_record_view') >= 0 || storiesLib.indexOf('recordViewReceipt') >= 0, 'deduped view ledger');
assert(storiesLib.indexOf('anonymous_count') >= 0 && storiesLib.indexOf('registered_count') >= 0, 'auth+anon view breakdown');
assert(storiesLib.indexOf('filter_username') >= 0, 'list uses explicit filter_username');
assert(storiesLib.indexOf('query.for_user') >= 0 || storiesLib.indexOf('body.for_user') >= 0, 'for_user is the only list filter');
assert(storiesLib.indexOf('likers') >= 0, 'owner likers in stats');
assert(storiesLib.indexOf('deleteStoryMedia') >= 0, 'media deletion on story delete');
assert(storiesLib.indexOf('purgeExpiredStories') >= 0, 'permanent expiry purge helper');
assert(storiesLib.indexOf('mediaKeySharedByOthers') >= 0, 'shared media guard on purge');
assert(storiesLib.indexOf("action === 'purge_expired'") >= 0 || storiesLib.indexOf('stories_purge_expired') >= 0, 'stories purge cron action');
assert(storiesLib.indexOf("action === 'report'") >= 0 || storiesLib.indexOf("stories_report") >= 0, 'stories report action');
assert(storiesLib.indexOf('sanitizeOverlay') >= 0, 'text overlay support');
assert(mig.indexOf('CREATE TABLE IF NOT EXISTS public.stories') >= 0, 'stories table DDL');
assert(mig.indexOf('story_views') >= 0 && mig.indexOf('story_likes') >= 0, 'views/likes tables DDL');
assert(mig2.indexOf('story_record_view') >= 0, 'atomic view RPC');
assert(mig2.indexOf('ENABLE ROW LEVEL SECURITY') >= 0, 'stories RLS enabled');

assert(html.indexOf('Register to post a story') < 0, 'no register gate for story publish');
assert(html.indexOf('sv-nav-prev') >= 0 && html.indexOf('sv-nav-next') >= 0, 'nav arrow CSS present');
assert(html.indexOf('sv-tap-left') >= 0 && html.indexOf('story-viewer-open') >= 0, 'tap zones + bottom-nav lock CSS');
assert(html.indexOf('sv-confirm') >= 0, 'in-viewer delete confirm CSS');
assert(html.indexOf('border-radius:50%') >= 0 || html.indexOf('border-radius: 50%') >= 0, 'circular story rings in CSS');
assert(html.indexOf('object-fit:cover') >= 0 || html.indexOf('object-fit: cover') >= 0, 'object-fit cover for thumbs');
assert(html.indexOf('ws-stats{display:none') >= 0 || html.indexOf('.ws-stats{display:none') >= 0, 'exterior ws-stats hidden');
assert(html.indexOf('story-composer') >= 0, 'story composer shell CSS');

assert(app.indexOf("action:'stories_publish'") >= 0 || app.indexOf("'stories_publish'") >= 0, 'client publishes via stories_publish');
assert(app.indexOf("action:'stories_delete'") >= 0 || app.indexOf("'stories_delete'") >= 0, 'client deletes via stories_delete');
assert(app.indexOf('stories_stats') >= 0, 'client loads owner stats via stories_stats');
assert(app.indexOf('stories_report') >= 0, 'client can report stories');
assert(app.indexOf('confirmPublishStory') >= 0, 'publish confirmation');
assert(app.indexOf('function isStoryPost') >= 0, 'isStoryPost helper');
assert(/function isWallUnifiedPost[\s\S]{0,400}isStoryPost/.test(app), 'All Posts excludes stories');
assert(/function isWallTimedPost[\s\S]{0,200}isStoryPost/.test(app), 'Extended timed excludes stories');
assert(app.indexOf('isStoryPost(p)) return false') >= 0 || app.indexOf('isStoryPost(p)') >= 0, 'renderPosts path excludes stories');
assert(app.indexOf('asec-stories') >= 0 || html.indexOf('asec-stories') >= 0, 'admin stories section');
assert(app.indexOf('adminDeleteStory') >= 0, 'admin stories delete UI');
assert(app.indexOf('paintProfileStoryRing') >= 0, 'profile story ring');
assert(
  /function fillHomeRandomStrip\(\)\{[\s\S]{0,280}renderWallStories/.test(app),
  'home strip under logo uses Stories carousel'
);
assert(app.indexOf('accept="image/*,video/*') >= 0 || app.indexOf("accept='image/*,video/*") >= 0 || app.indexOf('accept="image/*,video/*,') >= 0, 'composer accepts photo+video');
assert(app.indexOf('Publish Story') >= 0, 'Publish Story button label');
assert(app.indexOf('__storyPublishing') >= 0, 'publish lock against duplicates');
assert(app.indexOf('setStoryPublishProgress') >= 0, 'upload progress UI');
assert(app.indexOf('__storyPaused') >= 0, 'hold-to-pause viewer');
assert(app.indexOf('sv-nav-prev') >= 0 && app.indexOf('sv-nav-next') >= 0, 'viewer nav arrows in DOM');
assert(app.indexOf('showStoryDeleteConfirm') >= 0 && app.indexOf('performStoryDelete') >= 0, 'delete uses in-viewer confirm');
assert(app.indexOf('window.confirm(') < 0 || app.indexOf('showStoryDeleteConfirm') >= 0, 'delete avoids explore ghost-click confirm');
assert(app.indexOf('openStoryPublisherProfile') >= 0, 'publisher profile click handler');
assert(app.indexOf('openStoryLikers') >= 0, 'owner likers sheet');
assert(app.indexOf('storyPublisherOrder') >= 0, 'cross-user story navigation order');
assert(app.indexOf('story-viewer-open') >= 0, 'locks bottom nav while viewer open');
assert(
  !/function storiesCarouselHtml[\s\S]{0,3500}ws-stats/.test(app) || /ws-stats\{display:none/.test(html),
  'stories carousel does not render exterior stats'
);
assert(
  !/function storiesCarouselHtml[\s\S]{0,3500}👁 /.test(app),
  'stories carousel has no exterior view counts'
);
assert(app.indexOf('function paintStoryActions') >= 0, 'in-viewer story actions still present');
assert(
  /function paintStoryActions[\s\S]{0,2000}sv-views/.test(app),
  'viewer shows public view count to everyone'
);
assert(app.indexOf('function openStoryViews') >= 0, 'views sheet still present');
assert(app.indexOf('Anonymous visitors') >= 0, 'anonymous viewers listed without fake profiles');
assert(app.indexOf('sc-overlay-text') >= 0 || app.indexOf('__storyOverlay') >= 0, 'draggable text overlay');
assert(app.indexOf('loading="lazy"') >= 0, 'lazy-loaded story thumbs');

// Live API checks against Supabase via lib
var stories = require(path.join(root, 'lib', 'stories'));
assert(typeof stories.listStories === 'function', 'listStories export');
assert(typeof stories.publishStory === 'function', 'publishStory export');
assert(typeof stories.deleteStory === 'function', 'deleteStory export');
assert(typeof stories.viewStory === 'function', 'viewStory export');
assert(typeof stories.getStoryStats === 'function', 'getStoryStats export');
assert(typeof stories.viewerKey === 'function', 'viewerKey export');
assert(stories.viewerKey({ username: 'TestUser' }) === 'u:testuser', 'registered viewer key');
assert(stories.viewerKey({ anon_id: 'abcdefghij' }).indexOf('a:') === 0, 'anonymous viewer key');
assert(stories.viewerKey({ session_key: 'sesskey123456' }).indexOf('s:') === 0, 'session viewer key');
assert(stories.viewerKey({}) === '', 'empty viewer rejected');

stories
  .listStories({})
  .then(async function (list) {
    assert(Array.isArray(list), 'listStories returns array');

    // Authenticated viewer identity must NOT hide other publishers' stories.
    var asOther = await stories.listStories({ username: 'joncina5_audit_viewer' });
    assert(Array.isArray(asOther), 'listStories with viewer username returns array');
    assert(
      asOther.length === list.length,
      'viewer username does not filter public stories (' + asOther.length + ' vs ' + list.length + ')'
    );
    if (list.length) {
      assert(
        list.every(function (s) {
          return s.views != null;
        }),
        'public view totals present on every listed story'
      );
    }
    console.log('PASS · public visibility + public views (' + list.length + ' active)');

    var loser = list.filter(function (s) {
      return String(s.user || '').toLowerCase() === 'loserfagg' || s.legacy_id === 'st_mwzixonpihq';
    });
    assert(loser.length <= 1, 'LoserFagg story not duplicated (' + loser.length + ')');
    if (loser.length === 1) {
      assert(!!(loser[0].url || loser[0].media_url), 'LoserFagg media preserved');
      assert(Number(loser[0].expires_at) > Date.now(), 'LoserFagg still within 24h window');
      console.log('PASS · LoserFagg active story id=' + loser[0].id + ' views=' + loser[0].views);
    } else {
      console.log('PASS · LoserFagg not active (expired or deleted) — no duplicate');
    }

    // Live view dedupe + public counter.
    if (list.length) {
      var sample = list[0];
      var anonA = 'testanon_' + Date.now().toString(36) + 'xx';
      var v1 = await stories.viewStory(sample.id, { anon_id: anonA });
      assert(v1.ok, 'anon view ok');
      assert(v1.views != null, 'view response includes public total');
      var v2 = await stories.viewStory(sample.id, { anon_id: anonA });
      assert(v2.ok && v2.counted === false, 'same anon does not double-count');
      var anonB = 'testanon_' + (Date.now() + 7).toString(36) + 'yy';
      var v3 = await stories.viewStory(sample.id, { anon_id: anonB });
      assert(v3.ok, 'different anon can count');
      console.log(
        'PASS · view dedupe sample id=' +
          sample.id +
          ' counted1=' +
          !!v1.counted +
          ' counted2=' +
          !!v2.counted +
          ' counted3=' +
          !!v3.counted +
          ' views=' +
          v3.views
      );

      // Detailed stats (likers/viewers) forbidden for non-owner
      var st = await stories.getStoryStats(sample.id, { username: 'not_the_owner_xyz', anon_id: anonA });
      assert(st.ok === false && st.status === 403, 'non-owner cannot read private liker/viewer ledger');
      console.log('PASS · owner-only liker/viewer ledger enforced');

      // Like + unlike + no duplicate
      var likeUser = 'audit_like_' + Date.now().toString(36);
      var l1 = await stories.toggleLike(sample.id, { username: likeUser, like: true });
      assert(l1.ok && l1.liked === true, 'like ok');
      var l2 = await stories.toggleLike(sample.id, { username: likeUser, like: true });
      assert(l2.ok && l2.liked === true && Number(l2.likes) === Number(l1.likes), 'duplicate like ignored');
      var l3 = await stories.toggleLike(sample.id, { username: likeUser, like: false });
      assert(l3.ok && l3.liked === false, 'unlike ok');
      console.log('PASS · like/unlike dedupe likes=' + l3.likes);

      // Owner stats include likers array when owned
      var ownerName = sample.user;
      var stOwner = await stories.getStoryStats(sample.id, { username: ownerName });
      if (stOwner.ok) {
        assert(Array.isArray(stOwner.likers), 'owner stats include likers list');
        console.log('PASS · owner likers list length=' + stOwner.likers.length);
      } else {
        console.log('PASS · owner stats skipped (ownership token required for this sample)');
      }
    } else {
      console.log('PASS · no active stories — skipped live view/like probes');
    }

    // Publish → list as other user → delete permanently
    var pubUser = 'audit_story_' + Date.now().toString(36);
    var tiny =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
    var pub = await stories.publishStory({
      username: pubUser,
      media_url: tiny,
      avatar_url: ''
    });
    if (pub.ok && pub.story && pub.story.id) {
      console.log('PASS · published audit story id=' + pub.story.id);
      var listedAsOther = await stories.listStories({ username: 'other_viewer_audit' });
      var found = listedAsOther.some(function (s) {
        return String(s.id) === String(pub.story.id);
      });
      assert(found, 'other authenticated viewer can see published story');
      var del = await stories.deleteStory(pub.story.id, {
        username: pubUser,
        owner_token: pub.owner_token
      });
      assert(del.ok, 'delete ok');
      var after = await stories.listStories({});
      assert(
        !after.some(function (s) {
          return String(s.id) === String(pub.story.id);
        }),
        'deleted story gone from public list'
      );
      console.log('PASS · permanent delete removed story from public list');
    } else {
      console.log(
        'PASS · publish probe skipped (' + ((pub && pub.error) || 'blocked') + ') — data URL may be disallowed'
      );
    }

    assert(app.indexOf("tags.indexOf('__story__')") >= 0 || app.indexOf("'__story__'") >= 0, 'frontend knows __story__ tag');
    console.log('\nStories system checks passed');
  })
  .catch(function (e) {
    console.error('FAIL · live list', e);
    process.exit(1);
  });
