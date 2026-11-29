#!/usr/bin/env node
/**
 * Static + unit guards for Request Free Removal system.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const {
  parsePostIdFromUrl,
  inventoryPostMedia,
  sanitizeObjectKey,
  extractMediaKeys,
  REASON_PRIORITY,
  REASON_LABELS
} = require('../lib/removal-media');

function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const api = fs.readFileSync(path.join(root, 'api/removal-request.js'), 'utf8');
const mig = fs.readFileSync(path.join(root, 'migrations/20261129_free_removal_requests.sql'), 'utf8');
const vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
const mw = fs.readFileSync(path.join(root, 'middleware.js'), 'utf8');
const mediaDel = fs.readFileSync(path.join(root, 'workers/media-delete.js'), 'utf8');

// —— UI copy / placement ——
assert(html.indexOf('Request Free Removal') >= 0, 'CTA title exact wording present');
assert(
  html.indexOf('Report non-consensual content, blackmail or harassment.') >= 0,
  'CTA subtitle exact wording present'
);
assert(html.indexOf('id="free-removal-modal"') >= 0, 'dedicated free removal form modal');
assert(html.indexOf('id="site-free-removal-slot"') >= 0, 'footer slot for CTA');
assert(html.indexOf('id="legal-free-removal-slot"') >= 0, 'legal/footer privacy slot for CTA');
assert(html.indexOf('freeRemovalCtaHtml') >= 0, 'shared CTA helper (no duplicate implementations)');
assert(html.indexOf('openFreeRemovalForm') >= 0, 'form opener wired');
assert(html.indexOf('/api/removal-request') >= 0, 'SPA posts to removal-request API');
assert(
  html.indexOf(
    'Your removal request has been received. Our team will review it as soon as possible. Requests involving non-consensual intimate content, blackmail or threats receive priority attention.'
  ) >= 0,
  'confirmation message exact wording'
);
assert(html.indexOf('Posted without my consent') >= 0, 'reason option 1');
assert(html.indexOf('Intimate content shared without my permission') >= 0, 'reason option 2');
assert(html.indexOf('Blackmail or extortion') >= 0, 'reason option 3');
assert(html.indexOf('Harassment or threats') >= 0, 'reason option 4');
assert(html.indexOf('Other privacy violation') >= 0, 'reason option 5');
assert(html.indexOf('id="fr-website"') >= 0, 'honeypot anti-spam field');

// —— Admin dashboard ——
assert(html.indexOf('data-asec="freeremoval"') >= 0, 'admin tab Removal Requests');
assert(html.indexOf('id="asec-freeremoval"') >= 0, 'admin section container');
assert(html.indexOf('renderAdminFreeRemovals') >= 0, 'admin list renderer');
assert(html.indexOf('Approve &amp; permanently delete') >= 0 || html.indexOf('Approve & permanently delete') >= 0, 'approve permanent delete action');
assert(html.indexOf('Hide while reviewing') >= 0, 'temporary hide while reviewing');
assert(html.indexOf('Retry cleanup') >= 0 || html.indexOf('retry_cleanup') >= 0, 'retry cleanup action');
assert(html.indexOf('ab-freeremoval') >= 0, 'admin badge for free removal');

// —— No payment / registration for free path ——
assert(html.indexOf('No account or payment required') >= 0, 'form states free + no account');
assert(!/submitFreeRemovalForm[\s\S]{0,400}openNeedCoins/.test(html), 'free removal does not open coin shop');

// —— Preserve paid delete system ——
assert(html.indexOf('asec-removereq') >= 0, 'paid DELETE REQUESTS section preserved');
assert(html.indexOf('submitRemoveRequest') >= 0, 'paid remove path preserved');
assert(html.indexOf('/api/delete-post') >= 0, 'delete-post API still referenced');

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
assert(api.indexOf("COMPLETED is only set after verified permanent deletion") >= 0 || api.indexOf('use_approve_delete') >= 0, 'cannot fake completed status');
assert(api.indexOf('removal_cleanup_jobs') >= 0, 'background cleanup jobs');
assert(api.indexOf('External downloads/caches are out of scope') >= 0, 'scope disclaimer in audit result');

// —— Migration ——
assert(mig.indexOf('CREATE TABLE IF NOT EXISTS public.removal_requests') >= 0, 'removal_requests table');
assert(mig.indexOf('removal_cleanup_jobs') >= 0, 'cleanup jobs table');
assert(mig.indexOf('blackmail_extortion') >= 0, 'reason constraint includes blackmail');
assert(mig.indexOf('cleanup_pending') >= 0, 'cleanup_pending in status check');

// —— Infra ——
assert(vercel.indexOf('api/removal-request.js') >= 0, 'vercel maxDuration for removal-request');
assert(mw.indexOf('admin_hidden') >= 0, 'middleware treats admin_hidden as gone');
assert(mediaDel.indexOf('handleMediaDelete') >= 0, 'Worker DELETE /media patch available');
assert(html.indexOf('isAdminHiddenPost') >= 0, 'client filters admin_hidden posts');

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

console.log('\nFree Removal system static checks passed');
