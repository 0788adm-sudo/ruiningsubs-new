#!/usr/bin/env node
'use strict';

var fs = require('fs');
var path = require('path');
var assert = require('assert');

var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var client = fs.readFileSync(path.join(root, 'randomcam.js'), 'utf8');
var src = html + '\n' + client;
var migration = fs.readFileSync(path.join(root, 'migrations/20261213_randomcam.sql'), 'utf8');
var turnApi = fs.readFileSync(path.join(root, 'api/randomcam-turn.js'), 'utf8');
var vercel = fs.readFileSync(path.join(root, 'vercel.json'), 'utf8');
var flag = require(path.join(root, 'lib/randomcam/enabled.js'));

assert(html.includes('id="panel-randomcam"'), 'panel-randomcam exists');
assert(html.includes('id="rc-age-gate"'), 'RandomCam 18+ gate');
assert(html.includes('id="rc-paused-gate"'), 'RandomCam paused gate');
assert(html.includes('id="rc-report"'), 'Report button');
assert(src.includes("rpc('randomcam_join'"), 'join RPC wired');
assert(src.includes("rpc('randomcam_next'"), 'next RPC wired');
assert(src.includes("rpc('randomcam_report'"), 'report RPC wired');
assert(src.includes('/api/randomcam-turn'), 'TURN API client call');
assert(src.includes('RC_ALLOW_GUESTS=true'), 'guest mode on for cold start');
assert(src.includes('sendChatPayload'), 'chat DC + realtime broadcast');
assert(src.includes("event:'chat'"), 'realtime chat listener');
assert(src.includes("event:'sdp'"), 'realtime sdp listener');
assert(src.includes('randomcam_leave'), 'leave before rejoin clears zombies');
assert(src.includes('/api/randomcam'), 'randomcam API client call');
assert(src.includes('pendingIce'), 'ICE candidate buffer before remote SDP');
assert(src.includes('enqueueSignal'), 'serialized signaling queue');
assert(src.includes('sessionStorage.getItem(\'rs_rc_guest\')'), 'per-tab guest id');
assert(html.includes('id="rc-lobby-count"'), 'lobby people counter');
assert(html.includes('rc-icon-btn'), 'icon control buttons');
assert(src.includes('action:\'lobby\''), 'client polls lobby counts');
var api = fs.readFileSync(path.join(root, 'api/randomcam.js'), 'utf8');
assert(api.includes('matchLooksAlive'), 'server drops zombie matches');
assert(api.includes('offer_sdp=is.null'), 'purge matches with no offer');
assert(api.includes('answer_sdp=is.null'), 'purge half-open matches');
assert(api.includes('async function lobbyCounts'), 'lobbyCounts API helper');
assert(api.includes("action === 'lobby'"), 'lobby action endpoint');
assert(api.includes('pairs * 2'), 'live count includes people in active calls');
assert(api.includes('connected: online'), 'lobby returns connected total');
assert(api.includes('AbortController'), 'sb fetch abort/timeout');
assert(api.includes('count=exact'), 'lobby uses exact counts not full table scan');
assert(api.includes('maybePurge'), 'stale purge is throttled');
assert(!/async function lobbyCounts\(\)[\s\S]{0,200}maybePurge|async function lobbyCounts\(\)[\s\S]{0,200}purgeStale/.test(api), 'lobby counts skip purge');
assert(src.includes('setInterval(refreshLobby,12000)'), 'idle lobby poll stays 12s');
assert(src.includes('document.hidden'), 'lobby/status polls skip or slow when tab hidden');
assert(src.includes('scheduleStatusPoll'), 'status poll uses adaptive scheduler');
assert(src.includes('return hidden ? 8000 : 2000') || src.includes('hidden ? 8000 : 2000'), 'searching status poll stays 2s when visible');
assert(src.includes('rc.match) return hidden ? 12000 : 6000') || src.includes('hidden ? 12000 : 6000'), 'matched status poll slows to 6s');
assert(!src.includes('setInterval(pollStatus,700)'), 'old 700ms status poll removed');
assert(!src.includes('setInterval(pollStatus,2000)'), 'fixed 2s status interval replaced');
assert(src.includes('p_candidates'), 'guest ICE candidates are batched');
assert(api.includes('body.candidates'), 'API accepts batched ICE candidates');
assert(src.includes('RTCPeerConnection'), 'native WebRTC');
assert(!src.includes('RC_COMING_SOON=true'), 'coming-soon gate removed');
assert(flag.RANDOM_CAM_ENABLED === false, 'RandomCam is paused');
assert(html.includes('window.RANDOM_CAM_ENABLED=false'), 'client pause flag');
assert(api.includes('RANDOM_CAM.RANDOM_CAM_ENABLED'), 'API reads pause flag');
assert(turnApi.includes('RANDOM_CAM.RANDOM_CAM_ENABLED'), 'TURN API reads pause flag');
assert(fs.existsSync(path.join(root, 'api/randomcam.js')), 'randomcam guest API exists');
assert(!/openrelay\.metered\.ca/.test(client), 'no metered openrelay TURN');

assert(migration.includes('CREATE TABLE IF NOT EXISTS public.waiting_queue'), 'waiting_queue');
assert(migration.includes('CREATE TABLE IF NOT EXISTS public.active_matches'), 'active_matches');
assert(migration.includes('randomcam_join'), 'randomcam_join RPC');
assert(migration.includes('randomcam_next'), 'randomcam_next RPC');
assert(migration.includes('ENABLE ROW LEVEL SECURITY'), 'RLS');

assert(turnApi.includes('rtc.live.cloudflare.com'), 'Cloudflare TURN endpoint');
assert(turnApi.includes('CF_TURN_TOKEN_ID'), 'TURN key env');
assert(turnApi.includes('stun:stun.cloudflare.com:3478'), 'STUN fallback');

assert(vercel.includes('/randomcam'), 'vercel route');
assert(vercel.includes('api/randomcam-turn.js'), 'vercel function config');

require('child_process').execFileSync(process.execPath, ['--check', path.join(root, 'api/randomcam-turn.js')], {
  stdio: 'inherit',
});
require('child_process').execFileSync(process.execPath, ['--check', path.join(root, 'api/randomcam.js')], {
  stdio: 'inherit',
});
require('child_process').execFileSync(process.execPath, ['--check', path.join(root, 'randomcam.js')], {
  stdio: 'inherit',
});

console.log('test-randomcam-smoke: ok');
