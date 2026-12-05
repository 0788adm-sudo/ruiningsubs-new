#!/usr/bin/env node
/**
 * Explore static map preview + Open Map location directory.
 * Guards: no live polling, continent directory, real totals, lazy country lists.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL · ' + msg);
    process.exit(1);
  }
  console.log('PASS · ' + msg);
}

function extractFn(name) {
  var re = new RegExp('function\\s+' + name + '\\s*\\(');
  var m = re.exec(html);
  if (!m) {
    console.error('FAIL · missing function ' + name);
    process.exit(1);
  }
  var start = m.index;
  var i = html.indexOf('{', start);
  var depth = 0;
  for (; i < html.length; i++) {
    var ch = html[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return html.slice(start, i + 1);
    }
  }
  throw new Error('unclosed function ' + name);
}

assert(html.indexOf('id="explore-map-preview"') >= 0, 'Explore map preview kept');
assert(html.indexOf('btn-explore-open-map') >= 0, 'Open Map button kept');
assert(html.indexOf('id="map-dir-total"') >= 0, 'directory total counter');
assert(html.indexOf('id="map-dir-search"') >= 0, 'directory search input');
assert(html.indexOf('id="map-dir-continents"') >= 0, 'continent sections container');
assert(html.indexOf('Location directory') >= 0, 'Open Map opens location directory');
assert(html.indexOf('Add your location') >= 0, 'add-location form preserved');
assert(html.indexOf('id="map-city"') >= 0 && html.indexOf('saveMapPin') >= 0, 'pin registration preserved');

assert(html.indexOf('Continuous live polling removed') >= 0, 'live polling explicitly disabled');
assert(/function startPinPolling\(\)\{\s*\/\/ no-op/.test(html) || html.indexOf('map is a static preview') >= 0, 'startPinPolling is no-op');
assert(html.indexOf('setInterval(function(){\n      pullPins()') < 0, 'no setInterval pullPins loop body');
assert(html.indexOf('PREVIEW_MAX_MARKERS') >= 0, 'preview marker cap');
assert(html.indexOf('PINS_CACHE_TTL_MS') >= 0, 'pin pull cache TTL');
assert(html.indexOf('buildDirectoryAgg') >= 0, 'aggregated continent/country totals');
assert(html.indexOf('DIR_PAGE_SIZE') >= 0, 'paginated location lists');
assert(html.indexOf('North America') >= 0 && html.indexOf('South America') >= 0, 'continent labels present');
assert(html.indexOf('Europe') >= 0 && html.indexOf('Oceania') >= 0, 'Europe and Oceania present');

// Explore preview must not heal-geocode on every visit
assert(/pullPins\(\{force:!!opts\.force, heal:false\}\)/.test(html), 'preview pull skips heal');

// Visibility / pull-refresh must not force map re-fetch
assert(app.indexOf('Static map preview — skip force re-pull') >= 0 || app.indexOf('do not re-fetch on tab focus') >= 0, 'app.js skips focus/pull map refresh');
assert(app.indexOf("if(typeof refreshExploreMapPreview==='function') refreshExploreMapPreview();\n      }catch(e){}\n      try{\n        var se=document.scrollingElement") < 0, 'clearExploreSearch no longer refreshes map');

// Behavioral: continent classification from real country names (no invented pins)
var api = new Function(
  extractFn('titleCasePlace') +
    '\n' +
    extractFn('continentForPin') +
    '\n' +
    extractFn('countryLabelForPin') +
    '\n' +
    extractFn('sanitizePlaceText') +
    '\n' +
    (function () {
      var m = html.match(/var COUNTRY_TO_CONTINENT=\{[\s\S]*?\};/);
      assert(m, 'COUNTRY_TO_CONTINENT block');
      return m[0];
    })() +
    '\n' +
    'return {continentForPin:continentForPin, countryLabelForPin:countryLabelForPin};'
)();
assert(html.indexOf('pinsHydrated') >= 0, 'explore meta waits for pin hydration');

assert(api.continentForPin({ country: 'Colombia', city: 'Bogota', lat: 4.6, lng: -74.1 }) === 'south_america', 'Colombia → South America');
assert(api.continentForPin({ country: 'United States', city: 'Miami', lat: 25.7, lng: -80.2 }) === 'north_america', 'US → North America');
assert(api.continentForPin({ country: 'Germany', city: 'Berlin', lat: 52.5, lng: 13.4 }) === 'europe', 'Germany → Europe');
assert(api.continentForPin({ country: 'Japan', city: 'Tokyo', lat: 35.6, lng: 139.7 }) === 'asia', 'Japan → Asia');
assert(api.continentForPin({ country: 'Nigeria', city: 'Lagos', lat: 6.5, lng: 3.4 }) === 'africa', 'Nigeria → Africa');
assert(api.continentForPin({ country: 'Australia', city: 'Sydney', lat: -33.8, lng: 151.2 }) === 'oceania', 'Australia → Oceania');
assert(api.countryLabelForPin({ country: 'Brazil', city: 'Sao Paulo' }) === 'Brazil', 'country label uses recorded country');

// Core pin helpers still present
['resolveMapPinUser', 'geocodePlace', 'pickGeocodeFeature', 'healMisplacedPins', 'pinUserKey', 'markerLatLng', 'saveMapPin'].forEach(function (n) {
  assert(html.indexOf(n) >= 0, 'kept ' + n);
});

console.log('OK · explore static map + location directory');
