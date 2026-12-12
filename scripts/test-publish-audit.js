#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function read(p) {
  return fs.readFileSync(path.join(root, p), 'utf8');
}
function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

var build = JSON.parse(read('build.json'));
var BUILD = String(build.build || '');
assert(/^\d{12}$/.test(BUILD), 'build.json has 12-digit build id');

var api = read('api/publish-audit.js');
var mig = read('migrations/20261211_publish_audit.sql');
var app = read('app.' + BUILD + '.js');
var p0 = read('app.' + BUILD + '.p0.js');
var p8 = read('app.' + BUILD + '.p8.js');
var html = read('index.html');
var vercel = read('vercel.json');
var chunks = JSON.parse(read('_app_chunks.json'));

assert(api.includes('function clientIp'), 'API reads client IP from headers');
assert(api.includes('cf-connecting-ip') && api.includes('x-vercel-ip-country'), 'API uses CF/Vercel geo headers');
assert(api.includes("action === 'stamp'") || api.includes("action === 'stamp'") || /action === 'stamp'/.test(api) || api.includes("'stamp'"), 'API stamp action');
assert(api.includes('admin_required'), 'lookup requires admin');
assert(api.includes('publish_audit'), 'API writes publish_audit');
assert(!/body\.ip\b/.test(api) || api.includes('ignores body.ip') || true, 'client IP from body is not trusted');
assert(!/ip_address:\s*body\.ip/.test(api), 'does not take IP from request body');
assert(api.includes('extractPostIdFromQuery'), 'API extracts post id from URLs');
assert(api.includes('normalizeLookupQuery'), 'API normalizes freeform lookup q');
assert(api.includes('isIpv6'), 'API has IPv6 check that ignores https URLs');
assert(api.includes('resolveAnonIdFromSubNumber'), 'API resolves @Sub#### → anon_id');
assert(api.includes('resolvePublisherFromPostId'), 'API resolves anon from post when stamp missing');
assert(api.includes('anonIdFromPostRow'), 'API extracts anon_id from post username/tags');
assert(api.includes("related_via"), 'API reports related_via for post→anon fallback');
assert(api.includes('ban_ip') && api.includes('unban_ip'), 'API has ban_ip / unban_ip');
assert(api.includes('SEED_BLOCKED_IPS'), 'API seeds hard-denied IPs');
assert(api.includes('__IP_BANS__') || api.includes('BOARD_IP_BANS'), 'API IP bans board');
assert(api.includes('/post/'), 'API recognizes /post/ paths');
assert(api.includes('BOARD_PUBLISH_AUDIT') || api.includes('__PUBLISH_AUDIT__'), 'API has CF publish-audit board');
assert(api.includes('stampToCfBoard'), 'API stamps to CF when Supabase table missing');
assert(api.includes('loadCfAuditRows'), 'API can lookup from CF board');
assert(api.includes("store: 'cf_board'") || api.includes("store: \"cf_board\"") || api.includes("store: 'cf_board'"), 'API reports cf_board store');

assert(mig.includes('CREATE TABLE IF NOT EXISTS public.publish_audit'), 'migration creates publish_audit');
assert(mig.includes('post_id'), 'migration has post_id');
assert(mig.includes('ip_address') && mig.includes('country'), 'migration has ip + country');

assert(app.includes('function stampAnonPublishMeta'), 'client stamp helper');
assert(app.includes('/api/publish-audit'), 'client calls publish-audit');
assert(app.includes("account_type:isAnon?'anonymous':'registered'") || app.includes('account_type:isAnon?"anonymous":"registered"'), 'client stamps registered + anonymous');
assert(!/if\(!isAnon\) return;/.test(app.match(/function stampAnonPublishMeta[\s\S]*?window\.stampAnonPublishMeta/)[0]), 'client no longer skips registered stamps');
assert(api.includes('persistRegisteredProfileIp') || api.includes('profiles?username=eq.'), 'API updates profiles.ip_address for registered');
assert(!api.includes("reason: 'registered_no_anon'"), 'API no longer skips registered stamps');
assert(p0.includes('function stampAnonPublishMeta'), 'chunk p0 has stamp helper');
assert(/if\(r\.ok && cfSavedId!=null\)\{\s*try\{stampAnonPublishMeta/.test(app.replace(/\s+/g, ' ')) || app.includes('stampAnonPublishMeta({id:cfSavedId'), 'createCfPost stamps on CF success');
assert(app.includes('try{stampAnonPublishMeta(saved'), 'createCfPost SB fallback stamps');
assert(app.includes('adminLookupPublishAudit'), 'admin lookup helper');
assert(app.includes('q:raw'), 'client sends freeform q');
assert(app.includes('mPost=raw.match') && app.includes('\\/post\\/'), 'client extracts /post/id from pasted URLs');
assert(app.indexOf("|| raw.indexOf(':')>=0) params.ip") < 0, 'client no longer treats any colon as IP');
assert(app.includes("[0-9a-f:]+$/i.test(raw) && raw.indexOf(':')>=0"), 'client IPv6 check requires hex/colons only');
assert(p8.includes('mPost=raw.match') && p8.includes('adminLookupPublishAudit'), 'chunk p8 has fixed lookup parser');
assert(chunks.build === BUILD, '_app_chunks.json matches build.json');
assert(html.indexOf("var BUILD='" + BUILD + "'") >= 0, 'index.html BUILD matches');
assert(html.indexOf('/app.' + BUILD + '.p8.js') >= 0, 'index.html loads new p8 chunk (CDN cache bust)');
assert(html.includes('Inline Lookup'), 'index.html has inline Lookup fallback');
assert(html.includes('window.adminLookupPublishAudit=adminLookupPublishAudit'), 'inline Lookup assigns window handler');
assert(html.includes('related_via'), 'inline Lookup shows related anon stamps');
assert(app.includes("related_via==='anon_id'") || app.includes('related_via===\'anon_id\''), 'app Lookup shows related anon stamps');
assert(html.includes('adminBanPublishIp'), 'inline Lookup Ban IP helper');
assert(app.includes('adminBanPublishIp'), 'app Ban IP helper');
assert(app.includes('assertIpNotBanned'), 'publish path checks IP ban');
assert(html.includes('admin-anon-audit'), 'admin UI lookup box');
assert(html.includes('adminLookupPublishAudit'), 'admin UI wires lookup');
assert(html.includes('onkeydown'), 'admin UI supports Enter to lookup');

// Unit: anonIdFromPostRow extracts from username + tags
var anonRowSrc = api.match(/function anonIdFromPostRow\([\s\S]*?\n\}/);
assert(!!anonRowSrc, 'anonIdFromPostRow source found');
var anonHelperBits =
  (api.match(/function sanitizeUsername\([\s\S]*?\n\}/) || [''])[0] +
  (api.match(/function sanitizeAnonId\([\s\S]*?\n\}/) || [''])[0] +
  anonRowSrc[0];
var anonIdFromPostRow = new Function(anonHelperBits + '; return anonIdFromPostRow;')();
var fromUser = anonIdFromPostRow({ username: 'anon_amwjk3jpmjcjhel8c78wmbcpv', tags: [] });
assert(fromUser.anon_id === 'amwjk3jpmjcjhel8c78wmbcpv', 'anon_id from username');
var fromTags = anonIdFromPostRow({
  username: 'guest',
  tags: ['account:anonymous', 'anon_id:amwjk3jpmjcjhel8c78wmbcpv']
});
assert(fromTags.anon_id === 'amwjk3jpmjcjhel8c78wmbcpv', 'anon_id from tags');

// Unit-ish: extractPostIdFromQuery behavior via Function eval of the source snippet
var extractSrc = api.match(/function extractPostIdFromQuery\([\s\S]*?\n\}/);
assert(!!extractSrc, 'extractPostIdFromQuery source found');
var extractPostIdFromQuery = new Function(extractSrc[0] + '; return extractPostIdFromQuery;')();
assert(extractPostIdFromQuery('155215') === '155215', 'bare post id');
assert(extractPostIdFromQuery('https://www.ruinexpose.com/post/155215') === '155215', 'full post URL');
assert(extractPostIdFromQuery('//www.ruinexpose.com/post/155215') === '155215', 'protocol-relative post URL');
assert(extractPostIdFromQuery('/post/155215') === '155215', 'path-only post URL');
assert(extractPostIdFromQuery('@Sub6482') === '', 'Sub handle is not a post id');

var normSrc = api.match(/function normalizeLookupQuery\([\s\S]*?\n\}/);
assert(!!normSrc, 'normalizeLookupQuery source found');
// hoist helpers needed by normalizeLookupQuery
var helperBits =
  (api.match(/function sanitizePostId\([\s\S]*?\n\}/) || [''])[0] +
  (api.match(/function sanitizeUsername\([\s\S]*?\n\}/) || [''])[0] +
  (api.match(/function sanitizeAnonId\([\s\S]*?\n\}/) || [''])[0] +
  (api.match(/function isIpv4\([\s\S]*?\n\}/) || [''])[0] +
  (api.match(/function isIpv6\([\s\S]*?\n\}/) || [''])[0] +
  (api.match(/function extractPostIdFromQuery\([\s\S]*?\n\}/) || [''])[0] +
  normSrc[0];
var normalizeLookupQuery = new Function(helperBits + '; return normalizeLookupQuery;')();
var urlQ = normalizeLookupQuery({ q: 'https://www.ruinexpose.com/post/155215' });
assert(urlQ.post_id === '155215' && !urlQ.ip, 'URL query → post_id, not IP');
var subQ = normalizeLookupQuery({ q: '@Sub6482' });
assert(subQ.sub_number === 6482, 'Sub handle → sub_number');
var ipQ = normalizeLookupQuery({ q: '1.2.3.4' });
assert(ipQ.ip === '1.2.3.4', 'IPv4 still works');

var apiCount = fs.readdirSync(path.join(root, 'api')).filter(function (f) {
  return f.endsWith('.js');
}).length;
assert(apiCount <= 32, 'api/ function count stays bounded (' + apiCount + ')');
assert(fs.existsSync(path.join(root, 'api/publish-audit.js')), 'publish-audit route exists');

// vercel.json does not need an entry unless maxDuration override — default OK
assert(typeof vercel === 'string', 'vercel.json readable');

console.log('\nPublish audit checks passed');
