#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const api = fs.readFileSync(path.join(__dirname, '..', 'api', 'admin-request.js'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const build = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'build.json'), 'utf8'));
const appPath = path.join(__dirname, '..', 'app.' + build.build + '.js');
const app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(__dirname, '..', 'app.js'), 'utf8');
const spa = html + '\n' + app;
function assert(c, m){ if(!c) throw new Error(m); console.log('PASS · '+m); }

assert(api.includes("ALLOWED_KINDS"), 'api allowlist');
assert(api.includes('remove_request') && api.includes('pin_payment_request'), 'api covers remove+pin');
assert(api.includes('/notifs') && api.includes('/requests'), 'api fans out request+notifs');
assert(api.includes('notify_only') || api.includes('notif_only'), 'api notify-only mode');
assert(api.includes('deletion_payment_requests'), 'api persists deletion_payment_requests');
assert(api.includes('missing_post_id'), 'api rejects blank remove post id');
assert(api.includes('for (var attempt = 0; attempt < 3; attempt++)') || api.includes('attempt < 3'), 'api retries CF /requests');
assert(spa.includes('/api/admin-request'), 'SPA uses same-origin admin-request proxy');
assert(spa.includes('fetchWithTimeout'), 'SPA fetch timeout helper');
assert(spa.includes('__removeRequestLocks'), 'remove request lock');
assert(spa.includes("kind:'remove_request'") && spa.includes('notifyAdminPayment'), 'remove paid notifies admin');
assert(spa.includes('Sending delete request') || spa.includes('I paid'), 'external $5 remove request UX kept');
assert(spa.includes('deletion_payment_requests') && spa.includes('isRemoveRowDismissed'), 'admin loads durable SB requests');
assert(!/pinRequestProgress\(20,\s*'Notifying admin/.test(spa), 'delete request no longer uses % progress ladder');
assert(!/payProgress\(true,\s*'Delete[^']*',\s*'Sending request to admin…',\s*70\)/.test(spa), 'no fake 70% bar on FC delete request');
assert(spa.includes('/api/delete-post'), 'FC delete uses delete-post');
assert(spa.includes('submitRemoveRequest'), 'PayPal/I paid still uses submitRemoveRequest');
assert(api.includes("aliases = ['admin', 'MasterSan', 'mastersan', 'mastersan01']"), 'admin-request fans out mastersan aliases');
assert(api.includes('persist every admin-request kind') || api.includes('persistSbNotification(aliases[si]'), 'admin-request persists SB notifs for every kind');
console.log('\\nAdmin request static checks passed');
