/* Ruinexpose app chunk 1/9 build 202612102700 */
/* Ruinexpose app bundle build 202612102700 — fallback monolithic */
window.__RS_APP_BUILD=window.__RS_APP_BUILD||'202612102700';
    function enterSite(){
      // Legacy name — light entry owns the click. Never boot on the click stack.
      try{ if(typeof window.__rsLightEnter==='function'){ window.__rsLightEnter('compat'); return; } }catch(e){}
      try{ window.__rsStartApp(); }catch(e2){}
    }
    window.__rsStartApp=function(){
      if(window.__rsStartAppRan){
        try{
          var g=document.getElementById('age-gate'); if(g){ g.classList.add('hidden'); g.style.display='none'; }
          var a=document.getElementById('app'); if(a){ a.classList.add('show'); a.style.display='block'; }
        }catch(e){}
        return;
      }
      window.__rsStartAppRan=1;
      window.__enterSiteStarted=true;
      try{window.__rsTrace('startApp')}catch(e){}
      try{localStorage.setItem('rs_age_ok','1')}catch(e){}
      try{
        var g=document.getElementById('age-gate'); if(g){ g.classList.add('hidden'); g.style.display='none'; }
        var a=document.getElementById('app'); if(a){ a.classList.add('show'); a.style.display='block'; }
        var feed=document.getElementById('posts-container');
        if(feed && !feed.querySelector('article.post') && !String(feed.textContent||'').trim()){
          feed.innerHTML='<div class="empty" style="padding:28px;text-align:center;color:#9a9aa3">Loading…</div>';
        }
        var act=document.querySelector('.panel.active');
        if(!act){
          var feedPanel=document.getElementById('panel-feed');
          if(feedPanel) feedPanel.classList.add('active');
        }
      }catch(eShell){}
      function startBoot(){
        try{if(typeof ensureSbClient==='function') ensureSbClient()}catch(e0){}
        // Yield between heavy boot phases so Chrome can paint the feed shell.
        try{
          setTimeout(function(){
            try{boot()}catch(e){console.error(e);try{window.__rsTrace('boot-err', String(e&&e.message||e))}catch(e2){}}
          }, 0);
        }catch(eBoot){ try{boot()}catch(e){console.error(e)} }
        try{setTimeout(function(){ try{loadFagBalance()}catch(e){} }, 0)}catch(e){}
        try{setTimeout(function(){ try{setupPwaInstall()}catch(e){} }, 0)}catch(e){}
        setTimeout(checkRecoveryHash, 300);
        setTimeout(checkRecoveryHash, 1000);
        setTimeout(function(){
          try{
            if(window.__rs_recovery || (typeof isRecoveryUrl==='function' && isRecoveryUrl())) return;
            maybeShowTelegram();
          }catch(e){}
          try{
            if(window.__rs_recovery || (typeof isRecoveryUrl==='function' && isRecoveryUrl())) return;
            armTgGroupAfterChannelDecision();
          }catch(e){}
        },1200);
        // Safety Notice campaign retired — no first-visit / interval popup.
      }
      // Always yield before heavy boot — click/paint must stay responsive.
      var ready=window.__rsSbReady;
      function armBoot(){
        setTimeout(function(){
          try{ window.__rsTrace && window.__rsTrace('boot-arm'); }catch(eT){}
          try{ startBoot(); }catch(e){ try{console.error(e)}catch(e2){} }
        }, 0);
      }
      if(ready && typeof ready.then==='function'){
        var booted=false;
        ready.then(function(){ if(booted)return; booted=true; armBoot(); });
        setTimeout(function(){ if(booted)return; booted=true; try{window.__rsTrace('boot-timeout')}catch(e){}; armBoot(); }, 2500);
      }else{
        armBoot();
      }
    };
    // Light script owns #btn-enter / #btn-exit — do not rebind to heavy enterSite.
    var bx=document.getElementById('btn-exit');if(bx && !bx.__rsBound){bx.__rsBound=1;bx.onclick=function(){window.location.href='https://google.com'};}

    function jsId(id){return "'"+String(id==null?'':id).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";}
    var __viewVisit={feed:1,videos:1,wall:1,idcard:1};
    var __viewSeen={};
    var __viewPersist={};
    function readLocalViewsMap(){
      try{return JSON.parse(localStorage.getItem('rs_views')||'{}')||{}}catch(e){return {}}
    }
    function writeLocalViewsMap(map){
      try{localStorage.setItem('rs_views',JSON.stringify(map||{}))}catch(e){}
    }
    function localViewsFloor(id){
      id=String(id||'');
      if(!id)return 0;
      try{return Number(readLocalViewsMap()[id])||0}catch(e){return 0}
    }
    function knownViews(id){
      id=String(id||'');
      if(!id)return 0;
      var best=localViewsFloor(id);
      function take(list){
        (list||[]).forEach(function(p){
          if(p&&String(p.id)===id) best=Math.max(best, Number(p.views)||0);
        });
      }
      try{take(posts)}catch(e){}
      try{take(normalFeedPosts)}catch(e){}
      try{take(window.__videoCache)}catch(e){}
      return best;
    }
    function paintViewsDom(id, total){
      id=String(id||'');
      total=Number(total)||0;
      var label=String(typeof displayViews==='function'?displayViews(total):total);
      try{
        document.querySelectorAll('[data-views-id="'+id.replace(/"/g,'')+'"]').forEach(function(el){
          el.textContent=label;
        });
      }catch(e){}
    }
    function setViewsEverywhere(id, total){
      id=String(id||'');
      total=Number(total)||0;
      if(!id)return total;
      function apply(list){
        (list||[]).forEach(function(p){
          if(p&&String(p.id)===id) p.views=Math.max(Number(p.views)||0, total);
        });
      }
      try{apply(posts)}catch(e){}
      try{apply(normalFeedPosts)}catch(e){}
      try{apply(window.__videoCache)}catch(e){}
      try{
        var map=readLocalViewsMap();
        map[id]=Math.max(Number(map[id])||0, total);
        writeLocalViewsMap(map);
      }catch(e){}
      paintViewsDom(id, total);
      return total;
    }
    function mergeViewsValue(id, remoteViews){
      return Math.max(Number(remoteViews)||0, knownViews(id), localViewsFloor(id));
    }
    function persistViews(id, total){
      id=String(id||'');
      total=Number(total)||0;
      if(!id||total<0)return;
      var prev=__viewPersist[id];
      if(prev && Number(prev.total)>=total) return;
      __viewPersist[id]={total:total,t:Date.now()};
      // Cloudflare D1 (no-op for Supabase-only posts, still safe to call)
      try{fetch(CF_API+'/posts/'+encodeURIComponent(id)+'/view',{method:'POST',cache:'no-store'}).catch(function(){})}catch(e){}
      // Supabase is the source of truth for most posts — write the absolute total.
      try{
        if(typeof sb!=='undefined' && sb){
          var key=/^\d+$/.test(id)?Number(id):id;
          sb.from('posts').select('views').eq('id',key).maybeSingle().then(function(q){
            var cur=Number(q&&q.data&&q.data.views)||0;
            if(total<=cur){
              if(cur>total) setViewsEverywhere(id, cur);
              return null;
            }
            return sb.from('posts').update({views:total}).eq('id',key);
          }).then(function(up){
            if(up&&up.error) console.warn('views persist',up.error);
          }).catch(function(e){console.warn('views persist',e)});
        }
      }catch(e){}
    }
    function bumpViews(id,n){
      n=Number(n)||1;id=String(id||'');
      if(!id||n<=0)return 0;
      var next=knownViews(id)+n;
      setViewsEverywhere(id, next);
      persistViews(id, next);
      return next;
    }
    window.knownViews=knownViews;
    window.mergeViewsValue=mergeViewsValue;
    window.setViewsEverywhere=setViewsEverywhere;
    window.persistViews=persistViews;
    window.localViewsFloor=localViewsFloor;

    // ---- Likes persistence (mirror views stack; do not alter views helpers above) ----
    var __likePersist={};
    var __sbOutageUntil=0;
    function isSupabaseUnavailableError(err){
      var s='';
      try{
        if(!err) s='';
        else if(typeof err==='string') s=err;
        else if(err.message) s=String(err.message);
        else s=JSON.stringify(err);
      }catch(e){s=String(err||'')}
      return /exceed_cached_egress_quota|egress_quota|project is restricted|Service for this project is restricted|542|PGRST002|Could not query the database|upstream connect error|ENOTFOUND|Failed to fetch|NetworkError|503|502/i.test(s);
    }
    function noteSupabaseOutage(err){
      // Stale authenticated JWT → recover to anon key (guest path). Do not treat as quota outage.
      try{
        if(typeof isJwtAuthError==='function' && isJwtAuthError(err) && typeof recoverBadSupabaseJwt==='function'){
          recoverBadSupabaseJwt('note-outage');
          return false;
        }
      }catch(eJwt){}
      if(!isSupabaseUnavailableError(err)) return false;
      __sbOutageUntil=Date.now()+120000;
      try{
        var bar=document.getElementById('sb-outage-banner');
        if(!bar){
          bar=document.createElement('div');
          bar.id='sb-outage-banner';
          bar.style.cssText='position:fixed;left:12px;right:12px;bottom:76px;z-index:10040;padding:10px 12px;border-radius:12px;background:#2a1010;border:1px solid #ff6a00;color:#ffd7bf;font-size:12px;font-weight:700;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.35)';
          document.body.appendChild(bar);
        }
        bar.textContent='Backend temporarily unavailable (database quota). Likes, comments, and deletes cannot be saved right now.';
        bar.style.display='block';
      }catch(e){}
      return true;
    }
    function clearSupabaseOutageBanner(){
      __sbOutageUntil=0;
      try{
        var bar=document.getElementById('sb-outage-banner');
        if(bar) bar.style.display='none';
      }catch(e){}
    }
    function supabaseLikelyDown(){
      return Date.now()<Number(__sbOutageUntil||0);
    }
    window.isSupabaseUnavailableError=isSupabaseUnavailableError;
    window.noteSupabaseOutage=noteSupabaseOutage;
    window.supabaseLikelyDown=supabaseLikelyDown;

    /* —— Cloudflare Worker circuit breaker ——
       Live Worker (/health, /wallet, unknown routes) intermittently hangs 8–30s.
       Parallel hung fetches exhaust browser per-host sockets and feel like
       “site won’t load” for returning users even when Vercel HTML + Supabase
       are healthy. After the first stall we skip non-essential CF for ~60s
       and rely on Supabase / Vercel fallbacks (no security disable). */
    var __cfOutageUntil=0;
    var __cfProbeArmed=false;
    function noteCfOutage(reason){
      __cfOutageUntil=Date.now()+60000;
      try{ window.__cfDegraded=1; window.__cfDegradedReason=String(reason||'stall'); }catch(e){}
      try{ window.__rsTrace && window.__rsTrace('cf-degraded', String(reason||'stall')); }catch(e2){}
      return true;
    }
    function clearCfOutage(){
      __cfOutageUntil=0;
      try{ window.__cfDegraded=0; }catch(e){}
    }
    function cfLikelyDown(){
      return Date.now()<Number(__cfOutageUntil||0);
    }
    function cfUrl(path){
      if(!path) return CF_API;
      if(/^https?:\/\//i.test(String(path))) return String(path);
      return CF_API + (String(path).charAt(0)==='/' ? path : '/'+path);
    }
    /** Timed CF fetch with circuit breaker. Never hang the boot path. */
    function cfFetch(path, opts, ms){
      opts=opts||{};
      ms=Number(ms)||4000;
      if(cfLikelyDown()){
        return Promise.reject(new Error('cf_degraded'));
      }
      var url=cfUrl(path);
      return fetchWithTimeout(url, opts, ms).then(function(r){
        if(r && (r.status===502 || r.status===503 || r.status===504)){
          noteCfOutage('http_'+r.status);
        }
        return r;
      }).catch(function(err){
        var msg=String((err&&err.name)||'')+' '+String((err&&err.message)||err||'');
        if(/abort|timeout|cf_degraded|Failed to fetch|NetworkError|502|503|504/i.test(msg)){
          noteCfOutage(msg.slice(0,80));
        }
        throw err;
      });
    }
    function probeCfHealth(){
      if(__cfProbeArmed) return;
      __cfProbeArmed=true;
      try{
        cfFetch('/health', {cache:'no-store'}, 1500).then(function(r){
          if(r && r.ok){
            // Soft clear only if we were not recently degraded by a deeper stall.
            if(!cfLikelyDown()) clearCfOutage();
          } else {
            noteCfOutage('health_'+(r&&r.status));
          }
        }).catch(function(){ /* noteCfOutage already */ });
      }catch(e){ noteCfOutage('probe'); }
    }
    window.noteCfOutage=noteCfOutage;
    window.cfLikelyDown=cfLikelyDown;
    window.cfFetch=cfFetch;
    window.probeCfHealth=probeCfHealth;
    function readLocalReactionsMap(){
      try{return JSON.parse(localStorage.getItem('rs_reactions')||'{}')||{}}catch(e){return {}}
    }
    function writeLocalReactionsMap(map){
      try{localStorage.setItem('rs_reactions',JSON.stringify(map||{}))}catch(e){}
    }
    function readLocalLikesCountMap(){
      try{return JSON.parse(localStorage.getItem('rs_likes')||'{}')||{}}catch(e){return {}}
    }
    function writeLocalLikesCountMap(map){
      try{localStorage.setItem('rs_likes',JSON.stringify(map||{}))}catch(e){}
    }
    function countUniqueLikers(likedBy, reactions){
      var seen={};
      var n=0;
      function add(u){
        u=String(u||'').trim();
        if(!u||seen[u])return;
        seen[u]=1;n++;
      }
      try{(likedBy||[]).forEach(add)}catch(e){}
      try{Object.keys(reactions||{}).forEach(add)}catch(e){}
      return n;
    }
    function localLikesFloor(id){
      id=String(id||'');
      if(!id)return 0;
      var best=0;
      try{best=Math.max(best, Number(readLocalLikesCountMap()[id])||0)}catch(e){}
      try{
        var loc=readLocalReactionsMap()[id]||{};
        best=Math.max(best, Object.keys(loc||{}).length);
      }catch(e){}
      return best;
    }
    function knownLikes(id){
      id=String(id||'');
      if(!id)return 0;
      var best=localLikesFloor(id);
      function take(list){
        (list||[]).forEach(function(p){
          if(!(p&&String(p.id)===id))return;
          best=Math.max(best, Number(p.likes)||0, countUniqueLikers(p.likedBy, p.reactions));
        });
      }
      try{take(posts)}catch(e){}
      try{take(normalFeedPosts)}catch(e){}
      try{take(window.__videoCache)}catch(e){}
      return best;
    }
    function mergeReactionsMaps(){
      var out={};
      for(var i=0;i<arguments.length;i++){
        var m=arguments[i];
        if(!m||typeof m!=='object')continue;
        Object.keys(m).forEach(function(u){
          if(m[u]==null||m[u]==='')return;
          out[u]=m[u];
        });
      }
      return out;
    }
    function mergeLikedByLists(){
      var seen={};
      var out=[];
      for(var i=0;i<arguments.length;i++){
        var arr=arguments[i];
        if(!Array.isArray(arr))continue;
        arr.forEach(function(u){
          u=String(u||'').trim();
          if(!u||seen[u])return;
          seen[u]=1;out.push(u);
        });
      }
      return out;
    }
    function paintLikesDom(id, total){
      id=String(id||'');
      total=Number(total)||0;
      var label=String(total);
      try{
        document.querySelectorAll('[data-likes-id="'+id.replace(/"/g,'')+'"]').forEach(function(el){
          el.textContent=label;
        });
      }catch(e){}
    }
    function setLikesEverywhere(id, total, likedBy, reactions){
      id=String(id||'');
      total=Math.max(0, Number(total)||0);
      if(!id)return total;
      // Absolute assign: likes can decrease on unlike (unlike views which only rise).
      likedBy=Array.isArray(likedBy)?likedBy.slice():null;
      reactions=(reactions&&typeof reactions==='object')?Object.assign({},reactions):null;
      function apply(list){
        (list||[]).forEach(function(p){
          if(!(p&&String(p.id)===id))return;
          p.likes=total;
          if(likedBy) p.likedBy=likedBy.slice();
          if(reactions) p.reactions=Object.assign({},reactions);
        });
      }
      try{apply(posts)}catch(e){}
      try{apply(normalFeedPosts)}catch(e){}
      try{apply(window.__videoCache)}catch(e){}
      try{
        var cmap=readLocalLikesCountMap();
        cmap[id]=total;
        writeLocalLikesCountMap(cmap);
      }catch(e){}
      if(reactions){
        try{
          var rmap=readLocalReactionsMap();
          rmap[id]=Object.assign({},reactions);
          writeLocalReactionsMap(rmap);
        }catch(e){}
      }
      paintLikesDom(id, total);
      return total;
    }
    function mergeLikesValue(id, remoteLikes){
      return Math.max(Number(remoteLikes)||0, knownLikes(id), localLikesFloor(id));
    }
    function applyLikesSnapshot(id, snap){
      id=String(id||'');
      if(!id||!snap)return;
      var likes=Number(snap.likes)||0;
      var likedBy=Array.isArray(snap.likedBy)?snap.likedBy.slice():[];
      var reactions=(snap.reactions&&typeof snap.reactions==='object')?Object.assign({},snap.reactions):{};
      function apply(list){
        (list||[]).forEach(function(p){
          if(!(p&&String(p.id)===id))return;
          p.likes=likes;
          p.likedBy=likedBy.slice();
          p.reactions=Object.assign({},reactions);
        });
      }
      try{apply(posts)}catch(e){}
      try{apply(normalFeedPosts)}catch(e){}
      try{apply(window.__videoCache)}catch(e){}
      try{
        var cmap=readLocalLikesCountMap();
        cmap[id]=likes;
        writeLocalLikesCountMap(cmap);
      }catch(e){}
      try{
        var rmap=readLocalReactionsMap();
        rmap[id]=Object.assign({},reactions);
        writeLocalReactionsMap(rmap);
      }catch(e){}
      paintLikesDom(id, likes);
    }
    function persistLikes(id, state){
      id=String(id||'');
      state=state||{};
      if(!id)return Promise.resolve({ok:false,reason:'no_id'});
      var username=String(state.username||'').trim();
      var emoji=state.emoji==null||state.emoji===''?null:String(state.emoji);
      var prevEmoji=state.prevEmoji==null||state.prevEmoji===''?null:String(state.prevEmoji);
      var localReactions=(state.reactions&&typeof state.reactions==='object')?Object.assign({},state.reactions):{};
      var localLikedBy=Array.isArray(state.likedBy)?state.likedBy.slice():Object.keys(localReactions);
      var optimistic=Number(state.likes);
      if(!isFinite(optimistic)) optimistic=countUniqueLikers(localLikedBy, localReactions);
      var token=String(Date.now())+':'+Math.random().toString(36).slice(2,8);
      __likePersist[id]={token:token,t:Date.now(),likes:optimistic};
      // Cloudflare D1 (legacy path — may not touch Supabase)
      try{
        fetch(CF_API+'/posts/'+encodeURIComponent(id)+'/like',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:username,emoji:emoji||''})
        }).catch(function(){});
      }catch(e){}
      // Supabase is the source of truth for SPA feed rows — merge then write absolute state.
      return new Promise(function(resolve){
        try{
          if(typeof sb==='undefined' || !sb){
            resolve({ok:false,reason:'no_sb',error:'supabase_unavailable'});
            return;
          }
          if(supabaseLikelyDown()){
            resolve({ok:false,reason:'sb_outage',error:'exceed_cached_egress_quota'});
            return;
          }
          var key=/^\d+$/.test(id)?Number(id):id;
          sb.from('posts').select('likes_count,liked_by,reactions').eq('id',key).maybeSingle().then(function(q){
            if(__likePersist[id]&&__likePersist[id].token!==token) return {skipped:true};
            if(q&&q.error) throw q.error;
            clearSupabaseOutageBanner();
            var remote=q&&q.data||{};
            var remoteReactions={};
            try{
              if(remote.reactions&&typeof remote.reactions==='object') remoteReactions=Object.assign({},remote.reactions);
              else if(typeof remote.reactions==='string') remoteReactions=JSON.parse(remote.reactions)||{};
            }catch(e){remoteReactions={}}
            var remoteLikedBy=[];
            try{
              if(Array.isArray(remote.liked_by)) remoteLikedBy=remote.liked_by.slice();
              else if(typeof remote.liked_by==='string') remoteLikedBy=JSON.parse(remote.liked_by)||[];
            }catch(e){remoteLikedBy=[]}
            // Duplicate like from same user: keep one entry, no +1.
            var already=!!(username && (remoteLikedBy.indexOf(username)>=0 || remoteReactions[username]));
            if(username && emoji && already && prevEmoji){
              // Changing emoji only — still rewrite absolute state.
            } else if(username && emoji && already && !prevEmoji){
              // Client thought it was a new like but server already has it — sync, don't inflate.
              optimistic=Math.max(Number(remote.likes_count)||0, countUniqueLikers(remoteLikedBy, remoteReactions));
            }
            var merged=mergeReactionsMaps(remoteReactions, localReactions);
            if(username){
              if(emoji) merged[username]=emoji;
              else delete merged[username];
            }
            var likedBy=mergeLikedByLists(remoteLikedBy, localLikedBy, Object.keys(merged));
            if(username){
              if(emoji){
                if(likedBy.indexOf(username)<0) likedBy.push(username);
              }else{
                likedBy=likedBy.filter(function(u){return u!==username});
              }
            }
            var delta=0;
            if(username){
              if(emoji && !prevEmoji && !already) delta=1;
              else if(!emoji && prevEmoji) delta=-1;
            }
            var remoteCount=Number(remote.likes_count)||0;
            var next=Math.max(
              countUniqueLikers(likedBy, merged),
              remoteCount+delta,
              Number(optimistic)||0
            );
            if(delta<0) next=Math.max(countUniqueLikers(likedBy, merged), Math.max(0, remoteCount+delta));
            return sb.from('posts').update({
              likes_count:next,
              liked_by:likedBy,
              reactions:merged
            }).eq('id',key).select('likes_count,liked_by,reactions').maybeSingle().then(function(up){
              if(up&&up.error) throw up.error;
              if(__likePersist[id]&&__likePersist[id].token!==token) return {skipped:true};
              // Require a successful write response — never claim ok on silent failure.
              if(!up || !up.data) throw new Error('like_write_unconfirmed');
              var saved=up.data;
              var savedCount=Number(saved.likes_count);
              if(!isFinite(savedCount)) savedCount=next;
              var savedBy=likedBy;
              try{
                if(Array.isArray(saved.liked_by)) savedBy=saved.liked_by.slice();
              }catch(e){}
              var savedReact=merged;
              try{
                if(saved.reactions&&typeof saved.reactions==='object') savedReact=Object.assign({},saved.reactions);
              }catch(e){}
              setLikesEverywhere(id, savedCount, savedBy, savedReact);
              try{
                var post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null;
                if(post){
                  post.likes=savedCount;
                  post.likedBy=savedBy.slice();
                  post.reactions=Object.assign({},savedReact);
                  rememberFeedPost(post);
                }
              }catch(e){}
              try{paintPostEngagement(id)}catch(e){}
              return {ok:true,likes:savedCount,likedBy:savedBy,reactions:savedReact};
            });
          }).then(function(res){
            if(res&&res.skipped) resolve(res);
            else if(res&&res.ok) resolve(res);
            else resolve(res||{ok:false,reason:'empty'});
          }).catch(function(err){
            console.warn('likes persist',err);
            noteSupabaseOutage(err);
            resolve({ok:false,error:err,unavailable:isSupabaseUnavailableError(err)});
          });
        }catch(e){
          console.warn('likes persist',e);
          noteSupabaseOutage(e);
          resolve({ok:false,error:e,unavailable:isSupabaseUnavailableError(e)});
        }
      });
    }
    window.knownLikes=knownLikes;
    window.mergeLikesValue=mergeLikesValue;
    window.setLikesEverywhere=setLikesEverywhere;
    window.persistLikes=persistLikes;
    window.localLikesFloor=localLikesFloor;
    window.paintLikesDom=paintLikesDom;
    window.applyLikesSnapshot=applyLikesSnapshot;
    window.countUniqueLikers=countUniqueLikers;
    function countImpression(id, panel){
      id=String(id||'');
      if(!id||isDeletedId(id))return;
      var visit=__viewVisit[panel]||1;
      var key=panel+':'+visit+':'+id;
      if(__viewSeen[key])return;
      __viewSeen[key]=1;
      bumpViews(id,1);
    }
    function bindImpressions(panel, root){
      root=root||document;
      var nodes=root.querySelectorAll('[data-pid]');
      if(!nodes.length)return;
      if(!window.IntersectionObserver){
        Array.prototype.forEach.call(nodes,function(el){countImpression(el.getAttribute('data-pid'),panel)});
        return;
      }
      if(window.__impObs){try{window.__impObs.disconnect()}catch(e){}}
      var obs=new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if(!en.isIntersecting)return;
          var id=en.target.getAttribute('data-pid');
          if(id)countImpression(id,panel);
        });
      },{threshold:0.35,root:null});
      window.__impObs=obs;
      Array.prototype.forEach.call(nodes,function(el){obs.observe(el)});
    }
    function startViewVisit(panel){
      __viewVisit[panel]=(__viewVisit[panel]||1)+1;
      setTimeout(function(){bindImpressions(panel)},80);
    }
    var CF_API='https://ruiningsubs-api.0788adm.workers.dev';
    var SITE_CANONICAL='https://www.ruinexpose.com';
    var DEFAULT_DOC_TITLE='Ruining Subs (ruinexpose.com) | Public exposure board';
    var DEFAULT_DOC_DESC="They're public. Timer running. Share before they pay to hide. Photos, videos, ID cards — ruinexpose.com";
    function siteOrigin(){
      try{
        var o=String((location&&location.origin)||'');
        if(o && /^https?:\/\//i.test(o) && o.indexOf('file:')!==0 && o!=='null') return o;
      }catch(e){}
      return SITE_CANONICAL;
    }
    window.siteOrigin=siteOrigin;
    function postPath(id){
      return '/post/'+encodeURIComponent(String(id==null?'':id));
    }
    function postPermalink(id){
      return siteOrigin()+postPath(id);
    }
    window.postPath=postPath;
    window.postPermalink=postPermalink;
    function setMetaByName(name, content){
      try{
        var el=document.querySelector('meta[name="'+name+'"]');
        if(!el){el=document.createElement('meta');el.setAttribute('name',name);document.head.appendChild(el)}
        el.setAttribute('content',content==null?'':String(content));
      }catch(e){}
    }
    function setMetaByProp(prop, content){
      try{
        var el=document.querySelector('meta[property="'+prop+'"]');
        if(!el){el=document.createElement('meta');el.setAttribute('property',prop);document.head.appendChild(el)}
        el.setAttribute('content',content==null?'':String(content));
      }catch(e){}
    }
    function setCanonicalHref(href){
      try{
        var el=document.querySelector('link[rel="canonical"]');
        if(!el){el=document.createElement('link');el.setAttribute('rel','canonical');document.head.appendChild(el)}
        el.setAttribute('href',href);
      }catch(e){}
    }
    function applyPostSeoMeta(post){
      if(!post||post.id==null)return;
      // Same public alias as the post page (@SubN) — never leak anon_* into OG/meta.
      var userRaw=String(post.user||'').replace(/^@/,'');
      var user=(typeof shortDisplayUser==='function')?shortDisplayUser(userRaw):userRaw;
      if(/^anon[_:]/i.test(String(user)) || user==='anon' || user==='guest') user='Sub…';
      var rawTitle=String(post.title||'').replace(/\s+/g,' ').trim();
      var rawDesc=String(post.desc||post.description||'').replace(/\s+/g,' ').trim();
      var title=((user?user+': ':'')+(rawTitle||'Exposure post')).slice(0,90);
      var desc=(rawDesc||rawTitle||'Open this exposure on ruinexpose.com').slice(0,180);
      var url=postPermalink(post.id);
      var img='';
      try{
        img=(post.images&&post.images[0])||post.image||post.media_url||'';
        if(Array.isArray(img))img=img[0]||'';
        img=typeof publicMediaUrl==='function'?publicMediaUrl(img):String(img||'');
        if(!/^https?:\/\//i.test(img)) img=SITE_CANONICAL+'/icon-192.png';
      }catch(e){img=SITE_CANONICAL+'/icon-192.png'}
      try{document.title=title+' | Ruining Subs'}catch(e){}
      setMetaByName('description',desc);
      setMetaByName('robots','index,follow,max-image-preview:large');
      setMetaByName('googlebot','index,follow');
      setCanonicalHref(url);
      setMetaByProp('og:type','article');
      setMetaByProp('og:title',title);
      setMetaByProp('og:description',desc);
      setMetaByProp('og:url',url);
      setMetaByProp('og:image',img);
      setMetaByName('twitter:title',title);
      setMetaByName('twitter:description',desc);
      setMetaByName('twitter:image',img);
      try{
        var old=document.getElementById('rs-post-jsonld');
        if(old)old.remove();
        var s=document.createElement('script');
        s.type='application/ld+json';
        s.id='rs-post-jsonld';
        s.textContent=JSON.stringify({
          '@context':'https://schema.org',
          '@type':'SocialMediaPosting',
          headline:title,
          description:desc,
          url:url,
          image:img?[img]:undefined,
          author:user?{'@type':'Person',name:user}:undefined,
          isPartOf:{'@type':'WebSite',name:'Ruining Subs',url:SITE_CANONICAL+'/'}
        });
        document.head.appendChild(s);
      }catch(e){}
    }
    function restoreDefaultSeoMeta(){
      try{document.title=DEFAULT_DOC_TITLE}catch(e){}
      setMetaByName('description',DEFAULT_DOC_DESC);
      setMetaByName('robots','index,follow,max-image-preview:large');
      setMetaByName('googlebot','index,follow');
      setCanonicalHref(SITE_CANONICAL+'/');
      setMetaByProp('og:type','website');
      setMetaByProp('og:title',"RuiningSubs — they're public. Open it.");
      setMetaByProp('og:description','Live exposure board. Photos, videos, IDs. Share before they pay to delete.');
      setMetaByProp('og:url',SITE_CANONICAL+'/');
      setMetaByProp('og:image',SITE_CANONICAL+'/icon-192.png');
      setMetaByName('twitter:title','Ruining Subs (ruinexpose.com)');
      setMetaByName('twitter:description','Public exposure board at ruinexpose.com');
      setMetaByName('twitter:image',SITE_CANONICAL+'/icon-192.png');
      try{var old=document.getElementById('rs-post-jsonld');if(old)old.remove()}catch(e){}
    }
    window.applyPostSeoMeta=applyPostSeoMeta;
    window.restoreDefaultSeoMeta=restoreDefaultSeoMeta;
    var THRONE_HOME='https://throne.com/mastersan';
    var PAYPAL_ME='https://www.paypal.me/MartinJimenez205';
    var BTC_WALLET='135nMgiNWpSniDT7X9bhrJYGEA71N245V9';
    var THRONE_PACK_5='https://throne.com/mastersan/item/86473EC5-CFDC-4A8C-93FE-153A3F248899';
    var THRONE_PACK_10='https://throne.com/mastersan/item/13E99487-F711-43D2-9845-BEF75A3F8CCB';
    var THRONE_PACK_25='https://throne.com/mastersan/item/4FF6EAA3-E5B1-4E11-A2E5-C5D7089062A7';
    var THRONE_PACK_50='https://throne.com/mastersan/item/8808A465-B36A-4530-8D16-828F9C694C8A';
    var THRONE_PACK_99='https://throne.com/mastersan/item/d7ae9529-3014-4403-954b-69a47d289e02';
    var THRONE_PRINT='https://throne.com/mastersan/item/01F215C1-ABE2-4A81-A582-49A7AFCA9C9E';
    var THRONE_CUSTOM_GAME=THRONE_PACK_25; // $25 custom roulette/dice (30 options)
    var THRONE_REMOVE=THRONE_PACK_5;
    var THRONE_PAGE=THRONE_PACK_99;
    var PAY_LINKS={
      coins5:{throne:THRONE_PACK_5,paypal:PAYPAL_ME+'/5'},
      coins10:{throne:THRONE_PACK_10,paypal:PAYPAL_ME+'/10'},
      coins25:{throne:THRONE_PACK_25,paypal:PAYPAL_ME+'/25'},
      coins50:{throne:THRONE_PACK_50,paypal:PAYPAL_ME+'/50'},
      coins99:{throne:THRONE_PACK_99,paypal:PAYPAL_ME+'/99'},
      remove:{throne:THRONE_REMOVE,paypal:PAYPAL_ME+'/5'},
      print:{throne:THRONE_PRINT,paypal:PAYPAL_ME+'/40'},
      page:{throne:THRONE_PAGE,paypal:PAYPAL_ME+'/99'},
      roulette:{throne:THRONE_PACK_5,paypal:PAYPAL_ME+'/5'},
      custom_roulette:{throne:THRONE_CUSTOM_GAME,paypal:PAYPAL_ME+'/25'},
      pin:{throne:THRONE_PACK_5,paypal:PAYPAL_ME+'/5'}
    };
    var CF_MEDIA='https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev';
    // Dual-host media strategy:
    // - R2 public host: Accept-Ranges + HTTP 206 → <video>/<img> playback (do not replace).
    // - Same-origin /api/media?key=… (and Worker /media once Range-patched): CORS + Range for fetch/canvas.
    // Playback/img tags → R2. fetch()/canvas/download → fetchableMediaUrl.
    // Some rows store image_url as a JSON array string — unpack before rewrite.
    function mediaObjectKey(u){
      u=String(u||'').trim();
      if(!u)return '';
      var m=u.match(/^https?:\/\/(?:ruiningsubs-api\.0788adm\.workers\.dev\/media\/|pub-b65c88e28c02405ba88db599e7c80d0f\.r2\.dev\/)([^?#]+)/i);
      if(m&&m[1]){
        try{return decodeURIComponent(m[1])}catch(e){return m[1]}
      }
      return '';
    }
    function publicMediaUrl(u){
      if(Array.isArray(u)){
        for(var ai=0;ai<u.length;ai++){
          var got=publicMediaUrl(u[ai]);
          if(got) return got;
        }
        return '';
      }
      u=String(u||'').trim();
      if(!u)return '';
      if(u.charAt(0)==='['){
        try{
          var arr=JSON.parse(u);
          if(Array.isArray(arr)) return publicMediaUrl(arr);
        }catch(e){}
      }
      var key=mediaObjectKey(u);
      if(key) return CF_MEDIA+'/'+key;
      var m=u.match(/^https?:\/\/ruiningsubs-api\.0788adm\.workers\.dev\/media\/([^?#]+)/i);
      if(m&&m[1]){
        try{return CF_MEDIA+'/'+decodeURIComponent(m[1])}catch(e){return CF_MEDIA+'/'+m[1]}
      }
      return u;
    }
    // CORS-capable URL for fetch/XHR/canvas.
    // Prefer Worker /media (CORS *). Do NOT route img/video element src here —
    // playback/display always uses publicMediaUrl → R2 (Range/206).
    // Avoid same-origin /api/media for default fetchable URLs: Vercel Hobby caps
    // response bodies (~4.5MB), which breaks large photos/videos on retry paths.
    function fetchableMediaUrl(u){
      if(Array.isArray(u)){
        for(var ai=0;ai<u.length;ai++){
          var got=fetchableMediaUrl(u[ai]);
          if(got) return got;
        }
        return '';
      }
      u=String(u||'').trim();
      if(!u)return '';
      if(u.charAt(0)==='['){
        try{
          var arr=JSON.parse(u);
          if(Array.isArray(arr)) return fetchableMediaUrl(arr);
        }catch(e){}
      }
      var key=mediaObjectKey(u);
      if(key) return CF_API+'/media/'+key;
      return u;
    }
    window.publicMediaUrl=publicMediaUrl;
    window.fetchableMediaUrl=fetchableMediaUrl;
    window.mediaObjectKey=mediaObjectKey;
    var SUPABASE_URL='https://snlpdolzhzcbbdyxqlnb.supabase.co';
    var SUPABASE_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

    function mapCfPost(r){
      if(!r)return null;
      var tags=r.tags;
      try{if(typeof tags==='string')tags=JSON.parse(tags)}catch(e){tags=[]}
      if(!Array.isArray(tags))tags=[];
      // Drop huge album: blobs from tag arrays — they bloat every feed payload/render
      tags=tags.filter(function(t){return String(t||'').indexOf('album:')!==0 && String(t||'').length<220});
      if(r.media_type==='video' && tags.indexOf('video')<0)tags.push('video');
      var created=r.created_at?Number(r.created_at):Date.now();
      var exp=r.expires_at?Number(r.expires_at):null;
      var optimized='';
      try{
        for(var ti=0;ti<tags.length;ti++){
          var ts=String(tags[ti]||'');
          if(ts.indexOf('optv:')===0){optimized=ts.slice(5);break}
        }
      }catch(e){}
      return {
        id:r.id,
        username:r.username||'anon',
        title:r.title||'',
        description:r.description||'',
        tags:tags,
        image_url:(r.media_type==='video'?(r.thumb_url||''):(r.media_url||r.thumb_url||'')),
        media_url:r.media_url||'',
        thumb_url:r.thumb_url||'',
        optimized_url:optimized||r.optimized_url||'',
        media_type:r.media_type||'',
        expires_at:exp?new Date(exp).toISOString():null,
        featured_until:r.featured_until?new Date(Number(r.featured_until)).toISOString():null,
        views:(typeof mergeViewsValue==='function'?mergeViewsValue(r.id,r.views):Number(r.views||0)),
        likes_count:r.likes_count||0,
        extensions_count:Number(r.extensions_count||0),
        extenders:r.extenders||'[]',
        extend_amount:(function(){var n=0;try{n=resolveExtendAmountMinutes(r,r.tags)}catch(e){n=Number(r.extend_amount||r.extend_mins)||0}return n>0?n:360})(),
        saves_count:Number(r.saves_count||0),
        downloads_count:Number(r.downloads_count||0),
        created_at:new Date(created).toISOString()
      };
    }
    function isCfPost(p){
      if(!p)return false;
      if(p._cf)return true;
      var id=String(p.id||'');
      return id.indexOf('-')>=0 && /[a-f]/i.test(id);
    }
    async function fetchCfFeed(type, limitOverride){
      var lim=Number(limitOverride)||0;
      if(!lim){
        if(type==='wall') lim=48;
        else if(type==='video') lim=40;
        else lim=100;
      }
      // CF can stall 10s+ on some routes — never block Telegram/Safari paint on it.
      // Circuit breaker skips CF entirely while Worker is degraded (feed is SB-backed).
      if(typeof cfLikelyDown==='function' && cfLikelyDown()) return [];
      var path='/feed?limit='+lim+(type&&type!=='wall'?('&type='+encodeURIComponent(type)):'');
      try{
        var r=await (typeof cfFetch==='function'
          ? cfFetch(path,{cache:'default'},4500)
          : fetchWithTimeout(CF_API+path,{cache:'default'},4500));
        var j=await r.json().catch(function(){return {}});
        return (j&&j.posts||[]).map(mapCfPost).filter(Boolean);
      }catch(e){
        return [];
      }
    }
    // Lean public feed columns — never request missing columns (HTTP 400 empties the feed).
    var SB_FEED_COLS='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
    /** Anon-key PostgREST read — immune to poison user JWT / session lock hangs. */
    async function fetchPublicSbPosts(extraQs, limit, cols){
      try{
        if(typeof supabaseLikelyDown==='function' && supabaseLikelyDown()) return [];
        var qs='select='+encodeURIComponent(cols||SB_FEED_COLS);
        if(extraQs) qs+='&'+extraQs;
        qs+='&limit='+encodeURIComponent(String(limit||120));
        var r=await fetchWithTimeout(SUPABASE_URL+'/rest/v1/posts?'+qs,{
          headers:{
            apikey:SUPABASE_KEY,
            Authorization:'Bearer '+SUPABASE_KEY,
            Accept:'application/json'
          },
          cache:'no-store'
        },7000);
        if(!r||!r.ok){
          if(r&&(r.status===401||r.status===403)){
            try{if(typeof recoverBadSupabaseJwt==='function') recoverBadSupabaseJwt('anon-feed-'+r.status)}catch(eR){}
          }
          return [];
        }
        var j=await r.json().catch(function(){return []});
        return Array.isArray(j)?j:[];
      }catch(e){
        try{if(typeof noteSupabaseOutage==='function') noteSupabaseOutage(e)}catch(e2){}
        return [];
      }
    }
    window.fetchPublicSbPosts=fetchPublicSbPosts;
    /**
     * Page through every Supabase post matching any of the given tags.
     * Replaces hard per-tag caps that truncated ID archives (~124 rows) and Wall ID/PEA.
     * Dedupes by id across tags. Does not touch other tables.
     */
    async function fetchSbPostsByTagsPaged(tags, opts){
      opts=opts||{};
      var cols=opts.cols||SB_FEED_COLS;
      var pageSize=Math.max(20, Math.min(200, Number(opts.pageSize)||100));
      var maxPages=Math.max(1, Math.min(50, Number(opts.maxPages)||30));
      var tagList=(Array.isArray(tags)?tags:[]).map(function(t){return String(t||'').trim()}).filter(Boolean);
      // Stable de-dupe — keep caller order (callers put primary generated_* tags first).
      var seenTag={};
      tagList=tagList.filter(function(t){ if(seenTag[t]) return false; seenTag[t]=1; return true; });
      var seen={};
      var out=[];
      function pushRows(rows){
        (rows||[]).forEach(function(r){
          if(!r||r.id==null)return;
          var k=String(r.id);
          if(seen[k])return;
          seen[k]=1;
          out.push(r);
        });
      }
      function tagCsFilter(tag){
        // Encode braces. Raw `cs.{tag}` 400s on curl/some intermediaries
        // ("malformed array literal") even though browser fetch often auto-encodes.
        return 'tags=cs.%7B'+encodeURIComponent(tag)+'%7D';
      }
      async function pageOneTag(tag){
        for(var page=0; page<maxPages; page++){
          var from=page*pageSize;
          var to=from+pageSize-1;
          var rows=[];
          // Prefer anon REST (immune to poison JWT) with offset pagination.
          try{
            if(typeof fetchPublicSbPosts==='function'){
              var qs=tagCsFilter(tag)+'&order=created_at.desc&offset='+from;
              // fetchPublicSbPosts appends &limit= — use pageSize as limit; offset via extraQs.
              rows=await fetchPublicSbPosts(qs, pageSize, cols);
            }
          }catch(eAnon){rows=[]}
          if((!rows||!rows.length) && typeof sb!=='undefined' && sb){
            try{
              var res=await sb.from('posts').select(cols).contains('tags',[tag]).order('created_at',{ascending:false}).range(from, to);
              if(res&&!res.error) rows=res.data||[];
            }catch(eSb){rows=[]}
          }
          pushRows(rows||[]);
          if(!rows||rows.length<pageSize) break;
        }
      }
      // Parallel per-tag: sequential paging under a short Wall timeout starved
      // generated_pea / pea after generated_id + idcard + id pages finished.
      await Promise.all(tagList.map(function(tag){
        return pageOneTag(tag).catch(function(){});
      }));
      out.sort(function(a,b){
        var ta=new Date(a.created_at||a.created||0).getTime();
        var tb=new Date(b.created_at||b.created||0).getTime();
        return tb-ta;
      });
      return out;
    }
    window.fetchSbPostsByTagsPaged=fetchSbPostsByTagsPaged;
    function parseExtendMins(tags, fallback){
      // fallback may be 0 (caller wants "no tag → 0"). Do not coerce 0→360.
      var def=fallback==null?360:Number(fallback);
      if(!isFinite(def)) def=360;
      if(!tags)return def;
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s]+/)}}
      if(!Array.isArray(tags))return def;
      for(var i=0;i<tags.length;i++){
        var m=String(tags[i]||'').match(/^ext(?:end)?_?(\d+)$/i);
        if(m){
          var v=Number(m[1]);
          return (isFinite(v)&&v>0)?v:def;
        }
      }
      return def;
    }
    function clampPubExtendMinutes(n){
      n=Number(n);
      if(!isFinite(n)||n<=0) return 0;
      n=Math.round(n);
      if(n<15) n=15;
      if(n>4320) n=4320;
      return n;
    }
    function tagExtendMinutes(tags){
      return clampPubExtendMinutes(parseExtendMins(tags, 0));
    }
    function columnExtendMinutes(src){
      if(!src) return 0;
      var n=Number(src.extendAmount!=null?src.extendAmount:src.extend_amount!=null?src.extend_amount:src.extend_mins);
      return clampPubExtendMinutes(n);
    }
    /** Publisher public extend amount — independent of cooldown (always 6h) and initial duration.
     * Prefer ext_N tag (written at create with the user's selection) over column, because CF/D1
     * responses often omit or default extend_amount to 360 even when the user chose 24h.
     */
    function resolveExtendAmountMinutes(src, tags){
      tags=tags!=null?tags:(src&&src.tags);
      var fromTag=tagExtendMinutes(tags);
      if(fromTag>0) return fromTag;
      var fromCol=columnExtendMinutes(src);
      if(fromCol>0) return fromCol;
      return 0;
    }
    /** Normalize expires_at for Supabase timestamptz — never send raw epoch ms (PostgREST rejects it). */
    function normalizeExpiresAtForDb(v){
      if(v==null||v==='') return null;
      if(typeof v==='number'){
        if(!isFinite(v)||v<=0) return null;
        var ms=v<1e12?Math.round(v*1000):Math.round(v);
        try{return new Date(ms).toISOString()}catch(e){return null}
      }
      if(v instanceof Date){
        try{return isNaN(v.getTime())?null:v.toISOString()}catch(e){return null}
      }
      var s=String(v).trim();
      if(!s) return null;
      if(/^\d+$/.test(s)){
        var n=Number(s);
        if(!isFinite(n)||n<=0) return null;
        var ms2=n<1e12?Math.round(n*1000):Math.round(n);
        try{return new Date(ms2).toISOString()}catch(e2){return null}
      }
      var t=Date.parse(s);
      if(isFinite(t)) try{return new Date(t).toISOString()}catch(e3){return null}
      return s;
    }
    /** Amount to persist on create — tags/selection win; never invent 360 when a real choice exists. */
    function intendedExtendAmountForWrite(src, tags){
      tags=tags!=null?tags:(src&&src.tags);
      var n=0;
      try{n=resolveExtendAmountMinutes(src, tags)}catch(e){n=0}
      if(n>0) return n;
      n=columnExtendMinutes(src);
      if(n>0) return n;
      return 0;
    }
    async function reconcilePostExtendAmount(postId, intendedMinutes){
      intendedMinutes=clampPubExtendMinutes(intendedMinutes);
      postId=postId!=null?postId:'';
      if(!intendedMinutes||postId===''||!sb) return null;
      try{
        var key=/^\d+$/.test(String(postId))?Number(postId):postId;
        var cur=await sb.from('posts').select('id,extend_amount,tags').eq('id', key).maybeSingle();
        var row=cur&&cur.data;
        if(!row) return null;
        var have=Number(row.extend_amount);
        if(have===intendedMinutes) return row;
        var up=await sb.from('posts').update({extend_amount:intendedMinutes}).eq('id', key).select('id,extend_amount,tags').maybeSingle();
        if(up&&up.data) return up.data;
      }catch(e){}
      return null;
    }
    function seedHash(s){
      var h=2166136261;
      s=String(s||'');
      for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
      return h>>>0;
    }
    /* —— Contextual auto-comment engine (lib/comment-engine.js) —— */
    function createCommentEngine(opts) {
      opts = opts || {};
      var nowFn = typeof opts.now === 'function' ? opts.now : function () { return Date.now(); };
      var storage = opts.storage || null;
      var HIST_KEY = opts.historyKey || 'rs_auto_cmt_hist';
      var STRUCT_KEY = opts.structureKey || 'rs_auto_cmt_struct';
      var HIST_MAX = opts.historyMax || 48;
      var cache = Object.create(null);
      var CACHE_MAX = 120;

      // Handles that do not impersonate real people.
      var AUTO_HANDLES = [
        'rx_auto', 'rx_pulse', 'board_note', 'feed_pulse', 'rx_watch',
        'auto_room', 'rx_signal', 'board_pulse', 'rx_hint', 'feed_note',
        'rx_spark', 'board_echo', 'rx_cue', 'pulse_bot', 'rx_nudge'
      ];

      var STYLE_ORDER = [
        'casual', 'sarcastic', 'curious', 'short', 'playful',
        'community', 'question', 'positive', 'critical', 'unexpected'
      ];

      // Static banks by style. Keep colloquial EN. Avoid unverifiable appearance claims.
      var BANKS = {
        casual: [
          'lol he actually posted this',
          'okay then',
          'well that happened',
          'not sneaking this one past the feed',
          'yeah this is up',
          'straight to the board',
          'wild drop',
          'alright noted',
          'here we go again',
          'posted and committed'
        ],
        sarcastic: [
          'brave choice honestly',
          'sure that was intentional',
          'hiding was never the plan huh',
          'bold strategy king',
          'privacy? never heard of her',
          'smooth move posting that',
          'really thought this would stay quiet',
          'peak confidence',
          'what a subtle approach',
          'mission failed successfully'
        ],
        curious: [
          'wait is this new',
          'how long has this been up',
          'anyone know the story here',
          'is there more after this',
          'what started this one',
          'curious how this lands',
          'context or just vibes',
          'so what happens next',
          'is the caption the whole story',
          'wonder if he meant to'
        ],
        short: [
          'leave it up',
          'still here',
          'screenshot saved',
          'pin this',
          'this stays',
          'keep scrolling',
          'noted',
          'yikes energy',
          'oh no',
          'say less',
          'clocks ticking',
          'board material'
        ],
        playful: [
          'the feed ate well today',
          'another one for the collection',
          'plot twist: he posted it himself',
          'main character behavior',
          'season finale energy',
          'this one has range',
          'chaos but make it public',
          'we see you',
          'entertaining drop',
          'not the side quest i expected'
        ],
        community: [
          'somebody extend this',
          'do not let him pay to hide',
          'keep him on the board',
          'who else is watching this',
          'crowd should sit with this one',
          'pass it around',
          'this deserves more eyes',
          'stay on the board',
          'dont bury it',
          'public record now'
        ],
        question: [
          'is this the first one',
          'did he really post this',
          'anyone else seeing this',
          'why is this still up',
          'more coming or just this',
          'timer still running?',
          'who put this on blast',
          'is the caption serious',
          'replay or one-time?',
          'was this meant to vanish'
        ],
        positive: [
          'honestly a clean drop',
          'respect for owning it',
          'commitment looks good here',
          'at least he posted it',
          'solid addition to the feed',
          'this one lands',
          'fair play posting it',
          'clear and public',
          'no half measures',
          'credit for showing up'
        ],
        critical: [
          'this one is worse',
          'not a great look',
          'he asked for it',
          'public fits',
          'shouldve thought twice',
          'hard to defend this',
          'rough drop',
          'this ages poorly',
          'no recovery arc here',
          'accountability incoming'
        ],
        unexpected: [
          'did not have this on my bingo card',
          'plot armor expired',
          'oddly specific post',
          'random but memorable',
          'left field drop',
          'huh',
          'unexpected and still up',
          'strange timing',
          'out of nowhere',
          'why does this feel louder'
        ]
      };

      // Dynamic templates. Tokens only filled from verified context.
      // {media} {topic} {hook} {timerPhrase} {album}
      var TEMPLATES = {
        casual: [
          'that {media} is just sitting here',
          'posted the {media} like it was nothing',
          '{hook} and still public',
          'feed got another {media}'
        ],
        sarcastic: [
          'nothing says subtle like this {media}',
          'yes please leave the {media} up',
          '{hook} — smooth',
          'privacy tip: maybe not the {media}'
        ],
        curious: [
          'is the {media} recent',
          'whats the story behind this {media}',
          'anyone else open the {media}',
          'does the caption match the {media}'
        ],
        short: [
          'keep the {media}',
          '{media} stays',
          'open the {media}',
          '{timerPhrase}'
        ],
        playful: [
          'the {media} kinda owns the feed rn',
          '{album} energy for real',
          'this {media} is doing numbers in my head',
          '{hook} hits different'
        ],
        community: [
          'dont let the {media} disappear',
          'extend before the {media} vanishes',
          'board should keep this {media}',
          'share the {media} around'
        ],
        question: [
          'more {media} after this or nah',
          'is {topic} the right tag',
          'timer still on this {media}?',
          'who drops a {media} like that'
        ],
        positive: [
          'clean {media} drop',
          'caption plus {media} is clear',
          'owning the {media} is rare',
          '{hook} works'
        ],
        critical: [
          'that {media} is a choice',
          'hard to walk back this {media}',
          '{hook} was a mistake',
          'the {media} does not help'
        ],
        unexpected: [
          'odd place for a {media} like this',
          'did not expect this {media} today',
          '{hook} came out of nowhere',
          'strange {media} timing'
        ]
      };

      var MEDIA_WORDS = {
        video: ['clip', 'video', 'vid'],
        image: ['photo', 'pic', 'shot'],
        album: ['album', 'set', 'gallery'],
        text: ['post', 'writeup', 'confession']
      };

      var TIMER_PHRASES = [
        'keep the timer going',
        'clock still running',
        'timer says he stays',
        'extend before it drops',
        'countdown looking thin',
        'time left is doing work'
      ];

      var HOOK_FALLBACKS = [
        'this post',
        'this drop',
        'this one',
        'the caption',
        'what he wrote'
      ];

      function seedHash(s) {
        var h = 2166136261;
        s = String(s || '');
        for (var i = 0; i < s.length; i++) {
          h ^= s.charCodeAt(i);
          h = Math.imul(h, 16777619);
        }
        return h >>> 0;
      }

      function mulberry32(a) {
        return function () {
          var t = (a += 0x6d2b79f5);
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
      }

      function pick(arr, rnd) {
        if (!arr || !arr.length) return '';
        return arr[Math.floor(rnd() * arr.length) % arr.length];
      }

      function uniqPush(list, item) {
        if (!item) return list;
        if (list.indexOf(item) < 0) list.push(item);
        return list;
      }

      function tokenize(text) {
        return String(text || '')
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, ' ')
          .split(/\s+/)
          .filter(function (w) { return w.length > 1; });
      }

      function structureKey(text) {
        var toks = tokenize(text);
        if (!toks.length) return '';
        var first = toks[0];
        var lenBand = toks.length <= 4 ? 'xs' : toks.length <= 9 ? 's' : toks.length <= 16 ? 'm' : 'l';
        return first + '|' + lenBand + '|' + (/\?$/.test(String(text).trim()) ? 'q' : 's');
      }

      function jaccard(a, b) {
        var ta = tokenize(a);
        var tb = tokenize(b);
        if (!ta.length || !tb.length) return 0;
        var setA = Object.create(null);
        var i;
        for (i = 0; i < ta.length; i++) setA[ta[i]] = 1;
        var inter = 0;
        var union = Object.create(null);
        for (i = 0; i < ta.length; i++) union[ta[i]] = 1;
        for (i = 0; i < tb.length; i++) {
          union[tb[i]] = 1;
          if (setA[tb[i]]) inter++;
        }
        var u = Object.keys(union).length;
        return u ? inter / u : 0;
      }

      function readHist() {
        if (!storage) return { texts: [], structs: [] };
        try {
          var texts = JSON.parse(storage.getItem(HIST_KEY) || '[]') || [];
          var structs = JSON.parse(storage.getItem(STRUCT_KEY) || '[]') || [];
          if (!Array.isArray(texts)) texts = [];
          if (!Array.isArray(structs)) structs = [];
          return { texts: texts, structs: structs };
        } catch (e) {
          return { texts: [], structs: [] };
        }
      }

      function writeHist(hist) {
        if (!storage) return;
        try {
          storage.setItem(HIST_KEY, JSON.stringify((hist.texts || []).slice(0, HIST_MAX)));
          storage.setItem(STRUCT_KEY, JSON.stringify((hist.structs || []).slice(0, HIST_MAX)));
        } catch (e) {}
      }

      function remember(text) {
        var hist = readHist();
        var norm = String(text || '').trim().toLowerCase();
        if (!norm) return;
        hist.texts = [norm].concat(hist.texts.filter(function (t) { return t !== norm; })).slice(0, HIST_MAX);
        var sk = structureKey(text);
        if (sk) {
          hist.structs = [sk].concat(hist.structs.filter(function (s) { return s !== sk; })).slice(0, HIST_MAX);
        }
        writeHist(hist);
      }

      function tooSimilar(text, used, hist) {
        var norm = String(text || '').trim().toLowerCase();
        if (!norm) return true;
        var i;
        for (i = 0; i < used.length; i++) {
          if (String(used[i]).toLowerCase() === norm) return true;
          if (jaccard(used[i], text) >= 0.72) return true;
        }
        var recent = (hist && hist.texts) || [];
        // Stronger check vs the very last few (consecutive posts).
        for (i = 0; i < Math.min(6, recent.length); i++) {
          if (recent[i] === norm) return true;
          if (jaccard(recent[i], text) >= 0.65) return true;
        }
        for (i = 6; i < Math.min(recent.length, HIST_MAX); i++) {
          if (recent[i] === norm) return true;
          if (jaccard(recent[i], text) >= 0.85) return true;
        }
        var sk = structureKey(text);
        var structs = (hist && hist.structs) || [];
        // Avoid same opening+length band in the last few.
        for (i = 0; i < Math.min(4, structs.length); i++) {
          if (sk && structs[i] === sk) return true;
        }
        return false;
      }

      function tagList(post) {
        var tags = (post && (post.tags || post.tag)) || [];
        if (typeof tags === 'string') {
          try { tags = JSON.parse(tags); } catch (e) { tags = String(tags).split(/[,\s]+/); }
        }
        if (!Array.isArray(tags)) return [];
        return tags.map(function (t) { return String(t || '').toLowerCase(); }).filter(Boolean);
      }

      function publicishTags(tags) {
        return (tags || []).filter(function (t) {
          if (!t) return false;
          if (t.indexOf('album:') === 0) return false;
          if (t.indexOf('optv:') === 0 || t.indexOf('vthumb:') === 0) return false;
          if (/^del:/i.test(t) || /^pic\d+:/i.test(t) || /^hot:\d+$/i.test(t)) return false;
          if (t === 'profile_gallery' || t === 'profile_only' || t === 'generated_id' || t === 'normal_feed') return false;
          if (/^gender_/.test(t) || /^ext_/.test(t) || /^uid:/i.test(t) || /^uuid:/i.test(t)) return false;
          if (t === 'video' || t === 'goontok' || t === 'man' || t === 'woman' || t === 'trans' || t === 'other') return false;
          if (t === 'confession' || t === 'confessions' || t === 'wall_text' || t === 'confession_post') return false;
          if (t === 'roulette' || t === 'dice' || t === 'challenge' || t === 'exposed' || t === 'status') return false;
          return t.length >= 2 && t.length <= 24 && !/^[0-9a-f-]{20,}$/i.test(t);
        });
      }

      function extractContext(post) {
        post = post || {};
        var tags = tagList(post);
        var desc = String(post.desc || post.description || post.body || '').trim();
        var title = String(post.title || '').trim();
        var mediaType = String(post.media_type || post._kind || '').toLowerCase();
        var images = post.images || post.imgs || [];
        if (!Array.isArray(images)) images = [];
        var image = post.image || post.image_url || post.media_url || '';
        var hasVideo =
          mediaType === 'video' ||
          tags.indexOf('video') >= 0 ||
          tags.indexOf('goontok') >= 0 ||
          /\.(mp4|webm|mov)(\?|$)/i.test(String(post.media_url || post.video || image || ''));
        var imgCount = images.length || (image ? 1 : 0);
        if (hasVideo) imgCount = Math.max(imgCount, 1);
        var hasAlbum = imgCount > 1 || tags.some(function (t) { return t.indexOf('album:') === 0; });
        var hasImage = !hasVideo && (imgCount > 0 || !!image);
        var textOnly = !hasVideo && !hasImage;
        var isConfession =
          tags.indexOf('confession') >= 0 ||
          tags.indexOf('confessions') >= 0 ||
          tags.indexOf('wall_text') >= 0 ||
          tags.indexOf('confession_post') >= 0 ||
          textOnly;
        var hasTimer = false;
        try {
          var exp = Number(post.expires || 0);
          if (!exp && post.expires_at) exp = new Date(post.expires_at).getTime();
          hasTimer = !!(exp && isFinite(exp) && exp > nowFn());
        } catch (e) {}
        var pubTags = publicishTags(tags);
        var topic = pubTags[0] || (isConfession ? 'confession' : hasVideo ? 'video' : hasImage ? 'photo' : 'post');
        var hook = '';
        var rawHook = (desc || title || '').replace(/\s+/g, ' ').trim();
        if (rawHook) {
          // Only use a short, non-graphic hook from caption — no invented visual detail.
          var words = rawHook.split(' ').filter(Boolean).slice(0, 6).join(' ');
          if (words.length >= 8 && words.length <= 48) hook = words;
        }
        var mediaKind = hasVideo ? 'video' : hasAlbum ? 'album' : hasImage ? 'image' : 'text';
        return {
          id: String(post.id || ''),
          hasVideo: hasVideo,
          hasImage: hasImage,
          hasAlbum: hasAlbum,
          textOnly: textOnly,
          isConfession: isConfession,
          hasTimer: hasTimer,
          hasDesc: !!(desc || title),
          topic: topic,
          hook: hook,
          mediaKind: mediaKind,
          pubTags: pubTags
        };
      }

      function fillTemplate(tpl, ctx, rnd) {
        var mediaPool = MEDIA_WORDS[ctx.mediaKind] || MEDIA_WORDS.text;
        var media = pick(mediaPool, rnd);
        var topic = ctx.topic || 'post';
        var hook = ctx.hook || pick(HOOK_FALLBACKS, rnd);
        var album = ctx.hasAlbum ? pick(['album', 'set', 'multi pic'], rnd) : pick(['post', 'drop'], rnd);
        var timerPhrase = pick(TIMER_PHRASES, rnd);
        return String(tpl || '')
          .replace(/\{media\}/g, media)
          .replace(/\{topic\}/g, topic)
          .replace(/\{hook\}/g, hook)
          .replace(/\{album\}/g, album)
          .replace(/\{timerPhrase\}/g, timerPhrase)
          .replace(/\s+/g, ' ')
          .trim();
      }

      function maybePunctuate(text, rnd, style) {
        text = String(text || '').trim();
        if (!text) return text;
        // Mostly no trailing period; questions keep ?.
        if (/\?$/.test(text)) return text;
        text = text.replace(/[.!]+$/g, '');
        var roll = rnd();
        if (style === 'question' && roll < 0.85) return text + '?';
        if (roll < 0.12) return text + '.';
        if (roll < 0.18) return text + '!';
        return text;
      }

      function maybeEmoji(text, rnd) {
        // Rare — most comments stay emoji-free.
        if (rnd() > 0.08) return text;
        var em = pick(['lol', 'fr', 'ngl', 'tbh'], rnd);
        if (rnd() < 0.5) return text + ' ' + em;
        return em + ' ' + text;
      }

      function contextualCandidates(ctx, style, rnd) {
        var out = [];
        var bank = BANKS[style] || [];
        var tpls = TEMPLATES[style] || [];
        var i;
        for (i = 0; i < bank.length; i++) out.push(bank[i]);
        for (i = 0; i < tpls.length; i++) {
          // Skip media templates when we lack that media; skip timer templates without timer.
          var tpl = tpls[i];
          if (/\{timerPhrase\}/.test(tpl) && !ctx.hasTimer) continue;
          if (/\{media\}/.test(tpl) && ctx.textOnly && style !== 'curious' && style !== 'question') {
            // Still allow some text-post templates via text media words.
          }
          out.push(fillTemplate(tpl, ctx, rnd));
        }
        // Extra context-specific lines (verified facts only).
        if (ctx.hasVideo) {
          uniqPush(out, 'that clip is staying up huh');
          uniqPush(out, 'video still on the board');
          uniqPush(out, 'replay this one');
        }
        if (ctx.hasImage && !ctx.hasAlbum) {
          uniqPush(out, 'photo still up');
          uniqPush(out, 'leave the photos up');
        }
        if (ctx.hasAlbum) {
          uniqPush(out, 'whole set is public');
          uniqPush(out, 'more than one pic up');
        }
        if (ctx.hasTimer) {
          for (i = 0; i < TIMER_PHRASES.length; i++) uniqPush(out, TIMER_PHRASES[i]);
        }
        if (ctx.isConfession || ctx.textOnly) {
          uniqPush(out, 'wild to put that in writing');
          uniqPush(out, 'heavy confession energy');
          uniqPush(out, 'text only and still loud');
        }
        if (ctx.hasDesc && ctx.hook) {
          uniqPush(out, 'caption already says a lot');
          uniqPush(out, 'read the caption twice');
        }
        if (ctx.pubTags && ctx.pubTags[0]) {
          uniqPush(out, '#' + ctx.pubTags[0] + ' on the board');
          uniqPush(out, 'tagged ' + ctx.pubTags[0] + ' for a reason');
        }
        return out.filter(Boolean);
      }

      function wordCount(text) {
        return tokenize(text).length;
      }

      function lengthBand(text) {
        var n = wordCount(text);
        if (n <= 4) return 'xs';
        if (n <= 9) return 's';
        if (n <= 16) return 'm';
        return 'l';
      }

      function preferLength(candidates, wantBand, rnd) {
        var matched = candidates.filter(function (c) { return lengthBand(c) === wantBand; });
        if (matched.length) return matched;
        return candidates;
      }

      function chooseStyle(ctx, slot, rnd) {
        // Bias styles by context + slot so consecutive comments differ.
        var weights = {
          casual: 12,
          sarcastic: 10,
          curious: 10,
          short: 14,
          playful: 9,
          community: 11,
          question: 10,
          positive: 8,
          critical: 9,
          unexpected: 7
        };
        if (ctx.hasTimer) {
          weights.community += 6;
          weights.question += 3;
        }
        if (ctx.isConfession || ctx.textOnly) {
          weights.curious += 5;
          weights.critical += 3;
          weights.question += 4;
        }
        if (ctx.hasVideo) {
          weights.playful += 3;
          weights.casual += 2;
        }
        if (slot === 1) weights.short += 6;
        if (slot === 2) weights.question += 4;
        if (slot === 3) { weights.community += 4; weights.unexpected += 3; }

        var total = 0;
        var i;
        for (i = 0; i < STYLE_ORDER.length; i++) total += weights[STYLE_ORDER[i]] || 0;
        var r = rnd() * total;
        for (i = 0; i < STYLE_ORDER.length; i++) {
          r -= weights[STYLE_ORDER[i]] || 0;
          if (r <= 0) return STYLE_ORDER[i];
        }
        return 'casual';
      }

      function lengthWant(slot, rnd) {
        var roll = rnd();
        if (slot === 1) {
          if (roll < 0.45) return 'xs';
          if (roll < 0.8) return 's';
          return 'm';
        }
        if (slot === 2) {
          if (roll < 0.2) return 'xs';
          if (roll < 0.55) return 's';
          if (roll < 0.9) return 'm';
          return 'l';
        }
        if (roll < 0.15) return 'xs';
        if (roll < 0.45) return 's';
        if (roll < 0.85) return 'm';
        return 'l';
      }

      function generateText(ctx, slot, usedTexts, salt, genOpts) {
        genOpts = genOpts || {};
        var shouldRemember = genOpts.remember !== false;
        var rnd = mulberry32((salt >>> 0) ^ (slot * 2654435761) ^ seedHash(ctx.id + ':' + slot));
        var hist = readHist();
        var attempts = 0;
        var last = '';
        var style = 'casual';
        while (attempts < 28) {
          attempts++;
          style = chooseStyle(ctx, slot, rnd);
          // Occasionally force style rotation away from previous used structure.
          if (attempts > 8) style = STYLE_ORDER[Math.floor(rnd() * STYLE_ORDER.length)];
          var cands = contextualCandidates(ctx, style, rnd);
          cands = preferLength(cands, lengthWant(slot, rnd), rnd);
          // Shuffle lightly via repeated picks.
          var raw = pick(cands, rnd) || pick(BANKS.short, rnd);
          raw = maybePunctuate(raw, rnd, style);
          if (rnd() < 0.15) raw = maybeEmoji(raw, rnd);
          last = raw;
          if (!tooSimilar(raw, usedTexts, hist)) {
            if (shouldRemember) remember(raw);
            return { text: raw, style: style, band: lengthBand(raw) };
          }
        }
        // Last resort: mutate with slot salt so we never hard-fail into the old identical list.
        var fallback = (last || pick(BANKS.unexpected, rnd) || 'odd timing on this one') + '';
        if (tooSimilar(fallback, usedTexts, hist)) {
          fallback = pick(['huh', 'noted', 'still here', 'okay then', 'wild drop'], rnd) || 'noted';
        }
        if (shouldRemember) remember(fallback);
        return { text: fallback, style: 'unexpected', band: lengthBand(fallback) };
      }

      function schedulePlan(postId, created) {
        var h = seedHash(String(postId));
        var roll = h % 100;
        // ~68% get at least one; taper for 2nd/3rd — similar volume, less rigid gates.
        var slots = [];
        if (roll >= 70) return slots;

        // Irregular delays (minutes) with secondary second-level jitter.
        var d1 = 5 + (h % 19); // 5–23 min
        var j1 = (h >> 3) % 47; // 0–46s
        slots.push({ slot: 1, at: created + d1 * 60000 + j1 * 1000 });

        if (roll < 50) {
          var d2 = 55 + ((h >> 5) % 95); // 55–149 min
          var j2 = ((h >> 9) % 73) * 1000;
          // Ensure gap from first is not a round fixed delta.
          var at2 = created + d2 * 60000 + j2;
          if (at2 < slots[0].at + 28 * 60000) at2 = slots[0].at + (28 + (h % 17)) * 60000 + j2;
          slots.push({ slot: 2, at: at2 });
        }
        if (roll < 24) {
          var d3 = 180 + ((h >> 11) % 260); // 180–439 min
          var j3 = ((h >> 13) % 89) * 1000;
          var at3 = created + d3 * 60000 + j3;
          var prev = slots[slots.length - 1].at;
          if (at3 < prev + 40 * 60000) at3 = prev + (40 + ((h >> 2) % 35)) * 60000 + j3;
          slots.push({ slot: 3, at: at3 });
        }
        return slots;
      }

      function pickHandle(postId, slot, used) {
        var h = seedHash(String(postId) + '#h' + slot);
        var name = AUTO_HANDLES[h % AUTO_HANDLES.length];
        var guard = 0;
        while (used.indexOf(name) >= 0 && guard < AUTO_HANDLES.length) {
          h = (h + 7) >>> 0;
          name = AUTO_HANDLES[h % AUTO_HANDLES.length];
          guard++;
        }
        return name;
      }

      function cacheKey(post) {
        var ctx = extractContext(post);
        return ctx.id + '|' + ctx.mediaKind + '|' + (ctx.hasTimer ? 1 : 0) + '|' + (ctx.hasDesc ? 1 : 0) + '|' + String(ctx.topic || '');
      }

      function pruneCache() {
        var keys = Object.keys(cache);
        if (keys.length <= CACHE_MAX) return;
        keys.slice(0, keys.length - CACHE_MAX).forEach(function (k) { delete cache[k]; });
      }

      function seedCommentsFor(post) {
        try {
          if (!post || post.id == null || post.id === '') return [];
          var created = Number(post.created || 0);
          if (!created && post.created_at) {
            created = new Date(post.created_at).getTime();
          }
          if (!created) created = nowFn() - 3600000;
          var now = nowFn();
          var plan = schedulePlan(post.id, created);
          if (!plan.length) return [];

          var key = cacheKey(post) + '|' + plan.map(function (s) { return s.slot + ':' + s.at; }).join(',');
          // Cache only texts that are due; recompute when more slots unlock.
          var dueSlots = plan.filter(function (s) { return now >= s.at; });
          if (!dueSlots.length) return [];
          var dueKey = key + '|due:' + dueSlots.map(function (s) { return s.slot; }).join('-');
          if (cache[dueKey]) return cache[dueKey].map(function (c) { return Object.assign({}, c); });

          var ctx = extractContext(post);
          var salt = seedHash(String(post.id));
          var usedTexts = [];
          var usedHandles = [];
          var out = [];
          // Do not write session history while resolving feed counts — only when shown.
          var rememberOnGen = !!(post && post.__rememberAutoComments);
          for (var i = 0; i < dueSlots.length; i++) {
            var sl = dueSlots[i];
            var gen = generateText(ctx, sl.slot, usedTexts, salt ^ (sl.slot * 9973), { remember: rememberOnGen });
            usedTexts.push(gen.text);
            var user = pickHandle(post.id, sl.slot, usedHandles);
            usedHandles.push(user);
            out.push({
              username: user,
              text: gen.text,
              created_at: new Date(sl.at).toISOString(),
              _seed: 1,
              _auto: 1,
              _style: gen.style,
              _band: gen.band
            });
          }
          cache[dueKey] = out;
          pruneCache();
          return out.map(function (c) { return Object.assign({}, c); });
        } catch (e) {
          return [];
        }
      }

      function mergeSeedComments(post, comments) {
        comments = comments || [];
        var seededPost = post ? Object.assign({}, post, { __rememberAutoComments: true }) : post;
        var seeds = seedCommentsFor(seededPost);
        seeds.forEach(function (s) {
          try { remember(s.text); } catch (e) {}
          if (!comments.some(function (z) {
            return String(z.text) === String(s.text) && String(z.username) === String(s.username);
          })) {
            comments.push(s);
          }
        });
        comments.sort(function (a, b) {
          return new Date(a.created_at || 0) - new Date(b.created_at || 0);
        });
        return comments;
      }

      // Flat bank for any legacy fallback callers — intentionally NOT the primary path.
      var SEED_LINES = [];
      STYLE_ORDER.forEach(function (st) {
        (BANKS[st] || []).forEach(function (line) { uniqPush(SEED_LINES, line); });
      });

      return {
        seedHash: seedHash,
        extractContext: extractContext,
        seedCommentsFor: seedCommentsFor,
        mergeSeedComments: mergeSeedComments,
        generateText: generateText,
        schedulePlan: schedulePlan,
        tooSimilar: tooSimilar,
        jaccard: jaccard,
        structureKey: structureKey,
        AUTO_HANDLES: AUTO_HANDLES,
        SEED_HANDLES: AUTO_HANDLES,
        SEED_LINES: SEED_LINES,
        BANKS: BANKS,
        STYLE_ORDER: STYLE_ORDER,
        remember: remember,
        readHist: readHist,
        clearCache: function () {
          cache = Object.create(null);
        }
      };
    }


    var __rsCommentEngine = createCommentEngine({
      now: function(){ return Date.now(); },
      storage: (function(){ try{ return window.localStorage; }catch(e){ return null; } })()
    });
    var SEED_HANDLES = __rsCommentEngine.SEED_HANDLES;
    var SEED_LINES = __rsCommentEngine.SEED_LINES;
    function seedCommentsFor(post){
      try{ return __rsCommentEngine.seedCommentsFor(post); }catch(e){ return []; }
    }
    function mergeSeedComments(post, comments){
      try{ return __rsCommentEngine.mergeSeedComments(post, comments); }catch(e){ return comments||[]; }
    }
    window.__rsCommentEngine = __rsCommentEngine;
    window.seedCommentsFor = seedCommentsFor;
    window.mergeSeedComments = mergeSeedComments;

    function cfRowToFeed(p){
      if(!p)return null;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))tags=[];
      var imgs=mergePostImages(p.image_url||p.media_url||'', tags, extractAlbumMarker(p.description||p.desc||'').concat(p.media_url?[p.media_url]:[]));
      if(!imgs.length && p.media_url) imgs=[p.media_url];
      var thumb=p.thumb_url||p.poster||(typeof parseVthumbTag==='function'?parseVthumbTag(tags):'')||'';
      if(thumb && (typeof isVideoUrl==='function' && isVideoUrl(thumb) || thumb===p.media_url)) thumb='';
      // Keep thumbs out of the gallery list — poster-only.
      if((p.media_type==='video'||(Array.isArray(tags)&&tags.indexOf('video')>=0)) && p.media_url && imgs.indexOf(p.media_url)<0) imgs.unshift(p.media_url);
      var created=p.created_at?new Date(p.created_at).getTime():Date.now();
      if(!isFinite(created)) created=Number(p.created_at)||Date.now();
      var displayUser=p.username||p.user||'anon';
      try{if(typeof displayAuthorName==='function') displayUser=displayAuthorName({user:displayUser,username:displayUser,tags:tags,user_id:p.user_id||null})||displayUser}catch(e){}
      return {
        id:p.id,user:displayUser,user_id:p.user_id||null,title:p.title||'',desc:stripAlbumMarker(p.description||p.desc||''),tags:tags,
        created:created,
        expires:(function(){var exp=p.expires_at?new Date(p.expires_at).getTime():0;try{var m=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};if(m[p.id]&&m[p.id].expires>exp)exp=m[p.id].expires}catch(e){}return exp})(),
        views:(typeof mergeViewsValue==='function'?mergeViewsValue(p.id,p.views):Number(p.views||0)),likes:(function(){
          var n=Number(p.likes_count||p.likes||0)||0;
          try{n=typeof mergeLikesValue==='function'?mergeLikesValue(p.id,n):n}catch(e){}
          try{
            var loc=(JSON.parse(localStorage.getItem('rs_reactions')||'{}')||{})[String(p.id)]||{};
            var extra=Object.keys(loc||{}).length;
            if(extra>n)n=extra;
          }catch(e){}
          return n;
        })(),extensions:(function(){
          var n=Number(p.extensions_count||p.extensions||0)||0;
          try{var m=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};if(m[p.id]&&Number(m[p.id].extensions)>n)n=Number(m[p.id].extensions)}catch(e){}
          try{
            var exp=p.expires_at?new Date(p.expires_at).getTime():0;
            var created=p.created_at?new Date(p.created_at).getTime():0;
            var amt=(function(){var n=0;try{n=resolveExtendAmountMinutes(p,tags)}catch(e){n=Number(p.extend_mins||p.extend_amount)||0}return (n>0?n:360)*60000})();
            if(exp&&created&&amt&&exp>created+amt){
              var guess=Math.round((exp-created-amt)/amt);
              if(guess>n)n=guess;
            }
          }catch(e){}
          return n;
        })(),extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(p,tags)}catch(e){n=Number(p.extend_mins||p.extend_amount)||0}return n>0?n:360})(),extenders:(function(){try{var x=p.extenders||[];if(typeof x==='string')x=JSON.parse(x);return Array.isArray(x)?x:[]}catch(e){return []}})(),likedBy:(function(){
          var by=[];
          try{if(Array.isArray(p.liked_by))by=p.liked_by.slice()}catch(e){}
          try{
            var loc=(JSON.parse(localStorage.getItem('rs_reactions')||'{}')||{})[String(p.id)]||{};
            Object.keys(loc||{}).forEach(function(u){if(by.indexOf(u)<0)by.push(u)});
          }catch(e){}
          return by;
        })(),
        image:imgs[0]||'',images:imgs,media_url:p.media_url||'',thumb_url:thumb||'',optimized_url:p.optimized_url||'',media_type:p.media_type||'',poster:(thumb && !(typeof isVideoUrl==='function' && isVideoUrl(thumb)))?thumb:'',featuredUntil:p.featured_until?new Date(p.featured_until).getTime():0,hotCount:(typeof parseHotTag==='function'?parseHotTag(tags):0)||0,
        savesCount:Number(p.saves_count||0),downloadsCount:Number(p.downloads_count||0),reactions:(function(){
          var r={};
          try{if(p.reactions&&typeof p.reactions==='object')r=Object.assign({},p.reactions)}catch(e){}
          try{
            var loc=(JSON.parse(localStorage.getItem('rs_reactions')||'{}')||{})[String(p.id)];
            if(loc&&typeof loc==='object')r=Object.assign({},r,loc);
          }catch(e){}
          return r;
        })(),_needImg:false,_imgFail:false,_cf:true,
        commentCount:(function(){
          var n=Number(p.comments_count||p.comment_count||p.comments||0)||0;
          try{n+=seedCommentsFor({id:p.id,created:created,desc:p.description||p.desc||'',title:p.title||'',tags:tags,media_type:p.media_type||'',media_url:p.media_url||'',image:imgs[0]||'',images:imgs,expires:(function(){var exp=p.expires_at?new Date(p.expires_at).getTime():0;return exp})()}).length}catch(e){}
          return n;
        })(),
        deletionTier:(function(){
          var col=normalizeDeletionTier(p.deletion_tier||p.deletionTier);
          if(col)return col;
          return parseDeletionTierTag(tags)||'legacy';
        })(),
        freeDeletionEnabled: !!(p.free_deletion_enabled===true || p.free_deletion_enabled===1 || p.free_deletion_enabled==='true' || normalizeDeletionTier(p.deletion_tier||p.deletionTier)==='deletable' || parseDeletionTierTag(tags)==='deletable'),
        free_deletion_enabled: !!(p.free_deletion_enabled===true || p.free_deletion_enabled===1 || p.free_deletion_enabled==='true')
      };
    }
    async function uploadCfFile(file){
      if(!file)return null;
      var fname=file.name||'file';
      var ctype=file.type||'application/octet-stream';
      if(/^video\//i.test(ctype) && !/\.(mp4|webm|mov|m4v)$/i.test(fname)){
        fname=fname.replace(/\.[a-z0-9]+$/i,'')+'_v.mp4';
        if(ctype==='video/quicktime') fname=fname.replace(/_v\.mp4$/,'_v.mov');
      }
      var sign=await fetch(CF_API+'/sign-upload',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({filename:fname,contentType:ctype})
      }).then(function(x){return x.json()});
      if(!sign||!sign.putPath)throw new Error('sign failed');
      var put=await fetch(CF_API+sign.putPath,{
        method:'PUT',
        headers:{'Content-Type':file.type||'application/octet-stream','X-Content-Type':file.type||'application/octet-stream'},
        body:file
      }).then(function(x){return x.json()});
      if(!put||!put.url)throw new Error(put&&put.error||'upload failed');
      return put.url;
    }
    var RESTRICTED_WORDS_USER_MESSAGE='Your post contains a restricted term. Please edit your content and try again.';
    async function getPublishAuthBearer(){
      try{
        if(!sb||!sb.auth||typeof sb.auth.getSession!=='function') return '';
        var sess=await sbAuthTimeout(sb.auth.getSession(), 5000);
        var token=sess&&sess.data&&sess.data.session&&sess.data.session.access_token;
        return token?String(token):'';
      }catch(e){return ''}
    }
    async function assertRestrictedWordsAllowed(fields){
      fields=fields||{};
      var headers={'Content-Type':'application/json'};
      try{
        var tok=await getPublishAuthBearer();
        if(tok) headers.Authorization='Bearer '+tok;
      }catch(e){}
      var body={
        action:'check',
        title:fields.title||'',
        description:fields.description!=null?fields.description:(fields.desc||''),
        text:fields.text||'',
        content:fields.content||'',
        caption:fields.caption||'',
        question:fields.question||'',
        tags:fields.tags||fields.hashtags||[],
        username:(fields.username||(currentUser&&currentUser.name)||'')
      };
      var r=await fetch('/api/restricted-words',{
        method:'POST',
        headers:headers,
        body:JSON.stringify(body),
        cache:'no-store'
      });
      var j=await r.json().catch(function(){return null});
      if(r.status===403 || (j&&(j.error==='restricted_term'||j.blocked))){
        var msg=(j&&j.message)||RESTRICTED_WORDS_USER_MESSAGE;
        var err=new Error(msg);
        err.code='restricted_term';
        err.userMessage=msg;
        throw err;
      }
      // Soft-fail open only for registered sessions if the API is down — anonymous
      // must not publish when the filter cannot be reached.
      if(!r.ok){
        var registered=false;
        try{registered=typeof isRegistered==='function'&&isRegistered()}catch(eR){}
        if(registered) return true;
        var err2=new Error(RESTRICTED_WORDS_USER_MESSAGE);
        err2.code='restricted_term';
        err2.userMessage=RESTRICTED_WORDS_USER_MESSAGE;
        throw err2;
      }
      return true;
    }
    window.assertRestrictedWordsAllowed=assertRestrictedWordsAllowed;

    /**
     * Server-stamp IP + country for anonymous publishes (fire-and-forget).
     * Real IP is taken from request headers in /api/publish-audit — never send IP from the client.
     */
    function stampAnonPublishMeta(postLike, usernameHint){
      try{
        if(!postLike||postLike.id==null) return;
        var uname=String(usernameHint||postLike.username||(currentUser&&currentUser.name)||'');
        var isAnon=false;
        try{isAnon=typeof isAnonymousAccount==='function'&&isAnonymousAccount()}catch(eA){isAnon=false}
        if(!isAnon){
          var low=uname.replace(/^@/,'').trim().toLowerCase();
          isAnon=!low||low==='guest'||low==='anon'||low.indexOf('anon_')===0||low.indexOf('anon:')===0;
        }
        if(!isAnon) return;
        var anonId='';
        try{anonId=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(eI){}
        if(!anonId && uname){
          var m=String(uname).match(/^anon[_:](.+)$/i);
          if(m) anonId=String(m[1]||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
        }
        var body={
          action:'stamp',
          post_id:String(postLike.id),
          username:uname,
          anon_id:anonId||undefined,
          account_type:'anonymous'
        };
        fetch('/api/publish-audit',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify(body),
          cache:'no-store',
          keepalive:true
        }).catch(function(){});
      }catch(eStamp){}
    }
    window.stampAnonPublishMeta=stampAnonPublishMeta;

    async function createCfPost(row){
      try{
        await assertRestrictedWordsAllowed({
          title:row&&row.title,
          description:row&&row.description,
          tags:row&&row.tags,
          username:row&&row.username,
          text:row&&row.text,
          caption:row&&row.caption,
          question:row&&row.question
        });
      }catch(eRw){
        throw eRw;
      }
      var r=await fetch(CF_API+'/posts',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(row)
      });
      var j=await r.json().catch(function(){return{}});
      // Require a real saved id — `{ok:true}` alone used to skip the SB fallback and left
      // Publish ID/PEA with phantom local `cf_*` rows that never appeared in All Posts.
      var cfSavedId=(function(x){
        if(!x||x.ok===false) return null;
        if(x.post&&x.post.id!=null) return x.post.id;
        if(x.data&&x.data.id!=null) return x.data.id;
        if(x.id!=null) return x.id;
        return null;
      })(j);
      if(r.ok && cfSavedId!=null){
        try{stampAnonPublishMeta({id:cfSavedId,username:row&&row.username}, row&&row.username)}catch(eS){}
        return j;
      }

      // CF D1 insert is currently broken ("16 values for 18 columns"). Fall back to Supabase
      // so GoonTok / video publish keeps working while the Worker schema is patched.
      var errMsg=(j&&j.error)||('Cloudflare post HTTP '+r.status);
      if(!sb) throw new Error(errMsg);
      try{
        var tags=row.tags||[];
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
        if(!Array.isArray(tags)) tags=[];
        if(String(row.media_type||'')==='video' && tags.indexOf('video')<0) tags=tags.concat(['video']);
        if(tags.indexOf('goontok')<0 && String(row.media_type||'')==='video') tags=tags.concat(['goontok']);
        // Videos: store ONLY the video URL in image_url. thumb_url is preview-only and
        // must never be packed into the media album (that caused video+photo duplicates).
        // Persist thumb as a vthumb: tag so Safari/Extend can restore poster without a SB column.
        var imageField=row.media_url||row.image_url||'';
        if(String(row.media_type||'')==='video'){
          try{
            var onlyVid=(typeof parseImages==='function'?parseImages(imageField):[imageField]).filter(function(u){
              return u && (typeof isVideoUrl!=='function' || isVideoUrl(u));
            })[0]||imageField;
            imageField=onlyVid;
          }catch(e){}
          try{
            if(row.thumb_url && typeof withVthumbTag==='function'){
              tags=withVthumbTag(tags, row.thumb_url);
            }
          }catch(e){}
        }
        var isVideo=String(row.media_type||'')==='video';
        // Timed Roulette / Dice / Tic Tac Toe proofs keep expires_at even when media is video.
        var isTimedGameWrite=false;
        try{
          if(row.expires_at){
            isTimedGameWrite=tags.some(function(t){
              var x=String(t||'').toLowerCase().replace(/^#/,'');
              return x==='roulette'||x==='roulette_task'||x==='dice'||x==='exposure_dice'
                ||x==='tic_tac_toe'||x==='ttt_challenge'||x==='challenge_proof'||x==='public_task'
                ||x.indexOf('game_badge_')===0||x.indexOf('game_origin:')===0||x.indexOf('game_task:')===0
                ||x==='feat:game_extend_v1'||x==='feat_game_extend_v1'||x==='game_extend_v1';
            });
          }
        }catch(eGameWrite){isTimedGameWrite=false}
        var intendedExt=(isVideo&&!isTimedGameWrite)?0:(intendedExtendAmountForWrite(row, tags)||0);
        // Timed posts must persist the publisher's choice. Only use legacy 360 when
        // neither column nor ext_N tag carried an amount (old clients).
        // Permanent ID/PEA + confession/text statuses stay at 0 — no auto-expiration.
        var isIdPeaWrite=tags.indexOf('generated_id')>=0||tags.indexOf('generated_pea')>=0||tags.indexOf('idcard')>=0||tags.indexOf('pea')>=0;
        var isConfessionWrite=tags.indexOf('confession')>=0||tags.indexOf('confessions')>=0||tags.indexOf('wall_text')>=0||tags.indexOf('confession_post')>=0;
        if(!(isVideo&&!isTimedGameWrite) && !(intendedExt>0)) intendedExt=(isIdPeaWrite||isConfessionWrite)?0:360;
        var expiresWrite=((isVideo&&!isTimedGameWrite)||isConfessionWrite)?null:normalizeExpiresAtForDb(row.expires_at);
        if(isConfessionWrite) intendedExt=0;
        var ins={
          username:row.username||'anon',
          title:row.title||'',
          description:row.description||'',
          tags:tags,
          image_url:imageField,
          expires_at:expiresWrite,
          extend_amount:intendedExt
        };
        try{
          var uidIns=row.user_id||(typeof getPermanentAccountId==='function'?getPermanentAccountId():'');
          if(uidIns) ins.user_id=String(uidIns).slice(0,64);
        }catch(eUidIns){}
        var tierCol=normalizeDeletionTier(row.deletion_tier||row.deletionTier||parseDeletionTierTag(tags));
        if(tierCol){
          ins.deletion_tier=tierCol;
          ins.free_deletion_enabled=(tierCol==='deletable');
        }
        if(row.owner_token_hash) ins.owner_token_hash=row.owner_token_hash;
        var up=await sb.from('posts').insert(ins).select('*').limit(1);
        if(up&&up.error && /user_id/i.test(String(up.error.message||''))){
          delete ins.user_id;
          up=await sb.from('posts').insert(ins).select('*').limit(1);
        }
        if(up&&up.error && /owner_token_hash|free_deletion_enabled/i.test(String(up.error.message||''))){
          delete ins.owner_token_hash;
          delete ins.free_deletion_enabled;
          up=await sb.from('posts').insert(ins).select('*').limit(1);
        }
        if(up&&up.error && /deletion_tier/i.test(String(up.error.message||''))){
          delete ins.deletion_tier;
          delete ins.free_deletion_enabled;
          up=await sb.from('posts').insert(ins).select('*').limit(1);
        }
        // Retry once if a stale caller still passed epoch-ms expires_at.
        if(up&&up.error && /date\/time|timestamptz|expires_at/i.test(String(up.error.message||''))){
          ins.expires_at=((isVideo&&!isTimedGameWrite)||isConfessionWrite)?null:normalizeExpiresAtForDb(row.expires_at);
          up=await sb.from('posts').insert(ins).select('*').limit(1);
        }
        if(up&&up.error) throw new Error(up.error.message||errMsg);
        var saved=(up&&up.data&&up.data[0])||null;
        if(!saved||saved.id==null) throw new Error(errMsg);
        // Belt-and-suspenders: DB default is 360 — force publisher amount if insert dropped it.
        if(!isVideo && intendedExt>0 && Number(saved.extend_amount)!==intendedExt){
          try{
            var fixed=await reconcilePostExtendAmount(saved.id, intendedExt);
            if(fixed&&fixed.extend_amount!=null) saved.extend_amount=fixed.extend_amount;
            else saved.extend_amount=intendedExt;
          }catch(eRec){saved.extend_amount=intendedExt}
        }
        var savedAmt=Number(saved.extend_amount!=null?saved.extend_amount:intendedExt)||0;
        try{stampAnonPublishMeta(saved, row&&row.username)}catch(eS2){}
        return {ok:true, post:{
          id:saved.id,
          username:saved.username,
          title:saved.title,
          description:saved.description,
          tags:saved.tags||tags,
          media_url:row.media_url||'',
          thumb_url:row.thumb_url||'',
          media_type:row.media_type||'video',
          created_at:saved.created_at,
          expires_at:saved.expires_at,
          extend_amount:savedAmt,
          extend_mins:savedAmt,
          deletion_tier:saved.deletion_tier||row.deletion_tier||row.deletionTier||null,
          _sb:true
        }, fallback:'supabase'};
      }catch(e){
        throw new Error((e&&e.message)||errMsg);
      }
    }
    function fetchWithTimeout(url, opts, ms){
      opts=opts||{};
      ms=Number(ms)||15000;
      var ctrl=typeof AbortController!=='undefined'?new AbortController():null;
      var timer=null;
      if(ctrl){
        timer=setTimeout(function(){try{ctrl.abort()}catch(e){}}, ms);
        opts=Object.assign({}, opts, {signal:ctrl.signal});
      }
      return fetch(url, opts).finally(function(){if(timer)clearTimeout(timer)});
    }
    /** Normalize CF/SB created_at values (ISO, ms, or unix seconds) → epoch ms. Never Date.now() fallback. */
    function adminRequestTimestamp(v){
      if(v==null||v==='') return 0;
      if(typeof v==='number' && isFinite(v)){
        if(v<=0) return 0;
        return v < 1e12 ? Math.round(v*1000) : Math.round(v);
      }
      var s=String(v).trim();
      if(!s) return 0;
      if(/^\d+(\.\d+)?$/.test(s)){
        var n=Number(s);
        if(!isFinite(n)||n<=0) return 0;
        return n < 1e12 ? Math.round(n*1000) : Math.round(n);
      }
      var t=Date.parse(s);
      return isFinite(t) && t>0 ? t : 0;
    }
    window.adminRequestTimestamp=adminRequestTimestamp;
    /** Exact request datetime for admin PayPal matching — always America/Bogota. Uses stored created_at only. */
    function formatAdminBogotaDateTime(v){
      var ms=adminRequestTimestamp(v);
      if(!ms) return '';
      try{
        var d=new Date(ms);
        var date=d.toLocaleDateString('es-CO',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit'});
        var time=d.toLocaleTimeString('es-CO',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
        return date+' · '+time+' (America/Bogota)';
      }catch(e){return ''}
    }
    window.formatAdminBogotaDateTime=formatAdminBogotaDateTime;
    async function cfCreateRequest(o){
      o=o||{};
      // Street Print must go through /api/print-submit (server validates FC spend or payment screenshot).
      // Blocking direct CF print_request calls closes the browser DevTools bypass of the old UI checks.
      if(/print/i.test(String(o.kind||''))){
        throw new Error('Use /api/print-submit for print orders');
      }
      var body={
        kind:String(o.kind||'payment'),
        user_id:String(o.user_id||o.user||((currentUser&&currentUser.name)||'guest')).replace(/^@/,''),
        user:String(o.user_id||o.user||((currentUser&&currentUser.name)||'guest')).replace(/^@/,''),
        amount:o.amount==null?'':String(o.amount),
        coins:Number(o.coins||0),
        post_id:o.postId==null?(o.post_id==null?'':String(o.post_id)):String(o.postId),
        provider:o.provider==null?'':String(o.provider),
        label:o.label==null?'':String(o.label),
        payload:o.payload||{},
        message:(o.payload&&o.payload.message)||o.message||''
      };
      // Prefer same-origin Vercel proxy — Safari/mobile often "Load failed" on workers.dev.
      try{
        var pr=await fetchWithTimeout('/api/admin-request',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify(body),
          cache:'no-store'
        }, 20000);
        var pj=await pr.json().catch(function(){return {}});
        if(pr.ok && pj && pj.ok!==false && (pj.request || (pj.channels&&pj.channels.notifs))){
          var pout=pj.request||{id:'NOTIF-'+(Date.now().toString(36)),kind:body.kind,status:'pending'};
          pout._email=pj.email||null;
          pout._channels=pj.channels||null;
          pout._notifs=pj.notifs||null;
          pout._duplicate=!!pj.duplicate;
          return pout;
        }
        if(pr.ok===false && pj && pj.error && pj.error!=='all_channels_failed'){
          // Fall through to direct CF for unexpected proxy errors.
          console.warn('admin-request proxy', pj.error||pr.status);
        }
      }catch(e){console.warn('admin-request proxy',e)}
      // Fallback: direct Cloudflare Worker
      var r=await fetchWithTimeout(CF_API+'/requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'}, 14000);
      var j=await r.json().catch(function(){return {}});
      if(!r.ok||j.ok===false)throw new Error((j&&j.error)||('Cloudflare request HTTP '+r.status));
      var out=j.request||j;
      if(j.email)out._email=j.email;
      if(j.duplicate)out._duplicate=true;
      return out;
    }
    // Admin auth: password is validated ONLY by Cloudflare Worker POST /admin/login.
    // No password plaintext, hash, or sealed credential is stored in this frontend.
    var RS_ADMIN_SESSION_VER='4';
    function purgeStaleAdminSession(){
      try{
        if(sessionStorage.getItem('rs_admin_session_ver')===RS_ADMIN_SESSION_VER) return;
        sessionStorage.removeItem('rs_admin');
        sessionStorage.removeItem('rs_admin_pass');
        sessionStorage.removeItem('rs_cf_admin_token');
        sessionStorage.removeItem('rs_admin_gate');
        sessionStorage.setItem('rs_admin_session_ver', RS_ADMIN_SESSION_VER);
      }catch(e){}
    }
    try{purgeStaleAdminSession()}catch(e){}
    function adminGateOpen(){
      // Unlinked /admin (or legacy #rs-ops) marks that the visitor intentionally opened the ops route.
      // Real authorization is still the Worker login token — this flag alone never unlocks admin body.
      try{return sessionStorage.getItem('rs_admin_gate')==='1'}catch(e){return false}
    }
    function openAdminRoute(opts){
      opts=opts||{};
      try{sessionStorage.setItem('rs_admin_gate','1')}catch(e){}
      showPanel('admin',{fromSecret:true,keepScroll:!!opts.keepScroll});
    }
    function clearAdminSession(){
      try{sessionStorage.removeItem('rs_admin')}catch(e){}
      try{sessionStorage.removeItem('rs_admin_pass')}catch(e){}
      try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
      try{sessionStorage.removeItem('rs_admin_gate')}catch(e){}
      try{
        var lock=document.getElementById('admin-lock');
        var body=document.getElementById('admin-body');
        var lo=document.getElementById('btn-admin-logout');
        if(lock)lock.style.display='block';
        if(body)body.style.display='none';
        if(lo)lo.style.display='none';
        var inp=document.getElementById('admin-pass-input');
        if(inp)inp.value='';
      }catch(e){}
    }
    function adminAuthHeaders(extra){
      var h=Object.assign({'Content-Type':'application/json'}, extra||{});
      try{
        var tok=sessionStorage.getItem('rs_cf_admin_token');
        if(tok) h.Authorization='Bearer '+tok;
      }catch(e){}
      return h;
    }
    async function cfAdminLogin(forcePass){
      try{var tok=sessionStorage.getItem('rs_cf_admin_token');if(tok&&forcePass==null)return tok}catch(e){}
      var pass=forcePass!=null?String(forcePass):'';
      if(!pass){try{pass=((document.getElementById('admin-pass-input')||{}).value||'').trim()}catch(e){}}
      // After unlock the password field is cleared — re-prompt so Approve/Reject still work on 401.
      if(!pass){
        try{pass=String(window.prompt('Admin password required to continue')||'').trim()}catch(e){pass=''}
      }
      if(!pass) throw new Error('Enter admin password');
      var r=await fetch(CF_API+'/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pass}),cache:'no-store'});
      var j=await r.json().catch(function(){return {}});
      if(!r.ok||!j.token)throw new Error((j&&(j.error==='wrong password'?'Wrong password':j.error))||('Cloudflare admin login HTTP '+r.status));
      try{sessionStorage.setItem('rs_cf_admin_token',j.token)}catch(e){}
      try{sessionStorage.removeItem('rs_admin_pass')}catch(e){}
      try{sessionStorage.setItem('rs_admin','1')}catch(e){}
      try{sessionStorage.setItem('rs_admin_session_ver', RS_ADMIN_SESSION_VER)}catch(e){}
      return j.token;
    }
    window.openAdminRoute=openAdminRoute;
    window.clearAdminSession=clearAdminSession;
    async function cfAdminRequests(status,kind){
      var token=await cfAdminLogin();
      var u=CF_API+'/admin/requests?limit=150'+(status?'&status='+encodeURIComponent(status):'')+(kind?'&kind='+encodeURIComponent(kind):'');
      var r=await fetch(u,{headers:{Authorization:'Bearer '+token},cache:'no-store'});
      if(r.status===401){try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){};token=await cfAdminLogin();r=await fetch(u,{headers:{Authorization:'Bearer '+token},cache:'no-store'})}
      var j=await r.json().catch(function(){return {}});
      if(!r.ok||j.ok===false)throw new Error((j&&j.error)||('Cloudflare admin requests HTTP '+r.status));
      return j.requests||[];
    }
    async function cfAdminApproveRequest(id,coins){
      var token=await cfAdminLogin();
      var r=await fetch(CF_API+'/requests/'+encodeURIComponent(String(id))+'/approve',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({admin_user:'admin',coins:Number(coins||0)}),cache:'no-store'});
      var j=await r.json().catch(function(){return {}});
      if(r.status===401){try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){};token=await cfAdminLogin();r=await fetch(CF_API+'/requests/'+encodeURIComponent(String(id))+'/approve',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({admin_user:'admin',coins:Number(coins||0)}),cache:'no-store'});j=await r.json().catch(function(){return {}})}
      if(!r.ok||j.ok===false)throw new Error((j&&j.error)||('Cloudflare approve HTTP '+r.status));
      return j;
    }
    async function cfAdminRejectRequest(id,reason){
      var token=await cfAdminLogin();
      var r=await fetch(CF_API+'/requests/'+encodeURIComponent(String(id))+'/reject',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({admin_user:'admin',reason:String(reason||'Rejected by admin')}),cache:'no-store'});
      var j=await r.json().catch(function(){return {}});
      if(r.status===401){try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){};token=await cfAdminLogin();r=await fetch(CF_API+'/requests/'+encodeURIComponent(String(id))+'/reject',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({admin_user:'admin',reason:String(reason||'Rejected by admin')}),cache:'no-store'});j=await r.json().catch(function(){return {}})}
      if(!r.ok||j.ok===false)throw new Error((j&&j.error)||('Cloudflare reject HTTP '+r.status));
      return j;
    }
    async function patchCfPost(id, body){
      if(!id)return {ok:false};
      var r=await fetch(CF_API+'/posts/'+encodeURIComponent(String(id)),{
        method:'PATCH',
        headers:adminAuthHeaders(),
        body:JSON.stringify(body||{})
      });
      return r.json().catch(function(){return {ok:false}});
    }
    /** Anon-key REST patch — bypasses user-JWT RLS that silently returns 0 updated rows. */
    async function adminSbAnonPatchPost(id, patch){
      id=String(id||'');
      if(!id||!SUPABASE_URL||!SUPABASE_KEY) return false;
      var key=/^\d+$/.test(id)?id:encodeURIComponent(id);
      var r=await fetch(SUPABASE_URL+'/rest/v1/posts?id=eq.'+key,{
        method:'PATCH',
        headers:{
          apikey:SUPABASE_KEY,
          Authorization:'Bearer '+SUPABASE_KEY,
          'Content-Type':'application/json',
          Prefer:'return=representation'
        },
        body:JSON.stringify(patch||{}),
        cache:'no-store'
      });
      if(!r.ok) return false;
      var rows=await r.json().catch(function(){return[]});
      return Array.isArray(rows)&&rows.length>0;
    }
    window.adminSbAnonPatchPost=adminSbAnonPatchPost;
    async function createCfNotif(row){
      row=row||{};
      try{
        var r=await fetchWithTimeout(CF_API+'/notifs',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify(row)
        }, 10000);
        var j=await r.json().catch(function(){return {ok:false,error:'invalid response'}});
        if(r.ok && j.ok!==false) return j;
        throw new Error((j&&j.error)||('notification HTTP '+r.status));
      }catch(directErr){
        // Same-origin fallback when workers.dev is blocked/timing out on mobile.
        try{
          var kind=String(row.type||row.kind||'payment');
          if(/print/i.test(kind)) kind='payment';
          var pr=await fetchWithTimeout('/api/admin-request',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({
              kind:kind,
              notify_only:true,
              user:row.from_username||row.from||((currentUser&&currentUser.name)||'guest'),
              post_id:row.post_id||'',
              message:row.message||'',
              label:kind,
              amount:''
            }),
            cache:'no-store'
          }, 15000);
          var pj=await pr.json().catch(function(){return {}});
          if(pr.ok && pj && (pj.ok || (pj.channels&&pj.channels.notifs))) return {ok:true,proxy:true,notifs:pj.notifs};
        }catch(e2){}
        throw directErr;
      }
    }
    async function fetchCfNotifs(to, type){
      var u=CF_API+'/notifs?to='+encodeURIComponent(to||'admin')+(type?('&type='+encodeURIComponent(type)):'');
      var r=await fetch(u,{cache:'no-store'});
      var j=await r.json().catch(function(){return {}});
      return j.notifs||[];
    }
    async function sendAdminSiteRequest(type, postId, user, message){
      type=String(type||'payment');
      postId=postId==null?null:String(postId);
      user=String(user||'user');
      message=String(message||'');
      var now=new Date().toISOString();
      var targets=['admin'];
      var results=[];
      for(var i=0;i<targets.length;i++){
        try{
          var r=await createCfNotif({to_username:targets[i],from_username:user,type:type,post_id:postId||'',message:message,created_at:now,read:false});
          results.push({to:targets[i],ok:!!(r&&r.ok!==false)});
        }catch(e){
          console.warn('Cloudflare request failed',e);
          results.push({to:targets[i],ok:false,error:String(e&&e.message||e)});
        }
      }
      return {ok:results.some(function(x){return x.ok}),results:results};
    }
    function markDeleted(id){
      id=String(id||'');
      if(!id)return;
      try{
        var d=JSON.parse(localStorage.getItem('rs_deleted')||'[]')||[];
        if(d.indexOf(id)<0)d.push(id);
        localStorage.setItem('rs_deleted',JSON.stringify(d.slice(-400)));
      }catch(e){}
    }
    function isDeletedId(id){
      try{
        var d=JSON.parse(localStorage.getItem('rs_deleted')||'[]')||[];
        return d.indexOf(String(id))>=0;
      }catch(e){return false}
    }
    /** Strip a deleted post from every in-memory + local cache so it cannot resurrect. */
    function purgePostEverywhere(id){
      id=String(id||'');
      if(!id)return;
      markDeleted(id);
      try{posts=(posts||[]).filter(function(p){return String(p.id)!==id})}catch(e){}
      try{normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==id})}catch(e){}
      try{window.__videoCache=(window.__videoCache||[]).filter(function(p){return String(p.id)!==id})}catch(e){}
      try{window.__feedRest=(window.__feedRest||[]).filter(function(p){return String(p.id)!==id})}catch(e){}
      try{window.__pinBoard=(window.__pinBoard||[]).filter(function(p){return String(p&&p.id)!==id})}catch(e){}
      try{
        ['rs_home_cache','rs_wall_cache','rs_videos','rs_home_cache_v2','rs_wall_cache_v2','rs_feed_cache'].forEach(function(k){
          var arr=JSON.parse(localStorage.getItem(k)||'[]')||[];
          if(Array.isArray(arr)) localStorage.setItem(k,JSON.stringify(arr.filter(function(p){return String(p&&p.id)!==id})));
        });
      }catch(e){}
      try{
        var won=JSON.parse(localStorage.getItem('rs_roulette_won_pins')||'{}')||{};
        if(won[id]){delete won[id];localStorage.setItem('rs_roulette_won_pins',JSON.stringify(won))}
      }catch(e){}
      try{clearFeaturedForPost(id)}catch(e){}
      try{retirePinBoardNotifs(id).catch(function(){})}catch(e){}
      try{
        localStorage.setItem('rs_deleted_broadcast', JSON.stringify({id:id,t:Date.now()}));
      }catch(e){}
      try{
        if(window.BroadcastChannel){
          if(!window.__rsDeleteBus) window.__rsDeleteBus=new BroadcastChannel('rs_posts');
          window.__rsDeleteBus.postMessage({type:'deleted',id:id,t:Date.now()});
        }
      }catch(e){}
      try{renderPosts()}catch(e){}
    }
    function showPostGone(id){
      id=String(id||currentDetailId||'');
      try{purgePostEverywhere(id)}catch(e){}
      try{if(typeof restoreDefaultSeoMeta==='function')restoreDefaultSeoMeta()}catch(e){}
      currentDetailId=null;
      var box=document.getElementById('detail-content');
      var html=''
        +'<div class="empty" style="padding:48px 18px;text-align:center">'
        +'<div style="font-size:18px;font-weight:900;margin-bottom:8px">This post is no longer available</div>'
        +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:18px">It was deleted and cannot be shown.</div>'
        +'<button class="btn btn-primary" type="button" onclick="showPanel(\'feed\')">Back to feed</button>'
        +'</div>';
      if(box){
        box.innerHTML=html;
        try{showPanel('detail')}catch(e){}
      }else{
        toast('This post is no longer available');
        try{showPanel('feed')}catch(e){}
      }
      try{
        if(id) history.replaceState({panel:'detail',gone:1,post:String(id)},'','/post/'+encodeURIComponent(String(id)));
      }catch(e){}
    }
    window.purgePostEverywhere=purgePostEverywhere;
    window.showPostGone=showPostGone;
    function applyRemotePostDeleted(id){
      id=String(id||'');
      if(!id)return;
      purgePostEverywhere(id);
      try{renderPosts()}catch(e){}
      try{renderNormalFeed()}catch(e){}
      try{syncExtendedPanel(window.__feedRest||posts)}catch(e){}
      if(String(currentDetailId)===id) showPostGone(id);
    }
    try{
      window.addEventListener('storage',function(ev){
        if(!ev||ev.key!=='rs_deleted_broadcast')return;
        try{
          var j=JSON.parse(ev.newValue||'{}')||{};
          if(j&&j.id) applyRemotePostDeleted(j.id);
        }catch(e){}
      });
    }catch(e){}
    try{
      if(window.BroadcastChannel){
        window.__rsDeleteBus=new BroadcastChannel('rs_posts');
        window.__rsDeleteBus.onmessage=function(ev){
          var d=ev&&ev.data;
          if(d&&d.type==='deleted'&&d.id) applyRemotePostDeleted(d.id);
        };
      }
    }catch(e){}
    try{markDeleted('491ef088-831c-4345-b507-471fcd635f2f')}catch(e){}
    try{markDeleted('1792566465151')}catch(e){}
    async function deleteCfPost(id){
      if(!id)return {ok:false};
      var r=await fetch(CF_API+'/posts/'+encodeURIComponent(String(id)),{
        method:'DELETE',
        headers:adminAuthHeaders({}),
        cache:'no-store'
      });
      return r.json().catch(function(){return {ok:false}});
    }

    var sb=null;
    function bindSbAuthListener(client){
      if(!client||!client.auth||window.__rs_recovery_auth_bound) return;
      window.__rs_recovery_auth_bound=true;
      // Single auth listener — recovery + session sync. Duplicate handlers re-open
      // recovery UI (freeze) and fight login/logout shell visibility.
      // IMPORTANT: keep this callback synchronous. Never await Supabase/DB here
      // (deadlocks the auth lock and freezes getSession / navigation). Defer work
      // with setTimeout so auth state updates first; load profile data afterwards.
      client.auth.onAuthStateChange(function(event, session){
        try{
          if(event==='PASSWORD_RECOVERY'){
            window.__rs_recovery=true;
            window.__rs_recovery_session_ok=!!(session&&session.user);
            setTimeout(function(){
              try{openRecoveryUI({sessionOk:!!(session&&session.user)})}catch(e){}
            },120);
            return;
          }
          if(event==='SIGNED_OUT'){
            if(window.__rs_recovery) return;
            setTimeout(function(){
              try{
                if(typeof applySignedOutLocal==='function') applySignedOutLocal({quiet:true});
                else if(typeof syncAuthShell==='function') syncAuthShell();
                if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({});
              }catch(e){}
            },0);
            return;
          }
          if(event==='SIGNED_IN' || event==='TOKEN_REFRESHED' || event==='INITIAL_SESSION' || event==='USER_UPDATED'){
            if(window.__rs_recovery) return;
            if(session&&session.user){
              // Debounce TOKEN_REFRESHED / repeated SIGNED_IN — same user must not
              // re-enter applyAuthFromSession in a tight loop (was stacking profile work).
              try{
                var uidEvt=String(session.user.id||'');
                var nowEvt=Date.now();
                if(event!=='SIGNED_IN' && window.__rsAuthAppliedId===uidEvt && window.__rsAuthAppliedAt && (nowEvt-window.__rsAuthAppliedAt)<4000){
                  return;
                }
                window.__rsAuthAppliedId=uidEvt;
                window.__rsAuthAppliedAt=nowEvt;
              }catch(eDeb){}
              setTimeout(function(){
                try{
                    if(typeof applyAuthFromSession==='function') applyAuthFromSession(session,{quiet:true,skipHeavy:true});
                    else if(typeof syncAuthShell==='function') syncAuthShell();
                    if((event==='SIGNED_IN' || event==='INITIAL_SESSION') && typeof releaseInteractionBlockers==='function'){
                      // force:true — invite overlays / rescue must not trap nav after login.
                      releaseInteractionBlockers({force:true,unlockBody:true});
                      setTimeout(function(){
                        try{releaseInteractionBlockers({force:true,unlockBody:true})}catch(e2){}
                      },400);
                    }
                  }catch(e){}
                },0);
              } else if(event==='SIGNED_IN' || event==='INITIAL_SESSION'){
                setTimeout(function(){
                  try{
                    if(typeof syncAuthShell==='function') syncAuthShell();
                    if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true});
                  }catch(e){}
                },0);
              }
          }
        }catch(err){console.error(err)}
      });
    }
    // Authenticated-only failure: a stale/corrupt JWT on the Supabase client makes
    // EVERY REST call 401 (feed, profiles, notifs) while guests (anon key) work.
    // CRITICAL (P0 emergency): MUST clear rs_role / registered shell too.
    // Keeping rs_role=user after dropping the JWT left isRegistered() true and
    // re-armed scheduleAuthenticatedHydrate → freeze storm on returning users.
    var __rsJwtRecoverAt=0;
    var __rsJwtRecoverInflight=null;
    window.__rsAuthSessionOk=false;
    function isJwtAuthError(err){
      try{
        var status=Number(err&&(err.status||err.statusCode||err.code))||0;
        if(status===401) return true;
        var s='';
        if(!err) s='';
        else if(typeof err==='string') s=err;
        else s=String(err.message||err.error_description||err.error||err.code||JSON.stringify(err)||'');
        return /invalid.?jwt|jwt.?expired|jwt.?malformed|bad_jwt|PGRST301|not.?authenticated|invalid.?claim|token.?expired|401/i.test(s);
      }catch(e){ return false; }
    }
    function clearPersistedSupabaseAuth(){
      try{
        var kill=[];
        for(var i=0;i<localStorage.length;i++){
          var k=localStorage.key(i);
          if(k && (/^sb-.*-auth-token/i.test(k) || /supabase\.auth\.token/i.test(k))) kill.push(k);
        }
        for(var j=0;j<kill.length;j++){ try{ localStorage.removeItem(kill[j]); }catch(e){} }
        try{ localStorage.removeItem('sb-snlpdolzhzcbbdyxqlnb-auth-token'); }catch(e2){}
        try{ localStorage.removeItem('sb-snlpdolzhzcbbdyxqlnb-auth-token-code-verifier'); }catch(e3){}
      }catch(e4){}
    }
    /** True when persisted sb-*-auth-token cannot be a usable session (malformed JWT).
     *  Does NOT clear merely-expired tokens that still have a refresh_token — those
     *  may still restore a valid session. */
    function storedSupabaseSessionCorrupt(){
      try{
        var raw=localStorage.getItem('sb-snlpdolzhzcbbdyxqlnb-auth-token');
        if(!raw){
          for(var i=0;i<localStorage.length;i++){
            var k=localStorage.key(i);
            if(k && /^sb-.*-auth-token$/i.test(k)){ raw=localStorage.getItem(k); break; }
          }
        }
        if(!raw) return false;
        var j=JSON.parse(raw);
        var at=j && j.access_token;
        if(!at || typeof at!=='string') return true;
        var parts=at.split('.');
        if(parts.length!==3) return true;
        try{
          var b64=parts[1].replace(/-/g,'+').replace(/_/g,'/');
          while(b64.length%4) b64+='=';
          var payload=JSON.parse(atob(b64));
          if(!payload || typeof payload!=='object') return true;
          // Completely unusable user JWT (no sub) — not anon/service either.
          var role=String(payload.role||'');
          if(!payload.sub && role!=='anon' && role!=='service_role') return true;
          // Authenticated sessions must carry a UUID subject — "poison"/garbage subs
          // are restored by createClient and 401 every posts query (Incognito-ok path).
          if(role!=='anon' && role!=='service_role'){
            if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(payload.sub||''))) return true;
          }
          return false;
        }catch(eDec){ return true; }
      }catch(e){ return true; }
    }
    function scrubCorruptSupabaseSession(reason){
      try{
        if(!storedSupabaseSessionCorrupt()) return false;
        try{window.__rsTrace && window.__rsTrace('jwt-scrub', reason||'corrupt-store')}catch(eT){}
        clearPersistedSupabaseAuth();
        window.__rsAuthSessionOk=false;
        return true;
      }catch(e){ return false; }
    }
    function recoverBadSupabaseJwt(reason){
      if(Date.now()-__rsJwtRecoverAt<8000) return __rsJwtRecoverInflight;
      __rsJwtRecoverAt=Date.now();
      try{window.__rsTrace && window.__rsTrace('jwt-recover', reason||'')}catch(eT){}
      window.__rsAuthSessionOk=false;
      __rsJwtRecoverInflight=Promise.resolve().then(async function(){
        try{
          if(sb&&sb.auth){
            // Local-only — do not hit the network; just drop the poison token.
            try{ await sb.auth.signOut({scope:'local'}); }catch(e1){
              try{ await sb.auth.signOut(); }catch(e2){}
            }
          }
        }catch(e){}
        try{ clearPersistedSupabaseAuth(); }catch(eClr){}
        // Force guest shell so hydrate / private REST stop. Login UI stays reachable.
        try{
          if(typeof applySignedOutLocal==='function') applySignedOutLocal({quiet:true,force:true});
          else {
            try{ localStorage.setItem('rs_role','guest'); }catch(eR){}
            try{ if(typeof syncAuthShell==='function') syncAuthShell(); }catch(eS){}
          }
        }catch(eOut){}
        try{ if(typeof showAuth==='function') showAuth('login',{noScroll:true}); }catch(eShow){}
        // Re-paint public feed with anon key; do not run auth hydrate storm here.
        try{
          window.__loadPostsAt=0; window.__loadPostsBusy=null;
          if(typeof loadPosts==='function') Promise.resolve(loadPosts()).catch(function(){});
        }catch(e3){}
      }).catch(function(){}).finally(function(){ __rsJwtRecoverInflight=null; });
      return __rsJwtRecoverInflight;
    }
    window.isJwtAuthError=isJwtAuthError;
    window.recoverBadSupabaseJwt=recoverBadSupabaseJwt;
    function ensureSbClient(){
      try{
        if(sb&&sb.auth) return sb;
        if(window.sb&&window.sb.auth){ sb=window.sb; bindSbAuthListener(sb); return sb; }
        if(!(window.supabase&&window.supabase.createClient)) return null;
        // Scrub undecodeable/malformed tokens BEFORE createClient restores them.
        // Valid sessions (including expired+refreshable) are preserved.
        try{ scrubCorruptSupabaseSession('pre-create'); }catch(eScrub){}
        sb=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{
          auth:{detectSessionInUrl:true,persistSession:true,autoRefreshToken:true},
          global:{
            fetch:function(url, options){
              return fetch(url, options).then(function(res){
                try{
                  var u=String(url||'');
                  if(res && u.indexOf(SUPABASE_URL)===0){
                    if(res.status===401){
                      recoverBadSupabaseJwt('fetch-401');
                    } else if(res.status===400 && /\/auth\/v1\/token/i.test(u)){
                      // Failed refresh_token grant — persisted session is dead.
                      recoverBadSupabaseJwt('refresh-400');
                    }
                  }
                }catch(e){}
                return res;
              });
            }
          }
        });
        window.sb=sb;
        bindSbAuthListener(sb);
        try{window.__rsTrace('sb-ready')}catch(e){}
        return sb;
      }catch(e){
        console.error(e);
        try{window.__rsTrace('sb-err', String(e&&e.message||e))}catch(e2){}
        return null;
      }
    }
    window.ensureSbClient=ensureSbClient;
    try{ensureSbClient()}catch(e){}
    try{
      if(window.__rsSbReady&&typeof window.__rsSbReady.then==='function'){
        window.__rsSbReady.then(function(){ try{ensureSbClient()}catch(e){} });
      }
    }catch(e){}

    
    function isRecoveryUrl(){
      try{
        // Only inspect the URL — do NOT treat __rs_recovery as a URL signal.
        // Otherwise checkRecoveryHash re-runs forever after tokens are cleared and
        // keeps re-opening the form (keyboard steal / freeze on iPhone).
        var h=(location.hash||'')+(location.search||'');
        if(/type=recovery|type%3Drecovery/i.test(h))return true;
        if(/access_token=/i.test(h) && /type=recovery/i.test(h))return true;
        if(/[?&#]code=/i.test(h) && /recovery|type=recovery/i.test(h))return true;
        if(typeof recoveryUrlError==='function' && recoveryUrlError()) return true;
        return false;
      }catch(e){return false}
    }

    // Admin password is never embedded as plaintext. Unlock uses hash + sealed Worker bridge.
    var TASK_THRONE='https://throne.com/mastersan/item/67a4d25f-9907-41fe-87cf-432425a4d52b';
    var TASK_PRICE='$10';
    var posts=[],profileCache={},imageCache={},avatarUrlCache={},currentUser=null,selectedCreateMin=1440,selectedExtendAmount=1440,selectedDeletionTier='deletable';
    var currentExtendPostId=null,currentDetailId=null,currentFilter='new',viewingSaved=false,photos=[],avatarData=null,bannerData=null,selectedGender='man',feedGenderFilter='all';
    var notifs=[],profileCache={},chatWith=null,msgPhoto=null,viewingUser=null;
    var bannedUsers={}; // username(lowercase) -> true
    /** Hard-deleted accounts — cannot register, log in, or publish again (admin permanent purge). */
    var PERMANENTLY_DELETED_USERNAMES={
      ukpakiumayr29:true,
      ukpaki29:true,
      // Sub13930 — NCII / blackmail reports; purged 2026-12-11
      anon_amwywhci18svjhn8br8:true,
      amwywhci18svjhn8br8:true
    };
    var PERMANENTLY_DELETED_AUTH_IDS={
      '3941a783-0543-46df-96b8-6aa3d21bb6fa':true
    };
    /** Static deleted-set check only — NEVER call resolveCurrentUsername / seedKnownUsernameAliases
     *  (those call back into isPermanentlyDeletedAccount and freeze the main thread). */
    function isPermanentlyDeletedUsernameRaw(username){
      var u=String(username||'').replace(/^@/,'').trim().toLowerCase();
      return !!(u && PERMANENTLY_DELETED_USERNAMES[u]);
    }
    function isPermanentlyDeletedAuthIdRaw(authId){
      var aid=String(authId||'').trim().toLowerCase();
      return !!(aid && PERMANENTLY_DELETED_AUTH_IDS[aid]);
    }
    function isPermanentlyDeletedAccount(username, authId){
      var u=String(username||'').replace(/^@/,'').trim().toLowerCase();
      if(isPermanentlyDeletedUsernameRaw(u)) return true;
      if(isPermanentlyDeletedAuthIdRaw(authId)) return true;
      // Alias lookup WITHOUT seedKnownUsernameAliases — direct map only.
      // Calling resolveCurrentUsername here caused infinite recursion once
      // rs_username_aliases was populated by list_aliases (authenticated freeze).
      try{
        if(u){
          var local=null;
          try{local=JSON.parse(localStorage.getItem('rs_username_aliases')||'{}')||{}}catch(e2){local={}}
          var row=(local&&local[u])||(typeof __usernameAliasMap!=='undefined'&&__usernameAliasMap&&__usernameAliasMap[u])||null;
          var cur=row&&row.current?String(row.current).replace(/^@/,'').trim().toLowerCase():'';
          if(cur && isPermanentlyDeletedUsernameRaw(cur)) return true;
          if(row&&row.user_id&&isPermanentlyDeletedAuthIdRaw(row.user_id)) return true;
        }
      }catch(e){}
      return false;
    }
    function isUserBanned(username){
      if(!username)return false;
      if(isPermanentlyDeletedAccount(username)) return true;
      return !!bannedUsers[String(username).toLowerCase()];
    }
    function sbQueryTimeout(promise, ms, fallback){
      ms=Number(ms)||7000;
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
    /** Auth calls must not hang forever (Telegram / Safari can stall fetch). */
    function sbAuthTimeout(promise, ms){
      ms=Number(ms)||18000;
      return new Promise(function(resolve){
        var settled=false;
        var t=setTimeout(function(){
          if(settled)return;
          settled=true;
          resolve({data:null,error:{message:'Request timed out. Check your connection and try again.',name:'AuthTimeout',status:408}});
        }, ms);
        Promise.resolve(promise).then(function(v){
          if(settled)return;
          settled=true;
          clearTimeout(t);
          resolve(v||{data:null,error:null});
        }).catch(function(e){
          if(settled)return;
          settled=true;
          clearTimeout(t);
          resolve({data:null,error:e||{message:'Auth request failed'}});
        });
      });
    }
    function recoveryUrlError(){
      try{
        var q=new URLSearchParams(location.search||'');
        var err=q.get('error')||q.get('error_code')||'';
        var desc=q.get('error_description')||q.get('error_desc')||'';
        if(!err && /error=/i.test(location.hash||'')){
          var hp=new URLSearchParams(String(location.hash||'').replace(/^#/,''));
          err=hp.get('error')||hp.get('error_code')||'';
          desc=hp.get('error_description')||'';
        }
        if(!err) return null;
        return {error:err,description:decodeURIComponent(String(desc||'').replace(/\+/g,' '))};
      }catch(e){return null}
    }
    function clearRecoveryUrlArtifacts(){
      try{
        var path=location.pathname||'/';
        var q=new URLSearchParams(location.search||'');
        ['code','error','error_code','error_description','type','access_token','refresh_token','token_hash'].forEach(function(k){q.delete(k)});
        var qs=q.toString();
        // Explicitly drop hash fragments (#access_token…&type=recovery) — replaceState
        // without a hash clears it, but keep the intent obvious for mobile WebViews.
        history.replaceState(null,'',path+(qs?('?'+qs):'')+(location.hash&&!/access_token=|type=recovery/i.test(location.hash)?location.hash:''));
      }catch(e){}
    }
    /**
     * Tear down leftover fullscreen layers that can sit at opacity:0 while still
     * capturing pointer events (post-login / post-recovery "frozen site").
     * By default only removes GHOST blockers (invisible but hit-testable). Pass
     * force:true after auth transitions to also close invite overlays.
     * Also probes elementFromPoint over the bottom nav and clears known shields
     * that are covering it while effectively invisible.
     * Never touches user data / accounts.
     */
    function releaseInteractionBlockers(opts){
      opts=opts||{};
      function isGhostOverlay(el){
        if(!el) return false;
        try{
          var st=window.getComputedStyle(el);
          if(st.display==='none' || st.visibility==='hidden') return false;
          var op=parseFloat(st.opacity);
          if(isNaN(op)) op=1;
          // Invisible (or nearly) but still receiving hits → freeze the whole site.
          if(op>0.05 && st.pointerEvents!=='none') return false;
          var r=el.getBoundingClientRect();
          if(r.width<40 || r.height<40) return false;
          return st.pointerEvents!=='none' || el.classList.contains('show') || el.classList.contains('hiding') || (el.style && el.style.display==='block');
        }catch(e){return false}
      }
      function clearKnownShield(el){
        if(!el || !el.id) return false;
        try{
          if(el.id==='modal-tg'){ el.classList.remove('show'); return true; }
          if(el.id==='modal-tg-group'){
            el.classList.remove('show'); el.classList.remove('hiding');
            el.setAttribute('aria-hidden','true');
            try{el.style.pointerEvents='none';el.style.opacity='0'}catch(ePe){}
            return true;
          }
          if(el.id==='side-menu-bg'){
            el.classList.remove('show'); el.style.display='none';
            try{el.style.pointerEvents='none'}catch(eBg){}
            return true;
          }
          if(el.id==='side-menu'){
            el.classList.remove('open'); el.setAttribute('aria-hidden','true');
            return true;
          }
          if(el.id==='rs-boot-rescue'){ el.remove(); return true; }
          if(el.id==='rs-levelup'){ el.classList.remove('show'); return true; }
          if(el.id==='video-upload-progress' && !window.__publishingVideo){
            el.classList.remove('show'); el.setAttribute('aria-hidden','true'); return true;
          }
          if(el.id==='edit-profile-modal'){
            el.classList.remove('show');
            try{document.body.style.overflow=''}catch(eEp){}
            return true;
          }
          if(el.id==='boost-modal'){ el.style.display='none'; return true; }
          if(el.id==='lightbox' || (el.classList && el.classList.contains('lb-overlay'))){
            el.classList.remove('on'); return true;
          }
        }catch(e){}
        return false;
      }
      try{
        var tg=document.getElementById('modal-tg');
        if(tg && (opts.force || isGhostOverlay(tg))){
          tg.classList.remove('show');
        }
      }catch(e){}
      try{
        var tgg=document.getElementById('modal-tg-group');
        if(tgg && (opts.force || isGhostOverlay(tgg) || tgg.classList.contains('hiding'))){
          tgg.classList.remove('show');
          tgg.classList.remove('hiding');
          tgg.setAttribute('aria-hidden','true');
          try{tgg.style.pointerEvents='none';tgg.style.opacity='0'}catch(ePe){}
        }
      }catch(e2){}
      try{
        var bg=document.getElementById('side-menu-bg');
        var sm=document.getElementById('side-menu');
        var menuOpen=!!(sm && sm.classList.contains('open'));
        if(!menuOpen && bg && (opts.force || isGhostOverlay(bg) || (bg.style.display==='block' && !bg.classList.contains('show')))){
          bg.classList.remove('show');
          bg.style.display='none';
          try{bg.style.pointerEvents='none'}catch(eBg){}
        }
        if((opts.force || (!menuOpen && sm && isGhostOverlay(sm))) && sm){
          sm.classList.remove('open');
          sm.setAttribute('aria-hidden','true');
          if(bg && (opts.force || !menuOpen)){bg.classList.remove('show');bg.style.display='none';try{bg.style.pointerEvents='none'}catch(eBg2){}}
        }
      }catch(e3){}
      try{
        var lu=document.getElementById('rs-levelup');
        if(lu && (opts.force || isGhostOverlay(lu))) lu.classList.remove('show');
      }catch(e4){}
      try{
        var rescue=document.getElementById('rs-boot-rescue');
        // Drop rescue whenever the shell painted OR force — never leave z-max overlay up.
        if(rescue){
          var dropRescue=!!(opts.force || window.__rsBootPainted);
          if(!dropRescue){
            try{
              var act=document.querySelector('.panel.active');
              if(act && act.id && act.id!=='panel-feed' && act.offsetHeight>40) dropRescue=true;
              if(document.querySelector('#posts-container article.post')) dropRescue=true;
            }catch(eAlive){}
          }
          if(dropRescue) rescue.remove();
        }
      }catch(e5){}
      try{
        var vup=document.getElementById('video-upload-progress');
        if(vup && !window.__publishingVideo && (opts.force || isGhostOverlay(vup) || vup.classList.contains('show'))){
          // Only strip a stuck progress layer when not publishing.
          if(opts.force || isGhostOverlay(vup)){
            vup.classList.remove('show');
            vup.setAttribute('aria-hidden','true');
          }
        }
      }catch(e6){}
      try{
        var ep=document.getElementById('edit-profile-modal');
        if(ep && (opts.closeEdit || opts.force || isGhostOverlay(ep))){
          ep.classList.remove('show');
          try{document.body.style.overflow=''}catch(eEp){}
        }
      }catch(e7){}
      try{
        var boost=document.getElementById('boost-modal');
        if(boost && (opts.force || isGhostOverlay(boost))){
          boost.style.display='none';
        }
      }catch(eBoost){}
      try{
        var lb=document.getElementById('lightbox');
        if(lb && (opts.force || isGhostOverlay(lb))){
          lb.classList.remove('on');
        }
      }catch(eLb){}
      try{
        // Force-clear any stuck .modal-bg.show that covers the bottom nav.
        if(opts.force){
          document.querySelectorAll('.modal-bg.show').forEach(function(m){
            try{
              if(m.id==='extend-modal'||m.id==='remove-modal'||m.id==='pin-modal'||m.id==='free-removal-modal'||m.id==='allposts-guest-modal'||m.id==='game-pack-modal'||m.id==='donate-modal'){
                // Only tear down if invisible/ghost or login just forced a full unlock.
                if(isGhostOverlay(m) || opts.unlockBody){
                  m.classList.remove('show');
                }
              }
            }catch(eM){}
          });
        }
      }catch(eModals){}
      try{
        // Probe the bottom nav hit target — if a known shield sits on top while
        // invisible/ghosty, tear it down even when force was not requested.
        var nav=document.querySelector('.bottom-nav .nav-row')||document.querySelector('.bottom-nav');
        if(nav){
          var nr=nav.getBoundingClientRect();
          if(nr.width>20 && nr.height>10){
            var nx=nr.left+nr.width/2;
            var ny=nr.top+Math.min(22, Math.max(8, nr.height*0.4));
            var hit=document.elementFromPoint(nx, ny);
            if(hit && !(hit.closest && hit.closest('.bottom-nav,.nav-row'))){
              var node=hit;
              while(node && node!==document.body){
                var stHit=null;
                try{stHit=window.getComputedStyle(node)}catch(eSt){}
                var opHit=stHit?parseFloat(stHit.opacity):1;
                if(isNaN(opHit)) opHit=1;
                var known=node.id==='modal-tg-group'||node.id==='modal-tg'||node.id==='side-menu-bg'||node.id==='side-menu'||node.id==='rs-boot-rescue'||node.id==='rs-levelup'||node.id==='video-upload-progress'||node.id==='lightbox'||(node.classList&&node.classList.contains('lb-overlay'));
                // Invite modals that cover the bottom nav must yield — a near-black
                // #modal-tg left users unable to reach Feed after login/storage wipe.
                var inviteBlocking=node.id==='modal-tg'||node.id==='modal-tg-group';
                if(known && (opts.force || inviteBlocking || opHit<=0.05 || isGhostOverlay(node) || node.id==='rs-boot-rescue' || (node.id==='side-menu-bg'&&!node.classList.contains('show')) || (node.id==='side-menu'&&!node.classList.contains('open')))){
                  if(inviteBlocking && node.id==='modal-tg'){
                    try{softDismissTelegram('nav-probe')}catch(eSoft){ clearKnownShield(node); }
                  }else{
                    clearKnownShield(node);
                  }
                  break;
                }
                // Fullscreen fixed layer covering nav with near-zero opacity.
                if(stHit && stHit.position==='fixed' && opHit<=0.05 && stHit.pointerEvents!=='none'){
                  var fr=node.getBoundingClientRect();
                  if(fr.width>window.innerWidth*0.6 && fr.height>window.innerHeight*0.4){
                    try{node.style.pointerEvents='none'}catch(ePe2){}
                    try{node.classList.remove('show');node.classList.remove('on');node.classList.remove('hiding')}catch(eCls){}
                    break;
                  }
                }
                node=node.parentElement;
              }
            }
          }
        }
      }catch(eProbe){}
      try{
        if(opts.unlockBody) document.body.style.overflow='';
      }catch(e8){}
      try{
        // Reset stuck scroll-gesture latch so the next tap is not treated as a drag.
        if(window.__rsGesture) window.__rsGesture.moved=false;
      }catch(e9){}
    }
    window.releaseInteractionBlockers=releaseInteractionBlockers;
    /**
     * Soft update detector — polls lightweight /build.json (no-store) so a stale
     * SPA HTML document (bookmark to /wall, bfcache, odd CDN HIT) reloads once
     * when a new deploy lands. Never clears sessions; one reload per tab life.
     */
    function checkAppFreshness(){
      try{
        if(window.__rsFreshCheckBusy || window.__rsFreshReloaded) return;
        window.__rsFreshCheckBusy=true;
        fetchWithTimeout('/build.json?_='+Date.now(),{cache:'no-store',headers:{'Cache-Control':'no-cache'}},4000)
          .then(function(r){ return r && r.ok ? r.json() : null; })
          .then(function(j){
            window.__rsFreshCheckBusy=false;
            var remote=j && (j.build||j.version||j.id);
            var local=window.__RS_APP_BUILD||'';
            if(!remote || !local || String(remote)===String(local)) return;
            try{
              if(sessionStorage.getItem('rs_soft_reload_'+remote)==='1') return;
              sessionStorage.setItem('rs_soft_reload_'+remote,'1');
            }catch(e){}
            window.__rsFreshReloaded=1;
            try{ location.reload(); }catch(e2){}
          })
          .catch(function(){ window.__rsFreshCheckBusy=false; });
      }catch(e){ window.__rsFreshCheckBusy=false; }
    }
    window.checkAppFreshness=checkAppFreshness;
    /** Periodic ghost-overlay sweep — catches opacity:0 layers that ate all taps. */
    function armInteractionWatchdog(){
      if(window.__rsWatchdogArmed) return;
      window.__rsWatchdogArmed=1;
      setInterval(function(){
        try{
          if(document.hidden) return;
          // Probe includes elementFromPoint over bottom nav (see releaseInteractionBlockers).
          if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({});
        }catch(e){}
      }, 1800);
      try{
        document.addEventListener('visibilitychange', function(){
          if(!document.hidden){
            try{ releaseInteractionBlockers({}); }catch(e){}
            try{ checkAppFreshness(); }catch(e2){}
          }
        });
      }catch(e){}
      try{
        window.addEventListener('pageshow', function(ev){
          // bfcache restore — drop ghost layers + re-check deploy freshness.
          try{ releaseInteractionBlockers({force:!!(ev&&ev.persisted)}); }catch(e){}
          try{ checkAppFreshness(); }catch(e2){}
        });
      }catch(e){}
    }
    window.armInteractionWatchdog=armInteractionWatchdog;
    /** Component/network errors must not leave the shell frozen. */
    function armGlobalErrorRecovery(){
      if(window.__rsErrArmed) return;
      window.__rsErrArmed=1;
      try{
        window.addEventListener('error', function(){
          try{ if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({}); }catch(e){}
        });
      }catch(e){}
      try{
        window.addEventListener('unhandledrejection', function(){
          try{ if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({}); }catch(e){}
        });
      }catch(e){}
    }
    window.armGlobalErrorRecovery=armGlobalErrorRecovery;
    async function applyRecoveryTokensFromUrl(){
      if(!sb||!sb.auth) return {session:null,applied:false};
      try{
        var hash=String(location.hash||'').replace(/^#/,'');
        if(hash && /access_token=/i.test(hash)){
          var hp=new URLSearchParams(hash);
          var at=hp.get('access_token');
          var rt=hp.get('refresh_token')||'';
          var typ=hp.get('type')||'';
          if(at && (/recovery/i.test(typ) || /type=recovery/i.test(hash))){
            var setRes=await sbAuthTimeout(sb.auth.setSession({access_token:at,refresh_token:rt||at}),16000);
            if(setRes&&setRes.data&&setRes.data.session) return {session:setRes.data.session,applied:true};
            if(setRes&&setRes.error) return {session:null,applied:false,error:setRes.error};
          }
        }
      }catch(e){}
      try{
        var q=new URLSearchParams(location.search||'');
        var code=q.get('code');
        if(code && typeof sb.auth.exchangeCodeForSession==='function'){
          var ex=await sbAuthTimeout(sb.auth.exchangeCodeForSession(code),16000);
          if(ex&&ex.data&&ex.data.session) return {session:ex.data.session,applied:true};
          if(ex&&ex.error) return {session:null,applied:false,error:ex.error};
        }
      }catch(e2){}
      return {session:null,applied:false};
    }
    async function ensureRecoverySession(opts){
      opts=opts||{};
      var maxWait=Number(opts.maxWait)||12000;
      var urlErr=recoveryUrlError();
      if(urlErr){
        return {ok:false,expired:true,error:urlErr.description||urlErr.error||'Recovery link invalid or expired'};
      }
      if(!sb) return {ok:false,expired:false,error:'Database offline'};
      var started=Date.now();
      var lastErr=null;
      // First pass: let detectSessionInUrl work; then manually apply tokens if still empty.
      while(Date.now()-started<maxWait){
        try{
          var res=await sbAuthTimeout(sb.auth.getSession(),8000);
          var sess=res&&res.data&&res.data.session;
          if(sess&&sess.user){
            window.__rs_recovery=true;
            window.__rs_recovery_session_ok=true;
            return {ok:true,session:sess};
          }
          if(res&&res.error) lastErr=res.error;
        }catch(e){lastErr=e}
        if(!window.__rs_recovery_tokens_tried){
          window.__rs_recovery_tokens_tried=true;
          var applied=await applyRecoveryTokensFromUrl();
          if(applied&&applied.session){
            window.__rs_recovery=true;
            window.__rs_recovery_session_ok=true;
            return {ok:true,session:applied.session};
          }
          if(applied&&applied.error) lastErr=applied.error;
        }
        await new Promise(function(r){setTimeout(r,350)});
      }
      window.__rs_recovery_session_ok=false;
      var msg=(lastErr&&lastErr.message)||'Recovery link expired, already used, or could not be verified';
      return {ok:false,expired:true,error:msg};
    }
    function setRecoverySessionStatus(msg, kind){
      var el=document.getElementById('recovery-session-status');
      var resend=document.getElementById('btn-recovery-resend');
      if(!el) return;
      if(!msg){el.style.display='none';el.textContent='';if(resend)resend.style.display='none';return}
      el.style.display='block';
      el.textContent=msg;
      if(kind==='ok'){el.style.background='rgba(52,199,89,.12)';el.style.borderColor='rgba(52,199,89,.4)';el.style.color='#34c759'}
      else if(kind==='err'){el.style.background='rgba(255,59,48,.12)';el.style.borderColor='rgba(255,59,48,.4)';el.style.color='#ff6b6b'}
      else {el.style.background='rgba(255,106,0,.10)';el.style.borderColor='rgba(255,106,0,.35)';el.style.color='#ffb35c'}
      if(resend) resend.style.display=(kind==='err')?'block':'none';
    }
    async function loadBannedUsers(){
      if(!sb)return;
      try{
        var r=await sbQueryTimeout(
          sb.from('profiles').select('username,status,banned,suspended').or('banned.eq.true,status.eq.banned,status.eq.suspended,status.eq.deleted,suspended.eq.true').limit(500),
          5000,
          {data:[]}
        );
        var map={};
        (r&&r.data||[]).forEach(function(u){
          if(!u||!u.username)return;
          var st=String(u.status||'').toLowerCase();
          if(u.banned===true||u.suspended===true||st==='banned'||st==='suspended'||st==='deleted'){
            map[String(u.username).toLowerCase()]=true;
          }
        });
        Object.keys(PERMANENTLY_DELETED_USERNAMES).forEach(function(k){map[k]=true});
        bannedUsers=map;
      }catch(e){
        try{
          var r2=await sbQueryTimeout(sb.from('profiles').select('username,banned').eq('banned',true).limit(500),4000,{data:[]});
          var map2={};
          (r2&&r2.data||[]).forEach(function(u){if(u&&u.username)map2[String(u.username).toLowerCase()]=true});
          bannedUsers=map2;
        }catch(e2){console.warn('loadBannedUsers',e2)}
      }
    }

    function compressImage(file, maxW, maxBytes, quality){
      // Fast, light photo optimization: enough compression for mobile upload
      // without making the image look visibly degraded.
      maxW=maxW||1200; maxBytes=maxBytes||350000; quality=quality||0.68;
      return new Promise(function(resolve,reject){
        var url=URL.createObjectURL(file);
        var img=new Image();
        img.onload=function(){
          try{
            var w=img.width,h=img.height;
            if(w>maxW){h=Math.round(h*maxW/w);w=maxW}
            if(h>maxW){w=Math.round(w*maxW/h);h=maxW}
            var canvas=document.createElement('canvas');
            canvas.width=w;canvas.height=h;
            canvas.getContext('2d').drawImage(img,0,0,w,h);
            URL.revokeObjectURL(url);

            function finish(blob){
              if(!blob){resolve(file);return}
              var reader=new FileReader();
              reader.onload=function(){resolve(reader.result)};
              reader.onerror=reject;
              reader.readAsDataURL(blob);
            }

            // toBlob is asynchronous, so it does not freeze the UI like
            // repeated synchronous canvas.toDataURL() calls did.
            canvas.toBlob(function(blob){
              if(blob && blob.size<=maxBytes){
                finish(blob);
                return;
              }
              canvas.toBlob(finish,'image/jpeg',Math.max(0.48,quality-0.12));
            },'image/jpeg',quality);
          }catch(err){
            URL.revokeObjectURL(url);
            reject(err);
          }
        };
        img.onerror=function(){URL.revokeObjectURL(url);reject(new Error('Image load failed'))};
        img.src=url;
      });
    }
    function parseImages(raw){
      if(!raw)return[];
      if(Array.isArray(raw)) return raw.filter(Boolean).map(String);
      if(typeof raw!=='string')return[];
      if(raw.charAt(0)==='['){try{var a=JSON.parse(raw);return Array.isArray(a)?a.filter(Boolean).map(String):[]}catch(e){return[]}}
      return [raw];
    }
    // For video posts: gallery = video file(s) only. Image URLs become poster/thumb, never a 2nd photo.
    function splitVideoAndPoster(urls){
      urls=(urls||[]).filter(Boolean).map(function(u){return typeof publicMediaUrl==='function'?publicMediaUrl(u):String(u)});
      var videos=[], posters=[];
      urls.forEach(function(u){
        if(!u)return;
        if(typeof isVideoUrl==='function' && isVideoUrl(u)) videos.push(u);
        else if(typeof isImageUrl==='function' && isImageUrl(u)) posters.push(u);
        else if(/\.(jpe?g|png|gif|webp|avif)(\?|#|$)/i.test(u)) posters.push(u);
        else if(/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)) videos.push(u);
        else posters.push(u);
      });
      return {videos:videos, posters:posters};
    }
    function parseVthumbTag(tags){
      tags=tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))return '';
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'');
        if(t.indexOf('vthumb:')===0){
          var u=t.slice(7).trim();
          if(u) return typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
        }
      }
      return '';
    }
    function withVthumbTag(tags, url){
      tags=Array.isArray(tags)?tags.slice():[];
      tags=tags.filter(function(t){return String(t||'').indexOf('vthumb:')!==0});
      url=typeof publicMediaUrl==='function'?publicMediaUrl(url):String(url||'');
      if(url && !(typeof isVideoUrl==='function' && isVideoUrl(url))) tags.push('vthumb:'+url);
      return tags;
    }
    window.parseVthumbTag=parseVthumbTag;
    window.withVthumbTag=withVthumbTag;
    /** Timed Roulette / Dice / Tic Tac Toe video proofs keep Feed expiry (Extend pipeline). */
    function videoPostKeepsExtendTimer(p){
      if(!p)return false;
      try{if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return true}catch(e){}
      try{if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)) return true}catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      for(var i=0;i<tg.length;i++){
        var t=String(tg[i]||'').toLowerCase().replace(/^#/,'');
        if(t==='roulette'||t==='roulette_task'||t==='dice'||t==='exposure_dice') return true;
        if(t==='tic_tac_toe'||t==='ttt_challenge'||t==='challenge_proof'||t==='public_task') return true;
        if(t.indexOf('game_badge_')===0||t.indexOf('game_origin:')===0||t.indexOf('game_task:')===0) return true;
        if(t==='feat:game_extend_v1'||t==='feat_game_extend_v1'||t==='game_extend_v1') return true;
      }
      return false;
    }
    window.videoPostKeepsExtendTimer=videoPostKeepsExtendTimer;
    function sanitizeVideoPostMedia(p){
      if(!p)return p;
      var isVid=false;
      try{isVid=!!(p._kind==='video' || p.media_type==='video' || (typeof isVideoPost==='function' && isVideoPost(p)))}catch(e){isVid=false}
      if(!isVid)return p;
      var pool=[];
      try{pool=pool.concat(parseImages(p.image||p.image_url||''))}catch(e){}
      try{if(Array.isArray(p.images)) pool=pool.concat(p.images)}catch(e){}
      try{if(p.media_url) pool.push(p.media_url)}catch(e){}
      try{if(p.video) pool.push(p.video)}catch(e){}
      var split=splitVideoAndPoster(pool);
      // Prefer a single original clip — never keep original + optv as a 2-item gallery.
      var vsrc='';
      try{
        var collapsed=typeof collapseFeedVideoGallery==='function'
          ? collapseFeedVideoGallery(split.videos.concat([p.media_url,p.video]), p)
          : split.videos;
        vsrc=(collapsed&&collapsed[0])||split.videos[0]||'';
      }catch(e){ vsrc=split.videos[0]||''; }
      var tagged=typeof parseVthumbTag==='function'?parseVthumbTag(p.tags):'';
      var poster=publicMediaUrl(p.thumb_url||p.poster||tagged||split.posters[0]||'');
      if(poster && (typeof isVideoUrl==='function' && isVideoUrl(poster))) poster='';
      if(vsrc){
        p.media_url=vsrc;
        p.video=vsrc;
        p.image=vsrc;
        p.images=[vsrc];
        if(p._allImgs) p._allImgs=[vsrc];
        p.media_type='video';
        p._kind='video';
      }else if(split.posters.length && !p.media_url){
        // Legacy bad row: only a thumb was stored — keep as non-gallery image, not a fake album.
        p.images=[];
      }
      if(poster){
        p.poster=poster;
        p.thumb_url=poster;
        try{
          if(typeof withVthumbTag==='function' && !parseVthumbTag(p.tags)){
            p.tags=withVthumbTag(p.tags||[], poster);
          }
        }catch(e){}
        try{if(vsrc) cacheVideoPosterUrl(vsrc, poster)}catch(e){}
      }
      // Catalog / GoonTok videos are permanent — strip accidental timers.
      // Timed game proofs (Roulette / Dice / Tic Tac Toe) keep Feed expiry for Extend.
      try{
        if(!(typeof videoPostKeepsExtendTimer==='function'&&videoPostKeepsExtendTimer(p))){
          var exp=Number(p.expires||0);
          if(exp && exp<Date.now()+60*24*3600*1000){
            p.expires=0;
          }
        }
      }catch(e){}
      return p;
    }
    window.sanitizeVideoPostMedia=sanitizeVideoPostMedia;
    window.splitVideoAndPoster=splitVideoAndPoster;
    function packAlbumTag(urls){
      urls=(urls||[]).filter(Boolean).map(String).slice(0,5);
      if(urls.length<2)return null;
      try{
        return 'album:'+btoa(unescape(encodeURIComponent(JSON.stringify(urls)))).replace(/=+$/,'');
      }catch(e){return null}
    }
    function unpackAlbumTags(tags){
      var out=[];
      if(!tags)return out;
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(',')}}
      if(!Array.isArray(tags))return out;
      tags.forEach(function(t){
        t=String(t||'');
        if(t.indexOf('album:')===0){
          try{
            var raw=t.slice(6);
            while(raw.length%4) raw+='=';
            var arr=JSON.parse(decodeURIComponent(escape(atob(raw))));
            if(Array.isArray(arr)) arr.forEach(function(u){if(u&&out.indexOf(u)<0)out.push(String(u))});
          }catch(e){}
        } else if(/^pic\d+:https?:/i.test(t)){
          var u=t.replace(/^pic\d+:/i,'');
          if(u&&out.indexOf(u)<0)out.push(u);
        }
      });
      return out;
    }
    function publicTags(tags){
      if(!tags)return [];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s]+/)}}
      if(!Array.isArray(tags))return [];
      return tags.filter(function(t){
        t=String(t||'');
        if(!t)return false;
        if(t.indexOf('album:')===0)return false;
        if(t.indexOf('optv:')===0)return false;
        if(t.indexOf('vthumb:')===0)return false;
        if(/^del:/i.test(t))return false;
        if(/^pic\d+:/i.test(t))return false;
        if(/^hot:\d+$/i.test(t))return false;
        if(t==='profile_gallery'||t==='profile_only'||t==='generated_id'||t==='normal_feed')return false;
        if(/^gender_/.test(t)||/^ext_/.test(t))return false;
        // Game origin is shown via badge, not raw #tags
        if(/^game_badge_/i.test(t)||/^game_origin:/i.test(t)||/^game_task:/i.test(t))return false;
        if(/^feat:/i.test(t)||t==='feat_game_extend_v1'||t==='game_extend_v1')return false;
        if(/^challenge_id:/i.test(t)||/^play:/i.test(t))return false;
        if(/^account:/i.test(t)||/^anon_id:/i.test(t))return false;
        // Never show internal UUIDs / account ids / confession plumbing as hashtags
        if(/^uid:/i.test(t)||/^uuid:/i.test(t)||/^user_id:/i.test(t))return false;
        if(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t))return false;
        if(t==='confession'||t==='confessions'||t==='wall_text'||t==='confession_post'||t==='challenge_proof'||t==='exposed'||t==='status')return false;
        if(t==='roulette'||t==='roulette_task'||t==='dice'||t==='exposure_dice'||t==='tic_tac_toe'||t==='ttt_challenge'||t==='challenge'||t==='public_task')return false;
        if(t==='video'||t==='goontok'||t==='man'||t==='woman'||t==='trans'||t==='other')return false;
        return true;
      });
    }
    /** Strip technical ids / #uuid / #uid from user-facing title/description copy. */
    function sanitizePublicPostText(text){
      text=String(text||'');
      if(!text)return '';
      text=text.replace(/#?\s*uuid\s*:\s*[0-9a-f-]{8,}/ig,'');
      text=text.replace(/#?\s*uid\s*:\s*[0-9a-fA-Z_-]{6,}/ig,'');
      text=text.replace(/#?\s*user[_-]?id\s*:\s*[0-9a-fA-Z_-]{6,}/ig,'');
      text=text.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/ig,'');
      // Public surfaces never show phones, emails, document numbers, or street addresses.
      text=text.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig,'[private]');
      text=text.replace(/(?:\+\d{1,3}[\s.-]*)?(?:\(?\d{2,4}\)?[\s.-]*)?\d{3}[\s.-]*\d{4}\b/g,'[private]');
      text=text.replace(/\b\d{8,}\b/g,'[private]');
      text=text.replace(/\b\d{1,6}\s+[A-Za-z0-9.'’-]+(?:\s+[A-Za-z0-9.'’-]+){0,3}\s+(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|way|place|pl|apt|suite)\b\.?/ig,'[address withheld]');
      text=text.replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').replace(/[ \t]{2,}/g,' ').trim();
      return text;
    }
    window.sanitizePublicPostText=sanitizePublicPostText;
    var DELETION_TIERS=['deletable','locked','permanent'];
    function normalizeDeletionTier(v){
      v=String(v||'').trim().toLowerCase();
      return DELETION_TIERS.indexOf(v)>=0?v:'';
    }
    function withDeletionTierTag(tags, tier){
      tier=normalizeDeletionTier(tier)||'deletable';
      var arr=Array.isArray(tags)?tags.slice():[];
      arr=arr.filter(function(t){return !/^del:/i.test(String(t||''))});
      arr.push('del:'+tier);
      return arr;
    }
    function parseDeletionTierTag(tags){
      if(!tags)return '';
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s]+/)}}
      if(!Array.isArray(tags))return '';
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'').toLowerCase();
        if(t.indexOf('del:')===0){
          var v=normalizeDeletionTier(t.slice(4));
          if(v)return v;
        }
      }
      return '';
    }
    /** Resolve tier: column → del: tag → legacy (no explicit tier). */
    function postDeletionTier(p){
      if(!p)return 'legacy';
      var col=normalizeDeletionTier(p.deletionTier||p.deletion_tier);
      if(col)return col;
      var fromTag=parseDeletionTierTag(p.tags);
      if(fromTag)return fromTag;
      return 'legacy';
    }
    /** True when the publisher chose free deletion at create time (persisted). */
    function postFreeDeletionEnabled(p){
      if(!p)return false;
      if(p.freeDeletionEnabled===true || p.free_deletion_enabled===true || p.free_deletion_enabled===1 || p.free_deletion_enabled==='true') return true;
      if(postDeletionTier(p)==='deletable') return true;
      try{
        var tg=p.tags||[];
        if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
        if(Array.isArray(tg)){
          tg=tg.map(function(x){return String(x||'').toLowerCase()});
          if(tg.indexOf('remove:free')>=0||tg.indexOf('delete:free')>=0||tg.indexOf('free-remove')>=0) return true;
        }
      }catch(e){}
      return false;
    }
    function deletionRequiresFc(p){
      var tier=postDeletionTier(p);
      if(tier==='locked'||tier==='permanent')return true;
      // Explicit free deletion always free for the verified author — even with an active timer.
      if(postFreeDeletionEnabled(p) || tier==='deletable') return false;
      try{return typeof isPaidRemovePost==='function'&&isPaidRemovePost(p)}catch(e){return false}
    }
    function loadOwnerTokens(){
      try{return JSON.parse(localStorage.getItem('rs_owner_tokens')||'{}')||{}}catch(e){return {}}
    }
    function rememberOwnerToken(postId, token){
      postId=String(postId||'');
      token=String(token||'');
      if(!postId||!token)return;
      try{
        var map=loadOwnerTokens();
        map[postId]=token;
        var keys=Object.keys(map);
        if(keys.length>400){
          keys.slice(0, keys.length-300).forEach(function(k){delete map[k]});
        }
        localStorage.setItem('rs_owner_tokens', JSON.stringify(map));
      }catch(e){}
    }
    function getOwnerToken(postId){
      try{return String((loadOwnerTokens()[String(postId||'')])||'')}catch(e){return ''}
    }
    function hasLocalOwnerToken(postId){return !!getOwnerToken(postId)}
    function randomOwnerToken(){
      try{
        var a=new Uint8Array(24);
        if(window.crypto&&crypto.getRandomValues) crypto.getRandomValues(a);
        else for(var i=0;i<a.length;i++) a[i]=Math.floor(Math.random()*256);
        return Array.prototype.map.call(a,function(b){return ('0'+b.toString(16)).slice(-2)}).join('');
      }catch(e){
        return String(Date.now())+Math.random().toString(16).slice(2)+Math.random().toString(16).slice(2);
      }
    }
    async function hashOwnerToken(token){
      token=String(token||'');
      try{
        if(window.crypto&&crypto.subtle){
          var buf=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
          return Array.prototype.map.call(new Uint8Array(buf),function(b){return ('0'+b.toString(16)).slice(-2)}).join('');
        }
      }catch(e){}
      // Sync fallback — still opaque enough for local proof when SubtleCrypto is unavailable.
      var h=0, i=0;
      for(i=0;i<token.length;i++){h=((h<<5)-h)+token.charCodeAt(i);h|=0}
      return 'fallback_'+Math.abs(h).toString(16)+'_'+token.length.toString(16);
    }
    function canDeletePostAsOwner(post){
      // Universal owner rule: publisher (registered or anon identity) deletes free.
      // Admin moderation is a separate path (canModerateDeletePost).
      if(!post)return false;
      try{
        if(typeof samePostOwner==='function' && currentUser&&currentUser.name && samePostOwner(post, currentUser.name)) return true;
      }catch(e){}
      try{
        if(hasLocalOwnerToken(post.id)){
          if(typeof samePostOwner==='function' && currentUser&&currentUser.name){
            if(samePostOwner(post, currentUser.name)) return true;
            try{
              var linked=JSON.parse(localStorage.getItem('rs_my_post_ids')||'[]')||[];
              if(linked.indexOf(String(post.id))>=0) return true;
            }catch(e2){}
            return false;
          }
          return true;
        }
      }catch(e){}
      return false;
    }
    /** Universal Delete control — every post surface must expose this. */
    function universalDeleteButtonHtml(p, opts){
      opts=opts||{};
      var id=p&&p.id!=null?p.id:(opts.id||'');
      if(id===''||id==null)return '';
      var pid=String(id).replace(/"/g,'');
      var own=false;
      try{own=typeof canDeletePostAsOwner==='function'&&canDeletePostAsOwner(p)}catch(e){own=false}
      var admin=false;
      try{admin=typeof canModerateDeletePost==='function'&&canModerateDeletePost()}catch(e){admin=false}
      var label=own?'Delete':(admin?'Admin delete':'Delete');
      var sub=own?'free · your post':(admin?'moderation':'10 Coins');
      if(opts.style==='dx'){
        return '<button class="dx-wipe" type="button" onclick="event.stopPropagation();openRemove('+jsId(id)+')" id="btn-remove-led-label"><b>'+esc(label)+(own?'':(' · '+esc(sub)))+'</b><i>'+esc(sub)+'</i></button>';
      }
      if(opts.style==='gt'){
        return '<button class="gt-act gt-del" type="button" aria-label="Delete" onclick="event.stopPropagation();openRemove('+jsId(id)+')"><span class="ico">🗑</span><span class="lab">DEL</span></button>';
      }
      if(opts.style==='pg'){
        return '<button class="btn btn-secondary pg-delete" type="button" onclick="event.stopPropagation();openRemove('+jsId(id)+')">🗑 '+esc(label)+'</button>';
      }
      // Wall / feed / archive default
      return '<button class="btn btn-secondary" type="button" data-nf-act="delete" data-nf-id="'+pid+'" style="color:#fda4af;border-color:rgba(244,63,94,.45)" onclick="event.stopPropagation();openRemove('+jsId(id)+')"><span class="nf-action-icon">🗑</span> '+esc(label)+'</button>';
    }
    window.universalDeleteButtonHtml=universalDeleteButtonHtml;
    function viewerHasOwnPosts(){
      try{
        if(typeof isRegistered!=='function' || !isRegistered() || !currentUser || !currentUser.name) return false;
        var mine=(posts||[]).concat(normalFeedPosts||[]).some(function(p){
          return p && samePostOwner(p, currentUser.name);
        });
        if(mine) return true;
        try{
          var ids=JSON.parse(localStorage.getItem('rs_my_post_ids')||'[]')||[];
          if(ids.length) return true;
        }catch(e){}
        return false;
      }catch(e){return false}
    }
    window.viewerHasOwnPosts=viewerHasOwnPosts;
    function canModerateDeletePost(){
      try{return typeof isSiteAdmin==='function'&&isSiteAdmin()}catch(e){return false}
    }
    async function persistOwnerDeleteProof(postId, deletionTier){
      postId=String(postId||'');
      if(!postId)return null;
      var token=randomOwnerToken();
      rememberOwnerToken(postId, token);
      var hash='';
      try{hash=await hashOwnerToken(token)}catch(e){hash=''}
      var freeOn=normalizeDeletionTier(deletionTier)==='deletable' || deletionTier===true;
      if(window.sb && hash){
        try{
          var patch={owner_token_hash:hash, free_deletion_enabled:!!freeOn};
          if(normalizeDeletionTier(deletionTier)) patch.deletion_tier=normalizeDeletionTier(deletionTier);
          var up=await sb.from('posts').update(patch).eq('id', /^\d+$/.test(postId)?Number(postId):postId);
          if(up&&up.error && /owner_token_hash|free_deletion_enabled/i.test(String(up.error.message||''))){
            // Column missing — del: tag + local token still cover same-browser free delete.
          }
        }catch(e){}
      }
      return token;
    }
    window.postFreeDeletionEnabled=postFreeDeletionEnabled;
    window.canDeletePostAsOwner=canDeletePostAsOwner;
    window.getOwnerToken=getOwnerToken;
    function deletionTierLabel(tier){
      tier=normalizeDeletionTier(tier)||String(tier||'legacy');
      if(tier==='deletable')return 'Deletable';
      if(tier==='locked')return 'Locked';
      if(tier==='permanent')return 'Permanent';
      return '';
    }
    function deletionTierBadgeHtml(p){
      var tier=postDeletionTier(p);
      if(tier==='deletable')return '<span class="del-tier-badge" style="background:#14532d;color:#bbf7d0">🟢 Deletable</span>';
      if(tier==='locked')return '<span class="del-tier-badge" style="background:#7c2d12;color:#fdba74">🟠 Locked</span>';
      if(tier==='permanent')return '<span class="del-tier-badge" style="background:#7f1d1d;color:#fecaca">🔴 Permanent</span>';
      return '';
    }
    function setSelectedDeletionTier(tier){
      selectedDeletionTier=normalizeDeletionTier(tier)||'deletable';
      try{
        document.querySelectorAll('#create-del-tier .del-tier-btn').forEach(function(b){
          b.classList.toggle('sel', b.getAttribute('data-tier')===selectedDeletionTier);
        });
      }catch(e){}
    }
    function stripAlbumMarker(text){
      return String(text||'').replace(/\n?@@ALBUM@@\[[\s\S]*\]$/,'').trim();
    }
    function extractAlbumMarker(text){
      var m=String(text||'').match(/@@ALBUM@@(\[[\s\S]*\])$/);
      if(!m)return [];
      try{var a=JSON.parse(m[1]);return Array.isArray(a)?a.filter(Boolean).map(String):[]}catch(e){return []}
    }
    function mergePostImages(base, tags, extra){
      var imgs=parseImages(base||'');
      unpackAlbumTags(tags).forEach(function(u){if(imgs.indexOf(u)<0)imgs.push(u)});
      (extra||[]).forEach(function(u){if(u&&imgs.indexOf(u)<0)imgs.push(u)});
      // Worker /media/* is flaky (HEAD 404); rewrite to public R2 for Wall/ID cards.
      try{
        imgs=imgs.map(function(u){return typeof publicMediaUrl==='function'?publicMediaUrl(u):u}).filter(Boolean);
        // de-dupe after rewrite
        var seen={}, out=[];
        imgs.forEach(function(u){var k=String(u); if(seen[k])return; seen[k]=1; out.push(u)});
        imgs=out;
      }catch(e){}
      return imgs.slice(0,5);
    }
    function extractTaskImg(body){
      var m=String(body||'').match(/@@IMG@@(https?:\/\/\S+)/);
      return m?m[1]:'';
    }
    function extractAllTaskImgs(body){
      var out=[], re=/@@IMG@@(https?:\/\/\S+)/g, m;
      while((m=re.exec(String(body||'')))) out.push(m[1]);
      return out;
    }
    function stripTaskImg(body){
      return String(body||'').replace(/\n?@@IMG@@https?:\/\/\S+/g,'').trim();
    }
    function saveTaskCover(id, url){
      if(!id||!url)return;
      try{
        var m=JSON.parse(localStorage.getItem('rs_task_covers')||'{}')||{};
        m[String(id)]=url;
        localStorage.setItem('rs_task_covers', JSON.stringify(m));
      }catch(e){}
    }
    function readTaskCover(id){
      try{var m=JSON.parse(localStorage.getItem('rs_task_covers')||'{}')||{};return m[String(id)]||''}catch(e){return ''}
    }
    function taskPhotos(t){
      t=t||{};
      var urls=parseImages(t.image_url||t.image||t.photos||t.cover_url||'');
      extractAllTaskImgs(t.body||t.description||'').forEach(function(u){if(urls.indexOf(u)<0)urls.push(u)});
      if(t.image_url2 && urls.indexOf(t.image_url2)<0) urls.push(t.image_url2);
      if(!urls.length && t.media_url) urls=[t.media_url];
      return urls.filter(function(u){return u && String(u).indexOf('http')===0});
    }
    function taskPhotosHtml(urls, big){
      urls=(urls||[]).filter(function(u){return u && String(u).indexOf('http')===0}).slice(0,6);
      if(!urls.length)return '';
      var h=big?70:42;
      function imgTag(u){
        u=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
        var vid=/\.mp4|\.webm|\.mov|video\//i.test(u)||(typeof isVideoUrl==='function'&&isVideoUrl(u));
        if(vid) return typeof lazyVideoHtml==='function'?lazyVideoHtml(u,'',0,''):('<video class="task-cover" src="'+u+'" controls playsinline preload="metadata" style="width:100%;max-height:'+(big?70:42)+'vh;background:#000"></video>');
        return '<img class="task-cover task-photo" src="'+u+'" data-full="'+u+'" data-orig="'+u+'" alt="" loading="lazy" onclick="event.stopPropagation();openTaskPhoto(this)" onerror="window.__nfImgRetry&&window.__nfImgRetry(this)" style="width:100%;max-height:'+h+'vh;object-fit:cover;display:block;background:#111"/>';
      }
      if(urls.length===1) return imgTag(urls[0]);
      return '<div class="task-photo-grid">'+urls.map(imgTag).join('')+'</div>';
    }
    function openTaskPhoto(el){
      var src=(el&& (el.getAttribute('data-full')||el.src))||'';
      if(!src)return;
      var ov=document.getElementById('task-photo-ov');
      if(!ov){
        ov=document.createElement('div');
        ov.id='task-photo-ov';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:6000;display:flex;align-items:center;justify-content:center;padding:12px';
        ov.onclick=function(){ov.style.display='none'};
        document.body.appendChild(ov);
      }
      ov.innerHTML='<img src="'+src+'" alt="" style="max-width:100%;max-height:92vh;object-fit:contain;border-radius:8px"/>';
      ov.style.display='flex';
    }
    window.openTaskPhoto=openTaskPhoto;
    function feedThumb(src, w){
      src=String(src||'');
      // No image CDN resize in this stack — rewrite to R2 for Range-friendly delivery.
      return typeof publicMediaUrl==='function'?publicMediaUrl(src):src;
    }
    function wallImageHtml(src, opts){
      opts=opts||{};
      var playable=typeof publicMediaUrl==='function'?publicMediaUrl(src):String(src||'');
      var orig=opts.orig!=null?opts.orig:src;
      orig=typeof publicMediaUrl==='function'?publicMediaUrl(orig):String(orig||'');
      if(!playable){
        // Empty src → no media frame (text-only cards must not show "No photo").
        return '';
      }
      var lazy=opts.lazy!==false;
      var prio=opts.priority||(!lazy?'high':'');
      var alt=esc(String(opts.alt||''));
      var extra=opts.attrs?(' '+opts.attrs):'';
      var cls=opts.className?(' '+String(opts.className)):'';
      return '<span class="nf-media-frame'+cls+'" data-nf-media="img">'
        +'<span class="nf-media-ph" aria-hidden="true"><span class="nf-media-shimmer"></span></span>'
        +'<img class="nf-media-img" src="'+esc(playable)+'" data-orig="'+esc(orig||playable)+'" alt="'+alt+'" '
        +(lazy?'loading="lazy" ':'loading="eager" ')
        +(prio?'fetchpriority="'+esc(prio)+'" ':'')
        +'decoding="async" onload="try{var f=this.parentNode;if(f){f.classList.add(\'is-loaded\');if(this.naturalWidth&&this.naturalHeight){f.style.aspectRatio=this.naturalWidth+\' / \'+this.naturalHeight}}}catch(e){}" '
        +'onerror="window.__nfImgRetry&&window.__nfImgRetry(this)"'+extra+'/>'
        +'</span>';
    }
    window.wallImageHtml=wallImageHtml;
    // Wall / Explore media: retry R2 → Worker → error + Retry (never permanent black).
    window.__nfImgRetry=function(img){
      try{
        if(!img)return;
        var frame=img.parentNode && img.parentNode.classList && img.parentNode.classList.contains('nf-media-frame')?img.parentNode:null;
        var step=Number(img.getAttribute('data-nf-retry')||0)||0;
        var raw=img.getAttribute('data-orig')||img.getAttribute('src')||'';
        if(!img.getAttribute('data-orig')) img.setAttribute('data-orig', raw);
        if(step===0){
          img.setAttribute('data-nf-retry','1');
          var next=typeof publicMediaUrl==='function'?publicMediaUrl(raw):raw;
          if(next && next!==img.getAttribute('src')){ img.src=next; return; }
          step=1;
        }
        if(step===1){
          img.setAttribute('data-nf-retry','2');
          var alt=typeof fetchableMediaUrl==='function'?fetchableMediaUrl(raw):raw;
          if(alt && alt!==img.getAttribute('src')){ img.src=alt; return; }
        }
        img.onerror=null;
        img.alt='Media unavailable';
        if(frame){
          frame.classList.add('is-error');
          frame.classList.remove('is-loaded');
          var err=frame.querySelector('.nf-media-err');
          if(!err){
            err=document.createElement('span');
            err.className='nf-media-err';
            frame.appendChild(err);
          }
          err.innerHTML='Photo failed to load<button type="button" class="btn btn-secondary btn-sm" style="pointer-events:auto;min-height:36px;padding:8px 14px;font-weight:800">Retry</button>';
          var btn=err.querySelector('button');
          if(btn){
            btn.onclick=function(ev){
              try{ev.preventDefault();ev.stopPropagation()}catch(e){}
              img.setAttribute('data-nf-retry','0');
              frame.classList.remove('is-error');
              try{err.remove()}catch(e){}
              var again=typeof publicMediaUrl==='function'?publicMediaUrl(raw):raw;
              img.src=again+(again.indexOf('?')>=0?'&':'?')+'retry='+Date.now();
            };
          }
          return;
        }
        img.style.background='#1a1a22';
        img.style.minHeight='180px';
      }catch(e){}
    };
    function wallSkeletonHtml(n){
      n=n||6;
      var cards='';
      for(var i=0;i<n;i++) cards+='<div class="wall-skel-card nf-compact-skel"><div class="wall-skel-media"><span class="nf-media-shimmer"></span></div><div class="wall-skel-line"></div><div class="wall-skel-line short"></div></div>';
      return '<div class="wall-skel wall-skel-compact" aria-hidden="true">'+cards+'</div>';
    }
    function feedMediaPendingHtml(label){
      // Compact shimmer — never a giant solid black void.
      return '<div class="photo-grid g1 nf-media-pending" aria-busy="true">'
        +'<span class="nf-media-frame is-pending" data-nf-media="pending">'
        +'<span class="nf-media-ph" aria-hidden="true"><span class="nf-media-shimmer"></span></span>'
        +'<span class="nf-media-pending-lab">'+esc(label||'Loading…')+'</span>'
        +'</span></div>';
    }
    function lazyVideoPoster(src, fallback){
      src=String(src||'');
      fallback=String(fallback||'');
      // If we already have a real poster, use it. Never use the video URL as
      // an <img> src: that would still trigger a video request on mobile.
      return fallback || '';
    }
    function lvSetStatus(el, mode, detail){
      if(!el)return;
      var loadEl=el.querySelector('.lv-loading');
      var playBtn=el.querySelector('.lv-play');
      var errEl=el.querySelector('.lv-error');
      // Inline display:flex on .lv-loading can beat the bare [hidden] attribute in
      // some WebViews — always drive visibility via style.display as well.
      function hideLoad(){
        if(!loadEl)return;
        loadEl.hidden=true;
        loadEl.style.display='none';
        loadEl.setAttribute('data-lv-state','ready');
      }
      function showLoad(text){
        if(!loadEl)return;
        loadEl.hidden=false;
        loadEl.style.display='flex';
        loadEl.setAttribute('data-lv-state','loading');
        loadEl.textContent=text||'Preparing video…';
      }
      if(mode==='ready'||mode==='playing'){
        hideLoad();
        if(errEl){ errEl.hidden=true; errEl.style.display='none'; }
        el.setAttribute('data-lv-playing', mode==='playing'?'1':'0');
        if(playBtn && mode==='ready') playBtn.style.display='';
        if(playBtn && mode==='playing') playBtn.style.display='none';
        return;
      }
      if(mode==='loading'){
        // Never re-show a loading chip once this element has real playback.
        if(el.getAttribute('data-lv-playing')==='1' && el.getAttribute('data-lv-active')==='1'){
          hideLoad();
          return;
        }
        if(errEl){ errEl.hidden=true; errEl.style.display='none'; }
        showLoad(detail||'Preparing video…');
        return;
      }
      if(mode==='error'){
        hideLoad();
        el.removeAttribute('data-lv-playing');
        if(playBtn) playBtn.style.display='none';
        if(!errEl){
          errEl=document.createElement('div');
          errEl.className='lv-error';
          errEl.style.cssText='position:absolute;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(0,0,0,.72);color:#eee;padding:16px;text-align:center';
          el.appendChild(errEl);
        }
        errEl.hidden=false;
        errEl.style.display='flex';
        var msg=String(detail||'Video failed to load');
        errEl.innerHTML='<div style="font-size:13px;font-weight:800;max-width:90%">'+esc(msg)+'</div>'
          +'<button type="button" class="lv-retry btn btn-secondary btn-sm" style="pointer-events:auto;min-height:36px;padding:8px 14px;font-weight:800">Retry</button>';
        var btn=errEl.querySelector('.lv-retry');
        if(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            el.removeAttribute('data-lv-active');
            el.removeAttribute('data-warmed');
            el.removeAttribute('data-lv-playing');
            el.classList.remove('lv-playing');
            try{errEl.hidden=true;errEl.style.display='none'}catch(e){}
            try{activateLazyVideo(el)}catch(e){}
          };
        }
      }
    }
    function lvAbortBound(v){
      try{
        if(v && v.__lvAbort){ v.__lvAbort.abort(); v.__lvAbort=null; }
      }catch(e){}
      try{ if(v) v.removeAttribute('data-lv-bound'); }catch(e){}
    }
    function bindLazyVideoEvents(v, el, opts){
      opts=opts||{};
      var tries=0;
      var done=false;
      var waitTimer=null;
      var lastT=0;
      // Drop any previous warm/activate listeners so they cannot resurrect Starting…
      // after real playback has begun.
      lvAbortBound(v);
      var ac=typeof AbortController!=='undefined'?new AbortController():null;
      if(ac) v.__lvAbort=ac;
      var sig=ac?{signal:ac.signal}:undefined;
      function hideReady(){
        if(done&&opts.onceReady)return;
        done=true;
        // Warm/preview only — never fight an active player that is already Starting.
        if(el.getAttribute('data-lv-active')==='1' && !opts.autoplay) return;
        lvSetStatus(el,'ready');
        if(typeof opts.onReady==='function') try{opts.onReady()}catch(e){}
      }
      function onPlaying(){
        try{clearTimeout(waitTimer)}catch(e){}
        el.setAttribute('data-lv-playing','1');
        lvSetStatus(el,'playing');
        if(typeof opts.onPlaying==='function') try{opts.onPlaying()}catch(e){}
      }
      function onWaiting(){
        if(el.getAttribute('data-lv-active')!=='1') return;
        // Already decoding frames — do not resurrect Starting/Preparing overlays.
        try{
          if(!v.paused && (v.currentTime>0.05 || el.getAttribute('data-lv-playing')==='1')){
            lvSetStatus(el,'playing');
            return;
          }
        }catch(e){}
        try{clearTimeout(waitTimer)}catch(e){}
        // Debounce: brief stalls are normal; only flash Buffering after a real stall.
        waitTimer=setTimeout(function(){
          if(el.getAttribute('data-lv-active')!=='1') return;
          try{
            if(!v.paused && (v.currentTime>0.05 || v.readyState>=2)){
              lvSetStatus(el,'playing');
              return;
            }
          }catch(e){}
          if(v.paused && v.readyState>=2){ lvSetStatus(el,'ready'); return; }
          // Only show Buffering when truly stuck before first frame.
          if(el.getAttribute('data-lv-playing')==='1'){ lvSetStatus(el,'playing'); return; }
          lvSetStatus(el,'loading','Buffering…');
        }, 1400);
      }
      function onError(){
        var code=(v.error&&v.error.code)||0;
        var detail='media_error'+(code?(' #'+code):'');
        console.warn('[lv]', detail, v.currentSrc||v.src, v.error);
        if(tries++<1 && opts.src){
          try{
            v.removeAttribute('src');
            v.src=opts.src;
            v.load();
            if(opts.autoplay) try{v.play().catch(function(){})}catch(e){}
          }catch(e){}
          return;
        }
        lvSetStatus(el,'error', opts.errorLabel||('Playback failed · '+detail));
        if(typeof opts.onError==='function') try{opts.onError(detail)}catch(e){}
      }
      function onTimeUpdate(){
        try{
          if(v.currentTime>0.05 && Math.abs(v.currentTime-lastT)>0.03){
            lastT=v.currentTime;
            try{clearTimeout(waitTimer)}catch(e){}
            if(el.getAttribute('data-lv-active')==='1') lvSetStatus(el,'playing');
            else lvSetStatus(el,'ready');
          }
        }catch(e){}
      }
      function onEnded(){
        try{clearTimeout(waitTimer)}catch(e){}
        el.removeAttribute('data-lv-playing');
        lvSetStatus(el,'ready');
      }
      function onStalled(){
        if(tries++<1 && opts.src && el.getAttribute('data-lv-active')==='1'){
          try{ if(opts.autoplay) v.play().catch(function(){}) }catch(e){}
          return;
        }
        onWaiting();
      }
      v.setAttribute('data-lv-bound','1');
      if(sig){
        v.addEventListener('loadedmetadata', hideReady, sig);
        v.addEventListener('loadeddata', hideReady, sig);
        v.addEventListener('canplay', hideReady, sig);
        v.addEventListener('playing', onPlaying, sig);
        v.addEventListener('waiting', onWaiting, sig);
        v.addEventListener('timeupdate', onTimeUpdate, sig);
        v.addEventListener('ended', onEnded, sig);
        v.addEventListener('stalled', onStalled, sig);
        v.addEventListener('error', onError, sig);
      }else{
        v.addEventListener('loadedmetadata', hideReady);
        v.addEventListener('loadeddata', hideReady);
        v.addEventListener('canplay', hideReady);
        v.addEventListener('playing', onPlaying);
        v.addEventListener('waiting', onWaiting);
        v.addEventListener('timeupdate', onTimeUpdate);
        v.addEventListener('ended', onEnded);
        v.addEventListener('stalled', onStalled);
        v.addEventListener('error', onError);
      }
      // Race: metadata may already be available before listeners attach.
      try{
        if(v.readyState>=1) hideReady();
      }catch(e){}
      try{
        if(!v.paused && (v.currentTime>0 || v.readyState>=2)) onPlaying();
      }catch(e){}
      try{clearTimeout(el.__lvTimer)}catch(e){}
      el.__lvTimer=setTimeout(function(){
        if(el.getAttribute('data-lv-active')==='1'){
          if(!v.paused && (v.readyState>=2 || v.currentTime>0)){ lvSetStatus(el,'playing'); return; }
          if(v.readyState>=1 && v.paused){ lvSetStatus(el,'ready'); return; }
          if(v.readyState>=1){ lvSetStatus(el,'ready'); return; }
          lvSetStatus(el,'error', (v.error?'Decode/network error':'Timed out loading video')+' · tap Retry');
          return;
        }
        // Warm/preview path: never leave Preparing forever.
        lvSetStatus(el,'ready');
        var playBtn=el.querySelector('.lv-play');
        if(playBtn) playBtn.style.display='';
      }, opts.timeoutMs||10000);
    }
    function activateLazyVideo(el){
      if(!el)return;
      try{
        var v0=el.querySelector('video.lv-player')||el.querySelector('video');
        if(el.getAttribute('data-lv-active')==='1'){
          if(v0){
            // If a prior activate left an empty src, recover instead of no-op.
            var have=String(v0.currentSrc||v0.src||'').split('#')[0];
            if(have && have.indexOf('http')===0){
              try{v0.muted=false;v0.volume=1}catch(e){}
              lvSetStatus(el,'playing');
              try{v0.play().catch(function(){})}catch(e){}
              return;
            }
            el.removeAttribute('data-lv-active');
          }else{
            el.removeAttribute('data-lv-active');
          }
        }
        var raw=el.getAttribute('data-video-src')||(v0&&v0.getAttribute('data-src'))||'';
        var src=typeof publicMediaUrl==='function'?publicMediaUrl(String(raw).split('#')[0]):String(raw).split('#')[0];
        if(!src||src.indexOf('http')!==0){
          console.warn('[lv] missing video src', raw);
          lvSetStatus(el,'error','Missing video URL · tap Retry');
          return;
        }
        var poster=el.getAttribute('data-video-poster')||'';
        poster=typeof publicMediaUrl==='function'?publicMediaUrl(poster):poster;
        if(poster && typeof isVideoUrl==='function' && isVideoUrl(poster)) poster='';
        el.setAttribute('data-lv-active','1');
        el.removeAttribute('data-lv-playing');
        el.classList.add('lv-playing');
        lvSetStatus(el,'loading','Starting…');
        var playBtn=el.querySelector('.lv-play');
        if(playBtn) playBtn.style.display='none';
        // Replace the <video> node so warm-path listeners cannot leak Starting overlays
        // or keep the element muted after activate (Feed/Wall/Spotlight only — not GoonTok).
        var v=document.createElement('video');
        v.className='lv-player';
        if(v0&&v0.parentNode===el){
          try{ lvAbortBound(v0); }catch(e){}
          try{ v0.removeAttribute('src'); v0.removeAttribute('srcObject'); v0.load(); }catch(e){}
          el.replaceChild(v, v0);
        }else if(v0){
          try{ lvAbortBound(v0); }catch(e){}
          el.insertBefore(v, el.firstChild);
        }else{
          el.insertBefore(v, el.firstChild);
        }
        // Safari/WebKit: playsInline + Range-friendly progressive src on R2 (no # fragment).
        v.controls=true;
        v.playsInline=true;
        v.setAttribute('playsinline','');
        v.setAttribute('webkit-playsinline','true');
        v.setAttribute('x-webkit-airplay','allow');
        v.setAttribute('data-src',src);
        v.preload='auto';
        // User tapped — keep audio. Do not fall back to muted autoplay on this path.
        v.muted=false;
        v.defaultMuted=false;
        try{v.volume=1}catch(e){}
        v.removeAttribute('loop');
        v.style.cssText='position:relative;z-index:1;width:100%;max-height:70vh;min-height:180px;background:#000;display:block;object-fit:contain';
        if(poster){ try{v.setAttribute('poster',poster);v.poster=poster}catch(e){} }
        try{
          v.src=src;
          v.setAttribute('src',src);
        }catch(e){
          console.warn('[lv] src assign failed', e);
          lvSetStatus(el,'error','Could not attach video URL · tap Retry');
          return;
        }
        if(!(v.getAttribute('src')||v.src)){
          console.warn('[lv] src empty after assign', src);
          lvSetStatus(el,'error','Could not attach video URL · tap Retry');
          return;
        }
        bindLazyVideoEvents(v, el, {
          src:src,
          autoplay:true,
          timeoutMs:16000,
          onceReady:false,
          errorLabel:'Could not play this video'
        });
        function kick(){
          try{
            v.muted=false;
            v.defaultMuted=false;
            try{v.volume=1}catch(e){}
            var p=v.play();
            if(p&&p.then){
              p.then(function(){ lvSetStatus(el,'playing'); }).catch(function(){
                // Gesture-started play should keep audio. Re-assert unmuted and show controls.
                try{v.muted=false;v.defaultMuted=false;v.volume=1}catch(e){}
                if(v.readyState>=1) lvSetStatus(el,'ready');
                else lvSetStatus(el,'error','Tap ▶ on the player to start');
              });
            }else if(v.readyState>=1) lvSetStatus(el,'playing');
          }catch(e){}
        }
        try{v.load()}catch(e){}
        // load() can race; re-assert src then play.
        if(!(v.currentSrc||v.getAttribute('src'))){
          try{v.src=src;v.setAttribute('src',src)}catch(e){}
        }
        kick();
      }catch(e){
        console.warn('[lv] activate failed', e);
        try{lvSetStatus(el,'error','Player error · tap Retry')}catch(e2){}
      }
    }
    function warmVideoThumb(el){
      // Prefetch metadata from R2 (Range/206). Avoid media-fragment seeks:
      // fragment seeks hang on moov-at-end MP4s and left Wall stuck on Preparing.
      if(!el||el.getAttribute('data-warmed')==='1'||el.getAttribute('data-lv-active')==='1')return;
      el.setAttribute('data-warmed','1');
      try{
        var src=el.getAttribute('data-video-src')||'';
        src=typeof publicMediaUrl==='function'?publicMediaUrl(String(src).split('#')[0]):String(src).split('#')[0];
        if(!src)return;
        var poster=el.getAttribute('data-video-poster')||'';
        poster=typeof publicMediaUrl==='function'?publicMediaUrl(poster):poster;
        if(poster && typeof isVideoUrl==='function' && isVideoUrl(poster)) poster='';
        var v=el.querySelector('video.lv-player')||el.querySelector('video');
        if(!v)return;
        if(poster){
          try{v.setAttribute('poster',poster);v.poster=poster}catch(e){}
          lvSetStatus(el,'ready');
          return;
        }
        // Safari/iOS: do not attach src just to mint a poster — concurrent metadata
        // fetches starve playback and leave black cards. Tap-to-play stays available.
        var safari=typeof isSafariLikeBrowser==='function'&&isSafariLikeBrowser();
        if(safari){
          lvSetStatus(el,'ready');
          var playBtn=el.querySelector('.lv-play');
          if(playBtn) playBtn.style.display='';
          return;
        }
        lvSetStatus(el,'loading','Preparing video…');
        if(!v.getAttribute('src') || String(v.getAttribute('src')).indexOf('#')>=0){
          v.setAttribute('src',src);
          v.src=src;
          v.preload='metadata';
          v.muted=true;
          v.playsInline=true;
          v.setAttribute('playsinline','');
          v.setAttribute('webkit-playsinline','true');
          try{v.load()}catch(e){}
        }
        bindLazyVideoEvents(v, el, {
          src:src,
          autoplay:false,
          timeoutMs:10000,
          onceReady:true,
          onReady:function(){
            try{
              if(el.getAttribute('data-lv-active')==='1') return;
              if(v.videoWidth){
                var data=typeof capturePosterFromVideoEl==='function'?capturePosterFromVideoEl(v,src):'';
                if(data){
                  el.setAttribute('data-video-poster',data);
                  try{v.setAttribute('poster',data)}catch(e){}
                }
              }
            }catch(e){}
          }
        });
      }catch(e){}
    }
    function warmVisibleLazyVideos(root){
      try{
        root=root||document;
        var nodes=root.querySelectorAll('.lazy-video');
        if(!nodes||!nodes.length)return;
        function warmOne(el){
          try{if(typeof warmVideoThumb==='function') warmVideoThumb(el)}catch(e){}
        }
        if(!window.IntersectionObserver){
          Array.prototype.forEach.call(nodes, warmOne);
          return;
        }
        if(!window.__lvWarmObs){
          window.__lvWarmObs=new IntersectionObserver(function(entries){
            entries.forEach(function(en){
              if(!en.isIntersecting)return;
              warmOne(en.target);
              try{window.__lvWarmObs.unobserve(en.target)}catch(e){}
            });
          },{root:null,rootMargin:'180px 0px',threshold:0.05});
        }
        Array.prototype.forEach.call(nodes,function(el){
          if(el.getAttribute('data-warmed')==='1'||el.getAttribute('data-lv-active')==='1')return;
          try{window.__lvWarmObs.observe(el)}catch(e){warmOne(el)}
        });
      }catch(e){}
    }
    window.warmVideoThumb=warmVideoThumb;
    window.activateLazyVideo=activateLazyVideo;
    window.warmVisibleLazyVideos=warmVisibleLazyVideos;
    window.lvSetStatus=lvSetStatus;

    function lazyVideoHtml(src, poster, i, pid){
      src=typeof publicMediaUrl==='function'?publicMediaUrl(String(src||'').split('#')[0]):String(src||'').split('#')[0];
      poster=typeof publicMediaUrl==='function'?publicMediaUrl(String(poster||'')):String(poster||'');
      if(poster && typeof isVideoUrl==='function' && isVideoUrl(poster)) poster='';
      // Do NOT attach src on every card up front. moov-at-end MP4s make preload=metadata
      // pull most of the file; many Wall cards then starve each other and stick on Preparing.
      // Poster (if any) paints immediately; otherwise show Tap-to-play until warm/activate.
      var posterAttr=poster?' poster="'+esc(poster)+'"':'';
      var posterBg=poster
        ?('background-image:url(\''+String(poster).replace(/'/g,'%27')+'\');background-size:cover;background-position:center;')
        :'';
      return '<div class="lazy-video'+(poster?' has-poster':'')+'" data-video-src="'+esc(src)+'" data-video-poster="'+esc(poster)+'" data-pid="'+esc(String(pid||''))+'" data-lv-born="'+Date.now()+'" onclick="event.stopPropagation();activateLazyVideo(this)" style="position:relative;width:100%;aspect-ratio:4/5;max-height:70vh;border-radius:12px;overflow:hidden;cursor:pointer;'+posterBg+'">'+
        (poster?'':'<span class="nf-media-ph lv-ph" aria-hidden="true"><span class="nf-media-shimmer"></span></span>')+
        '<video class="lv-player" muted playsinline webkit-playsinline preload="none"'+posterAttr+' data-src="'+esc(src)+'" style="position:relative;z-index:1;width:100%;height:100%;max-height:70vh;object-fit:contain;display:block;background:transparent"></video>'+
        '<div class="lv-loading" hidden style="position:absolute;inset:0;z-index:2;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.35);color:#ddd;font-size:12px;font-weight:700;letter-spacing:.4px;pointer-events:none">Preparing video…</div>'+
        '<div class="lv-play" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;background:rgba(0,0,0,.72);border:1px solid rgba(255,255,255,.3);display:flex;align-items:center;justify-content:center;color:#fff;font-size:23px;box-shadow:0 6px 25px rgba(0,0,0,.4);z-index:3;pointer-events:none">▶</div>'+
      '</div>';
    }
    // Safety net: never leave Preparing/Starting visible once frames are moving.
    if(!window.__lvPrepSweep){
      window.__lvPrepSweep=setInterval(function(){
        try{
          document.querySelectorAll('.lazy-video .lv-loading').forEach(function(loadEl){
            if(loadEl.hidden && loadEl.style.display==='none') return;
            var el=loadEl.parentNode;
            if(!el)return;
            var v=el.querySelector('video');
            var playing=false;
            try{ playing=!!(v && !v.paused && (v.currentTime>0.05 || v.readyState>=2)); }catch(e){}
            if(playing || el.getAttribute('data-lv-playing')==='1'){
              loadEl.hidden=true;
              loadEl.style.display='none';
              return;
            }
            if(el.getAttribute('data-lv-active')==='1') return;
            if(v && v.readyState>=1){ loadEl.hidden=true; loadEl.style.display='none'; return; }
            var born=Number(el.getAttribute('data-lv-born')||0);
            if(born && Date.now()-born>8000){ loadEl.hidden=true; loadEl.style.display='none'; }
          });
        }catch(e){}
      }, 1200);
    }

    function mediaUrlDedupeKey(u){
      u=String(u||'');
      try{ if(typeof publicMediaUrl==='function') u=publicMediaUrl(u); }catch(e){}
      try{ if(typeof mediaObjectKey==='function'){ var k=mediaObjectKey(u); if(k) return k.toLowerCase(); } }catch(e){}
      return String(u||'').split('?')[0].split('#')[0].toLowerCase();
    }
    // Feed/Wall/Spotlight gallery: one clip per logical video (original + optv + poster ≠ 2 thumbs).
    // Does not mutate historical DB rows — display-only collapse.
    function collapseFeedVideoGallery(images, post){
      images=(images||[]).filter(Boolean).map(String);
      if(!images.length) return images;
      var split=typeof splitVideoAndPoster==='function'
        ? splitVideoAndPoster(images)
        : {videos:images.filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)}),posters:[]};
      var videos=split.videos||[];
      var posters=split.posters||[];
      if(!videos.length){
        // Still de-dupe identical photo URLs.
        var seenP={}, outP=[];
        images.forEach(function(u){
          var k=mediaUrlDedupeKey(u); if(!k||seenP[k])return; seenP[k]=1; outP.push(u);
        });
        return outP;
      }
      var prefer='';
      try{
        var cand=[post&&post.media_url, post&&post.video, post&&post.image].concat(videos);
        for(var i=0;i<cand.length;i++){
          var u=cand[i];
          if(!u) continue;
          u=typeof publicMediaUrl==='function'?publicMediaUrl(String(u).split('#')[0]):String(u).split('#')[0];
          if(typeof isVideoUrl==='function' && !isVideoUrl(u)) continue;
          // Prefer original MP4 over background-optimized WebM/optv clones.
          var isOpt=false;
          try{
            var opt=post&&(post.optimized_url||(typeof parseOptTag==='function'?parseOptTag(post.tags):''));
            if(opt && mediaUrlDedupeKey(opt)===mediaUrlDedupeKey(u)) isOpt=true;
          }catch(e){}
          if(isOpt) continue;
          if(/\.(mp4|m4v|mov)(\?|#|$)/i.test(u)){ prefer=u; break; }
          if(!prefer) prefer=u;
        }
      }catch(e){}
      if(!prefer){
        // Fall back to first unique video key (still a single gallery item).
        var seenV={}, uniq=[];
        videos.forEach(function(u){
          var k=mediaUrlDedupeKey(u); if(!k||seenV[k])return; seenV[k]=1; uniq.push(u);
        });
        prefer=uniq[0]||videos[0];
      }
      // One video element only. Posters stay out of the gallery (used via posterHint).
      return prefer?[prefer]:[];
    }
    window.collapseFeedVideoGallery=collapseFeedVideoGallery;
    function limitMediaVideos(images, maxVideos){
      maxVideos=maxVideos==null?2:maxVideos;
      images=images||[];
      var vids=0, out=[], seen={};
      for(var i=0;i<images.length;i++){
        var u=images[i];
        if(!u)continue;
        var key=mediaUrlDedupeKey(u);
        if(key && seen[key]) continue;
        if(key) seen[key]=1;
        var isVid=(typeof isVideoUrl==='function'&&isVideoUrl(u))||/\.(mp4|webm|mov|m3u8)(\?|$)/i.test(String(u));
        if(isVid){
          if(vids>=maxVideos) continue;
          vids++;
        }
        out.push(u);
      }
      return out;
    }
    function mediaHtml(images, postId, enableLb, posterHint, altHint){
      // Collapse original+optimized video clones before rendering thumbs (1/2 · 2/2 bug).
      try{
        var postRef=null;
        if(postId!=null){
          try{postRef=typeof findPostAnywhere==='function'?findPostAnywhere(postId):null}catch(e){}
          if(!postRef) try{postRef=(posts||[]).concat(window.__videoCache||[]).find(function(x){return String(x.id)===String(postId)})}catch(e){}
        }
        var looksVid=false;
        try{
          looksVid=!!(postRef && typeof isVideoPost==='function' && isVideoPost(postRef));
          if(!looksVid) looksVid=(images||[]).some(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)});
        }catch(e){}
        if(looksVid) images=collapseFeedVideoGallery(images, postRef);
      }catch(e){}
      images=limitMediaVideos(images||[], 2);
      // Text-only / confession posts: never reserve empty media space or show "No photo".
      if(!images.length)return '';
      var list=images.slice(0,5);
      var g=list.length===1?'g1':('g'+Math.min(list.length,4));
      var pid=postId!=null?String(postId):'';
      var hint=String(posterHint||'');
      var altTxt=String(altHint||'').replace(/\s+/g,' ').trim().slice(0,80);
      if(!altTxt) altTxt=pid?('Post '+pid):'Exposure photo';
      var altAttr=esc(altTxt);
      if(enableLb){
        var first=list[0];
        var heroInner='';
        if(typeof isVideoUrl==='function' && isVideoUrl(first)){
          var heroPoster=hint||'';
          if(!heroPoster){
            try{
              var heroPost=(posts||[]).concat(window.__videoCache||[]).find(function(x){return String(x.id)===String(pid)});
              heroPoster=typeof videoPosterOf==='function'?videoPosterOf(heroPost,first):'';
            }catch(e){}
          }
          heroInner=lazyVideoHtml(first,heroPoster||'',0,pid);
        } else {
          var heroSrc=typeof publicMediaUrl==='function'?publicMediaUrl(first):first;
          heroInner=typeof wallImageHtml==='function'
            ? wallImageHtml(heroSrc,{orig:first,alt:altTxt,lazy:false,attrs:'id="dx-hero-img" onclick="event.stopPropagation();openLightboxFromEl(this)" data-lb="1" data-i="0" data-pid="'+pid+'"'})
            : '<img id="dx-hero-img" src="'+esc(heroSrc)+'" data-orig="'+esc(first)+'" alt="'+altAttr+'" decoding="async" onclick="event.stopPropagation();openLightboxFromEl(this)" data-lb="1" data-i="0" data-pid="'+pid+'"/>';
        }
        var nav='';
        if(list.length>1){
          nav='<button type="button" class="dx-nav dx-prev" aria-label="Previous photo" onclick="event.stopPropagation();detailGalleryStep(-1)">‹</button>'
            +'<button type="button" class="dx-nav dx-next" aria-label="Next photo" onclick="event.stopPropagation();detailGalleryStep(1)">›</button>'
            +'<div class="dx-counter" id="dx-counter">1 / '+list.length+'</div>';
        }
        var thumbs='';
        if(list.length>1){
          thumbs='<div class="dx-thumbs">'+list.map(function(src,i){
            var thumb=feedThumb(src,160);
            var vid=typeof isVideoUrl==='function' && isVideoUrl(src);
            return '<button type="button" class="dx-thumb'+(i===0?' on':'')+'" data-i="'+i+'" data-src="'+esc(src)+'" data-pid="'+esc(pid)+'">'+(vid?'<span class="dx-play">▶</span>':'')+'<img src="'+esc(thumb)+'" alt="'+altAttr+'" draggable="false"/></button>';
          }).join('')+'</div>';
        }
        return '<div class="dx-gallery" data-pid="'+esc(pid)+'" data-count="'+list.length+'" data-index="0"><div class="dx-hero">'+heroInner+nav+'</div>'+thumbs+'</div>';
      }
      var aboveFold=false;
      try{aboveFold=(Number(window.__feedCardIdx)||0)<3 || (Number(window.__wallCardIdx)||0)<3}catch(e){aboveFold=false}
      return '<div class="photo-grid g1" style="position:relative">'+list.slice(0,1).map(function(src,i){
        if(typeof isVideoUrl==='function' && isVideoUrl(src)){
          var poster=hint||(list.slice(1).find(function(x){return x&&!isVideoUrl(x)})||'');
          return lazyVideoHtml(src,poster,i,pid);
        }
        var playable=typeof publicMediaUrl==='function'?publicMediaUrl(src):src;
        return typeof wallImageHtml==='function'
          ? wallImageHtml(playable,{orig:src,alt:altTxt,lazy:!aboveFold,priority:aboveFold?'high':''})
          : '<img src="'+esc(playable)+'" data-orig="'+esc(src)+'" alt="'+altAttr+'" decoding="async" loading="'+(aboveFold?'eager':'lazy')+'" '+(aboveFold?'fetchpriority="high" ':'')+'onerror="window.__nfImgRetry&&window.__nfImgRetry(this)"/>';
      }).join('')+(list.length>1?'<div class="more-photos">'+list.length+' photos</div>':'')+'</div>';
    }
    function pickDetailPhoto(btn, src, i, pid){
      src=String(src||'');
      if(!src)return;
      try{
        var gallery=document.querySelector('#detail-content .dx-gallery');
        var thumbs=document.querySelectorAll('#detail-content .dx-thumb');
        thumbs.forEach(function(b,idx){b.classList.toggle('on', btn?b===btn:idx===i)});
        var box=document.querySelector('#detail-content .dx-hero')||document.querySelector('.dx-hero');
        if(!box)return;
        var keepNav=box.querySelectorAll('.dx-nav, .dx-counter');
        var navHtml='';
        keepNav.forEach(function(n){navHtml+=n.outerHTML});
        if(typeof isVideoUrl==='function' && isVideoUrl(src)){
          var detPoster='';
          try{
            var detPost=(posts||[]).find(function(x){return String(x.id)===String(pid)});
            detPoster=typeof videoPosterOf==='function'?videoPosterOf(detPost,src):(detPost&&(detPost.poster||detPost.thumb_url))||'';
          }catch(e){}
          box.innerHTML=lazyVideoHtml(src,detPoster,i,pid)+navHtml;
        } else {
          var stepSrc=typeof publicMediaUrl==='function'?publicMediaUrl(src):src;
          var stepImg=typeof wallImageHtml==='function'
            ? wallImageHtml(stepSrc,{orig:src,alt:'',lazy:false,attrs:'id="dx-hero-img" onclick="event.stopPropagation();openLightboxFromEl(this)" data-lb="1" data-i="'+i+'" data-pid="'+esc(pid||'')+'"'})
            : '<img id="dx-hero-img" src="'+esc(stepSrc)+'" data-orig="'+esc(src)+'" alt="" decoding="async" onclick="event.stopPropagation();openLightboxFromEl(this)" data-lb="1" data-i="'+i+'" data-pid="'+esc(pid||'')+'"/>';
          box.innerHTML=stepImg+navHtml;
        }
        if(gallery) gallery.setAttribute('data-index', String(i));
        var counter=document.getElementById('dx-counter')||box.querySelector('.dx-counter');
        if(counter && thumbs.length) counter.textContent=(i+1)+' / '+thumbs.length;
        try{
          var onThumb=thumbs[i];
          if(onThumb && onThumb.scrollIntoView) onThumb.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'});
        }catch(e){}
      }catch(e){console.warn(e)}
    }
    function detailGalleryStep(dir){
      try{
        var thumbs=document.querySelectorAll('#detail-content .dx-thumb');
        if(!thumbs||thumbs.length<2)return;
        var gallery=document.querySelector('#detail-content .dx-gallery');
        var cur=parseInt((gallery&&gallery.getAttribute('data-index'))||'0',10)||0;
        var on=document.querySelector('#detail-content .dx-thumb.on');
        if(on){
          var oi=parseInt(on.getAttribute('data-i')||String(Array.prototype.indexOf.call(thumbs,on)),10);
          if(isFinite(oi)) cur=oi;
        }
        var next=(cur+dir+thumbs.length)%thumbs.length;
        var btn=thumbs[next];
        if(!btn)return;
        pickDetailPhoto(btn, btn.getAttribute('data-src')||'', next, btn.getAttribute('data-pid')||'');
      }catch(e){}
    }
    window.detailGalleryStep=detailGalleryStep;
    function bindDetailGallery(){
      var box=document.getElementById('detail-content');
      if(!box)return;
      if(!box._galBound){
        box._galBound=1;
        box.addEventListener('click',function(e){
          var t=e.target&&e.target.closest?e.target.closest('.dx-thumb'):null;
          if(!t||!box.contains(t))return;
          e.preventDefault();
          e.stopPropagation();
          pickDetailPhoto(t, t.getAttribute('data-src')||'', parseInt(t.getAttribute('data-i')||'0',10)||0, t.getAttribute('data-pid')||'');
        },true);
      }
      var hero=box.querySelector('.dx-hero');
      if(hero && !hero._swipeBound){
        hero._swipeBound=1;
        var sx=0, sy=0, tracking=false;
        hero.addEventListener('touchstart',function(e){
          if(!e.touches||!e.touches[0])return;
          sx=e.touches[0].clientX; sy=e.touches[0].clientY; tracking=true;
        },{passive:true});
        hero.addEventListener('touchend',function(e){
          if(!tracking||!e.changedTouches||!e.changedTouches[0])return;
          tracking=false;
          var dx=e.changedTouches[0].clientX-sx;
          var dy=e.changedTouches[0].clientY-sy;
          // Vertical page scroll must not flip gallery photos on iPhone.
          if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.6)return;
          detailGalleryStep(dx<0?1:-1);
        },{passive:true});
        hero.addEventListener('mousedown',function(e){
          if(e.button!==0)return;
          sx=e.clientX; sy=e.clientY; tracking=true;
        });
        window.addEventListener('mouseup',function(e){
          if(!tracking)return;
          tracking=false;
          var dx=e.clientX-sx;
          var dy=e.clientY-sy;
          if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.6)return;
          detailGalleryStep(dx<0?1:-1);
        });
      }
      if(!window._dxGalKeys){
        window._dxGalKeys=1;
        document.addEventListener('keydown',function(e){
          var pan=document.getElementById('panel-detail');
          if(!pan||!pan.classList.contains('active'))return;
          var lb=document.getElementById('lightbox');
          if(lb&&lb.classList.contains('on'))return;
          if(e.key==='ArrowLeft'){e.preventDefault();detailGalleryStep(-1)}
          else if(e.key==='ArrowRight'){e.preventDefault();detailGalleryStep(1)}
        });
      }
    }

    var lbImages=[], lbIndex=0, lbTouchX=0;
    function openLightboxFromEl(el){
      if(!el)return;
      var pid=el.getAttribute('data-pid');
      var start=parseInt(el.getAttribute('data-i')||'0',10)||0;
      var imgs=[];
      if(pid){
        var post=null;
        try{post=typeof findPostAnywhere==='function'?findPostAnywhere(pid):null}catch(e){}
        if(!post) post=(posts||[]).find(function(p){return String(p.id)===String(pid)});
        if(post){
          if(post._allImgs&&post._allImgs.length>1) imgs=post._allImgs.slice();
          else if(post.images&&post.images.length) imgs=post.images.slice();
          else imgs=mergePostImages(post.image, post.tags, extractAlbumMarker(post.desc));
        }
      }
      if(!imgs.length){
        var gal=el.closest('.dx-gallery');
        if(gal){
          imgs=Array.prototype.map.call(gal.querySelectorAll('.dx-thumb'), function(b){return b.getAttribute('data-src')}).filter(Boolean);
          if(!imgs.length){
            var heroImg=gal.querySelector('.dx-hero img');
            if(heroImg) imgs=[heroImg.getAttribute('data-orig')||heroImg.getAttribute('src')];
          }
          var on=gal.querySelector('.dx-thumb.on');
          if(on) start=parseInt(on.getAttribute('data-i')||'0',10)||0;
        }
      }
      if(!imgs.length){
        var grid=el.closest('.photo-grid, .nf-wall-photo-grid');
        if(grid){
          imgs=Array.prototype.map.call(grid.querySelectorAll('img'), function(im){return im.getAttribute('data-orig')||im.getAttribute('src')});
          start=Array.prototype.indexOf.call(grid.querySelectorAll('img'), el);
          if(start<0)start=0;
        } else {
          imgs=[el.getAttribute('data-orig')||el.getAttribute('src')];
          start=0;
        }
      }
      openLightbox(imgs, start);
    }
    function openLightbox(images, start){
      images=(images||[]).filter(Boolean);
      if(!images.length)return;
      lbImages=images;
      lbIndex=Math.max(0, Math.min(start||0, images.length-1));
      var ov=document.getElementById('lightbox');
      if(!ov)return;
      ov.classList.add('on');
      document.body.style.overflow='hidden';
      renderLightbox();
    }
    function closeLightbox(){
      var ov=document.getElementById('lightbox');
      if(ov)ov.classList.remove('on');
      document.body.style.overflow='';
      lbImages=[];
    }
    function lbStep(dir){
      if(lbImages.length<=1)return;
      lbIndex=(lbIndex+dir+lbImages.length)%lbImages.length;
      renderLightbox();
    }
    function renderLightbox(){
      var img=document.getElementById('lb-img');
      var c=document.getElementById('lb-counter');
      var prev=document.getElementById('lb-prev');
      var next=document.getElementById('lb-next');
      if(!img||!lbImages.length)return;
      img.src=lbImages[lbIndex];
      if(c)c.textContent=lbImages.length>1?(lbIndex+1)+' / '+lbImages.length:'';
      if(prev)prev.style.display=lbImages.length>1?'flex':'none';
      if(next)next.style.display=lbImages.length>1?'flex':'none';
    }
    (function setupLbSwipe(){
      var stage=null;
      function bind(){
        stage=document.getElementById('lb-stage');
        if(!stage||stage._lb)return;
        stage._lb=1;
        stage.addEventListener('touchstart', function(e){
          if(e.touches&&e.touches[0])lbTouchX=e.touches[0].clientX;
        }, {passive:true});
        stage.addEventListener('touchend', function(e){
          if(!e.changedTouches||!e.changedTouches[0])return;
          var dx=e.changedTouches[0].clientX-lbTouchX;
          if(Math.abs(dx)>50)lbStep(dx<0?1:-1);
        }, {passive:true});
      }
      document.addEventListener('DOMContentLoaded', bind);
      document.addEventListener('DOMContentLoaded', function(){try{bindDetailGallery()}catch(e){}});
      setTimeout(bind, 500);
      document.addEventListener('keydown', function(e){
        var ov=document.getElementById('lightbox');
        if(!ov||!ov.classList.contains('on'))return;
        if(e.key==='Escape')closeLightbox();
        if(e.key==='ArrowLeft')lbStep(-1);
        if(e.key==='ArrowRight')lbStep(1);
      });
    })();

    function renderPhotoPreviews(){
      var grid=document.getElementById('preview-grid');if(!grid)return;
      grid.innerHTML=photos.map(function(src,i){
        return '<div class="preview-item"><img src="'+src+'"/><button class="media-rm" type="button" onclick="removePhotoAt('+i+')">✕</button></div>';
      }).join('');
      var up=document.getElementById('media-upload');
      if(up)up.style.display=photos.length>=getPhotoMax()?'none':'block';
    }
    function removePhotoAt(i){photos.splice(i,1);renderPhotoPreviews()}
    function removePhoto(){photos=[];var pi=document.getElementById('photo-input');if(pi)pi.value='';renderPhotoPreviews()}

    function parseSharedPostId(){
      try{
        var path=(location.pathname||'/').replace(/\/+$/,'');
        var m=path.match(/\/(?:post|p)\/([^\/?#]+)$/i);
        if(m&&m[1])return decodeURIComponent(m[1]);
        if(/^\/\d+$/.test(path))return path.slice(1);
      }catch(e){}
      try{
        var q=new URLSearchParams(location.search||'');
        var qp=q.get('p')||q.get('post')||'';
        if(qp)return String(qp).replace(/^post-/i,'');
      }catch(e){}
      var h=(location.hash||'').replace(/^#/,'');
      if(h.indexOf('post-')===0)return h.slice(5);
      if(h.indexOf('post/')===0)return h.slice(5);
      if(h.indexOf('p=')===0)return decodeURIComponent(h.slice(2).split('&')[0]);
      if(/^\d+$/.test(h))return h;
      return '';
    }
    function openHashPost(opts){
      opts=opts||{};
      // Never auto-open a post while the user is mid-navigation between sections.
      if(!opts.force && window.__blockFeedTap && Date.now()<window.__blockFeedTap) return;
      if(!opts.force && window.__suppressAutoOpenPost && Date.now()<window.__suppressAutoOpenPost) return;
      var h=(location.hash||'').replace('#','');
      if(h.indexOf('profile-')===0){
        var username='';
        try{username=decodeURIComponent(h.slice(8))}catch(e){username=h.slice(8)}
        username=String(username).replace(/[^a-zA-Z0-9_]/g,'').slice(0,20);
        if(username&&userClickable(username)){
          setTimeout(function(){openUser(username)},100);
        }
        return;
      }
      var h2=(location.hash||'').replace('#','').split('?')[0];
      if(/^(wall|explore|coins|buy|feed|home|extend|spotlight|goontok|goon|videos|messages|profile|admin|pea|ids|print|games|alerts|new|tasks|doms|login|register|caged50|map|roulette|dice|randomcam)$/i.test(h2))return;
      var raw=parseSharedPostId();
      if(!raw)return;
      // Accept ?p= / ?post= / /post/:id / /p/:id / #p= / #post- forms (Telegram shares use ?p=)
      var hasQuery=false;
      try{
        var qs=new URLSearchParams(location.search||'');
        hasQuery=!!(qs.get('p')||qs.get('post'));
      }catch(e){}
      var path=(location.pathname||'/').replace(/\/+$/,'')||'/';
      var hasPath=/^\/(?:post|p)\/[^\/?#]+$/i.test(path)||/^\/\d+$/.test(path);
      var hasHash=location.hash.indexOf('#p=')>=0||location.hash.indexOf('post-')>=0||location.hash.indexOf('post/')>=0||/^\d+$/.test((location.hash||'').replace(/^#/,''));
      if(!hasQuery&&!hasPath&&!hasHash)return;
      // Section paths like /wall must never re-open a sticky shared post unless ?p=/ #p= is present.
      try{
        var parts=path.split('/').filter(Boolean);
        var sectionOnly=parts[0] && parts[0]!=='post' && parts[0]!=='p' && parts[0]!=='index.html' && !/^\d+$/.test(parts[0]);
        if(sectionOnly && !hasQuery && !hasHash) return;
      }catch(e){}
      if(window.__openedHashPost===String(raw))return;
      window.__openedHashPost=String(raw);
      // Normalize legacy #p= / ?p= into permanent /post/:id without losing the open.
      try{
        var wantPath=typeof postPath==='function'?postPath(raw):('/post/'+encodeURIComponent(String(raw)));
        var cur=(location.pathname||'/').replace(/\/+$/,'')||'/';
        if(cur!==wantPath){
          history.replaceState({panel:'detail',post:String(raw)},'',wantPath);
        }else if(location.hash||location.search){
          history.replaceState({panel:'detail',post:String(raw)},'',wantPath);
        }
      }catch(e){}
      if(String(currentDetailId)===String(raw) && document.getElementById('panel-detail') && document.getElementById('panel-detail').classList.contains('active')) return;
      var found=typeof findPostAnywhere==='function'?findPostAnywhere(raw):null;
      if(found){openDetail(found.id);return;}
      if(typeof ensureFeedPost==='function'){
        ensureFeedPost(raw).then(function(p3){
          if(window.__suppressAutoOpenPost && Date.now()<window.__suppressAutoOpenPost) return;
          if(p3)openDetail(p3.id);
          else toast('Post not found. Ask them to send the link again from the post.');
        });
      }
    }
    function isRecoveryUrl(){
      try{
        var h=(location.hash||'')+(location.search||'');
        if(/type=recovery|type%3Drecovery/i.test(h))return true;
        if(/access_token=/i.test(h) && /type=recovery/i.test(h))return true;
        if(/[?&#]code=/i.test(h) && /recovery|type=recovery/i.test(h))return true;
        if(recoveryUrlError()) return true;
        return false;
      }catch(e){return false}
    }
    function checkRecoveryHash(){
      try{
        // Already verified / UI ready — never re-enter (prevents input freeze loops).
        if(window.__rs_recovery_ui_ready || window.__rs_recovery_session_ok) return;
        if(window.__rs_recovery_check_busy) return;
        if(!isRecoveryUrl())return;
        window.__rs_recovery=true;
        window.__rs_recovery_check_busy=true;
        try{window.__rsBootPainted=1}catch(ePaint){}
        function tryOpen(n){
          if(window.__rs_recovery_ui_ready || window.__rs_recovery_session_ok){
            window.__rs_recovery_check_busy=false;
            return;
          }
          if(n>20){
            openRecoveryUI({sessionOk:false,error:'Recovery link timed out. Request a new one.'});
            window.__rs_recovery_check_busy=false;
            return;
          }
          if(!sb){ setTimeout(function(){tryOpen(n+1)},150); return; }
          ensureRecoverySession({maxWait:10000}).then(function(out){
            if(window.__rs_recovery_ui_ready){ window.__rs_recovery_check_busy=false; return; }
            if(out&&out.ok){
              openRecoveryUI({sessionOk:true});
              // Only clear URL tokens AFTER session is confirmed — clearing early
              // destroyed recovery tokens in Telegram/Safari and left updateUser hanging.
              clearRecoveryUrlArtifacts();
            } else {
              openRecoveryUI({sessionOk:false,error:(out&&out.error)||'Recovery link expired or already used'});
            }
            window.__rs_recovery_check_busy=false;
          }).catch(function(e){
            if(!window.__rs_recovery_ui_ready){
              openRecoveryUI({sessionOk:false,error:(e&&e.message)||'Could not verify recovery link'});
            }
            window.__rs_recovery_check_busy=false;
          });
        }
        tryOpen(0);
      }catch(e){console.error(e);window.__rs_recovery_check_busy=false}
    }
    function boot(){
      try{window.__rsTrace && window.__rsTrace('boot-start')}catch(eTr0){}
      // Probe CF Worker early (1.5s). If it stalls, trip circuit so feed paint
      // never queues behind hung /avatars /wallet /notifs sockets.
      try{ if(typeof probeCfHealth==='function') probeCfHealth(); }catch(eProbe){}
      try{initUser()}catch(eIU){console.warn('initUser',eIU)}
      try{window.__rsTrace && window.__rsTrace('boot-init-user')}catch(eTr1){}
      // Yield before setupUI (large listener wiring) and before first feed fetch.
      setTimeout(function(){
        try{setupUI()}catch(eSU){console.warn('setupUI',eSU)}
        try{window.__rsTrace && window.__rsTrace('boot-setup-ui')}catch(eTr2){}
        try{armGlobalErrorRecovery()}catch(eArm){}
        try{armInteractionWatchdog()}catch(eWd){}
        try{setTimeout(checkAppFreshness, 2500)}catch(eFresh){}
        try{setInterval(checkAppFreshness, 5*60*1000)}catch(eFresh2){}
        setTimeout(function(){ bootFeedAndRoutes(); }, 0);
      }, 0);
    }
    function bootFeedAndRoutes(){
      try{window.__rsTrace && window.__rsTrace('boot-feed')}catch(eTr3){}
      var recoveringBoot=false;
      try{recoveringBoot=!!(window.__rs_recovery || isRecoveryUrl())}catch(eRecBoot){}
      if(recoveringBoot){
        try{window.__rs_recovery=true;window.__rsBootPainted=1;document.body.classList.add('rs-recovery-mode')}catch(eRB){}
      }
      try{openHashPost()}catch(e){}
      // Restore section link immediately so refresh keeps the user on Wall/GoonTok/etc.
      try{if(!recoveringBoot) applyLocationRoute()}catch(e){}
      // Kick the feed immediately — never wait on banned-users / auth side quests.
      // During password recovery, defer heavy feed work so the form stays responsive.
      if(!recoveringBoot){
        try{
          var slug0='';
          try{slug0=currentRouteSlug()}catch(e){}
          if(!slug0 || slug0==='feed' || slug0==='home' || slug0==='extend' || slug0==='spotlight' || slug0===''){
            Promise.resolve(loadPosts()).catch(function(e){console.warn('boot loadPosts',e)});
          } else if(slug0==='wall' || slug0==='normal' || slug0==='thewall' || slug0==='explore'){
            // Cold open of /wall or /explore must fetch Wall data — do not wait for a
            // prior feed visit (CF /feed is often empty; SB merge fills the wall).
            try{
              Promise.resolve(refreshWallSection({force:true,quiet:false})).catch(function(){});
            }catch(eW){
              try{loadNormalFeed(false,{quiet:false})}catch(eW2){}
            }
          }
        }catch(e){try{loadPosts()}catch(e2){}}
      } else {
        setTimeout(function(){
          try{if(!window.__rs_recovery) Promise.resolve(loadPosts()).catch(function(){})}catch(e){}
        },2500);
      }
      loadBannedUsers().catch(function(e){console.warn('banned users bootstrap',e)});
      Promise.resolve().then(function(){
        if(!recoveringBoot){
          applyLocationRoute();
          openHashPost({force:true});
          setTimeout(function(){openHashPost({force:true})},700);
        }
        checkRecoveryHash();
        // Shell only — authenticated profile/stats hydrate is scheduled below.
        try{syncAuthShell()}catch(eShellBoot){}
        try{refreshProfileUI()}catch(eRBoot){}
      }).catch(function(e){
        console.warn('initial feed bootstrap',e);
        try{if(!window.__rs_recovery) loadPosts()}catch(e2){}
        try{if(!window.__rs_recovery){applyLocationRoute();openHashPost({force:true})}}catch(e2){}
        try{checkRecoveryHash()}catch(e3){}
      });
      // Safety net: if the feed is still "Loading..." after network settles, force a paint.
      setTimeout(function(){
        try{
          var box=document.getElementById('posts-container');
          if(!box)return;
          var stuck=/Loading/i.test(box.textContent||'') && !box.querySelector('article.post');
          if(!stuck)return;
          window.__loadPostsAt=0;window.__loadPostsBusy=null;
          Promise.resolve(loadPosts()).catch(function(){});
          setTimeout(function(){
            try{
              if(/Loading/i.test(box.textContent||'') && !box.querySelector('article.post')){
                if(typeof renderPosts==='function') renderPosts();
                if(/Loading/i.test(box.textContent||'') && !box.querySelector('article.post')){
                  box.innerHTML='<div class="empty">No active exposures</div>';
                }
              }
            }catch(e){}
          },2500);
        }catch(e){}
      },4500);
      // CRITICAL: do NOT run updateProfilePanel / loadXp / loadNotifs / wallet here.
      // Also do NOT scheduleAuthenticatedHydrate on boot from local rs_role alone —
      // that re-armed the freeze when JWT was poison but isRegistered() was still true.
      // Hydrate only after getSession / login confirms a real session.
      try{setupPullRefresh()}catch(ePull){}
      setInterval(function(){try{pollMessagesLive()}catch(e){}},8000);
      window.addEventListener('hashchange',function(){
        if(window.__suppressAutoOpenPost && Date.now()<window.__suppressAutoOpenPost){ try{applyLocationRoute()}catch(e){} return; }
        applyLocationRoute();openHashPost();
      });
      window.addEventListener('popstate',function(){
        if(window.__suppressAutoOpenPost && Date.now()<window.__suppressAutoOpenPost){ try{applyLocationRoute()}catch(e){} return; }
        applyLocationRoute();openHashPost();
      });
      function tickLiveViews(){}
      function liveWatching(){return 0}
      try{wireIdCard()}catch(e){}
    try{
      function routeIdHash(){
        var h=(location.hash||'').toLowerCase();
        if(h==='#pea'||h==='#peagenerator'||h.indexOf('#pea')===0){try{openIdCard('pea')}catch(e){}}
        else if(h==='#idcard'||h==='#id'||h==='#idgenerator'||h.indexOf('#idcard')===0){try{openIdCard('id')}catch(e){}}
      }
      setTimeout(routeIdHash,300);
      setTimeout(routeIdHash,900);
      window.addEventListener('hashchange',function(){setTimeout(routeIdHash,50)});
    }catch(e){}
    try{
      var bap=document.getElementById('btn-add-profile-photo');
      if(bap){
        bap.onclick=function(){setProfilePostMode();showPanel('post');};
      }
    }catch(e){}
    setInterval(function(){
      // Pause heavy refresh while Supabase is quota-blocked — thrashing burns Cached Egress.
      if(typeof supabaseLikelyDown==='function' && supabaseLikelyDown()) return;
      loadBannedUsers().then(loadPosts).catch(function(){loadPosts()});
    },90000);
    // Live feed refresh so brand-new publishes appear for everyone without a hard reload.
    // 45s (was 18s): full feed selects are the main Cached Egress consumers.
    setInterval(function(){
      try{
        if(document.hidden) return;
        if(typeof supabaseLikelyDown==='function' && supabaseLikelyDown()) return;
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        if(pid==='panel-feed'||pid==='panel-extended'||pid===''){
          window.__loadPostsAt=0;
          loadPosts();
        }
        if(pid==='panel-wall'){
          // Quiet refresh: merge data without resetting __wallVisible / remounting the feed.
          // Explore is a discovery hub — do not treat it as another community feed.
          loadNormalFeed(false,{quiet:true});
        }
        if(pid==='panel-goontok'||pid==='panel-videos'){
          // Do NOT clear the fetch lock — let the 15s coalescer prevent API spam.
          // Append-only refresh: never re-arm a playing GoonTok slide from this timer.
          Promise.resolve(fetchVideoPosts()).then(function(){
            if(pid==='panel-goontok'){
              try{renderGoonTok({quiet:true})}catch(e){}
              try{refillGoonTokPlayable(false)}catch(e){}
            }
            if(pid==='panel-videos'){ try{drawVideoGrid()}catch(e){} }
          }).catch(function(){});
        }
      }catch(e){}
    },45000);
    setInterval(loadNotifs,20000);setInterval(updateMsgBadge,15000);setInterval(updateTimers,1000);
    // If another user deletes the post you're viewing, swap to the gone state.
    setInterval(function(){
      try{
        var id=currentDetailId;
        if(!id)return;
        if(typeof isDeletedId==='function' && isDeletedId(id)){ showPostGone(id); return; }
        if(typeof sb==='undefined'||!sb)return;
        if(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())return;
        if(window.__detailLiveCheckBusy)return;
        window.__detailLiveCheckBusy=true;
        sb.from('posts').select('id').eq('id',id).maybeSingle().then(function(q){
          window.__detailLiveCheckBusy=false;
          if(q&&q.error){ noteSupabaseOutage(q.error); return; }
          if(q && !q.error && !q.data && String(currentDetailId)===String(id)){
            try{purgePostEverywhere(id)}catch(e){}
            showPostGone(id);
          }
        }).catch(function(){ window.__detailLiveCheckBusy=false; });
      }catch(e){ window.__detailLiveCheckBusy=false; }
    }, 20000);
    }
    function isAnonymousAccountName(name){
      name=String(name||'').replace(/^@/,'').trim().toLowerCase();
      return !name || name==='guest' || name==='anon' || name.indexOf('anon_')===0 || name.indexOf('anon:')===0 || name.indexOf('anon_')===0 || /^anon\d*$/i.test(name) || /^anon_\d+$/i.test(name);
    }
    function isAnonymousAccount(){
      try{if(typeof isRegistered==='function' && isRegistered()) return false}catch(e){}
      try{
        if(currentUser && currentUser.role==='user' && currentUser.name && !isAnonymousAccountName(currentUser.name)) return false;
      }catch(e){}
      return true;
    }
    window.isAnonymousAccount=isAnonymousAccount;
    window.isAnonymousAccountName=isAnonymousAccountName;
    async function ensureAnonIdentity(force){
      try{
        if(!force && typeof isRegistered==='function' && isRegistered()) return null;
      }catch(e){}
      var existing='';
      try{existing=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(e){}
      var j=null;
      try{
        var r=await fetch('/api/game-play',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          credentials:'include',
          body:JSON.stringify({action:'anon_identity',anon_id:existing||undefined}),
          cache:'no-store'
        });
        j=await r.json().catch(function(){return null});
      }catch(e){j=null}
      var id=(j&&j.anonymous_user_id)?String(j.anonymous_user_id).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48):existing;
      if(!id || id.length<8){
        id='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
      }
      try{
        localStorage.setItem('rs_anon_id', id);
        localStorage.setItem('rs_anon_session', id);
      }catch(e){}
      var uname=(j&&j.username)?String(j.username):('anon_'+id);
      try{
        if(j&&j.sub_number) rememberAnonSub(id, j.sub_number);
      }catch(e){}
      // Only adopt anon username when not a registered session.
      // Internal rs_uid stays anon_<id>; public UI uses shortDisplayUser → SubN.
      try{
        if(!(typeof isRegistered==='function' && isRegistered())){
          var role=localStorage.getItem('rs_role')||'guest';
          if(role!=='user'){
            currentUser={name:uname,role:'guest',email:localStorage.getItem('rs_email')||'',account_type:'anonymous',anonymous_user_id:id,sub_number:(j&&j.sub_number)||null,display_name:(j&&j.display_name)||null};
            localStorage.setItem('rs_uid', uname);
            localStorage.setItem('rs_role', 'guest');
          }
        }
      }catch(e){}
      return {anonymous_user_id:id, username:uname, account_type:'anonymous', sub_number:(j&&j.sub_number)||null, display_name:(j&&j.display_name)||null};
    }
    window.ensureAnonIdentity=ensureAnonIdentity;
    function initUser(){
      // Defense in depth — index.html already applies the emergency epoch wipe.
      try{
        var WANT_EPOCH=window.__RS_SESSION_EPOCH||'202611292230';
        if(localStorage.getItem('rs_session_epoch')!==WANT_EPOCH){
          try{ clearPersistedSupabaseAuth(); }catch(eClr){}
          try{ localStorage.setItem('rs_role','guest'); }catch(eR){}
          try{ localStorage.setItem('rs_session_epoch', WANT_EPOCH); }catch(eE){}
          window.__rsSessionEpochReset=1;
          window.__rsAuthSessionOk=false;
        }
      }catch(eEpoch){}
      var uid=localStorage.getItem('rs_uid');
      var role=localStorage.getItem('rs_role')||'guest';
      var email=localStorage.getItem('rs_email')||'';
      var anonId='';
      try{anonId=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(e){}
      if(!uid || uid==='guest' || uid==='anon'){
        // Stable anonymous identity — never mint a new Anon_#### on every load when we already have rs_anon_id.
        if(anonId && anonId.length>=8) uid='anon_'+anonId;
        else {
          anonId='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
          try{localStorage.setItem('rs_anon_id',anonId);localStorage.setItem('rs_anon_session',anonId)}catch(e){}
          uid='anon_'+anonId;
        }
        role='guest';
        localStorage.setItem('rs_uid',uid);
        localStorage.setItem('rs_role','guest');
      }
      // Migrate legacy Anon_1234 → stable anon_<session> once.
      if(role!=='user' && /^Anon_\d+$/i.test(String(uid||'')) && anonId && anonId.length>=8){
        uid='anon_'+anonId;
        localStorage.setItem('rs_uid',uid);
      }
      currentUser={name:uid,role:role,email:email,account_type:(role==='user'&&!isAnonymousAccountName(uid))?'registered':'anonymous',anonymous_user_id:anonId||null};
      try{loadLocalAnonSubMap()}catch(e){}
      // Optimistic shell from localStorage — hide Login immediately if last session was registered.
      try{syncAuthShell()}catch(e){}
      refreshProfileUI();
      try{
        refreshAnonSubMap(false).then(function(){try{refreshProfileUI()}catch(e){}}).catch(function(){});
      }catch(e){}
      try{ensureAnonIdentity(false).then(function(){try{refreshProfileUI()}catch(e){}}).catch(function(){})}catch(e){}
      if(sb){
        // Never block first paint on a hung getSession (mobile / Telegram WebViews).
        sbAuthTimeout(sb.auth.getSession(), 9000).then(function(res){
          if(res&&res.error&&res.error.name==='AuthTimeout'){
            console.warn('getSession timed out — continuing with local identity');
            try{syncAuthShell()}catch(e){}
            refreshProfileUI();
            return;
          }
          var session=res&&res.data&&res.data.session;
          if(session&&session.user){
            // skipHeavy — never run profile/alias/wallet storm on the session
            // restore stack. Authenticated hydrate is scheduled after first paint.
            window.__rsAuthSessionOk=true;
            applyAuthFromSession(session,{quiet:true,skipHeavy:true});
            try{if(typeof scheduleAuthenticatedHydrate==='function') scheduleAuthenticatedHydrate({reason:'session'})}catch(eH){}
          } else if(role==='user' && uid && !isAnonymousAccountName(uid)){
            // Local said registered but Supabase has no session — show Login.
            window.__rsAuthSessionOk=false;
            applySignedOutLocal({quiet:true,force:true});
            try{if(typeof showAuth==='function') showAuth('login',{noScroll:true})}catch(eLogin){}
          } else {
            window.__rsAuthSessionOk=false;
            try{syncAuthShell()}catch(e){}
            refreshProfileUI();
          }
        }).catch(function(){try{syncAuthShell();refreshProfileUI()}catch(e){}});
      } else {
        try{syncAuthShell()}catch(e){}
      }
    }
    function isRegistered(){
      return !!(currentUser&&currentUser.role==='user'&&currentUser.name&&!isAnonymousAccountName(currentUser.name));
    }
    /**
     * Single source of truth for auth shell visibility.
     * Call immediately whenever currentUser / __rs_recovery changes — never wait
     * on profile fetches or XP loads (that left Login visible while "Registered").
     */
    function syncAuthShell(){
      try{
        var recovering=!!window.__rs_recovery;
        var logged=isRegistered();
        var showLogged=logged && !recovering;
        var authWrap=document.getElementById('auth-wrap');
        var loggedWrap=document.getElementById('logged-wrap');
        if(authWrap) authWrap.style.display=showLogged?'none':'block';
        if(loggedWrap) loggedWrap.style.display=showLogged?'block':'none';
        try{
          document.body.classList.toggle('rs-auth-logged', showLogged);
          document.body.classList.toggle('rs-auth-guest', !showLogged && !recovering);
          document.body.classList.toggle('rs-recovery-mode', recovering);
        }catch(eCls){}
        if(recovering){
          try{
            showAuth('newpass',{noScroll:true});
            var np=document.getElementById('auth-newpass');
            if(np) np.style.display='block';
            if(typeof ensureRecoveryFormInteractive==='function') ensureRecoveryFormInteractive();
          }catch(eRec){}
        } else if(showLogged){
          // Ghost-only here (syncAuthShell runs often). Auth paths force-clear separately.
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel){}
        }
        return showLogged;
      }catch(e){return false}
    }
    function applyAuthFromSession(session, opts){
      opts=opts||{};
      if(!session||!session.user) return false;
      if(window.__rs_recovery && !opts.allowDuringRecovery) return false;
      window.__rsAuthSessionOk=true;
      var meta=session.user.user_metadata||{};
      var email=session.user.email||(localStorage.getItem('rs_email')||'');
      var name=meta.username||localStorage.getItem('rs_uid')||(email||'').split('@')[0];
      name=String(name).replace(/[^a-zA-Z0-9_]/g,'').slice(0,20)||'user';
      try{name=resolveCurrentUsername(name)||name}catch(e){}
      if(session.user.id) rememberAuthUserId(session.user.id);
      currentUser={
        name:name,
        role:'user',
        email:email,
        auth_user_id:session.user.id||getAuthUserId()||null,
        account_type:'registered',
        anonymous_user_id:getStableAnonId()||null
      };
      try{enforceCurrentAccount()}catch(e){}
      try{
        localStorage.setItem('rs_uid',name);
        localStorage.setItem('rs_role','user');
        if(email) localStorage.setItem('rs_email',email);
      }catch(e){}
      syncAuthShell();
      try{refreshProfileUI()}catch(e){}
      if(!opts.skipHeavy){
        try{refreshUsernameAliasMap(!!opts.forceAlias)}catch(e){}
        try{updateProfilePanel()}catch(e){}
      }
      return true;
    }
    function applySignedOutLocal(opts){
      opts=opts||{};
      if(window.__rs_recovery && !opts.force) return;
      window.__rsAuthSessionOk=false;
      var aid='';
      try{aid=getAnonSessionId()}catch(e){aid=''}
      if(!aid){
        try{aid=String(localStorage.getItem('rs_anon_id')||'')}catch(e){}
      }
      if(!aid || aid.length<6){
        aid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);
        try{localStorage.setItem('rs_anon_id',aid);localStorage.setItem('rs_anon_session',aid)}catch(e){}
      }
      currentUser={name:'anon_'+aid,role:'guest',account_type:'anonymous',anonymous_user_id:aid};
      try{
        localStorage.setItem('rs_uid',currentUser.name);
        localStorage.setItem('rs_role','guest');
        localStorage.removeItem('rs_email');
      }catch(e){}
      try{clearAdminSession()}catch(e){}
      // Drop cached wallet identity so the next login re-reads DB truth.
      try{
        window.__fcLast=0;
        window.__fcBalOk=false;
        window.__fcBalAt=0;
        window.__fcWalletUser='';
        window.__fcSpendLocks={};
        localStorage.removeItem('rs_fc_wallet_user');
        if(typeof paintFcBalanceUi==='function') paintFcBalanceUi(0);
        else{
          var hn=document.getElementById('hdr-fc-n');
          if(hn) hn.textContent='0 Coins';
        }
      }catch(e){}
      syncAuthShell();
      try{refreshProfileUI()}catch(e){}
      try{updateProfilePanel()}catch(e){}
      if(!opts.quiet) toast('Logged out');
    }
    async function doLogout(){
      if(window.__rs_logout_busy) return;
      window.__rs_logout_busy=true;
      try{
        clearRecoveryModeFlags();
        applySignedOutLocal({quiet:true,force:true});
        if(sb&&sb.auth){
          try{await sbAuthTimeout(sb.auth.signOut(),8000)}catch(e){}
        }
        try{ensureAnonIdentity(false)}catch(e){}
        showAuth('login',{noScroll:true});
        syncAuthShell();
        toast('Logged out');
      }finally{
        window.__rs_logout_busy=false;
      }
    }
    window.syncAuthShell=syncAuthShell;
    window.applyAuthFromSession=applyAuthFromSession;
    window.applySignedOutLocal=applySignedOutLocal;
    window.doLogout=doLogout;

    /**
     * Authenticated-only hydrate — isolated from first paint / feed / nav.
     * Guest boot must stay light. Returning registered users previously stacked
     * list_aliases (~8s) + profile posts + gallery + wallet + XP on boot and froze.
     */
    var __rsAuthHydrateInflight=null;
    var __rsAuthHydrateAt=0;
    function scheduleAuthenticatedHydrate(opts){
      opts=opts||{};
      try{
        if(window.__rs_recovery) return __rsAuthHydrateInflight;
        if(!isRegistered()){
          // Guests: retention/XP/notifs are no-ops or early-return — skip the storm.
          return null;
        }
        // Require a confirmed Supabase session (not just optimistic rs_role=user).
        // force:true is reserved for fresh doLogin after password auth succeeds.
        if(!opts.force && !window.__rsAuthSessionOk){
          try{window.__rsTrace && window.__rsTrace('auth-hydrate-skip', 'no-session')}catch(eSkip){}
          return null;
        }
      }catch(e){ return null; }
      var now=Date.now();
      if(__rsAuthHydrateInflight) return __rsAuthHydrateInflight;
      // Coalesce rapid session+login triggers within 2.5s.
      if(!opts.force && __rsAuthHydrateAt && (now-__rsAuthHydrateAt)<2500) return null;
      __rsAuthHydrateAt=now;
      try{window.__rsTrace && window.__rsTrace('auth-hydrate-arm', opts.reason||'')}catch(eT){}
      __rsAuthHydrateInflight=Promise.resolve().then(function(){
        return new Promise(function(resolve){
          // Yield so Feed/nav/login paint before authenticated network work.
          setTimeout(resolve, opts.delay!=null?Number(opts.delay):120);
        });
      }).then(async function(){
        try{window.__rsTrace && window.__rsTrace('auth-hydrate-start', opts.reason||'')}catch(eT2){}
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel){}
        // Re-check — poison JWT recovery may have signed us out while we waited.
        try{
          if(!isRegistered() || (!opts.force && !window.__rsAuthSessionOk)){
            try{window.__rsTrace && window.__rsTrace('auth-hydrate-abort', 'signed-out')}catch(eA){}
            return;
          }
        }catch(eChk){}
        // Phase 1 — independent services in parallel (each timed / self-catching).
        await Promise.all([
          Promise.resolve().then(function(){ return typeof loadNotifs==='function'?loadNotifs():null; }).catch(function(){}),
          Promise.resolve().then(function(){ return typeof updateMsgBadge==='function'?updateMsgBadge():null; }).catch(function(){}),
          Promise.resolve().then(function(){ return typeof loadFagBalance==='function'?loadFagBalance():null; }).catch(function(){})
        ]);
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel2){}
        // Phase 2 — profile stats (alias map + posts). Never block nav if this fails.
        try{ if(typeof updateProfilePanel==='function') await updateProfilePanel(); }catch(eP){}
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel3){}
        // Phase 3 — XP/retention + gallery (isolated; failures must not freeze shell).
        try{ if(typeof loadXpFromProfile==='function') await loadXpFromProfile(); }catch(eX){}
        try{
          setTimeout(function(){
            try{if(typeof tickDailyRetention==='function') tickDailyRetention()}catch(e1){}
            try{if(typeof paintProfileRetention==='function') paintProfileRetention()}catch(e2){}
          }, 0);
        }catch(eR){}
        try{ if(typeof loadMyGallery==='function') Promise.resolve(loadMyGallery()).catch(function(){}); }catch(eG){}
        try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRel4){}
        try{window.__rsTrace && window.__rsTrace('auth-hydrate-done', opts.reason||'')}catch(eT3){}
      }).catch(function(e){
        try{console.warn('auth hydrate', e)}catch(e2){}
        try{window.__rsTrace && window.__rsTrace('auth-hydrate-err', String(e&&e.message||e))}catch(e3){}
      }).finally(function(){ __rsAuthHydrateInflight=null; });
      return __rsAuthHydrateInflight;
    }
    window.scheduleAuthenticatedHydrate=scheduleAuthenticatedHydrate;
    async function revalidateAuthSession(opts){
      opts=opts||{};
      if(!sb||!sb.auth) return;
      if(window.__rs_recovery) return;
      if(window.__rs_revalidate_busy) return;
      window.__rs_revalidate_busy=true;
      try{
        var res=await sbAuthTimeout(sb.auth.getSession(), opts.timeout||7000);
        if(res&&res.error&&res.error.name==='AuthTimeout'){
          // Keep optimistic local shell; do not force login on a hung mobile network.
          syncAuthShell();
          return;
        }
        var session=res&&res.data&&res.data.session;
        if(session&&session.user){
          applyAuthFromSession(session,{quiet:true,skipHeavy:!opts.heavy});
        } else if(isRegistered() && !opts.keepLocalWithoutSession){
          // Supabase has no session — clear optimistic registered state.
          applySignedOutLocal({quiet:true,force:true});
        } else {
          syncAuthShell();
        }
      }catch(e){
        try{syncAuthShell()}catch(e2){}
      }finally{
        window.__rs_revalidate_busy=false;
      }
    }
    window.revalidateAuthSession=revalidateAuthSession;

    /** Global scroll-gesture guard: a finger that moved cancels taps (iPhone scroll-clicks). */
    if(!window.__rsGestureBound){
      window.__rsGestureBound=true;
      window.__rsGesture={x:0,y:0,moved:false,id:null,t:0};
      var RS_TAP_MOVE_PX=12;
      function rsGestureMark(x,y,id){
        window.__rsGesture={x:x||0,y:y||0,moved:false,id:id==null?null:id,t:Date.now()};
      }
      function rsGestureMove(x,y){
        var g=window.__rsGesture; if(!g) return;
        if(Math.abs((x||0)-g.x)>RS_TAP_MOVE_PX || Math.abs((y||0)-g.y)>RS_TAP_MOVE_PX) g.moved=true;
      }
      function rsGestureClear(){
        try{ if(window.__rsGesture) window.__rsGesture.moved=false; }catch(e){}
      }
      window.rsTapWasScroll=function(){
        try{return !!(window.__rsGesture&&window.__rsGesture.moved)}catch(e){return false}
      };
      window.rsGestureClear=rsGestureClear;
      document.addEventListener('touchstart',function(e){
        var t=e.changedTouches&&e.changedTouches[0];
        if(!t)return;
        rsGestureMark(t.clientX,t.clientY,t.identifier);
      },{passive:true,capture:true});
      document.addEventListener('touchmove',function(e){
        var g=window.__rsGesture; if(!g||g.moved) return;
        var t=null;
        var touches=e.touches||[];
        for(var i=0;i<touches.length;i++){
          if(g.id==null || touches[i].identifier===g.id){ t=touches[i]; break; }
        }
        if(!t && e.changedTouches&&e.changedTouches[0]) t=e.changedTouches[0];
        if(t) rsGestureMove(t.clientX,t.clientY);
      },{passive:true,capture:true});
      document.addEventListener('pointerdown',function(e){
        if(e.pointerType==='mouse' && e.button!==0) return;
        rsGestureMark(e.clientX,e.clientY,e.pointerId);
      },{passive:true,capture:true});
      document.addEventListener('pointermove',function(e){
        var g=window.__rsGesture; if(!g||g.moved) return;
        if(g.id!=null && e.pointerId!==g.id) return;
        rsGestureMove(e.clientX,e.clientY);
      },{passive:true,capture:true});
      // Clear after the current event finishes so same-gesture handlers still see
      // moved=true, but the next tap cannot inherit a stuck latch (keyboard dismiss).
      function rsGestureClearSoon(){ setTimeout(rsGestureClear, 0); }
      document.addEventListener('pointerup', rsGestureClearSoon, {passive:true,capture:true});
      document.addEventListener('pointercancel', rsGestureClearSoon, {passive:true,capture:true});
      document.addEventListener('touchend', rsGestureClearSoon, {passive:true,capture:true});
      document.addEventListener('touchcancel', rsGestureClearSoon, {passive:true,capture:true});
    }
    
    async function loadFollowCounts(username, elId){
      var el=document.getElementById(elId);if(!el||!sb)return;
      try{
        var a=await sb.from('follows').select('*',{count:'exact',head:true}).eq('following',username);
        var b=await sb.from('follows').select('*',{count:'exact',head:true}).eq('follower',username);
        var followers=a.count||0, following=b.count||0;
        var isOwn=isRegistered()&&accountNamesMatch(username, currentUser&&currentUser.name);
        var c1=isOwn?'cursor:pointer':'';
        var c2=isOwn?'cursor:pointer':'';
        el.innerHTML='<div style="'+c1+'" '+(isOwn?'onclick="showFollowList(\'followers\')"':'')+'><strong>'+followers+'</strong>followers</div><div style="'+c2+'" '+(isOwn?'onclick="showFollowList(\'following\')"':'')+'><strong>'+following+'</strong>following</div>';
        el.style.display='flex';
        try{
          window.__profileFollowCache=window.__profileFollowCache||{};
          window.__profileFollowCache[normUserKey(username)]={followers:followers,following:following};
        }catch(e3){}
        try{
          var root=el.closest?el.closest('.x-prof'):null;
          var scope=root||document;
          var fs=scope.querySelector('[data-ps="followers"] strong');
          var gs=scope.querySelector('[data-ps="following"] strong');
          if(fs)fs.textContent=String(followers);
          if(gs)gs.textContent=String(following);
        }catch(e2){}
      }catch(e){el.innerHTML='';}
    }
    function showFollowList(kind){
      if(!isRegistered()){toast('Login required');return}
      var fl=document.getElementById('my-follow-lists');
      if(!fl)return;
      fl.style.display='block';
      var title=document.getElementById('follow-list-title');
      if(title)title.textContent=kind==='followers'?'Your followers':'People you follow';
      loadMyFollowList(kind);
    }
    async function loadMyFollowList(kind){
      var box=document.getElementById('follow-list-box');if(!box||!sb||!isRegistered())return;
      try{
        if(kind==='followers'){
          var r=await sb.from('follows').select('follower').eq('following',currentUser.name).limit(200);
          var rows=r.data||[];
          box.innerHTML=rows.length?rows.map(function(x){return '<div class="notif-item" style="cursor:pointer;padding:8px" onclick="openUser(\''+String(x.follower).replace(/'/g,'')+'\')">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(x.follower):x.follower)+'</div>'}).join(''):'<div class="empty" style="padding:16px">No followers yet</div>';
        }else{
          var r2=await sb.from('follows').select('following').eq('follower',currentUser.name).limit(200);
          var rows2=r2.data||[];
          box.innerHTML=rows2.length?rows2.map(function(x){return '<div class="notif-item" style="cursor:pointer;padding:8px" onclick="openUser(\''+String(x.following).replace(/'/g,'')+'\')">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(x.following):x.following)+'</div>'}).join(''):'<div class="empty" style="padding:16px">Not following anyone</div>';
        }
      }catch(e){box.innerHTML='<div class="empty">Error</div>'}
    }
    async function countCommentsForPosts(postIds){
      if(!sb||!postIds||!postIds.length)return 0;
      try{
        var res=await sb.from('comments').select('id',{count:'exact',head:true}).in('post_id',postIds);
        if(res.error)return 0;
        return res.count||0;
      }catch(e){return 0}
    }
    function countSavesForPosts(postIds){
      var s=getSaves().map(String);
      var n=0;
      (postIds||[]).forEach(function(id){if(s.indexOf(String(id))>=0)n++});
      return n;
    }
    var __updateProfileInflight=null;
    async function updateProfilePanel(){
      // Coalesce — login + SIGNED_IN + grantXp used to stack many parallel profile
      // refreshes (each fetching ≤120 posts) and stall the main thread after sign-in.
      if(__updateProfileInflight) return __updateProfileInflight;
      __updateProfileInflight=(async function(){
      var logged=isRegistered();
      var serverMine=[];
      // Sync shell FIRST — never wait on network before hiding Login/Register.
      try{syncAuthShell()}catch(eShell){}

      /* Profile statistics: Supabase by permanent account id / aliases first,
         then Cloudflare/D1. Username alone is not the ownership key. */
      if(logged && currentUser && currentUser.name){
        try{
          try{await refreshUsernameAliasMap(false)}catch(eA){}
          try{
            serverMine=await fetchSbPostsForAccount(currentUser.name,{limit:120});
          }catch(eSb){serverMine=[]}
          if(!(serverMine&&serverMine.length)){
            var cf=await fetchCfFeed();
            var me=normUserKey(currentUser.name);
            serverMine=(cf||[]).filter(function(r){
              return accountNamesMatch(r.username||r.user, currentUser.name) || normUserKey(r.username)===me;
            }).map(function(r){
              var tags=r.tags||[];
              if(typeof tags==='string'){
                try{tags=JSON.parse(tags)}catch(e){tags=[]}
              }
              if(!Array.isArray(tags))tags=[];
              return applyDisplayUsernameToPost({
                id:r.id,
                user:r.username||'anon',
                title:r.title||'',
                desc:r.description||'',
                tags:tags,
                created:r.created_at?new Date(r.created_at).getTime():Date.now(),
                expires:r.expires_at?new Date(r.expires_at).getTime():0,
                views:(typeof mergeViewsValue==='function'?mergeViewsValue(r.id,r.views):Number(r.views)||0),
                likes:Number(r.likes_count)||0,
                extensions:0,
                savesCount:0,
                downloadsCount:0,
                image:r.image_url||'',
                images:mergePostImages(r.image_url||r.media_url||'', tags, extractAlbumMarker(r.description||'')),
                featuredUntil:r.featured_until?new Date(r.featured_until).getTime():0
              });
            });
          }
          window.__profileStatsPosts=serverMine;

          /* Sync current local copies with the server counts — never lower live views. */
          serverMine.forEach(function(sp){
            var i=(posts||[]).findIndex(function(x){
              return String(x.id)===String(sp.id);
            });
            if(i>=0){
              posts[i].views=Math.max(Number(posts[i].views)||0, Number(sp.views)||0, typeof localViewsFloor==='function'?localViewsFloor(sp.id):0);
              posts[i].likes=Math.max(Number(posts[i].likes)||0, Number(sp.likes)||0, typeof localLikesFloor==='function'?localLikesFloor(posts[i].id):0);
              try{
                posts[i].user=displayAuthorName(sp)||posts[i].user;
                if(sp.user_id) posts[i].user_id=sp.user_id;
              }catch(e){}
            } else {
              posts.push(sp);
            }
          });
        }catch(e){
          console.warn('profile stats refresh',e);
          serverMine=[];
        }
      }

      // Gallery is heavy (alias map + 120 posts) — never await it inside the panel paint.
      if(logged){
        try{ Promise.resolve(loadMyGallery()).catch(function(){}); }catch(e){}
      }

      if(logged){
        try{
          // Stats XP refresh is owned by scheduleAuthenticatedHydrate; keep a light
          // local paint here so Profile is not blank while hydrate catches up.
          var sQuick=document.getElementById('my-stats');
          if(sQuick&&isRegistered()){
            var mineQuick=(window.__profileStatsPosts&&window.__profileStatsPosts.length)
              ?window.__profileStatsPosts
              :posts.filter(function(p){return sameAccountPost(p, currentUser.name)});
            sQuick.innerHTML=profileStatsHtml(mineQuick,{comments:0,saves:sumSavesOnPosts(mineQuick),username:currentUser.name,xp:getUserXp()})+savedPostsBtnHtml();
          }
        }catch(e){}
      }

      // Re-sync after awaits (recovery / logout may have changed mid-flight).
      try{syncAuthShell()}catch(eShell2){}
      logged=isRegistered();

      var stats=document.getElementById('my-stats');
      if(stats){
        var mine=(window.__profileStatsPosts&&window.__profileStatsPosts.length)
          ?window.__profileStatsPosts
          :posts.filter(function(p){return sameAccountPost(p, currentUser.name)});
        stats.style.display=logged?'block':'none';
        stats.innerHTML=profileStatsHtml(mine,{comments:0,saves:sumSavesOnPosts(mine),username:currentUser.name,xp:getUserXp()})+savedPostsBtnHtml();
        try{if(logged){evaluateProfileBadges(mine);paintProfileRetention()}}catch(e){}
        if(logged&&mine.length){
          countCommentsForPosts(mine.map(function(p){return p.id})).then(function(c){
            stats.innerHTML=profileStatsHtml(mine,{comments:c,saves:sumSavesOnPosts(mine),username:currentUser.name,xp:getUserXp()})+savedPostsBtnHtml();
            try{evaluateProfileBadges(mine);paintProfileRetention()}catch(e){}
          });
        }
      }

      var fs=document.getElementById('my-follow-stats');
      var fl=document.getElementById('my-follow-lists');
      if(fs){
        if(logged)loadFollowCounts(currentUser.name,'my-follow-stats');
        else{fs.style.display='none';fs.innerHTML='';}
      }
      if(fl)fl.style.display='none';

      var mp=document.getElementById('my-posts');
      if(mp){
        if(logged){
          // Complete own publication history from SB account rows + local posts (no record copies).
          var minePosts=[];
          try{
            minePosts=mergeProfilePublicationSources(
              window.__profileStatsPosts||[],
              (posts||[]).filter(function(p){return sameAccountPost(p, currentUser.name)})
            );
          }catch(e){
            minePosts=(posts||[]).filter(function(p){return sameAccountPost(p, currentUser.name)&&!isDeletedId(p.id)});
          }
          window.__profileGalleryItems=minePosts;
          mp.innerHTML=typeof profilePublicationsHtml==='function'
            ? profilePublicationsHtml(minePosts,{mine:true,empty:'No publications yet'})
            : (minePosts.length
              ? '<div class="user-posts-grid">'+minePosts.map(function(p){return postCardHtml(p,true)}).join('')+'</div>'
              : '<div class="gallery-empty">No publications yet</div>');
          try{setupProfileGallerySwipes()}catch(e){}
        }else mp.innerHTML='';
      }
      try{
        if(currentUser&&currentUser.name) paintProfileStoryRing('profile-av-wrap', currentUser.name, true);
        else{
          var paw=document.getElementById('profile-av-wrap');
          if(paw){paw.classList.remove('has-story','seen');paw.onclick=null;paw.title='';paw.removeAttribute('role')}
        }
      }catch(e){}
      })().finally(function(){ __updateProfileInflight=null; });
      return __updateProfileInflight;
    }
    var VERIFIED_USERS = ['mastersan','mastersan01','master_san','loserfagg'];
    // Featured badge only — do NOT auto-pin their posts (admin must pin explicitly).
    // Auto-pin previously made @LoserFagg posts reappear as Pinned after every UNPIN.
    var FEATURED_PROFILES = ['loserfagg'];
    var FEATURED_PROFILE_AUTO_PIN = false;
    var FEATURED_PROFILE_PIN_MS = 30 * 24 * 3600 * 1000;
    function displayViews(n){
      n = Number(n)||0;
      return n * 2; // same doubled number on the card and inside the post
    }
    function normProfileName(name){
      return String(name||'').replace(/^@/,'').toLowerCase().replace(/[^a-z0-9_]/g,'');
    }
    function loadXpVerifiedMap(){
      try{return JSON.parse(localStorage.getItem('rs_xp_verified')||'{}')||{}}catch(e){return{}}
    }
    function saveXpVerifiedMap(m){
      try{localStorage.setItem('rs_xp_verified',JSON.stringify(m||{}))}catch(e){}
    }
    function markXpVerified(name, on){
      name=normProfileName(name);
      if(!name) return;
      var m=loadXpVerifiedMap();
      if(on===false) delete m[name];
      else m[name]=Date.now();
      saveXpVerifiedMap(m);
    }
    function isXpVerifiedUser(name){
      name=normProfileName(name);
      if(!name) return false;
      try{var m=loadXpVerifiedMap(); if(m[name]) return true}catch(e){}
      return false;
    }
    function isVerifiedUser(name){
      if(!name) return false;
      var n=normProfileName(name);
      if(VERIFIED_USERS.indexOf(n) >= 0) return true;
      return isXpVerifiedUser(n);
    }
    window.markXpVerified=markXpVerified;
    window.isXpVerifiedUser=isXpVerifiedUser;
    function isFeaturedProfile(name){
      if(!name) return false;
      return FEATURED_PROFILES.indexOf(normProfileName(name)) >= 0;
    }
    function featuredProfileBadgeHtml(){
      return '<span class="featured-profile-badge" title="Featured profile" aria-label="Featured">Featured</span>';
    }
    window.isFeaturedProfile=isFeaturedProfile;
    function verifiedBadgeHtml(){
      return '<span class="verified-badge" title="Verified" aria-label="Verified"><svg viewBox="0 0 24 24" fill="none"><path d="M9.2 16.6 4.8 12.2l1.4-1.4 3 3 8-8 1.4 1.4-9.4 9.4z" fill="#fff"/></svg></span>';
    }
    /* Permanent SubN map for anonymous users (display-only; never rewrites stored usernames). */
    var __anonSubMap={}; // anonId -> sub_number
    var __anonSubLoadedAt=0;
    function rememberAnonSub(anonId, num){
      anonId=String(anonId||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
      num=Number(num)||0;
      if(!anonId || anonId.length<8 || num<1) return;
      var prev=__anonSubMap[anonId];
      if(!prev || num<prev) __anonSubMap[anonId]=num;
      try{
        var local=JSON.parse(localStorage.getItem('rs_anon_sub_map')||'{}')||{};
        if(!local[anonId] || num<Number(local[anonId])){
          local[anonId]=num;
          localStorage.setItem('rs_anon_sub_map', JSON.stringify(local));
        }
      }catch(e){}
    }
    function loadLocalAnonSubMap(){
      try{
        var local=JSON.parse(localStorage.getItem('rs_anon_sub_map')||'{}')||{};
        Object.keys(local).forEach(function(k){ rememberAnonSub(k, local[k]); });
      }catch(e){}
      return __anonSubMap;
    }
    async function refreshAnonSubMap(force){
      var now=Date.now();
      loadLocalAnonSubMap();
      if(!force && __anonSubLoadedAt && (now-__anonSubLoadedAt)<60000) return __anonSubMap;
      try{
        // Bare fetch hung ~9s on cold board reads and left pending forever on stall.
        var r=await fetchWithTimeout('/api/game-play?action=list_anon_subs',{cache:'no-store',credentials:'include'},3500);
        var j=await r.json().catch(function(){return null});
        var rows=(j&&j.subs)||[];
        rows.forEach(function(row){
          if(row) rememberAnonSub(row.anonymous_user_id||row.anon_id, row.sub_number||row.n);
        });
        __anonSubLoadedAt=now;
      }catch(e){}
      return __anonSubMap;
    }
    async function ensureAnonSubNumbers(ids){
      var list=(ids||[]).map(function(x){
        return String(x||'').toLowerCase().replace(/^anon[_:]/i,'').replace(/[^a-z0-9_-]/g,'').slice(0,48);
      }).filter(function(id){ return id && id.length>=8 && !__anonSubMap[id]; });
      if(!list.length) return __anonSubMap;
      try{
        var r=await fetchWithTimeout('/api/game-play',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          credentials:'include',
          cache:'no-store',
          body:JSON.stringify({action:'ensure_anon_subs',anon_ids:list.slice(0,80)})
        },3500);
        var j=await r.json().catch(function(){return null});
        var map=(j&&j.map)||{};
        Object.keys(map).forEach(function(k){ rememberAnonSub(k, map[k]); });
        ((j&&j.subs)||[]).forEach(function(row){
          if(row) rememberAnonSub(row.anonymous_user_id||row.anon_id, row.sub_number||row.n);
        });
      }catch(e){}
      return __anonSubMap;
    }
    window.refreshAnonSubMap=refreshAnonSubMap;
    window.ensureAnonSubNumbers=ensureAnonSubNumbers;
    /**
     * Public UI handle only — never rewrite stored usernames / ids.
     * Anonymous identities (anon_<session>, guest, legacy Anon_####) → SubN.
     * Prefers consecutive server-assigned Sub numbers; hash fallback until mapped.
     * Registered / normal usernames are returned unchanged.
     */
    function shortDisplayUser(name){
      var n=String(name||'').replace(/^@+/,'').trim();
      if(!n) return 'Sub0';
      if(/^Sub\d+$/i.test(n)) return 'Sub'+String(n).replace(/^Sub/i,'');
      // Legacy public Anon_#### labels keep the same digits under Sub.
      if(/^Anon_\d{1,6}$/i.test(n)) return 'Sub'+String(n).replace(/^Anon_/i,'');
      var isAnon=(typeof isAnonymousAccountName==='function')
        ? isAnonymousAccountName(n)
        : (n==='guest' || n==='anon' || /^anon[_:]/i.test(n) || /^anon\d*$/i.test(n));
      if(isAnon){
        var rest=n.replace(/^anon[_:]?/i,'');
        if(!rest || n==='guest' || n==='anon') return 'Sub0';
        if(/^\d{1,6}$/.test(rest)) return 'Sub'+rest;
        try{ if(!__anonSubMap[rest]) loadLocalAnonSubMap(); }catch(e){}
        if(__anonSubMap[rest]) return 'Sub'+__anonSubMap[rest];
        // Never invent a hash Sub — that created unstable public names.
        // Ask the server for a permanent SubN once; until then show Sub… (not anon_*).
        try{
          if(typeof ensureAnonSubNumbers==='function' && !window.__rsSubEnsureBusy){
            window.__rsSubEnsureBusy=1;
            ensureAnonSubNumbers([rest]).then(function(){
              window.__rsSubEnsureBusy=0;
              try{ if(typeof refreshProfileUI==='function') refreshProfileUI(); }catch(eR){}
            }).catch(function(){ window.__rsSubEnsureBusy=0; });
          }
        }catch(eE){}
        return 'Sub…';
      }
      if(n.length>16) return n.slice(0,14)+'…';
      return n;
    }
    window.shortDisplayUser=shortDisplayUser;

    /* ── Permanent account identity (username is display-only) ─────────────
       Posts/comments/saves should resolve via user_id / anon_id / aliases.
       Changing username must NOT orphan publications. */
    var __usernameAliasMap={}; // lower(alias) -> {current, user_id, aliases:[]}
    var __usernameAliasLoadedAt=0;
    function normUserKey(u){
      return String(u||'').replace(/^@+/,'').trim().toLowerCase().slice(0,64);
    }
    function getAuthUserId(){
      try{
        if(currentUser&&currentUser.auth_user_id) return String(currentUser.auth_user_id);
      }catch(e){}
      try{
        var s=localStorage.getItem('rs_auth_uid');
        if(s) return String(s);
      }catch(e){}
      return '';
    }
    function getStableAnonId(){
      try{
        var a=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'');
        a=a.toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
        if(a.length>=8) return a;
      }catch(e){}
      try{
        if(currentUser&&currentUser.anonymous_user_id){
          var b=String(currentUser.anonymous_user_id).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
          if(b.length>=8) return b;
        }
      }catch(e){}
      return '';
    }
    function getPermanentAccountId(){
      var auth=getAuthUserId();
      if(auth) return auth;
      var anon=getStableAnonId();
      if(anon) return 'anon_'+anon;
      try{
        if(currentUser&&currentUser.name&&!isAnonymousAccountName(currentUser.name)){
          return 'name:'+normUserKey(currentUser.name);
        }
      }catch(e){}
      return '';
    }
    function rememberAuthUserId(id){
      id=String(id||'').trim();
      if(!id) return;
      try{localStorage.setItem('rs_auth_uid',id)}catch(e){}
      try{if(currentUser) currentUser.auth_user_id=id}catch(e){}
    }
    function postTagsList(p){
      var tags=(p&&(p.tags||p.Tags))||[];
      if(typeof tags==='string'){
        try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s]+/)}
      }
      return Array.isArray(tags)?tags:[];
    }
    function postAccountIdFromTags(p){
      var tags=postTagsList(p);
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'');
        var m=t.match(/^uid:(.+)$/i);
        if(m&&m[1]) return String(m[1]).trim().slice(0,64);
        var a=t.match(/^anon_id:(.+)$/i);
        if(a&&a[1]){
          var id=String(a[1]).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
          if(id) return 'anon_'+id;
        }
      }
      return '';
    }
    function postAccountId(p){
      if(!p) return '';
      if(p.user_id) return String(p.user_id);
      if(p.account_id) return String(p.account_id);
      var fromTags=postAccountIdFromTags(p);
      if(fromTags) return fromTags;
      return '';
    }
    function loadLocalUsernameAliases(){
      try{return JSON.parse(localStorage.getItem('rs_username_aliases')||'{}')||{}}catch(e){return {}}
    }
    function saveLocalUsernameAlias(oldName, newName, userId){
      oldName=String(oldName||'').replace(/^@/,'').trim();
      newName=String(newName||'').replace(/^@/,'').trim();
      if(!oldName||!newName) return;
      var map=loadLocalUsernameAliases();
      var entry={current:newName,user_id:userId||null,at:Date.now()};
      map[normUserKey(oldName)]=entry;
      map[normUserKey(newName)]=entry;
      try{localStorage.setItem('rs_username_aliases',JSON.stringify(map))}catch(e){}
      __usernameAliasMap[normUserKey(oldName)]=entry;
      __usernameAliasMap[normUserKey(newName)]=entry;
    }
    // Permanent admin purge (2026-11-24): do not re-seed UkPaki29 → UkPakiUmayr29 aliases.
    var KNOWN_USERNAME_REPAIRS={};
    var KNOWN_USERNAME_ACCOUNT_IDS={};
    var __rsAliasSeedBusy=false;
    function seedKnownUsernameAliases(){
      // Re-entrancy guard: resolveCurrentUsername → seed → isPermanentlyDeleted*
      // used to recurse infinitely once aliases existed in localStorage.
      if(__rsAliasSeedBusy) return;
      __rsAliasSeedBusy=true;
      try{
        Object.keys(KNOWN_USERNAME_REPAIRS).forEach(function(k){
          saveLocalUsernameAlias(k, KNOWN_USERNAME_REPAIRS[k], KNOWN_USERNAME_ACCOUNT_IDS[k]||null);
        });
        // Drop stale local alias entries for permanently deleted accounts.
        // Use RAW checks only — never resolveCurrentUsername from here.
        try{
          var map=loadLocalUsernameAliases();
          var changed=false;
          Object.keys(map).forEach(function(k){
            var row=map[k]||{};
            var cur=String(row.current||k||'');
            if(
              isPermanentlyDeletedUsernameRaw(k) ||
              isPermanentlyDeletedUsernameRaw(cur) ||
              (row.user_id && isPermanentlyDeletedAuthIdRaw(row.user_id))
            ){
              delete map[k];
              changed=true;
            }
          });
          if(changed) localStorage.setItem('rs_username_aliases', JSON.stringify(map));
          __usernameAliasMap=map;
        }catch(e){}
      }finally{
        __rsAliasSeedBusy=false;
      }
    }
    function aliasesForUsername(name){
      var key=normUserKey(name);
      var out=[];
      function push(n){
        n=String(n||'').replace(/^@/,'').trim();
        if(!n) return;
        if(out.every(function(x){return normUserKey(x)!==normUserKey(n)})) out.push(n);
      }
      push(name);
      var local=loadLocalUsernameAliases();
      Object.keys(local).forEach(function(k){
        var row=local[k];
        if(!row) return;
        if(normUserKey(k)===key || normUserKey(row.current)===key){
          push(k); push(row.current);
        }
      });
      Object.keys(__usernameAliasMap||{}).forEach(function(k){
        var row=__usernameAliasMap[k];
        if(!row) return;
        if(normUserKey(k)===key || normUserKey(row.current)===key || (row.user_id && key && false)){
          push(k); push(row.current);
        }
        if(row.user_id){
          var want=null;
          try{
            var hit=local[key];
            if(hit&&hit.user_id&&hit.user_id===row.user_id) want=true;
          }catch(e){}
          if(want){ push(k); push(row.current); }
        }
      });
      // Same account via shared user_id in alias map
      var uid=null;
      try{uid=(local[key]&&local[key].user_id)||(__usernameAliasMap[key]&&__usernameAliasMap[key].user_id)||null}catch(e){}
      if(uid){
        Object.keys(local).forEach(function(k){
          if(local[k]&&local[k].user_id===uid){ push(k); push(local[k].current); }
        });
        Object.keys(__usernameAliasMap||{}).forEach(function(k){
          if(__usernameAliasMap[k]&&__usernameAliasMap[k].user_id===uid){
            push(k); push(__usernameAliasMap[k].current);
          }
        });
      }
      return out;
    }
    var __rsAliasSeedOnce=false;
    function resolveCurrentUsername(name){
      var key=normUserKey(name);
      if(!key) return String(name||'');
      // Seed at most once per page — every resolve used to re-enter seed cleanup.
      if(!__rsAliasSeedOnce){
        __rsAliasSeedOnce=true;
        try{seedKnownUsernameAliases()}catch(e){}
      }
      try{
        var local=loadLocalUsernameAliases();
        if(local[key]&&local[key].current) return local[key].current;
      }catch(e){}
      try{
        if(__usernameAliasMap[key]&&__usernameAliasMap[key].current) return __usernameAliasMap[key].current;
      }catch(e){}
      try{
        if(KNOWN_USERNAME_REPAIRS[key]) return KNOWN_USERNAME_REPAIRS[key];
      }catch(e){}
      return String(name||'').replace(/^@/,'');
    }
    function displayAuthorName(postOrName){
      if(postOrName && typeof postOrName==='object'){
        var cur=resolveCurrentUsername(postOrName.user||postOrName.username||'');
        // If alias map knows this account id, prefer its current username.
        try{
          var aid=postAccountId(postOrName);
          if(aid){
            var local=loadLocalUsernameAliases();
            var hit=Object.keys(local).map(function(k){return local[k]}).find(function(r){return r&&r.user_id===aid&&r.current});
            if(hit&&hit.current) return hit.current;
            var hit2=Object.keys(__usernameAliasMap||{}).map(function(k){return __usernameAliasMap[k]}).find(function(r){return r&&r.user_id===aid&&r.current});
            if(hit2&&hit2.current) return hit2.current;
          }
        }catch(e){}
        return cur||String(postOrName.user||postOrName.username||'anon');
      }
      return resolveCurrentUsername(postOrName);
    }
    function accountNamesMatch(a,b){
      if(!a||!b) return false;
      if(normUserKey(a)===normUserKey(b)) return true;
      var aa=aliasesForUsername(a).map(normUserKey);
      var bb=aliasesForUsername(b).map(normUserKey);
      for(var i=0;i<aa.length;i++){
        if(bb.indexOf(aa[i])>=0) return true;
      }
      return false;
    }
