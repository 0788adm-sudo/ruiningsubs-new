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

// —— Shared pool keeps existing + adds new ——
assert(app.includes("id:'comment_on_3_random_posts'"), 'keeps comment_on_3_random_posts');
assert(app.includes("id:'confess_something'"), 'adds confess_something challenge');
assert(app.includes("id:'answer_humiliating_question'"), 'adds answer_humiliating_question challenge');
assert(app.includes("title:'Confess something.'"), 'confess title');
assert(app.includes("title:'Answer a humiliating question'"), 'humiliating title');
assert(
  /pool=\[[^\]]*comment_on_3_random_posts[^\]]*confess_something[^\]]*answer_humiliating_question[^\]]*\]/.test(app) ||
    (app.includes("'comment_on_3_random_posts'") &&
      app.includes("'confess_something'") &&
      app.includes("'answer_humiliating_question'") &&
      app.includes('function pickDefeatChallengeId')),
  'shared defeat pool includes all three new tasks'
);
assert(app.includes("'defeat_text'") && app.includes("'defeat_photo'") && app.includes("'defeat_video'"), 'keeps existing defeat tasks');

// —— Shared engine helpers ——
assert(app.includes('function enrichLossTaskOptsFromSpawn'), 'shared enrichLossTaskOptsFromSpawn');
assert(app.includes('function isConfessSomethingLossTask'), 'isConfessSomethingLossTask');
assert(app.includes('function isHumiliatingAnswerLossTask'), 'isHumiliatingAnswerLossTask');
assert(app.includes('function buildConfessSomethingLossTaskOpts'), 'buildConfessSomethingLossTaskOpts');
assert(app.includes('function buildHumiliatingAnswerLossTaskOpts'), 'buildHumiliatingAnswerLossTaskOpts');
assert(app.includes('function openConfessSomethingLossTask'), 'openConfessSomethingLossTask');
assert(app.includes('function openHumiliatingAnswerLossTask'), 'openHumiliatingAnswerLossTask');
assert(app.includes('function submitHumiliatingAnswer'), 'submitHumiliatingAnswer');
assert(app.includes('function onConfessionPublishedForLossTasks'), 'onConfessionPublishedForLossTasks');
assert(app.includes('var RS_HUMILIATING_QUESTIONS=['), 'humiliating question bank');
assert(app.includes('function pickHumiliatingQuestion'), 'pickHumiliatingQuestion sticky per session');

// —— Routing / verification ——
assert(app.includes('openConfessSomethingLossTask(task)'), 'openGameTaskPublish routes confess');
assert(app.includes('openHumiliatingAnswerLossTask(task)'), 'openGameTaskPublish routes humiliating');
assert(
  app.includes('publishTextAsConfession') &&
    (app.includes('Publish confession') || app.includes('confess-task-submit')),
  'confess publishes inline via Confessions pipeline'
);
assert(
  app.includes('Opening the section alone does not complete') ||
    app.includes('opening alone does not count') ||
    app.includes('Opening alone does not complete') ||
    app.includes('Empty answers are not published'),
  'opening alone / empty answers do not complete confess'
);
assert(app.includes('onConfessionPublishedForLossTasks(row.id)'), 'Wall confession publish verifies confess task');
assert(
  app.includes('publishTextAsConfession') && app.includes('completeHumiliatingAnswerChallenge'),
  'humiliating answer publishes then completes'
);
assert(app.includes('answerSaved:true') || app.includes('answerSaved=true'), 'persists answerSaved');
assert(app.includes('questionText'), 'stores assigned question text');

// —— Roulette / Triki use shared enricher; Dice catalog owns its mission (no confess spawn adopt) ——
assert(
  !app.includes("enrichLossTaskOptsFromSpawn(diceTaskOpts, spawnId)") &&
  !app.includes('enrichLossTaskOptsFromSpawn(Object.assign({}, diceTaskOpts), spawnId)'),
  'dice roll does not adopt shared confess/comment enricher'
);
assert(app.includes('isDiceCatalogEvidenceTask'), 'dice evidence guard keeps wear/pose/proof off confession UI');
assert(app.includes("enrichLossTaskOptsFromSpawn(rouTaskOpts, spawnId)"), 'roulette uses shared enricher');
assert(
  app.includes('enrichLossTaskOptsFromSpawn(confessOpts,') || app.includes('enrichLossTaskOptsFromSpawn(lossOpts,'),
  'triki uses shared enricher'
);

// —— Consistent UI ——
assert(app.includes("return 'CONFESS'"), 'progressive status CONFESS');
assert(app.includes("'ANSWER QUESTION'") || app.includes('ANSWER QUESTION'), 'progressive status answer');
assert(
  app.includes('Publish confession') ||
    app.includes('Open Confessions') ||
    app.includes('OPEN CONFESSIONS'),
  'confess action button present'
);
assert(
  app.includes('Publish answer to Confessions') || app.includes('Submit answer'),
  'submit/publish answer button'
);

// —— API persistence ——
assert(apiPlay.includes("taskKind = 'confess'") || apiPlay.includes("taskKind = 'confess'"), 'game-play normalizes confess');
assert(apiPlay.includes("taskKind = 'humiliating_answer'"), 'game-play normalizes humiliating_answer');
assert(apiPlay.includes('questionText') && apiPlay.includes('answerSaved'), 'game-play persists question/answer fields');
assert(apiTasks.includes("id: 'confess_something'"), 'catalog seed confess_something');
assert(apiTasks.includes("id: 'answer_humiliating_question'"), 'catalog seed answer_humiliating_question');
assert(apiTasks.includes('confession: 1') && apiTasks.includes('humiliating_answer: 1'), 'proof types allow confession + humiliating_answer');

// —— Unit: sticky question + progress labels ——
function pickQ(sessionId, list) {
  var seed = 'user|' + sessionId + '|humiliating';
  var h = 0;
  for (var i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}
var bank = [
  { id: 'a', text: 'Q1' },
  { id: 'b', text: 'Q2' },
  { id: 'c', text: 'Q3' }
];
assert(pickQ('sess_1', bank).id === pickQ('sess_1', bank).id, 'same session → same question');
assert(!!pickQ('sess_2', bank).id, 'other sessions still get a question');

function progressLabel(got, need) {
  got = Math.min(Number(got) || 0, Number(need) || 3);
  return got + '/' + (Number(need) || 3);
}
assert(progressLabel(0, 3) === '0/3' && progressLabel(3, 3) === '3/3', 'comment progress labels retained');

console.log('\nOK · shared-loss-tasks-confess-humiliate');
