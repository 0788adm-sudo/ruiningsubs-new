#!/usr/bin/env node
'use strict';
var fs=require('fs');
var path=require('path');
var root=path.join(__dirname,'..');
var html=fs.readFileSync(path.join(root,'index.html'),'utf8');
var build=JSON.parse(fs.readFileSync(path.join(root,'build.json'),'utf8'));
var appPath=path.join(root,'app.'+build.build+'.js');
var app=fs.readFileSync(fs.existsSync(appPath)?appPath:path.join(root,'app.js'),'utf8');
var spa=html+'\n'+app;
function assert(cond,msg){ if(!cond){ console.error('FAIL:',msg); process.exit(1);} console.log('PASS ·',msg); }

assert(/\.feat-carousel\{[^}]*overflow:hidden/.test(html), 'Spotlight carousel overflow hidden (no iOS scroll-snap steal)');
assert(html.includes('touch-action:pan-y'), 'Spotlight / galleries prefer vertical pan');
assert(html.includes('feat-nav') && html.includes('feat-prev') && html.includes('feat-next'), 'Spotlight prev/next arrow buttons');
assert(spa.includes('function featCarouselStep') && spa.includes('function featCarouselGo'), 'Spotlight arrow step helpers');
assert(html.includes('feat-track'), 'Spotlight uses transform track');
assert(!/\.feat-carousel\{[^}]*overflow-x:auto/.test(html), 'Legacy overflow-x:auto carousel removed');
assert(!/\.feat-carousel\{[^}]*scroll-snap-type:x mandatory/.test(html), 'Legacy scroll-snap-x removed from Spotlight');
assert(spa.includes('featCarouselStep(-1') && spa.includes('featCarouselStep(1'), 'Arrow onclick wires step helpers');
assert(spa.includes('function featDragTransform'), 'Phone Spotlight drag follows the finger');
assert(spa.includes('featFinishDrag'), 'Phone Spotlight snaps after a drag');
assert(spa.includes("addEventListener('pointermove'"), 'Spotlight uses pointer drag');
assert(html.includes('.feat-track.feat-dragging{transition:none}'), 'Dragging disables snap animation');
assert(spa.includes('__featSwipeUntil'), 'Swipe still blocks accidental post opens');
assert(spa.includes('e.target!==box'), 'Bubbled image lostpointercapture does not cancel the drag');

console.log('\nSpotlight arrow / drag-swipe checks passed');
