#!/usr/bin/env node
/**
 * Guards for Observability event reductions (steps 1–4).
 * Does not deploy. Confirms cache privacy, preserved moderation gates, and no step 5.
 */
'use strict';

var fs = require('fs');
var path = require('path');
var assert = require('assert');

var root = path.join(__dirname, '..');
function read(p) {
  return fs.readFileSync(path.join(root, p), 'utf8');
}
function ok(cond, msg) {
  assert(cond, msg);
  console.log('PASS · ' + msg);
}

var vercel = JSON.parse(read('vercel.json'));
var middleware = read('middleware.js');
var videos = read('api/videos.js');
var gamePlay = read('api/game-play.js');
var stories = read('lib/stories.js');
var health = read('api/access-health.js');
var randomcam = read('randomcam.js');
var randomcamApi = read('api/randomcam.js');
var publishAudit = read('api/publish-audit.js');
var app = read('app.js');

/* —— Step 1: Clear-Site-Data gone; HTML still no-store —— */
ok(
  !(vercel.headers || []).some(function (block) {
    return (block.headers || []).some(function (h) {
      return /clear-site-data/i.test(h.key || '');
    });
  }),
  'vercel.json has no Clear-Site-Data headers'
);
['/', '/index.html', '/feed', '/wall'].forEach(function (src) {
  var block = (vercel.headers || []).find(function (h) {
    return h.source === src;
  });
  ok(!!block, src + ' headers exist');
  var cc = (block.headers || [])
    .filter(function (h) {
      return /cache-control/i.test(h.key || '');
    })
    .map(function (h) {
      return h.value;
    })
    .join(' ');
  ok(/no-store/i.test(cc), src + ' HTML remains no-store');
});
var swHdr = (vercel.headers || []).find(function (h) {
  return h.source === '/sw.js';
});
ok(!!swHdr, '/sw.js headers exist');
ok(
  (swHdr.headers || []).some(function (h) {
    return /cache-control/i.test(h.key || '') && /no-store|no-cache/i.test(h.value || '');
  }),
  '/sw.js remains uncached'
);

/* —— Step 2: cache only public catalogs —— */
ok(videos.indexOf('public, s-maxage=30, stale-while-revalidate=60') >= 0, '/api/videos public catalog CDN cache');
ok(videos.indexOf('rowIsPublicCatalogVideo') >= 0, '/api/videos drops hidden/expired rows before cache');
ok(videos.indexOf('public, max-age=31536000, immutable') >= 0, '/api/media proxy cache unchanged');
ok(gamePlay.indexOf("qAction === 'list_anon_subs'") >= 0, 'list_anon_subs route remains');
ok(
  /list_anon_subs[\s\S]{0,900}s-maxage=30/.test(gamePlay),
  'GET list_anon_subs may use short public CDN cache'
);
ok(gamePlay.indexOf('board.fetchOk') >= 0, 'list_anon_subs skips CDN cache when board fetch fails');
ok(videos.indexOf('posts.length > 0') >= 0, '/api/videos skips CDN cache on an empty catalog');
ok(stories.indexOf("private, no-store, max-age=0") >= 0, 'stories_list stays private/no-store');
ok(stories.indexOf('Never CDN-cache this list') >= 0, 'stories_list documents viewer-specific flags');
ok(gamePlay.indexOf("res.setHeader('Cache-Control', 'no-store')") >= 0, 'game-play default remains no-store');

/* —— Step 3: RandomCam invocation cuts; pause flag untouched —— */
ok(randomcam.indexOf('scheduleStatusPoll') >= 0, 'RandomCam adaptive status poll');
ok(randomcam.indexOf('p_candidates') >= 0, 'RandomCam batches guest ICE');
ok(randomcam.indexOf('document.hidden') >= 0, 'RandomCam pauses hidden-tab polls');
ok(randomcamApi.indexOf('body.candidates') >= 0, 'RandomCam API accepts ICE batches');
ok(read('lib/randomcam/enabled.js').indexOf('RANDOM_CAM_ENABLED: false') >= 0, 'RandomCam remains paused');

/* —— Step 4: access-health no origin recursion —— */
ok(health.indexOf("site + '/'") < 0, 'access-health does not fetch site /');
ok(health.indexOf("site + '/build.json'") < 0, 'access-health does not fetch /build.json');
ok(health.indexOf("CF_API + '/health'") >= 0, 'access-health still probes Worker');
ok(health.indexOf('/rest/v1/posts?select=id&limit=1') >= 0, 'access-health still probes Supabase');

/* —— Step 5 not implemented; moderation preserved —— */
ok(/matcher:\s*'\/:path\*'/.test(middleware), 'middleware matcher still covers every path');
ok(middleware.indexOf("HARD_BLOCKED_COUNTRIES = new Set(['NG'])") >= 0, 'Nigeria hard block remains');
ok(middleware.indexOf('SEED_BLOCKED_IPS') >= 0, 'banned IP seed list remains');
ok(middleware.indexOf('shouldBlockBannedIp') >= 0, 'banned IP middleware check remains');
ok(publishAudit.indexOf("action: 'stamp'") >= 0 || publishAudit.indexOf('stamp') >= 0, 'publish IP stamp path remains');
ok(app.indexOf("action:'check_ban'") >= 0 || app.indexOf('check_ban') >= 0, 'client ban check remains');
ok(app.indexOf("fetch('/api/publish-audit'") >= 0, 'publish-audit client calls remain');
ok(app.indexOf('setTimeout(fillHomeRandomStrip,2500)') < 0, 'extra stories boot retries removed');
ok(app.indexOf('setTimeout(fillHomeRandomStrip,1200)') >= 0, 'one stories boot retry remains');

function invoke(handler, req, timeoutMs) {
  timeoutMs = timeoutMs || 20000;
  return new Promise(function (resolve, reject) {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      reject(new Error('handler timeout after ' + timeoutMs + 'ms'));
    }, timeoutMs);
    var res = {
      statusCode: 0,
      headers: {},
      setHeader: function (k, v) {
        this.headers[String(k).toLowerCase()] = v;
      },
      end: function (body) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ status: this.statusCode || 200, headers: this.headers, body: body });
      },
      status: function (code) {
        this.statusCode = code;
        return this;
      },
      json: function (obj) {
        this.setHeader('Content-Type', 'application/json');
        this.end(JSON.stringify(obj));
      }
    };
    Promise.resolve(handler(req, res)).catch(function (err) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function invokeRetry(handler, req, tries) {
  var last = null;
  for (var i = 0; i < (tries || 3); i++) {
    try {
      return await invoke(handler, req, 20000);
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

(async function () {
  var fetched = [];
  var origFetch = global.fetch;
  global.fetch = function (url) {
    fetched.push(String(url));
    return Promise.resolve({
      ok: true,
      status: 200,
      text: async function () {
        return '[]';
      },
      json: async function () {
        return [];
      }
    });
  };
  try {
    delete require.cache[require.resolve(path.join(root, 'api/access-health.js'))];
    var healthHandler = require(path.join(root, 'api/access-health.js'));
    var healthOut = await invoke(healthHandler, { method: 'GET', headers: {}, query: {} });
    ok(healthOut.status === 200, 'access-health returns 200');
    ok(
      fetched.every(function (u) {
        return u.indexOf('ruinexpose.com') < 0 && u.indexOf('/build.json') < 0;
      }),
      'access-health runtime probes skip origin HTML/build.json: ' + fetched.join(' | ')
    );
    ok(
      fetched.some(function (u) {
        return u.indexOf('/health') >= 0;
      }),
      'access-health still calls Worker /health'
    );
  } finally {
    global.fetch = origFetch;
  }

  delete require.cache[require.resolve(path.join(root, 'api/videos.js'))];
  var videosHandler = require(path.join(root, 'api/videos.js'));
  var videosOut = await invoke(videosHandler, { method: 'GET', headers: {}, query: {}, url: '/api/videos' });
  ok(videosOut.status === 200, 'live /api/videos catalog returns 200');
  var videosCc = String(videosOut.headers['cache-control'] || '');
  ok(/s-maxage=30/.test(videosCc) && /public/.test(videosCc), 'live /api/videos catalog is short public CDN cache: ' + videosCc);
  var videosBody = {};
  try {
    videosBody = JSON.parse(videosOut.body || '{}');
  } catch (eV) {}
  ok(Array.isArray(videosBody.posts), 'live /api/videos returns a public posts array');
  ok(
    !(videosBody.posts || []).some(function (p) {
      return p && (p.liked != null || p.is_owner != null || p.can_delete != null);
    }),
    'live /api/videos catalog has no viewer-specific flags'
  );

  delete require.cache[require.resolve(path.join(root, 'api/game-play.js'))];
  var gameHandler = require(path.join(root, 'api/game-play.js'));
  var subsOut = await invokeRetry(gameHandler, {
    method: 'GET',
    headers: {},
    query: { action: 'list_anon_subs' },
    url: '/api/game-play?action=list_anon_subs'
  }, 3);
  ok(subsOut.status === 200, 'live GET list_anon_subs returns 200');
  var subsBody = {};
  try {
    subsBody = JSON.parse(subsOut.body || '{}');
  } catch (eS) {}
  var subsCc = String(subsOut.headers['cache-control'] || '');
  if ((subsBody.subs || []).length > 0) {
    ok(/s-maxage=30/.test(subsCc) && /public/.test(subsCc), 'live GET list_anon_subs is short public CDN cache: ' + subsCc);
  } else {
    ok(/no-store/.test(subsCc), 'empty/failed list_anon_subs stays no-store: ' + subsCc);
  }

  var storiesOut = await invokeRetry(gameHandler, {
    method: 'GET',
    headers: {},
    query: { action: 'stories_list', username: 'cache-privacy-probe' },
    url: '/api/game-play?action=stories_list&username=cache-privacy-probe'
  }, 3);
  ok(storiesOut.status === 200, 'live GET stories_list returns 200');
  var storiesCc = String(storiesOut.headers['cache-control'] || '');
  ok(/no-store/.test(storiesCc) && /private/.test(storiesCc), 'live stories_list stays private/no-store: ' + storiesCc);

  console.log('\nOK · observability-events-reduce');
})().catch(function (e) {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
