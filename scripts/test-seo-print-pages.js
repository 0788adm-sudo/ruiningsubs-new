#!/usr/bin/env node
'use strict';
/**
 * Homepage metadata and crawlable print SEO pages.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var sitemap = fs.readFileSync(path.join(root, 'api/sitemap.js'), 'utf8');
var robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

var title = 'RuiningSubs | Public Exposure, Findom &amp; Custom Prints';
var desc = 'Public exposure, financial domination, and custom printed humiliation photos. Send tributes, play games, and get your exposure printed.';
assert(html.includes('<title>' + title + '</title>'), 'homepage title updated');
assert(html.includes(desc), 'homepage description updated');
assert(html.includes('property="og:title" content="' + title + '"'), 'homepage Open Graph title');
assert(html.includes('name="twitter:title" content="' + title + '"'), 'homepage Twitter title');
assert(html.includes('property="og:image" content="https://www.ruinexpose.com/icon-512.png"'), 'homepage Open Graph image');
assert(app.includes("DEFAULT_DOC_TITLE='RuiningSubs | Public Exposure, Findom & Custom Prints'"), 'SPA default title matches homepage');
assert(app.includes('function applySectionSeoMeta'), 'SPA section metadata helper');

var pages = [
  ['public-exposure-printing', 'Public exposure printing', 'public exposure printing'],
  ['custom-exposure-prints', 'Custom exposure prints', 'custom humiliation prints'],
  ['print-your-humiliation', 'Print your humiliation', 'Print exposure photos'],
  ['public-ruin-photos', 'Public ruin photos', 'public ruin prints']
];

pages.forEach(function (page) {
  var slug = page[0];
  var file = path.join(root, slug, 'index.html');
  assert(fs.existsSync(file), slug + ' page exists');
  var body = fs.readFileSync(file, 'utf8');
  assert(body.includes('<h1>' + page[1] + '</h1>'), slug + ' has a unique H1');
  assert(body.toLowerCase().includes(page[2].toLowerCase()), slug + ' targets its keyword');
  assert(body.includes('name="description"'), slug + ' has a meta description');
  assert(body.includes('property="og:title"'), slug + ' has Open Graph title');
  assert(body.includes('href="/print"') || body.includes('href="/wall"'), slug + ' links into the site');
  assert(body.includes('18+'), slug + ' marks the page adults only');
  assert(sitemap.includes("'/" + slug + "'"), slug + ' is in the sitemap');
  assert(robots.includes('Allow: /' + slug), slug + ' is allowed in robots.txt');
  var sources = (vercel.rewrites || []).map(function (r) { return r.source; });
  assert(sources.indexOf('/' + slug) >= 0, slug + ' has a Vercel rewrite');
});

console.log('\nOK · seo-print-pages');
