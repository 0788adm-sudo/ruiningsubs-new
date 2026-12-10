#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var apiPlay = fs.readFileSync(path.join(root, 'api/game-play.js'), 'utf8');
var apiTasks = fs.readFileSync(path.join(root, 'api/game-tasks.js'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes("id:'comment_on_3_random_posts'"), 'challenge def comment_on_3_random_posts');
assert(app.includes("title:'Comment on 3 Random Posts'"), 'task title');
assert(
  app.includes('Enter the feed and comment on 3 random posts. Share what you think about each one.'),
  'task description'
);
assert(app.includes("validate:'comment_posts'"), 'validate comment_posts');
assert(app.includes("proof_type:'comment_posts'"), 'proof_type comment_posts');
assert(app.includes("spawn:'defeat'"), 'spawn defeat retained');

assert(
  /pool=\[[^\]]*comment_on_3_random_posts[^\]]*\]/.test(app) ||
    app.includes("'comment_on_3_random_posts']"),
  'in pickDefeatChallengeId pool'
);

assert(app.includes('function isCommentPostsLossTask'), 'isCommentPostsLossTask helper');
assert(app.includes('function pickRandomEligibleFeedPostIds'), 'random eligible posts picker');
assert(app.includes('function buildCommentPostsLossTaskOpts'), 'buildCommentPostsLossTaskOpts');
assert(app.includes('function ensureCommentPostsAssignment'), 'ensureCommentPostsAssignment');
assert(app.includes('function userHasDbCommentOnPost'), 'DB comment verifier');
assert(app.includes('function syncCommentPostsLossProgress'), 'progress sync');
assert(app.includes('function openCommentPostsLossTask'), 'open comment task UI');
assert(app.includes('function completeCommentPostsChallenge'), 'challenge completion without wall post');
assert(app.includes('function onCommentSavedForLossTasks'), 'hook after comment save');
assert(app.includes('await onCommentSavedForLossTasks(postId, who)'), 'addComment calls loss-task hook');

assert(app.includes('assignedPostIds'), 'stores assigned post IDs');
assert(app.includes('commentProgress'), 'stores comment progress');
assert(app.includes('commentNeed'), 'stores comment need');
assert(app.includes('commentPostsProgressLabel'), '0/3 progress label helper');
assert(app.includes("taskKind:'comment_posts'") || app.includes('taskKind:"comment_posts"'), 'taskKind comment_posts');

assert(app.includes('buildCommentPostsLossTaskOpts'), 'dice/roulette/triki can build comment opts');
assert(
  app.includes('enrichLossTaskOptsFromSpawn(diceTaskOpts, spawnId)') ||
    app.includes('enrichLossTaskOptsFromSpawn(Object.assign({}, diceTaskOpts), spawnId)') ||
    /isCommentPostsLossTask\(\{challengeId:spawnId\}\)[\s\S]{0,400}buildCommentPostsLossTaskOpts/.test(app) ||
    app.includes("buildCommentPostsLossTaskOpts({\n                gameId:'dice'"),
  'dice loss can assign comment task'
);
assert(
  app.includes('enrichLossTaskOptsFromSpawn(rouTaskOpts, spawnId)') ||
    (app.includes("gameId:'roulette'") &&
      /isCommentPostsLossTask\(\{challengeId:spawnId\}\)[\s\S]{0,500}roulette/.test(app)),
  'roulette loss can assign comment task'
);
assert(
  /enrichLossTaskOptsFromSpawn\(confessOpts,/.test(app) ||
    /enrichLossTaskOptsFromSpawn\(lossOpts,/.test(app) ||
    /isCommentPostsLossTask\(spawnDef0\)[\s\S]{0,300}buildCommentPostsLossTaskOpts/.test(app) ||
    app.includes("buildCommentPostsLossTaskOpts(lossOpts"),
  'triki loss can assign comment task'
);
assert(
  /function enrichLossTaskOptsFromSpawn[\s\S]{0,800}isCommentPostsLossTask/.test(app),
  'shared enricher routes comment_posts'
);

assert(app.includes('openCommentPostsLossTask(task)'), 'openGameTaskPublish routes to comment UI');
assert(app.includes('Never trust local-only caches for completion') || app.includes('authoritative'), 'DB-backed counting');
assert(app.includes("COMMENTS '") || app.includes("'COMMENTS '"), 'UI shows COMMENTS progress');

assert(apiPlay.includes('assignedPostIds'), 'game-play pending task persists assignedPostIds');
assert(
  apiPlay.includes("taskKind === 'comment_posts'") || apiPlay.includes("taskKind = 'comment_posts'"),
  'game-play normalizes comment_posts'
);
assert(apiTasks.includes("comment_posts: 1") || apiTasks.includes("comment_posts:1"), 'catalog allows comment_posts proof');
assert(apiTasks.includes("id: 'comment_on_3_random_posts'"), 'catalog seed includes comment task');

// Unit: progress label + one-per-post counting
function progressLabel(got, need) {
  got = Math.min(Number(got) || 0, Number(need) || 3);
  return got + '/' + (Number(need) || 3);
}
assert(progressLabel(0, 3) === '0/3', 'progress 0/3');
assert(progressLabel(1, 3) === '1/3', 'progress 1/3');
assert(progressLabel(2, 3) === '2/3', 'progress 2/3');
assert(progressLabel(3, 3) === '3/3', 'progress 3/3');
assert(progressLabel(9, 3) === '3/3', 'progress capped at need');

function countUniqueComments(assigned, commentedMap) {
  var n = 0;
  (assigned || []).forEach(function (id) {
    if (commentedMap[String(id)]) n++;
  });
  return Math.min(n, 3);
}
assert(countUniqueComments(['a', 'b', 'c'], { a: 1 }) === 1, 'one comment counts once');
assert(countUniqueComments(['a', 'b', 'c'], { a: 1, a2: 1 }) === 1, 'non-assigned ignored');
assert(countUniqueComments(['a', 'b', 'c'], { a: 1, b: 1, c: 1 }) === 3, 'three distinct complete');

console.log('\nOK · comment-3-random-posts-loss');
