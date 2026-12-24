#!/usr/bin/env node
'use strict';
/**
 * Christmas Spotlight for pinned post 694883:
 * first place through the Christmas window, candy-cane frame, and the
 * caption "The biggest loser of the year."
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appPath = path.join(root, 'app.' + build.build + '.js');
var app = fs.readFileSync(fs.existsSync(appPath) ? appPath : path.join(root, 'app.js'), 'utf8');
var og = fs.readFileSync(path.join(root, 'api', 'og.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
  console.log('PASS ·', msg);
}

assert(html.indexOf(build.build) >= 0, 'index references current build');
assert(app.indexOf("CHRISTMAS_SPOTLIGHT_POST_ID='694883'") >= 0, 'Christmas spotlight targets post 694883');
assert(app.indexOf("CHRISTMAS_SPOTLIGHT_TITLE='The biggest loser of the year.'") >= 0, 'Christmas caption is set');
assert(app.indexOf("CHRISTMAS_SPOTLIGHT_UNTIL=Date.parse('2026-12-27T05:00:00.000Z')") >= 0, 'Christmas window ends after 26 Dec 2026 Bogota');
assert(app.indexOf('featuredList.unshift(xmasItem)') >= 0, 'post 694883 is moved to first place in Spotlight');
assert(app.indexOf("christmas-spotlight") >= 0, 'Spotlight slide gets the Christmas class');
assert(app.indexOf('safeCardTitle=christmasSpotlightTitle(p.id, safeCardTitle)') >= 0, 'card title uses the Christmas caption');
assert(app.indexOf("detailXmas?' christmas-spotlight'") >= 0, 'post detail gets the Christmas frame');
assert(html.indexOf('#featured-slot .feat-slide.christmas-spotlight .featured-wrap') >= 0, 'Christmas frame CSS wraps the Spotlight card');
assert(html.indexOf('repeating-linear-gradient(135deg,#c41e3a') >= 0, 'Christmas frame uses red, cream, and green stripes');
assert(og.indexOf("rawTitle = 'The biggest loser of the year.'") >= 0, 'shared post preview uses the Christmas caption');
assert(og.indexOf("String(post.id) === '694883'") >= 0, 'OG override is limited to post 694883');

var until = Date.parse('2026-12-27T05:00:00.000Z');
assert(Date.now() < until, 'Christmas window is still open on this run');

console.log('\nChristmas Spotlight 694883 checks passed');
