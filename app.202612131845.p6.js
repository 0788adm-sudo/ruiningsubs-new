/* Ruinexpose app chunk 7/9 build 202612131845 */
    function confessionPublisherKey(){
      var aid='';
      try{aid=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(e){}
      var uid='';
      try{uid=String((currentUser&&currentUser.name)||localStorage.getItem('rs_uid')||'guest').replace(/^@/,'').toLowerCase().slice(0,64)}catch(e2){}
      return (aid||uid||'guest').slice(0,64);
    }
    function loadConfessionRateState(){
      try{return JSON.parse(localStorage.getItem('rs_confession_rate_v1')||'{}')||{}}catch(e){return{}}
    }
    function saveConfessionRateState(st){
      try{localStorage.setItem('rs_confession_rate_v1',JSON.stringify(st||{}))}catch(e){}
    }
    function confessionRateGuard(){
      var key=confessionPublisherKey();
      var st=loadConfessionRateState();
      var row=st[key]||{last:0,hour:[],day:[]};
      var now=Date.now();
      var hourCut=now-60*60*1000;
      var dayCut=now-24*60*60*1000;
      row.hour=(row.hour||[]).filter(function(t){return Number(t)>hourCut});
      row.day=(row.day||[]).filter(function(t){return Number(t)>dayCut});
      if(row.last && (now-Number(row.last))<CONFESSION_MIN_INTERVAL_MS){
        var waitSec=Math.ceil((CONFESSION_MIN_INTERVAL_MS-(now-Number(row.last)))/1000);
        return {ok:false,reason:'Wait '+waitSec+'s before another confession'};
      }
      if(row.hour.length>=CONFESSION_HOURLY_LIMIT) return {ok:false,reason:'Confession limit: '+CONFESSION_HOURLY_LIMIT+'/hour. Try later.'};
      if(row.day.length>=CONFESSION_DAILY_LIMIT) return {ok:false,reason:'Confession limit: '+CONFESSION_DAILY_LIMIT+'/day. Try tomorrow.'};
      return {ok:true,key:key,row:row,st:st,now:now};
    }
    function bumpConfessionRate(guard){
      if(!guard||!guard.ok) return;
      var row=guard.row||{last:0,hour:[],day:[]};
      row.last=guard.now||Date.now();
      row.hour=row.hour||[];
      row.day=row.day||[];
      row.hour.push(row.last);
      row.day.push(row.last);
      guard.st[guard.key]=row;
      saveConfessionRateState(guard.st);
    }
    function validateConfessionText(text, opts){
      opts=opts||{};
      text=String(text||'').trim();
      var minChars=Math.max(1, Number(opts.minChars)||CONFESSION_MIN_CHARS);
      if(text.length<minChars) return {ok:false,reason:minChars<=3?'Write something first':'Write at least '+minChars+' characters'};
      if(text.length>4000) return {ok:false,reason:'Confession too long (4000 max)'};
      // Repeated-character spam (e.g. "aaaaaaa…")
      if(text.length>=12){
        var compact=text.replace(/\s+/g,'');
        if(compact.length>=10 && /^(.)\1+$/.test(compact)) return {ok:false,reason:'Content looks like spam'};
      }
      var urls=(text.match(/https?:\/\/|www\./ig)||[]).length;
      if(urls>=4) return {ok:false,reason:'Too many links — remove spam links'};
      // Block obvious personal contact dumps for guest privacy / spam
      var emails=(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig)||[]).length;
      if(emails>=2) return {ok:false,reason:'Remove personal contact details'};
      return {ok:true,text:text};
    }
    async function ensureConfessionPublisherIdentity(){
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      if(currentUser&&currentUser.name) return currentUser;
      var aid='';
      try{aid=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(eA){}
      if(!aid || aid.length<8){
        aid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
        try{localStorage.setItem('rs_anon_id',aid);localStorage.setItem('rs_anon_session',aid)}catch(eS){}
      }
      currentUser={name:'anon_'+aid,role:'guest',account_type:'anonymous',anonymous_user_id:aid};
      try{
        localStorage.setItem('rs_uid',currentUser.name);
        localStorage.setItem('rs_role','guest');
      }catch(eL){}
      return currentUser;
    }
    async function insertConfessionViaRpc(payload){
      if(typeof sb==='undefined'||!sb||typeof sb.rpc!=='function') return null;
      try{
        var res=await sb.rpc('publish_guest_confession',{
          p_username:payload.username,
          p_description:payload.description,
          p_title:payload.title||'',
          p_deletion_tier:payload.deletion_tier||'deletable',
          p_anon_id:String((currentUser&&currentUser.anonymous_user_id)||localStorage.getItem('rs_anon_id')||'').slice(0,48),
          p_user_id:payload.user_id||null
        });
        if(res&&!res.error&&res.data){
          if(Array.isArray(res.data)&&res.data[0]) return res.data[0];
          if(res.data.id) return res.data;
        }
      }catch(e){}
      return null;
    }

    async function publishConfessionStatus(){
      var btn=document.getElementById('btn-wall-confession-publish');
      var ta=document.getElementById('wall-confession-status');
      var hp=document.getElementById('wall-confession-hp');
      // Honeypot — bots that fill hidden fields are rejected silently.
      if(hp&&String(hp.value||'').trim()){toast('Could not publish');return}
      var validated=validateConfessionText((ta&&ta.value)||'',{minChars:CONFESSION_MIN_CHARS});
      if(!validated.ok){toast(validated.reason);return}
      var text=validated.text;
      var promptQ='';
      try{
        if(wallConfessionComposerMode==='question'){
          promptQ=String(currentWallConfessionQuestion()||wallConfessionActiveQuestion||'').trim();
        }
      }catch(eQ){promptQ=''}
      if(promptQ){
        // Keep one body (empty title): question + answer so the feed still makes sense.
        text=promptQ+'\n\n'+text;
        if(text.length>4000) text=text.slice(0,4000);
      }
      try{
        await assertRestrictedWordsAllowed({description:text,text:text,username:currentUser&&currentUser.name});
      }catch(eRwS){
        toast((eRwS&&(eRwS.userMessage||eRwS.message))||RESTRICTED_WORDS_USER_MESSAGE);
        return;
      }
      await ensureConfessionPublisherIdentity();
      if(!currentUser||!currentUser.name){toast('Could not start guest session. Reload and try again.');return}
      var rate=confessionRateGuard();
      if(!rate.ok){toast(rate.reason);return}
      if(window.__publishingConfessionStatus){toast('Already publishing…');return}
      var delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable';
      try{
        var onTier=document.querySelector('#wall-confessions-composer .wall-conf-tier.on');
        if(onTier) delTier=normalizeDeletionTier(onTier.getAttribute('data-tier'))||delTier;
      }catch(eT){}
      window.__publishingConfessionStatus=true;
      if(btn){btn.disabled=true;btn.textContent='PUBLISHING…'}
      try{
        // Title left empty so the card shows the status body once (no title+desc duplicate).
        var title='';
        var tags=['normal_feed','confession','confessions','wall_text','confession_post','status'];
        try{
          var acct=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'account:anonymous':'account:registered';
          tags.push(acct);
        }catch(eAc){}
        try{
          var aidTag=String((currentUser&&currentUser.anonymous_user_id)||localStorage.getItem('rs_anon_id')||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40);
          if(aidTag) tags.push('anon_id:'+aidTag);
        }catch(eAid){}
        try{
          var perm=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
          if(perm) tags.push('uid:'+String(perm).slice(0,64));
        }catch(eUid){}
        tags=withDeletionTierTag(tags, delTier);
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
        var row=null;
        // Prefer narrow guest confession RPC when available (does not open other tables).
        try{
          if(typeof isAnonymousAccount==='function'&&isAnonymousAccount()){
            row=await insertConfessionViaRpc(payload);
          }
        }catch(eRpc){row=null}
        if(!row||!row.id){
          var cfRes=null;
          try{cfRes=await createCfPost(payload)}catch(e){console.warn('status cf',e);cfRes=null}
          row=(cfRes&&(cfRes.post||cfRes.data))||null;
        }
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
        if(!row||!row.id) throw new Error('Could not publish. Try again.');
        bumpConfessionRate(rate);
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
          deletionTier:delTier,freeDeletionEnabled:delTier==='deletable',free_deletion_enabled:delTier==='deletable'
        };
        try{
          posts=(posts||[]).filter(function(p){return String(p.id)!==String(local.id)});
          posts.unshift(local);
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(local.id)});
          normalFeedPosts.unshift(local);
          try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eW){}
          try{writePostCache('rs_home_cache', posts)}catch(eH){}
        }catch(eN){}
        // Auto-verify Confess something loss tasks only after a successful publish.
        try{if(typeof onConfessionPublishedForLossTasks==='function') onConfessionPublishedForLossTasks(row.id)}catch(eLossC){}
        toast('Published to Confessions');
        try{collapseWallConfessionComposer()}catch(eC){}
        try{showPanel('wall');setWallFilter('text');loadNormalFeed(true)}catch(eNav){}
        try{renderNormalFeed({force:true})}catch(eR){}
      }catch(err){
        console.warn(err);
        toast((err&&err.message)||'Could not publish');
      }finally{
        window.__publishingConfessionStatus=false;
        if(btn){btn.disabled=false;btn.textContent='PUBLISH'}
      }
    }
    window.publishConfessionStatus=publishConfessionStatus;
    window.validateConfessionText=validateConfessionText;
    window.ensureConfessionPublisherIdentity=ensureConfessionPublisherIdentity;
    function completeCommentPostsChallenge(task){
      if(!task||!isCommentPostsLossTask(task)) return false;
      if(!currentUser||!currentUser.name) return false;
      if(String(task.status)==='completed' && task._challengeXpDone) return true;
      var chId=task.challengeId||COMMENT_POSTS_CHALLENGE_ID;
      var ch=getChallengeDef(chId);
      if(!ch) ch={id:chId,title:task.title||'Comment on 3 Random Posts',xp:20};
      var st=challengeUserState();
      var day=rsDayKey();
      var spawnMeta=(st.spawned&&st.spawned[chId])||null;
      var key=challengeCompletedId(chId, day);
      if(spawnMeta&&spawnMeta.sessionId) key=key+'|'+spawnMeta.sessionId;
      else if(task.sessionId) key=key+'|'+task.sessionId;
      if(st.completions[key]&&st.completions[key].status==='completed'){
        task._challengeXpDone=true;
        return true;
      }
      var awarded=0;
      try{awarded=awardChallengeXp(ch)}catch(e){awarded=0}
      st.completions[key]={
        status:'completed',day:day,xp:awarded,at:Date.now(),challengeId:chId,
        evidenceStatus:'FEED_COMMENTS',postId:'',sessionId:task.sessionId||(spawnMeta&&spawnMeta.sessionId)||'',
        assignedPostIds:(task.assignedPostIds||[]).slice(),
        commentProgress:Number(task.commentProgress)||COMMENT_POSTS_NEED
      };
      st.completions[chId]={status:'completed',day:day,xp:awarded,at:Date.now(),postId:''};
      st.stats.completed=(Number(st.stats.completed)||0)+1;
      if(spawnMeta){ try{delete st.spawned[chId]}catch(e){} if(spawnMeta.key) try{delete st.spawned[spawnMeta.key]}catch(e2){} }
      persistChallengeUser(st);
      task._challengeXpDone=true;
      try{pushNotif(currentUser.name,'system','badge',null,'✓ Challenge complete · '+ch.title+(awarded?(' · +'+awarded+' XP'):''))}catch(e){}
      return true;
    }
    function completeChallengeFromPublish(postId, meta){
      meta=meta||{};
      // Allow anonymous + registered — only after a successful publish (caller passes postId).
      if(!postId) return false;
      if(!currentUser||!currentUser.name) return false;
      var chId=meta.challengeId||(window.__pendingChallengePublish&&window.__pendingChallengePublish.challengeId)||null;
      if(!chId){
        // Fall back to any pending spawned challenge for this game session.
        try{
          var st0=challengeUserState();
          var gpub=window.__pendingGamePublish||{};
          var sid=gpub.playId||meta.sessionId||'';
          Object.keys(st0.spawned||{}).forEach(function(k){
            var sp=st0.spawned[k];
            if(!sp) return;
            if(getChallengeDef(k) && (!sid || String(sp.sessionId||'')===String(sid))) chId=chId||k;
          });
        }catch(e){}
      }
      if(!chId) return false;
      var ch=getChallengeDef(chId);
      if(!ch) return false;
      var st=challengeUserState();
      var day=rsDayKey();
      var spawnMeta=(st.spawned&&st.spawned[chId])||null;
      var key=challengeCompletedId(chId, day);
      if(spawnMeta&&spawnMeta.sessionId) key=key+'|'+spawnMeta.sessionId;
      if(st.completions[key]&&st.completions[key].status==='completed') return true;
      var awarded=0;
      try{awarded=awardChallengeXp(ch)}catch(e){awarded=0}
      st.completions[key]={status:'completed',day:day,xp:awarded,at:Date.now(),challengeId:chId,evidenceStatus:'WALL_PUBLISHED',postId:String(postId||''),sessionId:spawnMeta&&spawnMeta.sessionId};
      st.completions[chId]={status:'completed',day:day,xp:awarded,at:Date.now(),postId:String(postId||'')};
      st.stats.completed=(Number(st.stats.completed)||0)+1;
      if(spawnMeta){ try{delete st.spawned[chId]}catch(e){} if(spawnMeta.key) try{delete st.spawned[spawnMeta.key]}catch(e2){} }
      persistChallengeUser(st);
      window.__pendingChallengePublish=null;
      try{pushNotif(currentUser.name,'system','badge',null,'✓ Challenge complete · '+ch.title+(awarded?(' · +'+awarded+' XP'):''))}catch(e){}
      try{toast('Challenge complete'+(awarded?(' · +'+awarded+' XP'):''))}catch(e){}
      return true;
    }
    window.completeChallengeFromPublish=completeChallengeFromPublish;

    async function submitChallengeEvidence(ch){
      if(!isRegistered()||!ch)return;
      var msg=document.getElementById('ch-msg');
      var btn=document.getElementById('ch-submit');
      if(btn) btn.disabled=true;
      if(!isTodaysChallenge(ch.id)){
        toast('Not in today’s challenges');
        if(btn) btn.disabled=false;
        return;
      }
      var day=rsDayKey();
      var st=challengeUserState();
      var key=challengeCompletedId(ch.id, day);
      if(st.completions[key]&&st.completions[key].status==='completed'){
        toast('Already completed');
        renderChallengesHub();
        return;
      }
      var text=String((document.getElementById('ch-text')||{}).value||'').trim();
      var evidence={type:ch.evidence,text:text,url:'',at:Date.now(),validate:ch.validate};
      try{
        var needsFile=ch.evidence==='PHOTO'||ch.evidence==='SCREENSHOT'||ch.evidence==='WALL_POST'||ch.validate==='photo'||ch.validate==='video'||ch.proof_type==='video'||ch.proof_type==='photo';
        if(needsFile && __rsEvidenceFile){
          var isVid=/^video\//i.test(__rsEvidenceFile.type||'');
          if(!isVid && __rsEvidenceFile.size<1200) throw new Error('Image too small');
          if(__rsEvidenceFile.size>(isVid?80:12)*1024*1024) throw new Error(isVid?'Video too large':'Image too large');
          var file=__rsEvidenceFile;
          try{
            if(!isVid && typeof compressImage==='function'){
              var compressed=await compressImage(file, 1600, 900000, 0.82);
              if(compressed) file=compressed;
            }
          }catch(e){}
          var url=null;
          try{url=await uploadCfFile(file)}catch(e){url=null}
          if(!url) throw new Error('Upload failed — try again');
          evidence.url=url;
          evidence.mediaType=isVid?'video':'image';
        }
      }catch(e){
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+(e&&e.message?esc(e.message):'Upload error')+'</div>';
        if(btn) btn.disabled=false;
        return;
      }

      var verdict=await validateChallenge(ch, evidence, st);
      var statusOut=verdict.status==='completed'?(verdict.auto?'AUTO_VERIFIED':'APPROVED'):(verdict.status==='pending'?'PENDING':(verdict.status==='rejected'?'REJECTED':String(verdict.status||'').toUpperCase()));
      evidence.status=statusOut;
      // Idempotent defeat key: user + challenge + game session
      var spawnMeta=(st.spawned&&st.spawned[ch.id])||null;
      if(spawnMeta&&spawnMeta.sessionId){
        key=challengeCompletedId(ch.id, day)+'|'+spawnMeta.sessionId;
        if(st.completions[key]&&st.completions[key].status==='completed'){
          toast('Already completed for this match');
          if(btn) btn.disabled=false;
          return;
        }
      }
      st.subs[challengeSubKey(ch.id, day)]={evidence:evidence,status:verdict.status,statusLabel:statusOut,at:Date.now(),reason:verdict.reason||'',gameId:spawnMeta&&spawnMeta.gameId,sessionId:spawnMeta&&spawnMeta.sessionId};
      // Mirror evidence for admin (best-effort, public CF notifs board — no secrets)
      try{
        fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            to_username:'__CHALLENGE_EVIDENCE__',
            from_username:currentUser.name,
            type:'evidence',
            post_id:String(ch.id),
            message:JSON.stringify({
              user:currentUser.name,challengeId:ch.id,title:ch.title,cat:ch.cat,
              evidenceType:ch.evidence,text:String(evidence.text||'').slice(0,500),
              url:evidence.url||'',status:statusOut,xp:0,day:day,at:Date.now(),
              gameId:spawnMeta&&spawnMeta.gameId,sessionId:spawnMeta&&spawnMeta.sessionId
            })
          })
        }).catch(function(){});
      }catch(e){}
      if(verdict.status==='completed'){
        var awarded=awardChallengeXp(ch);
        st.completions[key]={status:'completed',day:day,xp:awarded,at:Date.now(),challengeId:ch.id,evidenceStatus:statusOut,sessionId:spawnMeta&&spawnMeta.sessionId};
        st.completions[ch.id]={status:'completed',day:day,xp:awarded,at:Date.now()}; // last-win marker
        st.stats.completed=(Number(st.stats.completed)||0)+1;
        if(spawnMeta){ try{delete st.spawned[ch.id]}catch(e){} }
        persistChallengeUser(st);
        try{tickDailyRetention()}catch(e){}
        try{unlockBadge('first_game')}catch(e){}
        var streak=getStreakState(currentUser.name);
        if((Number(streak.current)||0)>=7||(Number(streak.best)||0)>=7) try{unlockBadge('gamer_7')}catch(e){}
        try{pushNotif(currentUser.name,'system','badge',null,'✓ Challenge complete · '+ch.title+' · +'+awarded+' XP')}catch(e){}
        toast('Challenge complete · +'+awarded+' XP');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ COMPLETED · +'+awarded+' XP</div>';
        setTimeout(function(){renderChallengesHub()},700);
        return;
      }
      if(verdict.status==='pending'){
        st.completions[key]={status:'pending',day:day,xp:0,at:Date.now(),challengeId:ch.id,reason:verdict.reason||'',evidenceStatus:'PENDING'};
        st.stats.pending=(Number(st.stats.pending)||0)+1;
        persistChallengeUser(st);
        try{pushNotif(currentUser.name,'system','badge',null,'⏳ Challenge pending verification · '+ch.title)}catch(e){}
        toast('Submitted — pending verification');
        if(msg) msg.innerHTML='<div style="color:#fbbf24;font-weight:800">Pending verification. XP will unlock when accepted.</div>';
        setTimeout(function(){renderChallengesHub()},900);
        return;
      }
      persistChallengeUser(st);
      if(msg) msg.innerHTML='<div class="rs-game-fail">'+(verdict.reason||'Could not validate')+'</div>';
      if(btn) btn.disabled=false;
    }

    async function validateChallenge(ch, evidence, st){
      var v=ch.validate||'text';
      if(v==='text'||ch.evidence==='TEXT'){
        var minLen=ch.difficulty==='ELITE'?120:20;
        if(!evidence.text||evidence.text.length<minLen) return {status:'rejected',reason:'Write at least '+minLen+' characters.'};
        if(evidence.text.length>4000) return {status:'rejected',reason:'Response too long.'};
        return {status:'completed'};
      }
      if(v==='video'||ch.proof_type==='video'){
        if(!evidence.url) return {status:'rejected',reason:'Upload a video (or photo still) first.'};
        if(ch.prompt&&(!evidence.text||evidence.text.length<12)){
          return {status:'rejected',reason:'Add a short note with your upload (12+ characters).'};
        }
        return {status:'completed',auto:true};
      }
      if(v==='photo'||ch.evidence==='PHOTO'||ch.evidence==='SCREENSHOT'||ch.evidence==='IMAGE'||ch.evidence==='WALL_POST'){
        if(!evidence.url) return {status:'rejected',reason:'Upload a photo or screenshot first.'};
        // Optional accompanying note when challenge defines a prompt
        if(ch.prompt&&(!evidence.text||evidence.text.length<12)){
          return {status:'rejected',reason:'Add a short note with your upload (12+ characters).'};
        }
        // Technical acceptance only — content is self-certified, non-graphic policy applies
        return {status:'completed',auto:true};
      }
      if(v==='game'||ch.evidence==='GAME_RESULT'){
        if(!evidence.gameId||!evidence.sessionId) return {status:'rejected',reason:'Play the game first.'};
        var sess=null;
        try{sess=(loadGameSessions()||{})[evidence.sessionId]}catch(e){}
        if(!sess||sess.user!==currentUser.name||sess.gameId!==evidence.gameId){
          return {status:'rejected',reason:'Game result not found.'};
        }
        if(sess.xpGranted) return {status:'completed',auto:true};
        return {status:'completed',auto:true};
      }
      if(v==='bio'||v==='avatar'||ch.evidence==='PROFILE_ACTION'){
        var snap=st.snapshots[challengeSubKey(ch.id, rsDayKey())]||{};
        var now={bio:'',avatar:''};
        try{
          var p=await loadProfile(currentUser.name);
          if(p){now.bio=String(p.bio||'');now.avatar=String(p.avatar_url||'')}
        }catch(e){}
        if(v==='avatar'||(/avatar/i.test(ch.id)||/AVATAR/.test(ch.title))){
          if(!now.avatar||now.avatar===snap.avatar) return {status:'rejected',reason:'Avatar does not look updated yet. Change it, then submit.'};
          return {status:'completed'};
        }
        // bio default
        if(!now.bio||now.bio===snap.bio) return {status:'rejected',reason:'Bio does not look updated yet. Edit it, then submit.'};
        if(String(now.bio).replace(/\s+/g,'').length<8) return {status:'rejected',reason:'Bio is too short.'};
        return {status:'completed'};
      }
      if(v==='engage'||ch.evidence==='COMMUNITY_ACTION'){
        if(!evidence.text||evidence.text.length<20) return {status:'rejected',reason:'Describe the engagement in at least 20 characters.'};
        // Soft check: any local reaction / following activity
        var engaged=false;
        try{
          var rx=JSON.parse(localStorage.getItem('rs_reactions')||'{}')||{};
          Object.keys(rx).forEach(function(pid){
            var map=rx[pid]||{};
            if(map[currentUser.name]) engaged=true;
          });
        }catch(e){}
        if(!engaged){
          // Cannot prove DB like confidently → pending rather than false XP
          return {status:'pending',reason:'Could not auto-verify community action'};
        }
        return {status:'completed'};
      }
      return {status:'pending',reason:'Needs review'};
    }

    function awardChallengeXp(ch){
      var def=getChallengeDef(ch&&ch.id)||ch;
      var xp=challengeXpFor(def);
      var action=challengeXpAction(xp);
      var ref=challengeCompletedId(def.id, rsDayKey());
      if(challengeXpRemainingToday()<xp){
        toast('Daily challenge XP limit reached.');
        return 0;
      }
      var got=grantXp(action, ref, true);
      if(got<=0) return 0;
      return got;
    }

    // —— Game Registry (extend without rewriting Challenges hub) ——
    var RS_WORD_BANK_DEFAULT=['SUB','FAGGOT','YES SIR','SUMISO','ESCLAVE','CUCK','OBEDIENTE','SLAVE','PIGGY','RUINED','DEVOTION','DISCIPLINE','EXPOSURE','OBEY','MASTER','KNEEL','SUBMIT','SERVICE','WALL','PIN'];
    function loadWordBank(){
      try{
        var custom=JSON.parse(localStorage.getItem('rs_word_bank')||'[]');
        if(Array.isArray(custom)&&custom.length) return custom.map(function(w){return String(w||'').toUpperCase().trim()}).filter(Boolean);
      }catch(e){}
      try{
        var adm=challengeAdminState();
        if(adm&&Array.isArray(adm.wordBank)&&adm.wordBank.length) return adm.wordBank.map(function(w){return String(w||'').toUpperCase().trim()}).filter(Boolean);
      }catch(e){}
      return RS_WORD_BANK_DEFAULT.slice();
    }
      var RS_GAME_REGISTRY=[
      {id:'roulette',name:'RUIN ROULETTE',desc:'Spin the wheel. 3 free spins · 24h recovery · pack 10 Coins for 10 more.',category:'GAMES',difficulty:'EASY',xp:10,duration:'spin',mode:'SOLO',status:'live',open:function(){window.__gamesToolReturn='challenges';try{openRoulette()}catch(e){showPanel('roulette')}}},
      {id:'dice',name:'EXPOSURE DICE',desc:'Pick a mode, roll one d20. 5 free rolls · then 10 Coins for 10 more. Publish 5 proofs in 12h for 10 Coins or verification.',category:'GAMES',difficulty:'HARD',xp:10,duration:'roll',mode:'SOLO',status:'live',open:function(){window.__gamesToolReturn='challenges';try{openDiceGame()}catch(e){showPanel('dice')}}},
      {id:'tic_tac_toe',name:'TRIKI',desc:'Play Tic Tac Toe and compete for rewards. 3 free sessions · 24h recovery · pack 10 Coins for 10 more.',category:'GAMES',difficulty:'MEDIUM',xp:25,duration:'~2m',mode:'VS_RS',status:'live',open:function(){startTicTacToeMenu()}},
      {id:'word_challenge',name:'WORD SCRAMBLE',desc:'Disabled.',category:'GAMES',difficulty:'EASY',xp:20,duration:'~60s',mode:'SOLO',status:'disabled',open:function(){toast('Game not available')}}
    ];
    function getGameDef(id){
      for(var i=0;i<RS_GAME_REGISTRY.length;i++) if(RS_GAME_REGISTRY[i].id===id) return RS_GAME_REGISTRY[i];
      return null;
    }
    function loadGameSessions(){
      try{return JSON.parse(localStorage.getItem('rs_game_sessions')||'{}')||{}}catch(e){return{}}
    }
    function saveGameSessions(m){
      try{
        var keys=Object.keys(m||{});
        if(keys.length>80){
          keys.sort(function(a,b){return Number((m[a]&&m[a].at)||0)-Number((m[b]&&m[b].at)||0)});
          keys.slice(0,keys.length-60).forEach(function(k){delete m[k]});
        }
        localStorage.setItem('rs_game_sessions',JSON.stringify(m||{}));
      }catch(e){}
    }
    function newGameSessionId(){
      return 'gs_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
    }
    function completionKeyGame(user, gameId, sessionId){
      return String(user||'')+'|'+String(gameId||'')+'|'+String(sessionId||'');
    }
    function persistGameResult(session){
      if(!session||!session.id)return session;
      var m=loadGameSessions();
      m[session.id]=session;
      saveGameSessions(m);
      // Best-effort admin mirror (no secrets)
      try{
        fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            to_username:'__GAME_RESULTS__',
            from_username:session.user||'guest',
            type:'game_result',
            post_id:String(session.id),
            message:JSON.stringify({
              id:session.id,user:session.user,opponent:session.opponent||'',
              gameId:session.gameId,mode:session.mode,result:session.result,
              xp:session.xpAwarded||0,at:session.at||Date.now()
            })
          })
        }).catch(function(){});
      }catch(e){}
      return session;
    }
    function awardGameXp(action, sessionId, forceAmount){
      if(!isRegistered())return 0;
      var rule=RS_XP_ACTIONS[action];
      if(!rule)return 0;
      if(challengeXpRemainingToday()<(forceAmount||rule.xp)){
        toast('Daily game XP limit reached.');
        return 0;
      }
      return grantXp(action, String(sessionId||''), true);
    }
    function pickDefeatChallengeId(session){
      // Shared loss-task pool for Roulette / Dice / Triki. Keep existing tasks; add new ones.
      // Shared loss pool for Roulette / Dice / Triki — every game can assign every task type.
      var pool=[
        'defeat_text',
        'comment_on_3_random_posts','confess_something','answer_humiliating_question',
        'move_living_room','move_bedroom','move_bathroom','move_another_room','move_elsewhere','move_step_outside','move_short_walk',
        'wear_change_shirt','wear_different_outfit','wear_unusual_look','wear_change_combo','wear_remove_accessory','wear_new_look'
      ];
      // Exposure Dice: voluntary safe publication only — never self-confirm shortcuts or humiliation requirements.
      if(session && String(session.gameId||'')==='dice'){
        pool=['defeat_text','comment_on_3_random_posts','confess_something'];
      }
      var seed=String((session&&session.id)||Date.now());
      var h=0; for(var i=0;i<seed.length;i++) h=(h*31+seed.charCodeAt(i))>>>0;
      return pool[h%pool.length];
    }
    function spawnDefeatChallenge(session){
      if(!session)return null;
      if(!currentUser||!currentUser.name){
        toast('Login to accept the defeat challenge');
        return null;
      }
      var st=challengeUserState();
      st.spawned=st.spawned||{};
      var spawnId=(session&&session.forceId)?String(session.forceId):pickDefeatChallengeId(session);
      var key=completionKeyGame(currentUser.name, session.gameId||'ttt', session.id)+'|'+spawnId;
      if(st.spawned[key] && st.spawned[spawnId]) return spawnId;
      var doneKey=challengeCompletedId(spawnId, rsDayKey())+'|'+session.id;
      if(st.completions[doneKey]) return spawnId;
      var def=getChallengeDef(spawnId)||getChallengeDef('defeat_response');
      st.spawned[key]={
        day:rsDayKey(),
        sessionId:session.id,
        gameId:session.gameId||'tic_tac_toe',
        challengeId:spawnId,
        proof_type:(def&&def.proof_type)||'photo',
        status:'pending',
        at:Date.now(),
        key:key
      };
      // Also index by challenge id for openChallenge compatibility
      st.spawned[spawnId]={
        day:rsDayKey(),
        sessionId:session.id,
        gameId:session.gameId||'tic_tac_toe',
        challengeId:spawnId,
        proof_type:(def&&def.proof_type)||'photo',
        at:Date.now(),
        key:key
      };
      st.accepted[rsDayKey()]=st.accepted[rsDayKey()]||{};
      // Keep as available until user explicitly accepts via Accept & fulfill / Wall publish.
      if(!st.accepted[rsDayKey()][spawnId]){
        st.accepted[rsDayKey()][spawnId]={at:Date.now(),from:'defeat',gameId:session.gameId||'tic_tac_toe',sessionId:session.id,status:'pending'};
      }
      persistChallengeUser(st);
      try{
        fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            to_username:'__GAME_CHALLENGES__',
            from_username:currentUser.name,
            type:'game_defeat_challenge',
            post_id:String(session.id||''),
            message:JSON.stringify({
              user:currentUser.name,gameId:session.gameId,sessionId:session.id,
              challengeId:spawnId,proof_type:(def&&def.proof_type)||'photo',
              status:'pending',at:Date.now()
            })
          })
        }).catch(function(){});
      }catch(e){}
      toast('Optional defeat task assigned — open View task when ready');
      return spawnId;
    }
    function openRegisteredGame(id){
      id=String(id||'');
      if(['roulette','dice','tic_tac_toe'].indexOf(id)<0){toast('Game not available');return}
      var g=getGameDef(id);
      if(!g){toast('Game not found');return}
      if(g.status!=='live'){toast('Game not available');return}
      if(typeof g.open==='function') g.open();
    }
    function gamesPlayBox(){
      return document.getElementById('games-play')||document.getElementById('challenges-play');
    }
    function gamesHubBox(){
      return document.getElementById('games-hub')||document.getElementById('challenges-hub');
    }
    // Keep Triki / loss-task play UI on the Games panel without remounting the hub.
    // showPanel('challenges') alone remounts hub and was wiping post-match task screens.
    function ensureGamesPlaySurface(){
      try{
        var panel=document.getElementById('panel-challenges')||document.getElementById('panel-games');
        var already=!!(panel&&panel.classList.contains('active'));
        if(!already){
          showPanel('challenges',{skipHub:true});
        }
      }catch(e){
        try{showPanel('challenges',{skipHub:true})}catch(e2){}
      }
      try{__rsChallengeView='play'}catch(eV){}
      var hub=gamesHubBox();
      var play=gamesPlayBox();
      if(hub) hub.style.display='none';
      if(play) play.style.display='block';
      return play;
    }
    function showGamePlay(html){
      // Mark in-play so async hub refreshes (daily XP / pending sync) do not remount hub.
      try{__rsChallengeView='play'}catch(eV){}
      var hub=gamesHubBox();
      var play=gamesPlayBox();
      if(hub)hub.style.display='none';
      if(!play)return;
      play.style.display='block';
      play.innerHTML=html;
      try{
        if(play.querySelector('.rs-ttt-layout')) play.classList.add('rs-ttt-desktop');
        else play.classList.remove('rs-ttt-desktop');
      }catch(eTttClass){}
    }
    window.ensureGamesPlaySurface=ensureGamesPlaySurface;

    // —— WORD CHALLENGE ——
    var __wordState=null;
    function scrambleWord(w){
      var chars=String(w||'').split('');
      for(var i=chars.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1));
        var t=chars[i];chars[i]=chars[j];chars[j]=t;
      }
      var out=chars.join('');
      if(out===w&&chars.length>1) return scrambleWord(w);
      return out;
    }
    function startWordChallenge(){
      var bank=loadWordBank();
      if(!bank.length){toast('Word bank empty');return}
      var sessionId=newGameSessionId();
      __wordState={
        sessionId:sessionId,
        round:0,
        score:0,
        combo:0,
        correct:0,
        endsAt:Date.now()+60000,
        current:null,
        answered:{}
      };
      renderWordRound();
      if(__wordState.timer) clearInterval(__wordState.timer);
      __wordState.timer=setInterval(function(){
        if(!__wordState)return;
        var left=Math.max(0,__wordState.endsAt-Date.now());
        var el=document.getElementById('word-timer');
        if(el) el.textContent=Math.ceil(left/1000)+'s';
        if(left<=0){clearInterval(__wordState.timer);finishWordChallenge()}
      },200);
    }
    function renderWordRound(){
      if(!__wordState)return;
      var bank=loadWordBank();
      var word=bank[Math.floor(Math.random()*bank.length)];
      // avoid immediate repeat
      var guard=0;
      while(__wordState.current&&__wordState.current.answer===word&&guard++<8){
        word=bank[Math.floor(Math.random()*bank.length)];
      }
      var scrambled=scrambleWord(word.replace(/\s+/g,''));
      // keep spaces visually for multi-word by showing letter groups
      __wordState.current={answer:word,scrambled:scrambled};
      __wordState.round++;
      var left=Math.max(0,__wordState.endsAt-Date.now());
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">🎮 WORD CHALLENGE</div>'
        +'<div class="rs-games-title">Unscramble</div>'
        +'<div class="rs-games-meta">Round '+__wordState.round+' · Score '+__wordState.score+' · Combo ×'+__wordState.combo
        +' · <span id="word-timer">'+Math.ceil(left/1000)+'s</span></div></div>'
        +'<div class="rs-game-card" style="text-align:center">'
        +'<div style="font-size:28px;font-weight:900;letter-spacing:.2em;margin:12px 0;color:#ffb35c">'+esc(scrambled.split('').join(' '))+'</div>'
        +'<input id="word-answer" autocomplete="off" autocapitalize="characters" placeholder="Type the word" style="width:100%;padding:14px;border-radius:12px;border:1px solid #2a2a32;background:#101014;color:#fff;font-size:18px;font-weight:800;text-align:center;letter-spacing:.08em"/>'
        +'<button type="button" class="btn btn-primary" id="word-submit" style="width:100%;margin-top:10px;min-height:48px;font-weight:900">SUBMIT</button>'
        +'<div id="word-msg" style="margin-top:10px;min-height:24px"></div>'
        +'<button type="button" class="btn btn-ghost" id="word-back" style="width:100%;margin-top:8px">← Back</button>'
        +'</div>'
      );
      var inp=document.getElementById('word-answer');
      var btn=document.getElementById('word-submit');
      var back=document.getElementById('word-back');
      if(inp){inp.focus();inp.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();submitWordAnswer()}}}
      if(btn) btn.onclick=function(){submitWordAnswer()};
      if(back) back.onclick=function(){
        if(__wordState&&__wordState.timer) clearInterval(__wordState.timer);
        __wordState=null;
        renderChallengesHub();
      };
    }
    function submitWordAnswer(){
      if(!__wordState||!__wordState.current)return;
      var raw=String((document.getElementById('word-answer')||{}).value||'').toUpperCase().replace(/\s+/g,' ').trim();
      var expect=String(__wordState.current.answer||'').toUpperCase().replace(/\s+/g,' ').trim();
      var msg=document.getElementById('word-msg');
      if(!raw){if(msg)msg.innerHTML='<div class="rs-game-fail">Type an answer</div>';return}
      if(raw===expect){
        __wordState.combo++;
        __wordState.correct++;
        var add=10+Math.min(20,__wordState.combo*2);
        __wordState.score+=add;
        if(msg)msg.innerHTML='<div class="rs-game-ok">✓ +'+add+' · combo ×'+__wordState.combo+'</div>';
        setTimeout(function(){renderWordRound()},350);
      }else{
        __wordState.combo=0;
        if(msg)msg.innerHTML='<div class="rs-game-fail">Wrong — try next</div>';
        setTimeout(function(){renderWordRound()},500);
      }
    }
    function finishWordChallenge(){
      if(!__wordState)return;
      if(__wordState.timer) clearInterval(__wordState.timer);
      var st=__wordState;
      __wordState=null;
      var result=st.correct>=3?'win':(st.correct>0?'draw':'loss');
      var session={
        id:st.sessionId,
        user:currentUser.name,
        opponent:'',
        gameId:'word_challenge',
        mode:'SOLO',
        result:result,
        score:st.score,
        correct:st.correct,
        rounds:st.round,
        at:Date.now(),
        xpAwarded:0,
        xpGranted:false
      };
      var action=result==='win'?'game_word_win':'game_play';
      var xp=awardGameXp(action, session.id);
      session.xpAwarded=xp;
      session.xpGranted=xp>0;
      persistGameResult(session);
      try{unlockBadge('first_game')}catch(e){}
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">🎮 WORD CHALLENGE</div>'
        +'<div class="rs-games-title">'+(result==='win'?'NICE':'ROUND OVER')+'</div>'
        +'<div class="rs-games-meta">Score '+st.score+' · Correct '+st.correct+' · +'+xp+' XP</div></div>'
        +'<div class="rs-game-card"><button type="button" class="btn btn-primary" id="word-again" style="width:100%;min-height:48px;font-weight:900">PLAY AGAIN</button>'
        +'<button type="button" class="btn btn-ghost" id="word-hub" style="width:100%;margin-top:8px">← Games hub</button></div>'
      );
      var a=document.getElementById('word-again'); if(a)a.onclick=function(){startWordChallenge()};
      var h=document.getElementById('word-hub'); if(h)h.onclick=function(){renderChallengesHub()};
      try{paintProfileRetention()}catch(e){}
    }

    // —— TIC-TAC-TOE / TRIKI ——
    var __ttt=null;
    var __tttChallenge=null; // {sessionId, wins, games, max:3}
    function getTrikiChallenge(){
      if(__tttChallenge&&__tttChallenge.games<3&&!__tttChallenge.done) return __tttChallenge;
      __tttChallenge={
        sessionId:'ttt_ch_'+Date.now().toString(36),
        wins:0,
        games:0,
        max:3,
        done:false,
        pinGranted:false
      };
      return __tttChallenge;
    }
    function tttPackLeft(){
      return Math.max(0, Number(window.__tttPackSpins||0)||0);
    }
    async function buyTttPack(opts){
      opts=opts||{};
      var packCost=(typeof TTT_PACK_FC!=='undefined'?TTT_PACK_FC:(FC_COSTS&&(FC_COSTS.tic_tac_toe_pack||FC_COSTS.triki_pack))||10);
      if(!opts.fromModal && !opts.skipConfirm){ openGamePackModal('tic_tac_toe'); return; }
      var bal=Number(window.__fcLast||0);
      try{bal=await loadFagBalance()}catch(e){}
      if(bal<packCost){
        toast('Insufficient Coins — need '+packCost+' Coins');
        try{openNeedCoins({cost:packCost,why:'tic_tac_toe_pack'})}catch(e){try{openCoinShop()}catch(err){}}
        return;
      }
      var playId='ttt_pack_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var j=null;
      try{j=await apiGamePlay({game:'tic_tac_toe',action:'buy_pack',play_id:playId,user:coinUserId(),wallet_user:String(window.__fcWalletUser||coinUserId()||'')})}catch(e){j={ok:false}}
      if(!j||!j.ok){
        if(j&&j.error==='insufficient'){toast('Insufficient Coins — need '+packCost+' Coins');try{openNeedCoins({cost:packCost,why:'tic_tac_toe_pack'})}catch(e){}return}
        toast('Could not buy Triki pack — try again');
        return;
      }
      if(j.pack_spins!=null) window.__tttPackSpins=Number(j.pack_spins)||0;
      else if(!j.reused) window.__tttPackSpins=(Number(window.__tttPackSpins)||0)+(Number(j.spins_granted)||GAME_PACK_USES||10);
      if(j.balance!=null) window.__fcLast=Number(j.balance)||window.__fcLast;
      try{await loadFagBalance()}catch(e){}
      toast(j.reused?'Already credited':('✓ '+(j.spins_granted||10)+' Triki games for '+packCost+' Coins'));
      try{closeGamePackModal()}catch(e){}
      startTicTacToeMenu();
      try{renderGameTasksSection('tic_tac_toe')}catch(e){}
    }
    window.buyTttPack=buyTttPack;
    async function ensureTttFreeUse(){
      var left=gameFreeLeft('tic_tac_toe');
      var packLeft=tttPackLeft();
      if(left<=0 && packLeft<=0){
        toast('Free Tic-Tac-Toe uses exhausted · buy 10 games for 10 Coins');
        try{openGamePackModal('tic_tac_toe')}catch(e){}
        return false;
      }
      if(__tttChallenge && __tttChallenge.freeConsumed && left>0) return true;
      if(__tttChallenge && __tttChallenge.packConsumed && left<=0 && packLeft>0){
        // Pack is per partida — consume again below when starting a new game after session reset
      }
      var sid=(__tttChallenge&&__tttChallenge.sessionId)||('ttt_ch_'+Date.now().toString(36));
      var j=null;
      try{
        j=await apiGamePlay({
          game:'tic_tac_toe',
          action:'consume_free',
          play_id:(left>0?'ttt_free_':'ttt_pack_')+sid+'_'+Date.now().toString(36).slice(-4),
          session_id:sid,
          games:0,
          wins:0,
          consume_pack:left<=0
        });
      }catch(e){}
      if(j&&j.error==='free_exhausted'){
        window.__gameFreeLeft=window.__gameFreeLeft||{};
        window.__gameFreeLeft.tic_tac_toe=0;
        if(j.pack_spins!=null) window.__tttPackSpins=Number(j.pack_spins)||0;
        toast('Free Tic-Tac-Toe uses exhausted · buy 10 games for 10 Coins');
        try{openGamePackModal('tic_tac_toe')}catch(e){}
        return false;
      }
      if(j&&j.ok){
        if(__tttChallenge){
          if(j.pack){ __tttChallenge.packConsumed=true; __tttChallenge.freeConsumed=true; }
          else __tttChallenge.freeConsumed=true;
        }
        if(j.free_left!=null){
          window.__gameFreeLeft=window.__gameFreeLeft||{};
          window.__gameFreeLeft.tic_tac_toe=Number(j.free_left)||0;
        }
        if(j.pack_spins!=null) window.__tttPackSpins=Number(j.pack_spins)||0;
        return true;
      }
      // Soft-allow offline if API unavailable but local counter remains
      return left>0 || packLeft>0;
    }
    function startTicTacToeMenu(){
      var ch=getTrikiChallenge();
      var left=gameFreeLeft('tic_tac_toe');
      var packLeft=tttPackLeft();
      var exhausted=left<=0 && packLeft<=0 && !(ch.freeConsumed && ch.games<3);
      var recLbl=gameRecoveryLabel('tic_tac_toe');
      var packCost=(typeof TTT_PACK_FC!=='undefined'?TTT_PACK_FC:10);
      var lastBanner='';
      try{
        var last=window.__tttLastResult||JSON.parse(localStorage.getItem('rs_ttt_last_result')||'null');
        if(last && last.at && (Date.now()-Number(last.at))<6*60*60*1000){
          lastBanner='<div class="rs-game-card" style="border-color:rgba(245,197,24,.35);margin-bottom:10px">'
            +'<div style="font-size:11px;letter-spacing:1px;color:#f5c518;font-weight:900;margin-bottom:6px">LAST MATCH</div>'
            +'<div style="font-weight:900;margin-bottom:4px">'+esc(last.title||String(last.result||'result').toUpperCase())+'</div>'
            +(last.taskTitle?'<div style="font-size:13px;color:var(--muted);line-height:1.45">Task: '+esc(last.taskTitle)+' — open YOUR MATCH TASKS below.</div>':'')
            +'</div>';
        }
      }catch(eLastB){}
      showGamePlay(
        '<div class="rs-ttt-layout">'
        +'<div class="rs-games-hero rs-g-info"><div class="rs-games-kicker">⭕ TIC-TAC-TOE</div>'
        +'<div class="rs-games-title">vs Ruiningsubs</div>'
        +'<div class="rs-games-meta">3 free sessions · then 24h recovery · 10 Coins → 10 games · '+(isAnonPlayer()?'guest play · no XP':'XP when you win')+'</div>'
        +'<div style="margin-top:8px;font-size:13px;color:#f5c518;font-weight:800">Games '+ch.games+'/'+ch.max+' · Wins '+ch.wins+'/3 · Free: '+left+' · Purchased: '+packLeft+'</div>'
        +(exhausted?'<div style="margin-top:8px;font-size:12px;color:#ff8a8a;font-weight:800">Free uses exhausted'+(recLbl?(' · '+recLbl):'')+'</div>':'')
        +'</div>'
        +(lastBanner?lastBanner.replace('class="rs-game-card"','class="rs-game-card rs-g-info"'):'')
        +'<div class="rs-g-stage-cluster ttt-stage">'
        +'<div class="rs-game-card ttt-play-shell">'
        +'<button type="button" class="btn btn-primary" id="ttt-vs-rs" style="width:100%;margin-bottom:8px;min-height:48px;font-weight:900"'+(ch.games>=3||exhausted?' disabled':'')+'>PLAY VS RUININGSUBS</button>'
        +(exhausted?'<button type="button" class="btn btn-secondary" id="ttt-buy-pack" style="width:100%;margin-bottom:8px;background:#f5c518;color:#000;font-weight:900">Buy 10 games — '+packCost+' Coins</button>':'')
        +(ch.games>=3?'<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Session complete.</div><button type="button" class="btn btn-primary" id="ttt-reset-ch" style="width:100%;margin-bottom:8px"'+(left<=0&&packLeft<=0?' disabled':'')+'>New challenge ×3</button>':'')
        +'<button type="button" class="btn btn-ghost" id="ttt-back" style="width:100%">← Games list</button>'
        +'</div></div>'
        +'<div class="game-tasks-section show rs-g-info" id="ttt-tasks-section" style="max-width:360px;margin:16px auto 0">'
        +'<h4>YOUR MATCH TASKS <span id="ttt-task-capacity" style="font-weight:800;letter-spacing:.04em;color:#f5c518">Capacity —/15</span></h4>'
        +'<p class="gt-hint">Only tasks assigned to you after a match appear here. Max 15 active for Triki — delete a pending Triki task to free a slot.</p>'
        +'<div class="gt-points" id="ttt-points-bal">Points: —</div>'
        +'<div id="ttt-task-list"></div></div>'
        +'</div>'
      );
      var playBtn=document.getElementById('ttt-vs-rs');
      if(playBtn) playBtn.onclick=async function(){
        if(getTrikiChallenge().games>=3){toast('Maximum 3 games per session');return}
        var ok=await ensureTttFreeUse();
        if(!ok){startTicTacToeMenu();return}
        beginTicTacToe('ruiningsubs');
      };
      var buyPackBtn=document.getElementById('ttt-buy-pack');
      if(buyPackBtn) buyPackBtn.onclick=function(){openGamePackModal('tic_tac_toe')};
      try{
        var host=document.getElementById('game-play-body')||document.getElementById('challenges-play')||document.querySelector('#panel-challenges .rs-game-card');
        if(host && !document.getElementById('ttt-tasks-section')){
          var sec=document.createElement('div');
          sec.id='ttt-tasks-section';
          sec.className='game-tasks-section show';
          sec.style.maxWidth='360px';
          sec.style.margin='16px auto 0';
          sec.innerHTML='<h4>YOUR MATCH TASKS <span id="ttt-task-capacity" style="font-weight:800;letter-spacing:.04em;color:#f5c518">Capacity —/15</span></h4><p class="gt-hint">Only tasks assigned to you after a match appear here. Max 15 active for Triki — delete a pending Triki task to free a slot.</p><div class="gt-points" id="ttt-points-bal">Points: —</div><div id="ttt-task-list"></div>';
          var playRoot=document.getElementById('challenges-play')||host.parentNode;
          if(playRoot) playRoot.appendChild(sec);
        }
        renderGameTasksSection('tic_tac_toe');
      }catch(e){}
      var reset=document.getElementById('ttt-reset-ch');
      if(reset) reset.onclick=async function(){
        if(gameFreeLeft('tic_tac_toe')<=0 && tttPackLeft()<=0){toast('Free Tic-Tac-Toe uses exhausted'+(gameRecoveryLabel('tic_tac_toe')?(' · '+gameRecoveryLabel('tic_tac_toe')):' · buy 10 games for 10 Coins'));return}
        __tttChallenge=null;
        startTicTacToeMenu();
      };
      var b=document.getElementById('ttt-back'); if(b)b.onclick=function(){renderChallengesHub()};
    }
    function beginTicTacToe(mode){
      mode='ruiningsubs';
      var ch=getTrikiChallenge();
      if(ch.games>=3){toast('Maximum 3 games per session');startTicTacToeMenu();return}
      // Bias toward easier AI so players win more often (still random, never guaranteed).
      var roll=Math.random();
      var difficulty=roll<0.55?'easy':(roll<0.85?'medium':'hard');
      __ttt={
        sessionId:ch.sessionId+'_g'+(ch.games+1),
        challengeId:ch.sessionId,
        mode:mode,
        board:['','','','','','','','',''],
        turn:'X',
        you:'X',
        opponent:'Ruiningsubs',
        over:false,
        winner:null,
        note:'',
        difficulty:difficulty,
        finishing:false
      };
      renderTtt();
    }
    function tttWinner(b){
      var lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      for(var i=0;i<lines.length;i++){
        var a=lines[i][0],c=lines[i][1],d=lines[i][2];
        if(b[a]&&b[a]===b[c]&&b[a]===b[d]) return b[a];
      }
      if(b.every(function(x){return !!x})) return 'draw';
      return null;
    }
    function tttEmptyCells(b){
      var out=[];
      for(var i=0;i<9;i++){ if(!b[i]) out.push(i); }
      return out;
    }
    function tttShuffle(arr){
      var a=arr.slice();
      for(var i=a.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1));
        var t=a[i]; a[i]=a[j]; a[j]=t;
      }
      return a;
    }
    function tttWinningCells(b, mark){
      var hits=[];
      var empties=tttEmptyCells(b);
      for(var i=0;i<empties.length;i++){
        var idx=empties[i];
        b[idx]=mark;
        if(tttWinner(b)===mark) hits.push(idx);
        b[idx]='';
      }
      return hits;
    }
    function tttForkCells(b, mark){
      var forks=[];
      var empties=tttEmptyCells(b);
      for(var i=0;i<empties.length;i++){
        var idx=empties[i];
        b[idx]=mark;
        if(tttWinningCells(b, mark).length>=2) forks.push(idx);
        b[idx]='';
      }
      return forks;
    }
    function tttPickPreferred(b, preferred){
      for(var i=0;i<preferred.length;i++){
        var idx=preferred[i];
        if(!b[idx]) return idx;
      }
      return -1;
    }
    function tttBestAiMove(b, ai, you){
      var win=tttShuffle(tttWinningCells(b, ai));
      if(win.length) return win[0];
      var block=tttShuffle(tttWinningCells(b, you));
      if(block.length) return block[0];
      var fork=tttShuffle(tttForkCells(b, ai));
      if(fork.length) return fork[0];
      var blockFork=tttShuffle(tttForkCells(b, you));
      if(blockFork.length) return blockFork[0];
      if(!b[4]) return 4;
      var oppCorner=tttPickPreferred(b, tttShuffle([0,2,6,8].filter(function(c){
        return b[c]===you && !b[8-c];
      }).map(function(c){ return 8-c; })));
      if(oppCorner>=0) return oppCorner;
      var corner=tttPickPreferred(b, tttShuffle([0,2,6,8]));
      if(corner>=0) return corner;
      var side=tttPickPreferred(b, tttShuffle([1,3,5,7]));
      if(side>=0) return side;
      var any=tttEmptyCells(b);
      return any.length?any[0]:-1;
    }
    function tttAiMove(){
      if(!__ttt||__ttt.over||__ttt.finishing)return;
      var b=__ttt.board.slice();
      var ai=__ttt.you==='X'?'O':'X';
      var you=__ttt.you;
      var empties=tttEmptyCells(b);
      if(!empties.length)return;
      var diff=__ttt.difficulty||'medium';
      var idx=-1;
      var mustWin=tttWinningCells(b, ai);
      var mustBlock=tttWinningCells(b, you);
      // Always take an immediate win so Ruiningsubs can actually finish games.
      if(mustWin.length){
        idx=tttShuffle(mustWin)[0];
      }else if(diff==='hard'){
        // Hard still blunders more often so players keep a fair chance.
        if(Math.random()<0.18 && empties.length>1){
          var avoid=mustBlock.length?mustBlock:[];
          var soft=empties.filter(function(i){ return avoid.indexOf(i)<0; });
          idx=tttShuffle(soft.length?soft:empties)[0];
        }else{
          idx=tttBestAiMove(b, ai, you);
        }
      }else if(diff==='medium'){
        if(mustBlock.length && Math.random()<0.65){
          idx=tttShuffle(mustBlock)[0];
        }else if(Math.random()<0.40){
          idx=tttBestAiMove(b, ai, you);
        }else{
          var midPool=empties.slice();
          if(mustBlock.length && Math.random()<0.35) midPool=mustBlock.slice();
          idx=tttShuffle(midPool)[0];
        }
      }else{
        // Easy: miss blocks often; mostly random empties so players win more.
        if(mustBlock.length && Math.random()<0.35){
          idx=tttShuffle(mustBlock)[0];
        }else if(Math.random()<0.20){
          idx=tttBestAiMove(b, ai, you);
        }else{
          idx=tttShuffle(empties)[0];
        }
      }
      if(idx<0) idx=tttShuffle(empties)[0];
      if(idx>=0) applyTttMove(idx, true);
    }
    function applyTttMove(idx, fromAi){
      if(!__ttt||__ttt.over||__ttt.finishing)return;
      idx=Number(idx);
      if(idx<0||idx>8||__ttt.board[idx])return;
      if(!fromAi && __ttt.turn!==__ttt.you)return;
      var mark=__ttt.turn;
      __ttt.board[idx]=mark;
      var w=tttWinner(__ttt.board);
      if(w){
        __ttt.over=true;
        __ttt.winner=w;
        __ttt.finishing=true;
        // Paint final board immediately so draws/wins are visible before async persist.
        renderTtt();
        finishTtt();
        return;
      }
      __ttt.turn=(__ttt.turn==='X')?'O':'X';
      renderTtt();
      if(__ttt.turn!==__ttt.you && !__ttt.over){
        setTimeout(tttAiMove, 280);
      }
    }
    function renderTtt(){
      if(!__ttt)return;
      var isDraw=__ttt.over&&__ttt.winner==='draw';
      var isLoss=__ttt.over&&__ttt.winner&&__ttt.winner!=='draw'&&__ttt.winner!==__ttt.you;
      var isWin=__ttt.over&&__ttt.winner===__ttt.you;
      var endMsg=isDraw?'DRAW / EMPATE':(isWin?'YOU WON':(isLoss?'YOU LOST':(__ttt.over?'Game over':'')));
      // Keep RETRY on the board view for draws (finishTtt also offers RETRY on the result screen).
      var showRetry=isDraw;
      var cells=__ttt.board.map(function(v,i){
        var disabled=__ttt.over||(__ttt.turn!==__ttt.you)||!!v;
        return '<button type="button" data-cell="'+i+'" class="ttt-cell" '+(disabled?'disabled ':'')+'style="opacity:'+(__ttt.over&&!v?'0.55':'1')+'">'+(v||'')+'</button>';
      }).join('');
      showGamePlay(
        '<div class="rs-ttt-layout">'
        +'<div class="rs-games-hero rs-g-info"><div class="rs-games-kicker">⭕ TIC-TAC-TOE</div>'
        +'<div class="rs-games-title">vs Ruiningsubs</div>'
        +'<div class="rs-games-meta">You '+__ttt.you+' · vs '+esc(__ttt.opponent)
        +(__ttt.over?'':(' · turn '+__ttt.turn))+'</div></div>'
        +'<div class="rs-g-stage-cluster ttt-stage">'
        +'<div class="ttt-board">'+cells+'</div>'
        +'<div id="ttt-msg" style="text-align:center;min-height:28px;font-weight:800;width:100%">'+(endMsg||'')+'</div>'
        +(showRetry?'<button type="button" class="btn btn-primary" id="ttt-retry" style="width:100%;max-width:360px;margin-bottom:8px;min-height:48px;font-weight:900">RETRY</button>':'')
        +'<button type="button" class="btn btn-ghost" id="ttt-menu" style="width:100%;max-width:360px">← Menu</button>'
        +'</div></div>'
      );
      Array.prototype.forEach.call(document.querySelectorAll('[data-cell]'),function(btn){
        btn.onclick=function(){
          if(!__ttt||__ttt.over)return;
          if(__ttt.turn!==__ttt.you)return;
          applyTttMove(btn.getAttribute('data-cell'), false);
        };
      });
      var retry=document.getElementById('ttt-retry');
      if(retry) retry.onclick=function(){
        // If finishTtt already counted the draw, just start the next board.
        if(getTrikiChallenge().games>=3){startTicTacToeMenu();return}
        beginTicTacToe('ruiningsubs');
      };
      var m=document.getElementById('ttt-menu'); if(m)m.onclick=function(){startTicTacToeMenu()};
    }
    function listTrikiRetoDefs(){
      var cats={'PUBLICATION':1,'PUBLICACIÓN':1,'EXPOSURE':1,'EXPOSICIÓN':1,'CONFESSION':1,'CONFESIÓN':1,'HUMILIATION':1,'HUMILLACIÓN':1,'HUMILLACION':1,'OTHER':1,'OTROS':1,'OBEDIENCE':1,'GAMES':1};
      return allChallengeDefs(false).filter(function(c){
        if(!c||c.spawn==='defeat') return true;
        var cat=String(c.cat||'').toUpperCase();
        return !!cats[cat] || /public|expos|confes|humill|reto/i.test(String(c.title||'')+' '+String(c.desc||''));
      }).slice(0,12);
    }
    function showTrikiRetosSection(){
      var retos=listTrikiRetoDefs();
      var html='<div style="margin:12px 0;padding:12px;border:1px solid rgba(255,106,0,.35);border-radius:14px;background:rgba(255,106,0,.06)">'
        +'<div style="font-size:11px;letter-spacing:1px;color:#ffb35c;font-weight:900;margin-bottom:6px">AVAILABLE CHALLENGES</div>'
        +'<p style="font-size:12px;color:var(--muted);margin:0 0 10px;line-height:1.4">Nothing posts automatically. You must <b>accept</b> a challenge explicitly.</p>';
      if(!retos.length){
        html+='<div style="font-size:12px;color:var(--muted)">Admin has not set challenges yet. Use Defeat Response.</div>';
      }else{
        retos.forEach(function(c){
          html+='<div style="padding:10px;border:1px solid var(--border);border-radius:12px;margin-bottom:8px;background:#0c0c10">'
            +'<div style="font-weight:800">'+(c.icon||'🎯')+' '+esc(c.title)+'</div>'
            +'<div style="font-size:11px;color:var(--muted);margin:4px 0 8px">'+esc(c.cat||'')+' · '+esc(String(c.desc||'').slice(0,120))+'</div>'
            +'<button type="button" class="btn btn-primary btn-sm" data-accept-reto="'+esc(c.id)+'" style="font-weight:900">I accept this challenge</button>'
            +'</div>';
        });
      }
      html+='</div>';
      return html;
    }
    async function grantTrikiPinReward(ch){
      if(!ch||ch.pinGranted||ch.wins<3) return null;
      // Idempotent: same challenge session grants one PIN A NEW PUBLICATION task (not an existing-post pin).
      var rewardKey='triki_pin_'+String(ch.sessionId||'');
      try{
        var prior=JSON.parse(localStorage.getItem('rs_triki_pin_rewards')||'[]')||[];
        var hit=prior.find(function(r){return r&&String(r.session)===String(ch.sessionId)});
        if(hit){
          ch.pinGranted=true;
          var existingTask=hit.taskId?findGameTask(hit.taskId):null;
          if(!existingTask){
            existingTask=pendingGameTasks().find(function(t){
              return t&&isPinPublicationTask(t)&&String(t.sessionId||'')===String(ch.sessionId||'');
            })||null;
          }
          return {task:existingTask,taskId:hit.taskId||(existingTask&&existingTask.id)||null,reused:true,granted:true};
        }
      }catch(e){}
      // Also reuse an already-assigned pin task for this session.
      try{
        var already=listGameTasksForUser().find(function(t){
          return t&&isPinPublicationTask(t)&&String(t.sessionId||'')===String(ch.sessionId||'')&&t.status!=='completed';
        });
        if(already){
          ch.pinGranted=true;
          return {task:already,taskId:already.id,reused:true,granted:true};
        }
      }catch(e2){}
      // Shared unlock path — identical to Roulette / Dice pin rewards.
      var pinTask=unlockPinPublicationReward('tic_tac_toe', ch.sessionId||rewardKey, {badge:'tic_tac_toe'});
      if(!pinTask){
        var cappedNow=false;
        try{cappedNow=capacityPendingGameTasks('tic_tac_toe').length>=(window.PROGRESSIVE_TASK_MAX||15)}catch(eC){}
        return {granted:false,capped:!!cappedNow};
      }
      ch.pinGranted=true;
      ch.done=true;
      try{
        localStorage.setItem('rs_triki_pin_rewards',JSON.stringify((function(){
          var arr=[];try{arr=JSON.parse(localStorage.getItem('rs_triki_pin_rewards')||'[]')||[]}catch(e){}
          arr=arr.filter(function(r){return !(r&&String(r.session)===String(ch.sessionId))});
          arr.unshift({
            user:coinUserId(),
            session:ch.sessionId,
            taskId:pinTask&&pinTask.id,
            kind:'pin_new_publication',
            at:Date.now(),
            wins:ch.wins,
            granted:true
          });
          return arr.slice(0,40);
        })()));
      }catch(e){}
      toast('Congratulations! Reward unlocked: PIN A NEW PUBLICATION — open it anytime');
      return {task:pinTask,taskId:pinTask&&pinTask.id,granted:true};
    }
    async function finishTtt(){
      if(!__ttt)return;
      // Snapshot immediately — UI must not wait on network before showing DRAW/RETRY.
      var ended={
        sessionId:__ttt.sessionId,
        opponent:__ttt.opponent,
        mode:__ttt.mode,
        board:__ttt.board.slice(),
        winner:__ttt.winner,
        you:__ttt.you
      };
      var result='draw';
      if(ended.winner==='draw') result='draw';
      else if(ended.winner===ended.you) result='win';
      else result='loss';
      var ch=getTrikiChallenge();
      ch.games=Math.min(3,(ch.games||0)+1);
      if(result==='win') ch.wins=(ch.wins||0)+1;
      if(ch.games>=3) ch.done=true;

      var session={
        id:ended.sessionId,
        user:(currentUser&&currentUser.name)||coinUserId(),
        opponent:ended.opponent,
        gameId:'tic_tac_toe',
        mode:ended.mode,
        result:result,
        board:ended.board.slice(),
        at:Date.now(),
        xpAwarded:0,
        xpGranted:false,
        challengeId:ch.sessionId,
        challengeWins:ch.wins,
        challengeGames:ch.games
      };
      var action=result==='win'?'game_ttt_win':(result==='draw'?'game_ttt_draw':'game_play');
      var xp=0;
      try{xp=isAnonPlayer()?0:awardGameXp(action, session.id)}catch(e){xp=0}
      try{if(!isAnonPlayer()) reportDailyActivity('ttt_complete', String(session.id||('ttt_'+Date.now())))}catch(eT2){}
      session.xpAwarded=xp;
      session.xpGranted=xp>0;
      try{persistGameResult(session)}catch(e){}

      var title=result==='win'?'Congratulations! You won.':(result==='draw'?'DRAW / EMPATE':'You lost this match.');
      var spawnedId=null;
      var lossTask=null;
      var winRewardHtml='';
      var outcomeCard='';
      var trikiOpt=null;
      var trikiIsPin=false;
      var trikiIsCoins=false;
      var trikiIsConfess=false;
      // Draw is NOT a defeat and does not consume a Triki task outcome.
      // Win/loss land on one of the 40 Triki tasks (activities / pin / coins / confessions).
      if(result==='win'||result==='loss'){
        try{trikiOpt=(typeof pickTrikiTaskOption==='function')?pickTrikiTaskOption(session.id):null}catch(ePick){trikiOpt=null}
        if(trikiOpt){
          trikiIsPin=!!(trikiOpt.pin||trikiOpt.pin_prize||trikiOpt.rewardKind==='pin_new_publication');
          trikiIsCoins=!!(trikiOpt.coins_prize||trikiOpt.coins||trikiOpt.rewardKind==='coins_10');
          trikiIsConfess=!!(trikiOpt.confession||trikiOpt.loss_task==='confess_something');
          session.trikiOptIdx=trikiOpt._idx;
          session.trikiOptTitle=trikiOpt.title||'';
          session.coins_prize=!!trikiIsCoins;
          session.pin_prize=!!trikiIsPin;
          try{
            if(trikiIsPin){
              lossTask=unlockPinPublicationReward('tic_tac_toe', session.id, {badge:'tic_tac_toe'});
            }else if(trikiIsCoins){
              lossTask=unlockCoinsReward('tic_tac_toe', session.id, {
                badge:'tic_tac_toe',
                title:trikiOpt.title||'You win 10 coins',
                desc:trikiOpt.desc||'',
                coins:rouletteCoinsAmount(trikiOpt)
              });
            }else if(trikiIsConfess){
              session.forceId='confess_something';
              session.questionText=trikiOpt.questionText||trikiOpt.desc||'';
              try{spawnedId=spawnDefeatChallenge(session)}catch(eSp){}
              var confessOpts={
                gameId:'tic_tac_toe',
                sessionId:session.id,
                challengeId:spawnedId||'confess_something',
                title:trikiOpt.title||'Triki confession',
                desc:trikiOpt.desc||trikiOpt.questionText||'',
                instructions:'',
                badge:'tic_tac_toe',
                confession:true,
                requireMedia:false,
                questionText:trikiOpt.questionText||trikiOpt.desc||'',
                keepTitle:true
              };
              try{
                if(typeof enrichLossTaskOptsFromSpawn==='function'){
                  confessOpts=enrichLossTaskOptsFromSpawn(confessOpts, spawnedId||'confess_something');
                }
              }catch(eEn){}
              if(!confessOpts.instructions){
                confessOpts.instructions=(confessOpts.desc||'')+'\n\nPublishes to Wall → Confessions';
              }
              lossTask=assignGameTask(confessOpts);
              try{if(lossTask&&typeof ensureConfessSomethingAssignment==='function') ensureConfessSomethingAssignment(lossTask)}catch(eEnsC){}
            }else{
              var mediaOpts={
                gameId:'tic_tac_toe',
                sessionId:session.id,
                challengeId:null,
                title:trikiOpt.title||'Triki task',
                desc:trikiOpt.desc||'',
                instructions:'Triki task: '+(trikiOpt.title||'')+((trikiOpt.desc)?('\n'+trikiOpt.desc):''),
                badge:'tic_tac_toe',
                requireMedia:trikiOpt.requireMedia!==false,
                confession:false
              };
              lossTask=assignGameTask(mediaOpts);
            }
          }catch(eAssign){console.warn(eAssign)}
        }
      }
      if(result==='win'){
        if(ch.wins>=3){
          winRewardHtml='<div class="rs-game-card" style="border-color:rgba(245,197,24,.45);margin-bottom:10px">'
            +'<div style="font-size:11px;letter-spacing:1px;color:#f5c518;font-weight:900;margin-bottom:6px">VICTORY BONUS</div>'
            +'<div style="font-weight:900;margin-bottom:4px">3 wins — bonus PIN A NEW PUBLICATION</div>'
            +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:10px">Publish a new photo or video whenever you want — it pins globally after Publish succeeds. No admin approval.</div>'
            +'<button type="button" class="btn btn-primary" id="ttt-open-pin-task" style="width:100%;min-height:48px;font-weight:900">Open PIN reward</button>'
            +'</div>';
        }else{
          winRewardHtml='<div class="rs-game-card" style="border-color:rgba(124,58,237,.35);margin-bottom:10px">'
            +'<div style="font-size:11px;letter-spacing:1px;color:#c4b5fd;font-weight:900;margin-bottom:6px">VICTORY</div>'
            +'<div style="font-weight:900;margin-bottom:4px">Congratulations! You won.</div>'
            +'<div style="font-size:13px;color:var(--muted);line-height:1.45">Progress: '+ch.wins+'/3 wins toward bonus PIN A NEW PUBLICATION.</div></div>';
        }
      }
      var spawnDef=spawnedId?getChallengeDef(spawnedId):null;
      var canRetry=result==='draw' && ch.games<3;
      var lossXp=20;
      try{if(spawnDef&&(spawnDef.xp||spawnDef.points)) lossXp=Number(spawnDef.xp||spawnDef.points)||20}catch(e){}
      var boardHtml='';
      try{
        boardHtml='<div class="ttt-board is-mini">'+ended.board.map(function(v){
          return '<div class="ttt-cell" style="font-size:22px;display:flex;align-items:center;justify-content:center;cursor:default">'+(v||'')+'</div>';
        }).join('')+'</div>';
      }catch(e){}
      var guestBlockedPrize=false;
      try{guestBlockedPrize=!!(typeof isAnonPlayer==='function' && isAnonPlayer() && (trikiIsPin||trikiIsCoins))}catch(eG){}
      if(trikiOpt && (result==='win'||result==='loss')){
        var kicker=trikiIsPin?'PIN REWARD':(trikiIsCoins?'COIN REWARD':(trikiIsConfess?'CONFESSION':(result==='loss'?'DEFEAT TASK':'MATCH TASK')));
        var cta=trikiIsPin?'Open PIN reward':(trikiIsCoins?'Preparing…':(trikiIsConfess?'Write confession':'View task'));
        if(guestBlockedPrize && !lossTask) cta='Register to unlock';
        var border=trikiIsPin||trikiIsCoins?'rgba(245,197,24,.45)':'rgba(255,106,0,.45)';
        outcomeCard='<div class="rs-game-card" style="border-color:'+border+';margin-bottom:10px">'
          +'<div style="font-size:11px;letter-spacing:1px;color:#ffb35c;font-weight:900;margin-bottom:6px">'+kicker+'</div>'
          +'<div style="font-weight:900;margin-bottom:4px">'+esc(trikiOpt.title||'Triki task')+'</div>'
          +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:8px">'+esc(trikiOpt.desc||'')+'</div>'
          +(guestBlockedPrize && !lossTask
            ? '<div style="font-size:12px;color:#ff8a8a;margin-bottom:10px">Registered account required to keep this reward. Guest play does not store pin/coin prizes.</div>'
            :(trikiIsCoins?'<div style="font-size:12px;color:#f5c518;margin-bottom:10px">Tap Claim — 10 Coins credit immediately. No admin approval.</div>'
            :(trikiIsPin?'<div style="font-size:12px;color:#f5c518;margin-bottom:10px">Publish a NEW photo/video to redeem. Pins automatically — no admin approval.</div>'
              :(trikiIsConfess?'<div style="font-size:12px;color:#c4b5fd;margin-bottom:10px">Answer here — publishes to Wall → Confessions without leaving Triki.</div>'
                :'<div style="font-size:12px;color:#c4b5fd;margin-bottom:10px">Reward: +'+lossXp+' XP</div>'))))
          +'<button type="button" class="btn btn-primary" id="ttt-open-spawn" style="width:100%;min-height:48px;font-weight:900'+(trikiIsCoins && lossTask?';background:#f5c518;color:#000;border:0':'')+'"'+(trikiIsCoins && lossTask?' disabled':'')+'>'+cta+'</button>'
          +'</div>';
      }else if(result==='loss'){
        outcomeCard='<div class="rs-game-card" style="border-color:rgba(255,106,0,.35);margin-bottom:10px">'
          +'<div style="font-weight:900;margin-bottom:4px">You lost this match.</div>'
          +'<div style="font-size:13px;color:var(--muted)">No task required for this result.</div></div>';
      }
      var capNow='—/15';
      try{capNow=pendingTaskCapacityLabel('tic_tac_toe')}catch(eCap){}
      var tasksStrip='';
      if(lossTask || result==='win' || result==='loss'){
        var assignLine=lossTask
          ? ('Assigned: <b style="color:#fff">'+esc(lossTask.title||(trikiOpt&&trikiOpt.title)||'Match task')+'</b> · Capacity '+esc(capNow)+' for Triki.')
          : (guestBlockedPrize
            ? ('Reward shown above requires a registered account · Capacity '+esc(capNow)+'.')
            : ('No new task stored this match · Capacity '+esc(capNow)+'.'));
        tasksStrip='<div class="rs-game-card" style="margin-bottom:10px;border-color:rgba(245,197,24,.28)">'
          +'<div style="font-size:11px;letter-spacing:1px;color:#f5c518;font-weight:900;margin-bottom:6px">MATCH RESULT · TASKS</div>'
          +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:10px">'+assignLine+'</div>'
          +'<button type="button" class="btn btn-secondary" id="ttt-open-tasks" style="width:100%;min-height:48px;font-weight:900">Open my Triki tasks</button>'
          +'</div>';
      }
      try{
        window.__tttLastResult={
          result:result,
          title:title,
          sessionId:session.id,
          taskId:lossTask&&lossTask.id||null,
          taskTitle:(lossTask&&lossTask.title)||'',
          coins:!!(trikiIsCoins && lossTask),
          pin:!!(trikiIsPin && lossTask),
          confess:!!trikiIsConfess,
          at:Date.now()
        };
        localStorage.setItem('rs_ttt_last_result', JSON.stringify(window.__tttLastResult));
      }catch(eLast){}
      showGamePlay(
        '<div class="rs-ttt-layout">'
        +'<div class="rs-games-hero rs-g-info"><div class="rs-games-kicker">⭕ TIC-TAC-TOE</div>'
        +'<div class="rs-games-title">'+title+'</div>'
        +'<div class="rs-games-meta">vs '+esc(session.opponent)+' · +'+xp+' XP · Game '+ch.games+'/3 · Wins '+ch.wins+'/3'
        +(result==='draw'?' · draw — not a defeat':'')+'</div></div>'
        +(result==='loss'
          ? ('<div class="rs-g-stage-cluster ttt-stage">'+boardHtml+'</div>')
          : '<div class="rs-g-stage-cluster ttt-stage"><div class="rs-game-card ttt-play-shell">'
            +(canRetry?'<button type="button" class="btn btn-primary" id="ttt-retry" style="width:100%;margin-bottom:8px;min-height:48px;font-weight:900">RETRY</button>':'')
            +(ch.games<3?'<button type="button" class="btn btn-secondary" id="ttt-again" style="width:100%;min-height:48px;font-weight:900">NEXT GAME ('+ch.games+'/3)</button>'
              :'<button type="button" class="btn btn-secondary" id="ttt-again" style="width:100%;min-height:48px;font-weight:900">SUMMARY / NEW</button>')
            +'<button type="button" class="btn btn-ghost" id="ttt-hub" style="width:100%;margin-top:8px">← Triki hub</button></div></div>')
        +(result==='win'?String(winRewardHtml||'').replace('class="rs-game-card"','class="rs-game-card rs-g-info"'):'')
        +String(outcomeCard||'').replace('class="rs-game-card"','class="rs-game-card rs-g-info"')
        +String(tasksStrip||'').replace('class="rs-game-card"','class="rs-game-card rs-g-info"')
        +(result==='loss'
          ? ('<div class="rs-game-card rs-g-info">'
            +(canRetry?'<button type="button" class="btn btn-primary" id="ttt-retry" style="width:100%;margin-bottom:8px;min-height:48px;font-weight:900">RETRY</button>':'')
            +(ch.games<3?'<button type="button" class="btn btn-secondary" id="ttt-again" style="width:100%;min-height:48px;font-weight:900">NEXT GAME ('+ch.games+'/3)</button>'
              :'<button type="button" class="btn btn-secondary" id="ttt-again" style="width:100%;min-height:48px;font-weight:900">SUMMARY / NEW</button>')
            +'<button type="button" class="btn btn-ghost" id="ttt-hub" style="width:100%;margin-top:8px">← Triki hub</button></div>')
          : '')
        +'</div>'
      );
      var os=document.getElementById('ttt-open-spawn');
      if(os) os.onclick=function(){
        try{
          if(guestBlockedPrize && !lossTask){
            toast('Register to unlock this reward');
            return;
          }
          if(trikiIsCoins){
            if(os.disabled){toast('Syncing reward — try again in a moment');return}
            claimGameCoinsReward('tic_tac_toe', session.id, trikiOpt||lossTask);
            return;
          }
          if(lossTask){
            window.__composerReturn='tic_tac_toe';
            try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCr){}
            openGameTaskPublish(lossTask);
            return;
          }
          var cid=spawnedId||'confess_something';
          var def=getChallengeDef(cid);
          openChallengeWallPublish(Object.assign({},def||{},{id:cid}));
        }catch(e){toast('Open Triki hub → YOUR MATCH TASKS')}
      };
      var openTasksBtn=document.getElementById('ttt-open-tasks');
      if(openTasksBtn) openTasksBtn.onclick=function(){ startTicTacToeMenu(); };
      var retryBtn=document.getElementById('ttt-retry');
      if(retryBtn) retryBtn.onclick=function(){
        // Draw already recorded; restart board vs same opponent without touching other game records.
        beginTicTacToe('ruiningsubs');
      };
      var a=document.getElementById('ttt-again'); if(a)a.onclick=function(){startTicTacToeMenu()};
      var h=document.getElementById('ttt-hub'); if(h)h.onclick=function(){startTicTacToeMenu()};
      __ttt=null;

      // On loss: open the assigned task immediately inside the Triki/Games play surface.
      // Skip pin/coin prizes (those keep Claim / Open PIN on the result card).
      // Idempotent: assignGameTask already dedupes by session — do not re-assign here.
      if(result==='loss' && lossTask && !trikiIsCoins && !trikiIsPin){
        try{
          window.__composerReturn='tic_tac_toe';
          try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCrAuto){}
          // Defer one tick so the result DOM + __rsChallengeView='play' settle before task UI.
          setTimeout(function(){
            try{openGameTaskPublish(lossTask)}catch(eAutoOpen){}
          }, 0);
        }catch(eLossOpen){}
      }

      // Persist result — await for coin prizes so Claim is eligible before tap.
      var resultPayload={
        game:'tic_tac_toe',
        action:'result',
        play_id:session.id,
        session_id:ch.sessionId,
        wins:ch.wins,
        games:ch.games,
        result:result,
        coins_prize:!!session.coins_prize,
        pin_prize:!!session.pin_prize,
        result_idx:session.trikiOptIdx!=null?session.trikiOptIdx:null,
        option_count:(TRIKI_OPTIONS&&TRIKI_OPTIONS.length)||40,
        user:coinUserId()
      };
      try{
        if(trikiIsCoins && lossTask){
          try{syncPendingTaskToServer(lossTask)}catch(eSyncCoin){}
          await apiGamePlay(resultPayload);
          if(os){os.disabled=false;os.textContent='Claim'}
        }else{
          apiGamePlay(resultPayload).catch(function(){});
          if(os && trikiIsCoins){os.disabled=false;os.textContent='Claim'}
        }
      }catch(e){
        if(os && trikiIsCoins){os.disabled=false;os.textContent='Claim'}
      }
      try{unlockBadge('first_game')}catch(e){}
      // Pin reward only on verified 3-win challenge completion — creates a pending PIN A NEW PUBLICATION task.
      if(result==='win' && ch.wins>=3 && !ch.pinGranted){
        try{
          var pinInfo=await grantTrikiPinReward(ch);
          var pinBtn=document.getElementById('ttt-open-pin-task');
          if(pinBtn){
            pinBtn.onclick=function(){
              try{
                var t=(pinInfo&&pinInfo.task)||(pinInfo&&pinInfo.taskId&&findGameTask(pinInfo.taskId))||null;
                if(!t){
                  t=pendingGameTasks().find(function(x){return x&&isPinPublicationTask(x)})||null;
                }
                if(t){
                  window.__composerReturn='tic_tac_toe';
                  try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCr2){}
                  openGameTaskPublish(t);
                }
                else toast('PIN reward not found — open My Triki tasks');
              }catch(eOpen){toast('Could not open PIN reward')}
            };
          }
        }catch(e){}
      }else{
        var pinBtnEarly=document.getElementById('ttt-open-pin-task');
        if(pinBtnEarly){
          pinBtnEarly.onclick=function(){
            try{
              var t=pendingGameTasks().find(function(x){return x&&isPinPublicationTask(x)})||null;
              if(t){
                window.__composerReturn='tic_tac_toe';
                try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCr3){}
                openGameTaskPublish(t);
              }
              else toast('PIN reward not ready yet');
            }catch(e){}
          };
        }
      }
      try{paintProfileRetention()}catch(e){}
      // Task list lives on Triki hub — do not call render here (result screen has no #ttt-task-list).
    }
    window.RS_GAME_REGISTRY=RS_GAME_REGISTRY;
    window.openRegisteredGame=openRegisteredGame;
    window.loadGameSessions=loadGameSessions;
    window.loadWordBank=loadWordBank;

    // —— Lightweight admin challenges (optional — system runs without it) ——
    async function fetchEvidenceBoard(){
      try{
        var r=await fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs?to=__CHALLENGE_EVIDENCE__',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        return ((j&&j.notifs)||[]).map(function(n){
          try{
            var o=JSON.parse(n.message||'{}');
            o._nid=n.id; o.user=o.user||n.from_username; o.at=o.at||n.created_at;
            return o;
          }catch(e){return null}
        }).filter(Boolean);
      }catch(e){return []}
    }
    function renderAdminUserProgress(){
      var box=document.getElementById('admin-ch-progress');
      if(!box)return;
      var q=String((document.getElementById('adm-ch-user-q')||{}).value||'').replace(/^@/,'').trim();
      if(!q){box.innerHTML='<div style="color:var(--muted);font-size:12px">Enter a username to inspect progress.</div>';return}
      var store=loadChallengeStore();
      var st=store[q]||store[Object.keys(store).find(function(k){return k.toLowerCase()===q.toLowerCase()})||'']||null;
      var games=loadGameSessions();
      var gRows=Object.keys(games).map(function(id){return games[id]}).filter(function(g){return g&&String(g.user||'').toLowerCase()===q.toLowerCase()});
      var wins=gRows.filter(function(g){return g.result==='win'}).length;
      var losses=gRows.filter(function(g){return g.result==='loss'}).length;
      var draws=gRows.filter(function(g){return g.result==='draw'}).length;
      var completed=0, pending=0, active=0;
      if(st){
        Object.keys(st.completions||{}).forEach(function(k){
          var row=st.completions[k];
          if(!row)return;
          if(row.status==='completed') completed++;
          if(row.status==='pending') pending++;
        });
        var day=rsDayKey();
        Object.keys((st.accepted&&st.accepted[day])||{}).forEach(function(){active++});
      }
      var xp=0, level=1, rank='—', streak=0;
      try{
        if(currentUser&&currentUser.name&&currentUser.name.toLowerCase()===q.toLowerCase()){
          xp=getUserXp(); level=numericLevelForXp(xp); rank=levelForXp(xp).current.name; streak=Number(getStreakState(q).current)||0;
        }
      }catch(e){}
      var badges=[];
      try{
        var bmap=(JSON.parse(localStorage.getItem('rs_badges')||'{}')||{})[q]||{};
        badges=Object.keys(bmap).filter(function(id){return bmap[id]});
      }catch(e){}
      var html='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;background:#0c0c10">';
      html+='<strong style="color:#fff">@'+esc(q)+'</strong>';
      html+='<div style="font-size:12px;color:var(--muted);margin-top:6px;line-height:1.6">';
      html+='Level '+level+' · Rank '+esc(rank)+' · XP '+xp.toLocaleString()+' · Streak '+streak+'<br>';
      html+='Completed challenges: '+completed+' · Active today: '+active+' · Pending evidence: '+pending+'<br>';
      html+='Games: '+gRows.length+' · Wins '+wins+' · Losses '+losses+' · Draws '+draws+'<br>';
      html+='Achievements: '+(badges.length?badges.map(function(id){return (RS_BADGE_DEFS[id]&&RS_BADGE_DEFS[id].label)||id}).join(', '):'—');
      html+='</div></div>';
      if(!st&&!gRows.length) html+='<div style="color:var(--muted);font-size:12px;margin-top:8px">No local challenge/game data for this user on this device. Evidence board below may still list remote submissions.</div>';
      box.innerHTML=html;
    }
    window.renderAdminUserProgress=renderAdminUserProgress;

    async function renderAdminChallenges(){
      var box=document.getElementById('admin-challenges-box');
      if(!box)return;
      try{renderAdminUserProgress()}catch(e){}
      var admin=challengeAdminState();
      var pool=allChallengeDefs(true);
      var active=allChallengeDefs(false);
      var store=loadChallengeStore();
      var completedToday=0, pending=0, xpToday=0, acceptedCount=0, completedAll=0;
      var pop={}, times=[];
      Object.keys(store).forEach(function(user){
        var st=store[user]||{};
        Object.keys(st.accepted||{}).forEach(function(day){
          Object.keys(st.accepted[day]||{}).forEach(function(){acceptedCount++});
        });
        Object.keys(st.completions||{}).forEach(function(k){
          var row=st.completions[k];
          if(!row||!row.challengeId)return;
          if(row.status==='completed'){
            completedAll++;
            pop[row.challengeId]=(pop[row.challengeId]||0)+1;
            var acc=(st.accepted[row.day]&&st.accepted[row.day][row.challengeId])||null;
            if(acc&&acc.at&&row.at&&row.at>=acc.at) times.push(row.at-acc.at);
          }
          if(row.day!==rsDayKey())return;
          if(row.status==='completed'){completedToday++;xpToday+=Number(row.xp)||0}
          if(row.status==='pending') pending++;
        });
      });
      var popList=Object.keys(pop).map(function(id){return{id:id,n:pop[id]}}).sort(function(a,b){return b.n-a.n}).slice(0,5);
      var avgMs=times.length?Math.round(times.reduce(function(s,x){return s+x},0)/times.length):0;
      var avgLabel=avgMs?(avgMs>3600000?(Math.round(avgMs/3600000*10)/10)+'h':(Math.round(avgMs/60000)||1)+'m'):'—';
      var rate=acceptedCount?Math.round((completedAll/acceptedCount)*100):0;

      var html='<div style="font-size:13px;color:var(--muted);margin-bottom:10px">Active: '+active.length
        +' / '+pool.length+' · Completed today: '+completedToday+' · Pending: '+pending
        +' · XP today: '+xpToday+' · Completion rate: '+rate+'% · Avg time: '+avgLabel+'</div>';
      if(popList.length){
        html+='<div style="font-size:12px;margin-bottom:10px"><strong style="color:#ffb35c">Most popular</strong><div style="color:var(--muted);margin-top:4px">';
        popList.forEach(function(p){html+=esc(p.id)+' ×'+p.n+' · '});
        html+='</div></div>';
      }

      html+='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;background:#0c0c10">';
      html+='<strong style="color:var(--orange)">Create challenge</strong>';
      html+='<div style="display:grid;gap:8px;margin-top:8px">';
      html+='<input id="adm-ch-id" placeholder="id (e.g. custom_focus)" style="width:100%;padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='<input id="adm-ch-title" placeholder="Title" style="width:100%;padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='<textarea id="adm-ch-desc" placeholder="Instructions" style="width:100%;min-height:64px;padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"></textarea>';
      html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">';
      html+='<select id="adm-ch-cat" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"><option>PUBLICATION</option><option>EXPOSURE</option><option>CONFESSION</option><option>HUMILIATION</option><option>OBEDIENCE</option><option>PROFILE</option><option>COMMUNITY</option><option>CREATIVITY</option><option>DISCIPLINE</option><option>GAMES</option><option>OTHER</option></select>';
      html+='<select id="adm-ch-diff" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"><option>EASY</option><option>MEDIUM</option><option>HARD</option><option>ELITE</option></select>';
      html+='<select id="adm-ch-ev" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"><option>TEXT</option><option>SCREENSHOT</option><option>IMAGE</option><option>PROFILE_ACTION</option><option>WALL_POST</option><option>GAME_RESULT</option><option>COMMUNITY_ACTION</option></select>';
      html+='<input id="adm-ch-xp" type="number" placeholder="XP override (optional)" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='</div>';
      html+='<button type="button" class="btn btn-primary" id="adm-ch-create" style="min-height:44px;font-weight:900">Add to pool</button>';
      html+='</div></div>';

      html+='<div style="max-height:420px;overflow:auto">';
      pool.forEach(function(c){
        var disabled=(admin.disabled||[]).indexOf(c.id)>=0;
        var ov=(admin.overrides&&admin.overrides[c.id])||{};
        html+='<div style="padding:10px;border:1px solid var(--border);border-radius:12px;margin-bottom:8px;background:var(--elev);opacity:'+(disabled?'.55':'1')+'">'
          +'<strong>'+esc((c.icon||'🎯')+' '+c.title)+'</strong>'
          +(disabled?' <span style="color:#f87171;font-size:11px">DISABLED</span>':'')
          +'<div style="font-size:11px;color:var(--muted)">'+esc(c.cat)+' · '+esc(c.difficulty)+' · +'+challengeXpFor(c)+' XP · '+esc(c.evidence)
          +' · <code>'+esc(c.id)+'</code></div>'
          +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'
          +'<button type="button" class="btn btn-ghost btn-sm" data-toggle-ch="'+esc(c.id)+'">'+(disabled?'Enable':'Disable')+'</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-xp="'+esc(c.id)+'">XP</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-cat="'+esc(c.id)+'">Category</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-ev="'+esc(c.id)+'">Evidence</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-diff="'+esc(c.id)+'">Difficulty</button>'
          +(((admin.custom||[]).some(function(x){return x&&x.id===c.id}))?'<button type="button" class="btn btn-danger btn-sm" data-del-ch="'+esc(c.id)+'">Delete</button>':'')
          +'</div></div>';
      });
      html+='</div>';

      html+='<div style="margin-top:14px"><strong style="color:var(--orange)">Evidence</strong></div>';
      html+='<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">';
      ['ALL','PENDING','APPROVED','REJECTED','AUTO_VERIFIED'].forEach(function(f){
        html+='<button type="button" class="btn btn-ghost btn-sm" data-ev-filter="'+f+'">'+f.replace('_',' ')+'</button>';
      });
      html+='</div>';
      html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px">';
      html+='<input id="adm-ev-user" placeholder="Filter user" style="padding:8px;border-radius:8px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='<input id="adm-ev-cat" placeholder="Filter category" style="padding:8px;border-radius:8px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='</div>';
      html+='<div id="adm-ev-list" style="max-height:360px;overflow:auto"></div>';

      // Local pending (approve XP on-device)
      html+='<div style="margin-top:14px"><strong style="color:var(--orange)">Local pending XP</strong></div>';
      var pendHtml='';
      Object.keys(store).forEach(function(user){
        var st=store[user]||{};
        Object.keys(st.completions||{}).forEach(function(k){
          var row=st.completions[k];
          if(!row||row.status!=='pending')return;
          pendHtml+='<div style="padding:8px;border-bottom:1px solid var(--border);font-size:12px">@'+esc(user)+' · '+esc(row.challengeId||k)
            +' <button type="button" class="btn btn-primary btn-sm" data-approve-ch="'+esc(user)+'|'+esc(k)+'">Approve XP</button></div>';
        });
      });
      html+=pendHtml||'<div style="color:var(--muted);font-size:12px;margin-top:6px">No pending items on this device.</div>';
      box.innerHTML=html;

      var evFilter='ALL';
      async function paintEvidence(){
        var list=document.getElementById('adm-ev-list');
        if(!list)return;
        list.innerHTML='<div style="color:var(--muted);font-size:12px">Loading evidence…</div>';
        var remote=await fetchEvidenceBoard();
        // also fold local subs
        Object.keys(store).forEach(function(user){
          var st=store[user]||{};
          Object.keys(st.subs||{}).forEach(function(sk){
            var sub=st.subs[sk]; if(!sub||!sub.evidence)return;
            remote.push({
              user:user,challengeId:String(sk).split(':')[0],evidenceType:sub.evidence.type,
              text:sub.evidence.text,url:sub.evidence.url,status:sub.statusLabel||String(sub.status||'').toUpperCase(),
              at:sub.at,xp:0,cat:''
            });
          });
        });
        var uq=String((document.getElementById('adm-ev-user')||{}).value||'').replace(/^@/,'').toLowerCase();
        var cq=String((document.getElementById('adm-ev-cat')||{}).value||'').toUpperCase();
        var rows=remote.filter(function(e){
          if(!e)return false;
          var st=String(e.status||'').toUpperCase();
          if(evFilter!=='ALL'){
            if(evFilter==='APPROVED'&&!(st==='APPROVED'||st==='COMPLETED')) return false;
            else if(evFilter==='PENDING'&&st!=='PENDING') return false;
            else if(evFilter==='REJECTED'&&st!=='REJECTED') return false;
            else if(evFilter==='AUTO_VERIFIED'&&st!=='AUTO_VERIFIED'&&st!=='COMPLETED') return false;
            else if(evFilter!=='APPROVED'&&evFilter!=='PENDING'&&evFilter!=='REJECTED'&&evFilter!=='AUTO_VERIFIED'&&st!==evFilter) return false;
          }
          if(uq&&String(e.user||'').toLowerCase().indexOf(uq)<0) return false;
          if(cq&&String(e.cat||e.challengeId||'').toUpperCase().indexOf(cq)<0) return false;
          return true;
        }).sort(function(a,b){return Number(b.at||0)-Number(a.at||0)}).slice(0,80);
        if(!rows.length){list.innerHTML='<div style="color:var(--muted);font-size:12px">No evidence for this filter.</div>';return}
        list.innerHTML=rows.map(function(e){
          var when=e.at?(typeof ago==='function'?ago(Number(e.at)||Date.now()):''):'';
          return '<div style="padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:8px;background:#0c0c10;font-size:12px">'
            +'<div><b>@'+esc(e.user||'?')+'</b> · '+esc(e.challengeId||e.title||'—')+' · '+esc(e.evidenceType||'')+' · '+esc(e.status||'')+(when?' · '+when:'')+'</div>'
            +(e.text?'<div style="color:#cfcfd6;margin-top:6px;white-space:pre-wrap">'+esc(String(e.text).slice(0,400))+'</div>':'')
            +(e.url?'<div style="margin-top:6px"><a href="'+esc(e.url)+'" target="_blank" rel="noopener" style="color:#c4b5fd">View evidence</a>'
              +(/(\.png|\.jpg|\.jpeg|\.webp|media)/i.test(String(e.url))?'<div style="margin-top:6px"><img src="'+esc(e.url)+'" alt="" style="max-width:100%;max-height:180px;border-radius:8px"/></div>':'')
              +'</div>':'')
            +'</div>';
        }).join('');
      }
      Array.prototype.forEach.call(box.querySelectorAll('[data-ev-filter]'),function(btn){
        btn.onclick=function(){evFilter=btn.getAttribute('data-ev-filter')||'ALL';paintEvidence()};
      });
      var eu=document.getElementById('adm-ev-user'); if(eu) eu.oninput=function(){paintEvidence()};
      var ec=document.getElementById('adm-ev-cat'); if(ec) ec.oninput=function(){paintEvidence()};
      paintEvidence();

      var createBtn=document.getElementById('adm-ch-create');
      if(createBtn) createBtn.onclick=function(){
        var id=String((document.getElementById('adm-ch-id')||{}).value||'').trim().toLowerCase().replace(/[^a-z0-9_]/g,'_');
        var title=String((document.getElementById('adm-ch-title')||{}).value||'').trim();
        var desc=String((document.getElementById('adm-ch-desc')||{}).value||'').trim();
        if(!id||!title||!desc){toast('Id, title, and instructions required');return}
        if(getChallengeDef(id)){toast('Id already exists');return}
        var cat=(document.getElementById('adm-ch-cat')||{}).value||'DEVOTION';
        var diff=(document.getElementById('adm-ch-diff')||{}).value||'EASY';
        var ev=(document.getElementById('adm-ch-ev')||{}).value||'TEXT';
        var xpRaw=(document.getElementById('adm-ch-xp')||{}).value;
        var validate=ev==='PHOTO'||ev==='SCREENSHOT'?'photo':(ev==='PROFILE_ACTION'?'bio':(ev==='COMMUNITY_ACTION'?'engage':'text'));
        var row={id:id,cat:cat,icon:'🎯',title:title,desc:desc,difficulty:diff,evidence:ev,validate:validate,hours:24};
        if(xpRaw!==''&&xpRaw!=null) row.xp=Math.max(5,Math.min(50,Number(xpRaw)||10));
        if(ev==='TEXT') row.prompt='Your response:';
        admin.custom.push(row);
        saveChallengeAdmin(admin);
        toast('Challenge added to pool');
        renderAdminChallenges();
      };

      function patchOverride(id, fields){
        admin.overrides[id]=Object.assign({},admin.overrides[id]||{},fields);
        saveChallengeAdmin(admin);
        renderAdminChallenges();
      }
      Array.prototype.forEach.call(box.querySelectorAll('[data-toggle-ch]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-toggle-ch');
          var i=admin.disabled.indexOf(id);
          if(i>=0) admin.disabled.splice(i,1); else admin.disabled.push(id);
          saveChallengeAdmin(admin);
          toast(i>=0?'Enabled':'Disabled');
          renderAdminChallenges();
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-del-ch]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-del-ch');
          if(!confirm('Delete custom challenge '+id+'?')) return;
          admin.custom=(admin.custom||[]).filter(function(x){return x&&x.id!==id});
          delete admin.overrides[id];
          admin.disabled=(admin.disabled||[]).filter(function(x){return x!==id});
          saveChallengeAdmin(admin);
          toast('Challenge deleted');
          renderAdminChallenges();
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-xp]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-xp');
          var v=prompt('XP (10/20/35/50 or custom 5–50)', String(challengeXpFor(getChallengeDef(id)||{})));
          if(v==null)return;
          var n=Math.max(5,Math.min(50,Number(v)||10));
          patchOverride(id,{xp:n});
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-cat]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-cat');
          var v=prompt('Category (SUBMISSION/OBEDIENCE/DEVOTION/DISCIPLINE/EXPOSURE/CONFIDENCE/COMMUNITY/PROFILE/CREATIVITY)', (getChallengeDef(id)||{}).cat||'');
          if(!v)return;
          patchOverride(id,{cat:String(v).toUpperCase().trim()});
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-ev]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-ev');
          var v=prompt('Evidence (TEXT/PHOTO/SCREENSHOT/PROFILE_ACTION/COMMUNITY_ACTION)', (getChallengeDef(id)||{}).evidence||'TEXT');
          if(!v)return;
          var ev=String(v).toUpperCase().trim();
          var validate=ev==='PHOTO'||ev==='SCREENSHOT'?'photo':(ev==='PROFILE_ACTION'?'bio':(ev==='COMMUNITY_ACTION'?'engage':'text'));
          patchOverride(id,{evidence:ev,validate:validate});
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-diff]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-diff');
          var v=prompt('Difficulty (EASY/MEDIUM/HARD/ELITE)', (getChallengeDef(id)||{}).difficulty||'EASY');
          if(!v)return;
          var d=String(v).toUpperCase().trim();
          var fields={difficulty:d};
          if(!(admin.overrides[id]&&admin.overrides[id].xp!=null)) fields.xp=RS_DIFF_XP[d]||10;
          patchOverride(id,fields);
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-approve-ch]'),function(btn){
        btn.onclick=function(){
          var parts=String(btn.getAttribute('data-approve-ch')||'').split('|');
          var user=parts[0], key=parts[1];
          var m=loadChallengeStore();
          var st=m[user]; if(!st||!st.completions[key])return;
          var chId=st.completions[key].challengeId||String(key).split(':')[0];
          var ch=getChallengeDef(chId)||{id:chId,difficulty:'EASY'};
          if(currentUser&&currentUser.name===user){
            var xp=awardChallengeXp(ch);
            st.completions[key]={status:'completed',day:rsDayKey(),xp:xp,at:Date.now(),challengeId:chId};
            st.stats.completed=(Number(st.stats.completed)||0)+1;
            m[user]=st; saveChallengeStore(m);
            toast('Approved · +'+xp+' XP');
          }else{
            toast('Log in as that user on this device to award XP');
          }
          renderAdminChallenges();
        };
      });
    }

    window.openChallengesHub=openChallengesHub;
    window.openGamesHub=openGamesHub;
    window.renderChallengesHub=renderChallengesHub;
    window.renderGamesHub=renderGamesHub;
    window.numericLevelForXp=numericLevelForXp;
    window.claimDailyReward=claimDailyReward;
    window.claimLevelRewardsUpTo=claimLevelRewardsUpTo;
    window.gameXpRemainingToday=gameXpRemainingToday;
    window.challengeXpRemainingToday=challengeXpRemainingToday;
    window.renderAdminChallenges=renderAdminChallenges;
    window.RS_CHALLENGE_POOL=RS_CHALLENGE_POOL;
    window.pickDailyChallenges=pickDailyChallenges;
    window.isTodaysChallenge=isTodaysChallenge;
    window.awardChallengeXp=awardChallengeXp;
    window.validateChallenge=validateChallenge;
    window.challengeXpFor=challengeXpFor;
    window.challengeUserState=challengeUserState;


    function getLocalFeatured(){
      try{return JSON.parse(localStorage.getItem('rs_featured')||'{}')||{}}catch(e){return {}}
    }
    function getFeaturedSnaps(){
      try{return JSON.parse(localStorage.getItem('rs_featured_posts')||'{}')||{}}catch(e){return {}}
    }
    function isBlockedPinContent(p){
      if(!p)return true;
      var title=String(p.title||'');
      var desc=String(p.desc||p.description||'');
      var blob=(title+' '+desc).toLowerCase();
      if(/hacked\s*you/.test(blob)) return true;
      if(/officially\s+hacked/.test(blob)) return true;
      if(/handed\s+over\s+to/.test(blob) && /authorit/.test(blob)) return true;
      if(/withheld\s+for\s+privacy\s+llc/.test(blob) && /hack/.test(blob)) return true;
      return false;
    }
    function isAdminHiddenPost(p){
      if(!p) return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg)) return false;
      return tg.indexOf('admin_hidden')>=0;
    }
    window.isAdminHiddenPost=isAdminHiddenPost;
    function clearFeaturedForPost(id){
      id=String(id||'');
      if(!id)return;
      try{setLocalFeatured(id,0)}catch(e){}
      try{
        var m=getFeaturedSnaps();
        if(m[id]){delete m[id];localStorage.setItem('rs_featured_posts',JSON.stringify(m))}
      }catch(e){}
      try{
        if(window.__pinBoard) window.__pinBoard=(window.__pinBoard||[]).filter(function(p){return String(p.id)!==id});
      }catch(e){}
      try{
        (posts||[]).forEach(function(p){if(String(p.id)===id)p.featuredUntil=0});
        (normalFeedPosts||[]).forEach(function(p){if(String(p.id)===id)p.featuredUntil=0});
      }catch(e){}
    }
    function purgeBlockedPins(){
      var removed=0;
      try{
        var snaps=getFeaturedSnaps();
        Object.keys(snaps||{}).forEach(function(id){
          var s=snaps[id];
          if(!s)return;
          if(isDeletedId(id)||isBlockedPinContent(s)||(s.featuredUntil||0)<Date.now()){
            delete snaps[id];
            try{setLocalFeatured(id,0)}catch(e){}
            removed++;
          }
        });
        localStorage.setItem('rs_featured_posts',JSON.stringify(snaps));
      }catch(e){}
      try{
        var loc=getLocalFeatured();
        Object.keys(loc||{}).forEach(function(id){
          if(isDeletedId(id)||Number(loc[id]||0)<Date.now()){delete loc[id];removed++}
        });
        localStorage.setItem('rs_featured',JSON.stringify(loc));
      }catch(e){}
      try{
        window.__pinBoard=(window.__pinBoard||[]).filter(function(p){
          if(!p)return false;
          if(isDeletedId(p.id)||isBlockedPinContent(p)||(p.featuredUntil||0)<Date.now()){removed++;return false}
          return true;
        });
      }catch(e){}
      return removed;
    }
    async function clearAllFeaturedPins(){
      if(!isSiteAdmin()){toast('Admin only');return}
      if(!confirm('Clear ALL featured / pinned posts for everyone on this device + unpin via API?'))return;
      var ids={};
      try{Object.keys(getFeaturedSnaps()||{}).forEach(function(id){ids[id]=1})}catch(e){}
      try{Object.keys(getLocalFeatured()||{}).forEach(function(id){ids[id]=1})}catch(e){}
      try{(window.__pinBoard||[]).forEach(function(p){if(p&&p.id)ids[String(p.id)]=1})}catch(e){}
      try{(posts||[]).forEach(function(p){if(p&&postFeaturedUntil(p)>Date.now())ids[String(p.id)]=1})}catch(e){}
      var snapsBefore=getFeaturedSnaps()||{};
      var boardBefore=(window.__pinBoard||[]).slice();
      var abuseIds={};
      Object.keys(ids).forEach(function(id){
        var sample=snapsBefore[id]||boardBefore.find(function(p){return String(p.id)===String(id)})||null;
        if(sample&&isBlockedPinContent(sample)){ abuseIds[id]=1; markDeleted(id); }
        clearFeaturedForPost(id);
      });
      try{localStorage.setItem('rs_featured_posts','{}')}catch(e){}
      try{localStorage.setItem('rs_featured','{}')}catch(e){}
      window.__pinBoard=[];
      var list=Object.keys(ids);
      for(var i=0;i<list.length;i++){
        try{await patchCfPost(list[i],{featured_until:0})}catch(e){}
        try{if(sb) await sb.from('posts').update({featured_until:null}).eq('id',list[i])}catch(e){}
        if(abuseIds[list[i]]){ try{await deleteCfPost(list[i])}catch(e){} }
      }
      try{purgeBlockedPins()}catch(e){}
      try{renderPosts()}catch(e){}
      toast('Pins cleared ('+list.length+')');
    }
    window.clearAllFeaturedPins=clearAllFeaturedPins;
    window.purgeBlockedPins=purgeBlockedPins;
    function saveFeaturedSnap(post, until){
      if(!post)return;
      if(isBlockedPinContent(post)||isDeletedId(post.id)) return;
      var m=getFeaturedSnaps();
      var imgs=post.images&&post.images.length?post.images:(post.image?[post.image]:[]);
      m[String(post.id)]={
        id:post.id,user:post.user,title:post.title||'Pinned',desc:post.desc||'',
        tags:post.tags||[],created:post.created||Date.now(),expires:post.expires||0,
        views:post.views||0,likes:post.likes||0,image:post.image||(imgs[0]||''),images:imgs,
        featuredUntil:until||postFeaturedUntil(post),savesCount:post.savesCount||0,
        downloadsCount:post.downloadsCount||0,reactions:post.reactions||{},
        extensions:Number(post.extensions||0)||0,
        extendAmount:(function(){var n=0;try{n=typeof postExtendMinutes==='function'?postExtendMinutes(post):0}catch(e){n=0}if(!(n>0))n=Number(post.extendAmount)||0;return n>0?n:360})()
      };
      localStorage.setItem('rs_featured_posts',JSON.stringify(m));
    }
    function setLocalFeatured(id, until){
      var m=getLocalFeatured();
      if(until && until>Date.now())m[String(id)]=until; else delete m[String(id)];
      localStorage.setItem('rs_featured',JSON.stringify(m));
    }
    function getPinUntil(pOrId){
      // Single source of truth for Spotlight pin expiry across feed / search / snaps / pin board.
      var id='', p=null;
      if(pOrId && typeof pOrId==='object'){ p=pOrId; id=String(p.id||''); }
      else id=String(pOrId||'');
      if(!id || (typeof isDeletedId==='function' && isDeletedId(id))) return 0;
      if(p && typeof isBlockedPinContent==='function' && isBlockedPinContent(p)) return 0;
      if(!p){
        try{p=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
        try{if(!p)p=(posts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
        try{if(!p)p=(normalFeedPosts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
      }
      var until=0;
      try{until=Math.max(until, Number(p&&p.featuredUntil)||0)}catch(e){}
      try{until=Math.max(until, Number(getLocalFeatured()[id])||0)}catch(e){}
      try{
        var snap=getFeaturedSnaps()[id];
        if(snap) until=Math.max(until, Number(snap.featuredUntil)||0);
      }catch(e){}
      try{
        (window.__pinBoard||[]).forEach(function(row){
          if(row && String(row.id)===id) until=Math.max(until, Number(row.featuredUntil)||0);
        });
      }catch(e){}
      // Featured-profile badge must NOT invent a pin window. Only real featured_until /
      // pin-board / local admin pins count — otherwise UNPIN cannot stick for those users.
      try{
        if(FEATURED_PROFILE_AUTO_PIN){
          var who=(p&&(p.user||p.username))||'';
          if(!who){
            try{
              var s2=getFeaturedSnaps()[id];
              if(s2) who=s2.user||s2.username||'';
            }catch(e){}
          }
          if(!who){
            try{
              (window.__pinBoard||[]).forEach(function(row){
                if(row && String(row.id)===id) who=row.user||row.username||who;
              });
            }catch(e){}
          }
          if(who && typeof isFeaturedProfile==='function' && isFeaturedProfile(who)){
            until=Math.max(until, Date.now()+FEATURED_PROFILE_PIN_MS);
          }
        }
      }catch(e){}
      return until>Date.now()?until:0;
    }
    function hydratePinnedPost(p){
      // Merge live feed fields onto pin stubs so Spotlight cards keep real exposure timers.
      // Being Pinned must never wipe Extend expiry, remaining time, or extend counts.
      if(!p||p.id==null)return p;
      var id=String(p.id);
      var live=null;
      try{live=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!live){
        try{live=(posts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
      }
      if(!live){
        try{live=(normalFeedPosts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
      }
      var snap=null;
      try{snap=getFeaturedSnaps()[id]||null}catch(e){}
      var pinRow=null;
      try{
        (window.__pinBoard||[]).forEach(function(row){
          if(row && String(row.id)===id) pinRow=row;
        });
      }catch(e){}
      var mapExp=0, mapExt=0;
      try{
        var em=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};
        if(em[id]){
          mapExp=Number(em[id].expires)||0;
          mapExt=Number(em[id].extensions)||0;
        }
      }catch(e){}
      // Live post first, then enrich — stub zeros must not erase real Extend fields.
      var out=Object.assign({}, p||{}, live||{});
      if(live&&live.id!=null) out.id=live.id;
      else out.id=p.id;
      var pinUntil=getPinUntil(out);
      if(pinUntil) out.featuredUntil=pinUntil;
      var liveExp=Number(live&&live.expires)||0;
      var snapExp=Number(snap&&snap.expires)||0;
      var pinExp=Number(pinRow&&pinRow.expires)||0;
      var stubExp=Number(p&&p.expires)||0;
      out.expires=Math.max(Number(out.expires)||0, liveExp, snapExp, pinExp, stubExp, mapExp);
      out.extensions=Math.max(
        Number(out.extensions)||0,
        Number(live&&live.extensions)||0,
        Number(snap&&snap.extensions)||0,
        Number(pinRow&&pinRow.extensions)||0,
        Number(p&&p.extensions)||0,
        mapExt
      );
      var amt=Number(live&&live.extendAmount)||Number(snap&&snap.extendAmount)||Number(pinRow&&pinRow.extendAmount)||Number(p&&p.extendAmount)||0;
      if(amt) out.extendAmount=amt;
      if(live){
        if(live.image && !out.image) out.image=live.image;
        if(live.images&&live.images.length) out.images=live.images;
        if(live.title) out.title=live.title;
        if(live.user) out.user=live.user;
        if(live.desc!=null && out.desc==null) out.desc=live.desc;
        if(live.tags&&live.tags.length) out.tags=live.tags;
      } else if(snap){
        if(snap.image && !out.image) out.image=snap.image;
        if(snap.images&&snap.images.length && !(out.images&&out.images.length)) out.images=snap.images;
      }
      return out;
    }
    function postFeaturedUntil(p){
      if(!p||isDeletedId(p.id)||isBlockedPinContent(p)) return 0;
      return getPinUntil(p);
    }
    function isFeatured(p){return postFeaturedUntil(p)>Date.now()}
    window.getPinUntil=getPinUntil;
    window.hydratePinnedPost=hydratePinnedPost;
    function getPhotoMax(){ return 5; }
    function profileGalleryPostHtml(p, isOwner){
      var imgs=p.images&&p.images.length?p.images:parseImages(p.image);
      imgs=(imgs||[]).slice(0,5);
      var pid=String(p.id);
      var trackId='pg-track-'+pid, dotsId='pg-dots-'+pid, counterId='pg-counter-'+pid;
      var tags=p.tags||[]; if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      var desc=esc(typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.desc||''):(p.desc||''));
      var title=esc(p.title||'');
      var isVid=false;
      try{isVid=!!(typeof isVideoPost==='function'&&isVideoPost(p))}catch(eV){isVid=false}
      var slides=imgs.map(function(src,i){return '<div class="pg-slide"><img src="'+src+'" alt="" draggable="false" onclick="event.stopPropagation();openDetail('+jsId(p.id)+')" data-pid="'+pid+'" data-i="'+i+'"/></div>'}).join('');
      if(!slides){
        slides='<div class="pg-slide" onclick="event.stopPropagation();openDetail('+jsId(p.id)+')" style="color:#777;font-size:12px;font-weight:700">'+(isVid?'▶ Video':'No media')+'</div>';
      }
      var dots=imgs.length>1?'<div class="pg-dots" id="'+dotsId+'">'+imgs.map(function(_,i){return '<span class="pg-dot'+(i===0?' on':'')+'"></span>'}).join('')+'</div>':'';
      var nav=imgs.length>1?'<button class="pg-arrow pg-prev" type="button" onclick="profileGalleryStep('+jsId(pid)+',-1,event)">‹</button><button class="pg-arrow pg-next" type="button" onclick="profileGalleryStep('+jsId(pid)+',1,event)">›</button>':'';
      var tagHtml=tags.filter(function(t){return t!=='profile_gallery'&&t!=='profile_only'&&t!=='generated_id'&&t!=='normal_feed'}).slice(0,3).map(function(t){return '<span class="tag">#'+esc(t)+'</span>'}).join('');
      var own=!!isOwner;
      try{if(!own&&typeof canDeletePostAsOwner==='function') own=!!canDeletePostAsOwner(p)}catch(eO){}
      // Admin menu only for owner — visitors never see delete/admin controls on the profile gallery.
      var adminMenu=own
        ?('<div class="pg-admin-wrap">'
          +'<button class="pg-admin-btn" type="button" aria-label="Post options" onclick="togglePgAdminMenu(this,event)">⋮</button>'
          +'<div class="pg-admin-menu">'
          +'<button type="button" onclick="event.stopPropagation();openRemove('+jsId(p.id)+')">🗑 Delete</button>'
          +'</div></div>')
        :'';
      var rem=0, timerHtml='';
      try{
        var expMs=Number(p.expires)||0;
        if(expMs>Date.now()){
          rem=expMs-Date.now();
          timerHtml='<span class="pg-timer"><i class="neon-ico ico-hourglass st-ico"></i>'+fmt(rem)+'</span>';
        }
      }catch(eT){}
      var safeCount=imgs.length;
      var typeBadge='<span class="pg-type-badge'+(isVid?' video':'')+'">'+(isVid?'▶ Video':'Photo')+'</span>';
      var html='<article class="profile-gallery-post" id="pg-post-'+pid+'">'
        +adminMenu
        +'<div class="pg-carousel" data-pgid="'+pid+'" data-index="0" onclick="openDetail('+jsId(p.id)+')">'
        +typeBadge
        +'<div class="pg-track" id="'+trackId+'">'+slides+'</div>'
        +(safeCount>1?'<div class="pg-counter" id="'+counterId+'">1 / '+safeCount+'</div>':'')+nav+'</div>'
        +dots
        +'<div class="pg-body">'
        +(title?'<div class="pg-title">'+title+'</div>':'')
        +(desc&&!title?'<div class="pg-desc">'+desc+'</div>':'')
        +(tagHtml?'<div class="pg-tags">'+tagHtml+'</div>':'')
        +'<div class="pg-stats"><span>👀 '+displayViews(p.views)+'</span><span>❤️ '+(p.likes||0)+'</span>'+(timerHtml||'<span class="pg-time">'+ago(p.created)+'</span>')+'</div>'
        +'</div></article>';
      return html;
    }
    function profileGalleryStep(id,dir,ev){
      if(ev)ev.stopPropagation();
      var post=posts.find(function(p){return String(p.id)===String(id)});
      var card=document.getElementById('pg-post-'+id); if(!card||!post)return;
      var imgs=post.images&&post.images.length?post.images:parseImages(post.image); imgs=(imgs||[]).slice(0,3); if(imgs.length<2)return;
      var carousel=card.querySelector('.pg-carousel'),track=document.getElementById('pg-track-'+id); if(!carousel||!track)return;
      var idx=parseInt(carousel.getAttribute('data-index')||'0',10)||0;
      idx=(idx+dir+imgs.length)%imgs.length;
      carousel.setAttribute('data-index',String(idx));
      track.style.transform='translateX('+(-idx*100)+'%)';
      var c=document.getElementById('pg-counter-'+id); if(c)c.textContent=(idx+1)+' / '+imgs.length;
      var dots=card.querySelectorAll('.pg-dot'); dots.forEach(function(d,i){d.classList.toggle('on',i===idx)});
    }
    function setupProfileGallerySwipe(card,id){
      if(!card||card._pgSwipe)return; card._pgSwipe=1;
      var carousel=card.querySelector('.pg-carousel'); if(!carousel)return;
      var startX=0,startY=0;
      // Require a clearly horizontal gesture so vertical scroll never flips photos.
      carousel.addEventListener('touchstart',function(e){
        if(e.touches&&e.touches[0]){startX=e.touches[0].clientX;startY=e.touches[0].clientY}
      },{passive:true});
      carousel.addEventListener('touchend',function(e){
        if(!e.changedTouches||!e.changedTouches[0])return;
        var dx=e.changedTouches[0].clientX-startX;
        var dy=e.changedTouches[0].clientY-startY;
        if(Math.abs(dx)<48 || Math.abs(dx)<Math.abs(dy)*1.6)return;
        profileGalleryStep(id,dx<0?1:-1);
      },{passive:true});
    }
    function setupProfileGallerySwipes(){document.querySelectorAll('.profile-gallery-post').forEach(function(card){setupProfileGallerySwipe(card,card.id.replace('pg-post-',''))})}

    function neonChip(kind, val){
      var ico={views:'ico-views',likes:'ico-likes',extends:'ico-hourglass',comments:'ico-comments',saves:'ico-saves',downloads:'ico-downloads',time:'ico-hourglass'}[kind]||'ico-time';
      return '<span class="st-chip st-'+kind+'"><i class="neon-ico '+ico+' st-ico"></i>'+val+'</span>';
    }
    function hourTimerHtml(exp, rem){
      var hot=rem>0 && rem<4*3600000;
      var cls='timer '+(hot?'hot':'long');
      return '<div class="'+cls+'" data-exp="'+exp+'"><i class="neon-ico ico-hourglass st-ico"></i><span class="t-val">'+fmt(rem)+'</span></div>';
    }
    
    function postCardActionButtons(p, permanent, already, alreadyCd){
      // Permanent / no timer → Hot only. Active timer → Extend.
      // Timed videos → Extend + Hot (timer must not block Hot on video posts).
      // Game proofs → Extend only (never Fire / Hot), with the selected amount.
      // Delete is detail-only — never render on feed/Wall cards.
      var isGameCard=false;
      try{isGameCard=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}catch(e){isGameCard=false}
      if(!isGameCard){
        try{isGameCard=typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)}catch(e2){isGameCard=false}
      }
      var hasTimer = (typeof postShowsExtendAction === 'function')
        ? postShowsExtendAction(p)
        : ((typeof postHasActiveTimer === 'function')
          ? postHasActiveTimer(p)
          : (!!(Number(p && p.expires || 0) > Date.now())));
      var isVid = false;
      try{isVid = !!(p && (p._kind==='video' || (typeof isVideoPost==='function' && isVideoPost(p))))}catch(e){isVid=false}
      var hotOn = (typeof iAlreadyHotted === 'function' && iAlreadyHotted(p.id));
      var hotN = (typeof postHotCount === 'function' ? postHotCount(p) : 0) || 0;
      var hotBtn = '<button class="btn btn-hot' + (hotOn ? ' on' : '') + '" type="button" ' + (hotOn ? 'disabled' : '') +
        ' data-nf-act="hot" data-nf-id="' + String(p.id).replace(/"/g, '') +
        '" onclick="event.stopPropagation();hotBumpWall(' + jsId(p.id) + ',{allowAnon:true,skipTimer:true})">🔥 Hot' + (hotN ? (' · ' + hotN) : '') + '</button>';
      // Comment lives on the post detail view only — do not render on feed/Wall cards.
      if(!hasTimer && !isGameCard){
        return hotBtn;
      }
      // Hours only — publisher-configured extend amount (ext_N / extend_amount). No extension count.
      var extAmt = (typeof postExtendMinutes === 'function' ? postExtendMinutes(p) : (Number(p.extendAmount) || 360));
      var label = already
        ? ('Extended <span class="ext-cd">' + fmtExtendCountdown(alreadyCd) + '</span>')
        : ('⏱ +' + fmtMin(extAmt));
      var extBtn = '<button class="btn btn-extend' + (already ? ' is-cooling' : '') +
        '" type="button" data-nf-act="extend" data-nf-id="' + String(p.id).replace(/"/g, '') + '" data-pid="' + String(p.id).replace(/"/g, '') + '" ' +
        (already ? 'disabled aria-disabled="true"' : '') +
        ' onclick="event.preventDefault();event.stopPropagation();if(event.stopImmediatePropagation)event.stopImmediatePropagation();window.__blockFeedTap=Date.now()+800;window.__suppressDetailOpen=Date.now()+800;window.__suppressModalClose=Date.now()+900;openExtend(' + jsId(p.id) + ')">' + label + '</button>';
      if(isGameCard) return extBtn;
      if(isVid) return extBtn + hotBtn;
      return extBtn;
    }
function postCardHtml(p, compact){
      // Same pin/exposure source as Spotlight — never leave stubs at expires:0 while pinned.
      try{if(typeof hydratePinnedPost==='function') p=hydratePinnedPost(p)}catch(e){}
      var pinUntil=0;
      try{pinUntil=typeof getPinUntil==='function'?getPinUntil(p):(Number(p&&p.featuredUntil)||0)}catch(e){pinUntil=Number(p&&p.featuredUntil)||0}
      var isPin=pinUntil>Date.now();
      var expMs=Number(p&&p.expires)||0;
      var hasExposure=expMs>Date.now();
      // Prefer live exposure countdown; for pin stubs without expiry, show pin remaining.
      var timerExp=hasExposure?expMs:(isPin?pinUntil:expMs);
      var permanent=isProfileOnly(p)||(!hasExposure&&!isPin&&(!expMs||!isFinite(expMs)));
      var rem=permanent?0:(timerExp-Date.now());
      var alreadyCd=0;try{alreadyCd=typeof getLocalExtendCooldown==='function'?getLocalExtendCooldown(p.id):0}catch(e){alreadyCd=0}
      var already=alreadyCd>0;
      var liked=(p.likedBy||[]).indexOf((currentUser&&currentUser.name)||'')>=0;
      var imgs=(p.images&&p.images.length>1)?p.images:mergePostImages(p.image, p.tags, (p.images||[]).concat(extractAlbumMarker(p.desc)));var media;
      if(typeof isVideoPost==='function' && isVideoPost(p)){
        try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(p)}catch(e){}
        var vsrc=(imgs||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||'';
        if(!vsrc){
          var feedCand=p.media_url||p.video||'';
          if(feedCand && typeof isVideoUrl==='function' && isVideoUrl(feedCand)) vsrc=feedCand;
        }
        vsrc=typeof publicMediaUrl==='function'?publicMediaUrl(vsrc):vsrc;
        if(vsrc && typeof isVideoUrl==='function' && !isVideoUrl(vsrc)) vsrc='';
        var poster=typeof videoPosterOf==='function'?videoPosterOf(p,vsrc):(p.poster||p.thumb_url||'');
        if(vsrc) media=typeof lazyVideoHtml==='function'?lazyVideoHtml(vsrc,poster,0,p.id):mediaHtml([vsrc],p.id,false,poster);
        else if(imgs.length) media=mediaHtml(imgs,p.id,false,'',p.title||('Post '+p.id));
        else media=typeof feedMediaPendingHtml==='function'?feedMediaPendingHtml('Video'):'<div class="nf-media-pending-lab">▶ Video</div>';
      } else if(imgs.length){media=mediaHtml(imgs,p.id,false,'',p.title||('Post '+p.id))}
      else if(p._needImg){media=typeof feedMediaPendingHtml==='function'?feedMediaPendingHtml('Loading photo…'):''}
      else {
        // Missing media: compact retry — never a giant solid black card.
        media='<div class="nf-media-missing"><span>Photo unavailable</span>'
          +'<button type="button" class="btn btn-secondary btn-sm" onclick="event.stopPropagation();retryPostImage('+p.id+')">Retry</button></div>';
      }
      var extL=fmtMin(typeof postExtendMinutes==='function'?postExtendMinutes(p):(p.extendAmount||360));
      var uCls=userClickable(p.user)?'post-user clickable':'post-user';
      var uClick=userClickable(p.user)?'data-user="'+String(p.user).replace(/"/g,'')+'" onclick="event.stopPropagation();openUser(this.getAttribute(\'data-user\'))"':'';
      var feat=isFeatured(p)||isPin;
      var rank=getRank(p.id);
      var pinHtml=feat?(typeof pinBadgeHtml==='function'?pinBadgeHtml(p,true):'<div class="pinned-badge">Pinned</div>'):'';
      var rankHtml=(!feat && rank)?'<div class="rank-badge">#'+rank+'</div>':'';
      var pinRow=pinHtml?'<div class="pin-status-row">'+pinHtml+'</div>':'';
      var cls='post'+(compact?' post-compact':'')+(feat?' featured-card':'');
      var saved=isSaved(p.id);
      var displayName=isVerifiedUser(p.user)?nameWithVerified(p.user):('@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user):p.user));
      var myR=getMyReaction(p);
      // Dying warning only for real exposure timers (not pin-only stubs).
      var dying=(!permanent && hasExposure && rem>0 && rem<4*3600000);
      var dyingBar=dying?'<div style="margin:0 8px 8px;background:rgba(255,59,48,.14);border:1px solid rgba(255,59,48,.4);color:#ff8a8a;border-radius:10px;padding:7px 8px;font-size:11px;font-weight:800;text-align:center;display:flex;align-items:center;justify-content:center;gap:6px"><i class="neon-ico ico-hourglass st-ico"></i> '+fmt(rem)+' left · extend or he’s gone</div>':'';
      var timerHtml=permanent?'':hourTimerHtml(timerExp,rem);
      // Mark pin-driven timers so updateTimers can keep Spotlight labels in sync.
      if(timerHtml && isPin && !hasExposure){
        timerHtml=timerHtml.replace('class="timer','class="timer pin-timer').replace('data-exp="','data-pin-timer="1" data-exp="');
      }
      var perma=(typeof postPath==='function'?postPath(p.id):('/post/'+encodeURIComponent(String(p.id))));
      var safeCardTitle=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.title||''):(p.title||'');
      var safeCardDesc=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.desc||''):(p.desc||'');
      var titleLink='<a class="post-permalink" href="'+esc(perma)+'" onclick="event.preventDefault();event.stopPropagation();openDetail('+jsId(p.id)+')">'+esc(safeCardTitle)+'</a>';
      // Game badge must NOT live inside .post-user — compact Feed ellipsizes that cell and hides it.
      // Place it in the header end (top-right) with the timer so it stays visible on 2-col cards.
      var gameBadge='';
      try{gameBadge=typeof gameOriginBadgeHtml==='function'?gameOriginBadgeHtml(p)||'':''}catch(e){gameBadge=''}
      var typeBadge='';
      try{
        if(!gameBadge && typeof wallCategoryBadgeHtml==='function') typeBadge=wallCategoryBadgeHtml(p)||'';
      }catch(e){}
      var headEnd=(gameBadge||timerHtml)
        ? ('<div class="post-h-end">'+(gameBadge||'')+(timerHtml||'')+'</div>')
        : '';
      // Compact Feed: media first so progressive paint shows thumbs/shimmer, not a text wall.
      var headHtml='<div class="post-h" onclick="openDetail('+jsId(p.id)+')"><div class="av">'+avatarHtml(p.user)+'</div><div class="post-meta"><div class="'+uCls+'" '+uClick+'>'+displayName+typeBadge+'</div><div class="post-time">'+ago(p.created)+'</div></div>'+headEnd+'</div>';
      var bodyHtml='<div class="post-b" onclick="openDetail('+jsId(p.id)+')"><div class="post-title">'+titleLink+(genderLabel(postGender(p))?' <span class="post-gender">'+genderLabel(postGender(p))+'</span>':'')+'</div>'+(compact?'':'<div class="post-desc">'+esc(safeCardDesc)+'</div><div class="tags">'+publicTags(p.tags).map(function(t){return '<span class="tag">#'+t+'</span>'}).join('')+'</div>')+'</div>';
      var mediaHtmlBlock=pinRow+'<div class="post-media" onclick="openDetail('+jsId(p.id)+')">'+rankHtml+media+'</div>';
      var footHtml=dyingBar+'<div class="post-stats">'+neonChip('views','<span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+displayViews(p.views)+'</span>')+neonChip('likes','<span data-likes-id="'+String(p.id).replace(/"/g,'')+'">'+(p.likes||0)+'</span>')+neonChip('extends',p.extensions||0)+neonChip('saves',postSaveCount(p))+neonChip('downloads',postDlCount(p))+'</div>'+reactBarHtml(p)+'<div class="post-actions"><button class="btn btn-like'+(myR?' liked':'')+'" type="button" onclick="event.stopPropagation();quickLike('+jsId(p.id)+',event)">'+(myR||'❤️')+' Like</button>'+postCardActionButtons(p, permanent && !isPin, already, alreadyCd)+'</div>';
      var mid=compact ? (mediaHtmlBlock+bodyHtml) : (bodyHtml+mediaHtmlBlock);
      return '<article class="'+cls+'" data-pid="'+String(p.id).replace(/"/g,'')+'"'+(isPin?' data-pin-until="'+pinUntil+'"':'')+'>'+headHtml+mid+footHtml+'</article>';
    }
    
    function featCarouselGo(to, smooth){
      var box=document.getElementById('feat-carousel');
      if(!box)return;
      var track=box.querySelector('.feat-track')||box;
      var slides=box.querySelectorAll('.feat-slide');
      var n=slides.length;
      if(!n)return;
      var i=Math.max(0,Math.min(n-1, to|0));
      window.__featIndex=i;
      if(track && track.classList && track.classList.contains('feat-track')){
        var featWide=false;
        try{featWide=window.matchMedia&&window.matchMedia('(min-width:900px)').matches}catch(eW){featWide=false}
        if(featWide){
          track.style.transition='none';
          track.style.transform='none';
          var wideSlide=slides[i];
          if(wideSlide){
            var wideLeft=0;
            try{wideLeft=wideSlide.offsetLeft}catch(eLeft){wideLeft=0}
            try{box.scrollTo({left:wideLeft, behavior:smooth?'smooth':'auto'})}
            catch(eScroll){try{box.scrollLeft=wideLeft}catch(eScroll2){}}
          }
        }else{
        if(!smooth) track.style.transition='none';
        track.style.transform='translate3d('+(-i*100)+'%,0,0)';
        if(!smooth){
          // Force reflow then restore transition so later arrow taps still animate.
          try{void track.offsetWidth}catch(e){}
          track.style.transition='';
        }
        }
      }
      document.querySelectorAll('#featured-slot .feat-dot').forEach(function(d,j){d.classList.toggle('on',j===i)});
      var prev=document.getElementById('feat-prev');
      var next=document.getElementById('feat-next');
      if(prev){ prev.hidden=n<2; prev.setAttribute('aria-hidden', n<2?'true':'false'); prev.disabled=i<=0; prev.style.opacity=i<=0?.35:1; }
      if(next){ next.hidden=n<2; next.setAttribute('aria-hidden', n<2?'true':'false'); next.disabled=i>=n-1; next.style.opacity=i>=n-1?.35:1; }
      try{
        var lab=slides[i]&&slides[i].querySelector('.featured-label');
        if(lab && n>1){
          var base=String(lab.textContent||'').replace(/\s·\s\d+\/\d+\s*$/,'');
          lab.textContent=base+' · '+(i+1)+'/'+n;
        }
      }catch(e){}
    }
    function featCarouselStep(dir, ev){
      if(ev){try{ev.preventDefault();ev.stopPropagation()}catch(e){}}
      var cur=Number(window.__featIndex)||0;
      featCarouselGo(cur+(dir|0), true);
      // Block only accidental post opens — do NOT set __featSwipeUntil here,
      // or the next arrow tap gets swallowed by the carousel click guard.
      try{
        window.__blockFeedTap=Date.now()+350;
        window.__suppressAutoOpenPost=Date.now()+350;
      }catch(e){}
    }
    window.featCarouselGo=featCarouselGo;
    window.featCarouselStep=featCarouselStep;
    function setupFeatCarousel(){
      var box=document.getElementById('feat-carousel');
      if(!box)return;
      // Migrate legacy scroll-snap markup → transform track + arrows.
      var slides=[].slice.call(box.querySelectorAll('.feat-slide'));
      var n=slides.length;
      var track=box.querySelector('.feat-track');
      if(!track){
        track=document.createElement('div');
        track.className='feat-track';
        slides.forEach(function(s){track.appendChild(s)});
        box.appendChild(track);
      }
      if(!document.getElementById('feat-prev') && n>1){
        var prev=document.createElement('button');
        prev.type='button'; prev.id='feat-prev'; prev.className='feat-nav feat-prev';
        prev.setAttribute('aria-label','Previous pinned post');
        prev.textContent='‹';
        prev.onclick=function(e){featCarouselStep(-1,e)};
        var next=document.createElement('button');
        next.type='button'; next.id='feat-next'; next.className='feat-nav feat-next';
        next.setAttribute('aria-label','Next pinned post');
        next.textContent='›';
        next.onclick=function(e){featCarouselStep(1,e)};
        box.appendChild(prev); box.appendChild(next);
      }
      // Phone keeps the transform carousel (overflow hidden). Desktop scrolls sideways.
      var featWideNow=false;
      try{featWideNow=window.matchMedia&&window.matchMedia('(min-width:900px)').matches}catch(eWide){featWideNow=false}
      if(!featWideNow){
        try{box.scrollLeft=0}catch(e){}
        box.style.overflowX='hidden';
      }else{
        box.style.overflowX='auto';
        box.style.overflowY='hidden';
      }
      if(!box._feat){
        box._feat=1;
        box.addEventListener('scroll',function(){
          var wide=false;
          try{wide=window.matchMedia&&window.matchMedia('(min-width:900px)').matches}catch(eW){wide=false}
          if(!wide)return;
          var live=box.querySelectorAll('.feat-slide');
          var best=0,bestD=1e9,sLeft=box.scrollLeft||0;
          for(var si=0;si<live.length;si++){
            var dist=Math.abs((live[si].offsetLeft||0)-sLeft);
            if(dist<bestD){bestD=dist;best=si}
          }
          window.__featIndex=best;
          var prevB=document.getElementById('feat-prev');
          var nextB=document.getElementById('feat-next');
          var last=Math.max(0,live.length-1);
          if(prevB){prevB.disabled=best<=0;prevB.style.opacity=best<=0?.35:1}
          if(nextB){nextB.disabled=best>=last;nextB.style.opacity=best>=last?.35:1}
        },{passive:true});
        var sx=0,sy=0,axis='',moved=false;
        // Optional intentional swipe — only when horizontal clearly dominates.
        // Vertical page scroll never advances slides.
        box.addEventListener('touchstart',function(e){
          if(!e.touches||!e.touches[0])return;
          sx=e.touches[0].clientX;sy=e.touches[0].clientY;axis='';moved=false;
        },{passive:true});
        box.addEventListener('touchmove',function(e){
          if(!e.touches||!e.touches[0]||n<2)return;
          var dx=e.touches[0].clientX-sx, dy=e.touches[0].clientY-sy;
          if(!axis && (Math.abs(dx)>12||Math.abs(dy)>12)){
            axis=Math.abs(dx)>Math.abs(dy)*1.6?'x':'y';
          }
          if(axis==='x'){
            moved=true;
            // Do not call preventDefault — keep scroll free; we only step on touchend.
          }
        },{passive:true});
        box.addEventListener('touchend',function(e){
          if(axis!=='x'||n<2)return;
          var x=(e.changedTouches&&e.changedTouches[0])?e.changedTouches[0].clientX:sx;
          var y=(e.changedTouches&&e.changedTouches[0])?e.changedTouches[0].clientY:sy;
          var dx=x-sx, dy=y-sy;
          if(Math.abs(dx)<48 || Math.abs(dx)<Math.abs(dy)*1.6)return;
          if(moved){
            try{
              window.__blockFeedTap=Date.now()+350;
              window.__suppressAutoOpenPost=Date.now()+350;
              window.__featSwipeUntil=Date.now()+450;
            }catch(err){}
          }
          if(dx<-48) featCarouselGo((Number(window.__featIndex)||0)+1,true);
          else if(dx>48) featCarouselGo((Number(window.__featIndex)||0)-1,true);
        },{passive:true});
        box.addEventListener('click',function(e){
          // Never block arrow / dot navigation — only accidental card opens after a swipe.
          var t=e.target;
          if(t && t.closest && t.closest('.feat-nav,.feat-prev,.feat-next,.feat-dot,.feat-dots')) return;
          if(moved || (window.__featSwipeUntil && Date.now()<window.__featSwipeUntil)){
            e.stopPropagation();e.preventDefault();moved=false;
            return;
          }
        },true);
      }
      document.querySelectorAll('#featured-slot .feat-dot').forEach(function(d){
        d.onclick=function(ev){
          ev.stopPropagation();
          featCarouselGo(parseInt(d.getAttribute('data-fi')||'0',10)||0,true);
        };
      });
      featCarouselGo(Math.min(window.__featIndex||0, Math.max(0,n-1)), false);
    }

    function isExtendFeedActive(){
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        return pid==='panel-feed'||pid==='panel-extended'||pid==='';
      }catch(e){return true}
    }
    function feedNearEnd(){
      var y=window.pageYOffset||document.documentElement.scrollTop||document.body.scrollTop||0;
      var h=window.innerHeight||800;
      var doc=Math.max(
        document.documentElement.scrollHeight||0,
        document.body.scrollHeight||0,
        (document.scrollingElement&&document.scrollingElement.scrollHeight)||0
      );
      return y+h>=doc-900;
    }
    function appendFeedPage(){
      if(window.__feedInfBusy)return;
      // Cooldown prevents IntersectionObserver re-entry from painting dozens of
      // pages in one turn (freezes Safari / blocks bottom-nav taps).
      var now=Date.now();
      if(window.__feedInfAt && now-window.__feedInfAt<240)return;
      if(!isExtendFeedActive())return;
      var rest=window.__feedRest||[];
      var shown=Number(window.__feedShown)||0;
      if(shown>=rest.length){
        try{if(typeof loadMoreExtendFeed==='function') loadMoreExtendFeed()}catch(e){}
        return;
      }
      window.__feedInfBusy=true;
      window.__feedInfAt=now;
      try{
        if(window.__feedIO){try{window.__feedIO.disconnect()}catch(e){}}
        var next=Math.min(rest.length, shown+36);
        window.__feedShown=next;
        var box=document.getElementById('posts-container');
        if(!box)return;
        var old=document.getElementById('feed-more-sentinel');
        if(old){try{old.remove()}catch(e){try{old.parentNode&&old.parentNode.removeChild(old)}catch(e2){}}}
        var extra=rest.slice(shown, next).map(function(p){
          try{return postCardHtml(p,true)}catch(err){return ''}
        }).join('');
        if(extra) box.insertAdjacentHTML('beforeend', extra);
        if(next<rest.length || !window.__feedNetDone){
          box.insertAdjacentHTML('beforeend', '<div id="feed-more-sentinel" style="grid-column:1/-1;padding:16px 0 28px;text-align:center;color:var(--muted);font-size:12px">Loading more…</div>');
        }
        // Keep soft-paint signature in sync so the next loadPosts poll does not remount.
        try{
          var feedSig=[String(currentFilter||'new'), String(typeof feedSearchQuery!=='undefined'?feedSearchQuery:''), String(feedGenderFilter||'all')].join('|');
          var paintIds=rest.slice(0,next).map(function(p){return String(p&&p.id)}).join(',');
          window.__feedPaintIds=paintIds;
          window.__feedPaintSig=feedSig+'#'+paintIds+'#'+next;
        }catch(e){}
        try{updateTimers()}catch(e){}
        try{warmVisibleLazyVideos(box)}catch(e){}
        try{bindImpressions('feed', box)}catch(e){}
        // Re-arm observer on the next tick so Safari cannot recurse synchronously.
        setTimeout(function(){try{observeFeedSentinel()}catch(e){}},120);
      }finally{
        window.__feedInfBusy=false;
      }
    }
    function observeFeedSentinel(){
      var sent=document.getElementById('feed-more-sentinel');
      if(!sent)return;
      if(window.__feedIO){try{window.__feedIO.disconnect()}catch(e){}}
      if(!window.IntersectionObserver){
        sent.onclick=function(){appendFeedPage()};
        return;
      }
      // root:null = viewport (document scroll). Do not bind to a nested overflow box.
      window.__feedIO=new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if(en.isIntersecting) appendFeedPage();
        });
      },{root:null,rootMargin:'480px 0px',threshold:0.01});
      window.__feedIO.observe(sent);
    }
    function bindFeedInfinite(){
      function onScrollMore(){
        if(!isExtendFeedActive())return;
        if(window.__feedScrollTick)return;
        window.__feedScrollTick=true;
        requestAnimationFrame(function(){
          window.__feedScrollTick=false;
          if(feedNearEnd()) appendFeedPage();
        });
      }
      if(!window.__feedInfBound){
        window.__feedInfBound=true;
        window.addEventListener('scroll',onScrollMore,{passive:true});
        // iOS Safari sometimes stalls window scroll callbacks during rubber-banding;
        // touchmove near the end is a cheap backup that still does not call preventDefault.
        document.addEventListener('touchmove',function(){
          if(!isExtendFeedActive())return;
          if(feedNearEnd()) onScrollMore();
        },{passive:true});
      }
      try{observeFeedSentinel()}catch(e){}
      // One deferred top-up only — never a tight 0ms loop that paints the whole feed at once.
      try{
        if(feedNearEnd() && !window.__feedKickAt){
          window.__feedKickAt=Date.now();
          setTimeout(function(){
            window.__feedKickAt=0;
            try{if(isExtendFeedActive() && feedNearEnd()) appendFeedPage()}catch(e){}
          },200);
        }
      }catch(e){}
    }
    async function loadMoreExtendFeed(){
      if(window.__feedNetBusy || window.__feedNetDone)return;
      var have=(posts||[]).length;
      if(have>=240){window.__feedNetDone=true;return}
      window.__feedNetBusy=true;
      var sent=document.getElementById('feed-more-sentinel');
      if(sent) sent.textContent='Loading more…';
      try{
        var want=Math.min(240, Math.max(160, have+80));
        var rows=await Promise.resolve(fetchCfFeed('', want)).catch(function(){return[]});
        rows=rows||[];
        var before=have;
        var seen={};
        (posts||[]).forEach(function(p){if(p&&p.id!=null)seen[String(p.id)]=1});
        var added=0;
        rows.forEach(function(r){
          if(!r||r.id==null||seen[String(r.id)]||(typeof isDeletedId==='function'&&isDeletedId(r.id)))return;
          seen[String(r.id)]=1;
          posts.push(r);
          added++;
        });
        if(added<=0 || (posts||[]).length<=before){
          window.__feedNetDone=true;
          if(sent){
            if((window.__feedShown||0)>=(window.__feedRest||[]).length){
              try{sent.remove()}catch(e){}
            }else sent.textContent='Loading more…';
          }
          return;
        }
        // Expand in-memory rest without wiping scrolled cards (soft paint + append).
        try{saveFeedScroll()}catch(e){}
        try{renderPosts()}catch(e){}
        try{
          if((Number(window.__feedShown)||0)<(window.__feedRest||[]).length) appendFeedPage();
        }catch(e){}
        try{restoreFeedScroll()}catch(e){}
      }catch(e){
        console.warn('loadMoreExtendFeed',e);
        if(sent){
          sent.innerHTML='Could not load more. <button class="btn btn-secondary btn-sm" type="button" id="feed-retry-more">Retry</button>';
          var btn=document.getElementById('feed-retry-more');
          if(btn) btn.onclick=function(){window.__feedNetDone=false;loadMoreExtendFeed()};
        }
      }finally{
        window.__feedNetBusy=false;
      }
    }
    window.loadMoreExtendFeed=loadMoreExtendFeed;
    window.appendFeedPage=appendFeedPage;
    function isAdminHot(p){
      if(!p)return false;
      if(p.adminHot===true||p.admin_hot===true||p.isHot===true) return true;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))return false;
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'').toLowerCase();
        if(t==='admin_hot'||t==='hot_admin'||t==='is_hot'||t==='hot_flag') return true;
      }
      return false;
    }
    function postEngagementScore(p){
      if(!p)return 0;
      var likes=Number(p.likes||p.likes_count||0)||0;
      var views=Number(p.views||0)||0;
      var comments=Number(p.commentCount||p.comments||0)||0;
      var extN=Number(p.extensions||0)||0;
      var hotN=(typeof postHotCount==='function'?postHotCount(p):Number(p.hotCount||0))||0;
      return likes*8 + comments*12 + Math.log10(1+views)*6 + extN*5 + hotN*10;
    }
    function homeFeedRank(p){
      var now=Date.now();
      var age=Math.max(0,now-(p.created||now));
      var hours=age/3600000;

      // Priority: 1) Admin HOT  2) engagement  3) recency
      var adminHotBoost=isAdminHot(p)?100000:0;
      var engagement=postEngagementScore(p);

      var recency=Math.max(0,100-(hours*5.5));
      var interestBoost=(typeof postMatchesInterest==='function' && postMatchesInterest(p))?28:0;

      var timeSignal=Math.max(0,Number(p.expires||0)-now);
      var timeBoost=timeSignal>0
        ? Math.min(22,Math.log10(1+timeSignal/3600000)*7)
        : 0;

      var extN=Number(p.extensions||0)||0;
      var extBoost=Math.min(26,Math.log10(1+extN)*10);
      var likeBoost=Math.min(16,Math.log10(1+Number(p.likes||0))*7);
      var viewBoost=Math.min(10,Math.log10(1+Number(p.views||0))*3);

      var created=Number(p.created||0)||now;
      var baseAmt=(Number(p.extendAmount)||360)*60000;
      var over=Math.max(0,(Number(p.expires||0)||0)-(created+baseAmt));
      var recentExtendBoost=0;
      if(extN>0){
        recentExtendBoost=Math.min(40, 12 + Math.log10(1+over/3600000)*8 + extN*3);
      }

      return adminHotBoost + engagement*18 + recency+timeBoost+extBoost+likeBoost+interestBoost+viewBoost+recentExtendBoost;
    }
    window.isAdminHot=isAdminHot;
    window.postEngagementScore=postEngagementScore;
    function extendedFeedRank(p){
      // 1) Admin HOT  2) engagement  3) recently extended / recency
      var now=Date.now();
      var created=Number(p.created||0)||now;
      var extN=Number(p.extensions||0)||0;
      var baseAmt=(Number(p.extendAmount)||360)*60000;
      var over=Math.max(0,(Number(p.expires||0)||0)-(created+baseAmt));
      var recentExt=extN>0 ? Math.min(80, 20 + Math.log10(1+over/60000)*14 + extN*4) : 0;
      var ageH=Math.max(0,(now-created)/3600000);
      var activity=Math.max(0,40-ageH*1.6) + Math.min(24,Math.log10(1+Number(p.likes||0)+Number(p.views||0)/10)*8);
      var interactions=Math.min(30, Math.log10(1+Number(p.likes||0)+extN*3+Number(p.commentCount||0))*10);
      var older=Math.max(0,12-ageH*0.15);
      var adminHotBoost=isAdminHot(p)?50000:0;
      var engagement=postEngagementScore(p);
      return adminHotBoost + engagement*12 + recentExt*1.4 + activity + interactions + older;
    }
    function feedPrioritySort(a,b){
      // Hard tiers: HOT → engagement → recency (never pure random mix)
      var ha=isAdminHot(a)?1:0, hb=isAdminHot(b)?1:0;
      if(hb!==ha) return hb-ha;
      var ea=postEngagementScore(a), eb=postEngagementScore(b);
      if(eb!==ea) return eb-ea;
      return (Number(b.created||0)||0)-(Number(a.created||0)||0);
    }
    window.feedPrioritySort=feedPrioritySort;
    function isNearDupPost(a,b){
      if(!a||!b)return false;
      if(String(a.id)===String(b.id))return true;
      var ua=String(a.user||a.username||'').toLowerCase();
      var ub=String(b.user||b.username||'').toLowerCase();
      if(ua!==ub)return false;
      if(String(a.title||'')!==String(b.title||''))return false;
      var ca=Number(a.created||0), cb=Number(b.created||0);
      return Math.abs(ca-cb)<180000;
    }
    function dedupePostList(arr){
      var out=[];
      (arr||[]).forEach(function(p){
        var hit=-1;
        for(var i=0;i<out.length;i++){
          if(isNearDupPost(out[i],p)){hit=i;break}
        }
        if(hit<0){out.push(p);return}
        var cur=out[hit];
        var pImgs=(p.images&&p.images.length)||(p.image?1:0);
        var cImgs=(cur.images&&cur.images.length)||(cur.image?1:0);
        var pNum=/^\d+$/.test(String(p.id));
        var cNum=/^\d+$/.test(String(cur.id));
        if(p._cf && !cur._cf) out[hit]=p;
        else if(pImgs>cImgs) out[hit]=p;
        else if(!cur._cf && pNum&&!cNum) out[hit]=p;
      });
      return out;
    }
    function renderPosts(opts){
      opts=opts||{};
      var forcePaint=!!opts.force;
      try{window.__rsBootPainted=1}catch(e){}
      try{
        var rescueDone=document.getElementById('rs-boot-rescue');
        if(rescueDone) rescueDone.remove();
      }catch(e){}
      try{
        var now=Date.now();
        (posts||[]).forEach(function(p){
          if(p&&p.expires>0 && p.expires<=now && !isDeletedId(p.id)){
            markDeleted(p.id);
            try{
              var snaps=getFeaturedSnaps();
              if(snaps[String(p.id)]){delete snaps[String(p.id)];localStorage.setItem('rs_featured_posts',JSON.stringify(snaps))}
              var loc=getLocalFeatured();
              if(loc[String(p.id)]){delete loc[String(p.id)];localStorage.setItem('rs_featured',JSON.stringify(loc))}
            }catch(e){}
            try{fetch(CF_API+'/posts/'+encodeURIComponent(p.id),{method:'DELETE'}).catch(function(){})}catch(e){}
          }
        });
        posts=(posts||[]).filter(function(p){
          if(p&&p.expires>0 && p.expires<=now)return false;
          var media=String((p&&(p.image||p.media_url)||'')+((p&&p.images)||[]).join(' '));
          if(media.indexOf('1792566465151')>=0)return false;
          return true;
        });
        // Same expiry purge for WALL memory — timed game proofs must not linger as permanent copies.
        try{
          var wallChanged=false;
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){
            if(p&&p.expires>0 && p.expires<=now){ wallChanged=true; return false; }
            return true;
          });
          if(wallChanged){
            try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eC){}
            try{renderNormalFeed({force:true,keepVisible:true})}catch(eR){}
          }
        }catch(eWallExp){}
      }catch(e){}
      try{renderHomeVideos()}catch(e){}
      // dedupe by id (prevents double ID card posts)
      try{
        var seen={};
        posts=posts.filter(function(p){
          var k=String(p.id);
          if(isDeletedId(k)) return false;
          if(seen[k]) return false;
          seen[k]=1;
          return true;
        });
        posts=dedupePostList(posts);
      }catch(e){}
      if(viewingSaved){renderSavedPostsOnly();return}
      try{
        var fm=getLocalFeatured();
        Object.keys(fm||{}).forEach(function(id){
          if(!fm[id]||fm[id]<=Date.now())return;
          (posts||[]).forEach(function(p){if(String(p.id)===String(id))p.featuredUntil=Math.max(p.featuredUntil||0,fm[id])});
        });
      }catch(e){}
      var box=document.getElementById('posts-container');
      var featBox=document.getElementById('featured-slot');
      // Extend tab = ONLY real timed exposures that can expire / be extended.
      // Generated IDs & PEAs have no timer and must never appear here.
      // Eligible new timed game proofs (Roulette / Dice / TTT / Challenges) are included —
      // do not exclude them solely for game / normal_feed category tags.
      var list=posts.slice().filter(function(p){
        if(!p||isDeletedId(p.id))return false;
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p)) return false;
        if(typeof isStoryPost==='function'&&isStoryPost(p)) return false;
        if(isBlockedPinContent(p)){
          try{markDeleted(p.id);clearFeaturedForPost(p.id)}catch(e){}
          return false;
        }
        if(typeof isPeaOrIdPost==='function' && isPeaOrIdPost(p)) return false;
        var eligibleGame=false;
        try{eligibleGame=typeof isGameExtendFeedEligible==='function'&&isGameExtendFeedEligible(p)}catch(eG){eligibleGame=false}
        // Videos belong in GoonTok / Videos — exception: eligible timed game proofs.
        if(!eligibleGame && typeof isVideoPost==='function' && isVideoPost(p)) return false;
        var tg=p.tags||[];if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
        if(!Array.isArray(tg))tg=[];
        if(tg.indexOf('generated_id')>=0||tg.indexOf('generated_pea')>=0||tg.indexOf('pea')>=0||tg.indexOf('idcard')>=0)return false;
        if(!eligibleGame && (tg.indexOf('video')>=0||tg.indexOf('goontok')>=0)) return false;
        // normal_feed marks Wall-composed rows; eligible timed games keep that tag for WALL → GAMES
        // but must still appear in Extend with the same timer rules as regular timed posts.
        if(!eligibleGame && (tg.indexOf('normal_feed')>=0||tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0)) return false;
        var title=String(p.title||'').toLowerCase();
        if(title.indexOf('published id')>=0||title.indexOf('published pea')>=0)return false;
        var exp=Number(p.expires||0);
        if(!exp||!isFinite(exp))return false;
        var now=Date.now();
        if(exp<=now)return false;
        // Far-future / permanent expiry is Wall territory, not Extend
        if(exp>now+60*24*3600*1000)return false;
        return true;
      });
      if(currentFilter==='time')list.sort(function(a,b){return (b.expires||0)-(a.expires||0)});
      else if(currentFilter==='ext')list.sort(function(a,b){return extendedFeedRank(b)-extendedFeedRank(a) || ((b.extensions||0)-(a.extensions||0))});
      else if(currentFilter==='ending'||currentFilter==='soon')list.sort(function(a,b){return (a.expires||0)-(b.expires||0)});
      else if(currentFilter==='new'){
        // Newest = pure chronology so brand-new publishes surface immediately.
        list.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
      }
      else list.sort(function(a,b){return feedPrioritySort(a,b) || extendedFeedRank(b)-extendedFeedRank(a) || homeFeedRank(b)-homeFeedRank(a) || ((b.created||0)-(a.created||0))});
      // Every filter: brand-new posts (by created_at) stay first for ALL users.
      if(currentFilter!=='ending' && currentFilter!=='soon'){
        try{list=pinBrandNewFirst(list, BRAND_NEW_MS)}catch(e){}
      }
      // Feed search filter
      var q=(typeof feedSearchQuery!=='undefined'?feedSearchQuery:'').trim().toLowerCase();
      if(q){
        list=list.filter(function(p){
          var u=String(p.user||'').toLowerCase();
          var t=String(p.title||'').toLowerCase();
          var d=String(p.desc||'').toLowerCase();
          var tags=(p.tags||[]).join(' ').toLowerCase();
          var g=postGender(p);
          if(q.charAt(0)==='@') return u.indexOf(q.slice(1))>=0;
          if(q.charAt(0)==='#') return tags.indexOf(q.slice(1))>=0 || tags.indexOf(q)>=0;
          if(q==='man'||q==='men'||q==='hombre'||q==='hombres'||q==='male') return g==='man';
          if(q==='woman'||q==='women'||q==='mujer'||q==='mujeres'||q==='female') return g==='woman';
          if(q==='trans') return g==='trans';
          return u.indexOf(q)>=0 || t.indexOf(q)>=0 || d.indexOf(q)>=0 || tags.indexOf(q)>=0 || g===q;
        });
      }
      if(feedGenderFilter && feedGenderFilter!=='all'){
        list=list.filter(function(p){return matchesFeedGender(p, feedGenderFilter)});
      }
      // Featured / Spotlight — hydrate from live posts so timers match the feed.
      var featuredList=[];
      var featSeen={};
      function addFeat(raw){
        if(!raw)return;
        var p=typeof hydratePinnedPost==='function'?hydratePinnedPost(raw):raw;
        if(isDeletedId(p.id)||isBlockedPinContent(p)){
          try{clearFeaturedForPost(p.id)}catch(e){}
          return;
        }
        var fu=typeof getPinUntil==='function'?getPinUntil(p):postFeaturedUntil(p);
        try{
          var snap=getFeaturedSnaps()[String(p.id)];
          if(snap&&isBlockedPinContent(snap)){ clearFeaturedForPost(p.id); return; }
        }catch(e){}
        if(fu<=Date.now())return;
        // Keep paid Spotlight pins for the full pin window even after the
        // exposure hourglass hits zero. A dead expires must not hide an active pin.
        var k=String(p.id);
        if(featSeen[k])return;
        // Prefer a richer live copy already queued.
        for(var fi=0;fi<featuredList.length;fi++){
          if(typeof isNearDupPost==='function' && isNearDupPost(featuredList[fi].p, p)){
            // Keep the one with a real exposure timer when possible.
            if(!(Number(featuredList[fi].p.expires||0)>Date.now()) && Number(p.expires||0)>Date.now()){
              featuredList[fi]={p:p,fu:Math.max(featuredList[fi].fu,fu)};
            }else{
              featuredList[fi].fu=Math.max(featuredList[fi].fu,fu);
            }
            featSeen[k]=1;
            featSeen[String(featuredList[fi].p.id)]=1;
            return;
          }
        }
        featSeen[k]=1;
        p.featuredUntil=fu;
        featuredList.push({p:p,fu:fu});
      }
      (posts||[]).forEach(addFeat);
      try{
        var pinBoard=window.__pinBoard||[];
        pinBoard.forEach(function(s){addFeat(s)});
      }catch(e){}
      try{
        var snaps=getFeaturedSnaps();
        Object.keys(snaps).forEach(function(id){
          var s=snaps[id];
          if(!s)return;
          addFeat(s);
        });
      }catch(e){}
      featuredList.sort(function(a,b){return b.fu-a.fu});
      featuredList=featuredList.slice(0,10);
      var featured=featuredList[0]?featuredList[0].p:null;
      if(featBox){
        if(featuredList.length){
          // Include timer/extend state so a stub→hydrated pin re-renders Hot→Extend.
          // lv3 forces a one-time remount after Safari video-player rewrite.
          var featSig='lv3|'+featuredList.map(function(item){
            var hp=item.p||{};
            var hasT=(typeof postHasActiveTimer==='function')?postHasActiveTimer(hp):(Number(hp.expires||0)>Date.now());
            var pst='';
            try{pst=typeof videoPosterOf==='function'?videoPosterOf(hp, hp.media_url||hp.video||hp.image): (hp.poster||hp.thumb_url||'')}catch(e){}
            return String(hp.id)+':'+(Number(hp.expires)||0)+':'+(Number(hp.extensions)||0)+':'+(hasT?1:0)+':'+(pst?1:0);
          }).join(',');
          if(featBox.getAttribute('data-feat-sig')===featSig && featBox.querySelector('#feat-carousel') && featBox.querySelector('.lazy-video .lv-player, .lazy-video video')){
            featuredList.forEach(function(item,i){
              var lab=featBox.querySelector('.feat-slide[data-fi="'+i+'"] .featured-label');
              if(lab){
                var left=item.fu-Date.now();
                var featProf=typeof isFeaturedProfile==='function'&&isFeaturedProfile((item.p&&item.p.user)||'');
                lab.textContent=(featProf?'Featured profile':'Pinned · '+fmt(left)+' left')+(featuredList.length>1?(' · '+(i+1)+'/'+featuredList.length):'');
                lab.setAttribute('data-pin-exp', String(item.fu));
              }
              // Keep exposure hourglass + Extend count in sync while the carousel DOM is reused.
              try{
                var wrap=featBox.querySelector('.feat-slide[data-fi="'+i+'"] .featured-wrap');
                if(wrap && item.p){
                  var expLive=Number(item.p.expires||0);
                  if(expLive>Date.now()){
                    wrap.querySelectorAll('.timer[data-exp]').forEach(function(t){
                      t.setAttribute('data-exp', String(expLive));
                      t.removeAttribute('data-pin-timer');
                      t.classList.remove('pin-timer');
                    });
                  }
                  var extChip=wrap.querySelector('.st-extends');
                  if(extChip){
                    var ico=extChip.querySelector('.neon-ico');
                    extChip.innerHTML=(ico?ico.outerHTML:'')+String(item.p.extensions||0);
                  }
                }
              }catch(e){}
            });
            setupFeatCarousel();
            try{warmVisibleLazyVideos(featBox)}catch(e){}
          } else {
            featBox.setAttribute('data-feat-sig',featSig);
            var slides=featuredList.map(function(item,i){
              var left=item.fu-Date.now();
              var featProf=typeof isFeaturedProfile==='function'&&isFeaturedProfile((item.p&&item.p.user)||'');
              var featLab=featProf?'Featured profile':((typeof isRouletteWonPin==='function'&&isRouletteWonPin(item.p))?'🏆 Fijada ganada en la ruleta · '+fmt(left)+' left':('Pinned · '+fmt(left)+' left'));
              // No outer onclick — open only from the inner card (user tap). Carousel swipes must not open.
              return '<div class="feat-slide" data-fi="'+i+'" data-pid="'+String(item.p.id).replace(/"/g,'')+'"><div class="featured-label" data-pin-exp="'+item.fu+'">'+featLab+(featuredList.length>1?(' · '+(i+1)+'/'+featuredList.length):'')+'</div><div class="featured-wrap">'+postCardHtml(item.p,true)+'</div></div>';
            }).join('');
            var dots=featuredList.length>1?('<div class="feat-dots">'+featuredList.map(function(_,i){return '<button type="button" class="feat-dot'+(i===0?' on':'')+'" data-fi="'+i+'" aria-label="Pinned post '+(i+1)+'"></button>'}).join('')+'</div>'):'';
            var arrows=featuredList.length>1
              ?('<button type="button" class="feat-nav feat-prev" id="feat-prev" aria-label="Previous pinned post" onclick="event.stopPropagation();featCarouselStep(-1,event)">‹</button>'
                +'<button type="button" class="feat-nav feat-next" id="feat-next" aria-label="Next pinned post" onclick="event.stopPropagation();featCarouselStep(1,event)">›</button>')
              :'';
            featBox.innerHTML='<div style="width:100%;padding:0 12px 6px;display:flex;align-items:center;justify-content:space-between;gap:8px;box-sizing:border-box"><span style="font-size:13px;font-weight:900;letter-spacing:1.4px">SPOTLIGHT</span><button class="btn btn-ghost btn-sm" type="button" onclick="event.stopPropagation();copySectionLink(\'spotlight\')">Share</button></div><div class="feat-carousel" id="feat-carousel"><div class="feat-track">'+slides+'</div>'+arrows+'</div>'+dots;
            setupFeatCarousel();
            try{warmVisibleLazyVideos(featBox)}catch(e){}
          }
        } else featBox.innerHTML='';
      }
      // Exclude Spotlight posts from the regular feed (string ids + near-dup).
      var featIds={};
      featuredList.forEach(function(item){featIds[String(item.p.id)]=1});
      var rest=list.filter(function(p){
        if(!p)return false;
        if(featIds[String(p.id)]) return false;
        if(featuredList.some(function(item){
          return typeof isNearDupPost==='function' && isNearDupPost(item.p, p);
        })) return false;
        return true;
      });
      if(!rest.length && !featured){
        // Keep early-cache skeleton until network posts arrive.
        if(box && box.querySelector('article.post[data-early]')){ updateTimers(); return; }
        box.innerHTML='<div class="empty">No active exposures</div>';updateTimers();return
      }
      if(!rest.length){
        if(box && box.querySelector('article.post[data-early]')){ updateTimers(); return; }
        box.innerHTML='';updateTimers();return
      }
      window.__feedRest=rest;
      // CRITICAL: never wipe already-scrolled cards on progressive loadPosts / timer refreshes.
      // Only reset the window when the user changes filter, search, or gender.
      var feedSig=[String(currentFilter||'new'), String(typeof feedSearchQuery!=='undefined'?feedSearchQuery:''), String(feedGenderFilter||'all')].join('|');
      var prevShown=Number(window.__feedShown)||0;
      var sigChanged=window.__feedSig!==feedSig;
      if(sigChanged){
        window.__feedSig=feedSig;
        prevShown=0;
        window.__feedPaintSig='';
        window.__feedPaintIds='';
      }
      // Cold first paint: fewer cards on narrow viewports so Safari is not flooded
      // with simultaneous image decodes / black media shells. Grow via infinite scroll.
      var baseInitial=(window.innerWidth>=1280?32:window.innerWidth>=900?24:(window.innerWidth>=700?16:10));
      var initial=Math.min(rest.length, Math.max(baseInitial, prevShown||0));
      window.__feedShown=initial;
      var paintIds=rest.slice(0,initial).map(function(p){return String(p&&p.id)}).join(',');
      var paintSig=feedSig+'#'+paintIds+'#'+initial;
      var keepY=0;
      try{keepY=window.pageYOffset||document.documentElement.scrollTop||document.body.scrollTop||0}catch(e){keepY=0}
      if(keepY>0) window.__feedY=keepY;
      var hasCards=!!(box&&box.querySelector('article.post'));
      // Soft paint: same filter + same painted ids → do NOT remount the feed.
      // Likes/views/live loadPosts polls must not kick the user back to the top.
      if(!forcePaint && !sigChanged && hasCards && window.__feedPaintSig===paintSig){
        try{
          rest.slice(0,initial).forEach(function(p){
            if(!p||p.id==null)return;
            var art=box.querySelector('article.post[data-pid="'+String(p.id).replace(/"/g,'')+'"]');
            if(!art)return;
            var v=art.querySelector('[data-views-id="'+String(p.id).replace(/"/g,'')+'"]');
            if(v) v.textContent=typeof displayViews==='function'?displayViews(p.views):String(p.views||0);
            var likeChip=art.querySelector('.st-likes');
            if(likeChip){
              var ico=likeChip.querySelector('.neon-ico');
              var likeVal=likeChip.querySelector('[data-likes-id]');
              if(likeVal) likeVal.textContent=String(p.likes||0);
              else likeChip.innerHTML=(ico?ico.outerHTML:'')+'<span data-likes-id="'+String(p.id).replace(/"/g,'')+'">'+String(p.likes||0)+'</span>';
            }
            var extChip=art.querySelector('.st-extends');
            if(extChip){
              var ico2=extChip.querySelector('.neon-ico');
              extChip.innerHTML=(ico2?ico2.outerHTML:'')+String(p.extensions||0);
            }
            art.querySelectorAll('.timer[data-exp]').forEach(function(t){
              if(Number(p.expires||0)>0) t.setAttribute('data-exp', String(p.expires));
            });
          });
        }catch(e){}
        try{bindFeedInfinite()}catch(e){}
        try{syncExtendedPanel(rest)}catch(e){}
        updateTimers();
        try{refreshExtendCooldownButtons()}catch(e){}
        try{paintAvatarsInDom()}catch(e){}
        // Soft path did not remount cards — do not fight native scroll with restoreFeedScroll.
        return;
      }
      // Prefix-stable growth: rest grew / shown grew but existing cards stay — append only.
      if(!forcePaint && !sigChanged && hasCards && window.__feedPaintIds && paintIds.indexOf(window.__feedPaintIds)===0 && paintIds.length>=window.__feedPaintIds.length){
        var paintedCount=String(window.__feedPaintIds).split(',').filter(Boolean).length;
        var domCount=0;
        try{domCount=box.querySelectorAll('article.post').length}catch(e){domCount=0}
        window.__feedShown=Math.max(paintedCount, domCount, Number(window.__feedShown)||0);
        try{
          window.__feedInfAt=0; // allow catch-up appends in this turn
          var guard=0;
          while((Number(window.__feedShown)||0)<initial && guard++<2){
            if(typeof appendFeedPage!=='function')break;
            var before=Number(window.__feedShown)||0;
            appendFeedPage();
            if((Number(window.__feedShown)||0)<=before)break;
          }
        }catch(e){}
        window.__feedPaintIds=paintIds;
        window.__feedPaintSig=paintSig;
        window.__feedShown=Math.max(Number(window.__feedShown)||0, initial);
        try{bindFeedInfinite()}catch(e){}
        try{syncExtendedPanel(rest)}catch(e){}
        updateTimers();
        try{refreshExtendCooldownButtons()}catch(e){}
        // Append-only: scroll position is naturally preserved — no restore yank.
        return;
      }
      var keepScroll=!sigChanged && keepY>40;
      try{
        var cards=rest.slice(0,initial).map(function(p, idx){
          try{window.__feedCardIdx=idx; return postCardHtml(p,true)}catch(err){console.warn('postCardHtml',p&&p.id,err);return ''}
        }).join('');
        try{window.__feedCardIdx=99}catch(e){}
        var moreHtml=(initial<rest.length || !window.__feedNetDone)
          ? '<div id="feed-more-sentinel" style="grid-column:1/-1;padding:16px 0 28px;text-align:center;color:var(--muted);font-size:12px">Loading more…</div>'
          : '';
        box.innerHTML=cards+moreHtml;
        // Grow past the cold first window without remounting (keeps scroll stable).
        if(initial<Math.min(rest.length, 24)){
          try{
            setTimeout(function(){
              try{
                if(typeof appendFeedPage==='function' && (Number(window.__feedShown)||0)<24) appendFeedPage();
              }catch(eGrow){}
            }, 280);
          }catch(e){}
        }
        if(!box.querySelector('article.post') && !String(cards||'').trim()) box.innerHTML='<div class="empty">No active exposures</div>';
      }catch(e){
        console.warn('feed paint',e);
        box.innerHTML='<div class="empty">No active exposures</div>';
      }
      window.__feedPaintIds=paintIds;
      window.__feedPaintSig=paintSig;
      try{bindFeedInfinite()}catch(e){}
      if(sigChanged){
        try{cancelFeedScrollRestore()}catch(e){}
        window.__feedY=0;
        try{window.scrollTo(0,0)}catch(e){}
        try{document.documentElement.scrollTop=0}catch(e){}
        try{document.body.scrollTop=0}catch(e){}
      }else if(keepScroll){
        try{restoreFeedScroll(keepY)}catch(e){}
      }
      try{syncExtendedPanel(rest)}catch(e){}
      try{warmVisibleLazyVideos()}catch(e){}
      updateTimers();
      try{refreshExtendCooldownButtons()}catch(e){}
      try{bindImpressions('feed')}catch(e){}
      try{prefetchAvatars(rest.concat(featuredList.map(function(x){return x.p}))).then(function(){try{paintAvatarsInDom()}catch(e){}})}catch(e){}
      try{fillHomeRandomStrip()}catch(e){}
      try{fillHomePostStrip()}catch(e){}
    }
    function syncExtendedPanel(list){
      var box=document.getElementById('extended-panel-posts');
      if(!box)return;
      // Skip duplicate remount when the panel is not visible — saves main-thread + media.
      try{
        var wrap=box.closest?box.closest('.panel'):null;
        if(wrap && !wrap.classList.contains('active') && box.querySelector('article.post')) return;
      }catch(e){}
      list=list||window.__feedRest||[];
      if(!list.length){
        box.innerHTML='<div class="empty">No active extended posts right now — publish or extend one.</div>';
        return;
      }
      var ranked=list.slice().sort(function(a,b){return extendedFeedRank(b)-extendedFeedRank(a)});
      // Cap remount size — full list remount on every loadPosts froze mobile Safari.
      var shown=Math.min(ranked.length, 24);
      var ids=ranked.slice(0,shown).map(function(p){return String(p&&p.id)}).join(',');
      if(box.getAttribute('data-ext-sig')===ids && box.querySelector('article.post')){
        try{refreshExtendCooldownButtons()}catch(e){}
        return;
      }
      box.setAttribute('data-ext-sig', ids);
      box.innerHTML=ranked.slice(0,shown).map(function(p, idx){
        try{window.__feedCardIdx=idx; return postCardHtml(p,true)}catch(e){return ''}
      }).join('');
      try{window.__feedCardIdx=99}catch(e){}
      try{refreshExtendCooldownButtons()}catch(e){}
    }
    window.syncExtendedPanel=syncExtendedPanel;
    /** Reusable Post Detail contact notice — only inject via openDetail, never feed/cards. */
    function postDetailContactNoticeHtml(postId){
      var pid=postId!=null?String(postId):'';
      return ''
        +'<aside class="dx-contact" aria-label="Contact about this post">'
        +'<span class="dx-contact-title">Problems with this post? Contact us:</span>'
        +'<div class="dx-contact-links">'
        +'<a href="mailto:ruiningsubs@gmail.com"><span class="dx-contact-ico" aria-hidden="true">✉</span>ruiningsubs@gmail.com</a>'
        +'<a href="https://t.me/mastersan01" target="_blank" rel="noopener noreferrer"><span class="dx-contact-ico" aria-hidden="true">✈</span>Telegram: @mastersan01</a>'
        +'</div>'
        +(pid && typeof freeRemovalCtaHtml==='function'
          ?('<div class="report-post-wrap">'+freeRemovalCtaHtml({compact:true,context:'detail',postId:pid})+'</div>')
          :'')
        +'<button type="button" class="dx-privacy-compact" onclick="openPrivacyPage()">'
        +'<strong>Privacy, Moderation &amp; Responsibility</strong>'
        +'<span>User-generated content. Respect consent and report unauthorized content.</span>'
        +'<span class="dx-privacy-link">Read our Privacy Policy →</span>'
        +'</button>'
        +'</aside>';
    }
    window.postDetailContactNoticeHtml=postDetailContactNoticeHtml;
    async function openDetail(id, focusComment){
      id=String(id==null?'':id);
      if(!id)return;
      // Extend / action ghost taps must not navigate into the post page.
      if(!focusComment && window.__suppressDetailOpen && Date.now()<window.__suppressDetailOpen) return;
      var _now=Date.now();
      if(window.__openDetailLock && window.__openDetailLock.id===id && (_now-window.__openDetailLock.t)<700) return;
      window.__openDetailLock={id:id,t:_now};
      try{stopAllMedia()}catch(e){}
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        if(pid && pid!=='panel-detail'){
          window.__detailFrom=pid.replace('panel-','');
        }
      }catch(e){}

      if(isDeletedId(id)){showPostGone(id);return;}
      try{
        var _pre=typeof findPostAnywhere==='function'?findPostAnywhere(id):null;
        if(_pre && typeof isAdminHiddenPost==='function' && isAdminHiddenPost(_pre) && !(typeof isSiteAdmin==='function' && isSiteAdmin())){
          showPostGone(id);return;
        }
      }catch(e){}
      try{saveFeedScroll()}catch(e){}
      try{
        if(document.body.classList.contains('gt-on') || (window.__detailFrom==='goontok')) saveGoonTokScroll();
      }catch(e){}
      var box0=document.getElementById('detail-content');
      var post=null;
      // Cache-first: paint from local pools immediately (Wall/GoonTok tap must feel instant).
      // Server verify runs in background so deleted posts still resolve to Gone.
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!post){
        try{
          post=(posts||[]).concat(window.normalFeedPosts||[]).concat(window.__videoCache||[]).find(function(p){return String(p.id)===String(id) && !(typeof isDeletedId==='function' && isDeletedId(p.id))});
        }catch(e){}
      }
      if(!post){
        if(box0) box0.innerHTML='<div class="empty">Opening…</div>';
        showPanel('detail');
        if(typeof ensureFeedPost==='function'){
          try{
            // Hard ceiling so a stalled CF/SB lookup never freezes detail forever.
            post=await sbQueryTimeout(Promise.resolve(ensureFeedPost(id)).catch(function(){return null}),12000,null);
          }catch(e){post=null}
        }
        if(!post){
          if(typeof isDeletedId==='function' && isDeletedId(id)){ showPostGone(id); return; }
          try{
            if(box0) box0.innerHTML='<div class="empty">Couldn’t load this post.<div style="margin-top:12px"><button type="button" class="btn btn-primary btn-sm" onclick="openDetail('+jsId(id)+')">Retry</button> <button type="button" class="btn btn-ghost btn-sm" onclick="document.getElementById(\'btn-back\')&&document.getElementById(\'btn-back\').click()">Back</button></div></div>';
          }catch(e){showPostGone(id)}
          return;
        }
      }else{
        showPanel('detail');
        // Background verify — never block first paint on CF/SB round-trips.
        try{
          if(typeof ensureFeedPost==='function'){
            var verifyId=id;
            ensureFeedPost(verifyId).then(function(fresh){
              if(String(currentDetailId)!==String(verifyId)) return;
              if(!fresh){
                try{showPostGone(verifyId)}catch(e){}
                return;
              }
              try{
                // Soft-sync stats without a full remount flash.
                if(typeof setLikesEverywhere==='function') setLikesEverywhere(fresh.id, fresh.likes, fresh.likedBy, fresh.reactions);
                var vEl=document.querySelector('[data-views-id="'+String(fresh.id).replace(/"/g,'')+'"]');
                if(vEl && fresh.views!=null) vEl.textContent=typeof displayViews==='function'?displayViews(fresh.views):String(fresh.views);
              }catch(e){}
              try{
                if(fresh._needImg || (fresh.images&&post&&(!post.images||fresh.images.length>post.images.length))){
                  if(window.hydratePostImage) window.hydratePostImage(fresh).catch(function(){});
                }
              }catch(e){}
            }).catch(function(){});
          }
        }catch(e){}
      }
      try{if(typeof hydratePinnedPost==='function') post=hydratePinnedPost(post)}catch(e){}
      try{if(typeof sanitizeVideoPostMedia==='function') post=sanitizeVideoPostMedia(post)||post}catch(e){}
      currentDetailId=post.id;
      try{sessionStorage.removeItem('rs_open_post')}catch(e){}
      try{
        var want=typeof postPath==='function'?postPath(post.id):('/post/'+encodeURIComponent(String(post.id)));
        var curPath=(location.pathname||'/').replace(/\/+$/,'')||'/';
        var detailState={panel:'detail',post:String(post.id),backPanel:window.__detailFrom||''};
        if(curPath===want){
          history.replaceState(detailState,'',want);
        }else{
          history.pushState(detailState,'',want);
          window.__detailPushed=1;
        }
      }catch(e){
        try{history.replaceState(null,'',location.pathname+(location.search||'')+'#p='+encodeURIComponent(String(post.id)));}catch(e2){}
      }
      try{if(typeof applyPostSeoMeta==='function')applyPostSeoMeta(post)}catch(e){}
      function refreshDetailGalleryMedia(){
        try{
          if(String(currentDetailId)!==String(post.id))return;
          try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(post)}catch(e){}
          if(post._allImgs&&post._allImgs.length){post.images=post._allImgs.slice();post.image=post._allImgs[0]}
          var all=(post.images&&post.images.length>1)?post.images:mergePostImages(post.image, post.tags, (post.images||[]).concat(extractAlbumMarker(post.desc)));
          if(post._allImgs&&post._allImgs.length>all.length) all=post._allImgs.slice();
          var isVid=!!(post._kind==='video'||post.media_type==='video'||(typeof isVideoPost==='function'&&isVideoPost(post)));
          if(isVid){
            var sp=typeof splitVideoAndPoster==='function'?splitVideoAndPoster(all.concat([post.media_url,post.video])):{videos:[],posters:[]};
            if(!post.poster && sp.posters[0]) post.poster=sp.posters[0];
            // One gallery item for the clip — never original + optv as 1/2 · 2/2.
            all=typeof collapseFeedVideoGallery==='function'
              ? collapseFeedVideoGallery((sp.videos||[]).concat([post.media_url,post.video]), post)
              : (sp.videos.length?[sp.videos[0]]:(post.media_url||post.video?[post.media_url||post.video]:[]));
          }
          var hold=document.getElementById('detail-content');
          if(!hold)return;
          var mediaWrap=hold.querySelector('.dx-media-wrap')||(hold.querySelector('.dx-gallery')&&hold.querySelector('.dx-gallery').parentNode);
          if(!mediaWrap)return;
          var featDetail2=isFeatured(post);
          var rank2=getRank(post.id);
          mediaWrap.className='dx-media-wrap';
          mediaWrap.setAttribute('style','margin-bottom:10px;border-radius:12px;overflow:hidden;position:relative');
          var rp='';
          try{rp=typeof videoPosterOf==='function'?videoPosterOf(post, all[0]||post.media_url):(post.poster||post.thumb_url||'')}catch(e){rp=post.poster||post.thumb_url||''}
          mediaWrap.innerHTML=(featDetail2?(typeof pinBadgeHtml==='function'?pinBadgeHtml(post,true):'<div class="pinned-badge">Pinned</div>'):(rank2?'<div class="rank-badge">#'+rank2+'</div>':''))+mediaHtml(all, post.id, true, rp, post.title||('Post '+post.id));
          try{bindDetailGallery()}catch(e){}
          try{warmVisibleLazyVideos(hold)}catch(e){}
        }catch(e){}
      }
      if(post._needImg || !(post.images&&post.images.length) || (post._allImgs&&post.images&&post.images.length<post._allImgs.length)){
        try{
          if(window.hydratePostImage){
            window.hydratePostImage(post).then(function(){
              refreshDetailGalleryMedia();
            }).catch(function(){});
          }
        }catch(e){}
      }
      try{
        // Keep the openDetail `post` reference in sync with pools + DB.
        var nextViews=bumpViews(post.id,1);
        if(nextViews!=null) post.views=Math.max(Number(post.views)||0, Number(nextViews)||0);
        try{
          post.likes=typeof mergeLikesValue==='function'?mergeLikesValue(post.id, post.likes):Math.max(Number(post.likes)||0, typeof knownLikes==='function'?knownLikes(post.id):0);
        }catch(eLikes){}
        try{post=rememberFeedPost(post)||post}catch(e2){}
      }catch(e){}
      var comments=[];
      try{
        var loc=JSON.parse(localStorage.getItem('rs_cmt_'+String(id))||'[]')||[];
        comments=(typeof mergeCommentLists==='function')?mergeCommentLists(loc):(loc||[]);
      }catch(e){}
      try{comments=mergeSeedComments(post,comments)}catch(e){}
      // Load remote comments (CF + Supabase) and PAINT them — previous code fetched but never updated the DOM.
      (function(detailId, detailPost, seedComments){
        var loader=(typeof window.fetchPostCommentsRemote==='function'&&window.fetchPostCommentsRemote)
          ||(typeof fetchPostCommentsRemote==='function'&&fetchPostCommentsRemote);
        if(typeof loader!=='function'){
          try{console.error('[comments] fetchPostCommentsRemote missing')}catch(eMiss){}
          return;
        }
        loader(detailId).then(function(pack){
          if(String(currentDetailId)!==String(detailId)) return;
          var merged=(typeof mergeCommentLists==='function')
            ? mergeCommentLists(seedComments, pack&&pack.comments)
            : (seedComments||[]).concat((pack&&pack.comments)||[]);
          try{window.__detailComments=window.__detailComments||{};window.__detailComments[String(detailId)]=merged}catch(eStore){}
          try{
            if(typeof paintDetailComments==='function') paintDetailComments(detailPost, merged);
            else if(typeof window.paintDetailComments==='function') window.paintDetailComments(detailPost, merged);
          }catch(ePaint){try{console.error('[comments] paint', ePaint)}catch(eP2){}}
          if(pack&&pack.errors&&pack.errors.length){
            try{console.warn('[comments] load warnings', pack.errors)}catch(eW){}
          }
        }).catch(function(err){
          try{console.error('[comments] load failed', err)}catch(eE){}
        });
      })(id, post, comments.slice());
      var timeless=false;
      try{timeless=typeof isTimelessWallPost==='function'?isTimelessWallPost(post):false}catch(e){}
      var timedLive=false;
      try{timedLive=typeof isWallTimedPost==='function'?isWallTimedPost(post):false}catch(e){}
      if(!timedLive){
        try{timedLive=typeof isFeedTimerPost==='function'?isFeedTimerPost(post):false}catch(e){}
      }
      var permanent=isProfileOnly(post)||timeless||!post.expires||!isFinite(post.expires);
      // Pinned Extend posts still use the real exposure countdown (Extend stays available).
      if((typeof postHasActiveTimer==='function')?postHasActiveTimer(post):false){
        permanent=false;
        timedLive=true;
      }
      var rem=permanent?0:post.expires-Date.now(),alreadyCd=(typeof getLocalExtendCooldown==='function'?getLocalExtendCooldown(id):0),already=alreadyCd>0;
      var rank=getRank(post.id);var featDetail=isFeatured(post);
      var liked=(post.likedBy||[]).indexOf((currentUser&&currentUser.name)||'')>=0;
      var isOwner=typeof canDeletePostAsOwner==='function'
        ? canDeletePostAsOwner(post)
        : !!(currentUser&&samePostOwner(post, currentUser.name));
      var detailIsVideo=false;
      try{detailIsVideo=!!(post._kind==='video' || post.media_type==='video' || (typeof isVideoPost==='function' && isVideoPost(post)))}catch(e){detailIsVideo=false}
      var detailEligibleGame=false;
      try{detailEligibleGame=typeof isGameExtendFeedEligible==='function'&&isGameExtendFeedEligible(post)}catch(e){detailEligibleGame=false}
      var imgs=(post.images&&post.images.length>1)?post.images:mergePostImages(post.image, post.tags, (post.images||[]).concat(extractAlbumMarker(post.desc)));
      if(post._allImgs&&post._allImgs.length>imgs.length) imgs=post._allImgs.slice();
      // Video posts: only the original clip in the gallery; thumb is poster, never a 2nd photo/optv clone.
      if(detailIsVideo){
        var splitD=typeof splitVideoAndPoster==='function'?splitVideoAndPoster(imgs.concat([post.media_url,post.video,post.image])):{videos:[],posters:[]};
        if(!post.poster && splitD.posters[0]) post.poster=splitD.posters[0];
        if(!post.thumb_url && post.poster) post.thumb_url=post.poster;
        imgs=typeof collapseFeedVideoGallery==='function'
          ? collapseFeedVideoGallery((splitD.videos||[]).concat([post.media_url,post.video,post.image]), post)
          : (splitD.videos.length?[splitD.videos[0]]:(post.media_url||post.video?[post.media_url||post.video]:[]));
        // Non-game catalog videos stay permanent Hot. Game proofs keep Extend (never Hot).
        if(!detailEligibleGame){
          var detailIsGameVid=false;
          try{detailIsGameVid=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(post)}catch(e){detailIsGameVid=false}
          if(!detailIsGameVid){
            try{detailIsGameVid=typeof isRouletteWallPost==='function'&&isRouletteWallPost(post)}catch(e2){detailIsGameVid=false}
          }
          if(!detailIsGameVid){
            permanent=true;
            timedLive=false;
            rem=0;
            already=false;
          }
        }
      }
      var detailPoster='';
      try{detailPoster=typeof videoPosterOf==='function'?videoPosterOf(post, imgs[0]||post.media_url||post.video):(post.poster||post.thumb_url||'')}catch(e){detailPoster=post.poster||post.thumb_url||''}
      imgs=(imgs||[]).filter(function(u){return u&&String(u).trim()&&String(u)!=='null'&&String(u)!=='undefined'});
      var detailTextOnly=false;
      try{detailTextOnly=typeof isWallTextPost==='function'?isWallTextPost(post):!imgs.length}catch(e){detailTextOnly=!imgs.length}
      if(detailTextOnly) imgs=[];
      var mediaHtmlInner=imgs.length?mediaHtml(imgs, post.id, true, detailPoster, post.title||'Post'):'';
      var media=mediaHtmlInner
        ? ('<div class="dx-media-wrap" style="margin-bottom:10px;border-radius:12px;overflow:hidden;position:relative">'+(featDetail?(typeof pinBadgeHtml==='function'?pinBadgeHtml(post,true):'<div class="pinned-badge">Pinned</div>'):(rank?'<div class="rank-badge">#'+rank+'</div>':''))+mediaHtmlInner+'</div>')
        : '';
      var extL=fmtMin(typeof postExtendMinutes==='function'?postExtendMinutes(post):(post.extendAmount||360));
      var uCls=userClickable(post.user)?'post-user clickable':'post-user';
      var uClick=userClickable(post.user)?'data-user="'+String(post.user).replace(/"/g,'')+'" onclick="openUser(this.getAttribute(\'data-user\'))"':'';
      var extHtml='';
      var ownProfilePermanent=isOwner&&permanent&&isProfileOnly(post)&&isRegistered()&&String(post.user||'').indexOf('Anon_')!==0;
      var wallOwned=false;
      try{wallOwned=!!(isOwner && (timeless || (typeof isWallPost==='function' && isWallPost(post)) || (typeof isWallNormalPost==='function' && isWallNormalPost(post))))}catch(e){wallOwned=!!(isOwner&&permanent)}
      if(isOwner&&post.extenders&&post.extenders.length){extHtml='<div style="background:var(--elev);border:1px solid var(--border);border-radius:12px;padding:12px;margin:12px 14px"><strong style="color:var(--orange)">Who extended</strong>'+post.extenders.map(function(e){return '<div style="font-size:13px;color:var(--muted);padding:3px 0">@'+esc(e)+'</div>'}).join('')+'</div>'}
      var who='@'+(typeof shortDisplayUser==='function'?shortDisplayUser(post.user||'him'):String(post.user||'him').replace(/^@/,''));
      var mineR=getMyReaction(post);
      var hotNDetail=(typeof postHotCount==='function'?postHotCount(post):0)||0;
      var alreadyHotDetail=(typeof iAlreadyHotted==='function'&&iAlreadyHotted(post.id));
      // Active timer / game pubs → Add Time / Extend. Never Fire + Add Time together.
      // Game proofs always use Extend with the selected amount (never Hot).
      var showExtendBtn=false;
      try{
        if(typeof postShowsExtendAction==='function') showExtendBtn=!!postShowsExtendAction(post);
        else if(detailEligibleGame) showExtendBtn=true;
        else showExtendBtn=!detailIsVideo && ((typeof postHasActiveTimer==='function')?postHasActiveTimer(post):(!!(timedLive && !timeless)));
      }catch(eShowExt){
        showExtendBtn=!detailIsVideo && ((typeof postHasActiveTimer==='function')?postHasActiveTimer(post):(!!(timedLive && !timeless)));
      }
      var hotLed='<button class="dx-ext btn-hot'+(alreadyHotDetail?' on':'')+'" type="button" data-pid="'+String(post.id).replace(/"/g,'')+'" '+(alreadyHotDetail?'disabled':'')+' onclick="hotBumpWall('+jsId(post.id)+',{allowAnon:true,skipTimer:true})"><b>HOT'+(hotNDetail?' · '+hotNDetail:'')+'</b><i>boost wall interaction</i></button>';
      var extendLed='<button class="dx-ext btn-extend'+(already?' is-cooling':'')+'" type="button" data-nf-act="extend" data-nf-id="'+String(post.id).replace(/"/g,'')+'" data-pid="'+String(post.id).replace(/"/g,'')+'" '+(already?'disabled style="opacity:.5"':'')+' onclick="event.preventDefault();event.stopPropagation();window.__blockFeedTap=Date.now()+800;window.__suppressDetailOpen=Date.now()+800;window.__suppressModalClose=Date.now()+900;openExtend('+jsId(post.id)+')"><b>'+(already?'Extended':'⏱ +'+fmtMin(typeof postExtendMinutes==='function'?postExtendMinutes(post):(post.extendAmount||360)))+'</b><i>'+(already?fmtExtendCountdown(alreadyCd):'keep him on the board')+'</i></button>';
      var extLed=showExtendBtn ? extendLed : hotLed;
      // Universal Delete on every detail view — owner free / others $5·50 FC.
      var tierBadgeDetail=typeof deletionTierBadgeHtml==='function'?deletionTierBadgeHtml(post):'';
      var removeBtn=typeof universalDeleteButtonHtml==='function'
        ? universalDeleteButtonHtml(post,{style:'dx'})
        : '<button class="dx-wipe" type="button" onclick="openRemove('+jsId(post.id)+')" id="btn-remove-led-label"><b>Delete</b><i>universal</i></button>';
      var acts='<div class="dx-actions">'
        +extLed
        +'<button class="dx-row'+(mineR?' on':'')+'" type="button" onclick="quickLike('+jsId(post.id)+',event)">'+(mineR||'❤️')+' '+(mineR?'Liked':'Like')+'</button>'
        +'<button class="dx-row" type="button" onclick="downloadPost('+jsId(post.id)+')">Download</button>'
        +'<button class="dx-row dx-share" type="button" onclick="sharePost('+jsId(post.id)+')"><span class="share-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="m8.3 10.8 7.4-4"/><path d="m8.3 13.2 7.4 4"/></svg></span>Share</button>'
        +'<button class="dx-row" type="button" onclick="toggleSave('+jsId(post.id)+')">'+(isSaved(post.id)?'Saved':'Save')+'</button>'
        +'<button class="dx-pin" type="button" onclick="requestPinAction('+jsId(post.id)+')"><b>Pin</b><i>10 Coins · 48h</i></button>'
        +removeBtn
        +'</div>';
      var contactNotice=postDetailContactNoticeHtml(post.id);
      var dxStats='<div class="dx-stats">'
        +'<div><div class="n">'+neonChip('views','')+'<b data-views-id="'+String(post.id).replace(/"/g,'')+'">'+displayViews(post.views)+'</b></div><em>views</em></div>'
        +'<div><div class="n">'+neonChip('likes','')+'<b data-likes-id="'+String(post.id).replace(/"/g,'')+'">'+(post.likes||0)+'</b></div><em>likes</em></div>'
        +'<div><div class="n">'+neonChip('comments','')+'<b>'+comments.length+'</b></div><em>comments</em></div>'
        +'<div><div class="n">'+neonChip('downloads','')+'<b>'+postDlCount(post)+'</b></div><em>downloads</em></div>'
        +'<div><div class="n">'+neonChip('extends','')+'<b>'+(post.extensions||0)+'</b></div><em>extends</em></div>'
        +'<div><div class="n">'+neonChip('saves','')+'<b>'+postSaveCount(post)+'</b></div><em>saves</em></div>'
        +'</div>';
      var detailTitle=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(post.title||''):(post.title||'');
      var detailDesc=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(post.desc||''):(post.desc||'');
      // Same Wall/Feed game identity badge — clickable navigation to the game route.
      var detailGameBadge='';
      try{
        if(typeof gameOriginBadgeHtml==='function') detailGameBadge=gameOriginBadgeHtml(post)||'';
      }catch(eBadge){detailGameBadge=''}
      var detailDisplayName=isVerifiedUser(post.user)?nameWithVerified(post.user):('@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(post.user):post.user));
      var detailTimerHtml=permanent?'':hourTimerHtml(post.expires,rem);
      var detailHeadEnd=(detailGameBadge||detailTimerHtml)
        ? ('<div class="post-h-end">'+(detailGameBadge||'')+(detailTimerHtml||'')+'</div>')
        : '';
      var showTechId=false;
      try{showTechId=typeof isAdmin==='function'&&isAdmin()}catch(eAdm){showTechId=false}
      var techIdHtml=showTechId?('<p style="font-size:11px;color:var(--muted);text-align:center;margin-top:10px">Post ID: '+esc(String(post.id))+'</p>'):'';
      document.getElementById('detail-content').innerHTML='<div class="post"><div class="post-h"><div class="av">'+avatarHtml(post.user)+'</div><div class="post-meta"><div class="'+uCls+'" '+uClick+'>'+detailDisplayName+'</div><div class="post-time">'+ago(post.created)+'</div></div>'+detailHeadEnd+'</div><div class="post-b"><div class="dx-title">'+esc(detailTitle)+(tierBadgeDetail?' '+tierBadgeDetail:'')+'</div>'+(detailDesc?'<div class="dx-desc">'+esc(detailDesc)+'</div>':'')+'<div class="tags">'+publicTags(post.tags||[]).map(function(t){return '<span class="tag">#'+esc(t)+'</span>'}).join('')+'</div></div>'+media+((!permanent && rem>0 && rem<4*3600000)?'<div style="margin:8px 14px;background:rgba(255,59,48,.14);border:1px solid rgba(255,59,48,.4);color:#ff8a8a;border-radius:12px;padding:10px 12px;font-size:13px;font-weight:800;text-align:center;display:flex;align-items:center;justify-content:center;gap:6px"><i class="neon-ico ico-hourglass st-ico"></i> '+fmt(rem)+' left · extend or he’s gone</div>':'')+dxStats+reactBarHtml(post)+'<div style="padding:12px 14px">'+acts+contactNotice+'</div>'+extHtml+'<div class="cmt-box" style="padding:0 14px 14px"><div class="cmt-in"><input type="text" id="cmt-in" autocomplete="off" enterkeyhint="send" placeholder="Say it to '+esc(who)+'…"/><button class="btn btn-primary btn-sm" type="button" id="cmt-send" data-post-id="'+esc(String(post.id))+'" onclick="try{addComment('+jsId(post.id)+')}catch(e){console.error(e)}">Send</button></div><div class="cmt-list">'+(comments.map(function(c,ci){return commentCardHtml(post,c,ci)}).join('')||'<div class="cmt">Nobody has spoken to him yet.</div>')+'</div>'+techIdHtml+'</div></div>';
      showPanel('detail');
      window.__blockFeedTap=Date.now()+500;
      function pinDetailTop(){
        try{forceTop()}catch(e){}
        try{
          var box=document.getElementById('detail-content');
          if(box) box.scrollTop=0;
          var pan=document.getElementById('panel-detail');
          if(pan) pan.scrollTop=0;
          var media=document.querySelector('#detail-content .post-h');
          if(media) media.scrollIntoView({block:'start',inline:'nearest'});
        }catch(e){}
      }
      pinDetailTop();
      setTimeout(pinDetailTop,30);
      setTimeout(pinDetailTop,120);
      setTimeout(pinDetailTop,280);
      try{bindDetailGallery()}catch(e){}
      try{document.querySelectorAll('#detail-content .lazy-video').forEach(function(el){warmVideoThumb(el)})}catch(e){}
      try{maybeSoftPaywall(post)}catch(e){}
      try{
        var author=String(post.user||'');
        var anonPost=/^anon/i.test(author)||author==='guest'||author.indexOf('Anon_')===0;
        if(!isRegistered() && anonPost && Number(post.views||0)>20){
          var box=document.getElementById('detail-content');
          if(box && !document.getElementById('claim-hook')){
            var h=document.createElement('div');
            h.id='claim-hook';
            h.style.cssText='margin:0 14px 12px;background:rgba(255,106,0,.1);border:1px solid rgba(255,106,0,.35);border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.4';
            h.innerHTML='This post has <b>'+displayViews(post.views)+' views</b>. Register in 10 seconds so your own posts don’t stay as a guest.';
            var b=document.createElement('button');
            b.type='button';b.className='btn btn-primary btn-sm';
            b.style.cssText='width:100%;margin-top:8px';
            b.textContent='Claim a real name';
            b.onclick=function(){showPanel('profile')};
            h.appendChild(b);
            box.appendChild(h);
          }
        }
      }catch(e){}
      if(focusComment){setTimeout(function(){var el=document.getElementById('cmt-in');if(el){el.focus();try{el.scrollIntoView({behavior:'smooth',block:'center'})}catch(e){}}},300)};
      try{bindDetailCommentForm(post.id)}catch(eBindCmt){}
    }
    async function openUser(username){
      try{if(username&&typeof reportDailyActivity==='function') reportDailyActivity('profile_visit', String(username).replace(/^@/,''))}catch(ePV){}
      if(!userClickable(username))return;
      var requested=String(username||'').replace(/^@/,'').trim();
      if(!requested)return;
      // Resolve aliases from local/cache first so first paint is instant; refresh in background.
      try{seedKnownUsernameAliases()}catch(e){}
      try{
        var localAliases=loadLocalUsernameAliases();
        Object.keys(localAliases||{}).forEach(function(k){__usernameAliasMap[k]=localAliases[k]});
      }catch(e){}
      username=resolveCurrentUsername(requested)||requested;
      if(isUserBanned(username)){
        toast('This account is banned');
        return;
      }
      // Remember where we came from (search/explore) so Back does not dump to Extend.
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        if(pid && pid!=='panel-user'){
          window.__userFrom=pid.replace('panel-','');
        }
      }catch(e){}
      window.__openUserGen=(Number(window.__openUserGen)||0)+1;
      var navGen=window.__openUserGen;
      viewingUser=username;
      var featBadge=isFeaturedProfile(username)?featuredProfileBadgeHtml():'';
      function paintUserChrome(name){
        var ut=document.getElementById('user-title');
        if(ut){
          if(isVerifiedUser(name)) ut.innerHTML=nameWithVerified(name)+featBadge;
          else if(featBadge) ut.innerHTML='@'+esc(name)+featBadge;
          else ut.textContent='@'+name;
        }
        var un=document.getElementById('user-name');
        if(un){
          if(isVerifiedUser(name)) un.innerHTML=nameWithVerified(name)+featBadge;
          else if(featBadge) un.innerHTML='@'+esc(name)+featBadge;
          else un.textContent='@'+name;
        }
      }
      paintUserChrome(username);
      var av=document.getElementById('user-avatar');
      if(av){
        var cachedAv=null;
        try{cachedAv=avatarUrlFor(username)||avatarUrlFor(requested)}catch(e){}
        if(cachedAv) av.innerHTML='<img src="'+cachedAv+'" alt=""/>';
        else av.textContent=username.charAt(0).toUpperCase();
      }
      var bioEl=document.getElementById('user-bio');
      if(bioEl) bioEl.innerHTML='<span style="color:var(--muted)">Loading profile…</span>';
      var links=document.getElementById('user-links');
      if(links) links.innerHTML='';
      var ups=posts.filter(function(x){return sameAccountPost(x, username)});
      var statsEl=document.getElementById('user-stats');
      if(statsEl){
        statsEl.innerHTML=profileStatsHtml(ups,{comments:0,saves:sumSavesOnPosts(ups),username:username,xp:0});
      }
      var upBox=document.getElementById('user-posts');
      var gCount=document.getElementById('user-gallery-count');
      if(upBox){
        if(ups.length){
          // Instant local posts so search→profile never looks frozen while SB/CF load.
          upBox.innerHTML='<div class="user-posts-grid">'+ups.slice(0,24).map(function(p){return postCardHtml(p,true)}).join('')+'</div>';
        }else{
          upBox.innerHTML='<div class="gallery-empty">Loading gallery…</div>';
        }
      }
      if(gCount) gCount.textContent=ups.length?(ups.length+' posts'):'';
      var fb=document.getElementById('btn-follow');
      var mb=document.getElementById('btn-msg-user');
      var can=isRegistered()&&currentUser&&currentUser.name&&!accountNamesMatch(username, currentUser.name);
      if(fb){fb.style.display=can?'inline-block':'none';fb.textContent='Follow'}
      if(mb) mb.style.display=can?'inline-block':'none';
      window.__profileFeedView='all';
      // Paint-first: leave search immediately; never await network before showPanel.
      showPanel('user');
      try{setPanelRoute('user',{extra:username,replace:true})}catch(e){}
      try{forceTop()}catch(e){}
      try{loadFollowCounts(username,'user-follow-stats')}catch(e){}
      try{paintProfileStoryRing('user-av-wrap', username, accountNamesMatch(username, currentUser&&currentUser.name))}catch(e){}

      (async function(){
        var stillHere=function(){return window.__openUserGen===navGen && normUserKey(viewingUser)===normUserKey(username)};
        var p=null;
        var otherXp=0;
        try{await refreshUsernameAliasMap(false)}catch(e){}
        if(!stillHere()) return;
        var resolved=resolveCurrentUsername(requested)||requested;
        if(resolved && normUserKey(resolved)!==normUserKey(username)){
          username=resolved;
          viewingUser=username;
          paintUserChrome(username);
          try{setPanelRoute('user',{extra:username,replace:true})}catch(e){}
        }
        if(isUserBanned(username)){
          toast('This account is banned');
          try{showPanel(window.__userFrom||'explore')}catch(e){}
          return;
        }
        try{
          delete profileCache[username];
          delete profileCache[requested];
          p=await loadProfile(username,true);
          if(!p && requested && normUserKey(requested)!==normUserKey(username)){
            try{p=await loadProfile(requested,true)}catch(e){}
          }
        }catch(e){console.warn('profile load',e);p=null}
        if(!stillHere()) return;
        try{
          if(sb){
            var xr=await sbQueryTimeout(sb.from('profiles').select('xp').ilike('username',username).maybeSingle(),6000,{data:null,error:null});
            if((!xr.data||xr.data.xp==null) && requested){
              xr=await sbQueryTimeout(sb.from('profiles').select('xp').ilike('username',requested).maybeSingle(),6000,{data:null,error:null});
            }
            if(xr.data&&xr.data.xp!=null) otherXp=Number(xr.data.xp)||0;
            if(p) p.xp=otherXp;
            else if(xr.data) p={username:username,xp:otherXp};
          }
        }catch(e){console.warn('xp fetch',e)}
        if(!stillHere()) return;
        if(av){
          if(p&&p.avatar_url) av.innerHTML='<img src="'+p.avatar_url+'" alt=""/>';
          else av.textContent=username.charAt(0).toUpperCase();
        }
        try{paintProfileStoryRing('user-av-wrap', username, accountNamesMatch(username, currentUser&&currentUser.name))}catch(e){}
        var pxu=parseProfileExtra(p&&p.bio?p.bio:'');
        try{paintProfileBanner('user-banner', pxu.bn||'')}catch(eBn){}
        if(bioEl){
          var publicBio=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(pxu.text||''):(pxu.text||'');
          bioEl.innerHTML=(publicBio?esc(publicBio):'No bio yet')+profileChipsHtml(pxu);
        }
        if(links){
          links.innerHTML='';
          if(p&&p.twitter){var _tw=String(p.twitter).trim();if(_tw.indexOf('http')===0){_tw=_tw.replace(/^.*x\.com\//i,'').replace(/^.*twitter\.com\//i,'').split(/[/?#]/)[0];}_tw=_tw.replace(/^@/,'');links.innerHTML+='<a href="'+linkUrl(p.twitter,'x')+'" target="_blank" rel="noopener">𝕏 @'+esc(_tw||'twitter')+'</a>';}
          if(p&&p.telegram){var _tg=String(p.telegram).trim();if(/t\.me\//i.test(_tg)){_tg=_tg.replace(/^.*t\.me\//i,'').split(/[/?#]/)[0];}else{_tg=_tg.replace(/^@/,'');}links.innerHTML+='<a href="'+linkUrl(p.telegram,'tg')+'" target="_blank" rel="noopener">✈️ @'+esc(_tg||'telegram')+'</a>';}
          if(p&&p.link){links.innerHTML+='<a href="'+linkUrl(p.link,'web')+'" target="_blank" rel="noopener">🔗 Link</a>';}
        }
        can=isRegistered()&&currentUser&&currentUser.name&&!accountNamesMatch(username, currentUser.name);
        if(fb){
          fb.style.display=can?'inline-block':'none';fb.textContent='Follow';
          if(can&&sb){
            sbQueryTimeout(sb.from('follows').select('*').eq('follower',currentUser.name).eq('following',username).maybeSingle(),5000,{data:null})
              .then(function(r){if(stillHere()&&r&&r.data)fb.textContent='Following'});
          }
        }
        if(mb) mb.style.display=can?'inline-block':'none';
        ups=posts.filter(function(x){return sameAccountPost(x, username)});
        try{paintJoinedDate('user-joined', p, ups)}catch(eJ){}
        if(statsEl){
          statsEl.innerHTML=profileStatsHtml(ups,{comments:0,saves:sumSavesOnPosts(ups),username:username,xp:otherXp});
        }

        var gallery=[];
        var uname=normUserKey(username);
        var galleryTimedOut=false;
        try{
          var sbRows=await sbQueryTimeout(Promise.resolve(fetchSbPostsForAccount(username,{limit:120})).catch(function(){return[]}),10000,null);
          if(sbRows==null){ galleryTimedOut=true; sbRows=[]; }
          (sbRows||[]).forEach(function(item){
            if(!item)return;
            applyDisplayUsernameToPost(item);
            gallery.push(item);
            if(!posts.some(function(pp){return String(pp.id)===String(item.id)}))posts.push(item);
          });
        }catch(e){console.warn('sb user gallery',e)}
        if(!stillHere()) return;
        try{
          var cf=await fetchCfFeed();
          (cf||[]).forEach(function(row){
            var who=String(row.username||row.user||'');
            if(!accountNamesMatch(who, username) && normUserKey(who)!==uname) return;
            var item=cfRowToFeed(row);
            if(!item)return;
            item._cf=true;
            applyDisplayUsernameToPost(item);
            if(!gallery.some(function(g){return String(g.id)===String(item.id)})) gallery.push(item);
            if(!posts.some(function(pp){return String(pp.id)===String(item.id)}))posts.push(item);
          });
        }catch(e){console.warn('gallery',e)}
        if(!stillHere()) return;
        try{
          var localArch=JSON.parse(localStorage.getItem('rs_id_archive')||'[]')||[];
          localArch.forEach(function(r){
            if(!accountNamesMatch(r.username, username) && normUserKey(r.username)!==uname) return;
            if(gallery.some(function(g){return String(g.id)===String(r.id)}))return;
            var item={id:r.id,user:resolveCurrentUsername(r.username)||r.username,title:r.title||'',desc:r.description||'',tags:r.tags||[],created:new Date(r.created_at||Date.now()).getTime(),expires:0,views:r.views||0,likes:r.likes_count||0,image:r.image_url,images:r.image_url?[r.image_url]:[],featuredUntil:0,_cf:true};
            gallery.push(item);
            if(!posts.some(function(pp){return String(pp.id)===String(item.id)}))posts.push(item);
          });
        }catch(e){}
        if(!gallery.length) gallery=(ups||[]).filter(function(pp){return !!pp});
        window.__profileGalleryItems=gallery;
        try{setupProfileFeedTabs()}catch(e){}
        if(gCount) gCount.textContent=gallery.length?(gallery.length+' posts'):'';
        try{paintJoinedDate('user-joined', p, gallery)}catch(eJ2){}
        if(statsEl){
          statsEl.innerHTML=profileStatsHtml(gallery,{comments:0,saves:sumSavesOnPosts(gallery),username:username,xp:otherXp});
          if(gallery.length){
            countCommentsForPosts(gallery.map(function(pp){return pp.id})).then(function(c){
              if(!stillHere()||!statsEl)return;
              statsEl.innerHTML=profileStatsHtml(gallery,{comments:c,saves:sumSavesOnPosts(gallery),username:username,xp:otherXp});
            });
          }
        }
        if(upBox){
          if(!gallery.length){
            upBox.innerHTML=galleryTimedOut
              ? '<div class="gallery-empty">Couldn’t load posts. <button type="button" class="btn btn-ghost btn-sm" onclick="openUser(\''+String(username).replace(/'/g,'')+'\')">Retry</button></div>'
              : '<div class="gallery-empty">No publications yet</div>';
          }else{
            var mineProf=false;
            try{mineProf=!!(currentUser&&currentUser.name&&accountNamesMatch(username, currentUser.name))}catch(eM){}
            // One continuous publication history — regular / games / extend / IDs / etc.
            upBox.innerHTML=typeof profilePublicationsHtml==='function'
              ? profilePublicationsHtml(gallery,{mine:mineProf,empty:'No publications yet'})
              : '<div class="user-posts-grid">'+gallery.map(function(pp){return postCardHtml(pp,true)}).join('')+'</div>';
            try{setupProfileGallerySwipes()}catch(e){}
          }
        }
        if(!p && !gallery.length && !ups.length){
          try{toast('Profile could not be fully loaded')}catch(e){}
        }
      })().catch(function(err){
        console.warn('openUser',err);
        try{
          if(window.__openUserGen===navGen && upBox && /Loading gallery/.test(upBox.innerHTML||'')){
            upBox.innerHTML='<div class="gallery-empty">Couldn’t open profile. <button type="button" class="btn btn-ghost btn-sm" onclick="openUser(\''+String(username).replace(/'/g,'')+'\')">Retry</button></div>';
          }
        }catch(e){}
        try{toast('Couldn’t load this profile')}catch(e2){}
      });
    }
    window.openUser=openUser;
    function compressVideoFile(file){
      return new Promise(function(resolve,reject){
        if(!file)return reject(new Error('no file'));
        if(file.size>100*1024*1024)return reject(new Error('Video over 100 MB'));
        if(file.size<40*1024*1024){
          var r=new FileReader();
          r.onload=function(){resolve(r.result)};
          r.onerror=reject;r.readAsDataURL(file);return;
        }
        var url=URL.createObjectURL(file);
        var v=document.createElement('video');
        v.muted=true;v.playsInline=true;v.src=url;
        v.onloadeddata=function(){
          try{
            var w=v.videoWidth||640,h=v.videoHeight||360;
            var max=720;
            if(w>max){h=Math.round(h*max/w);w=max}
            var c=document.createElement('canvas');c.width=w;c.height=h;
            var ctx=c.getContext('2d');
            var stream=c.captureStream(15);
            var rec=new MediaRecorder(stream,{mimeType:MediaRecorder.isTypeSupported('video/webm;codecs=vp8')?'video/webm;codecs=vp8':'video/webm',videoBitsPerSecond:900000});
            var chunks=[];
            rec.ondataavailable=function(ev){if(ev.data&&ev.data.size)chunks.push(ev.data)};
            rec.onstop=function(){
              URL.revokeObjectURL(url);
              var blob=new Blob(chunks,{type:'video/webm'});
              var fr=new FileReader();
              fr.onload=function(){resolve(fr.result)};
              fr.onerror=reject;fr.readAsDataURL(blob);
            };
            rec.start();
            var t=0,dur=Math.min(v.duration||20,45);
            function tick(){
              if(t>=dur){try{rec.stop()}catch(e){}return}
              v.currentTime=t;
              ctx.drawImage(v,0,0,w,h);
              t+=1/15;
              setTimeout(tick,70);
            }
            tick();
          }catch(err){
            var r=new FileReader();
            r.onload=function(){resolve(r.result)};
            r.onerror=reject;r.readAsDataURL(file);
          }
        };
        v.onerror=function(){
          var r=new FileReader();
          r.onload=function(){resolve(r.result)};
          r.onerror=reject;r.readAsDataURL(file);
        };
      });
    }
    async function handlePhoto(e){
      var files=e.target.files;if(!files||!files.length)return;
      var maxPhotos=getPhotoMax();
      if(photos.length>=maxPhotos){toast('Max '+maxPhotos+' files');return}
      toast('Compressing…');
      try{
        for(var i=0;i<files.length&&photos.length<maxPhotos;i++){
          var f=files[i];
          var isVid=/video|\.mp4|\.mov|\.webm/i.test((f.type||'')+' '+(f.name||''));
          if(isVid){
            if(f.size>100*1024*1024){toast('Video max 100 MB');continue}
            toast('Compressing video…');
            photos.push(await compressVideoFile(f));
          }else{
            if(f.size>20*1024*1024){toast('Photo too large');continue}
            photos.push(await compressImage(f,1200,350000,0.68));
          }
        }
        renderPhotoPreviews();
        toast(photos.length+' file(s) ready');
      }catch(err){toast((err&&err.message)||'Media error')}
      e.target.value='';
    }
    
    function compressDataUrl(dataUrl, maxW, maxBytes, quality){
      maxW=maxW||900; maxBytes=maxBytes||200000; quality=quality||0.55;
      return new Promise(function(resolve){
        if(!dataUrl||dataUrl.indexOf('data:')!==0){resolve(dataUrl);return}
        var img=new Image();
        img.onload=function(){
          try{
            var w=img.width,h=img.height;
            if(w>maxW){h=Math.round(h*maxW/w);w=maxW}
            if(h>maxW){w=Math.round(w*maxW/h);h=maxW}
            var c=document.createElement('canvas');c.width=w;c.height=h;
            c.getContext('2d').drawImage(img,0,0,w,h);
            var q=quality;
            function enc(){
              var out=c.toDataURL('image/jpeg',q);
              var bytes=Math.floor((out.length-22)*0.75);
              if(bytes>maxBytes && q>0.3){q-=0.07;enc();return}
              resolve(out);
            }
            enc();
          }catch(e){resolve(dataUrl)}
        };
        img.onerror=function(){resolve(dataUrl)};
        img.src=dataUrl;
      });
    }
    async function compressOnePost(row){
      var raw=row.image_url;
      if(!raw)return null;
      // already URL and not huge base64
      if(typeof raw==='string' && raw.indexOf('http')===0 && raw.indexOf('data:')!==0)return null;
      var list=[];
      try{list=parseImages(raw)}catch(e){list=raw?[raw]:[]}
      if(!list.length)return null;
      var needs=list.some(function(s){return s&&s.indexOf('data:')===0});
      if(!needs)return null;
      var out=[];
      for(var i=0;i<list.length;i++){
        var src=list[i];
        if(!src)continue;
        if(src.indexOf('data:')===0){
          var small=await compressDataUrl(src,1200,350000,0.68);
          var blob=dataUrlToBlob(small);
          if(blob&&sb){
            try{
              var path='feed/opt_'+row.id+'_'+i+'_'+Date.now()+'.jpg';
              var up=await sb.storage.from('posts').upload(path,blob,{contentType:'image/jpeg',upsert:true});
              if(!up.error){
                var pub=sb.storage.from('posts').getPublicUrl(path);
                out.push((pub.data&&pub.data.publicUrl)||small);
              } else out.push(small);
            }catch(e){out.push(small)}
          } else out.push(small);
        } else out.push(src);
      }
      if(!out.length)return null;
      return out.length===1?out[0]:JSON.stringify(out);
    }
    async function compressOldPosts(){
      if(!sb){toast('DB offline');return}
      var st=document.getElementById('compress-status');
      var btn=document.getElementById('btn-compress-old');
      if(btn)btn.disabled=true;
      try{
        if(st)st.textContent='Fetching posts…';
        var res=await sb.from('posts').select('id,image_url').order('id',{ascending:false}).limit(80);
        if(res.error)throw res.error;
        var rows=res.data||[];
        var done=0, changed=0, skipped=0, failed=0;
        for(var i=0;i<rows.length;i++){
          var row=rows[i];
          if(st)st.textContent='Processing '+ (i+1) +'/'+rows.length+' (optimized: '+changed+')…';
          try{
            var next=await compressOnePost(row);
            if(!next){skipped++;continue}
            var up=await sb.from('posts').update({image_url:next}).eq('id',row.id);
            if(up.error){failed++;console.warn(up.error)}
            else changed++;
          }catch(e){failed++;console.warn(e)}
          done++;
          // small pause so UI breathes
          await new Promise(function(r){setTimeout(r,80)});
        }
        if(st)st.textContent='Done. Optimized: '+changed+' · skipped: '+skipped+' · failed: '+failed;
        toast('Compression done: '+changed+' posts');
        loadPosts();
      }catch(e){
        console.error(e);
        if(st)st.textContent='Error: '+(e.message||e);
        toast('Compression error');
      }
      if(btn)btn.disabled=false;
    }

    function dataUrlToBlob(dataUrl){
      try{
        var arr=dataUrl.split(','), mime=(arr[0].match(/:(.*?);/)||[])[1]||'image/jpeg';
        var bstr=atob(arr[1]||''), n=bstr.length, u8=new Uint8Array(n);
        while(n--)u8[n]=bstr.charCodeAt(n);
        return new Blob([u8],{type:mime});
      }catch(e){return null}
    }
    async function uploadPostPhotos(list){
      var out=[];
      list=list||[];
      window.__lastUploadPosters=window.__lastUploadPosters||{};
      for(var i=0;i<list.length;i++){
        var src=list[i];
        if(!src)continue;
        try{setPublishProgress(10+Math.round((i/Math.max(1,list.length))*45), 'Compressing '+(i+1)+'/'+list.length)}catch(e){}
        if(src.indexOf('http://')===0||src.indexOf('https://')===0){out.push(src);continue}
        var isVid=/^data:video\//i.test(String(src));
        if(!isVid && typeof compressDataUrl==='function' && String(src).indexOf('data:')===0){
          try{src=await compressDataUrl(src,1000,180000,0.62)}catch(e){}
        }
        try{setPublishProgress(20+Math.round((i/Math.max(1,list.length))*40), 'Uploading '+(i+1)+'/'+list.length)}catch(e){}
        try{
          var blob=dataUrlToBlob(src);
          if(!blob && String(src).indexOf('data:')===0) blob=await(await fetch(src)).blob();
          if(blob){
            var vExt='mp4';
            var vType=blob.type||(isVid?'video/mp4':'image/jpeg');
            if(/webm/i.test(vType)) vExt='webm';
            else if(/quicktime|video\/mov/i.test(vType)) vExt='mov';
            var file=new File([blob],'p'+i+'.'+(isVid?vExt:'jpg'),{type:vType});
            // Wall / roulette / game proofs historically skipped Fast Start → moov-at-end
            // MP4s that force Safari to pull nearly the whole file before first frame.
            if(isVid && typeof ensureMp4FastStart==='function'){
              try{
                file=await ensureMp4FastStart(file);
              }catch(eFs){console.warn('wall faststart',eFs)}
            }
            // Local poster from the same bytes — never download the just-uploaded MP4.
            if(isVid && typeof grabVideoPoster==='function'){
              try{
                var posterBlob=await grabVideoPoster(file);
                if(posterBlob&&posterBlob.size>400){
                  var thumbFile=new File([posterBlob],'vthumb_wall_'+Date.now()+'.jpg',{type:'image/jpeg'});
                  var thumbUrl=await uploadCfFile(thumbFile);
                  if(thumbUrl) window.__lastUploadPosters[i]=thumbUrl;
                }
              }catch(eTh){console.warn('wall vthumb',eTh)}
            }
            var cfUrl=await uploadCfFile(file);
            if(cfUrl && String(cfUrl).indexOf('http')===0){out.push(cfUrl);continue}
          }
        }catch(e){console.warn('cf photo',e)}
      }
      return out;
    }
    
    var idFaceImg=null,idBodyImg=null,idCardDataUrl='',idShareBusy=false;
    function loadIdImage(file){
      return new Promise(function(resolve){
        if(!file){resolve(null);return}
        var reader=new FileReader();
        reader.onload=function(){
          var img=new Image();
          img.onload=function(){resolve(img)};
          img.onerror=function(){resolve(null)};
          img.src=reader.result;
        };
        reader.onerror=function(){resolve(null)};
        reader.readAsDataURL(file);
      });
    }
    function idRoundRect(ctx,x,y,w,h,r){
      r=Math.min(r||12,w/2,h/2);
      ctx.beginPath();
      ctx.moveTo(x+r,y);
      ctx.arcTo(x+w,y,x+w,y+h,r);
      ctx.arcTo(x+w,y+h,x,y+h,r);
      ctx.arcTo(x,y+h,x,y,r);
      ctx.arcTo(x,y,x+w,y,r);
      ctx.closePath();
    }
    function drawIdPhoto(ctx,img,x,y,w,h){
      if(!img){
        ctx.fillStyle='#141414';
        idRoundRect(ctx,x,y,w,h,12);ctx.fill();
        ctx.strokeStyle='#333';ctx.lineWidth=2;
        idRoundRect(ctx,x,y,w,h,12);ctx.stroke();
        ctx.fillStyle='#555';ctx.font='14px sans-serif';ctx.textAlign='center';
        ctx.fillText('PHOTO',x+w/2,y+h/2);
        return;
      }
      ctx.save();
      idRoundRect(ctx,x,y,w,h,12);ctx.clip();
      var ir=img.width/img.height,br=w/h,dw,dh,dx,dy;
      if(ir>br){dh=h;dw=h*ir;dx=x-(dw-w)/2;dy=y;}
      else{dw=w;dh=w/ir;dx=x;dy=y-(dh-h)/2;}
      ctx.drawImage(img,dx,dy,dw,dh);
      ctx.restore();
      ctx.strokeStyle='rgba(124,58,237,0.5)';ctx.lineWidth=2;
      idRoundRect(ctx,x,y,w,h,12);ctx.stroke();
    }
    var idRenderMode = 'id';

    function renderIdCard(){
      if(idRenderMode === 'pea'){ renderPeaCard(); return; }
      renderIdCardLayout();
    }

    function renderIdCardLayout(){
      var c=document.getElementById('id-canvas');
      if(!c)return;
      c.width=1080;c.height=680;
      var ctx=c.getContext('2d');
      var W=c.width,H=c.height;
      var loc=(document.getElementById('id-loc')||{}).value||'';
      var social=(document.getElementById('id-social')||{}).value||'';
      var fileNo='RS-'+String(Date.now()).slice(-6);
      function publicHandle(){
        var h=String(social||'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig,'').replace(/\d{6,}/g,'').trim();
        if(!h) return 'Anonymous';
        h=h.replace(/^@+/,'');
        return ('@'+h).slice(0, 24);
      }
      function publicCity(raw){
        var s=String(raw||'').trim();
        if(!s) return '—';
        if(/\d{3}[-.\s]?\d{3}/.test(s) || /\b(street|st\.|avenue|ave\.|road|rd\.|blvd|lane|ln\.|drive|dr\.|apt|suite|address)\b/i.test(s) || /^\d+\s/.test(s)){
          var parts=s.split(',').map(function(x){return x.trim()}).filter(Boolean);
          var city=parts.length>1?parts[parts.length-1]:'';
          if(city && !/^\d/.test(city) && !/\d{3}/.test(city)) return city.slice(0, 28);
          return 'City only';
        }
        return s.split(',')[0].replace(/\d+/g,'').trim().slice(0, 28) || '—';
      }

      var bg=ctx.createLinearGradient(0,0,W,H);
      bg.addColorStop(0,'#12081c');bg.addColorStop(0.45,'#1a0b28');bg.addColorStop(1,'#0b0612');
      ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
      var glow=ctx.createRadialGradient(W*0.78,80,20,W*0.7,120,420);
      glow.addColorStop(0,'rgba(255,122,24,0.22)');glow.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='#ff7a18';ctx.lineWidth=6;
      idRoundRect(ctx,18,18,W-36,H-36,28);ctx.stroke();
      ctx.strokeStyle='rgba(168,85,247,0.55)';ctx.lineWidth=2;
      idRoundRect(ctx,28,28,W-56,H-56,22);ctx.stroke();

      ctx.textAlign='center';
      ctx.font='700 18px system-ui,-apple-system,Arial';
      ctx.fillStyle='#ffb067';
      ctx.fillText('✦  IDENTIFICATION CARD  ✦',W/2,62);
      ctx.font='900 42px system-ui,-apple-system,Arial';
      var s1='Ruining',s2='Subs';
      var w1=ctx.measureText(s1).width,w2=ctx.measureText(s2).width,bx=(W-w1-w2-6)/2;
      ctx.textAlign='left';
      ctx.fillStyle='#fff';ctx.fillText(s1,bx,108);
      ctx.fillStyle='#ff7a18';ctx.fillText(s2,bx+w1+6,108);
      ctx.font='700 13px system-ui';ctx.fillStyle='#c4b5fd';
      ctx.fillText('FILED PUBLIC · CANNOT BE ERASED FOR FREE',bx,132);

      function chip(x,y,w,h,label,val){
        ctx.fillStyle='rgba(255,255,255,0.04)';
        idRoundRect(ctx,x,y,w,h,14);ctx.fill();
        ctx.strokeStyle='rgba(255,122,24,0.28)';ctx.lineWidth=1.5;
        idRoundRect(ctx,x,y,w,h,14);ctx.stroke();
        ctx.textAlign='left';
        ctx.fillStyle='#ff9a4a';ctx.font='700 11px system-ui';
        ctx.fillText(label,x+14,y+22);
        ctx.fillStyle='#fff';ctx.font='800 20px system-ui';
        var t=String(val||'—');
        while(ctx.measureText(t).width>w-28){var fs=parseInt((ctx.font.match(/(\d+)px/)||[0,'20'])[1],10)-1;if(fs<13)break;ctx.font='800 '+fs+'px system-ui';}
        ctx.fillText(t,x+14,y+48);
      }
      var left=48,top=168,cw=430;
      chip(left,top,cw,72,'PUBLIC HANDLE',publicHandle());
      chip(left,top+88,cw,72,'CITY',publicCity(loc));
      chip(left,top+176,cw,72,'CONSENT','Shared by choice');

      function photo(img,x,y,w,h,tag){
        ctx.save();
        idRoundRect(ctx,x,y,w,h,18);ctx.clip();
        ctx.fillStyle='#140c1c';ctx.fillRect(x,y,w,h);
        if(img){
          try{
            var iw=img.width||1,ih=img.height||1,scale=Math.max(w/iw,h/ih);
            ctx.drawImage(img,x+(w-iw*scale)/2,y+(h-ih*scale)/2,iw*scale,ih*scale);
          }catch(e){}
        }else{
          ctx.fillStyle='#6b5b7a';ctx.font='700 14px system-ui';ctx.textAlign='center';
          ctx.fillText(tag,x+w/2,y+h/2);
        }
        ctx.restore();
        ctx.strokeStyle='#ff7a18';ctx.lineWidth=3;
        idRoundRect(ctx,x,y,w,h,18);ctx.stroke();
        ctx.fillStyle='rgba(0,0,0,0.55)';
        idRoundRect(ctx,x+10,y+h-34,72,22,8);ctx.fill();
        ctx.fillStyle='#ffb067';ctx.font='800 11px system-ui';ctx.textAlign='left';
        ctx.fillText(tag,x+22,y+h-19);
      }
      photo(typeof idFaceImg!=='undefined'?idFaceImg:null,510,158,250,370,'FACE');
      photo(typeof idBodyImg!=='undefined'?idBodyImg:null,776,158,250,370,'BODY');

      ctx.fillStyle='rgba(255,122,24,0.12)';
      idRoundRect(ctx,48,H-92,W-96,52,16);ctx.fill();
      ctx.strokeStyle='rgba(255,122,24,0.45)';ctx.lineWidth=1.5;
      idRoundRect(ctx,48,H-92,W-96,52,16);ctx.stroke();
      ctx.font='800 18px system-ui';ctx.textAlign='left';
      ctx.fillStyle='#fff';ctx.fillText('EXPOSED ON',70,H-58);
      var mid=ctx.measureText('EXPOSED ON ').width;
      ctx.fillStyle='#fff';ctx.fillText('Ruining',70+mid,H-58);
      ctx.fillStyle='#ff7a18';ctx.fillText('Subs',70+mid+ctx.measureText('Ruining').width,H-58);
      ctx.fillStyle='#c4b5fd';ctx.font='700 13px system-ui';ctx.textAlign='right';
      ctx.fillText(fileNo+'  ·  ruiningsubs.com',W-70,H-58);

      try{idCardDataUrl=c.toDataURL('image/jpeg',0.93);}catch(e){idCardDataUrl=null;}
      var act=document.getElementById('id-actions');if(act)act.style.display='block';
      try{var b=document.getElementById('btn-id-share-here');if(b)b.onclick=idCardShareHere;}catch(e){}
    }

    function renderPeaCard(){
      var c=document.getElementById('id-canvas');
      if(!c)return;
      // Clean full-width PEA, large side-by-side photos, minimal empty space
      c.width=900;c.height=1280;
      var ctx=c.getContext('2d');
      var W=c.width,H=c.height;

      ctx.fillStyle='#0a0202';ctx.fillRect(0,0,W,H);
      var g1=ctx.createRadialGradient(W*0.5,H*0.18,30,W*0.5,H*0.45,850);
      g1.addColorStop(0,'#5c1010');g1.addColorStop(0.45,'#2a0808');g1.addColorStop(0.8,'#140404');g1.addColorStop(1,'#050101');
      ctx.fillStyle=g1;ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='rgba(90,25,25,0.4)';ctx.lineWidth=4;
      for(var side=0;side<2;side++){
        var cx=side?W-16:16;
        for(var k=0;k<40;k++){ctx.beginPath();ctx.ellipse(cx,28+k*31,8,12,0,0,Math.PI*2);ctx.stroke();}
      }

      ctx.textAlign='left';
      ctx.font='bold 28px system-ui,Arial,sans-serif';
      var brandY=40;
      var rW=ctx.measureText('RUINING').width;
      ctx.fillStyle='#fff';ctx.fillText('RUINING',38,brandY);
      var boxX=38+rW+7,boxY=brandY-19,boxH=25,boxPad=8;
      ctx.font='bold 19px system-ui,Arial,sans-serif';
      var subW=ctx.measureText('SUB$').width;
      ctx.fillStyle='#5b21b6';ctx.fillRect(boxX,boxY,subW+boxPad*2,boxH);
      ctx.fillStyle='#0a0a0a';ctx.fillText('SUB$',boxX+boxPad,brandY-1);
      ctx.strokeStyle='#5b21b6';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(38,brandY+8);ctx.lineTo(38+rW+subW+boxPad*2+10,brandY+8);ctx.stroke();
      ctx.font='700 10px system-ui,Arial,sans-serif';
      ctx.fillStyle='#ccc';ctx.fillText('E X P O S U R E',38,brandY+22);
      ctx.fillStyle='#5b21b6';ctx.fillText('H A R D',38+ctx.measureText('E X P O S U R E ').width,brandY+22);

      ctx.font='bold 30px system-ui,Arial,sans-serif';
      var ty=86;
      var a='PUBLIC ',b='EXPOSURE ',d='AGREEMENT';
      var total=ctx.measureText(a).width+ctx.measureText(b).width+ctx.measureText(d).width;
      var sx=(W-total)/2;
      ctx.fillStyle='#7c6ab5';ctx.fillText(a,sx,ty);
      ctx.fillStyle='#ff2d2d';ctx.fillText(b,sx+ctx.measureText(a).width,ty);
      ctx.fillStyle='#7c6ab5';ctx.fillText(d,sx+ctx.measureText(a).width+ctx.measureText(b).width,ty);

      var loc=(document.getElementById('id-loc')||{}).value||'';
      var social=(document.getElementById('id-social')||{}).value||'';
      function publicHandle(){
        var h=String(social||'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig,'').replace(/\d{6,}/g,'').trim();
        if(!h) return 'Anonymous';
        return ('@'+h.replace(/^@+/,'')).slice(0, 24);
      }
      function publicCity(raw){
        var s=String(raw||'').trim();
        if(!s) return '—';
        if(/\d{3}[-.\s]?\d{3}/.test(s) || /\b(street|st\.|avenue|ave\.|road|rd\.|blvd|lane|ln\.|drive|dr\.|apt|suite|address)\b/i.test(s) || /^\d+\s/.test(s)){
          var parts=s.split(',').map(function(x){return x.trim()}).filter(Boolean);
          var city=parts.length>1?parts[parts.length-1]:'';
          if(city && !/^\d/.test(city) && !/\d{3}/.test(city)) return city.slice(0, 28);
          return 'City only';
        }
        return s.split(',')[0].replace(/\d+/g,'').trim().slice(0, 28) || '—';
      }

      var clauses=[
        'I am publishing this card myself and I confirm I am an adult.',
        'The public card shows a handle and city only. Street addresses, phone numbers, dates of birth, and identity documents are not printed.',
        'Content is shown only with this consent. Unauthorized personal information can be reported for removal.'
      ];

      var y=108;
      ctx.textAlign='left';
      clauses.forEach(function(cl){
        ctx.fillStyle='#7c6ab5';ctx.font='15px system-ui,Arial,sans-serif';
        ctx.fillText('\u2713',38,y+13);
        var words=cl.split(' '),line='',lx=58,maxW=W-100;
        ctx.fillStyle='#b7a8d4';ctx.font='15px system-ui,Arial,sans-serif';
        words.forEach(function(w){
          var test=line?line+' '+w:w;
          if(ctx.measureText(test).width>maxW){ctx.fillText(line,lx,y+13);y+=18;line=w;}
          else line=test;
        });
        if(line){ctx.fillText(line,lx,y+13);y+=18;}
        y+=6;
      });

      y+=4;
      ctx.strokeStyle='rgba(124,58,237,0.5)';ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(38,y);ctx.lineTo(W-38,y);ctx.stroke();
      y+=16;

      var pairs=[['HANDLE:',publicHandle()],['CITY:',publicCity(loc)],['CONSENT:','Shared by choice']];
      var colW=(W-90)/2;
      pairs.forEach(function(pair,i){
        var col=i%2,row=Math.floor(i/2);
        var fx=38+col*(colW+20),fy=y+row*36;
        ctx.fillStyle='#5b21b6';ctx.font='700 12px system-ui,Arial,sans-serif';
        ctx.fillText(pair[0],fx,fy);
        ctx.fillStyle='#fff';ctx.font='bold 17px system-ui,Arial,sans-serif';
        var v=String(pair[1]);
        if(ctx.measureText(v).width>colW-10)ctx.font='bold 14px system-ui,Arial,sans-serif';
        ctx.fillText(v,fx,fy+20);
      });
      y+=3*36+12;

      // Large side-by-side photos
      var gap=14,phW=(W-76-gap)/2,phH=340;
      function photoBox(img,xx){
        ctx.fillStyle='#111';ctx.fillRect(xx,y,phW,phH);
        ctx.strokeStyle='rgba(124,58,237,0.75)';ctx.lineWidth=2.5;ctx.strokeRect(xx,y,phW,phH);
        if(img){
          try{
            var iw=img.width||1,ih=img.height||1;
            var scale=Math.min(phW/iw,phH/ih);
            var dw=iw*scale,dh=ih*scale;
            ctx.drawImage(img,xx+(phW-dw)/2,y+(phH-dh)/2,dw,dh);
          }catch(e){}
        } else {
          ctx.fillStyle='#666';ctx.font='16px system-ui';ctx.textAlign='center';
          ctx.fillText('PHOTO',xx+phW/2,y+phH/2);ctx.textAlign='left';
        }
      }
      photoBox(typeof idFaceImg!=='undefined'?idFaceImg:null,38);
      photoBox(typeof idBodyImg!=='undefined'?idBodyImg:null,38+phW+gap);
      y+=phH+22;

      ctx.textAlign='center';
      ctx.font='bold 28px system-ui,Arial,sans-serif';
      var f1='SHAME ',f2='AND ',f3='DEGRADE';
      var fw=ctx.measureText(f1).width+ctx.measureText(f2).width+ctx.measureText(f3).width;
      var fxs=(W-fw)/2;
      ctx.textAlign='left';
      ctx.fillStyle='#ff2d2d';ctx.fillText(f1,fxs,y);
      ctx.fillStyle='#fff';ctx.fillText(f2,fxs+ctx.measureText(f1).width,y);
      ctx.fillStyle='#ff2d2d';ctx.fillText(f3,fxs+ctx.measureText(f1).width+ctx.measureText(f2).width,y);
      ctx.textAlign='center';
      ctx.fillStyle='#7c6ab5';ctx.font='bold 17px system-ui,Arial,sans-serif';
      ctx.fillText('RUININGSUBS.COM',W/2,y+26);
      ctx.fillStyle='rgba(255,180,70,0.75)';ctx.font='12px system-ui,Arial,sans-serif';
      ctx.fillText('Signed voluntarily \u00b7 public domain \u00b7 no reversal',W/2,y+46);

      // Trim empty bottom so it doesn't look sparse
      var finalH=Math.min(H, y+58);
      if(finalH<H-20){
        var imgData=ctx.getImageData(0,0,W,finalH);
        c.height=finalH;
        ctx.putImageData(imgData,0,0);
      }

      try{idCardDataUrl=c.toDataURL('image/jpeg',0.92);}catch(e){idCardDataUrl=null;}
      var act=document.getElementById('id-actions');if(act)act.style.display='block';
      try{var b=document.getElementById('btn-id-share-here');if(b)b.onclick=idCardShareHere;}catch(e){}
    }

async function onIdFace(e){
      idFaceImg=await loadIdImage(e.target.files&&e.target.files[0]);
      toast(idFaceImg?'Face loaded':'Face failed');
    }
    async function onIdBody(e){
      idBodyImg=await loadIdImage(e.target.files&&e.target.files[0]);
      toast(idBodyImg?'Body loaded':'Body failed');
    }
    function downloadIdCard(){
      if(!idCardDataUrl)renderIdCard();
      if(!idCardDataUrl){toast('Render first');return}
      try{
        // always show save sheet: works on iPhone Safari
        var old=document.getElementById('id-save-sheet');
        if(old)old.remove();
        var sheet=document.createElement('div');
        sheet.id='id-save-sheet';
        sheet.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;';
        sheet.innerHTML='<p style="color:#5b21b6;font-family:system-ui;font-weight:700;margin:0 0 10px;text-align:center">Hold the image → Save to Photos</p>'
          +'<img src="'+idCardDataUrl+'" alt="ID" style="max-width:100%;max-height:70vh;border-radius:12px;border:2px solid #5b21b6"/>'
          +'<button type="button" style="margin-top:14px;padding:12px 20px;border-radius:12px;border:0;background:#5b21b6;color:#000;font-weight:800;width:100%;max-width:320px">Close</button>';
        sheet.querySelector('button').onclick=function(){sheet.remove()};
        sheet.addEventListener('click',function(ev){if(ev.target===sheet)sheet.remove()});
        document.body.appendChild(sheet);
        // also try native download where supported
        try{
          var byteChars=atob(idCardDataUrl.split(',')[1]);
          var byteNums=new Array(byteChars.length);
          for(var i=0;i<byteChars.length;i++)byteNums[i]=byteChars.charCodeAt(i);
          var blob=new Blob([new Uint8Array(byteNums)],{type:'image/jpeg'});
          var url=URL.createObjectURL(blob);
          var a=document.createElement('a');
          a.href=url;a.download='ruiningsubs-id-card.jpg';
          document.body.appendChild(a);a.click();a.remove();
          setTimeout(function(){URL.revokeObjectURL(url)},2500);
        }catch(e2){}
        toast('Hold image to save');
      }catch(e){
        console.error(e);
        toast('Could not open save — try screenshot');
      }
    }
    function idCardToPost(){
      idCardToFeed();
    }
    function idCardToFeed(){
      if(!idCardDataUrl){toast('Render the card first');return}
      // same flow as + publish: title, desc, tags, timer, up to 3 more photos
      photos=[idCardDataUrl];
      try{if(typeof renderPhotoPreview==='function')renderPhotoPreview()}catch(e){}
      try{
        var title=document.getElementById('new-title');
        if(title)title.value=title.value||'My ID Card';
        var desc=document.getElementById('new-desc');
        if(desc&&!desc.value)desc.value='';
        var tags=document.getElementById('new-tags');
        if(tags)tags.value=tags.value||'idcard,exposed';
      }catch(e){}
      showPanel('post');
      toast('Set title, timer & you can add up to 3 more photos');
      try{
        setTimeout(function(){
          var el=document.getElementById('new-title');
          if(el)el.focus();
        },300);
      }catch(e){}
    }
    async function idCardToProfile(){
      if(!idCardDataUrl)renderIdCard();
      if(!idCardDataUrl){toast('Render first');return}
      if(!sb){toast('DB offline');return}
      if(!currentUser||!currentUser.name){toast('Wait — user not ready');return}
      if(!isRegistered()){toast('Register to save on your profile (Share here works without account)');return}
      if(!requireConsent('consent-idcard')) return;
      if(idShareBusy){toast('Wait…');return}
      idShareBusy=true;
      toast('Uploading to profile gallery…');
      try{
        var uploaded=[];
        try{uploaded=await uploadPostPhotos([idCardDataUrl])}catch(e){uploaded=[idCardDataUrl]}
        if(!uploaded.length)uploaded=[idCardDataUrl];
        var imageField=uploaded[0];
        // 10 years — permanent profile gallery (not in feed)
        var exp=null;
        var idTags=['profile_only','generated_id','profile_gallery','normal_feed'];
        try{
          var aidId=getStableAnonId();
          if(aidId) idTags.push('anon_id:'+aidId);
          var permId=getPermanentAccountId();
          if(permId) idTags.push('uid:'+String(permId).slice(0,64));
        }catch(e){}
        var payload={
          username:currentUser.name,
          title:(idRenderMode==='pea'?'Published PEA':'Published ID'),
          description:'Published PEA card',
          tags:idTags,
          image_url:imageField,
          expires_at:exp,
          extend_amount:0,
          views:0,likes_count:0,extensions_count:0
        };
        try{var uidP=getPermanentAccountId(); if(uidP) payload.user_id=uidP}catch(e){}
        var res=await sb.from('posts').insert(payload).select('*').limit(1);
        if(res.error && /user_id/i.test(String(res.error.message||''))){
          delete payload.user_id;
          res=await sb.from('posts').insert(payload).select('*').limit(1);
        }
        if(res.error){
          res=await sb.from('posts').insert({
            username:payload.username,title:payload.title,description:payload.description,
            tags:payload.tags,image_url:payload.image_url,expires_at:payload.expires_at,extend_amount:0
          }).select('*').limit(1);
        }
        if(res.error)throw res.error;
        toast('Saved on your profile gallery');
        try{openUser(currentUser.name)}catch(e){showPanel('profile')}
      }catch(e){
        console.error(e);
        toast((e&&e.message)||'Could not save to profile');
      }finally{idShareBusy=false}
    }

    

    function isGuestUser(){
      try{if(typeof isAnonymousAccount==='function') return isAnonymousAccount()}catch(e){}
      return !currentUser || currentUser.role!=='user' || /^anon/i.test(String(currentUser.name||'')) || String(currentUser.name||'').indexOf('Anon_')===0;
    }
    function getGuestPublishKey(){
      var d=new Date();
      var m=d.getUTCMonth()+1, dayN=d.getUTCDate();
      var day=d.getUTCFullYear()+'-'+(m<10?'0':'')+m+'-'+(dayN<10?'0':'')+dayN;
      var uid=(currentUser&&currentUser.name)||'guest';
      return 'rs_guest_pub_'+day+'_'+uid;
    }
    function getGuestPublishCount(){
      try{return parseInt(localStorage.getItem(getGuestPublishKey())||'0',10)||0;}catch(e){return 0}
    }
    function bumpGuestPublishCount(){
      try{localStorage.setItem(getGuestPublishKey(),String(getGuestPublishCount()+1));}catch(e){}
    }
    var GUEST_DAILY_PUBLISH_LIMIT=1;

    async function idCardShareHere(){
      try{
        if(!idCardDataUrl){
          try{ if(idRenderMode==='pea') renderPeaCard(); else renderIdCard(); }catch(e){}
        }
        if(!idCardDataUrl){toast('Render the card first');return}
        if(!requireConsent('consent-idcard')) return;
        if(!currentUser||!currentUser.name){
          try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
          if(!currentUser||!currentUser.name){
            var aid='';
            try{aid=getAnonSessionId()}catch(e){aid='a'+Date.now().toString(36)}
            currentUser={name:'anon_'+aid,role:'guest',account_type:'anonymous',anonymous_user_id:aid};
            try{localStorage.setItem('rs_uid',currentUser.name);localStorage.setItem('rs_role','guest')}catch(e){}
          }
        }
        if(typeof isGuestUser==='function' && isGuestUser()){
          var used=(typeof getGuestPublishCount==='function')?getGuestPublishCount():0;
          if(used>=(GUEST_DAILY_PUBLISH_LIMIT||1)){
            toast('Anonymous limit: 1 public post per day. Register for unlimited.');
            return;
          }
        }
        if(idShareBusy){toast('Already publishing…');return}
        idShareBusy=true;
        var isPea=(idRenderMode==='pea');
        var btn=document.getElementById('btn-id-share-here');
        if(btn){btn.disabled=true;btn.textContent='Publishing…'}
        toast(isPea?'Publishing PEA…':'Publishing ID…');
        var src=idCardDataUrl;
        try{
          if(typeof compressDataUrl==='function' && String(src).indexOf('data:')===0 && String(src).length>350000){
            toast('Compressing image…');
            src=await compressDataUrl(src,900,200000,0.7);
          }
        }catch(e){}
        var uploaded=[];
        try{uploaded=await uploadPostPhotos([src])}catch(e){console.warn('upload',e);uploaded=[src]}
        if(!uploaded||!uploaded.length)uploaded=[src];
        if(String(uploaded[0]).indexOf('data:')===0 && String(uploaded[0]).length>900000){
          try{ if(typeof compressDataUrl==='function') uploaded[0]=await compressDataUrl(uploaded[0],720,120000,0.5); }catch(e){}
        }
        var far=new Date(Date.now()+10*365*24*60*60*1000).toISOString();
        var name=(document.getElementById('id-name')||{}).value||'';
        var loc=(document.getElementById('id-loc')||{}).value||'';
        var social=(document.getElementById('id-social')||{}).value||'';
        var desc=[name,loc,social].filter(Boolean).join(' · ');
        var payload={
          username:currentUser.name,
          title:isPea?'Published PEA':'Published ID',
          description:desc||(isPea?'Published PEA card':'Published ID card'),
          tags:isPea?['generated_pea','pea','profile_gallery','normal_feed']:['generated_id','idcard','id','profile_gallery','normal_feed'],
          image_url:uploaded[0],
          expires_at:far,
          extend_amount:0,
          views:0,likes_count:0,extensions_count:0
        };
        toast('Saving to archive…');
        var cfShare=null;
        try{
          cfShare=await createCfPost({
            username:payload.username,
            title:payload.title,
            description:payload.description,
            tags:payload.tags,
            media_url:payload.image_url,
            thumb_url:payload.image_url,
            media_type:'image',
            expires_at:null,
            feed:'wall',
            extend_amount:0
          });
        }catch(e){console.warn('cf id share',e);cfShare=null}
        // Prefer a real persisted row (CF or Supabase fallback). Never invent phantom cf_* ids —
        // those looked published locally then vanished from ALL POSTS → ID / PEA.
        var row=(cfShare&&(cfShare.post||cfShare.data))||null;
        if(!row && cfShare && cfShare.id!=null) row=cfShare;
        if(!row || row.id==null){
          toast('Could not publish — try again');
          return;
        }
        if(!row.image_url) row.image_url=row.media_url||payload.image_url;
        if(!row.username) row.username=payload.username;
        if(!row.tags) row.tags=payload.tags;
        if(Array.isArray(payload.tags)){
          if(payload.tags.indexOf('profile_gallery')<0) payload.tags.push('profile_gallery');
          if(payload.tags.indexOf('normal_feed')<0) payload.tags.push('normal_feed');
          if(isPea){
            if(payload.tags.indexOf('generated_pea')<0) payload.tags.push('generated_pea');
            if(payload.tags.indexOf('pea')<0) payload.tags.push('pea');
          }else{
            if(payload.tags.indexOf('generated_id')<0) payload.tags.push('generated_id');
            if(payload.tags.indexOf('idcard')<0) payload.tags.push('idcard');
          }
          row.tags=payload.tags;
        }
        if(typeof isGuestUser==='function' && isGuestUser()){
          try{bumpGuestPublishCount()}catch(e){}
          var left=Math.max(0,(GUEST_DAILY_PUBLISH_LIMIT||1)-((typeof getGuestPublishCount==='function')?getGuestPublishCount():0));
          toast(isPea?'PEA published on The Wall ✓':'ID published on The Wall ✓');
          setTimeout(function(){
            toast(left>0
              ?('Anonymous post. '+left+' left today. Register to attach posts to your account.')
              :('Anonymous limit reached (1/day). Register for unlimited.'));
          },1600);
        } else {
          toast(isPea?'PEA published on The Wall ✓':'ID published on The Wall ✓');
        }
        try{
          var arch=JSON.parse(localStorage.getItem('rs_id_archive')||'[]')||[];
          arch.unshift({id:row.id,username:row.username||payload.username,title:payload.title,description:payload.description,tags:payload.tags,image_url:payload.image_url,created_at:new Date().toISOString(),views:0,likes_count:0});
          localStorage.setItem('rs_id_archive',JSON.stringify(arch.slice(0,80)));
        }catch(e){}
        try{loadIdArchive()}catch(e){}
        try{
          if(row){
            var imgs=[];try{imgs=parseImages(row.image_url)}catch(e){imgs=row.image_url?[row.image_url]:[]}
            var shared={
              id:row.id,user:row.username,title:row.title||payload.title,desc:row.description||'',
              tags:row.tags||payload.tags,created:new Date(row.created_at||Date.now()).getTime(),
              expires:0,views:0,likes:0,extensions:0,extendAmount:0,
              extenders:[],likedBy:[],image:imgs[0]||uploaded[0],images:imgs.length?imgs:[uploaded[0]],
              featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},_needImg:false,_cf:true,_kind:'wall'
            };
            posts.unshift(shared);
            normalFeedPosts=normalFeedPosts||[];
            if(!normalFeedPosts.some(function(p){return String(p.id)===String(shared.id)})) normalFeedPosts.unshift(shared);
            try{localStorage.setItem('rs_last_pub',JSON.stringify({id:shared.id,user:shared.user,title:shared.title,desc:shared.desc,tags:shared.tags,image:shared.image,expires:0,t:Date.now()}))}catch(e){}
            try{if(typeof renderFeed==='function')renderFeed()}catch(e){}
            try{if(typeof renderWallHot==='function')renderWallHot()}catch(e){}
            try{
              // Land on the matching All Posts category so the new card is visible immediately.
              try{localStorage.setItem('rs_feed_tab','all')}catch(eTab){}
              try{showPanel('wall')}catch(eWall){}
              try{setWallFilter('id_pea')}catch(eFilt){
                try{renderNormalFeed({force:true})}catch(eRend){}
              }
              setTimeout(function(){
                try{renderNormalFeed({force:true})}catch(e){}
                try{if(row&&row.id&&typeof openDetail==='function')openDetail(row.id)}catch(e){}
              },350);
            }catch(e){}
          }
        }catch(e){console.warn(e)}
      }catch(e){
        console.error(e);
        var em=(e&&e.message)?e.message:'Could not publish — try again';
        toast(em);
      }finally{
        idShareBusy=false;
        var b=document.getElementById('btn-id-share-here');
        if(b){b.disabled=false;b.textContent='Share'}
      }
    }

    function copyIdPageLink(){
      var isPea=(idRenderMode==='pea');
      var hash=isPea?'#pea':'#idcard';
      var origin=siteOrigin();
      var path=location.pathname||'/';
      if(!path||path==='/' ) path='/';
      var url=origin+path+hash;
      // Prefer production host if opened as local file
      if(String(location.origin||'').indexOf('file:')===0||location.origin==='null'){url=SITE_CANONICAL+'/'+hash}
      try{
        if(navigator.clipboard&&navigator.clipboard.writeText){
          navigator.clipboard.writeText(url).then(function(){toast(isPea?'PEA generator link copied':'ID generator link copied')}).catch(function(){prompt('Copy this link:',url)});
        } else {
          prompt('Copy this link:',url);
        }
      }catch(e){prompt('Copy this link:',url)}
    }
    async function loadIdArchive(){
      var box=document.getElementById('id-archive-list');
      if(!box)return;
      box.innerHTML='<div style="color:var(--muted);font-size:13px">Loading…</div>';
      function withTimeout(promise, ms){
        return Promise.race([
          promise,
          new Promise(function(_,rej){setTimeout(function(){rej(new Error('timeout'))},ms)})
        ]);
      }
      function matchArchiveRow(r){
        var tags=r.tags||[];
        if(typeof tags==='string'){
          try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[\s,]+/)}
        }
        if(!Array.isArray(tags))tags=[];
        tags=tags.map(function(t){return String(t||'').toLowerCase().trim()});
        var title=String(r.title||'').toLowerCase();
        var desc=String(r.description||r.desc||'').toLowerCase();
        var titleIsPea=title.indexOf('published pea')>=0||title==='pea'||title.indexOf('pea ')===0;
        if(idRenderMode==='pea'){
          // Prefer tags; title/desc only match explicit PEA wording (avoid "appear"/substring false hits).
          // Also recover legacy mis-tags (title Published PEA + generated_id/profile_only).
          if(tags.indexOf('generated_pea')>=0||tags.indexOf('pea')>=0) return true;
          return titleIsPea || desc.indexOf('published pea')>=0;
        }
        // Never list clear PEA titles under Published IDs (even if mis-tagged generated_id).
        if(titleIsPea || tags.indexOf('generated_pea')>=0||tags.indexOf('pea')>=0) return false;
        // id / idcard / generated_id — older posts often used just "id"
        return tags.indexOf('generated_id')>=0||tags.indexOf('idcard')>=0||tags.indexOf('id')>=0
          ||title.indexOf('published id')>=0||title==='id'||title.indexOf('id card')>=0
          ||title.indexOf('id generator')>=0;
      }
      function renderArchiveRows(rows){
        if(!rows||!rows.length){
          box.innerHTML='<div style="color:var(--muted);font-size:13px">'+(idRenderMode==='pea'?'No published PEAs yet — generate one above and Share here.':'No published IDs yet — generate one above and Share here.')+'</div>';
          return;
        }
        var html='';
        var seen={};
        rows.forEach(function(r){
          if(seen[String(r.id)])return;
          seen[String(r.id)]=1;
          var imgs=[];try{imgs=parseImages(r.image_url||r.image)}catch(e){imgs=(r.image_url||r.image)?[r.image_url||r.image]:[]}
          var src=imgs[0]||'';
          var when='';
          try{when=ago(new Date(r.created_at||r.created||Date.now()).getTime())}catch(e){}
          var uname=r.username||r.user||'Anon';
          var likesN=Number(r.likes_count||r.likes||0);
          var viewsN=Number(r.views||0);
          html+='<article class="id-archive-card post" data-pid="'+String(r.id).replace(/"/g,'')+'" role="button" tabindex="0" onclick="openDetail('+jsId(r.id)+')">';
          if(src) html+='<div class="id-arch-media"><img src="'+esc(src)+'" alt="'+esc((idRenderMode==='pea'?'PEA':'ID')+' by @'+uname)+'" loading="lazy" decoding="async"/></div>';
          else html+='<div class="id-arch-media" style="display:flex;align-items:center;justify-content:center;color:#666;font-size:12px">No image</div>';
          html+='<div class="id-arch-meta"><div class="id-arch-user">@'+esc(uname)+'</div>';
          html+='<div class="id-arch-sub">'+(idRenderMode==='pea'?'PEA':'ID')+(when?' · '+esc(when):'')+'</div></div>';
          var hotN=0;
          try{
            var hotPost=(typeof findPostAnywhere==='function'?findPostAnywhere(r.id):null)||null;
            hotN=typeof postHotCount==='function'?postHotCount(hotPost||r):Number((hotPost&&hotPost.hotCount)||r.hotCount||0);
          }catch(e){hotN=Number(r.hotCount||0)}
          var alreadyHot=false;
          try{alreadyHot=typeof iAlreadyHotted==='function'&&iAlreadyHotted(r.id)}catch(e){}
          html+='<div class="id-archive-actions" onclick="event.stopPropagation()">';
          html+='<button class="btn btn-like" type="button" onclick="openReact('+jsId(r.id)+',event)">❤️ '+likesN+'</button>';
          html+='<button class="btn btn-hot'+(alreadyHot?' on':'')+'" type="button" '+(alreadyHot?'disabled':'')+' onclick="hotBumpWall('+jsId(r.id)+')"><span class="nf-action-icon">🔥</span> HOT'+(hotN?' · '+hotN:'')+'</button>';
          html+='<button class="btn btn-secondary" type="button" onclick="openDetail('+jsId(r.id)+',true)">💬</button>';
          try{
            var archPost=(typeof findPostAnywhere==='function'?findPostAnywhere(r.id):null)||{id:r.id,user:uname,tags:r.tags||[]};
            html+=typeof universalDeleteButtonHtml==='function'?universalDeleteButtonHtml(archPost):('<button class="btn btn-secondary" type="button" onclick="openRemove('+jsId(r.id)+')">🗑 Delete</button>');
          }catch(eDel){html+='<button class="btn btn-secondary" type="button" onclick="openRemove('+jsId(r.id)+')">🗑 Delete</button>'}
          html+='</div>';
          html+='</article>';
          if(typeof posts!=='undefined' && Array.isArray(posts) && !posts.some(function(p){return String(p.id)===String(r.id)})){
            posts.push({id:r.id,user:uname,title:r.title||(idRenderMode==='pea'?'Published PEA':'Published ID'),desc:r.description||r.desc||'',tags:r.tags||(idRenderMode==='pea'?['generated_pea','pea']:['generated_id','idcard','id']),created:new Date(r.created_at||r.created||Date.now()).getTime(),expires:0,views:r.views||0,likes:r.likes_count||r.likes||0,extensions:0,extendAmount:0,extenders:[],likedBy:[],image:src||r.image_url,images:imgs,featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},hotCount:hotN,_needImg:false});
          } else if(typeof posts!=='undefined' && Array.isArray(posts)){
            // ensure existing entry has latest likes
            var existing=posts.find(function(p){return String(p.id)===String(r.id)});
            if(existing){existing.likes=Math.max(Number(existing.likes)||0, Number(r.likes_count||r.likes)||0, typeof localLikesFloor==='function'?localLikesFloor(existing.id):0); if(hotN) existing.hotCount=Math.max(Number(existing.hotCount||0),hotN);}
          }
        });
        box.innerHTML=html||('<div style="color:var(--muted);font-size:13px">'+(idRenderMode==='pea'?'No published PEAs yet.':'No published IDs yet.')+'</div>');
      }
      try{
        var isPea=(idRenderMode==='pea');
        // pea → generated_pea, pea | id → generated_id, idcard, id (older used just "id")
        var tagList=isPea?['generated_pea','pea']:['generated_id','idcard','id'];
        var rows=[];
        var seenIds={};
        function pushRows(list){
          (list||[]).forEach(function(r){
            if(!r||r.id==null)return;
            var k=String(r.id);
            if(seenIds[k])return;
            if(!matchArchiveRow(r))return;
            seenIds[k]=1;
            rows.push(r);
          });
        }
        try{
          // CF /feed is often empty while Worker D1 is broken — never block archive on it.
          if(!(typeof cfLikelyDown==='function' && cfLikelyDown())){
            var cfRows=await fetchCfFeed();
            pushRows(cfRows||[]);
          }
        }catch(e0){console.warn('cf archive',e0)}
        // Supabase by tag — page through ALL matching rows (old hard cap truncated archives).
        try{
          var ARCH_COLS='id,username,title,description,tags,image_url,created_at,views,likes_count';
          if(typeof fetchSbPostsByTagsPaged==='function'){
            var paged=await withTimeout(
              Promise.resolve(fetchSbPostsByTagsPaged(tagList,{cols:ARCH_COLS,pageSize:100,maxPages:30})),
              45000
            ).catch(function(){return []});
            pushRows(paged||[]);
          }else if(typeof sb!=='undefined' && sb){
            // Legacy fallback if paged helper is unavailable.
            var archQs=tagList.map(function(tag){
              return sb.from('posts').select(ARCH_COLS).contains('tags',[tag]).order('created_at',{ascending:false}).limit(200);
            });
            var archRes=await withTimeout(Promise.all(archQs),12000).catch(function(){return []});
            (archRes||[]).forEach(function(res){
              if(res&&res.error) return;
              pushRows((res&&res.data)||[]);
            });
          }
          // Recover legacy PEAs titled "Published PEA" but tagged generated_id/profile_only
          // (tag queries alone never return them in PEA mode). Read-only — do not rewrite tags.
          if(isPea && typeof fetchPublicSbPosts==='function'){
            try{
              var titleRows=await withTimeout(
                Promise.resolve(fetchPublicSbPosts('title=eq.'+encodeURIComponent('Published PEA')+'&order=created_at.desc', 100, ARCH_COLS)),
                8000
              ).catch(function(){return []});
              pushRows(titleRows||[]);
            }catch(eTitlePea){}
          }
        }catch(eSbArch){console.warn('sb archive',eSbArch)}
        // Memory posts already in the app
        if(typeof posts!=='undefined' && Array.isArray(posts) && posts.length){
          pushRows(posts.map(function(p){
            return {id:p.id,username:p.user,title:p.title,description:p.desc,image_url:p.image||(p.images&&p.images[0]),created_at:p.created,tags:p.tags,views:p.views,likes_count:p.likes};
          }));
        }
        try{
          var localArch=JSON.parse(localStorage.getItem('rs_id_archive')||'[]')||[];
          pushRows(localArch);
        }catch(e){}
        rows.sort(function(a,b){
          var ta=new Date(a.created_at||a.created||0).getTime();
          var tb=new Date(b.created_at||b.created||0).getTime();
          return tb-ta;
        });
        renderArchiveRows(rows);
      }catch(e){
        console.warn(e);
        try{
          if(typeof posts!=='undefined' && Array.isArray(posts) && posts.length){
            var mem=posts.filter(function(p){return matchArchiveRow({tags:p.tags,title:p.title,description:p.desc})}).map(function(p){
              return {id:p.id,username:p.user,title:p.title,description:p.desc,image_url:p.image||(p.images&&p.images[0]),created_at:p.created,tags:p.tags,views:p.views,likes_count:p.likes};
            });
            if(mem.length){renderArchiveRows(mem);return}
          }
        }catch(e3){}
        box.innerHTML='<div style="color:var(--muted);font-size:13px">Could not load archive — pull to refresh</div>';
      }
    }

    function openIdCard(mode){
      if(mode==='pea'||mode==='id')idRenderMode=mode;
      showPanel('idcard');
      try{
        setPanelRoute('idcard',{
          path:idRenderMode==='pea'?'/pea':'/idcard',
          replace:true
        });
      }catch(e){}
      var act=document.getElementById('id-actions');if(act)act.style.display='none';
      var h2=document.querySelector('#panel-idcard .panel-h h2');
      if(h2)h2.textContent=(idRenderMode==='pea'?'PEA Generator':'ID Generator');
      var archTitle=document.querySelector('#id-public-archive > div');
      if(archTitle)archTitle.textContent=(idRenderMode==='pea'?'Published PEAs':'Published IDs');
      var archSub=document.querySelector('#id-public-archive > p');
      if(archSub)archSub.textContent=(idRenderMode==='pea'
        ?'Every PEA below was shared here by its creator.'
        :'Every ID below was shared here by its creator.');
      try{loadIdArchive()}catch(e){}
    }
    function wireIdCard(){
      var bId=document.getElementById('btn-open-idcard');if(bId)bId.onclick=function(){openIdCard()};
      // Keep scroll-safe taps from setupTaskUI — do not replace with raw onclick
      var bId2=document.getElementById('btn-explore-idcard');if(bId2&&!bId2.__rsTapSafe)bId2.onclick=function(){openIdCard('id')};
      var bPea=document.getElementById('btn-explore-pea');if(bPea&&!bPea.__rsTapSafe)bPea.onclick=function(){openIdCard('pea')};
      var bIdBack=document.getElementById('btn-idcard-back');if(bIdBack)bIdBack.onclick=function(){showPanel('wall')};
      var bIdFace=document.getElementById('id-face');if(bIdFace)bIdFace.onchange=onIdFace;
      var bIdBody=document.getElementById('id-body');if(bIdBody)bIdBody.onchange=onIdBody;
      var bIdRen=document.getElementById('btn-id-render');if(bIdRen)bIdRen.onclick=renderIdCard;
      var bIdDl=document.getElementById('btn-id-download');if(bIdDl)bIdDl.onclick=downloadIdCard;
      var bIdShare=document.getElementById('btn-id-share-here');if(bIdShare)bIdShare.onclick=idCardShareHere;
      var bIdProf=document.getElementById('btn-id-profile');if(bIdProf)bIdProf.onclick=idCardToProfile;
      var bIdLink=document.getElementById('btn-id-share-link');if(bIdLink)bIdLink.onclick=copyIdPageLink;
    }

    
    function isIdCardPost(p){
      if(!p)return false;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))tags=[];
      tags=tags.map(function(t){return String(t||'').toLowerCase().replace(/^#/,'')});
      if(tags.indexOf('generated_id')>=0||tags.indexOf('generated_pea')>=0||tags.indexOf('idcard')>=0||tags.indexOf('pea')>=0||tags.indexOf('id')>=0)return true;
      var t=String(p.title||'').toLowerCase();
      if(t==='published id'||t==='published pea'||t==='id'||t.indexOf('id card')>=0||t.indexOf('pea')>=0)return true;
      return false;
    }
    function isVideoPost(p){
      if(!p)return false;
      if(p.media_type==='video'||p._kind==='video')return true;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags)) tags=[];
      var tagged=tags.map(function(t){return String(t||'').toLowerCase().replace(/^#/,'')}).indexOf('video')>=0;
      var urls=(p.images||[]).concat([p.image,p.media_url,p.video]);
      if(typeof isVideoUrl==='function' && urls.some(isVideoUrl))return true;
      if(tagged && urls.some(function(u){return u && !(typeof isImageUrl==='function' && isImageUrl(u))}))return true;
      return false;
    }
    function isProfileOnly(p){
      if(!p)return false;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags)) tags=[];
      // These are permanent by design: profile gallery photos and generated IDs.
      if(tags.indexOf('profile_only')>=0 || tags.indexOf('profile_gallery')>=0 || tags.indexOf('normal_feed')>=0 || tags.indexOf('generated_id')>=0 || tags.indexOf('generated_pea')>=0 || tags.indexOf('pea')>=0 || tags.indexOf('idcard')>=0 || tags.indexOf('id')>=0) return true;
      return false;
    }
    
    
    async function addProfilePhotos(files){
      if(!sb||!isRegistered()){toast('Register first');return}
      if(!files||!files.length)return;
      toast('Uploading profile photos…');
      try{
        var list=[];
        for(var i=0;i<files.length&&i<4;i++){
          var dataUrl=await new Promise(function(res,rej){
            var r=new FileReader();
            r.onload=function(){res(r.result)};
            r.onerror=rej;
            r.readAsDataURL(files[i]);
          });
          if(typeof compressDataUrl==='function'){
            try{dataUrl=await compressDataUrl(dataUrl,900,180000,0.55)}catch(e){}
          }
          list.push(dataUrl);
        }
        var uploaded=await uploadPostPhotos(list);
        var imageField=uploaded.length===1?uploaded[0]:JSON.stringify(uploaded);
        var far=null;
        var galTags=['profile_only','profile_gallery','normal_feed'];
        try{
          var aidG=getStableAnonId();
          if(aidG) galTags.push('anon_id:'+aidG);
          var permG=getPermanentAccountId();
          if(permG) galTags.push('uid:'+String(permG).slice(0,64));
        }catch(e){}
        var payload={
          username:currentUser.name,
          title:'Profile Gallery',
          description:'',
          tags:galTags,
          image_url:imageField,
          expires_at:far,
          extend_amount:0,
          views:0,likes_count:0,extensions_count:0
        };
        try{var uidG=getPermanentAccountId(); if(uidG) payload.user_id=uidG}catch(e){}
        var res=await sb.from('posts').insert(payload).select('*').limit(1);
        if(res.error && /user_id/i.test(String(res.error.message||''))){
          delete payload.user_id;
          res=await sb.from('posts').insert(payload).select('*').limit(1);
        }
        if(res.error){
          res=await sb.from('posts').insert({
            username:payload.username,title:payload.title,description:'',
            tags:payload.tags,image_url:payload.image_url,expires_at:far
          }).select('*').limit(1);
        }
        if(res.error)throw res.error;
        toast('Profile photo added');
        try{loadMyGallery()}catch(e){}
      }catch(e){
        console.error(e);
        toast((e&&e.message)||'Upload failed');
      }
    }
    async function loadMyGallery(){
      var box=document.getElementById('my-gallery');
      if(!box||!isRegistered())return;
      box.innerHTML='<div style="color:var(--muted);font-size:13px">Loading gallery…</div>';
      try{
        try{await refreshUsernameAliasMap(false)}catch(e){}
        var meName=String(currentUser.name||'');
        var gallery=[];
        // Primary: Supabase by permanent account (user_id / aliases / anon_id) — not CF username feed.
        try{
          var sbRows=await fetchSbPostsForAccount(meName,{limit:120});
          (sbRows||[]).forEach(function(item){
            if(!item) return;
            var tags=item.tags||[];
            if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
            if(!Array.isArray(tags))tags=[];
            var isGal=tags.indexOf('profile_only')>=0 || tags.indexOf('profile_gallery')>=0 || tags.indexOf('normal_feed')>=0 || tags.indexOf('generated_id')>=0 || tags.indexOf('generated_pea')>=0 || tags.indexOf('idcard')>=0 || tags.indexOf('pea')>=0;
            if(!isGal && !(typeof isProfileOnly==='function' && isProfileOnly(item))) {
              // Still keep wall/exposure posts out of the "Photos on my profile" strip unless tagged.
              return;
            }
            gallery.push(item);
          });
        }catch(e){console.warn('sb gallery',e)}
        // Secondary: CF feed (may be empty when Worker D1 is down)
        try{
          var cf=await fetchCfFeed();
          var me=normUserKey(meName);
          (cf||[]).forEach(function(r){
            var who=String(r.username||r.user||'');
            if(!accountNamesMatch(who, meName) && normUserKey(who)!==me) return;
            var tags=r.tags||[];
            if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
            if(!Array.isArray(tags))tags=[];
            if(!(tags.indexOf('profile_only')>=0 || tags.indexOf('profile_gallery')>=0 || tags.indexOf('normal_feed')>=0)) return;
            var item=typeof cfRowToFeed==='function'?cfRowToFeed(r):null;
            if(!item) return;
            applyDisplayUsernameToPost(item);
            if(!gallery.some(function(g){return String(g.id)===String(item.id)})) gallery.push(item);
          });
        }catch(e){}
        if(!gallery.length){
          box.innerHTML='<div style="color:var(--muted);font-size:13px;margin-top:8px">No profile photos yet</div>';
          return;
        }
        var html='<div class="gallery-section" style="border-top:0;padding-top:0;margin-top:4px"><div class="gallery-head"><h3>Photos on my profile</h3><span class="gallery-count">'+gallery.length+'</span></div><div class="profile-gallery-feed">';
        window.myGalleryPosts=[];
        gallery.forEach(function(localPost){
          applyDisplayUsernameToPost(localPost);
          window.myGalleryPosts.push(localPost);
          html+=profileGalleryPostHtml(localPost,true);
          if(!posts.some(function(p){return String(p.id)===String(localPost.id)})) posts.push(localPost);
        });
        html+='</div></div>';
        box.innerHTML=html;
        try{setupProfileGallerySwipes()}catch(e){}
      }catch(e){
        console.warn(e);
        box.innerHTML='';
      }
    }
    
    function setProfilePostMode(opts){
      opts=opts||{};
      var keepFields=!!opts.keepFields || !!window.__pendingComposerPrefill || !!window.__pendingGamePublish;
      window.__profilePostMode=true;
      window.__wallComposer=true;
      var title=document.getElementById('post-panel-title'); if(title)title.textContent=keepFields?'New Post':'PUBLIC PHOTO POST';
      var tg=document.getElementById('post-title-group'); if(tg)tg.style.display=keepFields?'block':'none';
      var gg=document.getElementById('post-gender-group'); if(gg)gg.style.display='none';
      var dg=document.getElementById('post-duration-group'); if(dg)dg.style.display='none';
      var eg=document.getElementById('post-extend-group'); if(eg)eg.style.display='none';
      var tgDel=document.getElementById('post-deletion-tier-group'); if(tgDel)tgDel.style.display='block';
      try{setSelectedDeletionTier(selectedDeletionTier||'deletable')}catch(e){}
      var note=document.getElementById('profile-post-note');
      if(note){
        note.style.display='block';
        if(!(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.note)){
          note.innerHTML=typeof allPostsPublicPhotoNoteHtml==='function'
            ? allPostsPublicPhotoNoteHtml()
            : '<b style="color:#ff6a00">PUBLIC PHOTO POST</b> — Add a photo to the public community wall. Your photo will appear in All Posts, not in Extended.';
        }
      }
      var btn=document.getElementById('btn-publish'); if(btn)btn.textContent=(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.btn)||'Publish to All Posts';
      var up=document.getElementById('media-upload'); if(up)up.textContent=(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.requireMedia)?'📸 Required — tap to add proof photos/videos':'📸 Tap to add a photo (max 5)';
      var pl=document.getElementById('post-photos-label'); if(pl)pl.textContent=(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.requireMedia)?'Proof media (required)':'Photo * (up to 5)';
      var dl=document.getElementById('post-desc-label'); if(dl)dl.textContent=keepFields?'Status / text (optional if you add photos)':'Caption (optional)';
      var tags=document.getElementById('new-tags'); if(tags)tags.placeholder='#tag (optional)';
      var desc=document.getElementById('new-desc'); if(desc){desc.placeholder=keepFields?"What's on your mind? Write a status...":'Optional caption for your public photo…'; desc.maxLength=500;}
      if(!keepFields){
        var input=document.getElementById('profile-photo-input'); if(input)input.value='';
        photos=[]; try{renderPhotoPreviews()}catch(e){}
        var titleInput=document.getElementById('new-title'); if(titleInput)titleInput.value='';
        if(desc)desc.value='';
        if(tags)tags.value='';
      }
      try{wireAllPostsGuestInvite()}catch(e){}
      try{syncAllPostsGuestInvite({offerModal:false})}catch(e){}
      try{window.scrollTo(0,0)}catch(e){}
    }
    function setExposurePostMode(){
      window.__profilePostMode=false;
      window.__fromNormalFeed=false;
      window.__wallComposer=false;
      // Leaving game-proof mode — hide game back arrow unless a pending game publish remains.
      if(!(window.__pendingGamePublish||window.__activeGameTaskId||window.__gameTimedPublish)){
        try{window.__composerReturn=null;localStorage.removeItem('rs_composer_return')}catch(e){}
        try{window.__gameTimedPublish=false}catch(e2){}
      }
      try{updatePostPanelBackBtn()}catch(e){}
      try{hideAllPostsGuestInvite()}catch(e){}
      try{closeAllPostsGuestModal()}catch(e){}
      var title=document.getElementById('post-panel-title'); if(title)title.textContent='New Exposure';
      var tg=document.getElementById('post-title-group'); if(tg)tg.style.display='block';
      var gg=document.getElementById('post-gender-group'); if(gg)gg.style.display='block';
      var dg=document.getElementById('post-duration-group'); if(dg)dg.style.display='block';
      var eg=document.getElementById('post-extend-group'); if(eg)eg.style.display='block';
      var tgDel=document.getElementById('post-deletion-tier-group'); if(tgDel)tgDel.style.display='block';
      try{setSelectedDeletionTier(selectedDeletionTier||'deletable')}catch(e){}
      var note=document.getElementById('profile-post-note'); if(note)note.style.display='none';
      var btn=document.getElementById('btn-publish'); if(btn)btn.textContent='Publish Exposure';
      var up=document.getElementById('media-upload'); if(up)up.textContent='📸 Tap to add photos (max 5)';
      var pl=document.getElementById('post-photos-label'); if(pl)pl.textContent='Photos * (up to 5)';
      var dl=document.getElementById('post-desc-label'); if(dl)dl.textContent='Description';
      var tags=document.getElementById('new-tags'); if(tags)tags.placeholder='faggot, exposed';
      var desc=document.getElementById('new-desc'); if(desc){desc.placeholder=''; desc.maxLength=500;}
    }
    window.setProfilePostMode=setProfilePostMode;
    window.setExposurePostMode=setExposurePostMode;
    window.openNormalPostComposer=openNormalPostComposer;
    window.openExtendPostComposer=openExtendPostComposer;
