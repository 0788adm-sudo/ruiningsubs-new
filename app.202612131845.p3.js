/* Ruinexpose app chunk 4/9 build 202612131845 */
    function submitTopicStatus(id){
      var text=(document.getElementById('topic-status').value||'').trim();
      var input=document.getElementById('topic-file');
      var files=input&&input.files?Array.prototype.slice.call(input.files).slice(0,5):[];
      if(!text && !files.length){toast('Write something');return}
      var user=(currentUser&&currentUser.name)?String(currentUser.name).replace(/^@/,''):('Anon_'+Math.floor(Math.random()*9000+1000));
      var mins=window.__topicMin||1440;
      var hasMedia=files.length>0;
      var post={id:'topic_'+Date.now(),user:user,title:text||id,desc:text,tags:hasMedia?[id,'exposed']:['normal_feed',id],community:id,created:Date.now(),expires:hasMedia?(Date.now()+mins*60000):0,views:0,likes:0,images:[],image:''};
      function finish(urls){
        post.images=urls||[];
        post.image=urls&&urls[0]||'';
        if(urls&&urls[0]&&/video|\.mp4|\.webm|\.mov/i.test(urls[0])) post.video=urls[0];
        posts=posts||[];
        posts.unshift(post);
        try{renderPosts()}catch(e){}
        toast(hasMedia?'Posted with timer':'Status posted. No timer.');
        openCommunity(id);
      }
      if(!files.length){finish([]);return}
      var left=files.length, urls=[];
      files.forEach(function(file,idx){
        var reader=new FileReader();
        reader.onload=function(){urls[idx]=reader.result; if(--left===0) finish(urls)};
        reader.readAsDataURL(file);
      });
    }
    window.submitTopicStatus=submitTopicStatus;



    function paintDiceResult(roll){
      roll=roll||window.lastDiceRoll||{};
      var face=Number(roll.face||(roll.n&&roll.n[0])||0)||0;
      var die=document.getElementById('die-d20'); if(die) die.textContent=face?String(face):'?';
      var modeEl=document.getElementById('dice-mode-text'); if(modeEl) modeEl.textContent=roll.mode_label||roll.mode||'—';
      var taskEl=document.getElementById('dice-combined-task'); if(taskEl) taskEl.textContent=roll.text||roll.combined||roll.task||'—';
      var proofEl=document.getElementById('dice-task-text'); if(proofEl) proofEl.textContent=diceProofLabel(roll.proof_kind||roll.proof, roll.say);
      var pubEl=document.getElementById('dice-publish-text'); if(pubEl) pubEl.textContent=dicePublishLabel(roll.publish);
      var nums=document.getElementById('dice-roll-numbers');
      if(nums) nums.textContent=(roll.mode_label||roll.mode||'Mode')+' · d20 → '+face;
      var box=document.getElementById('dice-result'); if(box) box.classList.add('show');
    }
    async function rollExposureDice(opts){
      opts=opts||{};
      if(window.__diceRolling) return;
      var modeId=getSelectedDiceModeId();
      if(!modeId){ toast('Pick a mode first'); return; }
      window.__diceRolling=true;
      try{updateDiceUI()}catch(e){}
      var dieEl=document.getElementById('die-d20');
      var resEl=document.getElementById('dice-result');
      if(resEl) resEl.classList.remove('show');
      if(dieEl){ dieEl.classList.add('spin'); dieEl.textContent=String(1+Math.floor(Math.random()*20)); }
      if(window.__diceTickIv){try{clearInterval(window.__diceTickIv)}catch(e){}}
      window.__diceTickIv=setInterval(function(){
        if(dieEl) dieEl.textContent=String(1+Math.floor(Math.random()*20));
      },90);
      function stopDiceTeaser(){
        if(window.__diceTickIv){try{clearInterval(window.__diceTickIv)}catch(e){} window.__diceTickIv=null;}
        if(dieEl) dieEl.classList.remove('spin');
      }
      var s=updateDiceUI();
      var useFree=!!s.freeLeft && !opts.forcePaid;
      var usePaidCredit=!!s.paidLeft && !useFree;
      if(!useFree && !usePaidCredit){
        stopDiceTeaser();
        window.__diceRolling=false;
        toast('Free uses exhausted. Buy 10 rolls for 10 Coins.');
        try{openGamePackModal('dice')}catch(e){}
        var buy=document.getElementById('btn-dice-buy');
        if(buy) buy.style.display='block';
        try{openNeedCoins({cost:(typeof DICE_PACK_FC!=='undefined'?DICE_PACK_FC:10),why:'dice_pack'})}catch(e){}
        try{updateDiceUI()}catch(e){}
        return;
      }
      var playId='dice_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var charged=null;
      try{
        charged=await apiGamePlay({
          game:'dice',
          play_id:playId,
          mode:modeId,
          dice_mode:modeId,
          force_paid:!useFree,
          paid:!useFree,
          user:coinUserId()
        });
      }catch(e){charged={ok:false}}
      if(!charged||!charged.ok){
        stopDiceTeaser();
        window.__diceRolling=false;
        if(charged&&(charged.error==='free_exhausted'||charged.error==='insufficient')){
          if(charged.recovery_ends_at){
            window.__gameFreeRecovery=window.__gameFreeRecovery||{};
            window.__gameFreeRecovery.dice=Number(charged.recovery_ends_at)||0;
          }
          if(isAnonPlayer()||charged.error==='free_exhausted'){
            toast('Free uses exhausted'+(gameRecoveryLabel('dice')?(' · '+gameRecoveryLabel('dice')):'. Buy 10 rolls for 10 Coins.'));
            try{openGamePackModal('dice')}catch(e){}
          }else{
            toast('Insufficient Coins — need 10 Coins');
            try{openNeedCoins({cost:10,why:'dice'})}catch(e){}
          }
          try{updateDiceUI()}catch(e){}
          return;
        }
        toast('Could not record roll on server — try again');
        try{updateDiceUI()}catch(e){}
        return;
      }else{
        if(charged.free||!charged.paid) saveDiceUsed();
        else if(usePaidCredit || charged.pack) consumePaidDice();
        if(charged.free_left!=null){
          window.__gameFreeLeft=window.__gameFreeLeft||{};
          window.__gameFreeLeft.dice=Number(charged.free_left)||0;
        }
        if(charged.pack_spins!=null) window.__dicePackSpins=Number(charged.pack_spins)||0;
        if(charged.recovery_ends_at){
          window.__gameFreeRecovery=window.__gameFreeRecovery||{};
          window.__gameFreeRecovery.dice=Number(charged.recovery_ends_at)||0;
        }
        if(charged.label) toast(charged.label);
      }
      var serverDice=charged&&charged.dice;
      // Prefer server shuffle-bag face; keep a local bag only as offline fallback.
      var localPick=serverDice ? pickCoherentDiceLocal(modeId) : pickClientDiceFromBag(modeId);
      var roll=serverDice||localPick;
      if(!roll.face && roll.face_idx) roll.face=roll.face_idx;
      if(!roll.mode) roll.mode=modeId;
      if(!roll.mode_id) roll.mode_id=roll.mode||modeId;
      if(!roll.mode_label) roll.mode_label=localPick.mode_label||modeId;
      if(!roll.text) roll.text=roll.task||localPick.text;
      // Sync client bag when server drew a face so reload cannot reshuffle locally out of band.
      try{
        if(serverDice && serverDice.face){
          var bagSync=loadClientDiceBag(modeId);
          var faceDrawn=Number(serverDice.face)||0;
          if(bagSync && Array.isArray(bagSync.remaining) && faceDrawn){
            bagSync.remaining=bagSync.remaining.filter(function(n){return Number(n)!==faceDrawn});
            if(!Array.isArray(bagSync.drawn)) bagSync.drawn=[];
            if(bagSync.drawn.indexOf(faceDrawn)<0) bagSync.drawn.push(faceDrawn);
            if(!bagSync.remaining.length){
              var apiBag=getDiceModesApi();
              if(apiBag && typeof apiBag.createDiceShuffleBag==='function'){
                var refreshed=apiBag.createDiceShuffleBag(modeId);
                refreshed.cycle=(Number(bagSync.cycle)||0)+1;
                bagSync=refreshed;
              }
            }
            saveClientDiceBag(modeId, bagSync);
          }
        }
      }catch(eBagSync){}
      var proofKind=String(roll.proof||roll.proof_kind||localPick.proof||'photo').toLowerCase();
      if(proofKind!=='photo' && proofKind!=='video') proofKind=localPick.proof||'photo';
      var publishKind=String(roll.publish||roll.destination||localPick.publish||'upload').toLowerCase();
      var face=Math.max(1,Math.min(20, Number(roll.face||localPick.face)||1));
      var taskCaption=buildDiceTaskTextFromRoll(Object.assign({}, roll, {face:face, proof:proofKind, publish:publishKind}));
      var settleAt=Date.now()+700;
      var waitMore=Math.max(0, settleAt-Date.now());
      setTimeout(function(){
        stopDiceTeaser();
        window.lastDiceRoll={
          mode:roll.mode||modeId,
          mode_id:roll.mode_id||roll.mode||modeId,
          mode_label:roll.mode_label||modeId,
          face:face,
          n:[face],
          text:roll.text||localPick.text,
          combined:taskCaption,
          task:taskCaption,
          proof:roll.text||localPick.text,
          proof_kind:proofKind,
          proof_type:roll.proof_type||proofKind,
          submission_type:roll.submission_type||'',
          destination:roll.destination||(publishKind==='wall'||publishKind==='twitter'?'wall':'private'),
          catalog_task_id:roll.catalog_task_id||roll.task_id||('dice_'+(roll.mode||modeId)+'_'+face),
          task_id:roll.task_id||roll.catalog_task_id||('dice_'+(roll.mode||modeId)+'_'+face),
          publish:publishKind,
          say:roll.say||localPick.say||'',
          wear:roll.mode_label||roll.wear||modeId,
          pose:'Face '+face,
          where:dicePublishLabel(publishKind),
          playId:playId,
          game:'dice'
        };
        try{localStorage.setItem('rs_dice_last',JSON.stringify(window.lastDiceRoll))}catch(e){}
        paintDiceResult(window.lastDiceRoll);
        window.__diceRolling=false;
        updateDiceUI();
        try{loadFagBalance()}catch(e){}
        try{if(isRegistered()) awardGameXp('game_play','dice_'+playId)}catch(e){}
        try{if(isRegistered()) reportDailyActivity('dice_complete', String(playId||('dice_'+Date.now())))}catch(eD2){}
        try{
          var dicePinPrize=!!(charged&&(charged.pin_prize||(charged.dice&&charged.dice.pin_prize)));
          if(dicePinPrize){
            var dicePinTask=unlockPinPublicationReward('dice', playId, {badge:'dice'});
            if(dicePinTask){
              toast('📌 PIN A NEW PUBLICATION unlocked — open it from Your Tasks anytime');
              try{
                var modeElD=document.getElementById('dice-mode-text');
                var taskElD=document.getElementById('dice-combined-task');
                var proofElD=document.getElementById('dice-task-text');
                var pubElD=document.getElementById('dice-publish-text');
                if(modeElD) modeElD.textContent='📌 PIN A NEW PUBLICATION';
                if(taskElD) taskElD.textContent='Reward unlocked — soft rolls do not erase this.';
                if(proofElD) proofElD.textContent=pinPublicationPublicCopy();
                if(pubElD) pubElD.textContent='Publish a NEW post to auto-pin.';
              }catch(eUiD){}
            }else{
              try{renderProgressiveTasks('dice')}catch(e3){}
            }
          }else{
            // Catalog face owns the mission — never adopt shared confess/comment spawns.
            // Never downgrade Exposure Dice evidence into self-confirm ("I did it").
            window.__pendingDiceChallengeId=null;
            // New roll: drop sticky composer from a prior task (PIN stays in the pending list).
            try{clearGameComposerState()}catch(eClrDice){}
            var diceTaskOpts=buildDiceAssignmentOpts(window.lastDiceRoll, playId);
            var prog=registerProgressivePlayTask('dice', playId, diceTaskOpts);
            if(!prog){
              try{renderProgressiveTasks('dice')}catch(e3){}
            }
          }
          try{refreshDiceDailyStatus()}catch(eDaily){}
        }catch(e){}
      }, waitMore);
    }
    window.rollExposureDice=rollExposureDice;
    function publishDiceProof(){
      var r=window.lastDiceRoll;
      if(!r){
        try{r=JSON.parse(localStorage.getItem('rs_dice_last')||'null')}catch(e){r=null}
      }
      if(!r){toast('Roll first');return}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      var playId=r.playId||('dice_'+Date.now());
      // Prefer the already-registered progressive assignment for this roll (reload-safe).
      var task=findGameTaskBySession('dice', playId);
      if(!task || isInactiveGameTaskStatus(task.status)){
        task=assignGameTask(buildDiceAssignmentOpts(r, playId));
      }
      // Restore publication proof if a prior shared spawn polluted this roll into confess/self-confirm.
      if(task){
        task=sanitizeDiceAssignmentInPlace(Object.assign({}, task, buildDiceAssignmentOpts(r, playId), {id:task.id, sessionId:playId, status:task.status||'assigned'}))||task;
      }
      window.__pendingDiceChallengeId=null;
      window.__pendingDicePublish={playId:playId,at:Date.now(),taskId:task&&task.id||''};
      openGameTaskPublish(task);
    }
    window.publishDiceProof=publishDiceProof;

function pendingRouletteTasks(){
      // Prefer progressive session tasks (max 15 pending); fall back to legacy pending store.
      try{
        var prog=listProgressiveTasks('roulette').map(function(r){return r.task}).filter(function(t){return t&&t.status!=='completed'});
        if(prog.length) return prog;
      }catch(e){}
      return pendingGameTasks().filter(function(t){return t&&String(t.gameId||'')==='roulette'});
    }
    function selectRouletteTask(taskId){
      return selectProgressiveTask(taskId, 'roulette');
    }
    function renderRouletteTaskPicker(selectedId){
      if(selectedId) window.__activeGameTaskId=selectedId;
      try{renderProgressiveTasks('roulette')}catch(e){}
    }
    function restoreRouletteChallengeUI(){
      if(rouletteSpinning) return;
      var opt=lastRouletteOpt;
      var playId=lastRoulettePlayId||'';
      try{
        if(!opt||!opt.title){
          var saved=JSON.parse(localStorage.getItem('rs_roulette_last_challenge')||'null');
          if(saved&&saved.title){
            opt={
              title:saved.title,
              desc:saved.desc||'',
              permanent:!!saved.permanent,
              free_delete:!!saved.free_delete,
              deletion_tier:saved.deletion_tier||'',
              pin:!!saved.pin,
              pin_prize:!!saved.pin,
              extend_10d:!!saved.extend_10d,
              coins:Number(saved.coins)||0,
              coins_prize:!!(saved.coins_prize||saved.coins),
              confession:!!saved.confession,
              questionText:saved.questionText||'',
              loss_task:saved.loss_task||null
            };
            playId=saved.playId||playId;
            lastRouletteOpt=opt;
            lastRoulettePlayId=playId;
          }
        }
      }catch(e){}
      // Prefer showing the latest pending roulette task if last challenge was lost.
      if(!opt||!opt.title){
        try{
          var pend=pendingRouletteTasks();
          if(pend.length){
            var t=pend[0];
            opt={
              title:t.title,
              desc:t.desc||t.instructions||'',
              permanent:!!t.permanent,
              free_delete:!!t.free_delete,
              deletion_tier:t.deletion_tier||'',
              coins:Number(t.coins)||0,
              coins_prize:!!(t.coins_prize||isCoinsRewardTask(t)),
              confession:!!(t.confession||t.taskKind==='confess'),
              questionText:t.questionText||'',
              loss_task:t.challengeId||null
            };
            playId=t.sessionId||playId;
            lastRouletteOpt=opt;
            lastRoulettePlayId=playId;
          }
        }catch(e){}
      }
      var resBox=document.getElementById('roulette-result');
      if(!opt||!opt.title){
        if(resBox) resBox.classList.remove('show');
        try{renderRouletteTaskPicker()}catch(e){}
        return;
      }
      // Keep an open in-panel confession composer (do not wipe draft / redirect).
      if(window.__rouletteConfessOpen){
        if(resBox) resBox.classList.add('show');
        setRouletteConfessingUi(true);
        try{renderRouletteTaskPicker()}catch(e){}
        return;
      }
      var titleEl=document.getElementById('roulette-result-title');
      var descEl=document.getElementById('roulette-result-desc');
      var payBox=document.getElementById('roulette-pay-box');
      var pubBtn=document.getElementById('btn-roulette-publish');
      var acceptBtn=document.getElementById('btn-roulette-accept');
      var claimBtn=document.getElementById('btn-roulette-claim-coins');
      if(titleEl) titleEl.textContent=opt.title;
      if(descEl) descEl.textContent=opt.desc||'';
      if(payBox) payBox.style.display='none';
      var isCoinsPrize=!!(opt.coins_prize||opt.coins||(opt.rewardKind==='coins_10'));
      var isPrize=!!(opt.pin||opt.pin_prize||opt.extend_10d||isCoinsPrize);
      var lossId=String(opt.loss_task||window.__pendingRouletteChallengeId||'');
      var isSelfUi=lossId.indexOf('move_')===0||lossId.indexOf('wear_')===0;
      var isCmtUi=lossId==='comment_on_3_random_posts';
      var isConfessUi=lossId==='confess_something'||!!opt.confession;
      var isHumUi=lossId==='answer_humiliating_question';
      if(pubBtn){
        pubBtn.style.display=isPrize?'none':'block';
        pubBtn.textContent=isPrize?'':(opt.permanent?'Publish PERMANENT proof':(opt.free_delete?'Publish (free delete)':(isCmtUi?'Open comment task':(isConfessUi?'Write confession':(isHumUi?'Answer question':(isSelfUi?'Open challenge':'Publish proof'))))));
      }
      if(acceptBtn){
        acceptBtn.style.display=isPrize?'none':'block';
        acceptBtn.textContent=isSelfUi||isCmtUi||isConfessUi||isHumUi?'Open challenge':'I accept — do it';
      }
      if(claimBtn){
        var claimedUi=false;
        try{
          var ct=findGameTaskBySession('roulette', playId);
          claimedUi=!!(ct&&isCoinsRewardTask(ct)&&(ct.coinsClaimed||ct.claimed||String(ct.status)==='completed'));
        }catch(eCu){}
        claimBtn.style.display=isCoinsPrize?'block':'none';
        claimBtn.disabled=!!claimedUi;
        claimBtn.textContent=claimedUi?'Claimed':'Claim';
      }
      if(resBox){
        resBox.classList.add('show');
        resBox.classList.remove('is-confessing');
      }
      try{renderRouletteTaskPicker()}catch(e){}
    }
    function openRoulette(opts){
      opts=opts||{};
      showPanel('roulette');
      buildRouletteWheel();
      try{
        loadFagBalance().then(function(){
          return syncRouletteServerState();
        }).then(function(){updateRouletteSpinsUI()}).catch(function(){updateRouletteSpinsUI()});
      }catch(e){updateRouletteSpinsUI()}
      renderRouletteHistory();
      // Preserve spin result + pending tasks when returning from New Post / other panels.
      // Only hide the result card while a spin animation is in progress.
      if(rouletteSpinning){
        var resSpin=document.getElementById('roulette-result');
        if(resSpin) resSpin.classList.remove('show');
      }else{
        restoreRouletteChallengeUI();
        if(opts.restore){
          setTimeout(function(){
            try{
              var anchor=document.getElementById('roulette-task-picker');
              if(anchor&&anchor.classList.contains('show')){
                anchor.scrollIntoView({behavior:'smooth',block:'nearest'});
              }else{
                var r=document.getElementById('roulette-result');
                if(r&&r.classList.contains('show')) r.scrollIntoView({behavior:'smooth',block:'nearest'});
              }
            }catch(e){}
          },60);
        }
      }
      try{checkRouletteUnlock(true)}catch(e){}
      try{renderGameTasksSection('roulette')}catch(e){}
      // Custom 30 options removed — ignore any leftover local custom wheel.
    }
    window.pendingRouletteTasks=pendingRouletteTasks;
    window.selectRouletteTask=selectRouletteTask;
    window.renderRouletteTaskPicker=renderRouletteTaskPicker;
    window.restoreRouletteChallengeUI=restoreRouletteChallengeUI;
    function renderRouletteHistory(){
      var d = getRouletteSpins();
      var hist = (d.hist || []).slice(0,8);
      var box = document.getElementById('roulette-hist-list');
      var wrap = document.getElementById('roulette-history');
      if(!box || !wrap) return;
      if(!hist.length){ wrap.style.display = 'none'; return; }
      wrap.style.display = 'block';
      var pendByPlay={};
      try{
        pendingRouletteTasks().forEach(function(t){
          if(t&&t.sessionId) pendByPlay[String(t.sessionId)]=t;
        });
      }catch(e){}
      box.innerHTML = hist.map(function(h){
        var task=h&&h.playId?pendByPlay[String(h.playId)]:null;
        if(task){
          return '<button type="button" class="roulette-hist-item roulette-task-btn is-available" data-roulette-hist-task="'+esc(task.id)+'" style="width:100%;margin:0 0 6px"><span>'+esc(h.title||'')+'</span><span class="rt-cta">Open</span></button>';
        }
        return '<div class="roulette-hist-item"><span>'+esc(h.title||'')+'</span><span style="color:var(--muted);white-space:nowrap">'+ago(h.at)+'</span></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-roulette-hist-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          try{selectRouletteTask(btn.getAttribute('data-roulette-hist-task'))}catch(e){toast('Could not open task')}
        };
      });
    }
    var __rouletteTeaserRaf=null;
    function stopRouletteTeaser(){
      if(__rouletteTeaserRaf){
        try{cancelAnimationFrame(__rouletteTeaserRaf)}catch(e){}
        __rouletteTeaserRaf=null;
      }
      if(window.__rouletteTeaserAngle!=null && isFinite(window.__rouletteTeaserAngle)){
        rouletteAngle=Number(window.__rouletteTeaserAngle)||rouletteAngle;
      }
      window.__rouletteTeaserAngle=null;
    }
    function startRouletteTeaser(){
      stopRouletteTeaser();
      var wheel=document.getElementById('roulette-wheel');
      if(!wheel) return;
      wheel.style.transition='none';
      wheel.style.animation='none';
      wheel.style.willChange='transform';
      try{wheel.classList.add('is-teasing')}catch(e){}
      var base=Number(rouletteAngle)||0;
      if(!isFinite(base)) base=0;
      var t0=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
      function frame(now){
        if(!rouletteSpinning){ stopRouletteTeaser(); return; }
        var elapsed=(now||Date.now())-t0;
        var deg=base+(elapsed/1000)*1080; // 3 rev/s while waiting on server
        window.__rouletteTeaserAngle=deg;
        wheel.style.transform='rotate('+deg+'deg)';
        __rouletteTeaserRaf=requestAnimationFrame(frame);
      }
      __rouletteTeaserRaf=requestAnimationFrame(frame);
    }
    function settleRouletteOnIndex(idx, onDone){
      // Capture live teaser angle before stopRouletteTeaser clears it into rouletteAngle.
      var live=window.__rouletteTeaserAngle;
      stopRouletteTeaser();
      var n=ROULETTE_OPTIONS.length||1;
      var seg=360/n;
      idx=((Number(idx)||0)%n+n)%n;
      var targetCenter=idx*seg+seg/2;
      var extraTurns=5+Math.floor(Math.random()*3);
      var finalAngle=extraTurns*360+(360-targetCenter);
      var current=(live!=null && isFinite(live))?Number(live):(Number(rouletteAngle)||0);
      if(!isFinite(current)) current=0;
      var currentMod=((current%360)+360)%360;
      var delta=finalAngle-currentMod;
      if(delta<360*4) delta+=360*4;
      // Animate from the normalized angle so transform values stay small and the
      // settle reliably finishes in ~6s (avoids long crawls from huge accumulated deg).
      rouletteAngle=currentMod+delta;
      var wheel=document.getElementById('roulette-wheel');
      if(wheel){
        try{wheel.classList.remove('is-teasing')}catch(e){}
        wheel.style.animation='none';
        wheel.style.transition='none';
        wheel.style.transform='rotate('+currentMod+'deg)';
        // Force reflow so the browser always paints the CSS transition.
        void wheel.offsetWidth;
        wheel.style.willChange='transform';
        wheel.style.transition='transform 6s cubic-bezier(0.12, 0.75, 0.18, 1)';
        wheel.style.transform='rotate('+rouletteAngle+'deg)';
      }
      setTimeout(function(){
        try{if(wheel) wheel.style.willChange='auto'}catch(e){}
        try{onDone&&onDone()}catch(e){}
      }, 6200);
    }
    window.spinRoulette=async function spinRoulette(opts){
      opts=opts||{};
      if(rouletteSpinning) return;
      if(window.__spinLock && Date.now()-window.__spinLock<800) return;
      // Lock + visual spin immediately so one tap feels instant (API may still be in flight).
      rouletteSpinning = true;
      window.__spinLock=Date.now();
      try{closeRouletteConfessionComposer({restore:false})}catch(eCloseConfess){}
      try{updateRouletteSpinsUI()}catch(e){}
      var resBox = document.getElementById('roulette-result');
      if(resBox){
        resBox.classList.remove('show');
        resBox.classList.remove('is-confessing');
      }
      startRouletteTeaser();

      var state = {freeLeft:ROULETTE_FREE_PER_DAY,paidLeft:0,bal:0};
      try{state = updateRouletteSpinsUI()||state}catch(e){}
      var freeLeft = Number(state.freeLeft)||0;
      var paidLeft = Number(state.paidLeft)||0;
      var bal = Number(state.bal||window.__fcLast||0);
      var forcePaid=!!opts.forcePaid;
      var useFree=freeLeft>0 && !forcePaid;
      // Soft pre-check (authoritative charge still happens server-side). Keep teaser running.
      if(!useFree && paidLeft<=0){
        // Refresh once before aborting — free left may have recovered.
        try{await syncRouletteServerState()}catch(e){}
        try{await loadFagBalance()}catch(e){}
        try{state = updateRouletteSpinsUI()||state}catch(e){}
        freeLeft = Number(state.freeLeft)||0;
        paidLeft = Number(state.paidLeft)||0;
        bal = Number(state.bal||window.__fcLast||0);
        useFree=freeLeft>0 && !forcePaid;
      }
      if(!useFree && paidLeft<=0){
        stopRouletteTeaser();
        rouletteSpinning=false;
        try{openRoulettePayment()}catch(e){}
        try{openGamePackModal('roulette')}catch(e){}
        toast('Free uses exhausted. Get 10 additional spins for 10 Coins.');
        try{if(bal<ROULETTE_PACK_FC) openNeedCoins({cost:ROULETTE_PACK_FC,why:'roulette_pack'})}catch(e){}
        try{updateRouletteSpinsUI()}catch(e){}
        return;
      }
      var playId='roulette_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var charged=null;
      try{
        charged=await apiGamePlay({
          game:'roulette',
          play_id:playId,
          force_paid:!useFree,
          paid:!useFree,
          option_count:ROULETTE_OPTIONS.length||40,
          prize_indices:(function(){
            var idxs=[];
            for(var pi=0;pi<(ROULETTE_OPTIONS||[]).length;pi++){
              var o=ROULETTE_OPTIONS[pi];
              if(o&&(o.pin||o.pin_prize||o.extend_10d||o.coins_prize||o.coins)) idxs.push(pi);
            }
            return idxs;
          })(),
          pin_indices:(function(){
            var idxs=[];
            for(var pi=0;pi<(ROULETTE_OPTIONS||[]).length;pi++){
              var o=ROULETTE_OPTIONS[pi];
              if(o&&(o.pin||o.pin_prize)) idxs.push(pi);
            }
            return idxs;
          })(),
          coin_indices:(function(){
            var idxs=[];
            for(var ci=0;ci<(ROULETTE_OPTIONS||[]).length;ci++){
              var co=ROULETTE_OPTIONS[ci];
              if(co&&(co.coins_prize||co.coins||co.rewardKind==='coins_10')) idxs.push(ci);
            }
            return idxs;
          })(),
          user:coinUserId()
        });
      }catch(e){charged={ok:false}}
      if(!charged||!charged.ok){
        stopRouletteTeaser();
        rouletteSpinning=false;
        if(charged&&charged.recovery_ends_at){
          window.__gameFreeRecovery=window.__gameFreeRecovery||{};
          window.__gameFreeRecovery.roulette=Number(charged.recovery_ends_at)||0;
        }
        if(charged&&(charged.error==='free_exhausted'||charged.error==='insufficient')){
          toast('Free uses exhausted'+(gameRecoveryLabel('roulette')?(' · '+gameRecoveryLabel('roulette')):'. Get 10 spins for 10 Coins.'));
          try{openRoulettePayment()}catch(e){}
          try{openGamePackModal('roulette')}catch(e){}
          try{updateRouletteSpinsUI()}catch(e){}
          return;
        }
        // Every spin must be recorded server-side — do not spin on client-only state.
        try{openRoulettePayment()}catch(e){}
        toast('Could not record spin on server — try again');
        try{updateRouletteSpinsUI()}catch(e){}
        return;
      }
      if(charged.free_left!=null) window.__rouletteFreeLeft=Number(charged.free_left)||0;
      if(charged.pack_spins!=null) window.__roulettePackSpins=Number(charged.pack_spins)||0;
      if(charged.recovery_ends_at){
        window.__gameFreeRecovery=window.__gameFreeRecovery||{};
        window.__gameFreeRecovery.roulette=Number(charged.recovery_ends_at)||0;
      }
      // Prefer server free/pack accounting over localStorage.
      if(charged.free===true) useFree=true;
      else if(charged.pack===true || charged.paid===true) useFree=false;
      if(!isFinite(rouletteAngle)) rouletteAngle=0;
      try{updateRouletteSpinsUI()}catch(e){}

      var n = ROULETTE_OPTIONS.length||1;
      // Server-authoritative landing index (fallback only if missing)
      var idx = (charged.result_idx!=null && isFinite(Number(charged.result_idx)))
        ? (Math.floor(Number(charged.result_idx)) % n)
        : Math.floor(Math.random() * n);
      if(idx<0) idx=0;

      settleRouletteOnIndex(idx, function(){
        rouletteSpinning = false;
        var opt = ROULETTE_OPTIONS[idx];
        var d = getRouletteSpins();
        if(useFree){
          d.used = (d.used || 0) + 1;
        } else if(paidLeft > 0){
          d.paidSpins = Math.max(0, (d.paidSpins||0) - 1);
        }
        d.hist = d.hist || [];
        d.hist.unshift({title: opt.title, at: Date.now(), idx: idx, playId:playId});
        d.hist = d.hist.slice(0, 12);
        saveRouletteSpins(d);
        updateRouletteSpinsUI();
        renderRouletteHistory();
        try{loadFagBalance()}catch(e){}

        lastRouletteOpt = opt;
        lastRoulettePlayId = playId;
        try{localStorage.setItem('rs_roulette_last_challenge', JSON.stringify({
          playId:playId,
          title:opt.title,
          desc:opt.desc||'',
          idx:idx,
          at:Date.now(),
          user:(currentUser&&currentUser.name)||'',
          permanent:!!opt.permanent,
          free_delete:!!opt.free_delete,
          deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':'')),
          pin:!!(opt.pin||opt.pin_prize),
          extend_10d:!!opt.extend_10d,
          coins:Number(opt.coins)||0,
          coins_prize:!!(opt.coins_prize||opt.coins),
          confession:!!opt.confession,
          questionText:opt.questionText||'',
          loss_task:opt.loss_task||null
        }))}catch(e){}
        var titleEl = document.getElementById('roulette-result-title');
        var descEl = document.getElementById('roulette-result-desc');
        var payBox = document.getElementById('roulette-pay-box');
        var payLink = document.getElementById('roulette-pay-link');
        var pubBtn = document.getElementById('btn-roulette-publish');
        var acceptBtn = document.getElementById('btn-roulette-accept');
        var claimBtn = document.getElementById('btn-roulette-claim-coins');
        if(titleEl) titleEl.textContent = opt.title;
        if(descEl) descEl.textContent = opt.desc;
        if(payBox) payBox.style.display = 'none';
        if(payLink){
          payLink.href = (typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan'));
          payLink.textContent = 'Buy Coins ($5 → 60 Coins)';
        }
        var isCoinsPrize=!!(opt && (opt.coins_prize || opt.coins));
        var isPrize=!!(opt && (opt.pin || opt.pin_prize || opt.extend_10d || isCoinsPrize));
        var lossIdSpin=String((opt&&opt.loss_task)||'');
        var isSelfSpin=lossIdSpin.indexOf('move_')===0||lossIdSpin.indexOf('wear_')===0;
        var isCmtSpin=lossIdSpin==='comment_on_3_random_posts';
        var isConfessSpin=lossIdSpin==='confess_something'||!!(opt&&opt.confession);
        var isHumSpin=lossIdSpin==='answer_humiliating_question';
        if(pubBtn){
          pubBtn.style.display = isPrize ? 'none' : 'block';
          pubBtn.textContent = opt && opt.permanent ? 'Publish PERMANENT proof' : (opt && opt.free_delete ? 'Publish (free delete)' : (isCmtSpin?'Open comment task':(isConfessSpin?'Write confession':(isHumSpin?'Answer question':(isSelfSpin?'Open challenge':'Publish proof')))));
        }
        if(acceptBtn){
          acceptBtn.style.display = isPrize ? 'none' : 'block';
          acceptBtn.textContent = (isSelfSpin||isCmtSpin||isConfessSpin||isHumSpin)?'Open challenge':'I accept — do it';
        }
        if(claimBtn){
          var alreadyClaimed=false;
          try{
            var claimTask=findGameTaskBySession('roulette', playId);
            alreadyClaimed=!!(claimTask&&(claimTask.coinsClaimed||claimTask.claimed||String(claimTask.status)==='completed')&&isCoinsRewardTask(claimTask));
          }catch(eCl0){}
          claimBtn.style.display = isCoinsPrize ? 'block' : 'none';
          claimBtn.disabled = !!alreadyClaimed;
          claimBtn.textContent = alreadyClaimed ? 'Claimed' : 'Claim';
        }
        if(resBox) resBox.classList.add('show');
        try{ resBox.scrollIntoView({behavior:'smooth', block:'nearest'}); }catch(e){}
        if(opt && (opt.pin || opt.pin_prize)){
          toast('📌 PIN A NEW PUBLICATION unlocked — open it from Your Tasks anytime');
        }else if(isCoinsPrize){
          toast('🪙 You win '+rouletteCoinsAmount(opt)+' coins — tap Claim');
        }else if(opt && opt.extend_10d){
          try{grantRouletteExtendReward(playId, opt)}catch(e){console.warn(e)}
          toast('📅 +10 DAYS — pick a timed post to extend');
        }else if(opt && opt.permanent){
          toast('🔒 PERMANENT — pick the task & publish proof');
        }else if(opt && opt.free_delete){
          toast('🗑️ FREE DELETE — pick the task & publish proof');
        }else if(isConfessSpin){
          toast('Confession ready — write it with Wall text format');
        }else{
          toast('Challenge ready — open it from Your Tasks');
        }
        try{if(isRegistered()) awardGameXp('game_play','roulette_'+playId)}catch(e){}
        try{if(isRegistered()) reportDailyActivity('roulette_complete', String(playId||('roulette_'+Date.now())))}catch(eR2){}
        // Progressive challenge after every completed spin. Max 15 pending.
        if(opt){
          try{
            var spawnId=null;
            var isPinPrize=!!(opt.pin||opt.pin_prize);
            if(!isPrize){
              // Prefer wheel-directed shared task. If the option has no loss_task mapping,
              // keep the landed wheel text as the progressive task (do not overwrite with a random pool pick).
              spawnId=(opt&&opt.loss_task)?String(opt.loss_task):null;
              if(spawnId){
                try{spawnDefeatChallenge({id:playId,gameId:'roulette',user:(currentUser&&currentUser.name)||coinUserId(),result:'loss',at:Date.now(),forceId:spawnId,opt:opt})}catch(eForceSpawn){}
              }
            }else{
              spawnId=null;
            }
            // Always sync/clear — never leave a previous spin's confess/comment id sticky.
            window.__pendingRouletteChallengeId=spawnId||null;
            // New spin: drop sticky composer from a prior task (PIN stays in the pending list).
            try{clearGameComposerState()}catch(eClrRou){}
            if(isPinPrize){
              // Shared unlock path — identical to Dice / Triki pin rewards.
              unlockPinPublicationReward('roulette', playId, {badge:'roulette'});
            }else if(isCoinsPrize){
              unlockCoinsReward('roulette', playId, {
                badge:'roulette',
                title:opt.title||'You win 10 coins',
                desc:opt.desc||'',
                coins:rouletteCoinsAmount(opt)
              });
            }else{
              var rouTaskOpts={
                gameId:'roulette',
                sessionId:playId,
                challengeId:spawnId||null,
                title:(opt.title||'Roulette task'),
                desc:(opt.desc||''),
                instructions:('Roulette task: '+(opt.title||'')+((opt.desc)?('\n'+opt.desc):'')+(isPrize?'\n\n(Prize outcome — still counts as your play challenge.)':'')),
                badge:'roulette',
                requireMedia:opt.requireMedia!==false && !opt.confession,
                permanent:!!opt.permanent,
                free_delete:!!opt.free_delete,
                deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':'')),
                rewardKind:'',
                autoPin:false,
                confession:!!opt.confession,
                questionText:opt.questionText||(opt.confession?opt.desc:'')||''
              };
              // Shared loss-task pool: comment / confess / humiliating question (and existing defs).
              try{
                if(spawnId && typeof enrichLossTaskOptsFromSpawn==='function'){
                  rouTaskOpts=enrichLossTaskOptsFromSpawn(rouTaskOpts, spawnId);
                }
              }catch(eCmtRou){}
              var rouAssigned=registerProgressivePlayTask('roulette', playId, rouTaskOpts);
              // Open the landed task immediately inside Roulette / Games play — no hub bounce.
              // assignGameTask is session-idempotent, so this never duplicates the same spin.
              if(rouAssigned){
                try{
                  window.__rouletteAccepted={
                    playId:playId,
                    title:opt.title||rouAssigned.title||'',
                    at:Date.now(),
                    challengeId:spawnId||rouAssigned.challengeId||null
                  };
                  localStorage.setItem('rs_roulette_accepted', JSON.stringify(window.__rouletteAccepted));
                }catch(eAcc){}
                try{
                  window.__composerReturn='roulette';
                  try{localStorage.setItem('rs_composer_return','roulette')}catch(eCrR){}
                  setTimeout(function(){
                    try{openGameTaskPublish(rouAssigned)}catch(eAutoRou){}
                  }, 0);
                }catch(eOpenRou){}
              }
            }
          }catch(e){}
        }
        try{renderProgressiveTasks('roulette')}catch(e){}
        try{renderRouletteTaskPicker()}catch(e){}
        try{renderRouletteHistory()}catch(e){}
      });
    };
    async function grantRouletteExtendReward(playId, opt){
      if(isAnonPlayer()){toast('Register to claim the +10 days reward');return null}
      var mine=(posts||[]).concat(normalFeedPosts||[]).filter(function(p){
        return p&&currentUser&&String(p.user||'')===String(currentUser.name||'')
          && Number(p.expires||0)>Date.now();
      });
      var postId='';
      if(mine.length){
        mine.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
        postId=String(mine[0].id||'');
      }else{
        postId=String(prompt('+10 days! Paste a timed post ID to extend:')||'').trim();
      }
      if(!postId){toast('You need a timed post for the +10 days reward');return null}
      var j=null;
      try{
        j=await apiGamePlay({
          game:'roulette',
          action:'claim_extend',
          play_id:String(playId||('roulette_ext_'+Date.now())),
          post_id:postId,
          user:coinUserId()
        });
      }catch(e){}
      if(j&&j.ok&&j.expires_at){
        try{
          var p=typeof findPostAnywhere==='function'?findPostAnywhere(postId):null;
          if(p) p.expires=Number(j.expires_at)||p.expires;
        }catch(e){}
        toast('+10 days applied to post #'+postId);
        try{renderPosts()}catch(e){}
        try{renderNormalFeed()}catch(e){}
      }else{
        toast((j&&j.label)||'Extend reward pending — try again');
      }
      return j;
    }
    window.grantRouletteExtendReward=grantRouletteExtendReward;
    async function claimGameCoinsReward(game, playId, opt){
      game=String(game||'roulette');
      if(game==='triki'||game==='ttt') game='tic_tac_toe';
      if(window.__claimingRouletteCoins){toast('Claim already in progress');return null}
      playId=String(playId||(game==='roulette'?lastRoulettePlayId:'')||'');
      opt=opt||(game==='roulette'?lastRouletteOpt:{})||{};
      if(!playId && game==='roulette'){
        try{
          var saved=JSON.parse(localStorage.getItem('rs_roulette_last_challenge')||'null');
          if(saved&&saved.playId){ playId=String(saved.playId); opt=Object.assign({},opt,saved); }
        }catch(e){}
      }
      if(!playId){toast(game==='roulette'?'Spin first to claim coins':'Finish a Triki match to claim coins');return null}
      var amount=rouletteCoinsAmount(opt);
      var task=null;
      try{task=findGameTaskBySession(game, playId)}catch(e){}
      if(task&&isCoinsRewardTask(task)&&(task.coinsClaimed||task.claimed||String(task.status)==='completed')){
        toast('Already claimed');
        try{
          var b0=document.getElementById('btn-roulette-claim-coins')||document.getElementById('ttt-open-spawn');
          if(b0){b0.disabled=true;b0.textContent='Claimed'}
        }catch(eB0){}
        return {ok:true,reused:true};
      }
      if(typeof isAnonPlayer==='function' && isAnonPlayer()){
        toast('Register to claim coin rewards');
        return null;
      }
      window.__claimingRouletteCoins=true;
      var btn=document.getElementById(game==='roulette'?'btn-roulette-claim-coins':'ttt-open-spawn');
      if(btn){btn.disabled=true;btn.textContent='Claiming…'}
      var j=null;
      try{
        // Ensure prize eligibility exists on the server before credit (race-safe).
        try{
          if(!task){
            task=unlockCoinsReward(game, playId, {
              badge:game,
              title:(opt&&opt.title)||('You win '+amount+' coins'),
              desc:(opt&&opt.desc)||'',
              coins:amount
            });
          }
          if(task){
            task.coins_prize=true;
            task.rewardKind=task.rewardKind||'coins_10';
            task.taskKind=task.taskKind||'coins_reward';
            task.coins=amount;
            try{syncPendingTaskToServer(task)}catch(eSyncPre){}
            try{
              await apiGamePlay({
                action:'upsert_pending_task',
                game:game,
                play_id:playId,
                task:task,
                user:coinUserId()
              });
            }catch(eUp){}
          }
        }catch(ePrep){}
        async function doClaim(){
          return apiGamePlay({
            game:game,
            action:'claim_coins',
            play_id:playId,
            coins:amount,
            user:coinUserId(),
            result:{title:(opt&&opt.title)||('You win '+amount+' coins'),coins:amount,coins_prize:true}
          });
        }
        try{j=await doClaim()}catch(e){j=null}
        // One retry after upsert when eligibility raced the first claim.
        if(j && !j.ok && String(j.error||'')==='no_coin_prize'){
          try{
            await new Promise(function(r){setTimeout(r,350)});
            if(task){
              await apiGamePlay({
                action:'upsert_pending_task',
                game:game,
                play_id:playId,
                task:Object.assign({},task,{coins_prize:true,rewardKind:'coins_10',taskKind:'coins_reward',status:'assigned'}),
                user:coinUserId()
              });
            }
            j=await doClaim();
          }catch(eRetry){}
        }
      }catch(e){j=null}
      try{
        if(j&&j.ok){
          if(j.balance!=null){
            window.__fcLast=Number(j.balance);
            window.__fcBalOk=true;
            try{paintFcBalanceUi(window.__fcLast)}catch(eP){}
          }
          try{await loadFagBalance()}catch(eL){}
          try{
            if(!task){
              task=unlockCoinsReward(game, playId, {badge:game,title:(opt&&opt.title)||('You win '+amount+' coins'),desc:(opt&&opt.desc)||'',coins:amount});
            }
            if(task){
              // Mark claimed only after confirmed server credit (atomic with j.ok).
              task.coinsClaimed=true;
              task.claimed=true;
              task.claimedAt=Date.now();
              task.status='completed';
              task.updatedAt=Date.now();
              var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
              persistGameTasksForUser(arr);
              try{syncPendingTaskToServer(task)}catch(eS){}
              try{completeGameTask(task.id, '')}catch(eC){}
            }
          }catch(eT){}
          try{
            if(game==='roulette'){
              renderProgressiveTasks('roulette');
              renderRouletteTaskPicker();
            }else if(game==='tic_tac_toe'){
              renderGameTasksSection('tic_tac_toe');
            }
          }catch(eR){}
          if(btn){btn.disabled=true;btn.textContent='Claimed'}
          toast(j.reused?('Already claimed · balance updated'):('+'+amount+' Coins credited'));
          return j;
        }
        // Never mark local task completed when credit failed.
        toast((j&&(j.message||j.error))||'Could not claim coins — try again');
        if(btn){btn.disabled=false;btn.textContent='Claim'}
        return j;
      }finally{
        window.__claimingRouletteCoins=false;
      }
    }
    function claimRouletteCoinsReward(playId, opt){
      return claimGameCoinsReward('roulette', playId, opt);
    }
    window.claimGameCoinsReward=claimGameCoinsReward;
    window.claimRouletteCoinsReward=claimRouletteCoinsReward;
    async function grantRoulettePinReward(playId, opt){
      if(isAnonPlayer()){toast('Register to claim the pin reward on your post');return null}
      var mine=(posts||[]).concat(normalFeedPosts||[]).filter(function(p){
        return p&&currentUser&&String(p.user||'')===String(currentUser.name||'');
      });
      var postId='';
      if(mine.length){
        mine.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
        postId=String(mine[0].id||'');
      }else{
        postId=String(prompt('Lucky pin! Paste your post ID to pin it:')||'').trim();
      }
      if(!postId){toast('You need one of your posts for the PINNED reward');return null}
      var j=null;
      try{
        j=await apiGamePlay({
          game:'roulette',
          action:'claim_pin',
          play_id:String(playId||('roulette_pin_'+Date.now())),
          post_id:postId,
          pin:true,
          result:{title:(opt&&opt.title)||'PINNED 48h',pin:true},
          user:coinUserId()
        });
      }catch(e){}
      var serverOk=!!(j&&(j.ok||j.featured_until||j.pin_granted));
      if(serverOk){
        try{authorizePinGrant(postId, 120000)}catch(e){}
        try{
          var until=Number(j.featured_until)|| (Date.now()+48*60*60*1000);
          rememberRouletteWonPin(postId, until, j);
          await adminPin(postId, true);
        }catch(e){}
        toast('🏆 Fijada ganada en la ruleta');
      }else if(j&&j.error==='anon_no_rewards'){
        toast('Register to claim pin rewards');
      }else{
        toast((j&&j.message)||'Pin reward pending — try again');
      }
      return j;
    }
    function rememberRouletteWonPin(postId, until, meta){
      postId=String(postId||'');
      if(!postId)return;
      try{
        var map=JSON.parse(localStorage.getItem('rs_roulette_won_pins')||'{}')||{};
        map[postId]={
          postId:postId,
          until:Number(until)||0,
          source:'roulette',
          badge:'roulette_won',
          label:'🏆 Fijada ganada en la ruleta',
          at:Date.now(),
          play_id:(meta&&meta.play_id)||''
        };
        localStorage.setItem('rs_roulette_won_pins', JSON.stringify(map));
      }catch(e){}
      try{
        (posts||[]).forEach(function(p){if(String(p.id)===postId){p.pinSource='roulette';p.rouletteWon=true;p.pinBadge='roulette_won'}});
        (normalFeedPosts||[]).forEach(function(p){if(String(p.id)===postId){p.pinSource='roulette';p.rouletteWon=true;p.pinBadge='roulette_won'}});
      }catch(e){}
    }
    function isRouletteWonPin(post){
      if(!post) return false;
      if(post.rouletteWon || post.pinSource==='roulette' || post.pinBadge==='roulette_won') return true;
      try{
        var map=JSON.parse(localStorage.getItem('rs_roulette_won_pins')||'{}')||{};
        var row=map[String(post.id||post.post_id||'')];
        if(row && row.source==='roulette'){
          if(row.until && Number(row.until)<Date.now()) return false;
          return true;
        }
      }catch(e){}
      try{
        var board=window.__pinBoard||[];
        for(var i=0;i<board.length;i++){
          var b=board[i];
          if(!b) continue;
          if(String(b.id||b.post_id)!==String(post.id)) continue;
          if(b.source==='roulette' || b.rouletteWon || b.badge==='roulette_won') return true;
        }
      }catch(e){}
      return false;
    }
    function pinBadgeHtml(post, feat){
      if(!feat) return '';
      if(isRouletteWonPin(post)){
        return '<div class="pinned-badge roulette-won">🏆 Fijada ganada en la ruleta</div>';
      }
      var pinLabel=(typeof isFeaturedProfile==='function' && isFeaturedProfile(post&&post.user))?'Featured':'Pinned';
      return '<div class="pinned-badge">'+pinLabel+'</div>';
    }
    window.grantRoulettePinReward=grantRoulettePinReward;
    window.isRouletteWonPin=isRouletteWonPin;
    window.pinBadgeHtml=pinBadgeHtml;


    function openSideMenu(){
      var bg=document.getElementById('side-menu-bg');
      var m=document.getElementById('side-menu');
      if(bg){bg.classList.add('show');bg.style.display='block';try{bg.style.pointerEvents='auto'}catch(e){}}
      if(m){m.classList.add('open');m.setAttribute('aria-hidden','false')}
    }
    function closeSideMenu(){
      var bg=document.getElementById('side-menu-bg');
      var m=document.getElementById('side-menu');
      if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true')}
      if(bg){
        bg.classList.remove('show');
        // Drop hit-testing immediately — do not wait for the opacity transition
        // (an opacity:0 + display:block layer freezes the whole site).
        try{bg.style.pointerEvents='none'}catch(e){}
        setTimeout(function(){if(bg&&!bg.classList.contains('show')){bg.style.display='none'}},220);
      }
    }

    var feedSearchQuery = '';
    function applyFeedSearch(){
      var q = (feedSearchQuery||'').trim().toLowerCase();
      var box = document.getElementById('posts-container');
      if(!box) return;
      // re-render with filter via existing renderPosts if available
      try{ renderPosts(); }catch(e){}
    }
    
    function postGender(p){
      var tags=p&&p.tags;
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags)) tags=[];
      var s=tags.join(' ').toLowerCase();
      if(tags.indexOf('gender_woman')>=0 || /(^|\s)#?woman\b|(^|\s)#?women\b|(^|\s)#?female\b/.test(s)) return 'woman';
      if(tags.indexOf('gender_trans')>=0 || /(^|\s)#?trans\b/.test(s)) return 'trans';
      if(tags.indexOf('gender_man')>=0 || /(^|\s)#?man\b|(^|\s)#?men\b|(^|\s)#?male\b/.test(s)) return 'man';
      if(tags.indexOf('gender_other')>=0 || /(^|\s)#?other\b|(^|\s)#?nb\b|(^|\s)#?nonbinary\b/.test(s)) return 'other';
      return '';
    }
    function genderLabel(g){
      return g==='woman'?'Woman':g==='trans'?'Trans':g==='other'?'Other':g==='man'?'Man':'';
    }
    function matchesFeedGender(p, filter){
      filter=String(filter||'all');
      if(!filter || filter==='all') return true;
      var g=postGender(p);
      // Other = explicitly tagged other OR untagged (still in All).
      if(filter==='other') return g==='other' || !g;
      return g===filter;
    }
    function syncFeedGenderUi(){
      var row=document.getElementById('feed-gender-row');
      if(!row)return;
      var cur=String(feedGenderFilter||'all');
      row.querySelectorAll('[data-gf]').forEach(function(x){
        var on=x.getAttribute('data-gf')===cur;
        x.classList.toggle('sel', on);
        x.setAttribute('aria-selected', on?'true':'false');
      });
      var tog=document.getElementById('btn-gender-toggle');
      if(tog){
        var lab=cur==='all'?'All':cur==='man'?'Men':cur==='woman'?'Women':cur==='other'?'Other':'Trans';
        tog.textContent='Filter: '+lab;
      }
    }
    function setFeedGenderFilter(g, btnEl){
      g=String(g||'all');
      if(['all','man','woman','trans','other'].indexOf(g)<0) g='all';
      var now=Date.now();
      if(window.__genderStamp && now-window.__genderStamp<160 && window.__genderLast===g) return;
      window.__genderStamp=now;
      window.__genderLast=g;
      feedGenderFilter=g;
      syncFeedGenderUi();
      try{renderPosts()}catch(e){}
    }
    window.setFeedGenderFilter=setFeedGenderFilter;
    window.matchesFeedGender=matchesFeedGender;
    function setupGenderPickers(){
      var box=document.getElementById('create-gender');
      if(box && !box.dataset.bound){
        box.dataset.bound='1';
        box.addEventListener('click',function(e){
          var b=e.target.closest('.gender-btn'); if(!b)return;
          selectedGender=b.getAttribute('data-g')||'man';
          box.querySelectorAll('.gender-btn').forEach(function(x){x.classList.toggle('sel',x===b)});
        });
      }
      var flt=document.getElementById('feed-gender-filter');
      var row=document.getElementById('feed-gender-row');
      if(flt && row && !flt.dataset.bound){
        flt.dataset.bound='1';
        row.style.display='flex';
        row.style.gap='8px';
        row.style.flexWrap='nowrap';
        row.style.overflowX='auto';
        function pick(e){
          var b=e&&e.target&&e.target.closest?e.target.closest('[data-gf]'):null;
          if(!b||!row.contains(b))return;
          try{e.preventDefault();e.stopPropagation()}catch(err){}
          setFeedGenderFilter(b.getAttribute('data-gf')||'all', b);
        }
        row.addEventListener('pointerup',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          pick(e);
        },true);
        row.addEventListener('click',pick,true);
        syncFeedGenderUi();
      }
    }
    function setupFeedSearch(){
      try{setupGenderPickers()}catch(e){}
      var inp = document.getElementById('feed-search');
      if(!inp) return;
      var t = null;
      inp.addEventListener('input', function(){
        feedSearchQuery = inp.value||'';
        clearTimeout(t);
        t = setTimeout(applyFeedSearch, 180);
      });
    }


    function bindAdminClicks(){
      if(window.__adminClickBound)return;
      window.__adminClickBound=true;
      document.addEventListener('click',function(ev){
        var el=ev.target;
        if(!el||!el.closest)return;
        var hit=el.closest('[data-admin]');
        if(!hit)return;
        ev.preventDefault();
        ev.stopPropagation();
        var act=hit.getAttribute('data-admin');
        var id=hit.getAttribute('data-id')||'';
        var user=hit.getAttribute('data-user')||'';
        var paid=hit.getAttribute('data-paid')==='1';
        var paidFc=hit.getAttribute('data-fc')==='1';
        var inputId=hit.getAttribute('data-input')||'';
        var requestId=hit.getAttribute('data-request-id')||'';
        try{
          if(act==='pin') return (window.approveFeature||approveFeature)(id);
          if(act==='cf-pin-approve') return (window.approveCloudflarePinRequest||approveCloudflarePinRequest)(id);
          if(act==='cf-pin-reject') return (window.rejectCloudflareRequest||rejectCloudflareRequest)(id);
          if(act==='unpin') return (window.adminUnpinFromPanel||adminUnpinFromPanel)(id);
          if(act==='unpin-dismiss') return (window.dismissFeatureReq||dismissFeatureReq)(id);
          if(act==='delete'){
            Promise.resolve((window.approveRemoveReq||approveRemoveReq)(id,{requester:user,requestId:requestId,sbRequestId:hit.getAttribute('data-sb-request-id')||''}))
              .catch(function(e){toast((e&&e.message)||'Approve failed')});
            return;
          }
          if(act==='remove-dismiss'){
            Promise.resolve((window.dismissRemoveReq||dismissRemoveReq)(id,{requester:user,paidWithFc:paidFc,requestId:requestId,sbRequestId:hit.getAttribute('data-sb-request-id')||'',nids:hit.getAttribute('data-nids')||''}))
              .catch(function(e){toast((e&&e.message)||'Reject failed')});
            return;
          }
          if(act==='remove-clear'){
            Promise.resolve((window.clearRemoveReqOnly||clearRemoveReqOnly)(id,{requester:user,requestId:requestId,sbRequestId:hit.getAttribute('data-sb-request-id')||'',nids:hit.getAttribute('data-nids')||''}))
              .catch(function(e){toast((e&&e.message)||'Clear failed')});
            return;
          }
          if(act==='remove-refund') return (window.refundRemoveReqFc||refundRemoveReqFc)(id,user);
          if(act==='pin-remind') return (window.remindPinPayment||remindPinPayment)(id,user);
          if(act==='remove-remind') return (window.remindRemovePayment||remindRemovePayment)(id,user);
          if(act==='print-approve') return (window.approveCloudflarePrintRequest||approveCloudflarePrintRequest)(id);
          if(act==='print-reject') return (window.rejectCloudflarePrintRequest||rejectCloudflarePrintRequest)(id,paid);
          if(act==='print-sent') return (window.markPrintRequestSent||markPrintRequestSent)(id);
          if(act==='print-verify') return (window.verifyPrintPayment||verifyPrintPayment)(id);
          if(act==='print-printing') return (window.markPrintPrinting||markPrintPrinting)(id);
          if(act==='coin-approve') return (window.approveCoinRequestCustom||approveCoinRequestCustom)(id,inputId);
          if(act==='coin-reject') return (window.rejectCoinRequestAdmin||rejectCoinRequestAdmin)(id);
        }catch(e){toast((e&&e.message)||'Admin action failed')}
      },true);
    }
    function setupAdminSections(){
      bindAdminClicks();
      var tabs=document.querySelectorAll('#admin-tabs .tab');
      if(!tabs.length) return;
      tabs.forEach(function(btn){
        btn.onclick=function(){
          var sec=btn.getAttribute('data-asec')||'pinned';
          openAdminSection(sec);
        };
      });
    }
    async function openAdminSection(sec){
      sec=String(sec||window.__adminSec||'pinned');
      window.__adminSec=sec;
      var tabs=document.querySelectorAll('#admin-tabs .tab');
      tabs.forEach(function(t){t.classList.toggle('active', t.getAttribute('data-asec')===sec)});
      ['pinned','pinreq','removereq','freeremoval','gamesreq','xpreq','stories','print','coins','users','restricted','more'].forEach(function(id){
        var el=document.getElementById('asec-'+id);
        if(el) el.style.display = (id===sec) ? 'block' : 'none';
      });
      try{
        if(sec==='pinned') await renderAdminPinnedList();
        else if(sec==='pinreq'){ window.__adminReqTab='pin'; await renderAdminReqTab('pin'); }
        else if(sec==='removereq'){ window.__adminReqTab='remove'; await renderAdminReqTab('remove'); }
        else if(sec==='freeremoval'){ await renderAdminFreeRemovals(); }
        else if(sec==='gamesreq'){ await renderAdminGamesRequests(); }
        else if(sec==='xpreq'){ try{await loadAdminXpConfig()}catch(eCfg){} try{await renderAdminXpLedger()}catch(eLed){} await renderAdminXpRewardRequests(); }
        else if(sec==='stories'){ await renderAdminStories(); }
        else if(sec==='print'){ window.__adminReqTab='print'; await renderAdminReqTab('print'); }
        else if(sec==='coins'){
          window.__adminReqTab='pays';
          await renderAdminReqTab('pays');
          try{await loadAdminCoins()}catch(e){}
          try{await loadAdminInbox()}catch(e){}
        }
        else if(sec==='users') await loadAdminUsers(window.__adminUsersPage||1);
        else if(sec==='restricted'){ await renderAdminRestrictedWords(); await renderAdminRestrictedBlocks(); }
      }catch(e){console.warn('openAdminSection',e)}
      try{refreshAdminBadges()}catch(e){}
    }
    window.openAdminSection=openAdminSection;

    async function adminRestrictedWordsApi(action, extra){
      var token='';
      try{token=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
      if(!token) throw new Error('Admin login required');
      var body=Object.assign({action:action}, extra||{});
      var r=await fetch('/api/restricted-words',{
        method:'POST',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify(body),
        cache:'no-store'
      });
      var j=await r.json().catch(function(){return {}});
      if(r.status===401){try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){};throw new Error('admin_required')}
      if(!r.ok||j.ok===false) throw new Error((j&&(j.message||j.error))||('HTTP '+r.status));
      return j;
    }
    async function renderAdminRestrictedWords(){
      var box=document.getElementById('admin-rw-terms');
      if(!box) return;
      box.innerHTML='<div class="empty">Loading…</div>';
      try{
        var j=await adminRestrictedWordsApi('admin_list');
        var terms=(j&&j.terms)||[];
        if(!terms.length){ box.innerHTML='<div class="empty">No terms</div>'; return; }
        box.innerHTML=terms.map(function(t){
          var id=esc(String(t.id||t.term||''));
          var term=esc(String(t.term||''));
          var on=t.active!==false;
          return '<div class="admin-card" style="margin:0 0 8px;display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap">'
            +'<div><strong style="font-size:13px">'+term+'</strong>'
            +'<div style="font-size:11px;color:var(--muted)">id · '+id+' · '+(on?'active':'inactive')+'</div></div>'
            +'<div style="display:flex;gap:6px;flex-wrap:wrap">'
            +'<button class="btn btn-secondary btn-sm" type="button" data-rw-toggle="'+id+'">'+(on?'Deactivate':'Activate')+'</button>'
            +'<button class="btn btn-danger btn-sm" type="button" data-rw-del="'+id+'">Remove</button>'
            +'</div></div>';
        }).join('');
        Array.prototype.forEach.call(box.querySelectorAll('[data-rw-toggle]'),function(btn){
          btn.onclick=async function(){
            try{
              await adminRestrictedWordsApi('admin_set_active',{id:btn.getAttribute('data-rw-toggle'),toggle:true});
              toast('Updated');
              renderAdminRestrictedWords();
            }catch(e){toast((e&&e.message)||'Update failed')}
          };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-rw-del]'),function(btn){
          btn.onclick=async function(){
            try{
              await adminRestrictedWordsApi('admin_delete',{id:btn.getAttribute('data-rw-del')});
              toast('Removed');
              renderAdminRestrictedWords();
            }catch(e){toast((e&&e.message)||'Remove failed')}
          };
        });
      }catch(e){
        box.innerHTML='<div class="empty">'+(esc((e&&e.message)||'Failed to load'))+'</div>';
      }
    }
    async function adminRestrictedWordsAdd(){
      var input=document.getElementById('admin-rw-term');
      var term=input?String(input.value||'').trim():'';
      if(!term){toast('Enter a term');return}
      try{
        await adminRestrictedWordsApi('admin_upsert',{term:term,active:true});
        if(input) input.value='';
        toast('Term added');
        renderAdminRestrictedWords();
      }catch(e){toast((e&&e.message)||'Could not add term')}
    }
    async function renderAdminRestrictedBlocks(){
      var box=document.getElementById('admin-rw-blocks');
      if(!box) return;
      box.innerHTML='<div class="empty">Loading…</div>';
      try{
        var j=await adminRestrictedWordsApi('admin_blocks');
        var blocks=(j&&j.blocks)||[];
        if(!blocks.length){ box.innerHTML='<div class="empty">No blocked attempts yet</div>'; return; }
        box.innerHTML=blocks.slice(0,80).map(function(b){
          var when=b.at?new Date(Number(b.at)).toLocaleString():'—';
          return '<div style="padding:8px 0;border-bottom:1px solid var(--border);font-size:12px">'
            +'<div><b>'+esc(b.username||'anon')+'</b> · matched <code>'+esc(b.matched_term||'')+'</code></div>'
            +'<div style="color:var(--muted)">'+(esc(when))+(b.title?(' · '+esc(b.title)):'')+'</div>'
            +(b.snippet?'<div style="margin-top:2px;color:#a8a8b0">'+esc(b.snippet)+'</div>':'')
            +'</div>';
        }).join('');
      }catch(e){
        box.innerHTML='<div class="empty">'+(esc((e&&e.message)||'Failed to load'))+'</div>';
      }
    }
    window.renderAdminRestrictedWords=renderAdminRestrictedWords;
    window.renderAdminRestrictedBlocks=renderAdminRestrictedBlocks;
    window.adminRestrictedWordsAdd=adminRestrictedWordsAdd;

    async function renderAdminStories(){
      var box=document.getElementById('admin-stories-list');
      if(!box)return;
      box.innerHTML='<div class="empty">Loading stories…</div>';
      try{
        var list=[];
        if(typeof pullStoriesRemote==='function') list=await pullStoriesRemote(true);
        else if(typeof loadStoriesLocal==='function') list=loadStoriesLocal();
        setAdminBadge('ab-stories', (list||[]).length);
        if(!(list||[]).length){
          box.innerHTML='<div class="empty">No active stories</div>';
          return;
        }
        box.innerHTML=list.map(function(s){
          var thumb=s.thumb||s.thumb_url||s.url||s.media_url||'';
          var id=String(s.id||'').replace(/'/g,'');
          return '<div class="admin-card" style="display:flex;gap:10px;align-items:center;margin-bottom:8px">'
            +'<img src="'+esc(typeof feedThumb==='function'?feedThumb(thumb,80):thumb)+'" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover;background:#111"/>'
            +'<div style="flex:1;min-width:0"><div style="font-weight:800">@'+esc(s.user||'')+'</div>'
            +'<div style="font-size:12px;color:var(--muted)">👁 '+(Number(s.views||0)||0)+' · ♥ '+(Number(s.likes||0)||0)+' · id '+esc(id)+'</div></div>'
            +'<button class="btn btn-danger btn-sm" type="button" onclick="adminDeleteStory(\''+id+'\')">Delete free</button></div>';
        }).join('');
      }catch(e){
        box.innerHTML='<div class="empty">Could not load stories</div>';
      }
    }
    async function adminDeleteStory(id){
      if(!id)return;
      if(!confirm('Admin delete this Story? Free · immediate'))return;
      try{
        var headers={'Content-Type':'application/json'};
        try{var tok=sessionStorage.getItem('rs_cf_admin_token');if(tok)headers.Authorization='Bearer '+tok}catch(e){}
        var r=await fetch('/api/game-play',{method:'POST',headers:headers,body:JSON.stringify({action:'stories_delete',id:String(id),story_id:String(id)}),cache:'no-store',credentials:'include'});
        var j=await r.json().catch(function(){return{}});
        if(!r.ok||j.ok===false) throw new Error((j&&j.error)||'delete_failed');
        toast('Story deleted · free');
        await renderAdminStories();
        try{renderWallStories()}catch(e){}
      }catch(e){toast((e&&e.message)||'Delete failed')}
    }
    window.renderAdminStories=renderAdminStories;
    window.adminDeleteStory=adminDeleteStory;
    function setAdminBadge(id, n){
      var el=document.getElementById(id);
      if(!el)return;
      n=Number(n||0)||0;
      if(n>0){el.hidden=false;el.textContent=String(n>99?'99+':n)}
      else {el.hidden=true;el.textContent='0'}
    }
    async function refreshAdminBadges(){
      try{
        var pinN=0;
        try{
          await loadPublicPins();
          pinN=(window.__pinBoard||[]).filter(function(p){return p&&Number(p.featuredUntil||0)>Date.now()}).length;
        }catch(e){}
        setAdminBadge('ab-pinned', pinN);
      }catch(e){}
      try{
        var featDismissed=dismissedSet('rs_feature_dismissed');
        var pinIds={};
        try{
          var rows=await cfAdminRequests('pending','pin_payment_request');
          (rows||[]).forEach(function(r){
            var id=normalizeAdminPostId(r.post_id);
            if(id && featDismissed.indexOf(id)<0) pinIds[id]=1;
          });
        }catch(e){}
        try{
          (JSON.parse(localStorage.getItem('rs_feature_req')||'[]')||[]).forEach(function(r){
            var id=normalizeAdminPostId(r.id);
            if(id && featDismissed.indexOf(id)<0) pinIds[id]=1;
          });
        }catch(e){}
        try{
          if(window.sb){
            var fr=await sb.from('notifications').select('post_id,message').in('type',['feature_request','pin_payment_request']).limit(80);
            (fr.data||[]).forEach(function(n){
              var id=normalizeAdminPostId(n.post_id);
              if(!id){var mm=String(n.message||'').match(/post\s*#([A-Za-z0-9_-]+)/i);if(mm)id=normalizeAdminPostId(mm[1])}
              if(id && featDismissed.indexOf(id)<0) pinIds[id]=1;
            });
          }
        }catch(e){}
        setAdminBadge('ab-pinreq', Object.keys(pinIds).length);
      }catch(e){setAdminBadge('ab-pinreq', 0)}
      try{
        var remDismissed=dismissedSet('rs_remove_dismissed');
        var remIds={};
        try{
          (JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[]).forEach(function(x){
            var id=normalizeAdminPostId(x.id);
            if(id && remDismissed.indexOf(id)<0) remIds[id]=1;
          });
        }catch(e){}
        try{
          if(window.sb){
            var nr=await sb.from('notifications').select('post_id,message').or('type.eq.remove_request,type.eq.remove').limit(120);
            (nr.data||[]).forEach(function(n){
              var id=normalizeAdminPostId(n.post_id);
              if(!id){var mm=String(n.message||'').match(/post\s*#([A-Za-z0-9_-]+)/i);if(mm)id=normalizeAdminPostId(mm[1])}
              if(id && remDismissed.indexOf(id)<0) remIds[id]=1;
            });
          }
        }catch(e){}
        setAdminBadge('ab-removereq', Object.keys(remIds).length);
      }catch(e){}
      try{
        var fulfilled=await loadPrintFulfilledIds();
        var prints=await cfAdminRequests('pending','print_request');
        var active=(prints||[]).filter(function(r){return fulfilled.indexOf(String(r.id))<0});
        setAdminBadge('ab-print', active.length);
      }catch(e){setAdminBadge('ab-print', 0)}
      try{
        var pays=await cfAdminRequests('pending','coins');
        setAdminBadge('ab-coins', (pays||[]).length);
      }catch(e){setAdminBadge('ab-coins', 0)}
      try{
        var frN=0;
        var tok='';
        try{tok=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
        if(tok){
          var frRes=await fetchWithTimeout('/api/removal-request?status=open&limit=80',{
            headers:{Authorization:'Bearer '+tok},cache:'no-store'
          },8000);
          var frJ=await frRes.json().catch(function(){return{}});
          if(frJ&&frJ.ok&&Array.isArray(frJ.requests)) frN=frJ.requests.length;
        }
        if(!frN && window.sb){
          try{
            var frSb=await sb.from('reports').select('id').eq('from_user','content_removal').limit(80);
            frN=(frSb.data||[]).length;
          }catch(eSb){}
        }
        setAdminBadge('ab-freeremoval', frN);
      }catch(e){setAdminBadge('ab-freeremoval', 0)}
      try{
        var gpN=0;
        var tokG='';
        try{tokG=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
        if(tokG){
          var gpRes=await fetchWithTimeout('/api/game-pack-request?status=pending&limit=80',{
            headers:{Authorization:'Bearer '+tokG},cache:'no-store'
          },8000);
          var gpJ=await gpRes.json().catch(function(){return{}});
          if(gpJ&&gpJ.ok&&Array.isArray(gpJ.requests)) gpN=gpJ.requests.length;
        }
        if(!gpN && window.sb){
          try{
            var gpSb=await sb.from('reports').select('id').eq('from_user','game_pack_request').limit(80);
            gpN=(gpSb.data||[]).length;
          }catch(eSb2){}
        }
        setAdminBadge('ab-gamesreq', gpN);
      }catch(e){setAdminBadge('ab-gamesreq', 0)}
    }
    window.refreshAdminBadges=refreshAdminBadges;

    function setupSideMenu(){
      var openBtn=document.getElementById('btn-side-menu');
      if(openBtn)openBtn.onclick=function(){openSideMenu()};
      var closeBtn=document.getElementById('btn-side-close');
      if(closeBtn)closeBtn.onclick=function(){closeSideMenu()};
      var bg=document.getElementById('side-menu-bg');
      if(bg)bg.onclick=function(){closeSideMenu()};
      document.querySelectorAll('#side-menu .sm-item[data-sm]').forEach(function(btn){
        btn.onclick=function(){
          var a=btn.getAttribute('data-sm');
          closeSideMenu();
          if(a==='post'){
            try{restorePendingGameComposer()}catch(e){}
            // Only resume an explicitly opened game task (pending publish binding).
            // __activeGameTaskId alone must NOT reopen a sticky PIN after a later spin.
            if(window.__pendingComposerPrefill||window.__pendingGamePublish){
              try{forceWallProofComposer()}catch(e){try{openNormalPostComposer()}catch(e2){}}
            }else{
              try{openExtendPostComposer()}catch(e){try{setExposurePostMode()}catch(e2){}showPanel('post')}
            }
          }
          else if(a==='premium'){try{openPremium()}catch(e){}}
          else if(a==='coins'){try{openCoinShop()}catch(e){}}
          else if(a==='roulette'){try{openRoulette()}catch(e){}}
          else if(a==='dice'){try{openDiceGame()}catch(e){}}
          else if(a==='goontok'){try{openGoonTok()}catch(e){}}
          else if(a==='triki'){
            try{openChallengesHub({from:'menu'});startTicTacToeMenu()}catch(e){
              try{showPanel('challenges');startTicTacToeMenu()}catch(e2){}
            }
          }
          else if(a==='confessions'){
            try{showPanel('wall');setWallFilter('text');loadNormalFeed(true)}catch(e){
              try{showPanel('wall')}catch(e2){}
            }
          }
          else if(a==='print'){try{openPrintDirty();setTimeout(fillPrintVideos,300)}catch(e){}}
          else if(a==='tasks'||a==='dares'){try{openTasks()}catch(e){}}
          else if(a==='gentask'){try{openGenerateTask()}catch(e){}}
          else if(a==='idcard'){try{openIdCard('id')}catch(e){}}
          else if(a==='pea'){try{openIdCard('pea')}catch(e){}}
          else if(a==='profile'){showPanel('profile')}
          else if(a==='explore'){showPanel('explore')}
          else if(a==='messages'){showPanel('messages')}
          else if(a==='safety'){try{openSafetyNoticeFromMenu()}catch(e){}}
        };
      });
    }

    function setupRouletteUI(){
      // Prefer scroll-safe taps from setupTaskUI; do not clobber with raw onclick
      function softClick(id, fn){
        var el=document.getElementById(id);
        if(!el||el.__rsTapSafe)return;
        el.onclick=fn;
      }
      softClick('btn-open-games', function(){ try{openGamesHub({from:'feed'})}catch(e){openChallengesHub({from:'feed'})} });
      softClick('btn-explore-print', function(){ openPrintDirty(); });
      var exT = document.getElementById('btn-explore-tasks');
      var exC = document.getElementById('btn-explore-custom');
      if(exC) exC.onclick=function(){var m=document.getElementById('modal-custom-tasks');if(m)m.style.display='flex'};
      if(exT) exT.onclick = function(){ openTasks(); };
      var exGen=document.getElementById('btn-explore-gentask');if(exGen)exGen.onclick=function(){try{openGenerateTask()}catch(e){}};
      softClick('btn-explore-idcard', function(){ try{openIdCard('id')}catch(e){} });
      softClick('btn-explore-pea', function(){ try{openIdCard('pea')}catch(e){} });
      var exNb=document.getElementById('btn-explore-namebody');
      if(exNb) exNb.onclick=function(){try{openNameOnBody()}catch(e){}};
      var back = document.getElementById('btn-roulette-back');
      if(back) back.onclick = function(){
        var ret=window.__gamesToolReturn;
        window.__gamesToolReturn=null;
        if(ret==='challenges'||ret==='games'){
          showPanel('challenges');
          try{renderChallengesHub()}catch(e){}
          return;
        }
        showPanel('feed');
      };
      function bindSpin(el){
        if(!el||el.dataset.spinBound)return;
        el.dataset.spinBound='1';
        var lock=0, sx=0, sy=0, moved=false;
        el.addEventListener('touchstart', function(ev){
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t)return;
          sx=t.clientX; sy=t.clientY; moved=false;
        }, {passive:true});
        el.addEventListener('touchmove', function(ev){
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t)return;
          if(Math.abs(t.clientX-sx)>12||Math.abs(t.clientY-sy)>12) moved=true;
        }, {passive:true});
        function fire(ev){
          if(moved || (typeof rsTapWasScroll==='function' && rsTapWasScroll())) return;
          var n=Date.now();if(n-lock<600)return;lock=n;
          try{if(ev)ev.preventDefault()}catch(e){}
          try{spinRoulette()}catch(e){console.warn(e)}
        }
        el.addEventListener('touchend', fire, {passive:false});
        el.addEventListener('click', fire);
      }
      bindSpin(document.getElementById('btn-spin-roulette'));
      bindSpin(document.getElementById('btn-roulette-again'));
      document.querySelectorAll('#panel-roulette button').forEach(function(b){if(/SPIN/i.test(b.textContent||''))bindSpin(b)});
      function acceptRouletteChallenge(){
        if(!lastRouletteOpt || !lastRoulettePlayId){
          toast('Spin first to get a task');
          return false;
        }
        try{
          window.__rouletteAccepted={playId:lastRoulettePlayId, title:lastRouletteOpt.title, at:Date.now(), challengeId:window.__pendingRouletteChallengeId||null};
          localStorage.setItem('rs_roulette_accepted', JSON.stringify(window.__rouletteAccepted));
          // Mark spawned defeat/game challenge accepted in the challenge store.
          var cid=window.__pendingRouletteChallengeId;
          if(cid && currentUser && currentUser.name){
            var st=challengeUserState();
            var day=rsDayKey();
            st.accepted[day]=st.accepted[day]||{};
            st.accepted[day][cid]={at:Date.now(),from:'roulette',gameId:'roulette',sessionId:lastRoulettePlayId,status:'accepted'};
            persistChallengeUser(st);
          }
        }catch(e){}
        return true;
      }
      var accept = document.getElementById('btn-roulette-accept');
      if(accept) accept.onclick = function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        if(!acceptRouletteChallenge()) return;
        var isConfess=!!(lastRouletteOpt&&(lastRouletteOpt.confession||String(lastRouletteOpt.loss_task||'')==='confess_something'));
        toast(isConfess?'Write your confession below — stay in Roulette':'Challenge accepted — upload proof and publish to Roulette');
        try{ publishRouletteToFeed(); }catch(e){}
      };
      var pub = document.getElementById('btn-roulette-publish');
      if(pub) pub.onclick = function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        // One-tap fulfill: accepting is implied when publishing from the result card.
        try{ acceptRouletteChallenge(); }catch(e){}
        publishRouletteToFeed();
      };
      var skipRou = document.getElementById('btn-roulette-skip');
      if(skipRou) skipRou.onclick = function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        try{
          var tid=window.__activeGameTaskId||null;
          var playId=lastRoulettePlayId||'';
          if(!tid && playId){
            var found=findGameTaskBySession('roulette', playId);
            if(found) tid=found.id;
          }
          if(!tid){
            // Skip the latest progressive roulette entry if present.
            var rows=listProgressiveTasks('roulette')||[];
            if(rows[0]&&rows[0].task&&rows[0].task.id) tid=rows[0].task.id;
          }
          if(tid && typeof skipGameTask==='function'){
            skipGameTask(tid);
            try{closeRouletteConfessionComposer({restore:false})}catch(eC){}
            try{renderProgressiveTasks('roulette')}catch(eR){}
            var resBox=document.getElementById('roulette-result');
            if(resBox){
              resBox.classList.remove('show');
              resBox.classList.remove('is-confessing');
            }
            return;
          }
        }catch(e){}
        toast('No active challenge to skip');
      };
    }

    function publishRouletteToFeed(){
      var opt = lastRouletteOpt;
      var playId = lastRoulettePlayId || '';
      try{
        if(!opt){
          var saved=JSON.parse(localStorage.getItem('rs_roulette_last_challenge')||'null');
          if(saved&&saved.title){
            opt={
              title:saved.title,
              desc:saved.desc||'',
              permanent:!!saved.permanent,
              free_delete:!!saved.free_delete,
              deletion_tier:saved.deletion_tier||'',
              confession:!!saved.confession,
              questionText:saved.questionText||'',
              loss_task:saved.loss_task||null
            };
            playId=saved.playId||playId;
          }
        }
      }catch(e){}
      if(!opt){
        var t = (document.getElementById('roulette-result-title')||{}).textContent||'';
        var d = (document.getElementById('roulette-result-desc')||{}).textContent||'';
        if(!t || t==='—'){ toast('Spin and accept a challenge first'); return; }
        opt = {title:t, desc:d};
      }
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      // Must accept the obtained challenge before publishing.
      // Write confession / Open challenge already call accept first; recover if stale.
      try{
        var acc=window.__rouletteAccepted||JSON.parse(localStorage.getItem('rs_roulette_accepted')||'null');
        if((!acc || (playId && String(acc.playId)!==String(playId))) && lastRouletteOpt && playId){
          window.__rouletteAccepted={playId:playId, title:lastRouletteOpt.title, at:Date.now(), challengeId:window.__pendingRouletteChallengeId||opt.loss_task||null};
          localStorage.setItem('rs_roulette_accepted', JSON.stringify(window.__rouletteAccepted));
          acc=window.__rouletteAccepted;
        }
        if(!acc || (playId && String(acc.playId)!==String(playId))){
          toast('Accept the challenge first');
          return;
        }
      }catch(e){ toast('Accept the challenge first'); return; }
      // Bind exclusively to the shown spin's session task.
      // Never fall back to an unrelated active/pending task (that mixed publish/comment/confess).
      try{
        var existingRou=playId?findGameTaskBySession('roulette', playId):null;
        if(!existingRou && window.__activeGameTaskId){
          var activeRou=findGameTask(window.__activeGameTaskId);
          if(activeRou && String(activeRou.gameId||'')==='roulette' && playId && String(activeRou.sessionId||'')===String(playId)){
            existingRou=activeRou;
          }
        }
        if(existingRou){
          if(String(existingRou.status)==='completed'){ toast('Already completed'); return; }
          acceptGameTask(existingRou.id);
          openGameTaskPublish(existingRou);
          return;
        }
      }catch(eExist){}
      // Prevent publishing a different task than the accepted spin.
      try{
        var claimed=JSON.parse(localStorage.getItem('rs_roulette_published')||'{}')||{};
        if(playId && claimed[String(playId)]){
          toast('This spin was already published');
          return;
        }
        window.__pendingRoulettePublish={playId:playId, title:opt.title, at:Date.now()};
      }catch(e){}
      if(opt.permanent || (opt.deletion_tier==='permanent')){
        if(!confirm('This spin requires a PERMANENT publication. Free deletion will NOT be available. Continue?')){
          toast('Permanent publish cancelled');
          return;
        }
      }
      var cleanTitle = String(opt.title||'').replace(/^[^\w]+/,'').trim();
      if(cleanTitle.length>60) cleanTitle = cleanTitle.slice(0,57)+'…';
      var body = String(opt.desc||'').trim();
      var caption = 'Roulette task: '+(opt.title||'')+(body?'\n'+body:'');
      if(caption.length>280) caption = caption.slice(0,277)+'…';
      // Shown spin owns the action type — ignore stale globals from earlier spins/tasks.
      var challengeId=(opt.loss_task!=null && String(opt.loss_task)) ? String(opt.loss_task) : null;
      if(opt.confession && !challengeId) challengeId='confess_something';
      window.__pendingRouletteChallengeId=challengeId;
      try{
        window.__rouletteAccepted={playId:playId, title:opt.title||cleanTitle, at:Date.now(), challengeId:challengeId};
        localStorage.setItem('rs_roulette_accepted', JSON.stringify(window.__rouletteAccepted));
      }catch(eAcc2){}
      var rouPublishOpts={
        gameId:'roulette',
        sessionId:playId||('roulette_'+Date.now()),
        challengeId:challengeId,
        title:cleanTitle || 'Roulette task',
        desc:caption,
        instructions:caption,
        badge:'roulette',
        requireMedia:!(opt.confession || challengeId==='confess_something' || challengeId==='comment_on_3_random_posts' || challengeId==='answer_humiliating_question'),
        permanent:!!(opt.permanent||opt.deletion_tier==='permanent'),
        free_delete:!!(opt.free_delete||opt.deletion_tier==='deletable'),
        deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':'')),
        confession:!!(opt.confession || challengeId==='confess_something'),
        questionText:opt.questionText||'',
        taskKind:''
      };
      try{
        if(challengeId && typeof enrichLossTaskOptsFromSpawn==='function'){
          rouPublishOpts=enrichLossTaskOptsFromSpawn(rouPublishOpts, challengeId);
        }
      }catch(eEnrich){}
      var task=assignGameTask(rouPublishOpts);
      openGameTaskPublish(task);
    }


    function setupTaskUI(){
      try{ setupRouletteUI(); }catch(e){ console.warn('roulette', e); }
      try{ setupSideMenu(); }catch(e){ console.warn('side menu', e); }
      try{ setupAdminSections(); }catch(e){}
      try{ setupFreeRemovalUi(); }catch(e){}
      try{ setupFeedSearch(); }catch(e){}
      var b=document.getElementById('btn-open-tasks');
      if(b)b.onclick=function(){openTasks()};
      function tapOpen(el, fn){
        if(!el||el.__rsTapSafe)return;
        el.__rsTapSafe=1;
        var sx=0,sy=0,moved=0,lock=0;
        // iPhone Safari/Chrome: ignore taps that were actually scrolls
        el.addEventListener('touchstart',function(e){
          var t=e.changedTouches&&e.changedTouches[0];
          if(!t)return;
          sx=t.clientX;sy=t.clientY;moved=0;
        },{passive:true});
        el.addEventListener('touchmove',function(e){
          var t=e.changedTouches&&e.changedTouches[0];
          if(!t)return;
          if(Math.abs(t.clientX-sx)>14||Math.abs(t.clientY-sy)>14) moved=1;
        },{passive:true});
        function fire(ev){
          if(moved){try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){} return}
          var n=Date.now();
          if(n-lock<550)return;
          lock=n;
          try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
          fn();
        }
        el.addEventListener('touchend',fire,{passive:false});
        el.addEventListener('click',function(ev){
          if(moved){ev.preventDefault();ev.stopPropagation();return}
          fire(ev);
        });
      }
      tapOpen(document.getElementById('btn-open-print-dirty'), function(){openPrintDirty()});
      tapOpen(document.getElementById('btn-open-games'), function(){try{openGamesHub({from:'feed'})}catch(e){openChallengesHub({from:'feed'})}});
      tapOpen(document.getElementById('btn-open-tasks'), function(){openTasks()});
      // Explore + Wall entry rows — same scroll-safe tap (replace fragile inline onclick)
      [
        ['btn-explore-idcard', function(){openIdCard('id')}],
        ['btn-explore-pea', function(){openIdCard('pea')}],
        ['btn-explore-print', function(){openPrintDirty()}],
        ['btn-explore-randomcam', function(){openRandomCam()}],
        ['btn-explore-goontok', function(){openGoonTok()}],
        ['btn-explore-games', function(){openChallengesHub({from:'explore'})}],
        ['btn-explore-videos', function(){showPanel('videos')}],
        ['btn-explore-browse-all', function(){openFeedAllPosts()}],
        ['btn-wall-generate-id', function(){openIdCard('id')}],
        ['btn-wall-generate-pea', function(){openIdCard('pea')}]
      ].forEach(function(pair){
        var el=document.getElementById(pair[0]);
        if(!el)return;
        try{el.removeAttribute('onclick')}catch(e){}
        tapOpen(el, function(){try{pair[1]()}catch(e){}});
      });
      var printBack=document.getElementById('btn-print-dirty-back');
      if(printBack)printBack.onclick=function(){showPanel('explore')};
      try{setupPublicExposureForm()}catch(e){console.warn(e)}
      var back=document.getElementById('btn-tasks-back');
      if(back)back.onclick=function(){showPanel('feed')};
      var back2=document.getElementById('btn-task-detail-back');
      if(back2)back2.onclick=function(){openTasks()};
      var freeBtn=document.getElementById('btn-post-task-free');
      if(freeBtn)freeBtn.onclick=function(){document.getElementById('modal-task-free').style.display='flex'};
      var genBtn=document.getElementById('btn-generate-task');
      if(genBtn)genBtn.onclick=function(){try{openGenerateTask()}catch(e){console.warn(e)}};
      var freeClose=document.getElementById('btn-task-free-close');
      if(freeClose)freeClose.onclick=function(){document.getElementById('modal-task-free').style.display='none'};
      var freeFile=document.getElementById('task-free-file');
      if(freeFile)freeFile.onchange=function(e){
        var files=Array.prototype.slice.call((e.target.files||[]),0,2);
        if(!files.length)return;
        window.__taskFreeFiles=files;
        window.__taskFreeImgs=[];
        var prev=document.getElementById('task-free-preview');
        if(prev)prev.innerHTML='';
        files.forEach(function(f,i){
          if(f.size>12*1024*1024){toast('Max 12MB per photo');return}
          var r=new FileReader();
          r.onload=function(){
            window.__taskFreeImgs[i]=r.result;
            if(i===0) window.__taskFreeImg=r.result;
            if(prev)prev.innerHTML=window.__taskFreeImgs.filter(Boolean).map(function(src){
              return '<img src="'+src+'" style="width:100%;max-height:160px;object-fit:cover;border-radius:8px"/>';
            }).join('');
          };
          r.readAsDataURL(f);
        });
        window.__taskFreeFile=files[0]||null;
      };
      var freeSub=document.getElementById('btn-task-free-submit');
      if(freeSub)freeSub.onclick=submitFreeTask;
      var reqFile=document.getElementById('task-req-file');
      if(reqFile)reqFile.onchange=function(e){
        var f=e.target.files&&e.target.files[0];
        if(!f)return;
        if(f.size>3.5*1024*1024){toast('Max ~3.5MB');e.target.value='';return}
        var r=new FileReader();
        r.onload=function(){window.__taskReqImg=r.result;var p=document.getElementById('task-req-preview');if(p)p.innerHTML='<img src="'+r.result+'" style="max-width:100%;max-height:160px;border-radius:8px"/>'};
        r.readAsDataURL(f);
      };
      var req=document.getElementById('btn-request-task');
      if(req)req.onclick=function(){
        document.getElementById('task-req-pay').href=TASK_THRONE;
        document.getElementById('modal-task-req').style.display='flex';
      };
      var close=document.getElementById('btn-task-req-close');
      if(close)close.onclick=function(){document.getElementById('modal-task-req').style.display='none'};
      var sub=document.getElementById('btn-task-req-submit');
      if(sub)sub.onclick=submitTaskRequest;
      var file=document.getElementById('task-resp-file');
      if(file)file.onchange=function(e){
        var f=e.target.files&&e.target.files[0];
        if(!f)return;
        if(f.size>12*1024*1024){toast('Max 12MB');e.target.value='';return}
        if(f.type.indexOf('video')===0){
          // rough duration check not always available; accept
        }
        var reader=new FileReader();
        reader.onload=function(){
          taskRespData={dataUrl:reader.result,type:f.type,name:f.name};
          var prev=document.getElementById('task-resp-preview');
          if(f.type.indexOf('video')===0)prev.innerHTML='<video src="'+reader.result+'" controls playsinline style="max-width:100%;max-height:160px;border-radius:8px"></video>';
          else prev.innerHTML='<img src="'+reader.result+'" style="max-width:100%;max-height:160px;border-radius:8px"/>';
        };
        reader.readAsDataURL(f);
      };
      var send=document.getElementById('btn-send-task-resp');
      if(send)send.onclick=submitTaskResponse;
      var create=document.getElementById('btn-admin-create-task');
      if(create)create.onclick=adminCreateTask;
    }

    
    
    async function uploadTaskPhoto(file, dataUrl){
      if(!sb){toast('No server');return null}
      var blob=file||null;
      if(!blob && dataUrl){
        try{blob=await(await fetch(dataUrl)).blob()}catch(e){}
      }
      if(!blob){toast('Pick a photo');return null}
      var path='feed/task_'+Date.now()+'_'+Math.floor(Math.random()*99999)+'.jpg';
      var up=await sb.storage.from('posts').upload(path, blob, {contentType:blob.type||'image/jpeg', upsert:true});
      if(up && up.error){
        console.warn(up.error);
        toast('Photo upload failed: '+(up.error.message||'storage'));
        return null;
      }
      var pub=sb.storage.from('posts').getPublicUrl(path);
      var url=pub&&pub.data&&pub.data.publicUrl;
      if(!url){toast('No public photo URL');return null}
      return url;
    }

    async function submitFreeTask(){
      if(window.__taskPublishing){toast('Already publishing…');return}
      if(!requireConsent('consent-task-free')) return;
      window.__taskPublishing=true;
      var title=(document.getElementById('task-free-title').value||'').trim();
      var body=(document.getElementById('task-free-body').value||'').trim();
      if(!title){window.__taskPublishing=false;toast('Add a title');return}
      var files=window.__taskFreeFiles||(window.__taskFreeFile?[window.__taskFreeFile]:[]);
      if(!files.length && !window.__taskFreeImg){
        window.__taskPublishing=false;toast('Add at least one photo of you');return;
      }
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var preview=window.__taskFreeImg||null;
      var image_url=null;
      var extraUrls=[];
      toast('Uploading photo…');
      try{
        image_url=await uploadTaskPhoto(files[0]||window.__taskFreeFile||null, preview);
        if(files[1]){
          extraUrls.push(await uploadTaskPhoto(files[1], (window.__taskFreeImgs&&window.__taskFreeImgs[1])||null));
        } else if(window.__taskFreeImgs && window.__taskFreeImgs[1]){
          extraUrls.push(await uploadTaskPhoto(null, window.__taskFreeImgs[1]));
        }
        extraUrls=extraUrls.filter(function(u){return u && String(u).indexOf('http')===0});
      }catch(e){console.warn(e)}
      if(!image_url){
        toast('Photo did not upload — check Storage. Publishing text anyway.');
      } else {
        preview=image_url;
      }
      var cat=window.__taskCategory||null;
      var storedImg=(image_url&&String(image_url).indexOf('http')===0)?image_url:null;
      if(storedImg && body.indexOf(storedImg)<0) body=body+'\n@@IMG@@'+storedImg;
      extraUrls.forEach(function(u){ if(body.indexOf(u)<0) body=body+'\n@@IMG@@'+u; });
      var row={title:title,body:body,image_url:storedImg,image_url2:extraUrls[0]||null,cover_url:preview||image_url||storedImg,author:author,username:author,is_custom:false,status:'active',pinned_until:null,likes_count:0,created_at:new Date().toISOString()};
      if(cat)row.category=cat;
      if(sb && image_url && String(image_url).indexOf('http')===0){
        try{
          var far=new Date(Date.now()+1000*60*60*24*365).toISOString();
          var allPhotos=[image_url].concat(extraUrls).filter(function(u){return u && String(u).indexOf('http')===0});
          var publicImages=JSON.stringify(allPhotos);
          var pres=await sb.from('posts').insert({
            username:author,
            title:title,
            description:body||title,
            tags:['public_task','task'],
            image_url:publicImages,
            expires_at:far,
            extend_amount:0
          }).select('id,image_url').limit(1);
          if(pres && pres.error){
            pres=await sb.from('posts').insert({
              username:author,title:title,description:body||title,
              tags:['public_task'],image_url:allPhotos[0]||image_url,expires_at:far
            }).select('id,image_url').limit(1);
          }
          if(pres && !pres.error && pres.data && pres.data[0] && pres.data[0].image_url){
            image_url=pres.data[0].image_url;
            row.image_url=image_url;
          }
          try{saveTaskCover(title, image_url)}catch(e){}
        }catch(e){console.warn('task post',e)}
      }
      if(sb){
        try{
          var res=await sb.from('tasks').insert(row);
          if(res.error){
            // retry without optional columns
            delete row.category;delete row.likes_count;delete row.image_url2;delete row.cover_url;
            res=await sb.from('tasks').insert(row);
            if(res.error)throw res.error;
          }
        }catch(e){
          console.warn(e);
        }
        try{
          var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
          if(!row.id) row.id='local_'+Date.now();
          loc=loc.filter(function(x){return String(x.id)!==String(row.id)});
          loc.unshift(row);
          localStorage.setItem('rs_tasks',JSON.stringify(loc.slice(0,40)));
        }catch(e){}
        try{
          if(sb) sb.from('notifications').insert({
            to_username:'public',from_username:row.author||row.username||'user',
            type:'task_public',post_id:null,
            message:JSON.stringify({id:row.id,title:row.title,body:row.body,username:row.author,created_at:row.created_at,image_url:(row.image_url&&String(row.image_url).indexOf('data:')!==0)?row.image_url:null}),
            read:false
          }).then(function(){});
        }catch(e){}
      } else {
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
        row.id=Date.now();
        loc.unshift(row);
        localStorage.setItem('rs_tasks',JSON.stringify(loc));
      }
      window.__taskFreeImg=null;
      window.__taskCategory=null;
      window.__taskPublishing=false;
      document.getElementById('modal-task-free').style.display='none';
      document.getElementById('task-free-title').value='';
      document.getElementById('task-free-body').value='';
      document.getElementById('task-free-file').value='';
      document.getElementById('task-free-preview').innerHTML='';
      toast('Task published');
      try{
        row.id=row.id||('local_'+Date.now());
        try{saveTaskCover(row.id, preview||image_url);saveTaskCover(row.title, preview||image_url)}catch(e){}
        tasksCache=[row].concat((tasksCache||[]).filter(function(x){return String(x.title)!==String(row.title)}));
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
        loc.unshift(row);
        localStorage.setItem('rs_tasks', JSON.stringify(loc.slice(0,20).map(function(x){
          var copy=Object.assign({},x);
          if(copy.image_url&&String(copy.image_url).indexOf('data:')===0) copy.image_url=copy.cover_url&&String(copy.cover_url).indexOf('data:')!==0?copy.cover_url:null;
          return copy;
        })));
      }catch(e){}
      try{await loadTasks()}catch(e){}
      try{
        var keep=preview||image_url;
        if(keep){
          (tasksCache||[]).forEach(function(x){
            if(String(x.title)===String(title) && String(x.author||x.username)===String(author)){
              if(!x.image_url || String(x.image_url).indexOf('http')!==0) x.image_url=keep;
              x.cover_url=keep;
            }
          });
          (document.querySelectorAll('.task-card')).forEach(function(card){
            var h=card.querySelector('h3');
            if(!h || h.textContent!==title) return;
            if(card.querySelector('.task-cover')) return;
            var vid=/\.mp4|\.webm|\.mov/i.test(keep);
            var media=vid
              ? '<video class="task-cover" src="'+keep+'" muted playsinline></video>'
              : '<img class="task-cover" src="'+keep+'" alt=""/>';
            var body=card.querySelector('.task-post-body')||card.firstElementChild;
            if(body) body.insertAdjacentHTML('beforebegin', media);
            else card.insertAdjacentHTML('afterbegin', media);
          });
          paintTaskCovers();
        }
      }catch(e){}
    }

    async function submitTaskRequest(){
      if(window.__taskPublishing){toast('Already publishing…');return}
      if(!requireConsent('consent-task-req')) return;
      window.__taskPublishing=true;
      var title=(document.getElementById('task-req-title').value||'').trim();
      var body=(document.getElementById('task-req-body').value||'').trim();
      if(!title){toast('Add a title');return}
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var image_url=window.__taskReqImg||null;
      if(image_url&&sb&&String(image_url).indexOf('data:')===0){
        try{
          var blob=await(await fetch(image_url)).blob();
          var path='tasks/'+Date.now()+'_req.jpg';
          var up=await sb.storage.from('posts').upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:false});
          if(!up.error){var pub=sb.storage.from('posts').getPublicUrl(path);image_url=pub.data.publicUrl}
        }catch(e){console.warn(e)}
      }
      var row={title:title,body:body,author:author,is_custom:true,status:'pending',pinned_until:null,image_url:image_url,created_at:new Date().toISOString()};
      if(sb){
        try{
          var res=await sb.from('tasks').insert(row).select().single();
          if(res.error)throw res.error;
        }catch(e){
          console.warn(e);
          var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]');
          row.id=Date.now();
          loc.unshift(row);
          localStorage.setItem('rs_task_pending',JSON.stringify(loc.slice(0,30)));
        }
      } else {
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]');
        row.id=Date.now();
        loc.unshift(row);
        localStorage.setItem('rs_task_pending',JSON.stringify(loc.slice(0,30)));
      }
      document.getElementById('modal-task-req').style.display='none';
      window.__taskReqImg=null;
      try{document.getElementById('task-req-title').value='';document.getElementById('task-req-body').value='';document.getElementById('task-req-file').value='';document.getElementById('task-req-preview').innerHTML=''}catch(e){}
      toast('Submitted — wait for admin approval');
      window.__taskPublishing=false;
    }

    async function submitTaskResponse(){
      if(window.__taskRespPublishing){toast('Already sending…');return}
      window.__taskRespPublishing=true;
      if(!requireConsent('consent-task-resp')) return;
      if(!currentTaskId)return;
      var body=(document.getElementById('task-resp-text').value||'').trim();
      if(!body&&!taskRespData){toast('Write something or add media');return}
      var username=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var media_url=null, media_type=null;
      if(taskRespData){
        media_url=taskRespData.dataUrl;
        media_type=taskRespData.type;
        // Prefer storage if available
        if(sb&&taskRespData.dataUrl&&taskRespData.dataUrl.indexOf('data:')===0){
          try{
            var blob=await(await fetch(taskRespData.dataUrl)).blob();
            var path='task-resp/'+Date.now()+'_'+(taskRespData.name||'file').replace(/[^a-z0-9.]/gi,'_');
            var up=await sb.storage.from('posts').upload(path,blob,{contentType:taskRespData.type,upsert:false});
            if(!up.error){
              var pub=sb.storage.from('posts').getPublicUrl(path);
              media_url=pub.data.publicUrl;
            }
          }catch(e){console.warn(e)}
        }
      }
      var row={task_id:currentTaskId,username:username,body:body,media_url:media_url,media_type:media_type,created_at:new Date().toISOString()};
      var saved=false;
      if(sb){
        try{
          var res=await sb.from('task_responses').insert(row);
          if(res && !res.error) saved=true;
        }catch(e){console.warn(e)}
        if(!saved){
          try{
            var nres=await sb.from('notifications').insert({
              to_username:'public',from_username:username,
              type:'task_comment',post_id:null,
              message:JSON.stringify({task_id:String(currentTaskId),username:username,body:body,media_url:(media_url&&String(media_url).indexOf('data:')!==0)?media_url:null,media_type:media_type,created_at:row.created_at}),
              read:false
            });
            if(nres && !nres.error) saved=true;
          }catch(e2){console.warn(e2)}
        }
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_comments')||'[]')||[];
        loc.unshift(row);
        localStorage.setItem('rs_task_comments',JSON.stringify(loc.slice(0,200)));
        saved=true;
      }catch(e){}
      if(!saved){window.__taskRespPublishing=false;toast('Could not save comment');return}
      toast('Comment posted');
      window.__taskRespPublishing=false;
      taskRespData=null;
      try{document.getElementById('task-resp-text').value='';document.getElementById('task-resp-file').value='';document.getElementById('task-resp-preview').innerHTML=''}catch(e){}
      openTaskDetail(currentTaskId);
    }

    async function adminCreateTask(){
      var title=(document.getElementById('admin-task-title').value||'').trim();
      var body=(document.getElementById('admin-task-body').value||'').trim();
      if(!title){toast('Title required');return}
      var image_url=null;
      var file=document.getElementById('admin-task-img').files[0];
      if(file&&sb){
        try{
          var path='tasks/'+Date.now()+'_'+file.name.replace(/[^a-z0-9.]/gi,'_');
          var up=await sb.storage.from('posts').upload(path,file,{upsert:false});
          if(!up.error){var pub=sb.storage.from('posts').getPublicUrl(path);image_url=pub.data.publicUrl}
        }catch(e){}
      } else if(file){
        image_url=await new Promise(function(resolve){var r=new FileReader();r.onload=function(){resolve(r.result)};r.readAsDataURL(file)});
      }
      var row={title:title,body:body,image_url:image_url,author:(currentUser&&currentUser.name)||'Master',is_custom:false,status:'active',pinned_until:null,created_at:new Date().toISOString()};
      if(sb){
        try{
          var res=await sb.from('tasks').insert(row);
          if(res.error)throw res.error;
        }catch(e){
          toast('DB error — saved locally');
          var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
          row.id=Date.now();
          loc.unshift(row);
          localStorage.setItem('rs_tasks',JSON.stringify(loc));
        }
      } else {
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
        row.id=Date.now();
        loc.unshift(row);
        localStorage.setItem('rs_tasks',JSON.stringify(loc));
      }
      document.getElementById('admin-task-title').value='';
      document.getElementById('admin-task-body').value='';
      document.getElementById('admin-task-img').value='';
      toast('Task published');
      loadAdminTaskPending();
    }

    async function loadAdminTaskPending(){
      var box=document.getElementById('admin-task-pending');
      if(!box)return;
      var pending=[], active=[];
      if(sb){
        try{
          var res=await sb.from('tasks').select('*').eq('status','pending').order('created_at',{ascending:false}).limit(20);
          pending=res.data||[];
        }catch(e){}
        try{
          var res2=await sb.from('tasks').select('*').eq('status','active').order('created_at',{ascending:false}).limit(80);
          active=res2.data||[];
        }catch(e){}
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]')||[];
        pending=pending.concat(loc.filter(function(x){return x.status==='pending'}));
        var act=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
        // merge local active not already in list
        act.forEach(function(t){
          if(!active.some(function(a){return String(a.id)===String(t.id)}))active.push(t);
        });
      }catch(e){}
      var html='';
      if(pending.length){
        html+='<div style="font-size:13px;margin:8px 0 6px;color:var(--orange)">Pending custom ($10)</div>'+pending.map(function(t){
          return '<div style="background:var(--bg);border-radius:10px;padding:10px;margin-bottom:8px"><strong>'+esc(t.title)+'</strong><div style="font-size:12px;color:var(--muted)">@'+esc(t.author||'')+' · ID '+t.id+'</div><p style="font-size:12px;margin:6px 0">'+esc((t.body||'').slice(0,100))+'</p><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" type="button" onclick="approveTask('+t.id+')">Approve 48h pin</button><button class="btn btn-danger btn-sm" type="button" onclick="rejectTask('+t.id+')">Reject</button><button class="btn btn-ghost btn-sm" type="button" onclick="deleteTask('+t.id+')">Delete</button></div></div>';
        }).join('');
      } else {
        html+='<div style="font-size:12px;color:var(--muted);margin-top:8px">No pending custom tasks</div>';
      }
      html+='<div style="font-size:13px;margin:14px 0 6px;color:var(--orange)">All active tasks</div>';
      if(!active.length){
        html+='<div style="font-size:12px;color:var(--muted)">No active tasks</div>';
      } else {
        html+=active.map(function(t){
          var pin=t.pinned_until&&new Date(t.pinned_until).getTime()>Date.now()?' · pinned':'';
          return '<div style="background:var(--bg);border-radius:10px;padding:10px;margin-bottom:8px;display:flex;gap:8px;align-items:flex-start">'+(t.image_url?'<img src="'+t.image_url+'" style="width:48px;height:48px;object-fit:cover;border-radius:8px;flex-shrink:0"/>':'')+'<div style="flex:1;min-width:0"><strong style="font-size:13px">'+esc(t.title)+'</strong><div style="font-size:11px;color:var(--muted)">@'+esc(t.author||'')+' · ID '+t.id+(t.is_custom?' · paid':' · admin')+pin+'</div><button class="btn btn-danger btn-sm" type="button" style="margin-top:6px" onclick="deleteTask('+t.id+')">Delete task</button></div></div>';
        }).join('');
      }
      box.innerHTML=html;
    }
    async function deleteTask(id){
      if(!confirm('Delete this task and its responses?'))return;
      if(sb){
        try{
          await sb.from('task_responses').delete().eq('task_id',id);
        }catch(e){}
        try{
          var res=await sb.from('tasks').delete().eq('id',id);
          if(res.error)throw res.error;
        }catch(e){console.warn(e);toast('DB delete failed');}
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]').filter(function(x){return String(x.id)!==String(id)});
        localStorage.setItem('rs_tasks',JSON.stringify(loc));
        var pend=JSON.parse(localStorage.getItem('rs_task_pending')||'[]').filter(function(x){return String(x.id)!==String(id)});
        localStorage.setItem('rs_task_pending',JSON.stringify(pend));
      }catch(e){}
      toast('Task deleted');
      loadAdminTaskPending();
      try{loadTasks()}catch(e){}
    }
    async function approveTask(id){
      var until=new Date(Date.now()+48*3600*1000).toISOString();
      if(sb){
        try{
          await sb.from('tasks').update({status:'active',pinned_until:until,is_custom:true}).eq('id',id);
        }catch(e){toast('Error');return}
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]');
        var t=loc.find(function(x){return x.id===id});
        if(t){
          t.status='active';t.pinned_until=until;t.is_custom=true;
          loc=loc.filter(function(x){return x.id!==id});
          localStorage.setItem('rs_task_pending',JSON.stringify(loc));
          var act=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
          act.unshift(t);
          localStorage.setItem('rs_tasks',JSON.stringify(act));
        }
      }catch(e){}
      toast('Approved — task pinned 48h');
      loadAdminTaskPending();
      try{loadTasks()}catch(e){}
    }

    async function rejectTask(id){
      if(sb){try{await sb.from('tasks').update({status:'rejected'}).eq('id',id)}catch(e){}}
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]').filter(function(x){return x.id!==id});
        localStorage.setItem('rs_task_pending',JSON.stringify(loc));
      }catch(e){}
      toast('Rejected');
      loadAdminTaskPending();
    }


    
    var TG_HIDE_KEY='rs_tg_hide_v2';
    var TG_SOFT_KEY='rs_tg_soft_v2';
    var TG_SOFT_MS=30*24*60*60*1000; // "Maybe later" suppresses for 30 days across refreshes/navigation
    function tgPrefHidePermanent(){
      try{
        if(localStorage.getItem(TG_HIDE_KEY)==='1') return true;
        // Migrate legacy keys so returning users are not re-prompted after key renames.
        if(localStorage.getItem('rs_tg_hide')==='1' || localStorage.getItem('rs_tg_dont')==='1'){
          localStorage.setItem(TG_HIDE_KEY,'1');
          return true;
        }
      }catch(e){}
      return false;
    }
    function tgPrefSoftActive(){
      try{
        var t=Number(localStorage.getItem(TG_SOFT_KEY)||0)||0;
        if(t>0 && (Date.now()-t)<TG_SOFT_MS) return true;
      }catch(e){}
      return false;
    }
    function tgRememberHide(permanent){
      try{
        if(permanent){
          localStorage.setItem(TG_HIDE_KEY,'1');
          localStorage.removeItem(TG_SOFT_KEY);
        }else{
          localStorage.setItem(TG_SOFT_KEY,String(Date.now()));
        }
      }catch(e){}
    }
    function setupTelegramPopup(){
      var modal=document.getElementById('modal-tg');
      if(!modal)return;
      function closeTg(permanent){
        var dont=document.getElementById('tg-dont');
        var forever=!!permanent || !!(dont&&dont.checked);
        tgRememberHide(forever);
        modal.classList.remove('show');
        // Independent group invite starts after the channel invitation is closed.
        try{onTelegramChannelClosed()}catch(e){}
      }
      var join=document.getElementById('tg-join');
      if(join)join.onclick=function(){tgRememberHide(true)};
      var dx=document.getElementById('tg-close-x');
      if(dx)dx.onclick=function(){closeTg(false)};
      var dis=document.getElementById('tg-dismiss');
      if(dis)dis.onclick=function(){closeTg(false)};
      // Backdrop tap closes without re-prompting every refresh.
      if(!modal._tgBgBound){
        modal._tgBgBound=1;
        modal.addEventListener('click',function(ev){
          if(ev.target===modal) closeTg(false);
        });
      }
    }
    function softDismissTelegram(reason){
      try{
        var modal=document.getElementById('modal-tg');
        if(!modal) return;
        if(!modal.classList.contains('show')) return;
        tgRememberHide(false);
        modal.classList.remove('show');
        try{window.__rsTrace && window.__rsTrace('tg-soft-dismiss', reason||'')}catch(e){}
        try{onTelegramChannelClosed()}catch(e2){}
      }catch(e){}
    }
    function maybeShowTelegram(){
      // Never show on SPA section switches — only enterSite calls this once per page life.
      if(window.__rs_recovery || window.__rs_recovery_ui_ready) return;
      if(window.__tgShownThisLife) return;
      if(window.__rsAuthJustSignedIn) return;
      if(tgPrefHidePermanent() || tgPrefSoftActive()) return;
      var modal=document.getElementById('modal-tg');
      if(!modal)return;
      if(modal.classList.contains('show'))return;
      window.__tgShownThisLife=true;
      modal.classList.add('show');
      // Near-black full-screen invite looked like a frozen black shell when users
      // did not notice the card (esp. after storage wipe cleared soft-dismiss).
      // Auto soft-dismiss so Feed/nav always recover without a hard reload.
      try{
        if(window.__tgAutoDismissT) clearTimeout(window.__tgAutoDismissT);
      }catch(eT){}
      window.__tgAutoDismissT=setTimeout(function(){
        try{softDismissTelegram('auto-8s')}catch(e){}
      },8000);
    }
    window.softDismissTelegram=softDismissTelegram;
    window.maybeShowTelegram=maybeShowTelegram;
    window.setupTelegramPopup=setupTelegramPopup;
    window.tgPrefHidePermanent=tgPrefHidePermanent;

    /* —— Official RUINEXPOSE Telegram GROUP invitation (separate from channel) —— */
    var TG_GROUP_HIDE_KEY='rs_tg_group_hide_v1';
    function tgGroupFirstMs(){return (window.__TG_GROUP_FIRST_MS>0)?Number(window.__TG_GROUP_FIRST_MS):60000}
    function tgGroupRetryMs(){return (window.__TG_GROUP_RETRY_MS>0)?Number(window.__TG_GROUP_RETRY_MS):300000}
    function tgGroupPrefHidePermanent(){
      try{return localStorage.getItem(TG_GROUP_HIDE_KEY)==='1'}catch(e){return false}
    }
    function tgGroupRememberHidePermanent(){
      try{localStorage.setItem(TG_GROUP_HIDE_KEY,'1')}catch(e){}
    }
    function tgGroupChannelVisible(){
      var m=document.getElementById('modal-tg');
      return !!(m&&m.classList.contains('show'));
    }
    function tgGroupVisible(){
      var m=document.getElementById('modal-tg-group');
      return !!(m&&(m.classList.contains('show')||m.classList.contains('hiding')));
    }
    function tgGroupPageActive(){
      try{
        if(document.hidden) return false;
        if(typeof document.visibilityState==='string' && document.visibilityState==='hidden') return false;
      }catch(e){}
      return true;
    }
    function tgGroupNeededMs(){
      var n=Number(window.__tgGroupDismissCount||0)||0;
      return n<=0 ? tgGroupFirstMs() : tgGroupRetryMs();
    }
    function stopTgGroupWatch(){
      if(window.__tgGroupTickTimer){
        try{clearInterval(window.__tgGroupTickTimer)}catch(e){}
        window.__tgGroupTickTimer=null;
      }
      window.__tgGroupLastTick=0;
    }
    function closeTgGroupModal(opts){
      opts=opts||{};
      var modal=document.getElementById('modal-tg-group');
      if(!modal)return;
      if(!modal.classList.contains('show')&&!modal.classList.contains('hiding'))return;
      modal.setAttribute('aria-hidden','true');
      modal.classList.remove('show');
      modal.classList.add('hiding');
      // Never let the fade-out layer keep eating taps (esp. if animation is skipped).
      try{modal.style.pointerEvents='none'}catch(ePe){}
      setTimeout(function(){
        modal.classList.remove('hiding');
        try{modal.style.pointerEvents=''}catch(e2){}
      },240);
      if(opts.permanent){
        tgGroupRememberHidePermanent();
        window.__tgGroupDismissCount=2;
        stopTgGroupWatch();
        window.__tgGroupWatchStarted=false;
        return;
      }
      // Soft dismiss: session counter. One retry after 5 min active, then never again this page life.
      window.__tgGroupDismissCount=(Number(window.__tgGroupDismissCount||0)||0)+1;
      window.__tgGroupActiveMs=0;
      window.__tgGroupLastTick=0;
      if(window.__tgGroupDismissCount>=2){
        stopTgGroupWatch();
        window.__tgGroupWatchStarted=false;
        return;
      }
      // Keep watching for the 5-minute active-browsing retry.
      if(!window.__tgGroupTickTimer) startTgGroupActiveWatch(true);
    }
    function showTgGroupModal(){
      if(window.__rs_recovery || window.__rs_recovery_ui_ready) return;
      if(tgGroupPrefHidePermanent()) return;
      if((Number(window.__tgGroupDismissCount||0)||0)>=2) return;
      if(tgGroupChannelVisible()) return; // never overlap channel invitation
      if(tgGroupVisible()) return;
      var modal=document.getElementById('modal-tg-group');
      if(!modal)return;
      modal.classList.remove('hiding');
      modal.classList.add('show');
      modal.setAttribute('aria-hidden','false');
      // opacity:1 + pointer-events come from CSS .show — reset any inline none from close.
      try{modal.style.pointerEvents='';modal.style.opacity=''}catch(ePe){}
      window.__tgGroupActiveMs=0;
      window.__tgGroupLastTick=0;
    }
    function tgGroupTick(){
      if(tgGroupPrefHidePermanent()){stopTgGroupWatch();return}
      if((Number(window.__tgGroupDismissCount||0)||0)>=2){stopTgGroupWatch();return}
      var now=Date.now();
      var last=Number(window.__tgGroupLastTick||0)||0;
      // Pause while tab inactive, or while either invitation is on screen.
      var counting=tgGroupPageActive() && !tgGroupChannelVisible() && !tgGroupVisible();
      if(counting && last>0){
        var delta=now-last;
        if(delta>0 && delta<5000) window.__tgGroupActiveMs=(Number(window.__tgGroupActiveMs||0)||0)+delta;
      }
      window.__tgGroupLastTick=now;
      if(!counting) return;
      if((Number(window.__tgGroupActiveMs||0)||0)>=tgGroupNeededMs()){
        showTgGroupModal();
      }
    }
    function startTgGroupActiveWatch(resumeOnly){
      if(tgGroupPrefHidePermanent()) return;
      if((Number(window.__tgGroupDismissCount||0)||0)>=2) return;
      if(!resumeOnly){
        if(window.__tgGroupWatchStarted) return;
        window.__tgGroupWatchStarted=true;
        window.__tgGroupDismissCount=Number(window.__tgGroupDismissCount||0)||0;
        window.__tgGroupActiveMs=0;
      }else if(!window.__tgGroupWatchStarted){
        window.__tgGroupWatchStarted=true;
      }
      window.__tgGroupLastTick=Date.now();
      if(window.__tgGroupTickTimer) return;
      window.__tgGroupTickTimer=setInterval(function(){try{tgGroupTick()}catch(e){}},250);
    }
    function onTelegramChannelClosed(){
      // Channel closed → begin 1 minute active-browsing countdown for the group invite.
      startTgGroupActiveWatch(false);
    }
    function armTgGroupAfterChannelDecision(){
      // If channel never appeared (prefs / already shown), start the group timer now.
      if(tgGroupChannelVisible()){
        window.__tgGroupWaitChannelClose=true;
        return;
      }
      startTgGroupActiveWatch(false);
    }
    function setupTgGroupPopup(){
      var modal=document.getElementById('modal-tg-group');
      if(!modal||modal._tgGroupBound) return;
      modal._tgGroupBound=1;
      var dx=document.getElementById('tg-group-close-x');
      if(dx)dx.onclick=function(){closeTgGroupModal({permanent:false})};
      var join=document.getElementById('tg-group-join');
      if(join)join.addEventListener('click',function(){
        closeTgGroupModal({permanent:true});
      });
      modal.addEventListener('click',function(ev){
        if(ev.target===modal) closeTgGroupModal({permanent:false});
      });
      if(!window.__tgGroupVisBound){
        window.__tgGroupVisBound=1;
        document.addEventListener('visibilitychange',function(){
          // Reset tick anchor so hidden time is never credited.
          window.__tgGroupLastTick=Date.now();
        });
      }
    }
    window.setupTgGroupPopup=setupTgGroupPopup;
    window.startTgGroupActiveWatch=startTgGroupActiveWatch;
    window.armTgGroupAfterChannelDecision=armTgGroupAfterChannelDecision;
    window.onTelegramChannelClosed=onTelegramChannelClosed;
    window.tgGroupPrefHidePermanent=tgGroupPrefHidePermanent;
    window.showTgGroupModal=showTgGroupModal;
    window.closeTgGroupModal=closeTgGroupModal;
    window.tgGroupTick=tgGroupTick;

    /* —— Temporary 72-hour Safety Notice campaign (global; not a permanent recurring popup) —— */
    var SAFETY_NOTICE_CAMPAIGN_ID='safety_notice_72h_v1';
    var SAFETY_NOTICE_INTERVAL_MS=12*60*60*1000;
    var SAFETY_NOTICE_DURATION_MS=72*60*60*1000;
    var SAFETY_NOTICE_MAX=6;
    var SAFETY_NOTICE_LS_KEY='rs_safety_notice_campaign_v1';
    var SAFETY_NOTICE_COOKIE='rs_snc_v1';
    var SAFETY_NOTICE_DUP_MS=2000;
    function safetyNoticeNormalize(raw, now){
      now=Number(now)||Date.now();
      if(!raw||typeof raw!=='object'||String(raw.campaign_id||'')!==SAFETY_NOTICE_CAMPAIGN_ID){
        return {campaign_id:SAFETY_NOTICE_CAMPAIGN_ID,campaign_start:now,last_shown_at:null,display_count:0};
      }
      var start=Number(raw.campaign_start);
      if(!isFinite(start)||start<=0) start=now;
      var last=raw.last_shown_at==null||raw.last_shown_at===''?null:Number(raw.last_shown_at);
      if(last!=null&&(!isFinite(last)||last<=0)) last=null;
      var count=Math.floor(Number(raw.display_count)||0);
      if(!isFinite(count)||count<0) count=0;
      if(count>SAFETY_NOTICE_MAX) count=SAFETY_NOTICE_MAX;
      return {campaign_id:SAFETY_NOTICE_CAMPAIGN_ID,campaign_start:start,last_shown_at:last,display_count:count};
    }
    function safetyNoticeEnded(state, now){
      state=safetyNoticeNormalize(state, now);
      now=Number(now)||Date.now();
      return (now-state.campaign_start)>=SAFETY_NOTICE_DURATION_MS;
    }
    function safetyNoticeShouldShow(state, now){
      now=Number(now)||Date.now();
      state=safetyNoticeNormalize(state, now);
      if(safetyNoticeEnded(state, now)) return {show:false,reason:'ended',state:state,wait_ms:0};
      if(state.display_count>=SAFETY_NOTICE_MAX) return {show:false,reason:'max',state:state,wait_ms:0};
      if(state.display_count===0||state.last_shown_at==null){
        return {show:true,reason:state.display_count===0?'first':'pending',state:state,wait_ms:0};
      }
      var elapsed=now-state.last_shown_at;
      if(elapsed>=SAFETY_NOTICE_INTERVAL_MS) return {show:true,reason:'interval',state:state,wait_ms:0};
      return {show:false,reason:'wait',state:state,wait_ms:Math.max(0,SAFETY_NOTICE_INTERVAL_MS-elapsed)};
    }
    function safetyNoticeMarkShown(state, now){
      now=Number(now)||Date.now();
      state=safetyNoticeNormalize(state, now);
      if(safetyNoticeEnded(state, now)) return {ok:false,reason:'ended',state:state};
      if(state.display_count>=SAFETY_NOTICE_MAX) return {ok:false,reason:'max',state:state};
      if(state.display_count>0&&state.last_shown_at!=null&&(now-state.last_shown_at)<SAFETY_NOTICE_DUP_MS){
        return {ok:false,reason:'duplicate',state:state};
      }
      if(state.display_count>0&&state.last_shown_at!=null&&(now-state.last_shown_at)<SAFETY_NOTICE_INTERVAL_MS){
        return {ok:false,reason:'wait',state:state};
      }
      return {
        ok:true,
        reason:'marked',
        state:{
          campaign_id:SAFETY_NOTICE_CAMPAIGN_ID,
          campaign_start:state.campaign_start,
          last_shown_at:now,
          display_count:state.display_count+1
        }
      };
    }
    function safetyNoticeMerge(a, b, now){
      now=Number(now)||Date.now();
      var sa=safetyNoticeNormalize(a, now);
      var sb=safetyNoticeNormalize(b, now);
      var start=Math.min(sa.campaign_start, sb.campaign_start);
      var count=Math.max(sa.display_count, sb.display_count);
      var last=null;
      if(sa.last_shown_at!=null&&sb.last_shown_at!=null) last=Math.max(sa.last_shown_at, sb.last_shown_at);
      else last=sa.last_shown_at!=null?sa.last_shown_at:sb.last_shown_at;
      if(sa.display_count>sb.display_count&&sa.last_shown_at!=null) last=sa.last_shown_at;
      if(sb.display_count>sa.display_count&&sb.last_shown_at!=null) last=sb.last_shown_at;
      return safetyNoticeNormalize({
        campaign_id:SAFETY_NOTICE_CAMPAIGN_ID,
        campaign_start:start,
        last_shown_at:last,
        display_count:count
      }, now);
    }
    function safetyNoticeReadCookie(){
      try{
        var m=String(document.cookie||'').match(/(?:^|;\s*)rs_snc_v1=([^;]*)/);
        if(!m||!m[1]) return null;
        return JSON.parse(decodeURIComponent(m[1]));
      }catch(e){return null}
    }
    function safetyNoticeWriteCookie(state){
      try{
        var maxAge=90*24*60*60;
        document.cookie=SAFETY_NOTICE_COOKIE+'='+encodeURIComponent(JSON.stringify(state))+'; path=/; max-age='+maxAge+'; SameSite=Lax';
      }catch(e){}
    }
    function safetyNoticeReadLocal(now){
      now=Number(now)||Date.now();
      var raw=null;
      try{raw=JSON.parse(localStorage.getItem(SAFETY_NOTICE_LS_KEY)||'null')}catch(e){raw=null}
      if(!raw) raw=safetyNoticeReadCookie();
      return safetyNoticeNormalize(raw, now);
    }
    function safetyNoticeWriteLocal(state){
      state=safetyNoticeNormalize(state, Date.now());
      try{localStorage.setItem(SAFETY_NOTICE_LS_KEY, JSON.stringify(state))}catch(e){}
      safetyNoticeWriteCookie(state);
      window.__safetyNoticeState=state;
      return state;
    }
    function safetyNoticeRegisteredUser(){
      try{
        if(typeof isRegistered==='function'&&isRegistered()&&currentUser&&currentUser.name){
          return String(currentUser.name).replace(/^@/,'').trim().toLowerCase();
        }
      }catch(e){}
      return '';
    }
    async function safetyNoticeFetchServer(user){
      user=String(user||'').replace(/^@/,'').trim().toLowerCase();
      if(!user) return null;
      try{
        var r=await fetch('/api/safety-notice-campaign?user='+encodeURIComponent(user),{cache:'no-store'});
        var j=await r.json().catch(function(){return null});
        if(!r.ok||!j) return null;
        return safetyNoticeNormalize(j, Date.now());
      }catch(e){return null}
    }
    async function safetyNoticePostServer(user, action, state){
      user=String(user||'').replace(/^@/,'').trim().toLowerCase();
      if(!user) return null;
      try{
        var r=await fetch('/api/safety-notice-campaign',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          cache:'no-store',
          body:JSON.stringify({user:user,action:action||'mark_shown',state:state||null})
        });
        var j=await r.json().catch(function(){return null});
        if(!r.ok||!j) return null;
        return safetyNoticeNormalize(j, Date.now());
      }catch(e){return null}
    }
    async function safetyNoticeLoadState(opts){
      opts=opts||{};
      var now=Date.now();
      var local=safetyNoticeReadLocal(now);
      var user=safetyNoticeRegisteredUser();
      if(!user){
        window.__safetyNoticeState=local;
        return local;
      }
      var remote=null;
      try{remote=await safetyNoticeFetchServer(user)}catch(e){remote=null}
      var merged=remote?safetyNoticeMerge(local, remote, now):local;
      // Keep server sticky across devices; also seed if missing.
      try{
        var synced=await safetyNoticePostServer(user,'sync',merged);
        if(synced) merged=synced;
      }catch(e){}
      safetyNoticeWriteLocal(merged);
      return merged;
    }
    function safetyNoticePageActive(){
      try{
        if(document.hidden) return false;
        if(typeof document.visibilityState==='string'&&document.visibilityState==='hidden') return false;
      }catch(e){}
      return true;
    }
    function safetyNoticeVisible(){
      var m=document.getElementById('modal-safety-notice');
      return !!(m&&m.classList.contains('show'));
    }
    function openSafetyNoticeModal(opts){
      opts=opts||{};
      var modal=document.getElementById('modal-safety-notice');
      if(!modal) return false;
      if(modal.classList.contains('show')) return true;
      // Yield the screen to the safety notice without changing Telegram invite prefs.
      try{
        var tgCh=document.getElementById('modal-tg');
        if(tgCh) tgCh.classList.remove('show');
      }catch(e){}
      try{
        var tg=document.getElementById('modal-tg-group');
        if(tg&&tg.classList.contains('show')){
          tg.classList.remove('show');
          tg.classList.remove('hiding');
          tg.setAttribute('aria-hidden','true');
        }
      }catch(e2){}
      modal.classList.add('show');
      modal.setAttribute('aria-hidden','false');
      window.__safetyNoticeManual=!!opts.manual;
      window.__safetyNoticeOpenAt=Date.now();
      return true;
    }
    function closeSafetyNoticeModal(opts){
      opts=opts||{};
      var modal=document.getElementById('modal-safety-notice');
      if(!modal) return;
      if(!modal.classList.contains('show')) return;
      modal.classList.remove('show');
      modal.setAttribute('aria-hidden','true');
      var manual=!!window.__safetyNoticeManual || !!opts.manual;
      window.__safetyNoticeManual=false;
      // Campaign displays are counted when shown (so refresh cannot re-open the same slot).
      // Closing finishes that single display — never double-count here.
      if(manual || opts.skipTrack) return;
      if(!window.__safetyNoticeCountedOpen){
        try{safetyNoticeRecordDisplay()}catch(e){}
      }
      window.__safetyNoticeCountedOpen=false;
    }
    async function safetyNoticeRecordDisplay(){
      if(window.__safetyNoticeRecording) return;
      window.__safetyNoticeRecording=true;
      try{
        var now=Date.now();
        var state=window.__safetyNoticeState||safetyNoticeReadLocal(now);
        var marked=safetyNoticeMarkShown(state, now);
        if(!marked.ok){
          safetyNoticeWriteLocal(marked.state);
          return;
        }
        safetyNoticeWriteLocal(marked.state);
        var user=safetyNoticeRegisteredUser();
        if(user){
          try{
            var remote=await safetyNoticePostServer(user,'mark_shown',marked.state);
            if(remote) safetyNoticeWriteLocal(safetyNoticeMerge(marked.state, remote, Date.now()));
          }catch(e){}
        }
      }finally{
        window.__safetyNoticeRecording=false;
      }
    }
    async function maybeShowSafetyNotice(opts){
      // Campaign retired — IMPORTANT NOTICE no longer auto-opens on first visit.
      opts=opts||{};
      if(opts.manual){
        try{return openSafetyNoticeModal({manual:true})}catch(e){return false}
      }
      return false;
    }
    function openSafetyNoticeFromMenu(){
      try{closeSideMenu()}catch(e){}
      // Menu entry removed with the campaign; keep a no-op for old handlers.
      return false;
    }
    function setupSafetyNoticePopup(){
      // No popup wiring — modal markup removed.
      return;
    }
    window.maybeShowSafetyNotice=maybeShowSafetyNotice;
    window.openSafetyNoticeFromMenu=openSafetyNoticeFromMenu;
    window.openSafetyNoticeModal=openSafetyNoticeModal;
    window.closeSafetyNoticeModal=closeSafetyNoticeModal;
    window.setupSafetyNoticePopup=setupSafetyNoticePopup;
    window.safetyNoticeLoadState=safetyNoticeLoadState;

    function getProfileShareUrl(username){
      username=username||((currentUser&&currentUser.name)||'');
      return location.origin+location.pathname+'#profile-'+encodeURIComponent(username);
    }
    async function shareProfile(){
      var username=(currentUser&&currentUser.name)||'';
      if(!username){toast('Profile unavailable');return}
      var url=getProfileShareUrl(username);
      var data={title:'@'+username+' is on RuiningSubs',text:'@'+username+' is public on RuiningSubs. Open the profile before they hide it.\n'+url,url:url};
      try{
        if(navigator.share){
          await navigator.share(data);
          return;
        }
      }catch(e){
        if(e&&e.name==='AbortError')return;
      }
      try{
        if(navigator.clipboard&&window.isSecureContext){
          await navigator.clipboard.writeText(url);
          toast('Profile link copied');
          return;
        }
      }catch(e){}
      try{
        var ta=document.createElement('textarea');
        ta.value=url;ta.style.position='fixed';ta.style.opacity='0';
        document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();
        toast('Profile link copied');
      }catch(e){toast('Copy the profile URL from the browser')}
    }

    function bindBottomNav(){
      function applyNav(target){
        if(!target)return;
        var now=Date.now();
        if(window.__navStamp && now-window.__navStamp<280 && window.__navLast===target)return;
        window.__navStamp=now;
        window.__navLast=target;
        try{
          if(target==='post'){
            if(document.body.classList.contains('gt-on') || (typeof currentRouteSlug==='function' && currentRouteSlug()==='goontok')){
              if(typeof openVideoComposer==='function') openVideoComposer();
              return;
            }
            // Pending game proof always opens Wall composer — never timed Exposure.
            // Require an explicit pending publish binding (not a bare active task / sticky PIN id).
            try{
              restorePendingGameComposer();
              if(window.__pendingComposerPrefill || window.__pendingGamePublish){
                if(typeof forceWallProofComposer==='function'){ forceWallProofComposer(); return; }
                if(typeof openNormalPostComposer==='function'){ openNormalPostComposer(); return; }
              }
            }catch(e){}
            // Context-aware: Wall → permanent composer; Extend/elsewhere → timed exposure.
            try{
              var act=document.querySelector('.panel.active');
              var pid=act&&act.id||'';
              if(pid==='panel-wall'||pid==='panel-explore'||pid==='panel-roulette'||pid==='panel-dice'||pid==='panel-challenges'||pid==='panel-games'){
                if(typeof openNormalPostComposer==='function'){ openNormalPostComposer(); return; }
              }
            }catch(e){}
            try{openExtendPostComposer()}catch(e){try{setExposurePostMode()}catch(e2){}}
          }
          if(target==='goontok'){openGoonTok();return;}
          if(target==='feed'){
            var tab='extended';
            try{tab=localStorage.getItem('rs_feed_tab')||'extended'}catch(e){}
            if(tab==='all'){openFeedAllPosts();return;}
            openFeedExtended();
            return;
          }
          if(target==='wall'){openFeedAllPosts();return;}
          showPanel(target);
        }catch(err){console.warn(err)}
      }
      window.applyNav=applyNav;
      if(window.__bottomNavBound)return;
      window.__bottomNavBound=true;
      document.querySelectorAll('.nav-row [data-p]').forEach(function(btn){
        var navSx=0,navSy=0,navMoved=false;
        btn.addEventListener('pointerdown',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          navSx=e.clientX||0;navSy=e.clientY||0;navMoved=false;
          // Bottom nav must never inherit a stuck global scroll latch from login keyboard dismiss.
          try{if(typeof rsGestureClear==='function') rsGestureClear()}catch(eClr){}
        },{passive:true});
        btn.addEventListener('pointermove',function(e){
          if(Math.abs((e.clientX||0)-navSx)>18||Math.abs((e.clientY||0)-navSy)>18) navMoved=true;
        },{passive:true});
        btn.addEventListener('pointerup',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          // Only the local latch — global rsTapWasScroll used to swallow every nav tap after auth.
          if(navMoved) return;
          e.preventDefault();
          e.stopPropagation();
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel){}
          applyNav(btn.getAttribute('data-p'));
        },true);
        btn.addEventListener('click',function(e){
          if(navMoved){
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          e.preventDefault();
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel){}
          applyNav(btn.getAttribute('data-p'));
        },true);
      });
      // No document-level touchend → nav. It converted scroll lifts into nav jumps.
    }
    window.bindBottomNav=bindBottomNav;
    function setupUI(){
      // Bind bottom nav first so a later setup error cannot leave the app unnavigable.
      try{bindBottomNav()}catch(e){console.warn('bindBottomNav',e)}
      try{setupFeedModeTabs()}catch(e){}
      try{setupWallTopicsUi()}catch(e){}
      try{setupTelegramPopup()}catch(e){}
      try{setupTgGroupPopup()}catch(e){}
      try{setupSafetyNoticePopup()}catch(e){}
      try{setupTaskUI()}catch(e){console.warn(e)}
      var bshare=document.getElementById('btn-share-profile');if(bshare)bshare.onclick=shareProfile;
      var bp=document.getElementById('btn-open-premium');if(bp)bp.remove();
      var bgp=document.getElementById('btn-go-public');if(bgp)bgp.onclick=function(){try{openExtendPostComposer()}catch(e){setExposurePostMode();showPanel('post')}};
      
      var bf=document.getElementById('btn-follow');if(bf)bf.onclick=toggleFollow;
      var bm=document.getElementById('btn-msg-user');if(bm)bm.onclick=function(){openChat(viewingUser||null)};
      var clist=document.getElementById('conv-list');
      if(clist&&!clist._bound){
        clist._bound=1;
        clist.addEventListener('click',function(e){
          var row=e.target.closest?e.target.closest('.wa-row'):null;
          if(!row)return;
          var u=row.getAttribute('data-user');
          if(u){e.preventDefault();openChat(u)}
        },true);
      }
      var bcb=document.getElementById('btn-chat-back');if(bcb)bcb.onclick=function(){
        chatWith=null;
        window.__chatLoadWho=null;
        window.__chatLoadTok=(window.__chatLoadTok||0)+1;
        try{clearChatWatchdog()}catch(e){}
        try{stopDmRealtime()}catch(e){}
        document.getElementById('chat-view').style.display='none';
        document.getElementById('conv-list').style.display='block';
        var gb=document.getElementById('global-chat-box');if(gb)gb.style.display='none';
        var ob=document.getElementById('btn-open-ruined');if(ob)ob.style.display='block';
        var box=document.getElementById('chat-msgs');if(box){box.removeAttribute('data-who');box.innerHTML=''}
        loadConversations();
      };
      var bms=document.getElementById('btn-msg-send');if(bms)bms.onclick=sendMessage;
      var bgs=document.getElementById('btn-global-send');if(bgs)bgs.onclick=sendGlobalChat;
      var bds=document.getElementById('btn-dom-send');if(bds)bds.onclick=sendDomChat;
      var bdu=document.getElementById('btn-dom-unlock');if(bdu)bdu.onclick=unlockDomTribute;
      var bdst=document.getElementById('btn-dom-staff');if(bdst)bdst.onclick=openDomStaff;
      var bdb=document.getElementById('btn-dom-chat-back');if(bdb)bdb.onclick=function(){
        if(staffDomId && staffTicket){
          staffTicket='';
          var chat=document.getElementById('dom-chat-view');
          var staff=document.getElementById('dom-staff-view');
          if(chat)chat.style.display='none';
          if(staff)staff.style.display='block';
          loadDomChat();
          return;
        }
        activeDomId='';staffDomId='';staffTicket='';openVerifiedDoms();
      };
      var din=document.getElementById('dom-chat-in');
      if(din)din.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();sendDomChat();}});
      var gin=document.getElementById('global-chat-in');
      if(gin)gin.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();sendGlobalChat();}});
      var mti=document.getElementById('msg-text');if(mti)mti.addEventListener('keydown',function(e){if(e.key==='Enter')sendMessage()});
      var bmp=document.getElementById('btn-msg-photo');if(bmp)bmp.style.display='none';
      var mpi=document.getElementById('msg-photo');if(mpi)mpi.onchange=function(e){
        var f=e.target.files[0];if(!f)return;if(f.size>1.2*1024*1024){toast('Max 1.2MB');return}
        var r=new FileReader();r.onload=function(ev){msgPhoto=ev.target.result;document.getElementById('msg-photo-name').textContent='Photo attached'};r.readAsDataURL(f);
      };
      var bs=document.getElementById('btn-search');if(bs)bs.onclick=doSearch;
      var bsc=document.getElementById('btn-search-clear');if(bsc)bsc.onclick=clearExploreSearch;
      var sq=document.getElementById('search-q');if(sq)sq.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();doSearch()}});
      var _pt=document.getElementById('btn-profile-top');if(_pt)_pt.onclick=function(){forceTop();showPanel('profile');setTimeout(forceTop,50)};
      var _lg=document.getElementById('btn-home-logo');if(_lg)_lg.onclick=goHome;
      function tapOnce(el, fn){
        if(!el)return;
        var lock=0, sx=0, sy=0, moved=false;
        el.addEventListener('touchstart', function(ev){
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t)return;
          sx=t.clientX; sy=t.clientY; moved=false;
        }, {passive:true});
        el.addEventListener('touchmove', function(ev){
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t)return;
          if(Math.abs(t.clientX-sx)>12||Math.abs(t.clientY-sy)>12) moved=true;
        }, {passive:true});
        function fire(ev){
          if(moved || (typeof rsTapWasScroll==='function' && rsTapWasScroll())) return;
          var now=Date.now();
          if(now-lock<350)return;
          lock=now;
          try{if(ev)ev.preventDefault()}catch(e){}
          fn(ev);
        }
        el.addEventListener('touchend', fire, {passive:false});
        el.addEventListener('click', fire);
      }
      tapOnce(document.getElementById('btn-notifs'), function(){
        forceTop();
        showPanel('notifs');
        try{clearNotifBadgeNow()}catch(e){}
        // Mark read in DB / badge only — never wipe the inbox into rs_notif_gone on open.
        loadNotifs().then(function(){try{markNotifsRead(false)}catch(e){}});
        setTimeout(forceTop,50);
      });
      tapOnce(document.getElementById('btn-hdr-msg'), function(){
        try{clearMsgBadgeNow()}catch(e){}
        try{markMessagesRead(null)}catch(e){}
        showPanel('messages');
      });
      tapOnce(document.getElementById('btn-hdr-profile'), function(){showPanel('profile')});
      tapOnce(document.getElementById('btn-side-menu'), function(){openSideMenu()});
      document.getElementById('btn-back').onclick=function(){
        var dest=window.__detailFrom||'feed';
        window.__detailFrom=null;
        currentDetailId=null;
        try{sessionStorage.removeItem('rs_open_post')}catch(e){}
        try{if(typeof restoreDefaultSeoMeta==='function')restoreDefaultSeoMeta()}catch(e){}
        // A pushed detail entry should pop, so browser Back and this control share one history step.
        if(window.__detailPushed){
          window.__detailPushed=0;
          try{history.back();return}catch(e){}
        }
        try{
          var path=sectionPathFor(dest==='detail'?'extend':dest);
          history.replaceState({panel:dest==='detail'?'feed':dest},'',path);
        }catch(e){}
        showPanel(dest==='detail'?'feed':dest,{fromDetail:true,keepScroll:true});
        if(dest==='goontok'){
          try{setTimeout(function(){restoreGoonTokScroll()}, 30)}catch(e){}
          try{setTimeout(function(){restoreGoonTokScroll()}, 160)}catch(e){}
        }
      };
      document.getElementById('btn-user-back').onclick=function(){
        var dest=window.__userFrom||'explore';
        window.__userFrom=null;
        if(dest==='user'||dest==='detail') dest='explore';
        showPanel(dest,{keepScroll:true});
      };
      document.getElementById('btn-publish').onclick=createPost;
      document.getElementById('media-upload').onclick=function(){document.getElementById('photo-input').click()};
      document.getElementById('photo-input').onchange=handlePhoto;
      function cancelExtendModal(){
        var id=String(currentExtendPostId||'');
        var post=null;
        try{post=id&&typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
        closeModals();
        // Never leave a stuck Extending… if the user said No.
        if(id && !getLocalExtendCooldown(id)){
          try{restoreExtendButtons(id, post)}catch(e){}
        }
      }
      document.getElementById('btn-cancel-ext').onclick=cancelExtendModal;
      var extX=document.getElementById('btn-extend-x');
      if(extX) extX.onclick=cancelExtendModal;
      var extC=document.getElementById('btn-confirm-ext');
      if(extC && !extC._fast){
        extC._fast=1;
        // Instant Yes: hide modal on pointerdown (before paint) — never wait on click/network.
        function onYesExtend(e){
          try{e.preventDefault();e.stopPropagation()}catch(err){}
          if(window.__extYesTap && Date.now()-window.__extYesTap<500) return;
          window.__extYesTap=Date.now();
          window.__blockFeedTap=Date.now()+400;
          try{
            var m=document.getElementById('extend-modal');
            if(m){m.classList.remove('show');m.style.display='none'}
          }catch(err2){}
          try{confirmExtend()}catch(err3){console.warn(err3)}
        }
        extC.addEventListener('pointerdown', onYesExtend, {passive:false});
        extC.onclick=onYesExtend;
      }
      document.getElementById('btn-cancel-rm').onclick=closeModals;
      var btnCancelPin=document.getElementById('btn-cancel-pin');
      if(btnCancelPin) btnCancelPin.onclick=closeModals;
      var pinMod=document.getElementById('pin-modal');
      if(pinMod) pinMod.onclick=function(e){if(e.target===pinMod)closeModals()};
      var bdc=document.getElementById('btn-donate-close'); if(bdc)bdc.onclick=closeModals;
      var dmod=document.getElementById('donate-modal');
      if(dmod)dmod.onclick=function(e){if(e.target===dmod)closeModals()};
      var brp=document.getElementById('btn-remove-paid');if(brp)brp.onclick=confirmRemovePaid;
      var lo=document.getElementById('btn-logout');
      if(lo)lo.onclick=function(){ try{doLogout()}catch(e){console.warn(e)} };
      document.getElementById('btn-admin-back').onclick=function(){
        showPanel('feed');
      };
      var balo=document.getElementById('btn-admin-logout');
      if(balo)balo.onclick=function(){
        clearAdminSession();
        toast('Admin logged out');
        openAdminRoute({keepScroll:true});
      };
      var bau=document.getElementById('btn-admin-unlock');
      if(bau)bau.onclick=async function(){
        var v=((document.getElementById('admin-pass-input')||{}).value||'').trim();
        if(!v){toast('Enter admin password');return}
        if(!adminGateOpen()){toast('Open /admin to sign in');return}
        bau.disabled=true;
        try{
          try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
          await cfAdminLogin(v);
          try{document.getElementById('admin-pass-input').value=''}catch(e){}
          var lock=document.getElementById('admin-lock');
          var body=document.getElementById('admin-body');
          var loBtn=document.getElementById('btn-admin-logout');
          if(lock)lock.style.display='none';
          if(body)body.style.display='block';
          if(loBtn)loBtn.style.display='inline-flex';
          toast('Admin unlocked');
          try{purgeBlockedPins()}catch(e){}
          try{setupAdminSections()}catch(e){}
          renderAdmin();
        }catch(e){
          console.error('Cloudflare admin login',e);
          clearAdminSession();
          try{sessionStorage.setItem('rs_admin_gate','1')}catch(e2){}
          toast((e&&e.message)||'Wrong password or admin login failed');
        }
        bau.disabled=false;
      };
      var api=document.getElementById('admin-pass-input');
      if(api)api.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();if(bau)bau.click()}});
      var aus=document.getElementById('admin-user-search');
      if(aus)aus.addEventListener('input',function(){
        clearTimeout(window.__adminUsersSearchT);
        window.__adminUsersSearchT=setTimeout(function(){try{loadAdminUsers(1)}catch(e){}},280);
      });
      document.getElementById('tab-login').onclick=function(){showAuth('login')};
      document.getElementById('tab-register').onclick=function(){showAuth('register')};
      document.getElementById('btn-forgot').onclick=function(){
        var le=document.getElementById('login-email');
        var fe=document.getElementById('forgot-email');
        if(le&&fe&&le.value)fe.value=le.value;
        showAuth('forgot');
      };
      document.getElementById('btn-back-login').onclick=function(){showAuth('login')};
      document.getElementById('btn-login').onclick=doLogin;
      document.getElementById('btn-register').onclick=doRegister;
      var brs=document.getElementById('btn-reset'); if(brs) brs.onclick=doForgot;
      var bsp=document.getElementById('btn-save-pass'); if(bsp)bsp.onclick=doSaveNewPassword;
      try{bindPasswordToggles()}catch(ePw){}
      var bcp=document.getElementById('btn-cancel-pass'); if(bcp)bcp.onclick=function(){
        clearRecoveryModeFlags();
        showAuth('login');
        try{syncAuthShell()}catch(e){}
      };
      var brr=document.getElementById('btn-recovery-resend'); if(brr)brr.onclick=function(){
        clearRecoveryModeFlags();
        showAuth('forgot');
        setAuthStatus('Enter your email to receive a new reset link');
        setRecoverySessionStatus('','ok');
        try{syncAuthShell()}catch(e){}
      };
      var bep=document.getElementById('btn-edit-profile'); if(bep) bep.onclick=function(){
        openEditProfileModal();
      };
      document.getElementById('avatar-upload').onclick=function(){document.getElementById('avatar-input').click()};
      function openBannerPicker(){
        if(!isRegistered()){toast('Login to change cover');try{showAuth('login')}catch(e){}return;}
        openEditProfileModal({pick:'banner'});
      }
      var buEl=document.getElementById('banner-upload');
      if(buEl) buEl.onclick=openBannerPicker;
      var bEdit=document.getElementById('btn-banner-edit');
      if(bEdit) bEdit.onclick=openBannerPicker;
      var pen=document.getElementById('btn-av-pencil');
      if(pen)pen.onclick=function(){
        if(!isRegistered()){toast('Login to change photo');try{showAuth('login')}catch(e){}return;}
        openEditProfileModal({pick:'avatar'});
      };
      var bCloseEdit=document.getElementById('btn-close-edit-profile');
      if(bCloseEdit) bCloseEdit.onclick=function(){closeEditProfileModal()};
      var editModalBg=document.getElementById('edit-profile-modal');
      if(editModalBg) editModalBg.addEventListener('click',function(ev){
        if(ev.target===editModalBg) closeEditProfileModal();
      });
      var euCheck=document.getElementById('edit-username');
      if(euCheck){
        var unTimer=null;
        euCheck.addEventListener('input',function(){
          clearTimeout(unTimer);
          unTimer=setTimeout(function(){checkUsernameAvailabilityUI()},350);
        });
      }
      document.getElementById('avatar-input').onchange=function(e){
        var f=e.target.files[0];if(!f)return;
        if(f.size>3500000){toast('Max 3.5MB');return}
        if(!f.type||f.type.indexOf('image')!==0){toast('Image only');return}
        var r=new FileReader();
        r.onload=function(ev){
          var img=new Image();
          img.onload=function(){
            try{
              var max=1000,w=img.width,h=img.height;
              if(w>max||h>max){var s=Math.min(max/w,max/h);w=Math.round(w*s);h=Math.round(h*s)}
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(img,0,0,w,h);
              avatarData=c.toDataURL('image/jpeg',0.78);
              toast('Photo ready — tap Save profile');
            }catch(err){avatarData=ev.target.result;toast('Photo ready — tap Save profile')}
          };
          img.onerror=function(){toast('Invalid image')};
          img.src=ev.target.result;
        };
        r.readAsDataURL(f);
      };
      var bannerInp=document.getElementById('banner-input');
      if(bannerInp) bannerInp.onchange=function(e){
        var f=e.target.files[0];if(!f)return;
        if(f.size>4500000){toast('Max 4.5MB');return}
        if(!f.type||f.type.indexOf('image')!==0){toast('Image only');return}
        var r=new FileReader();
        r.onload=function(ev){
          var img=new Image();
          img.onload=function(){
            try{
              var maxW=1600,maxH=900,w=img.width,h=img.height;
              var s=Math.min(1, maxW/w, maxH/h);
              w=Math.round(w*s); h=Math.round(h*s);
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(img,0,0,w,h);
              bannerData=c.toDataURL('image/jpeg',0.82);
              try{paintProfileBanner('profile-banner', bannerData)}catch(eP){}
              var bu2=document.getElementById('banner-upload');
              if(bu2) bu2.textContent='Cover ready — tap Save profile';
              toast('Cover ready — tap Save profile');
            }catch(err){bannerData=ev.target.result;toast('Cover ready — tap Save profile')}
          };
          img.onerror=function(){toast('Invalid image')};
          img.src=ev.target.result;
        };
        r.readAsDataURL(f);
      };
      var bspProf=document.getElementById('btn-save-profile'); if(bspProf) bspProf.onclick=saveProfile;
      var bmr=document.getElementById('btn-mark-read'); if(bmr) bmr.onclick=function(){try{clearAllNotifs()}catch(e){}};
      try{bindBottomNav()}catch(e){}
      function setFeedFilter(f, tabEl){
        f=String(f||'new');
        if(f==='ending'||f==='soon')f='ending';
        var now=Date.now();
        if(window.__filterStamp && now-window.__filterStamp<220 && window.__filterLast===f)return;
        window.__filterStamp=now;
        window.__filterLast=f;
        currentFilter=f;
        document.querySelectorAll('#panel-feed .tab').forEach(function(x){
          x.classList.toggle('active', x===tabEl || x.getAttribute('data-f')===f);
        });
        try{renderPosts()}catch(e){}
      }
      window.setFeedFilter=setFeedFilter;
      document.querySelectorAll('#panel-feed .tab').forEach(function(t){
        function go(e){
          if(e){try{e.preventDefault();e.stopPropagation()}catch(err){}}
          setFeedFilter(t.getAttribute('data-f'), t);
        }
        t.addEventListener('pointerup',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          go(e);
        },true);
        t.addEventListener('click',go,true);
      });
      // Gender chips stay always visible — bound in setupGenderPickers / setFeedGenderFilter.
      try{setupGenderPickers();syncFeedGenderUi()}catch(e){}
      document.querySelectorAll('#create-dur .dur-btn').forEach(function(b){b.onclick=function(){document.querySelectorAll('#create-dur .dur-btn').forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');selectedCreateMin=parseInt(b.getAttribute('data-m'),10)}});
      document.querySelectorAll('#ext-dur .dur-btn').forEach(function(b){b.onclick=function(){document.querySelectorAll('#ext-dur .dur-btn').forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');selectedExtendAmount=parseInt(b.getAttribute('data-m'),10)}});
      document.querySelectorAll('#create-del-tier .del-tier-btn').forEach(function(b){
        b.onclick=function(){setSelectedDeletionTier(b.getAttribute('data-tier')||'deletable')};
      });
      try{setSelectedDeletionTier(selectedDeletionTier||'deletable')}catch(e){}
      document.querySelectorAll('.modal-bg').forEach(function(m){
        m.onclick=function(e){
          if(e.target!==m) return;
          // Chrome synthesizes a click on the new overlay after Extend pointerup —
          // never treat that ghost hit as an intentional backdrop dismiss.
          if(window.__suppressModalClose && Date.now()<window.__suppressModalClose) return;
          if(m.id==='extend-modal' && window.__suppressDetailOpen && Date.now()<window.__suppressDetailOpen) return;
          closeModals();
        };
      });
    }
    
    function renderTrendingTags(){
      // Trending Topics chips live in explore-topics-panel (top 6 real terms).
      try{renderExploreCommunities()}catch(e){}
    }
    function openExploreTrending(){
      try{showPanel('explore')}catch(e){}
      try{renderExploreCommunities()}catch(e){}
      // Also surface high-engagement publications in search results area.
      try{
        var pool=(typeof publicationPoolForTopics==='function'?publicationPoolForTopics():(posts||[])).slice();
        pool.sort(function(a,b){
          if(typeof wallInteractionScore==='function'){
            var ib=wallInteractionScore(b), ia=wallInteractionScore(a);
            if(ib!==ia) return ib-ia;
          }
          return (Number(b.created)||0)-(Number(a.created)||0);
        });
        var top=pool.slice(0,12);
        var results=document.getElementById('search-results');
        if(results && top.length){
          results.style.display='block';
          results.innerHTML='<div class="explore-search-head"><span>Trending publications</span><button type="button" class="btn btn-ghost btn-sm" onclick="clearExploreSearch()">Clear</button></div>'
            +'<div class="user-posts-grid">'+top.map(function(p){return postCardHtml(p,true)}).join('')+'</div>';
          try{setExploreBrowseHidden(true)}catch(e){}
          try{setExploreSearchClearVisible(true)}catch(e){}
          try{scrollToExploreResults()}catch(e){}
        }
      }catch(e){}
    }
    window.openExploreTrending=openExploreTrending;

    function setExploreSearchClearVisible(on){
      var clr=document.getElementById('btn-search-clear');
      if(clr) clr.style.display=on?'inline-flex':'none';
    }
    function setExploreBrowseHidden(on){
      var browse=document.getElementById('explore-browse');
      if(browse) browse.style.display=on?'none':'';
    }
    function scrollToExploreResults(){
      var box=document.getElementById('search-results');
      if(!box)return;
      try{
        // Keep results above the fixed bottom nav on iPhone/Android.
        var nav=document.querySelector('.bottom-nav');
        var pad=(nav&&nav.offsetHeight)?(nav.offsetHeight+12):96;
        var top=box.getBoundingClientRect().top+(window.pageYOffset||document.documentElement.scrollTop||0)-12;
        var se=document.scrollingElement||document.documentElement;
        if(se&&typeof se.scrollTo==='function') se.scrollTo({top:Math.max(0,top),behavior:'smooth'});
        else box.scrollIntoView({behavior:'smooth',block:'start'});
        box.style.paddingBottom=pad+'px';
      }catch(e){
        try{box.scrollIntoView({behavior:'smooth',block:'start'})}catch(e2){}
      }
    }
    function clearExploreSearch(){
      var inp=document.getElementById('search-q');
      if(inp) inp.value='';
      var box=document.getElementById('search-results');
      if(box){box.style.display='none';box.innerHTML=''}
      setExploreSearchClearVisible(false);
      setExploreBrowseHidden(false);
      try{normalFeedQuery='';renderNormalFeed()}catch(e){}
      // Map preview is static/cached — clearing search must not re-pull pins.
      try{
        var se=document.scrollingElement||document.documentElement;
        if(se&&typeof se.scrollTo==='function') se.scrollTo({top:0,behavior:'smooth'});
        else window.scrollTo(0,0);
      }catch(e){}
    }
    window.clearExploreSearch=clearExploreSearch;

    async function doSearch(){
      var q=(document.getElementById('search-q').value||'').trim();
      var box=document.getElementById('search-results');
      if(!box)return;
      if(!q){
        clearExploreSearch();
        return;
      }
      box.style.display='block';
      setExploreSearchClearVisible(true);
      setExploreBrowseHidden(true);
      var isTag=q.charAt(0)==='#';
      var term=q.replace(/^#/,'').toLowerCase().replace(/^@/,'');
      if(!term){
        box.innerHTML='<div class="explore-search-head"><span>Search</span></div><div class="explore-search-empty">Search accounts, words or #tags</div>';
        scrollToExploreResults();
        return;
      }
      box.innerHTML='<div class="explore-search-head"><span>Searching…</span></div>';
      scrollToExploreResults();

      // --- Accounts ---
      var accounts=[];
      var seen={};
      function addAcc(name, row){
        if(!name||name.indexOf('Anon_')===0)return;
        var key=String(name).toLowerCase();
        if(seen[key])return;
        if(key.indexOf(term)<0 && !(row&&row.bio&&String(row.bio).toLowerCase().indexOf(term)>=0))return;
        seen[key]=true;
        accounts.push({name:name,row:row||profileCache[name]||null});
      }
      // from posts authors
      posts.forEach(function(p){if(p.user)addAcc(p.user,profileCache[p.user])});
      // from profile cache
      Object.keys(profileCache||{}).forEach(function(n){addAcc(n,profileCache[n])});
      // from supabase
      if(sb&&!isTag){
        try{
          var r=await sb.from('profiles').select('username,avatar_url,bio,twitter,telegram,link').ilike('username','%'+term+'%').limit(20);
          if(r.error)r=await sb.from('profiles').select('username,avatar_url,bio').ilike('username','%'+term+'%').limit(20);
          (r.data||[]).forEach(function(row){addAcc(row.username,row);if(row.username)profileCache[row.username]=row});
        }catch(e){}
      }
      accounts=accounts.filter(function(a){return String(a.name).toLowerCase().indexOf(term)>=0}).slice(0,15);

      // --- Posts (title, desc, tags, user) ---
      var list=posts.filter(function(p){
        var t=(p.title||'').toLowerCase();
        var d=(p.desc||'').toLowerCase();
        var tags=(p.tags||[]).join(' ').toLowerCase();
        var u=(p.user||'').toLowerCase();
        if(isTag)return tags.indexOf(term)>=0||t.indexOf('#'+term)>=0;
        return t.indexOf(term)>=0||d.indexOf(term)>=0||tags.indexOf(term)>=0||u.indexOf(term)>=0;
      });

      var total=(isTag?0:accounts.length)+list.length;
      if(!total){
        box.innerHTML='<div class="explore-search-head"><span>0 results</span><button type="button" class="btn btn-ghost btn-sm" onclick="clearExploreSearch()">Clear</button></div><div class="explore-search-empty">No results found</div>';
        scrollToExploreResults();
        return;
      }
      var countLabel=total+' result'+(total===1?'':'s');
      var parts=[];
      if(accounts.length&&!isTag) parts.push(accounts.length+' account'+(accounts.length===1?'':'s'));
      if(list.length) parts.push(list.length+' post'+(list.length===1?'':'s'));
      if(parts.length) countLabel+=' · '+parts.join(' · ');
      var html='<div class="explore-search-head"><span>'+esc(countLabel)+'</span><button type="button" class="btn btn-ghost btn-sm" onclick="clearExploreSearch()">Clear</button></div>';
      if(accounts.length&&!isTag){
        html+='<div style="font-size:12px;color:var(--muted);margin:4px 0 8px;font-weight:700">Accounts</div>';
        html+=accounts.map(function(a){
          var av=avatarHtml(a.name);
          var bio='';
          try{
            var rawBio=a.row&&a.row.bio?String(a.row.bio):'';
            var cleanBio=typeof parseProfileExtra==='function'?(parseProfileExtra(rawBio).text||''):rawBio.replace(/<!--[\s\S]*?-->/g,'').trim();
            if(cleanBio) bio=esc(cleanBio.slice(0,60));
          }catch(e){}
          // data-user + getAttribute avoids broken onclick when names contain quotes.
          return '<div class="post explore-search-hit" role="button" tabindex="0" style="cursor:pointer;padding:10px;margin-bottom:8px" data-user="'+String(a.name).replace(/"/g,'&quot;')+'" onclick="event.preventDefault();event.stopPropagation();openUser(this.getAttribute(\'data-user\'))"><div style="display:flex;gap:10px;align-items:center"><div class="av" style="width:44px;height:44px;border-radius:50%;overflow:hidden;flex-shrink:0;background:var(--elev);display:flex;align-items:center;justify-content:center;font-weight:700">'+av+'</div><div style="min-width:0"><div style="font-weight:700;color:var(--orange)">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(a.name):a.name)+'</div>'+(bio?'<div style="font-size:12px;color:var(--muted)">'+bio+'</div>':'')+'</div></div></div>';
        }).join('');
      }
      if(list.length){
        html+='<div style="font-size:12px;color:var(--muted);margin:12px 0 8px;font-weight:700">Posts'+(isTag?' · #'+esc(term):'')+'</div>';
        html+=list.map(function(p){
          try{if(typeof hydratePinnedPost==='function') p=hydratePinnedPost(p)}catch(e){}
          var pinUntil=0;
          try{pinUntil=typeof getPinUntil==='function'?getPinUntil(p):(Number(p.featuredUntil)||0)}catch(e){}
          var expMs=Number(p.expires)||0;
          var timerExp=(expMs>Date.now())?expMs:(pinUntil>Date.now()?pinUntil:0);
          var timerTxt=timerExp?fmt(timerExp-Date.now()):'—';
          var pinHtml=pinUntil>Date.now()?'<span style="color:var(--orange);font-weight:800">Pinned · '+fmt(pinUntil-Date.now())+'</span>':'';
          // jsId quotes UUID/CF ids — bare openDetail(+p.id) throws for hyphenated ids and freezes navigation.
          return '<div class="post explore-search-hit" role="button" tabindex="0" style="cursor:pointer;padding:10px" data-pid="'+String(p.id).replace(/"/g,'&quot;')+'" onclick="event.preventDefault();event.stopPropagation();window.__suppressDetailOpen=0;openDetail('+jsId(p.id)+')"><div style="display:flex;gap:10px;align-items:flex-start">'+postThumb(p)+'<div style="flex:1;min-width:0"><div class="post-title">'+esc(p.title)+(genderLabel(postGender(p))?' <span class="post-gender">'+genderLabel(postGender(p))+'</span>':'')+'</div><div class="post-desc">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user):p.user)+' · '+(p.tags||[]).map(function(tg){return '#'+tg}).join(' ')+'</div><div class="post-stats" style="padding:8px 0 0;border:0"><span>👀 '+displayViews(p.views)+'</span><span>❤️ '+(p.likes||0)+'</span><span>⏱ '+timerTxt+'</span>'+(pinHtml?' · '+pinHtml:'')+'</div></div></div></div>';
        }).join('');
      }
      box.innerHTML=html;
      scrollToExploreResults();
    }
    
    function loadFollowingLocal(){
      try{
        var raw=JSON.parse(localStorage.getItem('rs_following')||'[]')||[];
        if(Array.isArray(raw)) return raw.map(function(u){return String(u||'')}).filter(Boolean);
        return Object.keys(raw||{});
      }catch(e){return []}
    }
    function saveFollowingLocal(list){
      try{
        var seen={};
        var out=[];
        (list||[]).forEach(function(u){
          var s=String(u||'').replace(/^@/,'');
          if(!s)return;
          var k=s.toLowerCase();
          if(seen[k])return;
          seen[k]=1;out.push(s);
        });
        localStorage.setItem('rs_following',JSON.stringify(out.slice(0,500)));
      }catch(e){}
    }
    function setFollowingLocal(user, on){
      var list=loadFollowingLocal();
      var k=String(user||'').toLowerCase();
      list=list.filter(function(u){return String(u).toLowerCase()!==k});
      if(on) list.unshift(String(user).replace(/^@/,''));
      saveFollowingLocal(list);
    }
    async function syncFollowingFromServer(){
      if(!isRegistered()||!sb||!currentUser||!currentUser.name)return loadFollowingLocal();
      try{
        var r=await sb.from('follows').select('following').eq('follower',currentUser.name);
        var list=((r&&r.data)||[]).map(function(x){return x&&x.following}).filter(Boolean);
        saveFollowingLocal(list);
        return list;
      }catch(e){return loadFollowingLocal()}
    }
    async function toggleFollow(){
      if(!isRegistered()){toast('Login to follow');return}
      if(!viewingUser||viewingUser===currentUser.name)return;
      if(!sb)return;
      try{
        var r=await sb.from('follows').select('*').eq('follower',currentUser.name).eq('following',viewingUser).maybeSingle();
        if(r.data){
          await sb.from('follows').delete().eq('follower',currentUser.name).eq('following',viewingUser);
          setFollowingLocal(viewingUser,false);
          document.getElementById('btn-follow').textContent='Follow';
          toast('Unfollowed');
        }else{
          await sb.from('follows').insert({follower:currentUser.name,following:viewingUser});
          setFollowingLocal(viewingUser,true);
          document.getElementById('btn-follow').textContent='Following';
          toast('Following');
          try{await pushNotif(viewingUser,currentUser.name,'follow',null,'👤 @'+currentUser.name+' started following you')}catch(e){}
        }
      }catch(e){toast('Error')}
    }
    function chatPromiseTimeout(promise, ms, fallback){
      ms=Number(ms)||5000;
      var settled=false;
      return new Promise(function(resolve){
        var t=setTimeout(function(){
          if(settled)return;
          settled=true;
          resolve(fallback);
        }, ms);
        Promise.resolve(promise).then(function(v){
          if(settled)return;
          settled=true;
          clearTimeout(t);
          resolve(v);
        }).catch(function(){
          if(settled)return;
          settled=true;
          clearTimeout(t);
          resolve(fallback);
        });
      });
    }
    function sameChatUser(a,b){
      return String(a||'').replace(/^@/,'').toLowerCase()===String(b||'').replace(/^@/,'').toLowerCase();
    }
    // Durable in-memory DM cache — survives open/close while the SPA stays mounted.
    if(!window.__dmThreadCache) window.__dmThreadCache={};
    function dmNormalizeRow(m, fallbackTo){
      if(!m)return null;
      var body=String(m.body||m.text||'').trim();
      if(!body)return null;
      return {
        id:m.id!=null?m.id:null,
        client_id:m.client_id||m.clientId||null,
        from_user:m.from_user||m.username||'',
        to_user:m.to_user||fallbackTo||'',
        body:body,
        image_url:m.image_url||null,
        created_at:m.created_at||new Date().toISOString(),
        pending:!!m.pending,
        failed:!!m.failed
      };
    }
    function mergeChatRows(rows){
      var byId={}, byClient={}, bySoft={}, out=[];
      (rows||[]).forEach(function(raw){
        var m=dmNormalizeRow(raw);
        if(!m)return;
        if(m.id!=null && m.id!==''){
          var idKey=String(m.id);
          if(byId[idKey]){
            // Prefer non-pending / non-failed when consolidating.
            var prev=byId[idKey];
            if((prev.pending||prev.failed) && !(m.pending||m.failed)){
              var idx=out.indexOf(prev);
              if(idx>=0) out[idx]=m;
              byId[idKey]=m;
            }
            return;
          }
          byId[idKey]=m;
          out.push(m);
          return;
        }
        if(m.client_id){
          var ck=String(m.client_id);
          if(byClient[ck]){
            var prevC=byClient[ck];
            if((prevC.pending||prevC.failed) && !(m.pending||m.failed)){
              var i2=out.indexOf(prevC);
              if(i2>=0) out[i2]=m;
              byClient[ck]=m;
            }
            return;
          }
          byClient[ck]=m;
        }
        var soft=String(m.from_user||'').toLowerCase()+'|'+m.body+'|'+String(m.created_at||'');
        if(bySoft[soft])return;
        // Collapse SB↔CF mirror twins within 2s, but keep legitimate repeats minutes apart.
        var ts=new Date(m.created_at||0).getTime()||0;
        var soft2=String(m.from_user||'').toLowerCase()+'|'+m.body+'|'+Math.floor(ts/2000);
        if(bySoft[soft2] && !m.pending && !m.failed && !m.client_id)return;
        bySoft[soft]=1;bySoft[soft2]=1;
        out.push(m);
      });
      out.sort(function(a,b){return new Date(a.created_at||0)-new Date(b.created_at||0)});
      return out;
    }
    function getDmMemCache(threadKey){
      try{
        var hit=window.__dmThreadCache&&window.__dmThreadCache[threadKey];
        return hit&&Array.isArray(hit.messages)?hit.messages.slice():[];
      }catch(e){return []}
    }
    function setDmMemCache(threadKey, rows){
      try{
        if(!window.__dmThreadCache) window.__dmThreadCache={};
        window.__dmThreadCache[threadKey]={messages:mergeChatRows(rows||[]), updatedAt:Date.now()};
      }catch(e){}
    }
    function upsertDmMemCache(threadKey, list){
      var cur=getDmMemCache(threadKey);
      setDmMemCache(threadKey, cur.concat(list||[]));
      return getDmMemCache(threadKey);
    }
    function persistDmLocal(threadKey, rows){
      try{
        var slim=(rows||[]).slice(-200).map(function(m){
          return {
            id:m.id||null,
            client_id:m.client_id||null,
            username:m.from_user||m.username||'',
            to_user:m.to_user||'',
            text:m.body||m.text||'',
            created_at:m.created_at,
            pending:!!m.pending,
            failed:!!m.failed
          };
        });
        localStorage.setItem('rs_cmt_'+threadKey, JSON.stringify(slim));
      }catch(e){}
    }
    function readDmLocal(threadKey, who){
      try{
        var loc=JSON.parse(localStorage.getItem('rs_cmt_'+threadKey)||'[]')||[];
        return (loc||[]).map(function(m){
          return dmNormalizeRow({
            id:m.id,
            client_id:m.client_id,
            from_user:m.username||m.from_user,
            to_user:m.to_user||who,
            body:m.text||m.body||'',
            created_at:m.created_at,
            pending:m.pending,
            failed:m.failed
          }, who);
        }).filter(Boolean);
      }catch(e){return []}
    }
    function bubbleHtmlForMsg(m, meName){
      var from=m.from_user||m.username||'';
      var body=m.body||m.text||'';
      var mine=sameChatUser(from, meName);
      var status='';
      if(m.failed){
        status='<div class="wa-time-in" style="color:#f87171">Not sent · <button type="button" data-dm-retry="'
          +esc(String(m.client_id||''))+'" style="all:unset;color:#f87171;text-decoration:underline;cursor:pointer">Retry</button></div>';
      }else if(m.pending){
        status='<div class="wa-time-in" style="opacity:.7">Sending…</div>';
      }else{
        status='<div class="wa-time-in">'+ago(new Date(m.created_at||Date.now()).getTime())+'</div>';
      }
      return '<div style="display:flex;justify-content:'+(mine?'flex-end':'flex-start')+';margin:0 6px 8px" data-dm-id="'
        +esc(String(m.id||m.client_id||''))+'">'
        +'<div class="wa-bubble '+(mine?'wa-me':'wa-them')+(m.failed?' wa-failed':'')+'" style="'+(m.pending?'opacity:.85':'')+(m.failed?'outline:1px solid #f87171':'')+'">'
        +linkifyChat(body)+status+'</div></div>';
    }
    function paintChatMsgs(box, rows, who, opts){
      if(!box)return;
      opts=opts||{};
      if(who && box.getAttribute('data-who') && box.getAttribute('data-who')!==String(who))return;
      rows=mergeChatRows(rows);
      var hadBubbles=!!box.querySelector('.wa-bubble');
      // Never wipe a painted thread with an empty result unless explicitly allowed.
      if(!rows.length){
        if(hadBubbles && !opts.allowEmpty) return;
        box.innerHTML='<div class="empty">Say hi<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadChat({force:true})">Refresh</button></div>';
        try{window.__lastChatCount=0}catch(e){}
        return;
      }
      var meName=currentUser&&currentUser.name;
      var nearBottom=true;
      try{nearBottom=(box.scrollHeight-box.scrollTop-box.clientHeight)<80}catch(e){}
      box.innerHTML=rows.map(function(m){return bubbleHtmlForMsg(m, meName)}).join('');
      if(opts.forceScroll || nearBottom) box.scrollTop=box.scrollHeight;
      try{window.__lastChatCount=rows.length}catch(e){}
      try{
        box.querySelectorAll('[data-dm-retry]').forEach(function(btn){
          btn.onclick=function(e){
            e.preventDefault();
            e.stopPropagation();
            var cid=btn.getAttribute('data-dm-retry');
            if(cid) retryFailedDm(cid);
          };
        });
      }catch(e){}
    }
    function chatLoadingHtml(){
      return '<div class="empty" data-chat-loading="1">Loading…</div>';
    }
    function chatFailHtml(){
      return '<div class="empty">Could not load chat.<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadChat({force:true})">Try again</button></div>';
    }
    function clearChatWatchdog(){
      try{clearTimeout(window.__chatWatchdog)}catch(e){}
      window.__chatWatchdog=null;
    }
    function armChatWatchdog(box, who, tok){
      clearChatWatchdog();
      // Match the longer first-open bidirectional sync budget (API 12s + SB legs).
      window.__chatWatchdog=setTimeout(function(){
        try{
          if(tok!==window.__chatLoadTok)return;
          if(!box || box.getAttribute('data-who')!==String(who))return;
          if(box.querySelector('.wa-bubble'))return;
          if(box.querySelector('[data-chat-loading]')) box.innerHTML=chatFailHtml();
        }catch(e){}
      }, 14000);
    }
    async function openChat(user){
      user=user||viewingUser;
      if(!isRegistered()){toast('Login to message');return}
      if(!user){toast('No user selected');return}
      if(sameChatUser(user, currentUser.name)){toast('Cannot message yourself');return}
      if(String(user).indexOf('Anon_')===0){toast('Only registered users');return}
      chatWith=String(user).replace(/^@/,'');msgPhoto=null;
      markMessagesRead(chatWith);
      var pn=document.getElementById('msg-photo-name');if(pn)pn.textContent='';
      var box=document.getElementById('chat-msgs');
      var threadKey=dmThreadId(currentUser&&currentUser.name, chatWith);
      var cached=mergeChatRows(getDmMemCache(threadKey).concat(readDmLocal(threadKey, chatWith)));
      if(box){
        box.setAttribute('data-who',chatWith);
        // Instant paint from cache — never blank the thread while refetching.
        if(cached.length){
          setDmMemCache(threadKey, cached);
          paintChatMsgs(box, cached, chatWith, {forceScroll:true});
        }else if(!box.querySelector('.wa-bubble')){
          box.innerHTML=chatLoadingHtml();
        }
      }
      var cw=document.getElementById('chat-with');
      cw.innerHTML='';
      var a=document.createElement('span');
      a.textContent='@'+chatWith;
      a.style.color='var(--orange)';
      a.style.cursor='pointer';
      a.className='post-user clickable';
      a.onclick=function(e){e.stopPropagation();openUser(chatWith)};
      cw.appendChild(a);
      showPanel('messages');
      document.getElementById('msg-need-login').style.display='none';
      document.getElementById('msg-ui').style.display='block';
      document.getElementById('conv-list').style.display='none';
      document.getElementById('chat-view').style.display='block';
      var gb=document.getElementById('global-chat-box');if(gb)gb.style.display='none';
      var ob=document.getElementById('btn-open-ruined');if(ob)ob.style.display='none';
      try{subscribeDmRealtime(chatWith)}catch(e){}
      // Background history sync — do not clear painted bubbles.
      await loadChat({force:false, background:true});
    }
    window.openChat=openChat;
    // Test/diagnostic hook: force a registered session identity without touching coins/profiles UI flows.
    window.__rsSetTestUser=function(name){
      name=String(name||'').replace(/^@/,'').replace(/[^a-zA-Z0-9_]/g,'').slice(0,24);
      if(!name)return false;
      currentUser={name:name,role:'user',email:name+'@test.local',account_type:'registered',anonymous_user_id:null};
      try{
        localStorage.setItem('rs_uid',name);
        localStorage.setItem('rs_role','user');
        localStorage.setItem('rs_email',name+'@test.local');
      }catch(e){}
      try{syncAuthShell()}catch(e){}
      return true;
    };
    async function loadConversations(){
      var box=document.getElementById('conv-list');
      if(!box)return;
      if(!isRegistered()){
        document.getElementById('msg-need-login').style.display='block';
        document.getElementById('msg-ui').style.display='none';
        return;
      }
      document.getElementById('msg-need-login').style.display='none';
      document.getElementById('msg-ui').style.display='block';
      if(chatWith){
        document.getElementById('chat-view').style.display='block';
        document.getElementById('conv-list').style.display='none';
        return;
      }
      document.getElementById('chat-view').style.display='none';
      document.getElementById('conv-list').style.display='block';
      var ob=document.getElementById('btn-open-ruined');if(ob)ob.style.display='block';
      try{
        if(!box.innerHTML || box.querySelector('.empty')) box.innerHTML='<div class="empty">Loading…</div>';
        var me=currentUser.name;
        var map={};
        // 1) Same-origin /api/dm inbox (case-insensitive, bounded).
        try{
          var ir=await fetchWithTimeout('/api/dm?me='+encodeURIComponent(me),{cache:'no-store'},6500);
          var ij=await ir.json().catch(function(){return{}});
          ((ij&&ij.conversations)||[]).forEach(function(c){
            if(!c||!c.user||!c.last)return;
            var row=c.last;
            if(!row.from_user){
              row={from_user:me,to_user:c.user,body:row.body,created_at:row.created_at};
            }
            map[String(c.user).toLowerCase()]=Object.assign({__other:c.user}, row);
          });
        }catch(e){}
        // 2) Direct Supabase fallback with ilike (case-insensitive).
        if(!Object.keys(map).length && sb){
          var r1=await chatPromiseTimeout(sb.from('messages').select('*').ilike('from_user',me).order('created_at',{ascending:false}).limit(200),7000,{data:[],error:{message:'timeout'}});
          var r2=await chatPromiseTimeout(sb.from('messages').select('*').ilike('to_user',me).order('created_at',{ascending:false}).limit(200),7000,{data:[],error:{message:'timeout'}});
          var rows=(r1&&r1.data||[]).concat(r2&&r2.data||[]);
          rows.sort(function(a,b){return new Date(b.created_at)-new Date(a.created_at)});
          rows.forEach(function(m){
            var other=sameChatUser(m.from_user,me)?m.to_user:m.from_user;
            var key=String(other||'').toLowerCase();
            if(key && !map[key]) map[key]=Object.assign({__other:other}, m);
          });
        }
        var keys=Object.keys(map);
        if(!keys.length){box.innerHTML='<div class="empty">No chats yet</div>';return}
        var readMap=getMsgReadMap();
        box.innerHTML=keys.map(function(k){
          var m=map[k];
          var u=m.__other||(sameChatUser(m.from_user,me)?m.to_user:m.from_user);
          var preview=m.body?m.body:'';
          var ts=new Date(m.created_at).getTime();
          var unread=!sameChatUser(m.from_user,me) && ts>(readMap[String(u)]||readMap.__all||0);
          return '<div class="wa-row" data-user="'+esc(String(u))+'" onclick="window.openChat&&window.openChat(this.getAttribute(\'data-user\'))">'
            +'<div class="av">'+avatarHtml(u)+'</div>'
            +'<div style="min-width:0;flex:1"><div class="wa-name">@'+esc(u)+'</div><div class="wa-prev">'+esc(preview)+'</div></div>'
            +'<div class="wa-meta"><div class="wa-time">'+ago(ts)+'</div>'+(unread?'<div class="wa-dot"></div>':'')+'</div></div>';
        }).join('');
        try{prefetchAvatars(keys.map(function(k){var m=map[k];return {user:m.__other||m.from_user}})).then(function(){paintAvatarsInDom()})}catch(e){}
      }catch(e){console.error(e);box.innerHTML='<div class="empty">Error loading messages<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadConversations()">Retry</button></div>'}
    }
    function dmThreadId(a,b){
      return '__dm_'+[String(a||'').replace(/^@/,''),String(b||'').replace(/^@/,'')].map(function(x){return x.toLowerCase()}).sort().join('__');
    }
    function stopDmRealtime(){
      try{
        if(window.__dmChannel && sb){
          sb.removeChannel(window.__dmChannel);
        }
      }catch(e){}
      window.__dmChannel=null;
      window.__dmChannelWho=null;
    }
    function ingestDmRow(who, row, opts){
      opts=opts||{};
      if(!row||!who||!currentUser||!currentUser.name)return;
      var me=currentUser.name;
      var norm=dmNormalizeRow(row, who);
      if(!norm)return;
      var a=norm.from_user,b=norm.to_user;
      var involves=(sameChatUser(a,me)&&sameChatUser(b,who))||(sameChatUser(a,who)&&sameChatUser(b,me));
      if(!involves)return;
      var threadKey=dmThreadId(me,who);
      var merged=upsertDmMemCache(threadKey, [norm]);
      persistDmLocal(threadKey, merged);
      var box=document.getElementById('chat-msgs');
      if(box && chatWith && sameChatUser(chatWith,who) && box.getAttribute('data-who')===String(who)){
        paintChatMsgs(box, merged, who, {forceScroll:!!opts.forceScroll});
        clearChatWatchdog();
      }
    }
    function subscribeDmRealtime(who){
      who=String(who||'');
      if(!sb || !who || !currentUser || !currentUser.name) return;
      if(window.__dmChannelWho===who && window.__dmChannel) return;
      stopDmRealtime();
      window.__dmChannelWho=who;
      try{
        var me=currentUser.name;
        var ch=sb.channel('dm-live-'+dmThreadId(me,who));
        var bump=function(row){
          try{
            if(!row||!chatWith||!sameChatUser(chatWith,who))return;
            ingestDmRow(who, row, {forceScroll:true});
          }catch(e){}
        };
        ch.on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},function(payload){
          bump(payload&&payload.new);
        });
        ch.subscribe(function(status){
          // On reconnect, soft-sync any messages missed while offline.
          if(String(status||'')==='SUBSCRIBED'){
            try{loadChat({force:false, background:true})}catch(e){}
          }
        });
        window.__dmChannel=ch;
      }catch(e){window.__dmChannel=null}
    }
    async function loadChat(opts){
      opts=opts||{};
      var box=document.getElementById('chat-msgs');
      if(!chatWith||!box)return;
      var who=String(chatWith);
      // Soft / background refreshes reuse the open token so they never cancel the first paint.
      var tok;
      if(opts.force && !opts.background){
        tok=++window.__chatLoadTok;
        window.__chatLoadWho=who;
      }else if(window.__chatLoadWho===who && window.__chatLoadTok){
        tok=window.__chatLoadTok;
      }else{
        tok=++window.__chatLoadTok;
        window.__chatLoadWho=who;
      }
      var stillMine=function(){return tok===window.__chatLoadTok && String(chatWith)===who && box.getAttribute('data-who')===who};
      box.setAttribute('data-who',who);
      var threadKey=dmThreadId(currentUser&&currentUser.name,who);
      var me=currentUser&&currentUser.name;
      var rows=mergeChatRows(getDmMemCache(threadKey).concat(readDmLocal(threadKey, who)));
      var showingMsgs=!!box.querySelector('.wa-bubble');
      // Instant local cache so the thread never sits on Loading forever.
      if(rows.length){
        setDmMemCache(threadKey, rows);
        paintChatMsgs(box, rows, who, {forceScroll:!showingMsgs});
        clearChatWatchdog();
      }else if(opts.force && !showingMsgs){
        box.innerHTML=chatLoadingHtml();
        armChatWatchdog(box, who, tok);
      }else if(!showingMsgs){
        armChatWatchdog(box, who, tok);
      }
      var remoteHit=false;
      var remoteBothLegs=false;
      var remotePartial=false;
      function assimilate(list){
        (list||[]).forEach(function(m){
          var n=dmNormalizeRow(m, who);
          if(n) rows.push(n);
        });
      }
      function threadLooksOneSided(list){
        // Own-only paint from optimistic local cache is the classic first-open bug.
        var mine=0, theirs=0;
        (list||[]).forEach(function(m){
          if(!m)return;
          if(sameChatUser(m.from_user||m.username, me)) mine++;
          else theirs++;
        });
        return mine>0 && theirs===0;
      }
      function paintNow(allowEmpty){
        if(!stillMine())return;
        // Always re-merge mem cache so a late/partial sync cannot shrink a fuller paint
        // from a concurrent loadChat / realtime ingest.
        rows=mergeChatRows(rows.concat(getDmMemCache(threadKey)));
        var painted=Number(window.__lastChatCount)||0;
        if(rows.length < painted && !allowEmpty){
          // Incomplete response — keep the fuller cached set visible.
          rows=mergeChatRows(getDmMemCache(threadKey).concat(rows));
          if(rows.length < painted) return;
        }
        setDmMemCache(threadKey, rows);
        if(rows.length){
          persistDmLocal(threadKey, rows);
          paintChatMsgs(box, rows, who);
          clearChatWatchdog();
        }else if(allowEmpty){
          paintChatMsgs(box, rows, who, {allowEmpty:true});
        }
      }
      // Prefer same-origin /api/dm (case-insensitive both directions).
      try{
        if(me){
          var apiP=fetchWithTimeout('/api/dm?me='+encodeURIComponent(me)+'&with='+encodeURIComponent(who),{cache:'no-store'},12000)
            .then(function(r){return r.json().catch(function(){return{}})})
            .catch(function(){return{}});
          var apiJ=await chatPromiseTimeout(apiP, 12000, {});
          if(!stillMine())return;
          if(apiJ && Array.isArray(apiJ.messages)){
            if(apiJ.messages.length){
              assimilate(apiJ.messages);
              remoteHit=true;
              if(apiJ.legs && apiJ.legs.both) remoteBothLegs=true;
              else if(apiJ.legs && (apiJ.legs.out===false || apiJ.legs.in===false)) remotePartial=true;
              paintNow(false);
            }else if(apiJ.ok && apiJ.legs && apiJ.legs.both){
              remoteHit=true; // authoritative empty only when both SB legs succeeded
              remoteBothLegs=true;
            }else if(apiJ.ok){
              remotePartial=true;
            }
          }
        }
      }catch(e){}
      // Direct Supabase — independent timeouts per direction so one slow leg cannot
      // zero out the other (Promise.all + shared timeout previously did that).
      try{
        if(sb && me){
          var outP=chatPromiseTimeout(
            sb.from('messages').select('id,from_user,to_user,body,image_url,created_at,read').ilike('from_user',me).ilike('to_user',who).order('created_at',{ascending:true}).limit(500),
            10000,
            {data:[],error:{message:'timeout'}}
          );
          var inP=chatPromiseTimeout(
            sb.from('messages').select('id,from_user,to_user,body,image_url,created_at,read').ilike('from_user',who).ilike('to_user',me).order('created_at',{ascending:true}).limit(500),
            10000,
            {data:[],error:{message:'timeout'}}
          );
          var pair=await Promise.all([outP, inP]);
          if(!stillMine())return;
          var d0=(pair&&pair[0]&&pair[0].data)||[];
          var d1=(pair&&pair[1]&&pair[1].data)||[];
          var e0=pair&&pair[0]&&pair[0].error;
          var e1=pair&&pair[1]&&pair[1].error;
          var legOutOk=!e0;
          var legInOk=!e1;
          if(d0.length||d1.length){
            assimilate(d0);assimilate(d1);
            remoteHit=true;
            paintNow(false);
          }
          if(legOutOk && legInOk){
            remoteBothLegs=true;
            if(!d0.length && !d1.length) remoteHit=true;
          }else{
            remotePartial=true;
          }
        }
      }catch(e){}
      if(!stillMine())return;
      // CF mirror as supplemental fill — not only when completely empty. Local own
      // messages previously blocked CF and left peer history missing on first open.
      var needCf=!remoteHit || remotePartial || !remoteBothLegs || threadLooksOneSided(rows);
      if(needCf){
        try{
          var cr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(threadKey)+'/comments',{cache:'no-store'},4000);
          var cj=await cr.json().catch(function(){return{}});
          var extra=(cj&&(cj.comments||cj.data||cj))||[];
          if(Array.isArray(extra) && extra.length){
            assimilate(extra.map(function(m){
              var from=m.username||m.from_user||'';
              return {from_user:from,to_user:sameChatUser(from,me)?who:me,body:m.text||m.body||'',created_at:m.created_at};
            }));
            paintNow(false);
          }
        }catch(e){}
      }
      if(!stillMine())return;
      // Keep pending/failed optimistic rows that have not landed remotely yet.
      try{
        var pendingKeep=readDmLocal(threadKey, who).filter(function(m){return m && (m.pending||m.failed)});
        assimilate(pendingKeep);
      }catch(e){}
      try{
        // Authoritative empty only after a complete bidirectional remote check.
        paintNow(!!remoteHit && remoteBothLegs && !box.querySelector('.wa-bubble'));
        clearChatWatchdog();
        if(stillMine() && !box.querySelector('.wa-bubble') && !rows.length && opts.force){
          // Only show fail if we never got an authoritative empty/remote response.
          if(!remoteHit) box.innerHTML=chatFailHtml();
        }
      }catch(e){
        console.error(e);
        if(stillMine() && !box.querySelector('.wa-bubble') && !rows.length) box.innerHTML=chatFailHtml();
        clearChatWatchdog();
      }
    }
    window.loadChat=loadChat;
    function showMsgToast(from, text){
      var el=document.getElementById('msg-toast');
      if(!el)return;
      el.innerHTML='<b>@'+esc(from)+'</b><div style="font-size:13px;color:#ddd">'+esc(String(text||'').slice(0,80))+'</div>';
      el.style.display='block';
      el.onclick=function(){el.style.display='none';try{openChat(from)}catch(e){}};
      clearTimeout(window.__msgToastT);
      window.__msgToastT=setTimeout(function(){el.style.display='none'},5000);
    }
    async function pollMessagesLive(){
      if(!isRegistered()||!currentUser||!currentUser.name)return;
      try{await updateMsgBadge()}catch(e){}
      var pan=document.getElementById('panel-messages');
      var open=pan&&pan.classList.contains('active');
      if(open && chatWith){
        // Soft refresh — keep visible bubbles while fetching; never reset to Loading.
        try{await loadChat({force:false, background:true});markMessagesRead(chatWith)}catch(e){}
        return;
      }
      if(open && !chatWith){
        try{await loadConversations()}catch(e){}
      }
      if(!sb)return;
      try{
        var r=await chatPromiseTimeout(
          sb.from('messages').select('from_user,body,created_at').ilike('to_user',currentUser.name).order('created_at',{ascending:false}).limit(1),
          5000,
          {data:[]}
        );
        var last=(r.data&&r.data[0])||null;
        if(!last)return;
        var ts=new Date(last.created_at).getTime();
        var prev=Number(window.__lastInboxTs||0)||0;
        if(!prev){window.__lastInboxTs=ts;return;}
        if(ts>prev && !sameChatUser(last.from_user,currentUser.name) && !(open && sameChatUser(chatWith,last.from_user))){
          showMsgToast(last.from_user, last.body||'New message');
        }
        window.__lastInboxTs=Math.max(prev,ts);
      }catch(e){}
    }
    var GLOBAL_CHAT_ID='__rs_global';
    function chatBlocked(text){
      var raw=String(text||'');
      var s=(' '+raw.toLowerCase().replace(/[0-9@._\-\/\\]+/g,' ')+' ');
      var hits=[' cp ',' c p ','child porn','childporn','kiddie','pedo','paedo','pedophile','lolicon','shotacon',' loli ',' shota ','underage','under age','preteen','pre teen','minor porn','child sex','kids porn','jailbait','maptard','nbp'];
      for(var i=0;i<hits.length;i++){if(s.indexOf(hits[i])>=0)return true;}
      if(/\bcp\b/i.test(raw))return true;
      if(/\b(8|9|10|11|12|13|14|15|16|17)\s*(yo|yr|year)\b/i.test(raw))return true;
      if(/\bi\s*['’]?m\s*(a\s+)?dom\b/i.test(raw))return true;
      if(/\bi am (a )?dom\b/i.test(raw))return true;
      if(/\bimdom\b/i.test(raw))return true;
      return false;
    }
    function linkifyChat(text){
      var raw=String(text||'');
      return esc(raw).replace(/(https?:\/\/[^\s<]+)/g,function(u){
        var clean=u.replace(/[.,;!?)]+$/,'');
        var tail=u.slice(clean.length);
        return '<a href="'+clean+'" target="_blank" rel="noopener" style="color:#7ec8ff;text-decoration:underline;word-break:break-all">'+clean+'</a>'+tail;
      });
    }
    function paintGlobalChat(rows){
      var box=document.getElementById('global-chat-msgs');
      if(!box)return;
      rows=rows||[];
      if(!rows.length){box.innerHTML='<div class="empty">Lobby is empty. Say hi.</div>';return;}
      box.innerHTML=rows.map(function(m){
        var who=m.username||m.user||'user';
        var mine=currentUser&&String(currentUser.name)===String(who);
        return '<div style="margin:0 0 10px;display:flex;gap:8px;align-items:flex-start">'
          +'<div class="av" style="width:28px;height:28px;font-size:11px;flex:0 0 28px">'+avatarHtml(who)+'</div>'
          +'<div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:800;color:'+(mine?'#ff6a00':'#fff')+'">@'+esc(who)+' <span style="color:#666;font-weight:600">'+esc(ago(new Date(m.created_at||Date.now()).getTime()))+'</span></div>'
          +'<div style="font-size:14px;line-height:1.4;word-break:break-word">'+linkifyChat(m.text||m.body||'')+'</div></div></div>';
      }).join('');
      box.scrollTop=box.scrollHeight;
      try{prefetchAvatars(rows.map(function(m){return {user:m.username||m.user}})).then(function(){paintAvatarsInDom()})}catch(e){}
    }
    async function loadGlobalChat(){
      var rows=[];
      try{
        var r=await fetch(CF_API+'/posts/'+encodeURIComponent(GLOBAL_CHAT_ID)+'/comments',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        rows=(j&&(j.comments||j.data||j))||[];
        if(!Array.isArray(rows))rows=[];
      }catch(e){}
      if(!rows.length){
        try{rows=JSON.parse(localStorage.getItem('rs_cmt_'+GLOBAL_CHAT_ID)||'[]')||[]}catch(e){rows=[]}
      }
      rows=rows.filter(function(m){return !chatBlocked(m.text||m.body||'')});
      rows.sort(function(a,b){return new Date(a.created_at||0)-new Date(b.created_at||0)});
      paintGlobalChat(rows.slice(-80));
    }
    async function sendGlobalChat(){
      if(!isRegistered()){toast('Register to chat');showPanel('profile');return;}
      var input=document.getElementById('global-chat-in');
      var text=(input&&input.value||'').trim();
      if(!text)return;
      if(text.length>240){toast('Max 240 characters');return;}
      if(chatBlocked(text)){toast('That message is not allowed');return;}
      var who=currentUser.name;
      var saved=false;
      try{
        var cr=await fetch(CF_API+'/posts/'+encodeURIComponent(GLOBAL_CHAT_ID)+'/comments',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:who,text:text})
        });
        var cj=await cr.json().catch(function(){return{}});
        if(cj&&cj.ok)saved=true;
      }catch(e){}
      try{
        var key='rs_cmt_'+GLOBAL_CHAT_ID;
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:who,text:text,created_at:new Date().toISOString()});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
      }catch(e){}
      if(input)input.value='';
      await loadGlobalChat();
      if(!saved)toast('Saved on this phone. Server may still catch up.');
    }
    window.sendGlobalChat=sendGlobalChat;
    window.loadGlobalChat=loadGlobalChat;
    var VERIFIED_DOMS=[
      {id:'d1',name:'Master V',offer:'Verbal. Tasks. Tribute.',online:true},
      {id:'d2',name:'Sir R',offer:'Print orders. Public ruin.',online:true},
      {id:'d3',name:'Dom K',offer:'Chat sessions. Exposure tasks.',online:true},
      {id:'d4',name:'Handler N',offer:'Long sessions. Ownership talk.',online:false}
    ];
    var activeDomId='';
    var staffDomId='';
    var staffTicket='';
    function maskSubId(name){
      var s=String(name||'anon');
      var h=0;
      for(var i=0;i<s.length;i++) h=((h<<5)-h)+s.charCodeAt(i)|0;
      return 'Sub #'+String(1000+Math.abs(h%9000));
    }
    function domBlocked(text){
      if(typeof chatBlocked==='function' && chatBlocked(text)) return true;
      var s=' '+String(text||'').toLowerCase()+' ';
      return /telegram|whatsapp|instagram|snapchat|kik |discord|\.me\/|t\.me\/|wa\.me|add me|my number|llámame|escribi?me al/.test(s);
    }
    function openVerifiedDoms(){
      staffDomId='';
      staffTicket='';
      activeDomId='';
      showPanel('doms');
      var chat=document.getElementById('dom-chat-view');
      var staff=document.getElementById('dom-staff-view');
      if(chat)chat.style.display='none';
      if(staff)staff.style.display='none';
      paintDomGrid();
    }
    window.openVerifiedDoms=openVerifiedDoms;
    function paintDomGrid(){
      var box=document.getElementById('dom-grid');
      if(!box)return;
      box.style.display='grid';
      box.innerHTML=VERIFIED_DOMS.map(function(d){
        var letter=esc((d.name||'D').replace(/^Master |^Sir |^Dom |^Handler |^Boss /,'').charAt(0)||'D');
        return '<article style="background:#0c0c10;border:1px solid #222;border-radius:16px;padding:14px;margin:0 0 10px">'
          +'<div style="display:flex;gap:12px;align-items:center">'
          +'<div class="av" style="width:54px;height:54px;font-size:20px;background:linear-gradient(135deg,#ff6a00,#4c1d95)">'+letter+'</div>'
          +'<div style="flex:1;min-width:0"><div style="font-weight:900">'+esc(d.name)+' <span style="font-size:10px;color:#ff6a00">VERIFIED</span></div>'
          +'<div style="font-size:12px;color:#9a9aa3;margin-top:3px">'+esc(d.offer)+'</div>'
          +'<div style="font-size:11px;margin-top:4px;color:'+(d.online?'#22c55e':'#666')+'">'+(d.online?'● Online':'○ Offline')+'</div></div></div>'
          +'<button class="btn btn-primary btn-sm" type="button" style="width:100%;margin-top:12px" onclick="openDomChat(\''+d.id+'\')">Chat</button>'
          +'</article>';
      }).join('');
    }
    function openDomChat(id){
      activeDomId=id;
      var d=VERIFIED_DOMS.filter(function(x){return x.id===id})[0];
      var grid=document.getElementById('dom-grid');
      var view=document.getElementById('dom-chat-view');
      var staff=document.getElementById('dom-staff-view');
      if(grid)grid.style.display='none';
      if(staff)staff.style.display='none';
      if(view)view.style.display='block';
      var t=document.getElementById('dom-chat-title');
      if(t)t.textContent=d?d.name:'Chat';
      var gift=document.getElementById('btn-dom-unlock');
      if(gift)gift.style.display=staffDomId?'none':'block';
      loadDomChat();
    }
    window.openDomChat=openDomChat;
    function domThreadId(id){return '__dom_'+String(id||'')}
    function parseDomWho(who){
      who=String(who||'');
      if(who.indexOf('DOM:')===0){
        var rest=who.slice(4);
        var parts=rest.split('>');
        return {isDom:true,domId:parts[0],ticket:parts[1]||''};
      }
      return {isDom:false,domId:'',ticket:who};
    }
    async function fetchDomRows(id){
      var rows=[];
      try{
        var r=await fetch(CF_API+'/posts/'+encodeURIComponent(domThreadId(id))+'/comments',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        rows=(j&&(j.comments||j.data||j))||[];
        if(!Array.isArray(rows))rows=[];
      }catch(e){}
      if(!rows.length){
        try{rows=JSON.parse(localStorage.getItem('rs_cmt_'+domThreadId(id))||'[]')||[]}catch(e){rows=[]}
      }
      return rows.filter(function(m){return !domBlocked(m.text||m.body||'')});
    }
    function paintStaffTickets(rows){
      var box=document.getElementById('dom-staff-list');
      if(!box)return;
      var map={};
      rows.forEach(function(m){
        var w=parseDomWho(m.username);
        var t=w.ticket||(!w.isDom?String(m.username||''):'');
        if(!t||String(t).indexOf('Sub #')!==0) return;
        if(!map[t]) map[t]={ticket:t,n:0,last:m.text||'',at:m.created_at||''};
        map[t].n++;
        map[t].last=m.text||m.body||map[t].last;
        map[t].at=m.created_at||map[t].at;
      });
      var keys=Object.keys(map);
      if(!keys.length){box.innerHTML='<div class="empty">No leads yet</div>';return;}
      box.innerHTML=keys.map(function(k){
        var x=map[k];
        return '<div role="button" onclick="openStaffTicket(\''+esc(k)+'\')" style="background:#0c0c10;border:1px solid #222;border-radius:14px;padding:12px;margin:0 0 8px;cursor:pointer">'
          +'<div style="font-weight:800">'+esc(k)+'</div>'
          +'<div style="font-size:12px;color:#888;margin-top:4px">'+esc(String(x.last||'').slice(0,80))+'</div></div>';
      }).join('');
    }
    window.openStaffTicket=function(ticket){
      staffTicket=ticket;
      var list=document.getElementById('dom-staff-view');
      var chat=document.getElementById('dom-chat-view');
      var gift=document.getElementById('btn-dom-unlock');
      if(list)list.style.display='none';
      if(chat)chat.style.display='block';
      if(gift)gift.style.display='none';
      var t=document.getElementById('dom-chat-title');
      if(t)t.textContent=ticket;
      loadDomChat();
    };
    async function loadDomChat(){
      var box=document.getElementById('dom-chat-msgs');
      if(!box||!activeDomId)return;
      var rows=await fetchDomRows(activeDomId);
      if(staffDomId && !staffTicket){
        paintStaffTickets(rows);
        return;
      }
      if(staffDomId && staffTicket){
        rows=rows.filter(function(m){
          var w=parseDomWho(m.username);
          if(!w.isDom) return String(m.username)===staffTicket;
          return w.ticket===staffTicket;
        });
      }
      if(!rows.length){box.innerHTML='<div class="empty">No messages yet</div>';return;}
      box.innerHTML=rows.map(function(m){
        var w=parseDomWho(m.username);
        var label=w.isDom?(VERIFIED_DOMS.filter(function(x){return x.id===w.domId})[0]||{}).name||'Dominant':(m.username||'Sub');
        return '<div style="margin:0 0 10px"><div style="font-size:12px;font-weight:800;color:'+(w.isDom?'#ff6a00':'#aaa')+'">'+esc(label)+'</div><div style="font-size:14px;line-height:1.4">'+esc(m.text||m.body||'')+'</div></div>';
      }).join('');
      box.scrollTop=box.scrollHeight;
    }
    async function sendDomChat(){
      if(!activeDomId)return;
      if(!staffDomId && !isRegistered()){toast('Register first');showPanel('profile');return;}
      var input=document.getElementById('dom-chat-in');
      var text=(input&&input.value||'').trim();
      if(!text)return;
      if(domBlocked(text)){toast('Not allowed. Stay on this page.');return;}
      var who=staffDomId?('DOM:'+staffDomId+'>'+(staffTicket||'')):maskSubId(currentUser.name);
      try{
        await fetch(CF_API+'/posts/'+encodeURIComponent(domThreadId(activeDomId))+'/comments',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:who,text:text})
        });
      }catch(e){}
      try{
        var key='rs_cmt_'+domThreadId(activeDomId);
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:who,text:text,created_at:new Date().toISOString()});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
      }catch(e){}
      if(input)input.value='';
      loadDomChat();
    }
    window.sendDomChat=sendDomChat;
    async function unlockDomTribute(){
      try{window.open('https://throne.com/mastersan','_blank','noopener')}catch(e){}
    }
    window.unlockDomTribute=unlockDomTribute;
    function openDomStaff(){
      var pin=prompt('Pin');
      var map={d1:'dom1',d2:'dom2',d3:'dom3',d4:'dom4'};
      var hit='';
      Object.keys(map).forEach(function(id){if(String(pin||'')===map[id])hit=id});
      if(!hit){toast('Wrong pin');return;}
      staffDomId=hit;
      staffTicket='';
      activeDomId=hit;
      var grid=document.getElementById('dom-grid');
      var chat=document.getElementById('dom-chat-view');
      var staff=document.getElementById('dom-staff-view');
      var gift=document.getElementById('btn-dom-unlock');
      if(grid)grid.style.display='none';
      if(chat)chat.style.display='none';
      if(gift)gift.style.display='none';
      if(staff)staff.style.display='block';
      loadDomChat();
      toast('Leads. Not paid.');
    }
    window.openDomStaff=openDomStaff;
    function newDmClientId(){
      return 'c_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10);
    }
    function markDmClientStatus(threadKey, clientId, patch){
      var rows=getDmMemCache(threadKey).map(function(m){
        if(m && String(m.client_id||'')===String(clientId)) return Object.assign({}, m, patch||{});
        return m;
      });
      setDmMemCache(threadKey, rows);
      persistDmLocal(threadKey, rows);
      return rows;
    }
    async function persistDmSend(who, body, clientId){
      var ok=false;
      var saved=null;
      try{
        var pr=await fetchWithTimeout('/api/dm',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'send',from:currentUser.name,to:who,body:body,client_id:clientId})
        },8000);
        var pj=await pr.json().catch(function(){return{}});
        if(pj&&pj.ok){
          ok=true;
          saved=pj.message||null;
        }
      }catch(e){}
      if(!ok){
        try{
          if(sb){
            var ins=await chatPromiseTimeout(
              sb.from('messages').insert({from_user:currentUser.name,to_user:who,body:body,image_url:null}).select('id,from_user,to_user,body,created_at,image_url,read'),
              7000,
              {error:{message:'timeout'},data:null}
            );
            if(ins && !ins.error){
              ok=true;
              saved=Array.isArray(ins.data)?ins.data[0]:ins.data;
            }
          }
        }catch(e){}
      }
      return {ok:ok, message:saved};
    }
    async function retryFailedDm(clientId){
      if(!isRegistered()||!chatWith||!clientId)return;
      var who=String(chatWith);
      var threadKey=dmThreadId(currentUser.name,who);
      var rows=getDmMemCache(threadKey);
      var hit=null;
      for(var i=0;i<rows.length;i++){
        if(rows[i] && String(rows[i].client_id||'')===String(clientId)){hit=rows[i];break;}
      }
      if(!hit||!hit.body)return;
      rows=markDmClientStatus(threadKey, clientId, {pending:true, failed:false});
      var box=document.getElementById('chat-msgs');
      if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
      var res=await persistDmSend(who, hit.body, clientId);
      if(res.ok){
        var confirmed=dmNormalizeRow(Object.assign({}, res.message||hit, {
          id:(res.message&&res.message.id)!=null?res.message.id:hit.id,
          client_id:clientId,
          from_user:currentUser.name,
          to_user:who,
          body:hit.body,
          pending:false,
          failed:false,
          created_at:(res.message&&res.message.created_at)||hit.created_at
        }), who);
        rows=markDmClientStatus(threadKey, clientId, confirmed);
        upsertDmMemCache(threadKey, [confirmed]);
        rows=getDmMemCache(threadKey);
        persistDmLocal(threadKey, rows);
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
      }else{
        rows=markDmClientStatus(threadKey, clientId, {pending:false, failed:true});
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
        toast('Could not send. Tap Retry.');
      }
    }
    window.retryFailedDm=retryFailedDm;
    async function sendMessage(){
      if(!isRegistered()||!chatWith){toast('Login required');return}
      var input=document.getElementById('msg-text');
      var body=(input&&input.value||'').trim();
      if(!body){toast('Text only');return}
      if(chatBlocked(body)){toast('That message is not allowed');return;}
      var who=String(chatWith);
      var created=new Date().toISOString();
      var clientId=newDmClientId();
      var threadKey=dmThreadId(currentUser.name,who);
      // Optimistic local + paint first so Send never feels stuck behind CF/Supabase.
      var optimistic=dmNormalizeRow({
        client_id:clientId,
        from_user:currentUser.name,
        to_user:who,
        body:body,
        created_at:created,
        pending:true
      }, who);
      var rows=upsertDmMemCache(threadKey, [optimistic]);
      persistDmLocal(threadKey, rows);
      var box=document.getElementById('chat-msgs');
      if(box && box.getAttribute('data-who')===who){
        paintChatMsgs(box, rows, who, {forceScroll:true});
      }
      if(input) input.value='';
      var res=await persistDmSend(who, body, clientId);
      if(res.ok){
        var confirmed=dmNormalizeRow(Object.assign({}, res.message||{}, {
          id:(res.message&&res.message.id)!=null?res.message.id:null,
          client_id:clientId,
          from_user:currentUser.name,
          to_user:who,
          body:body,
          pending:false,
          failed:false,
          created_at:(res.message&&res.message.created_at)||created
        }), who);
        // Drop the pending twin, keep the confirmed row.
        rows=getDmMemCache(threadKey).filter(function(m){
          return !(m && String(m.client_id||'')===String(clientId) && m.pending);
        });
        setDmMemCache(threadKey, rows.concat([confirmed]));
        rows=getDmMemCache(threadKey);
        persistDmLocal(threadKey, rows);
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
      }else{
        rows=markDmClientStatus(threadKey, clientId, {pending:false, failed:true});
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
        toast('Could not send. Tap Retry.');
      }
    }
    window.sendMessage=sendMessage;
    function forceTop(){
      try{cancelFeedScrollRestore()}catch(e){}
      window.__forceTopGen=(Number(window.__forceTopGen)||0)+1;
      var gen=window.__forceTopGen;
      function go(){
        if(gen!==window.__forceTopGen)return;
        try{
          var se=document.scrollingElement||document.documentElement;
          if(se) se.scrollTop=0;
        }catch(e){}
        try{window.scrollTo(0,0)}catch(e){}
      }
      go();
      requestAnimationFrame(go);
    }
    function currentScrollY(){
      try{
        var se=document.scrollingElement||document.documentElement;
        return Number((se&&se.scrollTop)||window.pageYOffset||document.documentElement.scrollTop||document.body.scrollTop||0)||0;
      }catch(e){return 0}
    }
    function saveFeedScroll(){
      try{
        window.__feedY=currentScrollY();
      }catch(e){}
    }
    function restoreFeedScroll(yOverride){
      var y=yOverride!=null?Number(yOverride)||0:(Number(window.__feedY||0)||0);
      // Skip no-op restores — they fight native momentum on iPhone.
      try{
        if(Math.abs(currentScrollY()-y)<8) return;
      }catch(e){}
      window.__feedRestoreGen=(Number(window.__feedRestoreGen)||0)+1;
      var gen=window.__feedRestoreGen;
      window.__feedRestoreTarget=y;
      window.__feedRestoreActive=true;
      function go(){
        if(gen!==window.__feedRestoreGen)return;
        try{
          var se=document.scrollingElement||document.documentElement;
          if(se) se.scrollTop=y;
        }catch(e){}
        try{window.scrollTo(0,y)}catch(e){}
      }
      go();
      requestAnimationFrame(go);
      // One deferred settle only — multi-shot 40/120/280ms yanks the finger mid-scroll.
      setTimeout(function(){
        if(gen!==window.__feedRestoreGen)return;
        window.__feedRestoreActive=false;
        go();
      },48);
    }
    function cancelFeedScrollRestore(){
      window.__feedRestoreGen=(Number(window.__feedRestoreGen)||0)+1;
      window.__feedRestoreActive=false;
      window.__forceTopGen=(Number(window.__forceTopGen)||0)+1;
    }
    // Continuously remember Extend scroll; cancel delayed restores when the user scrolls.
    if(!window.__feedScrollTrackBound){
      window.__feedScrollTrackBound=true;
      window.addEventListener('scroll',function(){
        try{
          var y=currentScrollY();
          if(window.__feedRestoreActive){
            var target=Number(window.__feedRestoreTarget||0)||0;
            if(Math.abs(y-target)>72) cancelFeedScrollRestore();
          }
          if(isExtendFeedActive && isExtendFeedActive()) saveFeedScroll();
          if(typeof isWallFeedActive==='function' && isWallFeedActive()){
            window.__wallY=y;
          }
        }catch(e){}
      },{passive:true});
      document.addEventListener('touchstart',function(){
        try{
          if(window.__feedRestoreActive) cancelFeedScrollRestore();
        }catch(e){}
      },{passive:true});
    }
    function isWallFeedActive(){
      try{
        var act=document.querySelector('.panel.active');
        var id=act&&act.id||'';
        // All Posts only — Explore must stay a static discovery hub (no wall remounts mid-scroll).
        return id==='panel-wall';
      }catch(e){return false}
    }
    var PANEL_ROUTE={
      'feed':'extend',
      'extended':'extend',
      'wall':'wall',
      'explore':'explore',
      'goontok':'goontok',
      'randomcam':'randomcam',
      'videos':'videos',
      'video-post':'upload-video',
      'map':'map',
      'coins':'coins',
      'print-dirty':'print',
      'roulette':'roulette',
      'messages':'messages',
      'profile':'profile',
      'admin':'admin',
      'tasks':'tasks',
      'task-detail':'tasks',
      'notifs':'alerts',
      'post':'new',
      'idcard':'idcard',
      'detail':'',
      'auth':'login',
      'doms':'doms',
      'dice':'dice',
      'challenges':'games',
      'games':'games',
      'community':'c',
      'lockmonth':'caged50',
      'user':'u',
      'packages':'coins',
      'privacy':'privacy'
    };
    var ROUTE_PANEL={
      '':'feed','feed':'feed','home':'feed','extend':'feed','spotlight':'feed',
      'wall':'wall','thewall':'wall','normal':'wall',
      'explore':'explore','search':'explore',
      'goontok':'goontok','goon':'goontok','tiktok':'goontok',
      'randomcam':'randomcam','random':'randomcam','ome':'randomcam','chat':'randomcam',
      'videos':'videos','video':'videos',
      'upload-video':'video-post','videopost':'video-post','video-post':'video-post',
      'map':'map','exposuremap':'map',
      'print':'print-dirty','print-dirty':'print-dirty','exposure':'print-dirty',
      'roulette':'roulette','ruleta':'roulette',
      'messages':'messages','inbox':'messages',
      'profile':'profile','me':'profile',
      'admin':'admin','rs-ops':'admin',
      'tasks':'tasks','dares':'tasks',
      'alerts':'notifs','notifs':'notifs',
      'new':'post','post':'post','create':'post',
      'idcard':'idcard','id':'idcard','pea':'idcard',
      'login':'profile','register':'profile','auth':'profile',
      'coins':'coins','buy':'coins','fagcoins':'coins','packages':'coins',
      'doms':'doms','dominants':'doms','verified':'doms',
      'dice':'dice',
      'games':'challenges','challenges':'challenges',
      'c':'community','community':'community',
      'caged50':'lockmonth','lockmonth':'lockmonth','caged':'lockmonth',
      'u':'user','user':'user',
      'privacy':'privacy','security':'privacy','legal':'privacy'
    };
    var SECTION_LABELS={
      extend:'Extend',feed:'Extend',wall:'Wall',goontok:'GoonTok',explore:'Explore',
      spotlight:'Spotlight',videos:'Videos',print:'Print',games:'Games',challenges:'Games',
      profile:'Profile',messages:'Messages',coins:'Coins',map:'Map',roulette:'Ruin Roulette',
      dice:'Exposure Dice',randomcam:'RandomCam',alerts:'Alerts',notifs:'Alerts',
      new:'New post',idcard:'ID Card',pea:'PEA',tasks:'Tasks',doms:'Verified Doms',
      caged50:'Caged 50',login:'Login','upload-video':'Publish video',admin:'Admin',
      privacy:'Privacy & Security'
    };
    function routePathParts(){
      try{
        return String((location.pathname||'/').replace(/\/+$/,'')||'/').split('/').filter(Boolean);
      }catch(e){return []}
    }
    function currentRouteSlug(){
      // Prefer pathname so /goontok wins over leftover hashes.
      try{
        var parts=routePathParts();
        if(parts[0]==='admin') return 'admin';
        if(parts[0]==='index.html') parts=parts.slice(1);
        if(parts[0]==='post'||parts[0]==='p'||/^\d+$/.test(parts[0]||'')) return '';
        if(parts.length) return String(parts[0]).toLowerCase();
      }catch(e){}
      try{
        var q=new URLSearchParams(location.search||'');
        if(q.has('goontok')||q.get('view')==='goontok') return 'goontok';
        var view=String(q.get('view')||q.get('section')||'').toLowerCase();
        if(view) return view;
      }catch(e){}
      var h=(location.hash||'').replace(/^#\/?/,'').split('?')[0];
      if(h){
        if(h.indexOf('p=')===0||h.indexOf('post-')===0||h.indexOf('profile-')===0) return '';
        return h.split('/')[0].toLowerCase();
      }
      return '';
    }
    // Wall subsection URLs: /wall/games, /wall/posts, /wall/confessions, …
    // Internal filter keys stay tasks/normal/text/…; public path slugs are stable share links.
    function wallFilterPathSlug(f){
      f=String(f||'all').toLowerCase();
      if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
      if(f==='roulette'||f==='games') f='tasks';
      if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
      if(f==='confessions'||f==='confession'||f==='texts') f='text';
      if(f==='video'||f==='wall_videos'||f==='wall_video') f='videos';
      if(f==='print'||f==='prints_in_public'||f==='print_public') f='prints';
      if(f==='tasks') return 'games';
      if(f==='normal') return 'posts';
      if(f==='id_pea') return 'id-pea';
      if(f==='text') return 'confessions';
      if(f==='prints') return 'prints';
      if(f==='videos') return 'videos';
      return 'all';
    }
    function wallFilterFromPathSlug(slug){
      slug=String(slug||'').toLowerCase().replace(/^\/+/,'');
      try{slug=decodeURIComponent(slug)}catch(e){}
      if(!slug||slug==='all') return 'all';
      if(slug==='games'||slug==='tasks'||slug==='roulette') return 'tasks';
      if(slug==='posts'||slug==='post'||slug==='normal'||slug==='regular'||slug==='regular-posts') return 'normal';
      if(slug==='id-pea'||slug==='id_pea'||slug==='idpea'||slug==='ids'||slug==='id'||slug==='pea') return 'id_pea';
      if(slug==='confessions'||slug==='confession'||slug==='text'||slug==='texts') return 'text';
      if(slug==='prints'||slug==='print') return 'prints';
      if(slug==='videos'||slug==='video') return 'videos';
      return '';
    }
    function wallSectionPath(filter){
      var slug=wallFilterPathSlug(filter);
      return (!slug||slug==='all')?'/wall':('/wall/'+encodeURIComponent(slug));
    }
    function syncWallFilterRoute(filter, opts){
      opts=opts||{};
      if(opts.skipRoute) return;
      try{
        var next=wallSectionPath(filter);
        var curPath=(location.pathname||'/').replace(/\/+$/,'')||'/';
        var wantPath=String(next).replace(/\/+$/,'')||'/';
        var onWallPath=/^\/wall$/i.test(curPath)||/^\/wall\//i.test(curPath);
        var panel=document.getElementById('panel-wall');
        var onWall=!!(panel&&panel.classList.contains('active'));
        if(!onWall && !onWallPath && !window.__routing && !opts.force) return;
        if(curPath===wantPath && !location.hash && !location.search){
          try{sessionStorage.setItem('rs_panel','wall')}catch(e){}
          return;
        }
        var state={panel:'wall', wallFilter:String(filter||'all')};
        var slug=wallFilterPathSlug(filter);
        if(slug && slug!=='all') state.extra=slug;
        // Chip switches stay on /wall/* — replace so Back leaves Wall instead of
        // stacking every filter tap. Entering Wall from another section still pushes
        // via setPanelRoute/showPanel.
        if(opts.replace || window.__routing || onWallPath) history.replaceState(state,'', next);
        else history.pushState(state,'', next);
        try{sessionStorage.setItem('rs_panel','wall')}catch(e2){}
      }catch(e3){}
    }
    window.wallFilterPathSlug=wallFilterPathSlug;
    window.wallFilterFromPathSlug=wallFilterFromPathSlug;
    window.wallSectionPath=wallSectionPath;
    window.syncWallFilterRoute=syncWallFilterRoute;
    function sectionPathFor(nameOrSlug, extra){
      var key=String(nameOrSlug||'extend').toLowerCase();
      if(key==='feed'||key==='home'||key==='extended') key='extend';
      if(key==='spotlight') return '/spotlight';
      if(key==='pea') return '/pea';
      if(key==='create') key='new';
      var slug=PANEL_ROUTE[key];
      if(slug===undefined){
        if(ROUTE_PANEL[key]) slug=key;
        else slug=key;
      }
      if(!slug||slug==='feed') slug='extend';
      var path='/'+String(slug).replace(/^\/+/,'');
      if(slug==='wall' || key==='wall' || key==='thewall' || key==='normal'){
        // Prefer explicit extra (public slug or internal filter), else current wallFilter.
        var wallExtra=extra!=null && String(extra)!==''?String(extra).replace(/^\/+/,''):'';
        var wallFilt='';
        if(wallExtra){
          wallFilt=wallFilterFromPathSlug(wallExtra);
          if(!wallFilt && ['all','tasks','id_pea','normal','text','videos','prints'].indexOf(wallExtra)>=0) wallFilt=wallExtra;
        }
        if(!wallFilt){
          try{wallFilt=typeof wallFilter!=='undefined'?String(wallFilter||'all'):'all'}catch(eWf){wallFilt='all'}
        }
        return wallSectionPath(wallFilt||'all');
      }
      if(extra!=null && String(extra)!==''){
        path+='/'+encodeURIComponent(String(extra).replace(/^\/+/,''));
      }else if(key==='community'||slug==='c'){
        var cid=window.__openCommunityId||'';
        if(cid) path+='/'+encodeURIComponent(String(cid));
      }else if(key==='user'||slug==='u'){
        var un=window.viewingUser||'';
        if(un) path+='/'+encodeURIComponent(String(un));
      }
      return path;
    }
    function sectionShareUrl(section, extra){
      var origin=(location.origin&&location.origin.indexOf('http')===0)?location.origin:siteOrigin();
      return origin+sectionPathFor(section, extra);
    }
    function copySectionLink(section, label, extra){
      var slug=String(section||'extend').toLowerCase();
      var url=sectionShareUrl(slug, extra);
      var name=label||SECTION_LABELS[slug]||slug;
      var pack=name+' on RuiningSubs\n'+url;
      if(navigator.share){
        navigator.share({title:name,text:pack,url:url}).catch(function(){});
        return;
      }
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(url).then(function(){toast(name+' link copied')}).catch(function(){toast(url)});
        return;
      }
      try{
        var ta=document.createElement('textarea');
        ta.value=url;ta.style.position='fixed';ta.style.left='-9999px';
        document.body.appendChild(ta);ta.focus();ta.select();document.execCommand('copy');ta.remove();
        toast(name+' link copied');
      }catch(e){toast(url)}
    }
    window.sectionPathFor=sectionPathFor;
    window.sectionShareUrl=sectionShareUrl;
    window.copySectionLink=copySectionLink;
    function scrollToSpotlight(){
      try{
        var keepRoute=window.__routing;
        window.__routing=true;
        showPanel('feed');
        window.__routing=keepRoute;
        try{history.replaceState({panel:'feed',spotlight:1},'','/spotlight')}catch(e){}
        try{sessionStorage.setItem('rs_panel','feed')}catch(e){}
        var go=function(){
          var sl=document.getElementById('featured-slot');
          if(sl) sl.scrollIntoView({behavior:'smooth',block:'start'});
        };
        setTimeout(go,60);
        setTimeout(go,240);
      }catch(e){}
    }
    window.scrollToSpotlight=scrollToSpotlight;
    function anchorRouletteHistory(){
      var path=(location.pathname||'/').replace(/\/+$/,'')||'/';
      var state={panel:'roulette', rsBack:'roulette'};
      try{state.playId=lastRoulettePlayId?String(lastRoulettePlayId):''}catch(e){state.playId=''}
      try{state.taskId=window.__activeGameTaskId?String(window.__activeGameTaskId):''}catch(e2){state.taskId=''}
      try{state.scrollY=window.pageYOffset||document.documentElement.scrollTop||0}catch(e3){state.scrollY=0}
      try{
        if(path==='/roulette') history.replaceState(state,'','/roulette');
        else history.pushState(state,'','/roulette');
      }catch(e4){}
    }
    function stampRoulettePlayHistory(task){
      if(!task||task.id==null) return;
      try{
        var path=(location.pathname||'/').replace(/\/+$/,'')||'/';
        if(path!=='/games' && path!=='/challenges') return;
        var st=history.state&&typeof history.state==='object'?history.state:{};
        var next={};
        try{Object.keys(st).forEach(function(k){next[k]=st[k]})}catch(e){}
        next.panel='challenges';
        next.rsPlayTask=String(task.id);
        next.rsPlayGame=String(task.gameId||'');
        history.replaceState(next,'', path);
      }catch(e2){}
    }
    function returnToRoulette(){
      // Pop the page that was pushed on top of roulette. Pushing /roulette again
      // would leave the destination underneath and trap Back in a loop.
      if(window.__leftRouletteViaPush){
        window.__leftRouletteViaPush=false;
        try{history.back();return}catch(e){}
      }
      try{
        window.__routing=true;
        showPanel('roulette');
        history.replaceState({panel:'roulette', rsBack:'roulette'},'','/roulette');
      }catch(e2){
        try{showPanel('roulette')}catch(e3){}
      }
      window.__routing=false;
      try{openRoulette({restore:true})}catch(e4){}
    }
    window.anchorRouletteHistory=anchorRouletteHistory;
    window.stampRoulettePlayHistory=stampRoulettePlayHistory;
    window.returnToRoulette=returnToRoulette;
    function setPanelRoute(name, opts){
      opts=opts||{};
      if(window.__routing && !opts.force)return;
      if(name==='detail')return;
      // During boot only: keep ?p=/#p= while restoring feed so openHashPost can consume it.
      // After boot, section taps must clear sticky post ids so posts never re-open alone.
      try{if(window.__routing && typeof parseSharedPostId==='function' && parseSharedPostId() && name==='feed' && !opts.force)return;}catch(e){}
      var slug=PANEL_ROUTE[name];
      if(slug===undefined)slug=name;
      if(name==='print-dirty'){try{fillPrintVideos()}catch(e){}}
      if(!slug) slug='extend';
      try{
        if(name==='admin'){
          if((location.pathname||'')!=='/admin' || location.hash){
            history.replaceState({panel:'admin'},'','/admin');
          }
          try{sessionStorage.setItem('rs_panel','admin')}catch(e){}
          return;
        }
        var next=opts.path||sectionPathFor(name==='feed'?'extend':(slug||name), opts.extra);
        var curPath=(location.pathname||'/').replace(/\/+$/,'')||'/';
        var wantPath=String(next).replace(/\/+$/,'')||'/';
        if(curPath===wantPath && !location.hash && !location.search){
          try{if(name&&name!=='detail')sessionStorage.setItem('rs_panel',name)}catch(e){}
          return;
        }
        var state={panel:name};
        if(opts.extra) state.extra=opts.extra;
        // pushState for real section navigation so browser Back/Forward works.
        // replaceState for boot/restore and in-place updates.
        if(opts.replace || window.__routing){
          history.replaceState(state,'', next);
        }else{
          history.pushState(state,'', next);
        }
      }catch(e){
        try{location.hash=slug||'extend'}catch(e2){}
      }
      try{if(name&&name!=='detail')sessionStorage.setItem('rs_panel',name)}catch(e){}
    }
    function applyLocationRoute(){
      if(typeof parseSharedPostId==='function' && parseSharedPostId()) return false;
      var parts=routePathParts();
      var slug=currentRouteSlug();
      if(!slug){
        try{
          var last=sessionStorage.getItem('rs_panel')||'';
          if(last && last!=='detail'){
            slug=PANEL_ROUTE[last]!==undefined?PANEL_ROUTE[last]:last;
            if(!slug)slug='extend';
          }
        }catch(e){}
      }
      if(!slug)return false;
      window.__routing=true;
      try{
        if(slug==='spotlight'){ try{scrollToSpotlight()}catch(e){showPanel('feed')} return true; }
        if(slug==='extend'||slug==='feed'||slug==='home'){ showPanel('feed'); return true; }
        if(slug==='normal'||slug==='wall'||slug==='thewall'){
          // /wall/games · /wall/posts · /wall/confessions · /wall/prints · /wall/id-pea · /wall/videos
          var wallSub='';
          try{wallSub=parts[1]?decodeURIComponent(String(parts[1])):''}catch(eSub){wallSub=parts[1]||''}
          var wallFiltRoute=wallFilterFromPathSlug(wallSub);
          if(wallFiltRoute){
            try{
              if(typeof setWallFilter==='function') setWallFilter(wallFiltRoute,{skipRoute:true});
              else wallFilter=wallFiltRoute;
            }catch(eFilt){try{wallFilter=wallFiltRoute}catch(eFilt2){}}
          }
          showPanel('wall');
          // Plain /wall keeps the remembered chip; rewrite URL so refresh stays put.
          try{
            if(!wallSub && typeof syncWallFilterRoute==='function'){
              syncWallFilterRoute(typeof wallFilter!=='undefined'?wallFilter:'all',{replace:true,force:true});
            }
          }catch(eSyncWall){}
          return true;
        }
        if(slug==='coins'||slug==='buy'||slug==='fagcoins'||slug==='packages'){ try{openCoinShop()}catch(e){showPanel('coins')} return true; }
        if(slug==='goontok'||slug==='goon'||slug==='tiktok'){ try{openGoonTok()}catch(e){showPanel('goontok')} return true; }
        if(slug==='randomcam'||slug==='random'||slug==='ome'||slug==='chat'){ try{openRandomCam()}catch(e){showPanel('randomcam')} return true; }
        if(slug==='map'||slug==='exposuremap'){ try{openExposureMap()}catch(e){showPanel('map')} return true; }
        if(slug==='dice'){ try{openDiceGame()}catch(e){showPanel('dice')} return true; }
        if(slug==='roulette'||slug==='ruleta'){
          window.__leftRouletteViaPush=false;
          try{openRoulette({restore:true})}catch(e){showPanel('roulette')}
          return true;
        }
        if(slug==='print'||slug==='print-dirty'||slug==='exposure'){ try{openPrintDirty()}catch(e){showPanel('print-dirty')} return true; }
        if(slug==='games'||slug==='challenges'){
          var playSt=null;
          try{playSt=history.state||null}catch(eSt){playSt=null}
          if(playSt && playSt.rsPlayTask){
            try{showPanel('challenges',{skipHub:true})}catch(eP){}
            try{
              var playTask=typeof findGameTask==='function'?findGameTask(playSt.rsPlayTask):null;
              if(playTask){
                if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(playTask)) renderCommentPostsLossTaskPanel(playTask);
                else if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(playTask)) renderHumiliatingAnswerLossTaskPanel(playTask);
                else if(typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(playTask)) renderSelfConfirmLossTaskPanel(playTask);
                else if(typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(playTask)) renderConfessSomethingLossTaskPanel(playTask);
              }else{
                openChallengesHub();
              }
            }catch(ePlay){ try{openChallengesHub()}catch(e2){showPanel('challenges')} }
            return true;
          }
          try{openChallengesHub()}catch(e){showPanel('challenges')}
          return true;
        }
        if(slug==='caged50'||slug==='lockmonth'||slug==='caged'){ try{openLockMonth()}catch(e){showPanel('lockmonth')} return true; }
        if(slug==='c'||slug==='community'){
          var cid=parts[1]||window.__openCommunityId||'';
          if(cid && typeof openCommunity==='function') openCommunity(decodeURIComponent(cid));
          else showPanel('community');
          return true;
        }
        if(slug==='u'||slug==='user'){
          var uname=parts[1]||'';
          if(uname && typeof openUser==='function') openUser(decodeURIComponent(uname));
          else showPanel('profile');
          return true;
        }
        if(slug==='upload-video'||slug==='videopost'||slug==='video-post'){ showPanel('video-post'); return true; }
        if(slug==='admin'||slug==='rs-ops'){ try{openAdminRoute({keepScroll:true})}catch(e){} return true; }
        if(slug==='login'||slug==='register'||slug==='auth'){
          showPanel('profile');
          try{showAuth(slug==='register'?'register':'login')}catch(e){}
          return true;
        }
        if(slug==='pea'){ try{openIdCard('pea')}catch(e){showPanel('idcard')} return true; }
        if(slug==='id'||slug==='idcard'){ try{openIdCard('id')}catch(e){showPanel('idcard')} return true; }
        if(slug==='privacy'||slug==='security'||slug==='legal'){ try{openPrivacyPage({fromRoute:true})}catch(e){showPanel('privacy')} return true; }
        var panel=ROUTE_PANEL[slug];
        if(!panel) return false;
        showPanel(panel);
        return true;
      }catch(e){return false}
      finally{ window.__routing=false; }
    }
    function goHome(){
      try{if(typeof setGlobalFeedMode==='function')setGlobalFeedMode('extended')}catch(e){}
      showPanel('feed');
      try{window.scrollTo(0,0)}catch(e){}
    }
    function openPrivacyPage(opts){
      opts=opts||{};
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        if(pid && pid!=='panel-privacy'){
          window.__privacyFrom=pid.replace('panel-','');
        }
      }catch(e){}
      try{if(typeof closeSideMenu==='function') closeSideMenu()}catch(e){}
      showPanel('privacy', {fromRoute:!!opts.fromRoute, keepScroll:!!opts.keepScroll});
      try{window.scrollTo(0,0)}catch(e){}
      try{if(typeof mountFreeRemovalSlots==='function') mountFreeRemovalSlots()}catch(e){}
      return true;
    }
    function goBackFromPrivacy(){
      var from='';
      try{from=String(window.__privacyFrom||'')}catch(e){}
      window.__privacyFrom=null;
      if(from && from!=='privacy' && from!=='detail'){
        try{showPanel(from);return}catch(e){}
      }
      try{goHome()}catch(e){showPanel('feed')}
    }
    window.openPrivacyPage=openPrivacyPage;
    window.goBackFromPrivacy=goBackFromPrivacy;
    function isImageUrl(u){
      var s=String(u||'').split('?')[0].split('#')[0].toLowerCase();
      return /\.(jpe?g|png|gif|webp|avif|bmp|heic|heif)(\/)?$/.test(s);
    }
    function isVideoUrl(u){
      u=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
      var s=String(u||'').split('?')[0].split('#')[0].toLowerCase();
      if(!s)return false;
      if(isImageUrl(s))return false;
      if(/\.(mp4|webm|mov|m4v|m4a|ogg|qt)(\/)?$/.test(s))return true;
      if(s.indexOf('_v.mp4')>=0||s.indexOf('_v.webm')>=0||s.indexOf('_v.mov')>=0)return true;
      if(s.indexOf('/vid/')>=0 || s.indexOf('/videos/')>=0 || s.indexOf('/object/public/videos/')>=0 || s.indexOf('/object/public/vids/')>=0)return true;
      if(s.indexOf('/object/public/posts/')>=0 && /(_v\.|video)/.test(s))return true;
      return false;
    }
    function isVideoPost(p){
      if(!p)return false;
      if(p.media_type==='video'||p._kind==='video')return true;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s#]+/)}}
      if(!Array.isArray(tags))tags=[];
      var tagged=tags.map(function(t){return String(t||'').toLowerCase().replace(/^#/,'')}).indexOf('video')>=0;
      var urls=postMediaList(p).concat([p.media_url,p.video,p.image]);
      if(urls.some(isVideoUrl))return true;
      if(tagged && urls.some(function(u){return u && !isImageUrl(u)}))return true;
      return false;
    }
    function postMediaList(p){
      var imgs=(p&&p.images&&p.images.length)?p.images:((p&&p.image)?[p.image]:[]);
      return imgs.filter(Boolean);
    }
    function rememberVideos(list){
      try{
        var cur=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        (list||[]).forEach(function(p){
          if(!p||!p.id)return;
          cur=cur.filter(function(x){return String(x.id)!==String(p.id)});
          cur.unshift({id:p.id,user:p.user,title:p.title,desc:p.desc,tags:p.tags,image:p.image,images:p.images,poster:p.poster||'',media_url:p.media_url||p.video||p.image||'',thumb_url:p.thumb_url||p.poster||'',media_type:'video',video:p.video||p.media_url||'',created:p.created,expires:p.expires||0,views:p.views||0,likes:p.likes||0});
        });
        localStorage.setItem('rs_videos',JSON.stringify(cur.slice(0,200)));
      }catch(e){}
    }
    function mergeRememberedVideos(){
      try{
        var cur=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        cur.forEach(function(p){
          if(!(posts||[]).some(function(x){return String(x.id)===String(p.id)})){
            posts=posts||[];posts.push(p);
          }
        });
      }catch(e){}
    }
    function collectVideos(){
      mergeRememberedVideos();
      var all=(posts||[]).concat(window.normalFeedPosts||[]).concat(window.__videoCache||[]);
      var seen={};var list=[];
      all.forEach(function(p){
        if(!p||isDeletedId(p.id)||seen[String(p.id)])return;
        // Stories are ephemeral — never leak into Goontok / Print video pools.
        if(typeof isStoryPost==='function'&&isStoryPost(p))return;
        var media=postMediaList(p);
        if(p.video)media.push(p.video);
        if(p.image)media.push(p.image);
        var vids=media.filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)});
        var tagged=typeof isVideoPost==='function'&&isVideoPost(p);
        if(!vids.length && tagged){
          media.forEach(function(u){
            var s=String(u||'');
            if(s.indexOf('http')===0 && s.indexOf('.jpg')<0 && s.indexOf('.jpeg')<0 && s.indexOf('.png')<0 && s.indexOf('.webp')<0) vids.push(s);
          });
        }
        if(!vids.length)return;
        var src=vids[0];
        if(seen[String(p.id)]||seen['src:'+src])return;
        seen[String(p.id)]=1;
        seen['src:'+src]=1;
        list.push({p:p,src:src});
      });
      list.sort(function(a,b){return ((b.p&&b.p.created)||0)-((a.p&&a.p.created)||0)});
      window.__videoCache=list.map(function(it){return it.p});
      rememberVideos(window.__videoCache);
      return list;
    }
    function collectMediaTiles(){
      return collectVideos().slice(0,4);
    }
    function timeAgo(t){
      var d=Date.now()-(t||0);if(d<0)d=0;
      if(d<3600000)return Math.max(1,Math.floor(d/60000))+'m ago';
      if(d<86400000)return Math.floor(d/3600000)+'h ago';
      return Math.floor(d/86400000)+'d ago';
    }
    function loadVideoPosterMap(){
      try{return JSON.parse(localStorage.getItem('rs_vposter')||'{}')||{}}catch(e){return{}}
    }
    function cacheVideoPosterUrl(src, poster){
      src=String(src||'').trim(); poster=String(poster||'').trim();
      if(!src||!poster)return;
      try{
        var map=loadVideoPosterMap();
        map[src]=poster;
        var keys=Object.keys(map);
        if(keys.length>180){
          keys.slice(0, keys.length-140).forEach(function(k){delete map[k]});
        }
        localStorage.setItem('rs_vposter',JSON.stringify(map));
      }catch(e){
        try{
          // Quota — drop oldest half and retry once
          var map2=loadVideoPosterMap();
          var ks=Object.keys(map2);
          ks.slice(0, Math.floor(ks.length/2)).forEach(function(k){delete map2[k]});
          map2[src]=poster;
          localStorage.setItem('rs_vposter',JSON.stringify(map2));
        }catch(e2){}
      }
    }
    function videoPosterOf(p, src){
      function ok(u){
        u=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
        return u && !(typeof isVideoUrl==='function' && isVideoUrl(u)) && !/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(String(u));
      }
      if(p&&ok(p.poster))return publicMediaUrl(p.poster);
      if(p&&ok(p.thumb_url))return publicMediaUrl(p.thumb_url);
      try{
        var tagged=typeof parseVthumbTag==='function'?parseVthumbTag(p&&p.tags):'';
        if(ok(tagged)) return tagged;
      }catch(e){}
      try{
        var map=loadVideoPosterMap();
        var pub=typeof publicMediaUrl==='function'?publicMediaUrl(src):src;
        if(src&&map[src])return map[src];
        if(pub&&map[pub])return map[pub];
        var imgs0=postMediaList(p||{});
        for(var i=0;i<imgs0.length;i++){
          var u=imgs0[i];
          if(map[u])return map[u];
          var pu=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
          if(pu&&map[pu])return map[pu];
        }
      }catch(e){}
      var imgs=postMediaList(p||{});
      var shot=imgs.filter(ok)[0];
      return shot?publicMediaUrl(shot):'';
    }
    function capturePosterFromVideoEl(v, src){
      try{
        if(!v||!v.videoWidth||!v.videoHeight)return '';
        var w=v.videoWidth,h=v.videoHeight,max=720;
        if(w>max){h=Math.round(h*(max/w));w=max}
        var c=document.createElement('canvas');c.width=w;c.height=h;
        c.getContext('2d').drawImage(v,0,0,w,h);
        var data=c.toDataURL('image/jpeg',0.72);
        if(data&&data.length>800){
          cacheVideoPosterUrl(src||v.getAttribute('data-src')||v.src||'', data);
          return data;
        }
      }catch(e){}
      return '';
    }
    window.capturePosterFromVideoEl=capturePosterFromVideoEl;
    window.cacheVideoPosterUrl=cacheVideoPosterUrl;
    window.scheduleVideoPosterFill=scheduleVideoPosterFill;
    window.__gtPosterJobs=window.__gtPosterJobs||{};
    function scheduleVideoPosterFill(src, applyFn){
      // Cache-only. Never spin up a secondary <video>/full download just for posters.
      // Durable thumbs are written at upload (R2 + vthumb) or via scripts/backfill-vthumbs.js.
      src=typeof publicMediaUrl==='function'?publicMediaUrl(src):String(src||'');
      if(!src||isImageUrl(src))return;
      var cached=videoPosterOf(null, src);
      if(cached){try{if(applyFn)applyFn(cached)}catch(e){}return}
    }
    function applyPosterToGtSlide(slide, poster){
      if(!slide||!poster)return;
      try{
        var media=slide.querySelector('.gt-media');
        if(!media)return;
        var pst=media.querySelector('.gt-poster');
        if(pst&&pst.tagName==='IMG'){
          pst.src=poster;pst.classList.remove('gt-poster-empty');
          return;
        }
        // Replace empty shell or video-frame poster with a real image thumb
        if(pst) pst.remove();
        var img=document.createElement('img');
        img.className='gt-poster';
        img.alt='';
        img.decoding='async';
        img.src=poster;
        media.insertBefore(img, media.firstChild);
        try{
          var main=media.querySelector('video[data-gt-vid]');
          if(main) main.setAttribute('poster', poster);
        }catch(e){}
      }catch(e){}
    }
    function playListedVideo(el, src, poster){
      if(!el||!src)return;
      if(el.querySelector('video')){try{el.querySelector('video').play()}catch(e){}return;}
      el.innerHTML='';
      var v=document.createElement('video');
      v.src=src;if(poster)v.poster=poster;
      v.controls=true;v.playsInline=true;v.setAttribute('playsinline','');v.autoplay=true;v.style.cssText='width:100%;max-height:420px;display:block;background:#000';
      el.appendChild(v);
      try{ bindVideoSeekBar(el, v); }catch(e){}
      try{v.play()}catch(e){}
    }
    window.playListedVideo=playListedVideo;
    function videoCard(it,mini){
      var p=it.p||{};
      var pid=String(p.id||'').replace(/'/g,'');
      var vid=isVideoUrl(it.src);
      var poster=videoPosterOf(p,it.src);
      if(!poster && it.src){
        try{
          scheduleVideoPosterFill(it.src, function(data){
            var row=document.querySelector('.vid-row[data-pid="'+String(p.id).replace(/"/g,'')+'"], .vid-card[data-pid="'+String(p.id).replace(/"/g,'')+'"]');
            if(!row||!data)return;
            var img=row.querySelector('img.vid-thumb-img, .vid-thumb img, img');
            if(img){img.src=typeof feedThumb==='function'?feedThumb(data,640):data;img.style.display='block'}
            try{p.poster=data;p.thumb_url=p.thumb_url||data}catch(e){}
          });
        }catch(e){}
      }
      var media;
      if(mini){
        if(poster) media='<img class="vid-thumb-img" src="'+esc(feedThumb(poster,360))+'" alt="" loading="lazy" decoding="async"/>';
        else media='<div class="vid-thumb-ph" style="width:100%;height:100%;min-height:120px;background:linear-gradient(160deg,#1a1024,#0a0a0a);display:flex;align-items:center;justify-content:center;color:#f5c518;font-size:28px">▶</div>';
        return '<div class="vid-card" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="openDetail('+jsId(p.id)+')">'+media+'<span class="vid-play" style="position:absolute;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;pointer-events:none">▶</span></div>';
      }
      // Poster/image only — no secondary <video src> (avoids duplicate metadata/full downloads).
      media=poster
        ?('<div style="position:relative;width:100%;height:220px;background:#111;overflow:hidden"><img class="vid-thumb-img" src="'+esc(feedThumb(poster,640))+'" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block;background:#111"/></div>')
        :(vid
          ?('<div style="position:relative;width:100%;height:220px;background:#111;overflow:hidden;display:flex;align-items:center;justify-content:center"><div class="vid-thumb-ph" style="color:#f5c518;font-size:36px">▶</div></div>')
          :('<img class="vid-thumb-img" src="'+esc(it.src||'')+'" alt="" loading="lazy"/>'));
      var liked=false,saved=false;
      try{liked=!!(typeof getMyReaction==='function'&&getMyReaction(p))}catch(e){}
      try{saved=!!(typeof isSaved==='function'&&isSaved(p.id))}catch(e){}
      var topicChips='';
      try{
        var tg=p.tags||[];
        if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
        if(Array.isArray(tg)){
          topicChips=tg.map(function(t){return String(t||'').replace(/^#/,'').trim()}).filter(function(t){
            if(!t||t.length>24) return false;
            var low=t.toLowerCase();
            return ['video','goontok','normal_feed','exposed','man','woman','trans','other'].indexOf(low)<0 && low.indexOf('ext_')!==0 && low.indexOf('album:')!==0 && low.indexOf('del:')!==0 && low.indexOf('game_')!==0 && low.indexOf('anon_')!==0 && low.indexOf('uid:')!==0 && low.indexOf('account:')!==0;
          }).slice(0,3).map(function(t){return '<span class="vid-topic-chip">#'+esc(t)+'</span>'}).join('');
        }
      }catch(e){}
      var likeN=Number(p.likes||0)||0;
      var cmtN=0;
      try{
        cmtN=Number(p.comments_count||p.comment_count||0)||0;
        if(!cmtN && Array.isArray(p.comments)) cmtN=p.comments.length;
      }catch(eC){cmtN=0}
      // Catalog card — 16:9 thumb + title/creator/views + discreet like/comments row.
      return '<article class="vid-catalog-card" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="openDetail('+jsId(p.id)+')">'
        +'<div class="vid-thumb" onclick="event.stopPropagation();playListedVideo(this,\''+String(it.src||'').replace(/'/g,'')+'\',\''+String(poster||'').replace(/'/g,'')+'\')">'
        +(poster
          ?('<img class="vid-thumb-img" src="'+esc(feedThumb(poster,640))+'" alt="" loading="lazy" decoding="async"/>')
          :('<div class="vid-thumb-ph" style="width:100%;height:100%;min-height:96px;display:flex;align-items:center;justify-content:center;color:#f5c518;font-size:28px;background:#111">▶</div>'))
        +'<span class="vid-play" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;pointer-events:none">▶</span>'
        +'</div>'
        +'<div class="vid-catalog-body">'
        +'<h4>'+esc(p.title||'Video')+'</h4>'
        +'<div class="vid-meta">@'+esc(p.user||'')+' · '+timeAgo(p.created)+'<br>👀 <span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+(typeof displayViews==='function'?displayViews(p.views||0):(p.views||0))+'</span>'+(saved?' · saved':'')+'</div>'
        +'<div class="vid-acts" onclick="event.stopPropagation()">'
        +'<button type="button" class="btn-like'+(liked?' on liked':'')+'" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="quickLike('+jsId(p.id)+',event)">'+(liked?'♥':'♡')+' Like <span data-likes-id="'+String(p.id).replace(/"/g,'')+'">'+likeN+'</span></button>'
        +'<button type="button" onclick="openDetail('+jsId(p.id)+',true)">💬 Comments'+(cmtN?' <span data-comments-id="'+String(p.id).replace(/"/g,'')+'">'+cmtN+'</span>':'')+'</button>'
        +'</div>'
        +(topicChips?'<div class="vid-topics">'+topicChips+'</div>':'')
        +'</div></article>';
    }
    function _videoCardOldUnused(){ var p=it&&it.p; var media='';
      return '<div class="vid-card" onclick="openDetail(\''+String(p.id).replace(/'/g,'')+'\')">'+media+(mini?'':'<div class="t">'+esc(p.title||p.user||'Clip')+'</div><div class="m">@'+esc(p.user||'')+'</div>')+'</div>';
    }
    function renderHomeVideos(){
      var box=document.getElementById('home-videos');
      if(!box)return;
      var list=collectMediaTiles();
      if(!list.length){
        try{
          var cur=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
          list=cur.filter(function(p){
            if(isDeletedId(p.id))return false;
            var media=postMediaList(p);
            return media.some(isVideoUrl);
          }).slice(0,4).map(function(p){
            var media=postMediaList(p);
            return {p:p,src:media.filter(isVideoUrl)[0]};
          });
        }catch(e){}
      }
      box.innerHTML=list.length?list.map(function(it){return videoCard(it,true)}).join(''):'<div class="empty" style="grid-column:1/-1">No clips yet</div>';
    }
    function personalPageContact(){
      var tg='', tw='';
      try{tg=((document.getElementById('page-contact-tg')||{}).value||'').trim()}catch(e){}
      try{tw=((document.getElementById('page-contact-x')||{}).value||'').trim()}catch(e){}
      return {tg:tg.slice(0,60), tw:tw.slice(0,60)};
    }
    async function notifyPersonalPageRequest(opts){
      opts=opts||{};
      var user=(currentUser&&currentUser.name)||coinUserId()||'guest';
      user=String(user).replace(/^@/,'');
      var c=personalPageContact();
      if(!c.tg && !c.tw){
        toast('Add your Telegram or Twitter so admin can contact you');
        return false;
      }
      var contact='TG: '+(c.tg||'—')+' · X: '+(c.tw||'—');
      var amount=opts.amount||'1000 Coins';
      var msg='🌐 PERSONAL PAGE · @'+user+' · '+amount+' · contact '+contact+(opts.note?(' · '+opts.note):'');
      try{
        await cfCreateRequest({kind:'page_request',user:user,amount:amount,coins:opts.coins||0,provider:opts.provider||'fc',label:'PERSONAL PAGE',payload:{message:msg,telegram:c.tg,twitter:c.tw,product:'Personal page'}});
      }catch(e){console.warn('page request',e)}
      try{
        await notifyAdminPayment({kind:'page_request',user:user,amount:amount,label:'PERSONAL PAGE',message:msg});
      }catch(e){}
      if(window.sb){
        try{await sb.from('notifications').insert({to_username:'admin',from_username:user,type:'page_request',message:msg,created_at:new Date().toISOString(),read:false})}catch(e){}
      }
      try{
        await pushNotif(user,'admin','page_request_ack',null,'Personal page request received. Admin will contact you on '+(c.tg||c.tw)+'.');
      }catch(e){}
      return true;
    }
    async function buyPersonalPage(){
      var c=personalPageContact();
      if(!c.tg && !c.tw){toast('Add your Telegram or Twitter so admin can contact you');return}
      var ok=await spendFagCoins('page','personal');
      if(!ok){try{openCoinShop()}catch(e){}return}
      var sent=await notifyPersonalPageRequest({amount:'1000 Coins',coins:1000,provider:'fc',note:'paid with Coins'});
      if(sent) toast('Paid 1000 Coins. Admin was notified to contact you.');
    }
    async function confirmPersonalPagePaid(){
      var sent=await notifyPersonalPageRequest({amount:'$99',coins:0,provider:'throne',note:'I paid $99 on Throne'});
      if(sent) toast('Request sent. Admin will verify $99 and contact you.');
    }
    window.buyPersonalPage=buyPersonalPage;
    window.confirmPersonalPagePaid=confirmPersonalPagePaid;
    function rowLooksVideo(row){
      if(!row)return false;
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).toLowerCase().split(/[^a-z0-9_]+/)}}
      if(!Array.isArray(tags))tags=[];
      tags=tags.map(function(x){return String(x||'').toLowerCase()});
      if(tags.indexOf('video')>=0||tags.indexOf('videos')>=0)return true;
      var raw=String(row.image_url||row.image||'');
      if(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(raw))return true;
      if(raw.indexOf('_v.mp4')>=0||raw.indexOf('_v.webm')>=0)return true;
      try{
        var imgs=parseImages(row.image_url||row.image||'');
        if((imgs||[]).some(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)}))return true;
      }catch(e){}
      return false;
    }
    function mergeVideoRow(row){
      if(!row||row.id==null)return;
      var mapped=null;
      try{if(typeof cfRowToFeed==='function' && (row.media_url||row.thumb_url||row.image_url)) mapped=cfRowToFeed(row.username?row:row)}catch(e){}
      var imgs=[];try{imgs=parseImages(row.image_url||row.media_url)}catch(e){imgs=row.image_url?[row.image_url]:[]}
      if(row.media_url && imgs.indexOf(row.media_url)<0) imgs.unshift(row.media_url);
      if(row.thumb_url && imgs.indexOf(row.thumb_url)<0) imgs.push(row.thumb_url);
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))tags=[];
      if(tags.indexOf('video')<0)tags=tags.concat(['video']);
      var poster=(row.thumb_url&&!(typeof isVideoUrl==='function'&&isVideoUrl(row.thumb_url)))?publicMediaUrl(row.thumb_url):publicMediaUrl(((imgs||[]).filter(function(u){return u&&!(typeof isVideoUrl==='function'&&isVideoUrl(u))})[0]||''));
      var vsrc=publicMediaUrl((imgs||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||row.media_url||imgs[0]||'');
      var rowExp=0;
      try{
        if(row.expires_at) rowExp=new Date(row.expires_at).getTime();
        else if(row.expires) rowExp=Number(row.expires)||0;
        if(!isFinite(rowExp)) rowExp=0;
      }catch(e){rowExp=0}
      try{
        var xm=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};
        if(xm[row.id]&&Number(xm[row.id].expires)>rowExp) rowExp=Number(xm[row.id].expires);
      }catch(e){}
      imgs=(imgs||[]).map(function(u){return publicMediaUrl(u)}).filter(Boolean);
      vsrc=publicMediaUrl(vsrc);
      poster=publicMediaUrl(poster);
      // Gallery must be video-only; thumbnails stay in poster/thumb_url.
      var splitM=typeof splitVideoAndPoster==='function'?splitVideoAndPoster(imgs.concat(vsrc?[vsrc]:[])):{videos:vsrc?[vsrc]:[],posters:poster?[poster]:[]};
      vsrc=publicMediaUrl(splitM.videos[0]||vsrc||'');
      poster=publicMediaUrl(poster||splitM.posters[0]||'');
      var post=mapped||{id:row.id,user:row.username||row.user||'anon',title:row.title||'',desc:row.description||row.desc||'',tags:tags,created:row.created_at?new Date(row.created_at).getTime():Date.now(),expires:0,views:row.views||0,likes:row.likes_count||row.likes||0,image:vsrc,images:vsrc?[vsrc]:[],poster:poster,video:vsrc,media_url:vsrc||publicMediaUrl(row.media_url)||'',thumb_url:poster,media_type:'video',featuredUntil:0,_kind:'video',_cf:true};
      post._kind='video';
      post.media_type=post.media_type||'video';
      post.media_url=publicMediaUrl(post.media_url||row.media_url||vsrc);
      post.video=publicMediaUrl(post.video||vsrc);
      post.image=publicMediaUrl(post.image||vsrc);
      post.images=post.media_url?[post.media_url]:[];
      post.thumb_url=publicMediaUrl(post.thumb_url||poster);
      post.poster=publicMediaUrl(post.poster||poster);
      post.expires=0;
      try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(post)}catch(e){}
      try{
        var opt=row.optimized_url||parseOptTag(post.tags)||'';
        if(opt) post.optimized_url=opt;
      }catch(e){}
      // Videos stay permanent even if a legacy expires_at was stored.
      post.expires=0;
      function upsert(arr){
        arr=arr||[];
        var i=-1;
        for(var n=0;n<arr.length;n++){
          if(String(arr[n].id)===String(post.id)) i=n;
          else if(post.video && (arr[n].video===post.video || arr[n].image===post.video)) i=n;
        }
        if(i<0) arr.unshift(post);
        else {
          var cur=arr[i];
          cur.image=cur.image||post.image;
          cur.video=cur.video||post.video;
          cur.poster=cur.poster||post.poster;
          cur.images=(post.images&&post.images.length)?post.images:cur.images;
          // Keep gallery video-only if a legacy thumb snuck into images[].
          try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(cur)}catch(e){}
          cur.tags=post.tags||cur.tags;
          cur._kind='video';
          cur.expires=0;
        }
        return arr;
      }
      posts=upsert(posts);
      window.normalFeedPosts=upsert(window.normalFeedPosts||[]);
      // Keep the dedicated video cache in sync so Videos + GoonTok see publishes instantly.
      try{window.__videoCache=upsert(window.__videoCache||[])}catch(e){}
    }
    function sbRowToVideoRow(row){
      if(!row||row.id==null)return null;
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))tags=[];
      var imgs=[];
      try{imgs=parseImages(row.image_url||row.media_url||'')}catch(e){imgs=row.image_url?[row.image_url]:[]}
      try{
        // Albums often stash mp4s only in album: tags / @@ALBUM@@ markers.
        if(typeof unpackAlbumTags==='function') unpackAlbumTags(tags).forEach(function(u){if(u&&imgs.indexOf(u)<0)imgs.push(u)});
        if(typeof extractAlbumMarker==='function') extractAlbumMarker(row.description||row.desc||'').forEach(function(u){if(u&&imgs.indexOf(u)<0)imgs.push(u)});
      }catch(e){}
      imgs=(imgs||[]).map(function(u){return publicMediaUrl(u)}).filter(Boolean);
      var vsrc=(imgs||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||'';
      if(!vsrc && row.media_url && isVideoUrl(publicMediaUrl(row.media_url))) vsrc=publicMediaUrl(row.media_url);
      if(!vsrc) return null;
      if(tags.indexOf('video')<0) tags=tags.concat(['video']);
      var poster=publicMediaUrl((imgs||[]).filter(function(u){return u&&!isVideoUrl(u)})[0]||row.thumb_url||'');
      // Never echo the packed [video,thumb] JSON back into image_url — video URL only.
      return {
        id:row.id,
        username:row.username||row.user||'anon',
        title:row.title||'',
        description:row.description||row.desc||'',
        tags:tags,
        image_url:vsrc,
        media_url:vsrc,
        thumb_url:poster,
        optimized_url:row.optimized_url||'',
        media_type:'video',
        created_at:row.created_at||Date.now(),
        expires_at:null,
        views:row.views||0,
        likes_count:row.likes_count||row.likes||0
      };
    }
    async function fetchVideoPosts(){
      if(window.__vidFetchP && Date.now()-(window.__vidFetchAt||0)<15000) return window.__vidFetchP;
      window.__vidFetchAt=Date.now();
      window.__vidFetchP=(async function(){
      try{
        // Playback files are on Cloudflare R2. CF D1 /feed?type=video is empty
        // (POST /posts broken) — catalog is Supabase image_url → R2/worker keys.
        // Prefer same-origin /api/videos (rewrites worker /media to R2).
        var serverIds={};
        function ingestSbVideoRows(rows){
          (rows||[]).forEach(function(row){
            var v=sbRowToVideoRow(row);
            if(!v)return;
            serverIds[String(v.id)]=true;
            mergeVideoRow(v);
          });
        }
        // Prefer /api/videos (already scans SB). Only fan out extra REST when the catalog is thin.
        // posts.media_url does NOT exist — never put it in filters (400 kills the scan
        // and Videos/GoonTok shrink to ~1–2 tagged leftovers).
        var sbHeaders={
          apikey:SUPABASE_KEY,
          Authorization:'Bearer '+SUPABASE_KEY,
          Accept:'application/json'
        };
        var sbCols='id,username,title,tags,image_url,created_at,expires_at,views,likes_count';
        async function sbRestGet(path){
          for(var attempt=0;attempt<2;attempt++){
            try{
              var r=await fetchWithTimeout(SUPABASE_URL+path,{headers:sbHeaders,cache:'no-store'},9000);
              if(r&&r.ok){
                var j=await r.json();
                return Array.isArray(j)?j:[];
              }
              if(r&&(r.status===522||r.status===520||r.status===500||r.status===429)){
                await new Promise(function(res){setTimeout(res,400*(attempt+1))});
                continue;
              }
              return [];
            }catch(e){
              if(attempt>=1) return [];
              await new Promise(function(res){setTimeout(res,400*(attempt+1))});
            }
          }
          return [];
        }
        function countServerIds(){
          var n=0;try{Object.keys(serverIds).forEach(function(){n++})}catch(e){}
          return n;
        }
        // PRIMARY: *.mp4* works (~78 rows / <1s). *http%.mp4% / */media% currently 500.
        var primaryMp4='/rest/v1/posts?select='+sbCols+'&image_url=ilike.*.mp4*&order=created_at.desc&limit=100';
        try{
          var raced=await Promise.all([
            fetchWithTimeout('/api/videos',{cache:'no-store'},12000)
              .then(function(r){return r&&r.ok?r.json():null})
              .catch(function(){return null}),
            sbRestGet(primaryMp4)
          ]);
          if(raced[0]&&Array.isArray(raced[0].posts)&&raced[0].posts.length){
            ingestSbVideoRows(raced[0].posts);
          }
          ingestSbVideoRows(raced[1]||[]);
        }catch(e){console.warn('api/primary video race',e)}

        // CF feeds are often empty — never block catalog on them.
        try{
          Promise.resolve(fetchCfFeed('video', 50)).then(function(cf){
            (cf||[]).forEach(function(row){
              if(!row||row.id==null)return;
              if(row.media_type==='video' || (typeof isVideoPost==='function' && isVideoPost(row)) ||
                 (typeof isVideoUrl==='function' && (isVideoUrl(row.media_url)||isVideoUrl(row.video)||isVideoUrl(row.image)))){
                serverIds[String(row.id)]=true;
                try{mergeVideoRow(row.username!=null?row:{
                  id:row.id,username:row.user,title:row.title,description:row.desc,tags:row.tags,
                  media_url:row.media_url||row.video||row.image,thumb_url:row.thumb_url||row.poster,
                  media_type:'video',created_at:row.created,expires_at:row.expires?new Date(row.expires).toISOString():null,
                  views:row.views,likes_count:row.likes
                })}catch(e){}
              }
            });
          }).catch(function(){});
        }catch(e){}

        // Skip duplicate webm/mov/tag + supabase-js triple query when primary catalog is healthy.
        var gotPrimary=countServerIds();
        if(gotPrimary<24){
          try{
            var sbPaths=[
              '/rest/v1/posts?select='+sbCols+'&image_url=ilike.*.webm*&order=created_at.desc&limit=40',
              '/rest/v1/posts?select='+sbCols+'&image_url=ilike.*.mov*&order=created_at.desc&limit=40',
              '/rest/v1/posts?select='+sbCols+'&tags=cs.%7Bvideo%7D&order=created_at.desc&limit=80',
              '/rest/v1/posts?select='+sbCols+'&tags=cs.%7Bgoontok%7D&order=created_at.desc&limit=80'
            ];
            var sbRest=await Promise.all(sbPaths.map(sbRestGet));
            sbRest.forEach(ingestSbVideoRows);
            if(countServerIds()<8){
              ingestSbVideoRows(await sbRestGet(primaryMp4));
            }
          }catch(e){console.warn('sb video rest batch',e)}
          if(sb && countServerIds()<24){
            try{
              var sbColsJs='id,username,title,tags,image_url,created_at,expires_at,views,likes_count';
              var sbJs=await Promise.all([
                sb.from('posts').select(sbColsJs).ilike('image_url','%.mp4%').order('created_at',{ascending:false}).limit(100),
                sb.from('posts').select(sbColsJs).contains('tags',['video']).order('created_at',{ascending:false}).limit(80),
                sb.from('posts').select(sbColsJs).contains('tags',['goontok']).order('created_at',{ascending:false}).limit(80)
              ].map(function(p){
                return Promise.resolve(p).then(function(r){return (r&&!r.error&&r.data)||[]}).catch(function(){return []});
              }));
              sbJs.forEach(ingestSbVideoRows);
            }catch(e){}
          }
        }

        try{
          var current=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
          current=current.filter(function(p){
            if(!p||!p.id)return false;
            if(isDeletedId(p.id))return false;
            if(p.media_url && typeof isVideoUrl==='function' && !isVideoUrl(p.media_url) && !isVideoUrl(p.image||'')) return false;
            return true;
          });
          current.forEach(function(p){
            try{mergeVideoRow({
              id:p.id,username:p.user,title:p.title,description:p.desc,tags:p.tags||['video'],
              media_url:p.media_url||p.video||p.image,thumb_url:p.thumb_url||p.poster,
              media_type:'video',created_at:p.created,expires_at:p.expires?new Date(p.expires).toISOString():null,
              views:p.views,likes_count:p.likes
            })}catch(e){}
          });
          localStorage.setItem('rs_videos',JSON.stringify(current.slice(0,200)));
        }catch(e){}

        try{
          posts=(posts||[]).filter(function(p){return !isDeletedId(p.id)});
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return !isDeletedId(p.id)});
          window.__videoCache=(window.__videoCache||[]).filter(function(p){return !isDeletedId(p.id)});
        }catch(e){}
      }catch(e){
        console.warn('cf videos',e);
      }

      try{
        rememberVideos((posts||[]).filter(function(p){return !isDeletedId(p.id)&&isVideoPost(p)}));
      }catch(e){}
      // Rebuild video cache so Videos grid + GoonTok see the full Supabase set
      try{
        var rebuilt=collectVideos();
        window.__videoCache=(rebuilt||[]).map(function(it){return it.p}).filter(Boolean);
        // Newest first for TikTok-style discovery
        window.__videoCache.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
      }catch(e){}
      })();
      return window.__vidFetchP;
    }
    window.fetchVideoPosts=fetchVideoPosts;
    window.collectVideos=collectVideos;

    function renderVideos(){
      var box=document.getElementById('videos-grid');
      fetchVideoPosts().then(function(){drawVideoGrid()});
      drawVideoGrid();
    }
    function drawVideoGrid(){
      var box=document.getElementById('videos-grid');
      var q=((document.getElementById('videos-search')||{}).value||'').toLowerCase().trim();
      var list=collectVideos();
      var g=window.__videoFilter||'views';
      if(g==='man'||g==='woman'||g==='trans'||g==='other')list=list.filter(function(it){
        var tags=(it.p&&it.p.tags)||[];
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
        return (tags.join(' ')+' '+(it.p.title||'')).toLowerCase().indexOf(g)>=0;
      });
      if(g==='new'){
        list=list.slice().sort(function(a,b){return (Number(b.p&&b.p.created)||0)-(Number(a.p&&a.p.created)||0)});
      }else if(g==='trending'){
        list=list.slice().sort(function(a,b){
          var pa=a.p||{}, pb=b.p||{};
          var ageA=Math.max(1,(Date.now()-(Number(pa.created)||0))/3600000);
          var ageB=Math.max(1,(Date.now()-(Number(pb.created)||0))/3600000);
          var sa=((Number(pa.views)||0)*0.4+(Number(pa.likes)||0)*8)/Math.pow(ageA/12,0.7);
          var sb=((Number(pb.views)||0)*0.4+(Number(pb.likes)||0)*8)/Math.pow(ageB/12,0.7);
          if(sb!==sa) return sb-sa;
          return (Number(pb.created)||0)-(Number(pa.created)||0);
        });
      }else{
        // Most Viewed (default catalog sort)
        list=list.slice().sort(function(a,b){
          var va=Number(a.p&&a.p.views)||0, vb=Number(b.p&&b.p.views)||0;
          if(vb!==va) return vb-va;
          return (Number(b.p&&b.p.created)||0)-(Number(a.p&&a.p.created)||0);
        });
      }
      if(q)list=list.filter(function(it){
        var p=it.p||{};
        return (String(p.title||'')+' '+String(p.user||'')+' '+String((p.tags||[]).join(' '))).toLowerCase().indexOf(q)>=0;
      });
      if(box)box.innerHTML=list.length?list.map(function(it){return videoCard(it,false)}).join(''):'<div class="empty" style="grid-column:1/-1">No videos yet. Upload a clip (max 100 MB).</div>';
      try{prefetchAvatars(list.map(function(it){return it.p}))}catch(e){}
      try{bindImpressions('videos')}catch(e){}
      renderHomeVideos();
      var up=document.getElementById('video-upload');
      if(up && !up._bound){up._bound=1;up.onchange=function(e){startVideoPost(e)}}
    }
