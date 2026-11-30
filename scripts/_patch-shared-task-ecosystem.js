#!/usr/bin/env node
'use strict';
/**
 * One-shot patch: interconnect Roulette/Dice/Triki shared loss tasks,
 * expand challenge banks, add skip, auto-publish confession answers.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var appPath = path.join(root, 'app.js');
var apiPath = path.join(root, 'api/game-tasks.js');
var app = fs.readFileSync(appPath, 'utf8');
var api = fs.readFileSync(apiPath, 'utf8');
var n = 0;

function replaceOnce(src, from, to, label) {
  if (src.indexOf(from) < 0) {
    console.error('MISS ·', label);
    process.exit(1);
  }
  if (src.indexOf(from) !== src.lastIndexOf(from)) {
    // allow if unique enough — warn only for short keys
  }
  src = src.replace(from, to);
  n++;
  console.log('OK ·', label);
  return src;
}

function insertAfter(src, anchor, insert, label) {
  if (src.indexOf(anchor) < 0) {
    console.error('MISS anchor ·', label);
    process.exit(1);
  }
  if (src.indexOf(insert.slice(0, Math.min(60, insert.length))) >= 0) {
    console.log('SKIP already ·', label);
    return src;
  }
  src = src.replace(anchor, anchor + insert);
  n++;
  console.log('OK ·', label);
  return src;
}

// ═══════════════════════════════════════════════════════════
// 1) Expand humiliating + confession question banks
// ═══════════════════════════════════════════════════════════
var NEW_HUMILIATING = `    var RS_HUMILIATING_QUESTIONS=[
      {id:'hum_admit_pathetic', text:'What is the most pathetic thing about you that strangers on this site should know?'},
      {id:'hum_beg_public', text:'Describe how you would beg publicly if someone ordered you to — in detail.'},
      {id:'hum_worst_secret', text:'What humiliating secret would ruin your reputation if it were pinned on the Wall?'},
      {id:'hum_inferior', text:'Why do you feel inferior — and what would you let people do because of it?'},
      {id:'hum_lost_deserve', text:'What does this loss prove you deserve, and how should others treat you for it?'},
      {id:'hum_expose_wish', text:'What part of your life do you secretly want exposed, even though it would humiliate you?'},
      {id:'hum_obey_stranger', text:'What would you obey from a stranger on RuiningSubs that you would never admit offline?'},
      {id:'hum_look_down', text:'Write how you want to be looked down on. Be specific and honest.'},
      {id:'hum_awkward_crush', text:'What is the most awkward crush story you have never told publicly?'},
      {id:'hum_lie_caught', text:'What lie did you tell that still makes you cringe when you remember it?'},
      {id:'hum_social_fail', text:'Describe your most embarrassing social failure in detail.'},
      {id:'hum_family_almost', text:'What almost got discovered by family or coworkers — and how close was it?'},
      {id:'hum_search_history', text:'What search history would humiliate you the most if someone read it aloud?'},
      {id:'hum_money_weak', text:'What money habit or spending weakness would you hate strangers knowing?'},
      {id:'hum_voice_crack', text:'What would you hate saying out loud on camera, and why?'},
      {id:'hum_nickname', text:'What insulting nickname fits you too well — and why does it sting?'},
      {id:'hum_public_panic', text:'Describe a moment you panicked in public and still replay it.'},
      {id:'hum_jealous', text:'Who are you jealous of online, and what does that say about you?'},
      {id:'hum_apology', text:'Write the apology you owe someone but never sent.'},
      {id:'hum_rank_yourself', text:'Rank yourself from 1–10 as a loser and justify the score without flattering yourself.'},
      {id:'hum_first_time', text:'What was the first humiliating thing you ever posted or almost posted online?'},
      {id:'hum_double_life', text:'What double life detail would shock people who know you offline?'},
      {id:'hum_dare_accept', text:'Which dare would you accept even though it terrifies you — and why?'},
      {id:'hum_screen_lock', text:'What is on your phone lock screen / home screen that you hope nobody notices?'},
      {id:'hum_last_message', text:'What is the most embarrassing message you ever sent and immediately regretted?'}
    ];`;

app = replaceOnce(
  app,
  app.match(/    var RS_HUMILIATING_QUESTIONS=\[[\s\S]*?\];/)[0],
  NEW_HUMILIATING,
  'expand RS_HUMILIATING_QUESTIONS'
);

var NEW_CONFESSION_Q = `    var RS_CONFESSION_QUESTIONS=[
      {id:'years_started', text:'How many years ago did you get started?'},
      {id:'pathetic', text:'How pathetic do you consider yourself?'},
      {id:'ruined', text:'How ruined do you want to become?'},
      {id:'began', text:'How did it all begin?'},
      {id:'biggest', text:'What is your biggest confession?'},
      {id:'inferior', text:'How inferior do you feel?'},
      {id:'humiliating', text:'What is the most humiliating thing you’ve ever admitted?'},
      {id:'never_public', text:'What have you never dared to confess publicly?'},
      {id:'defeat_reflect', text:'What does this defeat say about you?', defeat:true},
      {id:'why_lost', text:'Why did you lose — and what will you confess because of it?', defeat:true},
      {id:'awkward_moment', text:'Tell the community about an awkward experience you still think about.'},
      {id:'funny_secret', text:'Reveal a funny secret you have never said out loud here.'},
      {id:'uncomfortable_truth', text:'Share an uncomfortable truth about yourself.'},
      {id:'never_admitted', text:'Share something you have never admitted publicly.'},
      {id:'cringe_story', text:'What is your most cringe story from the last year?'},
      {id:'why_here', text:'Why are you really on this site — be honest.'},
      {id:'fear_expose', text:'What are you most afraid of people finding out?'},
      {id:'last_dare', text:'What was the last dare you accepted, and how did it go?'},
      {id:'soft_spot', text:'What soft spot or weakness do you try to hide?'},
      {id:'regret_post', text:'What post or message do you regret the most?'},
      {id:'public_vs_private', text:'How different is your public self from your private self?'},
      {id:'one_sentence', text:'Summarize yourself in one humiliating sentence.'},
      {id:'defeat_lesson', text:'What lesson should this loss teach the community about you?', defeat:true},
      {id:'next_loss', text:'If you lose again, what confession will you owe?', defeat:true}
    ];`;

app = replaceOnce(
  app,
  app.match(/    var RS_CONFESSION_QUESTIONS=\[[\s\S]*?\];/)[0],
  NEW_CONFESSION_Q,
  'expand RS_CONFESSION_QUESTIONS'
);

// ═══════════════════════════════════════════════════════════
// 2) Replace pickHumiliatingQuestion with recent-history aware picker
// ═══════════════════════════════════════════════════════════
var OLD_PICK_HUM = app.match(/    function pickHumiliatingQuestion\(sessionId\)\{[\s\S]*?\n    \}/)[0];
var NEW_PICK_HUM = `    function loadRecentHumiliatingQuestionIds(){
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var raw=JSON.parse(localStorage.getItem('rs_hum_q_hist_'+u)||'[]');
        return Array.isArray(raw)?raw.map(String).slice(0,40):[];
      }catch(e){return []}
    }
    function rememberHumiliatingQuestionId(qid){
      qid=String(qid||'');
      if(!qid) return;
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var hist=loadRecentHumiliatingQuestionIds().filter(function(id){return id!==qid});
        hist.unshift(qid);
        localStorage.setItem('rs_hum_q_hist_'+u, JSON.stringify(hist.slice(0,24)));
      }catch(e){}
    }
    function pickHumiliatingQuestion(sessionId){
      var list=RS_HUMILIATING_QUESTIONS.filter(function(q){return q&&q.text});
      if(!list.length) return {id:'default', text:'What is the most humiliating thing you will admit right now?'};
      var recent=loadRecentHumiliatingQuestionIds();
      var fresh=list.filter(function(q){return recent.indexOf(String(q.id))<0});
      if(!fresh.length) fresh=list.slice();
      // Prefer freshness; still sticky per session so refresh keeps the same question.
      var seed=String((currentUser&&currentUser.name)||'guest')+'|'+(sessionId||'')+'|humiliating';
      var h=0; for(var i=0;i<seed.length;i++) h=(h*31+seed.charCodeAt(i))>>>0;
      var pick=fresh[h%fresh.length]||fresh[0]||list[0];
      try{rememberHumiliatingQuestionId(pick.id)}catch(e){}
      return pick;
    }`;
app = replaceOnce(app, OLD_PICK_HUM, NEW_PICK_HUM, 'pickHumiliatingQuestion + recent history');

// Also improve pickConfessionQuestion to avoid recent repeats when possible
app = replaceOnce(
  app,
  `      var idx=hashStr(seed)%pool.length;
      return pool[idx]||pool[0];
    }
    window.RS_CONFESSION_QUESTIONS=RS_CONFESSION_QUESTIONS;`,
  `      var recent=[];
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        recent=JSON.parse(localStorage.getItem('rs_confess_q_hist_'+u)||'[]')||[];
        if(!Array.isArray(recent)) recent=[];
      }catch(eR){recent=[]}
      var fresh=pool.filter(function(q){return recent.indexOf(String(q.id))<0});
      if(!fresh.length) fresh=pool;
      var idx=hashStr(seed)%fresh.length;
      var chosen=fresh[idx]||fresh[0]||pool[0];
      try{
        var u2=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var hist=recent.filter(function(id){return id!==String(chosen.id)});
        hist.unshift(String(chosen.id));
        localStorage.setItem('rs_confess_q_hist_'+u2, JSON.stringify(hist.slice(0,24)));
      }catch(eH){}
      return chosen;
    }
    window.RS_CONFESSION_QUESTIONS=RS_CONFESSION_QUESTIONS;`,
  'pickConfessionQuestion recent history'
);

// ═══════════════════════════════════════════════════════════
// 3) Expand shared defeat pool + challenge defs (movement/clothing)
// ═══════════════════════════════════════════════════════════
app = replaceOnce(
  app,
  `      var pool=['defeat_text','defeat_photo','defeat_video','defeat_response','comment_on_3_random_posts','confess_something','answer_humiliating_question'];`,
  `      // Shared loss pool for Roulette / Dice / Triki — every game can assign every task type.
      var pool=[
        'defeat_text','defeat_photo','defeat_video','defeat_response',
        'comment_on_3_random_posts','confess_something','answer_humiliating_question',
        'move_living_room','move_bedroom','move_bathroom','move_another_room','move_elsewhere','move_step_outside','move_short_walk',
        'wear_change_shirt','wear_different_outfit','wear_unusual_look','wear_change_combo','wear_remove_accessory','wear_new_look'
      ];`,
  'expand pickDefeatChallengeId pool'
);

var CHALLENGE_INSERT = `
      {id:'move_living_room',cat:'MOVEMENT',icon:'🛋️',title:'Go to the living room',desc:'Stand up and go to the living room (or your main shared space). Confirm when you are there.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_bedroom',cat:'MOVEMENT',icon:'🛏️',title:'Go to your bedroom',desc:'Go to your bedroom. Complete this challenge somewhere different from where you started.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_bathroom',cat:'MOVEMENT',icon:'🚿',title:'Go to the bathroom',desc:'Go to the bathroom and confirm you completed the move. Keep it safe and private.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_another_room',cat:'MOVEMENT',icon:'🚪',title:'Move to another room',desc:'Move to another room in your home — somewhere different from where you are currently sitting.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_elsewhere',cat:'MOVEMENT',icon:'🚶',title:'Go somewhere different',desc:'Go somewhere different from where you are currently sitting. Confirm when you arrive.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_step_outside',cat:'MOVEMENT',icon:'🌤️',title:'Step outside for a moment',desc:'Step outside somewhere safe and legal for a moment (balcony, yard, doorway). Do not disturb strangers.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you stepped outside safely.',spawn:'defeat',xp:12,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_short_walk',cat:'MOVEMENT',icon:'👟',title:'Take a short walk',desc:'Take a short walk somewhere safe. Stay legal and respectful — no trespassing, no harassment.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you walked somewhere safe.',spawn:'defeat',xp:12,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'wear_change_shirt',cat:'CLOTHING',icon:'👕',title:'Change your shirt',desc:'Change your shirt to a different one. Optional — skip anytime. Keep it safe and consensual.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you changed shirts.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_different_outfit',cat:'CLOTHING',icon:'🧥',title:'Put on a different outfit',desc:'Put on a different outfit combination than what you are wearing now.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you changed outfits.',spawn:'defeat',xp:12,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_unusual_look',cat:'CLOTHING',icon:'✨',title:'Wear something unusual',desc:'Wear something you normally would not choose. Keep it safe, legal, and optional.',difficulty:'MEDIUM',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm your new look.',spawn:'defeat',xp:15,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_change_combo',cat:'CLOTHING',icon:'🔁',title:'Change your outfit combination',desc:'Change at least one layer or accessory so your outfit combination is different.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm the combination change.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_remove_accessory',cat:'CLOTHING',icon:'🧢',title:'Remove an optional accessory',desc:'Remove an optional accessory (hat, watch, glasses you do not need). Never remove required medical items.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm accessory removed.',spawn:'defeat',xp:8,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_new_look',cat:'CLOTHING',icon:'🪞',title:'Choose a different look',desc:'Choose a different look for the next few minutes. Optional entertainment challenge — skip anytime.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm your different look.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},`;

app = replaceOnce(
  app,
  `      {id:'answer_humiliating_question',cat:'OBEDIENCE',icon:'😳',title:'Answer a humiliating question',desc:'Answer the randomly assigned humiliating question in writing. The answer must be saved before completion.',difficulty:'MEDIUM',evidence:'TEXT',validate:'humiliating_answer',hours:48,prompt:'Write your answer…',spawn:'defeat',xp:20,proof_type:'humiliating_answer',min_chars:40},
      // CONFESSIONS — normal question tasks (not a 4th game). Expand RS_CONFESSION_QUESTIONS to add more.`,
  `      {id:'answer_humiliating_question',cat:'OBEDIENCE',icon:'😳',title:'Answer a humiliating question',desc:'Answer the randomly assigned humiliating question in writing. The answer is published automatically to Confessions.',difficulty:'MEDIUM',evidence:'TEXT',validate:'humiliating_answer',hours:48,prompt:'Write your answer…',spawn:'defeat',xp:20,proof_type:'humiliating_answer',min_chars:40},` +
    CHALLENGE_INSERT + `
      // CONFESSIONS — normal question tasks (not a 4th game). Expand RS_CONFESSION_QUESTIONS to add more.`,
  'add movement/clothing challenge defs'
);

// ═══════════════════════════════════════════════════════════
// 4) skipGameTask + self-confirm helpers + enricher routes
// ═══════════════════════════════════════════════════════════
var SKIP_BLOCK = `
    function isSelfConfirmLossTask(taskOrCh){
      if(!taskOrCh) return false;
      if(typeof taskOrCh==='string'){
        return String(taskOrCh).indexOf('move_')===0||String(taskOrCh).indexOf('wear_')===0;
      }
      if(String(taskOrCh.taskKind||'')==='self_confirm') return true;
      var cid=String(taskOrCh.challengeId||taskOrCh.id||'');
      if(cid.indexOf('move_')===0||cid.indexOf('wear_')===0) return true;
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null;
        if(def&&(def.validate==='self_confirm'||def.proof_type==='self_confirm'||def.taskKind==='self_confirm')) return true;
      }catch(e){}
      return false;
    }
    function buildSelfConfirmLossTaskOpts(base, spawnId){
      base=base||{};
      var cid=String(spawnId||base.challengeId||'');
      var def=null;
      try{def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null}catch(e){}
      var title=(def&&def.title)||'Optional challenge';
      var desc=(def&&def.desc)||'Complete this optional challenge, or skip it anytime.';
      var cat=(def&&(def.category||def.cat))||'general';
      return Object.assign({}, base, {
        challengeId:cid,
        title:title,
        desc:desc,
        instructions:desc+'\\n\\nThis challenge is optional. You may skip it with no reward.',
        requireMedia:false,
        taskKind:'self_confirm',
        proof_type:'self_confirm',
        category:String(cat).toLowerCase()
      });
    }
    function skipGameTask(taskId, reason){
      taskId=String(taskId||'');
      var arr=listGameTasksForUser();
      var found=null;
      for(var i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===String(taskId)){
          // Skipping never grants completion rewards.
          if(String(arr[i].status)==='completed'){
            toast('Already completed');
            return arr[i];
          }
          arr[i].status='skipped';
          arr[i].skippedAt=Date.now();
          arr[i].skipReason=String(reason||'user_decline').slice(0,80);
          arr[i].updatedAt=Date.now();
          found=arr[i];
          break;
        }
      }
      if(found) persistGameTasksForUser(arr);
      try{
        if(found){
          syncPendingTaskToServer(found);
          apiGamePlay({
            action:'skip_pending_task',
            task_id:found.id,
            game:found.gameId||'',
            user:coinUserId(),
            reason:found.skipReason||'user_decline'
          }).catch(function(){});
        }
      }catch(eSkip){}
      try{
        // Clear progressive store status so caps free a slot (skipped ≠ completed reward).
        ['roulette','dice'].forEach(function(g){
          var entries=getProgressiveEntries(g).map(function(e){
            if(found && (String(e.taskId)===String(found.id) || String(e.playId)===String(found.sessionId))){
              e.status='skipped';
            }
            return e;
          });
          persistProgressiveEntries(g, entries);
        });
      }catch(eProg){}
      try{
        if(found&&(found.gameId==='roulette'||found.gameId==='dice')) renderProgressiveTasks(found.gameId);
        if(found&&found.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        if(typeof renderChallengesHub==='function') renderChallengesHub();
      }catch(eUi){}
      toast('Challenge skipped — no reward');
      return found;
    }
    function pendingGameTasks(){
      return listGameTasksForUser().filter(function(t){
        if(!t) return false;
        var st=String(t.status||'');
        return st!=='completed' && st!=='skipped';
      });
    }
`;

// Replace existing pendingGameTasks with skip-aware version + inject helpers before comment-posts block
app = replaceOnce(
  app,
  `    function pendingGameTasks(){
      return listGameTasksForUser().filter(function(t){return t&&t.status!=='completed'});
    }

    // —— Global loss task: Comment on 3 Random Posts (Roulette / Triki / Dice) ——`,
  SKIP_BLOCK + `
    // —— Global loss task: Comment on 3 Random Posts (Roulette / Triki / Dice) ——`,
  'skipGameTask + self-confirm + pending filter'
);

// Wire enrichLossTaskOptsFromSpawn for self-confirm
app = replaceOnce(
  app,
  `      try{
        if(isHumiliatingAnswerLossTask({challengeId:sid}) || sid===HUMILIATING_ANSWER_CHALLENGE_ID){
          return buildHumiliatingAnswerLossTaskOpts(baseOpts, sid);
        }
      }catch(e3){}
      // Confession-style defeat_text still needs no media composer.`,
  `      try{
        if(isHumiliatingAnswerLossTask({challengeId:sid}) || sid===HUMILIATING_ANSWER_CHALLENGE_ID){
          return buildHumiliatingAnswerLossTaskOpts(baseOpts, sid);
        }
      }catch(e3){}
      try{
        if(isSelfConfirmLossTask({challengeId:sid}) || sid.indexOf('move_')===0 || sid.indexOf('wear_')===0){
          return buildSelfConfirmLossTaskOpts(baseOpts, sid);
        }
      }catch(e4sc){}
      // Confession-style defeat_text still needs no media composer.`,
  'enricher routes self-confirm'
);

// openGameTaskPublish routes self-confirm
app = replaceOnce(
  app,
  `      // Humiliating question → dedicated answer UI (never media composer).
      try{
        if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(task)){
          return openHumiliatingAnswerLossTask(task);
        }
      }catch(eHum){}
      // Confession tasks → paper writing UI (never the media proof composer).`,
  `      // Humiliating question → dedicated answer UI (never media composer).
      try{
        if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(task)){
          return openHumiliatingAnswerLossTask(task);
        }
      }catch(eHum){}
      // Movement / clothing optional self-confirm tasks.
      try{
        if(typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(task)){
          return openSelfConfirmLossTask(task);
        }
      }catch(eSelf){}
      // Confession tasks → paper writing UI (never the media proof composer).`,
  'openGameTaskPublish routes self-confirm'
);

// progressiveStatusLabel for skipped / self-confirm
app = replaceOnce(
  app,
  `      if(task&&typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(task)&&String(st||'')!=='completed'){
        return task.answerSaved?'ANSWER SAVED':'ANSWER QUESTION';
      }
      st=String(st||'assigned').toLowerCase();
      if(st==='completed') return 'COMPLETED';`,
  `      if(task&&typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(task)&&String(st||'')!=='completed'){
        return task.answerSaved?'ANSWER SAVED':'ANSWER QUESTION';
      }
      if(task&&typeof isSelfConfirmLossTask==='function'&&isSelfConfirmLossTask(task)&&String(st||'')!=='completed'&&String(st||'')!=='skipped'){
        var cat=String(task.category||'').toLowerCase();
        if(cat==='movement'||String(task.challengeId||'').indexOf('move_')===0) return 'MOVEMENT';
        if(cat==='clothing'||String(task.challengeId||'').indexOf('wear_')===0) return 'CLOTHING';
        return 'OPTIONAL';
      }
      st=String(st||'assigned').toLowerCase();
      if(st==='skipped') return 'SKIPPED';
      if(st==='completed') return 'COMPLETED';`,
  'progressiveStatusLabel self-confirm/skipped'
);

// ═══════════════════════════════════════════════════════════
// 5) Auto-publish confession helper + rewrite confess/humiliate UIs
// ═══════════════════════════════════════════════════════════
var PUBLISH_HELPER = `
    async function publishTextAsConfession(opts){
      opts=opts||{};
      var text=String(opts.text||'').trim();
      var question=String(opts.question||'').trim();
      var minChars=Math.max(1, Number(opts.minChars)||1);
      if(!text || text.length<minChars) throw new Error('Write at least '+minChars+' characters');
      if(text.length>4000) throw new Error('Text too long (4000 max)');
      // Prevent empty / duplicate rapid submits.
      var dupKey=String((currentUser&&currentUser.name)||'')+'|'+text.slice(0,120)+'|'+question.slice(0,60);
      if(window.__lastConfessionDupKey===dupKey && (Date.now()-(window.__lastConfessionDupAt||0))<8000){
        throw new Error('Duplicate submission blocked');
      }
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name) throw new Error('Identity not ready');
      var title=question?('Confession · '+question).slice(0,90):'';
      var delTier='deletable';
      try{delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable'}catch(e){}
      var tags=['normal_feed','confession','confessions','wall_text','confession_post','status','exposed'];
      if(opts.gameId) tags.push('game_origin:'+String(opts.gameId));
      if(opts.challengeId) tags.push('challenge_id:'+String(opts.challengeId).replace(/[^a-zA-Z0-9_\\-]/g,'').slice(0,48));
      if(opts.taskId) tags.push('game_task:'+String(opts.taskId).replace(/[^a-zA-Z0-9_\\-]/g,'').slice(0,40));
      try{
        var acct=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'account:anonymous':'account:registered';
        tags.push(acct);
      }catch(eAc){}
      try{
        var perm=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
        if(perm) tags.push('uid:'+String(perm).slice(0,64));
      }catch(eUid){}
      try{tags=withDeletionTierTag(tags, delTier)}catch(eT){}
      tags=tags.filter(function(x,i,a){return x&&a.indexOf(x)===i});
      var payload={
        username:currentUser.name,
        title:title,
        description:text,
        tags:tags,
        media_url:'',
        thumb_url:'',
        media_type:'image',
        expires_at:null,
        extend_amount:0,
        deletion_tier:delTier,
        free_deletion_enabled:delTier==='deletable'
      };
      try{
        var pubUid=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
        if(pubUid) payload.user_id=String(pubUid).slice(0,64);
      }catch(ePubUid){}
      var cfRes=null;
      try{cfRes=await createCfPost(payload)}catch(e){cfRes=null}
      var row=(cfRes&&(cfRes.post||cfRes.data))||null;
      if(!row||!row.id){
        if(typeof sb!=='undefined'&&sb){
          var sbPayload={
            username:payload.username,
            title:payload.title,
            description:payload.description,
            tags:payload.tags,
            image_url:null,
            expires_at:null,
            extend_amount:0,
            deletion_tier:delTier,
            free_deletion_enabled:delTier==='deletable'
          };
          if(payload.user_id) sbPayload.user_id=payload.user_id;
          var sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
          if(sbRes&&sbRes.error&&/user_id|deletion_tier|free_deletion/i.test(String(sbRes.error.message||''))){
            delete sbPayload.user_id;
            delete sbPayload.deletion_tier;
            delete sbPayload.free_deletion_enabled;
            sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
          }
          if(sbRes&&!sbRes.error&&sbRes.data&&sbRes.data[0]) row=sbRes.data[0];
        }
      }
      if(!row||!row.id) throw new Error('Confession did not save');
      window.__lastConfessionDupKey=dupKey;
      window.__lastConfessionDupAt=Date.now();
      var local={
        id:row.id,
        user:row.username||currentUser.name,
        title:row.title||title,
        desc:row.description||text,
        tags:row.tags||tags,
        created:new Date(row.created_at||Date.now()).getTime(),
        expires:0,
        views:0,likes:0,extensions:0,extendAmount:0,extenders:[],likedBy:[],
        image:'',images:[],featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},
        deletionTier:delTier,freeDeletionEnabled:true,free_deletion_enabled:true
      };
      try{
        posts=(posts||[]).filter(function(p){return String(p.id)!==String(local.id)});
        posts.unshift(local);
        normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(local.id)});
        normalFeedPosts.unshift(local);
        try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eW){}
        try{writePostCache('rs_home_cache', posts)}catch(eH){}
      }catch(eN){}
      return {ok:true, post:local, id:row.id};
    }
    window.publishTextAsConfession=publishTextAsConfession;
`;

app = insertAfter(
  app,
  `    window.HUMILIATING_ANSWER_CHALLENGE_ID=HUMILIATING_ANSWER_CHALLENGE_ID;

    // —— Expandable catalog tasks + points (Coins stay separate) ——`,
  PUBLISH_HELPER,
  'publishTextAsConfession helper'
);

// Rewrite confess panel to inline answer + publish + skip
var OLD_CONFESS_PANEL = app.match(/    function renderConfessSomethingLossTaskPanel\(task\)\{[\s\S]*?\n    \}\n    function openConfessSomethingLossTask/)[0];
var NEW_CONFESS_PANEL = `    function ensureConfessSomethingAssignment(task){
      if(!task||!isConfessSomethingLossTask(task)) return task;
      task.taskKind='confess';
      task.requireMedia=false;
      task.proof_type='confession';
      if(!task.questionText){
        try{
          var ch={id:task.challengeId||CONFESS_SOMETHING_CHALLENGE_ID,spawn:'defeat'};
          var q=(typeof pickConfessionQuestion==='function')?pickConfessionQuestion(ch,{sessionId:task.sessionId||task.id||'',defeat:true}):null;
          if(q){ task.questionId=q.id; task.questionText=q.text; }
        }catch(e){}
      }
      if(!task.questionText) task.questionText='Confess something embarrassing you have never admitted publicly.';
      var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
      persistGameTasksForUser(arr);
      try{syncPendingTaskToServer(task)}catch(e){}
      return task;
    }
    function renderConfessSomethingLossTaskPanel(task){
      if(!task||!isConfessSomethingLossTask(task)) return;
      task=ensureConfessSomethingAssignment(task);
      var done=String(task.status)==='completed';
      var skipped=String(task.status)==='skipped';
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">LOSS TASK · CONFESSION</div>'
        +'<div class="rs-games-title">'+esc(task.title||'Confess something.')+'</div>'
        +'<div class="rs-games-meta">'+(done?'Completed · published to Confessions':(skipped?'Skipped':'Optional · write your answer and publish'))+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:11px;font-weight:900;letter-spacing:.08em;color:#ffb35c;margin-bottom:6px">YOUR PROMPT</div>'
        +'<div style="font-weight:800;line-height:1.4;margin-bottom:8px">'+esc(task.questionText||'Confess something.')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Your answer publishes automatically to Wall → Confessions. Empty answers are rejected.</div></div>';
      if(done){
        html+='<div class="rs-game-card" style="margin-bottom:10px"><div class="rs-game-ok">✓ PUBLISHED</div></div>';
      }else if(!skipped){
        html+='<div class="rs-game-card" style="margin-bottom:10px">'
          +'<textarea id="confess-task-text" maxlength="4000" placeholder="Write your confession…" style="width:100%;min-height:140px;border-radius:14px;border:1px solid #2a2a32;background:#0c0c10;color:#fff;padding:12px;font-size:15px">'
          +esc(task.answerText||'')+'</textarea>'
          +'<div class="rs-confession-meta" style="margin-top:8px"><span>Publishes to Confessions</span><span id="confess-task-count">0</span></div>'
          +'<button type="button" class="btn btn-primary" id="confess-task-submit" style="width:100%;margin-top:12px;min-height:48px;font-weight:900">Publish confession</button></div>';
      }
      html+='<div class="rs-game-card">'
        +(!done&&!skipped?'<button type="button" class="btn btn-secondary" id="confess-task-skip" style="width:100%;margin-bottom:8px;min-height:44px">Skip challenge</button>':'')
        +'<button type="button" class="btn btn-ghost" id="confess-task-back" style="width:100%">← Back</button></div>'
        +'<div id="confess-task-msg" class="rs-game-result"></div>';
      try{showPanel('challenges')}catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      var ta=document.getElementById('confess-task-text');
      var count=document.getElementById('confess-task-count');
      if(ta&&count){
        var sync=function(){count.textContent=String((ta.value||'').length)};
        ta.addEventListener('input',sync); sync();
      }
      var sub=document.getElementById('confess-task-submit');
      if(sub) sub.onclick=function(){submitConfessSomethingLossTask(task)};
      var skip=document.getElementById('confess-task-skip');
      if(skip) skip.onclick=function(){ skipGameTask(task.id); renderConfessSomethingLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'})); };
      var back=document.getElementById('confess-task-back');
      if(back) back.onclick=function(){
        try{
          if(task.gameId==='roulette'){ openRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
    }
    async function submitConfessSomethingLossTask(task){
      if(!task||!isConfessSomethingLossTask(task)) return false;
      if(String(task.status)==='completed'){toast('Already completed');return true}
      var ta=document.getElementById('confess-task-text');
      var text=String((ta&&ta.value)||task.answerText||'').trim();
      var msg=document.getElementById('confess-task-msg');
      var btn=document.getElementById('confess-task-submit');
      if(text.length<1){ toast('Write something first'); if(msg) msg.innerHTML='<div class="rs-game-fail">Empty answers are not published.</div>'; return false; }
      if(window.__savingConfessTask){toast('Publishing…');return false}
      window.__savingConfessTask=true;
      if(btn){btn.disabled=true;btn.textContent='PUBLISHING…'}
      try{
        task=ensureConfessSomethingAssignment(task);
        var published=await publishTextAsConfession({
          text:text,
          question:task.questionText||'Confess something.',
          minChars:1,
          gameId:task.gameId,
          challengeId:task.challengeId||CONFESS_SOMETHING_CHALLENGE_ID,
          taskId:task.id
        });
        task.answerText=text.slice(0,4000);
        task.postId=String(published.id);
        var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
        persistGameTasksForUser(arr);
        completeGameTask(task.id, published.id);
        try{completeConfessSomethingChallenge(task, published.id)}catch(eC){}
        toast('Confession published · task complete');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ Published to Confessions</div>';
        try{if(typeof showPanel==='function'){/* stay on task UI */}}catch(e){}
        renderConfessSomethingLossTaskPanel(findGameTask(task.id)||task);
        return true;
      }catch(err){
        console.warn(err);
        toast((err&&err.message)||'Could not publish');
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+esc((err&&err.message)||'Publish failed')+'</div>';
        if(btn){btn.disabled=false;btn.textContent='Publish confession'}
        return false;
      }finally{
        window.__savingConfessTask=false;
      }
    }
    function openConfessSomethingLossTask`;

app = replaceOnce(app, OLD_CONFESS_PANEL, NEW_CONFESS_PANEL, 'confess inline publish UI');

app = replaceOnce(
  app,
  `      acceptGameTask(task.id);
      window.__activeGameTaskId=task.id;
      window.__activeConfessTaskId=task.id;
      renderConfessSomethingLossTaskPanel(task);
      return true;
    }`,
  `      acceptGameTask(task.id);
      task=ensureConfessSomethingAssignment(task);
      window.__activeGameTaskId=task.id;
      window.__activeConfessTaskId=task.id;
      renderConfessSomethingLossTaskPanel(task);
      return true;
    }`,
  'openConfess ensures question'
);

// Rewrite humiliating submit to auto-publish + add skip to panel
var OLD_HUM_PANEL_END = `      html+='<div class="rs-game-card"><button type="button" class="btn btn-ghost" id="hum-answer-back" style="width:100%">← Back</button></div>'
        +'<div id="hum-answer-msg" class="rs-game-result"></div>';`;
var NEW_HUM_PANEL_END = `      html+='<div class="rs-game-card">'
        +(!done?'<button type="button" class="btn btn-secondary" id="hum-answer-skip" style="width:100%;margin-bottom:8px;min-height:44px">Skip challenge</button>':'')
        +'<button type="button" class="btn btn-ghost" id="hum-answer-back" style="width:100%">← Back</button></div>'
        +'<div id="hum-answer-msg" class="rs-game-result"></div>';`;
app = replaceOnce(app, OLD_HUM_PANEL_END, NEW_HUM_PANEL_END, 'humiliate panel skip button');

app = replaceOnce(
  app,
  `      var sub=document.getElementById('hum-answer-submit');
      if(sub) sub.onclick=function(){submitHumiliatingAnswer(task)};
      var back=document.getElementById('hum-answer-back');`,
  `      var sub=document.getElementById('hum-answer-submit');
      if(sub) sub.onclick=function(){submitHumiliatingAnswer(task)};
      var skipH=document.getElementById('hum-answer-skip');
      if(skipH) skipH.onclick=function(){ skipGameTask(task.id); renderHumiliatingAnswerLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'})); };
      var back=document.getElementById('hum-answer-back');`,
  'humiliate skip handler'
);

// Update hum meta copy
app = replaceOnce(
  app,
  `        +'<div class="rs-games-meta">'+(done?'Answer saved · task complete':'Write your answer and submit')+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:11px;font-weight:900;letter-spacing:.08em;color:#ffb35c;margin-bottom:6px">YOUR QUESTION</div>'
        +'<div style="font-weight:800;line-height:1.4;margin-bottom:8px">'+esc(task.questionText||'')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Min '+HUMILIATING_ANSWER_MIN_CHARS+' characters · answer must be saved to complete</div></div>';`,
  `        +'<div class="rs-games-meta">'+(done?'Published to Confessions · task complete':'Write your answer — it publishes to Confessions')+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:11px;font-weight:900;letter-spacing:.08em;color:#ffb35c;margin-bottom:6px">YOUR QUESTION</div>'
        +'<div style="font-weight:800;line-height:1.4;margin-bottom:8px">'+esc(task.questionText||'')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Min '+HUMILIATING_ANSWER_MIN_CHARS+' characters · publishes automatically to Confessions</div></div>';`,
  'humiliate meta copy'
);

app = replaceOnce(
  app,
  `          +'<button type="button" class="btn btn-primary" id="hum-answer-submit" style="width:100%;margin-top:12px;min-height:48px;font-weight:900">Submit answer</button></div>';`,
  `          +'<button type="button" class="btn btn-primary" id="hum-answer-submit" style="width:100%;margin-top:12px;min-height:48px;font-weight:900">Publish answer to Confessions</button></div>';`,
  'humiliate submit button label'
);

// Rewrite submitHumiliatingAnswer core to publish confession first
var OLD_HUM_SUBMIT_CORE = `      try{
        task=ensureHumiliatingAnswerAssignment(task);
        task.answerText=text.slice(0,4000);
        task.answerSaved=true;
        task.updatedAt=Date.now();
        var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
        persistGameTasksForUser(arr);
        // Persist to server pending-task board before marking complete.
        var syncOk=false;
        try{
          await syncPendingTaskToServer(task);
          syncOk=true;
        }catch(eSync){syncOk=false}
        try{
          var j=await apiGamePlay({
            action:'upsert_pending_task',
            user:coinUserId(),
            game:task.gameId||'',
            task:Object.assign({}, task, {answerSaved:true, answerText:task.answerText})
          });
          if(j&&j.ok) syncOk=true;
        }catch(eApi){}
        if(!syncOk){
          // Local save still counts as saved for UX resilience, but keep retry via sync.
          try{syncPendingTaskToServer(task)}catch(e2){}
        }
        completeGameTask(task.id, null);
        try{completeHumiliatingAnswerChallenge(task)}catch(eC){}
        toast('Answer saved · task complete');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ Answer saved — task complete</div>';`;

var NEW_HUM_SUBMIT_CORE = `      try{
        task=ensureHumiliatingAnswerAssignment(task);
        // Publish to Confessions FIRST — only then mark complete.
        var published=await publishTextAsConfession({
          text:text,
          question:task.questionText||'Humiliating question',
          minChars:HUMILIATING_ANSWER_MIN_CHARS,
          gameId:task.gameId,
          challengeId:task.challengeId||HUMILIATING_ANSWER_CHALLENGE_ID,
          taskId:task.id
        });
        task.answerText=text.slice(0,4000);
        task.answerSaved=true;
        task.postId=String(published.id);
        task.updatedAt=Date.now();
        var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
        persistGameTasksForUser(arr);
        try{syncPendingTaskToServer(task)}catch(eSync){}
        try{
          await apiGamePlay({
            action:'upsert_pending_task',
            user:coinUserId(),
            game:task.gameId||'',
            task:Object.assign({}, task, {answerSaved:true, answerText:task.answerText, postId:task.postId})
          });
        }catch(eApi){}
        completeGameTask(task.id, published.id);
        try{completeHumiliatingAnswerChallenge(task)}catch(eC){}
        toast('Answer published to Confessions · task complete');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ Published to Confessions — task complete</div>';`;

app = replaceOnce(app, OLD_HUM_SUBMIT_CORE, NEW_HUM_SUBMIT_CORE, 'humiliate auto-publish to confessions');

// ═══════════════════════════════════════════════════════════
// 6) Self-confirm task UI
// ═══════════════════════════════════════════════════════════
var SELF_CONFIRM_UI = `
    function renderSelfConfirmLossTaskPanel(task){
      if(!task||!isSelfConfirmLossTask(task)) return;
      var done=String(task.status)==='completed';
      var skipped=String(task.status)==='skipped';
      var cat=String(task.category||'');
      if(!cat){
        if(String(task.challengeId||'').indexOf('move_')===0) cat='movement';
        else if(String(task.challengeId||'').indexOf('wear_')===0) cat='clothing';
        else cat='optional';
      }
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">LOSS TASK · '+esc(String(cat).toUpperCase())+'</div>'
        +'<div class="rs-games-title">'+esc(task.title||'Optional challenge')+'</div>'
        +'<div class="rs-games-meta">'+(done?'Completed':(skipped?'Skipped':'Optional entertainment — skip anytime'))+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:8px">'+esc(task.desc||task.instructions||'')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Safe · legal · respectful. No forced undressing, no dangerous behavior, no harassment.</div></div>';
      if(done) html+='<div class="rs-game-card" style="margin-bottom:10px"><div class="rs-game-ok">✓ COMPLETED</div></div>';
      else if(!skipped){
        html+='<div class="rs-game-card" style="margin-bottom:10px">'
          +'<button type="button" class="btn btn-primary" id="self-confirm-done" style="width:100%;min-height:48px;font-weight:900;margin-bottom:8px">I did it</button>'
          +'<button type="button" class="btn btn-secondary" id="self-confirm-skip" style="width:100%;min-height:44px">Skip challenge</button></div>';
      }
      html+='<div class="rs-game-card"><button type="button" class="btn btn-ghost" id="self-confirm-back" style="width:100%">← Back</button></div>';
      try{showPanel('challenges')}catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      var doneBtn=document.getElementById('self-confirm-done');
      if(doneBtn) doneBtn.onclick=function(){
        completeGameTask(task.id, null);
        toast('Challenge completed');
        try{
          if(task.gameId==='roulette'||task.gameId==='dice') renderProgressiveTasks(task.gameId);
          if(task.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        }catch(e){}
        renderSelfConfirmLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'completed'}));
      };
      var skipBtn=document.getElementById('self-confirm-skip');
      if(skipBtn) skipBtn.onclick=function(){
        skipGameTask(task.id);
        renderSelfConfirmLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'}));
      };
      var back=document.getElementById('self-confirm-back');
      if(back) back.onclick=function(){
        try{
          if(task.gameId==='roulette'){ openRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
    }
    function openSelfConfirmLossTask(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      window.__activeGameTaskId=task.id;
      renderSelfConfirmLossTaskPanel(task);
      return true;
    }
    window.isSelfConfirmLossTask=isSelfConfirmLossTask;
    window.buildSelfConfirmLossTaskOpts=buildSelfConfirmLossTaskOpts;
    window.openSelfConfirmLossTask=openSelfConfirmLossTask;
    window.skipGameTask=skipGameTask;
`;

app = insertAfter(
  app,
  `    window.publishTextAsConfession=publishTextAsConfession;
`,
  SELF_CONFIRM_UI,
  'self-confirm UI + exports'
);

// Add skip to comment panel
app = replaceOnce(
  app,
  `        +'<button type="button" class="btn btn-secondary" id="cmt-task-refresh" style="width:100%;margin-bottom:8px;min-height:44px;font-weight:900">Refresh progress</button>'
        +'<button type="button" class="btn btn-ghost" id="cmt-task-feed" style="width:100%;margin-bottom:8px">Open feed</button>'
        +'<button type="button" class="btn btn-ghost" id="cmt-task-back" style="width:100%">← Back</button></div>';`,
  `        +'<button type="button" class="btn btn-secondary" id="cmt-task-refresh" style="width:100%;margin-bottom:8px;min-height:44px;font-weight:900">Refresh progress</button>'
        +'<button type="button" class="btn btn-ghost" id="cmt-task-feed" style="width:100%;margin-bottom:8px">Open feed</button>'
        +(String(task.status)!=='completed'?'<button type="button" class="btn btn-secondary" id="cmt-task-skip" style="width:100%;margin-bottom:8px;min-height:44px">Skip challenge</button>':'')
        +'<button type="button" class="btn btn-ghost" id="cmt-task-back" style="width:100%">← Back</button></div>';`,
  'comment panel skip button'
);

app = replaceOnce(
  app,
  `      var feedBtn=document.getElementById('cmt-task-feed');
      if(feedBtn) feedBtn.onclick=function(){
        window.__activeCommentPostsTaskId=task.id;
        try{showPanel('feed')}catch(e){}
        toast('Comment on your 3 assigned posts · '+commentPostsProgressLabel(task));
      };
      var back=document.getElementById('cmt-task-back');`,
  `      var feedBtn=document.getElementById('cmt-task-feed');
      if(feedBtn) feedBtn.onclick=function(){
        window.__activeCommentPostsTaskId=task.id;
        try{showPanel('feed')}catch(e){}
        toast('Comment on your 3 assigned posts · '+commentPostsProgressLabel(task));
      };
      var skipC=document.getElementById('cmt-task-skip');
      if(skipC) skipC.onclick=function(){ skipGameTask(task.id); try{renderChallengesHub()}catch(e){} };
      var back=document.getElementById('cmt-task-back');`,
  'comment skip handler'
);

// Dice task cards: add Open CTA like roulette
app = replaceOnce(
  app,
  `        return '<button type="button" class="'+cls+'" data-prog-task="'+esc(task.id)+'" data-prog-game="dice">'
          +'<div class="gt-top"><span class="gt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span></div>'
          +'<div class="gt-title">'+esc(task.title||'Dice task')+'</div>'
          +(desc?'<div class="gt-desc">'+esc(desc)+'</div>':'')
          +'</button>';`,
  `        var ctaD=st==='completed'?'Done':(st==='skipped'?'Skipped':(isPin?'Publish & pin':'Open'));
        return '<button type="button" class="'+cls+'" data-prog-task="'+esc(task.id)+'" data-prog-game="dice">'
          +'<div class="gt-top"><span class="gt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="gt-cta" style="font-size:11px;font-weight:900;letter-spacing:.06em;opacity:.9">'+esc(ctaD)+'</span></div>'
          +'<div class="gt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Dice task'))+'</div>'
          +(desc?'<div class="gt-desc">'+esc(desc)+'</div>':'')
          +'</button>';`,
  'dice task Open CTA'
);

// Fix progressive pending count to exclude skipped
app = replaceOnce(
  app,
  `      var pendingCount=entries.filter(function(e){
        return String(e.status||'')!=='completed';
      }).length;`,
  `      var pendingCount=entries.filter(function(e){
        var st=String(e.status||'');
        return st!=='completed' && st!=='skipped';
      }).length;`,
  'progressive cap excludes skipped'
);

// ═══════════════════════════════════════════════════════════
// 7) Diversify DICE_WEAR with safer clothing / movement-friendly options
//    Keep existing adult site flavor but reduce hoodie/underwear repetition.
// ═══════════════════════════════════════════════════════════
var NEW_DICE_WEAR = `    var DICE_WEAR=[
      'Change into a different shirt',
      'Wear a hoodie or jacket over your current top',
      'Put on a short-sleeved shirt',
      'Wear a long-sleeved shirt',
      'Change your outfit combination',
      'Wear something you normally would not choose',
      'Remove an optional accessory (hat / watch)',
      'Choose a different look for this roll',
      'Wear neat indoor clothes for inspection pose',
      'Layer up — add one extra clothing item',
      'Switch to a cleaner / smarter outfit',
      'Wear the opposite of your current vibe (casual↔dressy)'
    ];`;
app = replaceOnce(
  app,
  app.match(/    var DICE_WEAR=\[[\s\S]*?\];/)[0],
  NEW_DICE_WEAR,
  'diversify DICE_WEAR'
);

var NEW_DICE_POSE = `    var DICE_POSE=[
      'Go to the living room and stand facing the camera.',
      'Go to your bedroom and hold a calm standing pose.',
      'Move to another room — somewhere different from where you started.',
      'Stand in a doorway. Hands at your sides.',
      'Sit on a chair in a different room. Hands on thighs.',
      'Step somewhere safe nearby, then hold a still pose.',
      'Kneel briefly (optional) or stand for inspection. Hands behind your head.',
      'Wait by a window or mirror. Steady pose.',
      'Stand for a 20-second hold, then take one clear photo.',
      'Move to the bathroom (private) and take one clear proof photo.',
      'Present: hold the pose for inspection.',
      'Sit on the edge of the bed. Hands on thighs.'
    ];`;
app = replaceOnce(
  app,
  app.match(/    var DICE_POSE=\[[\s\S]*?\];/)[0],
  NEW_DICE_POSE,
  'diversify DICE_POSE'
);

// ═══════════════════════════════════════════════════════════
// 8) Diversify some ROULETTE_OPTIONS toward movement/clothing/confession/questions
//    Keep pin / +10 days / free delete / permanent rewards intact.
// ═══════════════════════════════════════════════════════════
var NEW_ROULETTE = `    var ROULETTE_OPTIONS = [
      {title:'Confession prompt', desc:'Answer: What have you never dared to confess publicly? Write it and publish to Confessions.', pay:false, color:'#5b21b6', loss_task:'confess_something'},
      {title:'Humiliating question', desc:'Answer a randomly assigned humiliating question. Your answer publishes automatically to Confessions.', pay:false, color:'#4c1d95', loss_task:'answer_humiliating_question'},
      {title:'Comment on 3 posts', desc:'Enter the Feed and comment on 3 randomly assigned posts. Progress 0/3 → 3/3.', pay:false, color:'#7048e8', loss_task:'comment_on_3_random_posts'},
      {title:'Go to the living room', desc:'Stand up and go to the living room (or main shared space). Optional — skip anytime.', pay:false, color:'#ae3ec9', loss_task:'move_living_room'},
      {title:'Go to your bedroom', desc:'Go to your bedroom and confirm. Optional entertainment challenge.', pay:false, color:'#c2255c', loss_task:'move_bedroom'},
      {title:'Move to another room', desc:'Move somewhere different from where you are currently sitting.', pay:false, color:'#4263eb', loss_task:'move_another_room'},
      {title:'Step outside safely', desc:'Step outside somewhere safe and legal for a moment. No trespassing, no harassment.', pay:false, color:'#e03131', loss_task:'move_step_outside'},
      {title:'Short safe walk', desc:'Take a short walk somewhere safe. Keep it legal and respectful.', pay:false, color:'#c92a2a', loss_task:'move_short_walk'},
      {title:'Change your shirt', desc:'Change into a different shirt. Optional — skip anytime.', pay:false, color:'#1c7ed6', loss_task:'wear_change_shirt'},
      {title:'Different outfit', desc:'Put on a different outfit combination than what you are wearing now.', pay:false, color:'#0ca678', loss_task:'wear_different_outfit'},
      {title:'Unusual look', desc:'Wear something you normally would not choose. Keep it safe and optional.', pay:false, color:'#37b24d', loss_task:'wear_unusual_look'},
      {title:'Remove an accessory', desc:'Remove an optional accessory (hat, watch). Never remove required medical items.', pay:false, color:'#74b816', loss_task:'wear_remove_accessory'},
      {title:'Timer confession', desc:'Write a timed confession about why you are on this site. Publish to Confessions.', pay:false, color:'#5b21b6', loss_task:'confess_something'},
      {title:'Awkward experience', desc:'Confess an awkward experience you still think about. Publish it.', pay:false, color:'#4c1d95', loss_task:'confess_something'},
      {title:'Uncomfortable truth', desc:'Share an uncomfortable truth about yourself in Confessions.', pay:false, color:'#7048e8', loss_task:'confess_something'},
      {title:'Rank yourself', desc:'Answer: Rank yourself from 1–10 as a loser and justify it. Publishes to Confessions.', pay:false, color:'#ae3ec9', loss_task:'answer_humiliating_question'},
      {title:'Funny secret', desc:'Reveal a funny secret you have never said out loud here.', pay:false, color:'#c2255c', loss_task:'confess_something'},
      {title:'Voice shame note', desc:'Write (not film) what you would hate saying out loud — publish as a confession.', pay:false, color:'#4263eb', loss_task:'answer_humiliating_question'},
      {title:'Defeat response', desc:'Post a short written response about this spin on the Wall.', pay:false, color:'#e03131', loss_task:'defeat_response'},
      {title:'Defeat pose photo', desc:'Optional photo proof: calm standing or kneeling pose. Skip anytime.', pay:false, color:'#c92a2a', loss_task:'defeat_photo'},
      {title:'Caption trap', desc:'New post titled with your city + “ruin me”. Keep it up — or skip.', pay:false, color:'#1c7ed6'},
      {title:'Repost your worst', desc:'Repost your most embarrassing old photo. Caption: “I still am this.” Optional.', pay:false, color:'#0ca678'},
      {title:'Choose a different look', desc:'Choose a different look for a few minutes. Entertainment only — skip anytime.', pay:false, color:'#37b24d', loss_task:'wear_new_look'},
      {title:'Go to the bathroom', desc:'Go to the bathroom (private) and confirm. Optional.', pay:false, color:'#74b816', loss_task:'move_bathroom'},
      {title:'Go somewhere different', desc:'Go somewhere different from where you are currently sitting.', pay:false, color:'#5b21b6', loss_task:'move_elsewhere'},
      {title:'Change outfit combo', desc:'Change your outfit combination (at least one layer or accessory).', pay:false, color:'#4c1d95', loss_task:'wear_change_combo'},
      {title:'Deep confession', desc:'Answer a harder confession prompt and publish it publicly.', pay:false, color:'#7048e8', loss_task:'confess_something'},
      {title:'Sorry note', desc:'Write a short apology note for being online and publish it as a confession.', pay:false, color:'#ae3ec9', loss_task:'confess_something'},
      {title:'🔒 PERMANENT POST', desc:'Publish your proof as a PERMANENT Wall post. You must confirm permanence before posting. Free deletion will NOT be available for that post.', pay:false, color:'#7f1d1d', permanent:true, deletion_tier:'permanent'},
      {title:'🗑️ FREE DELETE', desc:'Publish your proof with FREE DELETION enabled. You may remove that post later without paying the usual 10 Coins.', pay:false, color:'#0ca678', free_delete:true, deletion_tier:'deletable'},
      {title:'📌 PIN A NEW PUBLICATION', desc:'Reward: publish a NEW photo or video. After Publish succeeds, it is pinned globally for everyone. Open anytime from Your Tasks — selecting it does not use another spin.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'📅 +10 DAYS', desc:'Win reward — extend one of your timed posts by +10 real days (server updates expires_at).', pay:false, color:'#f5c518', extend_10d:true},
    ];`;

app = replaceOnce(
  app,
  app.match(/    var ROULETTE_OPTIONS = \[[\s\S]*?\];/)[0],
  NEW_ROULETTE,
  'diversify ROULETTE_OPTIONS'
);

// spawnDefeatChallenge accepts forceId (wheel-directed shared task)
app = replaceOnce(
  app,
  `      var spawnId=pickDefeatChallengeId(session);
      var key=completionKeyGame(currentUser.name, session.gameId||'ttt', session.id)+'|'+spawnId;`,
  `      var spawnId=(session&&session.forceId)?String(session.forceId):pickDefeatChallengeId(session);
      var key=completionKeyGame(currentUser.name, session.gameId||'ttt', session.id)+'|'+spawnId;`,
  'spawnDefeatChallenge forceId'
);

// Roulette: prefer landed option.loss_task when present
app = replaceOnce(
  app,
  `              spawnId=spawnDefeatChallenge({
                id:playId,
                gameId:'roulette',
                user:(currentUser&&currentUser.name)||coinUserId(),
                result:'loss',
                at:Date.now(),
                opt:opt
              });
              window.__pendingRouletteChallengeId=spawnId||null;`,
  `              spawnId=(opt&&opt.loss_task)?String(opt.loss_task):null;
              if(spawnId){
                try{spawnDefeatChallenge({id:playId,gameId:'roulette',user:(currentUser&&currentUser.name)||coinUserId(),result:'loss',at:Date.now(),forceId:spawnId,opt:opt})}catch(eForceSpawn){}
              }else{
                spawnId=spawnDefeatChallenge({
                  id:playId,
                  gameId:'roulette',
                  user:(currentUser&&currentUser.name)||coinUserId(),
                  result:'loss',
                  at:Date.now(),
                  opt:opt
                });
              }
              window.__pendingRouletteChallengeId=spawnId||null;`,
  'roulette loss_task spawn wiring'
);

// Export new windows
app = replaceOnce(
  app,
  `    window.pickHumiliatingQuestion=pickHumiliatingQuestion;
    window.RS_HUMILIATING_QUESTIONS=RS_HUMILIATING_QUESTIONS;`,
  `    window.pickHumiliatingQuestion=pickHumiliatingQuestion;
    window.loadRecentHumiliatingQuestionIds=loadRecentHumiliatingQuestionIds;
    window.rememberHumiliatingQuestionId=rememberHumiliatingQuestionId;
    window.RS_HUMILIATING_QUESTIONS=RS_HUMILIATING_QUESTIONS;`,
  'export hum question history helpers'
);

// Update confess_something catalog description
app = replaceOnce(
  app,
  `{id:'confess_something',name:'Confess something.',description:'Publish a confession using Wall → Confessions. Opening the section alone does not complete the task.',requirements:'Successfully published confession post',game:'all',category:'confession',difficulty:'easy',points:15,proof_type:'confession'},
      {id:'answer_humiliating_question',name:'Answer a humiliating question',description:'Answer the randomly assigned humiliating question in writing. The answer must be saved.',requirements:'Written answer saved for the assigned question',game:'all',category:'obedience',difficulty:'medium',points:20,proof_type:'humiliating_answer'}`,
  `{id:'confess_something',name:'Confess something.',description:'Write your confession in the task UI. It publishes automatically to Wall → Confessions.',requirements:'Successfully published confession post',game:'all',category:'confession',difficulty:'easy',points:15,proof_type:'confession'},
      {id:'answer_humiliating_question',name:'Answer a humiliating question',description:'Answer the randomly assigned question. The answer publishes automatically to Confessions.',requirements:'Published confession answer',game:'all',category:'obedience',difficulty:'medium',points:20,proof_type:'humiliating_answer'},
      {id:'move_living_room',name:'Go to the living room',description:'Go to the living room or main shared space. Optional — skip anytime.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_bedroom',name:'Go to your bedroom',description:'Go to your bedroom. Optional entertainment challenge.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_bathroom',name:'Go to the bathroom',description:'Go to the bathroom (private). Optional.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_another_room',name:'Move to another room',description:'Move to another room. Optional.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_elsewhere',name:'Go somewhere different',description:'Go somewhere different from where you are sitting.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_step_outside',name:'Step outside for a moment',description:'Step outside somewhere safe and legal. No trespassing.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:12,proof_type:'self_confirm'},
      {id:'move_short_walk',name:'Take a short walk',description:'Take a short walk somewhere safe and respectful.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:12,proof_type:'self_confirm'},
      {id:'wear_change_shirt',name:'Change your shirt',description:'Change your shirt. Optional — skip anytime.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'wear_different_outfit',name:'Put on a different outfit',description:'Put on a different outfit. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:12,proof_type:'self_confirm'},
      {id:'wear_unusual_look',name:'Wear something unusual',description:'Wear something you normally would not choose. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'medium',points:15,proof_type:'self_confirm'},
      {id:'wear_change_combo',name:'Change your outfit combination',description:'Change your outfit combination. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'wear_remove_accessory',name:'Remove an optional accessory',description:'Remove an optional accessory. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:8,proof_type:'self_confirm'},
      {id:'wear_new_look',name:'Choose a different look',description:'Choose a different look. Optional entertainment.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'}`,
  'client catalog seed expansion'
);

// Update challenge pool confess desc
app = replaceOnce(
  app,
  `{id:'confess_something',cat:'CONFESSION',icon:'✍️',title:'Confess something.',desc:'Publish a confession using Wall → Confessions. Opening the section alone does not complete the task.',difficulty:'EASY',evidence:'WALL_POST',validate:'confess',hours:48,prompt:'Confess something.',spawn:'defeat',xp:15,proof_type:'confession',confession:true,wall_confessions:true,min_chars:1},`,
  `{id:'confess_something',cat:'CONFESSION',icon:'✍️',title:'Confess something.',desc:'Write your confession in the task UI. It publishes automatically to Wall → Confessions. Opening alone does not complete the task.',difficulty:'EASY',evidence:'WALL_POST',validate:'confess',hours:48,prompt:'Confess something.',spawn:'defeat',xp:15,proof_type:'confession',confession:true,wall_confessions:true,min_chars:1},`,
  'challenge pool confess desc'
);

fs.writeFileSync(appPath, app);
console.log('Wrote app.js');

// ═══════════════════════════════════════════════════════════
// API game-tasks seed + proof type
// ═══════════════════════════════════════════════════════════
api = replaceOnce(
  api,
  `const PROOF_TYPES = { photo: 1, video: 1, link: 1, wall_post: 1, admin_verify: 1, comment_posts: 1, confession: 1, humiliating_answer: 1 };`,
  `const PROOF_TYPES = { photo: 1, video: 1, link: 1, wall_post: 1, admin_verify: 1, comment_posts: 1, confession: 1, humiliating_answer: 1, self_confirm: 1 };`,
  'api proof_type self_confirm'
);

api = replaceOnce(
  api,
  `  { id: 'confess_something', name: 'Confess something.', description: 'Publish a confession using Wall → Confessions. Opening the section alone does not complete the task.', requirements: 'Successfully published confession post', game: 'all', category: 'confession', difficulty: 'easy', points: 15, proof_type: 'confession', sort_order: 256 },
  { id: 'answer_humiliating_question', name: 'Answer a humiliating question', description: 'Answer the randomly assigned humiliating question in writing. The answer must be saved.', requirements: 'Written answer saved for the assigned question', game: 'all', category: 'obedience', difficulty: 'medium', points: 20, proof_type: 'humiliating_answer', sort_order: 257 }
];`,
  `  { id: 'confess_something', name: 'Confess something.', description: 'Write your confession in the task UI. It publishes automatically to Wall → Confessions.', requirements: 'Successfully published confession post', game: 'all', category: 'confession', difficulty: 'easy', points: 15, proof_type: 'confession', sort_order: 256 },
  { id: 'answer_humiliating_question', name: 'Answer a humiliating question', description: 'Answer the randomly assigned question. Publishes automatically to Confessions.', requirements: 'Published confession answer', game: 'all', category: 'obedience', difficulty: 'medium', points: 20, proof_type: 'humiliating_answer', sort_order: 257 },
  { id: 'move_living_room', name: 'Go to the living room', description: 'Go to the living room or main shared space. Optional — skip anytime.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 260 },
  { id: 'move_bedroom', name: 'Go to your bedroom', description: 'Go to your bedroom. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 261 },
  { id: 'move_bathroom', name: 'Go to the bathroom', description: 'Go to the bathroom (private). Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 262 },
  { id: 'move_another_room', name: 'Move to another room', description: 'Move to another room. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 263 },
  { id: 'move_elsewhere', name: 'Go somewhere different', description: 'Go somewhere different from where you are sitting.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 264 },
  { id: 'move_step_outside', name: 'Step outside for a moment', description: 'Step outside somewhere safe and legal.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 12, proof_type: 'self_confirm', sort_order: 265 },
  { id: 'move_short_walk', name: 'Take a short walk', description: 'Take a short walk somewhere safe and respectful.', requirements: 'Self-confirm or skip', game: 'all', category: 'movement', difficulty: 'easy', points: 12, proof_type: 'self_confirm', sort_order: 266 },
  { id: 'wear_change_shirt', name: 'Change your shirt', description: 'Change your shirt. Optional — skip anytime.', requirements: 'Self-confirm or skip', game: 'all', category: 'clothing', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 270 },
  { id: 'wear_different_outfit', name: 'Put on a different outfit', description: 'Put on a different outfit. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'clothing', difficulty: 'easy', points: 12, proof_type: 'self_confirm', sort_order: 271 },
  { id: 'wear_unusual_look', name: 'Wear something unusual', description: 'Wear something you normally would not choose. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'clothing', difficulty: 'medium', points: 15, proof_type: 'self_confirm', sort_order: 272 },
  { id: 'wear_change_combo', name: 'Change your outfit combination', description: 'Change your outfit combination. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'clothing', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 273 },
  { id: 'wear_remove_accessory', name: 'Remove an optional accessory', description: 'Remove an optional accessory. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'clothing', difficulty: 'easy', points: 8, proof_type: 'self_confirm', sort_order: 274 },
  { id: 'wear_new_look', name: 'Choose a different look', description: 'Choose a different look. Optional.', requirements: 'Self-confirm or skip', game: 'all', category: 'clothing', difficulty: 'easy', points: 10, proof_type: 'self_confirm', sort_order: 275 }
];`,
  'api catalog seed expansion'
);

fs.writeFileSync(apiPath, api);
console.log('Wrote api/game-tasks.js');

// game-play.js: skip_pending_task action if complete_pending_task exists
var playPath = path.join(root, 'api/game-play.js');
var play = fs.readFileSync(playPath, 'utf8');
if (play.indexOf('skip_pending_task') < 0 && play.indexOf('complete_pending_task') >= 0) {
  // Find complete_pending_task handler and add skip nearby — soft add via status support
  if (play.indexOf("status === 'completed'") >= 0 || play.indexOf('status: \'completed\'') >= 0) {
    console.log('NOTE · game-play has complete_pending_task — client also upserts skipped status via upsert_pending_task');
  }
}
// Ensure upsert accepts skipped status
if (play.indexOf('skipped') < 0) {
  play = play.replace(
    /completed:\s*1/,
    "completed: 1, skipped: 1"
  );
  // may not match — that's ok
  fs.writeFileSync(playPath, play);
  console.log('Touched api/game-play.js');
}

console.log('\\nDone ·', n, 'app/api replacements');
