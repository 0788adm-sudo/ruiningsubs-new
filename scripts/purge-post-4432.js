#!/usr/bin/env node
/**
 * Administrator purge of all stored residual data for post #4432
 * (https://www.ruinexpose.com/post/4432).
 *
 * The post row itself is already gone (HTTP 410). This script removes:
 *  - Supabase notifications that still referenced #4432 (hard delete when
 *    SUPABASE_SERVICE_ROLE_KEY is set; otherwise scrub to empty shells)
 *  - Empty purged notification shells left after anon-key scrub
 *  - Cloudflare Worker notifs mirroring remove_request / request_rejected for #4432
 *
 * Usage:
 *   node scripts/purge-post-4432.js --dry-run
 *   SUPABASE_SERVICE_ROLE_KEY=... node scripts/purge-post-4432.js --execute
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
const POST_ID = '4432';

/** Known emptied shells from the 2026-11-29 residual wipe (safe to hard-delete). */
const SHELL_IDS = [
  43188, 43189, 43190, 43191, 43192, 43193, 43194, 43195, 43196, 43289, 43290, 43291, 43292
];

const CF_TARGETS = [
  'admin',
  'MasterSan',
  'mastersan',
  'mastersan01',
  'anon_amx1nwui5fx2sximh2a',
  'anon_amwu9jodil4zw0fdhpq',
  '__PIN_BOARD__',
  '__PIN_REWARDS__'
];

const args = process.argv.slice(2);
const DRY = args.includes('--dry-run') || !args.includes('--execute');
const HAS_SERVICE =
  !!(process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY);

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
  return { ok: r.ok, status: r.status, data: data };
}

async function cf(path, opts) {
  opts = opts || {};
  const r = await fetch(CF_API + path, {
    method: opts.method || 'GET',
    headers: Object.assign(
      { Origin: SITE, Accept: 'application/json' },
      opts.headers || {}
    ),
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
  return { ok: r.ok, status: r.status, data: data };
}

function mentionsPost(row) {
  const pid = String((row && row.post_id) || '');
  const msg = String((row && row.message) || '');
  return pid === POST_ID || msg.indexOf('post #' + POST_ID) >= 0;
}

async function main() {
  console.log('=== Purge residual data for post #' + POST_ID + ' ===');
  console.log('Mode:', DRY ? 'DRY-RUN (pass --execute to apply)' : 'EXECUTE');
  console.log('Service role key present:', HAS_SERVICE);

  const post = await sb('/rest/v1/posts?id=eq.' + POST_ID + '&select=id');
  console.log('Post row:', Array.isArray(post.data) && post.data.length ? post.data : 'absent');

  const byPost = await sb(
    '/rest/v1/notifications?post_id=eq.' + POST_ID + '&select=id,type,to_username,message'
  );
  const live = Array.isArray(byPost.data) ? byPost.data : [];
  console.log('Notifications with post_id=' + POST_ID + ':', live.length);

  const shells = await sb(
    '/rest/v1/notifications?id=in.(' +
      SHELL_IDS.join(',') +
      ')&select=id,type,to_username,post_id,message,from_username'
  );
  const shellRows = Array.isArray(shells.data) ? shells.data : [];
  console.log('Known emptied shells still present:', shellRows.length, shellRows.map((r) => r.id).join(', '));

  const comments = await sb('/rest/v1/comments?post_id=eq.' + POST_ID + '&select=id');
  const saves = await sb('/rest/v1/user_saves?post_id=eq.' + POST_ID + '&select=*');
  console.log('Comments:', Array.isArray(comments.data) ? comments.data.length : comments.status);
  console.log('Saves:', Array.isArray(saves.data) ? saves.data.length : saves.status);

  const cfHits = [];
  for (let i = 0; i < CF_TARGETS.length; i++) {
    const listed = await cf('/notifs?to=' + encodeURIComponent(CF_TARGETS[i]));
    const notifs = (listed.data && listed.data.notifs) || [];
    for (let n = 0; n < notifs.length; n++) {
      if (mentionsPost(notifs[n])) cfHits.push(notifs[n]);
    }
  }
  console.log('CF notifs mentioning #' + POST_ID + ':', cfHits.length);

  if (DRY) {
    console.log('Dry-run complete — no writes.');
    return;
  }

  const summary = { sbDeleted: 0, sbScrubbed: 0, shellsDeleted: 0, cfDeleted: 0 };

  // 1) Live notifications still keyed to the post
  if (live.length) {
    const del = await sb(
      '/rest/v1/notifications?post_id=eq.' + POST_ID + '&select=id',
      { method: 'DELETE' }
    );
    const n = del.ok && Array.isArray(del.data) ? del.data.length : 0;
    summary.sbDeleted += n;
    if (!n) {
      const patch = {
        message: '',
        post_id: null,
        read: true,
        type: 'purged',
        from_username: '',
        to_username: 'purged'
      };
      const upd = await sb('/rest/v1/notifications?post_id=eq.' + POST_ID + '&select=id', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      if (upd.ok && Array.isArray(upd.data)) summary.sbScrubbed += upd.data.length;
    }
  }

  // 2) Hard-delete emptied shells (requires service role for RLS)
  if (shellRows.length) {
    const del = await sb(
      '/rest/v1/notifications?id=in.(' + shellRows.map((r) => r.id).join(',') + ')&select=id',
      { method: 'DELETE' }
    );
    summary.shellsDeleted = del.ok && Array.isArray(del.data) ? del.data.length : 0;
    if (!summary.shellsDeleted && !HAS_SERVICE) {
      console.warn(
        'Shell hard-delete blocked by RLS — set SUPABASE_SERVICE_ROLE_KEY and re-run, or apply migrations/20261129_purge_post_4432.sql'
      );
    }
  }

  // 3) CF mirrors
  for (let i = 0; i < cfHits.length; i++) {
    const id = cfHits[i] && cfHits[i].id;
    if (!id) continue;
    const dr = await cf('/notifs/' + encodeURIComponent(String(id)), { method: 'DELETE' });
    if (dr.ok) summary.cfDeleted++;
  }

  // 4) Confirm post + CF post mirror stay gone
  await cf('/posts/' + POST_ID, { method: 'DELETE' });

  console.log('Summary:', summary);

  const left = await sb('/rest/v1/notifications?post_id=eq.' + POST_ID + '&select=id');
  const leftShells = await sb(
    '/rest/v1/notifications?id=in.(' + SHELL_IDS.join(',') + ')&select=id'
  );
  console.log(
    'After: post_id matches=',
    Array.isArray(left.data) ? left.data.length : left.status,
    'shells=',
    Array.isArray(leftShells.data) ? leftShells.data.length : leftShells.status
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
