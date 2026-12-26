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

assertTrue(typeof og.buildTelegramPreviewCopy === 'function', 'buildTelegramPreviewCopy exported');
var preview = og.buildTelegramPreviewCopy(
  'Sub12',
  'Finnish faggot',
  'Need humiliation. Ruin me. Phone +1 555 010 9988 telegram @someoneelse'
);
assertTrue(/publicly exposed/i.test(preview.title), 'preview title carries public exposure keyword');
assertTrue(/humiliation/i.test(preview.title), 'preview title carries humiliation keyword');
assertTrue(preview.title.indexOf('Sub12') >= 0, 'preview title keeps public handle');
assertTrue(/public exposure/i.test(preview.desc) && /humiliation/i.test(preview.desc) && /ruin/i.test(preview.desc), 'preview description carries Telegram search keywords');
assertTrue(preview.desc.indexOf('555') < 0 && preview.desc.indexOf('telegram') < 0 && preview.desc.indexOf('@someoneelse') < 0, 'preview description strips contact details');
assertTrue(/Need humiliation/i.test(preview.desc), 'preview keeps the humiliating caption');

console.log('OK · og copy tests');
