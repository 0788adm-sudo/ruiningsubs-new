/**
 * RuinExpose contextual auto-comment engine.
 * Pure JS — no AI calls. Works in Node (tests) and browser (inlined into app.js).
 *
 * Goals:
 *  - Wide style/length variety via banks + dynamic templates
 *  - Post-aware context (media/desc/tags/timer) without inventing unverifiable details
 *  - Anti-repetition across a session (exact + similar + structure)
 *  - Irregular scheduling (non-mechanical intervals)
 *  - Transparent automation markers (_seed/_auto, auto handles)
 */
'use strict';

function createCommentEngine(opts) {
  opts = opts || {};
  var nowFn = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };
  var storage = opts.storage || null;
  var HIST_KEY = opts.historyKey || 'rs_auto_cmt_hist';
  var STRUCT_KEY = opts.structureKey || 'rs_auto_cmt_struct';
  var HIST_MAX = opts.historyMax || 48;
  var cache = Object.create(null);
  var CACHE_MAX = 120;

  // Handles that do not impersonate real people.
  var AUTO_HANDLES = [
    'rx_auto', 'rx_pulse', 'board_note', 'feed_pulse', 'rx_watch',
    'auto_room', 'rx_signal', 'board_pulse', 'rx_hint', 'feed_note',
    'rx_spark', 'board_echo', 'rx_cue', 'pulse_bot', 'rx_nudge'
  ];

  var STYLE_ORDER = [
    'casual', 'sarcastic', 'curious', 'short', 'playful',
    'community', 'question', 'positive', 'critical', 'unexpected'
  ];

  // Static banks by style. Keep colloquial EN. Avoid unverifiable appearance claims.
  var BANKS = {
    casual: [
      'lol he actually posted this',
      'okay then',
      'well that happened',
      'not sneaking this one past the feed',
      'yeah this is up',
      'straight to the board',
      'wild drop',
      'alright noted',
      'here we go again',
      'posted and committed'
    ],
    sarcastic: [
      'brave choice honestly',
      'sure that was intentional',
      'hiding was never the plan huh',
      'bold strategy king',
      'privacy? never heard of her',
      'smooth move posting that',
      'really thought this would stay quiet',
      'peak confidence',
      'what a subtle approach',
      'mission failed successfully'
    ],
    curious: [
      'wait is this new',
      'how long has this been up',
      'anyone know the story here',
      'is there more after this',
      'what started this one',
      'curious how this lands',
      'context or just vibes',
      'so what happens next',
      'is the caption the whole story',
      'wonder if he meant to'
    ],
    short: [
      'leave it up',
      'still here',
      'screenshot saved',
      'pin this',
      'this stays',
      'keep scrolling',
      'noted',
      'yikes energy',
      'oh no',
      'say less',
      'clocks ticking',
      'board material'
    ],
    playful: [
      'the feed ate well today',
      'another one for the collection',
      'plot twist: he posted it himself',
      'main character behavior',
      'season finale energy',
      'this one has range',
      'chaos but make it public',
      'we see you',
      'entertaining drop',
      'not the side quest i expected'
    ],
    community: [
      'somebody extend this',
      'do not let him pay to hide',
      'keep him on the board',
      'who else is watching this',
      'crowd should sit with this one',
      'pass it around',
      'this deserves more eyes',
      'stay on the board',
      'dont bury it',
      'public record now'
    ],
    question: [
      'is this the first one',
      'did he really post this',
      'anyone else seeing this',
      'why is this still up',
      'more coming or just this',
      'timer still running?',
      'who put this on blast',
      'is the caption serious',
      'replay or one-time?',
      'was this meant to vanish'
    ],
    positive: [
      'honestly a clean drop',
      'respect for owning it',
      'commitment looks good here',
      'at least he posted it',
      'solid addition to the feed',
      'this one lands',
      'fair play posting it',
      'clear and public',
      'no half measures',
      'credit for showing up'
    ],
    critical: [
      'this one is worse',
      'not a great look',
      'he asked for it',
      'public fits',
      'shouldve thought twice',
      'hard to defend this',
      'rough drop',
      'this ages poorly',
      'no recovery arc here',
      'accountability incoming'
    ],
    unexpected: [
      'did not have this on my bingo card',
      'plot armor expired',
      'oddly specific post',
      'random but memorable',
      'left field drop',
      'huh',
      'unexpected and still up',
      'strange timing',
      'out of nowhere',
      'why does this feel louder'
    ]
  };

  // Dynamic templates. Tokens only filled from verified context.
  // {media} {topic} {hook} {timerPhrase} {album}
  var TEMPLATES = {
    casual: [
      'that {media} is just sitting here',
      'posted the {media} like it was nothing',
      '{hook} and still public',
      'feed got another {media}'
    ],
    sarcastic: [
      'nothing says subtle like this {media}',
      'yes please leave the {media} up',
      '{hook} — smooth',
      'privacy tip: maybe not the {media}'
    ],
    curious: [
      'is the {media} recent',
      'whats the story behind this {media}',
      'anyone else open the {media}',
      'does the caption match the {media}'
    ],
    short: [
      'keep the {media}',
      '{media} stays',
      'open the {media}',
      '{timerPhrase}'
    ],
    playful: [
      'the {media} kinda owns the feed rn',
      '{album} energy for real',
      'this {media} is doing numbers in my head',
      '{hook} hits different'
    ],
    community: [
      'dont let the {media} disappear',
      'extend before the {media} vanishes',
      'board should keep this {media}',
      'share the {media} around'
    ],
    question: [
      'more {media} after this or nah',
      'is {topic} the right tag',
      'timer still on this {media}?',
      'who drops a {media} like that'
    ],
    positive: [
      'clean {media} drop',
      'caption plus {media} is clear',
      'owning the {media} is rare',
      '{hook} works'
    ],
    critical: [
      'that {media} is a choice',
      'hard to walk back this {media}',
      '{hook} was a mistake',
      'the {media} does not help'
    ],
    unexpected: [
      'odd place for a {media} like this',
      'did not expect this {media} today',
      '{hook} came out of nowhere',
      'strange {media} timing'
    ]
  };

  var MEDIA_WORDS = {
    video: ['clip', 'video', 'vid'],
    image: ['photo', 'pic', 'shot'],
    album: ['album', 'set', 'gallery'],
    text: ['post', 'writeup', 'confession']
  };

  var TIMER_PHRASES = [
    'keep the timer going',
    'clock still running',
    'timer says he stays',
    'extend before it drops',
    'countdown looking thin',
    'time left is doing work'
  ];

  var HOOK_FALLBACKS = [
    'this post',
    'this drop',
    'this one',
    'the caption',
    'what he wrote'
  ];

  function seedHash(s) {
    var h = 2166136261;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      var t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pick(arr, rnd) {
    if (!arr || !arr.length) return '';
    return arr[Math.floor(rnd() * arr.length) % arr.length];
  }

  function uniqPush(list, item) {
    if (!item) return list;
    if (list.indexOf(item) < 0) list.push(item);
    return list;
  }

  function tokenize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(function (w) { return w.length > 1; });
  }

  function structureKey(text) {
    var toks = tokenize(text);
    if (!toks.length) return '';
    var first = toks[0];
    var lenBand = toks.length <= 4 ? 'xs' : toks.length <= 9 ? 's' : toks.length <= 16 ? 'm' : 'l';
    return first + '|' + lenBand + '|' + (/\?$/.test(String(text).trim()) ? 'q' : 's');
  }

  function jaccard(a, b) {
    var ta = tokenize(a);
    var tb = tokenize(b);
    if (!ta.length || !tb.length) return 0;
    var setA = Object.create(null);
    var i;
    for (i = 0; i < ta.length; i++) setA[ta[i]] = 1;
    var inter = 0;
    var union = Object.create(null);
    for (i = 0; i < ta.length; i++) union[ta[i]] = 1;
    for (i = 0; i < tb.length; i++) {
      union[tb[i]] = 1;
      if (setA[tb[i]]) inter++;
    }
    var u = Object.keys(union).length;
    return u ? inter / u : 0;
  }

  function readHist() {
    if (!storage) return { texts: [], structs: [] };
    try {
      var texts = JSON.parse(storage.getItem(HIST_KEY) || '[]') || [];
      var structs = JSON.parse(storage.getItem(STRUCT_KEY) || '[]') || [];
      if (!Array.isArray(texts)) texts = [];
      if (!Array.isArray(structs)) structs = [];
      return { texts: texts, structs: structs };
    } catch (e) {
      return { texts: [], structs: [] };
    }
  }

  function writeHist(hist) {
    if (!storage) return;
    try {
      storage.setItem(HIST_KEY, JSON.stringify((hist.texts || []).slice(0, HIST_MAX)));
      storage.setItem(STRUCT_KEY, JSON.stringify((hist.structs || []).slice(0, HIST_MAX)));
    } catch (e) {}
  }

  function remember(text) {
    var hist = readHist();
    var norm = String(text || '').trim().toLowerCase();
    if (!norm) return;
    hist.texts = [norm].concat(hist.texts.filter(function (t) { return t !== norm; })).slice(0, HIST_MAX);
    var sk = structureKey(text);
    if (sk) {
      hist.structs = [sk].concat(hist.structs.filter(function (s) { return s !== sk; })).slice(0, HIST_MAX);
    }
    writeHist(hist);
  }

  function tooSimilar(text, used, hist) {
    var norm = String(text || '').trim().toLowerCase();
    if (!norm) return true;
    var i;
    for (i = 0; i < used.length; i++) {
      if (String(used[i]).toLowerCase() === norm) return true;
      if (jaccard(used[i], text) >= 0.72) return true;
    }
    var recent = (hist && hist.texts) || [];
    // Stronger check vs the very last few (consecutive posts).
    for (i = 0; i < Math.min(6, recent.length); i++) {
      if (recent[i] === norm) return true;
      if (jaccard(recent[i], text) >= 0.65) return true;
    }
    for (i = 6; i < Math.min(recent.length, HIST_MAX); i++) {
      if (recent[i] === norm) return true;
      if (jaccard(recent[i], text) >= 0.85) return true;
    }
    var sk = structureKey(text);
    var structs = (hist && hist.structs) || [];
    // Avoid same opening+length band in the last few.
    for (i = 0; i < Math.min(4, structs.length); i++) {
      if (sk && structs[i] === sk) return true;
    }
    return false;
  }

  function tagList(post) {
    var tags = (post && (post.tags || post.tag)) || [];
    if (typeof tags === 'string') {
      try { tags = JSON.parse(tags); } catch (e) { tags = String(tags).split(/[,\s]+/); }
    }
    if (!Array.isArray(tags)) return [];
    return tags.map(function (t) { return String(t || '').toLowerCase(); }).filter(Boolean);
  }

  function publicishTags(tags) {
    return (tags || []).filter(function (t) {
      if (!t) return false;
      if (t.indexOf('album:') === 0) return false;
      if (t.indexOf('optv:') === 0 || t.indexOf('vthumb:') === 0) return false;
      if (/^del:/i.test(t) || /^pic\d+:/i.test(t) || /^hot:\d+$/i.test(t)) return false;
      if (t === 'profile_gallery' || t === 'profile_only' || t === 'generated_id' || t === 'normal_feed') return false;
      if (/^gender_/.test(t) || /^ext_/.test(t) || /^uid:/i.test(t) || /^uuid:/i.test(t)) return false;
      if (t === 'video' || t === 'goontok' || t === 'man' || t === 'woman' || t === 'trans' || t === 'other') return false;
      if (t === 'confession' || t === 'confessions' || t === 'wall_text' || t === 'confession_post') return false;
      if (t === 'roulette' || t === 'dice' || t === 'challenge' || t === 'exposed' || t === 'status') return false;
      return t.length >= 2 && t.length <= 24 && !/^[0-9a-f-]{20,}$/i.test(t);
    });
  }

  function extractContext(post) {
    post = post || {};
    var tags = tagList(post);
    var desc = String(post.desc || post.description || post.body || '').trim();
    var title = String(post.title || '').trim();
    var mediaType = String(post.media_type || post._kind || '').toLowerCase();
    var images = post.images || post.imgs || [];
    if (!Array.isArray(images)) images = [];
    var image = post.image || post.image_url || post.media_url || '';
    var hasVideo =
      mediaType === 'video' ||
      tags.indexOf('video') >= 0 ||
      tags.indexOf('goontok') >= 0 ||
      /\.(mp4|webm|mov)(\?|$)/i.test(String(post.media_url || post.video || image || ''));
    var imgCount = images.length || (image ? 1 : 0);
    if (hasVideo) imgCount = Math.max(imgCount, 1);
    var hasAlbum = imgCount > 1 || tags.some(function (t) { return t.indexOf('album:') === 0; });
    var hasImage = !hasVideo && (imgCount > 0 || !!image);
    var textOnly = !hasVideo && !hasImage;
    var isConfession =
      tags.indexOf('confession') >= 0 ||
      tags.indexOf('confessions') >= 0 ||
      tags.indexOf('wall_text') >= 0 ||
      tags.indexOf('confession_post') >= 0 ||
      textOnly;
    var hasTimer = false;
    try {
      var exp = Number(post.expires || 0);
      if (!exp && post.expires_at) exp = new Date(post.expires_at).getTime();
      hasTimer = !!(exp && isFinite(exp) && exp > nowFn());
    } catch (e) {}
    var pubTags = publicishTags(tags);
    var topic = pubTags[0] || (isConfession ? 'confession' : hasVideo ? 'video' : hasImage ? 'photo' : 'post');
    var hook = '';
    var rawHook = (desc || title || '').replace(/\s+/g, ' ').trim();
    if (rawHook) {
      // Only use a short, non-graphic hook from caption — no invented visual detail.
      var words = rawHook.split(' ').filter(Boolean).slice(0, 6).join(' ');
      if (words.length >= 8 && words.length <= 48) hook = words;
    }
    var mediaKind = hasVideo ? 'video' : hasAlbum ? 'album' : hasImage ? 'image' : 'text';
    return {
      id: String(post.id || ''),
      hasVideo: hasVideo,
      hasImage: hasImage,
      hasAlbum: hasAlbum,
      textOnly: textOnly,
      isConfession: isConfession,
      hasTimer: hasTimer,
      hasDesc: !!(desc || title),
      topic: topic,
      hook: hook,
      mediaKind: mediaKind,
      pubTags: pubTags
    };
  }

  function fillTemplate(tpl, ctx, rnd) {
    var mediaPool = MEDIA_WORDS[ctx.mediaKind] || MEDIA_WORDS.text;
    var media = pick(mediaPool, rnd);
    var topic = ctx.topic || 'post';
    var hook = ctx.hook || pick(HOOK_FALLBACKS, rnd);
    var album = ctx.hasAlbum ? pick(['album', 'set', 'multi pic'], rnd) : pick(['post', 'drop'], rnd);
    var timerPhrase = pick(TIMER_PHRASES, rnd);
    return String(tpl || '')
      .replace(/\{media\}/g, media)
      .replace(/\{topic\}/g, topic)
      .replace(/\{hook\}/g, hook)
      .replace(/\{album\}/g, album)
      .replace(/\{timerPhrase\}/g, timerPhrase)
      .replace(/\s+/g, ' ')
      .trim();
  }

  function maybePunctuate(text, rnd, style) {
    text = String(text || '').trim();
    if (!text) return text;
    // Mostly no trailing period; questions keep ?.
    if (/\?$/.test(text)) return text;
    text = text.replace(/[.!]+$/g, '');
    var roll = rnd();
    if (style === 'question' && roll < 0.85) return text + '?';
    if (roll < 0.12) return text + '.';
    if (roll < 0.18) return text + '!';
    return text;
  }

  function maybeEmoji(text, rnd) {
    // Rare — most comments stay emoji-free.
    if (rnd() > 0.08) return text;
    var em = pick(['lol', 'fr', 'ngl', 'tbh'], rnd);
    if (rnd() < 0.5) return text + ' ' + em;
    return em + ' ' + text;
  }

  function contextualCandidates(ctx, style, rnd) {
    var out = [];
    var bank = BANKS[style] || [];
    var tpls = TEMPLATES[style] || [];
    var i;
    for (i = 0; i < bank.length; i++) out.push(bank[i]);
    for (i = 0; i < tpls.length; i++) {
      // Skip media templates when we lack that media; skip timer templates without timer.
      var tpl = tpls[i];
      if (/\{timerPhrase\}/.test(tpl) && !ctx.hasTimer) continue;
      if (/\{media\}/.test(tpl) && ctx.textOnly && style !== 'curious' && style !== 'question') {
        // Still allow some text-post templates via text media words.
      }
      out.push(fillTemplate(tpl, ctx, rnd));
    }
    // Extra context-specific lines (verified facts only).
    if (ctx.hasVideo) {
      uniqPush(out, 'that clip is staying up huh');
      uniqPush(out, 'video still on the board');
      uniqPush(out, 'replay this one');
    }
    if (ctx.hasImage && !ctx.hasAlbum) {
      uniqPush(out, 'photo still up');
      uniqPush(out, 'leave the photos up');
    }
    if (ctx.hasAlbum) {
      uniqPush(out, 'whole set is public');
      uniqPush(out, 'more than one pic up');
    }
    if (ctx.hasTimer) {
      for (i = 0; i < TIMER_PHRASES.length; i++) uniqPush(out, TIMER_PHRASES[i]);
    }
    if (ctx.isConfession || ctx.textOnly) {
      uniqPush(out, 'wild to put that in writing');
      uniqPush(out, 'heavy confession energy');
      uniqPush(out, 'text only and still loud');
    }
    if (ctx.hasDesc && ctx.hook) {
      uniqPush(out, 'caption already says a lot');
      uniqPush(out, 'read the caption twice');
    }
    if (ctx.pubTags && ctx.pubTags[0]) {
      uniqPush(out, '#' + ctx.pubTags[0] + ' on the board');
      uniqPush(out, 'tagged ' + ctx.pubTags[0] + ' for a reason');
    }
    return out.filter(Boolean);
  }

  function wordCount(text) {
    return tokenize(text).length;
  }

  function lengthBand(text) {
    var n = wordCount(text);
    if (n <= 4) return 'xs';
    if (n <= 9) return 's';
    if (n <= 16) return 'm';
    return 'l';
  }

  function preferLength(candidates, wantBand, rnd) {
    var matched = candidates.filter(function (c) { return lengthBand(c) === wantBand; });
    if (matched.length) return matched;
    return candidates;
  }

  function chooseStyle(ctx, slot, rnd) {
    // Bias styles by context + slot so consecutive comments differ.
    var weights = {
      casual: 12,
      sarcastic: 10,
      curious: 10,
      short: 14,
      playful: 9,
      community: 11,
      question: 10,
      positive: 8,
      critical: 9,
      unexpected: 7
    };
    if (ctx.hasTimer) {
      weights.community += 6;
      weights.question += 3;
    }
    if (ctx.isConfession || ctx.textOnly) {
      weights.curious += 5;
      weights.critical += 3;
      weights.question += 4;
    }
    if (ctx.hasVideo) {
      weights.playful += 3;
      weights.casual += 2;
    }
    if (slot === 1) weights.short += 6;
    if (slot === 2) weights.question += 4;
    if (slot === 3) { weights.community += 4; weights.unexpected += 3; }

    var total = 0;
    var i;
    for (i = 0; i < STYLE_ORDER.length; i++) total += weights[STYLE_ORDER[i]] || 0;
    var r = rnd() * total;
    for (i = 0; i < STYLE_ORDER.length; i++) {
      r -= weights[STYLE_ORDER[i]] || 0;
      if (r <= 0) return STYLE_ORDER[i];
    }
    return 'casual';
  }

  function lengthWant(slot, rnd) {
    var roll = rnd();
    if (slot === 1) {
      if (roll < 0.45) return 'xs';
      if (roll < 0.8) return 's';
      return 'm';
    }
    if (slot === 2) {
      if (roll < 0.2) return 'xs';
      if (roll < 0.55) return 's';
      if (roll < 0.9) return 'm';
      return 'l';
    }
    if (roll < 0.15) return 'xs';
    if (roll < 0.45) return 's';
    if (roll < 0.85) return 'm';
    return 'l';
  }

  function generateText(ctx, slot, usedTexts, salt, genOpts) {
    genOpts = genOpts || {};
    var shouldRemember = genOpts.remember !== false;
    var rnd = mulberry32((salt >>> 0) ^ (slot * 2654435761) ^ seedHash(ctx.id + ':' + slot));
    var hist = readHist();
    var attempts = 0;
    var last = '';
    var style = 'casual';
    while (attempts < 28) {
      attempts++;
      style = chooseStyle(ctx, slot, rnd);
      // Occasionally force style rotation away from previous used structure.
      if (attempts > 8) style = STYLE_ORDER[Math.floor(rnd() * STYLE_ORDER.length)];
      var cands = contextualCandidates(ctx, style, rnd);
      cands = preferLength(cands, lengthWant(slot, rnd), rnd);
      // Shuffle lightly via repeated picks.
      var raw = pick(cands, rnd) || pick(BANKS.short, rnd);
      raw = maybePunctuate(raw, rnd, style);
      if (rnd() < 0.15) raw = maybeEmoji(raw, rnd);
      last = raw;
      if (!tooSimilar(raw, usedTexts, hist)) {
        if (shouldRemember) remember(raw);
        return { text: raw, style: style, band: lengthBand(raw) };
      }
    }
    // Last resort: mutate with slot salt so we never hard-fail into the old identical list.
    var fallback = (last || pick(BANKS.unexpected, rnd) || 'odd timing on this one') + '';
    if (tooSimilar(fallback, usedTexts, hist)) {
      fallback = pick(['huh', 'noted', 'still here', 'okay then', 'wild drop'], rnd) || 'noted';
    }
    if (shouldRemember) remember(fallback);
    return { text: fallback, style: 'unexpected', band: lengthBand(fallback) };
  }

  function schedulePlan(postId, created) {
    var h = seedHash(String(postId));
    var roll = h % 100;
    // ~68% get at least one; taper for 2nd/3rd — similar volume, less rigid gates.
    var slots = [];
    if (roll >= 70) return slots;

    // Irregular delays (minutes) with secondary second-level jitter.
    var d1 = 5 + (h % 19); // 5–23 min
    var j1 = (h >> 3) % 47; // 0–46s
    slots.push({ slot: 1, at: created + d1 * 60000 + j1 * 1000 });

    if (roll < 50) {
      var d2 = 55 + ((h >> 5) % 95); // 55–149 min
      var j2 = ((h >> 9) % 73) * 1000;
      // Ensure gap from first is not a round fixed delta.
      var at2 = created + d2 * 60000 + j2;
      if (at2 < slots[0].at + 28 * 60000) at2 = slots[0].at + (28 + (h % 17)) * 60000 + j2;
      slots.push({ slot: 2, at: at2 });
    }
    if (roll < 24) {
      var d3 = 180 + ((h >> 11) % 260); // 180–439 min
      var j3 = ((h >> 13) % 89) * 1000;
      var at3 = created + d3 * 60000 + j3;
      var prev = slots[slots.length - 1].at;
      if (at3 < prev + 40 * 60000) at3 = prev + (40 + ((h >> 2) % 35)) * 60000 + j3;
      slots.push({ slot: 3, at: at3 });
    }
    return slots;
  }

  function pickHandle(postId, slot, used) {
    var h = seedHash(String(postId) + '#h' + slot);
    var name = AUTO_HANDLES[h % AUTO_HANDLES.length];
    var guard = 0;
    while (used.indexOf(name) >= 0 && guard < AUTO_HANDLES.length) {
      h = (h + 7) >>> 0;
      name = AUTO_HANDLES[h % AUTO_HANDLES.length];
      guard++;
    }
    return name;
  }

  function cacheKey(post) {
    var ctx = extractContext(post);
    return ctx.id + '|' + ctx.mediaKind + '|' + (ctx.hasTimer ? 1 : 0) + '|' + (ctx.hasDesc ? 1 : 0) + '|' + String(ctx.topic || '');
  }

  function pruneCache() {
    var keys = Object.keys(cache);
    if (keys.length <= CACHE_MAX) return;
    keys.slice(0, keys.length - CACHE_MAX).forEach(function (k) { delete cache[k]; });
  }

  function seedCommentsFor(post) {
    try {
      if (!post || post.id == null || post.id === '') return [];
      var created = Number(post.created || 0);
      if (!created && post.created_at) {
        created = new Date(post.created_at).getTime();
      }
      if (!created) created = nowFn() - 3600000;
      var now = nowFn();
      var plan = schedulePlan(post.id, created);
      if (!plan.length) return [];

      var key = cacheKey(post) + '|' + plan.map(function (s) { return s.slot + ':' + s.at; }).join(',');
      // Cache only texts that are due; recompute when more slots unlock.
      var dueSlots = plan.filter(function (s) { return now >= s.at; });
      if (!dueSlots.length) return [];
      var dueKey = key + '|due:' + dueSlots.map(function (s) { return s.slot; }).join('-');
      if (cache[dueKey]) return cache[dueKey].map(function (c) { return Object.assign({}, c); });

      var ctx = extractContext(post);
      var salt = seedHash(String(post.id));
      var usedTexts = [];
      var usedHandles = [];
      var out = [];
      // Do not write session history while resolving feed counts — only when shown.
      var rememberOnGen = !!(post && post.__rememberAutoComments);
      for (var i = 0; i < dueSlots.length; i++) {
        var sl = dueSlots[i];
        var gen = generateText(ctx, sl.slot, usedTexts, salt ^ (sl.slot * 9973), { remember: rememberOnGen });
        usedTexts.push(gen.text);
        var user = pickHandle(post.id, sl.slot, usedHandles);
        usedHandles.push(user);
        out.push({
          username: user,
          text: gen.text,
          created_at: new Date(sl.at).toISOString(),
          _seed: 1,
          _auto: 1,
          _style: gen.style,
          _band: gen.band
        });
      }
      cache[dueKey] = out;
      pruneCache();
      return out.map(function (c) { return Object.assign({}, c); });
    } catch (e) {
      return [];
    }
  }

  function mergeSeedComments(post, comments) {
    comments = comments || [];
    var seededPost = post ? Object.assign({}, post, { __rememberAutoComments: true }) : post;
    var seeds = seedCommentsFor(seededPost);
    seeds.forEach(function (s) {
      try { remember(s.text); } catch (e) {}
      if (!comments.some(function (z) {
        return String(z.text) === String(s.text) && String(z.username) === String(s.username);
      })) {
        comments.push(s);
      }
    });
    comments.sort(function (a, b) {
      return new Date(a.created_at || 0) - new Date(b.created_at || 0);
    });
    return comments;
  }

  // Flat bank for any legacy fallback callers — intentionally NOT the primary path.
  var SEED_LINES = [];
  STYLE_ORDER.forEach(function (st) {
    (BANKS[st] || []).forEach(function (line) { uniqPush(SEED_LINES, line); });
  });

  return {
    seedHash: seedHash,
    extractContext: extractContext,
    seedCommentsFor: seedCommentsFor,
    mergeSeedComments: mergeSeedComments,
    generateText: generateText,
    schedulePlan: schedulePlan,
    tooSimilar: tooSimilar,
    jaccard: jaccard,
    structureKey: structureKey,
    AUTO_HANDLES: AUTO_HANDLES,
    SEED_HANDLES: AUTO_HANDLES,
    SEED_LINES: SEED_LINES,
    BANKS: BANKS,
    STYLE_ORDER: STYLE_ORDER,
    remember: remember,
    readHist: readHist,
    clearCache: function () {
      cache = Object.create(null);
    }
  };
}

// Node / CommonJS
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createCommentEngine: createCommentEngine };
}

// Browser global (optional)
if (typeof window !== 'undefined') {
  window.createCommentEngine = createCommentEngine;
}
