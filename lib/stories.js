/**
 * RuinExpose Stories — server API helpers.
 * Prefer dedicated stories / story_views / story_likes tables when present.
 * Fallback: posts rows tagged __story__ (+ notifications for view receipts).
 * Delete is always free for owner (token/hash) or verified admin.
 */
'use strict';

const crypto = require('crypto');

const STORY_TAG = '__story__';
const STORY_DELETED_TAG = 'story_deleted';
const STORY_MS = 24 * 60 * 60 * 1000;
const MAX_STORIES_PER_PUBLISHER_24H = 12;
const MAX_MEDIA_URL = 1200;
const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const MEDIA_HOSTS = [
  'ruiningsubs-api.0788adm.workers.dev',
  'pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev',
  'www.ruinexpose.com',
  'ruinexpose.com',
  'www.ruiningsubs.com',
  'ruiningsubs.com'
];

const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
const SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

var _nativeStories = null; // null unknown, true/false after probe

function sha256Hex(v) {
  return crypto.createHash('sha256').update(String(v || ''), 'utf8').digest('hex');
}

function normUser(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .slice(0, 64);
}

function cleanUser(u) {
  return String(u || '')
    .trim()
    .replace(/^@+/, '')
    .slice(0, 40);
}

function sanitizeAnonId(v) {
  return String(v || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
}

function isAnonName(name) {
  var n = normUser(name);
  return (
    !n ||
    n === 'guest' ||
    n === 'anon' ||
    n.indexOf('anon_') === 0 ||
    n.indexOf('anon:') === 0 ||
    /^anon\d*$/i.test(n)
  );
}

function looksLikeVideoUrl(u) {
  var s = String(u || '').split('?')[0].split('#')[0].toLowerCase();
  if (!s) return false;
  if (/\.(jpe?g|png|gif|webp|avif|bmp|heic)(\/)?$/i.test(s)) return false;
  if (/\.(mp4|webm|mov|m4v|m4a|ogg|qt)(\/)?$/i.test(s)) return true;
  if (s.indexOf('/vid/') >= 0 || s.indexOf('/videos/') >= 0) return true;
  if (s.indexOf('_v.mp4') >= 0 || s.indexOf('_v.webm') >= 0) return true;
  return false;
}

/** Prefer real image thumbs; never expose a video URL as the carousel thumb. */
function pickStoryThumb(thumb, media, avatar) {
  var candidates = [thumb, media, avatar];
  for (var i = 0; i < candidates.length; i++) {
    var u = String(candidates[i] || '').trim();
    if (!u) continue;
    if (looksLikeVideoUrl(u)) continue;
    return u.slice(0, MAX_MEDIA_URL);
  }
  // Last resort: avatar even if empty string — client falls back to letter.
  return String(avatar || '').trim().slice(0, MAX_MEDIA_URL);
}

function viewerKey(opts) {
  opts = opts || {};
  var user = cleanUser(opts.username || opts.user || '');
  if (user && !isAnonName(user)) return 'u:' + normUser(user);
  var anon = sanitizeAnonId(opts.anon_id || opts.anonymous_user_id || '');
  if (anon && anon.length >= 8) return 'a:' + anon;
  var sess = String(opts.session_key || opts.viewer_key || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 64);
  if (sess.length >= 8) return 's:' + sess;
  return '';
}

function mintOwnerToken() {
  return crypto.randomBytes(24).toString('hex');
}

async function sbRest(path, opts) {
  opts = opts || {};
  var r = await fetch(SB_URL + path, {
    method: opts.method || 'GET',
    headers: Object.assign(
      {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + SB_KEY,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Prefer: opts.prefer || 'return=representation'
      },
      opts.headers || {}
    ),
    body: opts.body || undefined,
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

async function nativeStoriesAvailable() {
  if (_nativeStories != null) return _nativeStories;
  try {
    var r = await sbRest('/rest/v1/stories?select=id&limit=1');
    _nativeStories = !!(r.ok && Array.isArray(r.data));
  } catch (e) {
    _nativeStories = false;
  }
  return _nativeStories;
}

function parseMeta(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    var j = JSON.parse(String(raw));
    return j && typeof j === 'object' ? j : {};
  } catch (e) {
    return { legacy_text: String(raw).slice(0, 200) };
  }
}

function isAllowedMediaUrl(url) {
  url = String(url || '').trim();
  if (!url || url.length > MAX_MEDIA_URL) return false;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(url) && url.length < 900000) return true;
  try {
    var u = new URL(url);
    if (u.protocol !== 'https:') return false;
    var host = String(u.hostname || '').toLowerCase();
    if (MEDIA_HOSTS.indexOf(host) >= 0) return true;
    if (/\.r2\.dev$/i.test(host)) return true;
    return false;
  } catch (e) {
    return false;
  }
}

function postIsStory(row) {
  var tags = row && row.tags;
  if (typeof tags === 'string') {
    try {
      tags = JSON.parse(tags);
    } catch (e) {
      tags = [];
    }
  }
  if (!Array.isArray(tags)) return false;
  return tags.map(function (t) {
    return String(t || '').toLowerCase();
  }).indexOf(STORY_TAG) >= 0;
}

function postIsDeletedStory(row) {
  var tags = row && row.tags;
  if (typeof tags === 'string') {
    try {
      tags = JSON.parse(tags);
    } catch (e) {
      tags = [];
    }
  }
  if (!Array.isArray(tags)) tags = [];
  var low = tags.map(function (t) {
    return String(t || '').toLowerCase();
  });
  if (low.indexOf(STORY_DELETED_TAG) >= 0) return true;
  var meta = parseMeta(row && row.description);
  return !!(meta.deleted || meta.deleted_at);
}

function sanitizeOverlay(raw) {
  if (!raw || typeof raw !== 'object') return null;
  var text = String(raw.text || raw.caption || '')
    .trim()
    .slice(0, 180);
  if (!text) return null;
  var x = Number(raw.x);
  var y = Number(raw.y);
  var scale = Number(raw.scale);
  if (!isFinite(x)) x = 0.5;
  if (!isFinite(y)) y = 0.55;
  if (!isFinite(scale)) scale = 1;
  x = Math.max(0.05, Math.min(0.95, x));
  y = Math.max(0.08, Math.min(0.92, y));
  scale = Math.max(0.7, Math.min(2.2, scale));
  return { text: text, x: x, y: y, scale: scale };
}

function classifyViewerKey(key) {
  key = String(key || '');
  if (key.indexOf('u:') === 0) return 'registered';
  if (key.indexOf('a:') === 0) return 'anonymous';
  if (key.indexOf('s:') === 0) return 'session';
  return 'anonymous';
}

function mapPostStory(row, extras) {
  extras = extras || {};
  var meta = parseMeta(row.description);
  var created = row.created_at ? new Date(row.created_at).getTime() : Date.now();
  var expires = row.expires_at ? new Date(row.expires_at).getTime() : created + STORY_MS;
  var likedBy = Array.isArray(row.liked_by) ? row.liked_by : [];
  if (typeof row.liked_by === 'string') {
    try {
      likedBy = JSON.parse(row.liked_by) || [];
    } catch (e) {
      likedBy = [];
    }
  }
  var me = extras.viewer_key || '';
  var liked = !!(me && likedBy.some(function (k) {
    return String(k).toLowerCase() === String(me).toLowerCase();
  }));
  var isOwner = !!extras.is_owner;
  var out = {
    id: String(row.id),
    legacy_id: meta.legacy_id || null,
    user: row.username || meta.username || 'anon',
    username: row.username || meta.username || 'anon',
    anon_id: meta.anon_id || null,
    account_type: meta.account_type || (isAnonName(row.username) ? 'anonymous' : 'registered'),
    url: row.image_url || meta.media_url || '',
    media_url: row.image_url || meta.media_url || '',
    thumb: pickStoryThumb(meta.thumb_url || '', row.image_url || meta.media_url || '', meta.avatar_url || ''),
    thumb_url: pickStoryThumb(meta.thumb_url || '', row.image_url || meta.media_url || '', meta.avatar_url || ''),
    avatar_url: meta.avatar_url || '',
    overlay: sanitizeOverlay(meta.overlay),
    at: created,
    created_at: created,
    expires_at: expires,
    likes: Number(row.likes_count || 0) || 0,
    liked: liked,
    // Public total view count — same number for every visitor.
    views: Number(row.views || 0) || 0,
    is_owner: isOwner,
    can_delete: !!extras.can_delete,
    deleted: postIsDeletedStory(row),
    storage: 'posts'
  };
  return out;
}

function mapNativeStory(row, extras) {
  extras = extras || {};
  var created = row.created_at ? new Date(row.created_at).getTime() : Date.now();
  var expires = row.expires_at ? new Date(row.expires_at).getTime() : created + STORY_MS;
  var meta = row.meta && typeof row.meta === 'object' ? row.meta : parseMeta(row.meta);
  var isOwner = !!extras.is_owner;
  var out = {
    id: 'ns_' + String(row.id),
    native_id: row.id,
    legacy_id: row.legacy_id || null,
    user: row.username,
    username: row.username,
    anon_id: row.anon_id || null,
    account_type: row.account_type || 'anonymous',
    url: row.media_url,
    media_url: row.media_url,
    thumb: pickStoryThumb(row.thumb_url || '', row.media_url || '', row.avatar_url || ''),
    thumb_url: pickStoryThumb(row.thumb_url || '', row.media_url || '', row.avatar_url || ''),
    avatar_url: row.avatar_url || '',
    overlay: sanitizeOverlay(meta && meta.overlay),
    at: created,
    created_at: created,
    expires_at: expires,
    likes: Number(row.likes_count || 0) || 0,
    liked: !!extras.liked,
    // Public total view count — same number for every visitor.
    views: Number(row.views_count || 0) || 0,
    is_owner: isOwner,
    can_delete: !!extras.can_delete,
    deleted: !!row.deleted_at,
    storage: 'stories'
  };
  return out;
}

function activeFilterIso(now) {
  return new Date(now || Date.now()).toISOString();
}

async function listPostStories(opts) {
  opts = opts || {};
  var nowIso = activeFilterIso();
  // Prefer tagged contains filter; fall back to a wider recent scan.
  var r = await sbRest(
    '/rest/v1/posts?tags=cs.%7B%22__story__%22%7D&select=id,username,title,description,tags,image_url,created_at,expires_at,views,likes_count,liked_by&order=created_at.desc&limit=200'
  );
  if (!r.ok || !Array.isArray(r.data)) {
    r = await sbRest(
      '/rest/v1/posts?select=id,username,title,description,tags,image_url,created_at,expires_at,views,likes_count,liked_by&order=created_at.desc&limit=400'
    );
  }
  if (!r.ok || !Array.isArray(r.data)) return [];
  var viewer = viewerKey(opts);
  var ownerTok = String(opts.owner_token || '');
  var ownerHash = ownerTok ? sha256Hex(ownerTok) : '';
  var admin = !!opts.is_admin;
  var out = [];
  r.data.forEach(function (row) {
    if (!postIsStory(row)) return;
    if (postIsDeletedStory(row)) return;
    var exp = row.expires_at ? new Date(row.expires_at).getTime() : 0;
    if (!exp || exp <= Date.now()) return;
    var meta = parseMeta(row.description);
    var isOwner =
      (!!ownerHash && meta.owner_hash === ownerHash) ||
      (!!opts.username && normUser(opts.username) === normUser(row.username) && !isAnonName(opts.username)) ||
      (!!opts.anon_id && meta.anon_id && sanitizeAnonId(opts.anon_id) === sanitizeAnonId(meta.anon_id));
    out.push(
      mapPostStory(row, {
        viewer_key: viewer,
        is_owner: isOwner,
        can_delete: isOwner || admin
      })
    );
  });
  // Only filter by publisher when explicitly requested (for_user / filter_username).
  // Viewer identity (opts.username) must NOT shrink the public list.
  var filterUser = opts.filter_username || opts.for_user || '';
  if (filterUser) {
    var u = normUser(filterUser);
    out = out.filter(function (s) {
      return normUser(s.user) === u;
    });
  }
  out.sort(function (a, b) {
    return (b.at || 0) - (a.at || 0);
  });
  return out;
}

async function listNativeStories(opts) {
  opts = opts || {};
  var nowIso = activeFilterIso();
  var q =
    '/rest/v1/stories?select=*&deleted_at=is.null&expires_at=gt.' +
    encodeURIComponent(nowIso) +
    '&order=created_at.desc&limit=200';
  var filterUser = opts.filter_username || opts.for_user || '';
  if (filterUser) {
    q += '&username=ilike.' + encodeURIComponent(cleanUser(filterUser));
  }
  var r = await sbRest(q);
  if (!r.ok || !Array.isArray(r.data)) return [];
  var viewer = viewerKey(opts);
  var likedSet = {};
  if (viewer && r.data.length) {
    var ids = r.data.map(function (x) {
      return x.id;
    });
    var lr = await sbRest(
      '/rest/v1/story_likes?select=story_id,liker_key&liker_key=eq.' +
        encodeURIComponent(viewer) +
        '&story_id=in.(' +
        ids.join(',') +
        ')'
    );
    if (lr.ok && Array.isArray(lr.data)) {
      lr.data.forEach(function (x) {
        likedSet[String(x.story_id)] = 1;
      });
    }
  }
  var ownerTok = String(opts.owner_token || '');
  var ownerHash = ownerTok ? sha256Hex(ownerTok) : '';
  var admin = !!opts.is_admin;
  return r.data.map(function (row) {
    var isOwner =
      (!!ownerHash && row.owner_token_hash === ownerHash) ||
      (!!opts.username && normUser(opts.username) === normUser(row.username) && !isAnonName(opts.username)) ||
      (!!opts.anon_id && row.anon_id && sanitizeAnonId(opts.anon_id) === sanitizeAnonId(row.anon_id));
    return mapNativeStory(row, {
      liked: !!likedSet[String(row.id)],
      is_owner: isOwner,
      can_delete: isOwner || admin
    });
  });
}

async function listStories(opts) {
  if (await nativeStoriesAvailable()) {
    try {
      return await listNativeStories(opts);
    } catch (e) {
      /* fall through */
    }
  }
  return listPostStories(opts);
}

async function countPublisherStories24h(username, anonId) {
  var list = [];
  try {
    list = await listStories({});
  } catch (e) {
    list = await listPostStories({});
  }
  var cut = Date.now() - STORY_MS;
  var n = 0;
  var u = normUser(username);
  var a = sanitizeAnonId(anonId);
  list.forEach(function (s) {
    if ((s.at || 0) < cut) return;
    if (u && normUser(s.user) === u) n++;
    else if (a && s.anon_id && sanitizeAnonId(s.anon_id) === a) n++;
  });
  return n;
}

async function publishStory(input) {
  input = input || {};
  var media = String(input.media_url || input.url || '').trim();
  if (!isAllowedMediaUrl(media)) {
    return { ok: false, status: 400, error: 'invalid_media' };
  }
  var username = cleanUser(input.username || input.user || '');
  var anonId = sanitizeAnonId(input.anon_id || input.anonymous_user_id || '');
  var registered = !!(username && !isAnonName(username));
  if (!registered) {
    if (!anonId || anonId.length < 8) return { ok: false, status: 400, error: 'anon_id_required' };
    username = username && isAnonName(username) ? username : 'anon_' + anonId;
  }
  var recent = await countPublisherStories24h(username, anonId);
  if (recent >= MAX_STORIES_PER_PUBLISHER_24H) {
    return { ok: false, status: 429, error: 'rate_limited' };
  }

  var ownerToken = String(input.owner_token || mintOwnerToken());
  var ownerHash = sha256Hex(ownerToken);
  var now = Date.now();
  var createdIso = new Date(now).toISOString();
  var expiresIso = new Date(now + STORY_MS).toISOString();
  var avatar = String(input.avatar_url || '').trim().slice(0, MAX_MEDIA_URL);
  if (avatar && !isAllowedMediaUrl(avatar) && !/^data:image\//i.test(avatar)) avatar = '';
  var thumb = String(input.thumb_url || input.thumb || '').trim();
  if (thumb && !isAllowedMediaUrl(thumb) && !/^data:image\//i.test(thumb)) thumb = '';
  // Never persist a video URL as thumb_url — carousel <img> would render black.
  if (thumb && looksLikeVideoUrl(thumb)) thumb = '';
  if (!thumb) thumb = pickStoryThumb('', '', avatar) || '';
  var overlay = sanitizeOverlay(input.overlay || input.text_overlay || null);

  if (await nativeStoriesAvailable()) {
    var metaN = { source: input.source || 'app' };
    if (overlay) metaN.overlay = overlay;
    var insN = await sbRest('/rest/v1/stories', {
      method: 'POST',
      body: JSON.stringify({
        legacy_id: input.legacy_id || null,
        username: username,
        anon_id: registered ? null : anonId,
        account_type: registered ? 'registered' : 'anonymous',
        media_url: media,
        thumb_url: thumb || null,
        avatar_url: avatar || null,
        owner_token_hash: ownerHash,
        views_count: Number(input.views || 0) || 0,
        likes_count: Number(input.likes || 0) || 0,
        created_at: input.created_at || createdIso,
        expires_at: input.expires_at || expiresIso,
        meta: metaN
      })
    });
    if (insN.ok && Array.isArray(insN.data) && insN.data[0]) {
      var storyN = mapNativeStory(insN.data[0], { is_owner: true, can_delete: true, include_stats: true });
      return { ok: true, story: storyN, owner_token: ownerToken };
    }
  }

  var meta = {
    kind: 'story',
    owner_hash: ownerHash,
    anon_id: registered ? null : anonId,
    account_type: registered ? 'registered' : 'anonymous',
    avatar_url: avatar || '',
    legacy_id: input.legacy_id || null,
    media_url: media,
    thumb_url: thumb || avatar || ''
  };
  if (overlay) meta.overlay = overlay;
  var tags = [STORY_TAG, registered ? 'account:registered' : 'account:anonymous'];
  if (input.legacy_id) tags.push('legacy:' + String(input.legacy_id).slice(0, 40));

  var ins = await sbRest('/rest/v1/posts', {
    method: 'POST',
    body: JSON.stringify({
      username: username,
      title: 'Story',
      description: JSON.stringify(meta),
      tags: tags,
      image_url: media,
      created_at: input.created_at || createdIso,
      expires_at: input.expires_at || expiresIso,
      views: Number(input.views || 0) || 0,
      likes_count: Number(input.likes || 0) || 0,
      liked_by: Array.isArray(input.liked_by) ? input.liked_by : []
    })
  });
  if (!ins.ok || !Array.isArray(ins.data) || !ins.data[0]) {
    return {
      ok: false,
      status: ins.status || 500,
      error: (ins.data && (ins.data.message || ins.data.error)) || 'publish_failed'
    };
  }
  return {
    ok: true,
    story: mapPostStory(ins.data[0], { is_owner: true, can_delete: true, include_stats: true }),
    owner_token: ownerToken
  };
}

async function findPostStory(id) {
  var r = await sbRest(
    '/rest/v1/posts?id=eq.' +
      encodeURIComponent(String(id)) +
      '&select=id,username,title,description,tags,image_url,created_at,expires_at,views,likes_count,liked_by'
  );
  if (!r.ok || !Array.isArray(r.data) || !r.data[0]) return null;
  var row = r.data[0];
  if (!postIsStory(row)) return null;
  return row;
}

async function findNativeStory(id) {
  var raw = String(id || '');
  var nid = raw.indexOf('ns_') === 0 ? raw.slice(3) : raw;
  if (!/^\d+$/.test(nid)) return null;
  var r = await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nid) + '&select=*');
  if (!r.ok || !Array.isArray(r.data) || !r.data[0]) return null;
  return r.data[0];
}

function ownershipOk(row, opts, native) {
  opts = opts || {};
  if (opts.is_admin) return { ok: true, role: 'admin' };
  var ownerTok = String(opts.owner_token || '');
  var ownerHash = ownerTok ? sha256Hex(ownerTok) : '';
  if (native) {
    if (ownerHash && row.owner_token_hash === ownerHash) return { ok: true, role: 'owner_token' };
    if (opts.username && !isAnonName(opts.username) && normUser(opts.username) === normUser(row.username)) {
      return { ok: true, role: 'registered' };
    }
    if (opts.anon_id && row.anon_id && sanitizeAnonId(opts.anon_id) === sanitizeAnonId(row.anon_id)) {
      return { ok: true, role: 'anon' };
    }
    return { ok: false };
  }
  var meta = parseMeta(row.description);
  if (ownerHash && meta.owner_hash === ownerHash) return { ok: true, role: 'owner_token' };
  if (opts.username && !isAnonName(opts.username) && normUser(opts.username) === normUser(row.username)) {
    return { ok: true, role: 'registered' };
  }
  if (opts.anon_id && meta.anon_id && sanitizeAnonId(opts.anon_id) === sanitizeAnonId(meta.anon_id)) {
    return { ok: true, role: 'anon' };
  }
  return { ok: false };
}

function mediaKeyFromUrl(url) {
  url = String(url || '').trim();
  if (!url) return '';
  // Support bare object keys and vthumb:/optv: prefixes.
  if (url.indexOf('vthumb:') === 0) url = url.slice(7);
  if (url.indexOf('optv:') === 0) url = url.slice(5);
  if (!/^https?:\/\//i.test(url) && url.indexOf('/') < 0 && url.length < 500) {
    return url.replace(/^\/+/, '');
  }
  try {
    var u = new URL(url);
    var parts = String(u.pathname || '')
      .split('/')
      .filter(Boolean);
    // Worker /media/<key> or bare object key on R2 public host.
    if (parts[0] === 'media' && parts.length >= 2) return parts.slice(1).join('/');
    if (parts.length) return parts.join('/');
  } catch (e) {}
  return '';
}

function sanitizeMediaKey(key) {
  key = String(key || '')
    .replace(/^\/+/, '')
    .trim();
  try {
    key = decodeURIComponent(key);
  } catch (e) {}
  if (!key || key.indexOf('..') >= 0 || /^https?:/i.test(key) || key.indexOf('\\') >= 0 || key.length > 500) {
    return '';
  }
  return key;
}

/** Collect exclusive story media URLs (never avatars — those are shared profile assets). */
function collectStoryMediaUrls(row, native) {
  var urls = [];
  var seen = {};
  function add(u) {
    u = String(u || '').trim();
    if (!u || u.indexOf('data:') === 0) return;
    if (seen[u]) return;
    seen[u] = 1;
    urls.push(u);
  }
  if (native) {
    add(row && row.media_url);
    add(row && row.thumb_url);
    var metaN = row && row.meta && typeof row.meta === 'object' ? row.meta : parseMeta(row && row.meta);
    if (metaN) {
      add(metaN.media_url);
      add(metaN.thumb_url);
      if (Array.isArray(metaN.pending_media_urls)) {
        metaN.pending_media_urls.forEach(add);
      }
    }
    return urls;
  }
  var meta = parseMeta(row && row.description);
  add(row && row.image_url);
  add(meta.media_url);
  add(meta.thumb_url);
  if (Array.isArray(meta.pending_media_urls)) {
    meta.pending_media_urls.forEach(add);
  }
  return urls;
}

function mediaDeleteAuthHeaders() {
  var headers = { Origin: SITE };
  var tok =
    process.env.MEDIA_DELETE_TOKEN ||
    process.env.CF_ADMIN_TOKEN ||
    process.env.ADMIN_TOKEN ||
    '';
  if (tok) headers.Authorization = 'Bearer ' + String(tok).trim();
  return headers;
}

async function deleteStoryMediaKey(key) {
  key = sanitizeMediaKey(key);
  if (!key) return { ok: false, skipped: true };
  try {
    var r = await fetch(CF_API + '/media/' + key.split('/').map(encodeURIComponent).join('/'), {
      method: 'DELETE',
      headers: mediaDeleteAuthHeaders(),
      cache: 'no-store'
    });
    if (r.ok || r.status === 204 || r.status === 404) {
      return { ok: true, key: key, status: r.status, missing: r.status === 404 };
    }
    var body = '';
    try {
      body = await r.text();
    } catch (e) {}
    return { ok: false, key: key, status: r.status, detail: String(body || '').slice(0, 160) };
  } catch (e) {
    return { ok: false, key: key, error: String((e && e.message) || e) };
  }
}

async function deleteStoryMedia(url) {
  var key = sanitizeMediaKey(mediaKeyFromUrl(url));
  if (!key) return { ok: false, skipped: true };
  return deleteStoryMediaKey(key);
}

/** Skip R2 deletes when another post (or native story) still references the object. */
async function mediaKeySharedByOthers(key, excludePostId, excludeNativeId) {
  key = sanitizeMediaKey(key);
  if (!key) return true;
  var pattern = '*' + key.replace(/[,()]/g, '') + '*';
  var enc = encodeURIComponent(pattern);
  try {
    var r = await sbRest(
      '/rest/v1/posts?select=id,image_url,description,tags&or=(image_url.ilike.' +
        enc +
        ',description.ilike.' +
        enc +
        ')&limit=12'
    );
    if (!r.ok) return true; // fail closed — do not delete possibly shared files
    var rows = Array.isArray(r.data) ? r.data : [];
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].id) === String(excludePostId || '')) continue;
      var urls = collectStoryMediaUrls(rows[i], false);
      // Also match raw image_url / description text for non-story posts.
      var blob = String(rows[i].image_url || '') + ' ' + String(rows[i].description || '');
      if (blob.indexOf(key) >= 0) return true;
      for (var j = 0; j < urls.length; j++) {
        if (sanitizeMediaKey(mediaKeyFromUrl(urls[j])) === key) return true;
      }
    }
  } catch (e) {
    return true;
  }
  if (await nativeStoriesAvailable()) {
    try {
      var nr = await sbRest(
        '/rest/v1/stories?select=id,media_url,thumb_url&or=(media_url.ilike.' +
          enc +
          ',thumb_url.ilike.' +
          enc +
          ')&limit=8'
      );
      if (!nr.ok) return true;
      var ns = Array.isArray(nr.data) ? nr.data : [];
      for (var k = 0; k < ns.length; k++) {
        if (String(ns[k].id) === String(excludeNativeId || '')) continue;
        return true;
      }
    } catch (e2) {
      return true;
    }
  }
  return false;
}

async function deleteStoryMediaUrls(urls, opts) {
  opts = opts || {};
  var results = [];
  var unique = [];
  var seen = {};
  (urls || []).forEach(function (u) {
    var key = sanitizeMediaKey(mediaKeyFromUrl(u));
    if (!key || seen[key]) return;
    seen[key] = 1;
    unique.push({ url: u, key: key });
  });
  for (var i = 0; i < unique.length; i++) {
    var item = unique[i];
    var shared = await mediaKeySharedByOthers(item.key, opts.exclude_post_id, opts.exclude_native_id);
    if (shared) {
      results.push({ ok: true, skipped: true, shared: true, key: item.key });
      continue;
    }
    results.push(await deleteStoryMediaKey(item.key));
  }
  return results;
}

function storyIsExpired(row, native) {
  var now = Date.now();
  var exp = row && row.expires_at ? new Date(row.expires_at).getTime() : 0;
  if (!exp) {
    var created = row && row.created_at ? new Date(row.created_at).getTime() : 0;
    if (created) exp = created + STORY_MS;
  }
  if (exp && exp <= now) return true;
  if (!native && postIsDeletedStory(row)) return true;
  if (native && row && row.deleted_at) return true;
  return false;
}

async function cleanupStoryViewReceipts(storyId) {
  var to = '__STORY_VIEW__' + String(storyId);
  try {
    await sbRest('/rest/v1/notifications?to_username=eq.' + encodeURIComponent(to), {
      method: 'DELETE',
      prefer: 'return=minimal'
    });
  } catch (e) {}
}

async function deleteCfPostMirror(postId) {
  try {
    var cfr = await fetch(CF_API + '/posts/' + encodeURIComponent(String(postId)), {
      method: 'DELETE',
      headers: mediaDeleteAuthHeaders(),
      cache: 'no-store'
    });
    return { ok: cfr.ok || cfr.status === 404, status: cfr.status };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

/**
 * Permanently purge one expired/soft-deleted story row + exclusive media.
 * Safe for cron retries: soft-hides first, hard-deletes only when media is gone/shared/missing.
 */
async function purgeOneExpiredPostStory(row, opts) {
  opts = opts || {};
  if (!row || !postIsStory(row)) return { ok: false, skipped: true, reason: 'not_story' };
  if (!storyIsExpired(row, false) && !postIsDeletedStory(row)) {
    return { ok: false, skipped: true, reason: 'not_expired' };
  }
  var meta = parseMeta(row.description);
  var urls = collectStoryMediaUrls(row, false);
  if (opts.dry_run) {
    return {
      ok: true,
      dry_run: true,
      id: row.id,
      media_urls: urls.length,
      expired: true
    };
  }

  meta.deleted = true;
  meta.deleted_at = meta.deleted_at || Date.now();
  meta.deleted_by = opts.deleted_by || meta.deleted_by || 'expiry_purge';
  meta.pending_media_urls = urls.slice();
  var tags = row.tags;
  if (typeof tags === 'string') {
    try {
      tags = JSON.parse(tags);
    } catch (e) {
      tags = [];
    }
  }
  if (!Array.isArray(tags)) tags = [STORY_TAG];
  if (tags.indexOf(STORY_DELETED_TAG) < 0) tags = tags.concat([STORY_DELETED_TAG]);

  // Soft-hide immediately so Print Public / feeds cannot surface the media again.
  var soft = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(row.id), {
    method: 'PATCH',
    body: JSON.stringify({
      description: JSON.stringify(meta),
      tags: tags,
      expires_at: new Date(Math.min(Date.now() - 1000, row.expires_at ? new Date(row.expires_at).getTime() : Date.now() - 1000)).toISOString(),
      image_url: ''
    })
  });
  if (!soft.ok) return { ok: false, id: row.id, error: 'soft_hide_failed', status: soft.status };

  var media = await deleteStoryMediaUrls(urls, { exclude_post_id: row.id });
  var mediaFailed = media.some(function (m) {
    return m && m.ok === false && !m.skipped && !m.shared;
  });
  if (mediaFailed) {
    // Keep soft-deleted row for the next cron retry (pending_media_urls retained).
    return {
      ok: false,
      id: row.id,
      error: 'media_delete_failed',
      retry: true,
      media: media,
      soft_hidden: true
    };
  }

  meta.pending_media_urls = [];
  meta.purged_at = Date.now();
  await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(row.id), {
    method: 'PATCH',
    body: JSON.stringify({ description: JSON.stringify(meta) })
  });

  var hard = await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(row.id), {
    method: 'DELETE',
    prefer: 'return=minimal'
  });
  await cleanupStoryViewReceipts(row.id);
  var cf = await deleteCfPostMirror(row.id);
  return {
    ok: !!(hard && hard.ok),
    id: row.id,
    permanent: !!(hard && hard.ok),
    media: media,
    cf_mirror: cf,
    soft_hidden: true
  };
}

async function purgeOneExpiredNativeStory(row, opts) {
  opts = opts || {};
  if (!row) return { ok: false, skipped: true, reason: 'not_found' };
  if (!storyIsExpired(row, true) && !row.deleted_at) {
    return { ok: false, skipped: true, reason: 'not_expired' };
  }
  var urls = collectStoryMediaUrls(row, true);
  if (opts.dry_run) {
    return { ok: true, dry_run: true, id: 'ns_' + row.id, media_urls: urls.length };
  }
  if (!row.deleted_at) {
    await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(row.id), {
      method: 'PATCH',
      body: JSON.stringify({
        deleted_at: new Date().toISOString(),
        deleted_by: 'expiry_purge'
      })
    });
  }
  var media = await deleteStoryMediaUrls(urls, { exclude_native_id: row.id });
  var mediaFailed = media.some(function (m) {
    return m && m.ok === false && !m.skipped && !m.shared;
  });
  if (mediaFailed) {
    return { ok: false, id: 'ns_' + row.id, error: 'media_delete_failed', retry: true, media: media };
  }
  // Cascade cleans story_views / story_likes when FKs exist; best-effort otherwise.
  try {
    await sbRest('/rest/v1/story_views?story_id=eq.' + encodeURIComponent(row.id), {
      method: 'DELETE',
      prefer: 'return=minimal'
    });
  } catch (e) {}
  try {
    await sbRest('/rest/v1/story_likes?story_id=eq.' + encodeURIComponent(row.id), {
      method: 'DELETE',
      prefer: 'return=minimal'
    });
  } catch (e2) {}
  var hard = await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(row.id), {
    method: 'DELETE',
    prefer: 'return=minimal'
  });
  return {
    ok: !!(hard && hard.ok),
    id: 'ns_' + row.id,
    permanent: !!(hard && hard.ok),
    media: media
  };
}

async function listExpiredPostStories(limit) {
  limit = Math.max(1, Math.min(Number(limit) || 50, 150));
  var nowIso = new Date().toISOString();
  var cols = 'id,username,title,description,tags,image_url,created_at,expires_at';
  // Primary: expires_at reached (includes soft-deleted stories that were expired).
  var r = await sbRest(
    '/rest/v1/posts?tags=cs.%7B%22__story__%22%7D&expires_at=lte.' +
      encodeURIComponent(nowIso) +
      '&select=' +
      cols +
      '&order=expires_at.asc&limit=' +
      limit
  );
  var rows = r.ok && Array.isArray(r.data) ? r.data.filter(postIsStory) : [];
  if (rows.length >= limit) return rows.slice(0, limit);

  // Secondary: soft-deleted lingering rows (in case expires_at was cleared).
  var r2 = await sbRest(
    '/rest/v1/posts?tags=cs.%7B%22story_deleted%22%7D&select=' +
      cols +
      '&order=created_at.asc&limit=' +
      Math.max(10, limit - rows.length)
  );
  if (r2.ok && Array.isArray(r2.data)) {
    var have = {};
    rows.forEach(function (x) {
      have[String(x.id)] = 1;
    });
    r2.data.forEach(function (row) {
      if (!postIsStory(row)) return;
      if (have[String(row.id)]) return;
      rows.push(row);
    });
  }
  return rows.slice(0, limit);
}

async function listExpiredNativeStories(limit) {
  limit = Math.max(1, Math.min(Number(limit) || 50, 150));
  if (!(await nativeStoriesAvailable())) return [];
  var nowIso = new Date().toISOString();
  var r = await sbRest(
    '/rest/v1/stories?or=(expires_at.lte.' +
      encodeURIComponent(nowIso) +
      ',deleted_at.not.is.null)&select=*&order=expires_at.asc.nullslast&limit=' +
      limit
  );
  return r.ok && Array.isArray(r.data) ? r.data : [];
}

/**
 * Cron entrypoint: permanently delete expired Stories (DB + exclusive media).
 * Never touches normal posts, Goontok videos, or Print jobs that are not Stories.
 */
async function purgeExpiredStories(opts) {
  opts = opts || {};
  var limit = Math.max(1, Math.min(Number(opts.limit) || 50, 150));
  var dryRun = !!opts.dry_run;
  var started = Date.now();
  var summary = {
    ok: true,
    server_now: started,
    ttl_ms: STORY_MS,
    dry_run: dryRun,
    scanned: 0,
    purged: 0,
    soft_hidden: 0,
    retried: 0,
    failed: 0,
    skipped: 0,
    ids: [],
    errors: []
  };

  var postRows = await listExpiredPostStories(limit);
  summary.scanned += postRows.length;
  for (var i = 0; i < postRows.length; i++) {
    var pr = await purgeOneExpiredPostStory(postRows[i], { dry_run: dryRun });
    if (pr.skipped) {
      summary.skipped++;
      continue;
    }
    if (pr.dry_run) {
      summary.purged++;
      summary.ids.push(pr.id);
      continue;
    }
    if (pr.ok && pr.permanent) {
      summary.purged++;
      summary.ids.push(pr.id);
    } else if (pr.retry) {
      summary.retried++;
      summary.soft_hidden++;
      summary.errors.push({ id: pr.id, error: pr.error });
    } else {
      summary.failed++;
      summary.errors.push({ id: pr.id, error: pr.error || 'purge_failed' });
    }
  }

  var remaining = Math.max(0, limit - postRows.length);
  if (remaining > 0 || postRows.length === 0) {
    var nativeRows = await listExpiredNativeStories(remaining || Math.min(20, limit));
    summary.scanned += nativeRows.length;
    for (var n = 0; n < nativeRows.length; n++) {
      var nr = await purgeOneExpiredNativeStory(nativeRows[n], { dry_run: dryRun });
      if (nr.skipped) {
        summary.skipped++;
        continue;
      }
      if (nr.dry_run || (nr.ok && nr.permanent)) {
        summary.purged++;
        summary.ids.push(nr.id);
      } else if (nr.retry) {
        summary.retried++;
        summary.errors.push({ id: nr.id, error: nr.error });
      } else {
        summary.failed++;
        summary.errors.push({ id: nr.id, error: nr.error || 'purge_failed' });
      }
    }
  }

  summary.ok = summary.failed === 0;
  summary.duration_ms = Date.now() - started;
  summary.has_more = summary.scanned >= limit || summary.retried > 0;
  return summary;
}

function cronSecretOk(req, body) {
  var expected =
    String(process.env.CRON_SECRET || process.env.STORIES_PURGE_SECRET || '').trim();
  if (!expected) return false;
  var auth = '';
  try {
    auth = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  } catch (e) {}
  var bearer = '';
  var m = auth.match(/^Bearer\s+(.+)$/i);
  if (m) bearer = String(m[1] || '').trim();
  var headerSecret = '';
  try {
    headerSecret = String(
      (req.headers && (req.headers['x-cron-secret'] || req.headers['X-Cron-Secret'])) || ''
    ).trim();
  } catch (e2) {}
  var bodySecret = body && (body.cron_secret || body.secret) ? String(body.cron_secret || body.secret).trim() : '';
  var querySecret = '';
  try {
    querySecret = String((req.query && (req.query.cron_secret || req.query.secret)) || '').trim();
  } catch (e3) {}
  if (bearer && bearer === expected) return true;
  if (headerSecret && headerSecret === expected) return true;
  if (bodySecret && bodySecret === expected) return true;
  if (querySecret && querySecret === expected) return true;
  return false;
}

async function deleteStory(id, opts) {
  opts = opts || {};
  var native = await nativeStoriesAvailable();
  if (native && String(id).indexOf('ns_') === 0) {
    var nrow = await findNativeStory(id);
    if (!nrow) return { ok: false, status: 404, error: 'not_found' };
    if (nrow.deleted_at) {
      var mediaRetry = await deleteStoryMediaUrls(collectStoryMediaUrls(nrow, true), {
        exclude_native_id: nrow.id
      });
      await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nrow.id), {
        method: 'DELETE',
        prefer: 'return=minimal'
      });
      return { ok: true, already: true, permanent: true, media: mediaRetry };
    }
    // Allow delete even if expired (owner cleanup); still require auth.
    var ownN = ownershipOk(nrow, opts, true);
    if (!ownN.ok) return { ok: false, status: 403, error: 'forbidden' };
    var mediaN = await deleteStoryMediaUrls(collectStoryMediaUrls(nrow, true), {
      exclude_native_id: nrow.id
    });
    var upN = await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nrow.id), {
      method: 'PATCH',
      body: JSON.stringify({
        deleted_at: new Date().toISOString(),
        deleted_by: ownN.role === 'admin' ? 'admin' : cleanUser(opts.username || opts.anon_id || 'owner')
      })
    });
    if (!upN.ok) return { ok: false, status: 500, error: 'delete_failed' };
    // Hard-delete row so it cannot reappear from any cache/list path.
    await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nrow.id), {
      method: 'DELETE',
      prefer: 'return=minimal'
    });
    try {
      await sbRest('/rest/v1/story_views?story_id=eq.' + encodeURIComponent(nrow.id), {
        method: 'DELETE',
        prefer: 'return=minimal'
      });
    } catch (e) {}
    try {
      await sbRest('/rest/v1/story_likes?story_id=eq.' + encodeURIComponent(nrow.id), {
        method: 'DELETE',
        prefer: 'return=minimal'
      });
    } catch (e2) {}
    return { ok: true, free: true, cost: 0, permanent: true, media: mediaN };
  }

  var row = await findPostStory(id);
  if (!row) return { ok: false, status: 404, error: 'not_found' };
  if (postIsDeletedStory(row)) {
    // Finish permanent purge for soft-deleted leftovers (media + row).
    var leftover = await purgeOneExpiredPostStory(row, {});
    return {
      ok: !!leftover.ok || !!leftover.soft_hidden,
      already: true,
      permanent: !!leftover.permanent,
      media: leftover.media,
      retry: !!leftover.retry
    };
  }
  var own = ownershipOk(row, opts, false);
  if (!own.ok) return { ok: false, status: 403, error: 'forbidden' };

  var purged = await purgeOneExpiredPostStory(
    Object.assign({}, row, {
      // Force path through purge helpers even if not yet expired (manual delete).
      expires_at: new Date(Date.now() - 1000).toISOString()
    }),
    {
      deleted_by: own.role === 'admin' ? 'admin' : cleanUser(opts.username || opts.anon_id || 'owner')
    }
  );
  // Ownership already verified; if purge soft-hid but media retry pending, still success for UX.
  if (purged.ok || purged.soft_hidden) {
    return {
      ok: true,
      free: true,
      cost: 0,
      permanent: !!purged.permanent,
      hard_deleted: !!purged.permanent,
      media: purged.media,
      retry: !!purged.retry
    };
  }
  return { ok: false, status: 500, error: purged.error || 'delete_failed' };
}

async function recordViewReceipt(storyId, key) {
  // Notifications act as unique-ish view ledger for posts fallback.
  var to = '__STORY_VIEW__' + String(storyId);
  var existing = await sbRest(
    '/rest/v1/notifications?to_username=eq.' +
      encodeURIComponent(to) +
      '&from_username=eq.' +
      encodeURIComponent(key) +
      '&type=eq.story_view&select=id&limit=1'
  );
  if (existing.ok && Array.isArray(existing.data) && existing.data.length) {
    return { fresh: false };
  }
  await sbRest('/rest/v1/notifications', {
    method: 'POST',
    body: JSON.stringify({
      to_username: to,
      from_username: key.slice(0, 40),
      type: 'story_view',
      post_id: /^\d+$/.test(String(storyId)) ? Number(storyId) : 0,
      message: JSON.stringify({ story_id: String(storyId), viewer: key, at: Date.now() }),
      read: false
    })
  });
  return { fresh: true };
}

async function viewStory(id, opts) {
  opts = opts || {};
  var key = viewerKey(opts);
  if (!key) return { ok: false, status: 400, error: 'viewer_required' };

  if (await nativeStoriesAvailable() && String(id).indexOf('ns_') === 0) {
    var nrow = await findNativeStory(id);
    if (!nrow || nrow.deleted_at) return { ok: false, status: 404, error: 'not_found' };
    if (new Date(nrow.expires_at).getTime() <= Date.now()) {
      return { ok: false, status: 410, error: 'expired' };
    }
    // Skip self-views for registered owners
    if (opts.username && normUser(opts.username) === normUser(nrow.username) && !isAnonName(opts.username)) {
      return { ok: true, views: Number(nrow.views_count || 0) || 0, counted: false };
    }
    // Prefer atomic RPC (dedupe + increment). Fallback to insert+patch.
    var rpc = await sbRest('/rest/v1/rpc/story_record_view', {
      method: 'POST',
      body: JSON.stringify({ p_story_id: nrow.id, p_viewer_key: key })
    });
    if (rpc.ok && Array.isArray(rpc.data) && rpc.data[0]) {
      return {
        ok: true,
        views: Number(rpc.data[0].views || 0) || 0,
        counted: !!rpc.data[0].counted
      };
    }
    if (rpc.ok && rpc.data && typeof rpc.data === 'object' && !Array.isArray(rpc.data)) {
      return {
        ok: true,
        views: Number(rpc.data.views || 0) || 0,
        counted: !!rpc.data.counted
      };
    }
    var kind = classifyViewerKey(key);
    var insV = await sbRest('/rest/v1/story_views', {
      method: 'POST',
      prefer: 'return=minimal,resolution=ignore-duplicates',
      headers: { Prefer: 'return=minimal,resolution=ignore-duplicates' },
      body: JSON.stringify({ story_id: nrow.id, viewer_key: key, viewer_kind: kind })
    });
    var counted = insV.status === 201 || (insV.status === 200 && !insV.data);
    // PostgREST ignore-duplicates often returns 201 only on insert; 200/empty on conflict.
    if (insV.status === 409) counted = false;
    if (counted) {
      var nextN = (Number(nrow.views_count || 0) || 0) + 1;
      await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nrow.id), {
        method: 'PATCH',
        body: JSON.stringify({ views_count: nextN })
      });
      return { ok: true, views: nextN, counted: true };
    }
    return { ok: true, views: Number(nrow.views_count || 0) || 0, counted: false };
  }

  var row = await findPostStory(id);
  if (!row || postIsDeletedStory(row)) return { ok: false, status: 404, error: 'not_found' };
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { ok: false, status: 410, error: 'expired' };
  }
  if (opts.username && normUser(opts.username) === normUser(row.username) && !isAnonName(opts.username)) {
    return { ok: true, views: Number(row.views || 0) || 0, counted: false };
  }
  var receipt = await recordViewReceipt(row.id, key);
  if (!receipt.fresh) {
    return { ok: true, views: Number(row.views || 0) || 0, counted: false };
  }
  var next = (Number(row.views || 0) || 0) + 1;
  await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(row.id), {
    method: 'PATCH',
    body: JSON.stringify({ views: next })
  });
  return { ok: true, views: next, counted: true };
}

async function getStoryStats(id, opts) {
  opts = opts || {};
  var native = await nativeStoriesAvailable();
  if (native && String(id).indexOf('ns_') === 0) {
    var nrow = await findNativeStory(id);
    if (!nrow) return { ok: false, status: 404, error: 'not_found' };
    var ownN = ownershipOk(nrow, opts, true);
    if (!ownN.ok) return { ok: false, status: 403, error: 'forbidden' };
    var vr = await sbRest(
      '/rest/v1/story_views?story_id=eq.' +
        encodeURIComponent(nrow.id) +
        '&select=viewer_key,viewer_kind,viewed_at&order=viewed_at.desc&limit=500'
    );
    var rows = vr.ok && Array.isArray(vr.data) ? vr.data : [];
    var registered = [];
    var anonymous = 0;
    rows.forEach(function (r) {
      var kind = r.viewer_kind || classifyViewerKey(r.viewer_key);
      if (kind === 'registered' && String(r.viewer_key || '').indexOf('u:') === 0) {
        registered.push({
          username: String(r.viewer_key).slice(2),
          viewed_at: r.viewed_at || null,
          kind: 'registered'
        });
      } else {
        anonymous++;
      }
    });
    var total = Number(nrow.views_count || 0) || registered.length + anonymous;
    // Prefer ledger sum when present (source of truth).
    if (rows.length) total = registered.length + anonymous;
    var likersN = [];
    var lrN = await sbRest(
      '/rest/v1/story_likes?story_id=eq.' +
        encodeURIComponent(nrow.id) +
        '&select=liker_key,liked_at&order=liked_at.desc&limit=500'
    );
    if (lrN.ok && Array.isArray(lrN.data)) {
      lrN.data.forEach(function (x) {
        var k = String(x.liker_key || '');
        var kind = classifyViewerKey(k);
        if (kind === 'registered' && k.indexOf('u:') === 0) {
          likersN.push({ username: k.slice(2), liked_at: x.liked_at || null, kind: 'registered' });
        } else {
          likersN.push({
            username: null,
            liked_at: x.liked_at || null,
            kind: kind === 'anonymous' ? 'anonymous' : 'session',
            label: kind === 'anonymous' ? 'Anonymous visitor' : 'Guest'
          });
        }
      });
    }
    return {
      ok: true,
      views: total,
      registered_count: registered.length,
      anonymous_count: anonymous,
      registered: registered.slice(0, 200),
      anonymous_label: 'Anonymous visitors',
      likes: Number(nrow.likes_count || 0) || 0,
      likers: likersN.slice(0, 200),
      expires_at: nrow.expires_at
    };
  }

  var row = await findPostStory(id);
  if (!row) return { ok: false, status: 404, error: 'not_found' };
  var own = ownershipOk(row, opts, false);
  if (!own.ok) return { ok: false, status: 403, error: 'forbidden' };
  var to = '__STORY_VIEW__' + String(row.id);
  var receipts = await sbRest(
    '/rest/v1/notifications?to_username=eq.' +
      encodeURIComponent(to) +
      '&type=eq.story_view&select=from_username,message,created_at&order=created_at.desc&limit=500'
  );
  var list = receipts.ok && Array.isArray(receipts.data) ? receipts.data : [];
  var reg = [];
  var anonN = 0;
  var seenKeys = {};
  list.forEach(function (n) {
    var key = String(n.from_username || '');
    var msg = parseMeta(n.message);
    if (msg && msg.viewer) key = String(msg.viewer);
    if (!key || seenKeys[key]) return;
    seenKeys[key] = 1;
    var kind = classifyViewerKey(key);
    if (kind === 'registered' && key.indexOf('u:') === 0) {
      reg.push({
        username: key.slice(2),
        viewed_at: n.created_at || null,
        kind: 'registered'
      });
    } else {
      anonN++;
    }
  });
  var totalP = reg.length + anonN;
  if (!totalP) totalP = Number(row.views || 0) || 0;
  var likedBy = Array.isArray(row.liked_by) ? row.liked_by : [];
  if (typeof row.liked_by === 'string') {
    try {
      likedBy = JSON.parse(row.liked_by) || [];
    } catch (e) {
      likedBy = [];
    }
  }
  var likers = [];
  likedBy.forEach(function (k) {
    k = String(k || '');
    var kind = classifyViewerKey(k);
    if (kind === 'registered' && k.indexOf('u:') === 0) {
      likers.push({ username: k.slice(2), kind: 'registered' });
    } else {
      likers.push({
        username: null,
        kind: kind === 'anonymous' ? 'anonymous' : 'session',
        label: kind === 'anonymous' ? 'Anonymous visitor' : 'Guest'
      });
    }
  });
  return {
    ok: true,
    views: totalP,
    registered_count: reg.length,
    anonymous_count: anonN,
    registered: reg.slice(0, 200),
    anonymous_label: 'Anonymous visitors',
    likes: Number(row.likes_count || likedBy.length || 0) || 0,
    likers: likers.slice(0, 200),
    expires_at: row.expires_at
  };
}

async function toggleLike(id, opts) {
  opts = opts || {};
  var key = viewerKey(opts);
  if (!key) return { ok: false, status: 400, error: 'viewer_required' };
  var want = opts.like;
  if (want == null) want = true;

  if (await nativeStoriesAvailable() && String(id).indexOf('ns_') === 0) {
    var nrow = await findNativeStory(id);
    if (!nrow || nrow.deleted_at) return { ok: false, status: 404, error: 'not_found' };
    if (new Date(nrow.expires_at).getTime() <= Date.now()) {
      return { ok: false, status: 410, error: 'expired' };
    }
    var existing = await sbRest(
      '/rest/v1/story_likes?story_id=eq.' +
        encodeURIComponent(nrow.id) +
        '&liker_key=eq.' +
        encodeURIComponent(key) +
        '&select=story_id'
    );
    var has = existing.ok && Array.isArray(existing.data) && existing.data.length > 0;
    if (want && !has) {
      await sbRest('/rest/v1/story_likes', {
        method: 'POST',
        body: JSON.stringify({ story_id: nrow.id, liker_key: key })
      });
      var nc = (Number(nrow.likes_count || 0) || 0) + 1;
      await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nrow.id), {
        method: 'PATCH',
        body: JSON.stringify({ likes_count: nc })
      });
      return { ok: true, liked: true, likes: nc };
    }
    if (!want && has) {
      await sbRest(
        '/rest/v1/story_likes?story_id=eq.' +
          encodeURIComponent(nrow.id) +
          '&liker_key=eq.' +
          encodeURIComponent(key),
        { method: 'DELETE', prefer: 'return=minimal' }
      );
      var nc2 = Math.max(0, (Number(nrow.likes_count || 0) || 0) - 1);
      await sbRest('/rest/v1/stories?id=eq.' + encodeURIComponent(nrow.id), {
        method: 'PATCH',
        body: JSON.stringify({ likes_count: nc2 })
      });
      return { ok: true, liked: false, likes: nc2 };
    }
    return { ok: true, liked: has, likes: Number(nrow.likes_count || 0) || 0 };
  }

  var row = await findPostStory(id);
  if (!row || postIsDeletedStory(row)) return { ok: false, status: 404, error: 'not_found' };
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return { ok: false, status: 410, error: 'expired' };
  }
  var likedBy = Array.isArray(row.liked_by) ? row.liked_by.slice() : [];
  if (typeof row.liked_by === 'string') {
    try {
      likedBy = JSON.parse(row.liked_by) || [];
    } catch (e) {
      likedBy = [];
    }
  }
  var low = String(key).toLowerCase();
  var hasP = likedBy.some(function (k) {
    return String(k).toLowerCase() === low;
  });
  if (want && !hasP) {
    likedBy.push(key);
  } else if (!want && hasP) {
    likedBy = likedBy.filter(function (k) {
      return String(k).toLowerCase() !== low;
    });
  }
  // Dedupe
  var seen = {};
  likedBy = likedBy.filter(function (k) {
    var x = String(k).toLowerCase();
    if (seen[x]) return false;
    seen[x] = 1;
    return true;
  });
  var likes = likedBy.length;
  await sbRest('/rest/v1/posts?id=eq.' + encodeURIComponent(row.id), {
    method: 'PATCH',
    body: JSON.stringify({ liked_by: likedBy, likes_count: likes })
  });
  return {
    ok: true,
    liked: likedBy.some(function (k) {
      return String(k).toLowerCase() === low;
    }),
    likes: likes
  };
}

async function fetchLegacyCfStories() {
  try {
    var r = await fetch(CF_API + '/notifs?to=__STORIES__', { cache: 'no-store' });
    var j = await r.json().catch(function () {
      return {};
    });
    return Array.isArray(j.notifs) ? j.notifs : [];
  } catch (e) {
    return [];
  }
}

async function fetchLegacyMeta() {
  try {
    var r = await fetch(CF_API + '/notifs?to=__STORY_META__', { cache: 'no-store' });
    var j = await r.json().catch(function () {
      return {};
    });
    var map = {};
    (j.notifs || []).forEach(function (n) {
      var d = {};
      try {
        d = JSON.parse(n.message || '{}');
      } catch (e) {}
      var id = String(d.id || n.post_id || '');
      if (!id) return;
      if (!map[id] || Number(n.created_at || 0) >= Number(map[id]._at || 0)) {
        map[id] = {
          views: Array.isArray(d.views) ? d.views : [],
          likes: d.likes && typeof d.likes === 'object' ? d.likes : {},
          _at: Number(n.created_at || 0) || 0
        };
      }
    });
    return map;
  } catch (e) {
    return {};
  }
}

async function migrateLegacyStories() {
  var notifs = await fetchLegacyCfStories();
  var metaMap = await fetchLegacyMeta();
  var deleted = {};
  var stories = [];
  notifs.forEach(function (n) {
    if (n.type === 'story_delete') {
      deleted[String(n.post_id || '')] = 1;
      try {
        var dm = JSON.parse(n.message || '{}');
        if (dm.id) deleted[String(dm.id)] = 1;
      } catch (e) {}
      return;
    }
    if (n.type !== 'story') return;
    var m = {};
    try {
      m = JSON.parse(n.message || '{}');
    } catch (e) {
      return;
    }
    if (!m || !m.url || !m.id) return;
    if (m.deleted || deleted[String(m.id)]) return;
    stories.push(m);
  });

  var existing = await listPostStories({});
  // Also check soft-deleted / expired for legacy_id to avoid dupes
  var allTagged = await sbRest(
    '/rest/v1/posts?select=id,description,tags&order=created_at.desc&limit=500'
  );
  var legacySeen = {};
  existing.forEach(function (s) {
    if (s.legacy_id) legacySeen[String(s.legacy_id)] = 1;
  });
  if (allTagged.ok && Array.isArray(allTagged.data)) {
    allTagged.data.forEach(function (row) {
      if (!postIsStory(row)) return;
      var meta = parseMeta(row.description);
      if (meta.legacy_id) legacySeen[String(meta.legacy_id)] = 1;
    });
  }

  var migrated = [];
  var skipped = [];
  for (var i = 0; i < stories.length; i++) {
    var s = stories[i];
    var lid = String(s.id);
    if (legacySeen[lid]) {
      skipped.push(lid);
      continue;
    }
    var at = Number(s.at || 0) || Date.now();
    var exp = at + STORY_MS;
    // Migrate even if expired — keep stats, but only active ones appear in list.
    var meta = metaMap[lid] || { views: [], likes: {} };
    var views = Array.isArray(meta.views) ? meta.views.length : 0;
    var likesObj = meta.likes || {};
    var likedBy = Object.keys(likesObj).map(function (k) {
      return 'u:' + normUser(k);
    });
    var pub = await publishStory({
      username: s.user,
      media_url: s.url,
      legacy_id: lid,
      created_at: new Date(at).toISOString(),
      expires_at: new Date(exp).toISOString(),
      views: views,
      likes: likedBy.length,
      liked_by: likedBy,
      source: 'legacy_cf',
      owner_token: 'legacy-migrated-' + lid
    });
    if (pub.ok) {
      legacySeen[lid] = 1;
      migrated.push({ legacy_id: lid, id: pub.story.id, user: s.user, active: exp > Date.now() });
    } else {
      skipped.push(lid + ':' + (pub.error || 'fail'));
    }
  }
  return { ok: true, migrated: migrated, skipped: skipped, total_legacy: stories.length };
}

async function activeUsernames() {
  var list = await listStories({});
  var set = {};
  list.forEach(function (s) {
    set[normUser(s.user)] = cleanUser(s.user);
  });
  return Object.keys(set).map(function (k) {
    return set[k];
  });
}

async function handleStoriesRequest(req, res, body, query, helpers) {
  helpers = helpers || {};
  var json = helpers.json;
  var verifyAdminToken = helpers.verifyAdminToken;
  var bearerToken = helpers.bearerToken;

  var action = String((body && body.action) || (query && query.action) || '')
    .toLowerCase()
    .replace(/^story_/, 'stories_')
    .replace(/^stories_/, 'stories_');
  // Normalize short names
  var map = {
    stories_list: 'list',
    stories_active: 'list',
    list: 'list',
    stories_publish: 'publish',
    publish: 'publish',
    stories_view: 'view',
    view: 'view',
    stories_like: 'like',
    like: 'like',
    stories_unlike: 'unlike',
    unlike: 'unlike',
    stories_delete: 'delete',
    delete: 'delete',
    stories_migrate: 'migrate',
    migrate: 'migrate',
    stories_users: 'users',
    users: 'users',
    stories_admin_list: 'admin_list',
    admin_list: 'admin_list',
    stories_stats: 'stats',
    story_stats: 'stats',
    stats: 'stats',
    stories_report: 'report',
    report: 'report',
    stories_purge_expired: 'purge_expired',
    stories_purge: 'purge_expired',
    purge_expired: 'purge_expired',
    purge: 'purge_expired'
  };
  // Also accept action like "story_list"
  var rawAction = String((body && body.action) || (query && query.action) || '').toLowerCase();
  if (rawAction.indexOf('story') === 0) {
    action = rawAction.replace(/^stories?_/, '');
  } else {
    action = map[rawAction] || map[action] || action;
  }
  if (map[action]) action = map[action];

  var isAdmin = false;
  try {
    var tok = bearerToken ? bearerToken(req) : '';
    if (!tok && body && body.admin_token) tok = String(body.admin_token);
    if (tok && verifyAdminToken) isAdmin = await verifyAdminToken(tok);
  } catch (e) {
    isAdmin = false;
  }

  var opts = {
    username: (body && (body.username || body.user)) || (query && (query.username || query.user)) || '',
    anon_id:
      (body && (body.anon_id || body.anonymous_user_id)) ||
      (query && (query.anon_id || query.anonymous_user_id)) ||
      '',
    owner_token: (body && body.owner_token) || (query && query.owner_token) || '',
    session_key: (body && (body.session_key || body.viewer_key)) || (query && query.session_key) || '',
    is_admin: isAdmin
  };

  if (action === 'purge_expired') {
    var cronOk = cronSecretOk(req, body || {});
    if (!isAdmin && !cronOk) {
      return json(res, 401, { ok: false, error: 'cron_or_admin_required' });
    }
    var purgeLimit =
      Number((body && body.limit) || (query && query.limit) || 50) || 50;
    var dryRun = !!(
      (body && (body.dry_run || body.dryRun)) ||
      (query && (query.dry_run === '1' || query.dry_run === 'true' || query.dryRun))
    );
    var purged = await purgeExpiredStories({ limit: purgeLimit, dry_run: dryRun });
    return json(res, 200, purged);
  }

  if (req.method === 'GET' || action === 'list' || action === 'users' || action === 'admin_list') {
    if (action === 'users') {
      var users = await activeUsernames();
      return json(res, 200, { ok: true, users: users });
    }
    if (action === 'migrate') {
      var mig = await migrateLegacyStories();
      return json(res, 200, mig);
    }
    if (action === 'stats') {
      var sidGet = (query && (query.id || query.story_id)) || (body && (body.id || body.story_id));
      var stGet = await getStoryStats(sidGet, opts);
      if (!stGet.ok) return json(res, stGet.status || 400, { ok: false, error: stGet.error });
      return json(res, 200, stGet);
    }
    // Auto-migrate once per cold start lightly: only if LoserFagg missing and legacy exists
    try {
      await ensureLoserFaggMigrated();
    } catch (e) {}
    // for_user filters the public feed to one publisher. Never treat viewer
    // identity (username/user) as a list filter — that hid everyone's stories.
    var filterUser =
      (query && query.for_user) || (body && body.for_user) || '';
    var list = await listStories(
      Object.assign({}, opts, filterUser ? { filter_username: filterUser } : {})
    );
    // Viewer-specific: liked / is_owner / can_delete vary by username, anon_id, session.
    // Never CDN-cache this list — a shared cache would leak one visitor's flags to another.
    return json(
      res,
      200,
      {
        ok: true,
        stories: list,
        server_now: Date.now(),
        ttl_ms: STORY_MS,
        native: await nativeStoriesAvailable()
      },
      {
        'Cache-Control': 'private, no-store, max-age=0',
        'CDN-Cache-Control': 'no-store',
        'Cloudflare-CDN-Cache-Control': 'no-store'
      }
    );
  }

  if (action === 'stats') {
    var sid = body.id || body.story_id || (query && query.id);
    var st = await getStoryStats(sid, opts);
    if (!st.ok) return json(res, st.status || 400, { ok: false, error: st.error });
    return json(res, 200, st);
  }

  if (action === 'publish') {
    var pub = await publishStory({
      username: opts.username,
      anon_id: opts.anon_id,
      media_url: body.media_url || body.url,
      thumb_url: body.thumb_url || body.thumb,
      avatar_url: body.avatar_url,
      overlay: body.overlay || body.text_overlay,
      owner_token: opts.owner_token || undefined
    });
    if (!pub.ok) return json(res, pub.status || 400, { ok: false, error: pub.error });
    return json(res, 200, { ok: true, story: pub.story, owner_token: pub.owner_token, free: true, cost: 0 });
  }

  if (action === 'view') {
    var vid = body.id || body.story_id || query.id;
    var vr = await viewStory(vid, opts);
    if (!vr.ok) return json(res, vr.status || 400, { ok: false, error: vr.error });
    // Only return view totals to the requester; owners refresh via stats.
    // counted boolean is always safe. views number is the real backend total.
    return json(res, 200, vr);
  }

  if (action === 'like' || action === 'unlike') {
    var lid = body.id || body.story_id || query.id;
    var lr = await toggleLike(lid, Object.assign({}, opts, { like: action === 'like' }));
    if (!lr.ok) return json(res, lr.status || 400, { ok: false, error: lr.error });
    return json(res, 200, lr);
  }

  if (action === 'delete') {
    var did = body.id || body.story_id || query.id;
    var dr = await deleteStory(did, opts);
    if (!dr.ok) return json(res, dr.status || 400, { ok: false, error: dr.error });
    return json(res, 200, Object.assign({ ok: true, free: true, cost: 0 }, dr));
  }

  if (action === 'report') {
    var rid = body.id || body.story_id || (query && query.id);
    var reason = String((body && (body.reason || body.message)) || 'story_report')
      .trim()
      .slice(0, 500);
    var storyRow = null;
    try {
      if (String(rid || '').indexOf('ns_') === 0) storyRow = await findNativeStory(rid);
      else storyRow = await findPostStory(rid);
    } catch (e) {
      storyRow = null;
    }
    if (!storyRow) return json(res, 404, { ok: false, error: 'not_found' });
    var reporter = cleanUser(opts.username) || ('anon:' + (sanitizeAnonId(opts.anon_id) || 'guest'));
    var targetUser =
      cleanUser(storyRow.username) ||
      cleanUser((storyRow.meta && storyRow.meta.username) || '') ||
      'unknown';
    var postId = /^\d+$/.test(String(rid))
      ? Number(rid)
      : Number(storyRow.id) || 0;
    var rep = await sbRest('/rest/v1/reports', {
      method: 'POST',
      body: JSON.stringify({
        from_user: reporter.slice(0, 40),
        to_user: targetUser.slice(0, 40),
        post_id: postId || 0,
        reason: ('story: ' + reason).slice(0, 500),
        type: 'story_report',
        status: 'open'
      })
    });
    if (!rep.ok) {
      // Durable fallback shape used elsewhere when type column differs.
      rep = await sbRest('/rest/v1/reports', {
        method: 'POST',
        body: JSON.stringify({
          from_user: reporter.slice(0, 40),
          to_user: targetUser.slice(0, 40),
          post_id: postId || 0,
          reason: ('[story_report] ' + reason).slice(0, 500)
        })
      });
    }
    if (!rep.ok) return json(res, 500, { ok: false, error: 'report_failed' });
    return json(res, 200, { ok: true, reported: true });
  }

  if (action === 'migrate') {
    var m2 = await migrateLegacyStories();
    return json(res, 200, m2);
  }

  return json(res, 400, { ok: false, error: 'unknown_story_action', action: rawAction });
}

var _loserMigrated = false;
async function ensureLoserFaggMigrated() {
  if (_loserMigrated) return;
  _loserMigrated = true;
  var active = await listPostStories({});
  var has = active.some(function (s) {
    return normUser(s.user) === 'loserfagg' || s.legacy_id === 'st_mwzixonpihq';
  });
  if (has) return;
  // Check any legacy row including expired
  var allTagged = await sbRest(
    '/rest/v1/posts?select=id,description,tags,username&order=created_at.desc&limit=300'
  );
  if (allTagged.ok && Array.isArray(allTagged.data)) {
    for (var i = 0; i < allTagged.data.length; i++) {
      var row = allTagged.data[i];
      if (!postIsStory(row)) continue;
      var meta = parseMeta(row.description);
      if (meta.legacy_id === 'st_mwzixonpihq' || normUser(row.username) === 'loserfagg') {
        return;
      }
    }
  }
  await migrateLegacyStories();
}

module.exports = {
  STORY_TAG,
  STORY_DELETED_TAG,
  STORY_MS,
  handleStoriesRequest,
  listStories,
  publishStory,
  deleteStory,
  viewStory,
  getStoryStats,
  toggleLike,
  migrateLegacyStories,
  ensureLoserFaggMigrated,
  purgeExpiredStories,
  purgeOneExpiredPostStory,
  collectStoryMediaUrls,
  mediaKeyFromUrl,
  isStoryPost: postIsStory,
  storyIsExpired,
  viewerKey,
  sha256Hex,
  mintOwnerToken,
  normUser,
  classifyViewerKey,
  sanitizeOverlay,
  cronSecretOk
};
