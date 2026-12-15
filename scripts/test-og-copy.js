#!/usr/bin/env node
'use strict';
/** Unit checks for OG title/description sanitization (stories + normal posts). */
var og = require('../api/og.js');

function fail(msg) {
  console.error('FAIL ·', msg);
  process.exit(1);
}
function pass(msg) {
  console.log('PASS ·', msg);
}
function assertTrue(cond, msg) {
  if (!cond) fail(msg);
  pass(msg);
}

assertTrue(typeof og.humanPostCopy === 'function', 'humanPostCopy exported');

var storyDesc =
  '{"kind":"story","overlay":{"text":"fag alex italian passion slut","x":0.5,"y":0.4,"scale":0.95}}';
var story = og.humanPostCopy({ title: 'Story', description: storyDesc });
assertTrue(story.rawTitle === 'fag alex italian passion slut', 'story title uses overlay text');
assertTrue(story.rawDesc === 'fag alex italian passion slut', 'story desc uses overlay text');
assertTrue(story.rawDesc.indexOf('owner_hash') < 0, 'story desc does not leak JSON keys');

var normal = og.humanPostCopy({
  title: 'Spanish fag exposed',
  description: 'Tlg: https://t.me/+example'
});
assertTrue(normal.rawTitle === 'Spanish fag exposed', 'normal title preserved');
assertTrue(normal.rawDesc.indexOf('Tlg:') === 0, 'normal description preserved');

var junk = og.humanPostCopy({ title: 'Hello', description: '{"not":"a story"}' });
assertTrue(junk.rawTitle === 'Hello', 'unknown JSON keeps title');
assertTrue(junk.rawDesc === '', 'unknown JSON description cleared');

assertTrue(og.isStoryPost({ tags: ['__story__'] }) === true, 'detects story tag');
assertTrue(og.isIndexablePost({ id: 1, tags: ['__story__'] }) === false, 'stories not indexable');
assertTrue(og.isIndexablePost({ id: 2, tags: ['exposed'] }) === true, 'normal posts indexable');

console.log('OK · og copy tests');
