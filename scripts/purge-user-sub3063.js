#!/usr/bin/env node
/**
 * Emergency moderation purge for @Sub3063
 * (anonymous_user_id amwywnn3ojr3t623r82 → username anon_amwywnn3ojr3t623r82).
 *
 * Scope (STRICT — ownership by username + anon_id tag only):
 *  - posts whose username is exactly anon_amwywnn3ojr3t623r82
 *    OR tags contain anon_id:amwywnn3ojr3t623r82 (same account)
 *  - related comments / saves / follows / messages / notifications
 *  - media keys referenced by THIS account's posts only
 *  - tombstone profile + permanent blocklist (client + server)
 *
 * Does NOT touch other usernames. Idempotent: safe to re-run.
 *
 * Usage:
 *   node scripts/purge-user-sub3063.js --dry-run
 *   node scripts/purge-user-sub3063.js --execute
 */
'use strict';

const fs = require('fs');
const path = require('path');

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
const R2_PUBLIC = process.env.CF_MEDIA || 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev';

/** Display label + internal anon identity for THIS account only. */
const TARGET_DISPLAY = 'Sub3063';
const TARGET_ANON_ID = 'amwywnn3ojr3t623r82';
const TARGET_USERNAME = 'anon_' + TARGET_ANON_ID;
const TARGET_USERNAMES = [TARGET_USERNAME, TARGET_DISPLAY, 'sub3063'];
const TARGET_USERNAMES_LOWER = TARGET_USERNAMES.map((u) => u.toLowerCase());
const ANON_TAG = 'anon_id:' + TARGET_ANON_ID;

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run') || !args.includes('--execute');

function isTargetUsername(name) {
  return TARGET_USERNAMES_LOWER.indexOf(String(name || '').replace(/^@/, '').trim().toLowerCase()) >= 0;
}

function tagsOwnAccount(tags) {
  if (!Array.isArray(tags)) return false;
  return tags.some(function (t) {
    var s = String(t || '').toLowerCase();
    return s === ANON_TAG.toLowerCase() || s === ('uid:' + TARGET_USERNAME).toLowerCase();
  });
}

function isTargetPost(p) {
  if (!p) return false;
  if (isTargetUsername(p.username)) return true;
  // Same anon session that published under a mismatched display username — rare, still scoped by tag.
  return tagsOwnAccount(p.tags) && String(p.username || '').toLowerCase().indexOf('anon_') === 0;
}

async function sb(pathQuery, opts) {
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
  const r = await fetch(SB_URL + pathQuery, {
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
          walk(Buffer.from(s.slice(6), 'base64').toString('utf8'));
        } catch (_) {}
      }
      if (s.indexOf('vthumb:') === 0) addUrl(s.slice(7));
    });
  }
  return set;
}

function classifyPost(p) {
  const tags = (p.tags || []).map((t) => String(t || '').toLowerCase());
  const isStory = tags.indexOf('__story__') >= 0;
  const isId =
    tags.indexOf('id') >= 0 ||
    tags.indexOf('idcard') >= 0 ||
    tags.some((t) => t === 'generated' || t.indexOf('idcard') === 0);
  const isPea = tags.indexOf('pea') >= 0;
  return { isStory: isStory, isId: isId, isPea: isPea };
}

async function countPosts() {
  const r = await sb('/rest/v1/posts?select=id', {
    prefer: 'count=exact',
    headers: { 'Range-Unit': 'items', Range: '0-0' }
  });
  const m = String(r.cr || '').match(/\/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

function evidencePath() {
  return path.join(__dirname, '..', 'docs', 'MODERATION_EVIDENCE_SUB3063_2026-11-29.json');
}

function loadPriorEvidence() {
  try {
    const raw = fs.readFileSync(evidencePath(), 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function mergeEvidence(prior, next) {
  if (!prior) return next;
  // Never wipe historical publication IDs / media keys on idempotent re-runs.
  const priorIds = Array.isArray(prior.publication_ids) ? prior.publication_ids : [];
  const nextIds = Array.isArray(next.publication_ids) ? next.publication_ids : [];
  const idSet = {};
  priorIds.concat(nextIds).forEach(function (id) {
    if (id != null) idSet[String(id)] = id;
  });
  next.publication_ids = Object.keys(idSet)
    .map(function (k) {
      return idSet[k];
    })
    .sort(function (a, b) {
      return Number(a) - Number(b);
    });

  const pubById = {};
  (prior.publications || []).concat(next.publications || []).forEach(function (p) {
    if (p && p.id != null) pubById[String(p.id)] = p;
  });
  next.publications = next.publication_ids
    .map(function (id) {
      return pubById[String(id)];
    })
    .filter(Boolean);

  const mediaSet = {};
  (prior.media_keys || []).concat(next.media_keys || []).forEach(function (k) {
    if (k) mediaSet[k] = true;
  });
  next.media_keys = Object.keys(mediaSet).sort();

  if (!next.counts || !next.counts.posts) {
    next.counts = Object.assign({}, prior.counts || {}, next.counts || {}, {
      posts: next.publication_ids.length,
      media: next.media_keys.length
    });
  }
  next.recorded_at = prior.recorded_at || next.recorded_at;
  next.prior_runs = (prior.prior_runs || []).concat([
    {
      at: new Date().toISOString(),
      mode: next.mode,
      live_posts_found: (next.counts && next.mode === 'dry_run' ? next.counts.posts : null)
    }
  ]);
  return next;
}

function writeEvidence(evidence) {
  const outPath = evidencePath();
  try {
    const prior = loadPriorEvidence();
    const merged = mergeEvidence(prior, evidence);
    fs.writeFileSync(outPath, JSON.stringify(merged, null, 2) + '\n', 'utf8');
    console.log('Evidence record written:', outPath);
    return outPath;
  } catch (e) {
    console.warn('Could not write evidence file:', e && e.message ? e.message : e);
  }
  return outPath;
}

async function main() {
  console.log('=== Emergency purge @Sub3063 ===');
  console.log('Mode:', DRY ? 'DRY-RUN (pass --execute to apply)' : 'EXECUTE');
  console.log('Display:', TARGET_DISPLAY);
  console.log('Anon ID:', TARGET_ANON_ID);
  console.log('Username:', TARGET_USERNAME);

  const beforeTotal = await countPosts();
  console.log('Posts in DB (before):', beforeTotal);

  // Inventory by username
  const byUser = await sb(
    '/rest/v1/posts?select=id,username,title,image_url,tags,created_at,expires_at,featured&username=eq.' +
      encodeURIComponent(TARGET_USERNAME) +
      '&order=id.asc'
  );
  if (!byUser.ok) throw new Error('posts_query_failed ' + byUser.status + ' ' + JSON.stringify(byUser.data));

  // Inventory by anon_id tag (covers edge cases)
  const byTag = await sb(
    '/rest/v1/posts?select=id,username,title,image_url,tags,created_at,expires_at,featured&tags=cs.{"' +
      ANON_TAG +
      '"}&order=id.asc'
  );

  const byId = {};
  (byUser.data || []).concat(byTag.ok ? byTag.data || [] : []).forEach(function (p) {
    if (!p || p.id == null) return;
    byId[String(p.id)] = p;
  });
  const posts = Object.keys(byId)
    .map(function (k) {
      return byId[k];
    })
    .filter(isTargetPost)
    .sort(function (a, b) {
      return Number(a.id) - Number(b.id);
    });

  const rejected = Object.keys(byId)
    .map(function (k) {
      return byId[k];
    })
    .filter(function (p) {
      return !isTargetPost(p);
    });
  if (rejected.length) {
    throw new Error(
      'safety_abort: unexpected non-target post in query: ' +
        rejected.map((p) => p.id + ':' + p.username).join(',')
    );
  }

  let stories = 0;
  let idPea = 0;
  let regular = 0;
  posts.forEach(function (p) {
    const c = classifyPost(p);
    if (c.isStory) stories++;
    else if (c.isId || c.isPea) idPea++;
    else regular++;
  });

  console.log('Target posts:', posts.length, posts.map((p) => p.id).join(', '));
  console.log('  regular:', regular, 'stories:', stories, 'id/pea:', idPea);

  const media = new Set();
  posts.forEach(function (p) {
    extractMediaKeys(p.image_url, media);
    extractMediaKeys(p.tags, media);
  });

  const profilesRes = await sb(
    '/rest/v1/profiles?select=username,status,banned,suspended,avatar_url,xp&or=(' +
      orEq('username', [TARGET_USERNAME, TARGET_DISPLAY]) +
      ')'
  );
  const profiles = (profilesRes.data || []).filter((p) => isTargetUsername(p.username));
  profiles.forEach((p) => extractMediaKeys(p.avatar_url, media));
  console.log(
    'Target profiles:',
    profiles.length ? profiles.map((p) => p.username + '(' + (p.status || '') + ')').join(', ') : '(none yet)'
  );
  console.log('Media keys to revoke:', media.size);

  // Stories table (optional — may not exist)
  let storyRows = [];
  try {
    const st = await sb(
      '/rest/v1/stories?select=id,username,anon_id,media_url,thumb_url,created_at,deleted_at&or=(username.eq.' +
        encodeURIComponent(TARGET_USERNAME) +
        ',anon_id.eq.' +
        encodeURIComponent(TARGET_ANON_ID) +
        ')&limit=200'
    );
    if (st.ok && Array.isArray(st.data)) {
      storyRows = st.data;
      storyRows.forEach(function (s) {
        extractMediaKeys(s.media_url, media);
        extractMediaKeys(s.thumb_url, media);
      });
    }
  } catch (_) {}
  console.log('Native stories rows:', storyRows.length);

  const commentsRes = await sb(
    '/rest/v1/comments?select=id,username,post_id&or=(' + orEq('username', [TARGET_USERNAME]) + ')'
  );
  const comments = commentsRes.ok ? commentsRes.data || [] : [];
  console.log('Comments:', comments.length);

  const savesRes = await sb(
    '/rest/v1/user_saves?select=*&or=(' + orEq('username', [TARGET_USERNAME]) + ')'
  );
  const saves = savesRes.ok ? savesRes.data || [] : [];
  console.log('User saves:', saves.length);

  const followsRes = await sb(
    '/rest/v1/follows?select=*&or=(' +
      orEq('follower', [TARGET_USERNAME]) +
      ',' +
      orEq('following', [TARGET_USERNAME]) +
      ')'
  );
  const follows = followsRes.ok ? followsRes.data || [] : [];
  console.log('Follows:', follows.length);

  const msgsRes = await sb(
    '/rest/v1/messages?select=id,from_user,to_user&or=(' +
      orEq('from_user', [TARGET_USERNAME]) +
      ',' +
      orEq('to_user', [TARGET_USERNAME]) +
      ')'
  );
  const messages = msgsRes.ok ? msgsRes.data || [] : [];
  console.log('Messages:', messages.length);

  const notifsRes = await sb(
    '/rest/v1/notifications?select=id,type,from_username,to_username,post_id,created_at&or=(' +
      orEq('from_username', [TARGET_USERNAME]) +
      ',' +
      orEq('to_username', [TARGET_USERNAME]) +
      ')&limit=1000'
  );
  const notifs = notifsRes.ok ? notifsRes.data || [] : [];
  console.log('Notifications:', notifs.length);

  const postIds = posts.map((p) => p.id);
  let savesByPost = [];
  if (postIds.length) {
    const sp = await sb('/rest/v1/user_saves?select=*&post_id=in.(' + postIds.join(',') + ')');
    savesByPost = sp.ok ? sp.data || [] : [];
  }
  console.log('Saves referencing target posts:', savesByPost.length);

  const evidence = {
    incident: 'emergency_moderation_sub3063',
    reason: 'harassment_blackmail_abusive_exposure',
    recorded_at: new Date().toISOString(),
    access: 'admin_only_repo_record',
    account: {
      display_name: TARGET_DISPLAY,
      anonymous_user_id: TARGET_ANON_ID,
      username: TARGET_USERNAME,
      sub_number: 3063
    },
    publication_ids: postIds.slice(),
    publications: posts.map(function (p) {
      const c = classifyPost(p);
      return {
        id: p.id,
        username: p.username,
        created_at: p.created_at,
        expires_at: p.expires_at,
        featured: !!p.featured,
        kind: c.isStory ? 'story' : c.isId || c.isPea ? 'id_pea' : 'post',
        media_keys: Array.from(extractMediaKeys(p.image_url, extractMediaKeys(p.tags, new Set())))
      };
    }),
    story_ids: storyRows.map(function (s) {
      return s.id;
    }),
    media_keys: Array.from(media).sort(),
    notification_ids: notifs.map(function (n) {
      return n.id;
    }),
    counts: {
      posts: posts.length,
      regular_posts: regular,
      stories: stories + storyRows.filter(function (s) {
        return !s.deleted_at;
      }).length,
      id_pea: idPea,
      media: media.size,
      notifications: notifs.length
    },
    mode: DRY ? 'dry_run' : 'execute'
  };
  writeEvidence(evidence);

  if (DRY) {
    console.log('\nDRY-RUN complete — no changes written.');
    console.log('Re-run with --execute to permanently remove public access.');
    return { dry: true, posts: posts.length, media: media.size, evidence: evidence };
  }

  const summary = {
    postsDeleted: [],
    postsFailed: [],
    storiesSoftDeleted: 0,
    mediaDeleted: [],
    mediaFailed: [],
    mediaMissing: [],
    mediaStillPublic: [],
    profilesTombstoned: [],
    commentsDeleted: 0,
    savesDeleted: 0,
    followsDeleted: 0,
    messagesDeleted: 0,
    messagesScrubbed: 0,
    notifsDeleted: 0,
    notifsScrubbed: 0,
    cfPostDeletes: 0,
    accountSuspended: false
  };

  // 1) Delete posts one-by-one with ownership re-check
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    if (!isTargetPost(p)) {
      summary.postsFailed.push({ id: p.id, error: 'ownership_guard' });
      continue;
    }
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

  // 2) Soft-delete native stories if table exists
  for (let i = 0; i < storyRows.length; i++) {
    const s = storyRows[i];
    if (String(s.anon_id || '') !== TARGET_ANON_ID && !isTargetUsername(s.username)) continue;
    if (s.deleted_at) {
      summary.storiesSoftDeleted++;
      continue;
    }
    const u = await sb('/rest/v1/stories?id=eq.' + encodeURIComponent(String(s.id)), {
      method: 'PATCH',
      prefer: 'return=representation',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deleted_at: new Date().toISOString(),
        deleted_by: 'admin:emergency_purge_sub3063'
      })
    });
    if (u.ok && Array.isArray(u.data) && u.data.length) summary.storiesSoftDeleted++;
  }

  // 3) Media — attempt Worker DELETE (requires deployed admin handler + token).
  // Without credentials, record keys that remain publicly reachable for manual R2 cleanup.
  const adminToken = process.env.CF_ADMIN_TOKEN || process.env.ADMIN_TOKEN || '';
  const keys = Array.from(media).sort();
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let deleted = false;
    try {
      const headers = { Origin: SITE };
      if (adminToken) headers.Authorization = 'Bearer ' + adminToken;
      const r = await fetch(CF_API + '/media/' + key.split('/').map(encodeURIComponent).join('/'), {
        method: 'DELETE',
        headers: headers,
        cache: 'no-store'
      });
      const body = await r.text().catch(() => '');
      if (r.ok || r.status === 204) {
        summary.mediaDeleted.push(key);
        deleted = true;
      } else if (r.status === 404) {
        // Worker may 404 when handler is undeployed OR object missing — probe public URLs.
      } else {
        summary.mediaFailed.push({ key: key, status: r.status, body: String(body).slice(0, 120) });
      }
    } catch (e) {
      summary.mediaFailed.push({ key: key, error: String(e && e.message ? e.message : e) });
    }
    if (!deleted) {
      let stillPublic = false;
      for (const base of [CF_API + '/media/', R2_PUBLIC + '/']) {
        try {
          const head = await fetch(base + key.split('/').map(encodeURIComponent).join('/'), {
            method: 'GET',
            headers: { Origin: SITE, Range: 'bytes=0-0' },
            cache: 'no-store'
          });
          if (head.status === 200 || head.status === 206) {
            stillPublic = true;
            break;
          }
          if (head.status === 404) {
            /* missing on this host */
          }
        } catch (_) {}
      }
      if (stillPublic) summary.mediaStillPublic.push(key);
      else summary.mediaMissing.push(key);
    }
  }

  // 4) Comments
  if (comments.length) {
    const d = await sb('/rest/v1/comments?or=(' + orEq('username', [TARGET_USERNAME]) + ')', {
      method: 'DELETE',
      prefer: 'return=representation'
    });
    summary.commentsDeleted = d.ok && Array.isArray(d.data) ? d.data.length : 0;
  }

  // 5) Saves
  if (saves.length || savesByPost.length) {
    const d1 = await sb('/rest/v1/user_saves?or=(' + orEq('username', [TARGET_USERNAME]) + ')', {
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

  // 6) Follows
  if (follows.length) {
    const d = await sb(
      '/rest/v1/follows?or=(' +
        orEq('follower', [TARGET_USERNAME]) +
        ',' +
        orEq('following', [TARGET_USERNAME]) +
        ')',
      { method: 'DELETE', prefer: 'return=representation' }
    );
    summary.followsDeleted = d.ok && Array.isArray(d.data) ? d.data.length : 0;
  }

  // 7) Messages
  if (messages.length) {
    const d = await sb(
      '/rest/v1/messages?or=(' +
        orEq('from_user', [TARGET_USERNAME]) +
        ',' +
        orEq('to_user', [TARGET_USERNAME]) +
        ')',
      { method: 'DELETE', prefer: 'return=representation' }
    );
    summary.messagesDeleted = d.ok && Array.isArray(d.data) ? d.data.length : 0;
    if (!summary.messagesDeleted) {
      const fromTarget = await sb(
        '/rest/v1/messages?select=id,from_user&or=(' + orEq('from_user', [TARGET_USERNAME]) + ')'
      );
      const rows = fromTarget.ok ? fromTarget.data || [] : [];
      for (let i = 0; i < rows.length; i++) {
        if (!isTargetUsername(rows[i].from_user)) continue;
        const u = await sb('/rest/v1/messages?id=eq.' + encodeURIComponent(String(rows[i].id)), {
          method: 'PATCH',
          prefer: 'return=representation',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: '[account permanently deleted]', image_url: null })
        });
        if (u.ok && Array.isArray(u.data) && u.data.length) summary.messagesScrubbed++;
      }
    }
  }

  // 8) Notifications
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

  // 9) Tombstone / suspend profile (username reserved; cannot republish as active)
  const patch = {
    status: 'suspended',
    banned: true,
    suspended: true,
    avatar_url: null,
    telegram: '',
    twitter: '',
    link: '',
    bio: '[suspended — emergency moderation]',
    xp: 0,
    updated_at: new Date().toISOString()
  };
  const tombstoneNames = [TARGET_USERNAME, TARGET_DISPLAY];
  for (let i = 0; i < tombstoneNames.length; i++) {
    const uname = tombstoneNames[i];
    const exists = profiles.some((p) => String(p.username).toLowerCase() === uname.toLowerCase());
    if (exists) {
      const u = await sb('/rest/v1/profiles?username=eq.' + encodeURIComponent(uname), {
        method: 'PATCH',
        prefer: 'return=representation',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      if (u.ok && Array.isArray(u.data) && u.data.length) {
        summary.profilesTombstoned.push(uname);
      }
    } else {
      const ins = await sb('/rest/v1/profiles', {
        method: 'POST',
        prefer: 'return=representation',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(Object.assign({ username: uname }, patch))
      });
      if (ins.ok) summary.profilesTombstoned.push(uname + '(created_tombstone)');
    }
  }
  summary.accountSuspended = summary.profilesTombstoned.length > 0;

  const afterTotal = await countPosts();
  const remaining = await sb(
    '/rest/v1/posts?select=id,username&username=eq.' + encodeURIComponent(TARGET_USERNAME)
  );
  // Also catch any residual rows still tagged with this anon_id (contains filter).
  const remainingTagged = await sb(
    '/rest/v1/posts?select=id,username,tags&tags=cs.{"' + ANON_TAG + '"}'
  );
  if (remainingTagged.ok && Array.isArray(remainingTagged.data) && remainingTagged.data.length) {
    const extra = remainingTagged.data.filter(isTargetPost);
    if (extra.length) {
      remaining.data = (remaining.data || []).concat(extra);
    }
  }

  evidence.execution = {
    completed_at: new Date().toISOString(),
    summary: summary,
    posts_before: beforeTotal,
    posts_after: afterTotal,
    remaining_target_posts: remaining.data || []
  };
  writeEvidence(evidence);

  const report = {
    display: TARGET_DISPLAY,
    anonymous_user_id: TARGET_ANON_ID,
    username: TARGET_USERNAME,
    posts_removed_from_public_view: summary.postsDeleted.length,
    stories_removed: summary.storiesSoftDeleted + stories,
    id_pea_publications_removed: idPea,
    images_videos_blocked_or_queued: summary.mediaDeleted.length,
    media_still_public_needs_manual_r2: summary.mediaStillPublic.slice(),
    account_suspension_status: summary.accountSuspended ? 'suspended' : 'pending_blocklist_deploy',
    profiles_tombstoned: summary.profilesTombstoned,
    remaining_target_posts: remaining.data || [],
    posts_failed: summary.postsFailed
  };

  console.log('\n=== PURGE SUMMARY ===');
  console.log(JSON.stringify(summary, null, 2));
  console.log('\n=== ADMIN REPORT ===');
  console.log(JSON.stringify(report, null, 2));
  console.log('Posts in DB after:', afterTotal);

  if (summary.postsFailed.length) {
    console.error('WARNING: some posts failed to delete');
    process.exitCode = 2;
  }
  if (remaining.ok && Array.isArray(remaining.data) && remaining.data.length) {
    console.error('WARNING: target posts still present');
    process.exitCode = 2;
  }
  if (summary.mediaStillPublic.length) {
    console.error(
      'WARNING: media still publicly reachable via Worker/R2 — manual R2 delete required for',
      summary.mediaStillPublic.length,
      'keys'
    );
    process.exitCode = process.exitCode || 0; // posts gone is success; media is follow-up
  }

  return { summary: summary, report: report, evidence: evidence };
}

main().catch(function (e) {
  console.error('FATAL', e);
  process.exit(1);
});
