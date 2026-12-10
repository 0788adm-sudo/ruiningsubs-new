/* Ruinexpose app chunk 8/9 build 202612100715 */
    async function openExtend(id){
      id=String(id||'');
      if(!id)return;
      // Keep the user on the feed — block ghost card taps from opening detail.
      // Chrome also retargets the synthetic click onto the new modal backdrop — suppress that dismiss.
      window.__blockFeedTap=Date.now()+800;
      window.__suppressDetailOpen=Date.now()+800;
      window.__suppressModalClose=Date.now()+900;
      // Safari/Chrome fire pointerup + click + onclick — debounce so one tap = one extend.
      var now=Date.now();
      if(window.__openExtTap && window.__openExtTap.id===id && (now-window.__openExtTap.t)<700) return;
      window.__openExtTap={id:id,t:now};
      if(window.__extLock===id){toast('Extend already in progress');return}
      var user=extendUserId();
      if(!user){toast('Login to extend');try{showPanel('profile')}catch(e){}return}
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      // Safety / moderation: reported or held content must not gain exposure time.
      try{
        if(post && typeof postHasExtendSafetyHold==='function' && postHasExtendSafetyHold(post)){
          toast('This publication can’t be extended');
          return;
        }
      }catch(e){}
      // Legacy timed game pubs (pre feature) stay on Hot — never silently Extend them.
      try{
        var isGameOpen=false;
        try{isGameOpen=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(post)}catch(eG){isGameOpen=false}
        if(!isGameOpen){try{isGameOpen=typeof isRouletteWallPost==='function'&&isRouletteWallPost(post)}catch(eR){isGameOpen=false}}
        if(isGameOpen && !(typeof isGameExtendFeedEligible==='function'&&isGameExtendFeedEligible(post))){
          try{Promise.resolve(hotBumpWall(id)).catch(function(){try{hotBumpWall(id)}catch(e2){}})}catch(e){}
          return;
        }
      }catch(e){}
      // No active timer → Hot (never Extend). Pinned timed posts stay on Extend.
      // Do NOT await — Hot must not delay the first-tap response path for timed posts.
      try{
        if(post && typeof postShowsExtendAction==='function'){
          if(!postShowsExtendAction(post)){
            try{Promise.resolve(hotBumpWall(id)).catch(function(){try{hotBumpWall(id)}catch(e2){}})}catch(e){}
            return;
          }
        }else if(post && typeof postHasActiveTimer==='function' && !postHasActiveTimer(post)){
          try{Promise.resolve(hotBumpWall(id)).catch(function(){try{hotBumpWall(id)}catch(e2){}})}catch(e){}
          return;
        }
      }catch(e){}
      // Instant local cooldown check — never wait on network before reacting.
      var localRem=getLocalExtendCooldown(id);
      if(localRem>0){
        toast(fmtExtendCooldown(localRem)+' · '+fmtExtendCountdown(localRem));
        paintPostExtend(id, (post&&post.expires)||0, (post&&post.extensions)||0, localRem);
        refreshExtendCooldownButtons();
        return;
      }
      currentExtendPostId=id;
      // No confirmation modal — extend runs immediately on tap.
      // Debounce (__openExtTap) + __extLock already prevent double-fire.
      try{confirmExtend()}catch(e){console.warn(e)}
    }
    function looksNumericPostId(id){
      return /^\d+$/.test(String(id||'').trim());
    }
    async function writeExtendCooldownNotif(user, postId, minutes){
      try{
        await fetchWithTimeout(CF_API+'/notifs',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            to_username:'__EXTEND_COOLDOWN__',
            from_username:user,
            type:'extend_cd',
            post_id:String(postId),
            message:JSON.stringify({user:user,post_id:String(postId),action_type:'extend',at:Date.now(),minutes:Number(minutes)||EXTEND_ADD_MINUTES})
          }),
          cache:'no-store'
        }, 4000);
      }catch(e){}
    }
    async function extendViaSupabase(postId, user, minutes){
      minutes=Number(minutes)||EXTEND_ADD_MINUTES;
      if(!sb) throw new Error('supabase_unavailable');
      var q=await sb.from('posts').select('id,expires_at,extensions_count,extenders').eq('id', looksNumericPostId(postId)?Number(postId):postId).maybeSingle();
      var row=q&&q.data;
      if(!row) throw new Error('not found');
      var baseMs=row.expires_at?new Date(row.expires_at).getTime():0;
      if(!baseMs || isNaN(baseMs) || baseMs<Date.now()) baseMs=Date.now();
      var nextMs=baseMs+minutes*60000;
      var extensions=(Number(row.extensions_count)||0)+1;
      var extenders=[];
      try{
        if(Array.isArray(row.extenders)) extenders=row.extenders.slice();
        else if(typeof row.extenders==='string') extenders=JSON.parse(row.extenders)||[];
      }catch(e){extenders=[]}
      if(user && extenders.indexOf(user)<0) extenders.push(user);
      var up=await sb.from('posts').update({
        expires_at:new Date(nextMs).toISOString(),
        extensions_count:extensions,
        extenders:extenders
      }).eq('id', row.id).select('id,expires_at,extensions_count,extenders').maybeSingle();
      if(up&&up.error) throw new Error(up.error.message||'sb_extend_failed');
      var saved=(up&&up.data)||{expires_at:new Date(nextMs).toISOString(),extensions_count:extensions,extenders:extenders};
      return {
        ok:true,
        source:'supabase',
        expires_at:saved.expires_at?new Date(saved.expires_at).getTime():nextMs,
        extensions:Number(saved.extensions_count)||extensions,
        extenders:Array.isArray(saved.extenders)?saved.extenders:extenders,
        remaining_ms:EXTEND_COOLDOWN_MS,
        last_at:Date.now()
      };
    }
    function confirmExtend(){
      var id=String(currentExtendPostId||'');
      window.__blockFeedTap=Date.now()+800;
      window.__suppressDetailOpen=Date.now()+800;
      // Preserve feed scroll across soft re-renders after extend.
      var keepScrollY=0;
      try{keepScrollY=window.pageYOffset||document.documentElement.scrollTop||document.body.scrollTop||0}catch(e){keepScrollY=0}
      try{if(keepScrollY>0) window.__feedY=keepScrollY}catch(e){}
      try{if(keepScrollY>0) window.__wallY=keepScrollY}catch(e){}
      // Hide modal FIRST so Safari paints before any work (no Extending… hang).
      try{
        var m0=document.getElementById('extend-modal');
        if(m0){m0.classList.remove('show');m0.style.display='none'}
      }catch(e){}
      closeModals();
      if(!id) return false;
      var user=extendUserId();
      if(!user){toast('Login to extend');return false}
      if(window.__extLock===id){toast('Extend already in progress');return false}
      var localRem=getLocalExtendCooldown(id);
      if(localRem>0){
        toast(fmtExtendCooldown(localRem)+' · '+fmtExtendCountdown(localRem));
        paintPostExtend(id, 0, 0, localRem);
        refreshExtendCooldownButtons();
        return true;
      }
      window.__extLock=id;
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      try{
        if(post && typeof postHasExtendSafetyHold==='function' && postHasExtendSafetyHold(post)){
          window.__extLock=null;
          toast('This publication can’t be extended');
          restoreExtendButtons(id, post);
          return false;
        }
      }catch(e){}
      try{
        var isGameConf=false;
        try{isGameConf=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(post)}catch(eG){isGameConf=false}
        if(!isGameConf){try{isGameConf=typeof isRouletteWallPost==='function'&&isRouletteWallPost(post)}catch(eR){isGameConf=false}}
        if(isGameConf && !(typeof isGameExtendFeedEligible==='function'&&isGameExtendFeedEligible(post))){
          window.__extLock=null;
          toast('No timer on this post — use HOT');
          restoreExtendButtons(id, post);
          try{Promise.resolve(hotBumpWall(id)).catch(function(){})}catch(e){}
          return false;
        }
      }catch(e){}
      try{
        var canExt=true;
        if(typeof postShowsExtendAction==='function') canExt=!!postShowsExtendAction(post);
        else if(typeof postHasActiveTimer==='function') canExt=!!postHasActiveTimer(post);
        if(post && !canExt){
          window.__extLock=null;
          toast('No timer on this post — use HOT');
          restoreExtendButtons(id, post);
          try{Promise.resolve(hotBumpWall(id)).catch(function(){})}catch(e){}
          return false;
        }
      }catch(e){}
      var mins=postExtendMinutes(post);
      var amtLab=fmtMin(mins);
      // Snapshot for rollback if every persist path fails (never fake a successful extend).
      var snapExpires=Number((post&&post.expires)||0)||readCardExpires(id)||0;
      var snapExtensions=(post&&Number(post.extensions))||0;
      var snapExtenders=(post&&Array.isArray(post.extenders))?post.extenders.slice():[];
      // IMMEDIATE optimistic apply — light DOM only; heavy re-renders deferred.
      var base=Number((post&&post.expires)||0)||readCardExpires(id);
      if(!base || base<Date.now()) base=Date.now();
      var expires=base+mins*60000;
      var extensions=((post&&Number(post.extensions))||0)+1;
      var coolAt=Date.now();
      if(post){
        post.expires=expires;
        post.extensions=extensions;
        // Always sync to publisher amount used for this click (not a stale 360 column).
        if(mins>0) post.extendAmount=mins;
        if(user && (!post.extenders||post.extenders.indexOf(user)<0)){
          post.extenders=(post.extenders||[]).concat([user]);
        }
      }
      syncPostExpiresEverywhere(id, expires, extensions);
      setLocalExtendCooldown(id, coolAt, EXTEND_COOLDOWN_MS);
      try{
        var map=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};
        map[id]={expires:expires,extensions:extensions};
        localStorage.setItem('rs_ext_map',JSON.stringify(map));
      }catch(e){}
      paintPostExtend(id, expires, extensions, EXTEND_COOLDOWN_MS);
      // Toast only after server confirmation (see persistExtend).
      // Unlock right away — never block UI on network/re-render.
      setTimeout(function(){ if(window.__extLock===id) window.__extLock=null; }, 120);

      // Heavy feed rebuilds + XP + persist — after first paint.
      setTimeout(function(){
        try{if(post) rememberFeedPost(post)}catch(e){}
        try{awardXp(5,'extend')}catch(e){}
        try{grantXp && grantXp('extend', String(id), false)}catch(e){}
        try{refreshExtendCooldownButtons()}catch(e){}
        try{if(typeof renderPosts==='function')renderPosts()}catch(e){}
        try{if(typeof renderNormalFeed==='function')renderNormalFeed({keepVisible:true})}catch(e){}
        try{if(typeof syncExtendedPanel==='function')syncExtendedPanel(window.__feedRest)}catch(e){}
        // Restore scroll if a remount moved the viewport (soft paint usually keeps it).
        try{
          if(keepScrollY>0){
            window.scrollTo(0, keepScrollY);
            if(typeof restoreFeedScroll==='function') restoreFeedScroll(keepScrollY);
          }
        }catch(e){}
      }, 0);

      // Persist in background — UI already updated.
      (async function persistExtend(){
        try{
          var r={ok:false,status:0};
          var extJ={};
          function extendOk(){
            return !!(r.ok && !(extJ&&extJ.error && !extJ.ok && extJ.expires_at==null && extJ.extensions==null));
          }
          var hardDeadline=Date.now()+14000;
          function timeLeft(cap){
            return Math.max(900, Math.min(cap||7000, hardDeadline-Date.now()));
          }
          // Safari-fast path: hit CF directly first for UUID posts.
          if(!looksNumericPostId(id) && Date.now()<hardDeadline){
            try{
              var cfr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(id)+'/extend',{
                method:'POST',
                headers:{'Content-Type':'application/json',Origin:siteOrigin(),Referer:siteOrigin()+'/'},
                body:JSON.stringify({minutes:mins,user:user}),
                cache:'no-store'
              }, timeLeft(6000));
              var cfj=await cfr.json().catch(function(){return{}});
              if(cfr.ok && cfj && (cfj.ok!==false) && (cfj.expires_at!=null || cfj.extensions!=null || cfj.ok)){
                r={ok:true,status:200};
                extJ=Object.assign({ok:true,source:'cloudflare'}, cfj);
                try{writeExtendCooldownNotif(user,id,mins)}catch(e){}
              }else if(cfr.status===429){
                r={ok:false,status:429}; extJ=Object.assign({error:'cooldown'}, cfj||{});
              }
            }catch(e2){console.warn('direct cf extend',e2)}
          }
          if(!extendOk() && r.status!==429 && !(extJ&&extJ.error==='cooldown') && Date.now()<hardDeadline){
            try{
              r=await fetchWithTimeout('/api/extend',{
                method:'POST',
                headers:{'Content-Type':'application/json'},
                body:JSON.stringify({post_id:id,user:user,minutes:mins,extend_amount:mins}),
                cache:'no-store'
              }, timeLeft(7000));
              extJ=await r.json().catch(function(){return{}});
            }catch(eApi){console.warn('api extend',eApi)}
          }
          if(!extendOk() && r.status!==429 && !(extJ&&extJ.error==='cooldown') && Date.now()<hardDeadline){
            try{
              var sbj=await extendViaSupabase(id, user, mins);
              if(sbj&&sbj.ok){
                r={ok:true,status:200};
                extJ=sbj;
                try{writeExtendCooldownNotif(user,id,mins)}catch(e){}
              }
            }catch(e3){console.warn('supabase extend',e3)}
          }
          if(r.status===429 || (extJ&&extJ.error==='cooldown')){
            var rem=Number(extJ.remaining_ms)||getLocalExtendCooldown(id)||EXTEND_COOLDOWN_MS;
            setLocalExtendCooldown(id, Date.now()-(EXTEND_COOLDOWN_MS-rem), rem);
            paintPostExtend(id, (post&&post.expires)||0, (post&&post.extensions)||0, rem);
            refreshExtendCooldownButtons();
            return;
          }
          if(extendOk()){
            if(extJ.expires_at){
              var serverExp=Number(extJ.expires_at)||expires;
              if(post) post.expires=serverExp;
              syncPostExpiresEverywhere(id, serverExp, extJ.extensions!=null?Number(extJ.extensions):extensions);
              paintPostExtend(id, serverExp, extJ.extensions!=null?Number(extJ.extensions):extensions, getLocalExtendCooldown(id)||EXTEND_COOLDOWN_MS);
            }
            toast('Extended +'+amtLab);
            try{
              var confExp=Number(extJ.expires_at)||expires;
              if(typeof reportDailyActivity==='function') reportDailyActivity('extend', String(id), {confirmed_expires_at:confExp});
            }catch(eExtDA){}
            return;
          }
          // Hard fail — revert optimistic extend; never leave a fake success.
          console.warn('extend persist failed', extJ);
          try{
            if(post){
              post.expires=snapExpires;
              post.extensions=snapExtensions;
              post.extenders=snapExtenders.slice();
            }
            syncPostExpiresEverywhere(id, snapExpires, snapExtensions);
            try{
              var map2=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};
              if(snapExpires) map2[id]={expires:snapExpires,extensions:snapExtensions};
              else delete map2[id];
              localStorage.setItem('rs_ext_map',JSON.stringify(map2));
            }catch(eMap){}
            try{
              var coolMap=readExtendCooldownMap();
              var coolUser=extendUserId();
              if(coolUser) delete coolMap[extendCooldownKey(coolUser,id)];
              writeExtendCooldownMap(coolMap);
            }catch(eCd){}
            paintPostExtend(id, snapExpires, snapExtensions, 0);
            restoreExtendButtons(id, post);
          }catch(eRev){}
          noteSupabaseOutage(extJ&&(extJ.error||extJ.message)||'extend_failed');
          toast('Extend not saved — backend unavailable');
        }catch(e){
          console.warn('extend persist', e);
          noteSupabaseOutage(e);
          toast('Extend not saved — try again');
        }finally{
          if(window.__extLock===id) window.__extLock=null;
        }
      })();
      return true;
    }
    var REACTIONS=['❤️','😍','😂','🔥','🤏','👏','😭'];
    function reactBarHtml(post){
      var c=reactionSummary(post);var keys=Object.keys(c);
      if(!keys.length)return '';
      return '<div class="react-bar">'+keys.map(function(e){return '<span>'+e+' '+c[e]+'</span>'}).join('')+'</div>';
    }
    function getMyReaction(post){
      if(!post||!currentUser)return null;
      var r=post.reactions||{};
      if(r[currentUser.name])return r[currentUser.name];
      if((post.likedBy||[]).indexOf(currentUser.name)>=0)return '❤️';
      return null;
    }
    function reactionSummary(post){
      var r=post.reactions||{};
      var counts={};
      Object.keys(r).forEach(function(u){var e=r[u];counts[e]=(counts[e]||0)+1});
      (post.likedBy||[]).forEach(function(u){if(!r[u]){counts['❤️']=(counts['❤️']||0)+1}});
      return counts;
    }
    function quickLike(id, ev){
      if(ev){try{ev.preventDefault();ev.stopPropagation()}catch(e){}}
      id=String(id||'');
      if(!id)return;
      var now=Date.now();
      window.__likeLock=window.__likeLock||{};
      if(window.__likeLock[id] && now-window.__likeLock[id]<700) return;
      window.__likeLock[id]=now;
      if(!currentUser||!currentUser.name){
        try{initUser()}catch(e){}
      }
      if(!currentUser||!currentUser.name){toast('Login to react');return}
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      var mine=getMyReaction(post);
      if(!mine){
        setReaction(id,'❤️');
        try{paintPostEngagement(id)}catch(e){}
        return;
      }
      setReaction(id,null);
      try{paintPostEngagement(id)}catch(e){}
    }
    window.quickLike=quickLike;
    function openReact(id, ev){
      if(ev){try{ev.preventDefault();ev.stopPropagation()}catch(e){}}
      var existing=document.getElementById('react-picker');
      if(existing)existing.remove();
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!post) post=(posts||[]).find(function(p){return String(p.id)===String(id)});
      if(!post){
        post={id:id,user:'Anon',title:'',desc:'',tags:[],created:Date.now(),expires:0,views:0,likes:0,extensions:0,extendAmount:0,extenders:[],likedBy:[],image:'',images:[],featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{}};
        posts.push(post);
      }
      var picker=document.createElement('div');
      picker.id='react-picker';
      picker.className='react-picker';
      picker.innerHTML='<div class="rp-head"><span>React</span><button type="button" class="rp-x" data-e="close">✕</button></div>'+REACTIONS.map(function(e){
        return '<button type="button" data-e="'+e+'">'+e+'</button>';
      }).join('');
      document.body.appendChild(picker);
      function close(){try{picker.remove()}catch(e){}document.removeEventListener('click',closeLater)}
      function closeLater(){close()}
      setTimeout(function(){document.addEventListener('click',closeLater)},400);
      picker.onclick=function(e){e.stopPropagation()};
      Array.prototype.forEach.call(picker.querySelectorAll('button'),function(btn){
        btn.onclick=function(e){
          e.stopPropagation();
          var emoji=btn.getAttribute('data-e');
          close();
          if(emoji==='close') return;
          setReaction(id, emoji||null);
        };
      });
    }
    function paintPostEngagement(id){
      id=String(id||'');
      if(!id)return;
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!post) return;
      var likes=Number(post.likes||0)||countUniqueLikers(post.likedBy, post.reactions);
      var mine=getMyReaction(post);
      var bar=reactBarHtml(post);
      try{paintLikesDom(id, likes)}catch(e){}
      document.querySelectorAll('[data-pid="'+id+'"],[data-normal-post-id="'+id+'"],[data-gid="'+id+'"]').forEach(function(card){
        try{
          var likeBtns=card.querySelectorAll('.btn-like, .dx-ico.heart, [data-nf-act="picker"]');
          Array.prototype.forEach.call(likeBtns,function(b){
            b.classList.toggle('liked',!!mine);
            b.classList.toggle('on',!!mine);
            try{b.setAttribute('aria-pressed', mine?'true':'false')}catch(eA){}
            if(b.getAttribute('data-nf-act')==='picker'){
              b.innerHTML='<span class="nf-action-icon">'+(mine||'❤️')+'</span>'+(mine?' Reacted':' React')+' · <span data-likes-id="'+id.replace(/"/g,'')+'">'+likes+'</span>';
            }else if(b.classList.contains('btn-like')){
              if(b.closest && b.closest('.nf-compact-acts')){
                b.innerHTML='❤️ <span data-likes-id="'+id.replace(/"/g,'')+'">'+likes+'</span>';
              }else if(b.closest && b.closest('.vid-acts')){
                b.innerHTML=(mine?'♥':'♡')+' Like <span data-likes-id="'+id.replace(/"/g,'')+'">'+likes+'</span>';
              }else{
                b.innerHTML=(mine||'❤️')+' Like';
              }
            }
          });
          var hearts=card.querySelectorAll('[title="Likes"], .post-stats span');
          Array.prototype.forEach.call(hearts,function(s){
            if(s.hasAttribute('data-likes-id')){ s.textContent=String(likes); return; }
            if(/❤️|♥|❤/.test(s.textContent||'') && !s.querySelector('[data-likes-id]')) s.innerHTML='❤️ '+likes;
          });
          var gtAct=card.querySelector('.gt-act .ico');
          if(gtAct && /♥|❤/.test(gtAct.textContent||'')){
            var btn=gtAct.parentElement;
            if(btn){
              var keep=btn.querySelector('.ico');
              btn.innerHTML='';
              if(keep) btn.appendChild(keep);
              else btn.innerHTML='<span class="ico">♥</span>';
              var span=document.createElement('span');
              span.setAttribute('data-likes-id', id);
              span.textContent=String(likes);
              btn.appendChild(span);
            }
          }
          var rb=card.querySelector('.react-bar');
          if(bar){
            if(rb) rb.outerHTML=bar;
            else {
              var stats=card.querySelector('.post-stats');
              if(stats) stats.insertAdjacentHTML('afterend',bar);
            }
          }else if(rb) rb.remove();
        }catch(e){}
      });
      try{
        var detailRoot=document.getElementById('detail-content');
        if(detailRoot){
          detailRoot.querySelectorAll('[data-likes-id="'+id.replace(/"/g,'')+'"]').forEach(function(el){el.textContent=String(likes)});
          var likeRow=detailRoot.querySelector('.dx-row');
          if(likeRow && /Like|Liked|❤️|♥/.test(likeRow.textContent||'')){
            likeRow.classList.toggle('on',!!mine);
            likeRow.textContent=(mine||'❤️')+' '+(mine?'Liked':'Like');
          }
        }
      }catch(e){}
    }
    function setReaction(id, emoji){
      id=String(id||'');
      if(!id)return;
      var now=Date.now();
      window.__setReactLock=window.__setReactLock||{};
      var key=id+'|'+(emoji||'off');
      if(window.__setReactLock[key] && now-window.__setReactLock[key]<500) return;
      if(!emoji && window.__setReactLock[id+'|set'] && now-window.__setReactLock[id+'|set']<1200) return;
      window.__setReactLock[key]=now;
      if(emoji) window.__setReactLock[id+'|set']=now;
      if(!currentUser||!currentUser.name){toast('Login to react');return}
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!post){
        post={id:id,user:'Anon',title:'',desc:'',tags:[],created:Date.now(),expires:0,views:0,likes:0,extensions:0,extendAmount:0,extenders:[],likedBy:[],image:'',images:[],featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{}};
        try{rememberFeedPost(post)}catch(e){posts.push(post)}
      }
      var snapshot={
        likes:Number(post.likes)||0,
        likedBy:(post.likedBy||[]).slice(),
        reactions:Object.assign({},post.reactions||{})
      };
      var reactions=Object.assign({},post.reactions||{});
      var likedBy=(post.likedBy||[]).slice();
      var name=currentUser.name;
      var prev=getMyReaction(post);
      var prevCount=Number(post.likes)||0;
      if(!emoji){
        delete reactions[name];
        likedBy=likedBy.filter(function(u){return u!==name});
      } else {
        reactions[name]=emoji;
        if(likedBy.indexOf(name)<0)likedBy.push(name);
        if(!prev){
          try{grantXp('like', String(id), true)}catch(e){try{awardXp(5,'react')}catch(e2){}}
          try{noteEngagementAuthor(post.user);noteEngagementTags(post.tags)}catch(e){}
          // Daily XP like + notification ONLY after persistLikes confirms the write.
        }
      }
      var unique=countUniqueLikers(likedBy, reactions);
      var nextCount=prevCount;
      if(emoji && !prev) nextCount=prevCount+1;
      else if(!emoji && prev) nextCount=Math.max(0, prevCount-1);
      nextCount=Math.max(nextCount, unique);
      post.reactions=reactions;post.likedBy=likedBy;post.likes=nextCount;
      try{
        if(emoji&&!prev){
          maybeViralReward(post);
          if((Number(post.likes)||0)>=100 && String(post.user)===String(name)) unlockBadge('likes_100');
        }
      }catch(e){}
      // Optimistic UI only until server confirms — never toast success early.
      try{setLikesEverywhere(id, nextCount, likedBy, reactions)}catch(e){}
      try{rememberFeedPost(post)}catch(e){}
      try{paintPostEngagement(id)}catch(e){}
      Promise.resolve(persistLikes(id,{
        username:name,
        emoji:emoji||null,
        prevEmoji:prev||null,
        likes:nextCount,
        likedBy:likedBy,
        reactions:reactions
      })).then(function(res){
        if(res&&res.skipped) return;
        if(res&&res.ok){
          try{paintPostEngagement(id)}catch(e){}
          toast(emoji?('Liked'):'Like removed');
          // Daily XP + owner notify only after the like is confirmed in the database.
          try{
            if(emoji && !prev){
              try{if(typeof reportDailyActivity==='function') reportDailyActivity('like', String(id))}catch(eDA){}
              var owner=String((post&&(post.user||post.username))||'').trim();
              var isSelf=false;
              try{isSelf=typeof accountNamesMatch==='function'?accountNamesMatch(owner,name):(String(owner)===String(name))}catch(eSelf){isSelf=String(owner)===String(name)}
              if(owner && !isSelf){
                pushLikeNotif(owner, name, id);
              }
            }
          }catch(eNotif){try{console.warn('like notif',eNotif)}catch(e2){}}
          return;
        }
        // Revert optimistic UI — like was NOT saved.
        try{applyLikesSnapshot(id, snapshot)}catch(e){}
        try{paintPostEngagement(id)}catch(e){}
        if(res&&(res.unavailable||res.reason==='sb_outage'||res.reason==='no_sb'||isSupabaseUnavailableError(res.error))){
          noteSupabaseOutage(res.error||res.reason||'sb_outage');
          toast('Backend unavailable — like not saved');
        }else{
          toast('Like not saved — try again');
        }
      }).catch(function(e){
        console.warn(e);
        try{applyLikesSnapshot(id, snapshot)}catch(e2){}
        try{paintPostEngagement(id)}catch(e2){}
        noteSupabaseOutage(e);
        toast('Like not saved — try again');
      });
    }
    function reactFromFeed(id, emoji){
      Promise.resolve(ensureFeedPost(id)).then(function(post){
        if(!post){toast('Post not found');return;}
        if(!currentUser||!currentUser.name){toast('Login to react');return;}
        var now=Date.now();
        window.__reactLock=window.__reactLock||{};
        var key=String(id)+'|'+String(emoji||'');
        if(window.__reactLock[key] && now-window.__reactLock[key]<700) return;
        window.__reactLock[key]=now;
        var mine=getMyReaction(post);
        var last=window.__lastReactAt||{};
        var stamp=last[String(post.id)]||0;
        var now2=Date.now();
        if(mine===emoji && now2-stamp<1500){
          setReaction(post.id, emoji);
        } else {
          setReaction(post.id, mine===emoji ? null : emoji);
        }
        window.__lastReactAt=last; last[String(post.id)]=now2;
      });
    }
    window.openDetail=openDetail;
    window.pickDetailPhoto=pickDetailPhoto;
    window.reactFromFeed=reactFromFeed;
    window.toggleSave=toggleSave;
    window.openReact=openReact;
    window.openExtend=openExtend;
    window.confirmExtend=confirmExtend;
    window.bumpViews=bumpViews;
    async function toggleLike(id){
      var post=posts.find(function(p){return String(p.id)===String(id)});
      if(!post)return;
      var mine=getMyReaction(post);
      if(mine)setReaction(id,null);
      else setReaction(id,'❤️');
    }

    function commentKey(postId, i){return String(postId)+':'+i}
    function commentMeta(postId){
      try{return JSON.parse(localStorage.getItem('rs_cmeta_'+postId)||'{}')||{}}catch(e){return {}}
    }
    function saveCommentMeta(postId, meta){
      try{localStorage.setItem('rs_cmeta_'+postId, JSON.stringify(meta||{}))}catch(e){}
    }
    function commentCardHtml(post, c, i){
      var pid=String(post.id);
      var meta=commentMeta(pid);
      var row=meta[i]||{};
      if(row.hidden) return '';
      var likes=Number(row.likes||0);
      var mine=row.liked?' on':'';
      var react=row.react||'';
      var admin=typeof isSiteAdmin==='function' && isSiteAdmin();
      var name=esc(c.username||'anon');
      var del=admin?'<button type="button" class="cmt-del" onclick="adminDeleteComment(\''+pid+'\','+i+')">Delete</button>':'';
      var line=String(c.text||c.body||c.message||c.comment||'').trim();
      if(!line) return '';
      var isAuto=!!(c._seed||c._auto||(c.username&&/^(rx_|board_|feed_|auto_|pulse_bot)/.test(String(c.username))));
      var autoBadge=isAuto?'<span class="cmt-auto-badge" title="Automated interaction suggestion">auto</span>':'';
      var cardCls=isAuto?'cmt-card cmt-card-auto':'cmt-card';
      return '<div class="'+cardCls+'" data-ci="'+i+'"'+(isAuto?' data-auto="1"':'')+'><div style="font-size:13px;font-weight:800;color:#ff6a00;cursor:pointer;display:flex;align-items:center;gap:6px;flex-wrap:wrap" onclick="openUser(\''+String(c.username||'').replace(/'/g,'')+'\')">@'+name+autoBadge+'</div><div class="cmt-text">'+esc(line)+'</div><div class="cmt-acts"><button type="button" class="'+mine+'" onclick="likeComment(\''+pid+'\','+i+')">👍 '+(likes?likes+' ':'')+'Like</button><button type="button" onclick="replyComment(\''+pid+'\',\''+name+'\')">↩ Reply</button><button type="button" onclick="reactComment(\''+pid+'\','+i+')">'+(react||'😊')+' React</button>'+del+'<button type="button" class="cmt-report" onclick="reportComment(\''+pid+'\','+i+',\''+name+'\')">⚑ Report</button></div></div>';
    }
    function likeComment(postId, i){
      var meta=commentMeta(postId);
      var row=meta[i]||{likes:0,liked:false};
      row.liked=!row.liked;
      row.likes=Math.max(0, Number(row.likes||0)+(row.liked?1:-1));
      meta[i]=row; saveCommentMeta(postId, meta);
      try{openDetail(postId)}catch(e){}
    }
    function replyComment(postId, name){
      var inp=document.getElementById('cmt-in');
      if(inp){inp.value='@'+name+' ';inp.focus()}
    }
    function reactComment(postId, i){
      var picks=['❤️','🔥','😂','😈','👏'];
      var meta=commentMeta(postId);
      var row=meta[i]||{};
      var cur=picks.indexOf(row.react||'');
      row.react=picks[(cur+1)%picks.length];
      meta[i]=row; saveCommentMeta(postId, meta);
      try{openDetail(postId)}catch(e){}
    }
    function reportComment(postId, i, name){
      try{
        var list=JSON.parse(localStorage.getItem('rs_cmt_reports')||'[]')||[];
        list.unshift({postId:postId,i:i,name:name,at:Date.now()});
        localStorage.setItem('rs_cmt_reports', JSON.stringify(list.slice(0,80)));
      }catch(e){}
      toast('Reported. Admin can delete it.');
    }
    function adminDeleteComment(postId, i){
      if(!(typeof isSiteAdmin==='function' && isSiteAdmin())){toast('Admin only');return}
      var meta=commentMeta(postId);
      meta[i]=Object.assign(meta[i]||{}, {hidden:true});
      saveCommentMeta(postId, meta);
      toast('Comment removed');
      try{openDetail(postId)}catch(e){}
    }
    window.likeComment=likeComment;
    window.replyComment=replyComment;
    window.reactComment=reactComment;
    window.reportComment=reportComment;
    window.adminDeleteComment=adminDeleteComment;
    window.commentCardHtml=commentCardHtml;
    function setProfileMediaFilter(mode, btn){
      window.__profileMediaFilter=mode||'all';
      document.querySelectorAll('#prof-media-tabs button').forEach(function(b){b.classList.toggle('on', b===btn)});
      try{if(typeof renderUserPosts==='function') renderUserPosts()}catch(e){}
      try{if(typeof setProfileFeedView==='function') setProfileFeedView('all')}catch(e){}
    }
    window.setProfileMediaFilter=setProfileMediaFilter;
    function profileMediaOk(p){
      var mode=window.__profileMediaFilter||'all';
      if(mode==='all'||!p) return true;
      var vid=typeof isVideoPost==='function' && isVideoPost(p);
      return mode==='videos' ? vid : !vid;
    }
    window.profileMediaOk=profileMediaOk;
    function extendAllProfile(){
      var list=(window.__profileGalleryItems||posts||[]).filter(function(p){
        if(!p||isDeletedId(p.id)) return false;
        var exp=Number(p.expires||0);
        return exp>Date.now();
      });
      if(!list.length){toast('No timed posts to extend');return}
      if(!confirm('Extend '+list.length+' posts?')) return;
      list.forEach(function(p){
        try{currentExtendPostId=String(p.id);confirmExtend()}catch(e){}
      });
      toast('Extend sent on '+list.length);
    }
    window.extendAllProfile=extendAllProfile;

    async function addComment(postId){
      var input=document.getElementById('cmt-in'),text=(input&&input.value||'').trim();if(!text)return;
      window.__commentLock=window.__commentLock||{};
      var lockKey=String(postId)+'|'+text.slice(0,80);
      var now=Date.now();
      if(window.__commentLock[lockKey] && now-window.__commentLock[lockKey]<1800) return;
      window.__commentLock[lockKey]=now;
      var who=(currentUser&&currentUser.name)||localStorage.getItem('rs_guest_name');
      if(!who){who='Guest_'+Math.floor(1000+Math.random()*9000);try{localStorage.setItem('rs_guest_name',who)}catch(e){}}
      var saved=false;
      var lastErr=null;
      try{
        var cr=await fetch(CF_API+'/posts/'+encodeURIComponent(postId)+'/comments',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:who,text:text})
        });
        var cj=await cr.json().catch(function(){return{}});
        if(cj&&cj.ok)saved=true;
        else lastErr=cj&&(cj.error||cj.message)||('comment_http_'+cr.status);
      }catch(e){lastErr=e;console.warn(e)}
      if(!saved && sb && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
        try{
          var ins=await sb.from('comments').insert({post_id:postId,username:who,text:text});
          if(ins&&ins.error){ lastErr=ins.error; noteSupabaseOutage(ins.error); }
          else if(!ins.error) saved=true;
        }catch(e){lastErr=e;noteSupabaseOutage(e);console.warn(e)}
      }
      if(!saved){
        noteSupabaseOutage(lastErr||'comment_failed');
        toast('Comment not posted — backend unavailable');
        return;
      }
      try{
        var key='rs_cmt_'+String(postId);
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:who,text:text,created_at:new Date().toISOString()});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
      }catch(e){}
      try{if(isRegistered()){grantXp('comment', String(postId), true);bumpCommentsGiven()}}catch(e){try{awardXp(10,'comment')}catch(e2){}}
      try{if(isRegistered()) reportDailyActivity('comment', String(postId))}catch(eDAC){}
      var post=(posts||[]).find(function(p){return String(p.id)===String(postId)});
      try{if(!post&&typeof findPostAnywhere==='function')post=findPostAnywhere(postId)}catch(e){}
      try{if(post){noteEngagementAuthor(post.user);noteEngagementTags(post.tags);maybeViralReward(post)}}catch(e){}
      if(post&&sb)try{await pushNotif(post.user,who,'comment',postId,'💬 @'+who+' commented on your post')}catch(e){}
      if(input)input.value='';
      toast('Comment posted');
      try{
        var cmtNext=1;
        if(post){
          cmtNext=(Number(post.commentCount||post.comments||post.comments_count)||0)+1;
          post.commentCount=cmtNext;
          post.comments=cmtNext;
        }
        (normalFeedPosts||[]).forEach(function(x){
          if(String(x.id)===String(postId)){
            var n=(Number(x.commentCount||x.comments||x.comments_count)||0)+1;
            x.commentCount=n; x.comments=n; cmtNext=n;
          }
        });
        (posts||[]).forEach(function(x){
          if(String(x.id)===String(postId)){
            var n2=(Number(x.commentCount||x.comments||x.comments_count)||0)+1;
            x.commentCount=n2; x.comments=n2; cmtNext=Math.max(cmtNext,n2);
          }
        });
        var cid=String(postId).replace(/"/g,'');
        document.querySelectorAll('[data-comments-id="'+cid+'"]').forEach(function(el){el.textContent=String(cmtNext)});
      }catch(eCmtPaint){}
      try{await onCommentSavedForLossTasks(postId, who)}catch(eLossCmt){}
      try{openDetail(postId,true)}catch(e){}
    }
    function notifRecipientTargets(toUser){
      var out=[];
      function push(n){
        n=String(n||'').replace(/^@/,'').trim();
        if(!n) return;
        if(out.every(function(x){return String(x).toLowerCase()!==n.toLowerCase()})) out.push(n);
      }
      push(toUser);
      try{
        if(typeof aliasesForUsername==='function'){
          (aliasesForUsername(toUser)||[]).forEach(push);
        }
      }catch(e){}
      // Common case variants (MasterSan / mastersan) so inbox queries still match.
      try{
        var low=String(toUser||'').toLowerCase();
        if(low) push(low);
        if(low) push(low.charAt(0).toUpperCase()+low.slice(1));
      }catch(e){}
      return out;
    }
    async function pushNotif(toUser,fromUser,type,postId,message){
      toUser=String(toUser||'').replace(/^@/,'').trim();
      fromUser=String(fromUser||'').replace(/^@/,'').trim();
      type=String(type||'');
      if(!toUser) return {ok:false,reason:'no_to'};
      var allowSelf=type==='pin_reminder'||type==='roulette_reminder'||type==='remove_reminder';
      if(!allowSelf){
        var self=false;
        try{self=typeof accountNamesMatch==='function'?accountNamesMatch(toUser,fromUser):(toUser===fromUser)}catch(e){self=toUser===fromUser}
        if(self || toUser===fromUser) return {ok:false,reason:'self'};
      }
      var row={
        to_username:toUser,
        from_username:fromUser,
        type:type,
        post_id:postId==null?'':String(postId),
        message:message||'',
        created_at:new Date().toISOString(),
        read:false
      };
      var inserted=false;
      var lastErr=null;
      if(sb){
        try{
          // One canonical row for the post owner username. Inbox load matches via aliases/case.
          var res=await sb.from('notifications').insert(row).select('id,to_username,type,post_id,created_at').maybeSingle();
          if(res&&res.error){
            lastErr=res.error;
            // Retry without select() — some RLS policies allow insert but block returning rows.
            var res2=await sb.from('notifications').insert(row);
            if(res2&&res2.error) lastErr=res2.error;
            else inserted=true;
          } else {
            inserted=true;
          }
        }catch(e){ lastErr=e; }
      }
      // Cloudflare mirror — same path payments already use when SB insert is blocked.
      try{
        await createCfNotif(row);
        inserted=true;
      }catch(eCf){ if(!inserted) lastErr=lastErr||eCf; }
      if(!inserted && lastErr){
        try{console.warn('pushNotif failed', type, lastErr)}catch(e){}
        return {ok:false,error:lastErr};
      }
      try{if(typeof ensureNotifsRealtime==='function') ensureNotifsRealtime()}catch(e){}
      return {ok:true};
    }
    async function pushLikeNotif(toUser, fromUser, postId){
      toUser=String(toUser||'').replace(/^@/,'').trim();
      fromUser=String(fromUser||'').replace(/^@/,'').trim();
      postId=postId==null?'':String(postId);
      if(!toUser||!fromUser||!postId) return {ok:false,reason:'bad_args'};
      var self=false;
      try{self=typeof accountNamesMatch==='function'?accountNamesMatch(toUser,fromUser):(toUser===fromUser)}catch(e){self=toUser===fromUser}
      if(self) return {ok:false,reason:'self'};
      var message='@'+fromUser+' liked your post';
      // Dedupe: one like notif per (from, post). Re-like after unlike refreshes the same row.
      try{
        if(sb){
          var targets=notifRecipientTargets(toUser);
          var existing=await sbQueryTimeout(
            sb.from('notifications').select('id,to_username,read').eq('type','like').eq('from_username',fromUser).eq('post_id',postId).in('to_username',targets).limit(10),
            4000,
            {data:[],error:null}
          );
          var rows=(existing&&existing.data)||[];
          if(rows.length){
            var nowIso=new Date().toISOString();
            for(var i=0;i<rows.length;i++){
              try{
                await sb.from('notifications').update({message:message,created_at:nowIso,read:false}).eq('id',rows[i].id);
              }catch(eUp){}
              try{
                // If user previously dismissed this notif, let it resurface on re-like.
                var gone=getNotifGone();
                var k=notifKey(rows[i]);
                var next=gone.filter(function(x){return x!==k});
                if(next.length!==gone.length) setNotifGone(next);
              }catch(eGone){}
            }
            try{loadNotifs()}catch(eLoad){}
            try{await createCfNotif({to_username:toUser,from_username:fromUser,type:'like',post_id:postId,message:message,created_at:nowIso,read:false})}catch(eCf){}
            return {ok:true,deduped:true};
          }
        }
      }catch(eDedup){try{console.warn('like notif dedupe',eDedup)}catch(e){}}
      var r=await pushNotif(toUser, fromUser, 'like', postId, message);
      try{loadNotifs()}catch(e){}
      return r;
    }
    
    function getMsgReadMap(){
      try{return JSON.parse(localStorage.getItem('rs_msg_read')||'{}')||{}}catch(e){return {}}
    }
    function setMsgReadMap(m){
      try{localStorage.setItem('rs_msg_read',JSON.stringify(m||{}))}catch(e){}
    }
    function markMessagesRead(fromUser){
      var map=getMsgReadMap();
      if(fromUser){map[String(fromUser)]=Date.now()}
      else{map.__all=Date.now()}
      setMsgReadMap(map);
      clearMsgBadgeNow();
    }
    function clearMsgBadgeNow(){
      var badge=document.getElementById('msg-badge');
      if(badge){badge.style.display='none';badge.textContent='0'}
    }
    function getNotifSeen(){
      try{return Number(localStorage.getItem('rs_notif_seen')||0)||0}catch(e){return 0}
    }
    function setNotifSeen(ts){
      try{localStorage.setItem('rs_notif_seen',String(ts||Date.now()))}catch(e){}
    }
    function getNotifGone(){
      try{
        // One-time recovery: older builds wiped the entire inbox into rs_notif_gone on open,
        // which made real DB notifications look like "No notifications yet".
        if(localStorage.getItem('rs_notif_gone_v2')!=='1'){
          localStorage.setItem('rs_notif_gone','[]');
          localStorage.setItem('rs_notif_gone_v2','1');
          return [];
        }
      }catch(e){}
      try{return JSON.parse(localStorage.getItem('rs_notif_gone')||'[]')||[]}catch(e){return []}
    }
    function setNotifGone(ids){
      try{localStorage.setItem('rs_notif_gone_v2','1')}catch(e){}
      try{localStorage.setItem('rs_notif_gone',JSON.stringify((ids||[]).slice(0,200)))}catch(e){}
    }
    function notifKey(n){
      return String((n&&n.id)||((n&&n.created_at||'')+'|'+(n&&n.type||'')+'|'+(n&&n.from_username||'')));
    }
    function clearNotifBadgeNow(){
      var badge=document.getElementById('notif-badge');
      if(badge){badge.style.display='none';badge.textContent='0'}
      setNotifSeen(Date.now());
    }
    function notifIsUnread(n){
      if(!n)return false;
      if((getNotifGone()||[]).indexOf(notifKey(n))>=0)return false;
      if(n.read)return false;
      var ts=new Date(n.created_at||0).getTime();
      return ts>getNotifSeen();
    }
    async function updateMsgBadge(){
      var badge=document.getElementById('msg-badge');
      if(!badge)return;
      var pan=document.getElementById('panel-messages');
      if(pan&&pan.classList.contains('active')){badge.style.display='none';return;}
      if(!sb||!isRegistered()||!currentUser||!currentUser.name){
        badge.style.display='none';return;
      }
      try{
        var r=await (typeof chatPromiseTimeout==='function'
          ? chatPromiseTimeout(sb.from('messages').select('from_user,created_at').ilike('to_user',currentUser.name).order('created_at',{ascending:false}).limit(120),4500,{data:[]})
          : sbQueryTimeout(sb.from('messages').select('from_user,created_at').ilike('to_user',currentUser.name).order('created_at',{ascending:false}).limit(120),4500,{data:[]}));
        var rows=r.data||[];
        var map=getMsgReadMap();
        var count=0;
        var seen={};
        rows.forEach(function(m){
          var other=m.from_user;
          if(!other||sameChatUser(other,currentUser.name))return;
          var key=String(other).toLowerCase();
          if(seen[key])return;
          seen[key]=1;
          var last=map[String(other)]||map[key]||map.__all||0;
          var ts=new Date(m.created_at).getTime();
          if(ts>last)count++;
        });
        if(count>0){badge.style.display='flex';badge.textContent=count>9?'9+':String(count)}
        else badge.style.display='none';
      }catch(e){badge.style.display='none'}
    }

    async function loadNotifs(){
      notifs=[];
      var badge=document.getElementById('notif-badge');
      var open=document.getElementById('panel-notifs')&&document.getElementById('panel-notifs').classList.contains('active');
      if(open){clearNotifBadgeNow();if(badge)badge.style.display='none'}
      if(!sb||!isRegistered()||!currentUser||!currentUser.name){
        if(open)renderNotifs();
        return;
      }
      try{
        ensureNotifsRealtime();
        var names=notifRecipientTargets(currentUser.name);
        if(names.indexOf(currentUser.name)<0) names.unshift(currentUser.name);
        var r=await sbQueryTimeout(
          sb.from('notifications').select('*').in('to_username', names).order('created_at',{ascending:false}).limit(120),
          4500,
          {data:[],error:null}
        );
        if(r&&r.error){
          // Fallback: exact match only (older schemas / stricter RLS).
          r=await sbQueryTimeout(
            sb.from('notifications').select('*').eq('to_username',currentUser.name).order('created_at',{ascending:false}).limit(80),
            4500,
            {data:[],error:null}
          );
        }
        var raw=(r&&r.data)||[];
        // Keep rows addressed to this account (exact, case, or alias), drop XP log noise.
        notifs=raw.filter(function(n){
          if(!n) return false;
          if(String(n.type||'')==='xp_event') return false;
          var to=n.to_username;
          try{
            if(typeof accountNamesMatch==='function') return accountNamesMatch(to, currentUser.name);
          }catch(e){}
          return String(to||'').toLowerCase()===String(currentUser.name||'').toLowerCase();
        });
        // De-dupe like fan-out (same like mirrored to MasterSan + mastersan).
        var seenLike={};
        notifs=notifs.filter(function(n){
          if(String(n.type||'')!=='like') return true;
          var k=String(n.from_username||'').toLowerCase()+'|'+String(n.post_id||'');
          if(seenLike[k]) return false;
          seenLike[k]=1;
          return true;
        });
        var gone=getNotifGone();
        notifs=notifs.filter(function(n){return gone.indexOf(notifKey(n))<0});
        var unread=open?0:notifs.filter(notifIsUnread).length;
        if(badge){
          if(unread>0){badge.style.display='flex';badge.textContent=unread>9?'9+':String(unread)}
          else badge.style.display='none';
        }
        if(open)renderNotifs();
      }catch(e){notifs=[];if(open)renderNotifs()}
    }
    
    function notifIconFor(type){
      type=String(type||'').toLowerCase();
      if(type==='like'||type==='react')return '❤️';
      if(type==='comment')return '💬';
      if(type==='follow')return '👤';
      if(type==='level')return '👑';
      if(type==='streak')return '🔥';
      if(type==='badge')return '🏆';
      if(type==='trending')return '🚀';
      if(type==='post'||type==='publish')return '🆕';
      if(type.indexOf('print')>=0)return '🖨';
      return '🔔';
    }
    function prettyNotifHtml(n){
      n=n||{};
      var raw=n.message||'';
      var parsed=null;
      if(typeof raw==='string' && raw.trim().charAt(0)==='{'){
        try{parsed=JSON.parse(raw)}catch(e){parsed=null}
      }
      var type=n.type||'';
      if(parsed && (parsed.name||parsed.photos||type.indexOf('print')>=0)){
        var name=esc(parsed.name||'Print request');
        var meta=[parsed.age?parsed.age+'y':'', parsed.city||''].filter(Boolean).join(' · ');
        var photos=(parsed.photos||[]).filter(function(u){return u && String(u).indexOf('data:')!==0}).slice(0,3);
        var thumbs=photos.map(function(u){return '<img src="'+feedThumb(u,160)+'" alt="" style="width:54px;height:54px;object-fit:cover;border-radius:8px;margin:6px 6px 0 0"/>'}).join('');
        return '<div style="font-weight:800">Print request · '+name+'</div>'
          +(meta?'<div style="font-size:12px;color:var(--muted)">'+esc(meta)+'</div>':'')
          +(parsed.socials?'<div style="font-size:12px;color:var(--muted);word-break:break-word">'+esc(String(parsed.socials).slice(0,140))+'</div>':'')
          +(thumbs?'<div>'+thumbs+'</div>':'<div style="font-size:12px;color:var(--muted);margin-top:4px">Photos attached</div>')
          +'<div style="font-size:12px;margin-top:6px">from @'+esc(n.from_username||'user')+'</div>';
      }
      if(parsed && (parsed.title||parsed.body||parsed.secrets)){
        return '<div style="font-weight:800">'+(type||'Request')+'</div><div style="font-size:13px;color:var(--muted)">'
          +esc(parsed.title||parsed.body||String(parsed.secrets||'').slice(0,160))+'</div>';
      }
      if(String(raw).indexOf('data:image')>=0 || (String(raw).length>220 && String(raw).charAt(0)==='{')){
        return '<div style="font-weight:800">'+(type||'Request')+' from @'+esc(n.from_username||'user')+'</div><div style="font-size:12px;color:var(--muted)">Open Print / Admin to review</div>';
      }
      return esc(raw||(type+' from @'+(n.from_username||'user')));
    }

    function notifPostThumb(n){
      var postId=n&&n.post_id;
      if(!postId) return '';
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(postId):null}catch(e){}
      if(!post){
        try{post=(posts||[]).find(function(p){return String(p.id)===String(postId)})}catch(e){}
      }
      var src='';
      try{
        if(post){
          src=(post.images&&post.images[0])||post.image||post.image_url||post.media_url||'';
          if(!src && typeof parseImages==='function'){
            var imgs=parseImages(post.image||post.image_url||'');
            src=imgs&&imgs[0]||'';
          }
        }
      }catch(e){}
      if(!src || String(src).indexOf('data:')===0) return '';
      var url=typeof feedThumb==='function'?feedThumb(src,120):src;
      return '<div class="ni-thumb"><img src="'+esc(url)+'" alt="" loading="lazy"/></div>';
    }
    function likeNotifHtml(n){
      var who=esc(n.from_username||'someone');
      var av=typeof avatarHtml==='function'?avatarHtml(n.from_username||''):((n.from_username||'?').charAt(0).toUpperCase());
      return '<div class="ni-av">'+av+'</div>'
        +'<div class="ni-body"><div><span class="ni-user">@'+who+'</span> <span class="ni-msg">liked your post</span></div>'
        +'<div class="t">'+ago(new Date(n.created_at).getTime())+(notifIsUnread(n)?' · new':'')+'</div></div>'
        +notifPostThumb(n);
    }
    function renderNotifs(){
      var box=document.getElementById('notifs-list');
      if(!box)return;
      if(!isRegistered()||!currentUser||!currentUser.name){
        box.innerHTML='<div class="empty">Login to see your private notifications</div>';
        return;
      }
      var mine=(notifs||[]).filter(function(n){
        if(!n) return false;
        try{
          if(typeof accountNamesMatch==='function') return accountNamesMatch(n.to_username, currentUser.name);
        }catch(e){}
        return String(n.to_username||'').toLowerCase()===String(currentUser.name||'').toLowerCase();
      });
      var gone=getNotifGone();
      mine=mine.filter(function(n){return gone.indexOf(notifKey(n))<0});
      if(!mine.length){box.innerHTML='<div class="empty">No notifications yet</div>';return}
      box.innerHTML=mine.map(function(n,i){
        var unread=notifIsUnread(n);
        var type=String(n.type||'').toLowerCase();
        if(type==='like'||type==='react'){
          return '<div class="notif-item" data-ni="'+i+'" style="cursor:pointer;display:flex;gap:10px;align-items:center;border-left:3px solid '+(unread?'#ff2d55':'transparent')+';background:'+(unread?'rgba(255,45,85,.08)':'transparent')+'">'
            +likeNotifHtml(n)+'</div>';
        }
        return '<div class="notif-item" data-ni="'+i+'" style="cursor:pointer;display:flex;gap:10px;align-items:flex-start;border-left:3px solid '+(unread?'#ff6a00':'transparent')+';background:'+(unread?'rgba(255,106,0,.08)':'transparent')+'">'
          +'<div class="ni-ico">'+notifIconFor(n.type)+'</div>'
          +'<div style="flex:1;min-width:0">'+prettyNotifHtml(n)
          +'<div class="t">'+ago(new Date(n.created_at).getTime())+(unread?' · new':'')+'</div></div>'
          +notifPostThumb(n)
          +'</div>';
      }).join('');
      try{if(typeof paintAvatarsInDom==='function') paintAvatarsInDom()}catch(e){}
      Array.prototype.forEach.call(box.querySelectorAll('.notif-item'),function(el){
        el.onclick=function(){
          var i=Number(el.getAttribute('data-ni')||0);
          var n=mine[i];
          if(!n)return;
          // Opening a notif marks it read but keeps it visible until Clear / dismiss.
          try{
            n.read=true;
            if(sb&&n.id){sb.from('notifications').update({read:true}).eq('id',n.id).then(function(){})}
          }catch(e){}
          clearNotifBadgeNow();
          renderNotifs();
          if(String(n.type||'')==='print_order' || /NEW PRINT ORDER/i.test(String(n.message||''))){
            try{
              openAdminRoute({keepScroll:true});
              window.__adminReqTab='print';
              try{renderAdminReqTab('print')}catch(e){}
              setTimeout(function(){
                try{
                  var rid=String(n.post_id||'');
                  var elPrint=rid?document.getElementById('print-req-'+rid):null;
                  if(elPrint) elPrint.scrollIntoView({behavior:'smooth',block:'center'});
                }catch(e){}
              },600);
            }catch(e){}
            return;
          }
          if(n.post_id){try{openDetail(n.post_id);return}catch(e){}}
          if(String(n.type||'')==='follow' && n.from_username){try{openUser(n.from_username);return}catch(e){}}
          if(String(n.type||'')==='level'||String(n.type||'')==='streak'||String(n.type||'')==='badge'){
            try{showPanel('profile')}catch(e){}
          }
        };
      });
    }
    function dismissNotif(n){
      var gone=getNotifGone();
      var k=notifKey(n);
      if(gone.indexOf(k)<0){gone.push(k);setNotifGone(gone)}
      n.read=true;
      clearNotifBadgeNow();
      renderNotifs();
    }
    window.dismissNotif=dismissNotif;
    async function markNotifsRead(clearInbox){
      clearNotifBadgeNow();
      (notifs||[]).forEach(function(n){ n.read=true; });
      if(clearInbox){
        var gone=getNotifGone();
        (notifs||[]).forEach(function(n){
          var k=notifKey(n);
          if(gone.indexOf(k)<0)gone.push(k);
        });
        setNotifGone(gone);
        notifs=[];
      }
      renderNotifs();
      if(sb&&isRegistered()&&currentUser&&currentUser.name){
        try{
          var names=notifRecipientTargets(currentUser.name);
          await sb.from('notifications').update({read:true}).in('to_username', names);
        }catch(e){
          try{await sb.from('notifications').update({read:true}).eq('to_username',currentUser.name)}catch(e2){}
        }
      }
    }
    async function clearAllNotifs(){
      return markNotifsRead(true);
    }
    window.clearAllNotifs=clearAllNotifs;
    window.markNotifsRead=markNotifsRead;
    var __notifsRealtime=null;
    function ensureNotifsRealtime(){
      try{
        if(!sb||!isRegistered()||!currentUser||!currentUser.name) return;
        if(__notifsRealtime) return;
        var ch=sb.channel('notifs-live-'+String(currentUser.name).toLowerCase());
        ch.on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications'},function(payload){
          try{
            var row=payload&&payload.new;
            if(!row) return;
            var mine=false;
            try{mine=typeof accountNamesMatch==='function'?accountNamesMatch(row.to_username,currentUser.name):(String(row.to_username||'').toLowerCase()===String(currentUser.name||'').toLowerCase())}catch(e){}
            if(!mine) return;
            if(String(row.type||'')==='xp_event') return;
            loadNotifs();
          }catch(e){}
        });
        ch.subscribe();
        __notifsRealtime=ch;
      }catch(e){}
    }
    window.ensureNotifsRealtime=ensureNotifsRealtime;
    function setUsernameStatus(msg, kind){
      var el=document.getElementById('edit-username-status');
      if(!el) return;
      el.textContent=msg||'';
      el.className='';
      if(kind) el.classList.add(kind);
    }
    async function isUsernameTakenCI(name, exceptName, exceptUserId){
      name=String(name||'').replace(/^@/,'').trim();
      if(!name||!sb) return {taken:false};
      try{
        var r=await sbQueryTimeout(
          sb.from('profiles').select('username,user_id').ilike('username', name).limit(5),
          8000,
          {data:[],error:null}
        );
        var rows=(r&&r.data)||[];
        for(var i=0;i<rows.length;i++){
          var row=rows[i];
          if(!row||!row.username) continue;
          if(exceptName && normUserKey(row.username)===normUserKey(exceptName)) continue;
          if(exceptUserId && row.user_id && String(row.user_id)===String(exceptUserId)) continue;
          if(normUserKey(row.username)===normUserKey(name)) return {taken:true,username:row.username};
        }
      }catch(e){}
      // Also treat active aliases pointing elsewhere as taken
      try{
        await refreshUsernameAliasMap(false);
        var key=normUserKey(name);
        var hit=__usernameAliasMap[key]||loadLocalUsernameAliases()[key];
        if(hit&&hit.current&&normUserKey(hit.current)!==normUserKey(exceptName||'')){
          if(exceptUserId && hit.user_id && String(hit.user_id)===String(exceptUserId)) return {taken:false};
          return {taken:true,username:hit.current};
        }
      }catch(e2){}
      return {taken:false};
    }
    async function checkUsernameAvailabilityUI(){
      var inp=document.getElementById('edit-username');
      if(!inp||!isRegistered()) return;
      var raw=(inp.value||'').trim().replace(/[^a-zA-Z0-9_]/g,'').slice(0,20);
      if(raw!==inp.value) inp.value=raw;
      if(!raw){setUsernameStatus('Enter a username','warn');return false}
      if(raw.length<3){setUsernameStatus('Min 3 characters','warn');return false}
      if(normUserKey(raw)===normUserKey(currentUser.name)){setUsernameStatus('Current username','ok');return true}
      setUsernameStatus('Checking…','warn');
      var chk=await isUsernameTakenCI(raw, currentUser.name, getPermanentAccountId());
      if(chk.taken){setUsernameStatus('Username already taken','err');return false}
      setUsernameStatus('Available','ok');
      return true;
    }
    function openEditProfileModal(opts){
      opts=opts||{};
      if(!isRegistered()){toast('Register to edit profile');try{showAuth('login')}catch(e){}return}
      var modal=document.getElementById('edit-profile-modal');
      if(!modal) return;
      var eu=document.getElementById('edit-username');if(eu)eu.value=currentUser.name;
      setUsernameStatus('','ok');
      loadProfile(currentUser.name).then(function(p){
        if(!p)return;
        var px=parseProfileExtra(p.bio||'');
        var eb=document.getElementById('edit-bio');if(eb)eb.value=px.text||'';
        var eh=document.getElementById('edit-height');if(eh)eh.value=px.h||'';
        var ec=document.getElementById('edit-country');if(ec)ec.value=px.c||'';
        var ei=document.getElementById('edit-into');if(ei)ei.value=px.i||'';
        var elook=document.getElementById('edit-looking');if(elook)elook.value=px.l||'';
        var et=document.getElementById('edit-twitter');if(et)et.value=p.twitter||'';
        var eg=document.getElementById('edit-telegram');if(eg)eg.value=p.telegram||'';
        var el=document.getElementById('edit-link');if(el)el.value=p.link||'';
        var bu=document.getElementById('banner-upload');
        if(bu) bu.textContent=px.bn?'Cover set — tap to change':'Change cover image';
      }).catch(function(){});
      modal.classList.add('show');
      try{document.body.style.overflow='hidden'}catch(e){}
      if(opts.pick==='avatar'){
        setTimeout(function(){var inp=document.getElementById('avatar-input');if(inp)inp.click()},120);
      } else if(opts.pick==='banner'){
        setTimeout(function(){var inp=document.getElementById('banner-input');if(inp)inp.click()},120);
      }
    }
    function closeEditProfileModal(){
      var modal=document.getElementById('edit-profile-modal');
      if(modal) modal.classList.remove('show');
      try{document.body.style.overflow=''}catch(e){}
    }
    window.openEditProfileModal=openEditProfileModal;
    window.closeEditProfileModal=closeEditProfileModal;
    window.checkUsernameAvailabilityUI=checkUsernameAvailabilityUI;
    async function saveProfile(){
      if(window.__rs_saving_profile) return;
      if(!sb||!isRegistered()){toast('Register first');return}
      var oldName=currentUser.name;
      var newName=(document.getElementById('edit-username')&&document.getElementById('edit-username').value||'').trim().replace(/[^a-zA-Z0-9_]/g,'').slice(0,20);
      var saveBtn=document.getElementById('btn-save-profile');
      if(!newName||newName.length<3){toast('Username min 3');setUsernameStatus('Min 3 characters','err');return}
      var nameChanging=normUserKey(oldName)!==normUserKey(newName) || oldName!==newName;
      if(nameChanging){
        var avail=await isUsernameTakenCI(newName, oldName, getPermanentAccountId());
        if(avail.taken){
          toast('Username already taken. Choose another.');
          setUsernameStatus('Username already taken','err');
          return;
        }
      }
      window.__rs_saving_profile=true;
      if(saveBtn){saveBtn.disabled=true;saveBtn.textContent='Saving…'}
      var oldPx=null;
      try{
        var oldBioPeek=await loadProfile(oldName);
        oldPx=parseProfileExtra(oldBioPeek&&oldBioPeek.bio?oldBioPeek.bio:'');
      }catch(ePeek){oldPx={}}
      var bannerUrl=(oldPx&&oldPx.bn)||'';
      if(bannerData){
        try{
          var bnBlob=dataUrlToBlob(bannerData);
          if(bnBlob){
            var bnFile=new File([bnBlob],'cover.jpg',{type:bnBlob.type||'image/jpeg'});
            var bnUrl=await uploadCfFile(bnFile);
            bannerUrl=bnUrl||bannerData;
          } else bannerUrl=bannerData;
        }catch(eBn){bannerUrl=bannerData}
      }
      var bio=packProfileBio((document.getElementById('edit-bio').value||'').trim(),{
        h:(document.getElementById('edit-height')||{}).value||'',
        c:(document.getElementById('edit-country')||{}).value||'',
        i:(document.getElementById('edit-into')||{}).value||'',
        l:(document.getElementById('edit-looking')||{}).value||'',
        bn:bannerUrl||''
      });
      var tw=document.getElementById('edit-twitter').value.trim();
      var tg=document.getElementById('edit-telegram').value.trim();
      var linkEl=document.getElementById('edit-link');var link=linkEl?linkEl.value.trim():'';
      toast('Saving...');
      try{
        var accountId=getPermanentAccountId();
        try{
          var ur=await sbAuthTimeout(sb.auth.updateUser({data:{username:newName}}),12000);
          if(ur.error)console.warn(ur.error);
        }catch(e){console.warn(e)}

        // Load old profile data before any rewrite (by current username OR permanent id)
        var oldP=null;
        try{
          var op=await sbQueryTimeout(sb.from('profiles').select('*').eq('username',oldName).maybeSingle(),8000,{data:null});
          oldP=op.data||null;
        }catch(e){}
        if(!oldP && accountId){
          try{
            var op2=await sbQueryTimeout(sb.from('profiles').select('*').eq('user_id',accountId).maybeSingle(),8000,{data:null});
            oldP=op2.data||null;
          }catch(e2){}
        }

        var row={
          username:newName,
          bio:bio||(oldP&&oldP.bio)||'',
          twitter:tw||(oldP&&oldP.twitter)||'',
          telegram:tg||(oldP&&oldP.telegram)||'',
          link:link||(oldP&&oldP.link)||'',
          updated_at:new Date().toISOString()
        };
        if(accountId) row.user_id=accountId;
        if(avatarData){
          try{
            var avBlob=dataUrlToBlob(avatarData);
            if(avBlob){
              var avFile=new File([avBlob],'avatar.jpg',{type:avBlob.type||'image/jpeg'});
              var avUrl=await uploadCfFile(avFile);
              if(avUrl) row.avatar_url=avUrl;
              else row.avatar_url=avatarData;
            } else row.avatar_url=avatarData;
          }catch(e){row.avatar_url=avatarData}
        } else if(oldP&&oldP.avatar_url)row.avatar_url=oldP.avatar_url;
        if(oldP&&oldP.xp!=null)row.xp=oldP.xp;
        else row.xp=getUserXp();
        try{if(row.avatar_url)fetch(CF_API+'/avatars',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:newName,url:row.avatar_url})})}catch(e){}

        // Prefer in-place update by permanent user_id so we never spawn a clone account.
        var saved=false;
        if(accountId){
          try{
            var byId=await sb.from('profiles').update(row).eq('user_id',accountId);
            if(!(byId&&byId.error)) saved=true;
            else if(/user_id/i.test(String(byId.error.message||''))){ /* column missing */ }
          }catch(e){}
        }
        if(!saved && oldName){
          try{
            var byOld=await sb.from('profiles').update(row).eq('username',oldName);
            if(!(byOld&&byOld.error)) saved=true;
          }catch(e){}
        }
        if(!saved){
          var r=await sb.from('profiles').upsert(row);
          if(r.error)throw r.error;
          saved=true;
        }

        if(oldName && nameChanging){
          toast('Migrating data to @'+newName+'…');
          // Server-side permanent rename: rewrite content by account id, keep rows, record aliases.
          try{
            var srv=await serverRenameUsername(oldName,newName,accountId);
            if(srv&&srv.ok===false && /username_taken|taken/i.test(String(srv.error||''))){
              throw {message:'Username already taken. Choose another.'};
            }
            if(!(srv&&srv.ok)) console.warn('server rename',srv);
          }catch(e){
            if(e&&/taken/i.test(String(e.message||''))) throw e;
            console.warn('server rename',e);
          }
          saveLocalUsernameAlias(oldName,newName,accountId);
          // Client fallbacks (RLS may no-op; server path is authoritative when service role is set)
          try{await sb.from('posts').update(accountId?{username:newName,user_id:accountId}:{username:newName}).eq('username',oldName)}catch(e){console.warn(e)}
          try{await sb.from('posts').update(accountId?{username:newName,user_id:accountId}:{username:newName}).ilike('username',oldName)}catch(e){}
          try{await sb.from('comments').update({username:newName}).eq('username',oldName)}catch(e){}
          try{await sb.from('comments').update({user:newName}).eq('user',oldName)}catch(e){}
          try{
            var f1=await sb.from('follows').select('follower,following').eq('follower',oldName);
            var rows1=f1.data||[];
            for(var i=0;i<rows1.length;i++){
              var fr=rows1[i];
              try{await sb.from('follows').upsert({follower:newName,following:fr.following},{onConflict:'follower,following'})}catch(e){}
              try{await sb.from('follows').delete().eq('follower',oldName).eq('following',fr.following)}catch(e){}
            }
            var f2=await sb.from('follows').select('follower,following').eq('following',oldName);
            var rows2=f2.data||[];
            for(var j=0;j<rows2.length;j++){
              var fr2=rows2[j];
              try{await sb.from('follows').upsert({follower:fr2.follower,following:newName},{onConflict:'follower,following'})}catch(e){}
              try{await sb.from('follows').delete().eq('follower',fr2.follower).eq('following',oldName)}catch(e){}
            }
          }catch(e){console.warn('follow migrate',e)}
          try{await sb.from('user_saves').update({username:newName}).eq('username',oldName)}catch(e){}
          try{await sb.from('messages').update({from_user:newName}).eq('from_user',oldName)}catch(e){}
          try{await sb.from('messages').update({to_user:newName}).eq('to_user',oldName)}catch(e){}
          try{await sb.from('notifications').update({to_username:newName}).eq('to_username',oldName)}catch(e){}
          try{await sb.from('notifications').update({from_username:newName}).eq('from_username',oldName)}catch(e){}
          try{await migrateCoinsOnRename(oldName,newName)}catch(e){console.warn('coin migrate',e)}
          // Free the previous username: delete any leftover profile row that is NOT this account.
          try{
            var leftovers=await sb.from('profiles').select('username,user_id').ilike('username',oldName).limit(10);
            var leftRows=(leftovers&&leftovers.data)||[];
            for(var li=0;li<leftRows.length;li++){
              var lr=leftRows[li];
              if(!lr) continue;
              if(accountId && lr.user_id && String(lr.user_id)===String(accountId)) continue;
              if(normUserKey(lr.username)===normUserKey(newName)) continue;
              try{await sb.from('profiles').delete().eq('username',lr.username)}catch(eDel){}
            }
          }catch(e){console.warn(e)}
          try{
            var m=JSON.parse(localStorage.getItem('rs_xp')||'{}')||{};
            if(m[oldName]!=null){m[newName]=Math.max(Number(m[newName]||0),Number(m[oldName]||0));delete m[oldName];localStorage.setItem('rs_xp',JSON.stringify(m))}
          }catch(e){}
          try{
            (posts||[]).forEach(function(p){
              if(sameAccountPost(p, oldName) || sameAccountPost(p, newName) || accountNamesMatch(p.user, oldName)){
                p.user=newName;
                if(p.username!=null) p.username=newName;
                if(accountId) p.user_id=accountId;
              }
            });
          }catch(e){}
          delete profileCache[oldName];
          delete avatarUrlCache[oldName];
        } else {
          try{
            if(accountId) await sb.from('profiles').update({user_id:accountId}).eq('username',newName);
          }catch(e){}
        }
        currentUser.name=newName;
        try{currentUser.auth_user_id=getAuthUserId()||currentUser.auth_user_id}catch(e){}
        localStorage.setItem('rs_uid',newName);
        try{localStorage.setItem('rs_user',newName)}catch(e){}
        delete profileCache[newName];
        toast('Profile saved @'+newName);
        avatarData=null; bannerData=null;
        try{await loadFagBalance()}catch(e){}
        refreshProfileUI();
        updateProfilePanel();
        closeEditProfileModal();
        showPanel('profile');
        loadPosts();
      }catch(e){console.error(e);toast((e&&e.message)||'Error saving')}
      finally{
        window.__rs_saving_profile=false;
        if(saveBtn){saveBtn.disabled=false;saveBtn.textContent='Save profile'}
      }
    }
    function paidProof(id){
      var msg='I paid $5 to delete post ID: '+id;
      try{navigator.clipboard.writeText(msg)}catch(e){}
      alert(msg+'\n\nSend that to Master on Telegram or in the PayPal/Throne note.\nPayPal: paypal.me/MartinJimenez205');
    }

    async function pingAdminMail(subject, body){
      try{
        var r=await fetch(CF_API+'/admin/email',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({subject:subject||'Ruiningsubs request',name:(currentUser&&currentUser.name)||'guest',message:body||''}),
          cache:'no-store'
        });
        var j=await r.json().catch(function(){return {}});
        if(!r.ok||j.ok===false)throw new Error((j&&j.error)||('Email HTTP '+r.status));
        return true;
      }catch(e){
        console.warn('Admin email failed',e);
        return false;
      }
    }
    function payTicketCode(){
      return 'RS'+Date.now().toString(36).toUpperCase().slice(-6);
    }
    function savePayTickets(arr){
      try{localStorage.setItem('rs_pay_tickets',JSON.stringify((arr||[]).slice(0,80)))}catch(e){}
    }
    function loadPayTickets(){
      try{return JSON.parse(localStorage.getItem('rs_pay_tickets')||'[]')||[]}catch(e){return []}
    }
    function startPayTicket(opts){
      opts=opts||{};
      var isRemove=/remove/i.test(String(opts.kind||'')+' '+String(opts.label||''));
      var isPin=/pin|feature/i.test(String(opts.kind||'')+' '+String(opts.label||''));
      try{
        if((isRemove||isPin) && typeof ensureAnonIdentity==='function' && (!currentUser||!currentUser.name||(typeof isAnonymousAccount==='function'&&isAnonymousAccount()))){
          ensureAnonIdentity(false);
        }
      }catch(e){}
      // Guest Pin/Delete use stable anon_<session> (same as resolveRemoveRequesterId) — never bare guest.
      var user=(isRemove||isPin)
        ? (typeof resolveRemoveRequesterId==='function'?resolveRemoveRequesterId():((currentUser&&currentUser.name)||'anon'))
        : ((currentUser&&currentUser.name)||'guest');
      var code=payTicketCode();
      // CRITICAL: delete tickets must carry the canonical post id (never blank).
      var ticketPostId=opts.postId||opts.id||opts.post_id||null;
      if(!ticketPostId && isRemove){
        ticketPostId=window.__removePostId||(typeof currentDetailId!=='undefined'?currentDetailId:null)||null;
      }
      if(!ticketPostId && isPin){
        ticketPostId=window.__pinPostId||(typeof currentDetailId!=='undefined'?currentDetailId:null)||null;
      }
      if(ticketPostId!=null) ticketPostId=String(ticketPostId).trim()||null;
      if(isRemove && !ticketPostId){
        toast('Open the post first — delete payment needs a post ID');
        return;
      }
      if(isPin && !ticketPostId){
        toast('Open the post first — pin payment needs a post ID');
        return;
      }
      if(isPin){
        try{window.__pinPayProvider=String(opts.provider||window.__pinPayProvider||'').toLowerCase().trim()}catch(e){}
      }
      var provider=String(opts.provider||window.__removePayProvider||'').toLowerCase().trim();
      if(isRemove && provider) window.__removePayProvider=provider;
      var t={
        code:code,
        kind:opts.kind||'payment',
        label:opts.label||'Payment',
        amount:opts.amount||'$10',
        postId:ticketPostId,
        user:user,
        note:opts.note||'',
        coins:opts.coins||0,
        provider:provider||'',
        status:'open',
        at:Date.now()
      };
      var arr=loadPayTickets();
      arr.unshift(t);
      savePayTickets(arr);
      window.__payTicket=t;
      var note='TICKET '+code+' | @'+user+' | '+t.label+' | '+t.amount+(t.postId?' | post #'+t.postId:'');
      try{notifyAdminPayment({kind:'pay_ticket',postId:t.postId,user:user,amount:t.amount,label:t.label,message:'⏳ WAITING PAY · '+note})}catch(e){}
      try{pingAdminMail('RS waiting pay '+code, note)}catch(e){}
      var ov=document.getElementById('pay-ticket-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='pay-ticket-modal';
        ov.className='modal-bg show';
        document.body.appendChild(ov);
      }
      var amtNum=String(t.amount).replace(/[^0-9.]/g,'')||'10';
      var map={coins:'coins10',coins5:'coins5',coins25:'coins25',coins50:'coins50',pin:'pin',feature_request:'pin',remove:'remove',remove_request:'remove',roulette:'roulette',print:'print',page:'page'};
      var key=map[t.kind]|| (String(t.amount).indexOf('5')>=0&&t.kind==='coins'?'coins5':'coins10');
      if(t.kind==='coins' && String(t.amount)==='$5')key='coins5';
      if(t.kind==='coins' && String(t.amount)==='$25')key='coins25';
      if(t.kind==='coins' && String(t.amount)==='$50')key='coins50';
      if(t.kind==='coins' && (String(t.amount)==='$99'||String(t.amount)==='$100'))key='coins99';
      if(t.kind==='page' || /personal/i.test(String(t.label||''))) key='page';
      if(t.kind==='print' || /print/i.test(String(t.label||''))) key='print';
      if(/remove/i.test(String(t.kind||'')+' '+String(t.label||''))) key='remove';
      var links=(typeof PAY_LINKS==='object'&&PAY_LINKS[key])||{};
      var throneUrl=links.throne||THRONE_HOME;
      var pp=links.paypal||(PAYPAL_ME+'/'+amtNum);
      ov.classList.add('show');
      ov.style.display='flex';
      ov.innerHTML='<div class="modal" style="max-width:420px">'
        +'<h3 style="margin-bottom:8px">'+esc(t.label)+' · '+esc(t.amount)+'</h3>'
        +'<p style="font-size:13px;margin:0 0 12px">@'+esc(user)+(t.postId?' · post #'+esc(String(t.postId)):'')+'</p>'
        +'<a class="btn btn-primary" style="display:block;text-align:center;margin-bottom:8px;text-decoration:none;background:linear-gradient(90deg,#4c1d95,#5b21b6)" href="'+throneUrl+'" target="_blank" rel="noopener"><span class="pay-row"><img class="pay-logo" src="https://throne.com/favicon.ico" alt=""> Throne</span></a>'
        +'<button class="btn btn-ghost" type="button" style="width:100%;margin-bottom:8px;font-weight:800" onclick="try{navigator.clipboard.writeText(\'135nMgiNWpSniDT7X9bhrJYGEA71N245V9\').then(function(){toast(\'Wallet BTC copiada\')}).catch(function(){toast(\'Wallet BTC: 135nMgiNWpSniDT7X9bhrJYGEA71N245V9\')})}catch(e){toast(\'Wallet BTC: 135nMgiNWpSniDT7X9bhrJYGEA71N245V9\')}">₿ Direct Bitcoin wallet</button>'
         +'<a class="btn btn-secondary" style="display:block;text-align:center;margin-bottom:8px;text-decoration:none" href="'+pp+'" target="_blank" rel="noopener"><span class="pay-row"><img class="pay-logo" src="https://www.paypalobjects.com/webstatic/icon/pp258.png" alt=""> PayPal '+esc(t.amount)+'</span></a>'
        +'<a class="btn btn-ghost" style="display:block;text-align:center;margin-bottom:8px;text-decoration:none" href="https://t.me/mastersan01" target="_blank" rel="noopener">Telegram @mastersan01</a>'
        +'<p style="font-size:11px;color:var(--muted);text-align:center;line-height:1.4;margin:8px 0 10px">Paid? Tap I PAID. Questions: Telegram @mastersan01</p>'
        +'<button class="btn btn-primary" type="button" style="width:100%;margin-bottom:8px;padding:16px;font-weight:800;background:#f5c518;color:#000" onclick="markTicketPaid(\''+code+'\')">I PAID</button>'
        +'<button class="btn btn-ghost" type="button" style="width:100%" onclick="document.getElementById(\'pay-ticket-modal\').classList.remove(\'show\');document.getElementById(\'pay-ticket-modal\').style.display=\'none\'">Close</button>'
        +'</div>';
      toast('Ticket '+code+' ready — pay and tap I paid');
    }
    async function markTicketPaid(code){
      var arr=loadPayTickets();
      var t=arr.find(function(x){return x.code===code})||window.__payTicket;
      if(t){t.status='paid';t.paidAt=Date.now()}
      // Backfill missing delete/pin post id before notifying admin (legacy tickets / race).
      if(t && !t.postId && /remove/i.test(String(t.kind||'')+' '+String(t.label||''))){
        t.postId=window.__removePostId||(typeof currentDetailId!=='undefined'?currentDetailId:null)||null;
        if(t.postId!=null) t.postId=String(t.postId).trim()||null;
      }
      if(t && !t.postId && /pin|feature/i.test(String(t.kind||'')+' '+String(t.label||''))){
        t.postId=window.__pinPostId||(typeof currentDetailId!=='undefined'?currentDetailId:null)||null;
        if(t.postId!=null) t.postId=String(t.postId).trim()||null;
      }
      if(t&&/remove/i.test(String(t.kind||'')+' '+String(t.label||'')) && !t.postId){
        toast('Missing post ID — reopen the post, then tap I PAID');
        return false;
      }
      if(t&&/pin|feature/i.test(String(t.kind||'')+' '+String(t.label||'')) && !t.postId){
        toast('Missing post ID — reopen the post, then tap I PAID');
        return false;
      }
      savePayTickets(arr);
      var kind='pay_ticket';
      if(t&&/remove/i.test(t.kind||t.label||'')) kind='remove_request';
      if(t&&/pin|feature/i.test(t.kind||t.label||'')) kind='pin_payment_request';
      if(t&&/print/i.test(t.kind||t.label||'')) kind='print_request';
      if(t&&(/coins/i.test(String(t.kind||''))||Number(t.coins||0)>0)&&!/pin|remove|print|page|feature/i.test(String(t.kind||'')+' '+String(t.label||''))) kind='coins';
      await notifyAdminPayment({
        kind:kind,
        postId:t&&t.postId,
        user:t&&t.user,
        amount:t&&t.amount,
        label:t&&t.label,
        message:'💰 TICKET '+(t&&t.code)+' · @'+(t&&t.user)+' · '+(t&&t.label)+' · '+(t&&t.amount)+((t&&t.coins)?' → '+t.coins+' Coins':'')+(t&&t.postId?' · post #'+t.postId:'')+' · PAID · pending admin verify'
      });
      if(kind==='coins' && t && Number(t.coins||0)>0){
        try{
          var usd=Number(String(t.amount||'').replace(/[^0-9.]/g,''))||0;
          var user=String((t.user||coinUserId()||'anon')).replace(/^@/,'');
          var req=null;
          try{req=await cfCreateRequest({kind:'coins',user:user,amount:t.amount||('$'+(usd||'')),coins:Number(t.coins||0),provider:'manual',label:(t.coins||0)+' Coins recharge',payload:{requested_coins:Number(t.coins||0),usd:usd,ticket:t.code||''}})}catch(e){}
          pushCoinPending({
            id:'cp_'+Date.now().toString(36)+Math.floor(Math.random()*1e5).toString(36),
            reqId:(req&&(req.id||req.request_id))||'',
            user:user,
            usd:usd,
            coins:Number(t.coins||0),
            status:'pending',
            balBefore:Number(window.__fcLast||0),
            at:Date.now()
          });
          try{renderCoinPending()}catch(e){}
          try{showPanel('coins')}catch(e){}
        }catch(e){}
      }
      if(t&&t.postId&&kind==='remove_request'){
        try{
          var reqR=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
          reqR=reqR.filter(function(x){return !(String(x.id)===String(t.postId) && !x.paidWithFc)});
          var ticketProvider=String(t.provider||window.__removePayProvider||'throne/paypal').toLowerCase().trim()||'throne/paypal';
          reqR.unshift({
            id:String(t.postId),
            title:t.label||'DELETE',
            user:t.user||'',
            publisher:'',
            at:Date.now(),
            kind:'paid',
            amount:t.amount||'$5',
            status:'PAYMENT CLAIMED / PENDING',
            paidWithFc:false,
            coins:0,
            provider:ticketProvider,
            thumb:''
          });
          localStorage.setItem('rs_remove_req',JSON.stringify(reqR.slice(0,40)));
        }catch(e){}
        // Official CF admin queue (same as "I paid $5") so APPROVE & DELETE has the post id.
        // MUST stay kind:remove_request — never coins recharge.
        try{
          var ticketProvider2=String(t.provider||window.__removePayProvider||'throne/paypal').toLowerCase().trim()||'throne/paypal';
          var ticketReq=await cfCreateRequest({
            kind:'remove_request',
            postId:String(t.postId),
            user:t.user||'',
            amount:t.amount||'$5',
            coins:0,
            provider:ticketProvider2,
            label:'DELETE',
            payload:{
              message:'TICKET '+(t.code||'')+' paid · post #'+t.postId,
              post_id:String(t.postId),
              product:'Delete post',
              reason:'paid',
              requester:t.user||'',
              payment:t.amount||'$5',
              provider:ticketProvider2,
              status:'PAYMENT CLAIMED / PENDING',
              paidWithFc:false,
              auto_delete:false,
              ticket:t.code||''
            },
            message:'🚨 DELETE PAYMENT REQUEST · ticket '+(t.code||'')+' · requester @'+(t.user||'')+' · post #'+t.postId+' · $5 · method '+ticketProvider2+' · PAYMENT CLAIMED / PENDING'
          });
          try{
            var reqR2=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
            reqR2=reqR2.map(function(x){
              if(String(x.id)===String(t.postId)){
                if(ticketReq&&(ticketReq.id||ticketReq.request_id)) x.requestId=String(ticketReq.id||ticketReq.request_id);
                x.status='PAYMENT CLAIMED / PENDING';
                x.provider=ticketProvider2;
              }
              return x;
            });
            localStorage.setItem('rs_remove_req',JSON.stringify(reqR2.slice(0,40)));
          }catch(e2){}
          // Fresh claim must reappear even if this post was previously rejected.
          try{
            var dd2=dismissedSet('rs_remove_dismissed').filter(function(x){return normalizeAdminPostId(x)!==normalizeAdminPostId(t.postId)});
            localStorage.setItem('rs_remove_dismissed',JSON.stringify(dd2.slice(-200)));
          }catch(e3){}
        }catch(e){console.warn('ticket remove_request CF',e)}
      }
      if(t&&t.postId&&kind==='pin_payment_request'){
        try{
          var pinProvider=String(t.provider||window.__pinPayProvider||'throne/paypal').toLowerCase().trim()||'throne/paypal';
          var featLocal2=JSON.parse(localStorage.getItem('rs_feature_req')||'[]')||[];
          featLocal2=featLocal2.filter(function(x){return normalizeAdminPostId(x.id)!==normalizeAdminPostId(t.postId)});
          featLocal2.unshift({id:String(t.postId),user:t.user||'',title:'Pin',amount:t.amount||'$5',at:Date.now(),status:'PAYMENT CLAIMED / PENDING',provider:pinProvider,thumb:''});
          localStorage.setItem('rs_feature_req',JSON.stringify(featLocal2.slice(0,30)));
        }catch(e){}
        try{
          var pinProvider2=String(t.provider||window.__pinPayProvider||'throne/paypal').toLowerCase().trim()||'throne/paypal';
          await cfCreateRequest({
            kind:'pin_payment_request',
            postId:String(t.postId),
            user:t.user||'',
            amount:t.amount||'$5',
            coins:0,
            provider:pinProvider2,
            label:'PIN',
            payload:{
              message:'TICKET '+(t.code||'')+' paid · post #'+t.postId,
              post_id:String(t.postId),
              product:'Pin',
              duration:'48 hours',
              provider:pinProvider2,
              status:'PAYMENT CLAIMED / PENDING',
              auto_pin:false,
              ticket:t.code||''
            },
            message:'🚨 PIN PAYMENT REQUEST · ticket '+(t.code||'')+' · @'+(t.user||'')+' · post #'+t.postId+' · $5 · method '+pinProvider2+' · PAYMENT CLAIMED / PENDING · do not pin until admin approves'
          });
          try{showPinRequestStatus(t.postId)}catch(e2){}
        }catch(e){console.warn('ticket pin_payment_request CF',e)}
      }
      try{await pingAdminMail('RS PAID '+(t&&t.code),'@'+(t&&t.user)+' paid '+(t&&t.amount)+' for '+(t&&t.label)+(t&&t.postId?' post #'+t.postId:''))}catch(e){}
      toast(kind==='coins'?'Pending credit · waiting for Master':(kind==='pin_payment_request'?'Pin request pending admin verification':'Sent to Master'));
      try{document.getElementById('pay-ticket-modal').classList.remove('show');document.getElementById('pay-ticket-modal').style.display='none'}catch(e){}
    }
    window.startPayTicket=startPayTicket;
    window.markTicketPaid=markTicketPaid;
    async function notifyAdminPayment(opts){
      opts=opts||{};
      var kind=opts.kind||'payment';
      var id=opts.postId||opts.id||null;
      var userName=opts.user||(currentUser&&currentUser.name)||'guest';
      var amount=opts.amount||'$10';
      var label=opts.label||kind;
      var msg=opts.message||(amount+' paid — '+label+(id?' · post #'+id:''));
      if(msg.indexOf('post #')<0 && id) msg+=' · post #'+id;
      // localStorage backup (same device)
      try{
        var key='rs_pay_req';
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.unshift({kind:kind,id:id,user:userName,amount:amount,label:label,message:msg,at:Date.now()});
        localStorage.setItem(key,JSON.stringify(arr.slice(0,50)));
      }catch(e){}
      try{
        await createCfNotif({
          to_username:'admin',
          from_username:userName,
          type:kind,
          post_id:id||'',
          message:msg
        });
        await createCfNotif({
          to_username:'MasterSan',
          from_username:userName,
          type:kind,
          post_id:id||'',
          message:msg
        });
      }catch(e){}
      // Supabase backup
      if(sb){
        var targets=['admin','MasterSan','mastersan','mastersan01'];
        if(userName && targets.indexOf(userName)<0) targets.push(userName);
        for(var ti=0;ti<targets.length;ti++){
          try{
            var row={
              to_username:targets[ti],
              from_username:userName,
              type:kind,
              message:msg,
              created_at:new Date().toISOString(),
              read:false
            };
            if(id && /^\d+$/.test(String(id))) row.post_id=Number(id);
            var res=await sb.from('notifications').insert(row);
            if(res&&res.error)console.warn('pay notif',res.error);
          }catch(e){console.warn('pay notif',e)}
        }
      }
      try{
        var link=id?(typeof postPermalink==='function'?postPermalink(id):(siteOrigin()+'/post/'+encodeURIComponent(String(id)))):'';
        var mail=['ACTION: '+label,'USER: @'+userName,'AMOUNT: '+amount,id?('POST ID: '+id):'',link?('POST LINK: '+link):'',msg].filter(Boolean).join('\n');
        await pingAdminMail('RS '+label+' @'+userName, mail);
      }catch(e){console.warn('admin mail',e)}
      toast('Payment notice sent to admin ✓');
      return true;
    }

    function isWallListedPost(p){
      if(!p) return false;
      if(typeof isFeedTimerPost==='function' && isFeedTimerPost(p)) return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('generated_id')>=0||tg.indexOf('generated_pea')>=0||tg.indexOf('idcard')>=0||tg.indexOf('pea')>=0) return true;
      if(tg.indexOf('normal_feed')>=0||tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0) return true;
      if(p._kind==='id'||p._kind==='pea'||p._kind==='wall') return true;
      if((tg.indexOf('video')>=0||p._kind==='video') && !(Number(p.expires||0)>Date.now())) return true;
      var title=String(p.title||'').toLowerCase();
      if(title==='photo'||title==='status'||title==='wall post'||title.indexOf('published')>=0) return true;
      return false;
    }
    function isWallPost(p){
      if(!p)return false;
      try{if(typeof isNormalFeedPost==='function' && isNormalFeedPost(p))return true}catch(e){}
      try{if(typeof isPeaOrIdPost==='function' && isPeaOrIdPost(p))return true}catch(e){}
      try{if(typeof isRouletteWallPost==='function' && isRouletteWallPost(p))return true}catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('normal_feed')>=0||tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0)return true;
      if(tg.indexOf('video')>=0||tg.indexOf('roulette')>=0)return true;
      var exp=Number(p.expires||0);
      return !exp || exp<=0 || exp>Date.now()+20*24*3600*1000;
    }
    function samePostOwner(post, user){
      if(!post||!user)return false;
      try{
        if(typeof sameAccountPost==='function' && sameAccountPost(post, user)) return true;
      }catch(e){}
      var a=String(post.user||post.username||'').replace(/^@/,'').trim().toLowerCase();
      var b=String(user||'').replace(/^@/,'').trim().toLowerCase();
      return !!a && !!b && a===b;
    }
    function isPaidRemovePost(p){
      if(!p)return false;
      try{
        var tier=typeof postDeletionTier==='function'?postDeletionTier(p):'legacy';
        if(tier==='locked'||tier==='permanent') return true;
        // Explicit free deletion chosen at publish time — never show the pay panel to the author.
        if(typeof postFreeDeletionEnabled==='function' && postFreeDeletionEnabled(p)) return false;
        if(tier==='deletable') return false;
      }catch(e){}
      try{if(typeof isTimelessWallPost==='function' && isTimelessWallPost(p)) return false}catch(e){}
      try{
        var tg=p.tags||[];
        if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(err){tg=[]}}
        if(Array.isArray(tg)){
          tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
          if(tg.indexOf('normal_feed')>=0||tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0) return false;
          if(tg.indexOf('remove:free')>=0||tg.indexOf('delete:free')>=0||tg.indexOf('free-remove')>=0) return false;
        }
      }catch(e){}
      try{if(typeof postHasActiveTimer==='function' && postHasActiveTimer(p)) return true}catch(e){}
      try{if(typeof isWallTimedPost==='function' && isWallTimedPost(p)) return true}catch(e){}
      try{if(typeof isFeedTimerPost==='function' && isFeedTimerPost(p)) return true}catch(e){}
      var exp=Number(p.expires||0);
      if(!exp||!isFinite(exp))return false;
      var now=Date.now();
      return exp>now && exp<=now+60*24*3600*1000;
    }
    function setRemoveModalExternalPay(show){
      try{
        var throne=document.getElementById('btn-remove-throne');
        var paypal=document.getElementById('btn-remove-paypal')||document.querySelector('#remove-modal a[href*="paypal"]');
        var btc=document.getElementById('btn-remove-btc');
        var paid=document.getElementById('btn-remove-paid');
        var disp=show?'block':'none';
        if(throne) throne.style.display=disp;
        if(paypal) paypal.style.display=disp;
        if(btc) btc.style.display=disp;
        if(paid) paid.style.display=disp;
        // Recharge is shown only for registered users with insufficient Coins (openRemove).
      }catch(e){}
    }
    function paintRemoveCoinsPayButton(btn, cost){
      if(!btn) return;
      cost=Number(cost)||((typeof FC_COSTS!=='undefined'&&FC_COSTS.delete)||10);
      btn.classList.add('btn-remove-fc-pay');
      btn.style.display='block';
      btn.disabled=false;
      btn.removeAttribute('aria-busy');
      btn.style.background='';
      btn.style.color='';
      btn.style.border='';
      btn.innerHTML='<span class="pay-row" style="justify-content:center">'
        +'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="flex-shrink:0">'
        +'<ellipse cx="12" cy="17.2" rx="7" ry="2.3" fill="rgba(255,255,255,.35)"/>'
        +'<ellipse cx="12" cy="13.6" rx="7" ry="2.3" fill="rgba(255,255,255,.55)"/>'
        +'<ellipse cx="12" cy="10" rx="7" ry="2.3" fill="#fff"/>'
        +'</svg>'
        +'<span class="rm-fc-pay-label"><span class="rm-fc-pay-title">Pay '+cost+' Coins</span>'
        +'<span class="rm-fc-pay-sub">Delete immediately</span></span></span>';
      btn.setAttribute('onclick','requestDeleteWithCoins()');
    }
    function paintRemoveSimpleActionButton(btn, label, onclickName){
      if(!btn) return;
      btn.classList.remove('btn-remove-fc-pay');
      btn.style.display='block';
      btn.disabled=false;
      btn.removeAttribute('aria-busy');
      btn.style.background='#f5c518';
      btn.style.color='#000';
      btn.style.border='0';
      btn.style.width='100%';
      btn.style.marginBottom='10px';
      btn.style.padding='14px';
      btn.style.fontWeight='800';
      btn.textContent=String(label||'');
      if(onclickName) btn.setAttribute('onclick',onclickName);
    }
    function resolveRemoveRequesterId(){
      var name=String((currentUser&&currentUser.name)||'').replace(/^@/,'').trim();
      if(name && name!=='guest' && name!=='anon' && !/^anon\d*$/i.test(name)) return name;
      try{
        var aid=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
        if(!aid || aid.length<6){
          aid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
          try{
            localStorage.setItem('rs_anon_id',aid);
            localStorage.setItem('rs_anon_session',aid);
          }catch(e2){}
        }
        if(aid && aid.length>=6) return 'anon_'+aid;
      }catch(e){}
      return (name && name!=='guest' && name!=='anon')?name:('anon_tmp'+Date.now().toString(36));
    }
    function openRemove(id){
      // Universal delete modal:
      // - Owner (any identity that owns the post) → free immediate delete
      // - Admin moderation → free immediate delete
      // - Anyone else → 10 Coins (immediate) OR $5 PayPal/Throne/Bitcoin (admin verify via DELETE REQUESTS)
      // Coins recharge stays on its own modal — never mixed into "I paid $5".
      window.__removePostId=id||currentDetailId;
      window.__removeRequestKind='paid';
      window.__removePayProvider=window.__removePayProvider||'';
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(window.__removePostId):null}catch(e){}
      try{
        if(!currentUser||!currentUser.name||(typeof isAnonymousAccount==='function'&&isAnonymousAccount())){
          try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e2){}
        }
      }catch(e){}
      var owner=typeof canDeletePostAsOwner==='function'
        ? canDeletePostAsOwner(post)
        : (typeof samePostOwner==='function'
          ? samePostOwner(post, currentUser&&currentUser.name)
          : !!(post && currentUser && String(post.user||'')===String(currentUser.name||'')));
      var admin=typeof canModerateDeletePost==='function'&&canModerateDeletePost();
      var lab=document.getElementById('remove-post-id-label');
      if(lab) lab.textContent=String(window.__removePostId||'—');
      var title=document.querySelector('#remove-modal h3');
      var pEl=document.querySelector('#remove-modal p');
      var balLab=document.getElementById('remove-balance-label');
      var fc=document.getElementById('btn-remove-fc');
      var paid=document.getElementById('btn-remove-paid');
      var cancel=document.getElementById('btn-cancel-rm');
      var buy=document.getElementById('btn-remove-buycoins');
      if(cancel) cancel.textContent='Cancel';
      try{
        var stBox=document.getElementById('remove-request-status');
        if(stBox){stBox.style.display='none';stBox.textContent=''}
      }catch(e){}
      if(balLab){balLab.style.display='none';balLab.textContent=''}
      var delCost=(typeof FC_COSTS!=='undefined' && FC_COSTS.delete)||10;
      function showRemoveModal(){
        var modal=document.getElementById('remove-modal');
        if(modal){modal.style.display='';modal.classList.add('show');}
      }
      if(owner){
        // Owner always free — no coins, no admin.
        if(title) title.textContent='Delete your post';
        if(pEl) pEl.innerHTML='You own this post. Delete it now for <strong style="color:#86efac">free</strong>? It disappears for everyone immediately.';
        paintRemoveSimpleActionButton(fc,'Delete now — free','deleteWallFree()');
        if(paid) paid.style.display='none';
        if(buy) buy.style.display='none';
        setRemoveModalExternalPay(false);
        showRemoveModal();
      }else if(admin && !(currentUser&&currentUser.name&&post&&typeof samePostOwner==='function'&&samePostOwner(post,currentUser.name))){
        if(title) title.textContent='Admin delete';
        if(pEl) pEl.innerHTML='Moderation delete for post <strong>#'+esc(String(window.__removePostId||''))+'</strong>. Removes it immediately.';
        paintRemoveSimpleActionButton(fc,'Admin delete now','deleteWallFree()');
        if(paid) paid.style.display='none';
        if(buy) buy.style.display='none';
        setRemoveModalExternalPay(false);
        showRemoveModal();
      }else{
        // Non-owner: Coins auto-delete OR external $5 → pending admin verify (never auto-delete on I paid).
        if(title) title.textContent='Delete · '+delCost+' Coins or $5';
        if(pEl) pEl.innerHTML='This post belongs to <strong>@'+esc(String((post&&(post.user||post.username))||'publisher'))+'</strong>. <strong style="color:#f5c518">'+delCost+' Coins</strong> deletes it immediately. PayPal / Throne / Bitcoin <strong style="color:#f5c518">$5</strong> needs admin verification after you tap <strong>I paid</strong>.';
        if(paid){paid.style.display='block';paid.textContent='I paid $5 — pending admin verification'}
        // Always show the prominent Pay 10 Coins CTA above PayPal; guests stay blocked on click.
        paintRemoveCoinsPayButton(fc, delCost);
        setRemoveModalExternalPay(true);
        showRemoveModal();
        try{showRemoveRequestStatus(id)}catch(e){}
        (async function(){
          var isAnon=false;
          try{
            isAnon=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())
              || !(typeof isRegistered==='function'&&isRegistered());
          }catch(e){isAnon=true}
          var bal=Number(window.__fcLast||0)||0;
          var balOk=!!window.__fcBalOk;
          if(!isAnon){
            try{
              var loaded=await loadFagBalance();
              if(loaded!=null && Number(loaded)===Number(loaded)){
                bal=Number(loaded)||0;
                balOk=!!window.__fcBalOk || bal>0 || balOk;
              }
            }catch(e){}
          }else{
            bal=0;
            balOk=true;
          }
          if(balLab){
            if(isAnon){
              balLab.style.display='block';
              balLab.textContent='Guest session · pay $5 directly (no account required). Coins require a registered account.';
            }else if(!balOk && bal<=0){
              balLab.style.display='block';
              balLab.innerHTML='Checking your Coins balance…';
            }else{
              balLab.style.display='block';
              balLab.innerHTML='Your balance: <strong style="color:#fff">'+bal+' Coins</strong>'+(bal>=delCost?' · enough to delete now.':' · need '+delCost+' Coins, or pay $5 below.');
            }
          }
          paintRemoveCoinsPayButton(fc, delCost);
          if(isAnon){
            if(buy) buy.style.display='none';
          }else if(!balOk || bal>=delCost){
            if(buy) buy.style.display='none';
          }else{
            // Registered, low balance: keep $5 delete pay AND separate Recharge Coins entry.
            if(buy) buy.style.display='block';
          }
        })();
      }
    }
    /** Server-side delete: verifies owner (username or ownerToken), charges 50 FC when required, then deletes. */
    async function secureDeletePost(id, opts){
      opts=opts||{};
      id=String(typeof normalizeAdminPostId==='function'?normalizeAdminPostId(id):id||'').trim()||String(id||'');
      if(!id){toast('Open the post first');return false}
      // Must match header balance identity — prefer exact funded CF casing (MasterSan ≠ mastersan).
      var user=String(opts.user||opts.walletUser||'').replace(/^@/,'').trim();
      if(!user){
        try{user=String(window.__fcWalletUser||localStorage.getItem('rs_fc_wallet_user')||'').replace(/^@/,'').trim()}catch(e){user=''}
      }
      if(!user) user=(typeof coinUserId==='function'?coinUserId():'')||((currentUser&&currentUser.name)||'');
      user=String(user||'').replace(/^@/,'').trim();
      var ownerToken=opts.ownerToken||getOwnerToken(id)||'';
      var moderation=String(opts.reason||'')==='moderation'||String(opts.reason||'')==='privacy';
      if(!user && !ownerToken && !moderation){toast('Login required');try{showAuth('login')}catch(e){}return false}
      if(!user) user=moderation?'admin':'anon_token';
      var reason=String(opts.reason||'owner');
      var txnId=String(opts.idempotencyKey||opts.transactionId||('delete-post:'+id+':'+String(user).toLowerCase()+':'+(typeof FC_COSTS!=='undefined'&&FC_COSTS.delete?FC_COSTS.delete:10))).trim();
      var body={user:user,walletUser:user,postId:id,reason:reason,idempotencyKey:txnId,transactionId:txnId};
      try{
        body.account_type=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'anonymous':'registered';
        body.role=(currentUser&&currentUser.role)||'guest';
      }catch(e){}
      if(ownerToken) body.ownerToken=ownerToken;
      if(opts.adminKey) body.adminKey=opts.adminKey;
      if(opts.precharged) body.precharged=true;
      try{
        var extras=opts.walletUsers||(typeof walletAliasListFor==='function'?walletAliasListFor(user):null);
        if(extras && extras.length) body.walletUsers=extras;
      }catch(e){}
      window.__lastDeleteStatus='';
      var headers={'Content-Type':'application/json'};
      if(moderation){
        // Prefer existing bearer. Never block APPROVE on a password prompt unless explicitly allowed.
        try{
          var tok='';
          try{tok=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
          if(!tok && !opts.noPromptLogin && typeof cfAdminLogin==='function'){
            try{tok=await cfAdminLogin()}catch(e){tok=''}
          }
          if(tok) headers.Authorization='Bearer '+tok;
        }catch(e){}
      }
      // Local fallback only for proven publishers — never for "admin UI said so" or strangers.
      var ownerProven=false;
      try{
        var postProbe=typeof findPostAnywhere==='function'?findPostAnywhere(id):null;
        ownerProven=!!(ownerToken
          || (typeof canDeletePostAsOwner==='function' && canDeletePostAsOwner(postProbe))
          || (postProbe && typeof samePostOwner==='function' && samePostOwner(postProbe, currentUser&&currentUser.name)));
      }catch(e){ownerProven=!!ownerToken}
      // Anon may free-delete own posts (ownerToken / same owner). Non-owners use paid path only.
      try{
        var paidReason=reason==='paid'||reason==='paid_remove'||reason==='fc';
        if(typeof isAnonymousAccount==='function' && isAnonymousAccount() && !moderation && !ownerProven && !paidReason){
          toast('Pay 10 Coins to request delete on someone else\'s post');
          return false;
        }
      }catch(e){}
      var allowLocal=!!(opts.allowLocalFallback && ownerProven && !moderation);
      function applyDeletedLocally(){
        try{purgePostEverywhere(id)}catch(e){try{markDeleted(id)}catch(e2){}}
        try{renderPosts()}catch(e){}
        try{renderNormalFeed()}catch(e){}
        try{syncExtendedPanel(window.__feedRest||posts)}catch(e){}
        if(String(currentDetailId)===id){try{showPanel('feed')}catch(e){}}
      }
      var jBalance=null;
      async function finishDeletedOk(msg){
        if(jBalance!=null) window.__fcLast=Number(jBalance)||window.__fcLast;
        if(!opts.skipHeavyCleanup){
          try{await loadFagBalance()}catch(e){}
        }
        try{await deleteCfPost(id)}catch(e){}
        try{
          var map=loadOwnerTokens();
          if(map[id]){delete map[id];localStorage.setItem('rs_owner_tokens',JSON.stringify(map))}
        }catch(e){}
        applyDeletedLocally();
        if(!opts.skipHeavyCleanup){
          try{
            await Promise.race([
              (async function(){try{await retirePinBoardNotifs(id)}catch(e){} try{await loadPublicPins()}catch(e){}})(),
              new Promise(function(resolve){setTimeout(resolve, 2500)})
            ]);
          }catch(e){}
        }
        if(!opts.quietSuccess) toast(msg||'Post deleted successfully');
        return true;
      }
      async function verifyPostDeletedPoll(msBudget){
        msBudget=Number(msBudget)||12000;
        var start=Date.now();
        var delay=400;
        while(Date.now()-start < msBudget){
          try{
            if(typeof postMissingInDb==='function'){
              if(await postMissingInDb(id)) return true;
            }else if(window.sb){
              var chkId=/^\d+$/.test(String(id))?Number(id):id;
              var chk=await sb.from('posts').select('id').eq('id',chkId).maybeSingle();
              if(!(chk&&chk.data&&chk.data.id)) return true;
            }
          }catch(e){}
          await new Promise(function(r){setTimeout(r, delay)});
          delay=Math.min(1600, Math.round(delay*1.35));
        }
        try{
          if(typeof postMissingInDb==='function') return !!(await postMissingInDb(id));
        }catch(e){}
        return false;
      }
      // Paid FC path: browser may pre-charge; keep API budget tight so verifying stays short.
      var deleteTimeoutMs=Number(opts.timeoutMs)|| (moderation ? 18000 : 28000);
      async function postDeleteOnce(hdrs){
        var r=await fetchWithTimeout('/api/delete-post',{
          method:'POST',
          headers:hdrs,
          body:JSON.stringify(body),
          cache:'no-store'
        }, deleteTimeoutMs);
        var j=await r.json().catch(function(){return{}});
        return {r:r,j:j};
      }
      try{
        var res=await postDeleteOnce(headers);
        var r=res.r, j=res.j;
        // Expired admin bearer → re-login once and retry (unless noPromptLogin for APPROVE).
        if(moderation && j && (j.error==='admin_auth_required' || r.status===401 || j.error==='forbidden')){
          if(opts.noPromptLogin){
            // Let adminHardDeletePost fall through to direct SB delete instead of prompting.
            return false;
          }
          try{
            try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
            var fresh=typeof cfAdminLogin==='function'?await cfAdminLogin():'';
            if(fresh){
              headers.Authorization='Bearer '+fresh;
              res=await postDeleteOnce(headers);
              r=res.r; j=res.j;
            }
          }catch(e){}
        }
        if(r.ok && j && j.ok){
          jBalance=j.balance;
          window.__lastDeleteStatus='completed';
          return await finishDeletedOk(j.already_deleted?'Post already deleted':'Post deleted successfully');
        }
        if(j && (j.error==='insufficient'||j.error==='insufficient_fc'||r.status===402)){
          window.__lastDeleteStatus='insufficient';
          // Only trust an explicit server-reported balance — never invent 0.
          try{
            if(j.balance!=null || j.have!=null){
              var srvHave=Number(j.balance!=null?j.balance:j.have);
              if(srvHave===srvHave && srvHave>=0){
                window.__fcLast=srvHave;
                window.__fcBalOk=true;
                paintFcBalanceUi(srvHave);
              }
            }
          }catch(e){}
          try{await loadFagBalance()}catch(e){}
          var have=j.have!=null?j.have:(j.balance!=null?j.balance:window.__fcLast);
          toast('Insufficient Coins — need '+(j.need||j.cost||((typeof FC_COSTS!=='undefined'&&FC_COSTS.delete)||10))+' Coins'+(have!=null?(' · have '+have):''));
          try{openNeedCoins({cost:j.need||j.cost||((typeof FC_COSTS!=='undefined'&&FC_COSTS.delete)||10),why:'delete',action:'delete'})}catch(e){try{openCoinShop()}catch(err){}}
          return false;
        }
        if(j && (j.error==='balance_unavailable' || j.error==='sb_unavailable')){
          window.__lastDeleteStatus='balance_unavailable';
          toast('Could not verify Coins balance. Try again — no charge yet.');
          try{await loadFagBalance()}catch(e){}
          return false;
        }
        if(j && (j.error==='spend_timeout' || j.error==='awaiting_spend_verify' || j.error==='spend_not_found' || j.error==='delete_in_progress' || r.status===409 || r.status===503)){
          // Do NOT treat in-progress / slow wallet as failure — verify DB / same transaction.
          window.__lastDeleteStatus='verifying';
          try{if(typeof deleteRequestProgress==='function') deleteRequestProgress(true,'verifying_deletion',{txn:txnId})}catch(e){}
          var waitMs=moderation ? 5000 : 8000;
          if(await verifyPostDeletedPoll(waitMs)){
            window.__lastDeleteStatus='completed';
            return await finishDeletedOk('Post deleted successfully');
          }
          if(!moderation){
            // Idempotent retry with the SAME transaction id — server will not double-charge.
            try{
              // If browser already charged, keep precharged so server only verifies.
              res=await postDeleteOnce(headers);
              r=res.r; j=res.j;
              if(r.ok && j && j.ok){
                jBalance=j.balance;
                window.__lastDeleteStatus='completed';
                return await finishDeletedOk('Post deleted successfully');
              }
            }catch(e){}
            if(await verifyPostDeletedPoll(5000)){
              window.__lastDeleteStatus='completed';
              return await finishDeletedOk('Post deleted successfully');
            }
          }
          window.__lastDeleteStatus='pending';
          if(!opts.quietSuccess) toast(j&&j.detail?j.detail:'Delete still processing — refresh and check the post');
          return false;
        }
        if(j && j.refunded){
          window.__lastDeleteStatus='refunded';
          toast('Delete failed — 10 Coins refunded');
          try{await loadFagBalance()}catch(e){}
          return false;
        }
        if(j && j.error==='not_found' && (moderation || opts.treatMissingAsDeleted)){
          // Admin APPROVE on an already-removed post: close the request, don't fail.
          applyDeletedLocally();
          toast('Post already deleted');
          return true;
        }
        if(allowLocal){
          try{await deletePost(id,{requireOwner:true});return true}catch(e){}
        }
        var errMsg=(j&&(j.detail||j.error))||('Could not delete (HTTP '+r.status+')');
        console.error('secureDeletePost failed', r.status, j);
        window.__lastDeleteStatus='failed';
        toast(String(errMsg));
        return false;
      }catch(e){
        // Timeout / network: NEVER treat AbortError as proof of failure.
        // Server may have already charged+deleted — verify DB, then idempotent retry.
        console.error('secureDeletePost network', e);
        window.__lastDeleteStatus='verifying';
        try{if(typeof deleteRequestProgress==='function') deleteRequestProgress(true,'verifying_deletion',{txn:txnId})}catch(e2){}
        try{
          if(await verifyPostDeletedPoll(7000)){
            window.__lastDeleteStatus='completed';
            return await finishDeletedOk('Post deleted successfully');
          }
        }catch(e3){}
        // Idempotent retry with the same operation id — will not charge twice.
        try{
          var retry=await postDeleteOnce(headers);
          if(retry.r && retry.r.ok && retry.j && retry.j.ok){
            jBalance=retry.j.balance;
            window.__lastDeleteStatus='completed';
            return await finishDeletedOk(retry.j.already_deleted?'Post already deleted':'Post deleted successfully');
          }
          if(retry.j && (retry.j.error==='delete_in_progress' || retry.j.error==='awaiting_spend_verify' || retry.j.error==='spend_not_found' || retry.j.error==='spend_timeout' || (retry.r&&(retry.r.status===409||retry.r.status===503)))){
            if(await verifyPostDeletedPoll(6000)){
              window.__lastDeleteStatus='completed';
              return await finishDeletedOk('Post deleted successfully');
            }
            window.__lastDeleteStatus='pending';
          }
          if(retry.j && (retry.j.error==='insufficient'||retry.j.error==='insufficient_fc'||(retry.r&&retry.r.status===402))){
            window.__lastDeleteStatus='insufficient';
            try{await loadFagBalance()}catch(e4){}
            var have2=retry.j.have!=null?retry.j.have:(retry.j.balance!=null?retry.j.balance:null);
            toast('Insufficient Coins — need '+(retry.j.need||retry.j.cost||((typeof FC_COSTS!=='undefined'&&FC_COSTS.delete)||10))+' Coins'+(have2!=null?(' · have '+have2):''));
            try{openNeedCoins({cost:retry.j.need||retry.j.cost||((typeof FC_COSTS!=='undefined'&&FC_COSTS.delete)||10),why:'delete',action:'delete'})}catch(e){}
            return false;
          }
          if(retry.j && retry.j.refunded){
            window.__lastDeleteStatus='refunded';
            toast('Delete failed — 10 Coins refunded');
            try{await loadFagBalance()}catch(e5){}
            return false;
          }
        }catch(e6){
          try{
            if(await verifyPostDeletedPoll(5000)){
              window.__lastDeleteStatus='completed';
              return await finishDeletedOk('Post deleted successfully');
            }
          }catch(e7){}
        }
        if(allowLocal){
          try{await deletePost(id,{requireOwner:true});return true}catch(err){}
        }
        // Final truth check — if the post is gone, ALWAYS report success.
        try{
          if(await verifyPostDeletedPoll(2500)){
            window.__lastDeleteStatus='completed';
            return await finishDeletedOk('Post deleted successfully');
          }
        }catch(e8){}
        window.__lastDeleteStatus='pending';
        toast((e&&e.name==='AbortError')
          ?'Network slow — post still present. Not charged twice; tap Delete again to finish.'
          :'Could not delete');
        return false;
      }
    }
    window.deleteWallFree=async function(){
      var id=window.__removePostId||currentDetailId;
      if(!id){toast('Open the post first');return}
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      var owner=typeof canDeletePostAsOwner==='function'
        ? canDeletePostAsOwner(post)
        : (typeof samePostOwner==='function'
          ? samePostOwner(post, currentUser&&currentUser.name)
          : !!(post && currentUser && String(post.user||'')===String(currentUser.name||'')));
      var asAdmin=typeof canModerateDeletePost==='function'&&canModerateDeletePost();
      if(post && !owner && !asAdmin){
        // Non-owners must use paid modal (never free delete).
        return openRemove(id);
      }
      if(post && !owner && asAdmin){
        if(!confirm('Admin delete post #'+id+'? This permanently removes it.')) return;
        closeModals();
        toast('Deleting…');
        var okAdmin=await secureDeletePost(id,{reason:'moderation',allowLocalFallback:false});
        if(!okAdmin){/* toast already shown */}
        return;
      }
      // Owner always free — no FC redirect, no tier gate.
      if(!confirm('Delete this post for free? It disappears for everyone immediately.')) return;
      closeModals();
      toast('Deleting…');
      var ok=await secureDeletePost(id,{reason:'owner',allowLocalFallback:true,ownerToken:getOwnerToken(id)});
      if(!ok){/* toast already shown */}
    };
    function confirmWallRemovePaid(){
      confirmRemovePaid();
    }
    function closeModals(){
      window.__blockFeedTap=Date.now()+250;
      ['extend-modal','remove-modal','free-removal-modal','pin-modal','donate-modal','game-pack-modal'].forEach(function(id){
        try{
          var m=document.getElementById(id);
          if(!m)return;
          m.classList.remove('show');
          m.style.display='none';
          try{m.removeAttribute('data-ghost-guard')}catch(e2){}
          setTimeout(function(){if(!m.classList.contains('show'))m.style.display='';},50);
        }catch(e){}
      });
    }
    function openDonateModal(){
      try{closeSideMenu()}catch(e){}
      var m=document.getElementById('donate-modal');
      if(m)m.classList.add('show');
    }
    async function removeWithCoins(){
      var id=window.__removePostId||currentDetailId;
      if(!id){toast('Open the post first');return}
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):((posts||[]).find(function(p){return String(p.id)===String(id)}))}catch(e){}
      var owner=typeof canDeletePostAsOwner==='function'
        ? canDeletePostAsOwner(post)
        : samePostOwner(post, currentUser&&currentUser.name);
      // Owner always free — never charge FC for own posts.
      if(owner){
        return deleteWallFree();
      }
      var isAnon=false;
      try{
        isAnon=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())
          || !(typeof isRegistered==='function'&&isRegistered());
      }catch(e){isAnon=true}
      if(isAnon){
        toast('Coins require a registered account. Pay $5 below, or sign in.');
        try{showAuth('login')}catch(e){}
        return;
      }
      // Non-owner Coins delete is automatic (charge 10 Coins + delete) — never an admin request.
      return requestDeleteWithCoins();
    }
    /**
     * Delete with FC — atomic /api/delete-post (charge + delete immediately).
     * NO admin notification, NO pending request. PayPal / I paid stay on submitRemoveRequest.
     */
    function deleteRequestProgress(on, stage, extra){
      var ov=document.getElementById('pay-progress');
      if(!on){if(ov)ov.remove();return}
      if(!ov){
        ov=document.createElement('div');
        ov.id='pay-progress';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px';
        document.body.appendChild(ov);
      }
      // Canonical statuses for paid FC delete (never leave users on a blank loader).
      var stages={
        checking_balance:{title:'Checking balance…',text:'Confirming your Coins wallet before charging 10 Coins.'},
        processing_payment:{title:'Processing deletion…',text:'Checking balance, then charging 10 Coins…'},
        processing_deletion:{title:'Processing deletion…',text:'Charging 10 Coins and removing the post.'},
        verifying:{title:'Verifying deletion…',text:'Network was slow — confirming the post status. You will not be charged twice.'},
        verifying_deletion:{title:'Verifying deletion…',text:'Confirming the original transaction. You will not be charged twice.'},
        completed:{title:'Post successfully deleted.',text:'10 Coins charged. The post is gone.'},
        failed_no_charge:{title:'Failed — no Coins charged',text:String((extra&&extra.detail)||'Deletion did not complete. Your balance was not charged.')},
        failed_refunded:{title:'Failed — Coins refunded',text:String((extra&&extra.detail)||'Deletion failed after charge. 10 Coins was refunded.')},
        pending:{title:'Deletion pending…',text:'Still processing the original transaction. Keep this page open — retry uses the same id.'}
      };
      var key=String(stage||'processing_deletion');
      if(key==='processing_payment') key='processing_deletion';
      if(key==='verifying') key='verifying_deletion';
      var s=stages[key]||stages.processing_deletion;
      var statusLabel=String(key).replace(/_/g,' ');
      ov.innerHTML='<div style="width:100%;max-width:360px;background:#0c0c10;border:1px solid #2a2a32;border-radius:18px;padding:22px;text-align:center">'
        +'<div style="font-size:18px;font-weight:900;margin-bottom:8px">'+s.title+'</div>'
        +'<div style="font-size:13px;color:#9a9aa8;margin-bottom:8px">'+s.text+'</div>'
        +'<div style="font-size:12px;color:#f5c518;font-weight:800">Status: '+esc(statusLabel)+'</div>'
        +((extra&&extra.txn)?'<div style="font-size:10px;color:#666;margin-top:10px;word-break:break-all">txn '+esc(String(extra.txn))+'</div>':'')
        +'</div>';
    }
    function rememberRemoveRequestLocal(meta){
      meta=meta||{};
      try{
        var id=String(meta.postId||meta.id||'');
        if(!id)return;
        var req=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
        req=req.filter(function(x){return !(String(x.id)===id && String(x.kind||'paid')===String(meta.kind||'paid'))});
        req.unshift({
          id:id,
          title:meta.title||'',
          user:meta.user||meta.requester||'',
          publisher:meta.publisher||'',
          at:meta.at||Date.now(),
          kind:meta.kind||'paid',
          amount:meta.amount||((meta.coins||50)+' Coins'),
          status:meta.status||'pending',
          paidWithFc:!!meta.paidWithFc,
          coins:Number(meta.coins||0)||0,
          requestId:meta.requestId||'',
          thumb:meta.thumb||meta.thumb_url||''
        });
        localStorage.setItem('rs_remove_req',JSON.stringify(req.slice(0,60)));
      }catch(e){}
    }
    function showRemoveRequestStatus(postId){
      // Only for external $5 / I-paid admin requests — FC auto-delete has no pending state.
      var box=document.getElementById('remove-request-status');
      if(!box)return;
      postId=String(postId||window.__removePostId||currentDetailId||'');
      var hit=null;
      try{
        var req=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
        hit=req.find(function(x){return String(x.id)===postId && !x.paidWithFc});
      }catch(e){}
      var hist=null;
      try{
        var h=JSON.parse(localStorage.getItem('rs_remove_history')||'[]')||[];
        hist=h.find(function(x){return String(x.id)===postId && !x.paidWithFc});
      }catch(e){}
      var st=String((hist&&hist.status)||(hit&&hit.status)||'').toLowerCase();
      if(!st){box.style.display='none';box.textContent='';return}
      var label='Solicitud $5 enviada.';
      if(st==='pending'||st==='submitted') label='Solicitud $5 enviada. Pendiente de revisión del administrador.';
      else if(st==='approved'||st==='completed') label='Eliminada — el administrador completó la solicitud $5.';
      else if(st==='rejected') label='Rechazada — el administrador rechazó la solicitud $5.';
      box.textContent=label;
      box.style.display='block';
    }
    var __requestDeleteLocks={};
    function walletAliasListFor(uid){
      uid=String(uid||'').replace(/^@/,'').trim();
      var out=[];
      function push(v){
        v=String(v||'').replace(/^@/,'').trim().slice(0,40);
        if(!v) return;
        if(out.indexOf(v)<0) out.push(v);
      }
      // Funded CF wallet key first (MasterSan ≠ mastersan).
      try{push(window.__fcWalletUser||localStorage.getItem('rs_fc_wallet_user')||'')}catch(e){}
      push(uid);
      push(String(uid).toLowerCase());
      try{
        var aliases=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
        Object.keys(aliases).forEach(function(k){
          if(String(aliases[k])===uid || String(aliases[k]).toLowerCase()===String(uid).toLowerCase()) push(k);
          push(aliases[k]);
        });
        if(aliases[uid]) push(aliases[uid]);
      }catch(e){}
      return out;
    }
    async function fetchDeleteTxnStatus(txnId, user, postId, walletUsers){
      var qs='txn='+encodeURIComponent(txnId)
        +'&user='+encodeURIComponent(user)
        +'&postId='+encodeURIComponent(postId);
      if(walletUsers && walletUsers.length){
        qs+='&walletUsers='+encodeURIComponent(walletUsers.join(','));
      }
      var r=await fetchWithTimeout('/api/delete-post?'+qs,{method:'GET',cache:'no-store'},20000);
      return r.json().catch(function(){return{}});
    }
    function loadDeleteTxnMap(){
      try{return JSON.parse(sessionStorage.getItem('rs_delete_txn')||'{}')||{}}catch(e){return{}}
    }
    function saveDeleteTxnMap(map){
      try{sessionStorage.setItem('rs_delete_txn',JSON.stringify(map||{}))}catch(e){}
    }
    function getOrCreateDeleteTxn(postId, uid){
      postId=String(postId||'');
      uid=String(uid||'').replace(/^@/,'').trim();
      var key=String(uid).toLowerCase()+'|'+postId;
      var map=loadDeleteTxnMap();
      var row=map[key];
      // STABLE txn id (no random suffix). Random ids caused triple charges for post 3251
      // because each retry/refresh minted a new ref and CF spend is not idempotent.
      var stable='delete-post:'+postId+':'+String(uid).toLowerCase()+':'+(typeof FC_COSTS!=='undefined'&&FC_COSTS.delete?FC_COSTS.delete:10);
      if(row && row.transactionId){
        // Migrate legacy random-suffix ids onto the stable key for the same post.
        if(String(row.transactionId).indexOf(stable)===0 && row.status==='completed'){
          return row;
        }
        if(row.status!=='completed' && row.status!=='failed_refunded'){
          if(String(row.transactionId)!==stable){
            row.transactionId=stable;
            row.legacyRefs=row.legacyRefs||[];
            map[key]=row;
            saveDeleteTxnMap(map);
          }
          return row;
        }
      }
      row={
        transactionId:stable,
        postId:postId,
        user:uid,
        status:'pending',
        charged:false,
        at:Date.now()
      };
      map[key]=row;
      saveDeleteTxnMap(map);
      return row;
    }
    function patchDeleteTxn(postId, uid, patch){
      var key=String(uid||'').toLowerCase()+'|'+String(postId||'');
      var map=loadDeleteTxnMap();
      var row=map[key]||getOrCreateDeleteTxn(postId, uid);
      for(var k in patch){ if(Object.prototype.hasOwnProperty.call(patch,k)) row[k]=patch[k]; }
      row.updatedAt=Date.now();
      map[key]=row;
      saveDeleteTxnMap(map);
      return row;
    }
    async function requestDeleteWithCoins(){
      var id=String(window.__removePostId||currentDetailId||'');
      if(!id){toast('Open the post first');return false}
      var cost=(typeof FC_COSTS!=='undefined' && FC_COSTS.delete)||10;
      var isAnon=false;
      try{
        isAnon=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())
          || !(typeof isRegistered==='function'&&isRegistered());
      }catch(e){isAnon=true}
      var uid=typeof coinUserId==='function'?coinUserId():((currentUser&&currentUser.name)||'');
      uid=String(uid||'').replace(/^@/,'').trim();
      if(isAnon || !uid || uid==='anon' || uid==='guest' || (typeof isAnonymousAccountName==='function'&&isAnonymousAccountName(uid))){
        toast('Coins require a registered account. Pay $5 below, or sign in.');
        try{showAuth('login')}catch(e){}
        return false;
      }
      var lockKey=String(uid).toLowerCase()+'|delete|'+id;
      if(__requestDeleteLocks[lockKey]){
        toast('Delete already in progress. Please wait.');
        return false;
      }
      __requestDeleteLocks[lockKey]=true;
      var btn=document.getElementById('btn-remove-fc');
      if(btn){btn.disabled=true;btn.setAttribute('aria-busy','true')}
      var finishedOk=false;
      var txnRow=getOrCreateDeleteTxn(id, uid);
      var txnId=String(txnRow.transactionId||'');
      try{
        deleteRequestProgress(true,'checking_balance',{txn:txnId});
        var bal=Number(window.__fcLast||0)||0;
        var balReliable=!!window.__fcBalOk;
        try{
          var loadedBal=await loadFagBalance();
          if(loadedBal!=null && Number(loadedBal)===Number(loadedBal)){
            bal=Number(loadedBal)||0;
            balReliable=!!window.__fcBalOk || bal>0 || balReliable;
          }
        }catch(e){bal=Number(window.__fcLast||0)||0}
        var aliases=walletAliasListFor(uid);
        // Prefer the exact CF wallet key that holds the header balance (case-sensitive).
        var fundedUser=String(window.__fcWalletUser||uid);
        try{
          for(var ai=0;ai<aliases.length;ai++){
            var probeRaw=null;
            try{probeRaw=await cfWalletGet(aliases[ai])}catch(e){probeRaw=null}
            if(probeRaw==null) continue;
            var probe=Number(probeRaw)||0;
            balReliable=true;
            if(probe>=cost){fundedUser=aliases[ai];bal=Math.max(bal,probe);break}
            if(probe>bal){bal=probe;fundedUser=aliases[ai]}
          }
        }catch(e){}
        try{localStorage.setItem('rs_fc_wallet_user', fundedUser)}catch(e){}
        window.__fcWalletUser=fundedUser;
        aliases=walletAliasListFor(fundedUser);

        // Server truth FIRST — if any delete-post:<id>:… spend already exists, do NOT charge again.
        var charged=!!txnRow.charged;
        try{
          var prior=await fetchDeleteTxnStatus(txnId, fundedUser, id, aliases);
          if(prior && prior.status==='completed'){
            finishedOk=true;
            patchDeleteTxn(id,uid,{status:'completed',charged:true,walletUser:fundedUser});
            deleteRequestProgress(true,'completed',{txn:txnId});
            try{purgePostEverywhere(id)}catch(e){}
            closeModals();
            try{await loadFagBalance()}catch(e){}
            setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
            toast('Post already deleted');
            return true;
          }
          if(prior && prior.status==='charged'){
            charged=true;
            if(prior.transactionId) txnId=String(prior.transactionId);
            patchDeleteTxn(id,uid,{status:'charged',charged:true,walletUser:prior.wallet_user||fundedUser,transactionId:txnId});
          }
          if(prior && prior.status==='unavailable'){
            deleteRequestProgress(true,'failed_no_charge',{detail:'Database temporarily unavailable. Try again shortly — no new charge yet.',txn:txnId});
            toast('Database temporarily unavailable — try again shortly');
            setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},2200);
            return false;
          }
        }catch(e){}

        // Only block locally when we have a RELIABLE balance reading below cost.
        // Failed/empty wallet loads must never invent "have 0" — backend verifies DB truth.
        if(!charged && balReliable && bal<cost){
          deleteRequestProgress(true,'failed_no_charge',{detail:'Need '+cost+' Coins · have '+bal,txn:txnId});
          toast('Insufficient Coins — need '+cost+' Coins · have '+bal);
          try{
            setRemoveModalExternalPay(true);
            var buyBtn=document.getElementById('btn-remove-buycoins');
            if(buyBtn) buyBtn.style.display='block';
            var paidBtn=document.getElementById('btn-remove-paid');
            if(paidBtn){paidBtn.style.display='block';paidBtn.textContent='I paid $5 — pending admin verification'}
          }catch(e){}
          patchDeleteTxn(id,uid,{status:'failed_no_charge'});
          setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
          try{openNeedCoins({cost:cost,why:'delete',action:'delete'})}catch(e){try{openCoinShop()}catch(err){}}
          return false;
        }

        // Same spend pipeline as Premium Pin: /api/fc-spend → CF browser → SB.
        // Stable txn id — never mint a new ref after a failed attempt.
        if(!charged){
          deleteRequestProgress(true,'processing_deletion',{txn:txnId});
          var prevUser=null;
          try{
            prevUser=window.currentUser?Object.assign({},window.currentUser):null;
            if(window.currentUser) window.currentUser.name=fundedUser;
            else window.currentUser={name:fundedUser};
          }catch(e){}
          var spendOk=false;
          try{
            // Temporarily align coinUserId() with the funded CF casing.
            spendOk=!!(await spendFagCoins('delete', txnId));
          }catch(e){spendOk=false}
          try{
            if(prevUser) window.currentUser=prevUser;
          }catch(e){}
          if(spendOk){
            charged=true;
            patchDeleteTxn(id,uid,{status:'charged',charged:true,walletUser:fundedUser});
            try{await loadFagBalance()}catch(e){}
          }else{
            // Re-check server — spend may have landed even if the client response failed.
            try{
              var after=await fetchDeleteTxnStatus(txnId, fundedUser, id, aliases);
              if(after && (after.status==='charged' || after.status==='completed')){
                charged=true;
                if(after.transactionId) txnId=String(after.transactionId);
                patchDeleteTxn(id,uid,{status:after.status==='completed'?'completed':'charged',charged:true,walletUser:fundedUser,transactionId:txnId});
                if(after.status==='completed'){
                  finishedOk=true;
                  deleteRequestProgress(true,'completed',{txn:txnId});
                  try{purgePostEverywhere(id)}catch(e){}
                  closeModals();
                  try{await loadFagBalance()}catch(e){}
                  setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
                  return true;
                }
              }
            }catch(e){}
            if(!charged){
              try{
                var reBal=await loadFagBalance();
                if(reBal!=null && Number(reBal)===Number(reBal)){
                  bal=Number(reBal)||0;
                  balReliable=!!window.__fcBalOk || bal>0 || balReliable;
                }
              }catch(e){}
              if(balReliable && bal<cost){
                deleteRequestProgress(true,'failed_no_charge',{detail:'Need '+cost+' Coins · have '+bal,txn:txnId});
                toast('Insufficient Coins — need '+cost+' Coins · have '+bal);
                patchDeleteTxn(id,uid,{status:'failed_no_charge'});
                setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
                try{openNeedCoins({cost:cost,why:'delete',action:'delete'})}catch(e){try{openCoinShop()}catch(err){}}
                return false;
              }
              // Fall through: server spendDeleteFc with exact funded user (no precharge).
              charged=false;
            }
          }
        }

        deleteRequestProgress(true,'processing_deletion',{txn:txnId});
        var ok=await secureDeletePost(id,{
          reason:'paid',
          allowLocalFallback:false,
          user:fundedUser,
          idempotencyKey:txnId,
          transactionId:txnId,
          precharged:!!charged,
          walletUsers:aliases,
          timeoutMs:45000
        });
        if(!ok){
          // Recover from server truth — never stay on verifying forever.
          deleteRequestProgress(true,'verifying_deletion',{txn:txnId});
          var recovered=false;
          for(var pi=0;pi<3 && !recovered;pi++){
            try{
              var stj=await fetchDeleteTxnStatus(txnId, fundedUser, id, aliases);
              if(stj && stj.status==='completed'){
                recovered=true;
                break;
              }
              if(stj && stj.status==='charged'){
                // Spend landed — finish delete once more with same txn (no new charge).
                ok=await secureDeletePost(id,{
                  reason:'paid',
                  allowLocalFallback:false,
                  user:fundedUser,
                  idempotencyKey:txnId,
                  transactionId:txnId,
                  precharged:true,
                  walletUsers:aliases,
                  timeoutMs:45000
                });
                if(ok){recovered=true;break}
              }
            }catch(e){}
            await new Promise(function(r){setTimeout(r,1200)});
          }
          if(recovered || ok){
            finishedOk=true;
            patchDeleteTxn(id,uid,{status:'completed',charged:true,walletUser:fundedUser});
            deleteRequestProgress(true,'completed',{txn:txnId});
            closeModals();
            try{await loadFagBalance()}catch(e){}
            setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
            return true;
          }
          var st=String((window.__lastDeleteStatus||'')||'');
          if(st==='refunded'){
            deleteRequestProgress(true,'failed_refunded',{txn:txnId});
            patchDeleteTxn(id,uid,{status:'failed_refunded'});
          }else if(st==='insufficient'){
            deleteRequestProgress(true,'failed_no_charge',{txn:txnId});
            patchDeleteTxn(id,uid,{status:'failed_no_charge',charged:false});
          }else if(charged){
            deleteRequestProgress(true,'failed_no_charge',{
              detail:'Charge may have landed — tap Delete again with the same transaction (no double charge).',
              txn:txnId
            });
            patchDeleteTxn(id,uid,{status:'charged',charged:true,walletUser:fundedUser});
            toast('Delete incomplete — tap Delete again (same transaction, no double charge)');
          }else{
            deleteRequestProgress(true,'failed_no_charge',{txn:txnId});
            patchDeleteTxn(id,uid,{status:'failed_no_charge'});
          }
          setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},2200);
          return false;
        }
        finishedOk=true;
        patchDeleteTxn(id,uid,{status:'completed',charged:true,walletUser:fundedUser});
        deleteRequestProgress(true,'completed',{txn:txnId});
        closeModals();
        try{await loadFagBalance()}catch(e){}
        setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
        return true;
      }catch(e){
        toast('Could not delete');
        console.warn('requestDeleteWithCoins',e);
        deleteRequestProgress(true,'failed_no_charge',{txn:txnId,detail:'Network error — retry uses the same transaction.'});
        setTimeout(function(){try{deleteRequestProgress(false)}catch(err){}},1800);
        return false;
      }finally{
        __requestDeleteLocks[lockKey]=false;
        if(btn){btn.disabled=false;btn.removeAttribute('aria-busy')}
      }
    }
    window.requestDeleteWithCoins=requestDeleteWithCoins;
    window.deleteRequestProgress=deleteRequestProgress;
    window.showRemoveRequestStatus=showRemoveRequestStatus;
    window.removeWithCoins=removeWithCoins;
    window.secureDeletePost=secureDeletePost;
    window.openRemove=openRemove;
    window.walletAliasListFor=walletAliasListFor;
    window.getOrCreateDeleteTxn=getOrCreateDeleteTxn;
    // Resume a charged/pending FC delete from SERVER truth (same transaction id).
    (function resumePendingDeleteTxn(){
      try{
        var map=loadDeleteTxnMap();
        var keys=Object.keys(map||{});
        for(var i=0;i<keys.length;i++){
          var row=map[keys[i]];
          if(!row||!row.postId||!row.transactionId) continue;
          var st=String(row.status||'');
          if(st!=='pending' && st!=='charged' && st!=='verifying') continue;
          if(Date.now()-Number(row.at||row.updatedAt||0) > 30*60*1000) continue;
          setTimeout(function(){
            (async function(){
              var wuser=String(row.walletUser||row.user||'');
              var aliases=walletAliasListFor(wuser||row.user);
              try{
                var stj=await fetchDeleteTxnStatus(row.transactionId, wuser||row.user, row.postId, aliases);
                if(stj && stj.status==='completed'){
                  patchDeleteTxn(row.postId,row.user,{status:'completed'});
                  try{purgePostEverywhere(row.postId)}catch(e){}
                  return;
                }
                if(!(stj && (stj.status==='charged' || row.charged))){
                  patchDeleteTxn(row.postId,row.user,{status:'failed_no_charge'});
                  return;
                }
              }catch(e){}
              try{
                deleteRequestProgress(true,'verifying_deletion',{txn:row.transactionId});
                var ok=await secureDeletePost(row.postId,{
                  reason:'paid',
                  allowLocalFallback:false,
                  user:wuser||row.user,
                  idempotencyKey:row.transactionId,
                  transactionId:row.transactionId,
                  precharged:true,
                  walletUsers:aliases,
                  timeoutMs:45000,
                  quietSuccess:true
                });
                if(ok){
                  patchDeleteTxn(row.postId,row.user,{status:'completed'});
                  deleteRequestProgress(true,'completed',{txn:row.transactionId});
                  try{await loadFagBalance()}catch(e){}
                  setTimeout(function(){try{deleteRequestProgress(false)}catch(e){}},900);
                }else{
                  deleteRequestProgress(false);
                }
              }catch(e){try{deleteRequestProgress(false)}catch(err){}}
            })();
          },800);
          break;
        }
      }catch(e){}
    })();
    var __removeRequestLocks={};
    async function submitRemoveRequest(opts){
      opts=opts||{};
      // HARD SEPARATION: FC/Coins spend never creates admin delete requests.
      // Any legacy caller with paidWithFc must use atomic auto-delete instead.
      // Direct $5 PayPal/Throne/Bitcoin MUST create remove_request — never kind:'coins'.
      if(opts.paidWithFc || String(opts.provider||'').toLowerCase()==='fc' || String(opts.provider||'').toLowerCase()==='coins' || /(?:FC|Coins)/i.test(String(opts.amount||''))){
        console.warn('submitRemoveRequest blocked Coins path → requestDeleteWithCoins');
        return requestDeleteWithCoins();
      }
      var id=String(opts.postId||window.__removePostId||currentDetailId||'');
      if(!id){toast('Open the post first');return false}
      var lockKey=String(id)+':'+(opts.kind||'paid');
      if(__removeRequestLocks[lockKey]){toast('Your delete request is already being sent. Please wait.');return false}
      var kind=String(opts.kind||'paid');
      try{
        if(typeof ensureAnonIdentity==='function' && (!currentUser||!currentUser.name||(typeof isAnonymousAccount==='function'&&isAnonymousAccount()))){
          try{await ensureAnonIdentity(false)}catch(e){}
        }
      }catch(e){}
      var userName=typeof resolveRemoveRequesterId==='function'?resolveRemoveRequesterId():((currentUser&&currentUser.name)||'anon');
      userName=String(userName||'anon').replace(/^@/,'')||'anon';
      var payProvider=String(opts.provider||window.__removePayProvider||'throne/paypal').toLowerCase().trim()||'throne/paypal';
      if(/coin/i.test(payProvider)) payProvider='throne/paypal';
      window.__removePayProvider=payProvider;
      // Block duplicate pending requests for the same post + requester (prevents double charges / spam).
      try{
        var existing=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
        var dup=existing.find(function(x){
          return String(x.id)===String(id)
            && String(x.kind||'paid')===kind
            && String(x.user||x.requester||'').toLowerCase()===String(userName).toLowerCase()
            && /pending|claimed/i.test(String(x.status||'pending'))
            && !x.paidWithFc;
        });
        if(dup){
          toast('You already have a pending delete request for this post. Wait for admin review.');
          try{showRemoveRequestStatus(id)}catch(e){}
          return false;
        }
      }catch(e){}
      __removeRequestLocks[lockKey]=true;
      var post=null;
      try{post=(posts||[]).find(function(p){return p.id===id||String(p.id)===String(id)})}catch(e){}
      try{if(!post && typeof findPostAnywhere==='function') post=findPostAnywhere(id)}catch(e){}
      var ownerName=String((post&&(post.user||post.username))||'').replace(/^@/,'');
      var title=(post&&post.title)||'';
      var thumbUrl='';
      try{thumbUrl=typeof adminFirstImageFromRow==='function'?adminFirstImageFromRow(post):((post&&(post.image||(post.images&&post.images[0])))||'')}catch(e){}
      var isRights=kind==='rights';
      var amount=isRights?'$0 · rights':'$5';
      var label=isRights?'DELETE RIGHTS':'DELETE';
      var statusLabel=isRights?'pending':'PAYMENT CLAIMED / PENDING';
      try{
        var req=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
        req=req.filter(function(x){return !(String(x.id)===String(id) && String(x.kind||'paid')===kind && String(x.user||x.requester||'').toLowerCase()===String(userName).toLowerCase())});
        req.unshift({id:id,title:title,user:userName,requester:userName,publisher:ownerName,at:Date.now(),kind:kind,amount:amount,status:statusLabel,paidWithFc:false,coins:0,provider:isRights?'rights':payProvider,thumb:thumbUrl||''});
        localStorage.setItem('rs_remove_req',JSON.stringify(req.slice(0,60)));
      }catch(e){}
      var removeMsg=isRights
        ?('🛡 RIGHTS / NON-CONSENSUAL REMOVE REQUEST · requester @'+userName+' · publisher @'+(ownerName||'?')+' · post #'+id+' · FREE REVIEW · no payment'+(title?' · '+String(title).slice(0,40):''))
        :('🚨 DELETE PAYMENT REQUEST · requester @'+userName+' · publisher @'+(ownerName||'?')+' · post #'+id+' · $5 · method '+payProvider+' · PAYMENT CLAIMED / PENDING'+(title?' · '+String(title).slice(0,40):''));
      var removeSent=false;
      var lastErr='';
      var savedRequestId='';
      try{closePinRequestProgress()}catch(e){}
      toast(isRights?'Sending rights review request…':'Sending delete request…');
      try{
        try{
          var rr=await cfCreateRequest({
            kind:'remove_request',
            postId:id,
            user:userName,
            amount:amount,
            coins:0,
            provider:isRights?'rights':payProvider,
            label:label,
            payload:{message:removeMsg,post_id:String(id),product:isRights?'Rights remove':'Delete post',reason:kind,publisher:ownerName,requester:userName,payment:isRights?'none':'$5',provider:isRights?'rights':payProvider,status:statusLabel,paidWithFc:false,auto_delete:false,thumb_url:thumbUrl||'',account_type:(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'anonymous':'registered'},
            message:removeMsg
          });
          if(rr){
            removeSent=true;
            savedRequestId=String(rr.id||rr.request_id||'');
          }
        }catch(e){lastErr=(e&&e.message)||lastErr;console.warn('remove request',e)}
        try{
          await notifyAdminPayment({
            kind:'remove_request',
            postId:id,
            user:userName,
            amount:amount,
            label:label,
            message:removeMsg
          });
          removeSent=true;
        }catch(e){lastErr=(e&&e.message)||lastErr;console.warn('remove notif',e)}
        if(!removeSent){
          try{
            var alt=await sendAdminSiteRequest('remove_request', id, userName, removeMsg);
            if(alt&&alt.ok) removeSent=true;
          }catch(e){lastErr=(e&&e.message)||lastErr}
        }
        if(removeSent){
          try{
            var req2=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
            req2=req2.map(function(x){
              if(String(x.id)===String(id) && String(x.user||x.requester||'').toLowerCase()===String(userName).toLowerCase()){
                if(savedRequestId) x.requestId=savedRequestId;
                x.status=statusLabel;
                x.provider=isRights?'rights':payProvider;
              }
              return x;
            });
            localStorage.setItem('rs_remove_req',JSON.stringify(req2.slice(0,60)));
          }catch(e){}
          // Clear legacy post-id dismissals so a fresh payment claim reappears for admin.
          try{
            var dd=dismissedSet('rs_remove_dismissed').filter(function(x){return normalizeAdminPostId(x)!==normalizeAdminPostId(id)});
            localStorage.setItem('rs_remove_dismissed',JSON.stringify(dd.slice(-200)));
          }catch(e){}
          closeModals();
          toast(isRights?'Rights request sent ✓ Admin will review (no payment).':'Remove request sent ✓ Admin will verify payment. Post stays public until approved.');
          return true;
        }
        toast('Could not send the remove request. Please try again.');
        console.warn('remove request failed', lastErr);
        return false;
      }finally{
        __removeRequestLocks[lockKey]=false;
      }
    }
    async function confirmRemovePaid(){
      return submitRemoveRequest({
        kind:'paid',
        postId:window.__removePostId||currentDetailId,
        provider:window.__removePayProvider||'throne/paypal'
      });
    }
    async function confirmRemoveRights(){
      return submitRemoveRequest({kind:'rights',postId:window.__removePostId||currentDetailId});
    }
    window.confirmRemoveRights=confirmRemoveRights;
    window.submitRemoveRequest=submitRemoveRequest;

    /* —— Content removal request (public intake + admin permanent delete) —— */
    var FREE_REMOVAL_REASON_LABELS={
      posted_without_consent:'Published without my consent',
      intimate_without_permission:'Non-consensual intimate content',
      blackmail_extortion:'Blackmail or extortion',
      harassment_threats:'Harassment or intimidation',
      other_privacy:'Other'
    };
    var FREE_REMOVAL_STATUS_LABELS={
      pending:'Pending',
      under_review:'Under review',
      approved:'Under review',
      cleanup_pending:'Under review',
      completed:'Resolved',
      resolved:'Resolved',
      rejected:'Rejected'
    };
    function freeRemovalStatusLabel(st){
      st=String(st||'pending');
      return FREE_REMOVAL_STATUS_LABELS[st]||st;
    }
    function freeRemovalContentType(post){
      try{
        if(!post) return '';
        if(typeof isVideoPost==='function' && isVideoPost(post)) return 'video';
        var media=[];
        try{media=typeof postMediaList==='function'?postMediaList(post):[]}catch(eM){media=[]}
        if(media && media.length) return 'photo';
        if(post.image || (post.images&&post.images.length)) return 'photo';
        return 'text';
      }catch(e){return ''}
    }
    function freeRemovalCtaHtml(opts){
      opts=opts||{};
      var privacy=!!(opts.privacy||opts.footer);
      var cls='free-removal-cta report-post-link'+(opts.compact?' frc-compact':'')+(privacy?' frc-privacy frc-footer':'');
      var postAttr=opts.postId?(' data-post-id="'+String(opts.postId).replace(/"/g,'')+'"'):'';
      var label=privacy?'Request content removal':'Report / Request removal';
      var ico=privacy?'':('<span class="frc-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/></svg></span>');
      return '<button type="button" class="'+cls+'"'+postAttr+' onclick="openFreeRemovalForm(this.getAttribute(\'data-post-id\')||null)">'
        +ico
        +'<span class="frc-title">'+label+'</span>'
        +'</button>';
    }
    window.freeRemovalCtaHtml=freeRemovalCtaHtml;
    function mountFreeRemovalSlots(){
      // Only under Privacy & Security — never global footers, explore, games, or nav.
      try{
        var legal=document.getElementById('legal-free-removal-slot');
        if(legal && !legal.querySelector('.free-removal-cta')){
          legal.innerHTML='<div style="margin-top:8px;font-size:12px;color:#9a9aa3">Blackmail, harassment, or non-consensual content: '
            +freeRemovalCtaHtml({privacy:true})+'</div>';
        }
      }catch(e){}
      try{
        var foot=document.getElementById('site-free-removal-slot');
        if(foot) foot.innerHTML='';
      }catch(e){}
    }
    function openFreeRemovalForm(postId){
      try{closeModals()}catch(e){}
      var m=document.getElementById('free-removal-modal');
      if(!m){toast('Report form unavailable');return}
      var wrap=document.getElementById('free-removal-form-wrap');
      var conf=document.getElementById('free-removal-confirm');
      if(wrap) wrap.style.display='block';
      if(conf) conf.style.display='none';
      try{setFreeRemovalError('')}catch(e){}
      var urlEl=document.getElementById('fr-content-url');
      var emailEl=document.getElementById('fr-email');
      var reasonEl=document.getElementById('fr-reason');
      var infoEl=document.getElementById('fr-info');
      var hp=document.getElementById('fr-website');
      if(emailEl) emailEl.value='';
      if(reasonEl) reasonEl.value='';
      if(infoEl) infoEl.value='';
      if(hp) hp.value='';
      var pid=postId||window.__removePostId||currentDetailId||'';
      var post=null;
      try{if(pid&&typeof findPostAnywhere==='function') post=findPostAnywhere(pid)}catch(e){}
      if(urlEl){
        if(pid) urlEl.value=(location.origin||'https://www.ruinexpose.com')+'/post/'+encodeURIComponent(String(pid));
        else urlEl.value='';
      }
      window.__freeRemovalPostId=pid||'';
      window.__freeRemovalAuthorId=post&&post.user?String(post.user):'';
      window.__freeRemovalContentType=freeRemovalContentType(post);
      m.classList.add('show');
      m.style.display='flex';
      try{urlEl&&urlEl.focus()}catch(e){}
    }
    window.openFreeRemovalForm=openFreeRemovalForm;
    function setFreeRemovalError(text){
      var el=document.getElementById('free-removal-error');
      if(!el){ if(text) toast(text); return; }
      if(!text){ el.style.display='none'; el.textContent=''; return; }
      el.style.display='block';
      el.textContent=text;
    }
    async function submitFreeRemovalForm(){
      var btn=document.getElementById('btn-free-removal-submit');
      if(btn && btn.disabled) return;
      if(window.__freeRemovalSubmitting) return;
      var contentUrl=String((document.getElementById('fr-content-url')||{}).value||'').trim();
      var email=String((document.getElementById('fr-email')||{}).value||'').trim();
      var reason=String((document.getElementById('fr-reason')||{}).value||'').trim();
      var info=String((document.getElementById('fr-info')||{}).value||'').trim();
      var website=String((document.getElementById('fr-website')||{}).value||'').trim();
      setFreeRemovalError('');
      if(!contentUrl){setFreeRemovalError('Content URL is required.');toast('Content URL is required.');return}
      // Email is OPTIONAL — only validate format when the user typed something.
      if(email && email.indexOf('@')<0){setFreeRemovalError('Email is invalid. Leave it blank or enter a valid address.');toast('Email is invalid.');return}
      if(!reason){setFreeRemovalError('Select a reason for reporting.');toast('Select a reason.');return}
      // Prevent accidental duplicate submits of the same URL within 2 minutes.
      try{
        var dupKey=String(contentUrl).toLowerCase()+'|'+String(reason);
        var last=window.__freeRemovalLastOk;
        if(last && last.key===dupKey && (Date.now()-last.at)<120000){
          var wrapDup=document.getElementById('free-removal-form-wrap');
          var confDup=document.getElementById('free-removal-confirm');
          var msgDup=document.getElementById('free-removal-confirm-msg');
          if(msgDup) msgDup.textContent=last.message||'Your request has been received. Our team will review it.';
          if(wrapDup) wrapDup.style.display='none';
          if(confDup) confDup.style.display='block';
          toast('Report already submitted');
          return;
        }
      }catch(eDup){}
      window.__freeRemovalSubmitting=true;
      if(btn){btn.disabled=true;btn.textContent='Submitting…'}
      try{
        var reporter='';
        try{reporter=String((currentUser&&currentUser.name)||coinUserId()||getAnonSessionId()||'')}catch(eR){}
        var idemKey='';
        try{
          if(window.crypto&&crypto.randomUUID) idemKey=crypto.randomUUID();
          else idemKey='fr_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10);
        }catch(eId){idemKey='fr_'+Date.now().toString(36)}
        var r=await fetchWithTimeout('/api/removal-request',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            action:'submit',
            content_url:contentUrl,
            contact_email:email||'',
            reason:reason,
            additional_info:info,
            post_id:window.__freeRemovalPostId||'',
            author_id:window.__freeRemovalAuthorId||'',
            content_type:window.__freeRemovalContentType||'',
            reporter_id:reporter||'',
            website:website,
            idempotency_key:idemKey
          }),
          cache:'no-store'
        },25000);
        var j=await r.json().catch(function(){return{}});
        if(!r.ok||!j||!j.ok){
          var errEn=(j&&(j.message||j.error))||'Could not submit your report. Please try again.';
          if(j&&j.error==='persist_failed') errEn=j.message||'Could not save your report. Please try again.';
          try{console.error('[removal-request] submit failed', j||{status:r.status})}catch(eLog){}
          setFreeRemovalError(errEn);
          toast(errEn);
          return;
        }
        var okMsg=(j&&j.message)||'Your request has been received. Our team will review it.';
        try{
          window.__freeRemovalLastOk={
            key:String(contentUrl).toLowerCase()+'|'+String(reason),
            at:Date.now(),
            id:j.id||j.public_id||'',
            message:okMsg
          };
        }catch(eOk){}
        var wrap=document.getElementById('free-removal-form-wrap');
        var conf=document.getElementById('free-removal-confirm');
        var msg=document.getElementById('free-removal-confirm-msg');
        if(msg) msg.textContent=okMsg;
        if(wrap) wrap.style.display='none';
        if(conf) conf.style.display='block';
      }catch(e){
        var netErr='Network error. Your details were kept — please try again.';
        try{console.error('[removal-request] network error', e)}catch(eLog2){}
        setFreeRemovalError(netErr);
        toast(netErr);
      }finally{
        window.__freeRemovalSubmitting=false;
        if(btn){btn.disabled=false;btn.textContent='Submit report'}
      }
    }
    window.submitFreeRemovalForm=submitFreeRemovalForm;
    function setupFreeRemovalUi(){
      mountFreeRemovalSlots();
      var m=document.getElementById('free-removal-modal');
      if(m) m.onclick=function(e){if(e.target===m)closeModals()};
      var x=document.getElementById('btn-free-removal-x');
      if(x) x.onclick=closeModals;
      var c=document.getElementById('btn-free-removal-cancel');
      if(c) c.onclick=closeModals;
      var d=document.getElementById('btn-free-removal-done');
      if(d) d.onclick=closeModals;
      var s=document.getElementById('btn-free-removal-submit');
      if(s) s.onclick=function(){submitFreeRemovalForm()};
    }
    async function adminFreeRemovalAuthHeaders(){
      var token='';
      try{token=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
      if(!token){
        try{token=await cfAdminLogin()}catch(e){token=''}
      }
      if(!token) throw new Error('Admin login required');
      return {Authorization:'Bearer '+token,'Content-Type':'application/json'};
    }
    async function adminFreeRemovalApi(body){
      var headers=await adminFreeRemovalAuthHeaders();
      var r=await fetchWithTimeout('/api/removal-request',{
        method:'POST',headers:headers,body:JSON.stringify(body||{}),cache:'no-store'
      },55000);
      var j=await r.json().catch(function(){return{}});
      if(r.status===401){
        try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
        headers=await adminFreeRemovalAuthHeaders();
        r=await fetchWithTimeout('/api/removal-request',{
          method:'POST',headers:headers,body:JSON.stringify(body||{}),cache:'no-store'
        },55000);
        j=await r.json().catch(function(){return{}});
      }
      if(!r.ok||(j&&j.ok===false&&!j.status)) throw new Error((j&&j.error)||('HTTP '+r.status));
      return j;
    }
    function mapSbContentRemovalReport(rep){
      if(!rep) return null;
      var payload={};
      try{payload=JSON.parse(String(rep.reason||'{}'))}catch(e){return null}
      if(!payload||payload.type!=='content_removal') return null;
      return {
        id:payload.cf_request_id||payload.public_id||('RPT-'+rep.id),
        public_id:payload.public_id||String(rep.id),
        content_url:payload.content_url||'',
        contact_email:payload.contact_email||null,
        reason:payload.reason||'other_privacy',
        additional_info:payload.additional_info||'',
        post_id:String(payload.post_id||rep.post_id||''),
        status:payload.status||'pending',
        priority:Number(payload.priority||0)||0,
        created_at:payload.created_at||rep.created_at,
        storage:'reports'
      };
    }
    async function loadFreeRemovalsFromReports(){
      if(!window.sb) return [];
      try{
        var rn=await sb.from('reports').select('*').eq('from_user','content_removal').order('created_at',{ascending:false}).limit(80);
        return (rn.data||[]).map(mapSbContentRemovalReport).filter(Boolean);
      }catch(e){return []}
    }
    async function renderAdminFreeRemovals(){
      var box=document.getElementById('admin-free-removal-list');
      var detail=document.getElementById('admin-free-removal-detail');
      if(detail){detail.style.display='none';detail.innerHTML=''}
      if(!box) return;
      box.innerHTML='<div class="empty">Loading Removal Requests…</div>';
      try{
        var rows=[];
        var apiOk=false;
        try{
          var headers=await adminFreeRemovalAuthHeaders();
          var r=await fetchWithTimeout('/api/removal-request?status=open&limit=80',{headers:headers,cache:'no-store'},12000);
          var j=await r.json().catch(function(){return{}});
          if(r.ok&&j&&j.ok&&Array.isArray(j.requests)){
            rows=j.requests;
            apiOk=true;
          }
        }catch(eApi){}
        // Durable fallback: public.reports always holds content_removal rows.
        if(!apiOk||!rows.length){
          var mirrored=await loadFreeRemovalsFromReports();
          if(mirrored.length){
            var open=mirrored.filter(function(x){
              return ['pending','under_review','approved','cleanup_pending'].indexOf(String(x.status||'pending'))>=0;
            });
            if(!apiOk) rows=open;
            else if(!rows.length) rows=open;
          }
        }
        if(!apiOk&&!rows.length){
          box.innerHTML='<div class="empty">Could not load requests<br><span style="font-size:12px">Admin auth or network error</span></div>';
          return;
        }
        setAdminBadge('ab-freeremoval', rows.length);
        if(!rows.length){
          box.innerHTML='<div class="empty">No open Removal Requests<br><span style="font-size:12px">Public “Report / Request removal” submissions appear here.</span></div>';
          return;
        }
        box.innerHTML=rows.map(function(row){
          var reason=FREE_REMOVAL_REASON_LABELS[row.reason]||row.reason||'';
          var pri=Number(row.priority||0)>=70?'<span class="admin-fr-priority">PRIORITY</span>':'';
          var when=(typeof formatAdminBogotaDateTime==='function')
            ? formatAdminBogotaDateTime(row.created_at)
            : (row.created_at?new Date(row.created_at).toLocaleString():'');
          var st=freeRemovalStatusLabel(row.status||row.status_label||'pending');
          var idAttr=JSON.stringify(String(row.id));
          var stClass=(row.status==='rejected'?'bad':(row.status==='completed'||row.status==='resolved'?'ok':'pending'));
          var pubUrl=String(row.content_url||'').trim();
          var pubHref=pubUrl||'#';
          return '<div class="admin-card admin-fr-card" data-fr-id="'+esc(String(row.id))+'">'
            +'<div style="font-weight:900">Request #'+esc(String(row.id))+pri
            +' <span class="admin-status '+stClass+'">'+esc(st)+'</span></div>'
            +'<div class="admin-fr-meta">Arrived (Colombia): <b style="color:#ddd">'+esc(when||'—')+'</b></div>'
            +'<div class="admin-fr-meta">Reason: '+esc(reason)+'</div>'
            +'<div class="admin-fr-meta">Publication: <a href="'+esc(pubHref)+'" target="_blank" rel="noopener noreferrer" style="color:#c4b5fd;font-weight:700;word-break:break-all">'+(esc(pubUrl?String(pubUrl).slice(0,110):'(no URL)'))+'</a></div>'
            +(row.additional_info?'<div class="admin-fr-meta">Additional: '+esc(String(row.additional_info).slice(0,160))+'</div>':'')
            +'<div class="admin-fr-meta">Email: <span class="admin-fr-email">'+esc(row.contact_email||'(not provided)')+'</span>'
            +(row.post_id?' · Post ID: #'+esc(String(row.post_id)):'')+'</div>'
            +'<div class="admin-actions" style="margin-top:8px">'
            +'<button class="btn btn-secondary btn-sm" type="button" onclick="openAdminFreeRemovalDetail('+idAttr+')">Open</button>'
            +(pubUrl?'<a class="btn btn-secondary btn-sm" href="'+esc(pubHref)+'" target="_blank" rel="noopener noreferrer" style="text-decoration:none;display:inline-flex;align-items:center">Open publication</a>':'')
            +(row.post_id?'<button class="btn btn-ghost btn-sm" type="button" onclick="openDetail('+JSON.stringify(String(row.post_id))+')">View in app</button>':'')
            +'</div></div>';
        }).join('');
        try{
          if(!window.__frPollTimer){
            window.__frPollTimer=setInterval(function(){
              try{
                if(window.__adminSec==='freeremoval' && typeof isSiteAdmin==='function' && isSiteAdmin()){
                  renderAdminFreeRemovals();
                }
              }catch(eP){}
            },20000);
          }
        }catch(ePoll){}
      }catch(e){
        box.innerHTML='<div class="empty">Could not load Removal Requests<br><span style="font-size:12px">'+esc((e&&e.message)||'error')+'</span></div>';
      }
    }
    window.renderAdminFreeRemovals=renderAdminFreeRemovals;
    async function openAdminFreeRemovalDetail(id){
      var detail=document.getElementById('admin-free-removal-detail');
      if(!detail) return;
      detail.style.display='block';
      detail.innerHTML='<div class="empty">Loading request #'+esc(String(id))+'…</div>';
      try{
        var headers=await adminFreeRemovalAuthHeaders();
        var r=await fetchWithTimeout('/api/removal-request?id='+encodeURIComponent(String(id)),{headers:headers,cache:'no-store'},12000);
        var j=await r.json().catch(function(){return{}});
        if(!r.ok||!j||!j.ok||!j.request){
          detail.innerHTML='<div class="empty">'+esc((j&&(j.message||j.error))||'not found')+'</div>';
          return;
        }
        var row=j.request;
        var post=j.post;
        var keys=j.media_keys||row.media_keys||[];
        var remaining=row.remaining_keys||[];
        var reason=FREE_REMOVAL_REASON_LABELS[row.reason]||row.reason||'';
        var del=row.deletion_result&&typeof row.deletion_result==='object'?row.deletion_result:{};
        var idLit=JSON.stringify(String(row.id));
        var stLabel=freeRemovalStatusLabel(row.status_label||row.status||'pending');
        var pubUrl=String(row.content_url||'').trim();
        detail.innerHTML='<div class="admin-card">'
          +'<strong>Request #'+esc(String(row.id))+'</strong>'
          +'<div class="admin-fr-meta">Status: <b>'+esc(stLabel)+'</b></div>'
          +'<div class="admin-fr-meta">Arrived (Colombia): <b style="color:#ddd">'+esc((typeof formatAdminBogotaDateTime==='function'?formatAdminBogotaDateTime(row.created_at):'')||(row.created_at?new Date(row.created_at).toLocaleString():'—'))+'</b></div>'
          +'<div class="admin-fr-meta">Public ID: '+esc(String(row.public_id||''))+'</div>'
          +'<div class="admin-fr-meta">Publication URL: '+(pubUrl
            ?('<a href="'+esc(pubUrl)+'" target="_blank" rel="noopener noreferrer" style="color:#c4b5fd;font-weight:700;word-break:break-all">'+esc(pubUrl)+'</a>')
            :'—')+'</div>'
          +'<div class="admin-fr-meta">Contact email: <span class="admin-fr-email">'+esc(row.contact_email||'(not provided)')+'</span></div>'
          +'<div class="admin-fr-meta">Reason: '+esc(reason)+'</div>'
          +'<div class="admin-fr-meta">Additional information: '+esc(row.additional_info||'—')+'</div>'
          +'<div class="admin-fr-meta">Post ID: '+(row.post_id?('#'+esc(String(row.post_id))+(post?' · @'+esc(post.username||'')+' · '+esc(String(post.title||'').slice(0,60)):' · not found in DB')):'not identified')+'</div>'
          +'<p style="font-size:12px;color:#fbbf24;margin:10px 0 0;line-height:1.4">Manual removal only — open the publication link, review evidence, then delete the post yourself. No automatic deletion from this panel.</p>'
          +(row.admin_notes?'<div class="admin-fr-meta">Notes:<br><pre style="white-space:pre-wrap;font-size:11px;color:#ccc;margin:4px 0 0">'+esc(row.admin_notes)+'</pre></div>':'')
          +'<div class="form-group" style="margin-top:10px"><label>Internal note</label><textarea id="fr-admin-note" rows="2" placeholder="Admin note…"></textarea></div>'
          +'<div class="admin-actions">'
          +(pubUrl?'<a class="btn btn-primary btn-sm" href="'+esc(pubUrl)+'" target="_blank" rel="noopener noreferrer" style="text-decoration:none">Open publication</a>':'')
          +(row.post_id?'<button class="btn btn-secondary btn-sm" type="button" onclick="openDetail('+JSON.stringify(String(row.post_id))+')">View in app</button>':'')
          +'<button class="btn btn-secondary btn-sm" type="button" onclick=\'adminFreeRemovalAction("add_note",'+idLit+')\'>Save note</button>'
          +'<button class="btn btn-secondary btn-sm" type="button" onclick=\'adminFreeRemovalAction("update_status",'+idLit+',"under_review")\'>Under review</button>'
          +'<button class="btn btn-secondary btn-sm" type="button" onclick=\'adminFreeRemovalAction("update_status",'+idLit+',"resolved")\'>Mark resolved</button>'
          +'<button class="btn btn-ghost btn-sm" type="button" onclick=\'adminFreeRemovalAction("reject",'+idLit+')\'>Reject</button>'
          +'</div></div>';
        try{detail.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}
      }catch(e){
        detail.innerHTML='<div class="empty">'+esc((e&&e.message)||'error')+'</div>';
      }
    }
    window.openAdminFreeRemovalDetail=openAdminFreeRemovalDetail;
    async function adminFreeRemovalAction(action, id, status){
      try{
        // Manual workflow only — never trigger automatic post deletion from the admin UI.
        if(action==='approve_delete'||action==='retry_cleanup'||action==='process_cleanup_queue'){
          toast('Automatic deletion is disabled. Open the publication link and remove it manually.');
          return;
        }
        var body={action:action,id:id};
        if(action==='update_status') body.status=status||'under_review';
        if(action==='add_note'||action==='reject'){
          var noteEl=document.getElementById('fr-admin-note');
          body.note=noteEl?String(noteEl.value||''):'';
        }
        await adminFreeRemovalApi(body);
        if(action==='reject') toast('Request rejected');
        else if(action==='update_status'&&(status==='resolved'||status==='completed')) toast('Marked resolved (manual)');
        else toast('Updated');
        await renderAdminFreeRemovals();
        if(action!=='reject') await openAdminFreeRemovalDetail(id);
        try{refreshAdminBadges()}catch(e){}
      }catch(e){
        toast((e&&e.message)||'Action failed');
      }
    }
    window.adminFreeRemovalAction=adminFreeRemovalAction;
    async function adminFreeRemovalProcessQueue(){
      try{
        toast('Processing cleanup queue…');
        var j=await adminFreeRemovalApi({action:'process_cleanup_queue'});
        toast('Processed '+(j.processed||0)+' cleanup job(s)');
        await renderAdminFreeRemovals();
      }catch(e){toast((e&&e.message)||'Queue failed')}
    }
    window.adminFreeRemovalProcessQueue=adminFreeRemovalProcessQueue;

    async function adminGamesRequestAuthHeaders(){
      var token='';
      try{token=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
      if(!token){
        try{token=await cfAdminLogin()}catch(e){token=''}
      }
      if(!token) throw new Error('Admin login required');
      return {Authorization:'Bearer '+token,'Content-Type':'application/json'};
    }
    async function renderAdminGamesRequests(){
      var box=document.getElementById('admin-games-request-list');
      if(!box) return;
      box.innerHTML='<div class="empty">Loading Games Requests…</div>';
      try{
        var filterEl=document.getElementById('admin-gamesreq-filter');
        var status=filterEl?String(filterEl.value||'pending'):'pending';
        var headers=await adminGamesRequestAuthHeaders();
        var r=await fetchWithTimeout('/api/game-pack-request?status='+encodeURIComponent(status)+'&limit=80',{
          headers:headers,cache:'no-store'
        },12000);
        var j=await r.json().catch(function(){return{}});
        var rows=(j&&j.ok&&Array.isArray(j.requests))?j.requests:[];
        if(!r.ok||!j||!j.ok){
          // Fallback: durable reports + legacy notifications
          rows=[];
          if(window.sb){
            try{
              var rr=await sb.from('reports').select('*').eq('from_user','game_pack_request').order('created_at',{ascending:false}).limit(80);
              (rr.data||[]).forEach(function(rep){
                try{
                  var p=JSON.parse(String(rep.reason||'{}'));
                  if(!p||p.type!=='game_pack_request') return;
                  rows.push({
                    id:p.request_id||('GPR-'+rep.id),
                    request_id:p.request_id||('GPR-'+rep.id),
                    username:p.username||p.user||p.user_id||'',
                    user_id:p.user_id||p.user||'',
                    game:p.game||'roulette',
                    game_name:p.game_name||'',
                    package:p.package||'10 plays',
                    uses:p.uses||10,
                    provider:p.provider||'external',
                    amount:p.amount||'$5',
                    status:p.status||'pending',
                    created_at:p.created_at||rep.created_at
                  });
                }catch(eR){}
              });
            }catch(eSb){}
          }
          if(status!=='all'){
            rows=rows.filter(function(x){return String(x.status||'pending')===status||(status==='pending'&&!x.status)});
          }
        }
        var pendingN=rows.filter(function(x){return String(x.status||'pending')==='pending'}).length;
        if(status==='pending') setAdminBadge('ab-gamesreq', rows.length);
        else setAdminBadge('ab-gamesreq', pendingN);
        if(!rows.length){
          box.innerHTML='<div class="empty">No Games Requests'+(status&&status!=='all'?' ('+esc(status)+')':'')+'<br><span style="font-size:12px">PayPal / Throne “I\'ve Paid — Claim” requests appear here. Coins purchases do not.</span></div>';
          return;
        }
        box.innerHTML=rows.map(function(row){
          var game=String(row.game||'roulette');
          var gMeta=gamePackLabel(game);
          var when=(typeof formatAdminBogotaDateTime==='function')
            ? formatAdminBogotaDateTime(row.created_at)
            : (row.created_at?new Date(row.created_at).toLocaleString():'');
          var st=String(row.status||'pending');
          var stClass=st==='approved'?'ok':(st==='rejected'?'bad':'pending');
          var u=row.username||row.user_id||'?';
          var rid=String(row.request_id||row.id||'');
          var safeReq=JSON.stringify(rid);
          var safeUser=JSON.stringify(String(u));
          var safeGame=JSON.stringify(game);
          return '<div class="admin-card" data-gpr-id="'+esc(rid)+'">'
            +'<div style="font-weight:900">#'+esc(rid)
            +' <span class="admin-status '+stClass+'">'+esc(st.toUpperCase())+'</span></div>'
            +'<div class="admin-fr-meta">User: <b>@'+esc(u)+'</b>'+(row.user_id&&row.user_id!==u?' · ID '+esc(String(row.user_id)):'')+'</div>'
            +'<div class="admin-fr-meta">Game: '+esc(row.game_name||gMeta.name)+' · Package: '+esc(row.package||('10 '+gMeta.unit))+' · Attempts: '+esc(String(row.uses||10))+'</div>'
            +'<div class="admin-fr-meta">Payment: '+esc(row.provider||'external')+' · '+esc(row.amount||'$5')+'</div>'
            +'<div class="admin-fr-meta">Arrived (Colombia): <b style="color:#f5c518">'+esc(when||'—')+'</b></div>'
            +(st==='approved'&&row.approved_by?'<div class="admin-fr-meta">Approved by '+esc(row.approved_by)+(row.approved_at?' · '+esc(formatAdminBogotaDateTime(row.approved_at)):'')+'</div>':'')
            +(st==='rejected'&&row.rejected_by?'<div class="admin-fr-meta">Rejected by '+esc(row.rejected_by)+'</div>':'')
            +(st==='pending'
              ?('<div class="admin-actions" style="margin-top:8px">'
                +'<button class="btn btn-primary btn-sm" type="button" onclick=\'approveAdminGamesRequest('+safeReq+','+safeUser+','+safeGame+')\'>APPROVE</button>'
                +'<button class="btn btn-danger btn-sm" type="button" onclick=\'rejectAdminGamesRequest('+safeReq+','+safeUser+','+safeGame+')\'>REJECT</button>'
                +'</div>')
              :'')
            +'</div>';
        }).join('');
        try{
          if(!window.__gpPollTimer){
            window.__gpPollTimer=setInterval(function(){
              try{
                if(window.__adminSec==='gamesreq' && typeof isSiteAdmin==='function' && isSiteAdmin()){
                  renderAdminGamesRequests();
                }
              }catch(eP){}
            },20000);
          }
        }catch(ePoll){}
      }catch(e){
        box.innerHTML='<div class="empty">Could not load Games Requests<br><span style="font-size:12px">'+esc((e&&e.message)||'error')+'</span></div>';
      }
    }
    window.renderAdminGamesRequests=renderAdminGamesRequests;
    async function approveAdminGamesRequest(requestId, username, game){
      try{
        var headers=await adminGamesRequestAuthHeaders();
        var r=await fetchWithTimeout('/api/game-pack-request',{
          method:'POST',headers:headers,
          body:JSON.stringify({
            action:'approve',
            request_id:requestId,
            user:username,
            game:game||'roulette',
            admin_user:(currentUser&&currentUser.name)||'admin'
          }),
          cache:'no-store'
        },20000);
        var j=await r.json().catch(function(){return{}});
        if(!r.ok||!j||!j.ok){
          toast((j&&(j.message||j.error))||'Approve failed');
          return;
        }
        if(j.reused) toast('Already approved — no extra attempts granted');
        else toast('APPROVED · +'+(j.spins_granted||10)+' attempts → @'+username);
        await renderAdminGamesRequests();
        try{refreshAdminBadges()}catch(e){}
      }catch(e){toast((e&&e.message)||'Approve failed')}
    }
    async function rejectAdminGamesRequest(requestId, username, game){
      try{
        var headers=await adminGamesRequestAuthHeaders();
        var r=await fetchWithTimeout('/api/game-pack-request',{
          method:'POST',headers:headers,
          body:JSON.stringify({
            action:'reject',
            request_id:requestId,
            user:username,
            game:game||'roulette',
            admin_user:(currentUser&&currentUser.name)||'admin'
          }),
          cache:'no-store'
        },15000);
        var j=await r.json().catch(function(){return{}});
        if(!r.ok||!j||!j.ok){
          toast((j&&(j.message||j.error))||'Reject failed');
          return;
        }
        toast('REJECTED · no attempts granted');
        await renderAdminGamesRequests();
        try{refreshAdminBadges()}catch(e){}
      }catch(e){toast((e&&e.message)||'Reject failed')}
    }
    window.approveAdminGamesRequest=approveAdminGamesRequest;
    window.rejectAdminGamesRequest=rejectAdminGamesRequest;

    async function remindRemovePayment(id, username){
      if(!username){toast('No user');return}
      var msg='⚠️ Your post #'+id+' is still public. Pay 10 Coins (or Throne/PayPal $5) to be deleted or your photos stay online and the days will keep increasing.';
      try{
        await pushNotif(username,'admin','remove_reminder',id,msg);
        toast('Reminder sent to @'+username);
      }catch(e){toast('Could not send reminder')}
    }
    async function remindPinPayment(id, username){
      if(!username){toast('No user');return}
      var msg='You haven\'t finished paying, @'+username+'. Pay now to pin your photos in first place and get more humiliation and views.';
      try{
        await pushNotif(username,'admin','pin_reminder',id,msg);
        toast('Pin reminder sent to @'+username);
      }catch(e){toast('Could not send reminder')}
    }
    async function remindPrintPayment(username){
      if(!username){toast('No user');return}
      var msg='You requested a public print but payment is missing. Pay $40 on Throne to get approved: https://throne.com/mastersan/item/01F215C1-ABE2-4A81-A582-49A7AFCA9C9E';
      try{await pushNotif(username,'admin','print_reminder',null,msg);toast('Print reminder sent to @'+username)}
      catch(e){toast('Could not send reminder')}
    }
    async function remindRoulettePayment(username){
      if(!username){toast('No user');return}
      var msg='Pay 10 Coins to unlock 10 spins of humiliating tasks on the roulette. Or buy Coins first.';
      try{
        await pushNotif(username,'admin','roulette_reminder',null,msg);
        toast('Roulette reminder sent to @'+username);
      }catch(e){toast('Could not send reminder')}
    }
    
    var FEATURE_URL=(typeof THRONE_PACK_99!=='undefined'?THRONE_PACK_99:'https://throne.com/mastersan/item/d7ae9529-3014-4403-954b-69a47d289e02');
    var PREMIUM_URL=FEATURE_URL;
    var PREMIUM_PRICE='';
    
    function stripHomePin(){
      try{
        ['btn-open-premium','home-pin','pin-home'].forEach(function(id){
          var el=document.getElementById(id); if(el) el.remove();
        });
        document.querySelectorAll('.premium-entry,[data-home-pin]').forEach(function(el){el.remove()});
        document.querySelectorAll('.tasks-entry, .banner + div, #panel-feed .tasks-entry').forEach(function(el){
          var s=el.querySelector('strong');
          if(!s) return;
          var tx=(s.textContent||'').trim().toLowerCase();
          if(tx==='pin' || tx.indexOf('pin on top')===0 || tx==='premium pin') el.remove();
        });
      }catch(e){}
    }
    try{stripHomePin()}catch(e){}
    setTimeout(function(){try{stripHomePin()}catch(e){}},400);
    function openPremium(){
      try{stripHomePin()}catch(e){}
      toast('Open a post → Pin (10 Coins)');
      return;
      var html='<div style="padding:8px 0 12px">'
        +'<div style="font-size:11px;letter-spacing:2px;color:var(--orange);font-weight:800;margin-bottom:6px">PIN</div>'
        +'<div style="font-size:26px;font-weight:900;margin-bottom:8px;line-height:1.1">Pin on top — 10 Coins</div>'
        +'<p style="color:var(--text);font-size:15px;line-height:1.45;margin-bottom:10px;font-weight:700">Your post stays first in the feed for 48 hours.</p>'
        +'<button class="btn btn-primary" type="button" style="width:100%;margin-bottom:8px;padding:14px;font-weight:800;background:#f5c518;color:#000" id="btn-premium-fc">Pin — 10 Coins</button>'
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:8px" onclick="document.getElementById(\'premium-modal\').style.display=\'none\';openCoinShop()">Buy Coins</button>'
        +'<button class="btn btn-ghost btn-sm" type="button" style="width:100%;margin-bottom:8px" onclick="navigator.clipboard.writeText(\'135nMgiNWpSniDT7X9bhrJYGEA71N245V9\');toast(\'Bitcoin address copied\')">Copy Bitcoin address</button>'
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:8px;border-radius:14px;padding:14px;font-weight:800" id="btn-premium-paid">I paid — notify admin</button>'
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:8px;border-radius:14px;padding:13px;font-weight:700" id="btn-premium-post">Go publish the post to pin</button>'
        +'<p style="color:var(--muted);font-size:12px;line-height:1.4;margin:0 0 10px">Pay → publish (or pick an existing post) → tap I paid. Admin pins it 48h.</p>'
        +'<button class="btn btn-ghost" type="button" style="width:100%" id="btn-premium-cancel">Close</button>'
        +'</div>';
      var ov=document.getElementById('premium-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='premium-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:5000;display:flex;align-items:flex-end;justify-content:center;padding:16px';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<div style="background:var(--card);border:1px solid var(--border);border-radius:18px 18px 0 0;width:100%;max-width:480px;padding:18px 16px calc(18px + env(safe-area-inset-bottom))">'+html+'</div>';
      ov.style.display='flex';
      ov.onclick=function(e){if(e.target===ov)ov.style.display='none'};
      var c=document.getElementById('btn-premium-cancel');
      if(c)c.onclick=function(){ov.style.display='none'};
      var p=document.getElementById('btn-premium-post');
      if(p)p.onclick=function(){ov.style.display='none';try{setExposurePostMode()}catch(e){};showPanel('post')};
      var fc=document.getElementById('btn-premium-fc');
      if(fc)fc.onclick=async function(){
        var mine=(posts||[]).filter(function(p){return p.user===currentUser.name});
        if(!mine.length){toast('Publish a post first');ov.style.display='none';try{setExposurePostMode()}catch(e){};showPanel('post');return}
        await pinWithCoins(mine[0].id);
        ov.style.display='none';
      };
      var paid=document.getElementById('btn-premium-paid');
      if(paid)paid.onclick=async function(){
        var user=(currentUser&&currentUser.name)||'guest';
        try{
          await notifyAdminPayment({kind:'feature_request',user:user,amount:'$10',label:'PREMIUM PIN',message:'📌 PREMIUM PIN $10 — @'+user+' paid/requested 48h pin. Verify and pin their latest post.'});
          toast('Sent to admin. Pin goes on after verify.');
        }catch(e){toast('Could not notify admin')}
      };
    }
    window.openPremium=openPremium;
    function openBoost(){var m=document.getElementById('boost-modal');if(m)m.style.display='block'}
    function closeBoost(){var m=document.getElementById('boost-modal');if(m)m.style.display='none';try{localStorage.setItem('rs_boost_seen',String(Date.now()))}catch(e){}}
    window.openBoost=openBoost;window.closeBoost=closeBoost;
    window.__seenOpens=0;
    function maybeSoftPaywall(post){
      try{
        if(localStorage.getItem('rs_boost_hide')==='1')return;
        window.__seenOpens=(window.__seenOpens||0)+1;
        if(window.__seenOpens!==3)return;
        var v=displayViews((post&&post.views)||0);
        var ov=document.getElementById('soft-pay-modal');
        if(!ov){
          ov=document.createElement('div');
          ov.id='soft-pay-modal';
          ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:8600;display:flex;align-items:flex-end;justify-content:center;padding:16px';
          document.body.appendChild(ov);
        }
        ov.innerHTML='<div style="width:100%;max-width:400px;background:#121214;border:1px solid rgba(255,106,0,.35);border-radius:18px;padding:16px">'
          +'<div style="font-size:13px;color:#ffb35c;font-weight:800;margin-bottom:6px">'+v+' people saw posts like this</div>'
          +'<div style="font-size:18px;font-weight:900;margin-bottom:8px">Pin yours 48h at the top</div>'
          +'<p style="color:#bbb;font-size:13px;line-height:1.4;margin:0 0 12px">10 Coins inside the site. Cash on Throne costs more.</p>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:#ff6a00;color:#111;font-weight:900;border:0;padding:13px;border-radius:12px" onclick="document.getElementById(\'soft-pay-modal\').style.display=\'none\';openCoinShop()">Get coins</button>'
          +'<button type="button" class="btn btn-ghost" style="width:100%" onclick="document.getElementById(\'soft-pay-modal\').style.display=\'none\';try{localStorage.setItem(\'rs_boost_hide\',\'1\')}catch(e){}">Keep watching</button>'
          +'</div>';
        ov.style.display='flex';
        ov.onclick=function(e){if(e.target===ov)ov.style.display='none'};
      }catch(e){}
    }
    function paintPinCoinsPayButton(btn, cost){
      if(!btn) return;
      cost=Number(cost)||((typeof FC_COSTS!=='undefined'&&FC_COSTS.pin)||10);
      btn.classList.add('btn-remove-fc-pay');
      btn.style.display='block';
      btn.disabled=false;
      btn.removeAttribute('aria-busy');
      btn.style.background='';
      btn.style.color='';
      btn.style.border='';
      btn.innerHTML='<span class="pay-row" style="justify-content:center">'
        +'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="flex-shrink:0">'
        +'<ellipse cx="12" cy="17.2" rx="7" ry="2.3" fill="rgba(255,255,255,.35)"/>'
        +'<ellipse cx="12" cy="13.6" rx="7" ry="2.3" fill="rgba(255,255,255,.55)"/>'
        +'<ellipse cx="12" cy="10" rx="7" ry="2.3" fill="#fff"/>'
        +'</svg>'
        +'<span class="rm-fc-pay-label"><span class="rm-fc-pay-title">Pay '+cost+' Coins</span>'
        +'<span class="rm-fc-pay-sub">Pin immediately · 48h</span></span></span>';
      btn.setAttribute('onclick','pinWithCoinsFromModal()');
    }
    function setPinModalExternalPay(show){
      try{
        var throne=document.getElementById('btn-pin-throne');
        var paypal=document.getElementById('btn-pin-paypal');
        var paid=document.getElementById('btn-pin-paid');
        var disp=show?'block':'none';
        if(throne) throne.style.display=disp;
        if(paypal) paypal.style.display=disp;
        if(paid) paid.style.display=disp;
      }catch(e){}
    }
    function showPinRequestStatus(postId){
      try{
        var el=document.getElementById('pin-request-status');
        if(!el) return;
        var key=String(postId||window.__pinPostId||'');
        var pending=false;
        try{
          var featLocal=JSON.parse(localStorage.getItem('rs_feature_req')||'[]')||[];
          pending=featLocal.some(function(x){return String(x.id)===key && (!x.status || /pending|claim/i.test(String(x.status||'')))});
        }catch(e){}
        if(pending){
          el.style.display='block';
          el.textContent='Pin request pending admin verification for post #'+key+'. Not pinned yet.';
        }else{
          el.style.display='none';
          el.textContent='';
        }
      }catch(e){}
    }
    function openPinModal(id){
      // Mirror Delete: guests may open Pin and claim $5 → pin_payment_request.
      // Coins still require a registered account (blocked on click / spendFagCoins).
      id=id||(typeof currentDetailId!=='undefined'?currentDetailId:null);
      if(!id){toast('Open the post first');return false}
      try{
        if(!currentUser||!currentUser.name||(typeof isAnonymousAccount==='function'&&isAnonymousAccount())){
          try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e2){}
        }
      }catch(e){}
      window.__pinPostId=id;
      window.__pinPayProvider=window.__pinPayProvider||'';
      var pinCost=(typeof FC_COSTS!=='undefined' && FC_COSTS.pin)||10;
      var post=null;
      try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!post) try{post=(posts||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      var already=false;
      try{already=!!(typeof isFeatured==='function'&&isFeatured(post))}catch(e){}
      var title=document.querySelector('#pin-modal h3');
      var pEl=document.querySelector('#pin-modal > .modal > p');
      var balLab=document.getElementById('pin-balance-label');
      var lab=document.getElementById('pin-post-id-label');
      var fc=document.getElementById('btn-pin-fc');
      var paid=document.getElementById('btn-pin-paid');
      var buy=document.getElementById('btn-pin-buycoins');
      if(lab) lab.textContent=String(id||'—');
      if(title) title.textContent=already?('Renew pin · '+pinCost+' Coins or $5'):('Pin · '+pinCost+' Coins or $5');
      if(pEl){
        pEl.innerHTML=already
          ?('This post is already on Spotlight. Add another 48h with <strong style="color:#f5c518">'+pinCost+' Coins</strong> immediately, or PayPal / Throne <strong style="color:#f5c518">$5</strong> after <strong>I paid</strong> (admin verifies).')
          :('Paid pin · <strong style="color:#f5c518">'+pinCost+' Coins</strong> pins it immediately for 48h. PayPal / Throne <strong style="color:#f5c518">$5</strong> needs admin verification after you tap <strong>I paid</strong>.');
      }
      if(balLab){balLab.style.display='none';balLab.textContent=''}
      if(paid){paid.style.display='block';paid.disabled=false;paid.textContent='I paid $5 — pending admin verification'}
      paintPinCoinsPayButton(fc, pinCost);
      setPinModalExternalPay(true);
      if(buy) buy.style.display='none';
      try{
        var stBox=document.getElementById('pin-request-status');
        if(stBox){stBox.style.display='none';stBox.textContent=''}
      }catch(e){}
      var modal=document.getElementById('pin-modal');
      if(modal){modal.style.display='';modal.classList.add('show')}
      try{showPinRequestStatus(id)}catch(e){}
      (async function(){
        var isAnon=false;
        try{
          isAnon=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())
            || !(typeof isRegistered==='function'&&isRegistered());
        }catch(e){isAnon=true}
        var bal=Number(window.__fcLast||0)||0;
        var balOk=!!window.__fcBalOk;
        if(!isAnon){
          try{
            var loaded=await loadFagBalance();
            if(loaded!=null && Number(loaded)===Number(loaded)){
              bal=Number(loaded)||0;
              balOk=!!window.__fcBalOk || bal>0 || balOk;
            }
          }catch(e){}
        }else{
          bal=0;
          balOk=true;
        }
        if(balLab){
          if(isAnon){
            balLab.style.display='block';
            balLab.textContent='Guest session · pay $5 directly (no account required). Coins require a registered account.';
          }else if(!balOk && bal<=0){
            balLab.style.display='block';
            balLab.innerHTML='Checking your Coins balance…';
          }else{
            balLab.style.display='block';
            balLab.innerHTML='Your balance: <strong style="color:#fff">'+bal+' Coins</strong>'+(bal>=pinCost?' · enough to pin now.':' · need '+pinCost+' Coins, or pay $5 below.');
          }
        }
        paintPinCoinsPayButton(fc, pinCost);
        if(isAnon){
          if(buy) buy.style.display='none';
        }else if(!balOk || bal>=pinCost){
          if(buy) buy.style.display='none';
        }else{
          if(buy) buy.style.display='block';
        }
      })();
      return true;
    }
    window.openPinModal=openPinModal;
    async function requestPinAction(id){
      return openPinModal(id);
    }
    window.requestPinAction=requestPinAction;
    async function pinWithCoinsFromModal(){
      var id=window.__pinPostId||(typeof currentDetailId!=='undefined'?currentDetailId:null);
      if(!id){toast('Open the post first');return false}
      var isAnon=false;
      try{
        isAnon=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())
          || !(typeof isRegistered==='function'&&isRegistered());
      }catch(e){isAnon=true}
      if(isAnon){
        toast('Coins require a registered account. Pay $5 below, or sign in.');
        return false;
      }
      var ok=await pinWithCoins(id);
      if(ok){try{closeModals()}catch(e){}}
      return ok;
    }
    window.pinWithCoinsFromModal=pinWithCoinsFromModal;
    async function pinWithCoins(id){
      var cost=(typeof FC_COSTS!=='undefined' && FC_COSTS.pin)||10;
      var isAnon=false;
      try{
        isAnon=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())
          || !(typeof isRegistered==='function'&&isRegistered());
      }catch(e){isAnon=true}
      if(isAnon){
        toast('Coins require a registered account. Pay $5 below, or sign in.');
        return false;
      }
      var balPre=Number(window.__fcLast||0)||0;
      var balReliable=!!window.__fcBalOk;
      try{
        var loadedPin=await loadFagBalance();
        if(loadedPin!=null && Number(loadedPin)===Number(loadedPin)){
          balPre=Number(loadedPin)||0;
          balReliable=!!window.__fcBalOk || balPre>0 || balReliable;
        }
      }catch(e){}
      // Only block locally on a reliable low reading — backend verifies DB truth before reject.
      if(balReliable && balPre<cost){
        try{openNeedCoins({cost:cost,why:'pin',action:'pin'})}catch(e){try{openCoinShop()}catch(err){}}
        return false;
      }
      payProgress(true,'Pin · '+cost+' Coins','Charging coins…',25);
      var ok=await spendFagCoins('pin', String(id));
      if(!ok){payProgress(false);return false}
      payProgress(true,'Pin · '+cost+' Coins','Pinning on the site…',70);
      var pinDone=false;
      setTimeout(function(){if(!pinDone){payProgress(true,'Pinned','Closing…',100);setTimeout(function(){payProgress(false)},600)}},8000);
      try{document.getElementById('feature-modal').style.display='none'}catch(e){}
      try{closeModals()}catch(e){}
      var until=Date.now()+48*60*60*1000;
      try{setLocalFeatured(id, until)}catch(e){}
      var src=(posts||[]).find(function(p){return String(p.id)===String(id)});
      if(!src) try{src=(normalFeedPosts||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      if(!src) try{src=(window.__gallery||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      if(src){src.featuredUntil=until;try{saveFeaturedSnap(src,until)}catch(e){}}
      try{(posts||[]).forEach(function(p){if(String(p.id)===String(id))p.featuredUntil=until})}catch(e){}
      try{authorizePinGrant(id, 120000)}catch(e){}
      try{await Promise.race([adminPin(id,true), new Promise(function(r){setTimeout(r,4000)})])}catch(e){}
      try{
        if(typeof ensureFeedPost==='function'){
          var p=await ensureFeedPost(id);
          if(p){p.featuredUntil=until;try{saveFeaturedSnap(p,until)}catch(e){}var i=(posts||[]).findIndex(function(x){return String(x.id)===String(id)});if(i<0)posts.unshift(p);else posts[i].featuredUntil=until;}
        }
      }catch(e){}
      try{showPanel('feed');renderPosts();var sl=document.getElementById('featured-slot');if(sl)sl.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}
      pinDone=true;
      payProgress(true,'Pinned 48h','Visible on top for everyone',100);
      setTimeout(function(){payProgress(false)},700);
      toast('Pinned · −'+cost+' Coins');
      return true;
    }
    window.pinWithCoins=pinWithCoins;
    var __pinRequestLocks = {};
    function pinRequestProgress(step, text, detail){
      var ov=document.getElementById('pin-request-progress');
      if(!ov){
        ov=document.createElement('div');
        ov.id='pin-request-progress';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px';
        document.body.appendChild(ov);
      }
      var pct=Math.max(0,Math.min(100,Number(step)||0));
      ov.innerHTML='<div style="width:100%;max-width:390px;background:var(--card);border:1px solid var(--border);border-radius:18px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.45);text-align:center">'
        +'<div style="font-size:20px;font-weight:900;margin-bottom:8px">'+esc(detail||'📌 Pin request')+'</div>'
        +'<div style="font-size:14px;color:var(--muted);margin-bottom:16px">'+esc(text||'Sending request…')+'</div>'
        +'<div style="height:10px;background:#222;border-radius:999px;overflow:hidden;border:1px solid #333"><div style="height:100%;width:'+pct+'%;background:linear-gradient(90deg,#4c1d95,#7c3aed);transition:width .35s ease"></div></div>'
        +'<div style="font-size:12px;color:var(--muted);margin-top:10px">'+pct+'% · Please wait and do not press the button again.</div>'
        +'</div>';
      ov.style.display='flex';
    }
    function closePinRequestProgress(){try{var ov=document.getElementById('pin-request-progress');if(ov)ov.remove()}catch(e){}}
    async function confirmPinPaid(id){
      id=id||window.__pinPostId||(typeof currentDetailId!=='undefined'?currentDetailId:null);
      if(!id){toast('Open the post first');return}
      var key=String(id);
      try{
        if(typeof ensureAnonIdentity==='function' && (!currentUser||!currentUser.name||(typeof isAnonymousAccount==='function'&&isAnonymousAccount()))){
          try{await ensureAnonIdentity(false)}catch(e){}
        }
      }catch(e){}
      var user=typeof resolveRemoveRequesterId==='function'?resolveRemoveRequesterId():((currentUser&&currentUser.name)||'anon');
      user=String(user||'anon').replace(/^@/,'')||'anon';
      if(!user || user==='guest' || user==='anon'){
        toast('Could not start a guest session. Try again.');
        return;
      }
      if(__pinRequestLocks[key]){toast('Your pin request is already being sent. Please wait.');return}
      // Block duplicate pending pin claims for the same post + requester (mirrors Delete).
      try{
        var existingPin=JSON.parse(localStorage.getItem('rs_feature_req')||'[]')||[];
        var dupPin=existingPin.find(function(x){
          return String(x.id)===key
            && String(x.user||x.requester||'').toLowerCase()===String(user).toLowerCase()
            && /pending|claim/i.test(String(x.status||'pending'));
        });
        if(dupPin){
          toast('You already have a pending pin request for this post. Wait for admin review.');
          try{showPinRequestStatus(key)}catch(e){}
          return;
        }
      }catch(e){}
      __pinRequestLocks[key]=true;
      var btn=null;
      try{
        btn=document.getElementById('btn-pin-paid')||document.querySelector('#feature-modal button[onclick*="confirmPinPaid"]');
        if(btn){btn.disabled=true;btn.style.opacity='.55';btn.textContent='⏳ Sending…'}
      }catch(e){}
      function inlineStatus(pct,text,detail){
        try{
          var el=document.getElementById('pin-request-status');
          if(!el)return;
          el.style.display='block';
          el.innerHTML='<div style="font-size:12px;font-weight:900;letter-spacing:.4px;color:#c4b5fd;margin-bottom:7px">REQUEST PROGRESS</div><div style="font-size:13px;font-weight:800;margin-bottom:8px;color:#fff">'+esc(text||'Processing…')+'</div><div style="height:7px;background:#1b1b1f;border-radius:999px;overflow:hidden"><div style="height:100%;width:'+Math.max(0,Math.min(100,pct))+'%;background:linear-gradient(90deg,#7c3aed,#f5c518);transition:width .3s"></div></div><div style="font-size:11px;color:var(--muted);margin-top:7px">'+Math.round(pct)+'%'+(detail?' · '+esc(detail):'')+'</div>';
        }catch(e){}
      }
      var provider=String(window.__pinPayProvider||'throne/paypal').toLowerCase().trim()||'throne/paypal';
      var msg='🚨 PIN REQUEST · @'+user+' · post #'+key+' · $5 · 48h · '+provider+' · pending admin verify (do not pin twice)';
      var pinThumb='';
      try{
        var pinPost=typeof findPostAnywhere==='function'?findPostAnywhere(key):null;
        if(!pinPost) try{pinPost=(posts||[]).find(function(p){return String(p.id)===key})}catch(e2){}
        pinThumb=typeof adminFirstImageFromRow==='function'?adminFirstImageFromRow(pinPost):((pinPost&&(pinPost.image||(pinPost.images&&pinPost.images[0])))||'');
      }catch(e){}
      try{
        var featLocal=JSON.parse(localStorage.getItem('rs_feature_req')||'[]')||[];
        featLocal=featLocal.filter(function(x){
          return !(normalizeAdminPostId(x.id)===normalizeAdminPostId(key)
            && String(x.user||x.requester||'').toLowerCase()===String(user).toLowerCase());
        });
        featLocal.unshift({id:key,user:user,requester:user,title:'Pin',amount:'$5',at:Date.now(),status:'PAYMENT CLAIMED / PENDING',provider:provider,thumb:pinThumb||''});
        localStorage.setItem('rs_feature_req',JSON.stringify(featLocal.slice(0,30)));
      }catch(e){}
      try{
        inlineStatus(15,'Notifying admin…','Do not close this window');
        var notifOk=false, reqOk=false, req=null, lastErr='';
        try{
          await notifyAdminPayment({kind:'pin_payment_request',postId:key,user:user,amount:'$5',label:'PIN',message:msg});
          notifOk=true;
        }catch(e){lastErr=(e&&e.message)||lastErr}
        inlineStatus(45,'Creating pin request…','Saving for admin review');
        try{
          // Soft-check CF post — do not hard-fail mobile "Load failed" on workers.dev
          try{
            var check=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(key),{cache:'no-store'}, 8000);
            if(!check.ok) console.warn('CF post check', check.status);
          }catch(e){console.warn('CF post check',e)}
          req=await cfCreateRequest({kind:'pin_payment_request',postId:key,user:user,amount:'$5',coins:0,provider:provider,label:'PIN',payload:{message:msg,post_id:key,product:'Pin',duration:'48 hours',thumb_url:pinThumb||'',provider:provider},message:msg});
          if(req&&(req.id||(req._channels&&(req._channels.request||req._channels.notifs)))) reqOk=true;
        }catch(e){lastErr=(e&&e.message)||lastErr;console.warn('pin request',e)}
        if(!reqOk && !notifOk){
          try{
            var alt=await sendAdminSiteRequest('pin_payment_request', key, user, msg);
            if(alt&&alt.ok) notifOk=true;
          }catch(e){lastErr=(e&&e.message)||lastErr}
        }
        if(!(reqOk||notifOk)) throw new Error(lastErr||'Could not send request');
        inlineStatus(100,'Request sent','Pending admin verification');
        try{showPinRequestStatus(key)}catch(e){}
        try{
          var paidBtn=document.getElementById('btn-pin-paid');
          if(paidBtn){paidBtn.disabled=true;paidBtn.textContent='✓ Request sent — pending'}
        }catch(e){}
        try{var m=document.getElementById('feature-modal');if(m){var b=m.querySelector('button[onclick*="confirmPinPaid"]');if(b){b.disabled=true;b.textContent='✓ Request sent'}}}catch(e){}
        toast('Pin request sent ✓ Pending admin verification — not pinned yet.');
        return req||{ok:true,notified:notifOk};
      }catch(e){inlineStatus(100,'Could not send request',(e&&e.message)||'Cloudflare error');toast((e&&e.message)||'Could not send request')}finally{__pinRequestLocks[key]=false;try{if(btn){btn.disabled=true;btn.style.opacity='.7'}}catch(e){}}
    }
    window.confirmPinPaid=confirmPinPaid;

    window.__pinPublishPhotos=[];
    function openPinPublish(){
      var ov=document.getElementById('pin-publish-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='pin-publish-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:90;padding:16px;overflow:auto';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<div style="max-width:440px;margin:24px auto;background:var(--card);border:1px solid var(--border);border-radius:18px;padding:16px">'
        +'<div style="font-size:18px;font-weight:800;margin-bottom:6px">Pay to pin a photo</div>'
        +'<p style="font-size:13px;color:var(--muted);line-height:1.45;margin:0 0 12px">Send photo + text. Admin reviews it. If accepted it is pinned at the top of the site for 48h — it does not go out as a normal post first.</p>'
        +'<label style="font-size:12px;color:var(--muted)">Name / @</label>'
        +'<input id="pinp-name" type="text" placeholder="@username" style="width:100%;margin:4px 0 10px;padding:10px;border-radius:10px;border:1px solid var(--border);background:#111;color:#fff"/>'
        +'<label style="font-size:12px;color:var(--muted)">Title</label>'
        +'<input id="pinp-title" type="text" placeholder="Short title" style="width:100%;margin:4px 0 10px;padding:10px;border-radius:10px;border:1px solid var(--border);background:#111;color:#fff"/>'
        +'<label style="font-size:12px;color:var(--muted)">Description</label>'
        +'<textarea id="pinp-desc" rows="3" placeholder="What should people see" style="width:100%;margin:4px 0 10px;padding:10px;border-radius:10px;border:1px solid var(--border);background:#111;color:#fff"></textarea>'
        +'<label style="font-size:12px;color:var(--muted)">Photos (1–4)</label>'
        +'<input id="pinp-files" type="file" accept="image/*" multiple style="width:100%;margin:4px 0 8px"/>'
        +'<div id="pinp-preview" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px"></div>'
        +'<div style="font-size:13px;margin-bottom:10px">Price: <strong style="color:#f5c518">10 Coins · 48 hours</strong> <span style="color:var(--muted)">(coins only)</span></div>'
        +'<button class="btn btn-primary" type="button" style="width:100%;margin-bottom:8px;background:#f5c518;color:#000;font-weight:800" onclick="payPinPublishCoins()">Pay 10 Coins + send request</button>'
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:8px" onclick="closePinPublish();openCoinShop()">Buy Coins</button>'
        +'<button class="btn btn-ghost" type="button" style="width:100%" onclick="closePinPublish()">Cancel</button></div>';
      ov.style.display='block';
      ov.onclick=function(e){if(e.target===ov)closePinPublish()};
      var inp=document.getElementById('pinp-files');
      if(inp) inp.onchange=function(e){
        var files=[].slice.call(e.target.files||[]).slice(0,4);
        window.__pinPublishPhotos=[];
        var box=document.getElementById('pinp-preview');
        if(box) box.innerHTML='';
        files.forEach(function(f){
          var r=new FileReader();
          r.onload=function(){
            window.__pinPublishPhotos.push(r.result);
            if(box) box.innerHTML=window.__pinPublishPhotos.map(function(src){return '<img src="'+src+'" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px"/>'}).join('');
          };
          r.readAsDataURL(f);
        });
      };
      try{
        var n=document.getElementById('pinp-name');
        if(n && currentUser && currentUser.name) n.value='@'+currentUser.name;
      }catch(e){}
    }
    function closePinPublish(){
      var ov=document.getElementById('pin-publish-modal');
      if(ov) ov.style.display='none';
    }
    window.openPinPublish=openPinPublish;
    window.closePinPublish=closePinPublish;
    async function payPinPublishCoins(){
      var ok=await spendFagCoins('pin','pin-publish');
      if(!ok){toast('Buy Coins first');try{openCoinShop()}catch(e){}return}
      submitPinPublish(false);
    }
    window.payPinPublishCoins=payPinPublishCoins;
    async function submitPinPublish(paidOutside){
      var name=(document.getElementById('pinp-name')&&document.getElementById('pinp-name').value||'').trim();
      var title=(document.getElementById('pinp-title')&&document.getElementById('pinp-title').value||'').trim();
      var desc=(document.getElementById('pinp-desc')&&document.getElementById('pinp-desc').value||'').trim();
      var photos=window.__pinPublishPhotos||[];
      if(!photos.length){toast('Add at least one photo');return}
      if(!desc && !title){toast('Add a title or description');return}
      if(!name) name=(currentUser&&currentUser.name)||'anon';
      toast('Uploading…');
      var urls=[];
      for(var i=0;i<photos.length;i++){
        var dataUrl=photos[i];
        try{if(typeof compressDataUrl==='function') dataUrl=await compressDataUrl(dataUrl,1100,180000,0.7)}catch(e){}
        var url=null;
        try{url=await uploadPePublicUrl(dataUrl,i)}catch(e){}
        if(!url && typeof uploadPostPhotos==='function'){
          try{var up=await uploadPostPhotos([dataUrl]);url=up&&up[0]}catch(e){}
        }
        if(url) urls.push(url);
      }
      if(!urls.length){toast('Upload failed');return}
      var author=(currentUser&&currentUser.name)||name.replace(/^@/,'');
      var req={id:'pinp_'+Date.now(),name:name,title:title||'Pin request',desc:desc,photos:urls,author:author,paid:!!paidOutside,at:Date.now(),status:'pending'};
      try{
        var arr=JSON.parse(localStorage.getItem('rs_pin_publish_req')||'[]')||[];
        arr.unshift(req);
        localStorage.setItem('rs_pin_publish_req',JSON.stringify(arr.slice(0,40)));
      }catch(e){}
      var payload=JSON.stringify({name:name,title:req.title,desc:desc,photos:urls,author:author,paid:req.paid});
      if(sb){
        try{
          var targets=['admin','MasterSan','mastersan','mastersan01'];
          for(var ti=0;ti<targets.length;ti++){
            try{
              await sb.from('notifications').insert({
                to_username:targets[ti],
                from_username:author,
                type:'pin_publish_request',
                post_id:null,
                message:payload,
                created_at:new Date().toISOString(),
                read:false
              });
            }catch(e){}
          }
        }catch(e){}
        try{
          await sb.from('posts').insert({
            username:author,
            title:'PIN REQUEST',
            description:(name+' · '+req.title+' · '+desc).slice(0,500),
            tags:['pin_request'],
            image_url:urls.length===1?urls[0]:JSON.stringify(urls),
            expires_at:null,
            views:0,likes_count:0
          });
        }catch(e){}
      }
      try{notifyAdminPayment({kind:'pin_publish',user:author,amount:paidOutside?'$10 / 10 Coins':'10 Coins',label:'PIN PUBLISH',message:'📌 PIN PUBLISH REQUEST · @'+author+' · '+req.title+' · '+desc+' · photos '+urls.length+' · Approve to pin at top'})}catch(e){}
      try{pingAdminMail('RS PIN PUBLISH @'+author, name+' · '+req.title+' · '+desc+' · '+urls.join(' '))}catch(e){}
      closePinPublish();
      toast('Request sent. Admin will pin it at the top if approved.');
    }
    window.submitPinPublish=submitPinPublish;
    async function approvePinPublish(id){
      if(typeof isSiteAdmin==='function' && !isSiteAdmin()){
        toast('Admin login required');
        return;
      }
      id=String(id);
      var found=null;
      try{
        var arr=JSON.parse(localStorage.getItem('rs_pin_publish_req')||'[]')||[];
        found=arr.find(function(x){return String(x.id)===id})||null;
      }catch(e){}
      if(!found && window.__pinPublishAdminCache){
        found=window.__pinPublishAdminCache.find(function(x){return String(x.id)===id})||null;
      }
      if(!found){toast('Request not found');return}
      var photos=(found.photos||[]).filter(Boolean);
      if(!photos.length){toast('No photos');return}
      var until=Date.now()+48*60*60*1000;
      var author=found.author||found.name||'anon';
      var title=found.title||'Pinned';
      var desc=found.desc||'';
      var newId=null;
      if(sb){
        try{
          var ins=await sb.from('posts').insert({
            username:author,
            title:title,
            description:desc,
            tags:['pinned','featured','normal_feed'],
            image_url:photos.length===1?photos[0]:JSON.stringify(photos),
            expires_at:null,
            featured_until:new Date(until).toISOString(),
            views:0,likes_count:0,
            created_at:new Date().toISOString()
          }).select('id').maybeSingle();
          if(ins&&ins.data&&ins.data.id) newId=ins.data.id;
        }catch(e){console.warn(e)}
      }
      if(!newId) newId='pin_'+Date.now();
      var post={id:newId,user:author,title:title,desc:desc,tags:['pinned','featured','normal_feed'],image:photos[0],images:photos,created:Date.now(),expires:0,views:0,likes:0,featuredUntil:until,_kind:'wall'};
      posts=posts||[];
      posts.unshift(post);
      try{setLocalFeatured(newId,until)}catch(e){}
      try{saveFeaturedSnap(post,until)}catch(e){}
      try{authorizePinGrant(newId, 120000)}catch(e){}
      try{await adminPin(newId,true)}catch(e){}
      try{
        var left=(JSON.parse(localStorage.getItem('rs_pin_publish_req')||'[]')||[]).filter(function(x){return String(x.id)!==id});
        localStorage.setItem('rs_pin_publish_req',JSON.stringify(left));
      }catch(e){}
      try{
        var d=JSON.parse(localStorage.getItem('rs_pin_publish_dismissed')||'[]')||[];
        d.push(id); localStorage.setItem('rs_pin_publish_dismissed',JSON.stringify(d.slice(-150)));
      }catch(e){}
      try{if(found.fromPost && sb) await sb.from('posts').delete().eq('id',found.fromPost)}catch(e){}
      try{showPanel('feed');renderPosts()}catch(e){}
      toast('Pinned at the top');
      try{renderAdminPins()}catch(e){}
    }
    window.approvePinPublish=approvePinPublish;
    function dismissPinPublish(id){
      try{
        var d=JSON.parse(localStorage.getItem('rs_pin_publish_dismissed')||'[]')||[];
        d.push(String(id)); localStorage.setItem('rs_pin_publish_dismissed',JSON.stringify(d.slice(-150)));
      }catch(e){}
      try{renderAdminPins()}catch(e){}
    }
    window.dismissPinPublish=dismissPinPublish;



    function openFeature(id){
      var post=(posts||[]).find(function(p){return String(p.id)===String(id)});
      if(!post) try{post=(normalFeedPosts||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      if(!post) try{post=(window.myGalleryPosts||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      if(!post) try{post=getFeaturedSnaps()[String(id)]}catch(e){}
      if(!post) try{post=(window.__videoCache||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      if(!post) try{
        var mem=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        post=mem.find(function(p){return String(p.id)===String(id)});
        if(post){posts=posts||[];posts.unshift(post)}
      }catch(e){}
      if(!post){toast('Post not loaded');return}
      // Same dual-pay modal as Delete: 10 Coins immediate OR $5 external + I paid.
      try{openPinModal(id)}catch(e){try{requestPinAction(id)}catch(err){}}
    }
    window.openFeature=openFeature;

    function postShareUrl(id){
      return typeof postPermalink==='function'?postPermalink(id):(siteOrigin()+'/post/'+encodeURIComponent(String(id)));
    }
    function shareHookFor(post){
      // Must match on-page alias (shortDisplayUser → @SubN). Never put anon_* in share text.
      var rawWho=(post&&post.user)?String(post.user).replace(/^@/,'').trim():'';
      var shownWho=(typeof shortDisplayUser==='function')?shortDisplayUser(rawWho):rawWho;
      if(!shownWho || /^anon[_:]/i.test(shownWho) || shownWho==='anon' || shownWho==='guest') shownWho='Sub…';
      var who=shownWho?('@'+shownWho):'this sub';
      var tags=(post&&post.tags)||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      var title=String((post&&post.title)||'').replace(/\s+/g,' ').trim();
      var vid=!!(post&&(post._kind==='video'||post.video||(tags||[]).indexOf('video')>=0||(typeof isVideoUrl==='function'&&isVideoUrl(post.image||post.media_url||''))));
      var idCard=!!((tags||[]).some(function(t){return /id|pea|card/i.test(String(t))}) || /id|pea/i.test(title));
      var timed=!!(post&&post.expires&&Number(post.expires)>Date.now());
      var pinned=!!(post&&post.featuredUntil&&Number(post.featuredUntil)>Date.now());
      var lines;
      if(vid){
        lines=[
          'Press play. '+who+' is on camera and it is already public.',
          who+' filmed this. Screenshot it before they pay to hide.',
          'New clip. '+who+' cannot take this back for free.',
          'Watch '+who+' get ruined on camera. Link below.'
        ];
      }else if(idCard){
        lines=[
          'Name + face. '+who+' filed an ID on RuiningSubs.',
          'ID unlocked. Screenshot '+who+' before they pay to delete.',
          who+' put real info on the board. Open it.',
          'This ID is public. '+who+' wanted it seen.'
        ];
      }else if(pinned){
        lines=[
          'Pinned at the top. The whole site sees '+who+' first.',
          who+' paid to stay on Spotlight. Look while it lasts.',
          'Featured pig: '+who+'. Don’t scroll past this.',
          who+' bought the top of the feed. Open it.'
        ];
      }else if(timed){
        lines=[
          'Timer running. '+who+' disappears if nobody extends.',
          'Open it before zero. '+who+' is live right now.',
          who+' is on a countdown. Watch or it’s gone.',
          'Clock is eating '+who+'. Share it before they hide.'
        ];
      }else{
        lines=[
          who+' is public. They can pay to delete — or you share this.',
          'Caught. '+who+' is on the board. Open the link.',
          'Don’t scroll past '+who+'. Exposed and live.',
          'New drop: '+who+' on RuiningSubs. Send it around.'
        ];
      }
      var n=0;
      try{String(post&&post.id||'x').split('').forEach(function(ch){n+=ch.charCodeAt(0)})}catch(e){}
      var hook=lines[n%lines.length];
      if(title && title.length>3 && title.length<70 && !/exposed pig|ruining/i.test(title)){
        hook=title+' — '+hook;
      }
      return hook;
    }
    async function sharePost(id){
      var post=(posts||[]).find(function(p){return String(p.id)===String(id)});
      if(!post && typeof findPostAnywhere==='function')post=findPostAnywhere(id);
      var url=postShareUrl(id);
      // Resolve permanent SubN before composing text so share matches the post page alias.
      try{
        var uShare=String((post&&post.user)||'').replace(/^@/,'').trim();
        var anonRest='';
        if(/^anon[_:]/i.test(uShare)) anonRest=uShare.replace(/^anon[_:]?/i,'');
        else if(typeof isAnonymousAccountName==='function' && isAnonymousAccountName(uShare)){
          anonRest=uShare.replace(/^anon[_:]?/i,'');
        }
        if(anonRest && anonRest.length>=8 && typeof ensureAnonSubNumbers==='function'){
          await ensureAnonSubNumbers([anonRest]);
        }
      }catch(eShareMap){}
      var hook=shareHookFor(post);
      var img='';
      try{img=(post&&post.images&&post.images[0])||(post&&post.image)||''; if(Array.isArray(img))img=img[0]||''; img=String(img||''); if(img.indexOf('http')!==0)img=''}catch(e){img=''}
      var pack=hook+'\n'+url+'\n@ruiningsubscom';
      var shareData={title:'Ruining Subs',text:pack};
      if(navigator.share){
        try{
          await navigator.share(shareData);
          // Native share success must count — previously returned before reportDailyActivity.
          try{if(typeof reportDailyActivity==='function') reportDailyActivity('repost', String(id))}catch(eRepShare){}
          return;
        }
        catch(e){if(e&&e.name==='AbortError')return;}
      }
      try{if(typeof reportDailyActivity==='function') reportDailyActivity('repost', String(id))}catch(eRep){}
      try{
        if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(pack);toast('Hook + link copied');return;}
      }catch(e){}
      try{
        var ta=document.createElement('textarea');
        ta.value=pack;ta.style.position='fixed';ta.style.left='-9999px';ta.style.top='0';
        document.body.appendChild(ta);ta.focus();ta.select();document.execCommand('copy');ta.remove();toast('Hook + link copied');
      }catch(e){prompt('Copy this:',pack)}
    }

    function setAuthStatus(msg, kind){
      var el=document.getElementById('auth-status');
      if(!el){if(msg)toast(msg);return}
      if(!msg){el.style.display='none';el.textContent='';return}
      el.style.display='block';
      el.textContent=msg;
      if(kind==='ok'){el.style.background='rgba(52,199,89,.12)';el.style.borderColor='rgba(52,199,89,.4)';el.style.color='#34c759'}
      else if(kind==='err'){el.style.background='rgba(255,59,48,.12)';el.style.borderColor='rgba(255,59,48,.4)';el.style.color='#ff6b6b'}
      else {el.style.background='rgba(217,70,239,.12)';el.style.borderColor='rgba(124,58,237,.35)';el.style.color='#7c6ab5'}
    }

    async function doLogin(){
      if(window.__rs_login_busy) return;
      var emailEl=document.getElementById('login-email');
      var passEl=document.getElementById('login-password');
      var btn=document.getElementById('btn-login');
      var email=(emailEl&&emailEl.value||'').trim();
      var pass=(passEl&&passEl.value||'');
      if(!email||!pass){setAuthStatus('Enter email and password','err');return}
      if(!sb){setAuthStatus('Database offline','err');return}
      window.__rs_login_busy=true;
      if(btn){btn.disabled=true;btn.textContent='Signing in…'}
      setAuthStatus('Signing in…');
      try{
        var res=await sbAuthTimeout(sb.auth.signInWithPassword({email:email,password:pass}),20000);
        if(res.error){
          var lm=res.error.message||'Login failed';
          if(/timed out/i.test(lm)) lm='Login timed out. Check connection and try again.';
          else if(/invalid|credentials|password/i.test(lm)) lm='Wrong email or password.';
          setAuthStatus(lm,'err');
          return;
        }
        var session=(res.data&&res.data.session)||null;
        if(!(session&&session.user)){
          // Confirm real session — never trust signIn alone.
          var confirm=await sbAuthTimeout(sb.auth.getSession(),8000);
          session=confirm&&confirm.data&&confirm.data.session;
        }
        if(!(session&&session.user)){
          setAuthStatus('Could not confirm session. Try again.','err');
          return;
        }
        // Auth state first — never await DB inside onAuthStateChange; profile loads below.
        window.__rsAuthSessionOk=true;
        applyAuthFromSession(session,{quiet:true,skipHeavy:true});
        try{window.__rsAuthJustSignedIn=1}catch(eFlag){}
        try{if(typeof softDismissTelegram==='function') softDismissTelegram('login')}catch(eTg){}
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel){}
        if(await enforceCurrentAccount()===false)return;
        // Paint shell + toast BEFORE heavy network so nav stays live after sign-in.
        refreshProfileUI();
        syncAuthShell();
        try{if(typeof paintProfileRetention==='function') paintProfileRetention()}catch(ePaint){}
        var name=(currentUser&&currentUser.name)||'user';
        setAuthStatus('');
        toast('Signed in @'+name);
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel2){}
        // Isolated authenticated hydrate — must not freeze nav after "Signed in @…".
        setTimeout(function(){
          try{
            if(typeof scheduleAuthenticatedHydrate==='function'){
              scheduleAuthenticatedHydrate({reason:'login',force:true,delay:0});
            }
          }catch(eH){}
          // Optional one-shot user_id link — never await on the login path.
          Promise.resolve().then(async function(){
            try{
              if(!window.__rsProfilesUserIdDead){
                var aid=getPermanentAccountId();
                if(aid&&sb){
                  var up=await sb.from('profiles').update({user_id:aid}).eq('username',currentUser.name);
                  if(up&&up.error&&/user_id|42703|column/i.test(String(up.error.message||up.error.code||''))){
                    window.__rsProfilesUserIdDead=1;
                  }
                }
              }
            }catch(e){try{window.__rsProfilesUserIdDead=1}catch(e2){}}
            try{if(typeof loadUserSaves==='function') await loadUserSaves()}catch(e){}
          }).catch(function(){});
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel3){}
          try{if(typeof rsGestureClear==='function') rsGestureClear()}catch(eG){}
        },0);
        setTimeout(function(){ try{window.__rsAuthJustSignedIn=0}catch(e){} }, 15000);
        setTimeout(function(){
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel4){}
          try{if(typeof rsGestureClear==='function') rsGestureClear()}catch(eG2){}
        },450);
      }catch(e){
        setAuthStatus((e&&e.message)||'Login failed','err');
      }finally{
        window.__rs_login_busy=false;
        if(btn){btn.disabled=false;btn.textContent='Login'}
        // Failed or cancelled login must never leave a busy / overlay lock behind.
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eFin){}
      }
    }
    async function doRegister(){
      var username=((document.getElementById('reg-username')||{}).value||'').trim().replace(/[^a-zA-Z0-9_]/g,'').slice(0,20);
      var email=((document.getElementById('reg-email')||{}).value||'').trim();
      var pass=((document.getElementById('reg-password')||{}).value||'');
      if(!username||username.length<3){setAuthStatus('Username min 3','err');toast('Username min 3');return}
      if(isPermanentlyDeletedAccount(username)){
        setAuthStatus('This username is permanently closed','err');
        toast('Username permanently deleted — choose another');
        return;
      }
      if(!email||email.indexOf('@')<0){setAuthStatus('Enter a valid email','err');toast('Valid email');return}
      if(!pass||pass.length<6){setAuthStatus('Password min 6','err');toast('Password min 6');return}
      if(!sb){setAuthStatus('Database offline','err');toast('DB offline');return}
      var btn=document.getElementById('btn-register');
      if(btn){btn.disabled=true;btn.textContent='Creating…'}
      setAuthStatus('Step 1/3 — Creating account…');
      toast('Creating account…');
      try{
        try{
          var takenReg=await isUsernameTakenCI(username, null, null);
          if(takenReg&&takenReg.taken){
            setAuthStatus('Username already taken','err');
            toast('Username already taken');
            return;
          }
        }catch(eTaken){}
        var res=await sbAuthTimeout(sb.auth.signUp({email:email,password:pass,options:{data:{username:username}}}),20000);
        if(res.error){
          var em=res.error.message||'Register failed';
          if(/already|registered|exists/i.test(em)){
            em='This email is already registered. Use Login.';
            setAuthStatus(em,'err');
            toast(em);
            try{
              var le=document.getElementById('login-email');
              if(le)le.value=email;
              showAuth('login');
            }catch(e){}
            return;
          }
          setAuthStatus(em,'err');toast(em);return;
        }
        setAuthStatus('Step 2/3 — Setting up profile…');
        var prevAnon='';
        try{prevAnon=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'')}catch(e){}
        var prevName='';
        try{prevName=String((currentUser&&currentUser.name)||localStorage.getItem('rs_uid')||'')}catch(e){}
        currentUser={name:username,role:'user',email:email,account_type:'registered',anonymous_user_id:prevAnon||null};
        localStorage.setItem('rs_uid',username);
        localStorage.setItem('rs_role','user');
        localStorage.setItem('rs_email',email);
        try{await sb.from('profiles').upsert({username:username,xp:0,updated_at:new Date().toISOString()})}catch(e){}
        setUserXp(0);
        // Link anonymous history → registered account (coins, identity map, server record).
        try{
          if(prevAnon){
            localStorage.setItem('rs_linked_anon', prevAnon);
            fetch('/api/game-play',{
              method:'POST',
              headers:{'Content-Type':'application/json'},
              credentials:'include',
              body:JSON.stringify({action:'link_anon',anon_id:prevAnon,registered_user:username})
            }).catch(function(){});
          }
          if(prevName && prevName!==username && (isAnonymousAccountName(prevName) || String(prevName).indexOf('anon_')===0)){
            try{await migrateCoinsOnRename(prevName, username)}catch(eM){}
            try{
              var alias=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
              alias[prevName]=username;
              localStorage.setItem('rs_wallet_alias', JSON.stringify(alias));
            }catch(eA){}
          }
        }catch(eL){}
        setAuthStatus('Step 3/3 — Almost done…');
        refreshProfileUI();
        updateProfilePanel();
        try{hideAllPostsGuestInvite()}catch(e){}
        try{closeAllPostsGuestModal()}catch(e){}
        var resumeAllPosts=false;
        try{
          resumeAllPosts=window.__afterAuthReturn==='allposts_publish' || sessionStorage.getItem('rs_after_auth_return')==='allposts_publish';
          window.__afterAuthReturn=null;
          sessionStorage.removeItem('rs_after_auth_return');
        }catch(e){}
        if(res.data&&res.data.session){
          setAuthStatus('Account ready @'+username+' ✓','ok');
          toast('Account created @'+username+(prevAnon?' · anonymous history linked':''));
          if(resumeAllPosts){
            setTimeout(function(){
              try{openNormalPostComposer()}catch(e){}
            },350);
          }
        }else{
          setAuthStatus('Account created. You can login now.','ok');
          toast('Account created. You can login now.');
          showAuth('login');
        }
        setTimeout(function(){setAuthStatus('')},3000);
      }catch(e){
        setAuthStatus((e&&e.message)||'Register failed','err');
        toast(e.message||'Register failed');
      }finally{
        if(btn){btn.disabled=false;btn.textContent='Register'}
      }
    }
    
    async function doForgot(){
      if(window.__rs_forgot_busy) return;
      var email=((document.getElementById('forgot-email')||{}).value||'').trim();
      if(!email){
        var le=document.getElementById('login-email');
        email=(le&&le.value||'').trim();
      }
      if(!email||email.indexOf('@')<0){setAuthStatus('Enter your email','err');toast('Enter email');return}
      if(!sb){setAuthStatus('Database offline','err');toast('DB offline');return}
      var btn=document.getElementById('btn-reset');
      window.__rs_forgot_busy=true;
      if(btn){btn.disabled=true;btn.textContent='Sending…'}
      setAuthStatus('Step 1/2 — Sending recovery email…');
      try{
        var hn=String(location.hostname||'');
        var redirect=(/ruinexpose\.com|ruiningsubs\.com/i.test(hn))?(location.origin+'/'):(SITE_CANONICAL+'/');
        var res=await sbAuthTimeout(sb.auth.resetPasswordForEmail(email,{redirectTo:redirect}),20000);
        if(res.error)throw res.error;
        setAuthStatus('Step 2/2 — Email sent. Open the link on this phone, then set a new password.','ok');
        toast('Check your email for the reset link');
        setTimeout(function(){showAuth('login');setAuthStatus('Open the email link, then set your new password')},1800);
      }catch(e){
        var msg=(e&&e.message)||'Error';
        if(/rate limit|email rate/i.test(msg))msg='Too many emails. Wait a few minutes.';
        if(/timed out/i.test(msg))msg='Request timed out. Try again on a stable connection.';
        setAuthStatus(msg,'err');
        toast(msg);
      }finally{
        window.__rs_forgot_busy=false;
        if(btn){btn.disabled=false;btn.textContent='Send reset link'}
      }
    }
    function clearRecoveryModeFlags(){
      window.__rs_recovery=false;
      window.__rs_recovery_session_ok=false;
      window.__rs_recovery_ui_ready=false;
      window.__rs_recovery_verify_busy=false;
      window.__rs_recovery_toast_shown=false;
      window.__rs_recovery_focused=false;
      try{document.body.classList.remove('rs-recovery-mode')}catch(e){}
      // Leaving recovery must never leave an invisible TG / menu layer over the nav.
      try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({all:false})}catch(eRel){}
    }
    function ensureRecoveryFormInteractive(){
      try{
        ['new-password','new-password2'].forEach(function(id){
          var el=document.getElementById(id);
          if(!el) return;
          el.disabled=false;
          el.readOnly=false;
          try{el.removeAttribute('readonly');el.removeAttribute('disabled')}catch(e){}
          el.style.pointerEvents='auto';
          el.style.webkitUserSelect='text';
          el.style.userSelect='text';
        });
        var btn=document.getElementById('btn-save-pass');
        if(btn && window.__rs_recovery_session_ok && !window.__rs_saving_pass){
          btn.disabled=false;
          btn.textContent='Save new password';
        }
      }catch(e){}
    }
    function markRecoveryVerified(){
      window.__rs_recovery=true;
      window.__rs_recovery_session_ok=true;
      window.__rs_recovery_ui_ready=true;
      try{window.__rsBootPainted=1}catch(e){}
      try{document.body.classList.add('rs-recovery-mode')}catch(e){}
      setAuthStatus('');
      setRecoverySessionStatus('Link verified. Choose a new password and tap Save.','ok');
      ensureRecoveryFormInteractive();
      if(!window.__rs_recovery_toast_shown){
        window.__rs_recovery_toast_shown=true;
        toast('Set your new password now');
      }
      if(!window.__rs_recovery_focused){
        window.__rs_recovery_focused=true;
        setTimeout(function(){
          try{
            var inp=document.getElementById('new-password');
            if(!inp) return;
            // Focus without scrolling the page (iOS keyboard stays usable).
            if(typeof inp.focus==='function'){
              try{inp.focus({preventScroll:true})}catch(e1){inp.focus()}
            }
          }catch(e2){}
        },60);
      }
    }
    function bindPasswordToggles(){
      function wire(btnId, inputId){
        var btn=document.getElementById(btnId);
        var inp=document.getElementById(inputId);
        if(!btn||!inp||btn.__rsPwBound) return;
        btn.__rsPwBound=true;
        btn.onclick=function(ev){
          try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
          var show=inp.type==='password';
          inp.type=show?'text':'password';
          btn.textContent=show?'Hide':'Show';
          btn.setAttribute('aria-label', show?'Hide password':'Show password');
          try{inp.focus({preventScroll:true})}catch(e2){try{inp.focus()}catch(e3){}}
        };
      }
      wire('btn-toggle-new-pass','new-password');
      wire('btn-toggle-new-pass2','new-password2');
    }
    async function doSaveNewPassword(){
      if(window.__rs_saving_pass) return;
      var p1=((document.getElementById('new-password')||{}).value||'');
      var p2=((document.getElementById('new-password2')||{}).value||'');
      if(!p1||p1.length<6){setAuthStatus('');setRecoverySessionStatus('Password must be at least 6 characters.','err');toast('Password min 6');return}
      if(p1!==p2){setAuthStatus('');setRecoverySessionStatus('Passwords do not match.','err');toast('Passwords do not match');return}
      if(!sb){setAuthStatus('Database offline','err');toast('DB offline');return}
      var btn=document.getElementById('btn-save-pass');
      window.__rs_saving_pass=true;
      if(btn){btn.disabled=true;btn.textContent='Saving…'}
      setAuthStatus('Step 1/2 — Updating password…');
      setRecoverySessionStatus('Saving new password…','warn');
      try{
        // Prefer the already-verified recovery session — avoid a long re-poll that
        // blocks the Save button while the user waits on mobile networks.
        var gate=null;
        if(window.__rs_recovery_session_ok){
          var quick=await sbAuthTimeout(sb.auth.getSession(),6000);
          var qs=quick&&quick.data&&quick.data.session;
          if(qs&&qs.user) gate={ok:true,session:qs};
        }
        if(!(gate&&gate.ok)){
          setRecoverySessionStatus('Verifying recovery session…','warn');
          gate=await ensureRecoverySession({maxWait:8000});
        }
        if(!(gate&&gate.ok&&gate.session)){
          var em=(gate&&gate.error)||'Recovery link expired or already used. Request a new one.';
          setAuthStatus(em,'err');
          setRecoverySessionStatus(em,'err');
          toast(em);
          return;
        }
        setRecoverySessionStatus('Updating password…','ok');
        var res=await sbAuthTimeout(sb.auth.updateUser({password:p1}),20000);
        if(res.error)throw res.error;
        if(!(res.data&&res.data.user)){
          throw {message:'Server did not confirm the password change. Try again.'};
        }
        clearRecoveryModeFlags();
        try{document.getElementById('new-password').value='';document.getElementById('new-password2').value=''}catch(e){}
        setAuthStatus('Password updated. Sign in with your new password.','ok');
        setRecoverySessionStatus('Password updated. Sign in with the new password.','ok');
        toast('Password updated. Login with the new one.');
        try{await sbAuthTimeout(sb.auth.signOut(),8000)}catch(e){}
        try{clearRecoveryUrlArtifacts()}catch(e){}
        // Only leave the form after a confirmed updateUser success.
        applySignedOutLocal({quiet:true,force:true});
        showAuth('login',{noScroll:true});
        showPanel('profile',{keepScroll:true});
        syncAuthShell();
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel){}
      }catch(e){
        var msg=(e&&e.message)||'Could not update password';
        if(/timed out/i.test(msg)) msg='Update timed out. Do not retry endlessly — request a new link if this keeps failing.';
        if(/session|jwt|expired|invalid|Auth session/i.test(msg)) msg='Recovery session expired. Request a new reset link.';
        setAuthStatus(msg,'err');
        setRecoverySessionStatus(msg,'err');
        toast(msg);
      }finally{
        window.__rs_saving_pass=false;
        if(btn){btn.disabled=false;btn.textContent='Save new password'}
        try{ensureRecoveryFormInteractive()}catch(eFin){}
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel2){}
      }
    }
    function openRecoveryUI(opts){
      try{
        opts=opts||{};
        // Idempotent: once the verified form is up, ignore repeat PASSWORD_RECOVERY /
        // checkRecoveryHash / updateProfilePanel calls that would forceTop + steal focus.
        if(window.__rs_recovery_ui_ready && opts.sessionOk!==false && !opts.force){
          ensureRecoveryFormInteractive();
          return;
        }
        window.__rs_recovery=true;
        try{window.__rsBootPainted=1}catch(ePaint){}
        try{document.body.classList.add('rs-recovery-mode')}catch(eBody){}
        try{
          var tg=document.getElementById('modal-tg');
          if(tg) tg.classList.remove('show');
          var tgg=document.getElementById('modal-tg-group');
          if(tgg){tgg.classList.remove('show');tgg.classList.remove('hiding');tgg.setAttribute('aria-hidden','true')}
        }catch(eTg){}
        showPanel('profile',{keepScroll:true,fromRecovery:true});
        showAuth('newpass',{noScroll:true});
        var aw=document.getElementById('auth-wrap');
        if(aw)aw.style.display='block';
        var lw=document.getElementById('logged-wrap');
        if(lw)lw.style.display='none';
        var box=document.getElementById('auth-newpass');
        if(box)box.style.display='block';
        try{bindPasswordToggles()}catch(eBind){}
        var btn=document.getElementById('btn-save-pass');
        if(opts.sessionOk===false){
          window.__rs_recovery_session_ok=false;
          window.__rs_recovery_ui_ready=false;
          setAuthStatus('');
          setRecoverySessionStatus(opts.error||'This reset link is expired, invalid, or already used. Request a new one.','err');
          if(btn){btn.disabled=true}
          try{
            setTimeout(function(){
              var target=document.getElementById('btn-recovery-resend')||btn||box;
              if(target&&target.scrollIntoView) target.scrollIntoView({block:'nearest',behavior:'smooth'});
            },80);
          }catch(eScroll){}
        } else if(opts.sessionOk===true || window.__rs_recovery_session_ok){
          markRecoveryVerified();
          try{clearRecoveryUrlArtifacts()}catch(eClr){}
        } else {
          if(window.__rs_recovery_verify_busy){
            setRecoverySessionStatus('Checking recovery link…','warn');
            return;
          }
          window.__rs_recovery_verify_busy=true;
          setAuthStatus('');
          setRecoverySessionStatus('Checking recovery link…','warn');
          if(btn){btn.disabled=true}
          ensureRecoverySession({maxWait:10000}).then(function(out){
            window.__rs_recovery_verify_busy=false;
            if(out&&out.ok){
              markRecoveryVerified();
              try{clearRecoveryUrlArtifacts()}catch(e){}
            } else {
              window.__rs_recovery_session_ok=false;
              window.__rs_recovery_ui_ready=false;
              setRecoverySessionStatus((out&&out.error)||'Recovery link expired or already used. Request a new one.','err');
              if(btn){btn.disabled=true}
            }
          }).catch(function(){
            window.__rs_recovery_verify_busy=false;
            window.__rs_recovery_ui_ready=false;
            setRecoverySessionStatus('Could not verify recovery link. Request a new one.','err');
            if(btn){btn.disabled=true}
          });
        }
      }catch(e){console.error(e);toast('Open Profile to set new password')}
    }
    var adminUsersCache=[];
    var adminUsersTotal=0;
    var adminUsersFiltered=0;
    var ADMIN_USERS_PAGE_SIZE=50;
    window.__adminUsersPage=1;
    function adminIsUnlocked(){try{return typeof isSiteAdmin==='function'?isSiteAdmin():(sessionStorage.getItem('rs_admin')==='1'&&!!sessionStorage.getItem('rs_cf_admin_token'))}catch(e){return false}}
    function toggleAdminUsers(){
      var panel=document.getElementById('admin-users-panel');
      var chev=document.getElementById('admin-users-chevron');
      if(!panel)return;
      var open=panel.style.display!=='none';
      if(open){
        panel.style.display='none';
        if(chev)chev.textContent='▼';
      } else {
        panel.style.display='block';
        if(chev)chev.textContent='▲';
        try{loadAdminUsers(1)}catch(e){}
      }
    }
    function adminEsc(v){return esc(v==null?'':String(v))}
    function adminStatus(u){
      if(u.banned===true || String(u.status||'').toLowerCase()==='banned')return 'banned';
      if(u.suspended===true || String(u.status||'').toLowerCase()==='suspended')return 'suspended';
      return 'active';
    }
    function adminStatusLabel(st){return st==='banned'?'BANNED':(st==='suspended'?'SUSPENDED':'ACTIVE')}
    function adminStatusStyle(st){
      if(st==='banned')return 'color:#ff453a;background:rgba(255,59,48,.12);border-color:rgba(255,59,48,.35)';
      if(st==='suspended')return 'color:#7c6ab5;background:rgba(217,70,239,.12);border-color:rgba(124,58,237,.35)';
      return 'color:#34c759;background:rgba(52,199,89,.10);border-color:rgba(52,199,89,.3)';
    }
    function adminUsersSearchQ(){
      return ((document.getElementById('admin-user-search')||{}).value||'').trim();
    }
    /** Lean profiles fetch via anon key (avoids 14MB select(*) + user-JWT RLS empty lists). */
    async function adminFetchProfilesPage(page, q){
      page=Math.max(1, Number(page)||1);
      var limit=ADMIN_USERS_PAGE_SIZE;
      var from=(page-1)*limit;
      var to=from+limit-1;
      var token='';
      try{token=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
      // Prefer server API (exact DB totals + auth) when admin token exists.
      if(token){
        try{
          var url='/api/admin-users?page='+page+'&limit='+limit+(q?('&q='+encodeURIComponent(q)):'');
          var r=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
          if(r.status===401){
            try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
            token=await cfAdminLogin();
            r=await fetch(url,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
          }
          if(r.ok){
            var j=await r.json().catch(function(){return{}});
            if(j&&j.ok){
              return {
                users:j.users||[],
                total:Number(j.total||0)||0,
                filtered:Number(j.filtered!=null?j.filtered:j.total)||0,
                page:Number(j.page||page)||page,
                pages:Number(j.pages||1)||1
              };
            }
          }
        }catch(e){console.warn('admin-users api',e)}
      }
      if(!SUPABASE_URL||!SUPABASE_KEY) throw new Error('Database offline');
      var headers={
        apikey:SUPABASE_KEY,
        Authorization:'Bearer '+SUPABASE_KEY,
        Accept:'application/json',
        Prefer:'count=exact'
      };
      // Total registered accounts (unfiltered).
      var total=0;
      try{
        var tr=await fetch(SUPABASE_URL+'/rest/v1/profiles?select=username',{
          method:'HEAD',
          headers:Object.assign({},headers,{'Range-Unit':'items','Range':'0-0'}),
          cache:'no-store'
        });
        var cr=tr.headers.get('content-range')||'';
        var m=cr.match(/\/(\d+|\*)/);
        if(m&&m[1]!=='*') total=parseInt(m[1],10)||0;
      }catch(e){}
      if(!total){
        try{
          var tc=await fetch(SUPABASE_URL+'/rest/v1/profiles?select=username',{
            headers:Object.assign({},headers,{'Range-Unit':'items','Range':'0-0',Prefer:'count=exact'}),
            cache:'no-store'
          });
          var cr2=tc.headers.get('content-range')||'';
          var m2=cr2.match(/\/(\d+|\*)/);
          if(m2&&m2[1]!=='*') total=parseInt(m2[1],10)||0;
        }catch(e){}
      }
      var cols='username,avatar_url,status,banned,suspended,ip_banned,ip_address,xp,updated_at';
      var path='/rest/v1/profiles?select='+encodeURIComponent(cols)+'&order=username.asc';
      if(q){
        var like='*'+String(q).replace(/[*,]/g,'')+'*';
        path+='&or='+encodeURIComponent('(username.ilike.'+like+',ip_address.ilike.'+like+')');
      }
      var lr=await fetch(SUPABASE_URL+path,{
        headers:Object.assign({},headers,{'Range-Unit':'items','Range':from+'-'+to}),
        cache:'no-store'
      });
      if(!lr.ok){
        var errTxt=await lr.text().catch(function(){return''});
        throw new Error(errTxt.slice(0,120)||('profiles HTTP '+lr.status));
      }
      var rows=await lr.json().catch(function(){return[]});
      var filtered=total;
      var cr3=lr.headers.get('content-range')||'';
      var m3=cr3.match(/\/(\d+|\*)/);
      if(m3&&m3[1]!=='*') filtered=parseInt(m3[1],10)||filtered;
      if(!q) filtered=total||filtered;
      return {
        users:Array.isArray(rows)?rows:[],
        total:total||filtered,
        filtered:filtered,
        page:page,
        pages:Math.max(1, Math.ceil((filtered||1)/limit)||1)
      };
    }
    async function runEmergencySessionReset(dryRun){
      var st=document.getElementById('admin-session-reset-status');
      if(!adminIsUnlocked()){
        if(st) st.textContent='Unlock admin first.';
        toast('Unlock admin first');
        return;
      }
      dryRun=!!dryRun;
      if(!dryRun){
        var okConfirm=confirm('EMERGENCY: revoke ALL Supabase auth sessions?\n\nAccounts, profiles, posts, coins and XP are NOT deleted.\nEveryone must sign in again.');
        if(!okConfirm) return;
      }
      if(st) st.textContent=dryRun?'Dry run…':'Revoking sessions…';
      try{
        var token='';
        try{token=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
        if(!token){ throw new Error('admin token missing'); }
        var r=await fetchWithTimeout('/api/session-reset',{
          method:'POST',
          headers:{
            'Content-Type':'application/json',
            Authorization:'Bearer '+token
          },
          body:JSON.stringify({confirm:'RESET_ALL_SESSIONS', dry_run:dryRun}),
          cache:'no-store'
        },55000);
        var j=await r.json().catch(function(){return {}});
        if(!r.ok || j.ok===false){
          var err=(j&&(j.error||j.detail))||('HTTP '+r.status);
          if(st) st.textContent='Failed: '+err;
          toast('Session reset failed: '+err);
          return;
        }
        var msg=dryRun
          ?('Dry run OK — would process '+(j.users_seen||0)+' users')
          :('Reset OK — users '+(j.users_seen||0)+', succeeded '+(j.succeeded!=null?j.succeeded:(j.rpc?'rpc':0))+', failed '+(j.failed||0));
        if(st) st.textContent=msg+(j.strategy?' · '+j.strategy:'');
        toast(msg);
        console.log('[session-reset]', j);
      }catch(e){
        var m=(e&&e.message)||'error';
        if(st) st.textContent='Failed: '+m;
        toast('Session reset failed');
        console.warn('session-reset', e);
      }
    }
    window.runEmergencySessionReset=runEmergencySessionReset;
    async function loadAdminUsers(page){
      var box=document.getElementById('admin-users-list');
      if(!box)return;
      if(!adminIsUnlocked()){box.innerHTML='<div style="color:var(--muted);font-size:13px">Unlock admin first.</div>';return}
      page=Math.max(1, Number(page)||window.__adminUsersPage||1);
      window.__adminUsersPage=page;
      box.innerHTML='<div style="color:var(--muted);font-size:13px">Loading users…</div>';
      try{
        var q=adminUsersSearchQ();
        var data=await adminFetchProfilesPage(page, q);
        adminUsersCache=data.users||[];
        adminUsersTotal=Number(data.total||0)||0;
        adminUsersFiltered=Number(data.filtered||0)||0;
        window.__adminUsersPage=Number(data.page||page)||page;
        window.__adminUsersPages=Number(data.pages||1)||1;
        renderAdminUsers();
      }catch(e){
        console.error('admin users',e);
        box.innerHTML='<div style="color:#ff6b6b;font-size:13px;line-height:1.45">Could not load profiles. '+(esc((e&&e.message)||'error'))+'</div>';
        var c=document.getElementById('admin-users-count');if(c)c.textContent='Load failed';
      }
    }
    function renderAdminUsers(){
      var box=document.getElementById('admin-users-list');if(!box)return;
      var list=adminUsersCache||[];
      var visible=list.length;
      var total=adminUsersTotal||0;
      var filtered=adminUsersFiltered||total;
      var q=adminUsersSearchQ();
      var c=document.getElementById('admin-users-count');
      if(c){
        if(q) c.textContent=visible+' visible · '+filtered+' filtered · '+total+' total registered';
        else c.textContent=visible+' visible · '+total+' total registered';
      }
      var page=window.__adminUsersPage||1;
      var pages=window.__adminUsersPages||1;
      var lab=document.getElementById('admin-users-page-label');
      if(lab) lab.textContent='Page '+page+' / '+pages;
      var prev=document.getElementById('admin-users-prev');
      var next=document.getElementById('admin-users-next');
      if(prev) prev.disabled=page<=1;
      if(next) next.disabled=page>=pages;
      if(!list.length){box.innerHTML='<div style="color:var(--muted);font-size:13px;padding:10px 2px">'+(total===0?'No registered accounts found.':'No users match this search.')+'</div>';return}
      box.innerHTML=list.map(function(u){
        var st=adminStatus(u), ip=u.ip_address||u.ip||'Not recorded';
        var ipBanned=u.ip_banned===true;
        var created=u.created_at?ago(new Date(u.created_at).getTime()):(u.updated_at?ago(new Date(u.updated_at).getTime()):'');
        var avatar=u.avatar_url?'<img src="'+adminEsc(u.avatar_url)+'" style="width:34px;height:34px;border-radius:50%;object-fit:cover"/>':'<div class="av" style="width:34px;height:34px;font-size:13px">'+adminEsc(String(u.username||'?').charAt(0).toUpperCase())+'</div>';
        var actions='';
        if(st==='active') actions+='<button class="btn btn-secondary btn-sm" type="button" onclick="adminSetUserStatus(\''+adminEsc(u.username).replace(/'/g,"\\'")+'\',\'suspended\')">Suspend</button><button class="btn btn-danger btn-sm" type="button" onclick="adminSetUserStatus(\''+adminEsc(u.username).replace(/'/g,"\\'")+'\',\'banned\')">Ban</button>';
        else actions+='<button class="btn btn-primary btn-sm" type="button" onclick="adminSetUserStatus(\''+adminEsc(u.username).replace(/'/g,"\\'")+'\',\'active\')">Unblock</button>';
        if(ip!=='Not recorded') actions+='<button class="btn '+(ipBanned?'btn-primary':'btn-ghost')+' btn-sm" type="button" onclick="adminSetIpBan(\''+adminEsc(ip).replace(/'/g,"\\'")+'\','+(!ipBanned)+')">'+(ipBanned?'Unban IP':'Ban IP')+'</button>';
        return '<div style="background:var(--bg);border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:8px">'
          +'<div style="display:flex;gap:9px;align-items:flex-start">'+avatar+'<div style="flex:1;min-width:0">'
          +'<div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><strong style="font-size:14px">@'+adminEsc(u.username||'unknown')+'</strong><span style="font-size:10px;font-weight:800;padding:3px 7px;border-radius:999px;border:1px solid;'+adminStatusStyle(st)+'">'+adminStatusLabel(st)+'</span></div>'
          +'<div style="font-size:11px;color:var(--muted);margin-top:3px;word-break:break-all">'+adminEsc(u.email||'No email on profile')+'</div>'
          +'<div style="font-size:11px;color:var(--muted);margin-top:2px">IP: '+adminEsc(ip)+(ipBanned?' · IP BANNED':'')+(created?' · '+adminEsc(created):'')+'</div>'
          +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:9px">'+actions+'</div>'
          +'</div></div></div>';
      }).join('');
    }
    window.loadAdminUsers=loadAdminUsers;
    window.renderAdminUsers=renderAdminUsers;
    async function adminSetUserStatus(username,status){
      if(!adminIsUnlocked()||!sb)return;
      var action=status==='banned'?'ban':(status==='suspended'?'suspend':'unblock');
      if(!confirm((action==='ban'?'Ban':action==='suspend'?'Suspend':'Unblock')+' @'+username+'?'))return;
      try{
        var patch={status:status,banned:status==='banned',suspended:status==='suspended'};
        var r=await sb.from('profiles').update(patch).eq('username',username);
        if(r.error){
          // retry with only status field (some schemas don't have banned/suspended columns)
          var r2=await sb.from('profiles').update({status:status}).eq('username',username);
          if(r2.error)throw r2.error;
        }
        var u=adminUsersCache.find(function(x){return String(x.username)===String(username)});
        if(u){u.status=status;u.banned=status==='banned';u.suspended=status==='suspended'}
        // hide/show their posts immediately
        if(status==='banned'||status==='suspended'){
          bannedUsers[String(username).toLowerCase()]=true;
        } else {
          delete bannedUsers[String(username).toLowerCase()];
        }
        renderAdminUsers();
        try{await loadPosts()}catch(e){}
        toast('@'+username+' → '+status+(status==='banned'||status==='suspended'?' (posts hidden)':''));
      }catch(e){
        console.error(e);
        var msg=(e&&e.message)?String(e.message):'unknown';
        toast('Ban failed: '+msg.slice(0,80)+'. Check Supabase RLS on profiles (allow UPDATE).');
      }
    }
    async function adminSetIpBan(ip,ban){
      if(!adminIsUnlocked()||!sb||!ip)return;
      if(!confirm((ban?'Ban':'Unban')+' IP '+ip+'?'))return;
      try{
        var r=await sb.from('profiles').update({ip_banned:!!ban}).eq('ip_address',ip);
        if(r.error)throw r.error;
        adminUsersCache.forEach(function(u){if(String(u.ip_address||u.ip||'')===String(ip))u.ip_banned=!!ban});
        renderAdminUsers();
        toast((ban?'IP banned: ':'IP unbanned: ')+ip);
      }catch(e){
        console.error(e);
        toast('Could not change IP ban. Add ip_banned + RLS policy.');
      }
    }
    async function enforceCurrentAccount(){
      if(!sb||!isRegistered())return true;
      try{
        var authId='';
        try{authId=String((currentUser&&currentUser.auth_user_id)||getAuthUserId()||'')}catch(e){}
        if(isPermanentlyDeletedAccount(currentUser&&currentUser.name, authId)){
          try{await sb.auth.signOut()}catch(e){}
          var aid0='';
          try{aid0=getAnonSessionId()}catch(e){aid0='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
          currentUser={name:'anon_'+aid0,role:'guest',account_type:'anonymous',anonymous_user_id:aid0};
          localStorage.setItem('rs_uid',currentUser.name);localStorage.setItem('rs_role','guest');localStorage.removeItem('rs_email');
          try{ensureAnonIdentity(false)}catch(e){}
          refreshProfileUI();updateProfilePanel();
          toast('This account was permanently deleted');
          return false;
        }
        var r=await sb.from('profiles').select('status,banned,suspended,ip_banned,ip_address').eq('username',currentUser.name).maybeSingle();
        if(r.error||!r.data)return true;
        var u=r.data;
        var st=String(u.status||'').toLowerCase();
        if(u.banned===true||u.suspended===true||st==='banned'||st==='suspended'||st==='deleted'){
          try{await sb.auth.signOut()}catch(e){}
          var aid='';
          try{aid=getAnonSessionId()}catch(e){aid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
          currentUser={name:'anon_'+aid,role:'guest',account_type:'anonymous',anonymous_user_id:aid};
          localStorage.setItem('rs_uid',currentUser.name);localStorage.setItem('rs_role','guest');localStorage.removeItem('rs_email');
          try{ensureAnonIdentity(false)}catch(e){}
          refreshProfileUI();updateProfilePanel();
          toast(st==='deleted'?'This account was permanently deleted':'This account is blocked by admin');
          return false;
        }
      }catch(e){console.warn('account status',e)}
      return true;
    }


    async function renderAdminPostsOnly(){
      var list=document.getElementById('admin-list');
      if(!list)return;
      list.innerHTML='<div class="empty">Loading posts…</div>';
      try{await loadPosts()}catch(e){}
      if(!posts.length){list.innerHTML='<div class="empty">No posts</div>';return}
      list.innerHTML=posts.slice(0,80).map(function(p){
        var fu=postFeaturedUntil(p);var isF=fu>Date.now();
        var isH=typeof isAdminHot==='function'&&isAdminHot(p);
        return '<div style="background:var(--elev);border:1px solid '+(isH?'#f5c518':(isF?'var(--orange)':'var(--border)'))+';border-radius:12px;padding:12px;margin-bottom:8px"><div style="display:flex;gap:10px;align-items:flex-start">'+postThumb(p)+'<div style="flex:1;min-width:0"><strong style="font-size:14px">'+(isH?'🔥 ':'')+(isF?'⭐ ':'')+esc(p.title)+'</strong><br><small style="color:var(--muted)">@'+esc(p.user)+' · ID '+p.id+(isH?' · HOT':'')+'</small><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn '+(isH?'btn-ghost':'btn-primary')+' btn-sm" type="button" onclick="adminToggleHot('+jsId(p.id)+','+(!isH)+')">'+(isH?'Un-HOT':'Mark HOT')+'</button><button class="btn '+(isF?'btn-ghost':'btn-primary')+' btn-sm" type="button" onclick="adminPin('+jsId(p.id)+','+(!isF)+')">'+(isF?'Unpin':'Pin 48h')+'</button><button class="btn btn-danger btn-sm" type="button" onclick="deletePost('+jsId(p.id)+')">Delete</button></div></div></div></div>';
      }).join('');
    }
    async function adminToggleHot(id, on){
      id=String(id||'');
      if(!id)return;
      var p=null;
      try{p=(posts||[]).find(function(x){return String(x.id)===id})}catch(e){}
      try{if(!p&&typeof findPostAnywhere==='function')p=findPostAnywhere(id)}catch(e){}
      var tags=(p&&p.tags)?(Array.isArray(p.tags)?p.tags.slice():[]):[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      tags=(tags||[]).filter(function(t){var s=String(t||'').toLowerCase();return s!=='admin_hot'&&s!=='hot_admin'&&s!=='is_hot'&&s!=='hot_flag'});
      if(on) tags.push('admin_hot');
      try{
        (posts||[]).forEach(function(x){if(String(x.id)===id){x.tags=tags;x.adminHot=!!on}});
        (normalFeedPosts||[]).forEach(function(x){if(String(x.id)===id){x.tags=tags;x.adminHot=!!on}});
      }catch(e){}
      var ok=false;
      try{
        var r=await patchCfPost(id,{tags:tags});
        if(r&&r.ok!==false) ok=true;
      }catch(e){}
      try{
        if(window.sb){
          var up=await sb.from('posts').update({tags:tags}).eq('id',id);
          if(up&&!up.error) ok=true;
        }
      }catch(e){}
      toast(ok?(on?'🔥 HOT enabled — feed priority':'HOT removed'):'Could not update HOT');
      try{renderPosts()}catch(e){}
      try{await renderAdminPostsOnly()}catch(e){}
    }
    window.adminToggleHot=adminToggleHot;
    async function renderAdminReqTab(kind){
      kind=kind||window.__adminReqTab||'pin';
      window.__adminReqTab=kind;
      var box=document.getElementById('admin-req-'+kind);
      if(!box){try{await renderAdmin()}catch(e){}return}
      box.innerHTML='<div class="empty">Loading '+kind+'…</div>';
      if(kind==='print') return renderAdminPrints(box);
      if(kind==='roulette') return renderAdminRouletteBox(box);
      if(kind==='taskpack') return renderAdminTaskPacks(box);
      if(kind==='remove') return renderAdminRemoves(box);
      if(kind==='pays') return renderAdminPays(box);
      return renderAdminPins(box);
    }
    async function renderAdminPays(box){
      box=box||document.getElementById('admin-req-pays'); if(!box)return;
      box.innerHTML='<div class="empty">Loading coin requests…</div>';
      try{
        var rows=await cfAdminRequests('pending','coins');
        if(!rows.length){box.innerHTML='<div class="empty">No pending coin requests</div>';return}
        box.innerHTML='<div style="background:rgba(245,197,24,.08);border:1px solid rgba(245,197,24,.3);border-radius:14px;padding:12px"><strong style="color:#f5c518">💰 Coin requests ('+rows.length+')</strong><p style="font-size:12px;color:var(--muted)">Verify payment, choose the Coins amount, then approve.</p>'+rows.map(function(r){
          var iid='coin-credit-'+String(r.id).replace(/[^a-zA-Z0-9_-]/g,'_');
          // Per-request created_at from D1 — independent of when admin opens/refreshes the panel.
          var when=formatAdminBogotaDateTime(r.created_at||r.created||r.at);
          var whenHtml=when
            ?'<div style="font-size:12px;color:#f5c518;margin:2px 0 6px">Solicitud: '+esc(when)+'</div>'
            :'<div style="font-size:12px;color:var(--muted);margin:2px 0 6px">Solicitud: hora no registrada</div>';
          return '<div style="border-top:1px solid rgba(255,255,255,.09);padding:12px 0"><strong>@'+esc(r.user_id||'')+'</strong> · '+esc(r.amount||'')+'<div style="font-size:12px;color:var(--muted);margin:4px 0 2px">Requested '+Number(r.coins||0)+' Coins · '+esc(r.id)+'</div>'+whenHtml+'<input id="'+iid+'" type="number" min="1" value="'+Number(r.coins||0)+'" style="width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;border-radius:10px;background:#09090b;color:#fff;border:1px solid var(--border)"><div style="display:flex;gap:7px"><button class="btn btn-primary btn-sm" style="flex:1" type="button" data-admin="coin-approve" data-id="'+esc(String(r.id))+'" data-input="'+esc(iid)+'">✓ Accept & add Coins</button><button class="btn btn-ghost btn-sm" type="button" data-admin="coin-reject" data-id="'+esc(String(r.id))+'">Reject</button></div></div>';
        }).join('')+'</div>';
      }catch(e){box.innerHTML='<div class="empty">Could not load coin requests: '+esc((e&&e.message)||'error')+'</div>'}
    }
    async function approveCoinRequestCustom(id,inputId){try{var el=document.getElementById(inputId),coins=Math.max(0,Math.floor(Number(el&&el.value||0)));if(!coins){toast('Enter Coins amount');return}if(!confirm('Credit '+coins+' Coins?'))return;await cfAdminApproveRequest(id,coins);toast('✓ '+coins+' Coins added');await renderAdminReqTab('pays')}catch(e){toast((e&&e.message)||'Could not approve')}}
    async function rejectCoinRequestAdmin(id){try{if(!confirm('Reject this request?'))return;await cfAdminRejectRequest(id,'Payment not approved');toast('Rejected');await renderAdminReqTab('pays')}catch(e){toast((e&&e.message)||'Could not reject')}}
    window.approveCoinRequestCustom=approveCoinRequestCustom; window.rejectCoinRequestAdmin=rejectCoinRequestAdmin;
    function dismissedSet(key){
      try{
        return (JSON.parse(localStorage.getItem(key)||'[]')||[])
          .map(function(x){return normalizeAdminPostId(x)||String(x||'')})
          .filter(Boolean);
      }catch(e){return []}
    }
    function markDismissed(key,id){
      id=normalizeAdminPostId(id)||String(id||'');
      if(!id) return;
      try{
        var d=dismissedSet(key).map(function(x){return normalizeAdminPostId(x)||String(x)});
        if(d.indexOf(id)<0)d.push(id);
        localStorage.setItem(key,JSON.stringify(d.slice(-200)));
      }catch(e){}
    }
    function normalizeAdminPostId(id){
      if(id==null || id==='') return '';
      // CF/SB sometimes store numeric ids as 2762.0 — that breaks .eq/.in lookups.
      if(typeof id==='number' && isFinite(id)) return String(Math.trunc(id));
      var s=String(id).trim();
      if(!s) return '';
      if(/^\d+\.0+$/.test(s)) return String(parseInt(s,10));
      if(/^\d+$/.test(s)) return s;
      var m=s.match(/post\s*#([A-Za-z0-9_-]+)/i);
      if(m) return normalizeAdminPostId(m[1]);
      return s;
    }
    function adminParseImageField(raw){
      if(raw==null || raw==='') return [];
      if(Array.isArray(raw)) return raw.filter(Boolean);
      if(typeof parseImages==='function'){
        try{return parseImages(raw)||[]}catch(e){}
      }
      var s=String(raw).trim();
      if(!s) return [];
      if(s.charAt(0)==='[' || s.charAt(0)==='{'){
        try{
          var j=JSON.parse(s);
          if(Array.isArray(j)) return j.filter(Boolean);
          if(j && typeof j==='object'){
            return [j.url||j.src||j.image||j.thumb||''].filter(Boolean);
          }
        }catch(e){}
      }
      return [s];
    }
    function adminFirstImageFromRow(row){
      if(!row) return '';
      var pool=[];
      try{
        if(Array.isArray(row.images)) pool=pool.concat(row.images);
      }catch(e){}
      try{pool=pool.concat(adminParseImageField(row.image_url||row.image||''))}catch(e){}
      try{if(row.media_url) pool.push(row.media_url)}catch(e){}
      try{if(row.thumb_url) pool.push(row.thumb_url)}catch(e){}
      try{if(row.poster) pool.push(row.poster)}catch(e){}
      try{
        var vt=typeof parseVthumbTag==='function'?parseVthumbTag(row.tags||[]):'';
        if(vt) pool.unshift(vt);
      }catch(e){}
      // Albums / picN tags often hold the only usable preview URL.
      try{
        if(typeof unpackAlbumTags==='function') pool=pool.concat(unpackAlbumTags(row.tags||[])||[]);
      }catch(e){}
      try{
        var tags=row.tags;
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e2){tags=String(tags).split(',')}}
        if(Array.isArray(tags)){
          tags.forEach(function(t){
            t=String(t||'');
            if(/^https?:\/\//i.test(t)) pool.push(t);
            else if(/^pic\d+:https?:/i.test(t)) pool.push(t.replace(/^pic\d+:/i,''));
            else if(/^vthumb:/i.test(t)) pool.unshift(t.slice(7));
          });
        }
      }catch(e){}
      var img='', vid='';
      for(var i=0;i<pool.length;i++){
        var u=String(pool[i]||'').trim();
        if(!u || u.indexOf('data:')===0) continue;
        // Skip leftover JSON blobs that failed parsing.
        if(u.charAt(0)==='[' || u.charAt(0)==='{') continue;
        u=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
        if(!u) continue;
        var isVid=false;
        try{isVid=typeof isVideoUrl==='function'?isVideoUrl(u):/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)}catch(e){}
        if(isVid){ if(!vid) vid=u; continue; }
        if(!img) img=u;
      }
      return img || '';
    }
    function adminPostPermalink(postId){
      postId=normalizeAdminPostId(postId);
      if(!postId) return '';
      try{
        if(typeof postUrl==='function') return postUrl(postId);
        if(typeof postPath==='function') return postPath(postId);
      }catch(e){}
      return '/post/'+encodeURIComponent(String(postId));
    }
    function adminThumbHtml(src, postId){
      var pid=normalizeAdminPostId(postId)||'';
      var open=pid?(' onclick="event.stopPropagation();openDetail('+JSON.stringify(String(pid))+')" title="Open post #'+esc(String(pid))+'"'):'';
      if(src){
        var thumb=typeof feedThumb==='function'?feedThumb(src,220):src;
        return '<div class="admin-thumb"'+open+'><img src="'+esc(thumb)+'" data-orig="'+esc(src)+'" loading="lazy" decoding="async" alt="Post #'+esc(String(pid))+'" onerror="this.onerror=null;if(this.dataset.orig&&this.src!==this.dataset.orig)this.src=this.dataset.orig;else{this.style.display=\'none\';var f=this.nextElementSibling;if(f)f.style.display=\'flex\'}"/><div class="admin-thumb-fallback" style="display:none">📷<span>#'+esc(String(pid||''))+'</span></div></div>';
      }
      return '<div class="admin-thumb"'+open+'><div class="admin-thumb-fallback">📷<span>#'+esc(String(pid||''))+'</span><span style="font-size:10px;font-weight:700;color:#93c5fd">Open</span></div></div>';
    }
