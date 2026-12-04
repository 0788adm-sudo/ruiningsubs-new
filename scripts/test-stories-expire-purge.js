#!/usr/bin/env node
'use strict';
/**
 * Stories 24h permanent expiry/purge — static + live dry-run checks.
 */
var fs = require('fs');
var path = require('path');
var assert = function (c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
};

var root = path.join(__dirname, '..');
var storiesLib = fs.readFileSync(path.join(root, 'lib', 'stories.js'), 'utf8');
var purgeApi = fs.readFileSync(path.join(root, 'api', 'stories-purge.js'), 'utf8');
var gamePlay = fs.readFileSync(path.join(root, 'api', 'game-play.js'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
var worker = fs.readFileSync(path.join(root, 'workers', 'stories-expire-cron.js'), 'utf8');

assert(fs.existsSync(path.join(root, 'api', 'stories-purge.js')), 'stories-purge API exists');
assert(fs.existsSync(path.join(root, 'workers', 'stories-expire-cron.js')), 'CF cron worker exists');
assert(storiesLib.indexOf('function purgeExpiredStories') >= 0, 'purgeExpiredStories helper');
assert(storiesLib.indexOf('purgeOneExpiredPostStory') >= 0, 'per-row permanent purge');
assert(storiesLib.indexOf('mediaKeySharedByOthers') >= 0, 'shared media guard');
assert(storiesLib.indexOf('pending_media_urls') >= 0, 'retry keeps pending media keys');
assert(storiesLib.indexOf("action === 'purge_expired'") >= 0, 'stories_purge_expired action');
assert(storiesLib.indexOf('cronSecretOk') >= 0, 'cron secret auth helper');
assert(storiesLib.indexOf('STORY_MS = 24') >= 0, '24h TTL preserved');
assert(storiesLib.indexOf('expiry_purge') >= 0, 'expiry purge actor tag');
assert(purgeApi.indexOf('purgeExpiredStories') >= 0, 'API calls purgeExpiredStories');
assert(purgeApi.indexOf('cron_or_admin_required') >= 0, 'API requires cron/admin');
assert(gamePlay.indexOf('stories_purge_expired') >= 0, 'game-play routes purge action');
assert(/"crons"\s*:\s*\[[\s\S]*stories-purge/.test(vercel), 'vercel.json hourly cron');
assert(worker.indexOf('scheduled') >= 0 && worker.indexOf('PURGE_URL') >= 0, 'CF cron calls purge URL');
assert(
  /function collectVideos\(\)\{[\s\S]{0,350}isStoryPost/.test(app),
  'collectVideos excludes Stories'
);
assert(
  /function printPublicRowToItem\([\s\S]{0,400}isStoryPost/.test(app) ||
    /function loadPrintJobs\([\s\S]{0,1200}isStoryPost/.test(app),
  'Print Public loadPrintJobs excludes Stories'
);

var api = require(path.join(root, 'lib', 'stories.js'));
assert(api.STORY_MS === 24 * 60 * 60 * 1000, 'STORY_MS is exactly 24h');
assert(typeof api.purgeExpiredStories === 'function', 'purgeExpiredStories exported');
assert(
  api.mediaKeyFromUrl('https://ruiningsubs-api.0788adm.workers.dev/media/foo/bar.jpg') === 'foo/bar.jpg',
  'media key parse'
);

(async function () {
  // Simulate expired vs active
  var expiredRow = {
    id: 1,
    tags: ['__story__'],
    expires_at: new Date(Date.now() - 60000).toISOString(),
    created_at: new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString(),
    image_url: 'https://ruiningsubs-api.0788adm.workers.dev/media/test-story.jpg',
    description: JSON.stringify({ kind: 'story', media_url: 'https://ruiningsubs-api.0788adm.workers.dev/media/test-story.jpg' })
  };
  var activeRow = {
    id: 2,
    tags: ['__story__'],
    expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    created_at: new Date().toISOString(),
    image_url: 'https://ruiningsubs-api.0788adm.workers.dev/media/active-story.jpg',
    description: '{}'
  };
  var normalPost = {
    id: 3,
    tags: ['public'],
    expires_at: new Date(Date.now() - 60000).toISOString(),
    image_url: 'https://ruiningsubs-api.0788adm.workers.dev/media/normal.jpg'
  };
  assert(api.storyIsExpired(expiredRow, false) === true, 'expired story detected');
  assert(api.storyIsExpired(activeRow, false) === false, 'active story not expired');
  assert(api.isStoryPost(normalPost) === false, 'normal post is not a story');
  assert(api.isStoryPost(expiredRow) === true, 'story tag detected');

  var urls = api.collectStoryMediaUrls(expiredRow, false);
  assert(urls.length >= 1, 'collects story media urls');

  var dry = await api.purgeExpiredStories({ limit: 2, dry_run: true });
  assert(dry && dry.ok !== false, 'live dry-run ok');
  assert(typeof dry.scanned === 'number', 'dry-run reports scanned');
  assert(dry.ttl_ms === api.STORY_MS, 'dry-run reports 24h ttl');
  console.log('INFO · dry-run scanned=' + dry.scanned + ' purged=' + dry.purged + ' has_more=' + dry.has_more);

  // Auth gate: cronSecretOk accepts bearer / rejects wrong or missing token
  var prevCron = process.env.CRON_SECRET;
  var prevPurge = process.env.STORIES_PURGE_SECRET;
  process.env.CRON_SECRET = 'test-cron-secret-xyz';
  delete process.env.STORIES_PURGE_SECRET;
  assert(
    api.cronSecretOk(
      { headers: { authorization: 'Bearer test-cron-secret-xyz' }, query: {} },
      {}
    ) === true,
    'cron bearer accepted'
  );
  assert(
    api.cronSecretOk(
      { headers: { authorization: 'Bearer wrong-token' }, query: {} },
      {}
    ) === false,
    'wrong cron bearer rejected'
  );
  assert(
    api.cronSecretOk({ headers: { authorization: '' }, query: {} }, {}) === false,
    'missing cron secret rejected'
  );
  if (prevCron == null) delete process.env.CRON_SECRET;
  else process.env.CRON_SECRET = prevCron;
  if (prevPurge == null) delete process.env.STORIES_PURGE_SECRET;
  else process.env.STORIES_PURGE_SECRET = prevPurge;

  console.log('OK · stories-expire-purge');
})().catch(function (e) {
  console.error('FAIL', e && e.stack ? e.stack : e);
  process.exit(1);
});
