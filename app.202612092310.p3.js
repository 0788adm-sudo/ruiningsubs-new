/* Ruinexpose app chunk 4/9 build 202612092310 */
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
            if(window.__pendingComposerPrefill||window.__pendingGamePublish||window.__activeGameTaskId){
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
      // Prefer the already-assigned progressive task so routing matches task type
      // (comments / confess / self-confirm / PIN / media proof).
      try{
        var existingRou=playId?findGameTaskBySession('roulette', playId):null;
        if(!existingRou && window.__activeGameTaskId) existingRou=findGameTask(window.__activeGameTaskId);
        if(!existingRou && (opt.confession||String(opt.loss_task||'')==='confess_something')){
          // Recover confess task from pending roulette list if session lookup missed.
          var pendConfess=pendingRouletteTasks().filter(function(t){
            return t && isConfessSomethingLossTask(t) && String(t.status)!=='completed';
          });
          if(pendConfess.length) existingRou=pendConfess[0];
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
      var challengeId=window.__pendingRouletteChallengeId||(window.__rouletteAccepted&&window.__rouletteAccepted.challengeId)||opt.loss_task||null;
      var rouPublishOpts={
        gameId:'roulette',
        sessionId:playId||('roulette_'+Date.now()),
        challengeId:challengeId,
        title:cleanTitle || 'Roulette task',
        desc:caption,
        instructions:caption,
        badge:'roulette',
        requireMedia:true,
        permanent:!!(opt.permanent||opt.deletion_tier==='permanent'),
        free_delete:!!(opt.free_delete||opt.deletion_tier==='deletable'),
        deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':''))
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
      opts=opts||{};
      if(window.__rs_recovery || window.__rs_recovery_ui_ready) return false;
      try{if(typeof isRecoveryUrl==='function'&&isRecoveryUrl()) return false}catch(e){}
      if(!safetyNoticePageActive() && !opts.force) return false;
      if(window.__safetyNoticeBusy) return false;
      if(safetyNoticeVisible()) return true;
      window.__safetyNoticeBusy=true;
      try{
        var state=await safetyNoticeLoadState();
        var decision=safetyNoticeShouldShow(state, Date.now());
        window.__safetyNoticeState=decision.state;
        if(!decision.show && !opts.manual) return false;
        // One automatic campaign display attempt per page life (menu reopen is manual).
        if(window.__safetyNoticeShownThisLife && !opts.manual) return false;
        if(!opts.manual) window.__safetyNoticeShownThisLife=true;
        openSafetyNoticeModal({manual:!!opts.manual});
        if(!opts.manual){
          // Count this display immediately so refresh/navigation cannot repeat it.
          window.__safetyNoticeCountedOpen=true;
          try{await safetyNoticeRecordDisplay()}catch(eRec){}
        }
        return true;
      }catch(e){
        return false;
      }finally{
        window.__safetyNoticeBusy=false;
      }
    }
    function openSafetyNoticeFromMenu(){
      try{closeSideMenu()}catch(e){}
      openSafetyNoticeModal({manual:true});
    }
    function setupSafetyNoticePopup(){
      var modal=document.getElementById('modal-safety-notice');
      if(!modal||modal._snBound) return;
      modal._snBound=1;
      var dx=document.getElementById('safety-notice-close-x');
      if(dx) dx.onclick=function(ev){
        try{ev.preventDefault();ev.stopPropagation()}catch(e){}
        closeSafetyNoticeModal({});
      };
      modal.addEventListener('click',function(ev){
        if(ev.target===modal) closeSafetyNoticeModal({});
      });
      if(!window.__safetyNoticeVisBound){
        window.__safetyNoticeVisBound=1;
        document.addEventListener('visibilitychange',function(){
          if(!safetyNoticePageActive()) return;
          // On return visits after the 12h mark, show the next scheduled notice.
          setTimeout(function(){
            try{maybeShowSafetyNotice({force:false})}catch(e){}
          },400);
        });
      }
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
            try{
              restorePendingGameComposer();
              if(window.__pendingComposerPrefill || window.__pendingGamePublish || window.__activeGameTaskId){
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
        if(slug==='normal'||slug==='wall'||slug==='thewall'){ showPanel('wall'); return true; }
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
    function openVideoComposer(){
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      showPanel('video-post');
      var up=document.getElementById('video-upload');
      if(up && !up._bound){up._bound=1;up.onchange=function(e){startVideoPost(e)}}
    }
    window.openVideoComposer=openVideoComposer;
    window.__videoFilter='views';
    window.__vpGender='man';
    function setVideoFilter(g){
      g=String(g||'views');
      if(g==='all'||g==='recommended') g='views';
      window.__videoFilter=g;
      document.querySelectorAll('.vf').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-g')===window.__videoFilter)});
      renderVideos();
    }
    function setVpGender(g){
      window.__vpGender=g||'man';
      document.querySelectorAll('.vg').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-g')===window.__vpGender)});
    }
    function showVideoProgress(title,status,pct){
      pct=Math.max(0,Math.min(100,Number(pct)||0));
      var m=document.getElementById('video-upload-progress');
      if(m){m.classList.add('show');m.setAttribute('aria-hidden','false')}
      var t=document.getElementById('vup-title'),s=document.getElementById('vup-status');
      var f=document.getElementById('vup-fill'),p=document.getElementById('vup-percent');
      if(t)t.textContent=title||'Preparing video…';if(s)s.textContent=status||'Please wait';
      if(f)f.style.width=pct+'%';if(p)p.textContent=Math.round(pct)+'%';
      var box=document.getElementById('vp-inline-progress');
      if(box){
        box.style.display='block';
        var it=document.getElementById('vp-inline-title'),is=document.getElementById('vp-inline-status');
        var iff=document.getElementById('vp-inline-fill'),ip=document.getElementById('vp-inline-pct');
        if(it)it.textContent=title||'Uploading…';
        if(is)is.textContent=status||'Please wait';
        if(iff)iff.style.width=pct+'%';
        if(ip)ip.textContent=Math.round(pct)+'%';
      }
    }
    function updateVideoProgress(title,status,pct){showVideoProgress(title,status,pct)}
    function hideVideoProgress(){
      var m=document.getElementById('video-upload-progress');
      if(m){m.classList.remove('show');m.setAttribute('aria-hidden','true')}
    }
    function startVideoProgressTicker(from,to,duration){
      var start=Date.now(),timer=setInterval(function(){
        var pct=from+(to-from)*Math.min(1,(Date.now()-start)/duration);
        updateVideoProgress('Uploading video…','Sending your video securely',pct);
        if(pct>=to)clearInterval(timer);
      },180);
      return timer;
    }

    async function startVideoPost(e){
      var f=(e.target.files||[])[0];
      e.target.value='';
      if(!f)return;
      if(f.size>100*1024*1024){toast('Max 100 MB');return}

      // Do NOT transcode the video in the iPhone/browser.
      // That was the main source of freezes and failed publishes.
      window.__vpFile=f;
      window.__vpData=null;
      window.__vpPosterBlob=null;
      window.__vpPosterDataUrl='';

      showVideoProgress('Video ready','Making thumbnail · '+Math.max(1,Math.round(f.size/1024/1024))+' MB',8);
      try{
        if(window.__vpBlobUrl){try{URL.revokeObjectURL(window.__vpBlobUrl)}catch(err){}}
        var url=URL.createObjectURL(f);window.__vpBlobUrl=url;
        var prev=document.getElementById('vp-preview');
        if(prev)prev.innerHTML='<video src="'+url+'" controls playsinline preload="metadata" style="width:100%;max-height:240px;background:#111;border-radius:12px"></video>';
      }catch(err){}
      grabVideoPoster(f).then(function(shot){
        if(!shot){hideVideoProgress();toast('Video ready');return}
        window.__vpPosterBlob=shot;
        try{
          var r=new FileReader();
          r.onload=function(){
            window.__vpPosterDataUrl=r.result||'';
            var prev=document.getElementById('vp-preview');
            if(prev && window.__vpPosterDataUrl){
              var img=prev.querySelector('img.vp-thumb');
              if(!img){img=document.createElement('img');img.className='vp-thumb';img.style.cssText='width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-bottom:8px';prev.insertBefore(img,prev.firstChild)}
              img.src=window.__vpPosterDataUrl;
            }
          };
          r.readAsDataURL(shot);
        }catch(e){}
        hideVideoProgress();
        toast('Video ready');
      });
    }
    function safeCompressVideoFile(file,onProgress){
      // Kept as a compatibility helper for older callers, but never used
      // for the dedicated video publisher. Returning the original File is
      // intentional: transcoding on mobile is slow and unreliable.
      if(onProgress)try{onProgress(100)}catch(e){}
      return Promise.resolve(file);
    }
    function shrinkVideoFile(file){
      return new Promise(function(resolve){
        if(!file)return resolve(file);
        if(file.size<6*1024*1024)return resolve(file);
        var url=URL.createObjectURL(file);
        var v=document.createElement('video');
        v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;
        var done=false;
        function fail(){if(done)return;done=true;URL.revokeObjectURL(url);resolve(file)}
        v.onerror=fail;
        setTimeout(fail,25000);
        v.onloadeddata=function(){
          try{
            var w=v.videoWidth||640,h=v.videoHeight||360,max=480;
            if(w>max){h=Math.round(h*(max/w));w=max}
            var c=document.createElement('canvas');c.width=w;c.height=h;
            var ctx=c.getContext('2d');
            if(!c.captureStream||typeof MediaRecorder==='undefined')return fail();
            var stream=c.captureStream(12);
            var mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp8')?'video/webm;codecs=vp8':'video/webm';
            var rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:350000});
            var chunks=[];
            rec.ondataavailable=function(ev){if(ev.data&&ev.data.size)chunks.push(ev.data)};
            rec.onstop=function(){
              URL.revokeObjectURL(url);
              done=true;
              var blob=new Blob(chunks,{type:'video/webm'});
              if(blob.size<1000)return resolve(file);
              resolve(new File([blob],'clip.webm',{type:'video/webm'}));
            };
            rec.start(200);
            var t=0,dur=Math.min(isFinite(v.duration)?v.duration:20,60);
            function tick(){
              if(t>=dur){try{rec.stop()}catch(e){}return}
              try{v.currentTime=t}catch(e){}
              try{ctx.drawImage(v,0,0,w,h)}catch(e){}
              t+=1/12;
              setTimeout(tick,90);
            }
            tick();
          }catch(e){fail()}
        };
      });
    }
    function grabVideoPosterFromUrl(url){
      return new Promise(function(resolve){
        try{
          // Prefer Worker URL for canvas (CORS *). R2 public host has no ACAO → tainted canvas.
          var playUrl=typeof publicMediaUrl==='function'?publicMediaUrl(url):url;
          url=(typeof fetchableMediaUrl==='function'?fetchableMediaUrl(url):'')||playUrl;
          var v=document.createElement('video');
          v.muted=true;v.playsInline=true;v.preload='auto';
          // Try CORS first (Worker /media). If that fails, retry R2 without crossOrigin.
          var triedNoCors=false;
          function arm(cross, usePlay){
            try{if(cross)v.crossOrigin='anonymous';else v.removeAttribute('crossorigin')}catch(e){}
            try{v.src=usePlay?playUrl:url}catch(e){}
          }
          var done=false;
          function fail(){
            if(done)return;
            if(!triedNoCors){
              triedNoCors=true;
              arm(false, true);
              try{v.load()}catch(e){}
              return;
            }
            done=true;resolve(null);
          }
          setTimeout(fail,9000);
          v.onerror=fail;
          v.onloadeddata=function(){try{v.currentTime=Math.min(1.1,Math.max(0.4,(v.duration||2)*0.1))}catch(e){fail()}};
          v.onseeked=function(){
            if(done)return;
            try{
              var w=v.videoWidth||640,h=v.videoHeight||360,max=640;
              if(w>max){h=Math.round(h*(max/w));w=max}
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(v,0,0,w,h);
              c.toBlob(function(blob){done=true;resolve(blob&&blob.size>400?blob:null)},'image/jpeg',0.72);
            }catch(e){fail()}
          };
          arm(true, false);
        }catch(e){resolve(null)}
      });
    }
    function grabVideoPoster(file){
      return new Promise(function(resolve){
        try{
          var url=URL.createObjectURL(file);
          var v=document.createElement('video');
          v.muted=true;v.playsInline=true;v.preload='auto';
          v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
          v.src=url;
          var done=false;
          function finish(blob){
            if(done)return;done=true;
            try{URL.revokeObjectURL(url)}catch(e){}
            resolve(blob&&blob.size>400?blob:null);
          }
          function snap(){
            if(done)return;
            try{
              var w=v.videoWidth||640,h=v.videoHeight||360,max=720;
              if(!w||!h)return false;
              if(w>max){h=Math.round(h*(max/w));w=max}
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(v,0,0,w,h);
              c.toBlob(function(blob){finish(blob)},'image/jpeg',0.78);
              return true;
            }catch(e){return false}
          }
          function seekBit(){
            try{
              var d=isFinite(v.duration)&&v.duration>0?v.duration:2;
              v.currentTime=Math.min(0.35, Math.max(0.05, d*0.04));
            }catch(e){snap()}
          }
          v.onerror=function(){finish(null)};
          v.onloadedmetadata=seekBit;
          v.onloadeddata=function(){if(!snap())seekBit()};
          v.onseeked=function(){snap()};
          v.oncanplay=function(){if(v.videoWidth)snap()};
          try{var p=v.play();if(p&&p.then)p.then(function(){try{v.pause()}catch(e){}seekBit()}).catch(function(){seekBit()})}catch(e){seekBit()}
          setTimeout(function(){if(!done){if(!snap())finish(null)}},8000);
        }catch(e){resolve(null)}
      });
    }
    // MP4 Fast Start remux (equivalent to: ffmpeg -c copy -movflags +faststart).
    // Detects moov-at-end, relocates moov before mdat, no recompress / quality loss.
    function __mp4ReadU32(u8, off){return ((u8[off]<<24)|(u8[off+1]<<16)|(u8[off+2]<<8)|u8[off+3])>>>0}
    function __mp4WriteU32(u8, off, val){val=val>>>0;u8[off]=(val>>>24)&255;u8[off+1]=(val>>>16)&255;u8[off+2]=(val>>>8)&255;u8[off+3]=val&255}
    function __mp4ReadU64(u8, off){return __mp4ReadU32(u8,off)*4294967296+__mp4ReadU32(u8,off+4)}
    function __mp4WriteU64(u8, off, val){__mp4WriteU32(u8,off,Math.floor(val/4294967296)>>>0);__mp4WriteU32(u8,off+4,val>>>0)}
    function __mp4TypeAt(u8, off){return String.fromCharCode(u8[off],u8[off+1],u8[off+2],u8[off+3])}
    function inspectMp4Buffer(buf){
      try{
        var u8=buf instanceof Uint8Array?buf:new Uint8Array(buf);
        if(!u8||u8.length<16) return {ok:false,reason:'too_small',faststart:false};
        var boxes=[], offset=0;
        while(offset+8<=u8.length){
          var size=__mp4ReadU32(u8,offset), type=__mp4TypeAt(u8,offset+4), header=8;
          if(size===1){if(offset+16>u8.length)break;size=__mp4ReadU64(u8,offset+8);header=16}
          else if(size===0) size=u8.length-offset;
          if(size<header||offset+size>u8.length)break;
          boxes.push({type:type,offset:offset,size:size,header:header});
          offset+=size;
        }
        var moov=null,mdat=null;
        for(var i=0;i<boxes.length;i++){
          if(boxes[i].type==='moov'&&!moov) moov=boxes[i];
          if(boxes[i].type==='mdat'&&!mdat) mdat=boxes[i];
        }
        return {ok:!!(moov&&mdat),reason:(!moov?'no_moov':(!mdat?'no_mdat':'ok')),boxes:boxes,moov:moov,mdat:mdat,faststart:!!(moov&&mdat&&moov.offset<mdat.offset),size:u8.length,u8:u8};
      }catch(e){return {ok:false,reason:'parse_error',faststart:false}}
    }
    function __mp4PatchChunkOffsets(moov, delta){
      if(!delta) return moov;
      var out=new Uint8Array(moov.length); out.set(moov);
      var stack=[{start:8,end:out.length}];
      while(stack.length){
        var cur=stack.pop(), i=cur.start;
        while(i+8<=cur.end){
          var size=__mp4ReadU32(out,i), typ=__mp4TypeAt(out,i+4), hdr=8;
          if(size===1){if(i+16>cur.end)break;size=__mp4ReadU64(out,i+8);hdr=16}
          else if(size===0) size=cur.end-i;
          if(size<hdr||i+size>cur.end)break;
          if(typ==='trak'||typ==='mdia'||typ==='minf'||typ==='stbl'||typ==='edts') stack.push({start:i+hdr,end:i+size});
          else if(typ==='stco'){
            var n=__mp4ReadU32(out,i+hdr+4), p=i+hdr+8;
            for(var s=0;s<n&&p+4<=i+size;s++,p+=4) __mp4WriteU32(out,p,__mp4ReadU32(out,p)+delta);
          }else if(typ==='co64'){
            var n64=__mp4ReadU32(out,i+hdr+4), q=i+hdr+8;
            for(var c=0;c<n64&&q+8<=i+size;c++,q+=8) __mp4WriteU64(out,q,__mp4ReadU64(out,q)+delta);
          }
          i+=size;
        }
      }
      return out;
    }
    function remuxMp4FastStartBuffer(buf){
      var info=inspectMp4Buffer(buf);
      if(!info.ok) return {ok:false,changed:false,buffer:info.u8||null,error:info.reason||'bad_mp4'};
      if(info.faststart) return {ok:true,changed:false,buffer:info.u8,info:info};
      var u8=info.u8, boxes=info.boxes, moovBox=info.moov;
      var head=[], tail=[], seenMdat=false;
      for(var j=0;j<boxes.length;j++){
        var bx=boxes[j];
        if(bx.type==='moov') continue;
        if(bx.type==='mdat') seenMdat=true;
        if(!seenMdat) head.push(bx); else tail.push(bx);
      }
      var moovBytes=u8.subarray(moovBox.offset, moovBox.offset+moovBox.size);
      var patched=__mp4PatchChunkOffsets(moovBytes, moovBox.size);
      var out=new Uint8Array(u8.length), o=0;
      for(var a=0;a<head.length;a++){out.set(u8.subarray(head[a].offset,head[a].offset+head[a].size),o);o+=head[a].size}
      out.set(patched,o); o+=patched.length;
      for(var t=0;t<tail.length;t++){out.set(u8.subarray(tail[t].offset,tail[t].offset+tail[t].size),o);o+=tail[t].size}
      if(o!==u8.length) return {ok:false,changed:false,buffer:u8,error:'size_mismatch'};
      var check=inspectMp4Buffer(out);
      if(!check.ok||!check.faststart) return {ok:false,changed:false,buffer:u8,error:'validate_failed'};
      return {ok:true,changed:true,buffer:out,info:check};
    }
    async function ensureMp4FastStart(file, opts){
      // opts.silent: background optimize must NEVER show the upload progress modal
      // (same ghost-UI leak that compressVideoForUpload already guards against).
      opts=opts||{};
      var showUi=!!opts.showProgress || (!opts.silent && !!window.__publishingVideo);
      try{
        if(!file) return file;
        var name=String(file.name||'').toLowerCase();
        var type=String(file.type||'').toLowerCase();
        var isMp4=(type.indexOf('mp4')>=0)||/\.mp4$/i.test(name)||/\.m4v$/i.test(name);
        if(!isMp4) return file;
        // Skip huge in-browser remux to avoid iPhone OOM; R2 Range still plays moov-at-end.
        if(file.size>55*1024*1024) return file;
        if(showUi){
          try{if(typeof updateVideoProgress==='function') updateVideoProgress('Preparing video…','Fast Start remux (no quality loss)',10)}catch(e){}
        }
        var ab=await file.arrayBuffer();
        var before=inspectMp4Buffer(ab);
        if(!before.ok) return file;
        if(before.faststart){ file.__rsFastStart=1; return file; }
        var remuxed=remuxMp4FastStartBuffer(ab);
        if(!remuxed.ok||!remuxed.changed||!remuxed.buffer){
          // Keep original intact — never publish a broken processed file.
          return file;
        }
        var out=new File([remuxed.buffer], file.name||('gt_'+Date.now()+'.mp4'), {type:file.type||'video/mp4'});
        out.__rsFastStart=1;
        try{if(file.__rsOptimized) out.__rsOptimized=1}catch(e){}
        return out;
      }catch(e){
        console.warn('faststart skip', e);
        return file;
      }
    }
    window.inspectMp4Buffer=inspectMp4Buffer;
    window.remuxMp4FastStartBuffer=remuxMp4FastStartBuffer;
    window.ensureMp4FastStart=ensureMp4FastStart;
    async function persistVthumbForPost(postId, posterUrl){
      try{
        if(!postId||!posterUrl) return false;
        if(typeof isVideoUrl==='function' && isVideoUrl(posterUrl)) return false;
        var list=(window.__videoCache||[]).concat(posts||[]);
        var post=null;
        for(var i=0;i<list.length;i++){ if(String(list[i].id)===String(postId)){ post=list[i]; break; } }
        var tags=(post&&post.tags)||[];
        if(typeof tags==='string'){ try{tags=JSON.parse(tags)}catch(e){tags=[]} }
        if(!Array.isArray(tags)) tags=[];
        if(typeof withVthumbTag==='function') tags=withVthumbTag(tags, posterUrl);
        if(post){ post.tags=tags; post.poster=posterUrl; post.thumb_url=posterUrl; }
        if(typeof patchCfPost==='function'){
          await patchCfPost(postId, {tags:tags, thumb_url:posterUrl});
          return true;
        }
      }catch(e){}
      return false;
    }
    // Controlled recovery for old posts missing vthumb: at most one durable upload at a time,
    // only from an already-decoded main player frame (never a full remote download).
    window.__gtVthumbPersist=window.__gtVthumbPersist||{};
    async function maybePersistPosterFromActivePlayer(v, src){
      try{
        var id=v&&(v.getAttribute('data-gid')||'');
        if(!id||!src) return;
        if(window.__gtVthumbPersist[id]) return;
        var existing=typeof videoPosterOf==='function'?videoPosterOf(null, src):'';
        if(existing && String(existing).indexOf('http')===0) return;
        var data=typeof capturePosterFromVideoEl==='function'?capturePosterFromVideoEl(v, src):'';
        if(!data||data.indexOf('data:')!==0) return;
        window.__gtVthumbPersist[id]=1;
        var blob=await (await fetch(data)).blob();
        if(!blob||blob.size<400){ delete window.__gtVthumbPersist[id]; return; }
        var thumbFile=new File([blob],'vthumb_'+id+'_'+Date.now()+'.jpg',{type:'image/jpeg'});
        var url='';
        try{ if(typeof uploadCfFile==='function') url=await uploadCfFile(thumbFile); }catch(e){}
        if(!url){ delete window.__gtVthumbPersist[id]; return; }
        cacheVideoPosterUrl(src, url);
        await persistVthumbForPost(id, url);
      }catch(e){ try{delete window.__gtVthumbPersist[id]}catch(e2){} }
    }
    window.maybePersistPosterFromActivePlayer=maybePersistPosterFromActivePlayer;
    window.persistVthumbForPost=persistVthumbForPost;

    async function compressVideoForUpload(file, opts){
      // Best-effort mobile-friendly re-encode for huge originals (keeps payments/publish flow intact).
      // CRITICAL: never publish a recompressed clip that drops/kills the audio track.
      // Prior MediaRecorder path muted the source element → MediaElementSource went silent after
      // ~1–2s (or entirely), which matched "audio disappears after 2 seconds" on Wall/Feed.
      // Prefer returning the original (Fast Start remux preserves AAC/audio bit-exact) unless
      // we can verify the output kept a live audio track for the full duration.
      // opts.silent: background optimize must NEVER show the upload progress modal.
      opts=opts||{};
      var showUi=!!opts.showProgress || (!opts.silent && !!window.__publishingVideo);
      function prog(title,status,pct){
        if(!showUi)return;
        try{if(typeof updateVideoProgress==='function') updateVideoProgress(title,status,pct)}catch(e){}
      }
      try{
        if(!file||file.size<18*1024*1024)return file;
        if(typeof MediaRecorder==='undefined')return file;
        var url=URL.createObjectURL(file);
        var v=document.createElement('video');
        // Must NOT stay muted — muted elements feed silence into MediaElementSource.
        v.muted=false;v.volume=0.0001;v.playsInline=true;v.src=url;
        await new Promise(function(res,rej){
          v.onloadedmetadata=function(){res()};
          v.onerror=function(){rej(new Error('meta'))};
          setTimeout(function(){rej(new Error('meta timeout'))},8000);
        });
        var inputHasAudio=false;
        try{
          // captureStream exposes tracks when the element has decoded an audio stream.
          if(typeof v.captureStream==='function'){
            var probe=v.captureStream();
            inputHasAudio=!!(probe&&probe.getAudioTracks&&probe.getAudioTracks().length);
            try{probe.getTracks().forEach(function(t){t.stop()})}catch(e){}
          }
        }catch(e){}
        // Heuristic: most phone camera uploads include audio; assume yes unless proven empty.
        if(!inputHasAudio) inputHasAudio=true;
        var maxW=720;
        var vw=v.videoWidth||720, vh=v.videoHeight||1280;
        var w=vw, h=vh;
        if(w>maxW){h=Math.round(h*(maxW/w));w=maxW}
        var canvas=document.createElement('canvas');
        canvas.width=w;canvas.height=h;
        var ctx=canvas.getContext('2d');
        if(!v.captureStream && !canvas.captureStream){URL.revokeObjectURL(url);return file}
        var stream=canvas.captureStream?canvas.captureStream(24):null;
        if(!stream){URL.revokeObjectURL(url);return file}
        var audioOk=false;
        var aCtx=null;
        try{
          aCtx=new (window.AudioContext||window.webkitAudioContext)();
          try{ if(aCtx.state==='suspended') await aCtx.resume(); }catch(e){}
          var srcNode=aCtx.createMediaElementSource(v);
          var dest=aCtx.createMediaStreamDestination();
          // Do NOT connect to aCtx.destination (avoids speaker feedback / ducking).
          srcNode.connect(dest);
          var aTracks=dest.stream.getAudioTracks?dest.stream.getAudioTracks():[];
          if(aTracks&&aTracks.length){
            aTracks.forEach(function(t){stream.addTrack(t)});
            audioOk=true;
          }
        }catch(e){ audioOk=false; }
        // If we cannot attach a real audio track, keep the original file intact
        // (Fast Start remux still runs later and preserves AAC/audio fully).
        if(inputHasAudio && !audioOk){
          try{URL.revokeObjectURL(url)}catch(e){}
          try{ if(aCtx) aCtx.close(); }catch(e){}
          return file;
        }
        var mime='';
        // Prefer codecs that keep an audio stream. Avoid bare video/webm / video/mp4
        // that some engines accept as video-only.
        ['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/mp4'].forEach(function(m){
          if(!mime && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime=m;
        });
        if(!mime){URL.revokeObjectURL(url);try{if(aCtx)aCtx.close()}catch(e){}return file}
        // If the only supported mime has no audio codec token and input has audio, skip.
        if(inputHasAudio && /webm/i.test(mime) && !/opus|vorbis/i.test(mime)){
          URL.revokeObjectURL(url);try{if(aCtx)aCtx.close()}catch(e){}return file;
        }
        var chunks=[];
        var rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1800000});
        rec.ondataavailable=function(ev){if(ev.data&&ev.data.size)chunks.push(ev.data)};
        var done=new Promise(function(res){rec.onstop=function(){res()}});
        prog('Compressing video…','Making a mobile-friendly copy (keeping audio)',12);
        rec.start(250);
        v.playbackRate=1;
        await v.play().catch(function(){});
        // Keep element unmuted for the audio graph; tiny volume avoids speaker bleed.
        try{v.muted=false;v.volume=0.0001}catch(e){}
        var draw=function(){
          if(v.paused||v.ended)return;
          ctx.drawImage(v,0,0,w,h);
          requestAnimationFrame(draw);
        };
        draw();
        var fullMs=Math.min(90000, (v.duration||30)*1000+500);
        await new Promise(function(res){
          v.onended=function(){res()};
          setTimeout(function(){try{v.pause()}catch(e){}res()}, fullMs);
        });
        try{rec.stop()}catch(e){}
        await done;
        try{URL.revokeObjectURL(url)}catch(e){}
        try{ if(aCtx) aCtx.close(); }catch(e){}
        if(!chunks.length)return file;
        var blob=new Blob(chunks,{type:mime});
        if(blob.size<50000 || blob.size>file.size*0.98)return file;
        // Verify the recompressed clip still has an audio track when the source did.
        if(inputHasAudio){
          var kept=false;
          try{
            var checkUrl=URL.createObjectURL(blob);
            var cv=document.createElement('video');
            cv.muted=true;cv.preload='metadata';cv.src=checkUrl;
            await new Promise(function(res){
              var to=setTimeout(function(){res()},5000);
              cv.onloadedmetadata=function(){clearTimeout(to);res()};
              cv.onerror=function(){clearTimeout(to);res()};
            });
            try{
              if(typeof cv.captureStream==='function'){
                try{await cv.play()}catch(e){}
                var cs=cv.captureStream();
                kept=!!(cs&&cs.getAudioTracks&&cs.getAudioTracks().length);
                try{cv.pause()}catch(e){}
                try{cs.getTracks().forEach(function(t){t.stop()})}catch(e){}
              }
            }catch(e){}
            try{URL.revokeObjectURL(checkUrl)}catch(e){}
          }catch(e){kept=false}
          if(!kept){
            console.warn('video compress discarded — output missing audio track');
            return file;
          }
        }
        var ext=mime.indexOf('webm')>=0?'webm':'mp4';
        prog('Compression done','Uploading optimized clip',28);
        var outFile=new File([blob],'gt_'+Date.now()+'.'+ext,{type:mime});
        outFile.__rsOptimized=1;
        return outFile;
      }catch(e){
        console.warn('video compress skip',e);
        return file;
      }
    }
    async function uploadRawVideo(file){
      if(!file){window.__vpErr='No storage';return null}
      window.__vpWasOptimized=false;
      window.__vpFastStart=false;
      try{
        var before=file;
        file=await compressVideoForUpload(file);
        if(file&&file.__rsOptimized) window.__vpWasOptimized=true;
        if(file!==before && file&&file.size<before.size) window.__vpWasOptimized=true;
      }catch(e){}
      try{
        // Fast Start remux before publish — moov at front, no recompress.
        var preFs=file;
        file=await ensureMp4FastStart(file);
        if(file&&file.__rsFastStart) window.__vpFastStart=true;
        // Validate remuxed bytes before upload; never publish a broken processed file.
        if(file && file!==preFs){
          var probe=await file.arrayBuffer();
          var info=inspectMp4Buffer(probe);
          if(!info.ok || !info.faststart){
            console.warn('faststart validation failed — uploading original');
            file=preFs;
            window.__vpFastStart=false;
          }else{
            // Re-wrap once after validation read (arrayBuffer consumed on some engines).
            file=new File([probe], preFs.name||file.name||('gt_'+Date.now()+'.mp4'), {type:file.type||'video/mp4'});
            file.__rsFastStart=1;
            if(preFs.__rsOptimized) file.__rsOptimized=1;
          }
        }
      }catch(e){console.warn('faststart',e)}
      try{
        var cfUrl=await uploadCfFile(file);
        if(cfUrl)return cfUrl;
      }catch(e){console.warn('cf upload',e)}
      if(!sb){window.__vpErr='No storage';return null}

      var buckets=['videos','posts'];
      var type=String(file.type||'').toLowerCase();
      var name=String(file.name||'').toLowerCase();
      var ext='mp4';
      if(type.indexOf('webm')>=0 || /\.webm$/i.test(name)) ext='webm';
      else if(type.indexOf('quicktime')>=0 || /\.mov$/i.test(name)) ext='mov';
      else if(type.indexOf('mp4')>=0 || /\.mp4$/i.test(name)) ext='mp4';

      // Unique path = no CDN overwrite/stale-cache problem.
      var path='pe_'+Date.now()+'_'+Math.random().toString(36).slice(2,8)+'_v.'+ext;
      var ctype=file.type || (ext==='webm'?'video/webm':ext==='mov'?'video/quicktime':'video/mp4');

      // Supabase recommends TUS for files >6 MB because it is resumable and
      // exposes real progress events. It also resumes after interruptions.
      async function tusUpload(bucket){
        if(!window.tus || !window.tus.Upload) throw new Error('Resumable uploader unavailable');

        var sessRes=await sbAuthTimeout(sb.auth.getSession(),8000);
        var session=sessRes&&sessRes.data&&sessRes.data.session;
        if(!session||!session.access_token) throw new Error('Session expired. Log in again.');

        var projectId=String(SUPABASE_URL||'').replace(/^https?:\/\//,'').split('.')[0];
        if(!projectId) throw new Error('Supabase project not found');

        var endpoint='https://'+projectId+'.storage.supabase.co/storage/v1/upload/resumable';

        return new Promise(function(resolve,reject){
          var upload=new tus.Upload(file,{
            endpoint:endpoint,
            retryDelays:[0,3000,5000,10000,20000],
            headers:{
              authorization:'Bearer '+session.access_token,
              'x-upsert':'true'
            },
            uploadDataDuringCreation:true,
            removeFingerprintOnSuccess:true,
            metadata:{
              bucketName:bucket,
              objectName:path,
              contentType:ctype,
              cacheControl:'31536000'
            },
            chunkSize:6*1024*1024,
            onError:function(err){
              reject(err||new Error('Upload failed'));
            },
            onProgress:function(bytesUploaded,bytesTotal){
              var pct=bytesTotal?((bytesUploaded/bytesTotal)*100):0;
              updateVideoProgress(
                'Uploading video…',
                Math.round(bytesUploaded/1024/1024)+' / '+Math.max(1,Math.round(bytesTotal/1024/1024))+' MB · resumable',
                pct
              );
            },
            onSuccess:function(){
              resolve(true);
            }
          });

          upload.findPreviousUploads().then(function(previousUploads){
            if(previousUploads&&previousUploads.length){
              upload.resumeFromPreviousUpload(previousUploads[0]);
            }
            upload.start();
          }).catch(reject);
        });
      }

      var last='Upload failed';
      // Prefer the videos bucket. Fall back to posts only if that bucket is not writable.
      for(var b=0;b<buckets.length;b++){
        try{
          updateVideoProgress('Connecting…','Opening resumable upload',0);
          await tusUpload(buckets[b]);
          var pub=sb.storage.from(buckets[b]).getPublicUrl(path);
          var url=pub&&pub.data&&pub.data.publicUrl;
          if(url){
            window.__vpErr='';
            return url;
          }
        }catch(e){
          last=(e&&e.message)||last;
          // For very small files, a normal upload is a safe fallback.
          if(file.size<=6*1024*1024){
            try{
              var up=await sb.storage.from(buckets[b]).upload(path,file,{
                contentType:ctype,
                cacheControl:'31536000',
                upsert:true
              });
              if(up&&!up.error){
                var pub2=sb.storage.from(buckets[b]).getPublicUrl(path);
                var url2=pub2&&pub2.data&&pub2.data.publicUrl;
                if(url2){
                  updateVideoProgress('Upload complete','Small file uploaded',100);
                  window.__vpErr='';
                  return url2;
                }
              }
              last=(up&&up.error&&(up.error.message||up.error.error))||last;
            }catch(e2){last=(e2&&e2.message)||last}
          }
        }
      }
      window.__vpErr=last;
      return null;
    }
    async function publishVideoPost(){
      var vpConsent=document.getElementById('vp-consent'); if(vpConsent) vpConsent.checked=true;
      var title=(document.getElementById('vp-title').value||'').trim();
      var desc=(document.getElementById('vp-desc').value||'').trim();
      var tags=(document.getElementById('vp-tags').value||'').split(/[,\s]+/).map(function(t){return t.replace(/^#/,'').trim()}).filter(Boolean);
      if(title.length<3){title='Exposed video'; var ti=document.getElementById('vp-title'); if(ti) ti.value=title}
      if(!window.__vpFile && !window.__vpData){toast('Pick a video first');return}
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      tags.push('video');
      tags.push('goontok');
      tags.push(window.__vpGender||'man');
      if(window.__publishingVideo){toast('Already publishing');return}
      window.__publishingVideo=true;
      var pubBtn=document.querySelector('#panel-video-composer .btn-primary, button[onclick="publishVideoPost()"]');
      if(pubBtn){pubBtn.disabled=true;pubBtn.setAttribute('data-label',pubBtn.textContent);pubBtn.textContent='Publishing…'}
      showVideoProgress('Uploading video…','Starting secure upload',6);
      toast('Uploading video…');
      try{
        var imageField=null;
        if(window.__vpFile) imageField=await uploadRawVideo(window.__vpFile);
        if(!imageField && window.__vpData){
          var uploaded=await uploadPostPhotos([window.__vpData]);
          imageField=uploaded[0];
        }
        if(!imageField || String(imageField).indexOf('http')!==0){toast(window.__vpErr||'Upload failed');window.__publishingVideo=false;return}
        updateVideoProgress('Upload complete','Making thumbnail…',82);
        // Always generate a real poster from the local file — never download the just-uploaded MP4.
        if(!window.__vpPosterBlob && window.__vpFile && typeof grabVideoPoster==='function'){
          try{window.__vpPosterBlob=await grabVideoPoster(window.__vpFile)}catch(e){}
        }
        var posterUrl='';
        try{
          var shot=window.__vpPosterBlob||null;
          if(!shot && window.__vpFile) shot=await grabVideoPoster(window.__vpFile);
          // Do NOT call grabVideoPosterFromUrl here (full remote download). Local file only.
          if(shot){
            var thumbFile=new File([shot],'thumb_'+Date.now()+'.jpg',{type:'image/jpeg'});
            try{posterUrl=await uploadCfFile(thumbFile)}catch(e){}
            if(!posterUrl && sb){
              var ppath='pe_'+Date.now()+'_thumb.jpg';
              var upP=await sb.storage.from('posts').upload(ppath,shot,{contentType:'image/jpeg',upsert:true});
              if(upP&&!upP.error){
                var pubP=sb.storage.from('posts').getPublicUrl(ppath);
                posterUrl=pubP&&pubP.data&&pubP.data.publicUrl||'';
              }
            }
          }
        }catch(e){}
        updateVideoProgress('Almost done','Publishing so everyone can see it…',94);
        // Videos are permanent — no auto-expiry / no Extend timer. Thumb is preview-only.
        // If upload was already mobile-optimized, stamp optv so GoonTok prefers it
        try{
          if(window.__vpWasOptimized) tags=withOptTag(tags, imageField);
        }catch(e){}
        try{
          if(posterUrl && typeof withVthumbTag==='function') tags=withVthumbTag(tags, posterUrl);
        }catch(e){}
        var cfVid=await createCfPost({
          username:(currentUser&&currentUser.name)||'anon',
          title:title,
          description:desc,
          tags:tags,
          media_url:imageField,
          thumb_url:posterUrl||'',
          media_type:'video',
          expires_at:null,
          extend_amount:0,
          extend_mins:0
        });
        var saved=cfVid&&cfVid.post;
        if(!saved||!saved.id) throw new Error('Video did not save');
        mergeVideoRow({
          id:saved.id,
          username:saved.username||((currentUser&&currentUser.name)||'anon'),
          title:title,
          description:desc,
          tags:tags,
          image_url:imageField,
          media_url:imageField,
          thumb_url:posterUrl||saved.thumb_url||'',
          optimized_url:parseOptTag(tags)||'',
          created_at:saved.created_at||Date.now(),
          expires_at:null,
          expires:0,
          views:0,likes_count:0
        });
        try{
          (posts||[]).forEach(function(p){if(String(p.id)===String(saved.id)){p.expires=0;p.extendAmount=0;p.optimized_url=parseOptTag(tags)||p.optimized_url||'';p.poster=posterUrl||p.poster;p.thumb_url=posterUrl||p.thumb_url;p.images=[imageField];p.image=imageField;p.media_url=imageField;p.video=imageField;p.media_type='video';p._kind='video'}});
        }catch(e){}
        try{markVideoPlayable(saved.id, imageField); if(parseOptTag(tags)) markVideoHealth(saved.id,'playable',{optimized:imageField,src:imageField})}catch(e){}
        rememberVideos((posts||[]).filter(function(p){return String(p.id)===String(saved.id)}));
        // Pin brand-new video to the front of GoonTok/Videos for everyone (by created).
        try{
          var just={
            id:saved.id,user:saved.username||((currentUser&&currentUser.name)||'anon'),title:title,desc:desc,tags:tags,
            created:Date.now(),expires:0,views:0,likes:0,image:imageField,images:[imageField],
            media_url:imageField,video:imageField,thumb_url:posterUrl||'',poster:posterUrl||'',media_type:'video',_kind:'video'
          };
          window.__videoCache=(window.__videoCache||[]).filter(function(x){return String(x.id)!==String(saved.id)});
          window.__videoCache.unshift(just);
          window.__gtLoaded=Math.max(Number(window.__gtLoaded)||GT_PAGE, GT_PAGE);
          try{localStorage.setItem('rs_last_vid',JSON.stringify({id:saved.id,t:Date.now(),src:imageField,title:title,user:just.user}))}catch(eL){}
        }catch(e){}
        try{
          if(posterUrl) cacheVideoPosterUrl(imageField, posterUrl);
          else if(window.__vpPosterDataUrl) cacheVideoPosterUrl(imageField, window.__vpPosterDataUrl);
        }catch(e){}
        window.__vpFile=null;
        window.__vpData=null;
        updateVideoProgress('Video published','Live on GoonTok',100);
        setTimeout(hideVideoProgress,500);
        toast(cfVid.deduped?'Already live':'Video live on GoonTok');
        try{if(typeof renderPosts==='function')renderPosts()}catch(e){}
        try{showPanel('goontok')}catch(e){try{openGoonTok()}catch(e2){}}
        try{if(typeof renderGoonTok==='function')renderGoonTok()}catch(e){}
        try{window.__vidFetchAt=0;window.__vidFetchP=null}catch(e){}
        try{await fetchVideoPosts()}catch(e){}
        try{drawVideoGrid()}catch(e){try{renderVideos()}catch(err){}}
        try{if(typeof renderGoonTok==='function')renderGoonTok()}catch(e){}
        try{if(typeof renderNormalFeed==='function')renderNormalFeed()}catch(e){}
        try{if(typeof renderPosts==='function')renderPosts()}catch(e){}
      }catch(e){
        console.error('publishVideoPost',e);
        hideVideoProgress();
        toast((e&&e.message)||window.__vpErr||'Publish failed');
      }finally{
        window.__publishingVideo=false;
        if(pubBtn){pubBtn.disabled=false;pubBtn.textContent=pubBtn.getAttribute('data-label')||'Publish'}
      }
    }
    window.setVideoFilter=setVideoFilter;window.setVpGender=setVpGender;window.publishVideoPost=publishVideoPost;
    window.startVideoPost=startVideoPost;
    window.renderVideos=renderVideos;
    function stopAllMedia(){
      try{
        document.querySelectorAll('video,audio').forEach(function(v){
          try{v.pause();v.muted=true;v.currentTime=v.currentTime}catch(e){}
        });
      }catch(e){}
    }
    var WALL_CACHE_TTL_MS=45000; // reuse in-memory Wall for 45s between section hops
    function wallCacheFresh(){
      var at=Number(window.__wallFetchedAt||0)||0;
      if(!at) return false;
      if(Date.now()-at>WALL_CACHE_TTL_MS) return false;
      if(!(typeof normalFeedPosts!=='undefined' && normalFeedPosts && normalFeedPosts.length)) return false;
      return true;
    }
    function refreshWallSection(opts){
      opts=opts||{};
      var quiet=opts.quiet!==false;
      var force=!!opts.force;
      try{setupWallTopicsUi();renderWallTopics()}catch(e){}
      try{renderWallStories()}catch(e){}
      try{renderWallHot()}catch(e){}
      if(!force && wallCacheFresh()){
        try{renderNormalFeed({keepVisible:true})}catch(e){}
        return false;
      }
      try{
        loadNormalFeed(false,{quiet:quiet && !!(normalFeedPosts&&normalFeedPosts.length)});
      }catch(e){}
      return true;
    }
    function scheduleSectionPrefetch(which){
      which=String(which||'');
      try{
        if(window.__sectionPrefetchT) clearTimeout(window.__sectionPrefetchT);
      }catch(e){}
      window.__sectionPrefetchT=setTimeout(function(){
        try{
          if(document.hidden) return;
          var act=document.querySelector('.panel.active');
          var pid=act&&act.id||'';
          if(which==='goontok'){
            if(pid==='panel-goontok') return;
            var n=0;try{n=(window.__videoCache&&window.__videoCache.length)||0}catch(e){}
            if(n>=12 && window.__vidFetchAt && Date.now()-(window.__vidFetchAt||0)<60000) return;
            if(typeof fetchVideoPosts==='function') fetchVideoPosts().catch(function(){});
          }else if(which==='wall'){
            if(pid==='panel-wall'||pid==='panel-explore') return;
            if(wallCacheFresh()) return;
            if(typeof loadNormalFeed==='function') loadNormalFeed(false,{quiet:true});
          }
        }catch(e){}
      }, 900);
    }
    window.refreshWallSection=refreshWallSection;
    window.scheduleSectionPrefetch=scheduleSectionPrefetch;
    window.wallCacheFresh=wallCacheFresh;
    function showPanel(name, opts){
      opts=opts||{};
      try{
        // Count only real panel switches — never prefetch, recovery, detail-back, or same-panel redraws.
        var skipSec=!!(opts.quiet||opts.prefetch||opts.fromRecovery||opts.fromDetail||opts.skipXpSection);
        if(!skipSec){
          var sec=String(name||'').toLowerCase();
          if(sec==='challenges') sec='games';
          if(sec==='idcard'||sec==='id'||sec==='pea') sec='explore';
          var cur='';
          try{
            var act=document.querySelector('.panel.active');
            cur=act&&act.id?String(act.id).replace(/^panel-/,'').toLowerCase():'';
            if(cur==='challenges') cur='games';
            if(cur==='idcard'||cur==='id'||cur==='pea') cur='explore';
          }catch(eCur){}
          var target=sec;
          var same=(cur===target)||(cur===String(name||'').toLowerCase());
          if(!same && /^(wall|explore|feed|games|map|roulette|dice|spotlight|goontok|videos|print|coins|profile)$/.test(sec)){
            if(typeof reportDailyActivity==='function') reportDailyActivity('section_explore', sec);
          }
        }
      }catch(eSec){}
      // Drop ghost overlays before section switches so nav never feels "frozen".
      // Also soft-dismiss the Telegram channel invite — a visible #modal-tg covers
      // the whole viewport (near-black) and blocked bottom-nav taps until dismissed.
      try{if(typeof softDismissTelegram==='function') softDismissTelegram('nav')}catch(eTgNav){}
      try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true})}catch(eRelNav){}
      if(name==='packages'){openCoinShop();return;}
      if(name==='admin' && !opts.fromSecret && !adminGateOpen()){
        // No public Admin control — require unlinked /admin (or #admin) entry first
        showPanel('feed');
        return;
      }
      // Leaving detail / switching sections must never auto-reopen a previous post
      // via hash/route. Do NOT set __blockFeedTap here — that caused "tap 2–3 times"
      // right after opening Wall/Extend/GoonTok.
      if(name!=='detail'){
        try{
          if(!window.__routing && !opts.fromRoute){
            // Only for automatic hash/route reopen — openCardFromEvent ignores this flag.
            window.__suppressAutoOpenPost=Date.now()+500;
            if(!opts.keepPostHash){
              window.__openedHashPost=null;
              currentDetailId=null;
            }
          }
        }catch(e){}
        try{if(typeof restoreDefaultSeoMeta==='function')restoreDefaultSeoMeta()}catch(e){}
      }
      try{document.body.classList.toggle('gt-on',name==='goontok')}catch(e){}
      try{document.body.classList.toggle('rc-on',name==='randomcam')}catch(e){}
      if(name!=='goontok'&&name!=='randomcam'){
        // Defer media teardown so Chrome paints the new panel first (nav feels instant).
        try{
          requestAnimationFrame(function(){
            try{
              if(!document.body.classList.contains('gt-on') && !document.body.classList.contains('rc-on')) stopAllMedia();
            }catch(e){}
          });
        }catch(e){try{stopAllMedia()}catch(e2){}}
      }
      // Clear ghost compress/upload modal when leaving sections if no user publish is active.
      // Background optimize used to leave "Compressing video… 12%" stuck on Map etc.
      if(name!=='video-composer' && !window.__publishingVideo){
        try{if(typeof hideVideoProgress==='function') hideVideoProgress()}catch(e){}
      }
      if(name!=='feed')viewingSaved=false;
      try{var ad=document.getElementById('fc-ad');if(ad)ad.style.display=(name==='feed'||name==='explore')?'flex':'none'}catch(e){}
      var keep=!!(opts.keepScroll||opts.fromDetail||opts.fromRecovery||name==='detail'||window.__rs_recovery_ui_ready);
      if(!keep) forceTop();
      // Leaving roulette must keep /roulette in history so browser Back returns here.
      try{
        if(!opts.skipRoute && !opts.fromRoute && !window.__routing && name && name!=='roulette' && name!=='detail'){
          var actNow=document.querySelector('.panel.active');
          var curId=actNow&&actNow.id?String(actNow.id).replace(/^panel-/,''):'';
          if(curId==='roulette'){
            anchorRouletteHistory();
            window.__leftRouletteViaPush=true;
          }
        }
      }catch(eAnchor){}
      document.querySelectorAll('.panel').forEach(function(p){p.classList.remove('active')});
      var panel=document.getElementById('panel-'+name);if(panel)panel.classList.add('active');
      try{if(!opts.skipRoute && !(opts.fromDetail&&name==='detail'))setPanelRoute(name)}catch(e){}
      try{if(name&&name!=='detail')sessionStorage.setItem('rs_panel',name)}catch(e){}
      document.querySelectorAll('.nav-row .nav-item').forEach(function(n){
        var dp=n.getAttribute('data-p');
        // FEED owns both EXTENDED (panel-feed) and ALL POSTS (panel-wall).
        var on=dp===name || ((name==='extended'||name==='wall') && dp==='feed');
        n.classList.toggle('active', on);
      });
      try{
        if(name==='feed'||name==='extended'){
          localStorage.setItem('rs_feed_tab','extended');
          if(typeof syncFeedModeTabs==='function') syncFeedModeTabs('extended');
        }else if(name==='wall'){
          localStorage.setItem('rs_feed_tab','all');
          if(typeof syncFeedModeTabs==='function') syncFeedModeTabs('all');
          if(typeof syncWallTopicActiveUi==='function') syncWallTopicActiveUi();
        }
        if(typeof syncFeedFloatVisibility==='function') syncFeedFloatVisibility(name);
      }catch(e){}
      if(name==='admin'){var unlocked=typeof isSiteAdmin==='function'&&isSiteAdmin();var lock=document.getElementById('admin-lock');var body=document.getElementById('admin-body');var loBtn=document.getElementById('btn-admin-logout');if(unlocked){if(lock)lock.style.display='none';if(body)body.style.display='block';if(loBtn)loBtn.style.display='inline-flex';try{setupAdminSections();renderAdminReqTab(window.__adminReqTab||'pin')}catch(e){renderAdmin()}}else{if(lock)lock.style.display='block';if(body)body.style.display='none';if(loBtn)loBtn.style.display='none';try{sessionStorage.removeItem('rs_admin')}catch(e){}}}
      if(name==='feed' || name==='extended'){
        if(opts.fromDetail && posts && posts.length){
          try{startViewVisit('feed')}catch(e){}
          try{if(name==='extended')syncExtendedPanel(window.__feedRest||posts)}catch(e){}
        }else{
          if(!viewingSaved)loadPosts();else renderSavedPostsOnly();
          // Defer GoonTok/home-video catalog — competing with first-paint feed on
          // mobile Safari saturates the connection and leaves black media shells.
          try{
            if(!window.__feedVideoPrefetchT){
              window.__feedVideoPrefetchT=setTimeout(function(){
                window.__feedVideoPrefetchT=0;
                try{fetchVideoPosts().then(function(){renderHomeVideos()})}catch(e){try{renderHomeVideos()}catch(e2){}}
              }, 1600);
            }
          }catch(e){try{renderHomeVideos()}catch(e2){}}
          try{if(name==='extended')syncExtendedPanel(window.__feedRest||posts)}catch(e){}
          startViewVisit('feed');
        }
      }
      if(name==='profile'){
        var mine=posts.filter(function(p){return p.user===currentUser.name});
        var pe=document.getElementById('profile-extra');
        if(pe) pe.innerHTML=mine.length?'You have '+mine.length+' active exposure(s).':'';
        refreshProfileUI();
        // If boot/session hydrate owns the profile refresh, do not stack another
        // alias+posts storm on top (authenticated nav freeze).
        try{
          if(__rsAuthHydrateInflight){ /* hydrate in flight */ }
          else if(typeof scheduleAuthenticatedHydrate==='function' && isRegistered()){
            scheduleAuthenticatedHydrate({reason:'profile-nav',delay:0});
          }else{
            updateProfilePanel();
          }
        }catch(eProfNav){try{updateProfilePanel()}catch(e2){}}
        if(!isRegistered()&&!window.__rs_recovery)showAuth('login');
      }
      if(name==='notifs'){notifs=[];renderNotifs();loadNotifs();}
      if(name==='explore'){
        try{renderTrendingTags()}catch(e){}
        try{setupWallTopicsUi();renderExploreCommunities()}catch(e){}
        /* Explore is a discovery hub — do not treat it as another community feed. */
        try{if(typeof refreshExploreMapPreview==='function')refreshExploreMapPreview()}catch(e){}
        startViewVisit('explore');
      }
      if(name==='wall'){
        try{refreshWallSection({force:!!opts.forceRefresh})}catch(e){}
        try{setupWallTopicsUi();renderWallTopics()}catch(e){}
        try{scheduleSectionPrefetch('goontok')}catch(e){}
      }
      // Loss-task / in-play surfaces call showPanel('challenges',{skipHub:true}) so we must
      // NOT remount the Games hub here — that wipe was sending Triki/Roulette back to hub.
      if((name==='games'||name==='challenges') && !(opts&&opts.skipHub)){
        try{renderChallengesHub()}catch(e){try{renderGamesHub()}catch(e2){}}
      }
      if(name==='goontok'){
        // openGoonTok already fetches + paints; avoid a second remount/re-arm storm.
        // Returning from detail: preserve scroll + keep armed players (TikTok feel).
        if(opts&&opts.fromDetail){
          try{bindGoonTok({preservePlay:true})}catch(e){}
          try{restoreGoonTokScroll()}catch(e){}
        }else if(!window.__gtOpening){
          try{
            var haveGt=0;try{haveGt=(window.__videoCache&&window.__videoCache.length)||0}catch(e0){}
            var gtFresh=window.__vidFetchAt && (Date.now()-(window.__vidFetchAt||0)<15000) && haveGt>=8;
            if(gtFresh){
              try{renderGoonTok({quiet:true})}catch(e){}
            }else if(typeof fetchVideoPosts==='function'){
              fetchVideoPosts().then(function(){renderGoonTok({quiet:true})}).catch(function(){renderGoonTok({quiet:true})});
            }else{
              renderGoonTok({quiet:true});
            }
          }catch(e){try{renderGoonTok({quiet:true})}catch(e2){}}
        }
        startViewVisit('goontok');
        try{scheduleSectionPrefetch('wall')}catch(e){}
      }
      if(name==='videos'){try{fetchVideoPosts().then(function(){try{renderVideos()}catch(e){}})}catch(e){}try{renderVideos()}catch(e){}startViewVisit('videos')}
      if(name==='idcard'){try{loadIdArchive()}catch(e){}startViewVisit('idcard')}
      if(name==='privacy'){
        try{if(typeof mountFreeRemovalSlots==='function') mountFreeRemovalSlots()}catch(e){}
        try{window.scrollTo(0,0)}catch(e){}
      }
      // Feed video catalog is deferred inside the feed/extended branch above — do not
      // fire a second fetchVideoPosts() here (was racing first-paint media).
      if(name==='doms'){try{if(!activeDomId)paintDomGrid()}catch(e){}}
      if(name==='messages'){if(!chatWith){loadConversations();try{loadGlobalChat()}catch(e){};markMessagesRead(null)}else{markMessagesRead(chatWith)}updateMsgBadge();}
      if(keep){
        if(name!=='detail') restoreFeedScroll();
      }else{
        setTimeout(forceTop,0);
        setTimeout(forceTop,50);
      }
      // Soft-refresh Coins from DB truth on every real section enter (throttled).
      // Buys must not be the only place that re-syncs the wallet.
      try{
        if(!opts.quiet && !opts.prefetch && typeof loadFagBalance==='function'){
          var nowBal=Date.now();
          if(!window.__fcBalNavAt || (nowBal-Number(window.__fcBalNavAt||0))>2000){
            window.__fcBalNavAt=nowBal;
            Promise.resolve().then(function(){ return loadFagBalance(); }).catch(function(){});
          }
        }
      }catch(eBalNav){}
    }
    var gtTab='feed';
    var GT_TARGET=80;
    var GT_PAGE=24;
    var GT_PROBE_MS=6000; // warm neighbors patiently on mobile
    var GT_LOAD_TIMEOUT_MS=9000; // soft-fail slow clips; never leave Loading forever
    var GT_LOAD_UI_MS=900; // brief Loading chip; poster stays underneath
    var GT_LOAD_MAX_MS=3200; // hard cap: Loading… chip always hides by this time
    var GT_BROKEN_TTL=45*60*1000; // retry failed media after 45m (was 6h — starved the feed)
    var GT_SOFT_RETRY_MS=90*1000; // allow soft-failed slides to retry in-place
    var GT_PREFLIGHT_MS=2800;
    function isSafariLikeBrowser(){
      try{
        var ua=navigator.userAgent||'';
        var iOS=/iP(hone|ad|od)/i.test(ua);
        var webkit=/WebKit/i.test(ua);
        var chrome=/CriOS|Chrome|Chromium|Edg|Firefox|FxiOS|OPR|Opera/i.test(ua);
        if(iOS && webkit) return true;
        if(/Safari/i.test(ua) && webkit && !chrome) return true;
      }catch(e){}
      return false;
    }
    function isSafariIncompatibleVideoUrl(url){
      // Safari/iOS has no VP8/VP9/Opus WebM decode — fail fast instead of endless Loading…
      return /\.webm(\?|#|$)/i.test(String(url||''));
    }
    function saveGoonTokScroll(){
      try{
        var sc=document.getElementById('gt-scroller');
        if(!sc)return;
        window.__gtScrollY=sc.scrollTop||0;
        if(typeof window.__gtActiveIndex==='function') window.__gtSavedIdx=window.__gtActiveIndex();
        else window.__gtSavedIdx=window.__gtLastIdx||0;
      }catch(e){}
    }
    function restoreGoonTokScroll(){
      try{
        var sc=document.getElementById('gt-scroller');
        if(!sc)return;
        var y=Number(window.__gtScrollY||0)||0;
        var idx=Number(window.__gtSavedIdx);
        function go(){
          try{
            if(isFinite(idx) && idx>=0){
              var h=sc.clientHeight||1;
              sc.scrollTop=idx*h;
            }else{
              sc.scrollTop=y;
            }
          }catch(e){}
        }
        go();
        requestAnimationFrame(go);
        setTimeout(go,40);
        setTimeout(function(){
          go();
          try{
            if(typeof window.__gtWindowVideos==='function'){
              var i=typeof window.__gtActiveIndex==='function'?window.__gtActiveIndex():(window.__gtLastIdx||0);
              window.__gtWindowVideos(i);
            }
          }catch(e){}
        },120);
      }catch(e){}
    }
    window.saveGoonTokScroll=saveGoonTokScroll;
    window.restoreGoonTokScroll=restoreGoonTokScroll;
    window.isSafariLikeBrowser=isSafariLikeBrowser;
    // Verify the media can actually decode — URL existence alone is not enough.
    function probeVideoPlayable(url, ms){
      return new Promise(function(resolve){
        url=publicMediaUrl(String(url||''));
        if(!url||(typeof isVideoUrl==='function'&&!isVideoUrl(url))){resolve({ok:false,reason:'bad_url'});return}
        var done=false;
        var v=document.createElement('video');
        v.muted=true; v.defaultMuted=true; v.playsInline=true; v.preload='auto';
        v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
        v.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
        function finish(ok, reason){
          if(done)return; done=true;
          try{clearTimeout(timer)}catch(e){}
          try{v.onerror=v.onloadeddata=v.oncanplay=null}catch(e){}
          try{v.pause();v.removeAttribute('src');v.load()}catch(e){}
          try{if(v.parentNode)v.parentNode.removeChild(v)}catch(e){}
          resolve({ok:!!ok,reason:String(reason||'')});
        }
        var timer=setTimeout(function(){finish(false,'probe_timeout')}, Math.max(2500, Number(ms)||GT_PROBE_MS));
        v.onerror=function(){finish(false,'media_error')};
        function maybeOk(){
          if(v.error){finish(false,'media_error');return}
          if(v.readyState>=2 && (v.videoWidth>0 || v.duration>0 || !isNaN(v.duration))) finish(true,'ready');
        }
        v.onloadeddata=maybeOk;
        v.oncanplay=maybeOk;
        try{document.body.appendChild(v); v.src=url; v.load()}catch(e){finish(false,'src_fail')}
      });
    }
    window.probeVideoPlayable=probeVideoPlayable;
    function loadVideoHealth(){
      try{return JSON.parse(localStorage.getItem('rs_video_health')||'{}')||{}}catch(e){return{}}
    }
    function saveVideoHealth(map){
      try{
        var keys=Object.keys(map||{});
        if(keys.length>300){
          keys.sort(function(a,b){return Number((map[a]&&map[a].at)||0)-Number((map[b]&&map[b].at)||0)});
          keys.slice(0,keys.length-250).forEach(function(k){delete map[k]});
        }
        localStorage.setItem('rs_video_health',JSON.stringify(map||{}));
      }catch(e){}
    }
    function videoHealthOf(id){
      var m=loadVideoHealth();
      var h=m[String(id)]||null;
      if(!h)return null;
      if((h.status==='broken'||h.status==='error') && h.at && Date.now()-Number(h.at)>GT_BROKEN_TTL){
        // Allow retry after TTL (CDN may have recovered / opt finished)
        delete m[String(id)];
        saveVideoHealth(m);
        return null;
      }
      return h;
    }
    function markVideoHealth(id, status, extra){
      if(!id)return;
      var m=loadVideoHealth();
      var cur=m[String(id)]||{};
      m[String(id)]=Object.assign({},cur,extra||{},{status:status,at:Date.now()});
      saveVideoHealth(m);
    }
    function markVideoPlayable(id, src){
      markVideoHealth(id,'playable',{src:src||''});
    }
    function markVideoBroken(id, reason, src){
      // Soft timeouts must NOT hide clips forever — only hard media errors leave the pool.
      var why=String(reason||'fail');
      if(/load_timeout|probe_timeout|warm_|preflight_|play_reject|autoplay_blocked|prune_/.test(why)){
        markVideoNeedsOpt(id, why);
        return;
      }
      markVideoHealth(id,'broken',{reason:why.slice(0,80),src:src||''});
      enqueueVideoOptimize(id, reason||'broken');
    }
    function markVideoNeedsOpt(id, reason){
      var h=videoHealthOf(id);
      if(h&&h.status==='playable'&&h.optimized)return;
      if(h&&h.status==='broken'&&!h.soft)return;
      markVideoHealth(id,'needs_opt',{reason:String(reason||'needs_opt').slice(0,80),soft:1});
      enqueueVideoOptimize(id, reason||'needs_opt');
    }
    function isVideoHiddenFromGoonTok(id){
      var h=videoHealthOf(id);
      if(!h)return false;
      // Soft/needs_opt stay in the pool — only hard broken/error hide.
      if(h.soft || h.status==='needs_opt') return false;
      return h.status==='broken' || h.status==='error';
    }
    function parseOptTag(tags){
      tags=tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))return '';
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'');
        if(t.indexOf('optv:')===0) return t.slice(5);
      }
      return '';
    }
    function withOptTag(tags, url){
      tags=Array.isArray(tags)?tags.slice():[];
      tags=tags.filter(function(t){return String(t||'').indexOf('optv:')!==0});
      if(url) tags.push('optv:'+String(url));
      return tags;
    }
    function loadOptQueue(){
      try{return JSON.parse(localStorage.getItem('rs_video_opt_queue')||'[]')||[]}catch(e){return[]}
    }
    function saveOptQueue(arr){
      try{localStorage.setItem('rs_video_opt_queue',JSON.stringify((arr||[]).slice(0,80)))}catch(e){}
    }
    function enqueueVideoOptimize(id, reason){
      id=String(id||'');
      if(!id)return;
      var q=loadOptQueue().filter(function(x){return x&&x.id!==id});
      q.unshift({id:id,reason:String(reason||'').slice(0,60),at:Date.now()});
      saveOptQueue(q);
      try{scheduleVideoOptimizeWorker()}catch(e){}
    }
    function goontokPrimaryVideo(p){
      if(!p)return null;
      // GoonTok is video-only — never mount photo albums as fake clips.
      var health=videoHealthOf(p.id)||{};
      var opt=publicMediaUrl(p.optimized_url||health.optimized||parseOptTag(p.tags)||'');
      var candidates=[];
      if(opt) candidates.push(opt);
      if(p.media_url) candidates.push(p.media_url);
      if(p.video) candidates.push(p.video);
      try{
        if(p.videos&&p.videos.length) candidates=candidates.concat(p.videos);
        // Prefer explicit video fields first. Only fall back to images[] when items are real video URLs.
        if(p.images&&p.images.length) candidates=candidates.concat(p.images);
        else if(p.image) candidates=candidates.concat((typeof parseImages==='function')?parseImages(p.image):[p.image]);
      }catch(e){}
      var safari=typeof isSafariLikeBrowser==='function'&&isSafariLikeBrowser();
      var mp4='', webm='', other='';
      for(var i=0;i<candidates.length;i++){
        var u=publicMediaUrl(String(candidates[i]||''));
        if(!u||isImageUrl(u)||!isVideoUrl(u))continue;
        if(/\.(mp4|m4v|mov)(\?|#|$)/i.test(u)){ if(!mp4) mp4=u; }
        else if(/\.webm(\?|#|$)/i.test(u)){ if(!webm) webm=u; }
        else if(!other) other=u;
      }
      // Safari cannot decode WebM/VP8 — prefer H.264 MP4. Skip WebM-only rows on Safari.
      var src=mp4||other||(!safari?webm:'');
      if(!src)return null;
      var poster='';
      try{poster=publicMediaUrl(p.thumb_url||p.poster||videoPosterOf(p, src)||'')}catch(e){poster=publicMediaUrl(p.thumb_url||p.poster||'')}
      if(poster && (isVideoUrl(poster) || poster===src)) poster='';
      return {type:'video',src:src,poster:poster,optimized:!!(opt&&src===opt)};
    }
    function goontokMedia(p){
      // Primary clip for the slide; keep extras available without a hard feed cap of 2.
      var m=goontokPrimaryVideo(p);
      if(!m)return [];
      var out=[m];
      try{
        var extras=[];
        if(p.videos&&p.videos.length) extras=extras.concat(p.videos);
        if(p.images&&p.images.length) extras=extras.concat(p.images);
        for(var i=0;i<extras.length && out.length<6;i++){
          var u=publicMediaUrl(String(extras[i]||''));
          if(!u||isImageUrl(u)||!isVideoUrl(u)) continue;
          if(out.some(function(x){return x.src===u})) continue;
          out.push({type:'video',src:u,poster:m.poster||'',optimized:false});
        }
      }catch(e){}
      return out;
    }
    function goontokCandidatePool(){
      var seen={},out=[];
      function add(p){
        if(!p||p.id==null)return;
        var k=String(p.id);
        if(seen[k]||(typeof isDeletedId==='function'&&isDeletedId(k)))return;
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p))return;
        if(isVideoHiddenFromGoonTok(k))return;
        // Strict: must resolve to a real playable video URL (not photo albums).
        var media=goontokPrimaryVideo(p);
        if(!media||!media.src||!isVideoUrl(media.src))return;
        var blob=((p.title||'')+' '+(p.desc||'')+' '+(Array.isArray(p.tags)?p.tags.join(' '):'')+' '+(p.user||'')).toLowerCase();
        if(/\b(teen|underage|under age|preteen|loli|shota|years ?old|yearsold|#15|#16|#17)\b/.test(blob))return;
        seen[k]=1;out.push(p);
      }
      (window.__videoCache||[]).forEach(function(p){
        if(typeof isVideoPost==='function' && !isVideoPost(p)) return;
        add(p);
      });
      try{
        var vids=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        vids.forEach(function(p){
          if(typeof isVideoPost==='function' && !isVideoPost(p)) return;
          add(p);
        });
      }catch(e){}
      (posts||[]).forEach(function(p){
        if(typeof isVideoPost==='function' && !isVideoPost(p)) return;
        add(p);
      });
      (normalFeedPosts||[]).forEach(function(p){
        if(typeof isVideoPost==='function'&&isVideoPost(p)) add(p);
      });
      if(gtTab==='follow'){
        var fol={};
        loadFollowingLocal().forEach(function(u){fol[String(u).toLowerCase()]=1});
        out=out.filter(function(p){return fol[String(p.user||'').toLowerCase()]});
      }
      // Stable ranking: HOT boosts priority, but a day-seeded rotate mix keeps the feed
      // from freezing on the same top clips. Do NOT sort by videoHealth — that remounted
      // the whole scroller every time a slide became "playable" and wiped prior videos.
      var rotSeed=0;
      try{
        var day=new Date();
        var dkey=day.getUTCFullYear()+'-'+(day.getUTCMonth()+1)+'-'+day.getUTCDate();
        for(var si=0;si<dkey.length;si++) rotSeed=(rotSeed*31+dkey.charCodeAt(si))>>>0;
      }catch(e){rotSeed=1}
      function gtRot(id){
        var s=rotSeed;
        var str=String(id||'');
        for(var i=0;i<str.length;i++) s=(s*1664525+str.charCodeAt(i)+1013904223)>>>0;
        return s%1000;
      }
      out.sort(function(a,b){
        // Stable ranking — never re-order by live playable health (that caused
        // "random" clips while swiping as health flipped and slides remounted).
        var newA=(typeof isBrandNewPost==='function'&&isBrandNewPost(a))?1:0;
        var newB=(typeof isBrandNewPost==='function'&&isBrandNewPost(b))?1:0;
        if(newB!==newA) return newB-newA;
        if(newA&&newB) return (Number(b.created||0)||0)-(Number(a.created||0)||0);
        var hotA=typeof postHotCount==='function'?postHotCount(a):Number(a.hotCount||0);
        var hotB=typeof postHotCount==='function'?postHotCount(b):Number(b.hotCount||0);
        if(gtTab==='feed'){
          // Feed = newest first (deterministic).
          return (Number(b.created)||0)-(Number(a.created)||0);
        }
        if(gtTab==='foryou'){
          var scoreA=hotA*40+(Number(a.likes)||0)*6+(Number(a.views)||0)*0.15+gtRot(a.id)*0.08;
          var scoreB=hotB*40+(Number(b.likes)||0)*6+(Number(b.views)||0)*0.15+gtRot(b.id)*0.08;
          if(scoreB!==scoreA) return scoreB-scoreA;
        }else if(hotB!==hotA){
          return hotB-hotA;
        }
        return (Number(b.created)||0)-(Number(a.created)||0);
      });
      return out;
    }
    function goontokList(){
      // Deduped pool of all available published videos. Grow window.__gtLoaded as user scrolls.
      var pool=goontokCandidatePool();
      var want=Math.max(GT_PAGE, Number(window.__gtLoaded)||GT_PAGE);
      want=Math.min(pool.length, Math.max(want, GT_PAGE));
      window.__gtLoaded=want;
      return pool.slice(0, want);
    }
    function loadMoreGoonTok(){
      var now=Date.now();
      if(window.__gtLoadMoreAt && now-window.__gtLoadMoreAt<700) return;
      window.__gtLoadMoreAt=now;
      var pool=goontokCandidatePool();
      var have=Number(window.__gtLoaded)||GT_PAGE;
      if(have>=pool.length){
        // Exhausted local pool — soft refill without clearing the fetch lock every swipe.
        if(!window.__gtEndFetchAt || now-window.__gtEndFetchAt>60000){
          window.__gtEndFetchAt=now;
          try{refillGoonTokPlayable(false)}catch(e){}
        }
        return;
      }
      window.__gtLoaded=Math.min(pool.length, have+GT_PAGE);
      try{renderGoonTok({quiet:true})}catch(e){}
    }
    function setGoonTokTab(tab){
      gtTab=tab||'foryou';
      ['follow','foryou','feed'].forEach(function(t){
        var el=document.getElementById('gt-tab-'+t);
        if(el)el.classList.toggle('on',t===gtTab);
      });
      if(gtTab==='follow'){
        syncFollowingFromServer().then(function(){renderGoonTok()}).catch(function(){renderGoonTok()});
        return;
      }
      renderGoonTok();
    }
    function openGoonTok(){
      window.__gtOpening=1;
      try{showPanel('goontok')}catch(e){}
      window.__gtOpening=0;
      // Soft-fail cooldown map (session) — stop remount loops of the same clip.
      if(!window.__gtSoftCooldown) window.__gtSoftCooldown={};
      // Clear only expired soft health so a prior bad probe pass can't starve the feed forever.
      try{
        var hm=loadVideoHealth();
        var changed=false;
        var now=Date.now();
        Object.keys(hm||{}).forEach(function(k){
          var h=hm[k];
          if(!h)return;
          if((h.soft || h.status==='needs_opt') && h.at && now-Number(h.at)>GT_BROKEN_TTL){
            delete hm[k]; changed=true;
          }
        });
        if(changed) saveVideoHealth(hm);
      }catch(e){}
      // Paint cached videos immediately — do not wipe or re-arm if already mounted.
      try{renderGoonTok({quiet:true})}catch(e){}
      var jobs=[];
      // Respect the 15s fetch coalescer; only force a fresh pull if catalog is empty.
      var haveVids=0;
      try{haveVids=(window.__videoCache&&window.__videoCache.length)||0}catch(e){}
      if(haveVids<8){
        try{window.__vidFetchAt=0;window.__vidFetchP=null}catch(e){}
      }
      if(typeof fetchVideoPosts==='function') jobs.push(Promise.resolve(fetchVideoPosts()));
      if(typeof syncFollowingFromServer==='function') jobs.push(Promise.resolve(syncFollowingFromServer()));
      if(jobs.length){
        Promise.all(jobs.map(function(j){return Promise.resolve(j).catch(function(){})})).then(function(){
          try{window.__gtLoaded=Math.max(Number(window.__gtLoaded)||0, GT_PAGE)}catch(e){}
          renderGoonTok({quiet:true});
          try{refillGoonTokPlayable(false)}catch(e){}
        }).catch(function(){renderGoonTok({quiet:true})});
      }
    }
