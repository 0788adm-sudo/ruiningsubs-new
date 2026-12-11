#!/usr/bin/env node
/**
 * Administrator permanent purge for anonymous session Sub13930
 * (anon_amwywhci18svjhn8br8 / anon_id:amwywhci18svjhn8br8).
 *
 * Reason: repeated non-consensual upload / blackmail reports (Dec 2026).
 *
 * Scope (STRICT):
 *  - posts owned by username anon_amwywhci18svjhn8br8
 *    OR tagged anon_id:amwywhci18svjhn8br8 / uid:anon_amwywhci18svjhn8br8
 *    (must still be anonymous — never delete a registered username)
 *  - comments / saves / notifications tied to that username
 *  - media referenced by those posts (requires live Worker DELETE /media + admin
 *    token — see workers/media-delete.js; until deployed, DELETE returns 404 and
 *    R2 objects may still be reachable by direct URL)
 *  - tombstone profiles.banned + status=deleted for the anon username
 *
 * Usage:
 *   node scripts/purge-anon-amwywhci18svjhn8br8.js --dry-run
 *   node scripts/purge-anon-amwywhci18svjhn8br8.js --execute
 *   CF_ADMIN_TOKEN=… node scripts/purge-anon-amwywhci18svjhn8br8.js --execute
 */
'use strict';

const SB_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  'https://snlpdolzhzcbbdyxqlnb.supabase.co';
const SB_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';
const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SITE = process.env.SITE_URL || 'https://www.ruinexpose.com';
const CF_ADMIN_TOKEN =
  process.env.CF_ADMIN_TOKEN || process.env.ADMIN_TOKEN || process.env.CF_ADMIN || '';

const ANON_ID = 'amwywhci18svjhn8br8';
const TARGET_USERNAME = 'anon_' + ANON_ID;
const TARGET_USERNAMES = [TARGET_USERNAME];
const TARGET_USERNAMES_LOWER = TARGET_USERNAMES.map((u) => u.toLowerCase());
const ANON_TAG = 'anon_id:' + ANON_ID;
const UID_TAG = 'uid:' + TARGET_USERNAME;

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run') || !args.includes('--execute');

function isTargetUsername(name) {
  return TARGET_USERNAMES_LOWER.indexOf(String(name || '').replace(/^@/, '').trim().toLowerCase()) >= 0;
}

function isAnonymousUsername(name) {
  const n = String(name || '').replace(/^@/, '').trim().toLowerCase();
  return !n || n === 'guest' || n === 'anon' || n.indexOf('anon_') === 0 || n.indexOf('anon:') === 0;
}

function tagsMatchTarget(tags) {
  if (!Array.isArray(tags)) return false;
  for (let i = 0; i < tags.length; i++) {
    const t = String(tags[i] || '');
    if (t === ANON_TAG || t === UID_TAG) return true;
  }
  return false;
}

function isTargetPost(row) {
  if (!row) return false;
  if (isTargetUsername(row.username)) return true;
  // Same anon session under a legacy/mismatched anon display name — never a registered account.
  return isAnonymousUsername(row.username) && tagsMatchTarget(row.tags);
}

async function sb(path, opts) {
  opts = opts || {};
  const headers = Object.assign(
    {
      apikey: SB_KEY,
      Authorization: 'Bearer ' + SB_KEY,
      Accept: 'application/json',
      Prefer: opts.prefer || 'return=representation'
    },
    opts.headers || {}
  );
  const r = await fetch(SB_URL + path, {
    method: opts.method || 'GET',
    headers: headers,
    body: opts.body,
    cache: 'no-store'
  });
  const text = await r.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = text;
  }
  return { ok: r.ok, status: r.status, data: data, cr: r.headers.get('content-range') || '' };
}

function orEq(col, values) {
  return values.map((v) => col + '.eq.' + encodeURIComponent(v)).join(',');
}

function extractMediaKeys(value, into) {
  const set = into || new Set();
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
  if (Array.isArray(value)) {
    value.forEach((t) => {
      const s = String(t || '');
      if (s.indexOf('album:') === 0) {
        try {
          const raw = s.slice(6);
          const pad = '='.repeat((4 - (raw.length % 4)) % 4);
          walk(Buffer.from(raw + pad, 'base64').toString('utf8'));
        } catch (_) {}
      }
    });
  }
  return set;
}

async function countPosts() {
  const r = await sb('/rest/v1/posts?select=id', {
    prefer: 'count=exact',
    headers: { 'Range-Unit': 'items', Range: '0-0' }
  });
  const m = String(r.cr || '').match(/\/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

async function inventoryPosts() {
  const byUser = await sb(
    '/rest/v1/posts?select=id,username,title,image_url,tags,created_at&username=eq.' +
      encodeURIComponent(TARGET_USERNAME) +
      '&order=id.asc'
  );
  if (!byUser.ok) throw new Error('posts_by_user_failed ' + byUser.status + ' ' + JSON.stringify(byUser.data));

  const byTagAnon = await sb(
    '/rest/v1/posts?select=id,username,title,image_url,tags,created_at&tags=cs.%7B%22' +
      encodeURIComponent(ANON_TAG) +
      '%22%7D&order=id.asc'
  );
  const byTagUid = await sb(
    '/rest/v1/posts?select=id,username,title,image_url,tags,created_at&tags=cs.%7B%22' +
      encodeURIComponent(UID_TAG) +
      '%22%7D&order=id.asc'
  );

  const map = new Map();
  function addAll(res, label) {
    if (!res.ok) {
      console.warn('warn:', label, res.status, JSON.stringify(res.data).slice(0, 200));
      return;
    }
    (res.data || []).forEach((p) => {
      if (!isTargetPost(p)) {
        throw new Error(
          'safety_abort: refusing non-target post ' + p.id + ':' + p.username + ' from ' + label
        );
      }
      map.set(String(p.id), p);
    });
  }
  addAll(byUser, 'username');
  addAll(byTagAnon, 'anon_id_tag');
  addAll(byTagUid, 'uid_tag');
  return Array.from(map.values()).sort((a, b) => Number(a.id) - Number(b.id));
}

async function main() {
  console.log('=== Permanent purge anon_' + ANON_ID + ' (Sub13930) ===');
  console.log('Mode:', DRY ? 'DRY-RUN (pass --execute to apply)' : 'EXECUTE');
  console.log('Targets:', TARGET_USERNAMES.join(', '), '+ tags', ANON_TAG, UID_TAG);

  const beforeTotal = await countPosts();
  console.log('Posts in DB (before):', beforeTotal);

  const posts = await inventoryPosts();
  console.log('Target posts:', posts.length, posts.map((p) => p.id).join(', '));

  const media = new Set();
  posts.forEach((p) => {
    extractMediaKeys(p.image_url, media);
    extractMediaKeys(p.tags, media);
  });
  console.log('Media keys to delete:', media.size);

  const commentsRes = await sb(
    '/rest/v1/comments?select=id,username,post_id&or=(' + orEq('username', TARGET_USERNAMES) + ')'
  );
  const comments = commentsRes.ok ? commentsRes.data || [] : [];
  console.log('Comments by target:', comments.length);

  const savesRes = await sb(
    '/rest/v1/user_saves?select=*&or=(' + orEq('username', TARGET_USERNAMES) + ')'
  );
  const saves = savesRes.ok ? savesRes.data || [] : [];
  console.log('User saves by target:', saves.length);

  const postIds = posts.map((p) => p.id);
  let savesByPost = [];
  if (postIds.length) {
    const sp = await sb('/rest/v1/user_saves?select=*&post_id=in.(' + postIds.join(',') + ')');
    savesByPost = sp.ok ? sp.data || [] : [];
  }
  console.log('Saves referencing target posts:', savesByPost.length);

  const notifsRes = await sb(
    '/rest/v1/notifications?select=id&or=(' +
      orEq('from_username', TARGET_USERNAMES) +
      ',' +
      orEq('to_username', TARGET_USERNAMES) +
      ')&limit=2000'
  );
  const notifs = notifsRes.ok ? notifsRes.data || [] : [];
  console.log('Notifications:', notifs.length);

  const profilesRes = await sb(
    '/rest/v1/profiles?select=username,status,banned,avatar_url,xp&username=eq.' +
      encodeURIComponent(TARGET_USERNAME)
  );
  const profiles = profilesRes.ok ? profilesRes.data || [] : [];
  console.log('Existing profiles:', profiles.map((p) => p.username + '(' + (p.status || '') + ')').join(', ') || '(none)');

  if (DRY) {
    console.log('\nDRY-RUN complete — no changes written.');
    console.log('Re-run with --execute to permanently delete + ban tombstone.');
    return { dry: true, posts: posts.length, media: media.size, notifs: notifs.length };
  }

  const summary = {
    postsDeleted: [],
    postsFailed: [],
    mediaDeleted: [],
    mediaFailed: [],
    mediaMissing: [],
    profilesTombstoned: [],
    commentsDeleted: 0,
    savesDeleted: 0,
    notifsDeleted: 0,
    notifsScrubbed: 0,
    cfPostDeletes: 0
  };

  // 1) Delete posts with ownership re-check
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    const live = await sb(
      '/rest/v1/posts?select=id,username,tags&id=eq.' + encodeURIComponent(String(p.id)) + '&limit=1'
    );
    const row = live.ok && Array.isArray(live.data) && live.data[0];
    if (!row) {
      summary.postsDeleted.push(p.id);
      continue;
    }
    if (!isTargetPost(row)) {
      summary.postsFailed.push({ id: p.id, error: 'ownership_changed:' + row.username });
      continue;
    }
    const del = await sb('/rest/v1/posts?id=eq.' + encodeURIComponent(String(p.id)), {
      method: 'DELETE',
      prefer: 'return=representation'
    });
    if (del.ok && Array.isArray(del.data) && del.data.length) {
      summary.postsDeleted.push(p.id);
    } else if (del.ok) {
      const check = await sb(
        '/rest/v1/posts?select=id&id=eq.' + encodeURIComponent(String(p.id)) + '&limit=1'
      );
      if (check.ok && (!check.data || !check.data.length)) summary.postsDeleted.push(p.id);
      else summary.postsFailed.push({ id: p.id, error: 'delete_noop', detail: del.data });
    } else {
      summary.postsFailed.push({ id: p.id, error: 'http_' + del.status, detail: del.data });
    }
    try {
      const cfr = await fetch(CF_API + '/posts/' + encodeURIComponent(String(p.id)), {
        method: 'DELETE',
        headers: { Origin: SITE },
        cache: 'no-store'
      });
      if (cfr.ok || cfr.status === 404) summary.cfPostDeletes++;
    } catch (_) {}
  }

  // 2) Media via Worker DELETE (needs deployed media-delete.js + admin bearer)
  const keys = Array.from(media).sort();
  if (!CF_ADMIN_TOKEN) {
    console.warn('No CF_ADMIN_TOKEN — media DELETE will likely 404 until Worker patch is live.');
  }
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    try {
      const headers = { Origin: SITE };
      if (CF_ADMIN_TOKEN) headers.Authorization = 'Bearer ' + CF_ADMIN_TOKEN;
      const r = await fetch(CF_API + '/media/' + key.split('/').map(encodeURIComponent).join('/'), {
        method: 'DELETE',
        headers: headers,
        cache: 'no-store'
      });
      const body = await r.text().catch(() => '');
      if (r.ok || r.status === 204) summary.mediaDeleted.push(key);
      else if (r.status === 404) summary.mediaMissing.push(key);
      else summary.mediaFailed.push({ key: key, status: r.status, body: String(body).slice(0, 120) });
    } catch (e) {
      summary.mediaFailed.push({ key: key, error: String(e && e.message ? e.message : e) });
    }
  }

  // 3) Comments
  if (comments.length) {
    const d = await sb('/rest/v1/comments?or=(' + orEq('username', TARGET_USERNAMES) + ')', {
      method: 'DELETE',
      prefer: 'return=representation'
    });
    summary.commentsDeleted = d.ok && Array.isArray(d.data) ? d.data.length : 0;
  }

  // 4) Saves
  if (saves.length || savesByPost.length) {
    const d1 = await sb('/rest/v1/user_saves?or=(' + orEq('username', TARGET_USERNAMES) + ')', {
      method: 'DELETE',
      prefer: 'return=representation'
    });
    let n = d1.ok && Array.isArray(d1.data) ? d1.data.length : 0;
    if (postIds.length) {
      const d2 = await sb('/rest/v1/user_saves?post_id=in.(' + postIds.join(',') + ')', {
        method: 'DELETE',
        prefer: 'return=representation'
      });
      n += d2.ok && Array.isArray(d2.data) ? d2.data.length : 0;
    }
    summary.savesDeleted = n;
  }

  // 5) Notifications
  if (notifs.length) {
    for (let i = 0; i < notifs.length; i += 50) {
      const chunk = notifs.slice(i, i + 50).map((n) => n.id);
      const d = await sb('/rest/v1/notifications?id=in.(' + chunk.join(',') + ')', {
        method: 'DELETE',
        prefer: 'return=representation'
      });
      const nDel = d.ok && Array.isArray(d.data) ? d.data.length : 0;
      summary.notifsDeleted += nDel;
      if (!nDel) {
        for (let j = 0; j < chunk.length; j++) {
          const u = await sb('/rest/v1/notifications?id=eq.' + encodeURIComponent(String(chunk[j])), {
            method: 'PATCH',
            prefer: 'return=representation',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: '[account permanently deleted]', read: true })
          });
          if (u.ok && Array.isArray(u.data) && u.data.length) summary.notifsScrubbed++;
        }
      }
    }
  }

  // 6) Tombstone / ban profile so client loadBannedUsers hides + blocks publish
  const patch = {
    status: 'deleted',
    banned: true,
    suspended: false,
    avatar_url: null,
    telegram: '',
    twitter: '',
    link: '',
    xp: 0,
    updated_at: new Date().toISOString()
  };
  const exists = profiles.some((p) => isTargetUsername(p.username));
  if (exists) {
    const u = await sb('/rest/v1/profiles?username=eq.' + encodeURIComponent(TARGET_USERNAME), {
      method: 'PATCH',
      prefer: 'return=representation',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    });
    if (u.ok && Array.isArray(u.data) && u.data.length) {
      summary.profilesTombstoned.push(TARGET_USERNAME);
    } else {
      summary.profilesTombstoned.push(TARGET_USERNAME + '(patch_failed:' + u.status + ')');
    }
  } else {
    const ins = await sb('/rest/v1/profiles', {
      method: 'POST',
      prefer: 'return=representation',
      headers: {
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify(Object.assign({ username: TARGET_USERNAME }, patch))
    });
    if (ins.ok) summary.profilesTombstoned.push(TARGET_USERNAME + '(created_tombstone)');
    else summary.profilesTombstoned.push(TARGET_USERNAME + '(insert_failed:' + ins.status + ' ' + JSON.stringify(ins.data).slice(0, 160) + ')');
  }

  const afterTotal = await countPosts();
  const remaining = await inventoryPosts().catch((e) => ({ error: String(e) }));

  console.log('\n=== PURGE SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log(
    'Posts in DB after:',
    afterTotal,
    '(delta',
    beforeTotal != null && afterTotal != null ? afterTotal - beforeTotal : '?',
    ')'
  );
  if (Array.isArray(remaining)) {
    console.log('Remaining target posts:', remaining.map((p) => p.id));
    if (remaining.length) {
      console.error('WARNING: target posts still present');
      process.exitCode = 2;
    }
  } else {
    console.error('Could not re-inventory remaining posts', remaining);
    process.exitCode = 2;
  }

  if (summary.postsFailed.length) {
    console.error('WARNING: some posts failed to delete');
    process.exitCode = 2;
  }

  // Collateral: ensure an unrelated recent post still exists
  const other = await sb('/rest/v1/posts?select=id,username&order=id.desc&limit=1');
  if (!other.ok || !other.data || !other.data.length) {
    console.error('CRITICAL: could not read any post after purge');
    process.exitCode = 3;
  } else if (isTargetUsername(other.data[0].username)) {
    console.error('CRITICAL: newest post still belongs to target');
    process.exitCode = 3;
  } else {
    console.log('Collateral OK: newest post is', other.data[0].id, '@' + other.data[0].username);
  }

  const banCheck = await sb(
    '/rest/v1/profiles?select=username,status,banned&username=eq.' + encodeURIComponent(TARGET_USERNAME)
  );
  console.log('Ban tombstone:', banCheck.data);

  return summary;
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
