/* Ruinexpose app chunk 4/7 build 202611292015 */
    function isNormalFeedPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('generated_id')>=0 || tg.indexOf('generated_pea')>=0 || tg.indexOf('idcard')>=0 || tg.indexOf('pea')>=0)return true;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p))return true;
      if(isRouletteWallPost(p))return true;
      // Videos stay on The Wall as normal publications
      if(tg.indexOf('video')>=0)return true;
      if(typeof isVideoPost==='function' && isVideoPost(p))return true;
      if(tg.indexOf('normal_feed')>=0 || tg.indexOf('profile_gallery')>=0 || tg.indexOf('profile_only')>=0)return true;
      if(typeof isIdCardPost==='function' && isIdCardPost(p))return true;
      var title=String(p.title||'').toLowerCase();
      var desc=String(p.desc||'').toLowerCase();
      if(title.indexOf('pea')>=0||title==='published id'||title==='photo'||title==='status'||title==='wall post')return true;
      if(desc.indexOf('pea')>=0)return true;
      if(tg.indexOf('profile_only')>=0)return true;
      var exp=p.expires||0;
      if(!exp || !isFinite(exp) || exp>Date.now()+60*24*3600*1000){
        return true;
      }
      return false;
    }

    function isTimelessWallPost(p){
      if(!p)return false;
      var exp=Number(p.expires||0);
      if(!exp||!isFinite(exp))return true;
      // Far-future / permanent expiry = timeless (eligible for Hot)
      return exp>Date.now()+60*24*3600*1000;
    }
    // Active countdown timer → Extend. No live timer (incl. pinned without expiry) → Hot.
    // Timed videos may show BOTH Extend and Hot. Pinning alone does NOT remove Extend.
    // Far-future / permanent expiry is Wall territory (Hot), not Extend.
    function postHasActiveTimer(p){
      if(!p)return false;
      // GoonTok / catalog videos are permanent — never treat as timed exposures.
      try{
        if(p._kind==='video' || p.media_type==='video') return false;
        if(typeof isVideoPost==='function' && isVideoPost(p)) return false;
        var tg=p.tags||[];
        if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
        if(Array.isArray(tg)){
          tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
          if(tg.indexOf('video')>=0||tg.indexOf('goontok')>=0) return false;
        }
      }catch(e){}
      var exp=Number(p.expires||0);
      if(!exp||!isFinite(exp))return false;
      var now=Date.now();
      if(exp<=now)return false;
      if(exp>now+60*24*3600*1000)return false;
      return true;
    }
    window.postHasActiveTimer=postHasActiveTimer;
    function loadWallHotMap(){
      try{return JSON.parse(localStorage.getItem('rs_wall_hots')||'{}')||{}}catch(e){return{}}
    }
    function saveWallHotMap(map){
      try{
        var keys=Object.keys(map||{});
        if(keys.length>400){
          keys.sort(function(a,b){return Number((map[a]&&map[a].at)||0)-Number((map[b]&&map[b].at)||0)});
          keys.slice(0,keys.length-320).forEach(function(k){delete map[k]});
        }
        localStorage.setItem('rs_wall_hots',JSON.stringify(map||{}));
      }catch(e){}
    }
    function parseHotTag(tags){
      tags=tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))return 0;
      for(var i=0;i<tags.length;i++){
        var m=String(tags[i]||'').match(/^hot:(\d+)$/i);
        if(m) return Number(m[1])||0;
      }
      return 0;
    }
    function withHotTag(tags, n){
      tags=Array.isArray(tags)?tags.slice():[];
      tags=tags.filter(function(t){return !/^hot:\d+$/i.test(String(t||''))});
      n=Math.max(0, Number(n)||0);
      if(n>0) tags.push('hot:'+n);
      return tags;
    }
    function postHotCount(p){
      if(!p)return 0;
      var fromTag=parseHotTag(p.tags);
      var loc=0;
      try{loc=Number((loadWallHotMap()[String(p.id)]||{}).n)||0}catch(e){}
      return Math.max(Number(p.hotCount)||0, fromTag, loc);
    }
    var BRAND_NEW_MS=2*60*60*1000; // 2h — brand-new publishes stay first for everyone
    function isBrandNewPost(p, graceMs){
      graceMs=graceMs!=null?Number(graceMs):BRAND_NEW_MS;
      var c=Number(p&&p.created||0)||0;
      if(!c) return false;
      var age=Date.now()-c;
      return age>=-60000 && age<graceMs;
    }
    function pinBrandNewFirst(list, graceMs){
      // Universal: any client pins posts by created time (not localStorage).
      list=(list||[]).slice();
      var fresh=[], rest=[];
      list.forEach(function(p){
        if(isBrandNewPost(p, graceMs)) fresh.push(p);
        else rest.push(p);
      });
      fresh.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
      return fresh.concat(rest);
    }
    window.isBrandNewPost=isBrandNewPost;
    window.pinBrandNewFirst=pinBrandNewFirst;
    function wallRankScore(p){
      // Balance: fresh posts stay near the top, Hot lifts without burying newcomers,
      // and older engaged posts don't die in oblivion.
      var now=Date.now();
      var created=Number(p&&p.created||0)||now;
      var ageH=Math.max(0,(now-created)/3600000);
      var hot=postHotCount(p);
      // Diminishing Hot lift (cap ~2.5 days) so mega-Hot can't own the wall forever
      var hotBoost=Math.min(60, hot*7 + Math.log10(1+hot)*10) * 3600 * 1000;
      // New-post grace: first ~36h get an extra push so they aren't buried
      var freshBoost=Math.max(0, 36-ageH) * 0.55 * 3600 * 1000;
      // Brand-new window (~2h): huge lift so every user sees fresh publishes first
      if(ageH<2) freshBoost += (2-ageH) * 8 * 3600 * 1000;
      // Soft longevity from likes/views/Hot so older posts still surface
      var eng=(Number(p.likes||0)||0) + (Number(p.views||0)||0)/25 + hot*2 + (Number(p.commentCount||p.comments||0)||0)*2;
      var engBoost=Math.min(30, Math.log10(1+eng)*12) * 3600 * 1000;
      // Mild age decay after 10 days so truly abandoned posts drift down
      var agePenalty=ageH>240 ? Math.min(48,(ageH-240)*0.08)*3600*1000 : 0;
      return created + hotBoost + freshBoost + engBoost - agePenalty;
    }
    function iAlreadyHotted(id){
      try{
        var u=(currentUser&&currentUser.name)||'guest';
        var m=JSON.parse(localStorage.getItem('rs_hot_votes')||'{}')||{};
        var at=Number(m[u+'|'+String(id)]||0)||0;
        return at && (Date.now()-at)<12*3600*1000;
      }catch(e){return false}
    }
    function markIHotted(id){
      try{
        var u=(currentUser&&currentUser.name)||'guest';
        var m=JSON.parse(localStorage.getItem('rs_hot_votes')||'{}')||{};
        m[u+'|'+String(id)]=Date.now();
        var keys=Object.keys(m);
        if(keys.length>250){
          keys.sort(function(a,b){return Number(m[a])-Number(m[b])});
          keys.slice(0,keys.length-200).forEach(function(k){delete m[k]});
        }
        localStorage.setItem('rs_hot_votes',JSON.stringify(m));
      }catch(e){}
    }
    async function hotBumpWall(id, opts){
      opts=opts||{};
      id=String(id||'');
      if(!id)return;
      // Guests and logged-in users can Hot — device key limits one tap / 12h.
      if(iAlreadyHotted(id)){toast('Already marked Hot');return}
      var p=null;
      try{p=(normalFeedPosts||[]).find(function(x){return String(x.id)===id})}catch(e){}
      if(!p) try{p=(posts||[]).find(function(x){return String(x.id)===id})}catch(e){}
      if(!p) try{p=(window.__videoCache||[]).find(function(x){return String(x.id)===id})}catch(e){}
      if(!p){
        try{
          var rv=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
          p=rv.find(function(x){return String(x.id)===id})||null;
        }catch(e){}
      }
      if(!p) try{p=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!p){toast('Post not found');return}
      var isVideo=false;
      try{isVideo=!!(opts.fromGoonTok || opts.skipTimer || p._kind==='video' || (typeof isVideoPost==='function' && isVideoPost(p)))}catch(e){isVideo=!!opts.fromGoonTok}
      // Wall timeless / GoonTok videos → Hot. Active Extend timers (photos) stay Extend-only.
      var allowHot=true;
      try{
        if(opts.fromGoonTok || opts.skipTimer || isVideo){
          allowHot=true;
        }else if(typeof postHasActiveTimer==='function'){
          allowHot=!postHasActiveTimer(p);
        }else{
          allowHot=!(Number(p.expires||0)>Date.now());
        }
      }catch(e){allowHot=true}
      if(!allowHot){toast('Hot is for posts without a timer');return}
      var next=postHotCount(p)+1;
      p.hotCount=next;
      p.tags=withHotTag(p.tags||[], next);
      var map=loadWallHotMap();
      map[id]={n:next,at:Date.now()};
      saveWallHotMap(map);
      markIHotted(id);
      try{
        (normalFeedPosts||[]).forEach(function(x){if(String(x.id)===id){x.hotCount=next;x.tags=withHotTag(x.tags||[],next)}});
        (posts||[]).forEach(function(x){if(String(x.id)===id){x.hotCount=next;x.tags=withHotTag(x.tags||[],next)}});
        (window.__videoCache||[]).forEach(function(x){if(String(x.id)===id){x.hotCount=next;x.tags=withHotTag(x.tags||[],next)}});
        try{
          var rv2=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
          var changed=false;
          rv2.forEach(function(x){if(String(x.id)===id){x.hotCount=next;x.tags=withHotTag(x.tags||[],next);changed=true}});
          if(changed) localStorage.setItem('rs_videos',JSON.stringify(rv2));
        }catch(e){}
      }catch(e){}
      try{writePostCache('rs_wall_cache',normalFeedPosts)}catch(e){}
      try{
        var escId=id.replace(/"/g,'');
        document.querySelectorAll('.btn-hot[data-nf-id="'+escId+'"],[data-pid="'+escId+'"] .btn-hot,[data-normal-post-id="'+escId+'"] .btn-hot,.id-archive-card[data-pid="'+escId+'"] .btn-hot').forEach(function(b){
          b.classList.add('on'); b.disabled=true;
          b.innerHTML='🔥 HOT · '+next;
        });
        document.querySelectorAll('.gt-slide[data-gid="'+escId+'"] .gt-hot').forEach(function(gt){
          gt.innerHTML='<span class="ico">🔥</span><span class="lab">HOT</span><span class="gt-hot-n">'+next+'</span>';
          gt.setAttribute('aria-label','Hot '+next);
        });
      }catch(e){}
      try{if(!opts.fromGoonTok) renderNormalFeed()}catch(e){}
      try{if(!opts.fromGoonTok && typeof renderPosts==='function')renderPosts()}catch(e){}
      // Keep open detail HOT button in sync immediately.
      try{
        var dxHot=document.querySelector('#detail-content .btn-hot[data-pid="'+id.replace(/"/g,'')+'"],#panel-detail .btn-hot');
        if(dxHot && String(currentDetailId)===id){
          dxHot.classList.add('on'); dxHot.disabled=true;
          dxHot.innerHTML='🔥 HOT · '+next+'<i>boost wall interaction</i>';
        }
      }catch(e){}
      toast('Hot🔥 · boosted');
      // Persist hot:N on Supabase (public) — CF PATCH requires admin token and often fails for guests.
      try{
        if(typeof sb!=='undefined' && sb){
          await sb.from('posts').update({tags:p.tags}).eq('id', isFinite(Number(id))?Number(id):id);
        }
      }catch(e){}
      try{await patchCfPost(id,{tags:p.tags})}catch(e){}
    }
    function hotBumpGoonTok(id){
      // GoonTok videos always allow Hot (guests + logged-in), even if a catalog timer exists.
      return hotBumpWall(id,{allowAnon:true,fromGoonTok:true,skipTimer:true});
    }
    window.hotBumpWall=hotBumpWall;
    window.hotBumpGoonTok=hotBumpGoonTok;
    function normalFeedPostHtml(p){
      var imgs=p.images&&p.images.length?p.images:parseImages(p.image);
      var media='';
      var viewSrc=p;
      try{var hit=(posts||[]).find(function(x){return String(x.id)===String(p.id)});if(hit)viewSrc=hit}catch(e){}
      var viewLabel=displayViews((viewSrc&&viewSrc.views)||p.views||0);
      var vsrc='';
      if(imgs&&imgs.length){
        // Never promote a JPEG/photo into <video> via media_url fallback.
        var treatAsVideo=typeof isVideoPost==='function'&&isVideoPost(p);
        if(treatAsVideo){
          try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(p)}catch(e){}
          vsrc=(imgs||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||'';
          if(!vsrc){
            var cand=p.media_url||p.video||'';
            if(cand && typeof isVideoUrl==='function' && isVideoUrl(cand)) vsrc=cand;
          }
          vsrc=typeof publicMediaUrl==='function'?publicMediaUrl(vsrc):vsrc;
          if(vsrc && typeof isVideoUrl==='function' && !isVideoUrl(vsrc)) vsrc='';
        }
        if(treatAsVideo && vsrc){
          var poster=typeof videoPosterOf==='function'?videoPosterOf(p,vsrc):(p.poster||p.thumb_url||'');
          media='<div class="normal-feed-post-media" style="position:relative">'
            +'<div class="normal-feed-view-badge"><span class="eye">👁</span><span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+esc(String(viewLabel))+'</span> VIEWS</div>'
            +lazyVideoHtml(vsrc,poster,0,p.id)
            +'</div>';
        }else{
          var imgSrc=typeof publicMediaUrl==='function'?publicMediaUrl(imgs[0]):feedThumb(imgs[0],380);
          var imgHtml=typeof wallImageHtml==='function'
            ? wallImageHtml(imgSrc,{orig:imgs[0],alt:p.title||('Post '+p.id),lazy:true})
            : '<img src="'+esc(imgSrc)+'" data-orig="'+esc(imgs[0]||imgSrc)+'" loading="lazy" decoding="async" alt="" onerror="window.__nfImgRetry&&window.__nfImgRetry(this)"/>';
          media='<div class="normal-feed-post-media" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'
            +'<div class="normal-feed-view-badge"><span class="eye">👁</span><span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+esc(String(viewLabel))+'</span> VIEWS</div>'
            +imgHtml
            +'</div>';
        }
      }
      var isRouletteCard=false;
      try{isRouletteCard=typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)}catch(e){}
      var challengeLine='';
      if(isRouletteCard && p.title){
        challengeLine='<div class="normal-feed-post-title" style="font-weight:800;color:#ffb35c;cursor:pointer;margin-bottom:4px" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(p.title)+'</div>';
      }
      var titleLine='';
      if(!isRouletteCard && p.title){
        titleLine='<div class="normal-feed-post-title" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(p.title)+'</div>';
      }
      var body=p.desc?'<div class="normal-feed-post-text" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(p.desc)+'</div>':'';
      if(!body && !media && !challengeLine && !titleLine){
        body='<div class="normal-feed-post-text" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(p.title||'Post')+'</div>';
      }
      if(challengeLine) body=challengeLine+(body||'');
      else if(titleLine) body=titleLine+(body||'');
      var clickable=userClickable(p.user);
      var userShown=typeof shortDisplayUser==='function'?shortDisplayUser(p.user):String(p.user||'');
      var userName=clickable
        ? '<span class="normal-feed-post-user" style="cursor:pointer" onclick="openUser(\''+String(p.user).replace(/'/g,'')+'\')">@'+esc(userShown)+'</span>'
        : '<span class="normal-feed-post-user">@'+esc(userShown)+'</span>';
      var mine=getMyReaction(p);
      var saved=isSaved(p.id);
      var summary=reactionSummary(p)||{};
      var reactionLabels={'❤️':'LOVE','😍':'WOW','😂':'LOL','🤏':'WTF','👏':'CLAP'};
      var pid=esc(String(p.id));
      var kindBadge='';
      try{
        if(typeof wallCategoryBadgeHtml==='function'){
          kindBadge=wallCategoryBadgeHtml(p)||'';
        }
        if(!kindBadge){
          if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
            kindBadge=String(p.title||'').toLowerCase().indexOf('pea')>=0||(p.tags||[]).indexOf('generated_pea')>=0||(p.tags||[]).indexOf('pea')>=0
              ?'<span style="font-size:10px;font-weight:900;letter-spacing:.6px;color:#111;background:#34d399;border-radius:999px;padding:2px 7px;margin-left:6px">PEA</span>'
              :'<span style="font-size:10px;font-weight:900;letter-spacing:.6px;color:#111;background:#60a5fa;border-radius:999px;padding:2px 7px;margin-left:6px">ID</span>';
          }else if(typeof gameOriginBadgeHtml==='function'&&gameOriginBadgeHtml(p)){
            kindBadge=gameOriginBadgeHtml(p);
          }else if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)){
            kindBadge='<button type="button" class="game-origin-badge" data-open-game-badge="roulette" style="margin-left:6px">🏆 RUIN ROULETTE</button>';
          }else if(vsrc||(typeof isVideoPost==='function'&&isVideoPost(p))){
            kindBadge='<span class="nf-cat-badge cat-video">VIDEO</span>';
          }
        }
      }catch(e){}
      var timeless=isTimelessWallPost(p);
      var hotN=postHotCount(p);
      var timerChip='';
      if(!timeless){
        var rem=Number(p.expires||0)-Date.now();
        if(rem>0 && typeof fmt==='function'){
          timerChip='<span class="nf-timer-chip">⏱ '+esc(fmt(rem))+'</span>';
        }
      }else if(hotN>0){
        timerChip='<span class="nf-hot-chip">🔥 '+hotN+'</span>';
      }
      var tierBadge=typeof deletionTierBadgeHtml==='function'?deletionTierBadgeHtml(p):'';
      var reactRow='<div class="normal-feed-reacts">'+['❤️','😍','😂','🤏','👏'].map(function(e){
        var n=summary[e]||0;
        return '<button type="button" class="'+(mine===e?'on':'')+'" data-nf-act="react" data-nf-id="'+pid+'" data-nf-emoji="'+e+'" aria-label="'+reactionLabels[e]+'">'
          +e
          +'<span class="reaction-name">'+reactionLabels[e]+'</span>'
          +(n?'<span class="n">'+n+'</span>':'')
          +'</button>';
      }).join('')+'</div>';
      var alreadyHot=iAlreadyHotted(p.id);
      var hasTimer=(typeof postHasActiveTimer==='function')?postHasActiveTimer(p):(!timeless && Number(p.expires||0)>Date.now());
      var isVid=!!vsrc || (typeof isVideoPost==='function' && isVideoPost(p)) || p._kind==='video';
      // Permanent → Hot only. Timed → Extend. Timed videos → Extend + Hot (Hot never blocked by timer).
      var actionBtns='';
      if(hasTimer){
        actionBtns+='<button class="btn btn-extend" type="button" data-nf-act="extend" data-nf-id="'+pid+'" data-pid="'+pid+'" onclick="event.preventDefault();event.stopPropagation();if(event.stopImmediatePropagation)event.stopImmediatePropagation();window.__blockFeedTap=Date.now()+800;window.__suppressDetailOpen=Date.now()+800;window.__suppressModalClose=Date.now()+900;openExtend('+jsId(p.id)+')"><span class="nf-action-icon">⏱</span> Extend +'+fmtMin(typeof postExtendMinutes==='function'?postExtendMinutes(p):(Number(p.extendAmount)||360))+'</button>';
        if(isVid){
          actionBtns+='<button class="btn btn-hot'+(alreadyHot?' on':'')+'" type="button" '+(alreadyHot?'disabled':'')+' data-nf-act="hot" data-nf-id="'+pid+'"><span class="nf-action-icon">🔥</span> Hot'+(hotN?' · '+hotN:'')+'</button>';
        }
      }else{
        actionBtns+='<button class="btn btn-hot'+(alreadyHot?' on':'')+'" type="button" '+(alreadyHot?'disabled':'')+' data-nf-act="hot" data-nf-id="'+pid+'"><span class="nf-action-icon">🔥</span> Hot'+(hotN?' · '+hotN:'')+'</button>';
      }
      // Delete lives only inside the post detail — never on Wall/feed cards.
      var likesN=Number(p.likes||0)||0;
      var statsRow='<div class="normal-feed-post-stats" aria-label="Post stats">'
        +'<span class="nf-stat-views">👁 '+esc(String(viewLabel))+'</span>'
        +'<span class="nf-stat-likes">❤ <span data-likes-id="'+pid+'">'+likesN+'</span></span>'
        +'</div>';
      var idPeaClass='';
      try{
        if(typeof isPeaPost==='function'&&isPeaPost(p)) idPeaClass=' nf-pea-card';
        else if(typeof isIdPost==='function'&&isIdPost(p)) idPeaClass=' nf-id-card';
        else if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
          idPeaClass=(String(p.title||'').toLowerCase().indexOf('pea')>=0)?' nf-pea-card':' nf-id-card';
        }
      }catch(e){}
      return '<article class="normal-feed-post'+idPeaClass+'" data-pid="'+pid+'" data-normal-post-id="'+pid+'">'
        +'<div class="normal-feed-post-head"><div class="av" style="cursor:pointer" '+(clickable?'onclick="openUser(\''+String(p.user).replace(/'/g,'')+'\')"':'')+'>'+avatarHtml(p.user)+'</div>'
        +'<div class="normal-feed-post-meta" style="flex:1">'+userName+kindBadge+tierBadge+timerChip+'<div class="normal-feed-post-time">'+ago(p.created)+'</div></div></div>'
        +media
        +'<div class="normal-feed-post-body">'+body+'</div>'
        +statsRow
        +'<span class="nf-action-hint">Tap a reaction to leave your mark</span>'
        +reactRow
        +'<div class="normal-feed-post-actions">'
        +actionBtns
        +'<button class="btn btn-like'+(mine?' liked':'')+'" type="button" data-nf-act="picker" data-nf-id="'+pid+'" aria-label="'+(mine?'Reacted':'React')+'">'
          +'<span class="nf-action-icon">'+(mine||'❤️')+'</span>'
          +'<span class="nf-action-lab">'+(mine?' Reacted':' React')+' · </span>'
          +'<span data-likes-id="'+pid+'">'+likesN+'</span>'
        +'</button>'
        +'<button class="btn btn-secondary nf-feed-comment" type="button" data-nf-act="comment" data-nf-id="'+pid+'" aria-label="Comment">'
          +'<span class="nf-action-icon">💬</span><span class="nf-action-lab"> Comment</span>'
        +'</button>'
        +'<button class="btn btn-secondary" type="button" data-nf-act="save" data-nf-id="'+pid+'" aria-label="'+(saved?'Saved':'Save')+'">'
          +'<span class="nf-action-icon">'+(saved?'🔖':'📌')+'</span><span class="nf-action-lab"> '+(saved?'Saved':'Save')+'</span>'
        +'</button>'
        +(vsrc?'<button class="btn btn-secondary" type="button" data-nf-act="dl" data-nf-id="'+pid+'" aria-label="Download"><span class="nf-action-icon">⬇️</span><span class="nf-action-lab"> Download</span></button>':'')
        +'</div>'
        +'</article>';
    }

    function interactionScore(p){
      return (Number(p.likes||0)||0) + (Number(p.views||0)||0) + (Number(p.commentCount||p.comments||0)||0) + (Number(p.extensions||0)||0)*2;
    }
    function isPeaOrIdPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      // Bare tag "id" matches older Publish ID rows (same as loadIdArchive).
      if(tg.indexOf('generated_pea')>=0||tg.indexOf('pea')>=0||tg.indexOf('generated_id')>=0||tg.indexOf('idcard')>=0||tg.indexOf('id')>=0)return true;
      var title=String(p.title||'').toLowerCase();
      return title.indexOf('published pea')>=0||title.indexOf('published id')>=0||title==='pea'||title.indexOf('pea ')===0||title==='id'||title.indexOf('id card')>=0;
    }
    function isPeaPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('generated_pea')>=0||tg.indexOf('pea')>=0) return true;
      var title=String(p.title||'').toLowerCase();
      return title.indexOf('published pea')>=0||title==='pea'||title.indexOf('pea ')===0;
    }
    function isIdPost(p){
      if(!p)return false;
      if(isPeaPost(p)) return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      // generated_id / idcard / bare "id" — older publishes often used only "id".
      if(tg.indexOf('generated_id')>=0||tg.indexOf('idcard')>=0||tg.indexOf('id')>=0) return true;
      var title=String(p.title||'').toLowerCase();
      return title.indexOf('published id')>=0||title.indexOf('id card')>=0||title==='id';
    }
    window.isPeaPost=isPeaPost;
    window.isIdPost=isIdPost;
    function wallDayKey(){
      var d=new Date();
      return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function pickWallHot(list){
      var weekAgo=Date.now()-7*24*60*60*1000;
      var pool=(list||[]).filter(function(p){
        if(!p||p.id==null)return false;
        if(typeof isDeletedId==='function'&&isDeletedId(p.id))return false;
        if(typeof isVideoPost==='function'&&isVideoPost(p))return false;
        var imgs=p.images&&p.images.length?p.images:(p.image?[p.image]:[]);
        if(!imgs.length)return false;
        var created=Number(p.created||0)||0;
        // Prefer recent + interacted posts; keep PEA/ID eligible
        if(interactionScore(p)>0) return true;
        if(isPeaOrIdPost(p) && created>=weekAgo) return true;
        return false;
      }).sort(function(a,b){
        var sb=interactionScore(b), sa=interactionScore(a);
        if(sb!==sa) return sb-sa;
        return (Number(b.created||0)||0)-(Number(a.created||0)||0);
      });
      if(pool.length<3){
        var more=(list||[]).filter(function(p){
          if(!p||p.id==null)return false;
          if(typeof isDeletedId==='function'&&isDeletedId(p.id))return false;
          var imgs=p.images&&p.images.length?p.images:(p.image?[p.image]:[]);
          return imgs.length>0 && !pool.some(function(x){return String(x.id)===String(p.id)});
        }).sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
        pool=pool.concat(more);
      }
      return pool.slice(0,3);
    }
    function pickWallRandom(list, excludeIds, n){
      n=n||3;
      excludeIds=excludeIds||[];
      var ex={};
      excludeIds.forEach(function(id){ex[String(id)]=1});
      var pool=(list||[]).filter(function(p){
        if(!p||p.id==null)return false;
        if(ex[String(p.id)])return false;
        if(typeof isDeletedId==='function'&&isDeletedId(p.id))return false;
        if(typeof isVideoPost==='function'&&isVideoPost(p))return false;
        var imgs=p.images&&p.images.length?p.images:(p.image?[p.image]:[]);
        return imgs.length>0;
      });
      // Day-seeded shuffle so the random 3 stay stable until tomorrow, then rotate
      var seed=0;
      try{
        var key=wallDayKey();
        for(var i=0;i<key.length;i++) seed=(seed*31+key.charCodeAt(i))>>>0;
      }catch(e){seed=Date.now()>>>0}
      var arr=pool.slice();
      for(var j=arr.length-1;j>0;j--){
        seed=(seed*1103515245+12345)>>>0;
        var k=seed%(j+1);
        var tmp=arr[j];arr[j]=arr[k];arr[k]=tmp;
      }
      return arr.slice(0,n);
    }
    function stopWallHotRotation(){
      try{if(window.__wallHotRot){clearInterval(window.__wallHotRot);window.__wallHotRot=null}}catch(e){}
      try{if(window.__wallHotRefresh){clearInterval(window.__wallHotRefresh);window.__wallHotRefresh=null}}catch(e){}
    }
    function startWallHotRotation(){
      stopWallHotRotation();
      window.__wallHotIdx=0;
      window.__wallHotRot=setInterval(function(){
        try{
          var panel=document.getElementById('panel-wall');
          if(!panel||!panel.classList.contains('active'))return;
          var car=document.getElementById('wall-hot-carousel');
          if(!car)return;
          var slides=car.querySelectorAll('.feat-slide');
          if(slides.length<2)return;
          window.__wallHotIdx=((window.__wallHotIdx||0)+1)%slides.length;
          var w=car.clientWidth||1;
          car.scrollTo({left:window.__wallHotIdx*w,behavior:'smooth'});
          var box=document.getElementById('wall-hot-slot');
          if(box) box.querySelectorAll('.feat-dot').forEach(function(d,n){d.classList.toggle('on',n===window.__wallHotIdx)});
        }catch(e){}
      },4800);
      window.__wallHotRefresh=setInterval(function(){
        try{
          var panel=document.getElementById('panel-wall');
          if(!panel||!panel.classList.contains('active'))return;
          renderWallHot();
        }catch(e){}
      },45000);
    }
    function renderWallHot(){
      var box=document.getElementById('wall-hot-slot');
      if(!box)return;
      // MOST INTERACTIONS / top-3 carousel removed by request — keep only daily random 3
      try{stopWallHotRotation()}catch(e){}
      var pool=[];
      try{
        var seen={};
        [(normalFeedPosts||[]),(posts||[]),(window.__videoCache||[])].forEach(function(arr){
          (arr||[]).forEach(function(p){
            if(!p||p.id==null)return;
            var k=String(p.id);
            if(seen[k])return;
            seen[k]=1;
            pool.push(p);
          });
        });
      }catch(e){pool=normalFeedPosts||[]}
      var rand=pickWallRandom(pool, [], 3);
      if(!rand.length){box.innerHTML='';return}
      var sig=rand.map(function(p){return String(p.id)}).join(',');
      if(box.getAttribute('data-day-sig')===sig && box.querySelector('.wall-day-photo')) return;
      box.setAttribute('data-day-sig', sig);
      box.classList.add('wall-day-photos');
      box.innerHTML='<div class="wall-day-photos-label">PHOTOS OF THE DAY · RANDOM 3 · changes daily</div>'
        +'<div class="wall-day-photos-grid">'
        +rand.map(function(p){
          var imgs=p.images&&p.images.length?p.images:parseImages(p.image||'');
          var src=imgs[0]||p.thumb_url||p.poster||'';
          var thumb='';
          if(src && typeof isVideoUrl==='function' && isVideoUrl(src)){
            var poster=p.poster||p.thumb_url||'';
            if(poster && !(typeof isVideoUrl==='function' && isVideoUrl(poster))) src=poster;
          }
          if(src){
            thumb=typeof wallImageHtml==='function'
              ? wallImageHtml(feedThumb(src,280),{lazy:false,alt:String(p.user||''),className:'wall-day-thumb'})
              :('<img src="'+esc(feedThumb(src,280))+'" data-orig="'+esc(publicMediaUrl(src))+'" alt="" decoding="async" loading="eager" onerror="window.__nfImgRetry&&window.__nfImgRetry(this)"/>');
          }else{
            thumb='<div class="wall-day-ph" aria-hidden="true"></div>';
          }
          return '<button type="button" class="wall-day-photo" onclick="openDetail(\''+String(p.id).replace(/'/g,'')+'\')">'
            +thumb
            +'<div class="wall-day-photo-meta">@'+esc(p.user||'')+'</div>'
            +'</button>';
        }).join('')
        +'</div>';
    }
    var wallFilter=(function(){
      try{
        // One-time: land everyone on the unified community feed.
        if(!localStorage.getItem('rs_wall_unified_v1')){
          localStorage.setItem('rs_wall_filter','all');
          localStorage.setItem('rs_wall_unified_v1','1');
        }
        // v2 primary chips: All / Posts / Games / Extended
        if(!localStorage.getItem('rs_wall_filters_v2')){
          localStorage.setItem('rs_wall_filters_v2','1');
          localStorage.setItem('rs_wall_filter','all');
        }
        // v3: ALL · GAMES · ID · PEA · REGULAR POSTS · TIMED POSTS
        if(!localStorage.getItem('rs_wall_filters_v3')){
          localStorage.setItem('rs_wall_filters_v3','1');
          localStorage.setItem('rs_wall_filter','all');
        }
        // v4: unify ID + PEA into one chip (ID / PEA). Preserve content; remap old keys.
        if(!localStorage.getItem('rs_wall_filters_v4')){
          localStorage.setItem('rs_wall_filters_v4','1');
          try{
            var prevF=localStorage.getItem('rs_wall_filter')||'';
            if(prevF==='id'||prevF==='pea') localStorage.setItem('rs_wall_filter','id_pea');
          }catch(eV4){}
        }
        var f=localStorage.getItem('rs_wall_filter')||'all';
        if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
        if(f==='extend'||f==='extend_post'||f==='extended'||f==='timed_posts') f='timed';
        // Games = former Tasks / Roulette proofs.
        if(f==='roulette'||f==='games') f='tasks';
        // Legacy separate ID / PEA chips → unified filter (no content migration).
        if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
        // Secondary destinations moved to Explore — collapse to All.
        if(['trending','following','new','foryou','moment','dominants','text'].indexOf(f)>=0) f='all';
        if(['all','tasks','id_pea','normal','timed'].indexOf(f)<0) f='all';
        localStorage.setItem('rs_wall_filter',f);
        return f;
      }catch(e){return'all'}
    })();
    var wallSortMode=(function(){
      try{
        var m=localStorage.getItem('rs_wall_sort_'+wallFilter)||'recent';
        if(m!=='recent'&&m!=='interaction') m='recent';
        return m;
      }catch(e){return'recent'}
    })();
    function setWallSort(mode){
      mode=String(mode||'recent');
      if(mode!=='interaction') mode='recent';
      wallSortMode=mode;
      try{localStorage.setItem('rs_wall_sort_'+wallFilter, mode)}catch(e){}
      syncWallSortChips();
      window.__wallVisible=12;
      window.__wallPaintSig='';
      window.__wallPaintIds='';
      try{cancelFeedScrollRestore()}catch(e){}
      renderNormalFeed({force:true});
    }
    window.setWallSort=setWallSort;
    function syncWallSortChips(){
      document.querySelectorAll('#wall-sort-bar .wall-sort-chip').forEach(function(b){
        var on=b.getAttribute('data-wall-sort')===wallSortMode;
        b.classList.toggle('on',on);
        b.setAttribute('aria-pressed',on?'true':'false');
      });
    }
    function setWallFilter(f){
      f=String(f||'all');
      // Primary All Posts chips: ALL / GAMES / ID / PEA / REGULAR POSTS / TIMED POSTS
      var allowed=['all','tasks','id_pea','normal','timed'];
      if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
      if(f==='extend' || f==='extend_post' || f==='extended' || f==='timed_posts') f='timed';
      if(f==='roulette'||f==='games') f='tasks';
      // Legacy separate ID / PEA (and old combined "generated") → unified chip.
      if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
      if(['trending','following','new','foryou','moment','dominants','text'].indexOf(f)>=0) f='all';
      if(allowed.indexOf(f)<0) f='all';
      wallFilter=f;
      // Category chips (ID/PEA/…) must not keep a stuck Explore topic filter.
      // Topics only apply on ALL (openTopicInAllPosts sets filter=all + topic).
      if(f!=='all' && window.__wallTopicFilter){
        window.__wallTopicFilter='';
        try{syncWallTopicActiveUi()}catch(e){}
      }
      // Spec: every category defaults to Most Recent when opened; user can switch after.
      wallSortMode='recent';
      try{localStorage.setItem('rs_wall_sort_'+f,'recent')}catch(e){}
      try{localStorage.setItem('rs_wall_filter',f)}catch(e){}
      syncWallFilterChips();
      syncWallSortChips();
      try{
        var box=document.getElementById('explore-normal-posts');
        if(box){
          box.classList.toggle('wall-ids-mode', f==='id_pea');
          box.classList.toggle('wall-text-mode', false);
          box.classList.toggle('wall-roulette-mode', f==='tasks');
          box.classList.toggle('wall-tasks-mode', f==='tasks');
        }
        var wrap=document.getElementById('explore-normal-wrap');
        if(wrap) wrap.classList.remove('wall-dominants-mode');
        var soon=document.getElementById('wall-dominants-soon');
        if(soon){soon.hidden=true;soon.classList.remove('is-on')}
        var cta=document.getElementById('wall-tasks-cta')||document.getElementById('wall-roulette-cta');
        if(cta){
          if(f==='tasks'){cta.style.display='block';cta.classList.add('is-on')}
          else{cta.style.display='none';cta.classList.remove('is-on')}
        }
      }catch(e){}
      // Instant client filter — remount this category only (do not keep previous tab cards).
      window.__wallVisible=12;
      window.__wallPaintSig='';
      window.__wallPaintIds='';
      try{cancelFeedScrollRestore()}catch(e){}
      renderNormalFeed({force:true});
      // Soft top-up in background if this slice looks thin — always refresh ID/PEA
      // so tagged rows outside the latest CF/SB window still land in All Posts.
      try{
        var n=(window.__lastWallListLen||0);
        if((f==='id_pea'||n<8) && typeof loadNormalFeed==='function') loadNormalFeed(true);
      }catch(e){}
    }
    window.setWallFilter=setWallFilter;
    function syncWallDominantsMode(){
      var on=wallFilter==='dominants';
      var wrap=document.getElementById('explore-normal-wrap');
      if(wrap) wrap.classList.toggle('wall-dominants-mode', on);
      var soon=document.getElementById('wall-dominants-soon');
      if(soon){
        soon.classList.toggle('is-on', on);
        if(on) soon.removeAttribute('hidden');
        else soon.setAttribute('hidden','');
      }
    }
    function syncWallFilterChips(){
      document.querySelectorAll('#wall-filter-bar .wall-filter-chip').forEach(function(b){
        var on=b.getAttribute('data-wall-filter')===wallFilter;
        b.classList.toggle('on',on);
        b.setAttribute('aria-selected',on?'true':'false');
      });
      try{
        var box=document.getElementById('explore-normal-posts');
        if(box){
          // Keep wall-ids-mode for the unified ID / PEA chip.
          box.classList.toggle('wall-ids-mode', wallFilter==='id_pea');
          box.classList.toggle('wall-text-mode', wallFilter==='text');
          box.classList.toggle('wall-roulette-mode', wallFilter==='tasks');
          box.classList.toggle('wall-tasks-mode', wallFilter==='tasks');
        }
        var cta=document.getElementById('wall-tasks-cta')||document.getElementById('wall-roulette-cta');
        if(cta){
          if(wallFilter==='tasks'){cta.style.display='block';cta.classList.add('is-on')}
          else{cta.style.display='none';cta.classList.remove('is-on')}
        }
        syncWallDominantsMode();
      }catch(e){}
    }
    function setupWallFilters(){
      var bar=document.getElementById('wall-filter-bar');
      if(bar&&!bar.__wired){
        bar.__wired=1;
        bar.addEventListener('click',function(ev){
          var b=ev.target&&ev.target.closest?ev.target.closest('[data-wall-filter]'):null;
          if(!b)return;
          ev.preventDefault();
          setWallFilter(b.getAttribute('data-wall-filter'));
        });
      }
      var sbar=document.getElementById('wall-sort-bar');
      if(sbar&&!sbar.__wired){
        sbar.__wired=1;
        sbar.addEventListener('click',function(ev){
          var b=ev.target&&ev.target.closest?ev.target.closest('[data-wall-sort]'):null;
          if(!b)return;
          ev.preventDefault();
          setWallSort(b.getAttribute('data-wall-sort'));
        });
      }
      syncWallFilterChips();
      syncWallSortChips();
    }
    function wallPostHasMedia(p){
      if(!p)return false;
      if(p.media_url&&typeof isVideoUrl==='function'&&isVideoUrl(p.media_url))return true;
      if(typeof isVideoPost==='function'&&isVideoPost(p))return true;
      var imgs=p.images&&p.images.length?p.images:null;
      if(!imgs){try{imgs=parseImages(p.image||'')}catch(e){imgs=[]}}
      return !!(imgs&&imgs.length);
    }
    function isWallTimedPost(p){
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p))return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p))return false;
      // GoonTok / Videos clips stay out of Wall Timed to avoid cross-section duplicates.
      if(typeof isVideoPost==='function'&&isVideoPost(p))return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(Array.isArray(tg)){
        tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
        if(tg.indexOf('__story__')>=0||tg.indexOf('story_deleted')>=0) return false;
        if(tg.indexOf('video')>=0||tg.indexOf('goontok')>=0) return false;
      }
      var exp=Number(p.expires||0);
      if(!exp||!isFinite(exp))return false;
      var now=Date.now();
      return exp>now && exp<=now+60*24*3600*1000;
    }
    function isWallTextPost(p){
      if(!p)return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p))return false;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p))return false;
      if(isWallTimedPost(p))return false;
      if(!isTimelessWallPost(p))return false;
      return !wallPostHasMedia(p);
    }
    function isWallNormalPost(p){
      // Timeless posts without timer — Hot🔥 eligible (photos/video/status, not generated cards)
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p))return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p))return false;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p))return false;
      if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p))return false;
      if(isWallTimedPost(p))return false;
      return isTimelessWallPost(p);
    }
    function isWallMomentPost(p){
      if(!p)return false;
      // Moment is permanent Wall only — timed exposures live under Timed / Extend.
      if(isWallTimedPost(p)) return false;
      var age=Date.now()-Number(p.created||0);
      if(age>=0 && age<48*3600*1000) return true;
      var hot=(typeof postHotCount==='function'?postHotCount(p):0)||0;
      if(hot>0 && age<7*24*3600*1000) return true;
      var score=(Number(p.likes)||0)*8+(Number(p.views)||0)+(Number(p.commentCount||p.comments)||0)*5+(Number(p.extensions)||0)*6;
      if(score>=18 && age<5*24*3600*1000) return true;
      return false;
    }
    function wallTrendingScore(p){
      var ageH=Math.max(0.5,(Date.now()-Number(p&&p.created||0))/3600000);
      var score=(Number(p.likes)||0)*10+(Number(p.views)||0)*0.4+(Number(p.commentCount||p.comments)||0)*8+(Number(p.extensions)||0)*6;
      try{score+=(typeof postHotCount==='function'?postHotCount(p):0)*18}catch(e){}
      return score/ageH;
    }
    function isWallTrendingPost(p){
      if(!p)return false;
      var age=Date.now()-Number(p.created||0);
      if(age>5*24*3600*1000)return false;
      return wallTrendingScore(p)>=1.2 || isWallMomentPost(p);
    }
    function isWallFollowingPost(p){
      if(!p||!p.user)return false;
      try{
        var fol={};
        (typeof loadFollowingLocal==='function'?loadFollowingLocal():[]).forEach(function(u){fol[String(u).toLowerCase()]=1});
        return !!fol[String(p.user).toLowerCase()];
      }catch(e){return false}
    }
    function isWallNewPost(p){
      if(!p)return false;
      return (Date.now()-Number(p.created||0))<72*3600*1000;
    }
    function isWallForYouPost(p){
      if(!p)return false;
      if(isWallFollowingPost(p))return true;
      try{
        var authors=JSON.parse(localStorage.getItem('rs_eng_authors')||'{}')||{};
        if(authors[String(p.user||'').toLowerCase()]>=2) return true;
      }catch(e){}
      try{
        var tags=JSON.parse(localStorage.getItem('rs_eng_tags')||'{}')||{};
        var pt=p.tags||[];
        if(typeof pt==='string'){try{pt=JSON.parse(pt)}catch(e){pt=[]}}
        for(var i=0;i<(pt||[]).length;i++){
          var t=String(pt[i]||'').toLowerCase().replace(/^#/,'');
          if(tags[t]>=2) return true;
        }
      }catch(e){}
      return isWallMomentPost(p)||isWallTrendingPost(p);
    }
    function isWallNativePost(p){
      // Wall-composed posts (status/photos/game proofs) vs GoonTok catalog clips.
      if(!p)return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)) return true;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return true;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('normal_feed')>=0||tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0) return true;
      if(tg.indexOf('roulette')>=0||tg.indexOf('roulette_task')>=0) return true;
      if(tg.indexOf('dice')>=0||tg.indexOf('exposure_dice')>=0||tg.indexOf('tic_tac_toe')>=0||tg.indexOf('ttt_challenge')>=0) return true;
      // Catalog video clips belong in GoonTok / Videos only.
      if(typeof isVideoPost==='function'&&isVideoPost(p)) return false;
      if(tg.indexOf('video')>=0||tg.indexOf('goontok')>=0) return false;
      return true;
    }
    function matchesWallFilter(p, filter){
      filter=filter||wallFilter||'all';
      if(filter==='roulette'||filter==='games') filter='tasks';
      if(filter==='posts'||filter==='post'||filter==='regular'||filter==='regular_posts') filter='normal';
      if(filter==='extended'||filter==='extend'||filter==='extend_post'||filter==='timed_posts') filter='timed';
      // Dominants coming-soon — not a live filter.
      if(filter==='dominants') return false;
      // All Posts = one continuous community feed of every publication type (no record copies).
      if(filter==='all') return !!(typeof isWallUnifiedPost==='function'?isWallUnifiedPost(p):true);
      // Games = Roulette / Dice / Tic-Tac-Toe / Challenges proofs.
      if(filter==='tasks') return !!(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p));
      // ID / PEA — unified filter; posts keep original ID vs PEA tags/badges.
      if(filter==='id_pea'||filter==='id'||filter==='pea'||filter==='generated'){
        return !!(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p));
      }
      // Timed posts = active duration window (distinct from the EXTENDED destination).
      if(filter==='timed') return isWallTimedPost(p);
      // Regular posts = community posts that are not timed / games / ID / PEA.
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return false;
      if(isWallTimedPost(p)) return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
        if(filter==='generated') return true;
        return false;
      }
      if(filter==='generated') return false;
      if(!isWallNativePost(p) && filter!=='generated') return false;
      if(filter==='text') return isWallTextPost(p);
      if(filter==='normal') return isWallNormalPost(p) || isWallTextPost(p);
      if(filter==='following') return isWallFollowingPost(p);
      if(filter==='new') return isWallNewPost(p);
      if(filter==='foryou') return isWallForYouPost(p);
      if(filter==='trending') return isWallTrendingPost(p);
      return isWallNormalPost(p) || isWallTextPost(p);
    }
    function wallInteractionScore(p){
      // Recent engagement window (~7d) for Most Interaction sort.
      var ageH=Math.max(0.25,(Date.now()-Number(p&&p.created||0))/3600000);
      var hot=(typeof postHotCount==='function'?postHotCount(p):0)||0;
      var likes=Number(p&&p.likes||0)||0;
      var comments=Number(p&&(p.commentCount||p.comments)||0)||0;
      var views=Number(p&&p.views||0)||0;
      var reacts=0;
      try{
        var r=p&&p.reactions;
        if(r&&typeof r==='object') Object.keys(r).forEach(function(k){reacts+=Number(r[k])||0});
      }catch(e){}
      var raw=likes*10 + comments*12 + reacts*8 + hot*18 + views*0.35;
      // Prefer recent activity — decay older posts.
      return raw / Math.pow(Math.max(1, ageH/12), 0.85);
    }
    function wallSortNormalFirst(a,b,withinNormal,withinRest){
      var na=isWallNormalPost(a)?1:0;
      var nb=isWallNormalPost(b)?1:0;
      if(na!==nb) return nb-na;
      if(na) return withinNormal(a,b);
      return withinRest(a,b);
    }
    function buildWallFilteredList(){
      var q=(normalFeedQuery||'').trim().toLowerCase();
      var mixed=(normalFeedPosts||[]).concat(posts||[]).concat(window.__videoCache||[]);
      var list=dedupePostList(mixed.slice()).filter(function(p){
        if(!p||p.id==null)return false;
        if(typeof isDeletedId==='function'&&isDeletedId(p.id))return false;
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p)) return false;
        if(typeof isStoryPost==='function'&&isStoryPost(p)) return false;
        var exp=Number(p.expires||0);
        if(exp>0 && exp<=Date.now() && exp<Date.now()+60*24*3600*1000) return false;
        var media=String((p.image||p.media_url||'')+(p.images||[]).join(' '));
        if(media.indexOf('1792566465151')>=0) return false;
        try{
          var tags=p.tags||[];
          if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
          if(Array.isArray(tags) && (tags.indexOf('__story__')>=0||tags.indexOf('story_deleted')>=0||tags.indexOf('pin_request')>=0||tags.indexOf('print_request')>=0||tags.indexOf('admin_hidden')>=0)) return false;
          var title=String(p.title||'').toUpperCase();
          if(title.indexOf('PIN REQUEST')===0||title.indexOf('PRINT REQUEST')===0) return false;
        }catch(e){}
        if(!matchesWallFilter(p, wallFilter)) return false;
        try{
          var topicId=window.__wallTopicFilter||'';
          if(topicId && typeof postMatchesTopic==='function' && !postMatchesTopic(p, topicId)) return false;
        }catch(e){}
        return true;
      });
      var sortByCreated=function(a,b){return (Number(b.created)||0)-(Number(a.created)||0)};
      var sortByInteraction=function(a,b){
        var ib=wallInteractionScore(b), ia=wallInteractionScore(a);
        if(ib!==ia) return ib-ia;
        return sortByCreated(a,b);
      };
      if(wallSortMode==='interaction') list.sort(sortByInteraction);
      else list.sort(sortByCreated);
      if(q){
        list=list.filter(function(p){
          var u=String(p.user||'').toLowerCase();
          var d=String(p.desc||'').toLowerCase();
          var t=String(p.title||'').toLowerCase();
          var tags=(Array.isArray(p.tags)?p.tags:[]).join(' ').toLowerCase();
          if(q.charAt(0)==='@')return u.indexOf(q.slice(1))>=0;
          if(q.charAt(0)==='#')return tags.indexOf(q.slice(1))>=0;
          return u.indexOf(q)>=0||d.indexOf(q)>=0||t.indexOf(q)>=0||tags.indexOf(q)>=0;
        });
      }
      return list;
    }
    function wallMoreHtml(vis, listLen){
      if(vis<listLen){
        return '<div id="wall-more-sentinel" style="padding:16px 0 28px;text-align:center;color:var(--muted);font-size:12px">Loading more…</div>';
      }
      if(!window.__wallDone){
        return '<div style="padding:12px 0 20px;text-align:center"><button class="btn btn-primary" type="button" onclick="loadNormalFeed(true)">Load more</button></div>';
      }
      return '';
    }
    function wallActiveBox(){
      var explore=document.getElementById('explore-normal-posts');
      var normal=document.getElementById('normal-feed-posts');
      try{
        var act=document.querySelector('.panel.active');
        if(act&&act.id==='panel-explore'&&explore) return explore;
        if(act&&act.id==='panel-wall'&&explore) return explore;
      }catch(e){}
      return explore||normal;
    }
    function softPatchWallCards(box, list){
      if(!list)return;
      var boxes=box?[box]:['explore-normal-posts','normal-feed-posts'].map(function(id){return document.getElementById(id)}).filter(Boolean);
      boxes.forEach(function(el){
        list.forEach(function(p){
          if(!p||p.id==null)return;
          var art=el.querySelector('article.normal-feed-post[data-pid="'+String(p.id).replace(/"/g,'')+'"],article.normal-feed-post[data-normal-post-id="'+String(p.id).replace(/"/g,'')+'"]');
          if(!art)return;
          try{
            var likeBtn=art.querySelector('[data-nf-act="picker"]');
            if(likeBtn){
              var mine=typeof getMyReaction==='function'?getMyReaction(p):'';
              likeBtn.classList.toggle('liked',!!mine);
              likeBtn.innerHTML='<span class="nf-action-icon">'+(mine||'❤️')+'</span>'+(mine?' Reacted':' React')+' · <span data-likes-id="'+String(p.id).replace(/"/g,'')+'">'+(p.likes||0)+'</span>';
            }
            var viewBadge=art.querySelector('.normal-feed-view-badge');
            if(viewBadge){
              var label=typeof displayViews==='function'?displayViews(p.views||0):String(p.views||0);
              viewBadge.innerHTML='<span class="eye">👁</span><span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+esc(String(label))+'</span> VIEWS';
            }
          }catch(e){}
        });
      });
    }
    function appendWallPage(){
      if(window.__wallInfBusy)return;
      var now=Date.now();
      if(window.__wallInfAt && now-window.__wallInfAt<220)return;
      if(!isWallFeedActive())return;
      var list=window.__wallRest||buildWallFilteredList();
      window.__wallRest=list;
      var shown=Number(window.__wallVisible)||12;
      if(shown>=list.length){
        if(!window.__wallDone && !window.__wallLoading) loadNormalFeed(true);
        return;
      }
      window.__wallInfBusy=true;
      window.__wallInfAt=now;
      try{
        if(window.__wallIO){try{window.__wallIO.disconnect()}catch(e){}}
        var next=Math.min(list.length, shown+8);
        var boxes=['explore-normal-posts','normal-feed-posts'].map(function(id){return document.getElementById(id)}).filter(Boolean);
        if(!boxes.length)return;
        document.querySelectorAll('#wall-more-sentinel').forEach(function(old){try{old.remove()}catch(e){}});
        var extra=list.slice(shown, next).map(function(p){
          try{return normalFeedPostHtml(p)}catch(err){return ''}
        }).filter(Boolean).join('');
        var more=wallMoreHtml(next, list.length);
        boxes.forEach(function(box){
          if(extra) box.insertAdjacentHTML('beforeend', extra);
          if(more) box.insertAdjacentHTML('beforeend', more);
        });
        window.__wallVisible=next;
        try{
          var wallSig=[String(wallFilter||'all'), String(wallSortMode||'recent'), String(normalFeedQuery||''), String(window.__wallTopicFilter||'')].join('|');
          var paintIds=list.slice(0,next).map(function(p){return String(p&&p.id)}).join(',');
          window.__wallPaintIds=paintIds;
          window.__wallPaintSig=wallSig+'#'+paintIds+'#'+next;
          window.__wallSig=wallSig;
        }catch(e){}
        try{bindImpressions('wall')}catch(e){}
        try{warmVisibleLazyVideos(wallActiveBox())}catch(e){}
        setTimeout(function(){try{observeWallSentinel()}catch(e){}},120);
      }finally{
        window.__wallInfBusy=false;
      }
    }
    function observeWallSentinel(){
      var sent=document.getElementById('wall-more-sentinel');
      if(!sent)return;
      if(window.__wallIO){try{window.__wallIO.disconnect()}catch(e){}}
      if(!window.IntersectionObserver){
        sent.onclick=function(){appendWallPage()};
        return;
      }
      window.__wallIO=new IntersectionObserver(function(entries){
        entries.forEach(function(en){
          if(en.isIntersecting) appendWallPage();
        });
      },{root:null,rootMargin:'420px 0px',threshold:0.01});
      window.__wallIO.observe(sent);
    }
    function bindWallInfiniteScroll(){
      try{observeWallSentinel()}catch(e){}
    }
    function renderNormalFeed(opts){
      opts=opts||{};
      var forcePaint=!!opts.force;
      try{setupWallFilters()}catch(e){}
      if(wallFilter==='dominants'){
        try{syncWallDominantsMode()}catch(e){}
        window.__lastWallListLen=0;
        window.__wallRest=[];
        return;
      }
      var list=buildWallFilteredList();
      window.__wallRest=list;
      window.__lastWallListLen=list.length;
      var wallSig=[String(wallFilter||'all'), String(wallSortMode||'recent'), String(normalFeedQuery||''), String(window.__wallTopicFilter||'')].join('|');
      var sigChanged=window.__wallSig!==wallSig;
      if(sigChanged){
        window.__wallSig=wallSig;
        window.__wallPaintSig='';
        window.__wallPaintIds='';
        if(!opts.keepVisible) window.__wallVisible=12;
      }
      var vis=Math.max(8, Number(window.__wallVisible)||12);
      if(!list.length){
        vis=0;
      }else{
        // Keep scrolled depth on quiet refreshes; never exceed list length.
        if(!forcePaint && !sigChanged){
          vis=Math.max(vis, Number(window.__wallVisible)||12);
        }
        vis=Math.min(vis, list.length);
      }
      window.__wallVisible=vis;
      var first=list.slice(0,vis);
      var paintIds=first.map(function(p){return String(p&&p.id)}).join(',');
      var paintSig=wallSig+'#'+paintIds+'#'+vis;
      var emptyLabels={
        trending:'Nothing trending yet. Interact and check back soon.',
        following:'Follow creators to fill this feed.',
        new:'No new posts in the last 72h.',
        moment:'Nothing on the wall yet. Post something.',
        all:'Nothing in All Posts yet. Publish a post, extend, or game proof.',
        normal:'No regular posts yet.',
        timed:'No timed posts live right now.',
        id:'No ID publications yet.',
        pea:'No PEA publications yet.',
        generated:'No generated IDs / PEAs yet.',
        tasks:'No game publications yet. Play Roulette, Dice or Tic-Tac-Toe and publish your proof.',
        roulette:'No game publications yet. Play Roulette, Dice or Tic-Tac-Toe and publish your proof.',
        text:'No text posts yet.'
      };
      var empty='<div class="normal-feed-empty">'+(emptyLabels[wallFilter]||'Nothing in All Posts yet.')+'</div>';
      var box=wallActiveBox();
      var hasCards=!!(box&&box.querySelector('article.normal-feed-post'));
      // Soft paint: same filter/sort + same painted ids → patch in place, never remount.
      if(!forcePaint && !sigChanged && hasCards && window.__wallPaintSig===paintSig){
        try{softPatchWallCards(box, first)}catch(e){}
        try{bindWallInfiniteScroll()}catch(e){}
        return;
      }
      // Prefix-stable growth: append new cards only (infinite scroll / quiet merge).
      if(!forcePaint && !sigChanged && hasCards && window.__wallPaintIds && paintIds.indexOf(window.__wallPaintIds)===0 && paintIds.length>=String(window.__wallPaintIds).length){
        var paintedCount=String(window.__wallPaintIds).split(',').filter(Boolean).length;
        window.__wallVisible=Math.max(paintedCount, Number(window.__wallVisible)||0);
        try{
          window.__wallInfAt=0;
          var guard=0;
          while((Number(window.__wallVisible)||0)<vis && guard++<3){
            var before=Number(window.__wallVisible)||0;
            appendWallPage();
            if((Number(window.__wallVisible)||0)<=before) break;
          }
        }catch(e){}
        window.__wallPaintIds=paintIds;
        window.__wallPaintSig=paintSig;
        try{softPatchWallCards(box, first)}catch(e){}
        try{bindWallInfiniteScroll()}catch(e){}
        return;
      }
      var html=first.map(function(p){try{return normalFeedPostHtml(p)}catch(e){return ''}}).filter(Boolean).join('');
      var more=wallMoreHtml(vis, list.length);
      ['normal-feed-posts','explore-normal-posts'].forEach(function(id){
        var el=document.getElementById(id);
        if(el) el.innerHTML=(html||empty)+more;
      });
      window.__wallPaintIds=paintIds;
      window.__wallPaintSig=paintSig;
      if(sigChanged){
        try{cancelFeedScrollRestore()}catch(e){}
      }
      try{renderWallHot()}catch(e){}
      try{renderWallStories()}catch(e){}
      try{bindImpressions('wall')}catch(e){}
      try{prefetchAvatars(first).then(function(){try{paintAvatarsInDom()}catch(e){}})}catch(e){}
      try{bindWallInfiniteScroll()}catch(e){}
      try{warmVisibleLazyVideos(document.getElementById('explore-normal-posts')||document.getElementById('normal-feed-posts')||document.getElementById('panel-wall'))}catch(e){}
    }
    window.appendWallPage=appendWallPage;
    window.renderNormalFeed=renderNormalFeed;

    /* —— Stories (24h) — server-backed via /api/game-play —— */
    var __storiesCache=[];
    var __storiesCacheAt=0;
    var __storiesFetchInflight=null;
    var __storyOwnerTokens={};
    try{__storyOwnerTokens=JSON.parse(localStorage.getItem('rs_story_owner_tokens')||'{}')||{}}catch(e){__storyOwnerTokens={}}
    function saveStoryOwnerTokens(){
      try{localStorage.setItem('rs_story_owner_tokens',JSON.stringify(__storyOwnerTokens||{}))}catch(e){}
    }
    function rememberStoryOwnerToken(id, token){
      if(!id||!token)return;
      __storyOwnerTokens[String(id)]=String(token);
      saveStoryOwnerTokens();
    }
    function storyOwnerTokenFor(id){
      return String((__storyOwnerTokens&&__storyOwnerTokens[String(id)])||'');
    }
    function storyViewerSessionKey(){
      try{
        var k=String(localStorage.getItem('rs_story_viewer_key')||'');
        if(k&&k.length>=12)return k;
        k='sv'+Date.now().toString(36)+Math.random().toString(36).slice(2,14);
        localStorage.setItem('rs_story_viewer_key',k);
        return k;
      }catch(e){return 'sv'+Date.now().toString(36)}
    }
    function storyApiPayload(extra){
      extra=extra||{};
      var anon='';
      try{anon=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'')}catch(e){}
      try{if((!anon||anon.length<8)&&typeof getStableAnonId==='function') anon=String(getStableAnonId()||'')}catch(e){}
      var user='';
      try{
        if(currentUser&&currentUser.name&&typeof isAnonymousAccountName==='function'&&!isAnonymousAccountName(currentUser.name)){
          user=String(currentUser.name);
        }else if(currentUser&&currentUser.name&&typeof isRegistered==='function'&&isRegistered()){
          user=String(currentUser.name);
        }
      }catch(e){}
      var out={
        username:user||'',
        anon_id:anon||'',
        session_key:storyViewerSessionKey(),
        viewer_key:storyViewerSessionKey()
      };
      Object.keys(extra).forEach(function(k){out[k]=extra[k]});
      return out;
    }
    async function storyApi(action, body){
      body=Object.assign(storyApiPayload({action:action}), body||{});
      var headers={'Content-Type':'application/json'};
      try{
        var tok=sessionStorage.getItem('rs_cf_admin_token');
        if(tok) headers.Authorization='Bearer '+tok;
      }catch(e){}
      var r=await fetch('/api/game-play',{method:'POST',headers:headers,body:JSON.stringify(body),cache:'no-store',credentials:'include'});
      var j=await r.json().catch(function(){return{}});
      if(!r.ok||j.ok===false){
        var err=new Error((j&&j.error)||('story_api_'+r.status));
        err.status=r.status;err.payload=j;
        throw err;
      }
      return j;
    }
    async function storyApiGet(action, qs){
      var p=storyApiPayload({});
      var q=Object.assign({action:action},p,qs||{});
      var url='/api/game-play?'+Object.keys(q).filter(function(k){return q[k]!=null&&q[k]!==''}).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(String(q[k]))}).join('&');
      var headers={};
      try{
        var tok=sessionStorage.getItem('rs_cf_admin_token');
        if(tok) headers.Authorization='Bearer '+tok;
      }catch(e){}
      var r=await fetch(url,{cache:'no-store',credentials:'include',headers:headers});
      var j=await r.json().catch(function(){return{}});
      if(!r.ok||j.ok===false){
        var err=new Error((j&&j.error)||('story_api_'+r.status));
        err.status=r.status;err.payload=j;
        throw err;
      }
      return j;
    }
    function pruneStories(arr){
      var now=Date.now();
      return (arr||[]).filter(function(s){
        if(!s||!(s.url||s.media_url))return false;
        if(s.deleted)return false;
        var exp=Number(s.expires_at||0)||0;
        if(exp&&exp<=now)return false;
        var at=Number(s.at||s.created_at||0)||0;
        if(!exp && at && at<=now-24*60*60*1000)return false;
        return true;
      });
    }
    function loadStoriesLocal(){
      return pruneStories(__storiesCache||[]);
    }
    function saveStoriesLocal(arr){
      __storiesCache=pruneStories(arr||[]);
      __storiesCacheAt=Date.now();
    }
    async function pullStoriesRemote(force){
      if(__storiesFetchInflight) return __storiesFetchInflight;
      if(!force && __storiesCacheAt && (Date.now()-__storiesCacheAt)<15000){
        return pruneStories(__storiesCache);
      }
      __storiesFetchInflight=storyApiGet('stories_list').then(function(j){
        var list=pruneStories((j&&j.stories)||[]);
        saveStoriesLocal(list);
        return list;
      }).catch(function(e){
        console.warn('stories pull',e);
        return pruneStories(__storiesCache);
      }).finally(function(){__storiesFetchInflight=null});
      return __storiesFetchInflight;
    }
    function storySeenMap(){
      try{return JSON.parse(localStorage.getItem('rs_stories_seen')||'{}')||{}}catch(e){return{}}
    }
    function markStorySeen(user){
      var m=storySeenMap();
      m[String(user||'').toLowerCase()]=Date.now();
      try{localStorage.setItem('rs_stories_seen',JSON.stringify(m))}catch(e){}
    }
    function userHasActiveStory(user){
      var u=String(user||'').toLowerCase();
      return loadStoriesLocal().some(function(s){return String(s.user||'').toLowerCase()===u});
    }
    function storiesForUser(user){
      var u=String(user||'').toLowerCase();
      return loadStoriesLocal().filter(function(s){return String(s.user||'').toLowerCase()===u}).sort(function(a,b){return (a.at||0)-(b.at||0)});
    }
    function paintProfileStoryRing(wrapId, user, isSelf){
      var wrap=document.getElementById(wrapId);
      if(!wrap)return;
      var has=userHasActiveStory(user);
      wrap.classList.toggle('has-story',!!has);
      var seen=storySeenMap();
      var list=storiesForUser(user);
      var last=list.length?list[list.length-1]:null;
      var isSeen=last && Number(seen[String(user||'').toLowerCase()]||0)>=Number(last.at||0);
      wrap.classList.toggle('seen',!!(has&&isSeen&&!isSelf));
      function openFromRing(ev){
        if(ev&&ev.target&&ev.target.closest&&ev.target.closest('.av-pen'))return;
        if(ev){ev.preventDefault();ev.stopPropagation()}
        if(has){openStoryUser(user);return}
        if(isSelf) openAddStory();
      }
      wrap.onclick=openFromRing;
      var av=wrap.querySelector('.av');
      if(av){
        av.style.cursor=(has||isSelf)?'pointer':'';
        av.onclick=openFromRing;
      }
      wrap.title=has?'View story':(isSelf?'Add story':'');
      wrap.setAttribute('role', has||isSelf?'button':'presentation');
    }
    function storiesCarouselHtml(list){
      list=pruneStories(list||[]);
      var byUser={};
      list.forEach(function(s){
        var u=String(s.user||'anon');
        if(!byUser[u]) byUser[u]=[];
        byUser[u].push(s);
      });
      Object.keys(byUser).forEach(function(u){byUser[u].sort(function(a,b){return (a.at||0)-(b.at||0)})});
      var me='';
      try{
        if(currentUser&&currentUser.name&&typeof isRegistered==='function'&&isRegistered()) me=String(currentUser.name);
      }catch(e){}
      var seen=storySeenMap();
      var users=Object.keys(byUser).sort(function(a,b){
        if(me&&a===me)return -1;
        if(me&&b===me)return 1;
        return (byUser[b][byUser[b].length-1].at||0)-(byUser[a][byUser[a].length-1].at||0);
      });
      var html='<button type="button" class="ws-item home-story-add" onclick="openAddStory()"><div class="ws-ring add"><div class="ws-add-ico">+</div></div><div class="ws-name">Your story</div></button>';
      html+=users.map(function(u){
        var items=byUser[u];
        var last=items[items.length-1];
        var isSeen=Number(seen[String(u).toLowerCase()]||0)>=Number(last.at||0);
        var thumb=last.thumb||last.thumb_url||last.url||last.media_url||'';
        var isVid=typeof isVideoUrl==='function'&&isVideoUrl(thumb);
        // Exterior Feed strip: avatar + username + ring only. Views/likes stay inside the viewer.
        return '<button type="button" class="ws-item" onclick="openStoryUser(\''+String(u).replace(/\\/g,'\\\\').replace(/'/g,'\\\'')+'\')">'
          +'<div class="ws-ring'+(isSeen?' seen':'')+'">'
          +(isVid?'<div class="ws-av" style="display:flex;align-items:center;justify-content:center;font-size:22px">▶</div>':'<img class="ws-av" src="'+esc(typeof feedThumb==='function'?feedThumb(thumb,120):thumb)+'" alt=""/>')
          +'</div><div class="ws-name">@'+esc(u)+'</div></button>';
      }).join('');
      return html;
    }
    function paintStoriesInto(box, list){
      if(!box)return;
      var pruned=pruneStories(list||[]);
      if(!pruned.length){
        box.innerHTML='<button type="button" class="ws-item home-story-add" onclick="openAddStory()"><div class="ws-ring add"><div class="ws-add-ico">+</div></div><div class="ws-name">Add story</div></button>';
        box.classList.add('wall-stories');
        return;
      }
      box.classList.add('wall-stories');
      box.innerHTML=storiesCarouselHtml(pruned);
      try{
        if(currentUser&&currentUser.name) paintProfileStoryRing('profile-av-wrap', currentUser.name, true);
        if(viewingUser) paintProfileStoryRing('user-av-wrap', viewingUser, false);
      }catch(e){}
    }
    function renderWallStories(){
      // Stories belong only on EXTENDED (#home-random-strip) — never on All Posts.
      var boxes=[document.getElementById('home-random-strip')].filter(Boolean);
      var local=loadStoriesLocal();
      boxes.forEach(function(box){paintStoriesInto(box, local)});
      pullStoriesRemote(false).then(function(remote){
        boxes.forEach(function(box){paintStoriesInto(box, remote)});
      }).catch(function(){});
    }
    function renderWallStoriesRefreshOnly(remote){
      paintStoriesInto(document.getElementById('home-random-strip'), remote);
    }
    function fillHomeRandomStrip(){
      // Replaced: five random photos → live Stories carousel under the logo.
      try{
        if(window.__homeStripTimer){clearInterval(window.__homeStripTimer);window.__homeStripTimer=null}
      }catch(e){}
      renderWallStories();
    }
    function ensureStoryViewer(){
      var ov=document.getElementById('story-viewer');
      if(!ov){
        ov=document.createElement('div');
        ov.id='story-viewer';
        ov.innerHTML='<div class="sv-progress" id="sv-progress"></div>'
          +'<div class="sv-head"><div class="sv-av" id="sv-av" aria-hidden="true"></div><div class="sv-head-text"><strong id="sv-user"></strong><span id="sv-ago" style="opacity:.7;font-size:12px"></span></div><button type="button" class="sv-close" onclick="closeStoryViewer()">×</button></div>'
          +'<div class="sv-media" id="sv-media"></div>'
          +'<div class="sv-actions" id="sv-actions"></div>';
        document.body.appendChild(ov);
        ov.addEventListener('click',function(e){
          if(e.target&&e.target.closest&&e.target.closest('.sv-close,.sv-actions,#story-views-sheet,.sv-head'))return;
          var mid=ov.clientWidth/2;
          if(e.clientX<mid) storyStep(-1); else storyStep(1);
        });
        var touchX=0;
        ov.addEventListener('touchstart',function(e){touchX=(e.touches&&e.touches[0]?e.touches[0].clientX:0)},{passive:true});
        ov.addEventListener('touchend',function(e){
          var x=(e.changedTouches&&e.changedTouches[0]?e.changedTouches[0].clientX:0);
          var dx=x-touchX;
          if(Math.abs(dx)<40)return;
          if(dx>0) storyStep(-1); else storyStep(1);
        },{passive:true});
      }
      if(!document.getElementById('sv-actions')){
        var act=document.createElement('div');
        act.className='sv-actions';act.id='sv-actions';
        ov.appendChild(act);
      }
      return ov;
    }
    function ensureStoryViewsSheet(){
      var sh=document.getElementById('story-views-sheet');
      if(sh)return sh;
      sh=document.createElement('div');
      sh.id='story-views-sheet';
      sh.innerHTML='<div class="svs-head"><strong>Stats</strong><button type="button" class="btn btn-ghost btn-sm" onclick="closeStoryViews()">Close</button></div><div class="svs-list" id="svs-list"></div>';
      document.body.appendChild(sh);
      return sh;
    }
    function ensureStoryComposer(){
      var ov=document.getElementById('story-composer');
      if(ov)return ov;
      ov=document.createElement('div');
      ov.id='story-composer';
      ov.innerHTML='<div class="sc-card">'
        +'<div class="sc-head"><strong>New Story</strong><button type="button" class="sv-close" onclick="closeStoryComposer()">×</button></div>'
        +'<p class="sc-sub">Live for 24 hours · free to publish · free to delete</p>'
        +'<div class="sc-preview" id="sc-preview"><span>Choose a photo</span></div>'
        +'<input type="file" id="story-file-input" accept="image/*" style="display:none"/>'
        +'<div class="sc-actions">'
        +'<button type="button" class="btn btn-secondary" onclick="document.getElementById(\'story-file-input\').click()">Choose photo</button>'
        +'<button type="button" class="btn btn-primary" id="sc-publish" disabled onclick="confirmPublishStory()">Publish Story</button>'
        +'</div></div>';
      document.body.appendChild(ov);
      var inp=document.getElementById('story-file-input');
      inp.addEventListener('change',function(){
        var f=inp.files&&inp.files[0];
        if(!f)return;
        window.__storyPendingFile=f;
        var prev=document.getElementById('sc-preview');
        var url='';
        try{url=URL.createObjectURL(f)}catch(e){}
        if(prev){
          if(/^image\//i.test(f.type||'')) prev.innerHTML='<img src="'+esc(url)+'" alt="Preview"/>';
          else prev.innerHTML='<video src="'+esc(url)+'" muted playsinline controls></video>';
        }
        var btn=document.getElementById('sc-publish');
        if(btn) btn.disabled=false;
      });
      return ov;
    }
    function closeStoryComposer(){
      var ov=document.getElementById('story-composer');
      if(ov) ov.classList.remove('on');
      window.__storyPendingFile=null;
      var inp=document.getElementById('story-file-input');
      if(inp) inp.value='';
      var btn=document.getElementById('sc-publish');
      if(btn) btn.disabled=true;
      var prev=document.getElementById('sc-preview');
      if(prev) prev.innerHTML='<span>Choose a photo</span>';
    }
    window.__storyQueue=[];
    window.__storyIdx=0;
    window.__storyTimer=null;
    function closeStoryViewer(){
      clearTimeout(window.__storyTimer);
      closeStoryViews();
      var ov=document.getElementById('story-viewer');
      if(ov){
        ov.classList.remove('on');
        var m=document.getElementById('sv-media');
        if(m){m.querySelectorAll('video').forEach(function(v){try{v.pause()}catch(e){}});m.innerHTML='';}
      }
    }
    function closeStoryViews(){
      var sh=document.getElementById('story-views-sheet');
      if(sh)sh.classList.remove('on');
    }
    function storyStep(dir){
      window.__storyIdx+=(dir||1);
      if(window.__storyIdx<0){window.__storyIdx=0;return}
      if(window.__storyIdx>=window.__storyQueue.length){closeStoryViewer();return}
      paintStoryFrame();
    }
    async function recordStoryView(story){
      if(!story||!story.id)return;
      try{
        var j=await storyApi('stories_view',{id:String(story.id),story_id:String(story.id)});
        if(j&&j.views!=null){
          story.views=j.views;
          (__storiesCache||[]).forEach(function(s){if(String(s.id)===String(story.id)) s.views=j.views});
          paintStoryActions(story);
        }
      }catch(e){}
    }
    function iOwnStory(story){
      if(!story)return false;
      if(story.is_owner||story.can_delete)return true;
      if(storyOwnerTokenFor(story.id))return true;
      try{
        if(typeof isSiteAdmin==='function'&&isSiteAdmin())return true;
      }catch(e){}
      try{
        var me=(currentUser&&currentUser.name)||'';
        if(me&&!isAnonymousAccountName(me)&&String(story.user||'').toLowerCase()===String(me).toLowerCase())return true;
        var anon=String(localStorage.getItem('rs_anon_id')||'');
        if(anon&&story.anon_id&&String(story.anon_id).toLowerCase()===anon.toLowerCase())return true;
      }catch(e){}
      return false;
    }
    function paintStoryActions(story){
      var box=document.getElementById('sv-actions');
      if(!box||!story)return;
      var liked=!!story.liked;
      var likeN=Number(story.likes||0)||0;
      var viewN=Number(story.views||0)||0;
      var owner=iOwnStory(story);
      var html='';
      html+='<button type="button" class="'+(liked?'on':'')+'" onclick="event.stopPropagation();toggleStoryLike(\''+String(story.id).replace(/'/g,'')+'\')">'+(liked?'♥':'♡')+' '+(likeN||'')+'</button>';
      html+='<button type="button" onclick="event.stopPropagation();">👁 '+viewN+'</button>';
      if(owner){
        html+='<button type="button" onclick="event.stopPropagation();openStoryViews(\''+String(story.id).replace(/'/g,'')+'\')">Stats</button>';
        html+='<button type="button" class="sv-del" onclick="event.stopPropagation();deleteStoryNow(\''+String(story.id).replace(/'/g,'')+'\')">Delete</button>';
      }
      box.innerHTML=html;
    }
    function paintStoryFrame(){
      clearTimeout(window.__storyTimer);
      closeStoryViews();
      var s=window.__storyQueue[window.__storyIdx];
      if(!s){closeStoryViewer();return}
      markStorySeen(s.user);
      recordStoryView(s);
      var ov=ensureStoryViewer();
      ov.classList.add('on');
      var prog=document.getElementById('sv-progress');
      if(prog){
        prog.innerHTML=window.__storyQueue.map(function(_,i){
          return '<div class="sv-bar"><i style="width:'+(i<window.__storyIdx?'100%':'0%')+'"></i></div>';
        }).join('');
      }
      var u=document.getElementById('sv-user');
      var a=document.getElementById('sv-ago');
      if(u)u.textContent='@'+(s.user||'anon');
      if(a)a.textContent=typeof ago==='function'?ago(s.at):'';
      var av=document.getElementById('sv-av');
      if(av){
        var avu=s.avatar_url||'';
        if(avu) av.innerHTML='<img src="'+esc(avu)+'" alt=""/>';
        else av.innerHTML='<span>'+esc(String(s.user||'?').charAt(0).toUpperCase())+'</span>';
      }
      paintStoryActions(s);
      var media=document.getElementById('sv-media');
      if(!media)return;
      media.innerHTML='';
      var mediaUrl=s.url||s.media_url||'';
      var dur=5000;
      if(typeof isVideoUrl==='function' && isVideoUrl(mediaUrl)){
        var v=document.createElement('video');
        v.src=mediaUrl;v.playsInline=true;v.setAttribute('playsinline','');v.autoplay=true;v.controls=false;v.muted=false;
        v.onloadedmetadata=function(){dur=Math.min(15000,Math.max(4000,(v.duration||5)*1000))};
        v.onended=function(){storyStep(1)};
        media.appendChild(v);
        v.play().catch(function(){v.muted=true;v.play().catch(function(){})});
      }else{
        var img=document.createElement('img');
        img.src=mediaUrl;img.alt='';
        media.appendChild(img);
      }
      requestAnimationFrame(function(){
        var bars=prog?prog.querySelectorAll('.sv-bar > i'):[];
        var cur=bars[window.__storyIdx];
        if(cur){
          cur.style.transition='none';cur.style.width='0%';
          requestAnimationFrame(function(){cur.style.transition='width '+dur+'ms linear';cur.style.width='100%'});
        }
      });
      window.__storyTimer=setTimeout(function(){storyStep(1)},dur);
    }
    function openStoryUser(user){
      var list=storiesForUser(user);
      if(!list.length){
        pullStoriesRemote(true).then(function(){
          var again=storiesForUser(user);
          if(!again.length){toast('No stories');return}
          window.__storyQueue=again;
          window.__storyIdx=0;
          paintStoryFrame();
        });
        return;
      }
      window.__storyQueue=list;
      window.__storyIdx=0;
      paintStoryFrame();
    }
    function openAddStory(){
      ensureStoryComposer().classList.add('on');
    }
    async function confirmPublishStory(){
      var file=window.__storyPendingFile;
      if(!file){toast('Choose a photo first');return}
      if(!confirm('Publish this Story? It will be public for exactly 24 hours.'))return;
      closeStoryComposer();
      await publishStoryFile(file);
    }
    async function publishStoryFile(file){
      if(!file)return;
      if(!/^image\//i.test(file.type||'') && !(typeof isVideoUrl==='function')){
        toast('Photos only for Stories');
        return;
      }
      if(file.size && file.size>12*1024*1024){toast('Max 12MB');return}
      toast('Uploading story…');
      try{await ensureAnonIdentity()}catch(e){}
      var url='';
      try{
        if(typeof uploadCfFile==='function') url=await uploadCfFile(file);
      }catch(e){console.warn('story upload',e)}
      if(!url){toast('Could not upload story');return}
      var avatar='';
      try{
        if(currentUser&&currentUser.avatar) avatar=String(currentUser.avatar);
      }catch(e){}
      try{
        var j=await storyApi('stories_publish',{media_url:url,url:url,avatar_url:avatar||undefined});
        if(j&&j.owner_token&&j.story&&j.story.id) rememberStoryOwnerToken(j.story.id, j.owner_token);
        await pullStoriesRemote(true);
        renderWallStories();
        try{
          var user=(j&&j.story&&j.story.user)||(currentUser&&currentUser.name)||'';
          if(user) paintProfileStoryRing('profile-av-wrap', user, true);
        }catch(e){}
        toast('Story live · 24h · free to delete anytime');
      }catch(e){
        toast((e&&e.message)||'Could not publish story');
      }
    }
    async function toggleStoryLike(id){
      var s=window.__storyQueue[window.__storyIdx];
      var liked=s&&String(s.id)===String(id)?!!s.liked:false;
      try{
        var j=await storyApi(liked?'stories_unlike':'stories_like',{id:String(id),story_id:String(id)});
        if(s&&String(s.id)===String(id)){
          s.liked=!!j.liked;
          s.likes=Number(j.likes||0)||0;
          paintStoryActions(s);
        }
        (__storiesCache||[]).forEach(function(x){
          if(String(x.id)===String(id)){x.liked=!!j.liked;x.likes=Number(j.likes||0)||0}
        });
      }catch(e){toast((e&&e.message)||'Like failed')}
    }
    function replyStoryDm(user){
      closeStoryViewer();
      if(!user){toast('No user');return}
      try{openChat(user)}catch(e){toast('Could not open chat')}
    }
    function openStoryViews(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s||!iOwnStory(s)){toast('Only you can see these stats');return}
      clearTimeout(window.__storyTimer);
      var sh=ensureStoryViewsSheet();
      var list=document.getElementById('svs-list');
      list.innerHTML='<div style="padding:8px 0;line-height:1.6"><div><b>Views</b> · '+(Number(s.views||0)||0)+'</div><div><b>Likes</b> · '+(Number(s.likes||0)||0)+'</div><div style="color:#9a9aa3;font-size:12px;margin-top:8px">Expires '+esc(s.expires_at?new Date(s.expires_at).toLocaleString():'in 24h')+'</div></div>';
      sh.classList.add('on');
    }
    async function deleteStoryNow(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s){toast('Story not found');return}
      if(!iOwnStory(s)){toast('Not your story');return}
      if(!confirm('Delete this story? Free · immediate · no Coins'))return;
      try{
        await storyApi('stories_delete',{
          id:String(id),
          story_id:String(id),
          owner_token:storyOwnerTokenFor(id)||undefined
        });
        __storiesCache=(__storiesCache||[]).filter(function(x){return String(x.id)!==String(id)});
        toast('Story deleted · free');
        closeStoryViewer();
        renderWallStories();
        try{
          var me=(currentUser&&currentUser.name)||(s.user||'');
          if(me) paintProfileStoryRing('profile-av-wrap', me, true);
        }catch(e){}
      }catch(e){
        toast((e&&e.message)||'Delete failed');
      }
    }
    window.renderWallStories=renderWallStories;
    window.openAddStory=openAddStory;
    window.openStoryUser=openStoryUser;
    window.closeStoryViewer=closeStoryViewer;
    window.closeStoryViews=closeStoryViews;
    window.closeStoryComposer=closeStoryComposer;
    window.confirmPublishStory=confirmPublishStory;
    window.storyStep=storyStep;
    window.toggleStoryLike=toggleStoryLike;
    window.replyStoryDm=replyStoryDm;
    window.openStoryViews=openStoryViews;
    window.deleteStoryNow=deleteStoryNow;
    window.paintProfileStoryRing=paintProfileStoryRing;
    window.fillHomeRandomStrip=fillHomeRandomStrip;
    window.pullStoriesRemote=pullStoriesRemote;


    function fillHomePostStrip(){
      var box=document.getElementById('home-post-strip');
      if(!box)return;
      var src=(normalFeedPosts||[]).concat(posts||[]).slice(0,6);
      if(!src.length){box.innerHTML='';return}
      box.innerHTML=src.map(function(p){
        var img='';
        try{img=(p.images&&p.images[0])||p.image||p.thumb||''; if(Array.isArray(img))img=img[0]||''}catch(e){}
        var title=String(p.title||p.user||'Post').slice(0,28);
        return '<button type="button" onclick="openDetail('+JSON.stringify(String(p.id))+')" style="border:0;padding:0;border-radius:12px;overflow:hidden;background:#141418;text-align:left;color:#fff"><div style="height:92px;background:#0c0c10 center/cover no-repeat" style="background-image:url('+String(img).replace(/"/g,'')+')"></div><div style="font-size:11px;padding:6px">@'+esc(p.user||'')+' · 👀 '+displayViews(p.views||0)+'</div></button>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('div[style*="height:92px"]'),function(d,i){
        var p=src[i]; if(!p)return;
        var img=(p.images&&p.images[0])||p.image||p.thumb||'';
        if(img)d.style.backgroundImage='url("'+String(img).replace(/"/g,'')+'")';
      });
    }
    function fillPrintVideos(){
      var box=document.getElementById('print-videos');
      if(!box)return;
      var src=(posts||[]).concat(normalFeedPosts||[]).concat(window.__videoCache||[]);
      var seen={};
      var list=src.filter(function(p){
        var u=String(p.user||'').toLowerCase();
        if(u.indexOf('mastersan')<0)return false;
        var vid=false;
        try{vid=(p.videos&&p.videos.length)||(p.video)||/video/i.test(String(p.type||''))||(p.tags||[]).some(function(t){return /video|print/i.test(t)})}catch(e){}
        if(!vid)return false;
        var id=String(p.id||'');
        if(seen[id])return false;
        seen[id]=1;
        return true;
      }).slice(0,12);
      box.innerHTML=list.length?list.map(function(p){
        var src='';
        try{
          src=(p.videos&&p.videos[0])||p.video||p.media_url||'';
          if(!src && p.images){
            src=(p.images||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||'';
          }
          if(!src && typeof isVideoUrl==='function' && isVideoUrl(p.image)) src=p.image;
        }catch(e){}
        var poster=p.poster||'';
        var player=src
          ? '<video controls playsinline webkit-playsinline preload="metadata" poster="'+esc(poster)+'" style="width:100%;border-radius:12px;background:#000;max-height:320px" src="'+esc(src)+'"></video>'
          : '<div style="padding:20px;text-align:center;color:#9a9aa3">Video loading…</div>';
        var raw=Number(p.views||0);
        var boost=1200+(typeof seedHash==='function'?seedHash(String(p.id))%1800:800);
        var shown=displayViews(raw)+boost;
        return '<div style="background:#141418;border:1px solid #2a2a32;border-radius:14px;color:#fff;padding:10px;margin-bottom:12px">'+player+'<div style="font-size:13px;font-weight:700;margin-top:8px">@'+esc(p.user||'')+' · '+esc(String(p.title||'Print video'))+'</div><div style="font-size:12px;color:#9a9aa3;margin-top:4px">👀 '+shown.toLocaleString()+' views</div></div>';
      }).join(''):'<div style="color:#9a9aa3;font-size:13px">Print videos from @MasterSan appear here.</div>';
    }
    window.fillHomePostStrip=fillHomePostStrip;
    window.fillPrintVideos=fillPrintVideos;
    /** Remove Spotlight pin board rows for one post id (does NOT delete the original post). */
    async function retirePinBoardNotifs(postId, opts){
      opts=opts||{};
      postId=String(postId||'').trim();
      if(!postId) return 0;
      var removed=0;
      try{
        var r=await fetchWithTimeout(CF_API+'/notifs?to=__PIN_BOARD__',{cache:'no-store'},4500);
        var j=await r.json().catch(function(){return{}});
        var list=(j&&j.notifs)||[];
        for(var i=0;i<list.length;i++){
          var n=list[i];
          if(!n||!n.id) continue;
          if(opts.onlyNotifId && String(n.id)!==String(opts.onlyNotifId)) continue;
          var data={};
          try{data=JSON.parse(n.message||'{}')}catch(e){data={}}
          var pid=String(data.id||n.post_id||'');
          if(pid!==postId && String(n.post_id||'')!==postId) continue;
          try{
            var dr=await fetchWithTimeout(CF_API+'/notifs/'+encodeURIComponent(String(n.id)),{method:'DELETE',cache:'no-store'},4000);
            if(dr&&dr.ok) removed++;
          }catch(e){}
        }
      }catch(e){}
      try{clearFeaturedForPost(postId)}catch(e){}
      if(!opts.skipDb){
        try{
          if(typeof sb!=='undefined' && sb){
            var key=/^\d+$/.test(postId)?Number(postId):postId;
            await sb.from('posts').update({featured_until:null}).eq('id', key);
          }
        }catch(e){}
      }
      return removed;
    }
    window.retirePinBoardNotifs=retirePinBoardNotifs;
    function retireExpiredSpotlightPin(postId, notifId){
      // Fire-and-forget: drop expired pin from CF board + clear featured flag. Keep the post.
      try{
        retirePinBoardNotifs(postId,{onlyNotifId:notifId||null}).then(function(){
          try{(window.__pinBoard||[]).length;renderPosts()}catch(e){}
        }).catch(function(){});
      }catch(e){}
    }
    async function loadPublicPins(){
      try{
        // CF /notifs can take 8s+ even on 200 — never block Spotlight/boot on it.
        var r=await fetchWithTimeout(CF_API+'/notifs?to=__PIN_BOARD__',{cache:'no-store'},4500);
        var j=await r.json().catch(function(){return{}});
        var list=(j&&j.notifs)||[];
        var out=[];
        var seen={};
        var nowMs=Date.now();
        function pushPinRow(row){
          if(!row||row.id==null)return;
          var id=String(row.id);
          if(!id||seen[id])return;
          if(typeof isDeletedId==='function' && isDeletedId(id))return;
          if(typeof isBlockedPinContent==='function' && isBlockedPinContent(row)){
            try{markDeleted(id)}catch(e){}
            return;
          }
          seen[id]=1;
          out.push(typeof hydratePinnedPost==='function'?hydratePinnedPost(row):row);
        }
        list.forEach(function(n){
          var data={};
          try{data=JSON.parse(n.message||'{}')}catch(e){}
          var id=data.id||n.post_id;
          var until=Number(data.until||0);
          if(!id)return;
          // Pin window ended → leave Spotlight permanently (delete pin notif only; keep original post).
          if(until>0 && until<=nowMs){
            try{retireExpiredSpotlightPin(String(id), n.id)}catch(e){}
            return;
          }
          if(until<=0)return;
          if(String(id)==='abc'||String(data.title||'').toLowerCase()==='test'||String(data.user||'')==='system')return;
          if(typeof isDeletedId==='function' && isDeletedId(id))return;
          var live=null;
          try{live=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
          var exp=0;
          try{exp=Number(data.expires)||0}catch(e){exp=0}
          if(!exp && live) exp=Number(live.expires)||0;
          try{
            var snapE=getFeaturedSnaps()[String(id)];
            if(snapE) exp=Math.max(exp, Number(snapE.expires)||0);
          }catch(e){}
          // Stale exposure timers must not poison Spotlight — treat past expires as pin-only (0).
          if(exp && exp<=Date.now()) exp=0;
          var row={
            id:id,user:data.user||(live&&live.user)||n.from_username||'anon',title:data.title||(live&&live.title)||'Pinned',
            desc:data.desc||(live&&live.desc)||'',image:data.image||(live&&live.image)||'',
            images:data.images||(live&&live.images)||(data.image?[data.image]:[]),
            featuredUntil:until,expires:exp,views:(live&&live.views)||Number(data.views)||0,likes:(live&&live.likes)||Number(data.likes)||0,
            tags:(live&&live.tags)||data.tags||[],created:(live&&live.created)||Date.now(),
            extensions:Math.max(Number(live&&live.extensions)||0, Number(data.extensions)||0),
            extendAmount:Number(live&&live.extendAmount)||Number(data.extendAmount)||360,
            pinSource:data.source||'',rouletteWon:!!(data.rouletteWon||data.source==='roulette'||data.badge==='roulette_won'),
            pinBadge:(data.badge||(data.source==='roulette'?'roulette_won':''))
          };
          if(row.rouletteWon){
            try{rememberRouletteWonPin(String(id), until, data)}catch(e){}
          }
          pushPinRow(row);
        });
        // Source of truth for everyone (admin + visitors): active Supabase featured_until rows.
        // CF D1 /posts is often empty, so Spotlight must not depend on CF post lookup or admin localStorage.
        try{
          if(typeof sb!=='undefined' && sb){
            var featCols='id,username,title,description,tags,image_url,created_at,expires_at,views,likes_count,extensions_count,extend_amount,featured_until';
            var featQ=await sb.from('posts').select(featCols).gt('featured_until', new Date().toISOString()).order('featured_until',{ascending:false}).limit(20);
            (featQ&&featQ.data||[]).forEach(function(row){
              if(!row||row.id==null)return;
              var until=row.featured_until?new Date(row.featured_until).getTime():0;
              if(!(until>nowMs))return;
              var imgs=[];
              try{
                if(typeof parseImages==='function') imgs=parseImages(row.image_url)||[];
                else if(row.image_url) imgs=[row.image_url];
              }catch(e){imgs=row.image_url?[row.image_url]:[]}
              var tags=row.tags||[];
              if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e2){tags=[]}}
              var exp=row.expires_at?new Date(row.expires_at).getTime():0;
              if(exp && exp<=nowMs) exp=0;
              pushPinRow({
                id:row.id,user:row.username||'anon',title:row.title||'Pinned',desc:row.description||'',
                image:imgs[0]||'',images:imgs,featuredUntil:until,expires:exp,
                views:Number(row.views)||0,likes:Number(row.likes_count)||0,tags:tags,
                created:row.created_at?new Date(row.created_at).getTime():Date.now(),
                extensions:Number(row.extensions_count)||0,extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(row,row.tags)}catch(e){n=Number(row.extend_amount)||0}return n>0?n:360})(),
                pinSource:'supabase'
              });
            });
          }
        }catch(e){}
        window.__pinBoard=out;
        try{renderPosts()}catch(e){}
      }catch(e){}
    }
    window.loadPublicPins=loadPublicPins;
    try{
      var snaps=JSON.parse(localStorage.getItem('rs_featured')||'{}')||{};
      Object.keys(snaps).forEach(function(k){
        var x=snaps[k]||{};
        if(k==='abc'||String(x.title||'').toLowerCase()==='test'||String(x.user||'')==='system') delete snaps[k];
      });
      localStorage.setItem('rs_featured', JSON.stringify(snaps));
    }catch(e){}
    try{loadPublicPins()}catch(e){}
    try{setTimeout(function(){try{purgeBlockedPins();renderPosts()}catch(e){}},400)}catch(e){}
    window.__homeStripPool=[];
    window.__homeStripShown=[];
    window.__homeStripTimer=null;
    function homeStripDayKey(){
      var d=new Date();
      return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function homeStripImgOf(p){
      if(!p)return '';
      var imgs=[];
      try{
        if(p.images&&p.images.length) imgs=imgs.concat(p.images);
        imgs=imgs.concat([p.image,p.poster,p.thumb_url,p.thumb,p.media_url]);
      }catch(e){}
      for(var k=0;k<imgs.length;k++){
        var u=String(imgs[k]||'').trim();
        if(!u)continue;
        if(/^data:/i.test(u) && u.length<40)continue;
        if(typeof isVideoUrl==='function' && isVideoUrl(u))continue;
        if(/\.(mp4|webm|mov|m3u8)(\?|$)/i.test(u))continue;
        if(/^https?:\/\//i.test(u) || u.indexOf('//')===0 || u.indexOf('data:image')===0) return u;
      }
      return '';
    }
    function collectHomeStripPool(){
      var src=[];
      try{if(window.__pinBoard&&window.__pinBoard.length) src=src.concat(window.__pinBoard)}catch(e){}
      try{
        var snaps=JSON.parse(localStorage.getItem('rs_featured_posts')||'{}')||{};
        Object.keys(snaps).forEach(function(k){
          var s=snaps[k]; if(!s)return;
          src.push({id:s.id||k,user:s.user,title:s.title,image:s.image,images:s.images||(s.image?[s.image]:[]),featuredUntil:s.featuredUntil||1,adminHot:true});
        });
      }catch(e){}
      try{
        var loc=JSON.parse(localStorage.getItem('rs_featured')||'{}')||{};
        Object.keys(loc).forEach(function(k){
          var until=Number(loc[k]&&loc[k].until!=null?loc[k].until:loc[k])||0;
          if(until && until<Date.now())return;
          var p=typeof findPostAnywhere==='function'?findPostAnywhere(k):null;
          if(p) src.push(Object.assign({},p,{featuredUntil:until||p.featuredUntil||1}));
        });
      }catch(e){}
      src=src.concat(posts||[]).concat(normalFeedPosts||[]);
      var seen={}, list=[];
      src.forEach(function(p){
        if(!p||p.id==null||seen[String(p.id)])return;
        if(typeof isDeletedId==='function' && isDeletedId(p.id))return;
        if(typeof isVideoPost==='function' && isVideoPost(p))return;
        var img=homeStripImgOf(p);
        if(!img)return;
        seen[String(p.id)]=1;
        var pinned=false;
        try{pinned=(typeof postFeaturedUntil==='function'?postFeaturedUntil(p):Number(p.featuredUntil||0))>Date.now()}catch(e){pinned=Number(p.featuredUntil||0)>Date.now()}
        list.push({
          id:p.id,
          img:img,
          title:p.title||'',
          user:p.user||'',
          pinned:!!pinned,
          hot:typeof isAdminHot==='function'?isAdminHot(p):false,
          eng:typeof postEngagementScore==='function'?postEngagementScore(p):0,
          created:Number(p.created||0)||0
        });
      });
      list.sort(function(a,b){
        if((b.pinned?1:0)!==(a.pinned?1:0)) return (b.pinned?1:0)-(a.pinned?1:0);
        if((b.hot?1:0)!==(a.hot?1:0)) return (b.hot?1:0)-(a.hot?1:0);
        if((b.eng||0)!==(a.eng||0)) return (b.eng||0)-(a.eng||0);
        return (b.created||0)-(a.created||0);
      });
      window.__homeStripPool=list;
      return list;
    }
    function loadHomeStripDay(){
      try{
        var raw=JSON.parse(localStorage.getItem('rs_home_strip_day')||'null');
        if(raw&&raw.day===homeStripDayKey()&&Array.isArray(raw.ids)&&raw.ids.length) return raw;
      }catch(e){}
      return null;
    }
    function saveHomeStripDay(ids, items){
      try{
        localStorage.setItem('rs_home_strip_day', JSON.stringify({
          day:homeStripDayKey(),
          ids:(ids||[]).map(String).slice(0,5),
          items:(items||[]).slice(0,5).map(function(p){
            return {id:p.id,img:p.img,title:p.title||'',user:p.user||''};
          }),
          at:Date.now()
        }));
      }catch(e){}
    }
    function daySeededPick(pool, n){
      n=n||5;
      var arr=pool.slice();
      var seed=0;
      var key=homeStripDayKey();
      for(var i=0;i<key.length;i++) seed=(seed*33+key.charCodeAt(i))>>>0;
      // Deterministic shuffle for the calendar day
      for(var i=arr.length-1;i>0;i--){
        seed=(seed*1664525+1013904223)>>>0;
        var j=seed%(i+1);
        var t=arr[i]; arr[i]=arr[j]; arr[j]=t;
      }
      // Keep pinned/HOT near the front after seeded mix of the top candidates
      var top=pool.slice(0, Math.min(24, pool.length));
      var picked=[], used={};
      // First lock any currently featured pins (up to 5)
      top.forEach(function(p){
        if(picked.length>=n)return;
        if(!p.pinned&&!p.hot)return;
        if(used[String(p.id)])return;
        used[String(p.id)]=1; picked.push(p);
      });
      arr.forEach(function(p){
        if(picked.length>=n)return;
        if(used[String(p.id)])return;
        used[String(p.id)]=1; picked.push(p);
      });
      return picked.slice(0,n);
    }
    function resolveHomeStripFive(){
      var pool=collectHomeStripPool();
      var saved=loadHomeStripDay();
      var byId={};
      pool.forEach(function(p){byId[String(p.id)]=p});
      if(saved&&saved.ids&&saved.ids.length){
        var kept=[];
        saved.ids.forEach(function(id){
          if(kept.length>=5)return;
          var live=byId[String(id)];
          if(live&&live.img){kept.push(live);return}
          // Keep cached image for the day even if post dropped from memory
          var cached=(saved.items||[]).filter(function(x){return String(x.id)===String(id)})[0];
          if(cached&&cached.img) kept.push({id:cached.id,img:cached.img,title:cached.title||'',user:cached.user||''});
        });
        if(kept.length<5){
          pool.forEach(function(p){
            if(kept.length>=5)return;
            if(kept.some(function(x){return String(x.id)===String(p.id)}))return;
            kept.push(p);
          });
        }
        if(kept.length){
          saveHomeStripDay(kept.map(function(p){return p.id}), kept);
          return kept.slice(0,5);
        }
      }
      var picked=daySeededPick(pool, 5);
      if(picked.length) saveHomeStripDay(picked.map(function(p){return p.id}), picked);
      return picked;
    }
    function paintHomeStripCards(list){
      var box=document.getElementById('home-random-strip');
      if(!box)return;
      if(!list||!list.length){
        // Do not wipe a good strip if pool is temporarily empty during load
        if(box.querySelector('.home-strip-card')) return;
        box.innerHTML='';
        return;
      }
      var sig=list.map(function(p){return String(p.id)+':'+(p.img||'')}).join('|');
      if(box.getAttribute('data-strip-sig')===sig && box.querySelectorAll('.home-strip-card').length===list.length){
        window.__homeStripShown=list.map(function(p){return String(p.id)});
        return;
      }
      box.setAttribute('role','list');
      box.setAttribute('data-strip-sig',sig);
      box.setAttribute('data-strip-day',homeStripDayKey());
      box.innerHTML=list.map(function(p){
        var pid=String(p.id).replace(/"/g,'');
        return '<button type="button" class="home-strip-card" role="listitem" data-pid="'+pid+'" data-home-strip="1" aria-label="Open post" onclick="event.preventDefault();event.stopPropagation();openDetail('+jsId(p.id)+')"><img src="'+esc(p.img)+'" alt="'+(p.title?esc(String(p.title).slice(0,40)):'Post')+'" loading="lazy" decoding="async" draggable="false" onerror="this.closest(\'.home-strip-card\')&&this.closest(\'.home-strip-card\').classList.add(\'is-broken\')"/></button>';
      }).join('');
      window.__homeStripShown=list.map(function(p){return String(p.id)});
    }
    function fillHomeRandomStrip(){
      // Stories carousel under the logo (replaces the old fixed 5 random photos).
      if(window.__homeStripTimer){try{clearInterval(window.__homeStripTimer)}catch(e){} window.__homeStripTimer=null}
      try{renderWallStories()}catch(e){}
    }
    window.fillHomeRandomStrip=fillHomeRandomStrip;
    window.resolveHomeStripFive=resolveHomeStripFive;
    try{fillHomeRandomStrip()}catch(e){}
    try{setTimeout(fillHomeRandomStrip,1200)}catch(e){}


    try{fillHomePostStrip()}catch(e){}
    try{setTimeout(fillHomePostStrip,1200)}catch(e){}
    try{setTimeout(fillHomeRandomStrip,2500)}catch(e){}
    try{setTimeout(fillHomeRandomStrip,6000)}catch(e){}
    function findPostAnywhere(id){
      // Keep video caches so GoonTok / Videos Hot and detail lookup never miss.
      id=String(id||'');
      if(typeof isDeletedId==='function' && isDeletedId(id)) return null;
      var pools=[window.__videoCache||[], posts||[], normalFeedPosts||[]];
      try{pools.push(JSON.parse(localStorage.getItem('rs_videos')||'[]')||[])}catch(e){}
      for(var i=0;i<pools.length;i++){
        for(var j=0;j<(pools[i]||[]).length;j++){
          if(String(pools[i][j]&&pools[i][j].id)===id){
            if(typeof isDeletedId==='function' && isDeletedId(id)) return null;
            return pools[i][j];
          }
        }
      }
      return null;
    }
    function rememberFeedPost(post){
      if(!post||post.id==null)return post;
      var id=String(post.id);
      // Never let a fresh server row (views:0 / likes:0) wipe a higher live / local total.
      try{
        post.views=typeof mergeViewsValue==='function'
          ? mergeViewsValue(id, post.views)
          : Math.max(Number(post.views)||0, typeof knownViews==='function'?knownViews(id):0);
      }catch(e){}
      var i=(posts||[]).findIndex(function(p){return String(p.id)===id});
      try{
        post.likes=typeof mergeLikesValue==='function'
          ? mergeLikesValue(id, post.likes)
          : Math.max(Number(post.likes)||0, typeof knownLikes==='function'?knownLikes(id):0);
        var locReact=null;
        try{locReact=(readLocalReactionsMap()[id])||null}catch(e){}
        var prevReact=(i>=0&&posts[i])?posts[i].reactions:null;
        post.reactions=mergeReactionsMaps(post.reactions, locReact, prevReact);
        post.likedBy=mergeLikedByLists(post.likedBy, Object.keys(post.reactions||{}));
      }catch(e){}
      if(i>=0){
        var merged=Object.assign({},posts[i],post);
        merged.views=Math.max(Number(posts[i].views)||0, Number(post.views)||0);
        merged.likes=Math.max(Number(posts[i].likes)||0, Number(post.likes)||0);
        merged.reactions=mergeReactionsMaps(posts[i].reactions, post.reactions);
        merged.likedBy=mergeLikedByLists(posts[i].likedBy, post.likedBy, Object.keys(merged.reactions||{}));
        posts[i]=merged;
        post=merged;
      } else {
        posts=posts||[];
        posts.unshift(post);
      }
      if(typeof normalFeedPosts!=='undefined'){
        var j=normalFeedPosts.findIndex(function(p){return String(p.id)===id});
        if(j>=0){
          var mergedN=Object.assign({},normalFeedPosts[j],post);
          mergedN.views=Math.max(Number(normalFeedPosts[j].views)||0, Number(post.views)||0);
          mergedN.likes=Math.max(Number(normalFeedPosts[j].likes)||0, Number(post.likes)||0);
          mergedN.reactions=mergeReactionsMaps(normalFeedPosts[j].reactions, post.reactions);
          mergedN.likedBy=mergeLikedByLists(normalFeedPosts[j].likedBy, post.likedBy, Object.keys(mergedN.reactions||{}));
          normalFeedPosts[j]=mergedN;
          // Same object in feed + wall pools so bumpViews / detail stay aligned.
          if(i>=0) posts[i]=mergedN;
          post=mergedN;
        }
      }
      return post;
    }
    async function ensureFeedPost(id){
      id=String(id||'').trim();
      if(!id)return null;
      if(typeof isDeletedId==='function' && isDeletedId(id)) return null;
      // Always re-check the server for permalink opens — never trust only local caches
      // after a delete (another tab/device may have removed it).
      var urls=[CF_API+'/posts/'+encodeURIComponent(id), CF_API+'/feed?id='+encodeURIComponent(id)+'&limit=1'];
      var remote=null;
      for(var i=0;i<urls.length;i++){
        try{
          // Timed fetch so search/detail navigation never hangs on "Opening…" forever.
          var r0=await fetchWithTimeout(urls[i],{cache:'no-store'},5500);
          if(!r0.ok) continue;
          var j0=await r0.json();
          var r=(j0&&j0.post)||(j0&&j0.posts&&j0.posts[0])||j0;
          if(r&&r.id){
            var mapped=cfRowToFeed(r);
            if(mapped){
              // Never invent a timer for videos / permanent posts — pinning must not create expiry.
              try{
                var isVid=!!(mapped._kind==='video'||mapped.media_type==='video'||(typeof isVideoPost==='function'&&isVideoPost(mapped)));
                if(isVid){ mapped.expires=0; }
              }catch(e){}
              remote=rememberFeedPost(mapped);
              break;
            }
          }
        }catch(e){console.warn('post lookup',e)}
      }
      try{
        if(typeof sb!=='undefined' && sb){
          var q=await sbQueryTimeout(sb.from('posts').select('*').eq('id', id).maybeSingle(),7000,{data:null,error:{message:'timeout'}});
          if(q&&q.data&&q.data.id){
            var mapped2=cfRowToFeed(q.data);
            if(mapped2){
              try{
                var isVid2=!!(mapped2._kind==='video'||mapped2.media_type==='video'||(typeof isVideoPost==='function'&&isVideoPost(mapped2)));
                if(isVid2){ mapped2.expires=0; }
              }catch(e){}
              return rememberFeedPost(mapped2);
            }
          }
          // Confirmed missing from Supabase and no CF hit → tombstone locally.
          if(q && !q.error && !q.data && !remote){
            try{markDeleted(id)}catch(e){}
            try{purgePostEverywhere(id)}catch(e){}
            return null;
          }
        }
      }catch(e){console.warn('supabase post lookup',e)}
      if(remote) return remote;
      // Fall back to local pools only if server lookups failed (offline) — never if tombstoned.
      if(typeof isDeletedId==='function' && isDeletedId(id)) return null;
      var local=findPostAnywhere(id);
      if(local) return rememberFeedPost(local);
      return null;
    }
    if(!window.__fastTapBound){
      window.__fastTapBound=true;
      var sx=0,sy=0,st=0,pressCard=null,armedExt=null;
      function tapPoint(e){
        if(e.changedTouches&&e.changedTouches[0]) return e.changedTouches[0];
        return e;
      }
      function clearPress(){
        try{if(pressCard){pressCard.classList.remove('is-pressing');pressCard=null}}catch(e){}
      }
      function clearArming(){
        try{if(armedExt){armedExt.classList.remove('is-arming');armedExt=null}}catch(e){}
      }
      function extendIdFromEl(ext){
        if(!ext) return '';
        var art=ext.closest('[data-pid],[data-normal-post-id],[data-gid]');
        return ext.getAttribute('data-nf-id')||ext.getAttribute('data-pid')||(art&&(art.getAttribute('data-pid')||art.getAttribute('data-normal-post-id')||art.getAttribute('data-gid')))||'';
      }
      function fireExtendFromEl(ext, e){
        if(!ext) return false;
        var cooling=!!(ext.disabled || ext.classList.contains('is-cooling') || ext.getAttribute('aria-disabled')==='true');
        try{
          if(e){
            // Keep pointerdown passive for Chrome scroll — only cancel on pointerup/click.
            var et=e.type||'';
            if(et!=='pointerdown' && et!=='touchstart'){
              e.preventDefault();
              e.stopPropagation();
              if(typeof e.stopImmediatePropagation==='function') e.stopImmediatePropagation();
            }else{
              e.stopPropagation();
            }
          }
        }catch(err){}
        clearPress();
        window.__blockFeedTap=Date.now()+800;
        window.__suppressDetailOpen=Date.now()+800;
        window.__suppressModalClose=Date.now()+900;
        if(cooling) return true;
        try{ext.classList.add('is-arming');armedExt=ext}catch(err2){}
        var id=extendIdFromEl(ext);
        if(id && typeof openExtend==='function') openExtend(id);
        // Clear arming after modal paint; keep class brief for visual feedback.
        setTimeout(clearArming, 180);
        return true;
      }
      function openCardFromEvent(e){
        // Only a short debounce after a successful open / carousel swipe.
        // __suppressAutoOpenPost is for automatic hash reopening — never block real taps.
        if(window.__blockFeedTap && Date.now()<window.__blockFeedTap) return false;
        var t=tapPoint(e);
        if(!t)return false;
        // Scroll/drag cancel — including Extend/Like/Hot. A vertical swipe must never
        // fire actions just because the finger lifted over a button.
        var movedFar=Math.abs((t.clientX||0)-sx)>14||Math.abs((t.clientY||0)-sy)>14;
        if(movedFar || (typeof rsTapWasScroll==='function' && rsTapWasScroll())){
          clearPress();
          clearArming();
          return false;
        }
        var el=e.target||((typeof document.elementFromPoint==='function' && t.clientX!=null)?document.elementFromPoint(t.clientX,t.clientY):null);
        if(!el||!el.closest)return false;
        // Action buttons first — intentional taps only (scroll already cancelled above).
        var ext=el.closest('.btn-extend,.gt-ext,.gt-keep,.dx-ext,[data-nf-act="extend"]');
        if(ext) return fireExtendFromEl(ext, e);
        var like=el.closest('.btn-like,[data-nf-act="picker"],[data-nf-act="react"]');
        if(like){
          var artL=like.closest('[data-pid],[data-normal-post-id],[data-gid]');
          var idL=artL&&(artL.getAttribute('data-pid')||artL.getAttribute('data-normal-post-id')||artL.getAttribute('data-gid'));
          if(idL){
            try{e.preventDefault();e.stopPropagation()}catch(err){}
            clearPress();
            var em=like.getAttribute('data-nf-emoji');
            if(em && typeof setReaction==='function') setReaction(idL,em);
            else quickLike(idL,e);
            return true;
          }
        }
        var hotHit=el.closest('.btn-hot,.gt-hot,[data-nf-act="hot"]');
        if(hotHit){
          var artH=hotHit.closest('[data-pid],[data-normal-post-id],[data-gid]');
          var idH=hotHit.getAttribute('data-nf-id')||(artH&&(artH.getAttribute('data-pid')||artH.getAttribute('data-normal-post-id')||artH.getAttribute('data-gid')));
          if(idH){
            try{e.preventDefault();e.stopPropagation()}catch(err){}
            clearPress();
            if(hotHit.classList.contains('gt-hot')||hotHit.closest('.gt-slide')) hotBumpGoonTok(idH);
            else hotBumpWall(idH,{allowAnon:true});
            return true;
          }
        }
        // iOS long-press / slow lifts used to exceed 500ms and silently drop the open.
        if(st && Date.now()-st>1100)return false;
        if(Math.abs((t.clientX||0)-sx)>40||Math.abs((t.clientY||0)-sy)>40)return false;
        // Video player shell owns the tap (Play) — do not steal it for openDetail.
        if(el.closest('.lazy-video,.lv-player,.lv-play')) return false;
        // Never treat GoonTok swipe / nav chrome as an accidental open.
        // Note: .gt-keep / .gt-ext / .dx-ext already handled above — not excluded here.
        if(el.closest('.modal-bg,.bottom-nav,.nav-row,.feed-float-switch,#feed-float-switch,.gt-rail,.gt-top,.gt-scroller,.gt-slide,.feat-dots,.feat-nav,.feat-prev,.feat-next,.dx-actions,.dx-thumbs,.dx-nav,input,textarea,a,#react-picker,#need-coins-modal,#soft-pay-modal,#boost-modal,#lightbox,.tasks-entry,.wall-filter-bar,.wall-sort-bar,.wall-quick-actions,.wall-filter-chip,.wall-sort-chip,#wall-roulette-cta,#wall-tasks-cta,.wall-head,#btn-create-normal-post-explore,.entry-ico,.gender-filter,#feed-gender-filter,#feed-gender-row,.gender-btn,.feed-sort-row,.feed-search-wrap'))return false;
        // Spotlight: open on tap, but ignore right after a horizontal swipe.
        if(el.closest('.feat-carousel,#feat-carousel,.feat-slide') && window.__featSwipeUntil && Date.now()<window.__featSwipeUntil) return false;
        // Wall / Explore explicit open targets must react on first pointerup (not wait for delayed click).
        var nfOpen=el.closest('[data-nf-act="open"],[data-nf-act="comment"]');
        if(nfOpen){
          var nfId=nfOpen.getAttribute('data-nf-id');
          if(nfId){
            try{e.preventDefault();e.stopPropagation()}catch(err){}
            clearPress();
            window.__blockFeedTap=Date.now()+280;
            openDetail(nfId, nfOpen.getAttribute('data-nf-act')==='comment');
            return true;
          }
        }
        var homeStrip=el.closest('#home-random-strip [data-pid],#home-post-strip [data-pid],.home-strip-card');
        if(homeStrip){
          var hid=homeStrip.getAttribute('data-pid')||(homeStrip.closest('[data-pid]')&&homeStrip.closest('[data-pid]').getAttribute('data-pid'));
          if(hid){try{e.preventDefault();e.stopPropagation()}catch(err){} clearPress(); openDetail(hid); return true;}
        }
        if(el.closest('.post-actions button,.normal-feed-post-actions button,.normal-feed-reacts,.react-bar,.cmt-in,.id-archive-actions'))return false;
        if(el.closest('button.btn-like,button.btn-extend,button.btn-secondary,button.btn-hot,button.btn-ghost,button.gt-act,[data-nf-act="extend"]'))return false;
        if(window.__suppressDetailOpen && Date.now()<window.__suppressDetailOpen) return false;
        // Only real post cards — never bare [data-pid] (chips / counters / nested wrappers).
        var card=el.closest('article.post,article.normal-feed-post,article.id-archive-card,.home-strip-card,.normal-feed-post');
        if(!card)return false;
        var id2=card.getAttribute('data-pid')||card.getAttribute('data-normal-post-id')||card.getAttribute('data-gid');
        if(!id2)return false;
        try{e.preventDefault();e.stopPropagation();}catch(err){}
        clearPress();
        window.__blockFeedTap=Date.now()+280;
        openDetail(id2);
        return true;
      }
      document.addEventListener('pointerdown',function(e){
        sx=e.clientX||0;sy=e.clientY||0;st=Date.now();
        try{
          clearPress();
          clearArming();
          var el=e.target;
          // Immediate visual feedback on Extend press (do not open yet — avoid scroll-false-opens).
          var ext=el&&el.closest&&el.closest('.btn-extend,.gt-ext,.gt-keep,.dx-ext,[data-nf-act="extend"]');
          if(ext && !(ext.disabled || ext.classList.contains('is-cooling'))){
            try{ext.classList.add('is-arming');armedExt=ext}catch(errA){}
            return;
          }
          pressCard=el&&el.closest&&el.closest('article.post,article.normal-feed-post,article.id-archive-card,.home-strip-card');
          if(pressCard) pressCard.classList.add('is-pressing');
        }catch(err){}
      },{passive:true,capture:true});
      document.addEventListener('touchstart',function(e){
        var t=e.changedTouches&&e.changedTouches[0];
        if(!t)return;
        sx=t.clientX;sy=t.clientY;st=Date.now();
      },{passive:true});
      document.addEventListener('pointerup',function(e){
        if(e.pointerType==='mouse' && e.button!==0){clearArming();return}
        // Chrome: skip heavy card-open work when the lift is not on a feed surface.
        try{
          var t0=e.target;
          if(t0&&t0.closest&&!t0.closest('article.post,article.normal-feed-post,article.id-archive-card,.home-strip-card,.btn-extend,.btn-like,.btn-hot,.gt-ext,.gt-keep,.dx-ext,[data-nf-act],#posts-container,#explore-normal-posts,#normal-feed-posts,#extended-panel-posts,#featured-slot,#home-random-strip,#home-post-strip')){
            clearPress();
            clearArming();
            return;
          }
        }catch(err){}
        openCardFromEvent(e);
        clearPress();
      },{passive:false,capture:true});
      document.addEventListener('pointercancel',function(){clearPress();clearArming()},{passive:true});
      document.addEventListener('click',function(e){
        var el=e.target;
        if(!el||!el.closest)return;
        // Extend owns its click — never treat it as a card open.
        if(el.closest('.btn-extend,.gt-ext,.gt-keep,.dx-ext,[data-nf-act="extend"]')) return;
        // Ghost click after Extend: suppress card opens AND modal-backdrop dismiss.
        if(window.__suppressModalClose && Date.now()<window.__suppressModalClose){
          if(el===document.getElementById('extend-modal') || (el.id==='extend-modal') || (el.classList&&el.classList.contains('modal-bg')&&el.id==='extend-modal')){
            try{e.preventDefault();e.stopPropagation()}catch(err){}
            return;
          }
        }
        if(window.__suppressDetailOpen && Date.now()<window.__suppressDetailOpen){
          var ghostCard=el.closest('article.post,article.normal-feed-post,article.id-archive-card,.post-h,.post-b,.post-media,[data-nf-act="open"]');
          if(ghostCard && !el.closest('button,.btn,.react-bar,.post-actions,.normal-feed-post-actions,.dx-actions,input,textarea,a,.bottom-nav,.nav-row,#extend-modal .modal,#btn-confirm-ext,#btn-cancel-ext')){
            try{e.preventDefault();e.stopPropagation()}catch(err){}
            return;
          }
        }
        if(el.closest('button,.btn,.react-bar,.post-actions,.normal-feed-post-actions,.dx-actions,input,textarea,a,.bottom-nav,.nav-row'))return;
        var card=el.closest('article.post,article.normal-feed-post,article.id-archive-card');
        if(!card)return;
        if(card.closest('.feat-carousel,#feat-carousel,.feat-slide') && window.__featSwipeUntil && Date.now()<window.__featSwipeUntil) return;
        var id2=card.getAttribute('data-pid')||card.getAttribute('data-normal-post-id');
        if(!id2)return;
        if(window.__openDetailLock && window.__openDetailLock.id===String(id2) && Date.now()-window.__openDetailLock.t<900){
          e.preventDefault();
          e.stopPropagation();
        }
      },true);
    }
    if(!window.__nfClickBound){
      window.__nfClickBound=true;
      document.addEventListener('click',function(ev){
        var el=ev.target;
        if(!el||!el.closest)return;
        var hit=el.closest('[data-nf-act]');
        if(!hit)return;
        // Ignore synthetic clicks that follow a scroll gesture on iPhone.
        if(typeof rsTapWasScroll==='function' && rsTapWasScroll()){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        if(typeof ev.stopImmediatePropagation==='function') ev.stopImmediatePropagation();
        var act=hit.getAttribute('data-nf-act');
        var id=hit.getAttribute('data-nf-id');
        var emoji=hit.getAttribute('data-nf-emoji')||'';
        if(!id)return;
        if(act==='play'){
          var box=hit.querySelector('.lazy-video')||hit;
          if(typeof activateLazyVideo==='function')activateLazyVideo(box);
          return;
        }
        if(act==='extend'){
          window.__blockFeedTap=Date.now()+800;
          window.__suppressDetailOpen=Date.now()+800;
          window.__suppressModalClose=Date.now()+900;
          try{hit.classList.add('is-arming');setTimeout(function(){try{hit.classList.remove('is-arming')}catch(e){}},180)}catch(eArm){}
          if(typeof openExtend==='function') openExtend(id);
          return;
        }
        if(act==='open'||act==='comment'){
          if(window.__suppressDetailOpen && Date.now()<window.__suppressDetailOpen && act==='open') return;
          openDetail(id, act==='comment');
        } else         if(act==='delete'){
          window.__removePostId=id;
          if(typeof openRemove==='function') openRemove(id);
          return;
        } else if(act==='dl'){
          if(typeof downloadPost==='function') downloadPost(id);
          return;
        } else if(act==='save'){
          Promise.resolve(ensureFeedPost(id)).then(function(p){
            if(!p){toast('Post not found');return;}
            toggleSave(p.id);
          });
        } else if(act==='picker'){
          Promise.resolve(ensureFeedPost(id)).then(function(p){
            if(!p){toast('Post not found');return;}
            openReact(p.id, ev);
          });
        } else if(act==='react'){
          Promise.resolve(ensureFeedPost(id)).then(function(p){
            if(!p){toast('Post not found');return;}
            reactFromFeed(p.id, emoji);
          });
        } else if(act==='hot'){
          // Guests + timed videos can Hot; hotBumpWall decides via isVideo / skipTimer.
          hotBumpWall(id,{allowAnon:true});
        }
      }, true);
    }

    function pigOffIds(){
      try{return JSON.parse(localStorage.getItem('rs_pig_off')||'[]')||[]}catch(e){return[]}
    }
    function isFeedTimerPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('generated_id')>=0||tg.indexOf('generated_pea')>=0||tg.indexOf('idcard')>=0||tg.indexOf('pea')>=0) return false;
      if(tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0||tg.indexOf('normal_feed')>=0) return false;
      if(tg.indexOf('roulette')>=0||tg.indexOf('roulette_task')>=0||tg.indexOf('video')>=0) return false;
      if(typeof isRouletteWallPost==='function' && isRouletteWallPost(p)) return false;
      if(typeof isVideoPost==='function' && isVideoPost(p)) return false;
      var title=String(p.title||'').toLowerCase();
      if(title==='photo'||title==='status'||title==='wall post'||title.indexOf('published id')>=0||title.indexOf('published pea')>=0||title.indexOf('roulette')>=0) return false;
      var exp=Number(p.expires||0);
      if(!exp||!isFinite(exp)) return false;
      var now=Date.now();
      return exp>now-2*24*3600*1000 && exp<now+60*24*3600*1000;
    }
    function pickPigOfDay(){
      var off=pigOffIds().map(String);
      var start=Date.now()-24*60*60*1000;
      var pool=(normalFeedPosts||[]).filter(function(p){
        if(!p||off.indexOf(String(p.id))>=0)return false;
        if(isFeedTimerPost(p)) return false;
        var created=Number(p.created||0);
        if(!created || created<start) return false;
        if(typeof isDeletedId==='function' && isDeletedId(p.id))return false;
        if(typeof isVideoPost==='function' && isVideoPost(p)) return false;
        var imgs=(p.images&&p.images.length)?p.images:parseImages(p.image||p.image_url||'');
        if(!imgs || !imgs[0]) return false;
        if(typeof isVideoUrl==='function' && isVideoUrl(imgs[0])) return false;
        return true;
      });
      if(!pool.length){
        start=Date.now()-7*24*60*60*1000;
        pool=(normalFeedPosts||[]).filter(function(p){
          if(!p||off.indexOf(String(p.id))>=0)return false;
          if(isFeedTimerPost(p)) return false;
          if(typeof isDeletedId==='function' && isDeletedId(p.id))return false;
          if(typeof isVideoPost==='function' && isVideoPost(p)) return false;
          var created=Number(p.created||0);
          if(!created || created<start) return false;
          var imgs=(p.images&&p.images.length)?p.images:parseImages(p.image||p.image_url||'');
          if(!imgs || !imgs[0]) return false;
          if(typeof isVideoUrl==='function' && isVideoUrl(imgs[0])) return false;
          return true;
        });
      }
      if(!pool.length) return null;
      pool.sort(function(a,b){
        var lb=Number(b.likes||0)-Number(a.likes||0);
        if(lb) return lb;
        return Number(b.views||0)-Number(a.views||0);
      });
      return pool[0];
    }
    function renderPigOfDay(){
      var box=document.getElementById('pig-of-day');
      if(!box)return;
      var p=pickPigOfDay();
      if(!p){
        box.innerHTML='<div style="background:var(--elev);border:1px solid var(--border);border-radius:16px;padding:14px;text-align:center;color:var(--muted);font-size:13px">No loser yet. Most liked post from the last 24 hours shows here.</div>';
        return;
      }
      var imgs=(p.images&&p.images.length)?p.images:parseImages(p.image||p.image_url||'');
      var src=imgs[0]||'';
      var id=String(p.id).replace(/'/g,'');
      box.innerHTML='<div style="background:linear-gradient(180deg,rgba(124,58,237,.22),rgba(10,10,12,.95));border:1px solid rgba(124,58,237,.45);border-radius:18px;overflow:hidden">'
        +'<div style="padding:10px 14px 6px;display:flex;justify-content:space-between;align-items:center">'
        +'<strong style="font-size:13px;letter-spacing:.6px;text-transform:uppercase;color:#ede9fe">Loser of the day</strong>'
        +'<span style="font-size:11px;color:var(--muted)">24h</span></div>'
        +'<div style="padding:0 14px 8px;font-size:11px;color:var(--muted);line-height:1.35">Most liked photo from the last 24 hours. Updates every 24 hours.</div>'
        +(src?'<img src="'+feedThumb(src,640)+'" data-orig="'+src+'" alt="" decoding="async" style="width:100%;max-height:320px;object-fit:cover;display:block" onerror="this.onerror=null;if(this.dataset.orig)this.src=this.dataset.orig"/>':'')
        +'<div style="padding:12px 14px 14px">'
        +'<div style="font-weight:800;color:var(--orange)">@'+esc(p.user||'')+'</div>'
        +'<div style="font-size:13px;margin:4px 0 10px">'+esc((p.title||'').slice(0,80))+'</div>'
        +'<div style="font-size:12px;color:var(--muted);margin-bottom:10px">❤️ '+(p.likes||0)+' · 👀 '+displayViews(p.views||0)+'</div>'
        +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">'
        +'<button class="btn btn-secondary" type="button" onclick="openReact(\''+id+'\',event)">❤️ Like</button>'
        +'<button class="btn btn-primary" type="button" onclick="openDetail(\''+id+'\',true)">💬 Comment</button>'
        +'<button class="btn btn-secondary" type="button" onclick="downloadPost(\''+id+'\')">⬇️ Download</button>'
        +'<button class="btn btn-secondary" type="button" onclick="sharePost(\''+id+'\')">📤 Share</button>'
        +'</div>'
        +'</div></div>';
    }
    async function payPigOff(id){
      var FEATURE_URL=(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan/item/13E99487-F711-43D2-9845-BEF75A3F8CCB');
      try{window.open(FEATURE_URL,'_blank')}catch(e){}
      try{
        await notifyAdminPayment({
          kind:'pig_off_request',
          postId:id,
          user:(currentUser&&currentUser.name)||'guest',
          amount:'$10',
          label:'PIG OFF CARD',
          message:'🐷 PIG OF THE DAY $10 — request to REMOVE from loser card, post #'+id+' · @'+((currentUser&&currentUser.name)||'guest')+' (does not delete the post)'
        });
      }catch(e){}
      toast('Request sent to admin. Post stays up. Card comes off if approved.');
    }
    function openNameOnBody(){
      window.__fromNormalFeed=false;
      try{
        var title=document.getElementById('new-title');
        var desc=document.getElementById('new-desc');
        var tags=document.getElementById('new-tags');
        if(title) title.value='www.ruiningsubs.com on my body';
        if(desc) desc.value='I wrote www.ruiningsubs.com on my body.';
        if(tags) tags.value='owned, nameonbody, exposed';
      }catch(e){}
      showPanel('post');
      toast('Write www.ruiningsubs.com on you, take the photo, publish');
    }
    window.renderPigOfDay=renderPigOfDay;
    window.payPigOff=payPigOff;
    window.openNameOnBody=openNameOnBody;

    function wallFilterMapped(list){
      return (list||[]).filter(function(p){
        if(!p||p.id==null||isDeletedId(p.id))return false;
        var tags=p.tags||[];
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
        if(!Array.isArray(tags))tags=[];
        var title=String(p.title||'').toUpperCase();
        if(tags.indexOf('pin_request')>=0||tags.indexOf('print_request')>=0)return false;
        if(title.indexOf('PIN REQUEST')===0||title.indexOf('PRINT REQUEST')===0)return false;
        return true;
      });
    }
    function wallMergeLocalExtras(list){
      list=list||[];
      try{
        (posts||[]).concat(window.__videoCache||[]).forEach(function(p){
          if(!p||isDeletedId(p.id))return;
          // Timed exposures stay available for the Timed chip only; permanent Wall posts always merge.
          // Do not skip timed entirely — matchesWallFilter decides which tab shows them.
          if(!list.some(function(x){return String(x.id)===String(p.id)})) list.push(p);
        });
      }catch(e){}
      // Just-published post must appear on Wall even if CF feed lags.
      try{
        var lp=JSON.parse(localStorage.getItem('rs_last_pub')||'null');
        if(lp&&lp.id&&!isDeletedId(lp.id)&&(Date.now()-(Number(lp.t)||0)<15*60*1000)){
          if(!list.some(function(x){return String(x.id)===String(lp.id)})){
            var imgs=[];try{imgs=parseImages(lp.image)}catch(e){imgs=lp.image?[lp.image]:[]}
            var exp=0;try{exp=lp.expires?new Date(lp.expires).getTime():0}catch(e){exp=Number(lp.expires)||0}
            list.unshift({
              id:lp.id,user:lp.user||(currentUser&&currentUser.name)||'anon',title:lp.title||'New post',desc:lp.desc||'',
              tags:lp.tags||[],created:Number(lp.t)||Date.now(),expires:exp||0,views:0,likes:0,extensions:0,
              extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(lp,lp.tags)}catch(e){n=Number(lp.extendAmount)||0}return n>0?n:360})(),image:lp.image||'',images:imgs,featuredUntil:0,commentCount:0
            });
          }else{
            // Move fresh publish to the front of the wall list
            var ix=list.findIndex(function(x){return String(x.id)===String(lp.id)});
            if(ix>0){ var row=list.splice(ix,1)[0]; list.unshift(row); }
          }
        }
      }catch(e){}
      try{
        var arch=JSON.parse(localStorage.getItem('rs_id_archive')||'[]')||[];
        arch.slice(0,30).forEach(function(r){
          if(!r||!r.id||isDeletedId(r.id))return;
          var imgs=[];try{imgs=parseImages(r.image_url||r.image||'')}catch(e){imgs=r.image_url?[r.image_url]:[]}
          var mapped={
            id:r.id,user:r.username||r.user||'anon',title:r.title||'Published card',desc:r.description||r.desc||'',
            tags:r.tags||['generated_id','normal_feed'],created:new Date(r.created_at||r.created||Date.now()).getTime(),
            expires:0,views:(typeof mergeViewsValue==='function'?mergeViewsValue(r.id,r.views||0):Number(r.views||0)),likes:(typeof mergeLikesValue==='function'?mergeLikesValue(r.id,r.likes_count||r.likes||0):Number(r.likes_count||r.likes||0)),image:imgs[0]||'',images:imgs,
            featuredUntil:0,commentCount:0,_cf:true
          };
          if(!isPeaOrIdPost(mapped)) mapped.tags=(mapped.tags||[]).concat(['generated_id','normal_feed']);
          if(!list.some(function(x){return String(x.id)===String(mapped.id)})) list.push(mapped);
        });
      }catch(e){}
      return list;
    }
    async function loadNormalFeed(more, opts){
      opts=opts||{};
      var quiet=!!opts.quiet;
      if(window.__wallLoading && more)return;
      if(window.__wallLoading && quiet)return;
      var boxes=['normal-feed-posts','explore-normal-posts'];
      var keepVisible=quiet || more;
      if(!more && !quiet){
        window.__wallPage=0;
        window.__wallDone=false;
        window.__wallVisible=12;
        // Cache-first: paint instantly, then always refresh so new timed + timeless posts appear
        try{
          var cached=readPostCache('rs_wall_cache');
          if(cached&&cached.length){
            cached.forEach(function(p){try{p.hotCount=postHotCount(p)}catch(e){}});
            normalFeedPosts=wallFilterMapped(cached);
            renderNormalFeed({force:true});
          }else{
            boxes.forEach(function(id){var b=document.getElementById(id);if(b)b.innerHTML=wallSkeletonHtml(5);});
          }
        }catch(e){
          boxes.forEach(function(id){var b=document.getElementById(id);if(b)b.innerHTML=wallSkeletonHtml(5);});
        }
      }
      window.__wallLoading=true;
      try{
        // Smaller first page → faster first paint (esp. Safari). Enrich later.
        var pageSize=more?40:24;
        var rows=await fetchCfFeed(null, pageSize);
        var list=wallFilterMapped((rows||[]).map(function(r){
          var mapped=cfRowToFeed(r);
          if(mapped) mapped.hotCount=postHotCount(mapped);
          return mapped;
        }).filter(Boolean));
        // Defer Supabase merge so CF paint is not blocked by a second round-trip.
        function mergeSbRecentInto(targetList){
          if(typeof sb==='undefined' || !sb) return Promise.resolve(targetList);
          // Must match production columns. media_url / thumb_url / media_type /
          // comments_count are NOT on posts yet — selecting them returns HTTP 400
          // and left cold /wall on "No posts yet" forever (CF /feed is often empty).
          var WALL_SB_COLS='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
          function pushSbRows(rows){
            (rows||[]).forEach(function(r){
              var mapped=null;
              try{mapped=cfRowToFeed(r)}catch(e){mapped=null}
              if(!mapped||isDeletedId(mapped.id))return;
              mapped.hotCount=postHotCount(mapped);
              if(!targetList.some(function(p){return String(p.id)===String(mapped.id)})) targetList.push(mapped);
            });
          }
          // Latest wall window + dedicated ID/PEA tag queries so Publish ID / Publish PEA
          // rows are not lost when they fall outside the newest 80 posts (CF /feed is often empty).
          var recentQ=sb.from('posts').select(WALL_SB_COLS).order('created_at',{ascending:false}).limit(80);
          var idQs=[
            sb.from('posts').select(WALL_SB_COLS).contains('tags',['generated_id']).order('created_at',{ascending:false}).limit(40),
            sb.from('posts').select(WALL_SB_COLS).contains('tags',['idcard']).order('created_at',{ascending:false}).limit(40),
            sb.from('posts').select(WALL_SB_COLS).contains('tags',['id']).order('created_at',{ascending:false}).limit(40),
            sb.from('posts').select(WALL_SB_COLS).contains('tags',['generated_pea']).order('created_at',{ascending:false}).limit(40),
            sb.from('posts').select(WALL_SB_COLS).contains('tags',['pea']).order('created_at',{ascending:false}).limit(40)
          ];
          return sbQueryTimeout(
            Promise.all([recentQ].concat(idQs)).then(function(results){
              var first=results&&results[0];
              if(first&&first.error){ try{noteSupabaseOutage(first.error)}catch(e){} throw first.error; }
              (results||[]).forEach(function(res){
                if(res&&res.error){ try{noteSupabaseOutage(res.error)}catch(e){} return; }
                pushSbRows((res&&res.data)||[]);
              });
              return targetList;
            }),
            9000,
            targetList
          ).catch(function(){return targetList});
        }
        list=wallMergeLocalExtras(list).sort(function(a,b){return wallRankScore(b)-wallRankScore(a)});
        try{list=pinBrandNewFirst(list, BRAND_NEW_MS)}catch(e){}
        if(more || quiet){
          // Merge new ids without collapsing the scrolled window.
          var seen={};(normalFeedPosts||[]).forEach(function(p){seen[String(p.id)]=1});
          var added=0;
          list.forEach(function(p){
            if(!seen[String(p.id)]){ normalFeedPosts.push(p); seen[String(p.id)]=1; added++; }
            else{
              // Refresh lightweight fields in place
              try{
                var hit=(normalFeedPosts||[]).find(function(x){return String(x.id)===String(p.id)});
                if(hit){
                  hit.likes=Math.max(Number(hit.likes)||0, Number(p.likes)||0, typeof localLikesFloor==='function'?localLikesFloor(hit.id):0);
                  hit.views=Math.max(Number(hit.views)||0, Number(p.views)||0, typeof localViewsFloor==='function'?localViewsFloor(hit.id):0);
                  hit.hotCount=Math.max(Number(hit.hotCount)||0, Number(p.hotCount)||0);
                  hit.commentCount=Math.max(Number(hit.commentCount)||0, Number(p.commentCount)||0);
                  hit.reactions=mergeReactionsMaps(hit.reactions, p.reactions);
                  hit.likedBy=mergeLikedByLists(hit.likedBy, p.likedBy, Object.keys(hit.reactions||{}));
                }
              }catch(e){}
            }
          });
          if(!quiet || added){
            normalFeedPosts=pinBrandNewFirst(normalFeedPosts.sort(function(a,b){return wallRankScore(b)-wallRankScore(a)}), BRAND_NEW_MS);
          }
        }else{
          normalFeedPosts=list;
        }
        window.__wallFetchedAt=Date.now();
        window.__wallDone=list.length<pageSize;
        if(more) window.__wallVisible=Math.min(normalFeedPosts.length, (window.__wallVisible||8)+8);
        else if(quiet) window.__wallVisible=Math.min(normalFeedPosts.length, Math.max(Number(window.__wallVisible)||8, 8));
        else window.__wallVisible=Math.min(8, normalFeedPosts.length);
        // Never poison rs_wall_cache with an empty CF response — CF /feed is often
        // empty while Supabase still has the wall. Writing [] made cold /wall visits
        // stick on "No posts yet" (and wallCacheFresh served that empty forever).
        try{
          if(normalFeedPosts && normalFeedPosts.length){
            writePostCache('rs_wall_cache',normalFeedPosts);
          }
        }catch(e){}
        renderNormalFeed({keepVisible:keepVisible});
        try{renderWallTopics()}catch(e){}
        try{prefetchAvatars(normalFeedPosts.slice(0,window.__wallVisible||8)).then(function(){try{paintAvatarsInDom()}catch(e){}})}catch(e){}
        if(!more && !quiet){
          // Background SB merge + wider CF enrich — do not block first paint.
          // IMPORTANT: mergeSbRecentInto mutates the same array it returns, so
          // `merged.length > normalFeedPosts.length` was ALWAYS false after merge
          // and the Wall never repainted when CF came back empty.
          var wallBeforeSb=(normalFeedPosts&&normalFeedPosts.length)||0;
          Promise.resolve(mergeSbRecentInto(normalFeedPosts||[])).then(function(merged){
            var after=(merged&&merged.length)||0;
            if(after>wallBeforeSb || (after>0 && wallBeforeSb===0)){
              normalFeedPosts=pinBrandNewFirst((merged||[]).sort(function(a,b){return wallRankScore(b)-wallRankScore(a)}), BRAND_NEW_MS);
              try{writePostCache('rs_wall_cache',normalFeedPosts)}catch(e){}
              // force:true remounts when recovering from empty/Loading shell after CF miss.
              renderNormalFeed({force:true,keepVisible:true});
            }
          }).catch(function(){});
          if(!window.__wallEnriching){
            window.__wallEnriching=true;
            setTimeout(function(){
              Promise.resolve(fetchCfFeed(null, 60)).then(function(wide){
                var changed=false;
                (wide||[]).forEach(function(r){
                  var mapped=cfRowToFeed(r);
                  if(!mapped||isDeletedId(mapped.id))return;
                  mapped.hotCount=postHotCount(mapped);
                  if(!normalFeedPosts.some(function(p){return String(p.id)===String(mapped.id)})){
                    normalFeedPosts.push(mapped);changed=true;
                  }
                });
                if(changed){
                  normalFeedPosts=pinBrandNewFirst(normalFeedPosts.sort(function(a,b){return wallRankScore(b)-wallRankScore(a)}), BRAND_NEW_MS);
                  try{writePostCache('rs_wall_cache',normalFeedPosts)}catch(e){}
                  renderNormalFeed({keepVisible:true});
                }
              }).catch(function(){}).finally(function(){window.__wallEnriching=false});
            }, 600);
          }
        }
      }catch(e){
        console.warn('Cloudflare wall load',e);
        if(!(normalFeedPosts&&normalFeedPosts.length)){
          boxes.forEach(function(id){
            var b=document.getElementById(id);
            if(b)b.innerHTML='<div class="normal-feed-empty">Could not load the wall right now.<br><button class="btn btn-secondary" style="margin-top:12px" type="button" onclick="window.__wallLoading=false;loadNormalFeed()">Retry</button></div>';
          });
        }
      }finally{window.__wallLoading=false;}
    }


    function applyPendingComposerPrefill(){
      var pre=window.__pendingComposerPrefill;
      if(!pre) return;
      try{
        var titleEl=document.getElementById('new-title')||document.getElementById('post-title');
        var descEl=document.getElementById('new-desc')||document.getElementById('post-desc');
        var tagsEl=document.getElementById('new-tags');
        var note=document.getElementById('profile-post-note');
        var btn=document.getElementById('btn-publish');
        if(titleEl && pre.title!=null) titleEl.value=String(pre.title);
        if(descEl && pre.desc!=null) descEl.value=String(pre.desc);
        if(tagsEl && pre.tags!=null) tagsEl.value=String(pre.tags);
        if(note && pre.note){
          note.style.display='block';
          note.innerHTML=String(pre.note);
        }
        if(btn && pre.btn) btn.textContent=String(pre.btn);
        var up=document.getElementById('media-upload');
        if(up && pre.requireMedia) up.textContent='📸 Required — tap to add proof photos/videos';
        var pl=document.getElementById('post-photos-label');
        if(pl && pre.requireMedia) pl.textContent='Proof media (required)';
      }catch(e){}
    }
    window.applyPendingComposerPrefill=applyPendingComposerPrefill;
    function allPostsPublicPhotoNoteHtml(){
      return '<b style="color:#ff6a00">PUBLIC PHOTO POST</b> — Add a photo to the public community wall. Your photo will appear in All Posts, not in Extended.';
    }
    function guestSkippedAllPostsInvite(){
      try{return sessionStorage.getItem('rs_allposts_guest_continue')==='1'}catch(e){return false}
    }
    function markGuestContinueAllPosts(){
      try{sessionStorage.setItem('rs_allposts_guest_continue','1')}catch(e){}
      try{hideAllPostsGuestInvite()}catch(e){}
      try{closeAllPostsGuestModal()}catch(e){}
    }
    function closeAllPostsGuestModal(){
      var m=document.getElementById('allposts-guest-modal');
      if(m) m.classList.remove('show');
    }
    function openAllPostsGuestModal(){
      var m=document.getElementById('allposts-guest-modal');
      if(m) m.classList.add('show');
    }
    function hideAllPostsGuestInvite(){
      var box=document.getElementById('wall-guest-invite');
      if(box) box.classList.remove('on');
    }
    function syncAllPostsGuestInvite(opts){
      opts=opts||{};
      var isWall=!!(window.__wallComposer||window.__profilePostMode||window.__fromNormalFeed);
      var isGame=!!(window.__pendingComposerPrefill||window.__pendingGamePublish||window.__activeGameTaskId);
      var anon=false;
      try{anon=(typeof isAnonymousAccount==='function')?isAnonymousAccount():!isRegistered()}catch(e){anon=true}
      var box=document.getElementById('wall-guest-invite');
      if(!box) return;
      // Only All Posts / public photo composer — never Extended, never game-proof.
      if(!isWall || isGame || !anon || guestSkippedAllPostsInvite()){
        box.classList.remove('on');
        return;
      }
      box.classList.add('on');
      if(opts.offerModal && !guestSkippedAllPostsInvite()){
        try{
          if(sessionStorage.getItem('rs_allposts_guest_modal_shown')!=='1'){
            sessionStorage.setItem('rs_allposts_guest_modal_shown','1');
            openAllPostsGuestModal();
          }
        }catch(e){openAllPostsGuestModal()}
      }
    }
    function goRegisterFromAllPostsInvite(){
      try{closeAllPostsGuestModal()}catch(e){}
      try{hideAllPostsGuestInvite()}catch(e){}
      // Remember guest wants to return to All Posts composer after register.
      try{window.__afterAuthReturn='allposts_publish';sessionStorage.setItem('rs_after_auth_return','allposts_publish')}catch(e){}
      try{showPanel('profile')}catch(e){}
      try{showAuth('register')}catch(e){}
    }
    function wireAllPostsGuestInvite(){
      if(window.__allPostsGuestInviteWired) return;
      window.__allPostsGuestInviteWired=true;
      var reg=document.getElementById('btn-wall-guest-register');
      var cont=document.getElementById('btn-wall-guest-continue');
      var mReg=document.getElementById('btn-allposts-guest-register');
      var mCont=document.getElementById('btn-allposts-guest-continue');
      if(reg) reg.onclick=function(){goRegisterFromAllPostsInvite()};
      if(cont) cont.onclick=function(){markGuestContinueAllPosts()};
      if(mReg) mReg.onclick=function(){goRegisterFromAllPostsInvite()};
      if(mCont) mCont.onclick=function(){markGuestContinueAllPosts()};
      var modal=document.getElementById('allposts-guest-modal');
      if(modal){
        modal.addEventListener('click', function(ev){
          if(ev.target===modal) markGuestContinueAllPosts();
        });
      }
    }
    function applyAllPostsPublicPhotoCopy(opts){
      opts=opts||{};
      var keepGame=!!opts.keepGame || !!window.__pendingComposerPrefill || !!window.__pendingGamePublish;
      var title=document.getElementById('post-panel-title');
      if(title && !keepGame) title.textContent='PUBLIC PHOTO POST';
      var note=document.getElementById('profile-post-note');
      if(note && !(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.note)){
        note.style.display='block';
        note.innerHTML=allPostsPublicPhotoNoteHtml();
      }
      var btn=document.getElementById('btn-publish');
      if(btn && !(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.btn)){
        btn.textContent='Publish to All Posts';
      }
      if(!keepGame){
        var up=document.getElementById('media-upload');
        if(up) up.textContent='📸 Tap to add a photo (max 5)';
        var pl=document.getElementById('post-photos-label');
        if(pl) pl.textContent='Photo * (up to 5)';
        var dl=document.getElementById('post-desc-label');
        if(dl) dl.textContent='Caption (optional)';
        var desc=document.getElementById('new-desc');
        if(desc){desc.placeholder='Optional caption for your public photo…'; desc.maxLength=500;}
        var tags=document.getElementById('new-tags');
        if(tags) tags.placeholder='#tag (optional)';
      }
      try{wireAllPostsGuestInvite()}catch(e){}
      try{syncAllPostsGuestInvite({offerModal:!!opts.offerModal})}catch(e){}
    }
    function openNormalPostComposer(){
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      try{restorePendingGameComposer()}catch(e){}
      if(window.__pendingComposerPrefill || window.__pendingGamePublish || window.__activeGameTaskId){
        forceWallProofComposer();
        return;
      }
      // All Posts public photos allowed for anonymous visitors (stable identity). Register remains optional.
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      window.__fromNormalFeed=true;
      window.__wallComposer=true;
      try{window.__composerReturn=null;localStorage.removeItem('rs_composer_return')}catch(e){}
      // Public All Posts composer — never the timed Extended exposure form.
      try{setProfilePostMode()}catch(e){}
      try{updatePostPanelBackBtn()}catch(e){}
      try{applyAllPostsPublicPhotoCopy({offerModal:true})}catch(e){}
      // Hide Extend-only fields again after panel paint (defensive against route races).
      showPanel('post');
      // Apply game/challenge prefill immediately and again after the defensive panel paint.
      try{applyPendingComposerPrefill()}catch(e){}
      setTimeout(function(){
        try{
          if(!window.__wallComposer) return;
          window.__profilePostMode=true;
          window.__fromNormalFeed=true;
          var hide=['post-title-group','post-gender-group','post-duration-group','post-extend-group'];
          hide.forEach(function(id){var el=document.getElementById(id);if(el)el.style.display='none'});
          // Do not wipe game/challenge captions — restore pending prefill if present.
          if(window.__pendingComposerPrefill){
            applyPendingComposerPrefill();
          }else{
            applyAllPostsPublicPhotoCopy({offerModal:false});
          }
        }catch(e){}
      },0);
    }
    function openExtendPostComposer(){
      window.__fromNormalFeed=false;
      window.__wallComposer=false;
      try{window.__composerReturn=null;localStorage.removeItem('rs_composer_return')}catch(e){}
      try{setExposurePostMode()}catch(e){}
      showPanel('post');
      try{updatePostPanelBackBtn()}catch(e){}
    }
    window.openNormalPostComposer=openNormalPostComposer;
    window.openExtendPostComposer=openExtendPostComposer;

    function setGlobalFeedMode(mode){
      if(mode==='normal'||mode==='all'){
        try{openFeedAllPosts()}catch(e){
          try{showPanel('wall')}catch(e2){}
          try{loadNormalFeed()}catch(e3){}
        }
        return;
      }
      try{openFeedExtended()}catch(e){
        try{showPanel('feed')}catch(e2){}
        try{loadPosts()}catch(e3){}
      }
    }


    function readPostCache(key){
      try{
        var raw=JSON.parse(localStorage.getItem(key)||'[]');
        return Array.isArray(raw)?raw:[];
      }catch(e){return []}
    }
    function writePostCache(key,list){
      try{
        var slim=(list||[]).slice(0,120).map(function(p){
          var tags=(p.tags||[]).filter(function(t){return String(t||'').indexOf('album:')!==0 && String(t||'').length<80}).slice(0,14);
          // Keep ext_N in the slim tag list so Extend amount survives cache paint.
          try{
            var extTag=(p.tags||[]).find(function(t){return /^ext(?:end)?_?\d+$/i.test(String(t||''))});
            if(extTag && tags.indexOf(extTag)<0) tags=[extTag].concat(tags).slice(0,14);
          }catch(eExtTag){}
          var imgs=(p.images||[]).slice(0,3);
          var cachedAmt=0;
          try{cachedAmt=typeof postExtendMinutes==='function'?postExtendMinutes(p):(Number(p.extendAmount)||0)}catch(eAmt){cachedAmt=Number(p.extendAmount)||0}
          return {
            id:p.id,user:p.user,username:p.user,title:p.title,desc:String(p.desc||'').slice(0,280),
            tags:tags,expires:p.expires,created:p.created,views:p.views,
            likes:p.likes,image:p.image,images:imgs,media_url:p.media_url||'',thumb_url:p.thumb_url||p.poster||'',
            poster:p.poster||'',media_type:p.media_type||'',featuredUntil:p.featuredUntil,
            extendAmount:cachedAmt>0?cachedAmt:undefined,
            extensions:Number(p.extensions)||0,
            hotCount:typeof postHotCount==='function'?postHotCount(p):(p.hotCount||0),_cf:!!p._cf
          };
        });
        localStorage.setItem(key,JSON.stringify(slim));
      }catch(e){}
    }
    async function loadPosts(){
      var box=document.getElementById('posts-container');
      if(window.__loadPostsBusy && Date.now()-(window.__loadPostsAt||0)<2500){
        return window.__loadPostsBusy;
      }
      window.__loadPostsAt=Date.now();
      var run=(async function(){

      // Instant paint from cache so the feed never waits on the network.
      try{
        var cached=readPostCache('rs_home_cache');
        if(cached.length && (!(posts&&posts.length) || posts.length<8)){
          var seenC={};
          (posts||[]).forEach(function(p){if(p&&p.id!=null)seenC[String(p.id)]=1});
          cached.forEach(function(p){
            if(!p||p.id==null||seenC[String(p.id)]||isDeletedId(p.id))return;
            posts.push(p); seenC[String(p.id)]=1;
          });
          if(!viewingSaved)renderPosts();
        }
      }catch(e){}

      // Paint the post that was just published immediately. Cloudflare/D1 can
      // take a moment to return a newly-created row from /feed; the UI must
      // not make the user reload the page just to see their own post.
      try{
        var lp=JSON.parse(localStorage.getItem('rs_last_pub')||'null');
        if(lp&&lp.id&&!isDeletedId(lp.id)&&(Date.now()-(Number(lp.t)||0)<15*60*1000)){
          var already=(posts||[]).some(function(x){return String(x.id)===String(lp.id)});
          var exp=0;
          try{exp=lp.expires?new Date(lp.expires).getTime():0}catch(e){exp=Number(lp.expires)||0}
          if(!already && (!exp || exp>Date.now())){
            var imgs=[];
            try{imgs=parseImages(lp.image)}catch(e){imgs=lp.image?[lp.image]:[]}
            var quick={
              id:lp.id,user:lp.user||currentUser.name,title:lp.title||'New post',desc:lp.desc||'',
              tags:lp.tags||[],created:Number(lp.t)||Date.now(),expires:exp,views:0,likes:0,extensions:0,
              extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(lp,lp.tags)}catch(e){n=Number(lp.extendAmount)||0}return n>0?n:360})(),extenders:[],likedBy:[],image:lp.image||'',images:imgs,
              featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},_needImg:!imgs.length,_imgFail:false
            };
            posts.unshift(quick);
            if(imgs.length)imageCache[String(quick.id)]={images:imgs.slice(),image:imgs[0],allImgs:imgs.slice()};
          }
          if(!viewingSaved)renderPosts();
        }
      }catch(e){console.warn('last published paint',e)}

      function mergeFeedRows(rows){
        rows=(rows||[]).map(function(r){
          try{
            if(!r)return null;
            // Already feed-shaped
            if(r._cf || (r.user!=null && (r.expires!=null || r.image!=null) && r.username==null && !r.expires_at && !r.image_url)) return r;
            return cfRowToFeed(r);
          }catch(e){return null}
        }).filter(function(p){return p && !isDeletedId(p.id)});
        posts=(posts||[]).filter(function(p){return p && !isDeletedId(p.id)});
        rows.forEach(function(p){
          if(!p)return;
          var i=posts.findIndex(function(x){return String(x.id)===String(p.id)});
          if(i>=0){
            var cur=posts[i];
            cur.expires=Math.max(Number(cur.expires)||0, Number(p.expires)||0);
            cur.featuredUntil=Math.max(Number(cur.featuredUntil)||0, Number(p.featuredUntil)||0);
            cur.likes=Math.max(Number(cur.likes)||0, Number(p.likes)||0);
            cur.views=Math.max(Number(cur.views)||0, Number(p.views)||0);
            cur.extensions=Math.max(Number(cur.extensions)||0, Number(p.extensions)||0);
            if(p.extendAmount) cur.extendAmount=p.extendAmount;
            if(p.image) cur.image=p.image;
            if(p.images&&p.images.length) cur.images=p.images;
            if(p.created) cur.created=Math.max(Number(cur.created)||0, Number(p.created)||0);
            if(p.tags&&p.tags.length) cur.tags=p.tags;
            if(p.media_url) cur.media_url=p.media_url;
            if(p.video) cur.video=p.video;
            if(p.media_type) cur.media_type=p.media_type;
            if(p._kind) cur._kind=p._kind;
            if(p.poster) cur.poster=p.poster;
            if(p.thumb_url) cur.thumb_url=p.thumb_url;
            try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(cur)}catch(e){}
            posts[i]=cur;
            return;
          }
          var dup=posts.some(function(x){return typeof isNearDupPost==='function' && isNearDupPost(x,p)});
          if(dup)return;
          if(typeof isBrandNewPost==='function' && isBrandNewPost(p)) posts.unshift(p);
          else posts.push(p);
        });
      }
      function paintFeedSafe(){
        try{
          if(!viewingSaved) renderPosts();
        }catch(e){console.warn('renderPosts',e)}
        try{
          var hold=document.getElementById('posts-container');
          // Keep early-cache skeleton until real cards arrive — never flash empty.
          if(hold && hold.querySelector('article.post[data-early]')) return;
          if(hold && /Loading/i.test(hold.textContent||'') && !hold.querySelector('article.post')){
            hold.innerHTML='<div class="empty">No active exposures</div>';
          }
        }catch(e){}
      }
      try{
        // Parallel network with timeouts — never let one hung source freeze Loading forever.
        var nowIso=new Date().toISOString();
        // Live Extend feed columns. Do NOT request deletion_tier / free_deletion_enabled /
        // owner_token_hash here — those columns are not on production yet, and a named
        // missing column returns HTTP 400 and empties the whole Live Feed. Tier still
        // resolves from del:* tags via parseDeletionTierTag when mapping rows.
        var SB_FEED_COLS='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
        // Fetch a wide first page so Extend can scroll well past 100 live exposures
        // without an artificial 60-post ceiling. Client windowing still paints in chunks.
        window.__feedNetDone=false;
        var cfP=sbQueryTimeout(Promise.resolve(fetchCfFeed('', 160)).catch(function(){return[]}),8000,[]);
        var featP=sbQueryTimeout(Promise.resolve(fetchCfFeed('featured', 20)).catch(function(){return[]}),8000,[]);
        var timedP=Promise.resolve([]);
        var recentP=Promise.resolve([]);
        if(typeof sb!=='undefined' && sb && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
          timedP=sbQueryTimeout(
            sb.from('posts').select(SB_FEED_COLS).gt('expires_at', nowIso).order('expires_at',{ascending:false}).limit(160).then(function(r){
              if(r&&r.error){ noteSupabaseOutage(r.error); throw r.error; }
              return (r&&r.data)||[];
            }),
            7000,
            []
          );
          recentP=sbQueryTimeout(
            sb.from('posts').select(SB_FEED_COLS).order('created_at',{ascending:false}).limit(120).then(function(r){
              if(r&&r.error){ noteSupabaseOutage(r.error); throw r.error; }
              return (r&&r.data)||[];
            }),
            7000,
            []
          );
        }
        // Paint CF as soon as it arrives (don't wait on Supabase).
        cfP.then(function(rows){
          try{
            mergeFeedRows(rows||[]);
            paintFeedSafe();
          }catch(e){}
        });
        featP.then(function(rows){
          try{
            mergeFeedRows(rows||[]);
            paintFeedSafe();
          }catch(e){}
        });
        var parts=await Promise.all([cfP, featP, timedP, recentP]);
        var cfRows=(parts[0]||[]).slice();
        (parts[1]||[]).forEach(function(r){
          if(!(cfRows||[]).some(function(x){return String(x.id)===String(r.id)})) cfRows.unshift(r);
        });
        var mergeSb=function(rows, toFront){
          (rows||[]).forEach(function(r){
            if(!r||r.id==null)return;
            if(!(cfRows||[]).some(function(x){return String(x.id)===String(r.id)})){
              if(toFront) cfRows.unshift(r); else cfRows.push(r);
            }
          });
        };
        if(parts[2]) mergeSb(parts[2], false);
        if(parts[3]) mergeSb(parts[3], true);

        if(cfRows&&cfRows.length){
          mergeFeedRows(cfRows);
          try{writePostCache('rs_home_cache', posts)}catch(e){}
          paintFeedSafe();
        }
        // If the wide first page came back short, there is nothing more to page from the network.
        try{
          var got=Math.max((parts[0]||[]).length,(parts[2]||[]).length,(cfRows||[]).length);
          if(got>0 && got<150) window.__feedNetDone=true;
        }catch(e){}
      }catch(e){console.warn('cf feed',e)}
      try{
        posts=(posts||[]).filter(function(p){return p && !isDeletedId(p.id) && (isCfPost(p) || /^\d+$/.test(String(p.id)));});
        normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return !isDeletedId(p.id)});
        // Re-pin publisher's own last publish (local) + any brand-new by created for everyone.
        try{
          var lpKeep=JSON.parse(localStorage.getItem('rs_last_pub')||'null');
          if(lpKeep&&lpKeep.id&&(Date.now()-(Number(lpKeep.t)||0)<15*60*1000)){
            var keepIx=(posts||[]).findIndex(function(x){return String(x.id)===String(lpKeep.id)});
            if(keepIx>0){ var keepRow=posts.splice(keepIx,1)[0]; posts.unshift(keepRow); }
            else if(keepIx<0){
              var expK=0;try{expK=lpKeep.expires?new Date(lpKeep.expires).getTime():0}catch(e){expK=Number(lpKeep.expires)||0}
              if(!expK || expK>Date.now()){
                var imgsK=[];try{imgsK=parseImages(lpKeep.image)}catch(e){imgsK=lpKeep.image?[lpKeep.image]:[]}
                posts.unshift({
                  id:lpKeep.id,user:lpKeep.user||currentUser.name,title:lpKeep.title||'New post',desc:lpKeep.desc||'',
                  tags:lpKeep.tags||[],created:Number(lpKeep.t)||Date.now(),expires:expK,views:0,likes:0,extensions:0,
                  extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(lpKeep,lpKeep.tags)}catch(e){n=Number(lpKeep.extendAmount)||0}return n>0?n:360})(),extenders:[],likedBy:[],image:lpKeep.image||'',images:imgsK,
                  featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{}
                });
              }
            }
          }
        }catch(e){}
        try{posts=pinBrandNewFirst(posts, BRAND_NEW_MS)}catch(e){}
        paintFeedSafe();
        try{renderNormalFeed()}catch(e){}
      }catch(e){}
      try{
        var boxEnd=document.getElementById('posts-container');
        if(boxEnd && /Loading/i.test(boxEnd.textContent||'') && !boxEnd.querySelector('article.post')){
          boxEnd.innerHTML='<div class="empty">No active exposures</div>';
        }
      }catch(e){}
      })();
      window.__loadPostsBusy=run.finally(function(){
        if(window.__loadPostsBusy===run) window.__loadPostsBusy=null;
      });
      return window.__loadPostsBusy;
      // Dead legacy path kept below for reference (never runs)
      return;
      if(!sb){
        if(posts&&posts.length){try{if(!viewingSaved)renderPosts()}catch(e){} return;}
        if(box)box.innerHTML='<div class="empty">No active exposures</div>';
        return;
      }
      try{
        var cached=readPostCache('rs_home_cache');
        if(cached.length && !(posts&&posts.length)){
          posts=cached;
          if(!viewingSaved)renderPosts();
        }
      }catch(e){}
      // Always keep the in-memory wall chronological too.
      // This prevents cached/locally inserted posts from appearing out of order.
      try{ posts=(posts||[]).slice().sort(function(a,b){return (b.created||0)-(a.created||0)}); }catch(e){}
      try{
        purgeBlockedPins();
        var snaps=getFeaturedSnaps();
        Object.keys(snaps||{}).forEach(function(id){
          var s=snaps[id];
          if(!s||(s.featuredUntil||0)<Date.now())return;
          if(isDeletedId(id)||isBlockedPinContent(s)){ clearFeaturedForPost(id); return; }
          // Do NOT resurrect deleted posts into the feed from local pin snapshots
          if(!(posts||[]).some(function(p){return String(p.id)===String(id)})){
            return;
          }
        });
        if(!viewingSaved)renderPosts();
      }catch(e){}
      if(box&&!(posts&&posts.length))box.innerHTML='<div class="empty">Loading feed…</div>';
      function withTimeout(promise, ms){
        return Promise.race([
          promise,
          new Promise(function(_,rej){setTimeout(function(){rej(new Error('timeout'))},ms)})
        ]);
      }
      function mapRow(p){
        var locF=0;
        try{locF=(JSON.parse(localStorage.getItem('rs_featured')||'{}')||{})[String(p.id)]||0}catch(e){}
        var dbF=p.featured_until?new Date(p.featured_until).getTime():0;
        var reactions=p.reactions;if(!reactions)reactions={};
        if(typeof reactions==='string'){try{reactions=JSON.parse(reactions)}catch(e){reactions={}}}
        try{
          var loc=JSON.parse(localStorage.getItem('rs_reactions')||'{}')[String(p.id)];
          if(loc&&typeof loc==='object')reactions=Object.assign({},reactions,loc);
        }catch(e){}
        var rowTags=p.tags||[];
      if(typeof rowTags==='string'){try{rowTags=JSON.parse(rowTags)}catch(e){rowTags=[]}}
      var rowPermanent=Array.isArray(rowTags)&&(rowTags.indexOf('profile_only')>=0||rowTags.indexOf('profile_gallery')>=0||rowTags.indexOf('generated_id')>=0);
      var rowExpires=rowPermanent?0:(p.expires_at?new Date(p.expires_at).getTime():0);
      var rowLikedBy=[];
      try{rowLikedBy=Array.isArray(p.liked_by)?p.liked_by.slice():(p.liked_by?[].concat(p.liked_by):[])}catch(e){rowLikedBy=[]}
      try{rowLikedBy=mergeLikedByLists(rowLikedBy, Object.keys(reactions||{}))}catch(e){}
      var rowLikes=typeof mergeLikesValue==='function'
        ? mergeLikesValue(p.id, p.likes_count||p.likes||0)
        : Math.max(Number(p.likes_count||p.likes)||0, rowLikedBy.length, Object.keys(reactions||{}).length);
      var row={
          id:p.id,user:p.username,title:p.title,desc:p.description||'',tags:rowTags,
          created:new Date(p.created_at).getTime(),expires:rowExpires,
          views:(typeof mergeViewsValue==='function'?mergeViewsValue(p.id,p.views||0):Number(p.views||0)),
          likes:rowLikes,extensions:p.extensions_count||0,
          extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(p,rowTags)}catch(e){n=Number(p.extend_amount)||0}return n>0?n:360})(),extenders:p.extenders||[],likedBy:rowLikedBy,
          image:'',images:[],featuredUntil:Math.max(dbF,locF),
          savesCount:p.saves_count||0,downloadsCount:p.downloads_count||0,reactions:reactions||{},
          _needImg:true,_imgFail:false,
          deletionTier:normalizeDeletionTier(p.deletion_tier)||parseDeletionTierTag(rowTags)||'legacy',
          freeDeletionEnabled: !!(p.free_deletion_enabled===true || p.free_deletion_enabled===1 || p.free_deletion_enabled==='true' || normalizeDeletionTier(p.deletion_tier)==='deletable' || parseDeletionTierTag(rowTags)==='deletable'),
          free_deletion_enabled: !!(p.free_deletion_enabled===true || p.free_deletion_enabled===1 || p.free_deletion_enabled==='true')
        };
        try{
          if(p.image_url){
            var got=parseImages(p.image_url);
            if(got&&got.length){
              row.images=got;row.image=got[0];row._needImg=false;
              imageCache[String(p.id)]={images:got.slice(),image:got[0],allImgs:got.slice()};
            }
          }
        }catch(e){}
        // restore from memory cache — never re-download if we already have it
        var cached=imageCache[String(p.id)];
        if(cached&&cached.images&&cached.images.length){
          row.images=cached.images;
          row.image=cached.image||cached.images[0];
          row._allImgs=cached.allImgs||cached.images;
          row._needImg=false;
          row._imgFail=false;
        }
        try{
          var vthumb=typeof parseVthumbTag==='function'?parseVthumbTag(rowTags):'';
          if(vthumb){ row.poster=vthumb; row.thumb_url=vthumb; }
          if(typeof isVideoPost==='function' && isVideoPost(row) && typeof sanitizeVideoPostMedia==='function'){
            sanitizeVideoPostMedia(row);
          }
        }catch(e){}
        return row;
      }
      function paintStrip(){
        try{
          var tv=0,tl=0,te=0;
          posts.forEach(function(p){tv+=p.views||0;tl+=p.likes||0;te+=p.extensions||0});
          var life={};
          try{life=JSON.parse(localStorage.getItem('rs_life_stats')||'{}')||{}}catch(e){}
          life.views=Math.max(life.views||0,tv);
          life.likes=Math.max(life.likes||0,tl);
          life.ext=Math.max(life.ext||0,te);
          life.posts=Math.max(life.posts||0,posts.length);
          localStorage.setItem('rs_life_stats',JSON.stringify(life));
          var setTxt=function(id,v){var el=document.getElementById(id);if(el)el.textContent=v};
          tickLiveViews();
        }catch(e){}
      }
      function cachePostImages(post){
        if(!post||!post.id)return;
        if(post.images&&post.images.length){
          imageCache[String(post.id)]={
            images:post.images.slice(),
            image:post.image||post.images[0],
            allImgs:(post._allImgs||post.images).slice()
          };
        }
      }
      async function hydratePostImage(post){
        if(!post||!sb)return false;
        if(post.images&&post.images.length){post._needImg=false;cachePostImages(post);return true}
        var cached=imageCache[String(post.id)];
        if(cached&&cached.images&&cached.images.length){
          post.images=cached.images;post.image=cached.image;post._allImgs=cached.allImgs||cached.images;
          post._needImg=false;post._imgFail=false;return true;
        }
        try{
          var ir=await withTimeout(
            sb.from('posts').select('image_url').eq('id',post.id).maybeSingle(),
            5000
          );
          if(ir.error)throw ir.error;
          var raw=ir.data&&ir.data.image_url;
          if(!raw){post._needImg=false;post._imgFail=true;return false}
          var imgs=[];
          try{imgs=parseImages(raw)}catch(e){imgs=raw?[raw]:[]}
          // Keep the full album — detail gallery needs every photo, not only the first.
          post.images=imgs.slice();
          post.image=imgs[0]||raw;
          post._allImgs=imgs.slice();
          post._needImg=false;
          post._imgFail=false;
          cachePostImages(post);
          return true;
        }catch(e){
          console.warn('hydrate',post&&post.id,e&&e.message||e);
          post._needImg=false;
          post._imgFail=true;
          return false;
        }
      }
      window.hydratePostImage=hydratePostImage;
      window.retryPostImage=async function(id){
        var post=posts.find(function(p){return p.id===id||String(p.id)===String(id)});
        if(!post)return;
        delete imageCache[String(id)];
        post._needImg=true;post._imgFail=false;post.images=[];post.image='';
        try{if(!viewingSaved)renderPosts()}catch(e){}
        await hydratePostImage(post);
        try{if(!viewingSaved)renderPosts()}catch(e){}
        if(currentDetailId===post.id)try{openDetail(post.id)}catch(e){}
      };
        try{
          // NOTE: never select posts.deletion_tier — column is missing in production and 400s the whole query.
          var META='id,username,title,description,tags,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
          var FEAT_COLS=META+',image_url';
          var res=null, lastErr=null;
          var LIST='id,username,title,description,tags,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,featured_until';
          async function qPosts(sel, lim, ms){
            var tables=['posts_feed','posts'];
            var last=null;
            for(var i=0;i<tables.length;i++){
              try{
                var r=await withTimeout(
                  sb.from(tables[i]).select(sel).order('created_at',{ascending:false}).limit(lim),
                  ms
                );
                if(r&&!r.error&&r.data)return r;
                last=r&&r.error;
              }catch(e){last=e}
            }
            if(last)throw last;
            return {data:[]};
          }
          try{
            res=await qPosts(LIST, 16, 8000);
          }catch(err){
            lastErr=err;
            res={data:[]};
          }
          if(!res)res={data:[]};
          res.data=res.data||[];
          try{
            var timed=await withTimeout(
              sb.from('posts_feed').select(LIST).gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:false}).limit(16),
              7000
            );
            if(timed&&timed.data&&timed.data.length){
              var have={};
              res.data.forEach(function(r){have[String(r.id)]=1});
              timed.data.forEach(function(r){if(!have[String(r.id)])res.data.push(r)});
            }
          }catch(e){}
          try{
            // Public Spotlight source: active featured_until for ALL visitors (not admin-only localStorage).
            var featQ=await withTimeout(sb.from('posts').select(FEAT_COLS).gt('featured_until',new Date().toISOString()).order('featured_until',{ascending:false}).limit(10),6000);
            if(featQ&&!featQ.error&&featQ.data&&featQ.data.length){
              var have={};
              (res.data||[]).forEach(function(r){have[String(r.id)]=1});
              featQ.data.forEach(function(r){if(!have[String(r.id)])(res.data=res.data||[]).unshift(r)});
            }
          }catch(e){}
        try{
          var snaps=getFeaturedSnaps();
          Object.keys(snaps||{}).forEach(function(id){
            var s=snaps[id];
            if(!s||(s.featuredUntil||0)<Date.now())return;
            if(!(res.data||[]).some(function(r){return String(r.id)===String(id)})){
              (res.data=res.data||[]).unshift({
                id:s.id,username:s.user,title:s.title,description:s.desc,tags:s.tags||[],
                created_at:new Date(s.created||Date.now()).toISOString(),
                expires_at:s.expires?new Date(s.expires).toISOString():null,
                views:s.views,likes_count:s.likes,featured_until:new Date(s.featuredUntil).toISOString(),
                image_url:s.image||((s.images&&s.images[0])||'')
              });
            }
          });
        }catch(e){}
        posts=(res.data||[]).map(mapRow).filter(function(p){
          if(isUserBanned(p.user))return false;
          var tg=p.tags||[];
          if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
          var isVid=tg&&tg.indexOf&&(tg.indexOf('video')>=0||tg.indexOf('videos')>=0);
          if(isVid)return false;
          return true;
        });
        try{mergeRememberedVideos()}catch(e){}
        // keep last published visible even if query lags
        try{
          var lp=JSON.parse(localStorage.getItem('rs_last_pub')||'null');
          if(lp&&lp.id&&(Date.now()-(lp.t||0)<10*60*1000)){
            var has=posts.some(function(p){return String(p.id)===String(lp.id)});
            if(!has){
              var imgs=[];
              try{imgs=parseImages(lp.image)}catch(e){imgs=lp.image?[lp.image]:[]}
              var exp=lp.expires?new Date(lp.expires).getTime():(Date.now()+3600000);
              if(exp>Date.now()){
                posts.unshift({
                  id:lp.id,user:lp.user,title:lp.title||'New post',desc:lp.desc||'',tags:lp.tags||[],
                  created:lp.t||Date.now(),expires:exp,views:0,likes:0,extensions:0,
                  extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(lp,lp.tags)}catch(e){n=Number(lp.extendAmount)||0}return n>0?n:360})(),extenders:[],likedBy:[],image:lp.image||'',images:imgs,
                  featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},_needImg:!imgs.length,_imgFail:false
                });
                if(imgs.length)imageCache[String(lp.id)]={images:imgs.slice(),image:imgs[0],allImgs:imgs.slice()};
              }
            }
          }
        }catch(e){}
        try{if(!viewingSaved)renderPosts()}catch(e){console.error(e)}
        paintStrip();
        try{prefetchAvatars(posts)}catch(e){}
        if(posts.length){
          try{writePostCache('rs_home_cache',posts)}catch(e){}
        }else{
          var cached=readPostCache('rs_home_cache');
          if(cached.length){
            posts=cached;
          }else if(box){
            box.innerHTML='<div class="empty">No active exposures</div>';
            return;
          }
        }
        // IMPORTANT: paint the feed immediately. Do not make the user wait
        // for every image/video URL before seeing the page.
        try{if(!viewingSaved)renderPosts()}catch(e){}
        // Assign/load consecutive SubN labels for anonymous authors (display-only).
        try{
          var anonIds=[];
          (posts||[]).forEach(function(p){
            var u=String((p&&p.user)||'');
            if(typeof isAnonymousAccountName==='function' && isAnonymousAccountName(u)){
              anonIds.push(u.replace(/^anon[_:]/i,''));
            }
          });
          if(anonIds.length){
            ensureAnonSubNumbers(anonIds).then(function(){
              try{if(!viewingSaved)renderPosts()}catch(e){}
              try{refreshProfileUI()}catch(e){}
            }).catch(function(){});
          }
        }catch(e){}

        // Hydrate missing media quietly in the background, max 3 at a time.
        var need=posts.filter(function(p){return p._needImg&&!(p.images&&p.images.length)});
        need.sort(function(a,b){return (isFeatured(b)?1:0)-(isFeatured(a)?1:0)});
        if(need.length){
          (async function(){
            var queue=need.slice(), running=0, idxQ=0, changed=0;
            await new Promise(function(resolveAll){
              function pump(){
                if(idxQ>=queue.length && running===0){resolveAll();return}
                while(running<3 && idxQ<queue.length){
                  (function(post){
                    running++;
                    hydratePostImage(post).then(function(){
                      changed++;
                      if(changed<=3 || changed%6===0){
                        try{if(!viewingSaved)renderPosts()}catch(e){}
                      }
                    }).catch(function(){}).then(function(){
                      running--;pump();
                    });
                  })(queue[idxQ++]);
                }
              }
              pump();
            });
            try{loadUserSaves()}catch(e){}
            try{mergeRememberedVideos()}catch(e){}
            try{if(!viewingSaved)renderPosts()}catch(e){}
          })();
        }else{
          try{loadUserSaves()}catch(e){}
          try{mergeRememberedVideos()}catch(e){}
        }
      }catch(e){
        console.error(e);
        if(posts&&posts.length){
          try{renderPosts()}catch(e2){}
          toast('Feed partial');
        }else if(box){
          box.innerHTML='<div class="empty">Error loading<br><button class="btn btn-secondary" style="margin-top:12px" type="button" onclick="loadPosts()">Retry</button></div>';
        }
      }
    }
    function userClickable(u){
      if(!u) return false;
      var s=String(u);
      if(s.indexOf('Anon_')===0) return false;
      if(/^Sub\d+$/i.test(s)) return false;
      if(typeof isAnonymousAccountName==='function' && isAnonymousAccountName(s)) return false;
      return true;
    }
    
    function computeRanks(){
      var active=posts.slice().filter(function(p){return p.expires>Date.now()});
      active.sort(function(a,b){return b.expires-a.expires});
      var map={};
      active.forEach(function(p,i){map[p.id]=i+1});
      return map;
    }
    function postThumb(p){
      var imgs=p.images&&p.images.length?p.images:parseImages(p.image);
      if(imgs&&imgs[0])return '<img src="'+imgs[0]+'" alt="" style="width:56px;height:56px;object-fit:cover;border-radius:10px;flex-shrink:0;background:#111"/>';
      return '<div style="width:56px;height:56px;border-radius:10px;background:#222;flex-shrink:0;display:flex;align-items:center;justify-content:center">📸</div>';
    }
    function getRank(id){
      var m=computeRanks();
      return m[id]||0;
    }
    function getSaves(){
      try{return JSON.parse(localStorage.getItem('rs_saves')||'[]')||[]}catch(e){return []}
    }
    function setSavesLocal(arr){
      localStorage.setItem('rs_saves',JSON.stringify((arr||[]).map(String)));
    }
    function isSaved(id){return getSaves().indexOf(Number(id))>=0||getSaves().indexOf(String(id))>=0}
    async function loadUserSaves(){
      if(!sb||!currentUser||!isRegistered())return getSaves();
      try{
        var res=await sb.from('user_saves').select('post_id').eq('username',currentUser.name);
        if(res.error){console.warn('user_saves',res.error.message);return getSaves()}
        var ids=(res.data||[]).map(function(r){return String(r.post_id)});
        if(ids.length){
          try{
            var idNums=ids.map(function(x){return isNaN(Number(x))?x:Number(x)});
            var pr=await sb.from('posts').select('id,expires_at').in('id',idNums);
            var alive={};
            (pr.data||[]).forEach(function(p){
              try{if(p.expires_at && new Date(p.expires_at).getTime()>Date.now())alive[String(p.id)]=1}catch(e){}
            });
            var keep=[], dead=[];
            ids.forEach(function(id){if(alive[String(id)])keep.push(String(id));else dead.push(id)});
            for(var i=0;i<dead.length;i++){
              try{await sb.from('user_saves').delete().eq('username',currentUser.name).eq('post_id',isNaN(Number(dead[i]))?dead[i]:Number(dead[i]))}catch(e){}
            }
            ids=keep;
          }catch(e){console.warn('clean saves',e)}
        }
        setSavesLocal(ids);
        return ids;
      }catch(e){return getSaves()}
    }

    function getDlMap(){try{return JSON.parse(localStorage.getItem('rs_dl_map')||'{}')||{}}catch(e){return {}}}
    function getSaveCountMap(){try{return JSON.parse(localStorage.getItem('rs_save_map')||'{}')||{}}catch(e){return {}}}
    function bumpLocalCount(mapKey, id){
      var m={};
      try{m=JSON.parse(localStorage.getItem(mapKey)||'{}')||{}}catch(e){m={}}
      var k=String(id);m[k]=(m[k]||0)+1;
      localStorage.setItem(mapKey,JSON.stringify(m));
      return m[k];
    }
    function postSaveCount(p){
      var loc=getSaveCountMap()[String(p.id)]||0;
      return Math.max(p.savesCount||0, loc, isSaved(p.id)?1:0);
    }
    function postDlCount(p){
      var loc=getDlMap()[String(p.id)]||0;
      return Math.max(p.downloadsCount||0, loc);
    }
    
    function sumSavesOnPosts(list){
      var n=0;(list||[]).forEach(function(p){n+=postSaveCount(p)});
      return n;
    }
    function savedPostsBtnHtml(){
      var n=getSaves().length;
      return '<button class="btn btn-secondary" style="width:100%;margin:4px 0 12px" type="button" onclick="showSavedPosts()">🔖 View saved posts'+(n?' ('+n+')':'')+'</button>';
    }

    function showSavedPosts(){
      viewingSaved=true;
      var ids=getSaves().map(String);
      var list=posts.filter(function(p){return ids.indexOf(String(p.id))>=0});
      var box=document.getElementById('posts-container');
      var feat=document.getElementById('featured-slot');
      if(feat)feat.innerHTML='';
      showPanel('feed');
      if(!list.length){
        if(box)box.innerHTML='<div class="empty" style="grid-column:1/-1">No saved posts yet.<br><span style="font-size:13px;color:var(--muted)">Open a post and tap 🔖 Save</span></div>';
        toast('No saved posts');
        return;
      }
      if(box){
        box.innerHTML='<div style="grid-column:1/-1;padding:4px 2px 8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong style="color:#ffd60a">🔖 Saved posts ('+list.length+')</strong><button class="btn btn-ghost btn-sm" type="button" onclick="event.preventDefault();event.stopPropagation();exitSavedPosts()">← Back to feed</button></div></div>'
          +list.map(function(p){return postCardHtml(p,true)}).join('');
      }
      updateTimers();
      toast(list.length+' saved');
    }
    function exitSavedPosts(){
      viewingSaved=false;
      try{history.replaceState(null,'','#')}catch(e){}
      showPanel('feed');
      Promise.resolve(loadPosts()).then(function(){renderPosts()}).catch(function(){try{renderPosts()}catch(e){}});
    }
    function renderSavedPostsOnly(){
      if(!viewingSaved)return false;
      var ids=getSaves().map(String);
      // hide expired from UI + local list
      var list=posts.filter(function(p){return ids.indexOf(String(p.id))>=0 && p.expires>Date.now()});
      var alive=list.map(function(p){return String(p.id)});
      if(alive.length!==ids.length){
        var dead=ids.filter(function(id){return alive.indexOf(String(id))<0});
        setSavesLocal(alive);
        if(sb&&isRegistered()&&dead.length){
          dead.forEach(function(id){
            try{sb.from('user_saves').delete().eq('username',currentUser.name).eq('post_id',isNaN(Number(id))?id:Number(id))}catch(e){}
          });
        }
      }
      var box=document.getElementById('posts-container');
      var feat=document.getElementById('featured-slot');
      if(feat)feat.innerHTML='';
      if(!box)return true;
      if(!list.length){
        box.innerHTML='<div class="empty" style="grid-column:1/-1">No saved posts yet</div>';
        return true;
      }
      box.innerHTML='<div style="grid-column:1/-1;padding:4px 2px 8px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong style="color:#ffd60a">🔖 Saved posts ('+list.length+')</strong><button class="btn btn-ghost btn-sm" type="button" onclick="event.preventDefault();event.stopPropagation();exitSavedPosts()">← Back to feed</button></div></div>'
        +list.map(function(p){return postCardHtml(p,true)}).join('');
      updateTimers();
      return true;
    }

    async function toggleSave(id){
      if(!currentUser||!currentUser.name){toast('Login to save');return}
      var s=getSaves().map(String);
      var k=String(id);
      var adding=s.indexOf(k)<0;
      var prevLocal=s.slice();
      if(adding)s.push(k); else s=s.filter(function(x){return x!==k});
      setSavesLocal(s);
      var cfCount=null;
      var persisted=false;
      var lastErr=null;
      try{
        var saveUser=String(currentUser.name).slice(0,80);
        var sr=await fetch(CF_API+'/posts/'+encodeURIComponent(k)+'/save',{
          method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
          body:JSON.stringify({username:saveUser,action:adding?'add':'remove'})
        });
        var sj=await sr.json().catch(function(){return{}});
        if(!sr.ok||sj.ok===false)throw new Error((sj&&sj.error)||('Cloudflare save HTTP '+sr.status));
        if(sj&&sj.saves_count!=null)cfCount=Number(sj.saves_count)||0;
        persisted=true;
      }catch(e){
        lastErr=e;
        console.warn('Cloudflare save counter',e);
      }
      // Keep the legacy personal-save record if available, but Cloudflare is the public counter.
      if(sb && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
        try{
          var saveRes;
          if(adding) saveRes=await sb.from('user_saves').upsert({username:currentUser.name,post_id:Number(id)||id},{onConflict:'username,post_id'}).select('post_id').maybeSingle();
          else saveRes=await sb.from('user_saves').delete().eq('username',currentUser.name).eq('post_id',Number(id)||id).select('post_id');
          if(saveRes&&saveRes.error){ lastErr=saveRes.error; noteSupabaseOutage(saveRes.error); }
          else persisted=true;
        }catch(e){lastErr=e;noteSupabaseOutage(e);console.warn(e)}
      }
      if(!persisted){
        setSavesLocal(prevLocal);
        noteSupabaseOutage(lastErr||'save_failed');
        toast('Save not stored — backend unavailable');
        try{if(viewingSaved)renderSavedPostsOnly();else renderPosts()}catch(e){}
        return;
      }
      try{
        posts.forEach(function(pp){if(String(pp.id)===k){
          if(cfCount!=null)pp.savesCount=cfCount;
          else pp.savesCount=Math.max(0,(pp.savesCount||0)+(adding?1:-1));
        }});
        if(typeof normalFeedPosts!=='undefined')normalFeedPosts.forEach(function(pp){if(String(pp.id)===k){
          if(cfCount!=null)pp.savesCount=cfCount;
          else pp.savesCount=Math.max(0,(pp.savesCount||0)+(adding?1:-1));
        }});
      }catch(e){}
      if(adding){try{awardXp(5,'save')}catch(e){}}
      toast(adding?'Saved 🔖':'Removed save');
      try{if(viewingSaved)renderSavedPostsOnly();else renderPosts()}catch(e){}
      try{if(typeof renderNormalFeed==='function')renderNormalFeed()}catch(e){}
      try{updateProfilePanel()}catch(e){}
      if(currentDetailId===id || currentDetailId===String(id))try{openDetail(id)}catch(e){}
    }
    async function downloadPost(id){
      var post=posts.find(function(p){return String(p.id)===String(id)});
      if(!post){toast('Post not found');return}
      var imgs=post.images&&post.images.length?post.images:parseImages(post.image);
      if(!imgs.length){toast('No images');return}
      toast('Downloading...');
      bumpLocalCount('rs_dl_map',id);try{awardXp(5,'download')}catch(e){}
      try{
        var dr=await fetch(CF_API+'/posts/'+encodeURIComponent(String(id))+'/download',{
          method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',body:JSON.stringify({username:(currentUser&&currentUser.name)||'anon'})
        });
        var dj=await dr.json().catch(function(){return{}});
        if(dj&&dj.downloads_count!=null){post.downloadsCount=Number(dj.downloads_count)||0;}
      }catch(e){console.warn('Cloudflare download counter',e)}
      if(sb){
        try{
          var n=(post.downloadsCount||0)+1;
          post.downloadsCount=n;
          sb.from('posts').update({downloads_count:n}).eq('id',id).then(function(){});
        }catch(e){}
      }
      var ok=0;
      for(var i=0;i<imgs.length;i++){
        var src=typeof publicMediaUrl==='function'?publicMediaUrl(imgs[i]):imgs[i];
        var fetchSrc=typeof fetchableMediaUrl==='function'?fetchableMediaUrl(imgs[i]):src;
        try{
          var res=await fetch(fetchSrc,{mode:'cors'});
          if(!res.ok)throw new Error('fetch');
          var blob=await res.blob();
          var url=URL.createObjectURL(blob);
          var a=document.createElement('a');
          a.href=url;
          a.download='ruiningsubs-'+id+'-'+(i+1)+( /\.mp4/i.test(src)?'.mp4':'.jpg');
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function(u){URL.revokeObjectURL(u)}.bind(null,url),2000);
          ok++;
        }catch(e){
          // mobile / CORS fallback: open image — user can hold to save
          try{
            var w=window.open(src,'_blank');
            if(!w){
              var a2=document.createElement('a');
              a2.href=src;a2.target='_blank';a2.rel='noopener';
              document.body.appendChild(a2);a2.click();document.body.removeChild(a2);
            }
          }catch(e2){}
        }
      }
      if(ok)toast('Saved '+ok+' photo(s)');
      else toast('Image opened — hold photo → Save Image');
      try{renderPosts()}catch(e){}
      if(currentDetailId===id)try{openDetail(id)}catch(e){}
    }
    
    function profileViewIsNormal(p){
      // A post with a live/extended timer belongs in Extended even if an old
      // `normal_feed` tag is still attached to it. Permanent wall/profile posts
      // belong in Normal.
      if(!p)return true;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      if(tg.indexOf('generated_id')>=0||tg.indexOf('generated_pea')>=0||tg.indexOf('pea')>=0||tg.indexOf('idcard')>=0)return true;
      if(tg.indexOf('profile_gallery')>=0 || tg.indexOf('profile_only')>=0)return true;
      var exp=Number(p.expires||0);
      if(exp>0 && exp>Date.now())return false; // active exposure => Extended
      return true; // permanent wall post => Normal
    }
    function normalProfilePostHtml(p){
      var imgs=p.images&&p.images.length?p.images:parseImages(p.image);
      imgs=(imgs||[]).filter(Boolean).slice(0,5);
      var text=esc(p.desc||'');
      var media=imgs.length?'<div class="npp-media"><img src="'+imgs[0]+'" alt="" loading="lazy"/></div>':'';
      if(!text && !media)return '';
      return '<article class="normal-profile-post" id="normal-pg-post-'+String(p.id)+'">'
        +'<div class="npp-head"><div class="av">'+avatarHtml(p.user)+'</div>'
        +'<div class="npp-meta"><div class="npp-user">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user):p.user)+'</div><div class="npp-time">'+ago(p.created)+'</div></div></div>'
        +media+'<div class="npp-body">'+(text?'<div class="npp-text">'+text+'</div>':'')+'</div>'
        +'<div class="npp-stats"><span>👀 '+displayViews(p.views||0)+'</span><span>❤️ '+(p.likes||0)+'</span></div>'
        +'</article>';
    }
    // Profile-only photo albums (not Wall / Extend / games / IDs). Kept as a secondary strip.
    function isPureProfileGalleryPost(p){
      if(!p)return false;
      try{if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)) return false}catch(e){}
      try{if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return false}catch(e){}
      try{if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)) return false}catch(e){}
      try{if(typeof isWallTimedPost==='function'&&isWallTimedPost(p)) return false}catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      var gal=tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0;
      if(!gal) return false;
      // Wall-composed permanent posts keep normal_feed and belong in publication history.
      if(tg.indexOf('normal_feed')>=0) return false;
      return true;
    }
    function mergeProfilePublicationSources(primary, extras){
      var list=[];
      try{list=(typeof dedupePostList==='function'?dedupePostList:function(a){return a||[]})([].concat(primary||[]).concat(extras||[]))}catch(e){list=(primary||[]).concat(extras||[])}
      return (list||[]).filter(function(p){
        if(!p||p.id==null) return false;
        try{if(typeof isDeletedId==='function'&&isDeletedId(p.id)) return false}catch(e){}
        try{if(typeof profileMediaOk==='function'&&!profileMediaOk(p)) return false}catch(e){}
        return true;
      });
    }
    // Complete publication history for a profile — same records as global feeds (no copies).
    function profilePublicationsHtml(items, opts){
      opts=opts||{};
      var mine=!!opts.mine;
      var list=mergeProfilePublicationSources(items, []);
      try{
        list=list.filter(function(p){return !(typeof isStoryPost==='function'&&isStoryPost(p))});
      }catch(e){}
      try{
        list.sort(function(a,b){
          var af=typeof isFeatured==='function'&&isFeatured(a)?1:0;
          var bf=typeof isFeatured==='function'&&isFeatured(b)?1:0;
          if(bf!==af) return bf-af;
          return (Number(b.created)||0)-(Number(a.created)||0);
        });
      }catch(e){}
      var history=list.filter(function(p){return !isPureProfileGalleryPost(p)});
      var galleryOnly=list.filter(isPureProfileGalleryPost);
      if(!history.length && !galleryOnly.length){
        return '<div class="gallery-empty">'+(opts.empty||'No publications yet')+'</div>';
      }
      var html='';
      if(history.length){
        html+='<div class="gallery-section" style="border-top:0;padding-top:0;margin-top:4px">'
          +'<div class="gallery-head"><h3>Publications</h3><span class="gallery-count">'+history.length+'</span></div>'
          +'<div class="user-posts-grid">'+history.map(function(p){
            try{return postCardHtml(p,true)}catch(e){return ''}
          }).filter(Boolean).join('')+'</div></div>';
      }
      if(galleryOnly.length){
        html+='<div style="font-size:12px;color:var(--muted);margin:14px 0 8px;font-weight:700">PROFILE PHOTOS</div>';
        html+='<div class="profile-gallery-feed">'+galleryOnly.map(function(pp){
          try{
            if(typeof isVideoPost==='function'&&isVideoPost(pp)) return postCardHtml(pp,true);
            return profileGalleryPostHtml(pp, mine);
          }catch(e){return ''}
        }).filter(Boolean).join('')+'</div>';
      }
      return html;
    }
    window.isPureProfileGalleryPost=isPureProfileGalleryPost;
    window.profilePublicationsHtml=profilePublicationsHtml;
    function setProfileFeedView(view){
      // Profiles always show complete publication history (all types). Legacy
      // Extended/Wall tabs stay hidden; keep the API for callers.
      view=view==='normal'?'normal':(view==='all'?'all':'extended');
      window.__profileFeedView='all';
      document.querySelectorAll('#profile-feed-tabs .profile-feed-tab').forEach(function(b){
        b.classList.toggle('active', false);
      });
      var box=document.getElementById('user-posts');
      if(!box)return;
      var gallery=window.__profileGalleryItems||[];
      var uname=viewingUser||'';
      var mine=false;
      try{mine=!!(currentUser&&currentUser.name&&accountNamesMatch(uname, currentUser.name))}catch(e){}
      box.innerHTML=profilePublicationsHtml(gallery,{mine:mine});
      try{setupProfileGallerySwipes()}catch(e){}
    }
    function setupProfileFeedTabs(){
      document.querySelectorAll('#profile-feed-tabs .profile-feed-tab').forEach(function(b){
        if(b.__wired)return;
        b.__wired=true;
        b.onclick=function(){setProfileFeedView('all')};
      });
    }

function profileStatsHtml(userPosts, extra){
      extra=extra||{};
      var v=0,l=0,e=0,c=extra.comments||0,sv=extra.saves||0,dl=0,imgN=0;
      userPosts.forEach(function(p){
        v+=displayViews(p.views||0);l+=p.likes||0;e+=p.extensions||0;dl+=postDlCount(p);
        try{
          var imgs=p.images&&p.images.length?p.images:(typeof parseImages==='function'?parseImages(p.image):[]);
          if(imgs&&imgs.length) imgN+=imgs.length;
          else if(p.image) imgN+=1;
        }catch(eImg){if(p&&p.image)imgN+=1}
      });
      // Total time exposed = ONLY real feed exposures.
      // Permanent profile gallery photos and generated IDs must never count.
      var exposedMs=0;
      userPosts.forEach(function(p){
        if(isProfileOnly(p))return;
        var a=p.created||0,b=p.expires||0;
        if(a&&b&&b>a)exposedMs+=(b-a);
      });
      var exposedLabel=exposedMs?fmt(exposedMs).replace('EXPIRED','0'):'0';
      // XP / Score of THIS profile only (never mix with logged-in user)
      var isOwn=!extra.username||(currentUser&&accountNamesMatch(extra.username, currentUser.name));
      var xp=0;
      if(isOwn){
        xp=getUserXp();
        if(extra.xp!=null)xp=Math.max(xp,Number(extra.xp)||0);
      }else{
        xp=(extra.xp!=null)?(Number(extra.xp)||0):0;
      }
      var followCache={followers:extra.followers,following:extra.following};
      try{
        if((followCache.followers==null||followCache.following==null)&&window.__profileFollowCache&&extra.username){
          var cached=window.__profileFollowCache[normUserKey(extra.username)];
          if(cached){
            if(followCache.followers==null) followCache.followers=cached.followers;
            if(followCache.following==null) followCache.following=cached.following;
          }
        }
      }catch(eFc){}
      var followers=followCache.followers!=null?Number(followCache.followers)||0:'—';
      var following=followCache.following!=null?Number(followCache.following)||0:'—';
      function cell(iconCls, val, label, key){
        return '<div class="ps neon-stat" data-ps="'+esc(key||label.toLowerCase())+'"><div class="neon-ico '+iconCls+'"></div><strong>'+val+'</strong><span>'+label+'</span></div>';
      }
      var lv=typeof levelForXp==='function'?levelForXp(xp):null;
      var st=isOwn&&typeof getStreakState==='function'?getStreakState(extra.username||(currentUser&&currentUser.name)):{current:0,best:0};
      // Own profile: XP/level/streak live ONLY in #profile-level-card (paintProfileRetention).
      var levelLine='';
      if(!isOwn){
        levelLine=lv
          ?('<div class="xp-banner" style="flex-direction:column;align-items:stretch;gap:6px;margin:0 4px 8px">'
            +'<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">'
            +'<div><strong style="font-size:15px">'+(lv.current.icon||'⭐')+' '+esc(lv.current.name)+'</strong>'
            +'<div style="font-size:11px;color:var(--muted);margin-top:2px">'+xp.toLocaleString()+' / '+lv.ceil.toLocaleString()+' XP'
            +(lv.next?(' · '+lv.need.toLocaleString()+' to '+lv.next.name):'')
            +'</div></div>'
            +'<div class="rs-streak-chip" style="margin:0">🔥 '+(Number(st.current)||0)+'d</div></div>'
            +'<div class="rs-xp-bar"><i style="width:'+lv.pct+'%"></i></div></div>')
          :('<div class="xp-banner" style="margin:0 4px 8px"><div class="neon-ico ico-xp"></div><div><strong>'+xp.toLocaleString()+'</strong><span>XP</span></div></div>');
      }
      return levelLine
        +'<div class="profile-stats-grid">'
        +cell('ico-xp',xp.toLocaleString(),'Score','score')
        +cell('ico-views',v,'Views','views')
        +cell('ico-likes',l,'Likes','likes')
        +cell('ico-extends',e,'Extends','extends')
        +cell('ico-saves',sv,'Saves','saves')
        +cell('ico-comments',c,'Comments','comments')
        +cell('ico-images',imgN,'Images','images')
        +cell('ico-downloads',dl,'Downloads','downloads')
        +cell('ico-followers',followers,'Followers','followers')
        +cell('ico-following',following,'Following','following')
        +'<div class="ps neon-stat ps-wide" data-ps="exposed"><div class="neon-ico ico-time"></div><strong>'+exposedLabel+'</strong><span>Total time exposed</span></div>'
        +'</div>';
    }
    /* —— Community retention (XP / levels / streak / badges) ——
       Modular layer on profiles.xp + notifications + follows.
       PHASE 1: XP + Levels hardened (caps, event IDs, remote sync, level-up UI).
       Does NOT touch payments, auth, publish, or delete rules. */
    var RS_LEVELS=[
      {id:'rookie',name:'Rookie',min:0,icon:'🌱'},
      {id:'regular',name:'Regular',min:200,icon:'⭐'},
      {id:'insider',name:'Insider',min:800,icon:'🔥'},
      {id:'elite',name:'Elite',min:2000,icon:'👑'},
      {id:'legend',name:'Legend',min:5000,icon:'💎'}
    ];
    // Hard daily ceiling across ALL XP actions (anti-farm). Challenges share this + sub-cap.
    var RS_DAILY_XP_CAP=400;
    var RS_GAME_XP_CAP=150; // legacy name; challenges use RS_CHALLENGE_XP_CAP
    var RS_XP_ACTIONS={
      daily_login:{xp:10,dailyCap:1,dedupe:'day'},
      like:{xp:5,dailyCap:40,dedupe:'post'},
      react:{xp:5,dailyCap:40,dedupe:'post'},
      comment:{xp:10,dailyCap:20,dedupe:'post'},
      publish:{xp:25,dailyCap:8,dedupe:'post'},
      profile_gallery:{xp:25,dailyCap:8,dedupe:'post'},
      viral:{xp:50,dailyCap:5,dedupe:'post'},
      streak_3:{xp:10,dailyCap:1,dedupe:'forever'},
      streak_7:{xp:25,dailyCap:1,dedupe:'forever'},
      streak_14:{xp:50,dailyCap:1,dedupe:'forever'},
      streak_30:{xp:100,dailyCap:1,dedupe:'forever'},
      // Challenges + daily devotion (XP buckets; ref = challengeId:day)
      daily_reward:{xp:10,dailyCap:1,dedupe:'day'},
      daily_reward_bonus:{xp:20,dailyCap:1,dedupe:'day'},
      map_pin:{xp:10,dailyCap:1,dedupe:'forever'},
      challenge_xp_10:{xp:10,dailyCap:8,dedupe:'post',game:1},
      challenge_xp_15:{xp:15,dailyCap:6,dedupe:'post',game:1},
      challenge_xp_20:{xp:20,dailyCap:5,dedupe:'post',game:1},
      challenge_xp_25:{xp:25,dailyCap:4,dedupe:'post',game:1},
      challenge_xp_35:{xp:35,dailyCap:3,dedupe:'post',game:1},
      challenge_xp_50:{xp:50,dailyCap:2,dedupe:'post',game:1},
      game_word_win:{xp:20,dailyCap:4,dedupe:'post',game:1},
      game_ttt_win:{xp:25,dailyCap:4,dedupe:'post',game:1},
      game_ttt_draw:{xp:10,dailyCap:4,dedupe:'post',game:1},
      game_play:{xp:5,dailyCap:6,dedupe:'post',game:1},
      // legacy game keys kept inert for old ledger rows
      game_daily_sub:{xp:12,dailyCap:1,dedupe:'day',game:1},
      game_obedience:{xp:15,dailyCap:1,dedupe:'day',game:1},
      game_tribute:{xp:8,dailyCap:1,dedupe:'day',game:1},
      game_exposure:{xp:12,dailyCap:1,dedupe:'day',game:1},
      game_devotion:{xp:10,dailyCap:1,dedupe:'day',game:1},
      game_sequence:{xp:15,dailyCap:1,dedupe:'day',game:1},
      level_reward:{xp:30,dailyCap:20,dedupe:'forever'},
      xp_goal_10k:{xp:100,dailyCap:1,dedupe:'forever'},
      // legacy soft awards — capped so old callers cannot farm
      save:{xp:2,dailyCap:15,dedupe:'post'},
      download:{xp:2,dailyCap:10,dedupe:'post'},
      extend:{xp:3,dailyCap:15,dedupe:'post'}
    };
    var RS_XP_GOAL_TARGET=10000;
    var __xpGrantBusy=false;
    var RS_BADGE_DEFS={
      first_post:{icon:'🏆',label:'First Post'},
      streak_7:{icon:'🔥',label:'7 Day Streak'},
      likes_100:{icon:'❤️',label:'100 Likes'},
      comments_50:{icon:'💬',label:'50 Comments'},
      elite:{icon:'👑',label:'Reached Elite'},
      trending_creator:{icon:'🚀',label:'Trending Creator'},
      first_game:{icon:'🎮',label:'First Challenge'},
      gamer_7:{icon:'🕹️',label:'7 Day Discipline'},
      quiz_ace:{icon:'🧠',label:'Devoted Mind'},
      memory_master:{icon:'👑',label:'Obedience Rank'},
      speed_demon:{icon:'⚡',label:'Tribute Reflex'},
      word_smith:{icon:'📸',label:'Exposure Ready'},
      daily_7:{icon:'📅',label:'7 Day Devotion'},
      goal_10k:{icon:'🏆',label:'10K XP Goal'}
    };
    function rsDayKey(ts){
      var d=new Date(ts||Date.now());
      return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function rsPrevDayKey(key){
      var p=String(key||'').split('-');
      if(p.length!==3)return '';
      var d=new Date(Number(p[0]),Number(p[1])-1,Number(p[2]));
      d.setDate(d.getDate()-1);
      return rsDayKey(d.getTime());
    }
    function getUserXp(){
      if(!currentUser||!currentUser.name)return 0;
      try{
        var m=JSON.parse(localStorage.getItem('rs_xp')||'{}')||{};
        var n=Number(m[currentUser.name]||0)||0;
        if(n>0)return n;
        var best=0;
        Object.keys(m).forEach(function(k){var v=Number(m[k]||0)||0;if(v>best)best=v});
        if(best>0){
          m[currentUser.name]=best;
          localStorage.setItem('rs_xp',JSON.stringify(m));
          return best;
        }
        return 0;
      }catch(e){return 0}
    }
    function setUserXp(n, meta){
      if(!currentUser||!currentUser.name)return;
      n=Math.max(0,Number(n)||0);
      try{
        var m=JSON.parse(localStorage.getItem('rs_xp')||'{}')||{};
        m[currentUser.name]=n;
        localStorage.setItem('rs_xp',JSON.stringify(m));
      }catch(e){}
      // Sync total to existing profiles.xp (no new payment tables; no throne_events).
      if(sb&&isRegistered()){
        var payload={username:currentUser.name,xp:n,updated_at:new Date().toISOString()};
        sb.from('profiles').upsert(payload).then(function(r){
          if(r&&r.error)console.warn('xp save',r.error.message);
        }).catch(function(){});
      }
    }
    function levelForXp(xp){
      xp=Math.max(0,Number(xp)||0);
      var cur=RS_LEVELS[0], next=null;
      for(var i=0;i<RS_LEVELS.length;i++){
        if(xp>=RS_LEVELS[i].min) cur=RS_LEVELS[i];
        else{next=RS_LEVELS[i];break}
      }
      var floor=cur.min;
      var ceil=next?next.min:(cur.min+1000);
      var need=Math.max(0,ceil-xp);
      var pct=Math.max(0,Math.min(100, Math.round(((xp-floor)/Math.max(1,ceil-floor))*100)));
      return {current:cur,next:next,xp:xp,need:need,pct:pct,ceil:ceil};
    }
    function makeXpEventId(action, refId, day){
      var user=(currentUser&&currentUser.name)||'anon';
      var rule=RS_XP_ACTIONS[action]||{};
      var ref=rule.dedupe==='day' ? String(day||rsDayKey()) : String(refId||'');
      var dayPart=rule.dedupe==='forever'?'once':String(day||rsDayKey());
      // Stable unique reward id — refresh-safe, not Date.now()-based
      return 'xp:'+user+':'+action+':'+ref+':'+dayPart;
    }
    function loadXpLedger(){
      try{return JSON.parse(localStorage.getItem('rs_xp_ledger')||'{}')||{}}catch(e){return{}}
    }
    function saveXpLedger(m){
      try{
        Object.keys(m||{}).forEach(function(user){
          var days=Object.keys(m[user]||{});
          if(days.length>12){
            days.sort();
            days.slice(0,days.length-10).forEach(function(d){delete m[user][d]});
          }
        });
        localStorage.setItem('rs_xp_ledger',JSON.stringify(m||{}));
      }catch(e){}
    }
    function dayXpTotal(bucket){
      var total=0;
      try{
        var counts=bucket&&bucket.counts||{};
        Object.keys(counts).forEach(function(a){
          var rule=RS_XP_ACTIONS[a];
          if(!rule)return;
          total+=(Number(counts[a])||0)*(Number(rule.xp)||0);
        });
      }catch(e){}
      return total;
    }
    function canGrantXp(action, refId){
      if(!isRegistered()||!currentUser||!currentUser.name)return {ok:false,reason:'auth'};
      if(__xpGrantBusy) return {ok:false,reason:'busy'};
      var rule=RS_XP_ACTIONS[action];
      if(!rule)return {ok:false,reason:'unknown'};
      var day=rsDayKey();
      var ledger=loadXpLedger();
      var u=ledger[currentUser.name]||(ledger[currentUser.name]={});
      var forever=u.__forever||(u.__forever={});
      var bucket=u[day]||(u[day]={counts:{},seen:{},events:{},earned:0,gameEarned:0});
      var amount=Number(rule.xp)||0;
      var count=Number(bucket.counts[action]||0)||0;
      if(rule.dedupe!=='forever' && count>=(rule.dailyCap||0)) return {ok:false,reason:'action_cap'};
      if(rule.dedupe==='forever' && count>=(rule.dailyCap||99)) return {ok:false,reason:'action_cap'};
      var earned=Number(bucket.earned);
      if(!isFinite(earned)||earned<0) earned=dayXpTotal(bucket);
      if(earned+amount>RS_DAILY_XP_CAP) return {ok:false,reason:'daily_cap'};
      if(rule.game){
        var ge=Number(bucket.gameEarned)||0;
        if(ge+amount>RS_GAME_XP_CAP) return {ok:false,reason:'game_cap'};
      }
      var dedupeKey=action+'|'+(rule.dedupe==='day'?day:String(refId||''));
      if(rule.dedupe==='forever'){
        if(forever[dedupeKey]) return {ok:false,reason:'dup'};
      }else if(rule.dedupe && bucket.seen[dedupeKey]){
        return {ok:false,reason:'dup'};
      }
      var eventId=makeXpEventId(action, refId, day);
      if(bucket.events&&bucket.events[eventId]) return {ok:false,reason:'dup_event'};
      if(rule.dedupe==='forever' && forever[eventId]) return {ok:false,reason:'dup_event'};
      return {ok:true,day:day,ledger:ledger,bucket:bucket,forever:forever,dedupeKey:dedupeKey,rule:rule,eventId:eventId,earned:earned};
    }
    function persistXpEventRemote(eventId, action, amount){
      // Reuse notifications table as append-only event log (type xp_event).
      // Filtered out of the user inbox. Avoids new tables / payment tables.
      if(!sb||!isRegistered()||!currentUser||!currentUser.name||!eventId)return;
      try{
        sb.from('notifications').insert({
          to_username:currentUser.name,
          from_username:'system',
          type:'xp_event',
          post_id:null,
          message:JSON.stringify({id:eventId,action:action,xp:amount,day:rsDayKey()})
        }).then(function(){}).catch(function(){});
      }catch(e){}
    }
    function mergeRemoteXpEventsIntoLedger(){
      if(!sb||!isRegistered()||!currentUser||!currentUser.name)return Promise.resolve();
      return sb.from('notifications').select('message,created_at,type')
        .eq('to_username',currentUser.name).eq('type','xp_event')
        .order('created_at',{ascending:false}).limit(120)
        .then(function(r){
          var rows=(r&&r.data)||[];
          if(!rows.length)return;
          var ledger=loadXpLedger();
          var u=ledger[currentUser.name]||(ledger[currentUser.name]={});
          rows.forEach(function(row){
            var msg=row.message, obj=null;
            try{obj=typeof msg==='string'?JSON.parse(msg):msg}catch(e){obj=null}
            var eventId=obj&&obj.id?String(obj.id):(typeof msg==='string'?msg:'');
            if(!eventId)return;
            var day=(obj&&obj.day)||rsDayKey(new Date(row.created_at).getTime());
            var bucket=u[day]||(u[day]={counts:{},seen:{},events:{},earned:0});
            if(bucket.events[eventId])return;
            bucket.events[eventId]=1;
            var action=obj&&obj.action;
            if(action&&RS_XP_ACTIONS[action]){
              var rule=RS_XP_ACTIONS[action];
              var refPart=eventId.split(':')[3]||day;
              var dedupeKey=action+'|'+(rule.dedupe==='day'?day:refPart);
              if(rule.dedupe==='forever'){
                u.__forever=u.__forever||{};
                u.__forever[dedupeKey]=1;
                u.__forever[eventId]=1;
              }else{
                bucket.seen[dedupeKey]=1;
              }
              bucket.counts[action]=(Number(bucket.counts[action]||0)||0)+1;
              var amt=(Number(obj.xp)||Number(rule.xp)||0);
              bucket.earned=(Number(bucket.earned)||0)+amt;
              if(rule.game) bucket.gameEarned=(Number(bucket.gameEarned)||0)+amt;
            }
          });
          ledger[currentUser.name]=u;
          saveXpLedger(ledger);
        }).catch(function(){});
    }
    function showLevelUp(level, extra){
      try{
        var el=document.getElementById('rs-levelup');
        if(!el||!level)return;
        extra=extra||{};
        var icon=document.getElementById('rs-lu-icon');
        var title=document.getElementById('rs-lu-title');
        var sub=document.getElementById('rs-lu-sub');
        if(icon)icon.textContent=level.icon||'⭐';
        var num=extra.toNum||numericLevelForXp(extra.xp!=null?extra.xp:getUserXp());
        if(title)title.textContent='LEVEL UP · '+num+' · '+String(level.name||'').toUpperCase();
        if(sub){
          var bits=[];
          if(extra.fromNum!=null) bits.push('Was level '+extra.fromNum);
          bits.push((Number(extra.xp!=null?extra.xp:getUserXp())||0).toLocaleString()+' XP');
          if(extra.reward) bits.push(extra.reward);
          else{
            var next=null;
            for(var i=0;i<RS_LEVELS.length;i++){if(RS_LEVELS[i].id===level.id){next=RS_LEVELS[i+1]||null;break}}
            if(next) bits.push('Next rank: '+next.icon+' '+next.name);
          }
          sub.textContent=bits.join(' · ');
        }
        el.classList.add('show');
        clearTimeout(window.__rsLuTimer);
        window.__rsLuTimer=setTimeout(function(){hideLevelUp()},5200);
      }catch(e){}
    }
    function hideLevelUp(){
      try{document.getElementById('rs-levelup').classList.remove('show')}catch(e){}
    }
    window.hideLevelUp=hideLevelUp;
    function grantXp(action, refId, silent){
      var gate=canGrantXp(action, refId);
      if(!gate.ok)return 0;
      var amount=Number(gate.rule.xp)||0;
      if(amount<=0)return 0;
      __xpGrantBusy=true;
      try{
        var before=getUserXp();
        var beforeLv=levelForXp(before).current;
        var beforeNum=numericLevelForXp(before);
        gate.bucket.counts[action]=(Number(gate.bucket.counts[action]||0)||0)+1;
        if(gate.rule.dedupe==='forever'){
          gate.forever[gate.dedupeKey]=1;
          gate.forever[gate.eventId]=1;
          gate.ledger[currentUser.name].__forever=gate.forever;
        }else if(gate.dedupeKey){
          gate.bucket.seen[gate.dedupeKey]=1;
        }
        gate.bucket.events=gate.bucket.events||{};
        gate.bucket.events[gate.eventId]=1;
        gate.bucket.earned=(Number(gate.earned)||0)+amount;
        if(gate.rule.game) gate.bucket.gameEarned=(Number(gate.bucket.gameEarned)||0)+amount;
        saveXpLedger(gate.ledger);
        var next=before+amount;
        setUserXp(next,{eventId:gate.eventId,action:action});
        persistXpEventRemote(gate.eventId, action, amount);
        var afterLv=levelForXp(next).current;
        var afterNum=numericLevelForXp(next);
        if(afterLv.id!==beforeLv.id || afterNum>beforeNum){
          try{unlockBadge(afterLv.id==='elite'||afterLv.id==='legend'?'elite':null)}catch(e){}
          try{
            if(typeof pushNotif==='function'){
              pushNotif(currentUser.name,'system','level',null,'👑 Level '+afterNum+' · '+afterLv.icon+' '+afterLv.name);
            }
          }catch(e){}
          // Nested level-reward grants need the busy lock released briefly
          __xpGrantBusy=false;
          var rewardTxt='';
          try{rewardTxt=claimLevelRewardsUpTo(afterNum)||''}catch(e){}
          __xpGrantBusy=true;
          try{showLevelUp(afterLv,{fromNum:beforeNum,toNum:afterNum,xp:next,reward:rewardTxt})}catch(e){}
          if(!silent) try{toast(afterLv.icon+' Level up · '+afterLv.name)}catch(e){}
        }
        try{maybeUnlockXpGoalReward(next, silent)}catch(e){}
        try{
          if(document.getElementById('panel-profile')&&document.getElementById('panel-profile').classList.contains('active')){
            paintProfileRetention();
            updateProfilePanel();
          }
          if((document.getElementById('panel-challenges')&&document.getElementById('panel-challenges').classList.contains('active'))
            ||(document.getElementById('panel-games')&&document.getElementById('panel-games').classList.contains('active'))){
            try{renderChallengesHub()}catch(e){try{renderGamesHub()}catch(e2){}}
          }
        }catch(e){}
        return amount;
      }finally{
        __xpGrantBusy=false;
      }
    }
    // Back-compat wrapper — MUST use stable refs (never Date.now) to avoid farm-by-refresh
    async function awardXp(amount, reason, refId){
      if(!isRegistered()||!currentUser||!currentUser.name)return;
      reason=String(reason||'misc');
      var map={react:'like',comment:'comment',publish:'publish',profile_gallery:'profile_gallery',save:'save',download:'download',extend:'extend',daily:'daily_login'};
      var action=map[reason]||(RS_XP_ACTIONS[reason]?reason:null);
      if(!action){
        var soft=canGrantXp('save', 'legacy:'+reason);
        if(soft.ok) grantXp('save', 'legacy:'+reason, true);
        return;
      }
      var rule=RS_XP_ACTIONS[action];
      var stable=refId!=null&&String(refId)!==''?String(refId):null;
      if(!stable){
        if(rule&&rule.dedupe==='day') stable=rsDayKey();
        else{
          // No stable ref for post-scoped actions → refuse (prevents timestamp farming)
          return;
        }
      }
      grantXp(action, stable, true);
    }
    function loadStreakMap(){
      try{return JSON.parse(localStorage.getItem('rs_streak')||'{}')||{}}catch(e){return{}}
    }
    function saveStreakMap(m){
      try{localStorage.setItem('rs_streak',JSON.stringify(m||{}))}catch(e){}
    }
    function getStreakState(username){
      username=username||(currentUser&&currentUser.name)||'';
      var m=loadStreakMap();
      return m[username]||{current:0,best:0,lastDay:'',days:[]};
    }
    function streakRewardAction(n){
      if(n===3)return 'streak_3';
      if(n===7)return 'streak_7';
      if(n===14)return 'streak_14';
      if(n===30)return 'streak_30';
      return '';
    }
    function nextStreakReward(n){
      var steps=[3,7,14,30];
      for(var i=0;i<steps.length;i++){if(n<steps[i])return steps[i]}
      return 30+Math.ceil((n-30+1)/30)*30;
    }
    function tickDailyRetention(){
      if(!isRegistered()||!currentUser||!currentUser.name)return null;
      var user=currentUser.name;
      var today=rsDayKey();
      var map=loadStreakMap();
      var st=map[user]||{current:0,best:0,lastDay:'',days:[]};
      if(st.lastDay===today){
        grantXp('daily_login','login:'+today,true);
        return st;
      }
      var yest=rsPrevDayKey(today);
      if(st.lastDay===yest) st.current=(Number(st.current)||0)+1;
      else st.current=1;
      st.best=Math.max(Number(st.best)||0, st.current);
      st.lastDay=today;
      st.days=(st.days||[]).concat([today]).slice(-40);
      map[user]=st;
      saveStreakMap(map);
      grantXp('daily_login','login:'+today,true);
      var reward=streakRewardAction(st.current);
      if(reward){
        // Forever-deduped milestone — cannot re-claim the same streak reward
        grantXp(reward, 'milestone:'+reward, true);
        if(st.current>=7) unlockBadge('streak_7');
        try{pushNotif(user,'system','streak',null,'🔥 '+st.current+' day streak · bonus XP')}catch(e){}
      }
      try{paintProfileRetention()}catch(e){}
      return st;
    }
    function loadBadgeMap(){
      try{return JSON.parse(localStorage.getItem('rs_badges')||'{}')||{}}catch(e){return{}}
    }
    function saveBadgeMap(m){
      try{localStorage.setItem('rs_badges',JSON.stringify(m||{}))}catch(e){}
    }
    function userBadges(username){
      username=username||(currentUser&&currentUser.name)||'';
      return (loadBadgeMap()[username])||{};
    }
    function unlockBadge(id){
      if(!id||!RS_BADGE_DEFS[id]||!currentUser||!currentUser.name)return false;
      var m=loadBadgeMap();
      var u=m[currentUser.name]||(m[currentUser.name]={});
      if(u[id])return false;
      u[id]=Date.now();
      saveBadgeMap(m);
      try{pushNotif(currentUser.name,'system','badge',null,(RS_BADGE_DEFS[id].icon||'🏆')+' Badge unlocked · '+RS_BADGE_DEFS[id].label)}catch(e){}
      try{paintProfileRetention()}catch(e){}
      return true;
    }
    function noteEngagementAuthor(username){
      if(!username)return;
      try{
        var m=JSON.parse(localStorage.getItem('rs_eng_authors')||'{}')||{};
        m[String(username).toLowerCase()]=(Number(m[String(username).toLowerCase()]||0)||0)+1;
        localStorage.setItem('rs_eng_authors',JSON.stringify(m));
      }catch(e){}
    }
    function noteEngagementTags(tags){
      try{
        var m=JSON.parse(localStorage.getItem('rs_eng_tags')||'{}')||{};
        (tags||[]).slice(0,8).forEach(function(t){
          t=String(t||'').toLowerCase().replace(/^#/,'');
          if(!t||t.indexOf('album:')===0||t.indexOf('hot:')===0||t.indexOf('optv:')===0)return;
          m[t]=(Number(m[t]||0)||0)+1;
        });
        localStorage.setItem('rs_eng_tags',JSON.stringify(m));
      }catch(e){}
    }
    function maybeViralReward(post){
      if(!post||!post.id)return;
      var score=(Number(post.likes)||0)*8+(Number(post.views)||0)+(Number(post.commentCount||post.comments)||0)*5+(typeof postHotCount==='function'?postHotCount(post):0)*12;
      if(score<80)return;
      // Reward the AUTHOR once when their post gets hot — via local flag only (author device may learn later via notif)
      try{
        var key='rs_viral_'+String(post.id);
        if(localStorage.getItem(key)==='1')return;
        localStorage.setItem(key,'1');
      }catch(e){}
      if(currentUser&&post.user&&String(post.user)===String(currentUser.name)){
        grantXp('viral', String(post.id), false);
        unlockBadge('trending_creator');
      }else if(post.user && typeof pushNotif==='function'){
        try{pushNotif(post.user,'system','trending',post.id,'🔥 Your post is trending')}catch(e){}
      }
    }
    function streakCalendarHtml(st){
      st=st||{days:[]};
      var set={};
      (st.days||[]).forEach(function(d){set[String(d)]=1});
      var today=rsDayKey();
      var parts=[];
      for(var i=6;i>=0;i--){
        var d=new Date();
        d.setDate(d.getDate()-i);
        var key=rsDayKey(d.getTime());
        var on=!!set[key]||(key===today&&(Number(st.current)||0)>0);
        var lab=String(d.getDate());
        parts.push('<span title="'+esc(key)+'" style="display:inline-flex;width:28px;height:28px;align-items:center;justify-content:center;border-radius:8px;font-size:10px;font-weight:800;'
          +(on?'background:rgba(255,106,0,.35);color:#ffd7a8;border:1px solid rgba(255,106,0,.55)':'background:#14141a;color:#6a6a72;border:1px solid #2a2a32')
          +'">'+lab+'</span>');
      }
      return '<div style="display:flex;gap:4px;margin-top:10px;justify-content:space-between" aria-label="Last 7 days">'+parts.join('')+'</div>';
    }
    function dedupeBadgeIds(badges){
      var seen={}, out=[];
      var b=badges||{};
      Object.keys(RS_BADGE_DEFS).forEach(function(id){
        if(!b[id]||seen[id])return;
        seen[id]=1;
        out.push(id);
      });
      return out;
    }
    function retentionCardHtml(xp, streak, badges){
      // PROGRESS only — achievements render once in #profile-badges-row (root-cause of badge dupe).
      var lv=levelForXp(xp);
      var st=streak||{current:0,best:0,days:[]};
      var nextLabel=lv.next?(lv.next.icon+' '+lv.next.name):'MAX';
      var dayBucket=null;
      try{
        var led=loadXpLedger();
        var un=(currentUser&&currentUser.name)||'';
        dayBucket=(led[un]&&led[un][rsDayKey()])||null;
      }catch(e){}
      var earnedToday=dayBucket?Number(dayBucket.earned)||dayXpTotal(dayBucket):0;
      var remain=Math.max(0,RS_DAILY_XP_CAP-earnedToday);
      return '<div class="rs-level-title">'+(lv.current.icon||'⭐')+' '+esc(lv.current.name.toUpperCase())+'</div>'
        +'<div class="rs-level-meta">'+Number(xp||0).toLocaleString()+' / '+Number(lv.ceil||0).toLocaleString()+' XP'
        +(lv.next?(' · '+lv.need.toLocaleString()+' to '+nextLabel):' · Legend')
        +'</div>'
        +'<div class="rs-xp-bar"><i style="width:'+lv.pct+'%"></i></div>'
        +'<div style="font-size:11px;color:#9a9aa3;margin:6px 0 0">Today '+earnedToday.toLocaleString()+' / '+RS_DAILY_XP_CAP.toLocaleString()+' XP'
        +(remain<=0?' · daily cap reached':' · '+remain.toLocaleString()+' left')+'</div>'
        +'<div style="font-size:12px;color:#cfcfd6;margin:8px 0 0">Level '+numericLevelForXp(xp)
        +' · Challenges: '+(function(){try{return Number(challengeUserState().stats.completed)||0}catch(e){return 0}})()
        +'</div>'
        +'<div class="rs-streak-chip">🔥 '+(Number(st.current)||0)+' day streak · best '+(Number(st.best)||0)
        +' · next reward @ '+nextStreakReward(Number(st.current)||0)+'d</div>'
        +streakCalendarHtml(st)
        +'<button type="button" class="btn btn-secondary" style="width:100%;margin-top:12px;min-height:44px;font-weight:900" onclick="openChallengesHub()">🎯 Open Challenges</button>';
    }
    function bumpCommentsGiven(){
      if(!currentUser||!currentUser.name)return;
      try{
        var m=JSON.parse(localStorage.getItem('rs_cmt_given')||'{}')||{};
        var u=currentUser.name;
        m[u]=(Number(m[u]||0)||0)+1;
        localStorage.setItem('rs_cmt_given',JSON.stringify(m));
        if(m[u]>=50) unlockBadge('comments_50');
      }catch(e){}
    }
    function evaluateProfileBadges(userPosts){
      if(!isRegistered()||!currentUser||!currentUser.name)return;
      try{
        var likes=0, posts=0;
        (userPosts||[]).forEach(function(p){
          if(!p)return;
          posts++;
          likes+=Number(p.likes||0)||0;
        });
        if(posts>=1) unlockBadge('first_post');
        if(likes>=100) unlockBadge('likes_100');
        var lv=levelForXp(getUserXp());
        if(lv&&(lv.current.id==='elite'||lv.current.id==='legend')) unlockBadge('elite');
        var st=getStreakState(currentUser.name);
        if((Number(st.current)||0)>=7||(Number(st.best)||0)>=7) unlockBadge('streak_7');
      }catch(e){}
    }
    async function notifyFollowersOfPublish(postId, title){
      if(!sb||!isRegistered()||!currentUser||!currentUser.name||!postId)return;
      try{
        var r=await sb.from('follows').select('follower').eq('following',currentUser.name).limit(60);
        var rows=(r&&r.data)||[];
        var msg='🔔 @'+currentUser.name+' posted'+(title?(' · '+String(title).slice(0,60)):'');
        for(var i=0;i<rows.length;i++){
          var f=rows[i]&&rows[i].follower;
          if(!f||f===currentUser.name)continue;
          try{await pushNotif(f,currentUser.name,'post',postId,msg)}catch(e){}
        }
      }catch(e){}
    }
    function paintProfileRetention(){
      var card=document.getElementById('profile-level-card');
      var row=document.getElementById('profile-badges-row');
      if(!card)return;
      if(!isRegistered()||!currentUser||!currentUser.name){
        card.style.display='none';
        if(row)row.style.display='none';
        return;
      }
      tickDailyRetention();
      var xp=getUserXp();
      var st=getStreakState(currentUser.name);
      var badges=userBadges(currentUser.name);
      card.style.display='block';
      card.innerHTML=retentionCardHtml(xp,st,badges);
      if(row){
        var ids=dedupeBadgeIds(badges);
        var html=ids.map(function(id){
          var def=RS_BADGE_DEFS[id]||{icon:'*',label:id};
          return '<span class="rs-badge-pill" data-badge-id="'+esc(id)+'">'+(def.icon||'*')+' '+esc(def.label)+'</span>';
        }).join('');
        row.innerHTML=html;
        row.style.display=html?'flex':'none';
      }
    }
    async function loadXpFromProfile(){
      if(!sb||!isRegistered()||!currentUser||!currentUser.name)return;
      try{await mergeRemoteXpEventsIntoLedger()}catch(e){}
      try{
        var r=await sb.from('profiles').select('xp').eq('username',currentUser.name).maybeSingle();
        if(r.data&&r.data.xp!=null){
          var local=getUserXp();
          var remote=Number(r.data.xp)||0;
          // Prefer higher total to avoid clobbering cross-device progress; ledger blocks re-grants.
          if(remote>local)setUserXp(remote);
          else if(local>remote){try{await sb.from('profiles').update({xp:local}).eq('username',currentUser.name)}catch(e){}}
        }
      }catch(e){}
      try{tickDailyRetention();paintProfileRetention()}catch(e){}
    }
    window.grantXp=grantXp;
    window.levelForXp=levelForXp;
    window.getStreakState=getStreakState;
    window.tickDailyRetention=tickDailyRetention;
    window.unlockBadge=unlockBadge;
    window.paintProfileRetention=paintProfileRetention;
    window.evaluateProfileBadges=evaluateProfileBadges;
    window.notifyFollowersOfPublish=notifyFollowersOfPublish;
    window.bumpCommentsGiven=bumpCommentsGiven;
    window.canGrantXp=canGrantXp;
    window.makeXpEventId=makeXpEventId;
    window.RS_DAILY_XP_CAP=RS_DAILY_XP_CAP;
    window.RS_LEVELS=RS_LEVELS;
    window.RS_GAME_XP_CAP=RS_GAME_XP_CAP;

    /* —— Challenges system (replaces arcade Games) ——
       Autonomous daily missions for the findom/submission community.
       Reuses grantXp anti-farm. No payment/Coins changes. */
    var RS_XP_PER_NUMERIC_LEVEL=100;
    var RS_CHALLENGE_XP_CAP=150;
    var RS_GAME_XP_CAP=RS_CHALLENGE_XP_CAP; // alias for older callers
    var RS_LEVEL_REWARDS={
      2:{xpAction:'level_reward',ref:'lvl2',badge:null,label:'+30 XP kickoff'},
      3:{xpAction:'level_reward',ref:'lvl3',badge:null,label:'+30 XP boost'},
      5:{xpAction:'level_reward',ref:'lvl5',badge:'quiz_ace',label:'+30 XP · Devotion path'},
      10:{xpAction:'level_reward',ref:'lvl10',badge:'memory_master',label:'+30 XP · Obedience path'},
      15:{xpAction:'level_reward',ref:'lvl15',badge:'speed_demon',label:'+30 XP · Discipline path'},
      20:{xpAction:'level_reward',ref:'lvl20',badge:'word_smith',label:'+30 XP · Exposure path'}
    };
    var RS_DIFF_XP={EASY:10,MEDIUM:20,HARD:35,ELITE:50};
    // Actionable daily missions — short, verifiable, community-themed (not school prompts).
    var RS_CHALLENGE_POOL=[
      // Hidden from active UI (kept for historical completions — do not delete id)
      {id:'ob_evening',cat:'OBEDIENCE',icon:'👑',title:'DAILY REPORT',desc:'Legacy daily report.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Today I kept discipline by…',hidden:true},
      // OBEDIENCE — short actionable
      {id:'ob_yes',cat:'OBEDIENCE',icon:'👑',title:'RETO RÁPIDO',desc:'Haz una acción pequeña ahora (ordenar, hidratarte o postura) y confírmala.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Acción completada:'},
      {id:'ob_timer',cat:'OBEDIENCE',icon:'👑',title:'15 MINUTOS',desc:'Pon un timer de 15 min, termina una tarea útil y reporta qué hiciste.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Tarea terminada:'},
      {id:'ob_focus',cat:'OBEDIENCE',icon:'👑',title:'FOCO',desc:'10 minutos en perfil o Wall sin cambiar de app. Di el resultado.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Resultado:'},
      // EXPOSURE
      // Removed from Daily Challenges UI (kept id for historical completions)
      {id:'exp_presence',cat:'EXPOSURE',icon:'📸',title:'PRESENCIA',desc:'Publica en Wall y di en una frase qué decidiste mostrar.',difficulty:'MEDIUM',evidence:'SCREENSHOT',validate:'photo',hours:24,prompt:'¿Qué mostraste?',hidden:true},
      {id:'exp_wall',cat:'EXPOSURE',icon:'📸',title:'CHECK-IN WALL',desc:'Publica algo nuevo en Wall y sube captura del post.',difficulty:'HARD',evidence:'SCREENSHOT',validate:'photo',hours:24},
      {id:'exp_caption',cat:'EXPOSURE',icon:'📸',title:'CAPTION',desc:'Escribe un caption corto que asuma lo que compartes.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Tu caption:'},
      {id:'exp_photo',cat:'EXPOSURE',icon:'📸',title:'FOTO PRESENCIA',desc:'Sube una foto de presencia que estés dispuesto a sostener.',difficulty:'MEDIUM',evidence:'IMAGE',validate:'photo',hours:24},
      // PROFILE
      {id:'pro_check',cat:'PROFILE',icon:'🎯',title:'PRUEBA DE PERFIL',desc:'Actualiza bio y avatar para que reflejen tu estilo. Luego presenta evidencia.',difficulty:'MEDIUM',evidence:'PROFILE_ACTION',validate:'bio',hours:24,hidden:true},
      {id:'pro_bio',cat:'PROFILE',icon:'🎯',title:'BIO RÁPIDA',desc:'Reescribe tu bio en una línea clara.',difficulty:'EASY',evidence:'PROFILE_ACTION',validate:'bio',hours:24},
      {id:'pro_avatar',cat:'PROFILE',icon:'🎯',title:'AVATAR',desc:'Cambia tu avatar a uno que defenderías en público.',difficulty:'MEDIUM',evidence:'PROFILE_ACTION',validate:'avatar',hours:24,hidden:true},
      {id:'pro_shot',cat:'PROFILE',icon:'🎯',title:'CAPTURA PERFIL',desc:'Sube una captura de tu perfil actualizado.',difficulty:'EASY',evidence:'SCREENSHOT',validate:'photo',hours:24},
      // COMMUNITY
      {id:'com_engage',cat:'COMMUNITY',icon:'🤝',title:'ENGAGE',desc:'Like o comenta un post. Di cuál y por qué.',difficulty:'EASY',evidence:'COMMUNITY_ACTION',validate:'engage',hours:24,prompt:'¿Con qué interactuaste?'},
      {id:'com_encourage',cat:'COMMUNITY',icon:'🤝',title:'ÁNIMO',desc:'Deja un comentario alentador (sin contenido gráfico). Pégalo aquí.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Comentario:',hidden:true},
      {id:'com_follow',cat:'COMMUNITY',icon:'🤝',title:'FOLLOW',desc:'Sigue a alguien cuya presencia respetes. Di quién y por qué.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Quién y por qué:'},
      {id:'com_map',cat:'COMMUNITY',icon:'🤝',title:'PIN MAPA',desc:'Pon o actualiza tu ciudad en Exposure Map.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Ciudad / país:'},
      // CREATIVITY
      {id:'cre_tagline',cat:'CREATIVITY',icon:'✨',title:'TAGLINE',desc:'Inventa un tagline corto para tu perfil.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Tagline:'},
      {id:'cre_wall_line',cat:'CREATIVITY',icon:'✨',title:'LÍNEA WALL',desc:'Escribe un caption fuerte (máx. 120 caracteres).',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Caption:'},
      {id:'cre_photo',cat:'CREATIVITY',icon:'✨',title:'FRAME',desc:'Sube una foto creativa del mood del board.',difficulty:'HARD',evidence:'IMAGE',validate:'photo',hours:24},
      // DISCIPLINE
      {id:'dis_streak',cat:'DISCIPLINE',icon:'🔥',title:'STREAK',desc:'Reclama Daily Devotion si puedes y reporta tu día de racha.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Día de racha:'},
      {id:'dis_morning',cat:'DISCIPLINE',icon:'🔥',title:'MAÑANA',desc:'Despertar → hidratar → plan. Loguea los 3 pasos.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Checklist:'},
      {id:'dis_noskip',cat:'DISCIPLINE',icon:'🔥',title:'SIN SKIP',desc:'Termina los retos de hoy sin saltarte. Confirma qué completaste.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Completado:'},
      {id:'dis_proof',cat:'DISCIPLINE',icon:'🔥',title:'PRUEBA',desc:'Captura que demuestre mejora de perfil o Wall hoy.',difficulty:'MEDIUM',evidence:'SCREENSHOT',validate:'photo',hours:24},
      // GAMES defs (hub shows live games above daily list)
      {id:'game_word',cat:'GAMES',icon:'🔤',title:'WORD SCRAMBLE',desc:'Disabled.',difficulty:'EASY',evidence:'GAME_RESULT',validate:'game',hours:24,gameId:'word_challenge',hidden:true},
      {id:'game_ttt',cat:'GAMES',icon:'🎯',title:'TIC-TAC-TOE',desc:'Play Tic-Tac-Toe. Auto-verified result.',difficulty:'MEDIUM',evidence:'GAME_RESULT',validate:'game',hours:24,gameId:'tic_tac_toe'},
      {id:'defeat_response',cat:'GAMES',icon:'⚔️',title:'DEFEAT RESPONSE',desc:'You lost. Post your response on Wall and upload a screenshot.',difficulty:'MEDIUM',evidence:'WALL_POST',validate:'photo',hours:48,prompt:'What was your response?',spawn:'defeat',xp:20,proof_type:'photo'},
      {id:'defeat_text',cat:'GAMES',icon:'✍️',title:'DEFEAT CONFESSION',desc:'Write a short confession or reflection about your loss and publish it on Wall or Feed.',difficulty:'EASY',evidence:'WALL_POST',validate:'text',hours:48,prompt:'Write your confession (min 40 characters).',spawn:'defeat',xp:15,proof_type:'text'},
      {id:'defeat_photo',cat:'GAMES',icon:'📷',title:'DEFEAT POSE',desc:'Kneel, hands on thighs, hold a paper that says I LOST. Photograph it and publish proof.',difficulty:'MEDIUM',evidence:'WALL_POST',validate:'photo',hours:48,prompt:'Upload the photo proof.',spawn:'defeat',xp:20,proof_type:'photo'},
      {id:'defeat_video',cat:'GAMES',icon:'🎥',title:'DEFEAT HOLD',desc:'Hold a kneeling pose for 20 seconds on video, then publish the clip as proof.',difficulty:'HARD',evidence:'WALL_POST',validate:'video',hours:48,prompt:'Upload the video proof.',spawn:'defeat',xp:25,proof_type:'video'},
      // ELITE
      {id:'eli_profile_overhaul',cat:'PROFILE',icon:'🎯',title:'PERFIL COMPLETO',desc:'Rehaz bio y avatar para que ambos encajen. Luego presenta evidencia.',difficulty:'ELITE',evidence:'PROFILE_ACTION',validate:'bio',hours:24},
      {id:'eli_wall_series',cat:'EXPOSURE',icon:'📸',title:'SERIE PRESENCIA',desc:'Publica en Wall, sube captura y una nota corta de qué mostraste.',difficulty:'ELITE',evidence:'SCREENSHOT',validate:'photo',hours:24,prompt:'¿Qué mostraste y por qué?'},
      {id:'eli_discipline_day',cat:'DISCIPLINE',icon:'🔥',title:'DÍA COMPLETO',desc:'Completa el resto de retos de hoy y resume cómo te mantuviste.',difficulty:'ELITE',evidence:'TEXT',validate:'text',hours:24,prompt:'Cómo lo lograste:'}
    ];

    function numericLevelForXp(xp){
      xp=Math.max(0,Number(xp)||0);
      return Math.max(1, Math.min(40, 1+Math.floor(xp/RS_XP_PER_NUMERIC_LEVEL)));
    }
    function hashStr(s){
      var h=0; s=String(s||'');
      for(var i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i);h|=0}
      return Math.abs(h);
    }
    function challengeXpAction(xp){
      xp=Number(xp)||10;
      if(xp>=50) return 'challenge_xp_50';
      if(xp>=35) return 'challenge_xp_35';
      if(xp>=25) return 'challenge_xp_25';
      if(xp>=20) return 'challenge_xp_20';
      if(xp>=15) return 'challenge_xp_15';
      return 'challenge_xp_10';
    }
    function challengeXpFor(ch){
      if(!ch) return 10;
      // Canonical pool/admin def wins — ignore mutated client-side xp on the card object
      var src=(ch.id&&getChallengeDef(ch.id))||ch;
      if(src.xp!=null) return Number(src.xp)||10;
      return RS_DIFF_XP[src.difficulty]||10;
    }
    function loadChallengeStore(){
      try{return JSON.parse(localStorage.getItem('rs_challenges')||'{}')||{}}catch(e){return{}}
    }
    function saveChallengeStore(m){
      try{localStorage.setItem('rs_challenges',JSON.stringify(m||{}))}catch(e){}
    }
    function loadChallengeAdmin(){
      try{return JSON.parse(localStorage.getItem('rs_challenge_admin')||'{}')||{}}catch(e){return{}}
    }
    function saveChallengeAdmin(m){
      try{localStorage.setItem('rs_challenge_admin',JSON.stringify(m||{}))}catch(e){}
    }
    function challengeAdminState(){
      var a=loadChallengeAdmin();
      if(!a.disabled) a.disabled=[];
      if(!a.custom) a.custom=[];
      if(!a.overrides) a.overrides={};
      return a;
    }
    function challengeUserState(username){
      username=username||(currentUser&&currentUser.name)||'';
      var m=loadChallengeStore();
      if(!m[username]) m[username]={completions:{},accepted:{},subs:{},snapshots:{},dailySets:{},spawned:{},stats:{completed:0,pending:0}};
      if(!m[username].completions) m[username].completions={};
      if(!m[username].accepted) m[username].accepted={};
      if(!m[username].subs) m[username].subs={};
      if(!m[username].snapshots) m[username].snapshots={};
      if(!m[username].dailySets) m[username].dailySets={};
      if(!m[username].spawned) m[username].spawned={};
      if(!m[username].stats) m[username].stats={completed:0,pending:0};
      return m[username];
    }
    function persistChallengeUser(st){
      if(!currentUser||!currentUser.name)return;
      var m=loadChallengeStore();
      m[currentUser.name]=st;
      saveChallengeStore(m);
    }
    function allChallengeDefs(includeDisabled){
      var admin=challengeAdminState();
      var disabled={};
      (admin.disabled||[]).forEach(function(id){disabled[id]=1});
      var list=RS_CHALLENGE_POOL.concat(admin.custom||[]).filter(function(c){
        if(!c||!c.id) return false;
        if(!includeDisabled && (disabled[c.id]||c.hidden)) return false;
        return true;
      }).map(function(c){
        var o=(admin.overrides&&admin.overrides[c.id])||null;
        if(!o) return c;
        return Object.assign({},c,o);
      });
      return list;
    }
    function getChallengeDef(id){
      var list=allChallengeDefs(true);
      for(var i=0;i<list.length;i++) if(list[i].id===id) return list[i];
      return null;
    }
    function challengeCompletedId(chId, day){
      return String(chId)+':'+String(day||rsDayKey());
    }
    function isChallengeCompleted(chId, day){
      day=day||rsDayKey();
      var st=challengeUserState();
      var row=st.completions[challengeCompletedId(chId,day)]||st.completions[chId];
      return !!(row&&(row.status==='completed'||row.status==='done'));
    }
    function challengeSubKey(chId, day){
      return String(day||rsDayKey())+'|'+String(chId);
    }
    function computeDailyChallengeIds(n){
      n=n||4;
      if(!currentUser||!currentUser.name) return [];
      var day=rsDayKey();
      var level=numericLevelForXp(getUserXp());
      var st=challengeUserState();
      function daysSinceDone(c){
        var last=st.completions[c.id];
        if(!last||!last.day) return 999;
        try{
          var aD=new Date(last.day+'T12:00:00').getTime();
          var bD=new Date(day+'T12:00:00').getTime();
          return Math.round((bD-aD)/86400000);
        }catch(e){return 999}
      }
      // Level gates only — never filter by today's completion (sticky set).
      // GAMES + defeat-spawned + hidden (e.g. INFORME DIARIO) stay out of daily cards.
      var bannedDaily={exp_presence:1,pro_check:1,pro_avatar:1,com_encourage:1,ob_evening:1};
      var pool=allChallengeDefs().filter(function(c){
        if(!c||!c.id) return false;
        if(c.hidden||bannedDaily[c.id]) return false;
        if(c.spawn==='defeat') return false;
        if(c.cat==='GAMES'||c.evidence==='GAME_RESULT') return false;
        var title=String(c.title||'').toUpperCase();
        if(title==='PRESENCIA'||title==='PRUEBA DE PERFIL'||title==='ÁNIMO'||title==='ANIMO'||title==='AVATAR') return false;
        if(c.difficulty==='ELITE'&&level<8) return false;
        if(c.difficulty==='HARD'&&level<3) return false;
        return true;
      });
      // Deterministic order; soft-penalize recently completed so they rarely repeat
      pool.sort(function(a,b){
        var pa=daysSinceDone(a)<=5?1e9:0;
        var pb=daysSinceDone(b)<=5?1e9:0;
        var sa=hashStr(day+'|'+currentUser.name+'|'+a.id)+pa;
        var sb=hashStr(day+'|'+currentUser.name+'|'+b.id)+pb;
        return sa-sb;
      });
      var out=[], usedCat={};
      for(var i=0;i<pool.length&&out.length<n;i++){
        var c=pool[i];
        if(usedCat[c.cat]&&out.length<n-1) continue;
        usedCat[c.cat]=1;
        out.push(c.id);
      }
      for(var j=0;j<pool.length&&out.length<n;j++){
        if(out.indexOf(pool[j].id)<0) out.push(pool[j].id);
      }
      return out.slice(0,n);
    }
    var RS_CHALLENGE_SET_VER='2026-11-06-drop4';
    var RS_REMOVED_DAILY_IDS={exp_presence:1,pro_check:1,pro_avatar:1,com_encourage:1,ob_evening:1,game_word:1};
    function pickDailyChallenges(n){
      n=n||4;
      if(!currentUser||!currentUser.name) return [];
      var day=rsDayKey();
      var st=challengeUserState();
      // Pool rewrite: once per version, remint today's sticky set (keeps XP/completions)
      if(st.poolVer!==RS_CHALLENGE_SET_VER){
        st.poolVer=RS_CHALLENGE_SET_VER;
        try{delete st.dailySets[day]}catch(e){}
        persistChallengeUser(st);
      }
      // Sticky per user/day — completing or refreshing must NOT mint new challenges
      var ids=st.dailySets[day];
      if(!ids||!ids.length){
        ids=computeDailyChallengeIds(n);
        st.dailySets[day]=ids.slice();
        persistChallengeUser(st);
      }else{
        // Drop retired challenges from sticky sets without wiping the whole day.
        var cleaned=ids.filter(function(id){
          if(RS_REMOVED_DAILY_IDS[id]) return false;
          var def=getChallengeDef(id);
          if(!def||def.hidden) return false;
          var t=String(def.title||'').toUpperCase();
          if(t==='PRESENCIA'||t==='PRUEBA DE PERFIL'||t==='ÁNIMO'||t==='ANIMO'||t==='AVATAR') return false;
          return true;
        });
        if(cleaned.length<ids.length){
          if(cleaned.length<n){
            var refill=computeDailyChallengeIds(n);
            refill.forEach(function(id){if(cleaned.indexOf(id)<0) cleaned.push(id)});
          }
          ids=cleaned.slice(0,n);
          st.dailySets[day]=ids.slice();
          persistChallengeUser(st);
        }
      }
      var expiresAt=new Date(day+'T23:59:59').getTime();
      return ids.map(function(id){
        var c=getChallengeDef(id);
        if(!c||c.hidden||RS_REMOVED_DAILY_IDS[id]) return null;
        var copy=Object.assign({},c);
        copy.xp=challengeXpFor(c);
        copy.expiresAt=expiresAt;
        return copy;
      }).filter(Boolean).slice(0,n);
    }
    function isTodaysChallenge(chId){
      var day=rsDayKey();
      var st=challengeUserState();
      var ids=st.dailySets[day]||[];
      if(ids.indexOf(chId)>=0) return true;
      // Also allow if already accepted today (race before sticky write)
      if(st.accepted[day]&&st.accepted[day][chId]) return true;
      // Defeat-response / game-spawned challenges use completion_key with game session
      if(st.spawned&&st.spawned[chId]) return true;
      var def=getChallengeDef(chId);
      if(def&&def.spawn==='defeat'&&st.spawned&&st.spawned[chId]) return true;
      return false;
    }
    function challengeXpRemainingToday(){
      try{
        var led=loadXpLedger();
        var u=currentUser&&currentUser.name;
        var b=u&&led[u]&&led[u][rsDayKey()];
        var ge=b?Number(b.gameEarned)||0:0;
        return Math.max(0,RS_CHALLENGE_XP_CAP-ge);
      }catch(e){return RS_CHALLENGE_XP_CAP}
    }
    function gameXpRemainingToday(){ return challengeXpRemainingToday(); }

    function claimLevelRewardsUpTo(numLevel){
      numLevel=Number(numLevel)||0;
      var parts=[];
      Object.keys(RS_LEVEL_REWARDS).forEach(function(k){
        var n=Number(k);
        if(n>numLevel)return;
        var conf=RS_LEVEL_REWARDS[k];
        if(!conf)return;
        var got=grantXp(conf.xpAction||'level_reward', String(conf.ref||('lvl'+n)), true);
        if(got>0){
          parts.push(conf.label||('+'+got+' XP'));
          if(conf.badge) try{unlockBadge(conf.badge)}catch(e){}
          try{pushNotif(currentUser.name,'system','badge',null,'🎁 Level '+n+' reward')}catch(e){}
        }
      });
      return parts.join(' · ');
    }
    function claimDailyReward(){
      if(!isRegistered()){toast('Login first');showAuth('login');return}
      tickDailyRetention();
      var st=getStreakState(currentUser.name);
      var dayN=((Number(st.current)||1)-1)%7+1;
      var base=grantXp('daily_reward', rsDayKey(), false);
      var bonus=0;
      if(dayN===3||dayN===5||dayN===7) bonus=grantXp('daily_reward_bonus', rsDayKey(), false);
      if(base<=0&&bonus<=0){toast('Already claimed today');renderChallengesHub();return}
      if(dayN===7) try{unlockBadge('daily_7')}catch(e){}
      toast('Daily devotion · +'+(base+bonus)+' XP');
      try{pushNotif(currentUser.name,'system','streak',null,'🎁 Daily devotion claimed · day '+dayN)}catch(e){}
      renderChallengesHub();
      try{paintProfileRetention()}catch(e){}
    }
    function dailyClaimStatus(){
      var base=canGrantXp('daily_reward', rsDayKey());
      return {available:!!base.ok, reason:base.reason};
    }

    var __rsChallengeView='hub';
    var __rsActiveChallenge=null;
    var __rsEvidenceFile=null;

    var __xpGoalUnlocking=false;
    function hasUnlockedXpGoal(){
      try{
        if(!currentUser||!currentUser.name) return false;
        var b=userBadges(currentUser.name)||{};
        if(b.goal_10k) return true;
        var led=loadXpLedger();
        var forever=(led[currentUser.name]&&led[currentUser.name].__forever)||{};
        if(forever['xp_goal_10k|xp_goal_10k']||forever['xp_goal_10k|']) return true;
        return Object.keys(forever).some(function(k){return String(k).indexOf('xp_goal_10k')===0});
      }catch(e){return false}
    }
    function maybeUnlockXpGoalReward(xpNow, silent){
      if(__xpGoalUnlocking) return false;
      xpNow=Number(xpNow!=null?xpNow:getUserXp())||0;
      if(xpNow<RS_XP_GOAL_TARGET) return false;
      if(hasUnlockedXpGoal()) return false;
      // One-time: forever-deduped XP bonus + badge (never re-grants on reload)
      __xpGoalUnlocking=true;
      var got=0;
      try{
        var busyWas=__xpGrantBusy;
        __xpGrantBusy=false;
        try{got=grantXp('xp_goal_10k','xp_goal_10k', true)}catch(e){got=0}
        __xpGrantBusy=busyWas;
        try{unlockBadge('goal_10k')}catch(e){}
        try{pushNotif(currentUser.name,'system','badge',null,'🏆 META COMPLETADA · 10.000 XP · recompensa especial')}catch(e){}
        if(!silent) try{toast('🏆 Meta 10.000 XP completada')}catch(e){}
      }finally{
        __xpGoalUnlocking=false;
      }
      return got>0||hasUnlockedXpGoal();
    }
    function rsXpGoalProgressHtml(xp){
      xp=Math.max(0,Number(xp)||0);
      var target=RS_XP_GOAL_TARGET;
      var done=hasUnlockedXpGoal()||xp>=target;
      var pct=Math.max(0,Math.min(100, Math.round((Math.min(xp,target)/target)*100)));
      var left=Math.max(0,target-xp);
      var html='<div class="rs-game-card" style="border-color:rgba(245,197,24,.35);background:linear-gradient(135deg,rgba(245,197,24,.12),rgba(124,58,237,.1))">';
      html+='<div class="rs-game-cat">🏆 PROGRESO</div>';
      if(done){
        html+='<div class="rs-game-name">META COMPLETADA</div>';
        html+='<div class="rs-game-desc">10.000 XP alcanzados. Has desbloqueado una recompensa especial.</div>';
        html+='<div class="rs-xp-bar" style="margin-top:10px"><i style="width:100%;background:linear-gradient(90deg,#f5c518,#ff6a00)"></i></div>';
        html+='<div class="rs-games-meta" style="margin-top:8px">'+xp.toLocaleString()+' / '+target.toLocaleString()+' XP · 100%</div>';
      }else{
        html+='<div class="rs-game-name">META: '+target.toLocaleString()+' XP</div>';
        html+='<div class="rs-games-meta" style="margin-top:4px">'+xp.toLocaleString()+' / '+target.toLocaleString()+' XP</div>';
        html+='<div class="rs-xp-bar" style="margin-top:10px"><i style="width:'+pct+'%;background:linear-gradient(90deg,#ff6a00,#7c3aed)"></i></div>';
        html+='<div class="rs-games-meta" style="margin-top:8px">'+pct+'% · Faltan '+left.toLocaleString()+' XP</div>';
      }
      html+='</div>';
      return html;
    }
    // Reusable light promo strip (not a popup; never blocks UI)
    function rsPromoStripHtml(opts){
      opts=opts||{};
      var title=opts.title||'🏆 LLEGA A 10.000 XP';
      var sub=opts.sub||'DESBLOQUEA UNA RECOMPENSA ESPECIAL';
      var action=opts.action||'';
      return '<div class="rs-promo-strip" role="note" style="margin:10px 0 14px;padding:12px 14px;border-radius:14px;border:1px dashed rgba(245,197,24,.45);background:rgba(245,197,24,.08);text-align:center">'
        +'<div style="font-size:13px;font-weight:900;letter-spacing:.04em;color:#f5c518">'+esc(title)+'</div>'
        +'<div style="font-size:11px;font-weight:800;color:#cfcfd6;margin-top:4px;letter-spacing:.06em">'+esc(sub)+'</div>'
        +(action?('<div style="margin-top:8px">'+action+'</div>'):'')
        +'</div>';
    }
    window.rsPromoStripHtml=rsPromoStripHtml;
    window.rsXpGoalProgressHtml=rsXpGoalProgressHtml;

    function backFromGamesHub(){
      var ret=String(window.__gamesHubReturn||'').toLowerCase();
      window.__gamesHubReturn=null;
      if(ret==='feed'||ret==='home'||ret==='extended'){
        try{openFeedExtended()}catch(e){showPanel('feed')}
        return;
      }
      if(ret==='wall'||ret==='all'||ret==='allposts'){
        try{openFeedAllPosts()}catch(e){showPanel('wall')}
        return;
      }
      try{showPanel('explore')}catch(e){}
    }
    window.backFromGamesHub=backFromGamesHub;
    function openChallengesHub(opts){
      opts=opts||{};
      try{
        if(opts.from) window.__gamesHubReturn=String(opts.from);
        else if(!window.__gamesHubReturn) window.__gamesHubReturn='explore';
      }catch(e){}
      showPanel('challenges');
      try{setPanelRoute('challenges',{replace:!!window.__routing})}catch(e){}
      renderChallengesHub();
    }
    function openGamesHub(opts){ openChallengesHub(opts||{from:'feed'}); }

    function challengeStatusFor(ch){
      var day=rsDayKey();
      var st=challengeUserState();
      var key=challengeCompletedId(ch.id, day);
      var done=st.completions[key];
      if(done&&done.status==='completed') return 'completed';
      if(done&&done.status==='pending') return 'pending';
      var sub=st.subs[challengeSubKey(ch.id, day)];
      if(sub&&sub.status==='pending') return 'pending';
      var acc=st.accepted[day]&&st.accepted[day][ch.id];
      if(acc) return 'accepted';
      return 'available';
    }

    function renderChallengesHub(){
      var box=document.getElementById('games-hub')||document.getElementById('challenges-hub');
      var play=document.getElementById('games-play')||document.getElementById('challenges-play');
      if(!box)return;
      __rsChallengeView='hub';
      __rsActiveChallenge=null;
      if(play){play.style.display='none';play.innerHTML=''}
      box.style.display='block';
      try{syncGameFreeUses()}catch(e){}
      var registered=false;
      try{registered=!!isRegistered()}catch(e){}
      if(registered){ try{tickDailyRetention()}catch(e){} }
      var xp=registered?getUserXp():0;
      try{if(registered) maybeUnlockXpGoalReward(xp, true)}catch(e){}
      var lv=levelForXp(xp);
      var num=numericLevelForXp(xp);
      var streak=registered?getStreakState(currentUser.name):{current:0};
      var st=registered?challengeUserState():{completions:{},stats:{completed:0}};
      var claim=registered?dailyClaimStatus():{available:false,reason:'auth'};
      var dayN=registered?(((Number(streak.current)||1)-1)%7+1):1;
      var remain=registered?challengeXpRemainingToday():0;
      var daily=registered?pickDailyChallenges(4).filter(function(ch){
        if(!ch||!ch.id||ch.hidden||RS_REMOVED_DAILY_IDS[ch.id]) return false;
        var t=String(ch.title||'').toUpperCase();
        if(t.indexOf('INFORME DIARIO')>=0||t.indexOf('DAILY REPORT')>=0) return false;
        if(t==='PRESENCIA'||t==='PRUEBA DE PERFIL'||t==='ÁNIMO'||t==='ANIMO'||t==='AVATAR') return false;
        return true;
      }):[];
      var completedToday=0;
      Object.keys(st.completions||{}).forEach(function(k){
        var row=st.completions[k];
        if(row&&row.day===rsDayKey()&&row.status==='completed') completedToday++;
      });
      var html='';
      html+='<div class="rs-games-hero">';
      html+='<div class="rs-games-kicker">🎮 GAMES</div>';
      html+='<div class="rs-games-title">Play free · no login required</div>';
      if(registered){
        html+='<div class="rs-games-meta">Rank L'+num+' · '+(lv.current.icon||'')+' '+esc(lv.current.name)
          +' · '+xp.toLocaleString()+' XP · 🔥 '+(Number(streak.current)||0)+'d</div>';
        html+='<div class="rs-games-meta" style="margin-top:8px">🔥 Streak '+(Number(streak.current)||0)
          +' · '+Number(st.stats.completed||0)+' challenges · today '+completedToday
          +' · XP today '+(RS_CHALLENGE_XP_CAP-remain)+'/'+RS_CHALLENGE_XP_CAP+'</div>';
      }else{
        html+='<div class="rs-games-meta">Guest play · 3 free uses per game · 24h recovery · XP only when registered</div>';
      }
      html+='</div>';

      if(registered){
        html+=rsXpGoalProgressHtml(xp);
        html+=rsPromoStripHtml({
          title:'🏆 REACH 10,000 XP',
          sub:'UNLOCK A SPECIAL REWARD'
        });
      }

      // Games: Triki · Dados · Ruin Roulette (Feed + Explore entry → this hub)
      html+='<div style="font-size:11px;font-weight:900;letter-spacing:.14em;color:#c4b5fd;margin:4px 0 10px">GAMES</div>';
      var gameOrder={tic_tac_toe:0,dice:1,roulette:2};
      var allowedGames={roulette:1,dice:1,tic_tac_toe:1};
      var featuredGames=RS_GAME_REGISTRY.filter(function(g){return g&&g.status==='live'&&allowedGames[g.id]}).slice().sort(function(a,b){
        return (gameOrder[a.id]!=null?gameOrder[a.id]:9)-(gameOrder[b.id]!=null?gameOrder[b.id]:9);
      }).slice(0,3);
      featuredGames.forEach(function(g){
        var ico=g.id==='tic_tac_toe'?'⭕':g.id==='roulette'?'🏆':g.id==='dice'?'🎲':'🎮';
        var border=g.id==='tic_tac_toe'?' style="border-color:rgba(124,58,237,.55)"':(g.id==='roulette'?' style="border-color:rgba(255,106,0,.45)"':(g.id==='dice'?' style="border-color:rgba(245,197,24,.4)"':''));
        var left=gameFreeLeft(g.id);
        var rec=gameRecoveryLabel(g.id);
        var freeTxt=left>0?(left+' free left'):(rec||'Free uses exhausted · 24h recovery');
        html+='<div class="rs-game-card rs-game-live"'+border+'>';
        html+='<div class="rs-game-cat">'+esc(ico+' '+g.category)+'</div>';
        html+='<div class="rs-game-name">'+esc(g.name)+'</div>';
        html+='<div class="rs-game-desc">'+esc(g.desc)+'</div>';
        html+='<div class="rs-free-left'+(left<=0?' exhausted':'')+'">'+esc(freeTxt)+'</div>';
        html+='<div class="rs-game-foot" style="margin-top:12px"><span class="rs-game-xp">'+(registered&&g.xp?('+'+g.xp+' XP'):'3 free · 24h')+'</span>';
        html+='<button type="button" class="btn rs-game-btn" data-open-game="'+esc(g.id)+'">PLAY</button></div></div>';
      });

      html+=rsPromoStripHtml({
        title:'🎮 PLAY · 3 FREE EACH · 24h RECOVERY',
        sub:'TRIKI · DADOS · RUIN ROULETTE'
      });

      html+='<div class="rs-game-card rs-daily-card">';
      html+='<div class="rs-game-cat">DAILY</div>';
      html+='<div class="rs-game-name">🔥 Daily Devotion · Day '+dayN+'/7</div>';
      html+='<div class="rs-game-desc">'+(registered?'Claim once a day to protect your streak. Bonus on days 3, 5 and 7.':'View only for guests — register to claim XP and keep your streak.')+'</div>';
      html+='<div class="rs-game-foot"><span class="rs-game-xp">+10'+(dayN===3||dayN===5||dayN===7?'–30':'')+' XP</span>';
      if(!registered) html+='<button type="button" class="btn rs-game-btn" onclick="showAuth(\'login\')">LOGIN TO CLAIM</button>';
      else if(claim.available) html+='<button type="button" class="btn rs-game-btn" id="btn-daily-claim">CLAIM</button>';
      else html+='<span class="rs-game-done">CLAIMED TODAY</span>';
      html+='</div></div>';

      if(registered){
      html+='<div style="font-size:11px;font-weight:900;letter-spacing:.14em;color:#ffb35c;margin:8px 0 10px">TODAY’S CHALLENGES</div>';
      daily.forEach(function(ch){
        var status=challengeStatusFor(ch);
        var xpAmt=challengeXpFor(ch);
        var leftMs=Math.max(0,(ch.expiresAt||Date.now())-Date.now());
        var leftLabel=leftMs>3600000?(Math.ceil(leftMs/3600000)+'h'):(Math.ceil(leftMs/60000)+'m');
        html+='<div class="rs-game-card" data-ch="'+esc(ch.id)+'">';
        html+='<div class="rs-game-cat">'+esc(ch.icon+' '+ch.cat)+'</div>';
        html+='<div class="rs-game-name">'+esc(ch.title)+'</div>';
        html+='<div class="rs-game-desc">'+esc(ch.desc)+'</div>';
        html+='<div style="display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px;font-size:11px;font-weight:800;color:#9a9aa3">';
        html+='<span>'+esc(ch.difficulty)+'</span><span>+'+xpAmt+' XP</span><span>'+leftLabel+'</span><span>'+esc(ch.evidence)+'</span>';
        if(status==='completed') html+='<span class="rs-game-done">✓ DONE</span>';
        else if(status==='pending') html+='<span style="color:#fbbf24">PENDING</span>';
        else if(status==='accepted') html+='<span style="color:#c4b5fd">ACCEPTED</span>';
        html+='</div>';
        html+='<div class="rs-game-foot">';
        if(status==='completed') html+='<span class="rs-game-done">+'+xpAmt+' XP</span><button type="button" class="btn rs-game-btn" data-open-ch="'+esc(ch.id)+'">VIEW</button>';
        else if(status==='pending') html+='<span class="rs-game-xp">In review</span><button type="button" class="btn rs-game-btn" data-open-ch="'+esc(ch.id)+'">VIEW</button>';
        else if(status==='accepted') html+='<span class="rs-game-xp">+'+xpAmt+' XP</span><button type="button" class="btn rs-game-btn" data-open-ch="'+esc(ch.id)+'">SUBMIT PROOF</button>';
        else html+='<span class="rs-game-xp">+'+xpAmt+' XP</span><button type="button" class="btn rs-game-btn" data-open-ch="'+esc(ch.id)+'">ACCEPT</button>';
        html+='</div></div>';
      });

      // Spawned defeat / game challenges (only real challenge ids — skip composite keys)
      try{
        var spawned=st.spawned||{};
        var seenSpawn={};
        Object.keys(spawned).forEach(function(sid){
          var sp=spawned[sid];
          if(!sp||sp.day!==rsDayKey())return;
          var openId=getChallengeDef(sid)?sid:(sp.challengeId||'');
          if(!openId||!getChallengeDef(openId)) return;
          if(seenSpawn[openId]) return;
          seenSpawn[openId]=1;
          var def=getChallengeDef(openId)||getChallengeDef('defeat_response');
          if(!def)return;
          var status2=challengeStatusFor(Object.assign({},def,{id:openId}));
          if(status2==='completed')return;
          html+='<div class="rs-game-card" style="border-color:rgba(248,113,113,.45)">';
          html+='<div class="rs-game-cat">⚔️ '+(sp.gameId==='roulette'?'ROULETTE':(sp.gameId==='dice'?'DICE':'DEFEAT'))+'</div>';
          html+='<div class="rs-game-name">'+esc(def.title)+'</div>';
          html+='<div class="rs-game-desc">'+esc(def.desc)+'</div>';
          html+='<div class="rs-game-foot"><span class="rs-game-xp">+'+challengeXpFor(def)+' XP</span>';
          html+='<button type="button" class="btn rs-game-btn" data-open-ch="'+esc(openId)+'">'+(status2==='accepted'?'PUBLISH PROOF':'ACCEPT &amp; FULFILL')+'</button></div></div>';
        });
      }catch(e){}
      } // end registered-only challenges block

      // Pending game tasks for ALL visitors (anonymous + registered) — recoverable after leaving a game.
      try{
        var pend=pendingGameTasks();
        if(pend.length){
          html+='<div style="font-size:11px;font-weight:900;letter-spacing:.14em;color:#ffb35c;margin:14px 0 10px">PENDING GAME TASKS</div>';
          pend.slice(0,8).forEach(function(task){
            var badge=RS_GAME_BADGES[task.badge]||RS_GAME_BADGES[task.gameId]||RS_GAME_BADGES.challenges;
            html+='<div class="rs-game-card" style="border-color:rgba(245,197,24,.4)">';
            html+='<div class="rs-game-cat">'+(badge?badge.label:'TASK')+' · '+esc(String(task.status||'assigned').toUpperCase())+'</div>';
            html+='<div class="rs-game-name">'+esc(task.title||'Game task')+'</div>';
            html+='<div class="rs-game-desc">'+esc(String(task.desc||task.instructions||'').slice(0,160))+'</div>';
            html+='<div class="rs-game-foot"><span class="rs-game-xp">Linked to match</span>';
            html+='<button type="button" class="btn rs-game-btn" data-open-task="'+esc(task.id)+'">'+(task.status==='accepted'?'PUBLISH PROOF':'ACCEPT &amp; FULFILL')+'</button></div></div>';
          });
        }
      }catch(e){}

      box.innerHTML=html;
      var claimBtn=document.getElementById('btn-daily-claim');
      if(claimBtn) claimBtn.onclick=function(){claimDailyReward()};
      Array.prototype.forEach.call(box.querySelectorAll('[data-open-ch]'),function(btn){
        btn.onclick=function(){openChallenge(btn.getAttribute('data-open-ch'))};
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-open-game]'),function(btn){
        btn.onclick=function(){openRegisteredGame(btn.getAttribute('data-open-game'))};
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-open-task]'),function(btn){
        btn.onclick=function(){
          var tid=btn.getAttribute('data-open-task');
          try{openGameTaskPublish(tid)}catch(e){toast('Could not open task')}
        };
      });
    }
    function renderGamesHub(){ renderChallengesHub(); }

    async function snapshotForChallenge(ch){
      var snap={at:Date.now(),bio:'',avatar:''};
      try{
        if(typeof loadProfile==='function'){
          var p=await loadProfile(currentUser.name);
          if(p){
            snap.bio=String((p.bio||'')).slice(0,2000);
            snap.avatar=String(p.avatar_url||'');
          }
        }
      }catch(e){}
      return snap;
    }

    async function openChallenge(id){
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      // Ensure Challenges panel is visible — otherwise games-play stays hidden inside another panel.
      try{showPanel('challenges')}catch(e){}
      // Ensure sticky daily set exists first
      var daily=pickDailyChallenges(4);
      var ch=null;
      for(var i=0;i<daily.length;i++) if(daily[i].id===id) ch=daily[i];
      if(!ch){
        var def0=getChallengeDef(id);
        // Defeat / spawned challenges + today's set only (blocks farming arbitrary pool IDs)
        if(!isTodaysChallenge(id) && !(def0&&def0.spawn==='defeat')){toast('Not in today’s challenges');return}
        var def=def0;
        if(!def){toast('Challenge not available today');return}
        // GAME_RESULT daily cards open the registered game instead of a form
        if(def.evidence==='GAME_RESULT'&&def.gameId){
          openRegisteredGame(def.gameId);
          return;
        }
        ch=Object.assign({},def,{xp:challengeXpFor(def),expiresAt:new Date(rsDayKey()+'T23:59:59').getTime()});
      }
      ch=Object.assign({},ch,{xp:challengeXpFor(ch)});
      if(ch.evidence==='GAME_RESULT'&&ch.gameId){
        openRegisteredGame(ch.gameId);
        return;
      }
      var hub=document.getElementById('games-hub')||document.getElementById('challenges-hub');
      var play=document.getElementById('games-play')||document.getElementById('challenges-play');
      if(hub)hub.style.display='none';
      if(!play){
        toast('Challenges panel missing');
        return;
      }
      play.style.display='block';
      __rsChallengeView=id;
      __rsActiveChallenge=ch;
      __rsEvidenceFile=null;
      var status=challengeStatusFor(ch);
      var st=challengeUserState();
      var day=rsDayKey();
      // Treat pending defeat spawns as available so Accept marks them accepted.
      if(status==='available' || (status==='accepted' && st.accepted[day]&&st.accepted[day][ch.id]&&st.accepted[day][ch.id].status==='pending')){
        if(!st.accepted[day]) st.accepted[day]={};
        st.accepted[day][ch.id]=Object.assign({}, st.accepted[day][ch.id]||{}, {at:Date.now(),status:'accepted'});
        st.snapshots[challengeSubKey(ch.id,day)]=await snapshotForChallenge(ch);
        persistChallengeUser(st);
        status='accepted';
      }
      renderChallengeDetail(play, ch, status);
    }

    function renderChallengeDetail(el, ch, status){
      var xpAmt=challengeXpFor(ch);
      var left=Math.max(0,(ch.expiresAt||Date.now())-Date.now());
      var hrs=Math.ceil(left/3600000);
      var html='<button type="button" class="btn btn-ghost btn-sm" id="ch-back">← Challenges</button>';
      html+='<div class="rs-game-play-title">'+esc(ch.icon+' '+ch.title)+'</div>';
      html+='<div class="rs-game-play-sub">'+esc(ch.cat)+' · '+esc(ch.difficulty)+' · +'+xpAmt+' XP · ~'+hrs+'h left</div>';
      html+='<div class="rs-quiz-q">'+esc(ch.desc)+'</div>';
      html+='<div class="rs-games-meta" style="margin-bottom:12px">Evidence required: <strong style="color:#ffb35c">'+esc(ch.evidence)+'</strong></div>';
      if(status==='completed'){
        html+='<div class="rs-game-ok">✓ COMPLETED · +'+xpAmt+' XP</div>';
        html+='<button type="button" class="btn rs-game-btn" id="ch-back2" style="width:100%;margin-top:12px">BACK</button>';
        el.innerHTML=html;
        document.getElementById('ch-back').onclick=function(){renderChallengesHub()};
        document.getElementById('ch-back2').onclick=function(){renderChallengesHub()};
        return;
      }
      if(status==='pending'){
        html+='<div style="color:#fbbf24;font-weight:800;margin-bottom:10px">Pending verification — XP not awarded yet.</div>';
        html+='<button type="button" class="btn rs-game-btn" id="ch-back2" style="width:100%">BACK</button>';
        el.innerHTML=html;
        document.getElementById('ch-back').onclick=function(){renderChallengesHub()};
        document.getElementById('ch-back2').onclick=function(){renderChallengesHub()};
        return;
      }
      // evidence form
      if(ch.prompt) html+='<div class="rs-game-play-sub">'+esc(ch.prompt)+'</div>';
      var isWallPost=ch.evidence==='WALL_POST'||ch.spawn==='defeat';
      var wantsVideo=ch.validate==='video'||ch.proof_type==='video';
      var wantsPhoto=ch.evidence==='PHOTO'||ch.evidence==='SCREENSHOT'||ch.validate==='photo'||(isWallPost&&!wantsVideo&&ch.validate!=='text');
      if(isWallPost){
        html+='<div class="rs-game-desc" style="margin-bottom:10px">Publish your proof on Wall (or Feed). Attach the photos/videos required, then publish. Completing the post marks this challenge done.</div>';
        html+='<button type="button" class="btn btn-primary" id="ch-publish-wall" style="width:100%;min-height:52px;font-weight:900;margin-bottom:10px">Accept &amp; publish proof</button>';
      }
      if(ch.prompt||ch.evidence==='TEXT'||ch.evidence==='COMMUNITY_ACTION'||ch.validate==='text'||ch.validate==='engage'||(isWallPost&&ch.validate==='text')){
        html+='<textarea id="ch-text" placeholder="Write your response…" style="width:100%;min-height:120px;border-radius:14px;border:1px solid #2a2a32;background:#0c0c10;color:#fff;padding:12px;font-size:15px"></textarea>';
      }
      if(wantsPhoto){
        html+='<label class="btn btn-secondary" style="display:block;width:100%;text-align:center;margin:10px 0;min-height:48px;line-height:48px;padding:0">Upload photo / screenshot<input type="file" id="ch-file" accept="image/*" capture="environment" style="display:none"/></label>';
        html+='<div id="ch-file-name" style="font-size:12px;color:#9a9aa3;margin-bottom:8px">No file selected</div>';
      }
      if(wantsVideo){
        html+='<label class="btn btn-secondary" style="display:block;width:100%;text-align:center;margin:10px 0;min-height:48px;line-height:48px;padding:0">Upload video proof<input type="file" id="ch-file" accept="video/*,image/*" capture="environment" style="display:none"/></label>';
        html+='<div id="ch-file-name" style="font-size:12px;color:#9a9aa3;margin-bottom:8px">No file selected</div>';
      }
      if(ch.evidence==='PROFILE_ACTION'){
        html+='<div class="rs-game-desc">Make the profile change first, then tap submit. We check that something actually changed.</div>';
        html+='<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:10px;min-height:48px" onclick="showPanel(\'profile\')">Open profile</button>';
      }
      if(!isWallPost || wantsPhoto || wantsVideo || ch.validate==='text'){
        html+='<button type="button" class="btn rs-game-btn" id="ch-submit" style="width:100%;min-height:52px;font-weight:900">'+(isWallPost?'SUBMIT SCREENSHOT / NOTE':'SUBMIT EVIDENCE')+'</button>';
      }
      html+='<div id="ch-msg" class="rs-game-result"></div>';
      el.innerHTML=html;
      document.getElementById('ch-back').onclick=function(){renderChallengesHub()};
      var fileIn=document.getElementById('ch-file');
      if(fileIn) fileIn.onchange=function(){
        __rsEvidenceFile=fileIn.files&&fileIn.files[0]?fileIn.files[0]:null;
        var lab=document.getElementById('ch-file-name');
        if(lab) lab.textContent=__rsEvidenceFile?(__rsEvidenceFile.name+' · '+Math.round((__rsEvidenceFile.size||0)/1024)+' KB'):'No file selected';
      };
      var wallBtn=document.getElementById('ch-publish-wall');
      if(wallBtn) wallBtn.onclick=function(){ openChallengeWallPublish(ch); };
      var subBtn=document.getElementById('ch-submit');
      if(subBtn) subBtn.onclick=function(){submitChallengeEvidence(ch)};
    }
    function openChallengeWallPublish(ch){
      if(!ch){toast('Challenge missing');return}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return}
      var st=challengeUserState();
      var day=rsDayKey();
      st.accepted[day]=st.accepted[day]||{};
      st.accepted[day][ch.id]={at:Date.now(),from:'challenge_wall',gameId:(st.spawned[ch.id]&&st.spawned[ch.id].gameId)||'',sessionId:(st.spawned[ch.id]&&st.spawned[ch.id].sessionId)||'',status:'accepted'};
      persistChallengeUser(st);
      var spawn=st.spawned&&st.spawned[ch.id];
      var gameId=(spawn&&spawn.gameId)||'challenges';
      if(gameId==='triki') gameId='tic_tac_toe';
      var badge=RS_GAME_BADGES[gameId]?gameId:'challenges';
      var title=(ch.title||'Challenge proof');
      var desc=(ch.desc||'')+(ch.prompt?('\n\n'+ch.prompt):'');
      var task=assignGameTask({
        gameId:gameId,
        sessionId:(spawn&&spawn.sessionId)||('ch_'+ch.id+'_'+Date.now()),
        challengeId:ch.id,
        title:title,
        desc:desc,
        instructions:desc,
        badge:badge,
        requireMedia:ch.validate!=='text'
      });
      openGameTaskPublish(task);
    }
    window.openChallengeWallPublish=openChallengeWallPublish;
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

