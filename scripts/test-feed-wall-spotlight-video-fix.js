#!/usr/bin/env node
'use strict';
/**
 * Regression guards for Feed / Wall / Spotlight video fixes:
 * 1) Starting/Preparing overlay must clear on playing
 * 2) Compression must not publish audio-less recompress
 * 3) Gallery must collapse original+optv to one thumb
 * 4) GoonTok player symbols must remain untouched by this fix set
 */
var fs = require('fs');
var path = require('path');
var html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

// —— 1) Loading overlay / HTMLVideoElement events ——
assert(html.includes('function lvSetStatus'), 'lvSetStatus present');
assert(html.includes('function lvAbortBound'), 'AbortController cleanup for lv listeners');
assert(html.includes("loadEl.style.display='none'"), 'loading chip forces display:none');
assert(html.includes("loadEl.style.display='flex'"), 'loading chip forces display:flex when shown');
assert(html.includes("data-lv-playing"), 'playing latch prevents Starting resurrect');
assert(/function bindLazyVideoEvents[\s\S]{0,8000}addEventListener\('playing'/.test(html), 'listens playing');
assert(/function bindLazyVideoEvents[\s\S]{0,8000}addEventListener\('waiting'/.test(html), 'listens waiting');
assert(/function bindLazyVideoEvents[\s\S]{0,8000}addEventListener\('stalled'/.test(html), 'listens stalled');
assert(/function bindLazyVideoEvents[\s\S]{0,8000}addEventListener\('error'/.test(html), 'listens error');
assert(/function bindLazyVideoEvents[\s\S]{0,8000}addEventListener\('canplay'/.test(html), 'listens canplay');
assert(/function bindLazyVideoEvents[\s\S]{0,8000}addEventListener\('loadeddata'/.test(html), 'listens loadeddata');
assert(/function activateLazyVideo[\s\S]{0,5000}replaceChild\(v, v0\)/.test(html), 'activate replaces video node to drop warm listeners');
assert(/function activateLazyVideo[\s\S]{0,6000}v\.muted\s*=\s*false/.test(html), 'activate keeps audio unmuted on user tap');
assert(
  !/function activateLazyVideo[\s\S]{0,7000}v\.muted\s*=\s*true[\s\S]{0,120}v\.play\(\)/.test(html),
  'activate no longer falls back to muted autoplay (Feed/Wall path)'
);
assert(html.includes('__lvPrepSweep'), 'safety sweep for stuck Preparing/Starting');

// —— 2) Audio preservation during compress ——
assert(html.includes('function compressVideoForUpload'), 'compress helper present');
assert(
  /function compressVideoForUpload[\s\S]{0,2500}v\.muted\s*=\s*false/.test(html),
  'compress does not mute source (MediaElementSource silence bug)'
);
assert(
  /function compressVideoForUpload[\s\S]{0,9000}output missing audio track/.test(html),
  'compress discards output without audio'
);
assert(
  /function compressVideoForUpload[\s\S]{0,9000}return file/.test(html),
  'compress can fall back to original file'
);
assert(html.includes('function ensureMp4FastStart'), 'Fast Start remux still present (preserves audio bit-exact)');
assert(!/function compressVideoForUpload[\s\S]{0,9000}-an\b/.test(html), 'no -an audio-strip flag in compress path');

// —— 3) Duplicate thumbnails / gallery collapse ——
assert(html.includes('function collapseFeedVideoGallery'), 'collapseFeedVideoGallery helper');
assert(html.includes('mediaUrlDedupeKey'), 'URL dedupe key for media gallery');
assert(/function mediaHtml[\s\S]{0,900}collapseFeedVideoGallery/.test(html), 'mediaHtml collapses video galleries');
assert(/detailIsVideo[\s\S]{0,900}collapseFeedVideoGallery/.test(html), 'openDetail collapses video galleries');
assert(/function sanitizeVideoPostMedia[\s\S]{0,700}collapseFeedVideoGallery/.test(html), 'sanitize collapses to one clip');
assert(/if\(p\._allImgs\) p\._allImgs=\[vsrc\]/.test(html), 'sanitize clears duplicate _allImgs for videos');

// Unit: collapse prefers original over optv and returns one item
(function () {
  function mediaObjectKey(u) {
    u = String(u || '');
    var m = u.match(/\/([^\/?#]+\.(?:mp4|webm|mov))(?:[?#]|$)/i);
    return m ? m[1].toLowerCase() : '';
  }
  function publicMediaUrl(u) {
    return String(u || '');
  }
  function isVideoUrl(u) {
    return /\.(mp4|webm|mov)(\?|#|$)/i.test(String(u || ''));
  }
  function isImageUrl(u) {
    return /\.(jpe?g|png|webp)(\?|#|$)/i.test(String(u || ''));
  }
  function splitVideoAndPoster(urls) {
    var videos = [],
      posters = [];
    (urls || []).forEach(function (u) {
      if (isVideoUrl(u)) videos.push(u);
      else if (isImageUrl(u)) posters.push(u);
    });
    return { videos: videos, posters: posters };
  }
  function parseOptTag(tags) {
    tags = tags || [];
    for (var i = 0; i < tags.length; i++) {
      var t = String(tags[i] || '');
      if (t.indexOf('optv:') === 0) return t.slice(5);
    }
    return '';
  }
  function mediaUrlDedupeKey(u) {
    u = publicMediaUrl(u);
    var k = mediaObjectKey(u);
    return k || String(u || '').split('?')[0].split('#')[0].toLowerCase();
  }
  function collapseFeedVideoGallery(images, post) {
    images = (images || []).filter(Boolean).map(String);
    var split = splitVideoAndPoster(images);
    var videos = split.videos || [];
    if (!videos.length) return images;
    var prefer = '';
    var cand = [post && post.media_url, post && post.video, post && post.image].concat(videos);
    for (var i = 0; i < cand.length; i++) {
      var u = cand[i];
      if (!u) continue;
      u = publicMediaUrl(String(u).split('#')[0]);
      if (!isVideoUrl(u)) continue;
      var isOpt = false;
      var opt = post && (post.optimized_url || parseOptTag(post.tags));
      if (opt && mediaUrlDedupeKey(opt) === mediaUrlDedupeKey(u)) isOpt = true;
      if (isOpt) continue;
      if (/\.(mp4|m4v|mov)(\?|#|$)/i.test(u)) {
        prefer = u;
        break;
      }
      if (!prefer) prefer = u;
    }
    if (!prefer) prefer = videos[0];
    return prefer ? [prefer] : [];
  }

  var original = 'https://cdn.example/clip_v.mp4';
  var optimized = 'https://cdn.example/opt_clip.webm';
  var thumb = 'https://cdn.example/vthumb.jpg';
  var post = {
    media_url: original,
    optimized_url: optimized,
    tags: ['video', 'optv:' + optimized, 'vthumb:' + thumb],
    images: [original, optimized, thumb]
  };
  var out = collapseFeedVideoGallery([original, optimized, thumb, original], post);
  assert(out.length === 1, 'collapse returns exactly one media item');
  assert(out[0] === original, 'collapse prefers original MP4 over optv WebM');
  var dupOnly = collapseFeedVideoGallery([original, original + '?x=1'], { media_url: original });
  assert(dupOnly.length === 1, 'collapse de-dupes same object key variants when possible');
})();

// —— 4) GoonTok isolation ——
assert(html.includes('function goontokPrimaryVideo'), 'GoonTok primary picker intact');
assert(html.includes('function renderGoonTok') || html.includes('renderGoonTok('), 'GoonTok render intact');
assert(html.includes('function softFailGoonTokSlide'), 'GoonTok soft-fail intact');
assert(html.includes('GT_LOAD_MAX_MS') || html.includes('function clearGtVideoTimers'), 'GoonTok timers intact');
// Lazy-player rewrite must not be wired into #gt-scroller
assert(!/#gt-scroller[\s\S]{0,200}activateLazyVideo/.test(html), 'GoonTok scroller not wired to activateLazyVideo');
assert(!/function goontokPrimaryVideo[\s\S]{0,1200}collapseFeedVideoGallery/.test(html), 'GoonTok primary picker not routed through feed collapse');

console.log('\nFeed/Wall/Spotlight video-fix checks passed');
