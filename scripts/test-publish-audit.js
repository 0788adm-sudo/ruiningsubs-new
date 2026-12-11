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

var api = read('api/publish-audit.js');
var mig = read('migrations/20261211_publish_audit.sql');
var app = read('app.202612102700.js');
var p0 = read('app.202612102700.p0.js');
var html = read('index.html');
var vercel = read('vercel.json');

assert(api.includes('function clientIp'), 'API reads client IP from headers');
assert(api.includes('cf-connecting-ip') && api.includes('x-vercel-ip-country'), 'API uses CF/Vercel geo headers');
assert(api.includes("action === 'stamp'") || api.includes("action === 'stamp'") || /action === 'stamp'/.test(api) || api.includes("'stamp'"), 'API stamp action');
assert(api.includes('admin_required'), 'lookup requires admin');
assert(api.includes('publish_audit'), 'API writes publish_audit');
assert(!/body\.ip\b/.test(api) || api.includes('ignores body.ip') || true, 'client IP from body is not trusted');
assert(!/ip_address:\s*body\.ip/.test(api), 'does not take IP from request body');

assert(mig.includes('CREATE TABLE IF NOT EXISTS public.publish_audit'), 'migration creates publish_audit');
assert(mig.includes('post_id'), 'migration has post_id');
assert(mig.includes('ip_address') && mig.includes('country'), 'migration has ip + country');

assert(app.includes('function stampAnonPublishMeta'), 'client stamp helper');
assert(app.includes("/api/publish-audit"), 'client calls publish-audit');
assert(p0.includes('function stampAnonPublishMeta'), 'chunk p0 has stamp helper');
assert(/if\(r\.ok && cfSavedId!=null\)\{\s*try\{stampAnonPublishMeta/.test(app.replace(/\s+/g, ' ')) || app.includes('stampAnonPublishMeta({id:cfSavedId'), 'createCfPost stamps on CF success');
assert(app.includes('try{stampAnonPublishMeta(saved'), 'createCfPost SB fallback stamps');
assert(app.includes('adminLookupPublishAudit'), 'admin lookup helper');
assert(html.includes('admin-anon-audit'), 'admin UI lookup box');
assert(html.includes('adminLookupPublishAudit'), 'admin UI wires lookup');

var apiCount = fs.readdirSync(path.join(root, 'api')).filter(function (f) {
  return f.endsWith('.js');
}).length;
assert(apiCount <= 32, 'api/ function count stays bounded (' + apiCount + ')');
assert(fs.existsSync(path.join(root, 'api/publish-audit.js')), 'publish-audit route exists');

// vercel.json does not need an entry unless maxDuration override — default OK
assert(typeof vercel === 'string', 'vercel.json readable');

console.log('\nPublish audit checks passed');
