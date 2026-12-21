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

var hub = fs.readFileSync(path.join(root, 'exposure-hub', 'index.html'), 'utf8');
assert(hub.includes('<title>Exposure Hub | Public Exposure Alternative</title>'), 'exposure hub title');
assert(hub.includes('Looking for Exposure Hub? Check RuiningSubs for public exposure, findom, and custom prints.'), 'exposure hub description');
assert(hub.includes('<h1>Exposure Hub</h1>'), 'exposure hub H1');
assert(hub.includes('https://exposurehub.net'), 'exposure hub names the searched site');
assert(hub.includes('Go to RuiningSubs'), 'exposure hub has the homepage button');
assert(hub.includes('href="/"'), 'exposure hub button goes to the homepage');
assert(!/http-equiv=["']refresh["']/i.test(hub) && !/setTimeout\([\s\S]{0,80}location/.test(hub), 'exposure hub does not auto-redirect');
assert(hub.includes('property="og:title"'), 'exposure hub has Open Graph tags');
assert(sitemap.includes("'/exposure-hub'"), 'exposure hub is in the sitemap');
assert(robots.includes('Allow: /exposure-hub'), 'exposure hub is allowed in robots.txt');
assert((vercel.rewrites || []).some(function (r) { return r.source === '/exposure-hub'; }), 'exposure hub has a Vercel rewrite');

var landings = [
  ['exposurehub', 'Exposure Hub | Public Exposure Alternative', 'Exposure Hub', 'https://exposurehub.net', 'Looking for public exposure? Check RuiningSubs.'],
  ['exposedsissy', 'Exposed Sissy | Public Exposure', 'Exposed Sissy', 'https://exposedsissy.org', 'Looking for sissy exposure? Check RuiningSubs.'],
  ['sissy-exposure', 'Sissy Exposure | Public Exposure', 'Sissy Exposure', 'https://sissy-exposure.com', 'Looking for sissy exposure content? Check RuiningSubs.'],
  ['exxxposed', 'Exxxposed | Public Exposure Alternative', 'Exxxposed', 'https://exxxposed.net', 'Looking for public exposure content?']
];
landings.forEach(function (page) {
  var slug = page[0];
  var body = fs.readFileSync(path.join(root, slug, 'index.html'), 'utf8');
  assert(body.includes('<title>' + page[1] + '</title>'), slug + ' title');
  assert(body.includes('<h1>' + page[2] + '</h1>'), slug + ' H1');
  assert(body.includes(page[3]), slug + ' names the searched site');
  assert(body.includes(page[4]), slug + ' keeps the requested line');
  if (slug === 'exxxposed') {
    assert(body.includes('content="Exxxposed https://exxxposed.net - Looking for public exposure? Check RuiningSubs."'), 'exxxposed description');
    assert(body.includes('Check RuiningSubs.'), 'exxxposed keeps the closing line');
  }
  assert(body.includes('Go to RuiningSubs') && body.includes('href="/"'), slug + ' button goes home');
  assert(!/http-equiv=["']refresh["']/i.test(body), slug + ' does not auto-redirect');
  assert(body.includes('property="og:title"'), slug + ' has Open Graph tags');
  assert(sitemap.includes("'/" + slug + "'"), slug + ' is in the sitemap');
  assert(robots.includes('Allow: /' + slug), slug + ' is allowed in robots.txt');
  assert((vercel.rewrites || []).some(function (r) { return r.source === '/' + slug; }), slug + ' has a Vercel rewrite');
});

console.log('\nOK · seo-print-pages');
