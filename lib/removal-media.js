/**
 * Media key inventory helpers for free-removal permanent deletion.
 * Shared by /api/removal-request (and tests). Never deletes — inventory only.
 */
'use strict';

function extractMediaKeys(value, into) {
  const set = into instanceof Set ? into : new Set();
  function addUrl(u) {
    if (!u || typeof u !== 'string') return;
    let m = u.match(/\/media\/([^?\s"'\\]+)/i);
    if (m && m[1]) {
      try {
        set.add(decodeURIComponent(m[1]));
      } catch (_) {
        set.add(m[1]);
      }
    }
    m = u.match(/r2\.dev\/([^?\s"'\\]+)/i);
    if (m && m[1]) {
      try {
        set.add(decodeURIComponent(m[1]));
      } catch (_) {
        set.add(m[1]);
      }
    }
  }
  function walk(v) {
    if (v == null) return;
    if (typeof v === 'string') {
      const s = v.trim();
      if ((s.startsWith('[') || s.startsWith('{')) && s.length > 2) {
        try {
          walk(JSON.parse(s));
          return;
        } catch (_) {}
      }
      if (s.indexOf('vthumb:') === 0) {
        addUrl(s.slice(7));
        return;
      }
      if (s.indexOf('optv:') === 0) {
        addUrl(s.slice(5));
        return;
      }
      if (s.indexOf('album:') === 0) {
        try {
          const raw = Buffer.from(s.slice(6), 'base64').toString('utf8');
          walk(JSON.parse(raw));
        } catch (_) {
          try {
            walk(Buffer.from(s.slice(6), 'base64').toString('utf8'));
          } catch (_2) {}
        }
        return;
      }
      addUrl(s);
      return;
    }
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (typeof v === 'object') Object.keys(v).forEach((k) => walk(v[k]));
  }
  walk(value);
  return set;
}

function inventoryPostMedia(post) {
  const keys = new Set();
  if (!post) return [];
  extractMediaKeys(post.image_url, keys);
  extractMediaKeys(post.media_url, keys);
  extractMediaKeys(post.video_url, keys);
  extractMediaKeys(post.thumb_url, keys);
  extractMediaKeys(post.poster, keys);
  extractMediaKeys(post.tags, keys);
  return Array.from(keys).filter(Boolean).sort();
}

function sanitizeObjectKey(key) {
  key = String(key || '')
    .replace(/^\/+/, '')
    .trim();
  try {
    key = decodeURIComponent(key);
  } catch (_) {}
  if (!key || key.includes('..') || /^https?:/i.test(key) || key.includes('\\') || key.length > 500) {
    return '';
  }
  return key;
}

function parsePostIdFromUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d+$/.test(s)) return s;
  if (/^[A-Za-z0-9_-]{8,80}$/.test(s) && !/\s/.test(s) && s.indexOf('http') !== 0) return s;
  try {
    const u = new URL(s, 'https://www.ruinexpose.com');
    const q = u.searchParams.get('p') || u.searchParams.get('post') || u.searchParams.get('id');
    if (q && /^[A-Za-z0-9_-]{1,80}$/.test(String(q).trim())) return String(q).trim();
    let m = u.pathname.match(/^\/(?:post|p)\/([^\/?#]+)/i);
    if (m && m[1]) {
      try {
        return decodeURIComponent(m[1]).trim();
      } catch (_) {
        return String(m[1]).trim();
      }
    }
    if (/^\/\d+$/.test(u.pathname)) return u.pathname.slice(1);
  } catch (_) {}
  const m2 = s.match(/(?:ruinexpose\.com|localhost(?::\d+)?)\/(?:post|p)\/([A-Za-z0-9_-]+)/i);
  if (m2) return m2[1];
  const m3 = s.match(/[?&#]p=([A-Za-z0-9_-]+)/i);
  if (m3) return m3[1];
  return '';
}

const REASON_PRIORITY = {
  blackmail_extortion: 100,
  harassment_threats: 90,
  intimate_without_permission: 80,
  posted_without_consent: 70,
  other_privacy: 10
};

const REASON_LABELS = {
  posted_without_consent: 'Published without my consent',
  intimate_without_permission: 'Non-consensual intimate content',
  blackmail_extortion: 'Blackmail or extortion',
  harassment_threats: 'Harassment or intimidation',
  other_privacy: 'Other'
};

const STATUS_LABELS = {
  pending: 'Pending',
  under_review: 'Under review',
  approved: 'Under review',
  cleanup_pending: 'Under review',
  completed: 'Resolved',
  resolved: 'Resolved',
  rejected: 'Rejected'
};

module.exports = {
  extractMediaKeys,
  inventoryPostMedia,
  sanitizeObjectKey,
  parsePostIdFromUrl,
  REASON_PRIORITY,
  REASON_LABELS,
  STATUS_LABELS
};
