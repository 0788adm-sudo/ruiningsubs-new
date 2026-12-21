/* Ruinexpose app chunk 3/10 build 202612210410 */
    async function publishTextAsConfession(opts){
      opts=opts||{};
      var question=String(opts.question||'').trim();
      var minChars=Math.max(1, Number(opts.minChars)||1);
      var validated=typeof validateConfessionText==='function'
        ? validateConfessionText(opts.text||'',{minChars:minChars})
        : {ok:!!String(opts.text||'').trim(), text:String(opts.text||'').trim(), reason:'Write something first'};
      if(!validated.ok) throw new Error(validated.reason||'Invalid confession');
      var text=validated.text;
      try{
        await assertRestrictedWordsAllowed({title:question?('Confession · '+question):'',description:text,question:question,username:currentUser&&currentUser.name});
      }catch(eRwC){
        throw new Error((eRwC&&(eRwC.userMessage||eRwC.message))||RESTRICTED_WORDS_USER_MESSAGE);
      }
      // Prevent empty / duplicate rapid submits.
      var dupKey=String((currentUser&&currentUser.name)||'')+'|'+text.slice(0,120)+'|'+question.slice(0,60);
      if(window.__lastConfessionDupKey===dupKey && (Date.now()-(window.__lastConfessionDupAt||0))<8000){
        throw new Error('Duplicate submission blocked');
      }
      var rate=typeof confessionRateGuard==='function'?confessionRateGuard():{ok:true};
      if(rate&&rate.ok===false) throw new Error(rate.reason||'Too many confessions');
      try{
        if(typeof ensureConfessionPublisherIdentity==='function') await ensureConfessionPublisherIdentity();
        else if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false);
      }catch(e){}
      if(!currentUser||!currentUser.name) throw new Error('Identity not ready');
      var title=question?('Confession · '+question).slice(0,90):'';
      var delTier='deletable';
      try{delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable'}catch(e){}
      var tags=['normal_feed','confession','confessions','wall_text','confession_post','status','exposed'];
      if(opts.gameId) tags.push('game_origin:'+String(opts.gameId));
      if(opts.challengeId) tags.push('challenge_id:'+String(opts.challengeId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,48));
      if(opts.taskId) tags.push('game_task:'+String(opts.taskId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,40));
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
      try{stampAnonPublishMeta(row)}catch(eStampC){}
      window.__lastConfessionDupKey=dupKey;
      window.__lastConfessionDupAt=Date.now();
      try{if(typeof bumpConfessionRate==='function'&&rate&&rate.ok) bumpConfessionRate(rate)}catch(eRate){}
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
      try{
        if(typeof ensureGamesPlaySurface==='function') ensureGamesPlaySurface();
        else showPanel('challenges',{skipHub:true});
      }catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      var doneBtn=document.getElementById('self-confirm-done');
      if(doneBtn) doneBtn.onclick=function(){
        // "I did it" / «Lo hice» never approves activities that need publication evidence.
        if(!taskAllowsEmptyCompletion(task) || !isSelfConfirmLossTask(task)){
          toast('This challenge requires publication proof — review and publish first');
          try{
            // Clear a polluted self_confirm tag so openGameTaskPublish opens the composer.
            if(task.requireMedia!==false || task.wear || task.pose || task.proof || String(task.gameId||'')==='dice'){
              task.requireMedia=true;
              if(String(task.taskKind||'')==='self_confirm') task.taskKind='';
              if(String(task.proof_type||'')==='self_confirm') task.proof_type='wall_post';
              try{
                var arrFix=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
                persistGameTasksForUser(arrFix);
              }catch(eFix){}
            }
            openGameTaskPublish(task);
          }catch(eOpen){}
          return;
        }
        var done=completeGameTask(task.id, null);
        if(!done) return;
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
          if(task.gameId==='roulette'){ returnToRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
      try{stampRoulettePlayHistory(task)}catch(eStamp){}
    }
    function openSelfConfirmLossTask(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      // If this activity needs evidence, open the publication form instead of "I did it".
      if(!taskAllowsEmptyCompletion(task) || !isSelfConfirmLossTask(task)){
        if(task.requireMedia!==false || task.wear || task.pose || task.proof || String(task.gameId||'')==='dice'){
          task.requireMedia=true;
          if(String(task.taskKind||'')==='self_confirm') task.taskKind='';
          if(String(task.proof_type||'')==='self_confirm') task.proof_type='wall_post';
          try{
            var arrOpen=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
            persistGameTasksForUser(arrOpen);
          }catch(eOpenFix){}
        }
        return openGameTaskPublish(task);
      }
      acceptGameTask(task.id);
      window.__activeGameTaskId=task.id;
      renderSelfConfirmLossTaskPanel(task);
      return true;
    }
    window.isSelfConfirmLossTask=isSelfConfirmLossTask;
    window.taskAllowsEmptyCompletion=taskAllowsEmptyCompletion;
    window.buildSelfConfirmLossTaskOpts=buildSelfConfirmLossTaskOpts;
    window.openSelfConfirmLossTask=openSelfConfirmLossTask;
    window.skipGameTask=skipGameTask;

    var RS_TASK_CATALOG_SEED=[
      {id:'pub_wall_photo',active:false,name:'Upload to the Wall',description:'Publish one clear photo on the Wall with a short caption.',requirements:'Photo post on Wall',game:'all',category:'publication',difficulty:'easy',points:15,proof_type:'wall_post'},
      {id:'pub_share_x',name:'Share a public link on X',description:'Publish a post, then share its public link on Twitter/X.',requirements:'Public URL + X share link',game:'all',category:'publication',difficulty:'medium',points:40,proof_type:'link'},
      {id:'pub_share_profile',name:'Share your profile',description:'Share your Ruining Subs profile on social media.',requirements:'Screenshot or link of the share',game:'all',category:'publication',difficulty:'easy',points:25,proof_type:'link'},
      {id:'pub_video_challenge',active:false,name:'Publish a challenge video',description:'Record yourself completing a challenge and publish the video.',requirements:'Video post with challenge named',game:'all',category:'publication',difficulty:'hard',points:60,proof_type:'video'},
      {id:'pub_invite_user',name:'Invite another user',description:'Invite another person to join and participate.',requirements:'Invite proof for admin verify',game:'all',category:'publication',difficulty:'medium',points:35,proof_type:'admin_verify'},
      {id:'pose_specific',active:false,name:'Complete a specific pose',description:'Hold the designated pose clearly for the camera.',requirements:'One clear pose photo',game:'dice',category:'pose',difficulty:'easy',points:20,proof_type:'photo'},
      {id:'pose_three_angles',active:false,name:'Three angles',description:'Take three photographs from different angles of the same pose.',requirements:'Three photos · different angles',game:'dice',category:'pose',difficulty:'medium',points:35,proof_type:'photo'},
      {id:'pose_recreate_dice',active:false,name:'Recreate the dice pose',description:'Recreate Wear + Pose from Exposure Dice and publish proof.',requirements:'Photo matching dice result',game:'dice',category:'pose',difficulty:'medium',points:30,proof_type:'wall_post'},
      {id:'pose_wall_proof',active:false,name:'Photographic proof on the Wall',description:'Publish photographic proof of your pose challenge on the Wall.',requirements:'Wall photo post',game:'dice',category:'pose',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'pose_mirror',active:false,name:'Mirror inspection',description:'Mirror selfie holding inspection pose — hands behind head.',requirements:'Mirror photo',game:'dice',category:'pose',difficulty:'easy',points:18,proof_type:'photo'},
      {id:'obey_instruction',active:false,name:'Follow a specific instruction',description:'Follow the written instruction exactly and submit proof.',requirements:'Photo or video matching instruction',game:'roulette',category:'obedience',difficulty:'medium',points:30,proof_type:'photo'},
      {id:'obey_designated',name:'Complete a designated challenge',description:'Complete the challenge landed on the wheel and publish proof.',requirements:'Proof matching roulette task',game:'roulette',category:'obedience',difficulty:'medium',points:35,proof_type:'wall_post'},
      {id:'obey_record',active:false,name:'Record yourself completing a challenge',description:'Record a short video completing a designated challenge.',requirements:'Video ≤ 60s',game:'roulette',category:'obedience',difficulty:'hard',points:55,proof_type:'video'},
      {id:'obey_publish_proof',active:false,name:'Publish proof of completion',description:'Publish proof that you completed your accepted challenge.',requirements:'Wall post with proof media',game:'roulette',category:'obedience',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'obey_written_apology',active:false,name:'Written apology on camera',description:'Write RUINED on paper, hold it on camera, and publish.',requirements:'Photo with handwritten RUINED',game:'roulette',category:'obedience',difficulty:'easy',points:22,proof_type:'photo'},
      {id:'ttt_defeat_photo',active:false,name:'Defeat photo',description:'After a Triki loss, publish a clear defeat photo on the Wall.',requirements:'Photo proof · mention defeat',game:'tic_tac_toe',category:'defeat',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'ttt_defeat_video',active:false,name:'Defeat video',description:'Record a short apology/defeat video after losing Triki.',requirements:'Video ≤ 45s',game:'tic_tac_toe',category:'defeat',difficulty:'medium',points:40,proof_type:'video'},
      {id:'ttt_three_wins_boast',name:'Three-win boast',description:'If you win a 3-game Triki session, publish a victory boast post.',requirements:'Wall post celebrating 3 wins',game:'tic_tac_toe',category:'victory',difficulty:'medium',points:45,proof_type:'wall_post'},
      {id:'ttt_kneel_photo',active:false,name:'Kneel after defeat',description:'Kneeling photo after a Triki loss — hands on thighs.',requirements:'Kneeling photo',game:'tic_tac_toe',category:'defeat',difficulty:'easy',points:25,proof_type:'photo'},
      {id:'prog_daily_wall',name:'Daily Wall proof',description:'Publish one proof post on the Wall today.',requirements:'One Wall post today',game:'all',category:'progressive',difficulty:'easy',points:12,proof_type:'wall_post'},
      {id:'prog_week_streak',name:'Three proofs in a week',description:'Complete three proof posts within seven days.',requirements:'Admin verify streak',game:'all',category:'progressive',difficulty:'hard',points:80,proof_type:'admin_verify'},
      {id:'prog_public_caption',name:'Public exposure caption',description:'Publish a post with an exposure caption naming Ruining Subs.',requirements:'Caption includes ruiningsubs',game:'all',category:'progressive',difficulty:'medium',points:28,proof_type:'wall_post'},
      {id:'prog_video_hold',active:false,name:'Hold and count',description:'Hold a pose and count out loud to 15 on video, then publish.',requirements:'Video with audible count',game:'dice',category:'progressive',difficulty:'medium',points:38,proof_type:'video'},
      {id:'prog_multi_game',name:'Cross-game proof',description:'Complete one proof from Roulette and one from Dice (any order).',requirements:'Two proofs · admin verify',game:'all',category:'progressive',difficulty:'hard',points:70,proof_type:'admin_verify'},
      {id:'soc_comment_support',name:'Comment on a Wall post',description:'Leave a comment on another user\'s Wall post.',requirements:'Link or screenshot of comment',game:'all',category:'social',difficulty:'easy',points:10,proof_type:'link'},
      {id:'soc_feature_request',name:'Nominate for spotlight',description:'Nominate another post for spotlight (admin reviews).',requirements:'Post ID + reason',game:'all',category:'social',difficulty:'easy',points:15,proof_type:'admin_verify'},
      {id:'comment_on_3_random_posts',name:'Comment on 3 Random Posts',description:'Enter the feed and comment on 3 random posts. Share what you think about each one.',requirements:'One valid comment on each of 3 assigned posts (DB verified)',game:'all',category:'social',difficulty:'easy',points:20,proof_type:'comment_posts'},
      {id:'confess_something',name:'Confess something.',description:'Write your confession in the task UI. It publishes automatically to Wall → Confessions.',requirements:'Successfully published confession post',game:'all',category:'confession',difficulty:'easy',points:15,proof_type:'confession'},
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
      {id:'wear_new_look',name:'Choose a different look',description:'Choose a different look. Optional entertainment.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'}
    ];
    var __taskCatalogCache=null;
    var __taskPointsCache=0;
    function loadCatalogProgress(){
      try{return JSON.parse(localStorage.getItem('rs_task_catalog_progress')||'{}')||{}}catch(e){return{}}
    }
    function saveCatalogProgress(m){
      try{localStorage.setItem('rs_task_catalog_progress',JSON.stringify(m||{}))}catch(e){}
    }
    function loadPointsLedger(){
      try{return JSON.parse(localStorage.getItem('rs_points_ledger')||'{}')||{}}catch(e){return{}}
    }
    function savePointsLedger(m){
      try{localStorage.setItem('rs_points_ledger',JSON.stringify(m||{}))}catch(e){}
    }
    function pointsUserKey(){
      try{return String((currentUser&&currentUser.name)||coinUserId()||'guest').replace(/^@/,'').toLowerCase()}catch(e){return 'guest'}
    }
    function getLocalPointsBalance(){
      var led=loadPointsLedger();
      var u=pointsUserKey();
      var rows=Array.isArray(led[u])?led[u]:[];
      var bal=0,seen={};
      rows.forEach(function(r){
        if(!r) return;
        var k=String(r.action||'')+'|'+String(r.ref_id||'');
        if(seen[k]) return;
        seen[k]=1;
        bal+=Number(r.amount)||0;
      });
      return Math.max(0,bal);
    }
    function creditLocalPoints(action, amount, refId, meta){
      var led=loadPointsLedger();
      var u=pointsUserKey();
      var rows=Array.isArray(led[u])?led[u]:[];
      var key=String(action)+'|'+String(refId);
      for(var i=0;i<rows.length;i++){
        if(String(rows[i].action)+'|'+String(rows[i].ref_id)===key) return {ok:true,reused:true,balance:getLocalPointsBalance()};
      }
      rows.unshift({action:action,amount:Number(amount)||0,ref_id:String(refId),meta:meta||{},at:Date.now()});
      led[u]=rows.slice(0,200);
      savePointsLedger(led);
      __taskPointsCache=getLocalPointsBalance();
      return {ok:true,reused:false,balance:__taskPointsCache};
    }
    function catalogProgressFor(taskId){
      var m=loadCatalogProgress();
      var u=pointsUserKey();
      var map=(m[u]&&typeof m[u]==='object')?m[u]:{};
      return map[taskId]||null;
    }
    function setCatalogProgress(taskId, patch){
      var m=loadCatalogProgress();
      var u=pointsUserKey();
      if(!m[u]||typeof m[u]!=='object') m[u]={};
      m[u][taskId]=Object.assign({}, m[u][taskId]||{}, patch||{}, {updated_at:Date.now()});
      saveCatalogProgress(m);
      return m[u][taskId];
    }
    function statusUiLabel(st){
      st=String(st||'available').toLowerCase();
      if(st==='in_progress'||st==='accepted'||st==='assigned') return 'IN PROGRESS';
      if(st==='pending_review'||st==='pending'||st==='submitted') return 'PENDING REVIEW';
      if(st==='completed') return 'COMPLETED';
      if(st==='rejected') return 'REJECTED';
      return 'AVAILABLE';
    }
    /* —— Games 2.0: server XP daily tasks + Redeem XP (PIN / PRINT IN PUBLIC) —— */
    var __rsGames2Cache=null;
    var __rsGames2Busy={};
    async function apiGameXp(payload){
      payload=payload||{};
      try{if(!payload.user) payload.user=typeof coinUserId==='function'?coinUserId():((currentUser&&currentUser.name)||'')}catch(e){}
      try{
        if(sb&&sb.auth&&!payload.user_id){
          var sess=null;
          try{sess=(await sb.auth.getSession()).data.session}catch(eS){}
          if(sess&&sess.user) payload.user_id=sess.user.id;
        }
      }catch(e){}
      var headers={'Content-Type':'application/json'};
      try{if(payload.admin_token) headers.Authorization='Bearer '+payload.admin_token}catch(eH){}
      // Authorization from session for XP — server rejects anon + username spoofing.
      try{
        if(!headers.Authorization && sb && sb.auth){
          var sessXp=null;
          try{sessXp=(await sb.auth.getSession()).data.session}catch(eSess){}
          if(sessXp && sessXp.access_token){
            headers.Authorization='Bearer '+sessXp.access_token;
            if(!payload.user_id && sessXp.user) payload.user_id=sessXp.user.id;
          }
        }
      }catch(eAuthHdr){}
      var r=await fetch('/api/game-xp',{method:'POST',headers:headers,credentials:'include',body:JSON.stringify(payload),cache:'no-store'});
      return await r.json().catch(function(){return{ok:false}});
    }
    window.apiGameXp=apiGameXp;
    function reportDailyActivity(activity, refId, meta){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()||!currentUser||!currentUser.name) return Promise.resolve(null);
        activity=String(activity||'');
        refId=String(refId||'');
        if(!activity||!refId) return Promise.resolve(null);
        var key=activity+'|'+refId;
        if(__rsGames2Busy[key]) return Promise.resolve(null);
        __rsGames2Busy[key]=1;
        return apiGameXp({action:'report_activity',activity:activity,ref_id:refId,meta:meta||{}}).then(function(j){
          delete __rsGames2Busy[key];
          if(j&&j.ok){
            var doneTasks=(j.tasks||[]).filter(function(t){return t&&t.completed}).length;
            __rsGames2Cache=Object.assign(__rsGames2Cache||{},{
              xp:j.balance!=null?j.balance:(__rsGames2Cache&&__rsGames2Cache.xp),
              tasks:j.tasks,
              tasks_completed:j.tasks?doneTasks:(__rsGames2Cache&&__rsGames2Cache.tasks_completed),
              tasks_total:j.tasks?j.tasks.length:(__rsGames2Cache&&__rsGames2Cache.tasks_total),
              day_key:j.day_key,
              resets_in_ms:j.resets_in_ms,
              _at:Date.now()
            });
            var awarded=j.awarded&&j.awarded.length;
            if(awarded){
              try{
                var gained=j.awarded.reduce(function(s,a){return s+(Number(a.xp)||0)},0);
                if(gained>0){
                  try{if(j.balance!=null) applyXpFromServer(j.balance)}catch(eX){}
                  toast('+'+gained+' XP · daily task');
                }
              }catch(eT){}
            }
            // Repaint hub on progress too (not only on XP award) so bars stay live.
            var progressed=!!(j.updated&&j.updated.some(function(u){return u&&!u.duplicate_ref}));
            if(awarded||progressed){
              try{if(typeof renderChallengesHub==='function'&&__rsChallengeView==='hub') renderChallengesHub()}catch(eR){}
            }
          }
          return j;
        }).catch(function(){delete __rsGames2Busy[key];return null});
      }catch(e){return Promise.resolve(null)}
    }
    window.reportDailyActivity=reportDailyActivity;
    async function loadGames2Status(force){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()) return null;
        if(!force && __rsGames2Cache && (Date.now()-(__rsGames2Cache._at||0))<20000) return __rsGames2Cache;
        var j=await apiGameXp({action:'status'});
        if(j&&j.ok){
          j._at=Date.now();
          __rsGames2Cache=j;
          // Unified balance: server status.xp is the redeemable ledger total.
          try{
            if(j.xp!=null && typeof applyXpFromServer==='function'){
              applyXpFromServer(j.xp,{allowDecrease:true});
            }else if(j.xp!=null && typeof setUserXp==='function'){
              setUserXp(Math.max(0, Number(j.xp)||0));
            }
          }catch(e){}
          try{
            if(j.verified_badge && currentUser && currentUser.name){
              markXpVerified(currentUser.name, true);
            }
          }catch(eV){}
          try{if(j.login) applyServerLoginToStreak(j.login)}catch(eLogin){}
          try{if(typeof paintProfileRetention==='function') paintProfileRetention()}catch(eP){}
          return j;
        }
      }catch(e){}
      return __rsGames2Cache;
    }
    window.loadGames2Status=loadGames2Status;
    function fmtGames2Reset(ms){
      ms=Math.max(0,Number(ms)||0);
      var sec=Math.floor(ms/1000);
      var h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60), s=sec%60;
      return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
    }
    function games2NotifsHtml(list){
      list=(list||[]).filter(function(n){return n&&!n.seen}).slice(0,4);
      if(!list.length) return '';
      var html='<div class="rs-g2-notifs">';
      list.forEach(function(n){
        html+='<div class="rs-g2-notif" data-nid="'+esc(n.id)+'">';
        html+='<div class="rs-g2-notif-title">'+esc(n.title||'Notification')+'</div>';
        html+='<div class="rs-g2-notif-body">'+esc(n.body||'')+'</div>';
        if(n.status) html+='<div class="rs-g2-notif-status">'+esc(String(n.status).toUpperCase())+'</div>';
        if(n.cta==='redeem_pin') html+='<button type="button" class="btn rs-game-btn" data-g2-redeem="pin">Request PIN</button>';
        if(n.cta==='redeem_print_in_public') html+='<button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">Request PRINT IN PUBLIC</button>';
        if(n.cta==='redeem_verified_badge') html+='<button type="button" class="btn rs-game-btn" data-g2-redeem="verified_badge">Redeem verified badge</button>';
        html+='</div>';
      });
      return html+'</div>';
    }
    function games2DailyTasksHtml(st){
      var tasks=(st&&st.tasks)||[];
      var html='<div id="rs-g2-daily" class="rs-g2-section"><div class="rs-g2-sec-kicker">DAILY XP TASKS</div>';
      html+='<div class="rs-g2-sec-sub">Auto-verified from real activity · resets '+esc(fmtGames2Reset(st&&st.resets_in_ms))+' (America/Bogota)</div>';
      if(!tasks.length){html+='<div class="rs-game-card"><div class="rs-game-desc">Loading daily tasks…</div></div></div>';return html}
      tasks.forEach(function(t){
        var pct=Math.round(100*Math.min(1,(Number(t.progress_count)||0)/Math.max(1,Number(t.target_count)||1)));
        html+='<div class="rs-game-card rs-g2-task'+(t.completed?' is-done':'')+'">';
        html+='<div class="rs-game-cat">'+esc(String(t.category||'task').toUpperCase())+(t.bonus?' · BONUS':'')+(t.completed?' · DONE':'')+'</div>';
        html+='<div class="rs-game-name">'+esc(t.name||t.id)+'</div>';
        html+='<div class="rs-game-desc">'+esc(t.description||'')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+pct+'%"></i></div>';
        html+='<div class="rs-game-foot"><span class="rs-game-xp">'+(t.completed?('✓ +'+(t.xp_awarded||t.xp_reward)+' XP'):((t.progress_count||0)+'/'+t.target_count+' · +'+t.xp_reward+' XP'))+'</span></div></div>';
      });
      return html+'</div>';
    }
    function games2PendingTasksHtml(){
      var pend=[];
      try{pend=pendingGameTasks()||[]}catch(e){pend=[]}
      try{
        Promise.resolve(pullPendingTasksFromServer()).then(function(merged){
          try{
            if(merged && merged.length && typeof renderChallengesHub==='function' && __rsChallengeView==='hub'){
              var after=pendingGameTasks();
              if(after.length!==pend.length) renderChallengesHub();
            }
          }catch(eRedraw){}
        }).catch(function(){});
      }catch(ePull){}
      if(!pend.length) return '';
      function pendStatusRank(task){
        var s=String((task&&task.status)||'assigned').toLowerCase();
        if(s==='accepted'||s==='active'||s==='in_progress') return 0;
        if(s==='assigned'||s==='pending') return 1;
        if(s==='completed'||s==='done') return 3;
        if(s==='expired'||s==='failed') return 4;
        return 2;
      }
      var groups={roulette:[],dice:[],tic_tac_toe:[],other:[]};
      pend.forEach(function(task){
        var gid=String(task.gameId||task.badge||'other');
        if(gid==='roulette') groups.roulette.push(task);
        else if(gid==='dice') groups.dice.push(task);
        else if(gid==='tic_tac_toe'||gid==='triki'||gid==='ttt') groups.tic_tac_toe.push(task);
        else groups.other.push(task);
      });
      Object.keys(groups).forEach(function(k){
        groups[k].sort(function(a,b){return pendStatusRank(a)-pendStatusRank(b)});
      });
      var capRou=pendingTaskCapacityLabel('roulette');
      var capDice=pendingTaskCapacityLabel('dice');
      var capTriki=pendingTaskCapacityLabel('tic_tac_toe');
      var html='<div id="rs-g2-pending" class="rs-g2-section"><div class="rs-g2-sec-kicker">PENDING GAME TASKS</div>';
      html+='<div class="rs-g2-sec-sub">Independent lists · Roulette '+esc(capRou)+' · Dice '+esc(capDice)+' · Triki '+esc(capTriki)+' · expand a group to act</div>';
      [
        {key:'roulette',label:'RUIN ROULETTE',tone:'#fb7185'},
        {key:'dice',label:'EXPOSURE DICE',tone:'#60a5fa'},
        {key:'tic_tac_toe',label:'TRIKI',tone:'#34d399'},
        {key:'other',label:'OTHER',tone:'#fbbf24'}
      ].forEach(function(g){
        var list=groups[g.key]||[];
        if(!list.length) return;
        var open=!!(window.__rsPendOpen&&window.__rsPendOpen[g.key]);
        var counts={active:0,pending:0,done:0,expired:0};
        list.forEach(function(t){
          var r=pendStatusRank(t);
          if(r===0) counts.active++;
          else if(r===3) counts.done++;
          else if(r===4) counts.expired++;
          else counts.pending++;
        });
        var groupCap=(g.key==='other')?(list.length+'/?') : pendingTaskCapacityLabel(g.key);
        var groupFull=g.key!=='other' && capacityPendingGameTasks(g.key).length>=(window.PROGRESSIVE_TASK_MAX||15);
        html+='<details class="rs-pend-group" data-pend-group="'+esc(g.key)+'"'+(open?' open':'')+'>';
        html+='<summary style="border-color:'+g.tone+'33"><span style="color:'+g.tone+'">'+esc(g.label)+'</span><span>'+esc(groupCap)+' · A'+counts.active+'/P'+counts.pending+'/D'+counts.done+'/E'+counts.expired+'</span></summary>';
        if(groupFull){
          html+='<div style="font-size:12px;color:#fca5a5;line-height:1.4;margin:0 0 10px">Capacity full for this game ('+esc(groupCap)+'). Complete or delete a pending task here to free a slot.</div>';
        }
        list.slice(0,20).forEach(function(task){
          var badge=RS_GAME_BADGES[task.badge]||RS_GAME_BADGES[task.gameId]||RS_GAME_BADGES.challenges;
          var isPin=isPinPublicationTask(task);
          var isCmt=typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask(task);
          var isConfess=typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(task);
          var isHum=typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(task);
          var isSelf=typeof isSelfConfirmLossTask==='function'&&isSelfConfirmLossTask(task);
          try{if(isCmt) task=ensureCommentPostsAssignment(task)||task}catch(eEnsP){}
          try{if(isHum) task=ensureHumiliatingAnswerAssignment(task)||task}catch(eEnsH){}
          var stRaw=String(task.status||'assigned').toLowerCase();
          var stLabel=isPin?'PIN A NEW PUBLICATION':progressiveStatusLabel(task.status||'assigned', task);
          var cta=isPin?'PUBLISH &amp; PIN':(isCmt?('OPEN · '+commentPostsProgressLabel(task)):(isConfess?'WRITE CONFESSION':(isHum?'ANSWER QUESTION':(isSelf?'OPEN · OPTIONAL':(task.status==='accepted'?'PUBLISH PROOF':'ACCEPT &amp; FULFILL')))));
          var canDelete=stRaw!=='completed' && stRaw!=='deleted' && stRaw!=='done';
          html+='<div class="rs-game-card rs-pend-card st-'+esc(stRaw)+(isPin?' is-pin-reward':'')+'">';
          html+='<div class="rs-game-cat">'+(badge?badge.label:'TASK')+' · '+esc(stLabel)+'</div>';
          html+='<div class="rs-game-name">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Game task'))+'</div>';
          html+='<div class="rs-game-desc">'+esc(isPin?pinPublicationPublicCopy():sanitizeTaskPublicText(task.desc||task.instructions||'').slice(0,160))+'</div>';
          html+='<div class="rs-game-foot" style="flex-wrap:wrap;gap:8px"><span class="rs-game-xp">'+esc(stRaw.toUpperCase())+'</span>';
          html+='<button type="button" class="btn rs-game-btn" data-open-task="'+esc(task.id)+'">'+cta+'</button>';
          if(canDelete) html+='<button type="button" class="btn btn-danger btn-sm" data-del-pending-task="'+esc(task.id)+'" style="font-weight:900">DELETE</button>';
          html+='</div></div>';
        });
        html+='</details>';
      });
      return html+'</div>';
    }
    function games2DailyClaimHtml(st){
      var dc=(st&&st.daily_claim)||{};
      var amount=Number(dc.amount!=null?dc.amount:10)||10;
      var can=!!dc.can_claim;
      var rem=Math.max(0,Number(dc.next_claim_in_ms)||0);
      var login=st&&st.login;
      var loginStreak=login?Number(login.login_days)||0:(Number((getStreakState(currentUser&&currentUser.name)||{}).current)||0);
      var html='<div id="rs-g2-daily-claim" class="rs-g2-section"><div class="rs-g2-sec-kicker">DAILY XP CLAIM</div>';
      html+='<div class="rs-g2-sec-sub">Once per day · resets at midnight America/Bogota · server-validated</div>';
      html+='<div class="rs-game-card rs-g2-daily-claim">';
      html+='<div class="rs-game-cat">🎁 DAILY</div>';
      html+='<div class="rs-game-name">Claim +'+amount.toLocaleString()+' XP</div>';
      var totalLoginDays=login?Math.max(Number(login.total_login_days)||0, loginStreak):loginStreak;
      html+='<div class="rs-g2-meta">🔥 Streak day '+loginStreak+' · '+totalLoginDays+' day'+(totalLoginDays===1?'':'s')+' logged in · best '+(login&&login.best_login_days!=null?Number(login.best_login_days):loginStreak)+' · Print '+Math.min(loginStreak,20)+'/20</div>';
      html+='<div class="rs-g2-meta">Total XP does not reset. Only the daily claim and daily tasks reset at midnight Bogotá.</div>';
      if(can){
        html+='<div class="rs-game-desc">Available now. One claim per Bogotá calendar day — duplicates are blocked.</div>';
        html+='<div class="rs-game-foot"><button type="button" class="btn rs-game-btn" id="rs-g2-claim-daily" data-g2-claim-daily="1">CLAIM DAILY XP</button></div>';
      }else{
        html+='<div class="rs-game-desc">Already claimed today. Next claim in <b>'+esc(fmtGames2Reset(rem))+'</b> (midnight Bogotá).</div>';
        if(dc.claimed_at) html+='<div class="rs-g2-meta">Last claim: '+esc(new Date(Number(dc.claimed_at)).toLocaleString())+'</div>';
        html+='<div class="rs-game-foot"><button type="button" class="btn rs-game-btn is-locked" disabled>AVAILABLE IN '+esc(fmtGames2Reset(rem))+'</button></div>';
      }
      html+='</div></div>';
      return html;
    }
    function games2RedeemHtml(st, opts){
      opts=opts||{};
      var registered=!!opts.registered;
      var rewards=(st&&st.rewards)||[];
      var html='<div id="rs-g2-redeem" class="rs-g2-section"><div class="rs-g2-sec-kicker">XP REWARDS</div>';
      html+='<div class="rs-g2-sec-sub">200 XP — VERIFIED · 500 XP — PIN · 3,000 XP + 20-day streak — PRINT IN PUBLIC</div>';
      if(!registered){
        html+='<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">✅ REWARD</div><div class="rs-game-name">200 XP — VERIFIED BADGE</div><div class="rs-game-desc">One-time verified badge. Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="verified_badge">REDEEM</button></div></div>';
        html+='<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">📌 REWARD</div><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Pin one eligible post. Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="pin">REDEEM</button></div></div>';
        html+='<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">📣 REWARD</div><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Needs 3,000 XP + 20-day streak. Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">REDEEM</button></div></div>';
        html+='<div class="rs-g2-missing">Sign in with a registered account to redeem XP. Guest / anonymous sessions cannot redeem.</div></div>';
        return html;
      }
      if(!rewards.length){
        html+='<div class="rs-game-card rs-g2-reward" data-reward="verified_badge"><div class="rs-game-cat">✅ REWARD</div><div class="rs-game-name">200 XP — VERIFIED BADGE</div><div class="rs-game-desc">Redeem 200 XP once for a verified badge on your profile.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="verified_badge">REDEEM</button></div></div>';
        html+='<div class="rs-game-card rs-g2-reward" data-reward="pin"><div class="rs-game-cat">📌 REWARD</div><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Redeem 500 XP to pin one eligible post.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="pin">REDEEM</button></div></div>';
        html+='<div class="rs-game-card rs-g2-reward" data-reward="print_in_public"><div class="rs-game-cat">📣 REWARD</div><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Redeem 3,000 XP + 20-day streak to submit one eligible post for Print in Public (admin review).</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">REDEEM</button></div></div></div>';
        return html;
      }
      rewards.forEach(function(r){
        var icon=r.kind==='verified_badge'?'✅':(r.kind==='pin'?'📌':'📣');
        var owned=!!(r.owned || (r.kind==='verified_badge' && st && st.verified_badge));
        html+='<div class="rs-game-card rs-g2-reward" data-reward="'+esc(r.id)+'">';
        html+='<div class="rs-game-cat">'+icon+(r.kind==='verified_badge'?' SPECIAL':'')+' REWARD</div>';
        html+='<div class="rs-game-name">'+esc(r.label||((Number(r.xp_cost)||0).toLocaleString()+' XP — '+r.name))+'</div>';
        html+='<div class="rs-game-desc">'+esc(r.description||'')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+(owned?100:(r.progress_pct||0))+'%"></i></div>';
        html+='<div class="rs-g2-meta">Available XP: '+(Number(r.user_xp)!=null?Number(r.user_xp):0).toLocaleString()+' / '+(Number(r.xp_cost)||0).toLocaleString()+' needed</div>';
        if(r.kind==='print_in_public'){
          var lp=r.login_progress||(st&&st.login&&st.login.print_progress)||((st&&st.eligibility&&st.eligibility.print_login_progress)||'0/20');
          html+='<div class="rs-g2-meta">Print streak: day '+esc(String(lp).split('/')[0]||'0')+' of 20 consecutive login days · America/Bogota</div>';
        }
        if(owned) html+='<div class="rs-g2-missing">Already unlocked · permanent</div>';
        else if(r.requirements_missing&&r.requirements_missing.length) html+='<div class="rs-g2-missing">Missing: '+esc(r.requirements_missing.join(' · '))+'</div>';
        else if(!r.can_redeem&&(r.missing_xp||0)>0) html+='<div class="rs-g2-missing">Need '+(Number(r.missing_xp)||0).toLocaleString()+' more XP</div>';
        html+='<div class="rs-game-foot">';
        if(owned) html+='<button type="button" class="btn rs-game-btn is-locked" disabled>OWNED</button>';
        else html+='<button type="button" class="btn rs-game-btn'+(r.can_redeem?'':' is-locked')+'" data-g2-redeem="'+esc(r.id)+'"'+(r.can_redeem?'':' data-locked="1"')+'>REDEEM</button>';
        html+='</div></div>';
      });
      var reqs=(st&&st.requests)||[];
      if(reqs.length){
        html+='<div class="rs-g2-sec-sub" style="margin-top:10px">Your requests</div>';
        reqs.slice(0,5).forEach(function(q){
          html+='<div class="rs-game-card"><div class="rs-game-name">'+esc(q.reward_name||q.reward_kind)+(q.post_id?(' · #'+esc(q.post_id)):'')+'</div>';
          html+='<div class="rs-game-desc">Status: <b>'+esc(String(q.status||'').toUpperCase())+'</b>'+(q.reject_reason?(' · '+esc(q.reject_reason)):'')+' · Spent '+(Number(q.xp_spent)||0)+' XP</div></div>';
        });
      }
      return html+'</div>';
    }
function games2HistoryHtml(st){
      var hist=(st&&st.history)||[];
      var bal=st&&st.xp!=null?Number(st.xp):null;
      // Fallback: local ledger when server history is empty but balance exists.
      if(!hist.length){
        try{
          var un=(currentUser&&currentUser.name)||'';
          var led=typeof loadXpLedger==='function'?loadXpLedger():null;
          var dayMap=led&&led[un]?led[un]:null;
          var rows=[];
          if(dayMap&&typeof dayMap==='object'){
            Object.keys(dayMap).forEach(function(dk){
              var bucket=dayMap[dk];
              var evs=(bucket&&bucket.events)||(bucket&&bucket.items)||[];
              if(Array.isArray(evs)){
                evs.forEach(function(ev){
                  rows.push({
                    action:ev.action||ev.type||'xp',
                    amount:Number(ev.xp!=null?ev.xp:ev.amount)||0,
                    at:ev.at||ev.ts||null,
                    day_key:dk
                  });
                });
              }else if(bucket&&(bucket.earned||bucket.total)){
                rows.push({action:'legacy_day',amount:Number(bucket.earned||bucket.total)||0,day_key:dk,at:null});
              }
            });
          }
          rows.sort(function(a,b){return Number(b.at||0)-Number(a.at||0)});
          hist=rows.slice(0,25);
        }catch(eHist){}
      }
      var html='<div id="rs-g2-history" class="rs-g2-section"><div class="rs-g2-sec-kicker">XP HISTORY</div>';
      if(bal!=null) html+='<div class="rs-g2-sec-sub">Current balance: <b>'+bal.toLocaleString()+' XP</b> · claims, spends &amp; redemptions</div>';
      if(!hist.length){
        if(bal!=null&&bal>0){
          html+='<div class="rs-game-card"><div class="rs-game-desc">Balance synced from profile ('+bal.toLocaleString()+' XP). New claims and spends will appear here.</div></div></div>';
        }else{
          html+='<div class="rs-game-card"><div class="rs-game-desc">No XP movements yet.</div></div></div>';
        }
        return html;
      }
      hist.slice(0,25).forEach(function(e){
        var amt=Number(e.amount)||0;
        var when=e.at?new Date(Number(e.at)).toLocaleString():(e.day_key||'');
        html+='<div class="rs-g2-hist-row"><span>'+esc(e.action||'xp')+'</span><span class="'+(amt<0?'neg':'pos')+'">'+(amt>=0?'+':'')+amt+' XP</span><span>'+esc(when)+'</span></div>';
      });
      return html+'</div>';
    }
    function games2HeroStatsHtml(st, fallbackXp){
      var xp=st&&st.xp!=null?Math.max(0, Number(st.xp)||0):Math.max(0, Number(fallbackXp)||0);
      var done=st&&st.tasks_completed!=null?st.tasks_completed:0;
      var total=st&&st.tasks_total!=null?st.tasks_total:10;
      var next=st&&st.next_reward;
      var need=next?Number(next.need)||0:0;
      var pct=next?Number(next.pct)||0:0;
      var login=st&&st.login;
      var streak=login?Number(login.login_days)||0:0;
      var totalDays=login?Number(login.total_login_days)||0:0;
      var html='<div class="rs-g2-top rs-g2-top-compact"><div class="rs-g2-top-xp">'+xp.toLocaleString()+' XP total</div>';
      if(next){
        html+='<div class="rs-g2-top-next">Next: '+esc(next.name)+' · '+(need>0?(need.toLocaleString()+' XP left'):'Ready')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+pct+'%"></i></div>';
      }
      var bestLogin=login&&login.best_login_days!=null?Number(login.best_login_days)||0:streak;
      html+='<div class="rs-g2-top-meta">Tasks '+done+'/'+total+' today · Streak day '+streak+' · '+Math.max(totalDays, streak)+' days logged in · best streak '+bestLogin+'</div>';
      html+='<div class="rs-g2-top-meta">Daily tasks reset in '+esc(fmtGames2Reset(st&&st.resets_in_ms))+' (midnight Bogotá). Total XP stays.</div></div>';
      return html;
    }
    function games2MainGamesHtml(registered){
      window.__gamesHubSelected=String(window.__gamesHubSelected||'roulette');
      var html='<div id="rs-g2-maingames" class="rs-g2-section"><div class="rs-g2-sec-kicker">MAIN GAMES</div>';
      html+='<div class="rs-g2-sec-sub">Ruin Roulette · Dados · Triki — free plays, recovery, XP</div>';
      html+='<div class="rs-games-stack rs-games-stack-primary" role="list" aria-label="Main games">';
      // Exact order required: Roulette → Dice → Triki
      var gameOrder={roulette:0,dice:1,tic_tac_toe:2};
      var allowedGames={roulette:1,dice:1,tic_tac_toe:1};
      var featuredGames=RS_GAME_REGISTRY.filter(function(g){return g&&g.status==='live'&&allowedGames[g.id]}).slice().sort(function(a,b){
        return (gameOrder[a.id]!=null?gameOrder[a.id]:9)-(gameOrder[b.id]!=null?gameOrder[b.id]:9);
      }).slice(0,3);
      featuredGames.forEach(function(g){
        var ico=g.id==='tic_tac_toe'?'⭕':g.id==='roulette'?'🎰':g.id==='dice'?'🎲':'🎮';
        var skin=g.id==='tic_tac_toe'?' rs-game-triki':(g.id==='roulette'?' rs-game-roulette':(g.id==='dice'?' rs-game-dice':''));
        var title=g.id==='tic_tac_toe'?'TRIKI':(g.id==='dice'?'EXPOSURE DICE':(g.id==='roulette'?'RUIN ROULETTE':g.name));
        var left=gameFreeLeft(g.id);
        var rec=gameRecoveryLabel(g.id);
        var freeTxt=left>0?(left+' free left'):(rec||'Free uses exhausted · 24h recovery');
        var packTxt=(g.id==='roulette'||g.id==='dice'||g.id==='tic_tac_toe')?'10 Coins → 10 more':'';
        html+='<div class="rs-game-panel on" data-game-panel="'+esc(g.id)+'" role="listitem">';
        html+='<div class="rs-game-card rs-game-live'+skin+'">';
        html+='<div class="rs-game-ico" aria-hidden="true">'+ico+'</div>';
        html+='<div class="rs-game-cat">'+esc(g.category)+'</div>';
        html+='<div class="rs-game-name">'+esc(title)+'</div>';
        html+='<div class="rs-game-desc">'+esc(g.desc)+'</div>';
        html+='<div class="rs-game-meta-row">';
        html+='<span>'+esc(freeTxt)+'</span>';
        html+='<span>'+esc(rec||'24h recovery')+'</span>';
        if(packTxt) html+='<span>'+esc(packTxt)+'</span>';
        html+='</div>';
        html+='<div class="rs-free-left'+(left<=0?' exhausted':'')+'">'+esc(left>0?('Free uses: '+left+' / 3'):(rec||'Recovering · 24h cycle'))+'</div>';
        html+='<div class="rs-game-foot" style="margin-top:12px"><span class="rs-game-xp">'+(registered&&g.xp?('+'+g.xp+' XP'):'3 free · 24h')+'</span>';
        html+='<button type="button" class="btn rs-game-btn" data-open-game="'+esc(g.id)+'">PLAY</button></div></div>';
        html+='</div>';
      });
      html+='</div></div>';
      return html;
    }
    async function pickEligiblePostForReward(rewardId){
      return new Promise(function(resolve){
        var mine=[];
        try{
          var uname=String(currentUser.name||'').replace(/^@/,'').toLowerCase();
          var pool=(posts||[]).concat(typeof normalFeedPosts!=='undefined'?(normalFeedPosts||[]):[]);
          var seen={};
          mine=pool.filter(function(p){
            if(!p||!p.id||seen[p.id]) return false;
            var owner=String(p.user||p.username||'').replace(/^@/,'').toLowerCase();
            var ok=false;
            try{ok=typeof sameAccountPost==='function'?sameAccountPost(p,currentUser.name):(owner===uname)}catch(e){ok=owner===uname}
            if(!ok) return false;
            // Eligible: not deleted, preferably still live / own publication.
            if(p.deleted||p.removed) return false;
            seen[p.id]=1;
            return true;
          });
        }catch(e){mine=[]}
        if(!mine.length){resolve(null);return}
        if(mine.length===1){resolve(mine[0]);return}
        var ov=document.createElement('div');
        ov.className='modal-bg show';
        ov.style.zIndex='12050';
        ov.setAttribute('data-rs-xp-pick','1');
        var rows=mine.slice(0,20).map(function(p){
          var title=String(p.title||p.desc||'Post').slice(0,64);
          return '<button type="button" class="btn btn-secondary" data-xp-pick="'+esc(String(p.id))+'" style="width:100%;text-align:left;margin:0 0 8px">#'+esc(String(p.id))+' · '+esc(title)+'</button>';
        }).join('');
        ov.innerHTML='<div class="modal" style="max-width:420px"><div class="modal-h"><strong>Select a post</strong><button type="button" class="icon-btn" data-xp-pick-close="1">✕</button></div><div class="modal-b"><div style="font-size:13px;color:var(--muted);margin-bottom:10px">Choose which eligible post to use for <b>'+esc(String(rewardId||'reward').toUpperCase())+'</b>.</div>'+rows+'</div></div>';
        function close(val){ try{ov.remove()}catch(e){} resolve(val||null); }
        ov.addEventListener('click',function(ev){
          if(ev.target===ov || (ev.target&&ev.target.getAttribute&&ev.target.getAttribute('data-xp-pick-close'))) close(null);
          var btn=ev.target&&ev.target.closest?ev.target.closest('[data-xp-pick]'):null;
          if(btn){
            var id=btn.getAttribute('data-xp-pick');
            var hit=mine.filter(function(p){return String(p.id)===String(id)})[0]||null;
            close(hit);
          }
        });
        document.body.appendChild(ov);
      });
    }
    async function redeemGames2Reward(rewardId){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()){
          toast('Register / sign in to redeem XP');
          try{if(typeof showAuth==='function') showAuth('login')}catch(eA){}
          return;
        }
        rewardId=String(rewardId||'').toLowerCase().trim();
        if(!rewardId) return;
        if(window.__rsXpRedeemBusy){ toast('Redeem already in progress'); return; }
        window.__rsXpRedeemBusy=1;
        // Prefer live status for missing XP messaging before spending a pick.
        var st=null;
        try{st=await loadGames2Status(true)}catch(eS){st=__rsGames2Cache}
        var card=null;
        try{
          ((st&&st.rewards)||[]).forEach(function(r){
            if(r&&(String(r.id)===rewardId||String(r.kind)===rewardId)) card=r;
          });
        }catch(eC){}
        if(card && (card.owned || (card.kind==='verified_badge' && st && st.verified_badge))){
          toast('Verified badge already unlocked');
          window.__rsXpRedeemBusy=0;
          return;
        }
        if(card && !card.can_redeem){
          if(card.requirements_missing&&card.requirements_missing.length){
            toast('Missing: '+card.requirements_missing.join(' · '));
            window.__rsXpRedeemBusy=0;
            return;
          }
          var need=Number(card.missing_xp)||Math.max(0,(Number(card.xp_cost)||0)-(Number(card.user_xp)||0));
          if(need>0){ toast('Need '+need.toLocaleString()+' more XP'); window.__rsXpRedeemBusy=0; return; }
        }
        var isBadge=rewardId==='verified_badge' || (card&&card.kind==='verified_badge');
        var pick=null;
        if(!isBadge){
          pick=await pickEligiblePostForReward(rewardId);
          if(!pick){toast('Publish a post first, then redeem'); window.__rsXpRedeemBusy=0; return}
        }
        var dry=!!(window.__rsXpRedeemDryRun);
        var payload={action:'redeem',reward_id:rewardId,dry_run:dry||undefined};
        if(pick) payload.post_id=String(pick.id);
        var j=await apiGameXp(payload);
        if(!j||!j.ok){
          if(j&&j.error==='registered_only'){ toast(j.message||'Registered accounts only'); window.__rsXpRedeemBusy=0; return; }
          if(j&&j.error==='auth_required'){ toast(j.message||'Sign in to redeem'); try{showAuth('login')}catch(e){} window.__rsXpRedeemBusy=0; return; }
          if(j&&j.error==='already_owned'){ toast(j.message||'Already unlocked'); window.__rsXpRedeemBusy=0; return; }
          if(j&&j.error==='insufficient_xp'){
            var miss=Number(j.missing_xp)||Math.max(0,(Number(j.need)||0)-(Number(j.xp)||0));
            toast(miss>0?('Need '+miss.toLocaleString()+' more XP'):'Not enough XP');
            window.__rsXpRedeemBusy=0;
            return;
          }
          if(j&&j.missing&&j.missing.length) toast(j.missing.join(' · '));
          else toast((j&&(j.message||j.error))||'Redeem failed');
          window.__rsXpRedeemBusy=0;
          return;
        }
        if(j.dry_run){
          toast('SIMULATED · '+((j.reward_name)||rewardId)+' · would spend '+(j.would_spend||0)+' XP · balance '+(j.xp_before||0)+'→'+(j.xp_after||0));
          window.__rsXpRedeemBusy=0;
          return;
        }
        // XP deducted server-side — refresh balance + history immediately.
        try{ if(j.xp!=null && typeof applyXpFromServer==='function') applyXpFromServer(j.xp,{allowDecrease:true}); else if(j.xp!=null && typeof setUserXp==='function') setUserXp(Math.max(0,Number(j.xp)||0)); }catch(eX){}
        if(j.verified_badge || (j.request&&j.request.reward_kind==='verified_badge') || (String(j.status||'').toUpperCase()==='APPROVED' && isBadge)){
          try{if(currentUser&&currentUser.name) markXpVerified(currentUser.name,true)}catch(eM){}
        }
        __rsGames2Cache=null;
        var stLabel=String(j.status||((j.request&&j.request.status)||'')).toUpperCase();
        toast(((j.request&&j.request.reward_name)||rewardId)+' · '+ (stLabel||'OK') +' · XP updated');
        try{await loadGames2Status(true)}catch(eL){}
        try{renderChallengesHub()}catch(e){}
        try{paintProfileRetention()}catch(eP){}
      }catch(e){toast('Redeem failed')}
      finally{ window.__rsXpRedeemBusy=0; }
    }
    window.pickEligiblePostForReward=pickEligiblePostForReward;
window.redeemGames2Reward=redeemGames2Reward;
    async function renderAdminXpRewardRequests(){
      var box=document.getElementById('admin-xp-reward-list');
      if(!box) return;
      box.innerHTML='Loading…';
      try{
        var token='';
        try{token=localStorage.getItem('rs_admin_token')||localStorage.getItem('admin_token')||''}catch(e){}
        if(!token&&sb&&sb.auth){try{var s=(await sb.auth.getSession()).data.session;if(s) token=s.access_token||''}catch(e){}}
        var filter=(document.getElementById('admin-xpreq-filter')||{}).value||'pending';
        var j=await apiGameXp({action:'admin_list_requests',status:filter,admin_token:token});
        if(!(j&&j.ok)){box.innerHTML='<div class="empty">'+(j&&j.error||'Failed')+'</div>';return}
        var list=j.requests||[];
        if(!list.length){box.innerHTML='<div class="empty">No requests</div>';return}
        var html='';
        list.forEach(function(q){
          html+='<div class="admin-card" style="margin-bottom:10px">';
          html+='<div style="font-weight:900">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(q.username):q.username)+' · '+esc(q.reward_name||q.reward_kind)+'</div>';
          html+='<div style="font-size:12px;color:var(--muted);margin:4px 0">User ID: '+esc(q.user_id||'—')+' · Post #'+esc(q.post_id)+'</div>';
          html+='<div style="font-size:12px">XP before: '+(q.xp_before||0)+' · Spent: '+(q.xp_spent||0)+' · Status: <b>'+esc(String(q.status||'').toUpperCase())+'</b></div>';
          html+='<div style="font-size:12px">Age: '+(q.account_age_days||0)+'d · Active days: '+(q.active_days||0)+' · Extensions: '+(q.extensions_count||0)+'</div>';
          html+='<div style="font-size:11px;color:var(--muted)">'+esc(q.created_at?new Date(q.created_at).toLocaleString():'')+'</div>';
          if(String(q.status)==='pending'){
            html+='<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">';
            html+='<button class="btn btn-primary btn-sm" type="button" data-xp-approve="'+esc(q.id)+'">APPROVE</button>';
            html+='<button class="btn btn-danger btn-sm" type="button" data-xp-reject="'+esc(q.id)+'">REJECT</button></div>';
          }else if(q.reject_reason){
            html+='<div style="font-size:12px;margin-top:6px">Reason: '+esc(q.reject_reason)+'</div>';
          }
          html+='</div>';
        });
        box.innerHTML=html;
        Array.prototype.forEach.call(box.querySelectorAll('[data-xp-approve]'),function(btn){
          btn.onclick=async function(){
            var r=await apiGameXp({action:'admin_approve',request_id:btn.getAttribute('data-xp-approve'),admin_token:token});
            toast((r&&r.ok)?'Approved':((r&&r.error)||'Failed'));
            renderAdminXpRewardRequests();
          };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-xp-reject]'),function(btn){
          btn.onclick=async function(){
            var reason=prompt('Reject reason (XP refunded):','Does not meet requirements')||'Rejected';
            var r=await apiGameXp({action:'admin_reject',request_id:btn.getAttribute('data-xp-reject'),reason:reason,admin_token:token});
            toast((r&&r.ok)?'Rejected + XP refunded':((r&&r.error)||'Failed'));
            renderAdminXpRewardRequests();
          };
        });
        var badge=document.getElementById('ab-xpreq');
        if(badge){
          var pendingCount=0;
          try{
            var pj=await apiGameXp({action:'admin_list_requests',status:'pending',admin_token:token});
            pendingCount=(pj&&pj.requests&&pj.requests.length)||0;
          }catch(e){pendingCount=list.filter(function(x){return x.status==='pending'}).length}
          if(pendingCount>0){badge.hidden=false;badge.textContent=String(pendingCount)} else badge.hidden=true;
        }
      }catch(e){box.innerHTML='<div class="empty">Error loading</div>'}
    }
    window.renderAdminXpRewardRequests=renderAdminXpRewardRequests;

    async function adminXpToken(){
      var token='';
      try{token=localStorage.getItem('rs_admin_token')||localStorage.getItem('admin_token')||''}catch(e){}
      if(!token&&sb&&sb.auth){try{var s=(await sb.auth.getSession()).data.session;if(s) token=s.access_token||''}catch(e){}}
      return token;
    }
    async function loadAdminXpConfig(){
      try{
        var token=await adminXpToken();
        var j=await apiGameXp({action:'admin_get_config',admin_token:token});
        if(!(j&&j.ok&&j.config)){toast((j&&j.error)||'Failed to load XP config');return}
        var c=j.config;
        var el=document.getElementById('admin-xp-daily-claim');
        if(el) el.value=String(c.daily_claim_xp!=null?c.daily_claim_xp:10);
        var rewards=c.rewards||[];
        rewards.forEach(function(r){
          if(!r) return;
          if(r.id==='verified_badge'||r.kind==='verified_badge'){
            var v=document.getElementById('admin-xp-cost-verified'); if(v) v.value=String(r.xp_cost||300);
          }
          if(r.id==='pin'||r.kind==='pin'){
            var p=document.getElementById('admin-xp-cost-pin'); if(p) p.value=String(r.xp_cost||500);
          }
          if(r.id==='print_in_public'||r.kind==='print_in_public'){
            var pr=document.getElementById('admin-xp-cost-print'); if(pr) pr.value=String(r.xp_cost||3000);
          }
        });
        toast('XP config loaded');
      }catch(e){toast('XP config load failed')}
    }
    async function saveAdminXpConfig(){
      try{
        var token=await adminXpToken();
        var daily=Number((document.getElementById('admin-xp-daily-claim')||{}).value);
        var costV=Number((document.getElementById('admin-xp-cost-verified')||{}).value);
        var costP=Number((document.getElementById('admin-xp-cost-pin')||{}).value);
        var costPr=Number((document.getElementById('admin-xp-cost-print')||{}).value);
        var j=await apiGameXp({
          action:'admin_set_config',
          admin_token:token,
          daily_claim_xp:isFinite(daily)?daily:10,
          rewards:{
            verified_badge:{xp_cost:isFinite(costV)?costV:200},
            pin:{xp_cost:isFinite(costP)?costP:500},
            print_in_public:{xp_cost:isFinite(costPr)?costPr:3000}
          }
        });
        toast((j&&j.ok)?'XP config saved':((j&&j.error)||'Save failed'));
      }catch(e){toast('XP config save failed')}
    }
    async function renderAdminXpLedger(){
      var box=document.getElementById('admin-xp-ledger');
      if(!box) return;
      box.innerHTML='Loading…';
      try{
        var token=await adminXpToken();
        var user=((document.getElementById('admin-xp-user-filter')||{}).value||'').trim();
        var j=await apiGameXp({action:'admin_list_ledger',admin_token:token,user:user||undefined,limit:100});
        if(!(j&&j.ok)){box.innerHTML='<div class="empty">'+(j&&j.error||'Failed')+'</div>';return}
        var html='';
        if(j.xp!=null) html+='<div style="font-size:12px;margin-bottom:8px">Balance @'+esc(user)+': <b>'+Number(j.xp).toLocaleString()+' XP</b> · events '+Number(j.total_events||0)+'</div>';
        if(j.duplicates&&j.duplicates.length){
          html+='<div style="font-size:12px;color:#ff8a8a;margin-bottom:8px">⚠ Duplicate event_ids: '+j.duplicates.length+'</div>';
        }
        if(j.suspicious&&j.suspicious.length){
          html+='<div style="font-size:12px;margin-bottom:8px">Suspicious rows: '+j.suspicious.length+'</div>';
          j.suspicious.slice(0,8).forEach(function(s){
            html+='<div style="font-size:11px;color:var(--muted);margin:2px 0">'+esc(s.reason||s.kind||'sus')+' · @'+esc(s.username||s.user||'')+'</div>';
          });
        }
        var hist=j.history||[];
        if(!hist.length) html+='<div class="empty">No ledger events</div>';
        hist.forEach(function(e){
          var amt=Number(e.amount)||0;
          html+='<div class="admin-card" style="margin-bottom:6px;padding:8px 10px">';
          html+='<div style="font-weight:800;font-size:12px">@'+esc(e.username||e.user||'')+' · '+esc(e.action||'xp')+' · <span style="color:'+(amt<0?'#ff8a8a':'#7dffa0')+'">'+(amt>=0?'+':'')+amt+' XP</span></div>';
          html+='<div style="font-size:11px;color:var(--muted)">'+esc(e.event_id||e.id||'')+' · bal '+(e.balance_after!=null?e.balance_after:'—')+' · '+esc(e.at?new Date(Number(e.at)).toLocaleString():(e.day_key||''))+'</div>';
          html+='</div>';
        });
        box.innerHTML=html;
      }catch(e){box.innerHTML='<div class="empty">Error loading ledger</div>'}
    }
    window.loadAdminXpConfig=loadAdminXpConfig;
    window.saveAdminXpConfig=saveAdminXpConfig;
    window.renderAdminXpLedger=renderAdminXpLedger;

    async function apiGameTasks(payload){
      payload=payload||{};
      try{
        if(!payload.user) payload.user=coinUserId();
      }catch(e){}
      var r=await fetch('/api/game-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store'});
      return await r.json().catch(function(){return{ok:false}});
    }
    async function fetchTaskCatalog(game){
      game=String(game||'all');
      var list=RS_TASK_CATALOG_SEED.slice();
      try{
        var q='/api/game-tasks?action=list_catalog&game='+encodeURIComponent(game)+'&user='+encodeURIComponent(coinUserId());
        var r=await fetch(q,{cache:'no-store'});
        var j=await r.json().catch(function(){return null});
        if(j&&j.ok&&Array.isArray(j.catalog)&&j.catalog.length){
          list=j.catalog;
          if(j.points!=null) __taskPointsCache=Number(j.points)||0;
        } else {
          __taskPointsCache=getLocalPointsBalance();
        }
      }catch(e){
        __taskPointsCache=getLocalPointsBalance();
      }
      __taskCatalogCache=list;
      return list.filter(function(t){
        if(!t||t.active===false) return false;
        var g=String(t.game||'all');
        return g==='all'||g===game;
      });
    }
    function taskListElForGame(game){
      if(game==='dice') return document.getElementById('dice-task-list');
      if(game==='tic_tac_toe') return document.getElementById('ttt-task-list');
      if(game==='roulette') return document.getElementById('roulette-catalog-list');
      return null;
    }
    function pointsElForGame(game){
      if(game==='dice') return document.getElementById('dice-points-bal');
      if(game==='tic_tac_toe') return document.getElementById('ttt-points-bal');
      if(game==='roulette') return document.getElementById('roulette-points-bal');
      return null;
    }
    // —— Progressive play tasks (Roulette / Dice): max 15 pending, one per play ——
    var PROGRESSIVE_TASK_MAX=15;
    window.PROGRESSIVE_TASK_MAX=PROGRESSIVE_TASK_MAX;
    function progressiveStoreKey(){ return 'rs_progressive_play_tasks'; }
    function loadProgressiveStore(){
      try{return JSON.parse(localStorage.getItem(progressiveStoreKey())||'{}')||{}}catch(e){return{}}
    }
    function saveProgressiveStore(m){
      try{localStorage.setItem(progressiveStoreKey(),JSON.stringify(m||{}))}catch(e){}
    }
    function progressiveUserBucket(){
      var m=loadProgressiveStore();
      var u=gameTaskUserKey();
      if(!m[u]||typeof m[u]!=='object') m[u]={roulette:[],dice:[]};
      if(!Array.isArray(m[u].roulette)) m[u].roulette=[];
      if(!Array.isArray(m[u].dice)) m[u].dice=[];
      return {store:m,user:u,bucket:m[u]};
    }
    function getProgressiveEntries(game){
      game=String(game||'');
      if(game!=='roulette'&&game!=='dice') return [];
      var ctx=progressiveUserBucket();
      // Keep pending + recent completed for UI (cap is on pending only).
      return (ctx.bucket[game]||[]).slice(0,40);
    }
    function syncProgressiveEntryStatus(entry){
      if(!entry) return entry;
      try{
        var gt=entry.taskId?findGameTask(entry.taskId):findGameTaskBySession(entry.game, entry.playId);
        if(gt){
          entry.taskId=gt.id;
          entry.status=gt.status||entry.status||'assigned';
          if(gt.postId) entry.postId=gt.postId;
        }
      }catch(e){}
      return entry;
    }
    function listProgressiveTasks(game){
      return getProgressiveEntries(game).map(function(e){
        e=syncProgressiveEntryStatus(Object.assign({},e,{game:game}));
        var gt=e.taskId?findGameTask(e.taskId):null;
        return {
          entry:e,
          task:gt||{
            id:e.taskId||('prog_'+e.playId),
            gameId:game,
            sessionId:e.playId,
            title:e.title||'Task',
            desc:e.desc||'',
            instructions:e.instructions||e.desc||'',
            status:e.status||'assigned',
            wear:e.wear||'',
            pose:e.pose||'',
            proof:e.proof||'',
            where:e.where||'',
            permanent:!!e.permanent,
            free_delete:!!e.free_delete,
            deletion_tier:e.deletion_tier||'',
            rewardKind:e.rewardKind||'',
            autoPin:!!e.autoPin
          }
        };
      }).filter(function(row){
        // Keep completed briefly for UI; hide skipped/deleted from the active picker.
        var st=String((row.task&&row.task.status)||(row.entry&&row.entry.status)||'');
        return st!=='skipped' && st!=='deleted';
      });
    }
    function persistProgressiveEntries(game, arr){
      var ctx=progressiveUserBucket();
      ctx.bucket[game]=(arr||[]).slice(0,40);
      ctx.store[ctx.user]=ctx.bucket;
      saveProgressiveStore(ctx.store);
    }
    /**
     * After a completed play: append one challenge (max 15 pending). Idempotent per playId.
     * Does not consume another play. Returns the assigned game task or null if capped.
     */
    function registerProgressivePlayTask(game, playId, opts){
      opts=opts||{};
      game=String(game||'');
      playId=String(playId||'').trim();
      if((game!=='roulette'&&game!=='dice')||!playId) return null;
      var entries=getProgressiveEntries(game).map(function(e){return syncProgressiveEntryStatus(Object.assign({},e))});
      var existing=null;
      for(var i=0;i<entries.length;i++){
        if(String(entries[i].playId)===playId){ existing=entries[i]; break; }
      }
      if(existing){
        var reuseOpts=Object.assign({},opts,{
          gameId:game,
          sessionId:playId,
          title:opts.title||existing.title,
          desc:opts.desc||existing.desc,
          instructions:opts.instructions||existing.instructions||opts.desc||existing.desc
        });
        // Explicit reward/pin flags win — never keep a sticky PIN reward on a later non-pin assign.
        if(Object.prototype.hasOwnProperty.call(opts,'rewardKind')||Object.prototype.hasOwnProperty.call(opts,'reward_kind')){
          reuseOpts.rewardKind=opts.rewardKind||opts.reward_kind||'';
        }else{
          reuseOpts.rewardKind=existing.rewardKind||'';
        }
        if(Object.prototype.hasOwnProperty.call(opts,'autoPin')||Object.prototype.hasOwnProperty.call(opts,'auto_pin')){
          reuseOpts.autoPin=!!(opts.autoPin||opts.auto_pin);
        }else if(Object.prototype.hasOwnProperty.call(opts,'rewardKind')||Object.prototype.hasOwnProperty.call(opts,'reward_kind')){
          reuseOpts.autoPin=String(reuseOpts.rewardKind||'')==='pin_new_publication';
        }else{
          reuseOpts.autoPin=!!existing.autoPin;
        }
        // Explicit challengeId (including null) wins — never reattach a stale loss-task id.
        if(Object.prototype.hasOwnProperty.call(opts,'challengeId')) reuseOpts.challengeId=opts.challengeId||null;
        else if(existing.challengeId) reuseOpts.challengeId=existing.challengeId;
        var reused=assignGameTask(reuseOpts);
        existing.taskId=reused&&reused.id||existing.taskId;
        existing.status=(reused&&reused.status)||existing.status||'assigned';
        existing.rewardKind=(reused&&reused.rewardKind)||reuseOpts.rewardKind||'';
        existing.autoPin=!!(reused&&reused.autoPin);
        if(Object.prototype.hasOwnProperty.call(opts,'challengeId')) existing.challengeId=opts.challengeId||null;
        if(Object.prototype.hasOwnProperty.call(opts,'taskKind')) existing.taskKind=opts.taskKind||'';
        persistProgressiveEntries(game, entries);
        try{renderProgressiveTasks(game)}catch(e){}
        return reused;
      }
      // Cap applies per game (Roulette / Dice / Triki each have their own 15-slot list).
      // PIN / coin prizes bypass the challenge capacity — never lose a won reward.
      var rewardKindProg=String(opts.rewardKind||opts.reward_kind||'').toLowerCase();
      var isPinProgressive=!!(opts.autoPin||opts.auto_pin||rewardKindProg==='pin_new_publication');
      var isCoinsProgressive=!!(opts.coins_prize||opts.coinsPrize||rewardKindProg==='coins_10'||rewardKindProg==='coins'||rewardKindProg==='coin_prize');
      var pendingCount=entries.filter(function(e){
        if(isInactiveGameTaskStatus(e.status)) return false;
        // PIN / coin rewards do not consume this game's 15 mission slots.
        if(e.autoPin || String(e.rewardKind||'')==='pin_new_publication') return false;
        if(String(e.rewardKind||'')==='coins_10' || e.coins_prize) return false;
        return true;
      }).length;
      if(!isPinProgressive && !isCoinsProgressive && pendingCount>=PROGRESSIVE_TASK_MAX){
        try{renderProgressiveTasks(game)}catch(e){}
        try{toast('Capacity full ('+pendingTaskCapacityLabel(game)+'). Complete or delete a pending '+game+' task before receiving another mission.')}catch(e2){}
        return null;
      }
      // Drop oldest completed entries when the store grows large (keep pending intact).
      if(entries.length>=36){
        var pendKeep=entries.filter(function(e){return String(e.status||'')!=='completed'});
        var doneKeep=entries.filter(function(e){return String(e.status||'')==='completed'}).slice(0,8);
        entries=pendKeep.concat(doneKeep);
      }
      var gt=assignGameTask(Object.assign({},opts,{
        gameId:game,
        sessionId:playId,
        badge:opts.badge||game
      }));
      entries.unshift({
        playId:playId,
        taskId:gt&&gt.id||null,
        challengeId:opts.challengeId||null,
        title:opts.title||(gt&&gt.title)||'Task',
        desc:opts.desc||(gt&&gt.desc)||'',
        instructions:opts.instructions||(gt&&gt.instructions)||'',
        wear:opts.wear||'',
        pose:opts.pose||'',
        proof:opts.proof||'',
        where:opts.where||'',
        permanent:!!opts.permanent,
        free_delete:!!opts.free_delete,
        deletion_tier:opts.deletion_tier||'',
        rewardKind:opts.rewardKind||(gt&&gt.rewardKind)||'',
        autoPin:!!(opts.autoPin||(gt&&gt.autoPin)),
        taskKind:opts.taskKind||(gt&&gt.taskKind)||'',
        assignedPostIds:Array.isArray(opts.assignedPostIds)?opts.assignedPostIds.slice():((gt&&gt.assignedPostIds)||[]),
        commentNeed:opts.commentNeed!=null?opts.commentNeed:((gt&&gt.commentNeed)||null),
        commentedPostIds:(opts.commentedPostIds||(gt&&gt.commentedPostIds)||{}),
        commentProgress:opts.commentProgress!=null?opts.commentProgress:((gt&&gt.commentProgress)||0),
        questionId:opts.questionId||(gt&&gt.questionId)||'',
        questionText:opts.questionText||(gt&&gt.questionText)||'',
        answerText:opts.answerText||(gt&&gt.answerText)||'',
        answerSaved:!!(opts.answerSaved||(gt&&gt.answerSaved)),
        diceMode:opts.diceMode||opts.mode_id||(gt&&gt.diceMode)||'',
        mode_id:opts.mode_id||opts.diceMode||(gt&&gt.mode_id)||'',
        diceFace:opts.diceFace!=null?opts.diceFace:((gt&&gt.diceFace)||0),
        proof_type:opts.proof_type||(gt&&gt.proof_type)||'',
        submission_type:opts.submission_type||(gt&&gt.submission_type)||'',
        destination:opts.destination||(gt&&gt.destination)||'',
        task_id:opts.task_id||opts.catalog_task_id||(gt&&(gt.task_id||gt.catalog_task_id))||'',
        catalog_task_id:opts.catalog_task_id||opts.task_id||(gt&&(gt.catalog_task_id||gt.task_id))||'',
        task_title:opts.task_title||(gt&&gt.task_title)||opts.title||'',
        task_description:opts.task_description||(gt&&gt.task_description)||opts.desc||'',
        status:(gt&&gt.status)||'assigned',
        slot:pendingCount+1,
        at:Date.now()
      });
      persistProgressiveEntries(game, entries);
      try{renderProgressiveTasks(game)}catch(e){}
      return gt;
    }
    function progressiveStatusLabel(st, task){
      if(task&&isPinPublicationTask(task)&&String(st||'')!=='completed') return 'PIN A NEW PUBLICATION';
      if(task&&isCoinsRewardTask(task)){
        if(String(st||'')==='completed'||task.coinsClaimed||task.claimed) return 'CLAIMED';
        return 'CLAIM 10 COINS';
      }
      if(task&&typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask(task)&&String(st||'')!=='completed'){
        return 'COMMENTS '+commentPostsProgressLabel(task);
      }
      if(task&&typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(task)&&String(st||'')!=='completed'){
        return 'CONFESS';
      }
      if(task&&typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(task)&&String(st||'')!=='completed'){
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
      if(st==='completed') return 'COMPLETED';
      if(st==='pending_review'||st==='submitted'||st==='pending') return 'PENDING REVIEW';
      if(st==='rejected') return 'REJECTED';
      if(st==='accepted'||st==='in_progress') return 'IN PROGRESS';
      return 'AVAILABLE';
    }
    function renderProgressiveTasks(game){
      game=String(game||'');
      if(game!=='roulette'&&game!=='dice') return;
      var rows=listProgressiveTasks(game);
      // Persist synced statuses
      try{
        persistProgressiveEntries(game, rows.map(function(r){
          return Object.assign({}, r.entry, {
            taskId:r.task&&r.task.id||r.entry.taskId,
            status:(r.task&&r.task.status)||r.entry.status,
            rewardKind:(r.task&&r.task.rewardKind)||r.entry.rewardKind||'',
            autoPin:!!((r.task&&r.task.autoPin)||r.entry.autoPin)
          });
        }));
      }catch(e){}
      var capLabel=pendingTaskCapacityLabel(game);
      var pendingRows=rows.filter(function(r){return !isInactiveGameTaskStatus((r.task&&r.task.status)||(r.entry&&r.entry.status))});
      if(game==='roulette'){
        var wrap=document.getElementById('roulette-task-picker');
        var list=document.getElementById('roulette-task-list');
        var capElR=document.getElementById('roulette-task-capacity');
        if(capElR) capElR.textContent='Capacity '+capLabel;
        if(!wrap||!list) return;
        if(!rows.length){
          wrap.classList.remove('show');
          wrap.style.display='none';
          list.innerHTML='';
          return;
        }
        wrap.style.display='block';
        wrap.classList.add('show');
        var activeId=window.__activeGameTaskId||'';
        var shownN=pendingRows.length;
        var capNoteR=pendingRows.length>=PROGRESSIVE_TASK_MAX
          ? '<div class="rt-cap-full">Capacity full ('+esc(capLabel)+' for Roulette). Complete or delete a Roulette task before receiving another mission.</div>'
          : '<div class="rt-cap">Roulette '+shownN+' shown · Capacity '+esc(capLabel)+' (this game only)</div>';
        list.innerHTML=capNoteR+rows.map(function(row,i){
          var task=row.task;
          var st=String(task.status||'assigned');
          var isPin=isPinPublicationTask(task);
          var isCoins=isCoinsRewardTask(task);
          var isConfess=!!(task.confession||task.taskKind==='confess'||String(task.challengeId||'')==='confess_something');
          var isSel=activeId&&String(task.id)===String(activeId);
          var cls='roulette-task-card is-available';
          if(isPin) cls+=' is-pin-reward';
          if(isCoins) cls+=' is-coin-reward';
          if(st==='accepted'||st==='in_progress'||isSel) cls+=' is-accepted';
          if(isSel) cls+=' is-selected';
          if(st==='completed') cls+=' is-completed';
          if(st==='pending_review') cls+=' is-accepted';
          var desc=isPin
            ? pinPublicationPublicCopy()
            : sanitizeTaskPublicText(task.desc||task.instructions||task.questionText||'').replace(/\s+/g,' ').trim().slice(0,180);
          var cta=st==='completed'?'Done':(isPin?'Publish & pin':(isCoins?(task.coinsClaimed?'Claimed':'Claim'):(isConfess?'Confess':'Open')));
          var taskTitle=isPin?'PIN A NEW PUBLICATION':(task.title||'Roulette task');
          if(isConfess && /^confession\s*\d+$/i.test(String(task.title||'').trim()) && task.questionText){
            taskTitle=String(task.questionText).length>72 ? (String(task.questionText).slice(0,69)+'…') : String(task.questionText);
          }
          var delBtn=(st!=='completed')
            ? '<button type="button" class="btn btn-danger btn-sm rt-del-btn" data-del-task="'+esc(task.id)+'">DELETE</button>'
            : '';
          return '<div class="'+cls+'" data-prog-wrap="'+esc(task.id)+'">'
            +'<button type="button" class="roulette-task-btn '+(isPin?'is-pin-reward':'')+(isCoins?' is-coin-reward':'')+(st==='completed'?' is-completed':'')+(isSel?' is-selected is-accepted':'')+'" data-prog-task="'+esc(task.id)+'" data-prog-game="roulette">'
            +'<div class="rt-top"><span class="rt-status">Roulette · Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="rt-cta">'+esc(cta)+'</span></div>'
            +'<div class="rt-title">'+esc(taskTitle)+'</div>'
            +(desc?'<div class="rt-desc">'+esc(desc)+'</div>':'')
            +'</button>'
            +(delBtn?'<div class="rt-actions">'+delBtn+'</div>':'')
            +'</div>';
        }).join('');
        Array.prototype.forEach.call(list.querySelectorAll('[data-prog-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            selectProgressiveTask(btn.getAttribute('data-prog-task'),'roulette');
          };
        });
        Array.prototype.forEach.call(list.querySelectorAll('[data-del-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            if(btn.disabled) return;
            btn.disabled=true;
            try{deleteGameTask(btn.getAttribute('data-del-task'))}catch(eDel){}
            setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
          };
        });
        return;
      }
      // dice
      var listEl=document.getElementById('dice-task-list');
      var sec=document.getElementById('dice-tasks-section');
      var capElD=document.getElementById('dice-task-capacity');
      if(capElD) capElD.textContent='Capacity '+capLabel;
      if(!listEl) return;
      if(sec){ sec.classList.add('show'); sec.style.display='block'; }
      if(!rows.length){
        listEl.innerHTML='<div style="font-size:12px;color:var(--muted)">Play to unlock up to '+PROGRESSIVE_TASK_MAX+' Dice challenges. Capacity '+esc(capLabel)+'. Pick any order.</div>';
        return;
      }
      var shownDice=pendingRows.length;
      var capNoteD=pendingRows.length>=PROGRESSIVE_TASK_MAX
        ? '<div class="gt-cap-full">Capacity full ('+esc(capLabel)+' for Dice). Complete or delete a Dice task before receiving another mission.</div>'
        : '<div class="gt-cap">Dice '+shownDice+' shown · Capacity '+esc(capLabel)+' (this game only)</div>';
      listEl.innerHTML=capNoteD+rows.map(function(row,i){
        var task=row.task;
        var st=String(task.status||'assigned');
        var isPin=isPinPublicationTask(task);
        var cls='game-task-card';
        if(isPin) cls+=' is-pin-reward';
        if(st==='in_progress'||st==='accepted') cls+=' is-progress';
        if(st==='pending_review') cls+=' is-pending';
        if(st==='completed') cls+=' is-done';
        var desc=isPin
          ? pinPublicationPublicCopy()
          : sanitizeTaskPublicText(task.desc||task.instructions||'').replace(/\s+/g,' ').trim().slice(0,200);
        var ctaD=st==='completed'?'Done':(st==='skipped'?'Skipped':(isPin?'Publish & pin':'Open'));
        var delBtnD=(st!=='completed')
          ? '<button type="button" class="btn btn-danger btn-sm gt-del-btn" data-del-task="'+esc(task.id)+'">DELETE</button>'
          : '';
        return '<div class="'+cls+'" data-prog-wrap="'+esc(task.id)+'">'
          +'<button type="button" class="gt-open-btn" data-prog-task="'+esc(task.id)+'" data-prog-game="dice" style="display:block;width:100%;text-align:left;background:transparent;border:0;padding:0;color:inherit;font:inherit;cursor:pointer">'
          +'<div class="gt-top"><span class="gt-status">Dice · Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="gt-cta" style="font-size:11px;font-weight:900;letter-spacing:.06em;opacity:.9">'+esc(ctaD)+'</span></div>'
          +'<div class="gt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Dice task'))+'</div>'
          +(desc?'<div class="gt-desc">'+esc(desc)+'</div>':'')
          +'</button>'
          +(delBtnD?'<div class="gt-actions" style="display:flex;gap:8px;margin-top:8px">'+delBtnD+'</div>':'')
          +'</div>';
      }).join('');
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-prog-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          selectProgressiveTask(btn.getAttribute('data-prog-task'),'dice');
        };
      });
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-del-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          if(btn.disabled) return;
          btn.disabled=true;
          try{deleteGameTask(btn.getAttribute('data-del-task'))}catch(eDel){}
          setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
        };
      });
    }
    function selectProgressiveTask(taskId, game){
      game=String(game||'');
      var task=findGameTask(taskId);
      if(!task){
        // Rebuild from progressive entry if game-task store was pruned
        var rows=listProgressiveTasks(game);
        for(var i=0;i<rows.length;i++){
          if(String(rows[i].task.id)===String(taskId)||String(rows[i].entry.taskId)===String(taskId)){
            var e=rows[i].entry;
            var rebuildOpts={
              gameId:game,
              sessionId:e.playId,
              challengeId:e.challengeId||null,
              title:e.title,
              desc:e.desc,
              instructions:e.instructions||e.desc,
              wear:e.wear,pose:e.pose,proof:e.proof,where:e.where,
              permanent:!!e.permanent,free_delete:!!e.free_delete,deletion_tier:e.deletion_tier||'',
              rewardKind:e.rewardKind||'',autoPin:!!e.autoPin,
              badge:game,requireMedia:true,
              diceMode:e.diceMode||e.mode_id||'',
              mode_id:e.mode_id||e.diceMode||'',
              diceFace:e.diceFace||0,
              proof_type:e.proof_type||'',
              submission_type:e.submission_type||'',
              destination:e.destination||'',
              task_id:e.task_id||e.catalog_task_id||'',
              catalog_task_id:e.catalog_task_id||e.task_id||'',
              task_title:e.task_title||e.title||'',
              task_description:e.task_description||e.desc||''
            };
            // Dice catalog + legacy WEAR/POSE/PROOF keep their rolled mission — never re-enrich into confess/comment.
            if(game==='dice' && (rebuildOpts.diceMode || rebuildOpts.diceFace || rebuildOpts.catalog_task_id || rebuildOpts.wear || rebuildOpts.pose || rebuildOpts.proof || /\b(WEAR|POSE|PROOF|VESTIMENTA|PRUEBA)\s*:/i.test(String(rebuildOpts.desc||rebuildOpts.instructions||'')))){
              rebuildOpts.challengeId=null;
              rebuildOpts.taskKind='';
              rebuildOpts.confession=false;
              rebuildOpts.requireMedia=true;
              if(String(rebuildOpts.proof_type||'')==='confession'||String(rebuildOpts.proof_type||'')==='self_confirm'||String(rebuildOpts.proof_type||'')==='comment_posts'){
                rebuildOpts.proof_type=/\bvideo\b/i.test(String(rebuildOpts.desc||rebuildOpts.instructions||rebuildOpts.proof||''))?'video':'photo';
              }
            }else if(e.challengeId && typeof enrichLossTaskOptsFromSpawn==='function'){
              rebuildOpts=enrichLossTaskOptsFromSpawn(rebuildOpts, e.challengeId);
            }else if(e.taskKind==='comment_posts'||(typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask({challengeId:e.challengeId,taskKind:e.taskKind}))){
              rebuildOpts=buildCommentPostsLossTaskOpts(rebuildOpts, e.challengeId||COMMENT_POSTS_CHALLENGE_ID);
            }
            if(Array.isArray(e.assignedPostIds)&&e.assignedPostIds.length) rebuildOpts.assignedPostIds=e.assignedPostIds.map(String);
            if(e.commentNeed!=null) rebuildOpts.commentNeed=e.commentNeed;
            if(e.commentedPostIds) rebuildOpts.commentedPostIds=e.commentedPostIds;
            if(e.commentProgress!=null) rebuildOpts.commentProgress=e.commentProgress;
            if(e.questionId) rebuildOpts.questionId=e.questionId;
            if(e.questionText) rebuildOpts.questionText=e.questionText;
            if(e.answerText) rebuildOpts.answerText=e.answerText;
            if(e.answerSaved) rebuildOpts.answerSaved=!!e.answerSaved;
            if(e.taskKind) rebuildOpts.taskKind=e.taskKind;
            task=assignGameTask(rebuildOpts);
            break;
          }
        }
      }
      if(!task){toast('Task not found');return false}
      if(task.status==='completed'&&!isCoinsRewardTask(task)){toast('Already completed');return false}
      if(task.status==='skipped'){toast('Challenge was skipped');return false}
      if(task.status==='deleted'){toast('Task was deleted');return false}
      try{acceptGameTask(task.id)}catch(e){}
      // Selecting never consumes a play.
      if(game==='roulette'){
        try{
          lastRoulettePlayId=task.sessionId||lastRoulettePlayId;
          lastRouletteOpt={
            title:task.title,
            desc:task.desc||task.instructions||'',
            permanent:!!task.permanent,
            free_delete:!!task.free_delete,
            deletion_tier:task.deletion_tier||'',
            coins:Number(task.coins)||0,
            coins_prize:!!(task.coins_prize||isCoinsRewardTask(task)),
            confession:!!(task.confession||task.taskKind==='confess'),
            questionText:task.questionText||'',
            loss_task:task.challengeId||null
          };
          window.__rouletteAccepted={playId:task.sessionId,title:task.title,at:Date.now(),challengeId:task.challengeId||null};
          localStorage.setItem('rs_roulette_accepted',JSON.stringify(window.__rouletteAccepted));
          // Always sync (or clear) — never leave a stale loss-task id from another spin.
          window.__pendingRouletteChallengeId=task.challengeId||null;
          window.__composerReturn='roulette';
          localStorage.setItem('rs_composer_return','roulette');
        }catch(e){}
        if(isCoinsRewardTask(task)){
          try{renderProgressiveTasks(game)}catch(eR){}
          claimRouletteCoinsReward(task.sessionId||lastRoulettePlayId, lastRouletteOpt||task);
          return true;
        }
      }else if(game==='dice'){
        try{
          window.__composerReturn='dice';
          localStorage.setItem('rs_composer_return','dice');
          // Dice catalog evidence never carries a shared loss-task challenge id.
          window.__pendingDiceChallengeId=isDiceCatalogEvidenceTask(task)?null:(task.challengeId||null);
        }catch(e){}
      }
      try{renderProgressiveTasks(game)}catch(e){}
      return openGameTaskPublish(task);
    }
    window.registerProgressivePlayTask=registerProgressivePlayTask;
    window.renderProgressiveTasks=renderProgressiveTasks;
    window.selectProgressiveTask=selectProgressiveTask;
    window.listProgressiveTasks=listProgressiveTasks;
    window.getProgressiveEntries=getProgressiveEntries;

    async function renderGameTasksSection(game){
      game=String(game||'roulette');
      // Roulette + Dice: progressive play challenges only (no full catalog).
      if(game==='roulette'||game==='dice'){
        try{renderProgressiveTasks(game)}catch(e){}
        return;
      }
      var listEl=taskListElForGame(game);
      var ptsEl=pointsElForGame(game);
      if(!listEl) return;
      if(ptsEl) ptsEl.textContent='Points: '+(Number(__taskPointsCache)||getLocalPointsBalance())+' (not Coins)';
      // Tic-Tac-Toe: only show tasks genuinely assigned to this user (match-linked).
      // Never dump the full defeat/catalog list as if they were all pending.
      if(game==='tic_tac_toe'){
        try{pullPendingTasksFromServer()}catch(ePullT){}
        var assigned=pendingGameTasks().filter(function(t){
          return t && String(t.gameId||'')==='tic_tac_toe' && !isInactiveGameTaskStatus(t.status);
        });
        var capLabelT=pendingTaskCapacityLabel('tic_tac_toe');
        var capElT=document.getElementById('ttt-task-capacity');
        if(capElT) capElT.textContent='Capacity '+capLabelT;
        if(!assigned.length){
          listEl.innerHTML='<div style="font-size:12px;color:var(--muted);line-height:1.45">No assigned match tasks right now. Defeat tasks appear after a loss. PIN A NEW PUBLICATION appears after a 3-win reward.<br>Capacity '+esc(capLabelT)+'.</div>';
          return;
        }
        var capNoteT=assigned.length>=(window.PROGRESSIVE_TASK_MAX||15)
          ? '<div class="gt-cap-full">Capacity full ('+esc(capLabelT)+' for Triki). Complete or delete a Triki task before receiving another mission.</div>'
          : '<div class="gt-cap">Triki '+assigned.length+' shown · Capacity '+esc(capLabelT)+' (this game only)</div>';
        listEl.innerHTML=capNoteT+assigned.map(function(t){
          var st=String(t.status||'assigned');
          var isPin=isPinPublicationTask(t);
          var isCoins=typeof isCoinsRewardTask==='function'&&isCoinsRewardTask(t);
          var isCmt=typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask(t);
          var isConfess=typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(t);
          var isHum=typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(t);
          var isSelf=typeof isSelfConfirmLossTask==='function'&&isSelfConfirmLossTask(t);
          try{if(isCmt) t=ensureCommentPostsAssignment(t)||t}catch(eEnsT){}
          try{if(isHum) t=ensureHumiliatingAnswerAssignment(t)||t}catch(eEnsH){}
          var label='PENDING';
          if(isPin) label='PIN A NEW PUBLICATION';
          else if(isCoins) label='COIN REWARD';
          else if(isCmt) label='COMMENTS '+commentPostsProgressLabel(t);
          else if(isConfess) label='CONFESS';
          else if(isHum) label=t.answerSaved?'ANSWER SAVED':'ANSWER QUESTION';
          else if(isSelf) label=progressiveStatusLabel(st,t);
          else if(st==='accepted') label='IN PROGRESS';
          else if(st==='assigned') label='AVAILABLE';
          var xpHint=isPin?'PIN':(isCoins?'+10 Coins':'');
          try{
            if(!isPin && !isCoins){
              var def=t.challengeId?getChallengeDef(t.challengeId):null;
              if(def&&def.xp) xpHint='+'+def.xp+' XP';
              else if(def&&def.points) xpHint='+'+def.points+' pts';
              else xpHint='+20 XP';
            }
          }catch(eX){}
          var cls='game-task-card '+(isPin||isCoins?'is-pin-reward':'is-progress')+(isCoins?' is-coin-reward':'');
          var reqTxt='Complete the assigned match task';
          if(isPin) reqTxt='Create a new post — it pins automatically after publish';
          else if(isCoins) reqTxt='Tap Claim — credits 10 Coins immediately';
          else if(isCmt) reqTxt='Comment on 3 assigned feed posts';
          else if(isConfess) reqTxt='Write & auto-publish to Confessions';
          else if(isHum) reqTxt='Answer publishes to Confessions';
          else if(isSelf) reqTxt='Optional — confirm or skip';
          var ctaTxt='View task';
          if(isPin) ctaTxt='Publish & pin';
          else if(isCoins) ctaTxt='Claim';
          else if(isCmt) ctaTxt='Open · '+commentPostsProgressLabel(t);
          else if(isConfess) ctaTxt='Write confession';
          else if(isHum) ctaTxt='Answer question';
          else if(isSelf) ctaTxt='Open challenge';
          return '<div class="'+cls+'" data-assigned-task="'+esc(t.id)+'">'
            +'<div class="gt-top"><span class="gt-status">'+esc(label)+'</span><span class="gt-pts">'+esc(xpHint)+'</span></div>'
            +'<div class="gt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(t.title||'Match task'))+'</div>'
            +'<div class="gt-desc">'+esc(isPin?pinPublicationPublicCopy():sanitizeTaskPublicText(t.desc||t.instructions||'').slice(0,200))+'</div>'
            +'<div class="gt-reqs">'+esc(reqTxt)+'</div>'
            +'<div class="gt-actions" style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'
            +'<button type="button" class="btn btn-primary btn-sm" style="flex:1;font-weight:900;min-height:44px'+(isCoins?';background:#f5c518;color:#000;border:0':'')+'" data-view-task="'+esc(t.id)+'">'+esc(ctaTxt)+'</button>'
            +'<button type="button" class="btn btn-danger btn-sm gt-del-btn" style="min-height:44px;font-weight:900" data-del-task="'+esc(t.id)+'">DELETE</button>'
            +'</div>'
            +'</div>';
        }).join('');
        Array.prototype.forEach.call(listEl.querySelectorAll('[data-view-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            var tid=btn.getAttribute('data-view-task');
            var task=null;
            try{
              pendingGameTasks().forEach(function(x){if(x&&String(x.id)===String(tid)) task=x});
            }catch(e2){}
            if(task) openGameTaskPublish(task);
            else toast('Task not found');
          };
        });
        Array.prototype.forEach.call(listEl.querySelectorAll('[data-del-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            if(btn.disabled) return;
            btn.disabled=true;
            try{deleteGameTask(btn.getAttribute('data-del-task'))}catch(eDel){}
            setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
          };
        });
        return;
      }
      var tasks=await fetchTaskCatalog(game);
      listEl.innerHTML=(tasks||[]).map(function(t){
        var local=catalogProgressFor(t.id);
        var st=String((t.status)||(local&&local.status)||'available');
        var label=statusUiLabel(st);
        var cls='game-task-card';
        if(st==='in_progress'||st==='accepted') cls+=' is-progress';
        if(st==='pending_review') cls+=' is-pending';
        if(st==='completed') cls+=' is-done';
        return '<button type="button" class="'+cls+'" data-catalog-task="'+esc(t.id)+'" data-catalog-game="'+esc(game)+'">'
          +'<div class="gt-top"><span class="gt-status">'+esc(label)+'</span><span class="gt-pts">'+esc(String(t.points||0))+' PTS</span></div>'
          +'<div class="gt-title">'+esc(t.name||t.title||'Task')+'</div>'
          +'<div class="gt-desc">'+esc(String(t.description||t.desc||'').slice(0,160))+'</div>'
          +(t.requirements?'<div class="gt-reqs">Req: '+esc(String(t.requirements).slice(0,120))+' · '+(esc(String(t.proof_type||'photo').toUpperCase()))+'</div>':'')
          +'</button>';
      }).join('') || '<div style="font-size:12px;color:var(--muted)">No catalog tasks yet.</div>';
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-catalog-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          selectCatalogTask(btn.getAttribute('data-catalog-task'), btn.getAttribute('data-catalog-game')||game);
        };
      });
    }
    async function selectCatalogTask(taskId, game){
      taskId=String(taskId||'');
      game=String(game||'all');
      var tasks=__taskCatalogCache||RS_TASK_CATALOG_SEED;
      var t=null;
      for(var i=0;i<tasks.length;i++) if(String(tasks[i].id)===taskId){t=tasks[i];break;}
      if(!t){
        for(var j=0;j<RS_TASK_CATALOG_SEED.length;j++) if(String(RS_TASK_CATALOG_SEED[j].id)===taskId){t=RS_TASK_CATALOG_SEED[j];break;}
      }
      if(!t){toast('Task not found');return}
      var local=catalogProgressFor(taskId);
      if(local&&local.status==='completed'){toast('Already completed — points already awarded');return}
      setCatalogProgress(taskId,{status:'in_progress',selected_at:Date.now(),task:t});
      try{await apiGameTasks({action:'select_task',task_id:taskId,game:game,user:coinUserId()})}catch(e){}
      // Selecting never consumes plays/spins/rolls.
      var gt=assignGameTask({
        gameId:game==='all'?'challenges':game,
        sessionId:'catalog_'+taskId,
        challengeId:taskId,
        title:t.name,
        desc:t.description,
        instructions:(t.description||'')+'\n\nRequirements: '+(t.requirements||'')+'\nProof: '+(t.proof_type||'photo')+'\nPoints: '+(t.points||0),
        badge:game,
        requireMedia:t.proof_type!=='link'&&t.proof_type!=='admin_verify'
      });
      try{renderGameTasksSection(game)}catch(e){}
      toast('Task selected · '+(t.points||0)+' pts on approval · no play used');
      if(t.proof_type==='wall_post'||t.proof_type==='photo'||t.proof_type==='video'){
        openGameTaskPublish(gt);
      } else if(t.proof_type==='link'){
        var url=prompt('Paste your public link / proof URL:','');
        if(url){
          setCatalogProgress(taskId,{status:'pending_review',evidence:{url:url},submitted_at:Date.now()});
          try{await apiGameTasks({action:'submit_proof',task_id:taskId,url:url,user:coinUserId()})}catch(e){}
          toast('Proof submitted · PENDING REVIEW');
          try{renderGameTasksSection(game)}catch(e){}
        }
      } else {
        var note=prompt('Describe your proof for admin review:','');
        if(note){
          setCatalogProgress(taskId,{status:'pending_review',evidence:{note:note},submitted_at:Date.now()});
          try{await apiGameTasks({action:'submit_proof',task_id:taskId,note:note,user:coinUserId()})}catch(e){}
          toast('Submitted · PENDING REVIEW');
          try{renderGameTasksSection(game)}catch(e){}
        }
      }
    }
    function markCatalogTaskCompletedFromPublish(taskId, postId){
      if(!taskId) return;
      var t=null;
      var seed=RS_TASK_CATALOG_SEED;
      for(var i=0;i<seed.length;i++) if(seed[i].id===taskId){t=seed[i];break;}
      setCatalogProgress(taskId,{status:'pending_review',evidence_post_id:postId||null,submitted_at:Date.now()});
      try{apiGameTasks({action:'submit_proof',task_id:taskId,post_id:postId,user:coinUserId()})}catch(e){}
      // Points only after admin approve — do not credit here.
      return t;
    }
    window.renderGameTasksSection=renderGameTasksSection;
    window.selectCatalogTask=selectCatalogTask;
    window.fetchTaskCatalog=fetchTaskCatalog;
    window.getLocalPointsBalance=getLocalPointsBalance;
    window.creditLocalPoints=creditLocalPoints;
    window.RS_TASK_CATALOG_SEED=RS_TASK_CATALOG_SEED;
    window.apiGameTasks=apiGameTasks;

    function sanitizeTaskPublicText(text){
      // Strip internal matching / telegram / play identifiers from user-facing copy.
      var s=String(text||'');
      s=s.replace(/\bMatch:\s*\S+/gi,'');
      s=s.replace(/\btele(?:gram)?:\s*@?[\w.-]+/gi,'');
      s=s.replace(/\bChallenge ID:\s*\S+/gi,'');
      s=s.replace(/\bplay:\s*\S+/gi,'');
      s=s.replace(/\bsession(?:Id|_id)?:\s*\S+/gi,'');
      s=s.replace(/\btask_id:\s*\S+/gi,'');
      s=s.replace(/\broulett[e]?_[a-z0-9]+_[a-z0-9]+/gi,'');
      s=s.replace(/[ \t]{2,}/g,' ').replace(/\n{3,}/g,'\n\n').trim();
      return s;
    }
    function pinPublicationPublicCopy(){
      return 'Create a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.';
    }
    /**
     * Shared PIN A NEW PUBLICATION unlock for Roulette / Dice / Triki.
     * Creates one pending reward task (autoPin) + server grant. Idempotent per session.
     */
    function unlockPinPublicationReward(game, sessionId, opts){
      opts=opts||{};
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      sessionId=String(sessionId||opts.playId||('pin_'+game+'_'+Date.now().toString(36))).trim();
      if(!sessionId) return null;
      if(typeof isAnonPlayer==='function' && isAnonPlayer()){
        try{toast('Register to unlock PIN A NEW PUBLICATION')}catch(e){}
        return null;
      }
      // PIN rewards are special — never drop a won prize because challenge capacity is full.
      var taskOpts={
        gameId:game,
        sessionId:sessionId,
        challengeId:opts.challengeId||null,
        title:'PIN A NEW PUBLICATION',
        desc:pinPublicationPublicCopy(),
        instructions:'PIN A NEW PUBLICATION\n'+pinPublicationPublicCopy(),
        badge:opts.badge||game,
        requireMedia:true,
        rewardKind:'pin_new_publication',
        autoPin:true
      };
      var pinTask=null;
      // Roulette + Dice: progressive play store. Triki: direct game-task store.
      if(game==='roulette'||game==='dice'){
        pinTask=registerProgressivePlayTask(game, sessionId, taskOpts);
      }else{
        pinTask=assignGameTask(taskOpts);
      }
      if(!pinTask) return null;
      // PIN stays in the pending list only — never bind the publish composer until the user opens it.
      try{clearGameComposerState()}catch(eClearPin){}
      try{
        apiGamePlay({
          action:'grant_pin_publication_task',
          game:game,
          play_id:sessionId,
          session_id:sessionId,
          task_id:pinTask.id,
          user:coinUserId()
        }).catch(function(){});
      }catch(eGrant){}
      try{
        if(game==='roulette') renderProgressiveTasks('roulette');
        else if(game==='dice') renderProgressiveTasks('dice');
        else renderGameTasksSection('tic_tac_toe');
      }catch(eRend){}
      return pinTask;
    }
    window.unlockPinPublicationReward=unlockPinPublicationReward;
    function unlockCoinsReward(game, sessionId, opts){
      opts=opts||{};
      game=String(game||'roulette');
      sessionId=String(sessionId||opts.playId||('coins_'+game+'_'+Date.now().toString(36))).trim();
      if(!sessionId) return null;
      var amount=rouletteCoinsAmount(opts);
      var taskOpts={
        gameId:game,
        sessionId:sessionId,
        challengeId:opts.challengeId||null,
        title:opts.title||('You win '+amount+' coins'),
        desc:opts.desc||('You win '+amount+' coins. Tap Claim to credit them immediately.'),
        instructions:(opts.instructions||('You win '+amount+' coins.\nTap Claim — coins are credited immediately to your account. No admin approval.')),
        badge:opts.badge||game,
        requireMedia:false,
        rewardKind:'coins_10',
        coins:amount,
        coins_prize:true,
        coinsClaimed:false,
        taskKind:'coins_reward'
      };
      var coinTask=null;
      if(game==='roulette'||game==='dice'){
        coinTask=registerProgressivePlayTask(game, sessionId, taskOpts);
      }else{
        coinTask=assignGameTask(taskOpts);
      }
      return coinTask;
    }
    window.unlockCoinsReward=unlockCoinsReward;
    function buildGameProofCaption(task){
      task=task||{};
      // Pin rewards: clean user-facing instructions only — never Match/tele/IDs.
      if(isPinPublicationTask(task)){
        return 'PIN A NEW PUBLICATION\n'+pinPublicationPublicCopy();
      }
      var lines=[];
      var body=sanitizeTaskPublicText(task.instructions||task.desc||'');
      if(body) lines.push(body);
      // Ensure WEAR/POSE/PROOF/WHERE blocks stay intact when present on the task.
      try{
        ['wear','pose','proof','where'].forEach(function(k){
          if(!task[k]) return;
          var label=k.toUpperCase();
          if(body.toUpperCase().indexOf(label+':')>=0) return;
          lines.push(label+': '+String(task[k]));
        });
      }catch(e){}
      // Keep Match / Challenge IDs out of the visible caption — they stay in tags for validation.
      return lines.join('\n').trim() || String(task.title||'Game proof');
    }
    function buildGameProofTags(task, badgeKey){
      task=task||{};
      badgeKey=badgeKey||task.badge||task.gameId||'challenges';
      var badge=RS_GAME_BADGES[badgeKey]||RS_GAME_BADGES.challenges;
      var tags=['normal_feed','exposed',badge.tag];
      tags.push('game_origin:'+badgeKey);
      tags.push('game_task:'+String(task.id||'').replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,40));
      if(task.challengeId) tags.push('challenge_id:'+String(task.challengeId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,48));
      if(task.sessionId) tags.push('play:'+String(task.sessionId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,48));
      if(task.gameId==='roulette'){ tags.push('roulette','roulette_task'); }
      if(task.gameId==='dice'){ tags.push('dice','exposure_dice'); }
      if(task.gameId==='tic_tac_toe'){ tags.push('tic_tac_toe','ttt_challenge'); }
      if(task.gameId==='challenges'||badgeKey==='challenges'){ tags.push('challenge','challenge_proof'); }
      return tags.filter(function(x,i,a){return x&&a.indexOf(x)===i});
    }
    function syncLiveGameComposerPrefill(){
      // Keep pending prefill in sync with edits so leaving the panel does not wipe the challenge text.
      try{
        if(!window.__pendingGamePublish && !window.__activeGameTaskId) return;
        var pre=window.__pendingComposerPrefill||{};
        var titleEl=document.getElementById('new-title')||document.getElementById('post-title');
        var descEl=document.getElementById('new-desc')||document.getElementById('post-desc');
        var tagsEl=document.getElementById('new-tags');
        if(titleEl) pre.title=titleEl.value;
        if(descEl) pre.desc=descEl.value;
        if(tagsEl) pre.tags=tagsEl.value;
        window.__pendingComposerPrefill=pre;
        localStorage.setItem('rs_pending_composer_prefill', JSON.stringify(pre));
        if(window.__pendingGamePublish){
          localStorage.setItem('rs_pending_game_publish', JSON.stringify(window.__pendingGamePublish));
        }
      }catch(e){}
    }
    function bindGameComposerSync(){
      if(window.__gameComposerSyncBound) return;
      window.__gameComposerSyncBound=true;
      ['new-title','new-desc','new-tags'].forEach(function(id){
        var el=document.getElementById(id);
        if(!el) return;
        el.addEventListener('input', syncLiveGameComposerPrefill);
        el.addEventListener('change', syncLiveGameComposerPrefill);
      });
    }
    function loadGamePublishedMap(){
      try{
        var m=JSON.parse(localStorage.getItem('rs_game_published')||'{}')||{};
        // Merge legacy roulette-only map so re-publish of the same spin stays blocked.
        try{
          var legacy=JSON.parse(localStorage.getItem('rs_roulette_published')||'{}')||{};
          Object.keys(legacy).forEach(function(k){ if(m[k]==null) m[k]=legacy[k]; });
        }catch(eL){}
        return m;
      }catch(e){return{}}
    }
    function markGamePlayPublished(playId, postId){
      playId=String(playId||'').trim();
      if(!playId) return;
      try{
        var m=loadGamePublishedMap();
        m[playId]={at:Date.now(),postId:postId?String(postId):''};
        var keys=Object.keys(m);
        if(keys.length>240){
          keys.sort(function(a,b){return Number((m[a]&&m[a].at)||m[a]||0)-Number((m[b]&&m[b].at)||m[b]||0)});
          keys.slice(0,keys.length-200).forEach(function(k){delete m[k]});
        }
        localStorage.setItem('rs_game_published', JSON.stringify(m));
        // Keep legacy roulette key in sync for older UI paths.
        try{
          var claimed=JSON.parse(localStorage.getItem('rs_roulette_published')||'{}')||{};
          claimed[playId]=Date.now();
          localStorage.setItem('rs_roulette_published', JSON.stringify(claimed));
        }catch(eR){}
      }catch(e){}
    }
    function wasGamePlayPublished(playId){
      playId=String(playId||'').trim();
      if(!playId) return false;
      try{
        var m=loadGamePublishedMap();
        return !!(m[playId]);
      }catch(e){return false}
    }
    window.loadGamePublishedMap=loadGamePublishedMap;
    window.markGamePlayPublished=markGamePlayPublished;
    window.wasGamePlayPublished=wasGamePlayPublished;
    function validateGameProofBeforePublish(){
      restorePendingGameComposer();
      var gpub=window.__pendingGamePublish;
      if(!gpub || !(gpub.taskId||gpub.challengeId||gpub.playId)) return true;
      try{
        if(gpub.playId && wasGamePlayPublished(gpub.playId)){
          toast('This result was already published');
          return false;
        }
      }catch(eDup){}
      var task=gpub.taskId?findGameTask(gpub.taskId):null;
      if(!task && gpub.playId) task=findGameTaskBySession(gpub.game, gpub.playId);
      if(task && task.status==='completed'){
        toast('This challenge was already completed');
        return false;
      }
      // Require media for proofs that demand it.
      if((!task || task.requireMedia!==false) && !(photos&&photos.length)){
        toast('Add proof photos/videos for this challenge');
        return false;
      }
      // Ensure identity tags still reference the assigned challenge (re-inject if user cleared them).
      try{
        var tagsEl=document.getElementById('new-tags');
        var cur=(tagsEl&&tagsEl.value||'').split(',').map(function(t){return t.trim().replace(/^#/,'')}).filter(Boolean);
        var must=buildGameProofTags(task||{
          id:gpub.taskId,
          gameId:gpub.game,
          sessionId:gpub.playId,
          challengeId:gpub.challengeId,
          badge:gpub.badge
        }, gpub.badge||gpub.game_origin||gpub.game);
        must.forEach(function(t){ if(cur.indexOf(t)<0) cur.push(t); });
        if(tagsEl) tagsEl.value=cur.join(', ');
        if(window.__pendingComposerPrefill) window.__pendingComposerPrefill.tags=cur.join(', ');
        // Soft content check: description should still mention the challenge title when possible.
        var desc=(document.getElementById('new-desc')&&document.getElementById('new-desc').value||'').trim();
        var expectedTitle=String((task&&task.title)||(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.title)||'').trim();
        if(expectedTitle && desc && desc.toLowerCase().indexOf(expectedTitle.toLowerCase().slice(0,18))<0){
          // Keep editable — warn but do not block if identity tags are intact.
          console.warn('Game proof text diverged from assigned challenge title');
        }
      }catch(e){}
      syncLiveGameComposerPrefill();
      return true;
    }
    function forceWallProofComposer(){
      // Game/challenge proofs use the timed Feed composer (duration + extend), not permanent Wall.
      // One posts row → Feed EXTENDED + WALL → GAMES (tags keep GAME identity).
      window.__fromNormalFeed=false;
      window.__wallComposer=false;
      window.__profilePostMode=false;
      window.__gameTimedPublish=true;
      try{setExposurePostMode()}catch(e){}
      showPanel('post');
      try{
        var show=['post-title-group','post-gender-group','post-duration-group','post-extend-group','post-deletion-tier-group'];
        show.forEach(function(id){var el=document.getElementById(id);if(el)el.style.display='block'});
        var title=document.getElementById('post-panel-title');
        if(title) title.textContent='Publish Challenge';
        var note=document.getElementById('profile-post-note');
        if(note){
          note.style.display='block';
          if(!window.__pendingComposerPrefill||!window.__pendingComposerPrefill.note){
            note.innerHTML='<b style="color:#ff6a00">Challenge proof · Timed Feed</b> — choose duration, add media, review, then Publish. Appears in Feed to Extend + WALL → GAMES with the same timer. Nothing posts until you confirm.';
          }
        }
        var btn=document.getElementById('btn-publish');
        if(btn && !(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.btn)) btn.textContent='Publish';
        // Voluntary proofs default to free deletion unless the task already forced a tier.
        try{
          var gp=window.__pendingGamePublish;
          if(!(gp&&gp.deletion_tier)) setSelectedDeletionTier(selectedDeletionTier||'deletable');
        }catch(eTier){}
      }catch(e){}
      try{applyPendingComposerPrefill()}catch(e){}
      try{bindGameComposerSync()}catch(e){}
      try{updatePostPanelBackBtn()}catch(e){}
      setTimeout(function(){
        try{
          window.__wallComposer=false;
          window.__profilePostMode=false;
          window.__fromNormalFeed=false;
          window.__gameTimedPublish=true;
          var show2=['post-title-group','post-gender-group','post-duration-group','post-extend-group','post-deletion-tier-group'];
          show2.forEach(function(id){var el=document.getElementById(id);if(el)el.style.display='block'});
          var t=document.getElementById('post-panel-title');
          if(t) t.textContent='Publish Challenge';
          var note2=document.getElementById('profile-post-note');
          if(note2){
            note2.style.display='block';
            if(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.note){
              note2.innerHTML=window.__pendingComposerPrefill.note;
            }
          }
          applyPendingComposerPrefill();
          bindGameComposerSync();
          updatePostPanelBackBtn();
        }catch(e){}
      },0);
      setTimeout(function(){ try{applyPendingComposerPrefill();updatePostPanelBackBtn()}catch(e){} },50);
    }
    function openGameTaskPublish(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      // Opening one task must replace any sticky composer binding from another task (esp. PIN).
      try{detachStaleGameComposerForPlay(task)}catch(eDetach){}
      // Restore Exposure Dice catalog / legacy identity before any form routing.
      try{
        if(isDiceCatalogEvidenceTask(task)){
          task=sanitizeDiceAssignmentInPlace(task) || task;
        }
      }catch(eDiceSan){}
      // Coin prize → immediate Claim (no media composer).
      try{
        if(typeof isCoinsRewardTask==='function' && isCoinsRewardTask(task)){
          var coinGame=String(task.gameId||'roulette');
          if(coinGame==='triki'||coinGame==='ttt') coinGame='tic_tac_toe';
          if(typeof claimGameCoinsReward==='function') claimGameCoinsReward(coinGame, task.sessionId||'', task);
          else claimRouletteCoinsReward(task.sessionId||'', task);
          return true;
        }
      }catch(eCoins){}
      // Dice catalog + legacy WEAR/POSE/PROOF always open proof composer — never confession / comment / self-confirm.
      if(isDiceCatalogEvidenceTask(task)){
        return openDiceProofForm(task);
      }
      // Comment-on-3-posts loss task → feed comment UI (never the media proof composer).
      try{
        if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(task)){
          return openCommentPostsLossTask(task);
        }
      }catch(eCmt){}
      // Confess something → Wall text / Confessions format (opening alone does not complete).
      try{
        if(typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(task) && String(task.challengeId||'')!=='defeat_text'){
          return openConfessSomethingLossTask(task);
        }
      }catch(eConfess){}
      // Humiliating question → dedicated answer UI (never media composer).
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
      // Confession tasks → paper writing UI (never the media proof composer).
      // Never steal dice evidence that still shows WEAR/POSE/PROOF after a polluted challengeId.
      try{
        var confDef=task.challengeId?getChallengeDef(task.challengeId):null;
        var diceEvidenceBlob=[task.desc,task.instructions,task.title].map(function(x){return String(x||'')}).join('\n');
        var looksDiceWearPose=String(task.gameId||'')==='dice' && (task.wear||task.pose||task.proof||/\b(WEAR|POSE|PROOF|VESTIMENTA|PRUEBA)\s*:/i.test(diceEvidenceBlob));
        if(!looksDiceWearPose && ((confDef&&typeof isConfessionChallenge==='function'&&isConfessionChallenge(confDef)) || task.proof_type==='confession')){
          if(task.challengeId){
            try{openChallenge(task.challengeId);return true}catch(eOpen){}
          }
        }
        if(looksDiceWearPose){
          try{task=sanitizeDiceAssignmentInPlace(task)||task}catch(eSan2){}
          return openDiceProofForm(task);
        }
      }catch(eConf){}
      // Anonymous visitors may publish proofs — ensure a stable identity first.
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      var badgeKey=task.badge&&RS_GAME_BADGES[task.badge]?task.badge:(RS_GAME_BADGES[task.gameId]?task.gameId:'challenges');
      var badge=RS_GAME_BADGES[badgeKey]||RS_GAME_BADGES.challenges;
      var caption=buildGameProofCaption(task);
      var tags=buildGameProofTags(task, badgeKey);
      var delTier=task.deletion_tier||(task.permanent?'permanent':(task.free_delete?'deletable':''));
      // Remember which game opened New Post so ← returns to that result, not the feed.
      window.__composerReturn=String(task.gameId||badgeKey||'');
      try{localStorage.setItem('rs_composer_return', window.__composerReturn)}catch(e){}
      var isPinReward=isPinPublicationTask(task);
      // Roulette proof tasks stay in the challenge note. Title and description are the public post.
      var rouletteProof=String(task.gameId||'')==='roulette' && !isPinReward;
      var rouletteTaskText=String(task.title||task.desc||'Roulette task').trim();
      window.__pendingComposerPrefill={
        title:isPinReward?'PIN A NEW PUBLICATION':(rouletteProof?'':task.title),
        desc:isPinReward?('PIN A NEW PUBLICATION\n'+pinPublicationPublicCopy()):(rouletteProof?'':caption),
        tags:tags.join(', '),
        note:isPinReward
          ?('Reward · <strong>PIN A NEW PUBLICATION</strong> · choose duration, upload a NEW photo or video, then Publish. Your new post pins automatically for 48 hours and appears in Feed to Extend + WALL → GAMES. Selecting this does not use another spin, roll, or game.')
          :(rouletteProof
            ?('Challenge · <strong>Roulette</strong> · '+esc(rouletteTaskText)+' · choose duration, add media, write your own title and description, then Publish. Stays pending until you publish.')
            :('Challenge proof · <strong>'+esc((badge.emoji?badge.emoji+' ':'')+badge.label)+'</strong> · choose duration, add media, review, then Publish. Appears in Feed to Extend + WALL → GAMES with the same timer. Editable — stays pending until you publish.')),
        btn:isPinReward?'Publish & pin':'Publish',
        requireMedia:!!task.requireMedia
      };
      window.__pendingGamePublish={
        game:task.gameId,
        playId:task.sessionId,
        badge:badgeKey,
        challengeId:task.challengeId||null,
        taskId:task.id,
        game_origin:badgeKey,
        expectedTitle:task.title||'',
        requireMedia:!!task.requireMedia,
        permanent:!!(task.permanent||delTier==='permanent'),
        free_delete:!!(task.free_delete||delTier==='deletable'),
        deletion_tier:delTier||'',
        rewardKind:task.rewardKind||(isPinReward?'pin_new_publication':''),
        autoPin:!!(task.autoPin||isPinReward)
      };
      window.__pendingChallengePublish={
        challengeId:task.challengeId||null,
        gameId:task.gameId,
        sessionId:task.sessionId,
        taskId:task.id,
        at:Date.now()
      };
      try{localStorage.setItem('rs_pending_composer_prefill', JSON.stringify(window.__pendingComposerPrefill))}catch(e){}
      try{localStorage.setItem('rs_pending_game_publish', JSON.stringify(window.__pendingGamePublish))}catch(e){}
      if(task.permanent||delTier==='permanent'){
        try{setSelectedDeletionTier('permanent')}catch(e){}
        try{selectedDeletionTier='permanent'}catch(e){}
      }else if(task.free_delete||delTier==='deletable'){
        try{setSelectedDeletionTier('deletable')}catch(e){}
        try{selectedDeletionTier='deletable'}catch(e){}
      }
      forceWallProofComposer();
      try{updatePostPanelBackBtn()}catch(e){}
      try{if(task.gameId==='roulette') renderRouletteTaskPicker()}catch(e){}
      toast(isPinReward
        ?'Publish a NEW photo/video — it pins automatically after success'
        :'Add your media, review, then Publish — nothing posts automatically');
      return true;
    }
    function updatePostPanelBackBtn(){
      var btn=document.getElementById('btn-post-back');
      var spacer=document.getElementById('post-panel-h-spacer');
      if(!btn) return;
      var ret='';
      try{ret=String(window.__composerReturn||localStorage.getItem('rs_composer_return')||'')}catch(e){}
      if(!ret){
        try{
          restorePendingGameComposer();
          ret=String((window.__pendingGamePublish&&window.__pendingGamePublish.game)||'');
        }catch(e){}
      }
      var show=!!ret && (ret==='roulette'||ret==='dice'||ret==='tic_tac_toe'||ret==='challenges'||ret==='public-ia'||ret==='publicia');
      btn.style.display=show?'inline-flex':'none';
      if(spacer) spacer.style.display=show?'inline-block':'none';
      if(show && !btn.__rsBackBound){
        btn.__rsBackBound=1;
        btn.addEventListener('click',function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          backFromGameComposer();
        });
      }
    }
    function backFromGameComposer(){
      // Keep pending composer + game task state — only leave the panel.
      try{syncLiveGameComposerPrefill()}catch(e){}
      var ret='';
      try{ret=String(window.__composerReturn||localStorage.getItem('rs_composer_return')||'')}catch(e){}
      if(!ret){
        try{
          restorePendingGameComposer();
          ret=String((window.__pendingGamePublish&&window.__pendingGamePublish.game)||'');
        }catch(e){}
      }
      if(ret==='public-ia'||ret==='publicia'||ret==='public_ia'){
        try{openPublicIaGenerador()}catch(e){showPanel('public-ia')}
        return;
      }
      if(ret==='roulette'){
        returnToRoulette();
        return;
      }
      if(ret==='dice'){
        try{openDiceGame({restore:true})}catch(e){showPanel('dice')}
        return;
      }
      if(ret==='tic_tac_toe'||ret==='triki'||ret==='ttt'){
        try{startTicTacToeMenu()}catch(e){
          try{openChallengesHub()}catch(e2){showPanel('challenges')}
        }
        return;
      }
      if(ret==='challenges'){
        try{openChallengesHub()}catch(e){showPanel('challenges')}
        return;
      }
      showPanel('feed');
    }
    window.updatePostPanelBackBtn=updatePostPanelBackBtn;
    window.backFromGameComposer=backFromGameComposer;
    window.buildGameProofCaption=buildGameProofCaption;
    window.buildGameProofTags=buildGameProofTags;
    window.validateGameProofBeforePublish=validateGameProofBeforePublish;
    function restorePendingGameComposer(){
      try{
        if(!window.__pendingComposerPrefill){
          window.__pendingComposerPrefill=JSON.parse(localStorage.getItem('rs_pending_composer_prefill')||'null');
        }
        if(!window.__pendingGamePublish){
          window.__pendingGamePublish=JSON.parse(localStorage.getItem('rs_pending_game_publish')||'null');
        }
        if(!window.__composerReturn){
          window.__composerReturn=localStorage.getItem('rs_composer_return')||(window.__pendingGamePublish&&window.__pendingGamePublish.game)||null;
        }
      }catch(e){}
    }
    /**
     * Drop sticky composer / publish state so a previous PIN (or any other task)
     * cannot leak into a later spin/roll publish panel.
     * Pending tasks remain in the game lists — only the composer binding is cleared.
     */
    function clearGameComposerState(opts){
      opts=opts||{};
      try{
        var cur=window.__pendingGamePublish;
        if(opts.onlyIfTaskId && cur && String(cur.taskId||'')!==String(opts.onlyIfTaskId)) return false;
        if(opts.unlessTaskId && cur && String(cur.taskId||'')===String(opts.unlessTaskId)) return false;
        if(opts.onlyIfPin){
          var isPinSticky=false;
          try{isPinSticky=!!(cur&&(cur.autoPin||String(cur.rewardKind||'')==='pin_new_publication'))}catch(eP){}
          try{
            if(!isPinSticky && window.__pendingComposerPrefill){
              var pt=String((window.__pendingComposerPrefill.title||'')+(window.__pendingComposerPrefill.note||'')).toUpperCase();
              isPinSticky=pt.indexOf('PIN A NEW PUBLICATION')>=0;
            }
          }catch(eT){}
          if(!isPinSticky) return false;
        }
      }catch(eGuard){}
      window.__pendingComposerPrefill=null;
      window.__pendingGamePublish=null;
      window.__pendingChallengePublish=null;
      window.__pendingRoulettePublish=null;
      window.__pendingDicePublish=null;
      try{localStorage.removeItem('rs_pending_composer_prefill')}catch(e1){}
      try{localStorage.removeItem('rs_pending_game_publish')}catch(e2){}
      if(opts.clearReturn){
        try{window.__composerReturn=null;localStorage.removeItem('rs_composer_return')}catch(e3){}
      }
      return true;
    }
    /**
     * When a new play lands, detach any sticky composer binding that belongs to a
     * different task (especially a prior PIN reward). The prior task stays pending.
     */
    function detachStaleGameComposerForPlay(task){
      if(!task||!task.id){
        clearGameComposerState({onlyIfPin:true});
        return;
      }
      try{restorePendingGameComposer()}catch(e){}
      var cur=window.__pendingGamePublish;
      if(!cur) return;
      var sameTask=String(cur.taskId||'')===String(task.id);
      var samePlay=cur.playId && task.sessionId && String(cur.playId)===String(task.sessionId);
      if(sameTask||samePlay) return;
      clearGameComposerState();
    }
    window.clearGameComposerState=clearGameComposerState;
    window.detachStaleGameComposerForPlay=detachStaleGameComposerForPlay;
    window.assignGameTask=assignGameTask;
    window.acceptGameTask=acceptGameTask;
    window.completeGameTask=completeGameTask;
    window.pendingGameTasks=pendingGameTasks;
    window.openGameTaskPublish=openGameTaskPublish;
    window.forceWallProofComposer=forceWallProofComposer;
    window.findGameTask=findGameTask;
    window.normalizeGameOriginId=normalizeGameOriginId;
    window.detectGameOrigin=detectGameOrigin;
    window.gameOriginBadgeHtml=gameOriginBadgeHtml;
    window.openGameFromBadge=openGameFromBadge;
    document.addEventListener('click',function(ev){
      var printBtn=ev.target&&ev.target.closest&&ev.target.closest('[data-open-print-badge]');
      if(printBtn){
        try{ev.preventDefault();ev.stopPropagation()}catch(e){}
        openPrintPayPanel(ev);
        return;
      }
      var piaBtn=ev.target&&ev.target.closest&&ev.target.closest('[data-open-public-ia]');
      if(piaBtn){
        try{ev.preventDefault();ev.stopPropagation()}catch(e){}
        try{openPublicIaGenerador()}catch(e2){try{showPanel('public-ia')}catch(e3){}}
        return;
      }
      var t=ev.target&&ev.target.closest&&ev.target.closest('[data-open-game-badge]');
      if(!t) return;
      try{ev.preventDefault();ev.stopPropagation()}catch(e){}
      openGameFromBadge(t.getAttribute('data-open-game-badge'));
    },true);
    function getAnonSessionId(){
      try{
        var id=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
        if(id.length>=8) return id;
        id='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
        localStorage.setItem('rs_anon_session', id);
        localStorage.setItem('rs_anon_id', id);
        return id;
      }catch(e){
        return 'a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      }
    }
    function isAnonPlayer(){
      try{return typeof isAnonymousAccount==='function'?isAnonymousAccount():true}catch(e){return true}
    }
    window.getAnonSessionId=getAnonSessionId;
    window.isAnonPlayer=isAnonPlayer;
    window.GAME_FREE_USES=GAME_FREE_USES;
    window.GAME_FREE_RECOVERY_MS=GAME_FREE_RECOVERY_MS;
    window.__gameFreeLeft=window.__gameFreeLeft||{roulette:GAME_FREE_USES,dice:GAME_FREE_USES,tic_tac_toe:GAME_FREE_USES};
    window.__gameFreeRecovery=window.__gameFreeRecovery||{roulette:0,dice:0,tic_tac_toe:0};
    window.__fcLast=0;
    function formatGameRecoveryLeft(ms){
      ms=Math.max(0,Number(ms)||0);
      if(ms<=0) return '';
      var h=Math.floor(ms/3600000);
      var m=Math.floor((ms%3600000)/60000);
      var s=Math.floor((ms%60000)/1000);
      if(h>0) return h+'h '+m+'m';
      if(m>0) return m+'m '+s+'s';
      return s+'s';
    }
    function gameRecoveryEnds(id){
      var m=window.__gameFreeRecovery||{};
      return Math.max(0,Number(m[id])||0);
    }
    function gameRecoveryLabel(id){
      var ends=gameRecoveryEnds(id);
      if(!ends) return '';
      var left=ends-Date.now();
      if(left<=0) return '';
      return 'Recovers in '+formatGameRecoveryLeft(left);
    }
    window.formatGameRecoveryLeft=formatGameRecoveryLeft;
    window.gameRecoveryEnds=gameRecoveryEnds;
    window.gameRecoveryLabel=gameRecoveryLabel;
    window.__fcSpendLocks=window.__fcSpendLocks||{};
    function openNeedCoins(opts){
      opts=opts||{};
      var cost=Number(opts.cost||0)||10;
      var why=String(opts.why||'this');
      var actionKey=String(opts.action||why||'').toLowerCase();
      var isPinOrDelete=/pin|delete|remove/.test(actionKey);
      var isRoulettePack=/roulette/.test(actionKey)||/roulette/.test(String(why).toLowerCase());
      var isPrint=(String(why).toLowerCase()==='print' || cost>=350);
      // Official economy: $5 USD = 60 Coins. Pin/Delete/Roulette always highlight that min recharge pack.
      var pack=null;
      try{
        if((isPinOrDelete||isRoulettePack) && FC_PACKS && FC_PACKS.length){
          pack=FC_PACKS.find(function(p){return Number(p.usd)===5})||FC_PACKS[0];
        }else{
          for(var i=0;i<(FC_PACKS||[]).length;i++){
            if(Number(FC_PACKS[i].coins||0)>=cost){pack=FC_PACKS[i];break}
          }
          if(!pack && FC_PACKS && FC_PACKS.length) pack=FC_PACKS[FC_PACKS.length-1];
        }
      }catch(e){}
      if(!pack) pack={usd:5,coins:60,url:(typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:''),paypal:(typeof PAYPAL_ME!=='undefined'?PAYPAL_ME+'/5':'')};
      var packUsd=Number(pack.usd||5)||5;
      var packCoins=Number(pack.coins||60)||60;
      var actionCost=(typeof FC_COSTS!=='undefined' && (FC_COSTS.pin||FC_COSTS.delete))||10;
      var actionsFromPack=Math.max(1,Math.floor(packCoins/actionCost));
      var bal=Number(window.__fcLast||0)||0;
      try{closeModals()}catch(e){}
      try{var fm=document.getElementById('feature-modal');if(fm)fm.style.display='none'}catch(e){}
      var ov=document.getElementById('need-coins-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='need-coins-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.86);z-index:9200;display:flex;align-items:flex-end;justify-content:center;padding:16px';
        document.body.appendChild(ov);
      }
      var throneUrl=pack.url||(typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:'https://throne.com/mastersan/item/86473EC5-CFDC-4A8C-93FE-153A3F248899');
      var paypalUrl=pack.paypal||((typeof PAYPAL_ME!=='undefined'?PAYPAL_ME:'https://www.paypal.me/MartinJimenez205')+'/'+packUsd);
      var whyLabel=/^pin/i.test(actionKey)?'Pin':(/delete|remove/i.test(actionKey)?'Delete':why);
      var bodyHtml='';
      if(isPrint){
        var printNeed=cost>=450?450:(cost>=350?cost:350);
        var printCash=printNeed>=450?50:40;
        var printPack=printNeed>=450?'Premium':'Normal';
        bodyHtml='<p style="color:#bdbdbd;font-size:13px;line-height:1.4;margin:0 0 12px">'+printPack+' print needs '+printNeed+' Coins — that is the $'+printCash+' option. Pay $'+printCash+' cash or buy a pack with enough Coins. Normal $40 = 350 Coins · Premium $50 = 450 Coins.</p>'
          +'<a class="btn" href="'+(typeof THRONE_PRINT!=='undefined'?THRONE_PRINT:'https://throne.com/mastersan')+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;width:100%;margin-bottom:8px;background:#4c1d95;color:#fff;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins()">Pay on Throne</a>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:linear-gradient(135deg,#ff8a00,#ff3b1f);color:#111;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins();openCoinShop()">Buy $50 pack · 600 Coins</button>';
      }else{
        bodyHtml='<div style="background:#0c0c0e;border:1px solid rgba(255,106,0,.35);border-radius:14px;padding:14px 12px;margin-bottom:12px">'
          +'<div style="font-size:13px;color:#ffb35c;font-weight:800;margin-bottom:4px">60 Coins — $5 USD</div>'
          +'<div style="font-size:12px;color:#ddd;line-height:1.5">With those 60 Coins you can perform up to <strong style="color:#fff">'+actionsFromPack+' actions</strong> inside RuinExpose (Pin or Delete = '+actionCost+' Coins each).</div>'
          +'</div>'
          +'<div style="font-size:12px;color:#9a9aa3;margin:0 0 10px;text-align:center">Pay with an existing method · Coins credit after payment is confirmed</div>'
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">'
          +'<a class="btn" href="'+throneUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#4c1d95;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+'})}catch(e){}">Throne $'+packUsd+'</a>'
          +'<a class="btn" href="'+paypalUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#0070ba;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+',provider:\'paypal\'})}catch(e){}">PayPal $'+packUsd+'</a>'
          +'</div>'
          +'<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:8px;font-weight:800" onclick="try{navigator.clipboard.writeText(BTC_WALLET).then(function(){toast(\'BTC wallet copied\')}).catch(function(){toast(\'BTC: \'+BTC_WALLET)})}catch(e){toast(\'BTC: \'+BTC_WALLET)}">₿ Copy Bitcoin wallet</button>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:linear-gradient(135deg,#ff8a00,#ff3b1f);color:#111;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins();confirmCoinPackPaid({usd:'+packUsd+',coins:'+packCoins+',url:\''+String(throneUrl).replace(/'/g,'')+'\',paypal:\''+String(paypalUrl).replace(/'/g,'')+'\'})">I paid — request '+packCoins+' Coins</button>';
      }
      window.__coinsNeed={cost:cost,why:whyLabel,action:actionKey};
      var needLine=isRoulettePack
        ?('Not enough Coins. Recharge your wallet to unlock 10 spins. Need <strong style="color:#f5c518">'+cost+' Coins</strong>. Balance: <strong style="color:#fff">'+bal+'</strong>.')
        :('Need <strong style="color:#f5c518">'+cost+' Coins</strong> for '+esc(whyLabel)+'. Balance: <strong style="color:#fff">'+bal+'</strong>.');
      if(isRoulettePack && !isPrint){
        bodyHtml='<div style="background:#0c0c0e;border:1px solid rgba(255,106,0,.55);border-radius:14px;padding:14px 12px;margin-bottom:12px;box-shadow:0 0 0 1px rgba(255,106,0,.18)">'
          +'<div style="font-size:11px;letter-spacing:.12em;color:#ff6a00;font-weight:800;margin-bottom:4px">HIGHLIGHTED PACK</div>'
          +'<div style="font-size:14px;color:#ffb35c;font-weight:900;margin-bottom:4px">$5 · 60 Coins</div>'
          +'<div style="font-size:12px;color:#ddd;line-height:1.5">Buy Coins, then unlock 10 spins for 10 Coins.</div>'
          +'</div>'
          +'<div style="font-size:12px;color:#9a9aa3;margin:0 0 10px;text-align:center">Pay with an existing method · Coins credit after payment is confirmed</div>'
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">'
          +'<a class="btn" href="'+throneUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#4c1d95;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+'})}catch(e){}">Throne $'+packUsd+'</a>'
          +'<a class="btn" href="'+paypalUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#0070ba;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+',provider:\'paypal\'})}catch(e){}">PayPal $'+packUsd+'</a>'
          +'</div>'
          +'<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:8px;font-weight:800" onclick="try{navigator.clipboard.writeText(BTC_WALLET).then(function(){toast(\'BTC wallet copied\')}).catch(function(){toast(\'BTC: \'+BTC_WALLET)})}catch(e){toast(\'BTC: \'+BTC_WALLET)}">₿ Copy Bitcoin wallet</button>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:linear-gradient(135deg,#ff8a00,#ff3b1f);color:#111;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins();confirmCoinPackPaid({usd:'+packUsd+',coins:'+packCoins+',url:\''+String(throneUrl).replace(/'/g,'')+'\',paypal:\''+String(paypalUrl).replace(/'/g,'')+'\'})">Buy Coins</button>';
      }
      ov.innerHTML='<div style="width:100%;max-width:400px;background:#0a0a0c;border:1px solid #1c1c22;border-radius:18px;padding:18px 16px 16px;box-shadow:0 0 0 1px rgba(124,58,237,.12)">'
        +'<div style="font-size:10px;letter-spacing:.18em;color:#7c3aed;font-weight:800;margin-bottom:4px;font-family:Oswald,sans-serif">RECHARGE COINS</div>'
        +'<div style="font-size:20px;font-weight:900;margin-bottom:6px;font-family:Oswald,sans-serif;letter-spacing:.03em;text-transform:uppercase">Recharge Coins</div>'
        +'<p style="color:#bdbdbd;font-size:13px;line-height:1.45;margin:0 0 12px">'+needLine+'</p>'
        +bodyHtml
        +'<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:8px" onclick="closeNeedCoins();openCoinShop({cost:'+cost+',why:\''+String(whyLabel).replace(/'/g,'')+'\',action:\''+String(actionKey).replace(/'/g,'')+'\'})">See all packs</button>'
        +'<button type="button" class="btn btn-ghost" style="width:100%" onclick="closeNeedCoins()">Not now</button>'
        +'</div>';
      ov.style.display='flex';
      ov.onclick=function(e){if(e.target===ov)closeNeedCoins()};
      try{loadFagBalance().then(function(n){
        bal=Number(n)||0;
        var tip=ov.querySelector('p');
        if(tip) tip.innerHTML='Need <strong style="color:#f5c518">'+cost+' Coins</strong> for '+esc(whyLabel)+'. Balance: <strong style="color:#fff">'+bal+'</strong>.';
      })}catch(e){}
    }
    function closeNeedCoins(){
      var ov=document.getElementById('need-coins-modal');
      if(ov)ov.style.display='none';
    }
    window.openNeedCoins=openNeedCoins;
    window.closeNeedCoins=closeNeedCoins;
    function coinUserId(){
      try{
        if(window.currentUser && window.currentUser.name) return String(window.currentUser.name).replace(/^@/,'');
      }catch(e){}
      try{
        var uid=localStorage.getItem('rs_uid')||localStorage.getItem('rs_user');
        if(uid && String(uid).toLowerCase()!=='anon' && String(uid).toLowerCase()!=='guest') return String(uid).replace(/^@/,'');
      }catch(e){}
      return 'anon_'+getAnonSessionId();
    }
    async function cfWalletGet(user){
      // CF miss/cold paths intermittently hang ~8–9s (same class as /avatars 404).
      // Never await bare fetch — post-login loadFagBalance probed MasterSan + mastersan
      // sequentially and froze navigation until both returned.
      // CRITICAL: failures must return null — never invent balance 0 from timeouts/empty/errors.
      try{
        if(!user) return null;
        if(typeof cfLikelyDown==='function' && cfLikelyDown()) return null;
        var r=await (typeof cfFetch==='function'
          ? cfFetch('/wallet?user='+encodeURIComponent(user),{cache:'no-store'},2500)
          : fetchWithTimeout(CF_API+'/wallet?user='+encodeURIComponent(user),{cache:'no-store'},2500));
        if(!r || !r.ok) return null;
        var j=await r.json().catch(function(){return null});
        if(!j || typeof j!=='object') return null;
        if(j.ok===false) return null;
        if(j.balance==null && j.coins==null) return null;
        var bal=Number(j.balance!=null?j.balance:j.coins);
        if(bal!==bal || bal<0) return null;
        return bal;
      }catch(e){ return null; }
    }
    async function cfWalletAdd(user, coins){
      var body=JSON.stringify({user:user,add:Number(coins)||0,action:'admin_credit'});
      var r=await fetch(CF_API+'/wallet',{method:'POST',headers:{'Content-Type':'application/json'},body:body,cache:'no-store'});
      var j=await r.json().catch(function(){return{ok:false}});
      if(r.ok && j && j.ok!==false) return j;
      try{
        var token=await cfAdminLogin();
        r=await fetch(CF_API+'/wallet',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body,cache:'no-store'});
        j=await r.json().catch(function(){return{ok:false}});
      }catch(e){}
      return j;
    }
    async function migrateCoinsOnRename(oldName, newName){
      oldName=String(oldName||'').replace(/^@/,'').slice(0,40);
      newName=String(newName||'').replace(/^@/,'').slice(0,40);
      if(!oldName||!newName||oldName===newName)return 0;
      var moved=0;
      try{
        var r=await fetch(CF_API+'/wallet/rename',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({from:oldName,to:newName})
        });
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok) moved=Number(j.moved||j.balance||0)||0;
      }catch(e){}
      if(!moved){
        try{
          var oldBal=await cfWalletGet(oldName);
          if(oldBal>0){
            await cfWalletAdd(newName, oldBal);
            await cfWalletSpend(oldName, oldBal, 'rename_out', newName);
            moved=oldBal;
          }
        }catch(e){}
      }
      if(window.sb){
        try{
          var w=await sb.from('coin_wallets').select('user_id,balance').in('user_id',[oldName,newName]);
          var rows=w.data||[];
          var oldRow=rows.find(function(x){return String(x.user_id)===oldName});
          var newRow=rows.find(function(x){return String(x.user_id)===newName});
          var add=Number(oldRow&&oldRow.balance)||0;
          var cur=Number(newRow&&newRow.balance)||0;
          if(add){
            await sb.from('coin_wallets').upsert({user_id:newName,balance:cur+add});
            await sb.from('coin_wallets').update({balance:0}).eq('user_id',oldName);
          }
        }catch(e){}
        try{await sb.from('coin_ledger').update({user_id:newName}).eq('user_id',oldName)}catch(e){}
        try{await sb.from('coin_payments').update({user_id:newName}).eq('user_id',oldName)}catch(e){}
        try{await sb.from('coin_payments').update({username:newName}).eq('username',oldName)}catch(e){}
      }
      try{
        var map=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
        map[oldName]=newName;
        localStorage.setItem('rs_wallet_alias',JSON.stringify(map));
      }catch(e){}
      return moved;
    }
    async function cfWalletSpend(user, coins, action, ref){
      var r=await fetch(CF_API+'/wallet',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({user:user,spend:Number(coins)||0,action:action||'spend',ref:ref||''})
      });
      return r.json().catch(function(){return{ok:false}});
    }
async function claimPayPalPack(p){
      p=p||{};
      var user=(currentUser&&currentUser.name)||'';
      var email=(currentUser&&currentUser.email)||'';
      if(!user||user==='guest'){toast('Sign in to claim the coins');return}
      if(!email){toast('Tu cuenta necesita un correo para verificar el pago de PayPal');return}
      toast('Verificando tu pago de $'+Number(p.usd||0)+'…');
      try{
        var r=await fetch(CF_API+'/paypal/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:user,email:email,usd:Number(p.usd||0),coins:Number(p.coins||0),paypal_id:p.paypal_id||''})});
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok){toast('+'+(j.coins||p.coins)+' Coins acreditadas 🎉');try{await loadFagBalance()}catch(e){}return}
        toast((j&&j.error)||'We still have not found the payment. Try again in a few minutes.');
      }catch(e){console.warn('PayPal claim',e);toast('No se pudo verificar PayPal.')}
    }
    window.claimPayPalPack=claimPayPalPack;

    function loadCoinPending(){
      try{return JSON.parse(localStorage.getItem('rs_coin_pending')||'[]')||[]}catch(e){return []}
    }
    function saveCoinPending(arr){
      try{localStorage.setItem('rs_coin_pending',JSON.stringify((arr||[]).slice(0,25)))}catch(e){}
    }
    function pushCoinPending(row){
      var arr=loadCoinPending();
      arr.unshift(row);
      saveCoinPending(arr);
      return arr;
    }
    function markCoinPendingStatus(id, status, extra){
      var arr=loadCoinPending();
      for(var i=0;i<arr.length;i++){
        if(String(arr[i].id)===String(id)){
          arr[i].status=status;
          if(extra){for(var k in extra){if(Object.prototype.hasOwnProperty.call(extra,k))arr[i][k]=extra[k]}}
          arr[i].updatedAt=Date.now();
          break;
        }
      }
      saveCoinPending(arr);
      return arr;
    }
    function renderCoinPending(){
      var box=document.getElementById('coin-pending');
      if(!box)return;
      var uid=String(coinUserId()||'').replace(/^@/,'');
      var arr=loadCoinPending().filter(function(x){
        if(!x)return false;
        var u=String(x.user||'').replace(/^@/,'');
        return !u || !uid || u===uid || u==='anon';
      });
      var pending=arr.filter(function(x){return String(x.status||'pending')==='pending'});
      var recent=arr.filter(function(x){return String(x.status||'')==='credited'}).slice(0,3);
      if(!pending.length && !recent.length){box.style.display='none';box.innerHTML='';return}
      box.style.display='block';
      var html='';
      if(pending.length){
        html+='<div class="coins-lux-pending">'
          +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">'
          +'<div style="font-size:10px;letter-spacing:.18em;color:#ff6a00;font-weight:800">PENDING CREDIT</div>'
          +'<button type="button" class="coins-lux-link" style="padding:5px 10px" onclick="refreshCoinPending()">Refresh</button></div>'
          +'<div style="font-size:12px;color:#b8bcc8;line-height:1.45;margin:0 0 10px">You tapped <b style="color:#fff">I paid</b>. Master is crediting your Coins. Keep this page open — balance updates when approved.</div>'
          +pending.map(function(p){
            var when=p.at?ago(p.at):'just now';
            return '<div style="border-top:1px solid rgba(255,106,0,.22);padding:8px 0;display:flex;justify-content:space-between;gap:10px;align-items:flex-start">'
              +'<div><div style="font-weight:800;color:#fff">+'+esc(String(p.coins||0))+' Coins · $'+esc(String(p.usd||''))+'</div>'
              +'<div style="font-size:11px;color:#8b8793;margin-top:2px">@'+esc(String(p.user||uid||'you'))+' · '+esc(when)+'</div></div>'
              +'<span style="flex-shrink:0;font-size:10px;font-weight:900;letter-spacing:.6px;color:#000;background:#ff6a00;border-radius:4px;padding:4px 8px">PENDING</span></div>';
          }).join('')
          +'<a href="https://t.me/mastersan01" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;font-size:12px;color:#ff6a00;font-weight:800;text-decoration:none">Telegram @mastersan01 if it takes long →</a>'
          +'</div>';
      }
      if(recent.length){
        html+='<div class="coins-lux-credited">'
          +'<div style="font-size:10px;letter-spacing:.18em;color:#34d399;font-weight:800;margin-bottom:6px">CREDITED</div>'
          +recent.map(function(p){
            return '<div style="font-size:12px;color:#d7ebe1;padding:3px 0">+'+esc(String(p.coins||0))+' Coins · $'+esc(String(p.usd||''))+' <span style="color:#34d399;font-weight:800">✓</span></div>';
          }).join('')
          +'</div>';
      }
      box.innerHTML=html;
    }
    async function refreshCoinPending(){
      var before=Number(window.__fcLast||0);
      var after=0;
      try{after=await loadFagBalance()}catch(e){after=before}
      var arr=loadCoinPending();
      var pending=arr.filter(function(x){return String(x.status||'pending')==='pending'});
      if(pending.length && after>before){
        var gained=after-before;
        for(var i=0;i<arr.length && gained>0;i++){
          if(String(arr[i].status||'pending')!=='pending')continue;
          var c=Number(arr[i].coins||0)||0;
          if(c>0 && gained>=c){
            arr[i].status='credited';
            arr[i].creditedAt=Date.now();
            gained-=c;
          }
        }
        saveCoinPending(arr);
        toast('Coins credited · balance updated');
      }else if(pending.length){
        toast('Still pending · Master credits soon');
      }
      renderCoinPending();
      return after;
    }
    window.refreshCoinPending=refreshCoinPending;
    window.renderCoinPending=renderCoinPending;

    function syncCoinNeedBanner(){
      try{
        var el=document.getElementById('coin-need');
        if(!el) return;
        var need=window.__coinsNeed||null;
        if(!need || !(Number(need.cost)>0)){
          el.style.display='none';
          el.textContent='';
          return;
        }
        var bal=Number(window.__fcLast||0)||0;
        var cost=Number(need.cost)||0;
        var why=String(need.why||need.action||'this action');
        el.style.display='block';
        el.innerHTML='Need <strong style="color:#fff">'+cost+' Coins</strong> for '+esc(why)+' · you have <strong style="color:#fff">'+bal+'</strong>'+(bal>=cost?' · ready.':' · pick a pack below.');
      }catch(e){}
    }
    function openCoinShop(opts){
      opts=opts||{};
      if(opts.cost || opts.why || opts.action){
        window.__coinsNeed={cost:Number(opts.cost||0)||0,why:String(opts.why||opts.action||''),action:String(opts.action||opts.why||'')};
      }
      showPanel('coins');
      syncCoinNeedBanner();
      var box=document.getElementById('coin-packs');
      if(box){
        box.innerHTML='';
        var tip=document.createElement('div');
        tip.innerHTML='<div class="coins-lux-section">Packs</div><p class="coins-lux-section-sub">Pay · tap I paid · credit after admin confirms.</p>';
        box.appendChild(tip);
        FC_PACKS.forEach(function(p, idx){
          var card=document.createElement('div');
          var hot=p.usd===5;
          var premium=p.usd>=50;
          card.className='coins-lux-pack'+(hot?' is-min':'')+(premium?' is-premium':'');
          card.style.animationDelay=(0.04+idx*0.02)+'s';
          var h=document.createElement('div');
          h.className='coins-lux-pack-head';
          var badge='';
          if(hot) badge='<span class="coins-lux-badge is-min">Min</span>';
          else if(p.usd===25) badge='<span class="coins-lux-badge">Popular</span>';
          else if(premium) badge='<span class="coins-lux-badge">Premium</span>';
          h.innerHTML='<div class="coins-lux-pack-deal"><span class="coins-lux-pack-usd">$'+p.usd+'</span><span class="coins-lux-pack-arrow" aria-hidden="true">→</span><span class="coins-lux-pack-coins"><b>'+p.coins+'</b> Coins</span></div>'+badge;
          card.appendChild(h);
          var pays=document.createElement('div');
          pays.className='coins-lux-pay-row';
          function addBtn(parent, html, cls, fn){
            var x=document.createElement('button');
            x.type='button';
            x.className='coins-lux-pay'+(cls?' '+cls:'');
            x.innerHTML=html;
            x.onclick=fn;
            parent.appendChild(x);
            return x;
          }
          addBtn(pays,'<span class="pay-row"><svg class="pay-logo" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l2.2 4.5 5 .7-3.6 3.5.9 5.1L12 14.8 7.5 16.8l.9-5.1L4.8 8.2l5-.7L12 3z" fill="#c4b5fd"/><circle cx="12" cy="12" r="9.2" stroke="rgba(196,181,253,.55)" stroke-width="1.2"/></svg> Throne</span>','throne',function(){window.open(p.url||THRONE_HOME,'_blank','noopener');startPayTicket({kind:'coins',label:p.coins+' Coins pack',amount:'$'+p.usd,coins:p.coins});});
          addBtn(pays,'PayPal','paypal',function(){window.open(p.paypal||PAYPAL_ME,'_blank','noopener');startPayTicket({kind:'coins',label:p.coins+' Coins pack',amount:'$'+p.usd,coins:p.coins,provider:'paypal'});});
          addBtn(pays,'₿ BTC','btc',function(){try{navigator.clipboard.writeText(BTC_WALLET).then(function(){toast('BTC wallet copied')}).catch(function(){toast('BTC wallet: '+BTC_WALLET)})}catch(e){toast('BTC wallet: '+BTC_WALLET)}}).title='Copy Bitcoin wallet';
          card.appendChild(pays);
          addBtn(card,'I paid — request '+p.coins+' Coins','paid',function(){confirmCoinPackPaid(p);});
          var note=document.createElement('p');
          note.className='coins-lux-pack-note';
          note.textContent='Pending until Master confirms · Coins credit after approval';
          card.appendChild(note);
          box.appendChild(card);
        });
        var printBtn=document.createElement('button');
        printBtn.type='button';
        printBtn.className='coins-lux-print-btn';
        printBtn.textContent='PRINT';
        printBtn.setAttribute('aria-label','Open Print');
        printBtn.onclick=function(){openPrintDirty()};
        box.appendChild(printBtn);
        var page=document.createElement('div');
        page.className='coins-lux-custom';
        page.innerHTML='<div class="kicker">CUSTOM</div><h3>Custom videos</h3><p>Message on Telegram for personalized exposure.</p><a class="coins-lux-pay paid" href="https://t.me/mastersan01" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Telegram · @mastersan01</a><a class="coins-lux-pay paid" href="https://x.com/ruinexposee" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">X · @ruinexposee</a>';
        box.appendChild(page);
      }
      try{
        if(window.CoinBalance && typeof window.CoinBalance.refresh==='function'){
          window.CoinBalance.refresh({reason:'coin-shop'}).then(function(){syncCoinNeedBanner()}).catch(function(){syncCoinNeedBanner()});
        } else {
          loadFagBalance().then(function(){syncCoinNeedBanner()}).catch(function(){syncCoinNeedBanner()});
        }
      }catch(eShopBal){
        try{loadFagBalance().then(function(){syncCoinNeedBanner()}).catch(function(){syncCoinNeedBanner()})}catch(e2){}
      }
      renderCoinPending();
      try{
        clearInterval(window.__coinPendingPoll);
        window.__coinPendingPoll=setInterval(function(){
          if(typeof sbBackgroundPollOk==='function' && !sbBackgroundPollOk()) return;
          var arr=loadCoinPending().filter(function(x){return String(x.status||'pending')==='pending'});
          if(!arr.length){clearInterval(window.__coinPendingPoll);return}
          refreshCoinPending();
        },20000);
      }catch(e){}
    }

    function coinReqProgress(on, label){
      var box=document.getElementById('coin-packs');
      if(!box)return;
      var bar=document.getElementById('coin-req-progress');
      if(!on){if(bar)bar.remove();return}
      if(!bar){
        bar=document.createElement('div');
        bar.id='coin-req-progress';
        bar.className='coins-lux-pending';
        box.insertBefore(bar, box.firstChild);
      }
      bar.innerHTML='<div style="font-size:12px;font-weight:800;margin-bottom:6px;color:#fff">'+(label||'Sending request…')+'</div><div style="height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden"><div style="height:8px;width:35%;background:linear-gradient(90deg,#ff6a00,#9f1239);animation:coinbar 1.1s ease-in-out infinite"></div></div>';
      if(!document.getElementById('coinbar-style')){
        var st=document.createElement('style');st.id='coinbar-style';st.textContent='@keyframes coinbar{0%{width:15%;margin-left:0}50%{width:55%;margin-left:20%}100%{width:15%;margin-left:0}}';
        document.head.appendChild(st);
      }
    }
    async function confirmCoinPackPaid(p){
      p=p||{};
      var usd=Number(p.usd||10), coins=Number(p.coins||110);
      var user=coinUserId()||((currentUser&&currentUser.name)||'anon');
      user=String(user).replace(/^@/,'');
      // Anonymous sessions cannot receive Coins credit — register first.
      try{
        if((typeof isAnonymousAccount==='function'&&isAnonymousAccount()) || !user || user==='anon' || user==='guest' || /^anon[_:]/i.test(user)){
          toast('Register to recharge Coins. Guests can still pay $5 to delete a post.');
          try{showAuth('register')}catch(e){}
          return false;
        }
      }catch(e){}
      var localId='cp_'+Date.now().toString(36)+Math.floor(Math.random()*1e5).toString(36);
      var balBefore=Number(window.__fcLast||0);
      coinReqProgress(true,'Sending I paid · '+coins+' Coins for @'+user);
      toast('Sending request…');
      function rememberPending(reqId){
        pushCoinPending({
          id:localId,
          reqId:reqId||'',
          user:user,
          usd:usd,
          coins:coins,
          status:'pending',
          balBefore:balBefore,
          at:Date.now()
        });
        renderCoinPending();
        try{
          var box=document.getElementById('coin-pending');
          if(box) box.scrollIntoView({behavior:'smooth',block:'nearest'});
        }catch(e){}
      }
      try{
        var req=await cfCreateRequest({kind:'coins',user:user,amount:'$'+usd,coins:coins,provider:'manual',label:coins+' Coins recharge',payload:{requested_coins:coins,usd:usd}});
        try{await notifyAdminPayment({kind:'coins',user:user,amount:'$'+usd,label:coins+' Coins pack',message:'COIN RECHARGE REQUEST · @'+user+' · $'+usd+' · '+coins+' Coins'});}catch(e){}
        rememberPending(req&&(req.id||req.request_id)||'');
        coinReqProgress(true,'In Pending credit · waiting for Master…');
        setTimeout(function(){coinReqProgress(false)},2500);
        toast('Pending · +'+coins+' Coins for @'+user);
        try{renderAdminReqTab('pays')}catch(e){}
      }catch(e){
        try{
          await notifyAdminPayment({kind:'coins',user:user,amount:'$'+usd,label:coins+' Coins pack',message:'COIN RECHARGE REQUEST · @'+user+' · $'+usd+' · '+coins+' Coins'});
          rememberPending('');
          coinReqProgress(true,'In Pending credit · waiting for Master…');
          setTimeout(function(){coinReqProgress(false)},2500);
          toast('Pending · request sent for @'+user);
        }catch(e2){coinReqProgress(false);toast((e&&e.message)||'Could not send request.');}
      }
    }
    window.confirmCoinPackPaid=confirmCoinPackPaid;

    var __fcBalInflight=null;
    var __fcBalGen=0;
    var __fcBalRetryTimer=null;
    var __fcBalRetryCount=0;
    window.__fcBalOk=window.__fcBalOk||false;
    window.__fcBalAt=window.__fcBalAt||0;
    window.__fcBalLoading=window.__fcBalLoading||false;
    /**
     * CoinBalance — global source of truth for header pill + Recharge Coins vault.
     * Listens via auth hydrate / ensureLoaded; never flashes 0 while a registered
     * session is still resolving. Header and #coin-balance-n both paint from here.
     */
    window.CoinBalance=(function(){
      var listeners=[];
      function getState(){
        return {
          balance: window.__fcBalOk ? (Number(window.__fcLast||0)||0) : null,
          loading: !!window.__fcBalLoading,
          ready: !!window.__fcBalOk,
          userId: String(window.__fcWalletUser||'')
        };
      }
      function emit(){
        var st=getState();
        for(var i=0;i<listeners.length;i++){
          try{listeners[i](st)}catch(e){}
        }
      }
      function subscribe(fn){
        if(typeof fn!=='function') return function(){};
        listeners.push(fn);
        try{fn(getState())}catch(e){}
        return function(){ listeners=listeners.filter(function(x){return x!==fn}); };
      }
      function clearLoadingUi(){
        try{
          var nEl=document.getElementById('coin-balance-n');
          var el=document.getElementById('coin-balance');
          var hn=document.getElementById('hdr-fc-n');
          var h=document.getElementById('hdr-fc');
          if(nEl){ nEl.classList.remove('is-loading'); nEl.removeAttribute('aria-busy'); }
          if(hn){ hn.classList.remove('is-loading'); hn.removeAttribute('aria-busy'); }
          if(el) el.classList.remove('is-loading');
          if(h) h.classList.remove('is-loading');
        }catch(e){}
      }
      function paintLoading(){
        window.__fcBalLoading=true;
        try{
          var nEl=document.getElementById('coin-balance-n');
          var el=document.getElementById('coin-balance');
          var hn=document.getElementById('hdr-fc-n');
          var h=document.getElementById('hdr-fc');
          if(nEl){
            nEl.textContent='—';
            nEl.classList.add('is-loading');
            nEl.setAttribute('aria-busy','true');
          }
          if(hn){
            hn.textContent='… Coins';
            hn.classList.add('is-loading');
            hn.setAttribute('aria-busy','true');
          }
          if(el) el.classList.add('is-loading');
          if(h) h.classList.add('is-loading');
        }catch(e){}
        emit();
      }
      function likelyRegisteredShell(){
        try{
          if(typeof isRegistered==='function' && isRegistered()) return true;
          var role='';
          try{role=String(localStorage.getItem('rs_role')||'')}catch(e){}
          if(role==='user'){
            var uid='';
            try{uid=String(localStorage.getItem('rs_uid')||'')}catch(e2){}
            if(uid && typeof isAnonymousAccountName==='function' && !isAnonymousAccountName(uid)) return true;
            if(uid && uid.indexOf('anon_')!==0 && uid!=='guest' && uid!=='anon') return true;
          }
        }catch(e){}
        return false;
      }
      function beginLoadingIfNeeded(){
        if(window.__fcBalOk) return false;
        if(!likelyRegisteredShell()) return false;
        paintLoading();
        return true;
      }
      function setGuestZero(){
        window.__fcBalLoading=false;
        window.__fcBalOk=true;
        window.__fcLast=0;
        window.__fcBalAt=Date.now();
        clearLoadingUi();
        if(typeof paintFcBalanceUi==='function') paintFcBalanceUi(0);
        emit();
      }
      function resetForLogout(){
        __fcBalGen++;
        __fcBalRetryCount=0;
        try{if(__fcBalRetryTimer){clearTimeout(__fcBalRetryTimer);__fcBalRetryTimer=null}}catch(e){}
        window.__fcBalLoading=false;
        window.__fcBalOk=false;
        window.__fcLast=0;
        window.__fcBalAt=0;
        window.__fcWalletUser='';
        clearLoadingUi();
        if(typeof paintFcBalanceUi==='function') paintFcBalanceUi(0);
        emit();
      }
      function refresh(opts){
        opts=opts||{};
        beginLoadingIfNeeded();
        if(typeof loadFagBalance==='function') return loadFagBalance(opts);
        return Promise.resolve(null);
      }
      function ensureLoaded(opts){
        opts=opts||{};
        beginLoadingIfNeeded();
        var tries=0;
        function attempt(){
          tries++;
          var registered=false;
          try{registered=typeof isRegistered==='function' && isRegistered()}catch(e){}
          var sessionOk=!!window.__rsAuthSessionOk;
          if(registered && (sessionOk || opts.force || tries>=16)){
            return refresh({force:!!opts.force, reason:opts.reason||'ensure'});
          }
          if(!registered && window.__rsStartAppRan && (window.__rsAuthSessionOk===false || tries>=16)){
            // Confirmed guest (or timed out waiting for session) — 0 is correct.
            if(!likelyRegisteredShell() || tries>=16){
              setGuestZero();
              return Promise.resolve(0);
            }
          }
          return new Promise(function(resolve){
            setTimeout(function(){ resolve(attempt()); }, tries<6 ? 60 : 140);
          });
        }
        return attempt();
      }
      return {
        getState:getState,
        subscribe:subscribe,
        refresh:refresh,
        ensureLoaded:ensureLoaded,
        beginLoadingIfNeeded:beginLoadingIfNeeded,
        paintLoading:paintLoading,
        setGuestZero:setGuestZero,
        resetForLogout:resetForLogout,
        likelyRegisteredShell:likelyRegisteredShell,
        _emit:emit,
        _clearLoadingUi:clearLoadingUi
      };
    })();
    function paintFcBalanceUi(n){
      n=Number(n);
      if(n!==n || n<0) return;
      window.__fcBalLoading=false;
      try{
        if(window.CoinBalance && typeof window.CoinBalance._clearLoadingUi==='function'){
          window.CoinBalance._clearLoadingUi();
        }
      }catch(eClr){}
      try{
        var el=document.getElementById('coin-balance');
        var nEl=document.getElementById('coin-balance-n');
        if(nEl) nEl.textContent=String(n);
        else if(el) el.textContent='Balance: '+n+' Coins';
        var h=document.getElementById('hdr-fc');
        var hn=document.getElementById('hdr-fc-n');
        if(hn)hn.textContent=n+' Coins';
        else if(h)h.textContent=n+' Coins';
      }catch(e){}
      try{
        if(window.CoinBalance && typeof window.CoinBalance._emit==='function') window.CoinBalance._emit();
      }catch(eEm){}
    }
    async function loadFagBalance(opts){
      opts=opts||{};
      // Coalesce — boot + login + intervals used to stack 4× sequential CF wallet
      // probes (exact + lowercase + aliases). A single hung miss froze the shell.
      // Never overwrite a known-good balance with 0 from failed/empty wallet probes.
      if(__fcBalInflight && !opts.force) return __fcBalInflight;
      var myGen=++__fcBalGen;
      if(window.CoinBalance && typeof window.CoinBalance.beginLoadingIfNeeded==='function'){
        window.CoinBalance.beginLoadingIfNeeded();
      } else if(!window.__fcBalOk){
        window.__fcBalLoading=true;
      }
      __fcBalInflight=(async function(){
      var uid=coinUserId();
      // Auth race: registered shell still resolving to anon_* — do not stamp 0.
      try{
        if(window.CoinBalance && window.CoinBalance.likelyRegisteredShell && window.CoinBalance.likelyRegisteredShell()){
          if(typeof isAnonymousAccountName==='function' && isAnonymousAccountName(uid)){
            if(myGen===__fcBalGen && window.CoinBalance.paintLoading) window.CoinBalance.paintLoading();
            return window.__fcBalOk ? (Number(window.__fcLast||0)||0) : null;
          }
        }
      }catch(eRace){}
      var n=0;
      var reliable=false;
      var bestWallet=String(window.__fcWalletUser||uid||'');
      var prevKnown=Number(window.__fcLast||0)||0;
      var hadReady=!!window.__fcBalOk;
      // Same numeric truth as /api/delete-post: highest of CF (exact/lowercase/aliases) and Supabase.
      // CF wallets are case-sensitive (MasterSan ≠ mastersan) — remember the funded key.
      function consider(v, walletKey){
        // null/undefined = probe failed or empty — NEVER treat as balance 0.
        if(v==null || v!==v) return;
        v=Number(v);
        if(v!==v || v<0) return;
        reliable=true;
        if(v>n){
          n=v;
          if(walletKey) bestWallet=String(walletKey);
        }else if(walletKey && v===n && !bestWallet){
          bestWallet=String(walletKey);
        }
      }
      // Supabase coin_wallets first — authoritative when present; cuts D1 /wallet storms.
      if(window.sb){
        try{
          var r=await sbQueryTimeout(sb.from('coin_wallets').select('user_id,balance').eq('user_id',uid).maybeSingle(),4000,{data:null,error:null});
          if(r&&r.data&&r.data.balance!=null) consider(r.data.balance, r.data.user_id||uid);
        }catch(e){}
        try{
          var low2=String(uid||'').toLowerCase();
          if(low2 && low2!==String(uid||'') && (!reliable || n<=0)){
            var r2=await sbQueryTimeout(sb.from('coin_wallets').select('user_id,balance').eq('user_id',low2).maybeSingle(),4000,{data:null,error:null});
            if(r2&&r2.data&&r2.data.balance!=null) consider(r2.data.balance, r2.data.user_id||low2);
          }
        }catch(e){}
        try{
          if(uid && (!reliable || n<=0) && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
            var r3=await sbQueryTimeout(sb.from('coin_wallets').select('user_id,balance').ilike('user_id',uid).order('balance',{ascending:false}).limit(5),4000,{data:null,error:null});
            var rows3=(r3&&r3.data)?(Array.isArray(r3.data)?r3.data:[r3.data]):[];
            for(var ri=0;ri<rows3.length;ri++){
              if(rows3[ri]&&rows3[ri].balance!=null) consider(rows3[ri].balance, rows3[ri].user_id||uid);
            }
          }
        }catch(e){}
      }
      if(myGen!==__fcBalGen) return hadReady?prevKnown:null;
      // At most one CF wallet probe until SB misses — then remembered + capped aliases.
      if(!reliable || n<=0){
        try{consider(await cfWalletGet(uid), uid)}catch(e){}
      }
      if((!reliable || n<=0) && myGen===__fcBalGen){
        try{
          var remembered='';
          try{remembered=localStorage.getItem('rs_fc_wallet_user')||''}catch(e){}
          if(remembered && remembered!==uid){
            try{consider(await cfWalletGet(remembered), remembered)}catch(e){}
          }
        }catch(e){}
      }
      if((!reliable || n<=0) && myGen===__fcBalGen){
        try{
          var low=String(uid||'').toLowerCase();
          if(low && low!==String(uid||'')) consider(await cfWalletGet(low), low);
        }catch(e){}
      }
      if((!reliable || n<=0) && myGen===__fcBalGen){
        try{
          var aliases=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
          var olds=Object.keys(aliases).filter(function(k){return aliases[k]===uid || aliases[k]===String(uid||'').toLowerCase()});
          for(var ai=0;ai<olds.length && ai<2;ai++){
            try{
              var ab=await cfWalletGet(olds[ai]);
              if(ab!=null){consider(ab, olds[ai]); if(ab>0){try{await migrateCoinsOnRename(olds[ai],uid)}catch(e){}}}
            }catch(e){}
            if(reliable && n>0) break;
          }
        }catch(e){}
      }
      if(myGen!==__fcBalGen) return hadReady?prevKnown:null;
      if(myGen!==__fcBalGen) return hadReady?prevKnown:null;
      if(!reliable){
        // Keep last known good balance. Empty/failed responses must never become "0 Coins".
        if(hadReady){
          paintFcBalanceUi(prevKnown);
        } else if(window.CoinBalance && window.CoinBalance.likelyRegisteredShell && window.CoinBalance.likelyRegisteredShell()){
          // Still loading for a registered user — keep skeleton, soft-retry a few times.
          try{window.CoinBalance.paintLoading()}catch(eL){}
          if(__fcBalRetryCount<4){
            __fcBalRetryCount++;
            try{if(__fcBalRetryTimer) clearTimeout(__fcBalRetryTimer)}catch(eT){}
            __fcBalRetryTimer=setTimeout(function(){
              try{
                if(window.__fcBalOk) return;
                if(window.CoinBalance) window.CoinBalance.refresh({reason:'retry', force:true});
                else loadFagBalance({force:true});
              }catch(eR){}
            }, 900*__fcBalRetryCount);
          }
        } else {
          paintFcBalanceUi(prevKnown);
        }
        try{renderCoinPending()}catch(e){}
        return prevKnown;
      }
      __fcBalRetryCount=0;
      try{
        if(bestWallet && n>0) localStorage.setItem('rs_fc_wallet_user', bestWallet);
      }catch(e){}
      window.__fcWalletUser=bestWallet||uid;
      window.__fcBalOk=true;
      window.__fcBalAt=Date.now();
      window.__fcBalLoading=false;
      paintFcBalanceUi(n);
      try{
        var prev=prevKnown;
        if(n>prev){
          var arr=loadCoinPending();
          var gained=n-prev;
          var changed=false;
          for(var i=0;i<arr.length && gained>0;i++){
            if(String(arr[i].status||'pending')!=='pending')continue;
            var c=Number(arr[i].coins||0)||0;
            if(c>0 && gained>=c){arr[i].status='credited';arr[i].creditedAt=Date.now();gained-=c;changed=true}
          }
          if(changed){saveCoinPending(arr);try{renderCoinPending()}catch(e){}}
        }
      }catch(e){}
      window.__fcLast=n;
      try{renderCoinPending()}catch(e){}
      return n;
      })().finally(function(){ if(myGen===__fcBalGen) __fcBalInflight=null; });
      return __fcBalInflight;
    }
    async function claimFagCoins(){
      var sel=document.getElementById('coin-paypal-pack');
      var usd=Number((sel&&sel.value)||0);
      var msg=document.getElementById('coin-msg');
      var user=(currentUser&&currentUser.name)||'';
      var email=(currentUser&&currentUser.email)||'';
      if(!user||user==='guest'){if(msg)msg.textContent='Please log in first.';return}
      if(!email){if(msg)msg.textContent='Your account needs an email to verify the PayPal payment.';return}
      if(!usd){if(msg)msg.textContent='Select the PayPal package you paid for.';return}
      if(msg)msg.textContent='Waiting for verified PayPal payment…';
      try{
        var r=await fetch(CF_API+'/paypal/claim',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({user:user,email:email,usd:usd})
        });
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok){
          if(msg)msg.textContent='+'+(j.coins||0)+' Coins added successfully.';
          toast('+'+(j.coins||0)+' Coins 🎉');
          try{await loadFagBalance()}catch(e){}
        }else{
          if(msg)msg.textContent=String((j&&j.error)||'Payment not found yet. Wait a moment and try again.');
        }
      }catch(e){
        console.warn('PayPal webhook claim',e);
        if(msg)msg.textContent='Verification failed. Please try again in a few minutes.';
      }
    }
    async function spendFagCoins(action, refId){
      var cost=FC_COSTS[action]||0;
      if(!cost) return false;
      var uid=coinUserId();
      if(!uid || uid==='anon' || uid==='guest'){
        toast('Login required');
        try{showAuth('login')}catch(e){}
        return false;
      }
      // Prefer exact funded CF casing (MasterSan ≠ mastersan).
      var walletUser=uid;
      try{walletUser=String(window.__fcWalletUser||localStorage.getItem('rs_fc_wallet_user')||uid||'').replace(/^@/,'').trim()||uid}catch(e){walletUser=uid}
      var walletUsers=[];
      try{walletUsers=(typeof walletAliasListFor==='function'?walletAliasListFor(walletUser):[])||[]}catch(e){walletUsers=[]}
      if(walletUsers.indexOf(uid)<0) walletUsers.push(uid);
      refId=String(refId||(action+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7)));
      var lockKey=String(walletUser||uid)+'|'+action+'|'+refId;
      var userLock='user:'+String(walletUser||uid).toLowerCase();
      if(window.__fcSpendLocks[lockKey] || window.__fcSpendLocks[userLock]){
        toast('Another Coin spend is in progress. Please wait.');
        return false;
      }
      window.__fcSpendLocks[lockKey]=Date.now();
      window.__fcSpendLocks[userLock]=Date.now();
      try{
        // Preferred: atomic /api/fc-spend (idempotent ledger + server balance truth)
        try{
          var apiR=await fetch('/api/fc-spend',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({
              user:walletUser||uid,
              walletUser:walletUser||uid,
              walletUsers:walletUsers,
              action:action,
              ref:refId,
              coins:cost
            }),
            cache:'no-store'
          });
          var apiJ=await apiR.json().catch(function(){return{}});
          if(apiJ&&apiJ.ok){
            if(apiJ.balance!=null){
              window.__fcLast=Number(apiJ.balance);
              window.__fcBalOk=true;
              paintFcBalanceUi(window.__fcLast);
            }
            if(apiJ.wallet_user||apiJ.user){
              try{
                var wu=String(apiJ.wallet_user||apiJ.user||'');
                if(wu){window.__fcWalletUser=wu;localStorage.setItem('rs_fc_wallet_user',wu)}
              }catch(eW){}
            }
            if(apiJ.reused){
              toast('Already paid · '+action+' (no extra charge)');
            }else{
              toast((apiJ.label)||('-'+cost+' Coins · '+action));
            }
            try{await loadFagBalance()}catch(e){}
            return true;
          }
          if(apiJ&&apiJ.error==='in_progress'){
            toast('Another Coin spend is in progress. Please wait.');
            return false;
          }
          if(apiJ&&apiJ.error==='insufficient'){
            // Only trust server-reported balance — never invent 0 from a blank response.
            if(apiJ.balance!=null || apiJ.have!=null){
              var have=Number(apiJ.balance!=null?apiJ.balance:apiJ.have);
              if(have===have && have>=0){
                window.__fcLast=have;
                window.__fcBalOk=true;
                paintFcBalanceUi(have);
              }
            }
            toast('Insufficient Coins — need '+cost+' Coins');
            try{openNeedCoins({cost:cost,why:action,action:action})}catch(e){}
            return false;
          }
        }catch(e){}
        // Fallback: CF wallet direct (funded casing first)
        try{
          var cf=await cfWalletSpend(walletUser||uid,cost,action,refId);
          if(cf&&cf.ok){
            if(cf.balance!=null){
              window.__fcLast=Number(cf.balance)||window.__fcLast;
              window.__fcBalOk=true;
              paintFcBalanceUi(window.__fcLast);
            }
            toast('-'+cost+' Coins · '+action);
            try{await loadFagBalance()}catch(e){}
            return true;
          }
          if(cf&&cf.error==='insufficient'){
            if(cf.balance!=null){
              window.__fcLast=Number(cf.balance)||0;
              window.__fcBalOk=true;
              paintFcBalanceUi(window.__fcLast);
            }
            toast('Insufficient Coins — need '+cost+' Coins');
            try{openNeedCoins({cost:cost,why:action,action:action})}catch(e){}
            return false;
          }
        }catch(e){}
        if(window.sb){
          try{
            // Conditional gte update — prevents two concurrent spends racing the same row.
            var spendUsers=[walletUser||uid].concat(walletUsers||[]);
            var seenSpend={};
            for(var si=0;si<spendUsers.length;si++){
              var su=String(spendUsers[si]||'').replace(/^@/,'').trim();
              if(!su || seenSpend[su]) continue;
              seenSpend[su]=1;
              var w=await sb.from('coin_wallets').select('user_id,balance').eq('user_id',su).maybeSingle();
              var bal=Number(w&&w.data&&w.data.balance);
              if(bal!==bal) continue;
              if(bal<cost) continue;
              var next=bal-cost;
              var patched=await sb.from('coin_wallets').update({balance:next}).eq('user_id',su).gte('balance',cost).select('balance').maybeSingle();
              if(patched&&patched.data&&patched.data.balance!=null){
                window.__fcLast=Number(patched.data.balance)||next;
                window.__fcBalOk=true;
                window.__fcWalletUser=su;
                try{localStorage.setItem('rs_fc_wallet_user',su)}catch(eS){}
                paintFcBalanceUi(window.__fcLast);
                toast('-'+cost+' Coins · '+action);
                try{await loadFagBalance()}catch(e){}
                try{await sb.from('coin_ledger').insert({user_id:su,kind:'spend',action:action,coins:cost,ref:refId||null})}catch(e2){}
                return true;
              }
            }
          }catch(e){}
        }
        // Network/backend failure — do NOT claim insufficient / invent balance 0.
        toast('Could not verify Coins balance. Try again.');
        try{await loadFagBalance()}catch(e){}
        return false;
      }finally{
        try{delete window.__fcSpendLocks[lockKey]}catch(e){}
        try{delete window.__fcSpendLocks[userLock]}catch(e){}
      }
    }
    async function getSbAccessTokenForGames(){
      try{
        var client=null;
        try{client=(typeof ensureSb==='function')?await ensureSb():(window.sb||null)}catch(e0){client=window.sb||null}
        if(!client||!client.auth) return '';
        var res=await sbAuthTimeout(client.auth.getSession(),4000);
        var tok=res&&res.data&&res.data.session&&res.data.session.access_token;
        return tok?String(tok):'';
      }catch(e){return ''}
    }
    async function apiGamePlay(payload){
      payload=payload||{};
      var uid=payload.user||coinUserId();
      payload.user=uid;
      payload.anon_id=payload.anon_id||getAnonSessionId();
      // Preserve funded CF wallet casing — never let lowercasing erase the balance key.
      if(!payload.wallet_user){
        try{payload.wallet_user=String(window.__fcWalletUser||localStorage.getItem('rs_fc_wallet_user')||uid||'')}catch(eW){payload.wallet_user=uid}
      }
      if(isAnonPlayer() || String(uid).indexOf('anon_')===0){
        payload.user='anon_'+getAnonSessionId();
      }
      var headers={'Content-Type':'application/json'};
      try{
        var tok=await getSbAccessTokenForGames();
        if(tok) headers.Authorization='Bearer '+tok;
      }catch(eTok){}
      var r=await fetchWithTimeout('/api/game-play',{
        method:'POST',
        headers:headers,
        credentials:'include',
        body:JSON.stringify(payload),
        cache:'no-store'
      }, 25000);
      var j=await r.json().catch(function(){return{ok:false,error:'bad_json'}});
      if(j&&j.balance!=null){
        window.__fcLast=Number(j.balance)||window.__fcLast;
        window.__fcBalOk=true;
        try{paintFcBalanceUi(window.__fcLast)}catch(ePaint){}
        try{loadFagBalance()}catch(e){}
      }else if(j&&j.ok&&(j.coins||j.paid)){
        try{loadFagBalance()}catch(e){}
      }
      try{
        if(j&&j.qa_unlimited){
          window.__qaUnlimitedPlays=true;
          window.__gameFreeLeft=Object.assign({},window.__gameFreeLeft||{},{
            roulette:999,dice:999,tic_tac_toe:999
          });
          window.__rouletteFreeLeft=999;
        }
        if(j&&j.free_left_map) window.__gameFreeLeft=Object.assign({},window.__gameFreeLeft||{},j.free_left_map);
        else if(j&&j.game!=null&&j.free_left!=null){
          window.__gameFreeLeft=window.__gameFreeLeft||{};
          window.__gameFreeLeft[j.game]=Number(j.free_left)||0;
        }
        if(j&&j.recovery_ends_at_map){
          window.__gameFreeRecovery=Object.assign({},window.__gameFreeRecovery||{},j.recovery_ends_at_map);
        }else if(j&&j.game!=null&&j.recovery_ends_at!=null){
          window.__gameFreeRecovery=window.__gameFreeRecovery||{};
          window.__gameFreeRecovery[j.game]=Number(j.recovery_ends_at)||0;
        }
      }catch(e){}
      return j;
    }
    window.apiGamePlay=apiGamePlay;
    async function syncGameFreeUses(game){
      try{
        var u=coinUserId();
        var anon=getAnonSessionId();
        var q='/api/game-play?user='+encodeURIComponent(u)+'&anon_id='+encodeURIComponent(anon)+(game?('&game='+encodeURIComponent(game)):'');
        var headers={};
        try{
          var tok=await getSbAccessTokenForGames();
          if(tok) headers.Authorization='Bearer '+tok;
        }catch(eTok2){}
        var r=await fetch(q,{cache:'no-store',credentials:'include',headers:headers});
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok&&j.qa_unlimited){
          window.__qaUnlimitedPlays=true;
          window.__gameFreeLeft=Object.assign({},window.__gameFreeLeft||{},{roulette:999,dice:999,tic_tac_toe:999});
          window.__rouletteFreeLeft=999;
        }else if(j&&j.ok){
          window.__qaUnlimitedPlays=false;
        }
        if(j&&j.ok&&j.free_left){
          window.__gameFreeLeft=Object.assign({roulette:GAME_FREE_USES,dice:GAME_FREE_USES,tic_tac_toe:GAME_FREE_USES},j.free_left);
        }
        if(j&&j.ok&&j.recovery_ends_at){
          window.__gameFreeRecovery=Object.assign({roulette:0,dice:0,tic_tac_toe:0},j.recovery_ends_at);
        }
        if(j&&j.pack_spins!=null) window.__roulettePackSpins=Number(j.pack_spins)||0;
        if(j&&j.pack_spins_map){
          if(j.pack_spins_map.roulette!=null) window.__roulettePackSpins=Number(j.pack_spins_map.roulette)||0;
          if(j.pack_spins_map.dice!=null) window.__dicePackSpins=Number(j.pack_spins_map.dice)||0;
          if(j.pack_spins_map.tic_tac_toe!=null) window.__tttPackSpins=Number(j.pack_spins_map.tic_tac_toe)||0;
        }
        return j;
      }catch(e){return null}
    }
    window.syncGameFreeUses=syncGameFreeUses;
    function gameFreeLeft(id){
      var m=window.__gameFreeLeft||{};
      if(m[id]!=null) return Math.max(0,Number(m[id])||0);
      return GAME_FREE_USES;
    }
    async function loadAdminCoins(){
      var box=document.getElementById('admin-coins-table');
      if(!box)return;
      box.innerHTML='Loading…';
      var rows=[];
      var balances=[];
      if(window.sb) try{
        var p=await sb.from('coin_payments').select('*').order('created_at',{ascending:false}).limit(80);
        (p.data||[]).forEach(function(r){
          rows.push({user:r.user_id||r.username||'—',kind:'buy',what:(r.coins||r.amount||'')+' Coins',at:r.created_at,extra:r.status||r.txn_id||''});
        });
      }catch(e){}
      if(window.sb) try{
        var ww=await sb.from('coin_wallets').select('user_id,balance').order('balance',{ascending:false}).limit(60);
        (ww.data||[]).forEach(function(w){
          if(!balances.some(function(b){return String(b.user)===String(w.user_id)}))
            balances.push({user:w.user_id,bal:Number(w.balance)||0});
        });
      }catch(e){}
      try{
        var s=await sb.from('coin_ledger').select('*').order('created_at',{ascending:false}).limit(80);
        (s.data||[]).forEach(function(r){
          rows.push({user:r.user_id||'—',kind:r.kind||'spend',what:(r.action||'')+' · '+(r.coins||'')+' Coins',at:r.created_at,extra:r.ref||''});
        });
      }catch(e){}
      rows.sort(function(a,b){return new Date(b.at||0)-new Date(a.at||0)});
      balances.sort(function(a,b){return (b.bal||0)-(a.bal||0)});
      var html='';
      if(balances.length){
        html+='<div style="margin-bottom:12px"><strong style="color:#f5c518">Balances</strong><div style="margin-top:6px">';
        html+=balances.slice(0,40).map(function(b){
          return '<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span>@'+esc(String(b.user).slice(0,28))+'</span><b style="color:#f5c518">'+Number(b.bal||0)+' Coins</b></div>';
        }).join('');
        html+='</div></div>';
      }
      if(!rows.length && !balances.length){box.innerHTML='<div class="muted">No coin rows yet. Buy/spend will show here after ledger exists.</div>';return}
      html+='<strong style="color:var(--orange)">Movements</strong>';
      html+='<table style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">User</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Type</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Detail</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">When</th></tr>'+rows.slice(0,60).map(function(r){
        return '<tr><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.user).slice(0,24))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(r.kind)+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(r.what)+' '+esc(r.extra||'')+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.at||'').slice(0,16))+'</td></tr>';
      }).join('')+'</table>';
      box.innerHTML=html;
    }
    window.loadAdminCoins=loadAdminCoins;
    async function loadAdminGames(){
      var box=document.getElementById('admin-games-table');
      var pins=document.getElementById('admin-triki-pins');
      if(box) box.innerHTML='Loading…';
      if(pins) pins.innerHTML='Loading…';
      var rows=[];
      async function pullBoard(board, typeHint){
        try{
          var r=await fetch(CF_API+'/notifs?to='+encodeURIComponent(board),{cache:'no-store'});
          var j=await r.json().catch(function(){return{}});
          ((j&&j.notifs)||[]).forEach(function(n){
            var msg={};
            try{msg=JSON.parse(n.message||'{}')||{}}catch(e){msg={message:n.message}}
            rows.push({
              user:msg.user||n.from_username||'—',
              game:msg.game||typeHint||n.type||'—',
              detail:(msg.paid?'paid '+Number(msg.coins||0)+' Coins':(msg.free?'free':'play'))
                +(msg.result?(' · '+msg.result):'')
                +(msg.wins!=null?(' · wins '+msg.wins):'')
                +(msg.options_count?(' · '+msg.options_count+' opts'):''),
              at:msg.at||n.created_at||0
            });
          });
        }catch(e){}
      }
      await pullBoard('__GAME_PLAYS__','play');
      await pullBoard('__TRIKI_SESSIONS__','tic_tac_toe');
      try{
        var local=loadGameSessions();
        Object.keys(local||{}).forEach(function(k){
          var s=local[k]; if(!s)return;
          rows.push({user:s.user||'—',game:s.gameId||'game',detail:(s.result||'')+' · xp '+(s.xpAwarded||0),at:s.at||0});
        });
      }catch(e){}
      rows.sort(function(a,b){return Number(b.at||0)-Number(a.at||0)});
      if(box){
        if(!rows.length) box.innerHTML='<div class="muted">No game plays recorded yet.</div>';
        else box.innerHTML='<table style="width:100%;border-collapse:collapse"><tr><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">User</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Game</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Detail</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">When</th></tr>'
          +rows.slice(0,80).map(function(r){
            return '<tr><td style="padding:6px;border-bottom:1px solid var(--border)">@'+esc(String(r.user).slice(0,24))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.game))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.detail))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+(r.at?(typeof ago==='function'?ago(Number(r.at)||Date.now()):esc(String(r.at).slice(0,16))):'')+'</td></tr>';
          }).join('')+'</table>';
      }
      var pinRows=[];
      try{
        var pr=await fetch(CF_API+'/notifs?to='+encodeURIComponent('__PIN_REWARDS__'),{cache:'no-store'});
        var pj=await pr.json().catch(function(){return{}});
        ((pj&&pj.notifs)||[]).forEach(function(n){
          var msg={};try{msg=JSON.parse(n.message||'{}')||{}}catch(e){}
          pinRows.push({user:msg.user||n.from_username,post:msg.post_id||n.post_id,wins:msg.wins||3,at:msg.at||n.created_at,until:msg.until});
        });
      }catch(e){}
      try{
        var loc=JSON.parse(localStorage.getItem('rs_triki_pin_rewards')||'[]')||[];
        loc.forEach(function(x){pinRows.push({user:x.user,post:x.postId,wins:x.wins||3,at:x.at})});
      }catch(e){}
      pinRows.sort(function(a,b){return Number(b.at||0)-Number(a.at||0)});
      if(pins){
        if(!pinRows.length) pins.innerHTML='<div class="muted">No Triki pin rewards yet.</div>';
        else pins.innerHTML=pinRows.slice(0,40).map(function(r){
          return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">⭐ <b>@'+esc(String(r.user||''))+'</b> · post <code>'+esc(String(r.post||''))+'</code> · '+Number(r.wins||3)+' wins'
            +(r.at?' · '+(typeof ago==='function'?ago(Number(r.at)||Date.now()):'') :'')
            +'</div>';
        }).join('');
      }
    }
    window.loadAdminGames=loadAdminGames;
    async function adminGameTasksAuthHeaders(){
      var h={'Content-Type':'application/json'};
      try{
        var tok=(typeof cfAdminLogin==='function')?await cfAdminLogin():'';
        if(tok) h.Authorization='Bearer '+tok;
      }catch(e){}
      return h;
    }
    async function adminLoadGameTaskCatalog(){
      var box=document.getElementById('admin-game-tasks-box');
      if(box) box.textContent='Loading catalog…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'list_all_tasks'}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var list=(j&&j.catalog)||[];
        if(!list.length){
          try{
            var r2=await fetch('/api/game-tasks?action=list_catalog',{cache:'no-store'});
            var j2=await r2.json().catch(function(){return{}});
            list=(j2&&j2.catalog)||[];
          }catch(e2){}
        }
        if(!list.length && window.RS_TASK_CATALOG_SEED) list=RS_TASK_CATALOG_SEED.slice();
        if(box){
          box.innerHTML='<div style="margin-bottom:8px;color:#f5c518;font-weight:800">'+(list.length)+' tasks</div>'+list.slice(0,80).map(function(t){
            var active=t.active!==false;
            return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
              +'<b>'+esc(t.name||t.id)+'</b> · <code>'+esc(t.id)+'</code><br/>'
              +'<span style="color:var(--muted)">'+esc(t.game||'all')+' · '+esc(t.category||'')+' · '+esc(String(t.proof_type||''))+' · <span style="color:#f5c518">'+esc(String(t.points||0))+' pts</span> · '+(active?'ON':'OFF')+'</span>'
              +'<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">'
              +'<button class="btn btn-ghost btn-sm" type="button" data-adm-gt-toggle="'+esc(t.id)+'" data-adm-gt-on="'+(active?'0':'1')+'">'+(active?'Deactivate':'Activate')+'</button>'
              +'</div></div>';
          }).join('');
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-gt-toggle]'),function(btn){
            btn.onclick=async function(){
              var id=btn.getAttribute('data-adm-gt-toggle');
              var on=btn.getAttribute('data-adm-gt-on')==='1';
              try{
                var hh=await adminGameTasksAuthHeaders();
                await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:on?'activate_task':'deactivate_task',task_id:id}),cache:'no-store'});
                toast(on?'Activated':'Deactivated');
                adminLoadGameTaskCatalog();
              }catch(e){toast('Admin action failed')}
            };
          });
        }
      }catch(e){ if(box) box.textContent='Could not load catalog'; }
    }
    async function adminSaveGameTask(){
      var task={
        id:String((document.getElementById('adm-gt-id')||{}).value||'').trim(),
        name:String((document.getElementById('adm-gt-name')||{}).value||'').trim(),
        description:String((document.getElementById('adm-gt-desc')||{}).value||'').trim(),
        requirements:String((document.getElementById('adm-gt-reqs')||{}).value||'').trim(),
        game:String((document.getElementById('adm-gt-game')||{}).value||'all'),
        proof_type:String((document.getElementById('adm-gt-proof')||{}).value||'photo'),
        points:Number((document.getElementById('adm-gt-points')||{}).value||0)||0,
        category:String((document.getElementById('adm-gt-category')||{}).value||'general'),
        difficulty:'medium',
        active:true
      };
      if(!task.id||!task.name){toast('Need task id + name');return}
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'create_task',task:task}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        if(!j||!j.ok){toast((j&&j.error)||'Save failed — admin auth required');return}
        toast('Task saved');
        adminLoadGameTaskCatalog();
      }catch(e){toast('Save failed')}
    }
    async function adminLoadPendingTaskProofs(){
      var box=document.getElementById('admin-game-proofs-box');
      if(box) box.textContent='Loading pending proofs…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'list_pending_reviews'}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var pending=(j&&j.pending)||[];
        if(box){
          if(!pending.length){ box.innerHTML='<div class="muted">No pending proofs.</div>'; return; }
          box.innerHTML=pending.map(function(p){
            return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
              +'<b>@'+esc(p.username||p.user||'')+'</b> · <code>'+esc(p.task_id||'')+'</code><br/>'
              +'<span style="color:var(--muted)">'+esc(JSON.stringify(p.evidence||{}).slice(0,120))+'</span>'
              +'<div style="margin-top:6px;display:flex;gap:6px">'
              +'<button class="btn btn-primary btn-sm" type="button" data-adm-approve="'+esc(p.username||p.user||'')+'" data-adm-task="'+esc(p.task_id||'')+'">Approve</button>'
              +'<button class="btn btn-ghost btn-sm" type="button" data-adm-reject="'+esc(p.username||p.user||'')+'" data-adm-task="'+esc(p.task_id||'')+'">Reject</button>'
              +'</div></div>';
          }).join('');
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-approve]'),function(btn){
            btn.onclick=async function(){
              var u=btn.getAttribute('data-adm-approve'); var tid=btn.getAttribute('data-adm-task');
              var hh=await adminGameTasksAuthHeaders();
              var jj=await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:'approve_submission',target_user:u,task_id:tid}),cache:'no-store'}).then(function(x){return x.json()}).catch(function(){return{}});
              toast(jj&&jj.ok?('Approved · +'+(jj.points_awarded||0)+' pts'):((jj&&jj.error)||'Failed'));
              adminLoadPendingTaskProofs();
            };
          });
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-reject]'),function(btn){
            btn.onclick=async function(){
              var u=btn.getAttribute('data-adm-reject'); var tid=btn.getAttribute('data-adm-task');
              var note=prompt('Reject reason (optional)','')||'';
              var hh=await adminGameTasksAuthHeaders();
              await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:'reject_submission',target_user:u,task_id:tid,note:note}),cache:'no-store'});
              toast('Rejected');
              adminLoadPendingTaskProofs();
            };
          });
        }
      }catch(e){ if(box) box.textContent='Could not load proofs'; }
    }
    async function adminLookupUserPoints(){
      var q=String((document.getElementById('adm-gt-user-q')||{}).value||'').replace(/^@/,'').trim();
      var box=document.getElementById('admin-game-points-box');
      if(!q){toast('Enter username');return}
      if(box) box.textContent='Loading…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'user_points',target_user:q}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        if(box){
          if(!j||!j.ok){ box.textContent=(j&&j.error)||'Lookup failed'; return; }
          box.innerHTML='<div style="color:#f5c518;font-weight:900;margin-bottom:6px">@'+esc(j.user)+' · '+esc(String(j.points||0))+' points</div>'
            +'<div style="color:var(--muted);margin-bottom:8px">Completed '+(j.completed||[]).length+' · Pending '+(j.pending||[]).length+' · Rejected '+(j.rejected||[]).length+'</div>'
            +((j.history||[]).slice(0,20).map(function(hrow){
              return '<div style="padding:4px 0;border-bottom:1px solid var(--border)">'+esc(String(hrow.action||''))+' · '+(Number(hrow.amount)>0?'+':'')+esc(String(hrow.amount||0))+' · '+esc(String(hrow.ref_id||''))+'</div>';
            }).join('')||'<div class="muted">No ledger rows</div>');
        }
      }catch(e){ if(box) box.textContent='Lookup failed'; }
    }
    async function adminLoadRewardDefs(){
      var box=document.getElementById('admin-game-rewards-box');
      if(box) box.textContent='Loading reward defs…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'list_rewards'}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var rewards=(j&&j.rewards)||[];
        if(box){
          box.innerHTML='<div style="color:#ff8a8a;font-weight:800;margin-bottom:8px">Exposure rewards DISABLED for users (scaffold only)</div>'
            +(rewards.map(function(rw){
              return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
                +'<b>'+esc(rw.name||rw.id)+'</b> · '+esc(String(rw.points_cost||0))+' pts · '+esc(rw.kind||'')
                +'<div style="color:var(--muted);font-size:11px;margin-top:4px">enabled='+(rw.enabled?'yes':'no')+' · published='+(rw.published?'yes':'no')+'</div>'
                +'<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">'
                +'<button class="btn btn-ghost btn-sm" type="button" data-adm-rw="'+esc(rw.id)+'" data-en="1" data-pub="0">Prepare (enabled, unpublished)</button>'
                +'<button class="btn btn-ghost btn-sm" type="button" data-adm-rw="'+esc(rw.id)+'" data-en="0" data-pub="0">Keep off</button>'
                +'</div></div>';
            }).join('')||'<div class="muted">No reward defs</div>');
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-rw]'),function(btn){
            btn.onclick=async function(){
              var id=btn.getAttribute('data-adm-rw');
              var en=btn.getAttribute('data-en')==='1';
              var pub=btn.getAttribute('data-pub')==='1';
              var hh=await adminGameTasksAuthHeaders();
              await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:'set_reward',id:id,enabled:en,published:pub}),cache:'no-store'});
              toast(en?'Prepared (still unpublished to users)':'Reward kept off');
              adminLoadRewardDefs();
            };
          });
        }
      }catch(e){ if(box) box.textContent='Could not load rewards'; }
    }
    window.adminLoadGameTaskCatalog=adminLoadGameTaskCatalog;
    window.adminSaveGameTask=adminSaveGameTask;
    window.adminLoadPendingTaskProofs=adminLoadPendingTaskProofs;
    window.adminLookupUserPoints=adminLookupUserPoints;
    window.adminLoadRewardDefs=adminLoadRewardDefs;
    async function loadAdminInbox(){
      var box=document.getElementById('admin-inbox');
      if(!box)return;
      box.textContent='Loading…';
      var rows=[];
      ['rs_public_exposure_req','rs_feature_req','rs_remove_req','rs_pay_req'].forEach(function(k){
        try{(JSON.parse(localStorage.getItem(k)||'[]')||[]).forEach(function(x){rows.push({type:x.kind||k.replace('rs_','').replace('_req',''),who:x.author||x.user||x.name,at:x.at||0,note:x.message||x.title||x.label||x.name||'',nid:x.id||''})})}catch(e){}
      });
      try{
        var cfN=await fetchCfNotifs('admin');
        (cfN||[]).forEach(function(n){
          // Coin payments are handled from the authoritative D1 request queue below.
          // Do not render the old notification version as a second, non-actionable row.
          if(/^(coins|pay_ticket|payment)$/i.test(String(n.type||''))) return;
          rows.push({type:n.type,who:n.from_username,at:Number(n.created_at)||Date.now(),note:(n.message||'').slice(0,160),nid:n.id});
        });
      }catch(e){}
      // D1 is the authoritative queue for coin purchases. This gives Admin a
      // working Accept button even when the old notification record has no action.
      try{
        var d1CoinRows=await cfAdminRequests('pending','coins');
        (d1CoinRows||[]).forEach(function(r){
          rows.push({
            type:'coins', who:r.user_id, at:Number(r.created_at)||Date.now(),
            note:'COIN RECHARGE REQUEST · @'+String(r.user_id||'')+' · '+String(r.amount||'')+' · '+Number(r.coins||0)+' Coins · pending',
            nid:r.id, d1:true, requestId:r.id, requestedCoins:Number(r.coins||0)
          });
        });
      }catch(e){console.warn('D1 coin inbox',e); if(/auth/i.test(String(e&&e.message||''))) toast('Admin login expired. Unlock again, then Refresh.')}
      if(window.sb){
        try{
          var r=await sb.from('notifications').select('*').order('created_at',{ascending:false}).limit(80);
          (r.data||[]).forEach(function(n){
            if(/public_exposure|remove|feature|pin|roulette|page_request|print|coin|pay_ticket|payment/i.test(String(n.type||'')+' '+String(n.message||'')))
              rows.push({type:n.type,who:n.from_username,at:new Date(n.created_at).getTime(),note:(n.message||'').slice(0,160),nid:n.id});
          });
        }catch(e){}
      }
      rows.sort(function(a,b){return (b.at||0)-(a.at||0)});
      var seen={};
      rows=rows.filter(function(r){
        var k=String(r.type||'')+'|'+String(r.who||'')+'|'+String(r.note||'').replace(/\s+/g,' ').slice(0,80);
        if(seen[k])return false;
        seen[k]=1;
        return true;
      });
      if(!rows.length){box.innerHTML='<div class="muted">No requests yet</div>';return}
      box.innerHTML=rows.slice(0,50).map(function(r){
        var coins=0;
        var m=String(r.note||'').match(/suggested\s+(\d+)\s*(?:FC|Coins)/i);
        if(m)coins=parseInt(m[1],10)||0;
        if(!coins){var m2=String(r.note||'').match(/(\d+)\s*(?:FC|Coins)/i);if(m2)coins=parseInt(m2[1],10)||0;}
        var isCoin=/coin/i.test(String(r.type||''))||/COIN RECHARGE/i.test(String(r.note||''));
        var btn='';
        if(r.d1 && r.requestId){
          var rc=Math.max(0,Math.floor(Number(r.requestedCoins||coins)||0));
          btn=rc?'<button class="btn btn-primary btn-sm" type="button" style="margin-top:6px" onclick="adminAcceptD1CoinRequest('+JSON.stringify(String(r.requestId))+','+rc+')">✓ Accept · +'+rc+' Coins</button>':'<span style="color:#f59e0b;font-size:12px">Invalid Coins amount</span>';
        }else if(isCoin&&r.who){
          btn='<button class="btn btn-primary btn-sm js-credit-fc" type="button" style="margin-top:6px" data-credit-user="'+esc(String(r.who))+'" data-credit-coins="'+(coins||110)+'" data-credit-nid="'+esc(String(r.nid||''))+'">Accept · +'+(coins||110)+' Coins</button>';
        }
        var when=r.at?ago(r.at):'';
        return '<div style="border-bottom:1px solid var(--border);padding:8px 0"><b>'+esc(r.type)+'</b> · @'+esc(r.who||'')+' <span style="color:var(--muted);font-size:11px">· '+esc(when||'just now')+'</span><div style="color:var(--muted);font-size:12px">'+esc(r.note)+'</div>'+btn+'</div>';
      }).join('');
    }
    async function adminAcceptD1CoinRequest(id,coins){
      id=String(id||'').trim();
      coins=Math.max(0,Math.floor(Number(coins)||0));
      if(!id||!coins){toast('Invalid coin request');return}
      var btns=Array.prototype.slice.call(document.querySelectorAll('button'));
      var btn=btns.find(function(b){return String(b.getAttribute('onclick')||'').indexOf('adminAcceptD1CoinRequest')>=0 && String(b.getAttribute('onclick')||'').indexOf(id)>=0});
      var oldText=btn?btn.textContent:'';
      try{
        if(btn){btn.disabled=true;btn.textContent='⏳ Adding '+coins+' Coins...';btn.style.opacity='.65'}
        toast('⏳ Processing '+coins+' Coins...');
        var out=null;
        try{out=await cfAdminApproveRequest(id,coins)}catch(e){out=null}
        if(!out||out.ok===false){
          var who='';
          try{
            var reqs=await cfAdminRequests('pending','coins');
            var hit=(reqs||[]).find(function(x){return String(x.id)===id});
            who=hit&&hit.user_id;
          }catch(e){}
          if(!who){
            var noteBtn=btn&&btn.parentNode?btn.parentNode.textContent:'';
            var mm=String(noteBtn).match(/@([A-Za-z0-9_]+)/);
            if(mm)who=mm[1];
          }
          if(!who) throw new Error('Could not find the user. Refresh and try again.');
          await adminAcceptCoins(who,coins,id);
          out={ok:true};
        }
        if(btn){btn.textContent='✓ Approved · +'+coins+' Coins';btn.style.opacity='1'}
        toast('✓ '+coins+' Coins added successfully');
        setTimeout(async function(){try{await loadAdminInbox()}catch(e){};try{await loadAdminCoins()}catch(e){}},700);
      }catch(e){
        if(btn){btn.disabled=false;btn.textContent=oldText||('✓ Accept · +'+coins+' Coins');btn.style.opacity='1'}
        toast('❌ '+((e&&e.message)||'Could not credit coins'));
        console.error('Coin approval failed',e);
      }
    }
    window.adminAcceptD1CoinRequest=adminAcceptD1CoinRequest;
    async function adminAcceptCoins(user,coins,nid){
      user=String(user||'').replace(/^@/,'').trim();
      coins=Number(coins)||110;
      if(!user){toast('No user');return}
      toast('Adding '+coins+' Coins to @'+user+'…');
      try{
        var token='';
        try{token=await cfAdminLogin()}catch(e){token=''}
        var headers={'Content-Type':'application/json'};
        if(token)headers.Authorization='Bearer '+token;
        var r=await fetch(CF_API+'/wallet',{
          method:'POST',
          headers:headers,
          body:JSON.stringify({user:user,add:coins,admin:true})
        });
        if(r.status===401){
          try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
          token=await cfAdminLogin();
          r=await fetch(CF_API+'/wallet',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({user:user,add:coins,admin:true})});
        }
        var cf=await r.json().catch(function(){return{}});
        if(!r.ok||!cf||cf.ok===false) throw new Error((cf&&cf.error)||('wallet HTTP '+r.status));
        var nowBal=Number(cf.balance||coins);
        if(String(coinUserId())===user){
          var hn=document.getElementById('hdr-fc-n');
          var nEl=document.getElementById('coin-balance-n');
          var el=document.getElementById('coin-balance');
          if(hn)hn.textContent=nowBal+' Coins';
          if(nEl) nEl.textContent=String(nowBal);
          else if(el) el.textContent='Balance: '+nowBal+' Coins';
        }
        try{if(nid) await fetch(CF_API+'/notifs/'+encodeURIComponent(nid),{method:'DELETE'})}catch(e){}
        toast('+'+coins+' Coins sent to @'+user+' · now '+nowBal+' Coins');
        try{alert('+'+coins+' Coins delivered to @'+user+' · balance '+nowBal)}catch(e){}
        try{loadAdminInbox()}catch(e){}
        try{loadFagBalance()}catch(e){}
      }catch(e){
        console.warn(e);
        toast((e&&e.message)||'Could not credit');
      }
    }
    window.adminAcceptCoins=adminAcceptCoins;
    window.loadAdminInbox=loadAdminInbox;
    if(!window.__creditFcBound){
      window.__creditFcBound=1;
      document.addEventListener('click',function(e){
        var b=e.target&&e.target.closest?e.target.closest('.js-credit-fc'):null;
        if(!b)return;
        e.preventDefault();
        e.stopPropagation();
        var user=b.getAttribute('data-credit-user')||'';
        var coins=Number(b.getAttribute('data-credit-coins')||0);
        var nid=b.getAttribute('data-credit-nid')||'';
        b.disabled=true;
        b.textContent='Adding '+coins+' Coins…';
        Promise.resolve(adminAcceptCoins(user,coins,nid)).then(function(){
          b.textContent='Done · +'+coins+' Coins';
        }).catch(function(){
          b.disabled=false;
          b.textContent='Accept · +'+coins+' Coins';
        });
      },true);
    }
    window.openCoinShop=openCoinShop;
    window.claimFagCoins=claimFagCoins;
    function payProgress(on, title, text, pct){
      var ov=document.getElementById('pay-progress');
      if(!on){if(ov)ov.remove();return}
      if(!ov){
        ov=document.createElement('div');
        ov.id='pay-progress';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px';
        document.body.appendChild(ov);
      }
      pct=Math.max(8,Math.min(100,Number(pct)||20));
      ov.innerHTML='<div style="width:100%;max-width:360px;background:#0c0c10;border:1px solid #2a2a32;border-radius:18px;padding:22px;text-align:center">'
        +'<div style="font-size:18px;font-weight:900;margin-bottom:8px">'+(title||'Processing payment')+'</div>'
        +'<div style="font-size:13px;color:#9a9aa8;margin-bottom:16px">'+(text||'Please wait…')+'</div>'
        +'<div style="height:10px;background:#1a1a22;border-radius:99px;overflow:hidden"><div style="height:10px;width:'+pct+'%;background:linear-gradient(90deg,#f5c518,#ff6a00);transition:width .3s"></div></div>'
        +'<div style="font-size:12px;color:#9a9aa8;margin-top:10px">'+pct+'%</div></div>';
    }
    async function payPrintWithCoins(){
      // Do NOT spend FC in the browser. /api/print-submit creates the Admin order first,
      // then charges the selected package: Normal $40 = 350 Coins, Premium $50 = 450 Coins.
      if(window.__printSubmitting){toast('Already sending…');return}
      var pack=getSelectedPrintPackage();
      var coinCost=pack?getPrintFcCost(pack):0;
      if(!(pePhotosData&&pePhotosData.length)){
        toast('Add 1–5 flyer photos first, then pay with Coins');
        return;
      }
      if(pePhotosData.length>5){toast('Max 5 flyer photos');return}
      var name=(document.getElementById('pe-name')&&document.getElementById('pe-name').value||'').trim();
      if(!name){toast('Fill Name / @ / Telegram before paying with Coins');return}
      var packMissing=collectPrintPackagePrivacyMissing();
      if(packMissing.length){
        toast(packMissing[0].charAt(0).toUpperCase()+packMissing[0].slice(1));
        try{refreshPrintPayStatus()}catch(e){}
        return;
      }
      if(!pack || !(coinCost>=350)){
        toast('Select Men Normal/Premium or the Women $80 package');
        return;
      }
      if(!requireConsent('consent-pe')) return;
      var bal=null;
      try{bal=await cfWalletGet(coinUserId())}catch(e){bal=null}
      if(bal==null){
        try{bal=await loadFagBalance()}catch(e){bal=null}
      }
      if(bal==null || bal!==bal || !window.__fcBalOk){
        // Prefer last known good when CF probe failed but we already synced.
        var kept=Number(window.__fcLast||0);
        if(window.__fcBalOk && kept===kept && kept>=0) bal=kept;
      }
      if(bal==null || bal!==bal){
        toast('Could not read Coins balance — try again');
        return;
      }
      if(!(bal>=coinCost)){
        try{openNeedCoins({cost:coinCost,why:'print'})}catch(e){try{openCoinShop()}catch(err){}}
        toast('Need '+coinCost+' Coins for '+pack.title+' $'+pack.price);
        return;
      }
      window.__printPayMethod='fc';
      window.__printPaidFC=true; // UI hint only — server still verifies/charges
      try{refreshPrintPayStatus()}catch(e){}
      payProgress(true,'Print · '+coinCost+' Coins','Saving order, then charging '+coinCost+' Coins…',40);
      try{
        var sent=await submitPublicExposureRequest({forceFc:true});
        if(sent){
          payProgress(true,'Sent','Order saved · Pending in Admin',100);
          setTimeout(function(){payProgress(false)},900);
          return;
        }
      }catch(e){}
      // Failed submit — clear the UI pay hint so users are not told they already paid.
      window.__printPaidFC=false;
      window.__printPayMethod='';
      try{refreshPrintPayStatus()}catch(e){}
      payProgress(false);
    }
    async function unlockRouletteWithCoins(){
      // Legacy alias — buy the 50 FC / 10-spin pack instead of a single 10 FC spin.
      return buyRoulettePack();
    }
    function rouletteBuyerId(){
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      var uid=String(coinUserId()||'').replace(/^@/,'');
      if(!uid || uid==='guest' || uid==='anon'){
        uid='anon_'+getAnonSessionId();
      }
      return uid;
    }
    function rouletteAccountType(){
      try{return (typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'anonymous':'registered'}catch(e){return 'anonymous'}
    }
    function markRoulettePackUnderReview(reqId){
      try{
        localStorage.setItem('rs_roulette_pack_pending', JSON.stringify({
          id:reqId||('rp_'+Date.now().toString(36)),
          user:rouletteBuyerId(),
          at:Date.now(),
          status:'pending'
        }));
      }catch(e){}
      var el=document.getElementById('roulette-pack-review');
      if(el){el.style.display='block';el.textContent='PAYMENT UNDER REVIEW'}
    }
    function clearRoulettePackUnderReview(){
      try{localStorage.removeItem('rs_roulette_pack_pending')}catch(e){}
      var el=document.getElementById('roulette-pack-review');
      if(el) el.style.display='none';
    }
    function restoreRoulettePackReviewBanner(){
      try{
        var p=JSON.parse(localStorage.getItem('rs_roulette_pack_pending')||'null');
        var el=document.getElementById('roulette-pack-review');
        if(el) el.style.display=(p&&p.status==='pending')?'block':'none';
      }catch(e){}
    }
    var __gamePackBusy=false;
    var __gamePackGame='roulette';
    var __gamePackPayProvider='external';
    function gamePackLabel(game){
      game=String(game||'roulette');
      if(game==='dice') return {unit:'rolls',name:'Exposure Dice',title:'OUT OF FREE ROLLS?',desc:'Buy 10 more humiliation rolls for 10 Coins. The dice will not go soft.'};
      if(game==='tic_tac_toe'||game==='triki') return {unit:'games',name:'Tic-Tac-Toe',title:'OUT OF FREE PLAYS?',desc:'Unlock 10 additional plays for 10 Coins.'};
      return {unit:'spins',name:'Ruin Roulette',title:'OUT OF FREE PLAYS?',desc:'Unlock 10 additional plays for 10 Coins.'};
    }
    function gamePackRequestKind(game){
      game=String(game||'roulette');
      if(game==='dice') return 'dice_pack_request';
      if(game==='tic_tac_toe'||game==='triki') return 'tic_tac_toe_pack_request';
      return 'roulette_pack_request';
    }
    function gamePackPendingKey(game){
      return 'rs_game_pack_pending_'+String(game||'roulette');
    }
    function markGamePackUnderReview(game, reqId){
      game=String(game||__gamePackGame||'roulette');
      try{
        localStorage.setItem(gamePackPendingKey(game), JSON.stringify({
          id:reqId||('gp_'+Date.now().toString(36)),
          user:rouletteBuyerId(),
          game:game,
          at:Date.now(),
          status:'pending'
        }));
      }catch(e){}
      if(game==='roulette'){
        try{markRoulettePackUnderReview(reqId)}catch(e){}
      }
      var el=document.getElementById('gpm-review');
      if(el){el.style.display='block';el.textContent='PAYMENT UNDER REVIEW · '+gamePackLabel(game).name}
    }
    function clearGamePackUnderReview(game){
      game=String(game||__gamePackGame||'roulette');
      try{localStorage.removeItem(gamePackPendingKey(game))}catch(e){}
      if(game==='roulette'){ try{clearRoulettePackUnderReview()}catch(e){} }
      var el=document.getElementById('gpm-review');
      if(el) el.style.display='none';
    }
    function restoreGamePackReviewBanner(game){
      game=String(game||__gamePackGame||'roulette');
      try{
        var p=JSON.parse(localStorage.getItem(gamePackPendingKey(game))||'null');
        var el=document.getElementById('gpm-review');
        if(el){
          if(p&&p.status==='pending'){
            el.style.display='block';
            el.textContent='PAYMENT UNDER REVIEW · '+(gamePackLabel(game).name);
          }else{
            el.style.display='none';
          }
        }
      }catch(e){}
    }
    async function openGamePackModal(game){
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      __gamePackGame=game;
      var meta=gamePackLabel(game);
      var ov=document.getElementById('game-pack-modal');
      var title=document.getElementById('gpm-title');
      var desc=document.getElementById('gpm-desc');
      var balEl=document.getElementById('gpm-balance');
      var gameEl=document.getElementById('gpm-game-label');
      if(title) title.textContent=meta.title;
      if(desc) desc.textContent=meta.desc;
      if(gameEl) gameEl.textContent=meta.name+' · 10 '+meta.unit;
      var bal=Number(window.__fcLast||0)||0;
      try{bal=await loadFagBalance()}catch(e){}
      if(balEl) balEl.textContent='Your Coins balance: '+bal;
      restoreGamePackReviewBanner(game);
      if(ov){ov.classList.add('show');ov.style.display='flex'}
    }
    function closeGamePackModal(){
      var ov=document.getElementById('game-pack-modal');
      if(ov){ov.classList.remove('show');ov.style.display='none'}
      __gamePackBusy=false;
    }
    async function confirmGamePackPurchase(){
      if(__gamePackBusy) return;
      __gamePackBusy=true;
      var game=__gamePackGame||'roulette';
      var btn=document.getElementById('gpm-buy');
      if(btn){btn.disabled=true;btn.textContent='PROCESSING…'}
      try{
        if(game==='dice') await buyDicePack({fromModal:true});
        else if(game==='tic_tac_toe') await buyTttPack({fromModal:true});
        else await buyRoulettePack({fromModal:true});
      } finally {
        __gamePackBusy=false;
        if(btn){btn.disabled=false;btn.textContent='BUY 10 PLAYS — 10 COINS'}
      }
    }
    function openGamePackExternalPay(provider){
      provider=String(provider||'paypal').toLowerCase();
      try{ensureAnonIdentity(false)}catch(e){}
      __gamePackPayProvider=provider;
      window.__roulettePackPayProvider=provider;
      var game=__gamePackGame||'roulette';
      var meta=gamePackLabel(game);
      if(provider==='throne'){
        try{window.open((typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:'https://throne.com/mastersan/item/86473EC5-CFDC-4A8C-93FE-153A3F248899'),'_blank','noopener')}catch(e){}
      }else{
        try{window.open((typeof PAYPAL_ME!=='undefined'?PAYPAL_ME+'/5':'https://www.paypal.me/MartinJimenez205/5'),'_blank','noopener')}catch(e){}
      }
      toast('Pay $5 for 10 '+meta.unit+' ('+meta.name+'), then tap I\'ve Paid — Claim');
    }
    async function claimGamePackPaid(){
      if(__gamePackBusy) return;
      __gamePackBusy=true;
      var claimBtn=document.getElementById('gpm-claim');
      var rouletteClaim=document.getElementById('btn-roulette-claim-spins');
      if(claimBtn){claimBtn.disabled=true;claimBtn.textContent='Sending…'}
      if(rouletteClaim){rouletteClaim.disabled=true;rouletteClaim.textContent='Sending…'}
      try{
        try{await ensureAnonIdentity(false)}catch(e){}
        var game=__gamePackGame||'roulette';
        if(game==='triki') game='tic_tac_toe';
        var meta=gamePackLabel(game);
        var user=rouletteBuyerId();
        var provider=String(__gamePackPayProvider||window.__roulettePackPayProvider||'external');
        var reqId='gp_'+game.slice(0,4)+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
        var acct=rouletteAccountType();
        // Durable server intake — success ONLY after backend confirms persist.
        var apiJ=null;
        try{
          var apiR=await fetchWithTimeout('/api/game-pack-request',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({
              action:'submit',
              user:user,
              game:game,
              provider:provider,
              amount:'$5',
              uses:GAME_PACK_USES||10,
              spins:GAME_PACK_USES||10,
              account_type:acct,
              anonymous_user_id:getAnonSessionId(),
              idempotency_key:reqId,
              request_id:reqId
            }),
            cache:'no-store'
          },20000);
          apiJ=await apiR.json().catch(function(){return{}});
          if(!apiR.ok||!apiJ||!apiJ.ok){
            var errMsg=(apiJ&&(apiJ.message||apiJ.error))||'Could not save payment request. Try again.';
            toast(errMsg);
            return;
          }
          reqId=String(apiJ.request_id||reqId);
        }catch(eApi){
          toast('Network error — payment request not saved. Try again.');
          return;
        }
        markGamePackUnderReview(game, reqId);
        toast('PAYMENT UNDER REVIEW');
        toast('Request sent — admin will unlock 10 '+meta.unit+' for '+meta.name+' after verified payment');
      } finally {
        __gamePackBusy=false;
        if(claimBtn){claimBtn.disabled=false;claimBtn.textContent='I\'ve Paid — Claim'}
        if(rouletteClaim){rouletteClaim.disabled=false;rouletteClaim.textContent='I\'ve Paid — Claim'}
      }
    }
    window.openGamePackModal=openGamePackModal;
    window.closeGamePackModal=closeGamePackModal;
    window.confirmGamePackPurchase=confirmGamePackPurchase;
    window.openGamePackExternalPay=openGamePackExternalPay;
    window.claimGamePackPaid=claimGamePackPaid;

    async function buyRoulettePack(opts){
      opts=opts||{};
      try{await ensureAnonIdentity(false)}catch(e){}
      var user=rouletteBuyerId();
      if(!opts.fromModal && !opts.skipConfirm){
        openGamePackModal('roulette');
        return;
      }
      var bal=Number(window.__fcLast||0);
      try{bal=await loadFagBalance()}catch(e){}
      if(bal<ROULETTE_PACK_FC){
        toast('Not enough Coins. Recharge your wallet to unlock 10 spins.');
        try{openNeedCoins({cost:ROULETTE_PACK_FC,why:'roulette_pack',action:'roulette_pack'})}catch(e){try{openCoinShop()}catch(err){}}
        return;
      }
      var playId='roulette_pack_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var charged=null;
      try{
        var walletUser=String(window.__fcWalletUser||user||'');
        charged=await apiGamePlay({
          game:'roulette',
          action:'buy_pack',
          play_id:playId,
          user:user,
          wallet_user:walletUser,
          anon_id:getAnonSessionId()
        });
      }catch(e){charged={ok:false}}
      if(!charged||!charged.ok){
        if(charged&&charged.error==='insufficient'){
          var have=Number(charged.balance);
          toast('Not enough Coins'+(isFinite(have)?' (have '+have+')':'')+'. Recharge your wallet to unlock 10 spins.');
          try{openNeedCoins({cost:ROULETTE_PACK_FC,why:'roulette_pack',action:'roulette_pack'})}catch(e){}
          return;
        }
        // Do not deduct/credit locally — pack must be atomic on the server.
        toast('Pack purchase failed — no Coins deducted. Try again.');
        return;
      }
      var d2=getRouletteSpins();
      var granted=Number(charged.spins_granted);
      if(!isFinite(granted)||granted<0) granted=0;
      if(charged.reused || granted===0){
        toast('Pack already credited');
      }else{
        d2.paidSpins=(Number(d2.paidSpins)||0)+granted;
        saveRouletteSpins(d2);
        toast('✓ Unlocked '+granted+' spins · '+ROULETTE_PACK_FC+' Coins deducted');
      }
      if(charged.pack_spins!=null) window.__roulettePackSpins=Number(charged.pack_spins)||0;
      if(charged.balance!=null) window.__fcLast=Number(charged.balance)||window.__fcLast;
      clearRoulettePackUnderReview();
      try{await loadFagBalance()}catch(e){}
      try{updateRouletteSpinsUI()}catch(e){}
      try{closeGamePackModal()}catch(e){}
    }
    function openRouletteExternalPay(provider){
      provider=String(provider||'paypal').toLowerCase();
      __gamePackGame='roulette';
      if(provider==='btc'){
        try{
          navigator.clipboard.writeText(BTC_WALLET).then(function(){toast('BTC wallet copied')}).catch(function(){toast('BTC wallet: '+BTC_WALLET)});
        }catch(e){toast('BTC wallet: '+BTC_WALLET)}
        toast('Pay $5 for 10 spins, then tap I\'ve Paid — Claim');
        try{openRoulettePayment()}catch(e){}
        return;
      }
      openGamePackExternalPay(provider);
      try{openRoulettePayment()}catch(e){}
    }
    async function requestRoulettePackPayPal(){
      return openRouletteExternalPay('paypal');
    }
    async function claimRoulettePackPaid(){
      __gamePackGame='roulette';
      return claimGamePackPaid();
    }
    window.buyRoulettePack=buyRoulettePack;
    window.requestRoulettePackPayPal=requestRoulettePackPayPal;
    window.openRouletteExternalPay=openRouletteExternalPay;
    window.claimRoulettePackPaid=claimRoulettePackPaid;
    async function openCustomRouletteRequest(){
      toast('Custom 30 options has been removed. Buy 10 plays for 10 Coins instead.');
      try{openGamePackModal('roulette')}catch(e){}
    }
    function applyCustomRouletteOptions(opts){
      opts=(opts||[]).map(function(o,i){
        if(typeof o==='string') return {title:o,desc:'Custom option',pay:false,color:['#5b21b6','#7048e8','#ae3ec9','#c2255c','#4263eb'][i%5]};
        return {title:o.title||('Option '+(i+1)),desc:o.desc||'Custom option',pay:false,color:o.color||'#5b21b6'};
      }).slice(0,30);
      if(opts.length>=2){
        ROULETTE_OPTIONS=opts;
        window.ROULETTE_OPTIONS=opts;
        try{buildRouletteWheel()}catch(e){}
      }
    }
    window.openCustomRouletteRequest=openCustomRouletteRequest;
    window.applyCustomRouletteOptions=applyCustomRouletteOptions;
    window.payPrintWithCoins=payPrintWithCoins;
    window.unlockRouletteWithCoins=unlockRouletteWithCoins;
    window.spendFagCoins=spendFagCoins;

    function getRouletteSpins(){
      try{
        var raw = localStorage.getItem('rs_roulette') || '{}';
        var d = JSON.parse(raw) || {};
        // Lifetime free uses — do not reset on date change.
        d.used = Number(d.used||0)||0;
        d.paidSpins = Number(d.paidSpins||0)||0;
        d.hist = Array.isArray(d.hist)?d.hist:[];
        return d;
      }catch(e){
        return {used:0, hist:[], paidSpins:0};
      }
    }
    function saveRouletteSpins(d){
      try{ localStorage.setItem('rs_roulette', JSON.stringify(d)); }catch(e){}
    }
    function updateRouletteSpinsUI(){
      var d = getRouletteSpins();
      var qaUnlimited=!!window.__qaUnlimitedPlays;
      var serverFree = (window.__gameFreeLeft&&window.__gameFreeLeft.roulette!=null)
        ? window.__gameFreeLeft.roulette
        : window.__rouletteFreeLeft;
      var freeLeft = qaUnlimited ? 999 : ((serverFree!=null && isFinite(Number(serverFree)))
        ? Math.max(0, Number(serverFree))
        : Math.max(0, GAME_FREE_USES - Number(d.used||0)));
      window.__rouletteFreeLeft=freeLeft;
      var paidLeft = Math.max(0, d.paidSpins||0);
      if(window.__roulettePackSpins!=null && isFinite(Number(window.__roulettePackSpins))){
        paidLeft = Math.max(paidLeft, Number(window.__roulettePackSpins)||0);
      }
      var bal = Number(window.__fcLast||0);
      var recLbl=gameRecoveryLabel('roulette');
      var el = document.getElementById('roulette-spins-left');
      if(el){
        if(qaUnlimited) el.textContent = 'QA unlimited plays · Purchased: '+paidLeft;
        else if(freeLeft>0) el.textContent = 'Free: '+freeLeft+' · Purchased: '+paidLeft+' · 24h recovery after 3 free';
        else if(recLbl) el.textContent = 'Free: 0 · Purchased: '+paidLeft+' · '+recLbl;
        else if(paidLeft>0) el.textContent = 'Free: 0 · Purchased: '+paidLeft+' · '+bal+' Coins';
        else el.textContent = 'Free: 0 · Purchased: 0 · buy 10 spins for '+ROULETTE_PACK_FC+' Coins';
      }
      var balEl=document.getElementById('roulette-fc-balance');
      if(balEl) balEl.textContent = bal+' Coins';
      var spinLabel = rouletteSpinning ? '...' : (qaUnlimited?'PLAY · QA':(freeLeft>0?'PLAY · free':(paidLeft>0?'PLAY · pack':'PLAY')));
      var btn = document.getElementById('btn-spin-roulette');
      if(btn){
        btn.textContent = spinLabel;
        btn.disabled=!!rouletteSpinning;
      }
      try{
        var again=document.getElementById('btn-roulette-again');
        if(again){ again.disabled=!!rouletteSpinning; again.textContent=rouletteSpinning?'Spinning…':'Spin again'; }
        document.querySelectorAll('#panel-roulette > .roulette-wrap > button.btn-primary').forEach(function(b){
          if(b.id==='btn-spin-roulette') return;
          if(!/SPIN|SPINNING/i.test(b.textContent||'')) return;
          b.disabled=!!rouletteSpinning;
          b.textContent=rouletteSpinning?'SPINNING…':'SPIN';
        });
      }catch(e){}
      // Show buy UI whenever free spins are exhausted (even if pack spins remain — allow successive packs).
      var showPay = !qaUnlimited && freeLeft<=0;
      var unlockBox = document.getElementById('roulette-unlock-box');
      if(unlockBox) unlockBox.style.display = showPay ? 'block' : 'none';
      try{restoreRoulettePackReviewBanner()}catch(e){}
      var payBox = document.getElementById('roulette-pay-box');
      if(payBox) payBox.style.display = 'none';
      return {freeLeft:freeLeft, paidLeft:paidLeft, bal:bal};
    }
    async function syncRouletteServerState(){
      try{
        var j=await syncGameFreeUses('roulette');
        if(!j||!j.ok) return;
        if(j.free_left&&j.free_left.roulette!=null) window.__rouletteFreeLeft=Number(j.free_left.roulette)||0;
        if(j.pack_spins!=null){
          window.__roulettePackSpins=Number(j.pack_spins)||0;
          var d=getRouletteSpins();
          if((Number(d.paidSpins)||0)<window.__roulettePackSpins){
            d.paidSpins=window.__roulettePackSpins;
            saveRouletteSpins(d);
          }
        }
        try{updateRouletteSpinsUI()}catch(e){}
      }catch(e){}
    }
    function shadeColor(hex, percent){
      try{
        hex = hex.replace('#','');
        if(hex.length===3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
        var r = parseInt(hex.substr(0,2),16), g = parseInt(hex.substr(2,2),16), b = parseInt(hex.substr(4,2),16);
        r = Math.max(0,Math.min(255, r + Math.round(2.55*percent)));
        g = Math.max(0,Math.min(255, g + Math.round(2.55*percent)));
        b = Math.max(0,Math.min(255, b + Math.round(2.55*percent)));
        return '#' + ((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
      }catch(e){ return hex; }
    }
    function buildRouletteWheel(){
      var wheel = document.getElementById('roulette-wheel');
      if(!wheel) return;
      wheel.innerHTML = '';
      var n = ROULETTE_OPTIONS.length;
      try{wheel.classList.toggle('is-dense', n>60)}catch(eDense){}
      var seg = 360 / n;
      var stops = [];
      for(var i=0;i<n;i++){
        var c = ROULETTE_OPTIONS[i].color || '#5b21b6';
        var dark = i%2===0 ? c : shadeColor(c, -18);
        stops.push(dark + ' ' + (i*seg) + 'deg ' + ((i+1)*seg) + 'deg');
      }
      wheel.style.background = 'conic-gradient(from -'+(seg/2)+'deg, ' + stops.join(', ') + ')';
      for(var j=0;j<n;j++){
        var label = document.createElement('div');
        label.style.cssText = 'position:absolute;left:50%;top:50%;width:50%;height:50%;transform-origin:0 0;transform:rotate('+(j*seg - 90 + seg/2)+'deg);pointer-events:none';
        var span = document.createElement('div');
        span.className = 'roulette-seg-label';
        var t = ROULETTE_OPTIONS[j].title || '';
        // Compact wheel labels: keep enough characters to tell prizes/confessions apart.
        var compact=t.replace(/^[^\w]+/,'');
        if(n>60){
          if(/^pin a public post/i.test(compact)) compact='PIN';
          else if(/claim 10 coins/i.test(compact)) compact='+10';
          else if(/free verification/i.test(compact)) compact='VER';
          else if(/^confess/i.test(compact)) compact='C'+(j+1);
          else compact=String(j+1);
        }else if(/^confession\s*\d+$/i.test(compact)) compact=compact.replace(/confession\s*/i,'C');
        else if(/pinned publication/i.test(compact)||/^pin a public post/i.test(compact)) compact='PIN';
        else if(/you win 10 coins/i.test(compact)||/claim 10 coins/i.test(compact)) compact='+10🪙';
        span.textContent = n>60 ? compact : compact.slice(0,16);
        if(n>60) span.style.fontSize='7px';
        label.appendChild(span);
        wheel.appendChild(label);
      }
      for(var k=0;k<n;k++){
        var div = document.createElement('div');
        div.style.cssText = 'position:absolute;left:50%;top:0;width:2px;height:50%;background:rgba(0,0,0,.35);transform-origin:50% 100%;transform:translateX(-50%) rotate('+(k*seg)+'deg);';
        wheel.appendChild(div);
      }
    }
    
    function openRoulettePayment(){
      var unlockBox=document.getElementById('roulette-unlock-box');
      if(unlockBox) unlockBox.style.display='block';
      var payBox=document.getElementById('roulette-pay-box');
      if(payBox) payBox.style.display='block';
      try{updateRouletteSpinsUI()}catch(e){}
      var box=document.getElementById('roulette-unlock-box');
      if(box) box.scrollIntoView({behavior:'smooth',block:'center'});
    }

    async function requestRoulettePack(){
      try{openRoulettePayment()}catch(e){}
      toast('Choose Coins, PayPal, Throne, or BTC — then claim spins');
    }

    async function checkRouletteUnlock(silent){
      try{await ensureAnonIdentity(false)}catch(e){}
      var uname=rouletteBuyerId();
      // Prefer server pack balance (works for anonymous + registered).
      try{
        var j=await syncGameFreeUses('roulette');
        if(j&&j.ok&&j.pack_spins!=null){
          window.__roulettePackSpins=Number(j.pack_spins)||0;
          var d0=getRouletteSpins();
          if((Number(d0.paidSpins)||0)<window.__roulettePackSpins){
            d0.paidSpins=window.__roulettePackSpins;
            saveRouletteSpins(d0);
          }
          if(window.__roulettePackSpins>0){
            clearRoulettePackUnderReview();
            updateRouletteSpinsUI();
            if(!silent) toast('✓ '+window.__roulettePackSpins+' pack spin'+(window.__roulettePackSpins===1?'':'s')+' available');
            return;
          }
        }
      }catch(e){}
      if(!sb){
        if(!silent) toast('No roulette unlock found yet');
        return;
      }
      try{
        var claimed={};
        try{claimed=JSON.parse(localStorage.getItem('rs_roulette_claimed')||'{}')||{}}catch(e){claimed={}}
        var r=await sb.from('notifications').select('*')
          .eq('to_username',uname)
          .eq('type','roulette_unlock')
          .order('created_at',{ascending:false})
          .limit(10);
        var rows=((r&&r.data)||[]).filter(function(row){return row&&row.id&&!claimed[String(row.id)]});
        if(!rows.length){
          if(!silent) toast('No roulette unlock found yet — payment may still be under review');
          return;
        }
        var d=getRouletteSpins();
        var added=0;
        for(var i=0;i<rows.length;i++){
          var row=rows[i];
          d.paidSpins=(d.paidSpins||0)+ROULETTE_PACK_SPINS;
          added+=ROULETTE_PACK_SPINS;
          claimed[String(row.id)]=Date.now();
          try{await sb.from('notifications').delete().eq('id',row.id)}catch(e){}
        }
        try{localStorage.setItem('rs_roulette_claimed',JSON.stringify(claimed))}catch(e){}
        saveRouletteSpins(d);
        clearRoulettePackUnderReview();
        updateRouletteSpinsUI();
        toast('✓ '+added+' roulette spins unlocked');
      }catch(e){
        if(!silent) toast('Could not check unlock');
      }
    }

    async function approveGamePack(id, username, game){
      if(!username){toast('No user');return}
      id=String(id||'');
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      var meta=gamePackLabel(game);
      var reqId=id || ('admin_pack_'+Date.now().toString(36));
      var ok=false;
      try{
        var token='';
        try{token=await cfAdminLogin()}catch(e){token=''}
        var r=await fetch('/api/game-play',{
          method:'POST',
          headers:{'Content-Type':'application/json',Authorization:token?('Bearer '+token):''},
          body:JSON.stringify({
            action:'grant_pack',
            game:game,
            target_user:String(username).replace(/^@/,''),
            user:String(username).replace(/^@/,''),
            request_id:reqId,
            play_id:reqId,
            provider:'admin_approve'
          }),
          cache:'no-store'
        });
        var j=await r.json().catch(function(){return{}});
        ok=!!(r.ok&&j&&j.ok);
        if(ok&&j.reused) toast('Already credited — no double grant');
        else if(ok) toast('APROBADO · 10 '+meta.unit+' de '+meta.name+' → @'+username);
        else toast((j&&j.error)||'Could not credit plays');
      }catch(e){toast('Could not credit plays')}
      try{
        pushNotif(username,'admin',game+'_unlock',null,
          'Payment verified — 10 '+meta.unit+' unlocked for '+meta.name+'. Open the game to play.');
      }catch(e){}
      if(sb && id){
        try{await sb.from('notifications').delete().eq('id',id)}catch(e){}
      }
      try{markDismissed('rs_roulette_dismissed', id)}catch(e){}
      try{markDismissed('rs_game_pack_dismissed', id)}catch(e){}
      try{renderAdminReqTab('roulette')}catch(e){try{renderAdmin()}catch(e2){}}
      return ok;
    }
    async function approveRoulettePack(id, username, game){
      return approveGamePack(id, username, game||'roulette');
    }

    async function dismissGamePack(id, username, game){
      id=String(id||'');
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      var meta=gamePackLabel(game);
      try{markDismissed('rs_roulette_dismissed', id)}catch(e){}
      try{markDismissed('rs_game_pack_dismissed', id)}catch(e){}
      if(username){
        try{
          var token='';
          try{token=await cfAdminLogin()}catch(e){token=''}
          await fetch('/api/game-play',{
            method:'POST',
            headers:{'Content-Type':'application/json',Authorization:token?('Bearer '+token):''},
            body:JSON.stringify({
              action:'reject_pack',
              game:game,
              target_user:String(username).replace(/^@/,''),
              user:String(username).replace(/^@/,''),
              request_id:id||('reject_'+Date.now().toString(36)),
              reason:'rejected'
            }),
            cache:'no-store'
          });
        }catch(e){}
        try{pushNotif(username,'admin',game+'_pack_rejected',null,meta.name+' pack rejected — no '+meta.unit+' credited.')}catch(e){}
      }
      if(sb && id){
        try{await sb.from('notifications').delete().eq('id',id)}catch(e){}
        try{
          var kinds=['roulette_pack_request','dice_pack_request','tic_tac_toe_pack_request','triki_pack_request','game_pack_request'];
          for(var ki=0;ki<kinds.length;ki++){
            try{await sb.from('notifications').delete().eq('type',kinds[ki]).eq('id',id)}catch(e2){}
          }
        }catch(e){}
      }
      toast('ELIMINADA · sin acreditar '+meta.unit);
      try{renderAdminReqTab('roulette')}catch(e){try{renderAdmin()}catch(e2){}}
    }
    async function dismissRoulettePack(id, username, game){
      return dismissGamePack(id, username, game||'roulette');
    }
    window.approveGamePack=approveGamePack;
    window.dismissGamePack=dismissGamePack;
    window.approveRoulettePack=approveRoulettePack;
    window.dismissRoulettePack=dismissRoulettePack;

    // Exposure Dice d20 — mode catalogs live in /dice-modes.js (window.__RS_DICE).
    var DICE_FREE_USES = (window.__RS_DICE && window.__RS_DICE.DICE_FREE_USES) || 5;
    var DICE_DAILY_TASK_GOAL = (window.__RS_DICE && window.__RS_DICE.DICE_DAILY_TASK_GOAL) || 1;
    var DICE_DAILY_COINS = (window.__RS_DICE && window.__RS_DICE.DICE_DAILY_COINS) || 10;
    window.__selectedDiceMode = window.__selectedDiceMode || 'basic';
    function getDiceModesApi(){
      return window.__RS_DICE || null;
    }
    function listDiceModes(){
      var api=getDiceModesApi();
      return (api && Array.isArray(api.DICE_MODES)) ? api.DICE_MODES : [];
    }
    function diceBagStorageKey(modeId){
      var u='guest';
      try{u=String(gameTaskUserKey()||'guest')}catch(e){}
      return 'rs_dice_bag_'+u+'_'+String(modeId||'basic').toLowerCase();
    }
    function loadClientDiceBag(modeId){
      try{
        var raw=JSON.parse(localStorage.getItem(diceBagStorageKey(modeId))||'null');
        if(raw && Array.isArray(raw.remaining)) return raw;
      }catch(e){}
      var api=getDiceModesApi();
      if(api && typeof api.createDiceShuffleBag==='function') return api.createDiceShuffleBag(modeId);
      return {mode_id:String(modeId||'basic'),remaining:[],drawn:[],cycle:1};
    }
    function saveClientDiceBag(modeId, bag){
      try{localStorage.setItem(diceBagStorageKey(modeId), JSON.stringify(bag||{}))}catch(e){}
    }
    function pickClientDiceFromBag(modeId){
      var api=getDiceModesApi();
      var bag=loadClientDiceBag(modeId);
      if(api && typeof api.pickDiceModeRollFromBag==='function'){
        var roll=api.pickDiceModeRollFromBag(modeId, bag);
        if(roll && roll.bag){
          saveClientDiceBag(modeId, roll.bag);
          delete roll.bag;
        }
        return roll;
      }
      return pickCoherentDiceLocal(modeId);
    }
    function buildDiceAssignmentOpts(roll, playId){
      roll=roll||{};
      var api=getDiceModesApi();
      var schema=null;
      if(api && typeof api.buildDiceTaskSchema==='function'){
        schema=api.buildDiceTaskSchema(roll, {status:'assigned'});
      }
      var modeId=String((schema&&schema.mode_id)||roll.mode_id||roll.mode||getSelectedDiceModeId()||'basic');
      var face=Number((schema&&schema.diceFace)||roll.face||0)||1;
      var proofType=String((schema&&schema.proof_type)||roll.proof_type||roll.proof||'photo');
      var submissionType=String((schema&&schema.submission_type)||roll.submission_type||'');
      var destination=String((schema&&schema.destination)||roll.destination||'private');
      var catalogId=String((schema&&schema.catalog_task_id)||roll.catalog_task_id||roll.task_id||('dice_'+modeId+'_'+face));
      var title=String((schema&&schema.task_title)||('Dice '+(roll.mode_label||modeId)+' · '+face));
      var desc=String((schema&&schema.task_description)||buildDiceTaskTextFromRoll(roll));
      return {
        gameId:'dice',
        sessionId:playId,
        challengeId:null,
        title:title,
        desc:desc,
        instructions:desc,
        wear:roll.mode_label||modeId,
        pose:'Face '+face,
        proof:roll.text||(schema&&schema.proof)||'',
        where:destination==='wall'?'Voluntary Wall post':'Private proof',
        diceMode:modeId,
        mode_id:modeId,
        diceFace:face,
        say:roll.say||'',
        publish:destination==='wall'?'wall':'upload',
        badge:'dice',
        requireMedia:true,
        proof_type:proofType,
        submission_type:submissionType,
        destination:destination,
        task_id:catalogId,
        catalog_task_id:catalogId,
        task_title:title,
        task_description:desc,
        taskKind:'',
        confession:false,
        created_at:Date.now()
      };
    }
    function sanitizeDiceAssignmentInPlace(task){
      if(!task) return null;
      var api=getDiceModesApi();
      var next=task;
      if(api && typeof api.sanitizeDiceTaskRecord==='function'){
        var out=api.sanitizeDiceTaskRecord(task);
        if(out && out.task) next=out.task;
      }else if(isDiceCatalogEvidenceTask(task)){
        next=Object.assign({}, task, {
          challengeId:null,
          taskKind:'',
          confession:false,
          requireMedia:true
        });
        if(String(next.proof_type||'')==='confession') next.proof_type=String(task.proof_kind||'photo');
      }
      try{
        var arr=listGameTasksForUser().map(function(t){return (t&&t.id===next.id)?next:t});
        persistGameTasksForUser(arr);
        syncPendingTaskToServer(next);
      }catch(ePersist){}
      return next;
    }
    function openDiceProofForm(task){
      task=sanitizeDiceAssignmentInPlace(task)||task;
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      if(String(task.status||'')==='assigned'){
        try{
          task.status='in_progress';
          task.acceptedAt=task.acceptedAt||Date.now();
          task.updatedAt=Date.now();
          var arrIp=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
          persistGameTasksForUser(arrIp);
          syncPendingTaskToServer(task);
        }catch(eIp){}
      }
      var proofType=String(task.proof_type||'').toLowerCase();
      var badgeKey=task.badge&&RS_GAME_BADGES[task.badge]?task.badge:(RS_GAME_BADGES[task.gameId]?task.gameId:'challenges');
      var badge=RS_GAME_BADGES[badgeKey]||RS_GAME_BADGES.challenges;
      var caption=buildGameProofCaption(task);
      var tags=buildGameProofTags(task, badgeKey);
      var delTier=task.deletion_tier||(task.permanent?'permanent':(task.free_delete?'deletable':''));
      window.__composerReturn=String(task.gameId||badgeKey||'dice');
      try{localStorage.setItem('rs_composer_return', window.__composerReturn)}catch(e){}
      var mediaHint=proofType==='video'
        ? 'Upload a VIDEO proof for this dice task.'
        : (proofType==='photo' || proofType==='private_proof' || proofType==='wall_post'
          ? 'Upload a PHOTO proof for this dice task.'
          : 'Publish proof for this dice task.');
      // Consented dice proofs use the same timed Feed composer as Roulette (Extend lifecycle).
      window.__pendingComposerPrefill={
        title:task.task_title||task.title,
        desc:caption,
        tags:tags.join(', '),
        note:'Exposure Dice · <strong>'+esc((badge.emoji?badge.emoji+' ':'')+badge.label)+'</strong> · choose duration, add media, review, then Publish. Appears in Feed to Extend + WALL → GAMES with the same timer. '+esc(mediaHint)+' Nothing posts until you confirm.',
        btn:'Publish',
        requireMedia:true,
        proof_type:proofType,
        destination:'wall'
      };
      window.__pendingGamePublish={
        game:task.gameId,
        playId:task.sessionId,
        badge:badgeKey,
        challengeId:null,
        taskId:task.id,
        catalog_task_id:task.catalog_task_id||task.task_id||'',
        proof_type:proofType,
        destination:'wall',
        game_origin:badgeKey,
        expectedTitle:task.title||'',
        requireMedia:true,
        permanent:!!(task.permanent||delTier==='permanent'),
        free_delete:!!(task.free_delete||delTier==='deletable'),
        deletion_tier:delTier||'',
        rewardKind:'',
        autoPin:false
      };
      window.__pendingChallengePublish={
        challengeId:null,
        gameId:task.gameId,
        sessionId:task.sessionId,
        taskId:task.id,
        at:Date.now()
      };
      try{localStorage.setItem('rs_pending_composer_prefill', JSON.stringify(window.__pendingComposerPrefill))}catch(e){}
      try{localStorage.setItem('rs_pending_game_publish', JSON.stringify(window.__pendingGamePublish))}catch(e){}
      forceWallProofComposer();
      try{updatePostPanelBackBtn()}catch(e){}
      toast(mediaHint+' Appears in Feed to Extend after you publish.');
      return true;
    }
    function auditLocalDiceTasks(){
      var api=getDiceModesApi();
      var arr=listGameTasksForUser();
      var changed=false;
      var report={duplicates:0,repaired:0,issues:[]};
      var seenSession={};
      var next=arr.map(function(t){
        if(!t) return t;
        if(String(t.gameId||'')!=='dice') return t;
        var cur=t;
        if(api && typeof api.sanitizeDiceTaskRecord==='function'){
          var out=api.sanitizeDiceTaskRecord(t);
          if(out && out.changed){
            report.repaired+=1;
            report.issues=report.issues.concat(out.issues||[]);
            cur=out.task;
            changed=true;
          }
        }else if(isDiceCatalogEvidenceTask(t) && (t.challengeId || t.confession || String(t.taskKind||'')==='confess' || String(t.proof_type||'')==='confession')){
          cur=Object.assign({}, t, {
            challengeId:null,
            confession:false,
            taskKind:'',
            requireMedia:true,
            proof_type:(String(t.proof_type||'')==='video'||String(t.proof_type||'')==='photo'||String(t.proof_type||'')==='wall_post'||String(t.proof_type||'')==='private_proof')
              ? t.proof_type
              : (/\bvideo\b/i.test(String(t.desc||t.instructions||t.proof||''))?'video':'photo')
          });
          report.repaired+=1;
          report.issues.push('confession_pollution');
          changed=true;
        }
        var sk=String(cur.sessionId||'');
        if(sk && !isInactiveGameTaskStatus(cur.status)){
          if(seenSession[sk]){
            report.duplicates+=1;
            report.issues.push('duplicate_session:'+sk);
            if(Number(cur.updatedAt||0)>=Number(seenSession[sk].updatedAt||0)){
              seenSession[sk].status='deleted';
              seenSession[sk].deleteReason='audit_duplicate';
              seenSession[sk]=cur;
              changed=true;
            }else{
              cur=Object.assign({},cur,{status:'deleted',deleteReason:'audit_duplicate'});
              changed=true;
            }
          }else{
            seenSession[sk]=cur;
          }
        }
        return cur;
      });
      // Progressive store can keep a stale confess challengeId even after the game-task row is repaired.
      try{
        var prog=getProgressiveEntries('dice').map(function(e){
          if(!e) return e;
          var looksEvidence=!!(e.wear||e.pose||e.proof||e.diceMode||e.mode_id||e.diceFace||e.catalog_task_id||/\b(WEAR|POSE|PROOF|VESTIMENTA|PRUEBA)\s*:/i.test(String(e.desc||e.instructions||''))||/^(Dice|Dados)\s+\d{1,2}\s*[-–]\s*\d{1,2}\s*[-–]\s*\d{1,2}\b/i.test(String(e.title||'')));
          if(!looksEvidence) return e;
          if(!e.challengeId && !e.confession && String(e.taskKind||'')!=='confess' && String(e.proof_type||'')!=='confession') return e;
          report.repaired+=1;
          report.issues.push('progressive_confession_pollution');
          changed=true;
          return Object.assign({}, e, {
            challengeId:null,
            confession:false,
            taskKind:'',
            proof_type:(String(e.proof_type||'')==='video'||String(e.proof_type||'')==='photo'||String(e.proof_type||'')==='wall_post'||String(e.proof_type||'')==='private_proof')
              ? e.proof_type
              : (/\bvideo\b/i.test(String(e.desc||e.instructions||e.proof||''))?'video':'photo')
          });
        });
        if(changed) persistProgressiveEntries('dice', prog);
      }catch(eProgAud){}
      if(changed){
        persistGameTasksForUser(next);
        try{renderProgressiveTasks('dice')}catch(e){}
      }
      window.__diceAuditReport=report;
      return report;
    }
    window.sanitizeDiceAssignmentInPlace=sanitizeDiceAssignmentInPlace;
    window.openDiceProofForm=openDiceProofForm;
    window.auditLocalDiceTasks=auditLocalDiceTasks;
    function getSelectedDiceModeId(){
      var id=String(window.__selectedDiceMode||'basic').toLowerCase();
      var modes=listDiceModes();
      for(var i=0;i<modes.length;i++){ if(modes[i].id===id) return id; }
      return modes.length ? modes[0].id : 'basic';
    }
    function selectDiceMode(modeId){
      window.__selectedDiceMode=String(modeId||'basic').toLowerCase();
      try{localStorage.setItem('rs_dice_mode', window.__selectedDiceMode)}catch(e){}
      renderDiceModeGrid();
      try{updateDiceUI()}catch(e2){}
    }
    function renderDiceModeGrid(){
      var grid=document.getElementById('dice-mode-grid');
      if(!grid) return;
      var modes=listDiceModes();
      var sel=getSelectedDiceModeId();
      if(!modes.length){
        grid.innerHTML='<div style="color:var(--muted);font-size:12px">Modes loading…</div>';
        return;
      }
      grid.innerHTML=modes.map(function(m){
        var active=m.id===sel?' is-active':'';
        return '<button type="button" class="dice-mode-btn'+active+'" data-dice-mode="'+esc(m.id)+'" style="border-color:'+esc(m.color||'')+'44">'
          +esc(m.label||m.id)
          +'<small>'+esc(m.labelEn||'')+'</small></button>';
      }).join('');
      grid.querySelectorAll('[data-dice-mode]').forEach(function(btn){
        btn.onclick=function(){ selectDiceMode(btn.getAttribute('data-dice-mode')); };
      });
    }
    function dicePublishLabel(publish){
      publish=String(publish||'upload').toLowerCase();
      if(publish==='twitter') return 'Twitter/X + Wall (mention ruinexpose when required)';
      return 'Publish proof on Wall / Feed';
    }
    function diceProofLabel(proof, say){
      var p=String(proof||'photo').toUpperCase();
      var line=p+' required';
      if(say) line+=' · Say out loud: “'+String(say)+'”';
      return line;
    }
    function buildDiceTaskTextFromRoll(roll){
      if(getDiceModesApi() && typeof getDiceModesApi().buildDiceTaskCaption==='function'){
        return getDiceModesApi().buildDiceTaskCaption(roll);
      }
      roll=roll||{};
      return 'MODE: '+(roll.mode_label||roll.mode||'')+'\nFACE: '+(roll.face||'')+'\nTASK: '+(roll.text||roll.task||'');
    }
    function pickCoherentDiceLocal(modeId){
      if(getDiceModesApi() && typeof getDiceModesApi().pickDiceModeRoll==='function'){
        return getDiceModesApi().pickDiceModeRoll(modeId||getSelectedDiceModeId());
      }
      var face=1+Math.floor(Math.random()*20);
      return {mode:modeId||'basic',mode_label:modeId||'basic',face:face,face_idx:face,text:'Dice face '+face,proof:'photo',publish:'upload',say:'',task:'Dice face '+face,wear:modeId||'basic',pose:'Face '+face,proof_text:'Dice face '+face};
    }
    function diceDayKey(){
      var u=((currentUser&&currentUser.name)||'guest').replace(/^@/,'');
      var d=new Date();
      return 'rs_dice_'+u+'_'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function getDiceState(){
      var used=0, paid=0;
      try{used=Number(localStorage.getItem('rs_dice_lifetime_used')||0)}catch(e){}
      try{paid=Number(localStorage.getItem('rs_dice_lifetime_paid')||0)}catch(e){}
      var serverFree=(window.__gameFreeLeft&&window.__gameFreeLeft.dice!=null)?Number(window.__gameFreeLeft.dice):null;
      var freeLeft=(serverFree!=null&&isFinite(serverFree))?Math.max(0,serverFree):Math.max(0,DICE_FREE_USES-used);
      var serverPack=(window.__dicePackSpins!=null)?Number(window.__dicePackSpins):null;
      var paidLeft=Math.max(0, paid, (serverPack!=null&&isFinite(serverPack))?serverPack:0);
      return {used:used,paid:paid,freeLeft:freeLeft,paidLeft:paidLeft};
    }
    function saveDiceUsed(){
      try{localStorage.setItem('rs_dice_lifetime_used', String((getDiceState().used||0)+1))}catch(e){}
    }
    function addPaidDiceRoll(n){
      n=Number(n)||GAME_PACK_USES||10;
      try{localStorage.setItem('rs_dice_lifetime_paid', String((getDiceState().paid||0)+n))}catch(e){}
    }
    function consumePaidDice(){
      var s=getDiceState();
      try{localStorage.setItem('rs_dice_lifetime_paid', String(Math.max(0,(s.paid||0)-1)))}catch(e){}
      if(window.__dicePackSpins!=null) window.__dicePackSpins=Math.max(0,(Number(window.__dicePackSpins)||0)-1);
    }
    function updateDiceDailyRewardUI(status){
      var box=document.getElementById('dice-daily-reward');
      var st=document.getElementById('dice-daily-status');
      var btnCoins=document.getElementById('btn-dice-claim-coins');
      var btnVer=document.getElementById('btn-dice-claim-verify');
      if(!box) return;
      box.classList.add('show');
      status=status||window.__diceDailyStatus||{};
      var count=Number(status.count||0)||0;
      var goal=Number(status.goal||DICE_DAILY_TASK_GOAL)||DICE_DAILY_TASK_GOAL;
      var ready=!!status.ready;
      var claimed=!!status.claimed;
      if(st){
        if(claimed) st.textContent='Daily reward already claimed for this window.';
        else if(ready) st.textContent=(goal===1?'1 published dice task verified':'Published dice tasks verified')+' within 12 hours. Claim 10 Coins or verification.';
        else st.textContent='Progress '+count+'/'+goal+' published dice task'+(goal===1?'':'s')+' within 12 hours. Mark completed only after publishing proof.';
      }
      if(btnCoins) btnCoins.disabled=!ready || !!window.__diceDailyClaiming;
      if(btnVer) btnVer.disabled=!ready || !!window.__diceDailyClaiming;
    }
    async function refreshDiceDailyStatus(){
      if(!isRegistered()){
        window.__diceDailyStatus={ready:false,count:0,goal:DICE_DAILY_TASK_GOAL,anon:true};
        updateDiceDailyRewardUI(window.__diceDailyStatus);
        return window.__diceDailyStatus;
      }
      try{
        var j=await apiGamePlay({action:'dice_daily_status',game:'dice',user:coinUserId()});
        if(j&&j.ok) window.__diceDailyStatus=j;
      }catch(e){}
      updateDiceDailyRewardUI(window.__diceDailyStatus);
      return window.__diceDailyStatus;
    }
    async function claimDiceDailyReward(kind){
      kind=String(kind||'coins').toLowerCase();
      if(kind==='verify'||kind==='verified') kind='verification';
      if(!isRegistered()){ toast('Register to claim the daily reward'); return; }
      if(window.__diceDailyClaiming) return;
      window.__diceDailyClaiming=true;
      updateDiceDailyRewardUI(window.__diceDailyStatus);
      try{
        var j=await apiGamePlay({
          action:'claim_dice_daily_reward',
          game:'dice',
          reward:kind,
          user:coinUserId(),
          wallet_user:String(window.__fcWalletUser||coinUserId()||'')
        });
        if(!j||!j.ok){
          toast((j&&j.message)||'Could not claim reward');
          if(j&&j.progress) window.__diceDailyStatus=j.progress;
          updateDiceDailyRewardUI(window.__diceDailyStatus);
          return;
        }
        if(j.reward==='coins'){
          toast(j.message||('+'+DICE_DAILY_COINS+' Coins'));
          try{await loadFagBalance()}catch(eBal){}
        }else{
          toast(j.message||'Verification unlocked');
          try{
            var me=(currentUser&&currentUser.name)||coinUserId();
            if(typeof markXpVerified==='function') markXpVerified(me, true);
          }catch(eVer){}
        }
        window.__diceDailyStatus=j.progress||window.__diceDailyStatus;
        updateDiceDailyRewardUI(window.__diceDailyStatus);
        try{updateDiceUI()}catch(eUi){}
      }finally{
        window.__diceDailyClaiming=false;
        updateDiceDailyRewardUI(window.__diceDailyStatus);
      }
    }
    window.claimDiceDailyReward=claimDiceDailyReward;
    window.selectDiceMode=selectDiceMode;
    function updateDiceUI(){
      var s=getDiceState();
      var bal=Number(window.__fcLast||0);
      var el=document.getElementById('dice-spins-left');
      var buy=document.getElementById('btn-dice-buy');
      var roll=document.getElementById('btn-roll-dice');
      var balEl=document.getElementById('dice-fc-balance');
      var recLbl=gameRecoveryLabel('dice');
      var packCost=(typeof DICE_PACK_FC!=='undefined'?DICE_PACK_FC:(FC_COSTS&&FC_COSTS.dice_pack)||10);
      if(balEl) balEl.textContent=bal+' Coins';
      if(el){
        if(s.freeLeft>0) el.textContent='Free: '+s.freeLeft+' / '+DICE_FREE_USES+' · Purchased: '+s.paidLeft+(recLbl?(' · '+recLbl):'');
        else if(s.paidLeft>0) el.textContent='Free: 0 · Purchased: '+s.paidLeft+' · '+bal+' Coins';
        else if(recLbl) el.textContent='Free: 0 · Purchased: 0 · '+recLbl+' · '+packCost+' Coins → 10 rolls';
        else el.textContent='Free: 0 · Purchased: 0 · buy 10 rolls for '+packCost+' Coins';
      }
      if(buy) buy.style.display = (!s.freeLeft && !s.paidLeft)?'block':'none';
      if(roll){
        var modeReady=!!getSelectedDiceModeId();
        roll.textContent = !modeReady ? 'Pick a mode first' : (s.freeLeft? 'ROLL d20 · free' : (s.paidLeft? 'ROLL d20 · pack' : 'Exhausted — buy more'));
        roll.disabled=!!window.__diceRolling || !modeReady;
      }
      s.bal=bal;
      return s;
    }
    function openDiceGame(opts){
      opts=opts||{};
      showPanel('dice');
      try{
        var saved=localStorage.getItem('rs_dice_mode');
        if(saved) window.__selectedDiceMode=saved;
      }catch(eM){}
      try{auditLocalDiceTasks()}catch(eAud){}
      try{
        apiGamePlay({action:'audit_dice_tasks',game:'dice',user:coinUserId()}).then(function(j){
          if(j&&j.ok&&Array.isArray(j.tasks)){
            try{pullPendingTasksFromServer()}catch(ePull){}
          }
        }).catch(function(){});
      }catch(eAudSrv){}
      renderDiceModeGrid();
      try{syncGameFreeUses('dice').then(function(){updateDiceUI()})}catch(e){}
      try{loadFagBalance().then(function(){updateDiceUI()})}catch(e){updateDiceUI()}
      try{refreshDiceDailyStatus()}catch(eD){}
      var box=document.getElementById('dice-result');
      if(opts.restore && window.lastDiceRoll && box){
        box.classList.add('show');
        try{paintDiceResult(window.lastDiceRoll)}catch(ePaint){}
      }else if(!opts.restore && box){
        // Keep last roll visible when restoring progressive assignment after reload.
        try{
          if(!window.lastDiceRoll){
            window.lastDiceRoll=JSON.parse(localStorage.getItem('rs_dice_last')||'null');
          }
        }catch(eLast){}
        if(window.lastDiceRoll){
          box.classList.add('show');
          try{paintDiceResult(window.lastDiceRoll)}catch(ePaint2){}
        }else{
          box.classList.remove('show');
        }
      }
      try{renderGameTasksSection('dice')}catch(e){}
    }
    function backFromDiceGame(){
      var ret=window.__gamesToolReturn;
      window.__gamesToolReturn=null;
      if(ret==='challenges'||ret==='games'){
        showPanel('challenges');
        try{renderChallengesHub()}catch(e){}
        return;
      }
      showPanel('explore');
    }
    window.openDiceGame=openDiceGame;
    window.backFromDiceGame=backFromDiceGame;
    window.lastDiceRoll=null;
    async function buyDicePack(opts){
      opts=typeof opts==='object'&&opts?opts:{};
      var packCost=(typeof DICE_PACK_FC!=='undefined'?DICE_PACK_FC:(FC_COSTS&&FC_COSTS.dice_pack)||10);
      if(!opts.fromModal && !opts.skipConfirm){
        openGamePackModal('dice');
        return;
      }
      var bal=Number(window.__fcLast||0);
      try{bal=await loadFagBalance()}catch(e){}
      if(bal<packCost){
        toast('Insufficient Coins — need '+packCost+' Coins');
        try{openNeedCoins({cost:packCost,why:'dice_pack'})}catch(e){try{openCoinShop()}catch(err){}}
        return;
      }
      var playId='dice_pack_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var j=null;
      try{
        j=await apiGamePlay({game:'dice',action:'buy_pack',play_id:playId,user:coinUserId(),wallet_user:String(window.__fcWalletUser||coinUserId()||'')});
      }catch(e){j={ok:false}}
      if(!j||!j.ok){
        if(j&&j.error==='insufficient'){
          toast('Insufficient Coins — need '+packCost+' Coins');
          try{openNeedCoins({cost:packCost,why:'dice_pack'})}catch(e){}
          return;
        }
        toast('Could not buy dice pack — try again');
        return;
      }
      var granted=Number(j.spins_granted||j.spins||j.uses||GAME_PACK_USES||10)||10;
      if(!j.reused) addPaidDiceRoll(granted);
      if(j.pack_spins!=null) window.__dicePackSpins=Number(j.pack_spins)||0;
      try{closeGamePackModal()}catch(e){}
      try{renderGameTasksSection('dice')}catch(e){}
      if(j.balance!=null) window.__fcLast=Number(j.balance)||window.__fcLast;
      try{await loadFagBalance()}catch(e){}
      updateDiceUI();
      toast(j.reused?'Already credited':('✓ '+granted+' dice rolls for '+packCost+' Coins'));
    }
    async function buyDiceRoll(){ return buyDicePack(); }
    window.buyDicePack=buyDicePack;
    window.buyDiceRoll=buyDiceRoll;
    window.buyDiceRoll=buyDiceRoll;


    function lockStore(){
      try{return JSON.parse(localStorage.getItem('rs_lockmonth')||'{}')||{}}catch(e){return {}}
    }
