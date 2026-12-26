// Dynamic Open Graph + SEO HTML for shared posts (?p=ID / /post/:id).
// Telegram/Facebook/Googlebot do not run the SPA JS — they need server HTML meta tags.
// Uses the public Supabase anon key (already in the client) + CF Worker fallback.

const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const SITE_NAME = 'Public Exposure · RuiningSubs';
const DEFAULT_IMAGE = SITE + '/apple-touch-icon.png';
const CF_API = 'https://ruiningsubs-api.0788adm.workers.dev';
const CF_MEDIA = 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev';
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
// Same public anon key shipped in index.html (RLS-scoped). Override via env in Vercel if rotated.
const SUPABASE_ANON =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

/** In-memory cache — OG bots must not hit D1 __ANON_SUBS__ on every preview. */
var __anonSubsCache = { at: 0, byId: null };

const BLOCK_TAGS = {
  noindex: 1,
  seo_exclude: 1,
  private: 1,
  removed: 1,
  deleted: 1,
  takedown: 1,
  dmca: 1,
  reported: 1,
  nonconsent: 1,
  'non-consent': 1,
  non_consensual: 1
};

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeTags(tags) {
  var arr = tags;
  if (typeof arr === 'string') {
    try {
      arr = JSON.parse(arr);
    } catch (e) {
      arr = String(arr)
        .split(/[,\s]+/)
        .filter(Boolean);
    }
  }
  if (!Array.isArray(arr)) return [];
  return arr.map(function (t) {
    return String(t || '')
      .toLowerCase()
      .replace(/^#/, '')
      .trim();
  });
}

function isStoryPost(post) {
  var tags = normalizeTags(post && post.tags);
  for (var i = 0; i < tags.length; i++) {
    if (tags[i] === '__story__') return true;
  }
  return false;
}

function isIndexablePost(post) {
  if (!post || post.id == null) return false;
  if (isStoryPost(post)) return false;
  if (post.expires_at) {
    var exp = new Date(post.expires_at).getTime();
    if (exp && isFinite(exp) && exp < Date.now()) return false;
  }
  var tags = normalizeTags(post.tags);
  for (var i = 0; i < tags.length; i++) {
    if (BLOCK_TAGS[tags[i]]) return false;
  }
  return true;
}

// Worker /media/ paths 404 for crawlers; public R2 host serves the same object keys.
function publicMediaUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  var m = u.match(/^https?:\/\/ruiningsubs-api\.0788adm\.workers\.dev\/media\/([^?#]+)/i);
  if (m && m[1]) return CF_MEDIA + '/' + m[1];
  return u;
}

function firstHttpUrl(v) {
  if (!v) return '';
  if (Array.isArray(v)) {
    for (var i = 0; i < v.length; i++) {
      var u = firstHttpUrl(v[i]);
      if (u) return u;
    }
    return '';
  }
  var s = String(v).trim();
  if (/^https?:\/\//i.test(s)) return publicMediaUrl(s.split(/\s|,/)[0]);
  if (s.charAt(0) === '[') {
    try {
      return firstHttpUrl(JSON.parse(s));
    } catch (e) {}
  }
  if (s.charAt(0) === '{') {
    try {
      var o = JSON.parse(s);
      return firstHttpUrl(o.url || o.src || o.thumb_url || o.image || o.media_url || '');
    } catch (e) {}
  }
  return '';
}

function albumUrls(tags) {
  var out = [];
  (tags || []).forEach(function (t) {
    var s = String(t || '');
    if (s.indexOf('album:') !== 0) return;
    try {
      var raw = s.slice(6);
      var pad = raw + '==='.slice((raw.length + 3) % 4);
      var decoded = Buffer.from(pad, 'base64').toString('utf8');
      var arr = JSON.parse(decoded);
      if (Array.isArray(arr)) out = out.concat(arr);
    } catch (e) {}
  });
  return out;
}

function pickImage(row) {
  if (!row) return DEFAULT_IMAGE;
  var candidates = []
    .concat(albumUrls(row.tags))
    .concat([
      row.thumb_url,
      row.poster,
      row.image_url,
      row.media_url,
      row.optimized_url
    ]);
  for (var i = 0; i < candidates.length; i++) {
    var u = firstHttpUrl(candidates[i]);
    if (u && !/^data:/i.test(u) && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u)) return u;
  }
  for (var j = 0; j < candidates.length; j++) {
    var u2 = firstHttpUrl(candidates[j]);
    if (u2 && !/^data:/i.test(u2)) return u2;
  }
  return DEFAULT_IMAGE;
}

function isAnonPublicName(name) {
  name = String(name || '').replace(/^@/, '').trim().toLowerCase();
  return !name || name === 'guest' || name === 'anon' || name.indexOf('anon_') === 0 || name.indexOf('anon:') === 0 || /^anon\d*$/i.test(name);
}

function anonIdFromNameOrTags(user, tags) {
  var n = String(user || '').replace(/^@/, '').trim();
  if (/^anon[_:]/i.test(n)) {
    var id = n.replace(/^anon[_:]/i, '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
    if (id.length >= 8) return id;
  }
  var arr = normalizeTags(tags);
  for (var i = 0; i < arr.length; i++) {
    var m = String(arr[i] || '').match(/^anon_id:(.+)$/i);
    if (m && m[1]) {
      var aid = String(m[1]).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
      if (aid.length >= 8) return aid;
    }
  }
  return '';
}

async function loadAnonSubsByIdMap() {
  var now = Date.now();
  if (__anonSubsCache.byId && now - __anonSubsCache.at < 5 * 60 * 1000) {
    return __anonSubsCache.byId;
  }
  var byId = Object.create(null);
  try {
    var rows = await fetchJson(CF_API + '/notifs?to=' + encodeURIComponent('__ANON_SUBS__') + '&limit=800', {
      Accept: 'application/json',
      Origin: SITE,
      'User-Agent': 'Mozilla/5.0 RuiningSubsOG/1.0'
    });
    var list = (rows && (rows.notifications || rows.notifs || rows.data)) || [];
    for (var i = 0; i < list.length; i++) {
      var raw = list[i] && list[i].message;
      var msg = null;
      try { msg = typeof raw === 'object' ? raw : JSON.parse(String(raw || '')); } catch (e) { msg = null; }
      if (!msg) continue;
      var id = String(msg.anonymous_user_id || msg.anon_id || msg.id || '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 48);
      var num = Number(msg.sub_number || msg.n || 0) || 0;
      if (id.length >= 8 && num > 0 && (!byId[id] || num < byId[id])) byId[id] = num;
    }
  } catch (e) {}
  __anonSubsCache = { at: now, byId: byId };
  return byId;
}

async function lookupAnonSubNumber(anonId) {
  anonId = String(anonId || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);
  if (anonId.length < 8) return null;
  try {
    var map = await loadAnonSubsByIdMap();
    var found = map[anonId];
    if (found) return found;
  } catch (e) {}
  return null;
}

async function publicDisplayUser(user, tags) {
  var raw = String(user || '').replace(/^@/, '').trim();
  if (!raw) return 'Sub0';
  if (/^Sub\d+$/i.test(raw)) return 'Sub' + raw.replace(/^Sub/i, '');
  // Registered / normal usernames stay as-is (even if tags still carry a legacy anon_id).
  if (!isAnonPublicName(raw)) return raw;
  if (/^Anon_\d{1,6}$/i.test(raw)) return 'Sub' + raw.replace(/^Anon_/i, '');
  var rest = raw.replace(/^anon[_:]?/i, '');
  if (/^\d{1,6}$/.test(rest)) return 'Sub' + rest;
  // Only map via tags when the stored username itself is anonymous / empty.
  var anonId = anonIdFromNameOrTags(raw, tags) || (rest.length >= 8 ? rest : '');
  if (anonId) {
    var n = await lookupAnonSubNumber(anonId);
    if (n) return 'Sub' + n;
  }
  // Never leak long anon_* ids in OG / Telegram previews.
  return 'Sub';
}

function clip(s, n) {
  s = String(s || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (s.length <= n) return s;
  return s.slice(0, n - 1).trim() + '…';
}

/** Telegram / OG previews must not carry phones, emails, or off-site handles. */
function stripPreviewContacts(s) {
  s = String(s || '');
  s = s.replace(/\b(?:https?:\/\/)?t\.me\/[^\s]+/gi, ' ');
  s = s.replace(
    /\b(?:telegram|tlg|whats?app|phone|tel|mobile|ig|instagram|snap(?:chat)?)\b\s*[:\-]?\s*@?[+\w./-]{2,}/gi,
    ' '
  );
  s = s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, ' ');
  s = s.replace(/(?:\+|00)?\d[\d\s().-]{6,}\d/g, ' ');
  s = s.replace(/(^|\s)@[A-Za-z0-9_]{3,}/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Link preview copy for Telegram search + humiliation framing.
 * Keeps the public handle and the post's own caption, then adds the phrases
 * people type in Telegram: public exposure, humiliation, exposed, ruin.
 */
function buildTelegramPreviewCopy(user, rawTitle, rawDesc) {
  var who = String(user || 'Sub')
    .replace(/^@/, '')
    .trim() || 'Sub';
  var titleBit = stripPreviewContacts(rawTitle);
  var descBit = stripPreviewContacts(rawDesc);
  if (/^(exposure post|story|photo|video|untitled|published id|published pea)$/i.test(titleBit)) {
    titleBit = '';
  }
  var title = titleBit
    ? who + ' publicly exposed: ' + titleBit + ' | humiliation'
    : who + ' publicly exposed — humiliation ruin';
  title = clip(title, 90);

  var desc =
    'Public exposure humiliation of ' +
    who +
    ' on ruinexpose.com. ' +
    who +
    ' ruined, exposed, and posted for public humiliation.';
  var extra = descBit || titleBit;
  if (extra && desc.toLowerCase().indexOf(extra.toLowerCase()) < 0) desc += ' ' + extra;
  if (!/public exposure/i.test(desc)) desc += ' Public exposure.';
  if (!/humiliation/i.test(desc)) desc += ' Humiliation.';
  desc += ' Search public exposure, humiliation, ruin, exposed.';
  desc = clip(desc, 220);
  return { title: title, desc: desc };
}

/** Story rows store machine JSON in description — never ship that to OG / Google. */
function storyOverlayText(raw) {
  var s = String(raw || '').trim();
  if (!s || s.charAt(0) !== '{') return '';
  try {
    var o = JSON.parse(s);
    if (!o || typeof o !== 'object') return '';
    if (String(o.kind || '').toLowerCase() !== 'story') return '';
    var t = o.overlay && o.overlay.text;
    return String(t || '')
      .replace(/\s+/g, ' ')
      .trim();
  } catch (e) {
    return '';
  }
}

function humanPostCopy(post) {
  var rawTitle = String((post && post.title) || '')
    .replace(/\s+/g, ' ')
    .trim();
  var rawDesc = String((post && (post.description || post.desc)) || '')
    .replace(/\s+/g, ' ')
    .trim();
  var overlay = storyOverlayText(rawDesc);
  if (overlay) {
    if (!rawTitle || /^story$/i.test(rawTitle)) rawTitle = overlay;
    rawDesc = overlay;
  } else if (rawDesc.charAt(0) === '{') {
    // Unknown JSON payload — fall back to title rather than leaking keys.
    rawDesc = '';
  }
  return { rawTitle: rawTitle, rawDesc: rawDesc };
}

async function fetchJson(url, headers) {
  var r = await fetch(url, { headers: headers || {}, cache: 'no-store' });
  if (!r.ok) return null;
  try {
    return await r.json();
  } catch (e) {
    return null;
  }
}

async function loadPost(id) {
  id = String(id || '').trim();
  if (!id) return null;

  // 1) Supabase numeric / uuid id (primary for ?p=2136 style links)
  try {
    var sbUrl =
      SUPABASE_URL +
      '/rest/v1/posts?id=eq.' +
      encodeURIComponent(id) +
      '&select=id,username,title,description,tags,image_url,created_at,expires_at&limit=1';
    var rows = await fetchJson(sbUrl, {
      apikey: SUPABASE_ANON,
      Authorization: 'Bearer ' + SUPABASE_ANON,
      Accept: 'application/json'
    });
    if (rows && rows[0] && rows[0].id != null) return rows[0];
  } catch (e) {}

  // 2) Cloudflare Worker post / feed lookup
  try {
    var cf =
      (await fetchJson(CF_API + '/posts/' + encodeURIComponent(id), {
        Accept: 'application/json',
        Origin: SITE,
        'User-Agent': 'Mozilla/5.0 RuiningSubsOG/1.0'
      })) ||
      (await fetchJson(CF_API + '/feed?id=' + encodeURIComponent(id) + '&limit=1', {
        Accept: 'application/json',
        Origin: SITE,
        'User-Agent': 'Mozilla/5.0 RuiningSubsOG/1.0'
      }));
    if (cf) {
      var row = cf.post || (cf.posts && cf.posts[0]) || (cf.id ? cf : null);
      if (row && row.id != null) return row;
    }
  } catch (e) {}

  return null;
}

function jsonLd(opts) {
  var data = {
    '@context': 'https://schema.org',
    '@type': 'SocialMediaPosting',
    headline: opts.title,
    description: opts.desc,
    url: opts.url,
    mainEntityOfPage: opts.url,
    datePublished: opts.published || undefined,
    author: opts.user
      ? { '@type': 'Person', name: opts.user, url: SITE + '/u/' + encodeURIComponent(opts.user) }
      : undefined,
    image: opts.image && opts.image !== DEFAULT_IMAGE ? [opts.image] : undefined,
    isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: SITE + '/' }
  };
  return (
    '<script type="application/ld+json">' +
    JSON.stringify(data).replace(/</g, '\\u003c') +
    '</script>'
  );
}

function gonePage(url) {
  var title = 'This post is no longer available';
  var desc = 'This post was deleted and is no longer available on Ruinexpose.';
  return (
    '<!DOCTYPE html><html lang="en"><head>' +
    '<meta charset="UTF-8"/>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"/>' +
    '<title>' +
    esc(title) +
    '</title>' +
    '<meta name="description" content="' +
    esc(desc) +
    '"/>' +
    '<meta name="robots" content="noindex,nofollow"/>' +
    '<meta name="googlebot" content="noindex,nofollow"/>' +
    '<meta name="googlebot-image" content="noindex"/>' +
    '<link rel="canonical" href="' +
    esc(url) +
    '"/>' +
    '<meta property="og:site_name" content="' +
    esc(SITE_NAME) +
    '"/>' +
    '<meta property="og:type" content="website"/>' +
    '<meta property="og:title" content="' +
    esc(title) +
    '"/>' +
    '<meta property="og:description" content="' +
    esc(desc) +
    '"/>' +
    '<meta property="og:url" content="' +
    esc(url) +
    '"/>' +
    '<meta name="twitter:card" content="summary"/>' +
    '<meta name="twitter:title" content="' +
    esc(title) +
    '"/>' +
    '<meta name="twitter:description" content="' +
    esc(desc) +
    '"/>' +
    '</head><body style="background:#050506;color:#ececef;font-family:system-ui,sans-serif;padding:28px;max-width:640px;margin:0 auto;text-align:center">' +
    '<p style="color:#9a9aa3;font-size:13px;letter-spacing:.4px">' +
    esc(SITE_NAME.toUpperCase()) +
    '</p>' +
    '<h1 style="font-size:1.4rem;margin:18px 0 10px">' +
    esc(title) +
    '</h1>' +
    '<p style="color:#9a9aa3;line-height:1.45;margin:0 0 22px">' +
    esc(desc) +
    '</p>' +
    '<p><a href="' +
    esc(SITE + '/') +
    '" style="color:#ff6a00;text-decoration:none;font-weight:700">Back to feed</a></p>' +
    '</body></html>'
  );
}

function htmlPage(opts) {
  var title = opts.title;
  var desc = opts.desc;
  var image = opts.image;
  var url = opts.url;
  var user = opts.user;
  var spa = opts.spa;
  var indexable = !!opts.indexable;
  var robots = indexable
    ? 'index,follow,max-image-preview:large'
    : 'noindex,nofollow';
  var imgAlt = clip(opts.imgAlt || title || 'Post image', 120);
  // No meta-refresh: crawlers that follow it would land on the SPA and lose OG tags.
  // Humans who hit /api/og get a plain link + JS redirect.
  return (
    '<!DOCTYPE html><html lang="en"><head>' +
    '<meta charset="UTF-8"/>' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"/>' +
    '<title>' +
    esc(title) +
    '</title>' +
    '<meta name="description" content="' +
    esc(desc) +
    '"/>' +
    '<meta name="robots" content="' +
    robots +
    '"/>' +
    '<meta name="googlebot" content="' +
    robots +
    '"/>' +
    '<link rel="canonical" href="' +
    esc(url) +
    '"/>' +
    '<meta property="og:site_name" content="' +
    esc(SITE_NAME) +
    '"/>' +
    '<meta property="og:type" content="article"/>' +
    '<meta property="og:title" content="' +
    esc(title) +
    '"/>' +
    '<meta property="og:description" content="' +
    esc(desc) +
    '"/>' +
    '<meta property="og:url" content="' +
    esc(url) +
    '"/>' +
    '<meta property="og:image" content="' +
    esc(image) +
    '"/>' +
    '<meta property="og:image:secure_url" content="' +
    esc(image) +
    '"/>' +
    '<meta property="og:image:alt" content="' +
    esc(imgAlt) +
    '"/>' +
    '<meta property="og:image:type" content="image/jpeg"/>' +
    '<meta property="og:image:width" content="1200"/>' +
    '<meta property="og:image:height" content="630"/>' +
    '<meta name="twitter:card" content="summary_large_image"/>' +
    '<meta name="twitter:title" content="' +
    esc(title) +
    '"/>' +
    '<meta name="twitter:description" content="' +
    esc(desc) +
    '"/>' +
    '<meta name="twitter:image" content="' +
    esc(image) +
    '"/>' +
    (user
      ? '<meta property="article:author" content="' + esc('@' + user) + '"/>'
      : '') +
    (indexable ? jsonLd(opts) : '') +
    '</head><body style="background:#050506;color:#ececef;font-family:system-ui,sans-serif;padding:24px;max-width:720px;margin:0 auto">' +
    '<article>' +
    '<p><a href="' +
    esc(SITE + '/') +
    '" style="color:#ff6a00;text-decoration:none">' +
    esc(SITE_NAME) +
    '</a></p>' +
    '<h1 style="font-size:1.35rem;line-height:1.25;margin:12px 0">' +
    esc(title) +
    '</h1>' +
    (user ? '<p style="color:#9a9aa3">@' + esc(user) + '</p>' : '') +
    '<p style="line-height:1.45;color:#cfcfd6">' +
    esc(desc) +
    '</p>' +
    (image && image !== DEFAULT_IMAGE
      ? '<p><img src="' +
        esc(image) +
        '" alt="' +
        esc(imgAlt) +
        '" width="1200" height="630" style="max-width:100%;height:auto;border-radius:12px"/></p>'
      : '') +
    '<p><a href="' +
    esc(spa) +
    '" style="color:#ff6a00">Open this post on ' +
    esc(SITE_NAME) +
    '</a></p>' +
    '</article>' +
    '<script>location.replace(' +
    JSON.stringify(spa) +
    ')</script>' +
    '</body></html>'
  );
}

function isBot(ua) {
  return /TelegramBot|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|vkShare|Pinterest|redditbot|Applebot|Googlebot|bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|Embedly|Quora Link Preview|Showyoubot|outbrain|Viber|Snapchat|Iframely|BitlyBot/i.test(
    String(ua || '')
  );
}

async function handler(req, res) {
  try {
    var q = req.query || {};
    var id = String(q.p || q.post || q.id || '').trim();
    if (!id) {
      res.statusCode = 400;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Missing post id');
      return;
    }

    // Humans hitting the rewrite land here — send them to the SPA permalink
    // without looping through the "/?p=" rewrite.
    var ua = (req.headers && (req.headers['user-agent'] || req.headers['User-Agent'])) || '';
    if (!isBot(ua)) {
      res.statusCode = 302;
      res.setHeader('Location', '/post/' + encodeURIComponent(id));
      res.setHeader('Cache-Control', 'private, no-store');
      res.end();
      return;
    }

    var post = await loadPost(id);
    var canonical = SITE + '/post/' + encodeURIComponent(String(post && post.id != null ? post.id : id));

    // Deleted / missing: never expose old title, photos, OG image, or SPA redirect.
    if (!post) {
      res.statusCode = 410;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('CDN-Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noimageindex');
      res.setHeader('Vary', 'User-Agent');
      res.end(gonePage(canonical));
      return;
    }

    var story = isStoryPost(post);
    var indexable = isIndexablePost(post);
    var spa = canonical;
    var userRaw = String(post.username || post.user || '').replace(/^@/, '');
    var user = await publicDisplayUser(userRaw, post.tags);
    var copy = humanPostCopy(post);
    var rawTitle = copy.rawTitle;
    var rawDesc = copy.rawDesc;
    // Christmas Spotlight caption for pinned post 694883, through 26 Dec 2026 Bogota.
    if (String(post.id) === '694883' && Date.now() < Date.parse('2026-12-27T05:00:00.000Z')) {
      rawTitle = 'The biggest loser of the year.';
    }
    var preview = buildTelegramPreviewCopy(user, rawTitle, rawDesc);
    var title = preview.title;
    var desc = preview.desc;
    var image = pickImage(post);
    var imgAlt = clip((stripPreviewContacts(rawTitle) || 'Public exposure humiliation photo') + (user ? ' by @' + user : ''), 120);

    // Expired / explicitly blocked: keep 410 + noindex, strip rich media when not indexable.
    // Stories stay previewable (WhatsApp/Telegram) but are noindex and omitted from sitemap.
    if (!indexable && !story) {
      res.statusCode = 410;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      res.setHeader('CDN-Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noimageindex');
      res.setHeader('Vary', 'User-Agent');
      res.end(gonePage(canonical));
      return;
    }

    var body = htmlPage({
      title: title,
      desc: desc,
      image: image,
      url: canonical,
      user: user,
      spa: spa,
      indexable: indexable,
      imgAlt: imgAlt,
      published: post.created_at || ''
    });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.setHeader('Vary', 'User-Agent');
    if (!indexable) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    res.end(body);
  } catch (e) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.end('OG preview error');
  }
}

handler.humanPostCopy = humanPostCopy;
handler.storyOverlayText = storyOverlayText;
handler.isStoryPost = isStoryPost;
handler.isIndexablePost = isIndexablePost;
handler.stripPreviewContacts = stripPreviewContacts;
handler.buildTelegramPreviewCopy = buildTelegramPreviewCopy;

module.exports = handler;
