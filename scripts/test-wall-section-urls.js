#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
var sitemap = fs.readFileSync(path.join(root, 'api/sitemap.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('function wallFilterPathSlug'), 'wallFilterPathSlug helper');
assert(app.includes('function wallFilterFromPathSlug'), 'wallFilterFromPathSlug helper');
assert(app.includes('function wallSectionPath'), 'wallSectionPath helper');
assert(app.includes('function syncWallFilterRoute'), 'syncWallFilterRoute helper');

assert(app.includes("if(f==='tasks') return 'games'"), 'tasks → /wall/games');
assert(app.includes("if(f==='normal') return 'posts'"), 'normal → /wall/posts');
assert(app.includes("if(f==='id_pea') return 'id-pea'"), 'id_pea → /wall/id-pea');
assert(app.includes("if(f==='text') return 'confessions'"), 'text → /wall/confessions');
assert(app.includes("if(f==='prints') return 'prints'"), 'prints → /wall/prints');
assert(app.includes("if(f==='videos') return 'videos'"), 'videos → /wall/videos');

assert(app.includes("if(slug==='games'||slug==='tasks'||slug==='roulette') return 'tasks'"), 'path games → tasks filter');
assert(app.includes("if(slug==='posts'||slug==='post'||slug==='normal'"), 'path posts → normal filter');
assert(app.includes("if(slug==='confessions'||slug==='confession'"), 'path confessions → text filter');

assert(app.includes("function setWallFilter(f, opts)"), 'setWallFilter accepts opts');
assert(app.includes('syncWallFilterRoute(f,{replace:!!opts.replace})'), 'setWallFilter syncs URL');
assert(app.includes('skipRoute'), 'skipRoute option for route restore');

assert(app.includes('/wall/games'), 'applyLocationRoute documents /wall/games');
assert(app.includes('wallFiltRoute=wallFilterFromPathSlug(wallSub)'), 'route applies wall subsection');
assert(app.includes('Deep link wins over localStorage'), 'URL preferred on cold load');

assert(vercel.includes('"/wall/:section"'), 'vercel rewrite for /wall/:section');
assert(vercel.includes('"/wall/:section/"'), 'vercel rewrite for /wall/:section/');
assert(/\"source\":\s*\"\/wall\/:section\"/.test(vercel), 'vercel headers/rewrite source /wall/:section');

assert(sitemap.includes("path: '/wall/games'"), 'sitemap wall/games');
assert(sitemap.includes("path: '/wall/posts'"), 'sitemap wall/posts');
assert(sitemap.includes("path: '/wall/confessions'"), 'sitemap wall/confessions');
assert(sitemap.includes("path: '/wall/prints'"), 'sitemap wall/prints');
assert(sitemap.includes("path: '/wall/id-pea'"), 'sitemap wall/id-pea');

console.log('\nWall section URL checks passed');
