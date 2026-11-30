/* Ruinexpose app chunk 3/8 build 202611301830 */
    var DICE_TASK=[
      'Hold the pose 20 seconds, then take one clear photo and publish it.',
      'Hold the pose 30 seconds on video, then publish the clip.',
      'Front photo of the pose. Publish it.',
      'Front and side photos of the same pose. Publish both.',
      'Write RUINED on paper, hold it in frame with the pose, photo, publish.',
      'Count out loud to 15 while holding the pose on video. Publish.',
      '15s kneeling/standing apology video in this outfit and pose. Publish.',
      'Three angles of the same pose. Publish all three.',
      'Screenshot this roll and include it with your proof photo. Publish both.',
      'Hold 30s, then freeze for a still photo. Publish photo (video optional).',
      'Caption the post: exposed on RuiningSubs — include wear + pose. Publish.',
      'Mirror proof: same pose in a mirror selfie. Publish.'
    ];
    var DICE_PROOF=DICE_TASK;
    var DICE_COMPAT=[
      [0,1,3,7,9,10],[0,1,3,7,9,10],[0,1,2,3,4,5,6,7,8,9,10,11],
      [0,1,3,7,9,10],[0,1,3,7,9,10],[0,1,3,7,9],
      [0,1,7,9,10],[0,1,3,7,9,10],[0,1,2,4,5,9],
      [0,1,7,9,10],[0,1,3,7,9,10],[0,1,2,3,7,9,10]
    ];
    var DICE_WHERE=[
      'Post it on the Wall.',
      'Post it on the Feed (timed exposure).',
      'Post it on the Wall with the Exposure Dice badge.',
      'Publish a photo proof on Wall.',
      'Publish a video proof on Wall or Feed.',
      'Wall only — keep the dice roll caption.',
      'Feed + Wall if you want both.',
      'Wall only. Confirm permanence if the roll requires it.',
      'Publish under your profile gallery, then link from Wall.',
      'Post proof and keep the game badge tags.',
      'Photo proof on Wall — include wear + pose + proof lines.',
      'Your choice of Wall or Feed — still must be published on the site.'
    ];
    function pickCoherentDiceLocal(){
      var wearIdx=Math.floor(Math.random()*12);
      var compat=DICE_COMPAT[wearIdx]||[0,1,3,7];
      var poseIdx=compat[Math.floor(Math.random()*compat.length)];
      var proofIdx=Math.floor(Math.random()*12);
      return {wearIdx:wearIdx,poseIdx:poseIdx,proofIdx:proofIdx};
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
      var freeLeft=(serverFree!=null&&isFinite(serverFree))?Math.max(0,serverFree):Math.max(0,GAME_FREE_USES-used);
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
        if(s.freeLeft>0) el.textContent='Free: '+s.freeLeft+' · Purchased: '+s.paidLeft+' · 24h recovery after 3 free';
        else if(s.paidLeft>0) el.textContent='Free: 0 · Purchased: '+s.paidLeft+' · '+bal+' Coins';
        else if(recLbl) el.textContent='Free: 0 · Purchased: 0 · '+recLbl+' · '+packCost+' Coins → 10 rolls';
        else el.textContent='Free: 0 · Purchased: 0 · buy 10 rolls for '+packCost+' Coins';
      }
      if(buy) buy.style.display = (!s.freeLeft && !s.paidLeft)?'block':'none';
      if(roll){
        roll.textContent = s.freeLeft? 'PLAY · free' : (s.paidLeft? 'PLAY · pack' : 'Exhausted');
        roll.disabled=!!window.__diceRolling;
      }
      s.bal=bal;
      return s;
    }
    function openDiceGame(opts){
      opts=opts||{};
      showPanel('dice');
      try{syncGameFreeUses('dice').then(function(){updateDiceUI()})}catch(e){}
      try{loadFagBalance().then(function(){updateDiceUI()})}catch(e){updateDiceUI()}
      var box=document.getElementById('dice-result');
      // Returning from New Post keeps the last roll visible; fresh open hides it unless a roll is cached.
      if(opts.restore && window.lastDiceRoll && box){
        box.classList.add('show');
      }else if(!opts.restore && box){
        box.classList.remove('show');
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
      var granted=Number(j.spins_granted||GAME_PACK_USES||10)||10;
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


    function lockStore(){
      try{return JSON.parse(localStorage.getItem('rs_lockmonth')||'{}')||{}}catch(e){return {}}
    }
    function saveLock(db){try{localStorage.setItem('rs_lockmonth', JSON.stringify(db))}catch(e){}}
    function lockToday(){
      var d=new Date();
      return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function lockSeed(){return []}
    function lockDb(){
      var db=lockStore();
      if(!db.users) db.users=[];
      return db;
    }
    function openLockMonth(){
      showPanel('lockmonth');
      try{setPanelRoute('lockmonth',{replace:!!window.__routing})}catch(e){}
      renderLockMonth();
      loadLockBoard();
    }
    window.openLockMonth=openLockMonth;
    function joinLockMonth(){
      var typed=(document.getElementById('lock-name')&&document.getElementById('lock-name').value||'').trim().replace(/^@/,'');
      var name=typed || String((currentUser&&currentUser.name)||'').replace(/^@/,'');
      if(name.length<2){toast('Put the name that will show on the board');return}
      var db=lockDb();
      var me=db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0];
      if(!me){me={id:name,name:name,days:{},missed:false,published:false,reward:false};db.users.unshift(me)}
      db.me=name;
      saveLock(db);
      toast('Day 1 is open. ruiningsubs.com in the photo.');
      renderLockMonth();
    }
    window.joinLockMonth=joinLockMonth;
    function lockCount(u){return Object.keys(u.days||{}).length}
    function setLockProgress(pct){
      var bar=document.getElementById('lock-progress');
      var btn=document.getElementById('btn-lock-upload');
      if(bar) bar.style.width=Math.max(0,Math.min(100,pct))+'%';
      var lab=document.getElementById('lock-upload-label');
      if(lab) lab.textContent=pct>=100?'Day locked in.':(pct>0?'Uploading '+Math.round(pct)+'%':'Upload today · ruiningsubs.com visible');
    }
    async function uploadLockFile(file){
      setLockProgress(8);
      var fname=file.name||'lock.jpg';
      var ctype=file.type||'image/jpeg';
      var sign=await fetch(CF_API+'/sign-upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:fname,contentType:ctype})}).then(function(x){return x.json()});
      if(!sign||!sign.putPath) throw new Error('sign failed');
      setLockProgress(35);
      var put=await fetch(CF_API+sign.putPath,{method:'PUT',headers:{'Content-Type':ctype,'X-Content-Type':ctype},body:file}).then(function(x){return x.json()});
      if(!put||!put.url) throw new Error('upload failed');
      setLockProgress(80);
      return put.url;
    }
    async function submitLockDay(){
      if(typeof isRegistered!=='function' || !isRegistered()){toast('Register to enter');return}
      var db=lockDb();
      var name=String(currentUser.name||'').replace(/^@/,'');
      var me=db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0];
      if(!me){joinLockMonth();db=lockDb();me=db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0]}
      var f=document.getElementById('lock-file');
      if(!f||!f.files||!f.files[0]){toast('Pick today’s photo');return}
      try{
        var url=await uploadLockFile(f.files[0]);
        var day=lockToday();
        me.days=me.days||{};
        me.days[day]=url;
        if(lockCount(me)>=50) me.reward=true;
        saveLock(db);
        if(window.sb){
          await sb.from('notifications').insert({
            type:'lock_day',
            from_username:name,
            to_username:'lockboard',
            message:JSON.stringify({day:day,url:url,name:name})
          });
        }
        setLockProgress(100);
        toast(me.reward?'50 days. Free public exposure unlocked.':'Day locked in.');
        renderLockMonth();
        loadLockBoard();
      }catch(e){
        setLockProgress(0);
        toast('Upload failed. Try again.');
      }
    }
    window.submitLockDay=submitLockDay;
    function viewLockUser(id){
      window.__lockView=id;
      renderLockMonth();
    }
    window.viewLockUser=viewLockUser;
    function openLockPhoto(url){
      if(!url||url==='1'){toast('No photo on that day');return}
      var ov=document.getElementById('lock-photo-ov');
      if(!ov){
        ov=document.createElement('div');
        ov.id='lock-photo-ov';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:9400;display:flex;align-items:center;justify-content:center;padding:18px';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<button type="button" aria-label="Close" style="position:absolute;top:16px;right:16px;width:42px;height:42px;border-radius:50%;border:0;background:#fff;color:#000;font-size:22px;font-weight:900" onclick="document.getElementById(\'lock-photo-ov\').style.display=\'none\'">✕</button><img alt="" style="max-width:100%;max-height:82vh;border-radius:14px"/>';
      ov.querySelector('img').src=url;
      ov.style.display='flex';
    }
    window.openLockPhoto=openLockPhoto;
    async function loadLockBoard(){
      if(!window.sb) return;
      try{
        var r=await sb.from('notifications').select('from_username,message,created_at').eq('type','lock_day').order('created_at',{ascending:false}).limit(400);
        var rows=(r&&r.data)||[];
        var map={};
        rows.forEach(function(row){
          var msg={};
          try{msg=JSON.parse(row.message||'{}')}catch(e){}
          var name=msg.name||row.from_username||'user';
          if(!map[name]) map[name]={id:name,name:name,days:{},reward:false};
          if(msg.day&&msg.url) map[name].days[msg.day]=msg.url;
        });
        var db=lockDb();
        var mine=db.users.filter(function(u){return u.id===(db.me||'')})[0];
        db.users=Object.keys(map).map(function(k){return map[k]});
        if(mine && !map[mine.name]) db.users.unshift(mine);
        db.users.forEach(function(u){if(lockCount(u)>=50)u.reward=true});
        saveLock(db);
        renderLockMonth();
      }catch(e){}
    }
    window.loadLockBoard=loadLockBoard;
    function renderLockMonth(){
      var db=lockDb();
      var registered=typeof isRegistered==='function' && isRegistered();
      var name=registered?String(currentUser.name||'').replace(/^@/,''):'';
      var me=registered?db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0]:null;
      var join=document.getElementById('lock-join');
      var box=document.getElementById('lock-me');
      var nameIn=document.getElementById('lock-name');
      if(nameIn){nameIn.style.display=me?'none':'block'; if(!nameIn.value && name) nameIn.value=name}
      if(join) join.style.display=me?'none':'block';
      if(box) box.style.display=me?'block':'none';
      var joinBtn=join&&join.querySelector('button');
      if(joinBtn) joinBtn.textContent='Start day 1';
      if(me && box){
        document.getElementById('lock-me-name').textContent='@'+me.name;
        var n=lockCount(me);
        document.getElementById('lock-me-streak').textContent=n+'/50';
        document.getElementById('lock-me-status').textContent=me.reward?'50 days. Public exposure unlocked.':'Day '+n+' of 50. Stop and it does not count.';
        var cal='';
        var keys=Object.keys(me.days||{});
        for(var i=1;i<=50;i++){
          var url=keys.length>=i?me.days[keys[i-1]]:'';
          var on=!!url;
          cal+='<button type="button" class="lock-day" data-src="'+esc(url)+'" style="aspect-ratio:1;border-radius:8px;border:0;font-size:11px;font-weight:800;background:'+(on?'#ff6a00':'#1a1a1e')+';color:'+(on?'#000':'#777')+'">'+i+'</button>';
        }
        document.getElementById('lock-cal').innerHTML=cal;
      }
      var view=window.__lockView;
      var board=document.getElementById('lock-board');
      if(!board) return;
      var list=(db.users||[]).filter(function(u){return lockCount(u)>0 || u.id===(db.me||'')});
      board.innerHTML=list.map(function(u){
        var n=lockCount(u);
        var open='<button class="btn btn-ghost btn-sm" type="button" onclick="viewLockUser(\''+String(u.id).replace(/'/g,'')+'\')">Calendar</button>';
        var extra='';
        if(view===u.id){
          var keys=Object.keys(u.days||{});
          var cells='';
          for(var i=1;i<=50;i++){
            var url=keys.length>=i?u.days[keys[i-1]]:'';
            cells+='<button type="button" class="lock-day" data-src="'+esc(url)+'" style="aspect-ratio:1;border-radius:6px;border:0;background:'+(url?'#ff6a00':'#1c1c22')+'"></button>';
          }
          extra='<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin-top:8px">'+cells+'</div><div style="font-size:11px;color:#888;margin-top:6px">Tap a day. Anyone can open the cage photo.</div>';
        }
        return '<div style="background:#101014;border:1px solid #2a2a32;border-radius:14px;padding:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div><strong>@'+esc(u.name)+'</strong><div style="font-size:12px;color:#aaa">'+n+' day'+(n===1?'':'s')+'</div></div>'+open+'</div>'+extra+'</div>';
      }).join('')||'<div style="color:#888;font-size:13px">No one on the board yet.</div>';
    }
    window.renderLockMonth=renderLockMonth;
    if(!window.lockDayClickBound){
      window.lockDayClickBound=1;
      document.addEventListener('click', function(ev){
        var day=ev.target.closest&&ev.target.closest('.lock-day');
        if(day){ev.preventDefault();openLockPhoto(day.getAttribute('data-src')||'');}
      });
    }


    var COMMUNITIES=[
      {id:'piggys', name:'Piggys', sub:'Feed the pig', color:'#ff6a00'},
      {id:'faggot', name:'Faggot', sub:'Out and posted', color:'#ff4d6d'},
      {id:'cucks', name:'Cucks', sub:'Watch and pay', color:'#a78bfa'},
      {id:'littledicks', name:'Little Dicks', sub:'Show it', color:'#f5c518'},
      {id:'diapers', name:'Diapers', sub:'Pañales', color:'#64d2ff'},
      {id:'exposure', name:'Public Exposure', sub:'Street and print', color:'#ff8a00'},
      {id:'shit', name:'Shit', sub:'Mess posts', color:'#84cc16'}
    ];
    function communityJoined(){
      try{return JSON.parse(localStorage.getItem('rs_communities')||'[]')||[]}catch(e){return []}
    }
    function toggleCommunity(id){
      var list=communityJoined();
      var i=list.indexOf(id);
      var counts=communityInterest();
      if(i>=0) list.splice(i,1);
      else { list.push(id); counts[id]=(counts[id]||0)+1; try{localStorage.setItem('rs_comm_interest', JSON.stringify(counts))}catch(e){} }
      try{localStorage.setItem('rs_communities', JSON.stringify(list))}catch(e){}
      try{renderPosts()}catch(e){}
      renderExploreCommunities();
      if(window.__openCommunityId===id) openCommunity(id);
    }
    window.toggleCommunity=toggleCommunity;
    function normalizeTopicKey(raw){
      return String(raw||'').toLowerCase().replace(/^#/,'').replace(/\s+/g,'').replace(/[^a-z0-9_-]/g,'').slice(0,40);
    }
    function topicAliasWords(id){
      var keys={
        piggys:['pig','piggy','piggys'],
        faggot:['fag','faggot'],
        cucks:['cuck','cucks'],
        littledicks:['littledicks','little dick','little cock','microdick','micro dick','small dick','small cock','tinydick','tiny dick'],
        diapers:['diaper','diapers','pañal','panal'],
        exposure:['exposure','publicexposure','printed','print'],
        shit:['shit','scat']
      };
      return keys[id]||[id];
    }
    function publicationPoolForTopics(){
      var seen={};
      var out=[];
      try{
        [(normalFeedPosts||[]),(posts||[]),(window.__videoCache||[])].forEach(function(arr){
          (arr||[]).forEach(function(p){
            if(!p||p.id==null) return;
            try{if(typeof isDeletedId==='function'&&isDeletedId(p.id)) return}catch(e){}
            var k=String(p.id);
            if(seen[k]) return;
            seen[k]=1;
            out.push(p);
          });
        });
      }catch(e){}
      return out;
    }
    function postMatchesTopic(p, id){
      if(!p||!id) return false;
      var nid=normalizeTopicKey(id);
      if(normalizeTopicKey(p.community)===nid) return true;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags)) tags=[];
      for(var i=0;i<tags.length;i++){
        if(normalizeTopicKey(tags[i])===nid) return true;
      }
      var blob=((p.title||'')+' '+(p.desc||'')+' '+tags.join(' ')).toLowerCase();
      var words=topicAliasWords(nid);
      for(var w=0;w<words.length;w++){
        if(blob.indexOf(String(words[w]).toLowerCase())>=0) return true;
      }
      return false;
    }
    function communityPosts(id, opts){
      opts=opts||{};
      var limit=Number(opts.limit||120)||120;
      var list=publicationPoolForTopics().filter(function(p){return postMatchesTopic(p, id)});
      try{
        if(opts.sort==='interaction' && typeof wallInteractionScore==='function'){
          list.sort(function(a,b){
            var ib=wallInteractionScore(b), ia=wallInteractionScore(a);
            if(ib!==ia) return ib-ia;
            return (Number(b.created)||0)-(Number(a.created)||0);
          });
        }else{
          list.sort(function(a,b){return (Number(b.created)||0)-(Number(a.created)||0)});
        }
      }catch(e){}
      return list.slice(0, limit);
    }
    var TOPIC_SYSTEM_TAGS={
      video:1,goontok:1,normal_feed:1,exposed:1,man:1,woman:1,trans:1,other:1,
      profile_gallery:1,profile_only:1,generated_id:1,generated_pea:1,idcard:1,id:1,pea:1,
      pinned:1,featured:1,roulette:1,dice:1,tic_tac_toe:1,exposure_dice:1,
      accountanonymous:1,accountregistered:1,
      deldeletable:1,delpermanent:1,dellocked:1,delpaid:1
    };
    function isTrendingTopicTerm(raw){
      var src=String(raw||'').toLowerCase().replace(/^#/,'');
      if(!src||/[#\s]/.test(src)) return false;
      // Filter internal tags before normalizeTopicKey strips separators (account:…, del:…).
      if(/^ext_/.test(src)||/^album:/.test(src)||/^del:/.test(src)||/^game_/.test(src)) return false;
      if(/^anon_/.test(src)||/^anon_id:/.test(src)||/^uid:/.test(src)||/^account:/.test(src)||/^gender_/.test(src)) return false;
      if(/^game_origin:/.test(src)||/^game_task:/.test(src)||/^game_badge_/.test(src)) return false;
      var t=normalizeTopicKey(raw);
      if(!t||t.length<2||t.length>30) return false;
      if(TOPIC_SYSTEM_TAGS[t]) return false;
      // Normalized forms of internal prefixes (colon/underscore already stripped).
      if(/^ext_?\d/.test(t)||/^gender_/.test(t)||/^album/.test(t)) return false;
      if(/^gameorigin/.test(t)||/^gametask/.test(t)||/^gamebadge/.test(t)) return false;
      if(/^anonid/.test(t)||/^uid/.test(t)) return false;
      return true;
    }
    /** Real hashtag/term frequencies from live publications (one count per post per term). */
    function trendingTopicStats(limit){
      var counts={};
      var pool=publicationPoolForTopics();
      (pool||[]).forEach(function(p){
        if(!p) return;
        var seen={};
        var tags=p.tags||[];
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
        if(!Array.isArray(tags)) tags=[];
        tags.forEach(function(raw){
          var k=normalizeTopicKey(raw);
          if(!isTrendingTopicTerm(raw)||seen[k]) return;
          seen[k]=1;
          counts[k]=(counts[k]||0)+1;
        });
        String(p.title||'').split(/\s+/).forEach(function(w){
          if(w.charAt(0)!=='#') return;
          var k=normalizeTopicKey(w);
          if(!isTrendingTopicTerm(w)||seen[k]) return;
          seen[k]=1;
          counts[k]=(counts[k]||0)+1;
        });
        var community=normalizeTopicKey(p.community);
        if(community && isTrendingTopicTerm(community) && !seen[community]){
          seen[community]=1;
          counts[community]=(counts[community]||0)+1;
        }
      });
      var stats=Object.keys(counts).map(function(k){
        return {id:k,name:k,sub:'',color:'#c4b5fd',count:counts[k],latest:0};
      });
      stats.sort(function(a,b){return (b.count-a.count) || String(a.id).localeCompare(String(b.id))});
      if(limit && stats.length>limit) stats=stats.slice(0,limit);
      return stats;
    }
    function topicStatsList(){
      // Prefer live publication frequencies; fall back to community catalog for legacy callers.
      var live=trendingTopicStats(0);
      if(live.length) return live;
      return COMMUNITIES.map(function(c){
        var list=communityPosts(c.id,{limit:500});
        var latest=0;
        list.forEach(function(p){latest=Math.max(latest, Number(p.created)||0)});
        return {id:c.id,name:c.name,sub:c.sub,color:c.color,count:list.length,latest:latest};
      });
    }
    var wallTopicsMode='popular';
    function topicChipHtml(c, limitName){
      var name=String(c.name||c.id||'');
      if(limitName) name=name.replace(/\s+/g,'');
      var safeId=String(c.id||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      return '<button type="button" class="wall-topic-chip" onclick="openTopicInAllPosts(\''+safeId+'\')">'
        +'<strong>#'+esc(name)+'</strong>'
        +'<span>'+c.count+' post'+(c.count===1?'':'s')+'</span></button>';
    }
    function sortedTopicStats(mode, q, limit){
      var stats=trendingTopicStats(0);
      if(!stats.length){
        stats=COMMUNITIES.map(function(c){
          var list=communityPosts(c.id,{limit:500});
          var latest=0;
          list.forEach(function(p){latest=Math.max(latest, Number(p.created)||0)});
          return {id:c.id,name:c.name,sub:c.sub,color:c.color,count:list.length,latest:latest};
        });
      }
      if(mode==='recent'){
        stats.sort(function(a,b){return (b.latest||0)-(a.latest||0) || (b.count-a.count)});
      }else{
        stats.sort(function(a,b){return (b.count-a.count) || String(a.id).localeCompare(String(b.id))});
      }
      q=String(q||'').trim().toLowerCase();
      if(q){
        stats=stats.filter(function(c){
          return String(c.name||'').toLowerCase().indexOf(q)>=0
            || String(c.id||'').toLowerCase().indexOf(q)>=0
            || String(c.sub||'').toLowerCase().indexOf(q)>=0;
        });
      }
      if(limit && stats.length>limit) stats=stats.slice(0,limit);
      return stats;
    }
    function renderExploreCommunities(){
      var box=document.getElementById('explore-communities');
      if(!box) return;
      // Explore shows only the top 6 real hashtags/terms by publication count.
      var stats=trendingTopicStats(6);
      if(!stats.length){
        box.innerHTML='<div class="wall-topics-empty" style="color:#9a9aa3;font-size:12px;padding:8px">No topics yet</div>';
        return;
      }
      box.innerHTML=stats.map(function(c){return topicChipHtml(c,true)}).join('');
    }
    window.renderExploreCommunities=renderExploreCommunities;
    window.normalizeTopicKey=normalizeTopicKey;
    window.postMatchesTopic=postMatchesTopic;
    window.topicStatsList=topicStatsList;
    window.trendingTopicStats=trendingTopicStats;
    function renderWallTopics(){
      // Topics live in Explore; keep wall list in sync for legacy callers.
      var box=document.getElementById('wall-topics-list');
      if(box){
        var stats=sortedTopicStats(wallTopicsMode, ((document.getElementById('wall-topics-search')||{}).value||''), 0);
        box.innerHTML=stats.length?stats.map(function(c){return topicChipHtml(c,true)}).join(''):'<div class="wall-topics-empty">No matching topics</div>';
      }
      try{renderExploreCommunities()}catch(e){}
    }
    function syncWallTopicActiveUi(){
      var bar=document.getElementById('wall-topic-active');
      var lab=document.getElementById('wall-topic-active-label');
      var id=window.__wallTopicFilter||'';
      if(!bar) return;
      if(!id){
        bar.classList.remove('is-on');
        if(lab) lab.textContent='Topic';
        return;
      }
      var c=(COMMUNITIES||[]).filter(function(x){return x.id===id})[0];
      bar.classList.add('is-on');
      if(lab) lab.textContent='Topic · #'+(c?String(c.name||id).replace(/\s+/g,''):id)+' · filtered in All Posts';
    }
    function clearWallTopicFilter(){
      window.__wallTopicFilter='';
      syncWallTopicActiveUi();
      try{renderNormalFeed({force:true})}catch(e){}
    }
    window.clearWallTopicFilter=clearWallTopicFilter;
    function openTopicInAllPosts(id){
      var c=(COMMUNITIES||[]).filter(function(x){return x.id===id})[0];
      if(!c && !id) return;
      window.__wallTopicFilter=id;
      try{localStorage.setItem('rs_feed_tab','all')}catch(e){}
      try{setWallFilter('all')}catch(e){}
      try{openFeedAllPosts()}catch(e){try{showPanel('wall')}catch(e2){}}
      syncWallTopicActiveUi();
      try{renderNormalFeed({force:true})}catch(e){}
      try{
        var counts=communityInterest();
        counts[id]=(counts[id]||0)+1;
        localStorage.setItem('rs_comm_interest', JSON.stringify(counts));
      }catch(e){}
    }
    window.openTopicInAllPosts=openTopicInAllPosts;
    function openFeedAllPosts(){
      try{localStorage.setItem('rs_feed_tab','all')}catch(e){}
      try{syncFeedModeTabs('all')}catch(e){}
      // showPanel('wall') already calls refreshWallSection → loadNormalFeed(false,…).
      // A trailing more-page call here raced the first fetch (skips cache-first /
      // skeleton and bails while __wallLoading) and caused empty media shells +
      // layout jumps on cold All Posts opens — do not re-fetch here.
      try{showPanel('wall')}catch(e){}
    }
    window.openFeedAllPosts=openFeedAllPosts;
    function openFeedExtended(){
      try{localStorage.setItem('rs_feed_tab','extended')}catch(e){}
      try{syncFeedModeTabs('extended')}catch(e){}
      try{showPanel('feed')}catch(e){}
    }
    window.openFeedExtended=openFeedExtended;
    function syncFeedModeTabs(mode){
      mode=mode==='all'?'all':'extended';
      var wrap=document.getElementById('feed-float-switch');
      var buttons=wrap
        ? wrap.querySelectorAll('button[data-feed-tab]')
        : document.querySelectorAll('.feed-mode-tabs button[data-feed-tab]');
      buttons.forEach(function(b){
        var on=b.getAttribute('data-feed-tab')===mode;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on?'true':'false');
      });
    }
    function syncFeedFloatVisibility(panelName){
      var on=panelName==='feed'||panelName==='extended'||panelName==='wall';
      try{document.body.classList.toggle('feed-float-on', !!on)}catch(e){}
      var wrap=document.getElementById('feed-float-switch');
      if(wrap){
        wrap.setAttribute('aria-hidden', on?'false':'true');
        if(on) wrap.removeAttribute('hidden');
        else wrap.setAttribute('hidden','');
      }
    }
    function setupFeedModeTabs(){
      var wrap=document.getElementById('feed-float-switch');
      if(!wrap || wrap.__wired) return;
      wrap.__wired=1;
      wrap.addEventListener('click', function(ev){
        var b=ev.target&&ev.target.closest?ev.target.closest('[data-feed-tab]'):null;
        if(!b || !wrap.contains(b)) return;
        ev.preventDefault();
        var tab=b.getAttribute('data-feed-tab')||'extended';
        if(tab==='all') openFeedAllPosts();
        else openFeedExtended();
      });
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        var name=pid.indexOf('panel-')===0?pid.slice(6):'';
        syncFeedFloatVisibility(name||'feed');
        var tab='extended';
        try{tab=localStorage.getItem('rs_feed_tab')||'extended'}catch(e){}
        syncFeedModeTabs(tab);
      }catch(e){}
    }
    window.setupFeedModeTabs=setupFeedModeTabs;
    window.syncFeedModeTabs=syncFeedModeTabs;
    window.syncFeedFloatVisibility=syncFeedFloatVisibility;
    function setupWallTopicsUi(){
      document.querySelectorAll('.wall-topics-mode-chip').forEach(function(b){
        if(b.__wired) return;
        b.__wired=true;
        b.onclick=function(){
          wallTopicsMode=b.getAttribute('data-topics-mode')||'popular';
          document.querySelectorAll('.wall-topics-mode-chip').forEach(function(x){
            x.classList.toggle('on', x.getAttribute('data-topics-mode')===wallTopicsMode);
          });
          renderWallTopics();
        };
      });
      var search=document.getElementById('wall-topics-search');
      if(search && !search.__wired){
        search.__wired=true;
        search.addEventListener('input', function(){renderWallTopics()});
      }
      var wallSearch=document.getElementById('wall-search');
      if(wallSearch && !wallSearch.__wired){
        wallSearch.__wired=true;
        wallSearch.addEventListener('input', function(){
          normalFeedQuery=wallSearch.value||'';
          renderNormalFeed({force:true});
        });
        wallSearch.addEventListener('keydown', function(e){
          if(e.key==='Enter'){
            e.preventDefault();
            normalFeedQuery=wallSearch.value||'';
            renderNormalFeed({force:true});
          }
        });
      }
    }
    function openAllTopicsPanel(){
      try{showPanel('explore')}catch(e){}
      var el=document.getElementById('explore-topics-panel');
      if(el){try{el.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}}
      renderExploreCommunities();
    }
    window.renderWallTopics=renderWallTopics;
    window.setupWallTopicsUi=setupWallTopicsUi;
    window.openAllTopicsPanel=openAllTopicsPanel;
    function communityInterest(){
      try{return JSON.parse(localStorage.getItem('rs_comm_interest')||'{}')||{}}catch(e){return{}}
    }
    function postMatchesInterest(p){
      var mine=communityJoined();
      if(!mine.length||!p) return false;
      var tags=(p.tags||[]).map(function(t){return String(t).toLowerCase().replace(/^#/,'')});
      var title=String(p.title||'').toLowerCase();
      return mine.some(function(id){return p.community===id || tags.indexOf(id)>=0 || title.indexOf('#'+id)>=0});
    }
    function openCommunity(id, opts){
      opts=opts||{};
      var c=COMMUNITIES.filter(function(x){return x.id===id})[0];
      if(!c) return;
      window.__openCommunityId=id;
      var sort=opts.sort||window.__topicFeedSort||'recent';
      window.__topicFeedSort=sort;
      showPanel('community');
      try{setPanelRoute('community',{extra:id,replace:true})}catch(e){}
      var title=document.getElementById('community-title');
      if(title) title.textContent='#'+c.name.replace(/\s+/g,'');
      var joined=communityJoined().indexOf(id)>=0;
      var list=communityPosts(id,{limit:120,sort:sort});
      var body=document.getElementById('community-body');
      if(!body) return;
      body.innerHTML='<div style="border:1px solid '+c.color+';border-radius:16px;padding:14px;margin-bottom:12px;background:#101014">'
        +'<div style="font-size:18px;font-weight:900">#'+esc(c.name.replace(/\s+/g,''))+'</div>'
        +'<div style="color:#9a9aa3;font-size:13px;margin:4px 0 10px">'+list.length+' matching publication'+(list.length===1?'':'s')+'</div>'
        +'<div style="display:flex;gap:6px;margin:0 0 10px">'
        +'<button type="button" class="btn '+(sort==='recent'?'btn-primary':'btn-ghost')+' btn-sm" onclick="openCommunity(\''+id+'\',{sort:\'recent\'})">Most Recent</button>'
        +'<button type="button" class="btn '+(sort==='interaction'?'btn-primary':'btn-ghost')+' btn-sm" onclick="openCommunity(\''+id+'\',{sort:\'interaction\'})">Most Interaction</button>'
        +'</div>'
        +'<button class="btn '+(joined?'btn-secondary':'btn-primary')+'" type="button" style="width:100%" onclick="toggleCommunity(\''+id+'\')">'+(joined?'Liked':'Like topic')+'</button>'
        +'</div>'
        +'<div style="background:#141418;border:1px solid #2a2a32;border-radius:16px;padding:12px;margin-bottom:12px">'
        +'<textarea id="topic-status" placeholder="What\'s on your mind?" style="width:100%;min-height:72px;background:#0c0c10;color:#fff;border:0;border-radius:12px;padding:10px;font-size:15px"></textarea>'
        +'<input id="topic-file" type="file" accept="image/*,video/*" multiple style="margin-top:8px;color:#aaa;font-size:12px" onchange="topicFilePicked()"/>'
        +'<div id="topic-time" style="display:none;margin-top:8px"><div style="font-size:11px;color:#aaa;margin-bottom:6px">Photo or video gets a timer. Text does not.</div>'
        +'<div style="display:flex;flex-wrap:wrap;gap:6px">'
        +'<button type="button" class="btn btn-ghost btn-sm" onclick="window.__topicMin=60">1h</button>'
        +'<button type="button" class="btn btn-ghost btn-sm" onclick="window.__topicMin=360">6h</button>'
        +'<button type="button" class="btn btn-ghost btn-sm" onclick="window.__topicMin=1440">24h</button>'
        +'</div></div>'
        +'<button class="btn btn-primary" type="button" style="width:100%;margin-top:8px" onclick="submitTopicStatus(\''+id+'\')">Post</button>'
        +'</div>'
        +(list.length?list.map(function(p){return postCardHtml(p,true)}).join(''):'<div style="color:#888;font-size:13px;padding:8px">No publications for this topic yet.</div>');
    }
    window.openCommunity=openCommunity;

    function postInTopic(id){
      window.__topicPost=id;
      showPanel('post');
      toast('Up to 5 photos or 1 video. It gets a timer and stays in this topic.');
    }
    window.postInTopic=postInTopic;

    function topicFilePicked(){
      var f=document.getElementById('topic-file');
      var box=document.getElementById('topic-time');
      if(box) box.style.display=(f&&f.files&&f.files.length)?'block':'none';
    }
    window.topicFilePicked=topicFilePicked;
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



    async function rollExposureDice(opts){
      opts=opts||{};
      if(window.__diceRolling) return;
      window.__diceRolling=true;
      try{updateDiceUI()}catch(e){}
      var ids=['die-wear','die-pose','die-task'];
      var resEl=document.getElementById('dice-result');
      if(resEl) resEl.classList.remove('show');
      // Animate immediately on first tap — settle after server returns.
      ids.forEach(function(id){var el=document.getElementById(id);if(el){el.classList.add('spin');el.textContent=String(1+Math.floor(Math.random()*12))}});
      if(window.__diceTickIv){try{clearInterval(window.__diceTickIv)}catch(e){}}
      window.__diceTickIv=setInterval(function(){
        ids.forEach(function(id){var el=document.getElementById(id);if(el)el.textContent=String(1+Math.floor(Math.random()*12))});
      },90);
      function stopDiceTeaser(){
        if(window.__diceTickIv){try{clearInterval(window.__diceTickIv)}catch(e){} window.__diceTickIv=null;}
        ids.forEach(function(id){var el=document.getElementById(id);if(el)el.classList.remove('spin')});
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
        // Do not roll without a recorded server attempt when free was expected.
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
      var localPick=pickCoherentDiceLocal();
      var w=serverDice&&serverDice.wear_idx?Number(serverDice.wear_idx):(localPick.wearIdx+1);
      var p=serverDice&&serverDice.pose_idx?Number(serverDice.pose_idx):(localPick.poseIdx+1);
      var t=serverDice&&serverDice.proof_idx?Number(serverDice.proof_idx):(localPick.proofIdx+1);
      w=Math.max(1,Math.min(12,w)); p=Math.max(1,Math.min(12,p)); t=Math.max(1,Math.min(12,t));
      var wearTxt=(serverDice&&serverDice.wear)||DICE_WEAR[w-1];
      var poseTxt=(serverDice&&serverDice.pose)||DICE_POSE[p-1];
      var proofTxt=(serverDice&&serverDice.proof)||DICE_TASK[t-1];
      // Keep spinning briefly so the settle feels like a real toss even when API is fast.
      var settleAt=Date.now()+700;
      var waitMore=Math.max(0, settleAt-Date.now());
      setTimeout(function(){
        stopDiceTeaser();
        var dw=document.getElementById('die-wear'); if(dw) dw.textContent=String(w);
        var dp=document.getElementById('die-pose'); if(dp) dp.textContent=String(p);
        var dt=document.getElementById('die-task'); if(dt) dt.textContent=String(t);
        window.lastDiceRoll={wear:wearTxt,pose:poseTxt,task:proofTxt,proof:proofTxt,where:DICE_WHERE[Math.floor(Math.random()*DICE_WHERE.length)],n:[w,p,t],playId:playId,game:'dice'};
        try{localStorage.setItem('rs_dice_last',JSON.stringify(window.lastDiceRoll))}catch(e){}
        var wt=document.getElementById('dice-wear-text'); if(wt) wt.textContent=wearTxt;
        var pt=document.getElementById('dice-pose-text'); if(pt) pt.textContent=poseTxt;
        var tt=document.getElementById('dice-task-text'); if(tt) tt.textContent=proofTxt;
        if(resEl) resEl.classList.add('show');
        window.__diceRolling=false;
        updateDiceUI();
        try{loadFagBalance()}catch(e){}
        try{if(isRegistered()) awardGameXp('game_play','dice_'+playId)}catch(e){}
        // Register active challenge + centralized task so Post proof can complete it (anon + registered).
        try{
          var dicePinPrize=!!(charged&&(charged.pin_prize||(charged.dice&&charged.dice.pin_prize)));
          if(dicePinPrize){
            // Same PIN A NEW PUBLICATION reward as Roulette / Triki — publish NEW media to auto-pin 48h.
            var dicePinTask=unlockPinPublicationReward('dice', playId, {badge:'dice'});
            if(dicePinTask){
              toast('📌 PIN A NEW PUBLICATION unlocked — open it from Your Tasks anytime');
              try{
                var titleElD=document.getElementById('dice-wear-text');
                var poseElD=document.getElementById('dice-pose-text');
                var proofElD=document.getElementById('dice-task-text');
                if(titleElD) titleElD.textContent='📌 PIN A NEW PUBLICATION';
                if(poseElD) poseElD.textContent='Reward unlocked';
                if(proofElD) proofElD.textContent=pinPublicationPublicCopy();
              }catch(eUiD){}
            }else{
              try{renderProgressiveTasks('dice')}catch(e3){}
            }
          }else{
            var spawnId=spawnDefeatChallenge({
              id:playId,
              gameId:'dice',
              user:(currentUser&&currentUser.name)||coinUserId(),
              result:'loss',
              at:Date.now(),
              opt:{title:'Exposure Dice',desc:'WEAR: '+wearTxt+' · POSE: '+poseTxt+' · PROOF: '+proofTxt}
            });
            window.__pendingDiceChallengeId=spawnId||null;
            var whereTxt=(window.lastDiceRoll&&window.lastDiceRoll.where)||'';
            var diceTaskOpts={
              gameId:'dice',
              sessionId:playId,
              challengeId:spawnId||null,
              title:'Dice '+[w,p,t].join('-')+' · exposed',
              desc:'WEAR: '+wearTxt+'\nPOSE: '+poseTxt+'\nPROOF: '+proofTxt+(whereTxt?('\nWHERE: '+whereTxt):''),
              instructions:'WEAR: '+wearTxt+'\nPOSE: '+poseTxt+'\nPROOF: '+proofTxt+(whereTxt?('\nWHERE: '+whereTxt):''),
              wear:wearTxt,
              pose:poseTxt,
              proof:proofTxt,
              where:whereTxt,
              badge:'dice',
              requireMedia:true
            };
            // Shared loss-task pool: comment / confess / humiliating question (and existing defs).
            try{
              if(spawnId && typeof enrichLossTaskOptsFromSpawn==='function'){
                diceTaskOpts=enrichLossTaskOptsFromSpawn(diceTaskOpts, spawnId);
              }
            }catch(eCmtDice){}
            // Progressive: one challenge per completed roll, max 15 pending, pick any order.
            var prog=registerProgressivePlayTask('dice', playId, diceTaskOpts);
            if(!prog){
              // Cap hit — do not create a 16th pending challenge.
              try{renderProgressiveTasks('dice')}catch(e3){}
            }
          }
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
      var title='Dice '+((r.n||[]).join('-')||'roll')+' · exposed';
      var body='WEAR: '+r.wear+'\nPOSE: '+r.pose+'\nPROOF: '+(r.proof||r.task)+(r.where?('\nWHERE: '+r.where):'');
      var task=assignGameTask({
        gameId:'dice',
        sessionId:r.playId||('dice_'+Date.now()),
        challengeId:window.__pendingDiceChallengeId||null,
        title:title,
        desc:body,
        instructions:body,
        wear:r.wear||'',
        pose:r.pose||'',
        proof:(r.proof||r.task||''),
        where:r.where||'',
        badge:'dice',
        requireMedia:true
      });
      window.__pendingDicePublish={playId:r.playId||'',at:Date.now()};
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
              extend_10d:!!saved.extend_10d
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
            opt={title:t.title,desc:t.desc||t.instructions||'',permanent:!!t.permanent,free_delete:!!t.free_delete,deletion_tier:t.deletion_tier||''};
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
      var titleEl=document.getElementById('roulette-result-title');
      var descEl=document.getElementById('roulette-result-desc');
      var payBox=document.getElementById('roulette-pay-box');
      var pubBtn=document.getElementById('btn-roulette-publish');
      var acceptBtn=document.getElementById('btn-roulette-accept');
      if(titleEl) titleEl.textContent=opt.title;
      if(descEl) descEl.textContent=opt.desc||'';
      if(payBox) payBox.style.display='none';
      var isPrize=!!(opt.pin||opt.pin_prize||opt.extend_10d);
      if(pubBtn){
        pubBtn.style.display=isPrize?'none':'block';
        pubBtn.textContent=opt.permanent?'Publish PERMANENT proof':(opt.free_delete?'Publish (free delete)':'Publish this to the feed');
      }
      if(acceptBtn){
        acceptBtn.style.display=isPrize?'none':'block';
        acceptBtn.textContent='I accept — do it';
      }
      if(resBox) resBox.classList.add('show');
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
      try{updateRouletteSpinsUI()}catch(e){}
      var resBox = document.getElementById('roulette-result');
      if(resBox) resBox.classList.remove('show');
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
          option_count:ROULETTE_OPTIONS.length||30,
          prize_indices:(function(){
            var idxs=[];
            for(var pi=0;pi<(ROULETTE_OPTIONS||[]).length;pi++){
              var o=ROULETTE_OPTIONS[pi];
              if(o&&(o.pin||o.pin_prize||o.extend_10d)) idxs.push(pi);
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
          extend_10d:!!opt.extend_10d
        }))}catch(e){}
        var titleEl = document.getElementById('roulette-result-title');
        var descEl = document.getElementById('roulette-result-desc');
        var payBox = document.getElementById('roulette-pay-box');
        var payLink = document.getElementById('roulette-pay-link');
        var pubBtn = document.getElementById('btn-roulette-publish');
        var acceptBtn = document.getElementById('btn-roulette-accept');
        if(titleEl) titleEl.textContent = opt.title;
        if(descEl) descEl.textContent = opt.desc;
        if(payBox) payBox.style.display = 'none';
        if(payLink){
          payLink.href = (typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan'));
          payLink.textContent = 'Buy Coins ($5 → 60 Coins)';
        }
        var isPrize=!!(opt && (opt.pin || opt.pin_prize || opt.extend_10d));
        if(pubBtn){
          pubBtn.style.display = isPrize ? 'none' : 'block';
          pubBtn.textContent = opt && opt.permanent ? 'Publish PERMANENT proof' : (opt && opt.free_delete ? 'Publish (free delete)' : 'Publish this to the feed');
        }
        if(acceptBtn){
          acceptBtn.style.display = isPrize ? 'none' : 'block';
          acceptBtn.textContent = 'I accept — do it';
        }
        if(resBox) resBox.classList.add('show');
        try{ resBox.scrollIntoView({behavior:'smooth', block:'nearest'}); }catch(e){}
        if(opt && (opt.pin || opt.pin_prize)){
          toast('📌 PIN A NEW PUBLICATION unlocked — open it from Your Tasks anytime');
        }else if(opt && opt.extend_10d){
          try{grantRouletteExtendReward(playId, opt)}catch(e){console.warn(e)}
          toast('📅 +10 DAYS — pick a timed post to extend');
        }else if(opt && opt.permanent){
          toast('🔒 PERMANENT — pick the task & publish proof');
        }else if(opt && opt.free_delete){
          toast('🗑️ FREE DELETE — pick the task & publish proof');
        }else{
          toast('Challenge ready — pick any task below');
        }
        try{if(isRegistered()) awardGameXp('game_play','roulette_'+playId)}catch(e){}
        // Progressive challenge after every completed spin. Max 15 pending.
        if(opt){
          try{
            var spawnId=null;
            var isPinPrize=!!(opt.pin||opt.pin_prize);
            if(!isPrize){
              spawnId=spawnDefeatChallenge({
                id:playId,
                gameId:'roulette',
                user:(currentUser&&currentUser.name)||coinUserId(),
                result:'loss',
                at:Date.now(),
                opt:opt
              });
              window.__pendingRouletteChallengeId=spawnId||null;
            }
            if(isPinPrize){
              // Shared unlock path — identical to Dice / Triki pin rewards.
              unlockPinPublicationReward('roulette', playId, {badge:'roulette'});
            }else{
              var rouTaskOpts={
                gameId:'roulette',
                sessionId:playId,
                challengeId:spawnId||null,
                title:(opt.title||'Roulette task'),
                desc:(opt.desc||''),
                instructions:('Roulette task: '+(opt.title||'')+((opt.desc)?('\n'+opt.desc):'')+(isPrize?'\n\n(Prize outcome — still counts as your play challenge.)':'')),
                badge:'roulette',
                requireMedia:true,
                permanent:!!opt.permanent,
                free_delete:!!opt.free_delete,
                deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':'')),
                rewardKind:'',
                autoPin:false
              };
              // Shared loss-task pool: comment / confess / humiliating question (and existing defs).
              try{
                if(spawnId && typeof enrichLossTaskOptsFromSpawn==='function'){
                  rouTaskOpts=enrichLossTaskOptsFromSpawn(rouTaskOpts, spawnId);
                }
              }catch(eCmtRou){}
              registerProgressivePlayTask('roulette', playId, rouTaskOpts);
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
      ['pinned','pinreq','removereq','freeremoval','gamesreq','stories','print','coins','users','more'].forEach(function(id){
        var el=document.getElementById('asec-'+id);
        if(el) el.style.display = (id===sec) ? 'block' : 'none';
      });
      try{
        if(sec==='pinned') await renderAdminPinnedList();
        else if(sec==='pinreq'){ window.__adminReqTab='pin'; await renderAdminReqTab('pin'); }
        else if(sec==='removereq'){ window.__adminReqTab='remove'; await renderAdminReqTab('remove'); }
        else if(sec==='freeremoval'){ await renderAdminFreeRemovals(); }
        else if(sec==='gamesreq'){ await renderAdminGamesRequests(); }
        else if(sec==='stories'){ await renderAdminStories(); }
        else if(sec==='print'){ window.__adminReqTab='print'; await renderAdminReqTab('print'); }
        else if(sec==='coins'){
          window.__adminReqTab='pays';
          await renderAdminReqTab('pays');
          try{await loadAdminCoins()}catch(e){}
          try{await loadAdminInbox()}catch(e){}
        }
        else if(sec==='users') await loadAdminUsers(window.__adminUsersPage||1);
      }catch(e){console.warn('openAdminSection',e)}
      try{refreshAdminBadges()}catch(e){}
    }
    window.openAdminSection=openAdminSection;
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
          else if(a==='print'){try{openPrintDirty();setTimeout(fillPrintVideos,300)}catch(e){}}
          else if(a==='tasks'||a==='dares'){try{openTasks()}catch(e){}}
          else if(a==='gentask'){try{openGenerateTask()}catch(e){}}
          else if(a==='idcard'){try{openIdCard('id')}catch(e){}}
          else if(a==='pea'){try{openIdCard('pea')}catch(e){}}
          else if(a==='profile'){showPanel('profile')}
          else if(a==='explore'){showPanel('explore')}
          else if(a==='messages'){showPanel('messages')}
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
      if(accept) accept.onclick = function(){
        if(!acceptRouletteChallenge()) return;
        toast('Challenge accepted — upload proof and publish to Roulette');
        try{ publishRouletteToFeed(); }catch(e){}
      };
      var pub = document.getElementById('btn-roulette-publish');
      if(pub) pub.onclick = function(){
        // One-tap fulfill: accepting is implied when publishing from the result card.
        try{ acceptRouletteChallenge(); }catch(e){}
        publishRouletteToFeed();
      };
    }

    function publishRouletteToFeed(){
      var opt = lastRouletteOpt;
      var playId = lastRoulettePlayId || '';
      try{
        if(!opt){
          var saved=JSON.parse(localStorage.getItem('rs_roulette_last_challenge')||'null');
          if(saved&&saved.title){ opt={title:saved.title,desc:saved.desc||'',permanent:!!saved.permanent,free_delete:!!saved.free_delete,deletion_tier:saved.deletion_tier||''}; playId=saved.playId||playId; }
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
      try{
        var acc=window.__rouletteAccepted||JSON.parse(localStorage.getItem('rs_roulette_accepted')||'null');
        if(!acc || (playId && String(acc.playId)!==String(playId))){
          toast('Accept the challenge first');
          return;
        }
      }catch(e){ toast('Accept the challenge first'); return; }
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
      var task=assignGameTask({
        gameId:'roulette',
        sessionId:playId||('roulette_'+Date.now()),
        challengeId:window.__pendingRouletteChallengeId||(window.__rouletteAccepted&&window.__rouletteAccepted.challengeId)||null,
        title:cleanTitle || 'Roulette task',
        desc:caption,
        instructions:caption,
        badge:'roulette',
        requireMedia:true,
        permanent:!!(opt.permanent||opt.deletion_tier==='permanent'),
        free_delete:!!(opt.free_delete||opt.deletion_tier==='deletable'),
        deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':''))
      });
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
        ['btn-explore-roulette', function(){openRoulette()}],
        ['btn-explore-dice', function(){openDiceGame()}],
        ['btn-explore-triki', function(){try{openChallengesHub({from:'explore'});startTicTacToeMenu()}catch(e){showPanel('challenges')}}],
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
        loadNotifs().then(function(){try{markNotifsRead()}catch(e){}});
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
      var bmr=document.getElementById('btn-mark-read'); if(bmr) bmr.onclick=markNotifsRead;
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
      try{
        if(typeof refreshExploreMapPreview==='function') refreshExploreMapPreview();
      }catch(e){}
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
          return '<div class="post explore-search-hit" role="button" tabindex="0" style="cursor:pointer;padding:10px;margin-bottom:8px" data-user="'+String(a.name).replace(/"/g,'&quot;')+'" onclick="event.preventDefault();event.stopPropagation();openUser(this.getAttribute(\'data-user\'))"><div style="display:flex;gap:10px;align-items:center"><div class="av" style="width:44px;height:44px;border-radius:50%;overflow:hidden;flex-shrink:0;background:var(--elev);display:flex;align-items:center;justify-content:center;font-weight:700">'+av+'</div><div style="min-width:0"><div style="font-weight:700;color:var(--orange)">@'+esc(a.name)+'</div>'+(bio?'<div style="font-size:12px;color:var(--muted)">'+bio+'</div>':'')+'</div></div></div>';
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
          return '<div class="post explore-search-hit" role="button" tabindex="0" style="cursor:pointer;padding:10px" data-pid="'+String(p.id).replace(/"/g,'&quot;')+'" onclick="event.preventDefault();event.stopPropagation();window.__suppressDetailOpen=0;openDetail('+jsId(p.id)+')"><div style="display:flex;gap:10px;align-items:flex-start">'+postThumb(p)+'<div style="flex:1;min-width:0"><div class="post-title">'+esc(p.title)+(genderLabel(postGender(p))?' <span class="post-gender">'+genderLabel(postGender(p))+'</span>':'')+'</div><div class="post-desc">@'+esc(p.user)+' · '+(p.tags||[]).map(function(tg){return '#'+tg}).join(' ')+'</div><div class="post-stats" style="padding:8px 0 0;border:0"><span>👀 '+displayViews(p.views)+'</span><span>❤️ '+(p.likes||0)+'</span><span>⏱ '+timerTxt+'</span>'+(pinHtml?' · '+pinHtml:'')+'</div></div></div></div>';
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
    function mergeChatRows(rows){
      rows=(rows||[]).filter(function(m){return m && (m.body||m.text)});
      rows.sort(function(a,b){return new Date(a.created_at||0)-new Date(b.created_at||0)});
      var seen={};
      return rows.filter(function(m){
        var body=String(m.body||m.text||'');
        // Dedup ignoring timestamp jitter between SB ISO and CF ms epoch for same body.
        var k=String(m.from_user||m.username||'').toLowerCase()+'|'+body;
        var ts=new Date(m.created_at||0).getTime()||0;
        var bucket=Math.floor(ts/60000);
        var k2=k+'|'+bucket;
        if(seen[k2]||seen[k+'|'+ts])return false;
        seen[k2]=1;seen[k+'|'+ts]=1;return true;
      });
    }
    function paintChatMsgs(box, rows, who){
      if(!box)return;
      if(who && box.getAttribute('data-who') && box.getAttribute('data-who')!==String(who))return;
      rows=mergeChatRows(rows);
      if(!rows.length){
        box.innerHTML='<div class="empty">Say hi<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadChat({force:true})">Refresh</button></div>';
        try{window.__lastChatCount=0}catch(e){}
        return;
      }
      var meName=currentUser&&currentUser.name;
      box.innerHTML=rows.map(function(m){
        var from=m.from_user||m.username||'';
        var body=m.body||m.text||'';
        var mine=sameChatUser(from, meName);
        return '<div style="display:flex;justify-content:'+(mine?'flex-end':'flex-start')+';margin:0 6px 8px">'
          +'<div class="wa-bubble '+(mine?'wa-me':'wa-them')+'">'+linkifyChat(body)
          +'<div class="wa-time-in">'+ago(new Date(m.created_at||Date.now()).getTime())+'</div></div></div>';
      }).join('');
      box.scrollTop=box.scrollHeight;
      try{window.__lastChatCount=rows.length}catch(e){}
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
      window.__chatWatchdog=setTimeout(function(){
        try{
          if(tok!==window.__chatLoadTok)return;
          if(!box || box.getAttribute('data-who')!==String(who))return;
          if(box.querySelector('.wa-bubble'))return;
          if(box.querySelector('[data-chat-loading]')) box.innerHTML=chatFailHtml();
        }catch(e){}
      }, 7000);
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
      if(box){box.setAttribute('data-who',chatWith);box.innerHTML=chatLoadingHtml();}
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
      await loadChat({force:true});
    }
    window.openChat=openChat;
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
          var r1=await chatPromiseTimeout(sb.from('messages').select('*').ilike('from_user',me).order('created_at',{ascending:false}).limit(50),7000,{data:[],error:{message:'timeout'}});
          var r2=await chatPromiseTimeout(sb.from('messages').select('*').ilike('to_user',me).order('created_at',{ascending:false}).limit(50),7000,{data:[],error:{message:'timeout'}});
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
      return '__dm_'+[String(a||''),String(b||'')].map(function(x){return x.toLowerCase()}).sort().join('__');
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
            var a=row.from_user,b=row.to_user;
            var involves=(sameChatUser(a,me)&&sameChatUser(b,who))||(sameChatUser(a,who)&&sameChatUser(b,me));
            if(!involves)return;
            loadChat({force:false});
          }catch(e){}
        };
        ch.on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},function(payload){
          bump(payload&&payload.new);
        });
        ch.subscribe();
        window.__dmChannel=ch;
      }catch(e){window.__dmChannel=null}
    }
    async function loadChat(opts){
      opts=opts||{};
      var box=document.getElementById('chat-msgs');
      if(!chatWith||!box)return;
      var who=String(chatWith);
      // Soft poll refreshes reuse the open token so they never cancel the first paint.
      var tok;
      if(opts.force){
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
      var showingMsgs=!!box.querySelector('.wa-bubble');
      if(opts.force || !showingMsgs) box.innerHTML=chatLoadingHtml();
      armChatWatchdog(box, who, tok);
      var rows=[];
      var threadKey=dmThreadId(currentUser&&currentUser.name,who);
      var me=currentUser&&currentUser.name;
      function assimilate(list){
        (list||[]).forEach(function(m){
          if(!m)return;
          rows.push({
            from_user:m.from_user||m.username,
            to_user:m.to_user||who,
            body:m.body||m.text||'',
            created_at:m.created_at
          });
        });
      }
      function paintNow(){
        if(!stillMine())return;
        try{paintChatMsgs(box, rows, who); if(box.querySelector('.wa-bubble')) clearChatWatchdog()}catch(e){}
      }
      // 1) Instant local cache so the thread never sits on Loading forever.
      try{
        var loc0=JSON.parse(localStorage.getItem('rs_cmt_'+threadKey)||'[]')||[];
        assimilate(loc0.map(function(m){return {from_user:m.username,to_user:who,body:m.text||m.body||'',created_at:m.created_at}}));
        if(rows.length) paintNow();
      }catch(e){}
      // 2) Prefer same-origin /api/dm (case-insensitive + CF mirror, hard timeout).
      try{
        if(me){
          var apiP=fetchWithTimeout('/api/dm?me='+encodeURIComponent(me)+'&with='+encodeURIComponent(who),{cache:'no-store'},6500)
            .then(function(r){return r.json().catch(function(){return{}})})
            .catch(function(){return{}});
          var apiJ=await chatPromiseTimeout(apiP, 6500, {});
          if(!stillMine())return;
          if(apiJ && Array.isArray(apiJ.messages) && apiJ.messages.length){
            assimilate(apiJ.messages);
            paintNow();
          }
        }
      }catch(e){}
      // 3) Direct Supabase with ilike (survives casing drift between login + stored rows).
      try{
        if(sb && me){
          var pair=await chatPromiseTimeout(Promise.all([
            sb.from('messages').select('*').ilike('from_user',me).ilike('to_user',who).order('created_at',{ascending:true}).limit(120),
            sb.from('messages').select('*').ilike('from_user',who).ilike('to_user',me).order('created_at',{ascending:true}).limit(120)
          ]),5500,[{data:[]},{data:[]}]);
          if(!stillMine())return;
          assimilate(pair&&pair[0]&&pair[0].data);
          assimilate(pair&&pair[1]&&pair[1].data);
          paintNow();
        }
      }catch(e){}
      if(!stillMine())return;
      // 4) CF mirror as last resort (flaky — short timeout).
      if(!box.querySelector('.wa-bubble')){
        try{
          var cr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(threadKey)+'/comments',{cache:'no-store'},3500);
          var cj=await cr.json().catch(function(){return{}});
          var extra=(cj&&(cj.comments||cj.data||cj))||[];
          if(Array.isArray(extra)) assimilate(extra);
        }catch(e){}
      }
      if(!stillMine())return;
      try{
        var loc=JSON.parse(localStorage.getItem('rs_cmt_'+threadKey)||'[]')||[];
        assimilate(loc.map(function(m){return {from_user:m.username,to_user:who,body:m.text||m.body||'',created_at:m.created_at}}));
      }catch(e){}
      if(!stillMine())return;
      try{
        paintChatMsgs(box, rows, who);
        clearChatWatchdog();
      }catch(e){
        console.error(e);
        if(stillMine() && !box.querySelector('.wa-bubble')) box.innerHTML=chatFailHtml();
        clearChatWatchdog();
      }
    }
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
        try{await loadChat({force:false});markMessagesRead(chatWith)}catch(e){}
        return;
      }
      if(open && !chatWith){
        try{await loadConversations()}catch(e){}
      }
      if(!sb)return;
      try{
        var r=await chatPromiseTimeout(
          sb.from('messages').select('from_user,body,created_at').eq('to_user',currentUser.name).order('created_at',{ascending:false}).limit(1),
          5000,
          {data:[]}
        );
        var last=(r.data&&r.data[0])||null;
        if(!last)return;
        var ts=new Date(last.created_at).getTime();
        var prev=Number(window.__lastInboxTs||0)||0;
        if(!prev){window.__lastInboxTs=ts;return;}
        if(ts>prev && last.from_user!==currentUser.name && !(open && chatWith===last.from_user)){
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
    async function sendMessage(){
      if(!isRegistered()||!chatWith){toast('Login required');return}
      var body=(document.getElementById('msg-text').value||'').trim();
      if(!body){toast('Text only');return}
      if(chatBlocked(body)){toast('That message is not allowed');return;}
      var who=String(chatWith);
      var created=new Date().toISOString();
      var ok=false;
      // Optimistic local + paint first so Send never feels stuck behind CF/Supabase.
      try{
        var key='rs_cmt_'+dmThreadId(currentUser.name,who);
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:currentUser.name,text:body,created_at:created});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
        ok=true;
      }catch(e){}
      try{
        var box=document.getElementById('chat-msgs');
        if(box && box.getAttribute('data-who')===who){
          var optimistic=[{from_user:currentUser.name,to_user:who,body:body,created_at:created}];
          try{
            if(box.querySelector('.empty')) paintChatMsgs(box, optimistic, who);
            else{
              box.insertAdjacentHTML('beforeend',
                '<div style="display:flex;justify-content:flex-end;margin:0 6px 8px">'
                +'<div class="wa-bubble wa-me">'+linkifyChat(body)
                +'<div class="wa-time-in">just now</div></div></div>');
              box.scrollTop=box.scrollHeight;
            }
          }catch(e2){}
        }
      }catch(e){}
      document.getElementById('msg-text').value='';
      // Prefer same-origin /api/dm (writes SB + mirrors CF with timeouts).
      try{
        var pr=await fetchWithTimeout('/api/dm',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'send',from:currentUser.name,to:who,body:body})
        },7000);
        var pj=await pr.json().catch(function(){return{}});
        if(pj&&pj.ok) ok=true;
      }catch(e){}
      if(!ok){
        try{
          if(sb){
            var ins=await chatPromiseTimeout(
              sb.from('messages').insert({from_user:currentUser.name,to_user:who,body:body,image_url:null}),
              6000,
              {error:{message:'timeout'}}
            );
            if(ins && !ins.error)ok=true;
          }
        }catch(e){}
      }
      if(!ok){
        try{
          var cr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(dmThreadId(currentUser.name,who))+'/comments',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({username:currentUser.name,text:body})
          },3500);
          var cj=await cr.json().catch(function(){return{}});
          if(cj&&(cj.ok||cj.comment||cj.id))ok=true;
        }catch(e){}
      }
      try{await loadChat({force:false})}catch(e){}
      if(!ok)toast('Error sending');
    }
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
        return id==='panel-wall'||id==='panel-explore';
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
        if(slug==='roulette'||slug==='ruleta'){ try{openRoulette()}catch(e){showPanel('roulette')} return true; }
        if(slug==='print'||slug==='print-dirty'||slug==='exposure'){ try{openPrintDirty()}catch(e){showPanel('print-dirty')} return true; }
        if(slug==='games'||slug==='challenges'){ try{openChallengesHub()}catch(e){showPanel('challenges')} return true; }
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

