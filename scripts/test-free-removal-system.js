#!/usr/bin/env node
/**
 * Static + unit + local handler guards for Content Removal Request system.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const {
  parsePostIdFromUrl,
  inventoryPostMedia,
  sanitizeObjectKey,
  extractMediaKeys,
  REASON_PRIORITY,
  REASON_LABELS,
  STATUS_LABELS
} = require('../lib/removal-media');

function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
const appPath = path.join(root, 'app.' + build.build + '.js');
const app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
const code = html + '\n' + app;
const api = fs.readFileSync(path.join(root, 'api/removal-request.js'), 'utf8');
const mig = fs.readFileSync(path.join(root, 'migrations/20261129_free_removal_requests.sql'), 'utf8');
const vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
const mw = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8');
const mediaDel = fs.readFileSync(path.join(root, 'workers/media-delete.js'), 'utf8');

// —— UI copy / placement (English, post-scoped) ——
assert(html.indexOf('Report / Request removal') >= 0, 'modal title English');
assert(
  code.indexOf('Report / Request removal') >= 0 || code.indexOf('Report this post') >= 0,
  'post CTA English label'
);
assert(html.indexOf('id="free-removal-modal"') >= 0, 'dedicated removal form modal');
assert(html.indexOf('id="legal-free-removal-slot"') >= 0, 'legal/privacy slot for CTA');
assert(code.indexOf('freeRemovalCtaHtml') >= 0, 'shared CTA helper (no duplicate implementations)');
assert(code.indexOf('openFreeRemovalForm') >= 0, 'form opener wired');
assert(code.indexOf('/api/removal-request') >= 0, 'SPA posts to removal-request API');
assert(
  html.indexOf('Your request has been received. Our team will review it.') >= 0,
  'confirmation message English'
);
assert(html.indexOf('Report submitted') >= 0, 'confirmation title English');
assert(html.indexOf('>Close<') >= 0 || html.indexOf('id="btn-free-removal-done"') >= 0, 'Close button present');
// Must NOT mount a global homepage/footer report banner.
assert(
  code.indexOf("foot.innerHTML=freeRemovalCtaHtml({footer:true})") < 0,
  'does not inject report CTA into global site footer'
);
assert(
  html.indexOf('Solicitar eliminación por chantaje o acoso') < 0,
  'no Spanish report title left in HTML'
);
assert(
  html.indexOf('Check for approved unlock') < 0,
  'roulette check-for-approved-unlock removed'
);
assert(
  html.indexOf('Unlock 10 spins · 10 Coins') >= 0,
  'roulette unlock 10 spins / 10 Coins CTA'
);
assert(html.indexOf('Published without my consent') >= 0, 'reason option published without consent');
assert(html.indexOf('Non-consensual intimate content') >= 0, 'reason option intimate');
assert(html.indexOf('Blackmail or extortion') >= 0, 'reason option blackmail');
assert(html.indexOf('Harassment or intimidation') >= 0, 'reason option harassment');
assert(/\bOther\./.test(html) || html.indexOf('>Other.<') >= 0 || html.indexOf('value="other_privacy">Other') >= 0, 'reason option other');
assert(html.indexOf('id="fr-website"') >= 0, 'honeypot anti-spam field');
assert(html.indexOf('name="contact_email" required') < 0, 'email input is NOT HTML-required');
(function () {
  var start = code.indexOf('async function submitFreeRemovalForm');
  var end = code.indexOf('window.submitFreeRemovalForm=submitFreeRemovalForm', start);
  assert(start >= 0 && end > start, 'submitFreeRemovalForm block located');
  var block = code.slice(start, end);
  assert(block.indexOf("if(!email||email.indexOf('@')<0)") < 0, 'frontend does not require email in removal submit');
  assert(block.indexOf("if(email && email.indexOf('@')<0)") >= 0, 'frontend validates email format only when provided');
})();
assert(html.toLowerCase().indexOf('gratuita') < 0, 'no “gratuita” wording in feature');

// —— Admin dashboard ——
assert(html.indexOf('data-asec="freeremoval"') >= 0, 'admin tab Removal Requests');
assert(html.indexOf('id="asec-freeremoval"') >= 0, 'admin section container');
assert(code.indexOf('renderAdminFreeRemovals') >= 0, 'admin list renderer');
assert(code.indexOf('Mark resolved') >= 0, 'manual mark resolved action');
assert(code.indexOf('Open publication') >= 0, 'admin open publication link');
assert(code.indexOf('Manual removal only') >= 0 || html.indexOf('Manual removal only') >= 0, 'manual removal copy');
assert(code.indexOf('Automatic deletion is disabled') >= 0, 'admin UI blocks auto-delete actions');
assert(html.indexOf('ab-freeremoval') >= 0 || code.indexOf('ab-freeremoval') >= 0, 'admin badge for free removal');
assert(code.indexOf('Pending') >= 0 && code.indexOf('Under review') >= 0 && code.indexOf('Resolved') >= 0 && code.indexOf('Rejected') >= 0, 'status labels present');
// ID / PEA direct access (same pattern as Games CTA)
assert(html.indexOf('id="wall-id-pea-cta"') >= 0, 'ID/PEA wall CTA container');
assert(html.indexOf('id="btn-wall-generate-id"') >= 0 && html.indexOf('id="btn-wall-generate-pea"') >= 0, 'ID and PEA wall buttons');
assert(code.indexOf("wallFilter==='id_pea'") >= 0 || code.indexOf('f===\'id_pea\'') >= 0, 'ID/PEA CTA toggled with filter');
// Neon coral report button
assert(html.indexOf('#FF365D') >= 0 && html.indexOf('reportNeonPulse') >= 0, 'neon coral report button styles');

// —— No payment / registration ——
assert(html.indexOf('No account or payment required') >= 0, 'form states no account/payment');
assert(!/submitFreeRemovalForm[\s\S]{0,400}openNeedCoins/.test(code), 'removal does not open coin shop');
// Post-detail association
assert(code.indexOf('postDetailContactNoticeHtml(post.id)') >= 0 || code.indexOf('postDetailContactNoticeHtml(postId)') >= 0 || /postDetailContactNoticeHtml\(\s*post\.id\s*\)/.test(code), 'report CTA receives post id in detail');
assert(code.indexOf('author_id') >= 0 && code.indexOf('content_type') >= 0 && code.indexOf('reporter_id') >= 0, 'report payload includes association fields');

// —— Preserve paid delete system ——
assert(html.indexOf('asec-removereq') >= 0, 'paid DELETE REQUESTS section preserved');
assert(code.indexOf('submitRemoveRequest') >= 0, 'paid remove path preserved');
assert(code.indexOf('/api/delete-post') >= 0, 'delete-post API still referenced');

// —— API capabilities ——
assert(api.indexOf("action === 'submit'") >= 0, 'public submit action');
assert(api.indexOf("action === 'approve_delete'") >= 0, 'admin approve_delete');
assert(api.indexOf("action === 'retry_cleanup'") >= 0, 'retry cleanup');
assert(api.indexOf("action === 'hide'") >= 0, 'temporary hide');
assert(api.indexOf('verifyCfAdminToken') >= 0, 'admin token verification');
assert(api.indexOf('deleteR2Key') >= 0, 'R2 delete via Worker');
assert(api.indexOf('verifyR2Gone') >= 0, 'post-delete URL verification');
assert(api.indexOf('cleanup_pending') >= 0, 'cleanup_pending status on failure');
assert(api.indexOf('keysUsedByOtherPosts') >= 0, 'shared media safety check');
assert(api.indexOf('rate_limited') >= 0, 'rate limiting');
assert(api.indexOf('website') >= 0 && /honeypot/i.test(api), 'honeypot handling');
assert(api.indexOf('manual_resolved') >= 0 || api.indexOf('Manual workflow') >= 0, 'manual resolve without auto-delete');
assert(api.indexOf('removal_cleanup_jobs') >= 0, 'background cleanup jobs');
assert(api.indexOf('External downloads/caches are out of scope') >= 0, 'scope disclaimer in audit result');
assert(api.indexOf('contact_email_required') < 0, 'API no longer requires email');
assert(api.indexOf('persistCfRemovalRequest') >= 0, 'CF durable fallback when table missing');
assert(api.indexOf('persistReportsMirror') >= 0, 'reports durable channel');
assert(api.indexOf('Primary durable channel') >= 0 || api.indexOf('public.reports always exists') >= 0, 'reports used as primary when SB/CF fail');
assert(api.indexOf('Your request has been received. Our team will review it.') >= 0, 'API success message English');
assert(api.indexOf('never invent') >= 0 || api.indexOf('null when omitted') >= 0, 'email null documented');

// —— Migration ——
assert(mig.indexOf('CREATE TABLE IF NOT EXISTS public.removal_requests') >= 0, 'removal_requests table');
assert(mig.indexOf('removal_cleanup_jobs') >= 0, 'cleanup jobs table');
assert(mig.indexOf('blackmail_extortion') >= 0, 'reason constraint includes blackmail');
assert(mig.indexOf('cleanup_pending') >= 0, 'cleanup_pending in status check');
assert(/contact_email text DEFAULT NULL|DROP NOT NULL/.test(mig), 'email nullable in migration');

// —— Infra ——
assert(vercel.indexOf('api/removal-request.js') >= 0, 'vercel maxDuration for removal-request');
assert(mw.indexOf('admin_hidden') >= 0, 'middleware treats admin_hidden as gone');
assert(mediaDel.indexOf('handleMediaDelete') >= 0, 'Worker DELETE /media patch available');
assert(code.indexOf('isAdminHiddenPost') >= 0, 'client filters admin_hidden posts');

// —— Unit: URL → post id ——
assert(parsePostIdFromUrl('https://www.ruinexpose.com/post/3251') === '3251', 'parse /post/:id');
assert(parsePostIdFromUrl('https://www.ruinexpose.com/p/abc_12') === 'abc_12', 'parse /p/:id');
assert(parsePostIdFromUrl('https://www.ruinexpose.com/?p=99') === '99', 'parse ?p=');
assert(parsePostIdFromUrl('3251') === '3251', 'bare numeric id');

// —— Unit: media inventory ——
const keys = inventoryPostMedia({
  image_url: 'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/videos/clip.mp4',
  tags: ['vthumb:https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/thumbs/t.jpg', 'goontok']
});
assert(keys.indexOf('videos/clip.mp4') >= 0, 'inventories R2 video key');
assert(keys.indexOf('thumbs/t.jpg') >= 0, 'inventories vthumb key');
assert(sanitizeObjectKey('../etc/passwd') === '', 'rejects path traversal keys');
assert(sanitizeObjectKey('videos/ok.mp4') === 'videos/ok.mp4', 'accepts normal keys');
assert(REASON_PRIORITY.blackmail_extortion > REASON_PRIORITY.other_privacy, 'priority ranks blackmail higher');
assert(!!REASON_LABELS.intimate_without_permission, 'reason labels exported');
assert(STATUS_LABELS.completed === 'Resolved' && STATUS_LABELS.pending === 'Pending', 'status labels map');

const albumKeys = new Set();
extractMediaKeys(
  [
    'album:' +
      Buffer.from(
        JSON.stringify(['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/a/1.jpg']),
        'utf8'
      ).toString('base64')
  ],
  albumKeys
);
assert(albumKeys.has('a/1.jpg'), 'extracts album: base64 media keys');

async function runHandlerTests() {
  const handler = require('../api/removal-request.js');
  function call(method, url, body, headers) {
    return new Promise(function (resolve) {
      const req = new http.IncomingMessage();
      req.method = method;
      req.url = url;
      req.headers = Object.assign({ 'content-type': 'application/json', 'user-agent': 'test-agent' }, headers || {});
      req.socket = { remoteAddress: '127.0.0.1' };
      if (body && typeof body === 'object') req.body = body;
      const chunks = [];
      const res = {
        statusCode: 200,
        setHeader: function () {},
        end: function (s) {
          let parsed = {};
          try {
            parsed = JSON.parse(s || '{}');
          } catch (_) {
            parsed = { raw: s };
          }
          resolve({ status: res.statusCode, json: parsed });
        }
      };
      Promise.resolve(handler(req, res)).catch(function (e) {
        resolve({ status: 500, json: { ok: false, error: String(e && e.message ? e.message : e) } });
      });
    });
  }

  // TEST C — missing required fields
  const c1 = await call('POST', '/api/removal-request', { action: 'submit', reason: 'harassment_threats' });
  assert(c1.status === 400 && c1.json.error === 'content_url_required', 'TEST C url required');
  const c2 = await call('POST', '/api/removal-request', {
    action: 'submit',
    content_url: 'https://www.ruinexpose.com/post/1'
  });
  assert(c2.status === 400 && c2.json.error === 'invalid_reason', 'TEST C reason required');

  // TEST A — empty email succeeds (CF fallback when table missing)
  const a = await call('POST', '/api/removal-request', {
    action: 'submit',
    content_url: 'https://www.ruinexpose.com/post/44501',
    contact_email: '',
    reason: 'harassment_threats',
    additional_info: 'TEST A empty email ' + Date.now(),
    post_id: '44501',
    website: ''
  });
  assert(a.status === 200 && a.json.ok === true, 'TEST A empty email SUCCESS status');
  assert(
    a.json.message === 'Your request has been received. Our team will review it.',
    'TEST A English success message'
  );
  assert(!!a.json.id, 'TEST A returns request id');
  console.log('PASS · TEST A channels', JSON.stringify(a.json.channels || a.json.storage || {}));

  // TEST B — with email
  const b = await call('POST', '/api/removal-request', {
    action: 'submit',
    content_url: 'https://www.ruinexpose.com/post/44502',
    contact_email: 'victim-test@example.com',
    reason: 'blackmail_extortion',
    additional_info: 'TEST B with email ' + Date.now(),
    post_id: '44502',
    website: ''
  });
  assert(b.status === 200 && b.json.ok === true, 'TEST B email SUCCESS');
  assert(!!b.json.id, 'TEST B returns request id');
  console.log('PASS · TEST B channels', JSON.stringify(b.json.channels || b.json.storage || {}));

  // TEST G — invalid email format fails clearly, no false success
  const g = await call('POST', '/api/removal-request', {
    action: 'submit',
    content_url: 'https://www.ruinexpose.com/post/44503',
    contact_email: 'not-an-email',
    reason: 'other_privacy',
    additional_info: 'TEST G'
  });
  assert(g.status === 400 && g.json.ok === false, 'TEST G invalid email no false success');
  assert(g.json.error === 'invalid_email', 'TEST G invalid_email code');

  // Anonymous GET must not list requests
  const anonGet = await call('GET', '/api/removal-request?status=open&limit=5', null, {});
  assert(anonGet.status === 401, 'anonymous cannot list requests');

  // TEST E — durable persistence survives (reports mirror + CF), not only localStorage
  const SB = process.env.SUPABASE_URL || 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
  const SB_KEY =
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';
  const reportsRes = await fetch(
    SB + '/rest/v1/reports?from_user=eq.content_removal&order=created_at.desc&limit=10',
    { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, cache: 'no-store' }
  );
  const reports = await reportsRes.json().catch(function () { return []; });
  assert(Array.isArray(reports) && reports.length >= 2, 'TEST E reports mirror has durable rows');
  const reasons = reports.map(function (r) {
    try {
      return JSON.parse(r.reason || '{}');
    } catch (_) {
      return {};
    }
  });
  const hasAnon = reasons.some(function (p) {
    return p && p.type === 'content_removal' && (p.contact_email == null || p.contact_email === '');
  });
  const hasEmail = reasons.some(function (p) {
    return p && p.type === 'content_removal' && p.contact_email && String(p.contact_email).indexOf('@') >= 0;
  });
  assert(hasAnon, 'TEST E anonymous (null email) row persisted');
  assert(hasEmail, 'TEST E email row persisted');

  // Admin notifications landed on the mastersan inbox (Supabase), including blackmail.
  const notifRes = await fetch(
    SB + '/rest/v1/notifications?type=eq.content_removal&to_username=eq.mastersan&order=created_at.desc&limit=8',
    { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, cache: 'no-store' }
  );
  const notifs = await notifRes.json().catch(function () { return []; });
  assert(Array.isArray(notifs) && notifs.length >= 1, 'TEST D mastersan content_removal notifications present');
  const blackmailNotif = notifs.some(function (n) {
    return /Blackmail or extortion/i.test(String(n && n.message || ''));
  });
  assert(blackmailNotif, 'TEST D blackmail removal notified mastersan');

  return { a: a.json, b: b.json, reports: reports.length, notifs: notifs.length };
}

runHandlerTests()
  .then(function (ids) {
    console.log('\nContent Removal system checks passed');
    console.log('Live submit ids:', JSON.stringify({ a: ids.a.id, b: ids.b.id, storageA: ids.a.storage, storageB: ids.b.storage }));
  })
  .catch(function (e) {
    console.error('FAIL ·', e && e.message ? e.message : e);
    process.exit(1);
  });
