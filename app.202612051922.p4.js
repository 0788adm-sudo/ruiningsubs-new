/* Ruinexpose app chunk 5/8 build 202612051922 */
    function paintHotDom(id, next, mineOn){
      id=String(id||'');
      next=Math.max(0, Number(next)||0);
      mineOn=!!mineOn;
      var escId=id.replace(/"/g,'');
      try{
        document.querySelectorAll('[data-hot-id="'+escId+'"]').forEach(function(el){
          el.textContent=String(next);
        });
      }catch(e){}
      try{
        document.querySelectorAll(
          '.nf-compact-acts .btn-hot[data-nf-id="'+escId+'"],'+
          '[data-pid="'+escId+'"] .nf-compact-acts .btn-hot,'+
          '[data-normal-post-id="'+escId+'"] .nf-compact-acts .btn-hot'
        ).forEach(function(b){
          b.classList.toggle('on', mineOn);
          b.disabled=false;
          b.setAttribute('aria-pressed', mineOn?'true':'false');
          b.innerHTML='🔥 <span data-hot-id="'+escId+'">'+next+'</span>';
        });
      }catch(e){}
    }
    async function hotBumpWall(id, opts){
      opts=opts||{};
      id=String(id||'');
      if(!id)return;
      var nowHotLock=Date.now();
      window.__hotLock=window.__hotLock||{};
      if(window.__hotLock[id] && nowHotLock-window.__hotLock[id]<700) return;
      window.__hotLock[id]=nowHotLock;
      // Guests and logged-in users can Hot — device key limits one active vote / 12h.
      // ALL POSTS compact row may pass allowToggle to deactivate the same user's Hot.
      if(iAlreadyHotted(id)){
        if(!opts.allowToggle){toast('Already marked Hot');return}
        var pOff=null;
        try{pOff=(normalFeedPosts||[]).find(function(x){return String(x.id)===id})}catch(e){}
        if(!pOff) try{pOff=(posts||[]).find(function(x){return String(x.id)===id})}catch(e){}
        if(!pOff) try{pOff=(window.__videoCache||[]).find(function(x){return String(x.id)===id})}catch(e){}
        if(!pOff) try{pOff=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
        if(!pOff){toast('Post not found');return}
        var nextOff=Math.max(0, postHotCount(pOff)-1);
        pOff.hotCount=nextOff;
        pOff.tags=withHotTag(pOff.tags||[], nextOff);
        var mapOff=loadWallHotMap();
        if(nextOff>0) mapOff[id]={n:nextOff,at:Date.now()};
        else delete mapOff[id];
        saveWallHotMap(mapOff);
        clearIHotted(id);
        try{
          (normalFeedPosts||[]).forEach(function(x){if(String(x.id)===id){x.hotCount=nextOff;x.tags=withHotTag(x.tags||[],nextOff)}});
          (posts||[]).forEach(function(x){if(String(x.id)===id){x.hotCount=nextOff;x.tags=withHotTag(x.tags||[],nextOff)}});
          (window.__videoCache||[]).forEach(function(x){if(String(x.id)===id){x.hotCount=nextOff;x.tags=withHotTag(x.tags||[],nextOff)}});
        }catch(e){}
        try{writePostCache('rs_wall_cache',normalFeedPosts)}catch(e){}
        try{paintHotDom(id, nextOff, false)}catch(e){}
        try{
          var escOff=id.replace(/"/g,'');
          document.querySelectorAll('.btn-hot[data-nf-id="'+escOff+'"],[data-pid="'+escOff+'"] .btn-hot,[data-normal-post-id="'+escOff+'"] .btn-hot,.id-archive-card[data-pid="'+escOff+'"] .btn-hot').forEach(function(b){
            if(b.closest && b.closest('.nf-compact-acts')) return;
            b.classList.remove('on'); b.disabled=false;
            b.innerHTML='🔥 HOT'+(nextOff?(' · '+nextOff):'');
          });
        }catch(e){}
        try{
          var dxHotOff=document.querySelector('#detail-content .btn-hot[data-pid="'+id.replace(/"/g,'')+'"],#panel-detail .btn-hot');
          if(dxHotOff && String(currentDetailId)===id){
            dxHotOff.classList.remove('on'); dxHotOff.disabled=false;
            dxHotOff.innerHTML='🔥 HOT'+(nextOff?(' · '+nextOff):'')+'<i>boost wall interaction</i>';
          }
        }catch(e){}
        toast('Hot removed');
        try{
          if(typeof sb!=='undefined' && sb){
            await sb.from('posts').update({tags:pOff.tags}).eq('id', isFinite(Number(id))?Number(id):id);
          }
        }catch(e){}
        try{await patchCfPost(id,{tags:pOff.tags})}catch(e){}
        return;
      }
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
      try{paintHotDom(id, next, true)}catch(e){}
      try{
        var escId=id.replace(/"/g,'');
        document.querySelectorAll('.btn-hot[data-nf-id="'+escId+'"],[data-pid="'+escId+'"] .btn-hot,[data-normal-post-id="'+escId+'"] .btn-hot,.id-archive-card[data-pid="'+escId+'"] .btn-hot').forEach(function(b){
          if(b.closest && b.closest('.nf-compact-acts')) return;
          b.classList.add('on'); b.disabled=true;
          b.innerHTML='🔥 HOT · '+next;
        });
        document.querySelectorAll('.gt-slide[data-gid="'+escId+'"] .gt-hot').forEach(function(gt){
          gt.innerHTML='<span class="ico">🔥</span><span class="lab">HOT</span><span class="gt-hot-n">'+next+'</span>';
          gt.setAttribute('aria-label','Hot '+next);
        });
      }catch(e){}
      // Avoid full FEED re-render when toggled from compact ALL POSTS row.
      if(!opts.fromGoonTok && !opts.allowToggle){
        try{renderNormalFeed()}catch(e){}
        try{if(typeof renderPosts==='function')renderPosts()}catch(e){}
      }else if(!opts.fromGoonTok && opts.allowToggle){
        try{
          // Refresh foot hot chip without rebuilding EXTENDED.
          document.querySelectorAll('[data-pid="'+id.replace(/"/g,'')+'"] .nf-stat-hot,[data-normal-post-id="'+id.replace(/"/g,'')+'"] .nf-stat-hot').forEach(function(el){
            el.textContent='🔥 '+next;
          });
        }catch(e){}
      }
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
    function parseConfessionQuestion(title){
      var t=String(title||'').replace(/\s+/g,' ').trim();
      if(!t) return '';
      var m=t.match(/^confession\s*[·•\-–—:]\s*(.+)$/i);
      if(m && m[1]) return String(m[1]).trim();
      return '';
    }
    function normalFeedPostHtml(p){
      // Compact ALL POSTS card — confession Q+A + Like/Hot/Comment; FEED/EXTENDED unchanged.
      var imgs=p.images&&p.images.length?p.images:parseImages(p.image);
      imgs=(imgs||[]).filter(function(u){return u&&String(u).trim()&&String(u)!=='null'&&String(u)!=='undefined'});
      var isTextOnly=false;
      try{isTextOnly=typeof isWallTextPost==='function'?isWallTextPost(p):(!imgs.length)}catch(e){isTextOnly=!imgs.length}
      if(isTextOnly) imgs=[];
      var viewSrc=p;
      try{var hit=(posts||[]).find(function(x){return String(x.id)===String(p.id)});if(hit)viewSrc=hit}catch(e){}
      var viewLabel=displayViews((viewSrc&&viewSrc.views)||p.views||0);
      var treatAsVideo=false;
      var vsrc='';
      if(imgs&&imgs.length){
        try{treatAsVideo=typeof isVideoPost==='function'&&isVideoPost(p)}catch(e){treatAsVideo=false}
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
      }
      var wallEager=false;
      try{wallEager=(Number(window.__wallCardIdx)||0)<4}catch(e){wallEager=false}
      var media='';
      if(!isTextOnly && imgs && imgs.length){
        var thumbSrc='';
        var playOverlay='';
        if(treatAsVideo && vsrc){
          thumbSrc=typeof videoPosterOf==='function'?videoPosterOf(p,vsrc):(p.poster||p.thumb_url||'');
          if(!thumbSrc){
            // Prefer a non-video image frame if present; else leave empty poster shell.
            for(var ti=0;ti<imgs.length;ti++){
              if(typeof isVideoUrl==='function'&&isVideoUrl(imgs[ti])) continue;
              thumbSrc=imgs[ti]; break;
            }
          }
          playOverlay='<span class="nf-compact-play" aria-hidden="true">▶</span>';
        }else{
          thumbSrc=imgs[0];
        }
        thumbSrc=thumbSrc?(typeof publicMediaUrl==='function'?publicMediaUrl(thumbSrc):(typeof feedThumb==='function'?feedThumb(thumbSrc,380):thumbSrc)):'';
        var imgHtml='';
        if(thumbSrc){
          imgHtml=typeof wallImageHtml==='function'
            ? wallImageHtml(thumbSrc,{orig:imgs[0]||thumbSrc,alt:p.title||('Post '+p.id),lazy:!wallEager,priority:wallEager?'high':'',className:'nf-compact-thumb'})
            : '<img class="nf-media-img" src="'+esc(thumbSrc)+'" data-orig="'+esc(imgs[0]||thumbSrc)+'" loading="'+(wallEager?'eager':'lazy')+'" decoding="async" alt="" onerror="window.__nfImgRetry&&window.__nfImgRetry(this)"/>';
        }else{
          imgHtml='<span class="nf-compact-thumb-ph" aria-hidden="true"></span>';
        }
        var moreBadge=(!treatAsVideo && imgs.length>1)
          ? '<span class="nf-compact-more">+'+Math.min(99, imgs.length-1)+'</span>'
          : '';
        media='<div class="normal-feed-post-media nf-compact-media'+(treatAsVideo?' is-video':'')+'">'
          +'<div class="normal-feed-view-badge"><span class="eye">👁</span><span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+esc(String(viewLabel))+'</span></div>'
          +imgHtml
          +playOverlay
          +moreBadge
          +'</div>';
      }
      var safeTitle=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.title||''):(p.title||'');
      var safeDesc=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.desc||''):(p.desc||'');
      // Preview-only truncation — full text opens in detail.
      function previewClamp(s, max){
        s=String(s||'').replace(/\s+/g,' ').trim();
        if(!s) return '';
        if(s.length<=max) return s;
        return s.slice(0, Math.max(0, max-1)).replace(/\s+\S*$/,'')+'…';
      }
      var titleLine='';
      var body='';
      if(isTextOnly){
        var confQ=parseConfessionQuestion(safeTitle);
        var confA=String(safeDesc||'').trim();
        if(!confA && !confQ) confA=String(safeTitle||'Confession').trim();
        body='<div class="nf-confession-block">'
          +'<div class="nf-confession-label">CONFESSION</div>'
          +(confQ?'<div class="nf-confession-q">'+esc(previewClamp(confQ, 140))+'</div>':'')
          +'<div class="normal-feed-post-text nf-confession-text nf-confession-a nf-compact-text">'
          +(confQ?'<span class="nf-confession-a-lab">Answer</span>':'')
          +esc(previewClamp(confA||'…', confQ?160:200))
          +'</div></div>';
      }else{
        if(safeTitle && String(safeTitle).toLowerCase()!=='photo' && String(safeTitle).toLowerCase()!=='status' && String(safeTitle).toLowerCase()!=='wall post'){
          titleLine='<div class="normal-feed-post-title nf-compact-title">'+esc(previewClamp(safeTitle, 72))+'</div>';
        }
        if(safeDesc){
          body='<div class="normal-feed-post-text nf-compact-text">'+esc(previewClamp(safeDesc, 110))+'</div>';
        }
        if(!body && !media && !titleLine){
          body='<div class="normal-feed-post-text nf-compact-text">'+esc(previewClamp(safeTitle||'Post', 110))+'</div>';
        }
      }
      var clickable=userClickable(p.user);
      var userShown=typeof shortDisplayUser==='function'?shortDisplayUser(p.user):String(p.user||'');
      var userName=clickable
        ? '<span class="normal-feed-post-user" style="cursor:pointer" onclick="event.preventDefault();event.stopPropagation();openUser(\''+String(p.user).replace(/'/g,'')+'\')">@'+esc(userShown)+'</span>'
        : '<span class="normal-feed-post-user">@'+esc(userShown)+'</span>';
      var pid=esc(String(p.id));
      var kindBadge='';
      try{
        if(typeof wallCategoryBadgeHtml==='function') kindBadge=wallCategoryBadgeHtml(p)||'';
      }catch(e){}
      var timeless=isTimelessWallPost(p);
      var hotN=postHotCount(p);
      var alreadyHot=false;
      try{alreadyHot=typeof iAlreadyHotted==='function'&&iAlreadyHotted(p.id)}catch(e){}
      var timerChip='';
      if(!timeless){
        var rem=Number(p.expires||0)-Date.now();
        if(rem>0 && typeof fmt==='function'){
          timerChip='<span class="nf-timer-chip">⏱ '+esc(fmt(rem))+'</span>';
        }
      }else if(hotN>0){
        timerChip='<span class="nf-hot-chip">🔥 '+hotN+'</span>';
      }
      var tierBadge='';
      try{
        var tier=typeof postDeletionTier==='function'?postDeletionTier(p):'';
        if(tier==='deletable') tierBadge='<span class="del-tier-badge nf-tier-compact" style="background:#14532d;color:#bbf7d0">Deletable</span>';
        else if(tier==='locked') tierBadge='<span class="del-tier-badge nf-tier-compact" style="background:#7c2d12;color:#fdba74">Locked</span>';
        else if(tier==='permanent') tierBadge='<span class="del-tier-badge nf-tier-compact" style="background:#7f1d1d;color:#fecaca">Permanent</span>';
      }catch(e){}
      var likesN=Number(p.likes||0)||0;
      var cmtN=Number(p.commentCount||p.comments||p.comments_count||0)||0;
      var likedMine=false;
      try{likedMine=!!getMyReaction(p)}catch(e){}
      // Text/confession cards keep a views foot; media thumbs already show the view badge.
      // Like/Hot/Comment counts live only on the compact action row.
      var foot=isTextOnly
        ? ('<div class="normal-feed-post-stats nf-compact-foot" aria-label="Post stats">'
          +'<span class="nf-stat-views">👁 '+esc(String(viewLabel))+'</span>'
          +'</div>')
        : '';
      var acts='<div class="nf-compact-acts" role="group" aria-label="Post interactions">'
        +'<button type="button" class="btn btn-like nf-compact-act'+(likedMine?' on liked':'')+'" data-pid="'+pid+'" aria-label="Like" aria-pressed="'+(likedMine?'true':'false')+'">'
        +'❤️ <span data-likes-id="'+pid+'">'+likesN+'</span></button>'
        +'<button type="button" class="btn btn-hot nf-compact-act'+(alreadyHot?' on':'')+'" data-nf-id="'+pid+'" data-nf-compact-hot="1" aria-label="Hot" aria-pressed="'+(alreadyHot?'true':'false')+'">'
        +'🔥 <span data-hot-id="'+pid+'">'+hotN+'</span></button>'
        +'<button type="button" class="btn nf-compact-act nf-feed-comment" data-nf-act="comment" data-nf-id="'+pid+'" aria-label="Comments">'
        +'💬 <span data-comments-id="'+pid+'">'+cmtN+'</span></button>'
        +'</div>';
      var idPeaClass=' nf-compact-card';
      try{
        if(typeof isPeaPost==='function'&&isPeaPost(p)) idPeaClass+=' nf-pea-card';
        else if(typeof isIdPost==='function'&&isIdPost(p)) idPeaClass+=' nf-id-card';
        else if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
          idPeaClass+=(String(p.title||'').toLowerCase().indexOf('pea')>=0)?' nf-pea-card':' nf-id-card';
        }
      }catch(e){}
      if(isTextOnly) idPeaClass+=' nf-confession-card';
      else if(media) idPeaClass+=' nf-photo-card';
      var avOpen=clickable
        ? 'onclick="event.preventDefault();event.stopPropagation();openUser(\''+String(p.user).replace(/'/g,'')+'\')"'
        : '';
      // Entire card opens detail via openCardFromEvent (article.normal-feed-post).
      // Do not set data-nf-act on the article — that would steal avatar/profile taps.
      return '<article class="normal-feed-post'+idPeaClass+'" data-pid="'+pid+'" data-normal-post-id="'+pid+'" role="button" tabindex="0" aria-label="Open publication">'
        +'<div class="normal-feed-post-head"><div class="av" style="cursor:pointer" '+avOpen+'>'+avatarHtml(p.user)+'</div>'
        +'<div class="normal-feed-post-meta" style="flex:1">'+userName+kindBadge+tierBadge+timerChip+'<div class="normal-feed-post-time">'+ago(p.created)+'</div></div></div>'
        +(media||'')
        +'<div class="normal-feed-post-body">'+(titleLine||'')+(body||'')+'</div>'
        +foot
        +acts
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
            +'<div class="wall-day-photo-meta">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user||''):(p.user||''))+'</div>'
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
        // v3: ALL · GAMES · ID · PEA · REGULAR POSTS (+ timed chip later removed in v6)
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
        // v5: restore Text subsection as CONFESSIONS (same filter key `text`).
        if(!localStorage.getItem('rs_wall_filters_v5')){
          localStorage.setItem('rs_wall_filters_v5','1');
        }
        // v6: drop TIMED POSTS chip — Extended exposures only live on Feed → EXTENDED.
        if(!localStorage.getItem('rs_wall_filters_v6')){
          localStorage.setItem('rs_wall_filters_v6','1');
          try{
            var prevTimed=localStorage.getItem('rs_wall_filter')||'';
            if(prevTimed==='timed'||prevTimed==='extend'||prevTimed==='extended'||prevTimed==='timed_posts'||prevTimed==='extend_post'){
              localStorage.setItem('rs_wall_filter','all');
            }
          }catch(eV6){}
        }
        var f=localStorage.getItem('rs_wall_filter')||'all';
        if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
        // Timed / Extended chip removed — remap legacy keys to All (discover).
        if(f==='extend'||f==='extend_post'||f==='extended'||f==='timed_posts'||f==='timed') f='all';
        // Games = former Tasks / Roulette proofs.
        if(f==='roulette'||f==='games') f='tasks';
        // Legacy separate ID / PEA chips → unified filter (no content migration).
        if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
        // CONFESSIONS = former TEXTS subsection (keep key `text` for storage compatibility).
        if(f==='confessions'||f==='confession'||f==='texts') f='text';
        if(f==='video'||f==='wall_videos'||f==='wall_video') f='videos';
        // Secondary destinations moved to Explore — collapse to All.
        if(['trending','following','new','foryou','moment','dominants'].indexOf(f)>=0) f='all';
        if(['all','tasks','id_pea','normal','text','videos'].indexOf(f)<0) f='all';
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
      // Primary All Posts chips: ALL / GAMES / POSTS / ID / PEA / CONFESSIONS
      // (Timed/Extended exposures stay on Feed → EXTENDED — no TIMED chip here.)
      // POSTS = former REGULAR POSTS (filter key remains `normal`).
      // VIDEOS = sub-view under POSTS (banner button — not a primary chip).
      var allowed=['all','tasks','id_pea','normal','text','videos'];
      if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
      if(f==='extend' || f==='extend_post' || f==='extended' || f==='timed_posts' || f==='timed') f='all';
      if(f==='roulette'||f==='games') f='tasks';
      // Legacy separate ID / PEA (and old combined "generated") → unified chip.
      if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
      // CONFESSIONS = former TEXTS (filter key remains `text`).
      if(f==='confessions'||f==='confession'||f==='texts') f='text';
      if(f==='video'||f==='wall_videos'||f==='wall_video') f='videos';
      if(['trending','following','new','foryou','moment','dominants'].indexOf(f)>=0) f='all';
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
          box.classList.toggle('wall-text-mode', f==='text');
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
        var idPeaCta=document.getElementById('wall-id-pea-cta');
        if(idPeaCta){
          if(f==='id_pea'){idPeaCta.style.display='block';idPeaCta.classList.add('is-on')}
          else{idPeaCta.style.display='none';idPeaCta.classList.remove('is-on')}
        }
        syncWallPostsIntro(f==='normal' || f==='videos');
        syncWallConfessionsComposer(f==='text');
      }catch(e){}
      // Instant client filter — remount this category only (do not keep previous tab cards).
      window.__wallVisible=12;
      window.__wallPaintSig='';
      window.__wallPaintIds='';
      try{cancelFeedScrollRestore()}catch(e){}
      // Category corpora (ID/PEA, GAMES, CONFESSIONS, POSTS): if the in-memory pool only has a
      // thin recent-window hit (often ~2 ID/PEA cards), wait for the tagged corpus
      // before treating the section as loaded — never flash a partial category as final.
      function countWallCategory(pred){
        var n=0;
        try{
          (normalFeedPosts||[]).forEach(function(p){ if(p && pred(p)) n++; });
        }catch(e){}
        return n;
      }
      try{
        if(f==='id_pea' && typeof ensureIdPeaWallCorpus==='function'){
          var haveId=countWallCategory(function(p){return typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)});
          if(haveId<8 || !window.__idPeaCorpusAt){
            try{
              var idBox=document.getElementById('explore-normal-posts');
              if(idBox && haveId<2) idBox.innerHTML='<div class="normal-feed-empty">Loading…</div>';
              else renderNormalFeed({force:true});
            }catch(ePaintId){try{renderNormalFeed({force:true})}catch(e2){}}
            ensureIdPeaWallCorpus({force:true}).then(function(){
              try{
                if(wallFilter==='id_pea'){
                  window.__wallVisible=12;
                  renderNormalFeed({force:true});
                }
              }catch(eRenId){}
            });
          }else{
            renderNormalFeed({force:true});
            ensureIdPeaWallCorpus({force:true});
          }
        }else if((f==='tasks'||f==='text'||f==='normal') && typeof ensureWallCategoryCorpus==='function'){
          var pred=f==='tasks'
            ? function(p){return typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}
            : (f==='normal'
              ? function(p){return typeof isWallNormalPost==='function'&&isWallNormalPost(p)}
              : function(p){return typeof isWallTextPost==='function'&&isWallTextPost(p)});
          var haveCat=countWallCategory(pred);
          var stampKey=f==='tasks'?'__gamesCorpusAt':(f==='normal'?'__postsCorpusAt':'__confessCorpusAt');
          var thin=f==='normal'?4:6;
          if(haveCat<thin || !window[stampKey]){
            try{
              var catBox=document.getElementById('explore-normal-posts');
              if(catBox && haveCat<2) catBox.innerHTML='<div class="normal-feed-empty">Loading…</div>';
              else renderNormalFeed({force:true});
            }catch(ePaintCat){try{renderNormalFeed({force:true})}catch(e3){}}
            ensureWallCategoryCorpus(f,{force:true}).then(function(){
              try{
                if(wallFilter===f){
                  window.__wallVisible=12;
                  renderNormalFeed({force:true});
                }
              }catch(eRenCat){}
            });
          }else{
            renderNormalFeed({force:true});
            ensureWallCategoryCorpus(f,{force:true});
          }
        }else if(f==='videos'){
          renderNormalFeed({force:true});
          try{
            if(typeof ensureWallCategoryCorpus==='function') ensureWallCategoryCorpus('normal',{force:false,keepVisible:true});
            if(typeof fetchVideoPosts==='function'){
              Promise.resolve(fetchVideoPosts()).then(function(){
                try{
                  if(wallFilter==='videos'){
                    window.__wallRest=null;
                    renderNormalFeed({keepVisible:true});
                  }
                }catch(eVidRen){}
              }).catch(function(){});
            }
          }catch(eVidLoad){}
        }else{
          renderNormalFeed({force:true});
          var n=(window.__lastWallListLen||0);
          if(n<8 && typeof loadNormalFeed==='function') loadNormalFeed(true);
        }
      }catch(e){
        try{renderNormalFeed({force:true})}catch(e4){}
      }
    }
    window.setWallFilter=setWallFilter;
    /**
     * Ensure Wall has the full ID/PEA tagged corpus before/while viewing that filter.
     * loadNormalFeed only pulls a recent window + previously capped tag queries;
     * this pages every tag so infinite scroll can reach all records without dupes.
     */
    function ensureIdPeaWallCorpus(opts){
      opts=opts||{};
      var force=!!opts.force;
      if(window.__idPeaCorpusLoading) return window.__idPeaCorpusLoading;
      if(!force && window.__idPeaCorpusAt && (Date.now()-window.__idPeaCorpusAt)<60000){
        try{if(wallFilter==='id_pea'||wallFilter==='all') renderNormalFeed({keepVisible:true})}catch(e){}
        return Promise.resolve(normalFeedPosts||[]);
      }
      // Primary generated_* first so PEA is not behind legacy id/idcard pages.
      var tags=['generated_id','generated_pea','idcard','pea','id'];
      var primaryTags=['generated_id','generated_pea'];
      var cols='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
      function mergeIdPeaRows(rows, paintForce){
        var mapped=[];
        try{
          mapped=(rows||[]).map(function(r){
            if(typeof cfRowToFeed==='function') return cfRowToFeed(r);
            return r;
          }).filter(Boolean);
        }catch(eMap){mapped=[]}
        if(!Array.isArray(normalFeedPosts)) normalFeedPosts=[];
        var seen={};
        normalFeedPosts.forEach(function(p){if(p&&p.id!=null)seen[String(p.id)]=1});
        var added=0;
        mapped.forEach(function(p){
          if(!p||p.id==null)return;
          var k=String(p.id);
          if(seen[k]){
            try{
              var hit=normalFeedPosts.find(function(x){return String(x.id)===k});
              if(hit){
                hit.likes=Math.max(Number(hit.likes)||0, Number(p.likes)||0);
                hit.views=Math.max(Number(hit.views)||0, Number(p.views)||0);
                hit.hotCount=Math.max(Number(hit.hotCount)||0, Number(p.hotCount)||0);
                if(p.tags&&p.tags.length) hit.tags=p.tags;
              }
            }catch(eHit){}
            return;
          }
          seen[k]=1;
          normalFeedPosts.push(p);
          added++;
        });
        if(added>0 || paintForce){
          try{
            if(typeof pinBrandNewFirst==='function' && typeof wallRankScore==='function'){
              normalFeedPosts=pinBrandNewFirst(normalFeedPosts.sort(function(a,b){return wallRankScore(b)-wallRankScore(a)}), typeof BRAND_NEW_MS!=='undefined'?BRAND_NEW_MS:0);
            }
          }catch(eSort){}
          try{if(typeof writePostCache==='function') writePostCache('rs_wall_cache',normalFeedPosts)}catch(eC){}
          try{
            if(wallFilter==='id_pea' || wallFilter==='all'){
              var keep=!!opts.keepVisible || (Number(window.__wallVisible)||0)>12 || wallFilter==='all';
              if(!keep) window.__wallVisible=Math.min(12, normalFeedPosts.length||12);
              renderNormalFeed({force:!!paintForce && !keep && wallFilter==='id_pea', keepVisible:keep});
            }
          }catch(eRen){}
        }
        return added;
      }
      // Fast path: first page of primary generated_* tags paints immediately; full
      // archive continues in the same promise so ID/PEA is not blocked by games/text.
      window.__idPeaCorpusLoading=Promise.resolve(
        typeof fetchSbPostsByTagsPaged==='function'
          ? fetchSbPostsByTagsPaged(primaryTags,{cols:cols,pageSize:40,maxPages:1})
          : []
      ).then(function(firstRows){
        mergeIdPeaRows(firstRows||[], !!force);
        return typeof fetchSbPostsByTagsPaged==='function'
          ? fetchSbPostsByTagsPaged(tags,{cols:cols,pageSize:100,maxPages:30})
          : [];
      }).then(function(rows){
        mergeIdPeaRows(rows||[], !!force);
        window.__idPeaCorpusAt=Date.now();
        return normalFeedPosts;
      }).catch(function(){
        try{window.__idPeaCorpusAt=Date.now()}catch(eAt){}
        return normalFeedPosts||[];
      }).finally(function(){
        window.__idPeaCorpusLoading=null;
      });
      return window.__idPeaCorpusLoading;
    }
    window.ensureIdPeaWallCorpus=ensureIdPeaWallCorpus;
    /**
     * Page tagged corpora for GAMES / CONFESSIONS / POSTS so those chips are not
     * limited to whatever happened to land in the recent Wall window. Dedupes by
     * id into normalFeedPosts. Does not touch EXTENDED / coins / payments.
     * Re-renders ALL (and VIDEOS) when rows arrive so first paint is never left
     * looking complete with a thin confession/posts slice.
     */
    function ensureWallCategoryCorpus(kind, opts){
      opts=opts||{};
      kind=String(kind||'');
      if(kind!=='tasks' && kind!=='text' && kind!=='normal') return Promise.resolve(normalFeedPosts||[]);
      var force=!!opts.force;
      var loadKey=kind==='tasks'?'__gamesCorpusLoading':(kind==='normal'?'__postsCorpusLoading':'__confessCorpusLoading');
      var atKey=kind==='tasks'?'__gamesCorpusAt':(kind==='normal'?'__postsCorpusAt':'__confessCorpusAt');
      if(window[loadKey]) return window[loadKey];
      if(!force && window[atKey] && (Date.now()-window[atKey])<60000){
        try{
          if(wallFilter===kind || wallFilter==='all' || (kind==='normal' && wallFilter==='videos')){
            renderNormalFeed({keepVisible:true});
          }
        }catch(e){}
        return Promise.resolve(normalFeedPosts||[]);
      }
      var tags=kind==='tasks'
        ? ['roulette','roulette_task','dice','exposure_dice','tic_tac_toe','ttt_challenge','challenge','challenge_proof','public_task','game_badge_roulette','game_badge_dice','game_badge_ttt','game_badge_challenge']
        : (kind==='normal'
          ? ['normal_feed','profile_gallery','profile_only']
          : ['confession','confessions','wall_text','confession_post']);
      var cols='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
      var pageSize=kind==='normal'?80:100;
      var maxPages=kind==='text'?20:(kind==='normal'?25:20);
      window[loadKey]=Promise.resolve(
        typeof fetchSbPostsByTagsPaged==='function'
          ? fetchSbPostsByTagsPaged(tags,{cols:cols,pageSize:pageSize,maxPages:maxPages})
          : []
      ).then(function(rows){
        var mapped=[];
        try{
          mapped=(rows||[]).map(function(r){
            if(typeof cfRowToFeed==='function') return cfRowToFeed(r);
            return r;
          }).filter(Boolean);
        }catch(eMap){mapped=[]}
        // Keep only rows that actually match this chip (tag overlap can be noisy).
        mapped=mapped.filter(function(p){
          if(kind==='tasks') return typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p);
          if(kind==='normal') return typeof isWallNormalPost==='function'&&isWallNormalPost(p);
          return typeof isWallTextPost==='function'&&isWallTextPost(p);
        });
        if(!Array.isArray(normalFeedPosts)) normalFeedPosts=[];
        var seen={};
        normalFeedPosts.forEach(function(p){if(p&&p.id!=null)seen[String(p.id)]=1});
        var added=0;
        mapped.forEach(function(p){
          if(!p||p.id==null)return;
          var k=String(p.id);
          if(seen[k])return;
          seen[k]=1;
          normalFeedPosts.push(p);
          added++;
        });
        window[atKey]=Date.now();
        if(added>0 || force){
          try{
            if(typeof pinBrandNewFirst==='function' && typeof wallRankScore==='function'){
              normalFeedPosts=pinBrandNewFirst(normalFeedPosts.sort(function(a,b){return wallRankScore(b)-wallRankScore(a)}), typeof BRAND_NEW_MS!=='undefined'?BRAND_NEW_MS:0);
            }
          }catch(eSort){}
          try{if(typeof writePostCache==='function') writePostCache('rs_wall_cache',normalFeedPosts)}catch(eC){}
          try{
            // ALWAYS refresh ALL / VIDEOS / matching chip — corpus rows used to land
            // in memory while ALL stayed stuck on the thin recent-window paint.
            var shouldPaint=wallFilter===kind || wallFilter==='all' || (kind==='normal' && wallFilter==='videos') || (kind==='text' && wallFilter==='all');
            if(shouldPaint){
              var keep=!!opts.keepVisible || (Number(window.__wallVisible)||0)>12 || wallFilter==='all';
              if(!keep) window.__wallVisible=Math.min(12, normalFeedPosts.length||12);
              renderNormalFeed({force:!!force && !keep && wallFilter===kind, keepVisible:keep});
            }
          }catch(eRen){}
        }
        return normalFeedPosts;
      }).catch(function(){
        return normalFeedPosts||[];
      }).finally(function(){
        window[loadKey]=null;
      });
      return window[loadKey];
    }
    window.ensureWallCategoryCorpus=ensureWallCategoryCorpus;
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
        var chip=b.getAttribute('data-wall-filter');
        // VIDEOS is a POSTS sub-view — keep the POSTS chip highlighted.
        var on=chip===wallFilter || (wallFilter==='videos' && chip==='normal');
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
          box.classList.toggle('wall-videos-mode', wallFilter==='videos');
        }
        var cta=document.getElementById('wall-tasks-cta')||document.getElementById('wall-roulette-cta');
        if(cta){
          if(wallFilter==='tasks'){cta.style.display='block';cta.classList.add('is-on')}
          else{cta.style.display='none';cta.classList.remove('is-on')}
        }
        var idPeaCta=document.getElementById('wall-id-pea-cta');
        if(idPeaCta){
          if(wallFilter==='id_pea'){idPeaCta.style.display='block';idPeaCta.classList.add('is-on')}
          else{idPeaCta.style.display='none';idPeaCta.classList.remove('is-on')}
        }
        syncWallPostsIntro(wallFilter==='normal' || wallFilter==='videos');
        syncWallConfessionsComposer(wallFilter==='text');
        syncWallDominantsMode();
      }catch(e){}
    }
    function syncWallPostsIntro(on){
      var el=document.getElementById('wall-posts-intro');
      if(el){
        if(on){
          el.hidden=false;
          el.classList.add('is-on');
          el.style.display='block';
        }else{
          el.hidden=true;
          el.classList.remove('is-on');
          el.style.display='none';
        }
      }
      var videosCta=document.getElementById('wall-videos-cta');
      if(videosCta){
        var showVideos=on;
        if(showVideos){
          videosCta.hidden=false;
          videosCta.classList.add('is-on');
          videosCta.style.display='block';
        }else{
          videosCta.hidden=true;
          videosCta.classList.remove('is-on');
          videosCta.style.display='none';
        }
        var openBtn=document.getElementById('btn-wall-videos');
        var backBtn=document.getElementById('btn-wall-videos-back');
        var note=document.getElementById('wall-videos-cta-note');
        var inVideos=wallFilter==='videos';
        if(openBtn) openBtn.style.display=inVideos?'none':'block';
        if(backBtn) backBtn.style.display=inVideos?'block':'none';
        if(note) note.textContent=inVideos?'Showing video publications · Most Recent / Most Interaction apply':'Video publications only · same sorting as POSTS';
      }
    }
    function openWallVideosView(){
      try{setWallFilter('videos')}catch(e){wallFilter='videos';try{syncWallFilterChips()}catch(e2){}try{renderNormalFeed({force:true})}catch(e3){}}
    }
    function closeWallVideosView(){
      try{setWallFilter('normal')}catch(e){wallFilter='normal';try{syncWallFilterChips()}catch(e2){}try{renderNormalFeed({force:true})}catch(e3){}}
    }
    window.openWallVideosView=openWallVideosView;
    window.closeWallVideosView=closeWallVideosView;
    function syncWallConfessionsComposer(on){
      var el=document.getElementById('wall-confessions-composer');
      if(!el) return;
      if(on){
        el.hidden=false;
        el.classList.add('is-on');
        el.style.display='block';
      }else{
        el.hidden=true;
        el.classList.remove('is-on');
        el.style.display='none';
        try{collapseWallConfessionComposer()}catch(e){}
      }
    }
    function collapseWallConfessionComposer(){
      var expanded=document.getElementById('wall-confessions-expanded');
      var collapsed=document.getElementById('wall-confessions-collapsed');
      var ta=document.getElementById('wall-confession-status');
      if(expanded) expanded.hidden=true;
      if(collapsed) collapsed.hidden=false;
      if(ta){
        ta.value='';
        ta.style.height='';
      }
      var count=document.getElementById('wall-confession-count');
      if(count) count.textContent='0 / 4000';
      try{setWallConfessionTier('deletable')}catch(e){}
    }
    function expandWallConfessionComposer(){
      var expanded=document.getElementById('wall-confessions-expanded');
      var collapsed=document.getElementById('wall-confessions-collapsed');
      if(collapsed) collapsed.hidden=true;
      if(expanded) expanded.hidden=false;
      var ta=document.getElementById('wall-confession-status');
      if(ta){
        try{ta.focus()}catch(e){}
        autoGrowWallConfessionTextarea();
      }
    }
    function setWallConfessionTier(tier){
      tier=normalizeDeletionTier(tier)||'deletable';
      try{selectedDeletionTier=tier}catch(e){}
      try{if(typeof setSelectedDeletionTier==='function') setSelectedDeletionTier(tier)}catch(e2){}
      document.querySelectorAll('#wall-confessions-composer .wall-conf-tier').forEach(function(b){
        var on=b.getAttribute('data-tier')===tier;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on?'true':'false');
      });
    }
    function autoGrowWallConfessionTextarea(){
      var ta=document.getElementById('wall-confession-status');
      if(!ta) return;
      ta.style.height='auto';
      var h=Math.max(88, Math.min(320, ta.scrollHeight||88));
      ta.style.height=h+'px';
      var count=document.getElementById('wall-confession-count');
      if(count) count.textContent=String((ta.value||'').length)+' / 4000';
    }
    function setupWallConfessionsComposer(){
      var root=document.getElementById('wall-confessions-composer');
      if(!root||root.__wired) return;
      root.__wired=1;
      var start=document.getElementById('btn-wall-confession-start');
      var cancel=document.getElementById('btn-wall-confession-cancel');
      var pub=document.getElementById('btn-wall-confession-publish');
      var ta=document.getElementById('wall-confession-status');
      if(start) start.addEventListener('click', function(ev){ev.preventDefault();expandWallConfessionComposer()});
      if(cancel) cancel.addEventListener('click', function(ev){ev.preventDefault();collapseWallConfessionComposer()});
      if(pub) pub.addEventListener('click', function(ev){ev.preventDefault();publishConfessionStatus()});
      if(ta){
        ta.addEventListener('input', autoGrowWallConfessionTextarea);
        ta.addEventListener('focus', autoGrowWallConfessionTextarea);
      }
      root.querySelectorAll('.wall-conf-tier').forEach(function(b){
        b.addEventListener('click', function(ev){
          ev.preventDefault();
          setWallConfessionTier(b.getAttribute('data-tier'));
        });
      });
      setWallConfessionTier('deletable');
      syncWallConfessionsComposer(wallFilter==='text');
    }
    window.setupWallConfessionsComposer=setupWallConfessionsComposer;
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
      try{setupWallConfessionsComposer()}catch(e){}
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
    function wallPostTagList(p){
      var tg=p&&p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      return tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
    }
    function isConfessionTaggedPost(p){
      if(!p)return false;
      var tg=wallPostTagList(p);
      return tg.indexOf('confession')>=0||tg.indexOf('confessions')>=0||tg.indexOf('wall_text')>=0||tg.indexOf('confession_post')>=0;
    }
    function isWallTextPost(p){
      // WALL → CONFESSIONS (former TEXTS). Text-only / confession-tagged timeless posts.
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p))return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p))return false;
      if(isConfessionTaggedPost(p)){
        // Explicit confession publications always belong here (even if tagged from a task).
        return true;
      }
      if(isWallTimedPost(p))return false;
      // Legacy text posts: timeless, no media, and not a game/media proof.
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p))return false;
      if(!isTimelessWallPost(p))return false;
      return !wallPostHasMedia(p);
    }
    function isWallCatalogVideoPost(p){
      // GoonTok / Videos catalog clips — permanent, but not Wall → POSTS feed items.
      if(!p)return false;
      try{
        if(p._kind==='video') return true;
        var tg=wallPostTagList(p);
        if(tg.indexOf('goontok')>=0) return true;
        if(tg.indexOf('video')>=0){
          // Wall-composed uploads keep normal_feed / profile_* — those stay in POSTS.
          if(tg.indexOf('normal_feed')>=0||tg.indexOf('profile_gallery')>=0||tg.indexOf('profile_only')>=0) return false;
          return true;
        }
      }catch(e){}
      return false;
    }
    window.isWallCatalogVideoPost=isWallCatalogVideoPost;
    function isWallVideoPublication(p){
      // Permanent posts that contain playable video (Wall-native or catalog).
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p))return false;
      if(isWallTimedPost(p))return false;
      if(!isTimelessWallPost(p))return false;
      if(typeof isVideoPost==='function') return !!isVideoPost(p);
      return false;
    }
    window.isWallVideoPublication=isWallVideoPublication;
    function isWallNormalPost(p){
      // POSTS (permanent): timeless photo/video community posts — not games / ID·PEA / confessions / timed / GoonTok catalog.
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p))return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p))return false;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p))return false;
      if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p))return false;
      if(isWallTimedPost(p))return false;
      if(isConfessionTaggedPost(p))return false;
      if(isWallCatalogVideoPost(p))return false;
      if(!isTimelessWallPost(p))return false;
      // Text-only / confession posts live under CONFESSIONS, not POSTS.
      if(!wallPostHasMedia(p))return false;
      return true;
    }
    window.isWallTextPost=isWallTextPost;
    window.isConfessionTaggedPost=isConfessionTaggedPost;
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
      // Legacy TIMED / Extended chip → All Posts discover (still excludes timed rows via isWallUnifiedPost).
      if(filter==='extended'||filter==='extend'||filter==='extend_post'||filter==='timed_posts'||filter==='timed') filter='all';
      // Dominants coming-soon — not a live filter.
      if(filter==='dominants') return false;
      // All Posts = discover feed (no Extended/timed exposures — those stay on EXTENDED).
      if(filter==='all') return !!(typeof isWallUnifiedPost==='function'?isWallUnifiedPost(p):true);
      // Games = Roulette / Dice / Tic-Tac-Toe / Challenges proofs.
      if(filter==='tasks') return !!(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p));
      // ID / PEA — unified filter; posts keep original ID vs PEA tags/badges.
      if(filter==='id_pea'||filter==='id'||filter==='pea'||filter==='generated'){
        return !!(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p));
      }
      // CONFESSIONS = former TEXTS subsection (text-only / confession posts).
      if(filter==='text'||filter==='confessions'||filter==='confession') return isWallTextPost(p);
      // VIDEOS = permanent publications that contain video (opened from POSTS banner).
      if(filter==='videos'||filter==='video'||filter==='wall_videos'){
        return !!(typeof isWallVideoPublication==='function'&&isWallVideoPublication(p));
      }
      // Regular posts = community posts that are not timed / games / ID / PEA / confessions / catalog clips.
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return false;
      if(isWallTimedPost(p)) return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
        if(filter==='generated') return true;
        return false;
      }
      if(filter==='generated') return false;
      if(isWallTextPost(p)) return false;
      if(isWallCatalogVideoPost(p) && filter!=='videos') return false;
      if(!isWallNativePost(p) && filter!=='generated' && filter!=='videos') return false;
      if(filter==='normal') return isWallNormalPost(p);
      if(filter==='following') return isWallFollowingPost(p);
      if(filter==='new') return isWallNewPost(p);
      if(filter==='foryou') return isWallForYouPost(p);
      if(filter==='trending') return isWallTrendingPost(p);
      return isWallNormalPost(p);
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
    function isAllPostsConfessionPost(p){
      if(!p) return false;
      try{
        if(typeof isConfessionTaggedPost==='function'&&isConfessionTaggedPost(p)) return true;
        if(typeof isWallTextPost==='function'&&isWallTextPost(p)) return true;
      }catch(e){}
      return false;
    }
    function interleaveWallConfessions(list){
      // ALL feed target: 2 photo/regular pubs → 1 full-width confession → repeat.
      // Never duplicate; never leave one photo alone followed by a confession;
      // if confessions run out, keep regulars; never hide ID/PEA/Games/Wall types.
      list=Array.isArray(list)?list.slice():[];
      if(list.length<2) return list;
      var conf=[], rest=[];
      list.forEach(function(p){
        if(isAllPostsConfessionPost(p)) conf.push(p);
        else rest.push(p);
      });
      if(!conf.length || !rest.length) return list;
      var out=[], ci=0, ri=0, seen={};
      function pushUnique(p){
        if(!p||p.id==null)return;
        var k=String(p.id);
        if(seen[k])return;
        seen[k]=1;
        out.push(p);
      }
      while(ri<rest.length || ci<conf.length){
        var remainingRest=rest.length-ri;
        if(remainingRest>=2){
          pushUnique(rest[ri++]);
          pushUnique(rest[ri++]);
          if(ci<conf.length) pushUnique(conf[ci++]);
        }else if(remainingRest===1){
          // Do not place a lone photo above a confession — flush confessions first.
          while(ci<conf.length) pushUnique(conf[ci++]);
          pushUnique(rest[ri++]);
        }else{
          while(ci<conf.length) pushUnique(conf[ci++]);
        }
      }
      return out;
    }
    window.isAllPostsConfessionPost=isAllPostsConfessionPost;
    window.interleaveWallConfessions=interleaveWallConfessions;
    function wallFeedGroupedHtml(list){
      // Publication-type-aware rows: photo pairs side-by-side, confessions full-width.
      list=Array.isArray(list)?list:[];
      var html='', i=0;
      while(i<list.length){
        var p=list[i];
        if(!p){i++;continue}
        try{window.__wallCardIdx=i}catch(eIdx){}
        if(isAllPostsConfessionPost(p)){
          var confHtml='';
          try{confHtml=normalFeedPostHtml(p)}catch(eC){confHtml=''}
          if(confHtml) html+='<div class="nf-confession-row">'+confHtml+'</div>';
          i+=1;
          continue;
        }
        var aHtml='';
        try{aHtml=normalFeedPostHtml(p)}catch(eA){aHtml=''}
        var next=list[i+1];
        var canPair=!!(next && !isAllPostsConfessionPost(next));
        if(canPair){
          try{window.__wallCardIdx=i+1}catch(eIdx2){}
          var bHtml='';
          try{bHtml=normalFeedPostHtml(next)}catch(eB){bHtml=''}
          if(aHtml||bHtml){
            html+='<div class="nf-photo-pair">'+(aHtml||'')+(bHtml||'')+'</div>';
          }
          i+=2;
        }else{
          if(aHtml) html+='<div class="nf-photo-pair nf-photo-pair-solo">'+aHtml+'</div>';
          i+=1;
        }
      }
      try{window.__wallCardIdx=99}catch(eIdx3){}
      return html;
    }
    window.wallFeedGroupedHtml=wallFeedGroupedHtml;
    function buildWallFilteredList(){
      var q=(normalFeedQuery||'').trim().toLowerCase();
      // Do NOT merge the full GoonTok __videoCache into Wall → POSTS / ALL.
      // That flooded permanent posts with older catalog clips and broke Most Recent.
      // VIDEOS view may include catalog clips that are already in normalFeedPosts or posts.
      var mixed=(normalFeedPosts||[]).concat(posts||[]);
      if((wallFilter||'')==='videos'){
        try{mixed=mixed.concat(window.__videoCache||[])}catch(eVid){}
      }
      var list=dedupePostList(mixed.slice()).filter(function(p){
        if(!p||p.id==null)return false;
        if(typeof isDeletedId==='function'&&isDeletedId(p.id))return false;
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p)) return false;
        if(typeof isStoryPost==='function'&&isStoryPost(p)) return false;
        var exp=Number(p.expires||0);
        // Expired timed exposures leave Wall — permanent (null/0/far-future) stay.
        // Do not treat far-future permanent expiry as "gone after 24h".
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
      // Most Recent = actual created_at descending (no wallRankScore / age penalty here).
      var sortByCreated=function(a,b){
        var cb=Number(b&&b.created||0)||0, ca=Number(a&&a.created||0)||0;
        if(cb!==ca) return cb-ca;
        return String(b&&b.id||'').localeCompare(String(a&&a.id||''));
      };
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
      }else if((wallFilter||'all')==='all' && typeof interleaveWallConfessions==='function'){
        // Distribute confessions through ALL without dropping other publication types.
        try{list=interleaveWallConfessions(list)}catch(eInt){}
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
        // explore-normal-posts lives inside panel-wall (All Posts), not the Explore hub.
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
            var label=typeof displayViews==='function'?displayViews(p.views||0):String(p.views||0);
            var viewBadge=art.querySelector('.normal-feed-view-badge');
            if(viewBadge){
              viewBadge.innerHTML='<span class="eye">👁</span><span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+esc(String(label))+'</span>';
            }
            var likesEl=art.querySelector('[data-likes-id="'+String(p.id).replace(/"/g,'')+'"]');
            if(likesEl) likesEl.textContent=String(Number(p.likes||0)||0);
            var viewsEl=art.querySelector('[data-views-id="'+String(p.id).replace(/"/g,'')+'"]');
            if(viewsEl) viewsEl.textContent=String(label);
            var foot=art.querySelector('.nf-compact-foot .nf-stat-views');
            if(foot) foot.innerHTML='👁 '+esc(String(label));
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
        // Category corpus may still be paging in — refresh once before treating as end.
        if(wallFilter==='id_pea' && typeof ensureIdPeaWallCorpus==='function' && !window.__idPeaCorpusAt){
          ensureIdPeaWallCorpus({force:true,keepVisible:true}).then(function(){
            try{
              window.__wallRest=null;
              var nextList=buildWallFilteredList();
              if(nextList.length>shown) appendWallPage();
            }catch(e){}
          });
          return;
        }
        if((wallFilter==='tasks'||wallFilter==='text'||wallFilter==='normal'||wallFilter==='videos') && typeof ensureWallCategoryCorpus==='function'){
          var corpusKind=wallFilter==='videos'?'normal':wallFilter;
          var catAt=corpusKind==='tasks'?window.__gamesCorpusAt:(corpusKind==='normal'?window.__postsCorpusAt:window.__confessCorpusAt);
          if(!catAt){
            ensureWallCategoryCorpus(corpusKind,{force:true,keepVisible:true}).then(function(){
              try{
                window.__wallRest=null;
                var nextCat=buildWallFilteredList();
                if(nextCat.length>shown) appendWallPage();
              }catch(e){}
            });
            return;
          }
        }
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
        // Rebuild grouped rows for the full visible slice so photo pairs stay intact
        // across infinite-scroll page boundaries (never leave a lone photo before a confession).
        var slice=list.slice(0, next);
        var grouped=typeof wallFeedGroupedHtml==='function'?wallFeedGroupedHtml(slice):slice.map(function(p){
          try{return normalFeedPostHtml(p)}catch(err){return ''}
        }).filter(Boolean).join('');
        var more=wallMoreHtml(next, list.length);
        boxes.forEach(function(box){
          box.innerHTML=(grouped||'')+more;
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
        all:'Nothing in All Posts yet. Publish a post, confession, or game proof.',
        normal:'No permanent posts yet.',
        videos:'No video publications yet.',
        id:'No ID publications yet.',
        pea:'No PEA publications yet.',
        generated:'No generated IDs / PEAs yet.',
        tasks:'No game publications yet. Play Roulette, Dice or Tic-Tac-Toe and publish your proof.',
        roulette:'No game publications yet. Play Roulette, Dice or Tic-Tac-Toe and publish your proof.',
        text:'No confessions yet. Complete a Confessions task to publish here.'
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
      var html=typeof wallFeedGroupedHtml==='function'
        ? wallFeedGroupedHtml(first)
        : first.map(function(p, idx){
            try{window.__wallCardIdx=idx; return normalFeedPostHtml(p)}catch(e){return ''}
          }).filter(Boolean).join('');
      try{window.__wallCardIdx=99}catch(e){}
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
    function storyPublisherOrder(){
      var list=pruneStories(loadStoriesLocal()||[]);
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
      var others=Object.keys(byUser).filter(function(u){
        return !(me && String(u).toLowerCase()===String(me).toLowerCase());
      }).sort(function(a,b){
        return (byUser[b][byUser[b].length-1].at||0)-(byUser[a][byUser[a].length-1].at||0);
      });
      var order=[];
      if(me){
        Object.keys(byUser).forEach(function(u){
          if(String(u).toLowerCase()===String(me).toLowerCase()) order.push(u);
        });
      }
      return order.concat(others);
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
    function storyAvatarLetter(username){
      var s=String(username||'').trim();
      if(!s) return '?';
      // Skip leading @ / punctuation; first alphanumeric → capital letter.
      var m=s.match(/[A-Za-z0-9]/);
      return m?String(m[0]).toUpperCase():'?';
    }
    function storyProfileAvatarSrc(username, fallbackAvatar){
      var avatar='';
      try{
        if(typeof avatarUrlFor==='function' && username) avatar=String(avatarUrlFor(username)||'').trim();
      }catch(e){}
      if(!avatar) avatar=String(fallbackAvatar||'').trim();
      if(!avatar) return '';
      if(typeof publicMediaUrl==='function') return publicMediaUrl(avatar)||avatar;
      return avatar;
    }
    // Carousel rings use profile pictures (or initials) — never per-story content thumbs.
    function storyThumbSrc(story, fallbackAvatar){
      story=story||{};
      var user=String(story.user||'');
      var fromProfile=storyProfileAvatarSrc(user, story.avatar_url||fallbackAvatar||'');
      if(fromProfile) return fromProfile;
      return '';
    }
    function storyThumbImgHtml(src, fallbackAvatar, letter){
      var initial=storyAvatarLetter(letter||'?');
      var primary=String(src||'').trim();
      var fb=String(fallbackAvatar||'').trim();
      if(fb && typeof publicMediaUrl==='function') fb=publicMediaUrl(fb)||fb;
      if(!primary && !fb){
        return '<div class="ws-ring-inner"><div class="ws-av-ph">'+esc(initial)+'</div></div>';
      }
      var onerr="this.onerror=null;var fb=this.getAttribute('data-fallback')||'';if(fb&&this.src!==fb){this.src=fb;return}this.style.display='none';var ph=this.nextElementSibling;if(ph)ph.style.display='flex'";
      return '<div class="ws-ring-inner"><img class="ws-av" loading="lazy" decoding="async" src="'+esc(primary||fb)+'"'
        +(fb?' data-fallback="'+esc(fb)+'"':'')
        +' alt="" onerror="'+onerr+'"/>'
        +'<div class="ws-av-ph" style="display:none">'+esc(initial)+'</div></div>';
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
      var meAvatar='';
      try{
        if(currentUser&&currentUser.name&&typeof isRegistered==='function'&&isRegistered()){
          me=String(currentUser.name);
          meAvatar=String(currentUser.avatar||'');
        }
      }catch(e){}
      var seen=storySeenMap();
      var users=Object.keys(byUser).filter(function(u){
        return !(me && String(u).toLowerCase()===String(me).toLowerCase());
      }).sort(function(a,b){
        return (byUser[b][byUser[b].length-1].at||0)-(byUser[a][byUser[a].length-1].at||0);
      });
      var myItems=me? (byUser[me]||byUser[Object.keys(byUser).find(function(k){return String(k).toLowerCase()===String(me).toLowerCase()})]||[]) : [];
      // Prefer exact key match for own stories
      if(me){
        Object.keys(byUser).forEach(function(u){
          if(String(u).toLowerCase()===String(me).toLowerCase()) myItems=byUser[u];
        });
      }
      var html='';
      if(myItems.length){
        var lastMe=myItems[myItems.length-1];
        var thumbMe=storyProfileAvatarSrc(me, meAvatar||(lastMe&&lastMe.avatar_url)||'');
        html+='<button type="button" class="ws-item home-story-self" onclick="openStoryUser(\''+String(me).replace(/\\/g,'\\\\').replace(/'/g,'\\\'')+'\')">'
          +'<div class="ws-ring">'
          +storyThumbImgHtml(thumbMe, meAvatar, me)
          +'<span class="ws-plus-badge" onclick="event.stopPropagation();openAddStory()" title="Add story">+</span>'
          +'</div><div class="ws-name">Your story</div></button>';
      }else{
        var meAvSrc=storyProfileAvatarSrc(me, meAvatar);
        html+='<button type="button" class="ws-item home-story-add" onclick="openAddStory()"><div class="ws-ring add">'
          +(meAvSrc
            ? '<div class="ws-ring-inner"><img class="ws-av" loading="lazy" decoding="async" src="'+esc(meAvSrc)+'" alt=""/><div class="ws-av-ph" style="display:none">'+esc(storyAvatarLetter(me||'?'))+'</div></div><span class="ws-plus-badge">+</span>'
            : (me
              ? '<div class="ws-ring-inner"><div class="ws-av-ph">'+esc(storyAvatarLetter(me))+'</div></div><span class="ws-plus-badge">+</span>'
              : '<div class="ws-ring-inner"><div class="ws-add-ico">+</div></div>'))
          +'</div><div class="ws-name">Your story</div></button>';
      }
      html+=users.map(function(u){
        var items=byUser[u];
        var last=items[items.length-1];
        var isSeen=Number(seen[String(u).toLowerCase()]||0)>=Number(last.at||0);
        var avatar=storyProfileAvatarSrc(u, last.avatar_url||'');
        var imgSrc=avatar;
        var label=String(u||'anon');
        if(label.length>11) label=label.slice(0,10)+'…';
        return '<button type="button" class="ws-item" onclick="openStoryUser(\''+String(u).replace(/\\/g,'\\\\').replace(/'/g,'\\\'')+'\')">'
          +'<div class="ws-ring'+(isSeen?' seen':'')+'">'
          +storyThumbImgHtml(imgSrc, avatar, u)
          +'</div><div class="ws-name">'+esc(label)+'</div></button>';
      }).join('');
      return html;
    }
    function hydrateStoryVideoThumbs(box, list){
      // Repair legacy video stories whose thumb_url is still an MP4/MOV (e.g. Nudefyou).
      if(!box||!list||!list.length) return;
      if(typeof grabVideoPosterFromUrl!=='function') return;
      var byUser={};
      list.forEach(function(s){
        var u=String(s.user||'anon');
        if(!byUser[u]) byUser[u]=[];
        byUser[u].push(s);
      });
      Object.keys(byUser).forEach(function(u){
        byUser[u].sort(function(a,b){return (a.at||0)-(b.at||0)});
        var last=byUser[u][byUser[u].length-1];
        if(!last) return;
        var already=storyThumbSrc(last, last.avatar_url||'');
        if(already) return;
        var media=String(last.url||last.media_url||last.thumb||last.thumb_url||'');
        if(!media) return;
        if(!(typeof isVideoUrl==='function' && isVideoUrl(media))) return;
        var cacheKey='rs_story_vthumb_'+String(last.id||media).slice(0,80);
        try{
          var cached=localStorage.getItem(cacheKey)||'';
          if(cached && cached.indexOf('http')===0){
            var imgs0=box.querySelectorAll('.ws-item');
            Array.prototype.forEach.call(imgs0,function(btn){
              var nameEl=btn.querySelector('.ws-name');
              if(!nameEl) return;
              var label=String(nameEl.textContent||'').replace(/…$/,'').toLowerCase();
              var uname=String(u).toLowerCase();
              if(uname.indexOf(label)!==0 && label.indexOf(uname.slice(0,10))!==0 && !(label==='your story')) return;
              var img=btn.querySelector('img.ws-av');
              var ph=btn.querySelector('.ws-av-ph');
              if(img){img.src=cached;img.style.display='block'}
              else if(ph){
                var neu=document.createElement('img');
                neu.className='ws-av';neu.loading='lazy';neu.decoding='async';neu.src=cached;neu.alt='';
                ph.parentNode.insertBefore(neu, ph);
                ph.style.display='none';
              }
            });
            return;
          }
        }catch(eC){}
        grabVideoPosterFromUrl(media).then(function(blob){
          if(!blob||!blob.size) return null;
          if(typeof uploadCfFile!=='function'){
            return new Promise(function(resolve){
              var fr=new FileReader();
              fr.onload=function(){resolve(fr.result||null)};
              fr.onerror=function(){resolve(null)};
              fr.readAsDataURL(blob);
            });
          }
          return uploadCfFile(new File([blob],'story-vthumb.jpg',{type:'image/jpeg'}));
        }).then(function(thumbUrl){
          if(!thumbUrl) return;
          try{localStorage.setItem(cacheKey, String(thumbUrl))}catch(eS){}
          try{
            last.thumb=thumbUrl; last.thumb_url=thumbUrl;
            // Persist into local story cache so refresh keeps the thumb.
            if(typeof loadStoriesLocal==='function' && typeof saveStoriesLocal==='function'){
              var local=loadStoriesLocal()||[];
              var found=false;
              local.forEach(function(s){
                if(s && String(s.id)===String(last.id)){s.thumb=thumbUrl;s.thumb_url=thumbUrl;found=true}
              });
              if(!found) local.unshift(Object.assign({}, last, {thumb:thumbUrl,thumb_url:thumbUrl}));
              saveStoriesLocal(local);
            }
          }catch(eM){}
          if(!box.isConnected) return;
          var btns=box.querySelectorAll('.ws-item');
          Array.prototype.forEach.call(btns,function(btn){
            var nameEl=btn.querySelector('.ws-name');
            if(!nameEl) return;
            var label=String(nameEl.textContent||'').replace(/…$/,'').toLowerCase();
            var uname=String(u).toLowerCase();
            var match=uname.indexOf(label)===0 || label.indexOf(uname.slice(0,Math.min(10,uname.length)))===0;
            if(!match && label!=='your story') return;
            if(label==='your story'){
              var meN='';
              try{meN=String(currentUser&&currentUser.name||'').toLowerCase()}catch(e){}
              if(meN!==uname) return;
            }
            var img=btn.querySelector('img.ws-av');
            var ph=btn.querySelector('.ws-av-ph');
            if(img){img.src=thumbUrl;img.style.display='block';if(ph)ph.style.display='none'}
            else if(ph){
              var neu=document.createElement('img');
              neu.className='ws-av';neu.loading='lazy';neu.decoding='async';neu.src=thumbUrl;neu.alt='';
              ph.parentNode.insertBefore(neu, ph);
              ph.style.display='none';
            }
          });
        }).catch(function(){});
      });
    }
    function paintStoriesInto(box, list){
      if(!box)return;
      var pruned=pruneStories(list||[]);
      if(!pruned.length){
        var meA='';
        try{if(currentUser&&currentUser.avatar) meA=String(currentUser.avatar)}catch(e){}
        var meName='';
        try{if(currentUser&&currentUser.name) meName=String(currentUser.name)}catch(eN){}
        var meAv=storyProfileAvatarSrc(meName, meA);
        box.innerHTML='<button type="button" class="ws-item home-story-add" onclick="openAddStory()"><div class="ws-ring add">'
          +(meAv
            ? '<div class="ws-ring-inner"><img class="ws-av" loading="lazy" src="'+esc(meAv)+'" alt=""/></div><span class="ws-plus-badge">+</span>'
            : (meName
              ? '<div class="ws-ring-inner"><div class="ws-av-ph">'+esc(storyAvatarLetter(meName))+'</div></div><span class="ws-plus-badge">+</span>'
              : '<div class="ws-ring-inner"><div class="ws-add-ico">+</div></div>'))
          +'</div><div class="ws-name">Your story</div></button>';
        box.classList.add('wall-stories');
        return;
      }
      box.classList.add('wall-stories');
      box.innerHTML=storiesCarouselHtml(pruned);
      // Rings use profile pics / initials only — do not hydrate story-content thumbs into the strip.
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
          +'<div class="sv-head"><button type="button" class="sv-av" id="sv-av" aria-label="Open profile"></button><button type="button" class="sv-head-text sv-profile-link" id="sv-profile-btn"><strong id="sv-user"></strong><span id="sv-ago" style="opacity:.7;font-size:12px"></span></button><button type="button" class="sv-close" id="sv-close-btn" aria-label="Close">×</button></div>'
          +'<button type="button" class="sv-nav sv-nav-prev" id="sv-nav-prev" aria-label="Previous story">‹</button>'
          +'<button type="button" class="sv-nav sv-nav-next" id="sv-nav-next" aria-label="Next story">›</button>'
          +'<div class="sv-tap sv-tap-left" id="sv-tap-left" aria-hidden="true"></div>'
          +'<div class="sv-tap sv-tap-right" id="sv-tap-right" aria-hidden="true"></div>'
          +'<div class="sv-media" id="sv-media"></div>'
          +'<div class="sv-actions" id="sv-actions"></div>'
          +'<div class="sv-confirm" id="sv-confirm" hidden><div class="sv-confirm-card"><p id="sv-confirm-msg">Delete this story permanently?</p><div class="sv-confirm-actions"><button type="button" class="sv-confirm-cancel" id="sv-confirm-cancel">Cancel</button><button type="button" class="sv-confirm-ok" id="sv-confirm-ok">Delete</button></div></div></div>';
        document.body.appendChild(ov);
      }else if(!document.getElementById('sv-nav-prev')){
        // Upgrade older DOM shells without remounting.
        var head=ov.querySelector('.sv-head');
        if(head && !document.getElementById('sv-profile-btn')){
          head.innerHTML='<button type="button" class="sv-av" id="sv-av" aria-label="Open profile"></button><button type="button" class="sv-head-text sv-profile-link" id="sv-profile-btn"><strong id="sv-user"></strong><span id="sv-ago" style="opacity:.7;font-size:12px"></span></button><button type="button" class="sv-close" id="sv-close-btn" aria-label="Close">×</button>';
        }
        if(!document.getElementById('sv-nav-prev')){
          var navL=document.createElement('button');
          navL.type='button';navL.className='sv-nav sv-nav-prev';navL.id='sv-nav-prev';navL.setAttribute('aria-label','Previous story');navL.textContent='‹';
          var navR=document.createElement('button');
          navR.type='button';navR.className='sv-nav sv-nav-next';navR.id='sv-nav-next';navR.setAttribute('aria-label','Next story');navR.textContent='›';
          var tapL=document.createElement('div');tapL.className='sv-tap sv-tap-left';tapL.id='sv-tap-left';
          var tapR=document.createElement('div');tapR.className='sv-tap sv-tap-right';tapR.id='sv-tap-right';
          ov.appendChild(navL);ov.appendChild(navR);ov.appendChild(tapL);ov.appendChild(tapR);
        }
        if(!document.getElementById('sv-confirm')){
          var conf=document.createElement('div');
          conf.className='sv-confirm';conf.id='sv-confirm';conf.hidden=true;
          conf.innerHTML='<div class="sv-confirm-card"><p id="sv-confirm-msg">Delete this story permanently?</p><div class="sv-confirm-actions"><button type="button" class="sv-confirm-cancel" id="sv-confirm-cancel">Cancel</button><button type="button" class="sv-confirm-ok" id="sv-confirm-ok">Delete</button></div></div>';
          ov.appendChild(conf);
        }
      }
      if(!ov.__storyGesturesBound){
        ov.__storyGesturesBound=1;
        var touchX=0, touchY=0, holdTimer=null, holding=false, moved=false;
        function pauseStory(){
          window.__storyPaused=true;
          clearTimeout(window.__storyTimer);
          var prog=document.getElementById('sv-progress');
          var bars=prog?prog.querySelectorAll('.sv-bar > i'):[];
          var cur=bars[window.__storyIdx];
          if(cur){
            var w=cur.getBoundingClientRect().width;
            var total=cur.parentNode?cur.parentNode.getBoundingClientRect().width:1;
            var pct=total?Math.max(0,Math.min(100,(w/total)*100)):0;
            cur.style.transition='none';
            cur.style.width=pct+'%';
            window.__storyPausePct=pct;
          }
          var media=document.getElementById('sv-media');
          if(media) media.querySelectorAll('video').forEach(function(v){try{v.pause()}catch(e){}});
        }
        function resumeStory(){
          if(!window.__storyPaused)return;
          window.__storyPaused=false;
          var s=window.__storyQueue&&window.__storyQueue[window.__storyIdx];
          if(!s)return;
          var media=document.getElementById('sv-media');
          var vid=media&&media.querySelector('video');
          var remain=Math.max(800, Number(window.__storyRemainMs||4000));
          if(vid){
            try{vid.play().catch(function(){})}catch(e){}
            remain=Math.max(800, ((vid.duration||0)- (vid.currentTime||0))*1000 || remain);
          }
          var prog=document.getElementById('sv-progress');
          var bars=prog?prog.querySelectorAll('.sv-bar > i'):[];
          var cur=bars[window.__storyIdx];
          var from=Number(window.__storyPausePct||0);
          if(cur){
            cur.style.transition='none';
            cur.style.width=from+'%';
            requestAnimationFrame(function(){
              cur.style.transition='width '+remain+'ms linear';
              cur.style.width='100%';
            });
          }
          window.__storyTimer=setTimeout(function(){storyStep(1)}, remain);
        }
        function uiBlockSelector(){
          return '.sv-close,.sv-actions,#story-views-sheet,.sv-head,.sv-overlay-text,.sv-nav,.sv-confirm,.sv-profile-link,.sv-av';
        }
        ov.addEventListener('click',function(e){
          if(holding||moved||ov.__skipNextClick){ov.__skipNextClick=0;return}
          if(e.target&&e.target.closest&&e.target.closest(uiBlockSelector()))return;
          var mid=ov.clientWidth/2;
          if(e.clientX<mid) storyStep(-1); else storyStep(1);
        });
        ov.addEventListener('pointerdown',function(e){
          if(e.target&&e.target.closest&&e.target.closest(uiBlockSelector()))return;
          touchX=e.clientX; touchY=e.clientY; moved=false; holding=false;
          holdTimer=setTimeout(function(){holding=true;pauseStory()}, 180);
        });
        ov.addEventListener('pointermove',function(e){
          var dx=e.clientX-touchX, dy=e.clientY-touchY;
          if(Math.abs(dx)>12||Math.abs(dy)>12){
            moved=true;
            clearTimeout(holdTimer);
          }
        });
        ov.addEventListener('pointerup',function(e){
          clearTimeout(holdTimer);
          if(e.target&&e.target.closest&&e.target.closest(uiBlockSelector()))return;
          var dx=e.clientX-touchX, dy=e.clientY-touchY;
          if(holding){holding=false;ov.__skipNextClick=1;resumeStory();return}
          if(dy>90 && Math.abs(dy)>Math.abs(dx)*1.2){ov.__skipNextClick=1;closeStoryViewer();return}
          if(Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)){
            ov.__skipNextClick=1;
            if(dx>0) storyStep(-1); else storyStep(1);
          }
        });
        ov.addEventListener('pointercancel',function(){
          clearTimeout(holdTimer);
          if(holding){holding=false;resumeStory()}
        });
        var closeBtn=document.getElementById('sv-close-btn');
        if(closeBtn&&!closeBtn.__bound){
          closeBtn.__bound=1;
          closeBtn.addEventListener('click',function(e){
            e.preventDefault();e.stopPropagation();
            if(e.stopImmediatePropagation) e.stopImmediatePropagation();
            closeStoryViewer();
          });
        }
        var cancelBtn=document.getElementById('sv-confirm-cancel');
        var okBtn=document.getElementById('sv-confirm-ok');
        if(cancelBtn&&!cancelBtn.__bound){
          cancelBtn.__bound=1;
          cancelBtn.addEventListener('click',function(e){
            e.preventDefault();e.stopPropagation();
            hideStoryDeleteConfirm();
          });
        }
        if(okBtn&&!okBtn.__bound){
          okBtn.__bound=1;
          okBtn.addEventListener('click',function(e){
            e.preventDefault();e.stopPropagation();
            if(e.stopImmediatePropagation) e.stopImmediatePropagation();
            var id=String(window.__storyPendingDeleteId||'');
            hideStoryDeleteConfirm();
            if(id) performStoryDelete(id);
          });
        }
      }
      if(!document.getElementById('sv-actions')){
        var act=document.createElement('div');
        act.className='sv-actions';act.id='sv-actions';
        ov.appendChild(act);
      }
      // Always (re)bind nav controls so upgraded shells get handlers.
      [['sv-nav-prev',-1],['sv-nav-next',1],['sv-tap-left',-1],['sv-tap-right',1]].forEach(function(pair){
        var el=document.getElementById(pair[0]);
        if(!el||el.__storyNavBound)return;
        el.__storyNavBound=1;
        el.addEventListener('click',function(e){
          e.preventDefault();e.stopPropagation();
          if(e.stopImmediatePropagation) e.stopImmediatePropagation();
          ov.__skipNextClick=1;
          storyStep(pair[1]);
        });
      });
      return ov;
    }
    function ensureStoryViewsSheet(){
      var sh=document.getElementById('story-views-sheet');
      if(sh)return sh;
      sh=document.createElement('div');
      sh.id='story-views-sheet';
      sh.innerHTML='<div class="svs-head"><strong>👁 Visualizaciones</strong><button type="button" class="btn btn-ghost btn-sm" onclick="closeStoryViews()">Close</button></div><div class="svs-list" id="svs-list"></div>';
      document.body.appendChild(sh);
      return sh;
    }
    function resetStoryComposerState(){
      window.__storyPendingFile=null;
      window.__storyPendingUrl=null;
      window.__storyOverlay={text:'',x:0.5,y:0.55,scale:1};
      window.__storyPublishing=false;
      var inp=document.getElementById('story-file-input');
      if(inp) inp.value='';
      var btn=document.getElementById('sc-publish');
      if(btn){btn.disabled=true;btn.textContent='Publish Story'}
      var prev=document.getElementById('sc-preview');
      if(prev) prev.innerHTML='<div class="sc-empty">Tap to choose a photo or video</div>';
      var st=document.getElementById('sc-status');
      if(st) st.textContent='';
      var prog=document.getElementById('sc-progress');
      if(prog){prog.classList.remove('on');var i=prog.querySelector('i');if(i)i.style.width='0%'}
      var tx=document.getElementById('sc-text');
      if(tx) tx.value='';
      var sz=document.getElementById('sc-text-size');
      if(sz) sz.value='1';
    }
    function paintStoryComposerPreview(){
      var prev=document.getElementById('sc-preview');
      if(!prev)return;
      var file=window.__storyPendingFile;
      var url=window.__storyPendingUrl||'';
      if(!file&&!url){
        prev.innerHTML='<div class="sc-empty">Tap to choose a photo or video</div>';
        return;
      }
      if(!url && file){
        try{url=URL.createObjectURL(file);window.__storyPendingUrl=url}catch(e){}
      }
      var isVid=file && /^video\//i.test(file.type||'');
      var mediaHtml=isVid
        ? '<video src="'+esc(url)+'" muted playsinline controls></video>'
        : '<img src="'+esc(url)+'" alt="Preview"/>';
      var ov=window.__storyOverlay||{text:'',x:0.5,y:0.55,scale:1};
      var textHtml=ov.text
        ? '<div class="sc-overlay-text" id="sc-drag-text" style="left:'+(ov.x*100)+'%;top:'+(ov.y*100)+'%;font-size:'+(22*ov.scale)+'px">'+esc(ov.text)+'</div>'
        : '';
      prev.innerHTML=mediaHtml+textHtml;
      var drag=document.getElementById('sc-drag-text');
      if(drag){
        var dragging=false, sx=0, sy=0, ox=0, oy=0;
        drag.addEventListener('pointerdown',function(e){
          e.preventDefault();e.stopPropagation();
          dragging=true;sx=e.clientX;sy=e.clientY;ox=ov.x;oy=ov.y;
          try{drag.setPointerCapture(e.pointerId)}catch(err){}
        });
        drag.addEventListener('pointermove',function(e){
          if(!dragging)return;
          var rect=prev.getBoundingClientRect();
          var dx=(e.clientX-sx)/Math.max(1,rect.width);
          var dy=(e.clientY-sy)/Math.max(1,rect.height);
          ov.x=Math.max(0.08,Math.min(0.92,ox+dx));
          ov.y=Math.max(0.08,Math.min(0.92,oy+dy));
          drag.style.left=(ov.x*100)+'%';
          drag.style.top=(ov.y*100)+'%';
        });
        drag.addEventListener('pointerup',function(){dragging=false});
      }
    }
    function ensureStoryComposer(){
      var ov=document.getElementById('story-composer');
      if(ov){
        if(!ov.__storyComposerBound) bindStoryComposer(ov);
        return ov;
      }
      ov=document.createElement('div');
      ov.id='story-composer';
      ov.innerHTML='<div class="sc-card">'
        +'<div class="sc-head"><strong>New Story</strong><button type="button" class="sv-close" onclick="closeStoryComposer()">×</button></div>'
        +'<p class="sc-sub">Live for 24 hours · free to publish · free to delete</p>'
        +'<div class="sc-preview" id="sc-preview"><div class="sc-empty">Tap to choose a photo or video</div></div>'
        +'<input type="file" id="story-file-input" accept="image/*,video/*,.mp4,.mov,video/mp4,video/quicktime" style="display:none"/>'
        +'<div class="sc-tools">'
        +'<div class="sc-row">'
        +'<button type="button" class="btn btn-secondary btn-sm" id="sc-pick">Choose media</button>'
        +'<button type="button" class="btn btn-ghost btn-sm" id="sc-clear" disabled>Remove</button>'
        +'</div>'
        +'<input type="text" id="sc-text" maxlength="180" placeholder="Add text (optional)"/>'
        +'<div class="sc-row"><label for="sc-text-size">Text size</label><input type="range" id="sc-text-size" min="0.7" max="2.2" step="0.05" value="1" style="flex:1"/></div>'
        +'</div>'
        +'<div class="sc-progress" id="sc-progress"><i></i></div>'
        +'<div class="sc-status" id="sc-status"></div>'
        +'<div class="sc-actions">'
        +'<button type="button" class="btn btn-primary" id="sc-publish" disabled onclick="confirmPublishStory()">Publish Story</button>'
        +'</div></div>';
      document.body.appendChild(ov);
      bindStoryComposer(ov);
      return ov;
    }
    function bindStoryComposer(ov){
      if(!ov||ov.__storyComposerBound)return;
      ov.__storyComposerBound=1;
      var inp=document.getElementById('story-file-input');
      var pick=document.getElementById('sc-pick');
      var clear=document.getElementById('sc-clear');
      var prev=document.getElementById('sc-preview');
      var tx=document.getElementById('sc-text');
      var sz=document.getElementById('sc-text-size');
      function openPicker(){if(inp) inp.click()}
      if(pick) pick.onclick=function(e){e.preventDefault();openPicker()};
      if(prev) prev.addEventListener('click',function(e){
        if(e.target&&e.target.closest&&e.target.closest('.sc-overlay-text'))return;
        if(!window.__storyPendingFile) openPicker();
      });
      if(clear) clear.onclick=function(){
        if(window.__storyPendingUrl){try{URL.revokeObjectURL(window.__storyPendingUrl)}catch(e){}}
        resetStoryComposerState();
        if(clear) clear.disabled=true;
      };
      if(inp) inp.addEventListener('change',function(){
        var f=inp.files&&inp.files[0];
        if(!f)return;
        var okImg=/^image\//i.test(f.type||'');
        var okVid=/^video\//i.test(f.type||'') || /\.(mp4|mov|webm|m4v)$/i.test(f.name||'');
        if(!okImg && !okVid){toast('Choose a photo or video');return}
        if(f.size && f.size>40*1024*1024){toast('Max 40MB for Stories');return}
        if(window.__storyPendingUrl){try{URL.revokeObjectURL(window.__storyPendingUrl)}catch(e){}}
        window.__storyPendingFile=f;
        window.__storyPendingUrl=null;
        window.__storyOverlay=window.__storyOverlay||{text:'',x:0.5,y:0.55,scale:1};
        paintStoryComposerPreview();
        var btn=document.getElementById('sc-publish');
        if(btn) btn.disabled=false;
        if(clear) clear.disabled=false;
        var st=document.getElementById('sc-status');
        if(st) st.textContent=(okVid?'Video':'Photo')+' ready · review before publishing';
      });
      if(tx) tx.addEventListener('input',function(){
        window.__storyOverlay=window.__storyOverlay||{text:'',x:0.5,y:0.55,scale:1};
        window.__storyOverlay.text=String(tx.value||'').slice(0,180);
        paintStoryComposerPreview();
      });
      if(sz) sz.addEventListener('input',function(){
        window.__storyOverlay=window.__storyOverlay||{text:'',x:0.5,y:0.55,scale:1};
        window.__storyOverlay.scale=Number(sz.value)||1;
        paintStoryComposerPreview();
      });
    }
    function closeStoryComposer(){
      if(window.__storyPublishing){toast('Publishing… please wait');return}
      var ov=document.getElementById('story-composer');
      if(ov) ov.classList.remove('on');
      if(window.__storyPendingUrl){try{URL.revokeObjectURL(window.__storyPendingUrl)}catch(e){}}
      resetStoryComposerState();
    }
    window.__storyQueue=[];
    window.__storyIdx=0;
    window.__storyUserOrder=[];
    window.__storyUserIdx=0;
    window.__storyTimer=null;
    window.__storyViewsSent={};
    window.__storyOverlay={text:'',x:0.5,y:0.55,scale:1};
    window.__storyPendingDeleteId='';
    function setStoryViewerChrome(on){
      try{document.body.classList.toggle('story-viewer-open',!!on)}catch(e){}
    }
    function closeStoryViewer(){
      clearTimeout(window.__storyTimer);
      window.__storyPaused=false;
      window.__storyPendingDeleteId='';
      hideStoryDeleteConfirm();
      closeStoryViews();
      setStoryViewerChrome(false);
      var ov=document.getElementById('story-viewer');
      if(ov){
        ov.classList.remove('on');
        var m=document.getElementById('sv-media');
        if(m){m.querySelectorAll('video').forEach(function(v){try{v.pause();v.removeAttribute('src');v.load()}catch(e){}});m.innerHTML='';}
      }
    }
    function closeStoryViews(){
      var sh=document.getElementById('story-views-sheet');
      if(sh)sh.classList.remove('on');
    }
    function hideStoryDeleteConfirm(){
      var c=document.getElementById('sv-confirm');
      if(c){c.hidden=true;c.classList.remove('on')}
      window.__storyPendingDeleteId='';
      try{
        if(window.__storyPaused){
          var sh=document.getElementById('story-views-sheet');
          var sheetOpen=!!(sh && sh.classList.contains('on'));
          var s=window.__storyQueue&&window.__storyQueue[window.__storyIdx];
          if(s && !sheetOpen){
            window.__storyPaused=false;
            window.__storyTimer=setTimeout(function(){if(!window.__storyPaused) storyStep(1)}, Math.max(800,Number(window.__storyRemainMs||4000)));
          }
        }
      }catch(e){}
    }
    function showStoryDeleteConfirm(id){
      ensureStoryViewer();
      window.__storyPendingDeleteId=String(id||'');
      clearTimeout(window.__storyTimer);
      window.__storyPaused=true;
      var media=document.getElementById('sv-media');
      if(media) media.querySelectorAll('video').forEach(function(v){try{v.pause()}catch(e){}});
      var c=document.getElementById('sv-confirm');
      var msg=document.getElementById('sv-confirm-msg');
      if(msg) msg.textContent='Delete this story permanently? This cannot be undone.';
      if(c){c.hidden=false;c.classList.add('on')}
    }
    function storyStep(dir){
      dir=dir||1;
      window.__storyIdx+=dir;
      var users=window.__storyUserOrder||[];
      if(window.__storyIdx<0){
        var prevUi=Number(window.__storyUserIdx||0)-1;
        if(prevUi<0 || !users.length){window.__storyIdx=0;return}
        var prevUser=users[prevUi];
        var prevList=storiesForUser(prevUser);
        if(!prevList.length){window.__storyIdx=0;return}
        window.__storyUserIdx=prevUi;
        window.__storyQueue=prevList;
        window.__storyIdx=prevList.length-1;
        paintStoryFrame();
        return;
      }
      if(window.__storyIdx>=(window.__storyQueue||[]).length){
        var nextUi=Number(window.__storyUserIdx||0)+1;
        if(nextUi>=users.length){closeStoryViewer();return}
        var nextUser=users[nextUi];
        var nextList=storiesForUser(nextUser);
        if(!nextList.length){closeStoryViewer();return}
        window.__storyUserIdx=nextUi;
        window.__storyQueue=nextList;
        window.__storyIdx=0;
        paintStoryFrame();
        return;
      }
      paintStoryFrame();
    }
    async function recordStoryView(story){
      if(!story||!story.id)return;
      // Skip true self-views only (admins may still count when viewing others).
      try{
        var meSelf=(currentUser&&currentUser.name)||'';
        if(
          meSelf &&
          typeof isAnonymousAccountName==='function' &&
          !isAnonymousAccountName(meSelf) &&
          String(story.user||'').toLowerCase()===String(meSelf).toLowerCase()
        ) return;
      }catch(e){}
      if(window.__storyViewsSent && window.__storyViewsSent[String(story.id)]) return;
      try{
        var j=await storyApi('stories_view',{id:String(story.id),story_id:String(story.id)});
        if(j&&(j.counted || j.ok)){
          if(!window.__storyViewsSent) window.__storyViewsSent={};
          window.__storyViewsSent[String(story.id)]=1;
        }
        if(j && j.views!=null){
          story.views=Number(j.views)||0;
          (__storiesCache||[]).forEach(function(x){
            if(String(x.id)===String(story.id)) x.views=story.views;
          });
          var cur=window.__storyQueue&&window.__storyQueue[window.__storyIdx];
          if(cur && String(cur.id)===String(story.id)) paintStoryActions(cur);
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
        if(me&&typeof isAnonymousAccountName==='function'&&!isAnonymousAccountName(me)&&String(story.user||'').toLowerCase()===String(me).toLowerCase())return true;
        var anon=String(localStorage.getItem('rs_anon_id')||'');
        if(anon&&story.anon_id&&String(story.anon_id).toLowerCase()===anon.toLowerCase())return true;
      }catch(e){}
      return false;
    }
    function openStoryPublisherProfile(ev){
      if(ev){ev.preventDefault();ev.stopPropagation();if(ev.stopImmediatePropagation)ev.stopImmediatePropagation()}
      var s=window.__storyQueue&&window.__storyQueue[window.__storyIdx];
      var user=s&&(s.user||s.username);
      if(!user){toast('No profile');return}
      // Keep viewer open underneath; openUser switches panel. Close only after navigation starts.
      try{
        var ov=document.getElementById('story-viewer');
        if(ov) ov.__skipNextClick=1;
      }catch(e){}
      clearTimeout(window.__storyTimer);
      window.__storyPaused=true;
      try{
        if(typeof openUser==='function'){
          closeStoryViewer();
          openUser(String(user));
          return;
        }
      }catch(e){}
      toast('Could not open profile');
    }
    function paintStoryActions(story){
      var box=document.getElementById('sv-actions');
      if(!box||!story)return;
      var liked=!!story.liked;
      var likeN=Number(story.likes||0)||0;
      var viewN=Number(story.views||0)||0;
      var owner=iOwnStory(story);
      var sid=String(story.id).replace(/'/g,'');
      var html='';
      html+='<button type="button" class="sv-like '+(liked?'on':'')+'" data-story-act="like" data-story-id="'+sid+'">'+(liked?'♥':'♡')+' '+(likeN||'')+'</button>';
      // Public view total — same counter for every visitor.
      html+='<button type="button" class="sv-views" data-story-act="views" data-story-id="'+sid+'">👁 '+viewN+'</button>';
      if(owner){
        html+='<button type="button" class="sv-likers" data-story-act="likers" data-story-id="'+sid+'">Likes · who</button>';
        html+='<button type="button" class="sv-del" data-story-act="delete" data-story-id="'+sid+'">Delete</button>';
      }else{
        html+='<button type="button" class="sv-report" data-story-act="report" data-story-id="'+sid+'">Report</button>';
      }
      box.innerHTML=html;
      Array.prototype.forEach.call(box.querySelectorAll('[data-story-act]'), function(btn){
        btn.addEventListener('click', function(e){
          e.preventDefault();
          e.stopPropagation();
          if(e.stopImmediatePropagation) e.stopImmediatePropagation();
          var act=btn.getAttribute('data-story-act');
          var id=btn.getAttribute('data-story-id');
          if(act==='like') toggleStoryLike(id);
          else if(act==='views') openStoryViews(id);
          else if(act==='likers') openStoryLikers(id);
          else if(act==='delete') deleteStoryNow(id);
          else if(act==='report') reportStoryNow(id);
        });
      });
    }
    function paintStoryFrame(){
      clearTimeout(window.__storyTimer);
      window.__storyPaused=false;
      hideStoryDeleteConfirm();
      closeStoryViews();
      var s=window.__storyQueue[window.__storyIdx];
      if(!s){closeStoryViewer();return}
      markStorySeen(s.user);
      recordStoryView(s);
      var ov=ensureStoryViewer();
      ov.classList.add('on');
      setStoryViewerChrome(true);
      var prog=document.getElementById('sv-progress');
      if(prog){
        prog.innerHTML=window.__storyQueue.map(function(_,i){
          return '<div class="sv-bar"><i style="width:'+(i<window.__storyIdx?'100%':'0%')+'"></i></div>';
        }).join('');
      }
      var u=document.getElementById('sv-user');
      var a=document.getElementById('sv-ago');
      if(u)u.textContent='@'+(typeof shortDisplayUser==='function'?shortDisplayUser(s.user||'anon'):(s.user||'anon'));
      if(a)a.textContent=typeof ago==='function'?ago(s.at):'';
      var av=document.getElementById('sv-av');
      if(av){
        var avu=s.avatar_url||'';
        if(avu) av.innerHTML='<img src="'+esc(avu)+'" alt=""/>';
        else av.innerHTML='<span>'+esc(String(s.user||'?').charAt(0).toUpperCase())+'</span>';
        av.onclick=openStoryPublisherProfile;
      }
      var pbtn=document.getElementById('sv-profile-btn');
      if(pbtn) pbtn.onclick=openStoryPublisherProfile;
      paintStoryActions(s);
      var media=document.getElementById('sv-media');
      if(!media)return;
      media.innerHTML='';
      var mediaUrl=s.url||s.media_url||'';
      var dur=5000;
      if(typeof isVideoUrl==='function' && isVideoUrl(mediaUrl)){
        var v=document.createElement('video');
        v.src=mediaUrl;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
        v.autoplay=true;v.controls=false;v.muted=false;v.preload='auto';
        v.onloadedmetadata=function(){
          dur=Math.min(20000,Math.max(4000,(v.duration||5)*1000));
          window.__storyRemainMs=dur;
        };
        v.onended=function(){if(!window.__storyPaused) storyStep(1)};
        media.appendChild(v);
        v.play().catch(function(){v.muted=true;v.play().catch(function(){})});
      }else{
        var img=document.createElement('img');
        img.src=mediaUrl;img.alt='';img.decoding='async';
        media.appendChild(img);
      }
      if(s.overlay&&s.overlay.text){
        var ot=document.createElement('div');
        ot.className='sv-overlay-text';
        ot.textContent=String(s.overlay.text);
        ot.style.left=(Number(s.overlay.x||0.5)*100)+'%';
        ot.style.top=(Number(s.overlay.y||0.55)*100)+'%';
        ot.style.transform='translate(-50%,-50%)';
        ot.style.fontSize=(22*(Number(s.overlay.scale)||1))+'px';
        media.appendChild(ot);
      }
      window.__storyRemainMs=dur;
      requestAnimationFrame(function(){
        var bars=prog?prog.querySelectorAll('.sv-bar > i'):[];
        var cur=bars[window.__storyIdx];
        if(cur){
          cur.style.transition='none';cur.style.width='0%';
          requestAnimationFrame(function(){cur.style.transition='width '+dur+'ms linear';cur.style.width='100%'});
        }
      });
      window.__storyTimer=setTimeout(function(){if(!window.__storyPaused) storyStep(1)},dur);
    }
    function beginStoryViewerForUser(user){
      var order=storyPublisherOrder();
      var idx=order.findIndex(function(u){return String(u).toLowerCase()===String(user||'').toLowerCase()});
      if(idx<0){
        order=order.concat([user]);
        idx=order.length-1;
      }
      window.__storyUserOrder=order;
      window.__storyUserIdx=idx;
      window.__storyQueue=storiesForUser(user);
      window.__storyIdx=0;
      paintStoryFrame();
    }
    function openStoryUser(user){
      var list=storiesForUser(user);
      if(!list.length){
        pullStoriesRemote(true).then(function(){
          var again=storiesForUser(user);
          if(!again.length){toast('No stories');return}
          beginStoryViewerForUser(user);
        });
        return;
      }
      beginStoryViewerForUser(user);
    }
    function openAddStory(){
      ensureStoryComposer();
      resetStoryComposerState();
      ensureStoryComposer().classList.add('on');
      // Instant file picker on Your Story / + — then preview editor.
      setTimeout(function(){
        var inp=document.getElementById('story-file-input');
        if(inp && !window.__storyPendingFile) try{inp.click()}catch(e){}
      }, 60);
    }
    async function confirmPublishStory(){
      if(window.__storyPublishing)return;
      var file=window.__storyPendingFile;
      if(!file){toast('Choose a photo or video first');return}
      await publishStoryFile(file);
    }
    function setStoryPublishProgress(pct, msg){
      var prog=document.getElementById('sc-progress');
      var bar=prog&&prog.querySelector('i');
      var st=document.getElementById('sc-status');
      if(prog) prog.classList.add('on');
      if(bar) bar.style.width=Math.max(0,Math.min(100,pct))+'%';
      if(st && msg!=null) st.textContent=String(msg);
    }
    async function publishStoryFile(file){
      if(!file)return;
      if(window.__storyPublishing)return;
      var okImg=/^image\//i.test(file.type||'');
      var okVid=/^video\//i.test(file.type||'') || /\.(mp4|mov|webm|m4v)$/i.test(file.name||'');
      if(!okImg && !okVid){toast('Photos or videos only for Stories');return}
      if(file.size && file.size>40*1024*1024){toast('Max 40MB');return}
      window.__storyPublishing=true;
      var btn=document.getElementById('sc-publish');
      if(btn){btn.disabled=true;btn.textContent='Publishing…'}
      setStoryPublishProgress(8,'Preparing…');
      try{await ensureAnonIdentity()}catch(e){}
      var uploadFile=file;
      try{
        if(okImg && typeof compressImage==='function'){
          setStoryPublishProgress(18,'Compressing photo…');
          var compressed=await compressImage(file, 1440, 700000, 0.78);
          if(typeof compressed==='string' && compressed.indexOf('data:')===0 && typeof dataUrlToBlob==='function'){
            var blob=dataUrlToBlob(compressed);
            if(blob) uploadFile=new File([blob], (file.name||'story').replace(/\.\w+$/,'')+'.jpg', {type:blob.type||'image/jpeg'});
          }else if(compressed instanceof Blob){
            uploadFile=compressed;
          }
        }
      }catch(e){console.warn('story compress',e)}
      var url='';
      var lastErr=null;
      for(var attempt=0; attempt<2 && !url; attempt++){
        try{
          setStoryPublishProgress(30+attempt*20, attempt?'Retrying upload…':'Uploading…');
          if(typeof uploadCfFile==='function') url=await uploadCfFile(uploadFile);
        }catch(e){lastErr=e;console.warn('story upload',e)}
      }
      if(!url){
        window.__storyPublishing=false;
        if(btn){btn.disabled=false;btn.textContent='Retry Publish'}
        setStoryPublishProgress(0,(lastErr&&lastErr.message)||'Upload failed — tap Publish to retry');
        toast('Could not upload story');
        return;
      }
      setStoryPublishProgress(72,'Saving story…');
      var avatar='';
      try{if(currentUser&&currentUser.avatar) avatar=String(currentUser.avatar)}catch(e){}
      var overlay=null;
      try{
        var o=window.__storyOverlay||{};
        if(o.text&&String(o.text).trim()) overlay={text:String(o.text).trim().slice(0,180),x:Number(o.x)||0.5,y:Number(o.y)||0.55,scale:Number(o.scale)||1};
      }catch(e){}
      // Video stories: capture first-frame thumbnail so the ring is never a black circle.
      var thumbUrl=okImg?url:'';
      if(okVid && !okImg){
        try{
          setStoryPublishProgress(78,'Making thumbnail…');
          var posterBlob=null;
          if(typeof grabVideoPoster==='function') posterBlob=await grabVideoPoster(uploadFile);
          if((!posterBlob||!posterBlob.size) && typeof grabVideoPosterFromUrl==='function'){
            posterBlob=await grabVideoPosterFromUrl(url);
          }
          if(posterBlob&&posterBlob.size>400 && typeof uploadCfFile==='function'){
            var thumbFile=new File([posterBlob],'story-thumb.jpg',{type:'image/jpeg'});
            thumbUrl=await uploadCfFile(thumbFile);
          }
        }catch(eThumb){console.warn('story thumb',eThumb)}
        if(!thumbUrl) thumbUrl=avatar||'';
      }
      try{
        var j=await storyApi('stories_publish',{
          media_url:url,
          url:url,
          thumb_url: thumbUrl||undefined,
          avatar_url:avatar||undefined,
          overlay:overlay||undefined
        });
        if(j&&j.owner_token&&j.story&&j.story.id) rememberStoryOwnerToken(j.story.id, j.owner_token);
        setStoryPublishProgress(92,'Refreshing…');
        await pullStoriesRemote(true);
        renderWallStories();
        try{
          var user=(j&&j.story&&j.story.user)||(currentUser&&currentUser.name)||'';
          if(user) paintProfileStoryRing('profile-av-wrap', user, true);
        }catch(e){}
        setStoryPublishProgress(100,'Published');
        window.__storyPublishing=false;
        // Close only after confirmed save.
        var ov=document.getElementById('story-composer');
        if(ov) ov.classList.remove('on');
        if(window.__storyPendingUrl){try{URL.revokeObjectURL(window.__storyPendingUrl)}catch(e){}}
        resetStoryComposerState();
        toast('Story live · 24h · free to delete anytime');
      }catch(e){
        window.__storyPublishing=false;
        if(btn){btn.disabled=false;btn.textContent='Retry Publish'}
        setStoryPublishProgress(0,(e&&e.message)||'Could not publish — tap to retry');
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
    async function openStoryViews(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s){toast('Story not found');return}
      clearTimeout(window.__storyTimer);
      window.__storyPaused=true;
      var sh=ensureStoryViewsSheet();
      var head=sh.querySelector('.svs-head strong');
      if(head) head.textContent='👁 Views';
      var list=document.getElementById('svs-list');
      list.innerHTML='<div style="padding:12px;color:#9a9aa3">Loading…</div>';
      sh.classList.add('on');
      var owner=iOwnStory(s);
      // Everyone sees the public total immediately; detailed ledger is owner-only.
      var publicTotal=Number(s.views||0)||0;
      if(!owner){
        list.innerHTML='<div style="padding:4px 0 12px;line-height:1.55">'
          +'<div style="font-size:18px;font-weight:800;margin-bottom:6px">👁 '+publicTotal+' views</div>'
          +'<div style="color:#9a9aa3;font-size:12px">Public total · updates live</div>'
          +'<div style="color:#9a9aa3;font-size:12px;margin-top:4px">Likes · '+(Number(s.likes||0)||0)+'</div>'
          +'</div>';
        return;
      }
      try{
        var j=await storyApi('stories_stats',{
          id:String(id),
          story_id:String(id),
          owner_token:storyOwnerTokenFor(id)||undefined
        });
        var total=Number(j.views||0)||0;
        var regN=Number(j.registered_count||0)||0;
        var anonN=Number(j.anonymous_count||0)||0;
        s.views=total;
        s.likes=Number(j.likes!=null?j.likes:s.likes)||0;
        paintStoryActions(s);
        var html='<div style="padding:4px 0 12px;line-height:1.55">'
          +'<div style="font-size:18px;font-weight:800;margin-bottom:6px">👁 '+total+' visualizaciones</div>'
          +'<div style="color:#9a9aa3;font-size:12px">'+regN+' registered · '+anonN+' anonymous</div>'
          +'<div style="color:#9a9aa3;font-size:12px;margin-top:4px">Likes · '+(Number(j.likes||s.likes||0)||0)+'</div>'
          +'<div style="color:#9a9aa3;font-size:12px;margin-top:4px">Expires '+esc(j.expires_at?new Date(j.expires_at).toLocaleString():(s.expires_at?new Date(s.expires_at).toLocaleString():'in 24h'))+'</div>'
          +'</div>';
        var regs=Array.isArray(j.registered)?j.registered:[];
        if(regs.length){
          html+='<div style="font-weight:700;margin:8px 0 4px">Registered viewers</div>';
          regs.forEach(function(r){
            var un=String(r.username||'user').replace(/'/g,'');
            html+='<div class="svs-row"><button type="button" class="svs-user" onclick="event.stopPropagation();closeStoryViews();closeStoryViewer();openUser(\''+un+'\')">@'+esc(r.username||'user')+'</button><span style="color:#9a9aa3;font-size:11px">'+(r.viewed_at?esc(new Date(r.viewed_at).toLocaleString()):'')+'</span></div>';
          });
        }
        if(anonN>0){
          html+='<div class="svs-row svs-anon"><span>Anonymous visitors</span><span>'+anonN+'</span></div>';
        }
        if(!regs.length && !anonN){
          html+='<div style="color:#9a9aa3;padding:8px 0">No viewers yet</div>';
        }
        list.innerHTML=html;
      }catch(e){
        list.innerHTML='<div style="padding:8px 0;line-height:1.6"><div><b>Views</b> · '+(Number(s.views||0)||0)+'</div><div style="color:#f87171;font-size:12px;margin-top:8px">'+(e&&e.message?esc(e.message):'Could not load stats')+'</div></div>';
      }
    }
    async function openStoryLikers(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s||!iOwnStory(s)){toast('Only the publisher can see who liked');return}
      clearTimeout(window.__storyTimer);
      window.__storyPaused=true;
      var sh=ensureStoryViewsSheet();
      var head=sh.querySelector('.svs-head strong');
      if(head) head.textContent='♥ Likes';
      var list=document.getElementById('svs-list');
      list.innerHTML='<div style="padding:12px;color:#9a9aa3">Loading…</div>';
      sh.classList.add('on');
      try{
        var j=await storyApi('stories_stats',{
          id:String(id),
          story_id:String(id),
          owner_token:storyOwnerTokenFor(id)||undefined
        });
        var likes=Number(j.likes||s.likes||0)||0;
        s.likes=likes;
        paintStoryActions(s);
        var likers=Array.isArray(j.likers)?j.likers:[];
        var html='<div style="padding:4px 0 12px;line-height:1.55">'
          +'<div style="font-size:18px;font-weight:800;margin-bottom:6px">♥ '+likes+' likes</div>'
          +'<div style="color:#9a9aa3;font-size:12px">Visible only to you as the publisher</div>'
          +'</div>';
        if(likers.length){
          likers.forEach(function(r){
            if(r.username){
              var un=String(r.username).replace(/'/g,'');
              html+='<div class="svs-row"><button type="button" class="svs-user" onclick="event.stopPropagation();closeStoryViews();closeStoryViewer();openUser(\''+un+'\')">@'+esc(r.username)+'</button><span style="color:#9a9aa3;font-size:11px">'+(r.liked_at?esc(new Date(r.liked_at).toLocaleString()):'liked')+'</span></div>';
            }else{
              html+='<div class="svs-row svs-anon"><span>'+esc(r.label||'Anonymous visitor')+'</span><span></span></div>';
            }
          });
        }else{
          html+='<div style="color:#9a9aa3;padding:8px 0">No likes yet</div>';
        }
        list.innerHTML=html;
      }catch(e){
        list.innerHTML='<div style="padding:8px 0;color:#f87171">'+(e&&e.message?esc(e.message):'Could not load likes')+'</div>';
      }
    }
    function deleteStoryNow(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s){toast('Story not found');return}
      if(!iOwnStory(s)){toast('Not your story');return}
      // In-viewer confirm — never window.confirm (ghost-clicks Explore on mobile).
      showStoryDeleteConfirm(id);
    }
    async function performStoryDelete(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s){toast('Story not found');return}
      if(!iOwnStory(s)){toast('Not your story');return}
      try{
        await storyApi('stories_delete',{
          id:String(id),
          story_id:String(id),
          owner_token:storyOwnerTokenFor(id)||undefined
        });
        __storiesCache=(__storiesCache||[]).filter(function(x){return String(x.id)!==String(id)});
        __storiesCacheAt=0;
        window.__storyQueue=(window.__storyQueue||[]).filter(function(x){return String(x.id)!==String(id)});
        try{if(window.__storyViewsSent) delete window.__storyViewsSent[String(id)]}catch(e){}
        toast('Story deleted permanently');
        if(!(window.__storyQueue||[]).length){
          closeStoryViewer();
        }else{
          if(window.__storyIdx>=window.__storyQueue.length) window.__storyIdx=window.__storyQueue.length-1;
          if(window.__storyIdx<0) window.__storyIdx=0;
          paintStoryFrame();
        }
        renderWallStories();
        pullStoriesRemote(true).then(function(){renderWallStories()}).catch(function(){});
        try{
          var me=(currentUser&&currentUser.name)||(s.user||'');
          if(me) paintProfileStoryRing('profile-av-wrap', me, true);
        }catch(e){}
      }catch(e){
        toast((e&&e.message)||'Delete failed');
      }
    }
    async function reportStoryNow(id){
      var s=(window.__storyQueue||[]).find(function(x){return String(x.id)===String(id)})||loadStoriesLocal().find(function(x){return String(x.id)===String(id)});
      if(!s){toast('Story not found');return}
      var reason='';
      try{reason=String(window.prompt('Report this story — reason (non-consent, abuse, etc.)','')||'').trim()}catch(e){reason=''}
      if(!reason){toast('Report cancelled');return}
      try{
        await storyApi('stories_report',{
          id:String(id),
          story_id:String(id),
          reason:reason.slice(0,500)
        });
        toast('Report submitted');
        // Also offer the durable content-removal flow when a numeric post id exists.
        try{
          if(/^\d+$/.test(String(id)) && typeof openFreeRemovalForm==='function'){
            /* keep viewer; user can open removal from Feed if needed */
          }
        }catch(e){}
      }catch(e){
        toast((e&&e.message)||'Report failed');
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
    window.openStoryLikers=openStoryLikers;
    window.deleteStoryNow=deleteStoryNow;
    window.performStoryDelete=performStoryDelete;
    window.reportStoryNow=reportStoryNow;
    window.openStoryPublisherProfile=openStoryPublisherProfile;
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
      // Unified completed-jobs gallery lives in #print-jobs-list (top of Print Public).
      // Keep this hook so showPanel('print-dirty') still refreshes the gallery.
      try{loadPrintJobs()}catch(e){}
      var legacy=document.getElementById('print-videos');
      if(legacy) legacy.innerHTML='';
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
            else hotBumpWall(idH,{allowAnon:true, allowToggle:hotHit.getAttribute('data-nf-compact-hot')==='1'});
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
        // Avatar / @username open the profile — do not steal those taps for openDetail.
        if(el.closest('.av,.normal-feed-post-user'))return false;
        if(el.closest('.modal-bg,.bottom-nav,.nav-row,.feed-float-switch,#feed-float-switch,.gt-rail,.gt-top,.gt-scroller,.gt-slide,.feat-dots,.feat-nav,.feat-prev,.feat-next,.dx-actions,.dx-thumbs,.dx-nav,input,textarea,a,#react-picker,#need-coins-modal,#soft-pay-modal,#boost-modal,#lightbox,.tasks-entry,.wall-filter-bar,.wall-sort-bar,.wall-quick-actions,.wall-filter-chip,.wall-sort-chip,#wall-roulette-cta,#wall-tasks-cta,#wall-id-pea-cta,#wall-videos-cta,#wall-confessions-composer,.wall-confessions-composer,.wall-head,#btn-create-normal-post-explore,.entry-ico,.gender-filter,#feed-gender-filter,#feed-gender-row,.gender-btn,.feed-sort-row,.feed-search-wrap'))return false;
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
        if(el.closest('.post-actions button,.normal-feed-post-actions button,.nf-compact-acts button,.normal-feed-reacts,.react-bar,.cmt-in,.id-archive-actions'))return false;
        if(el.closest('button.btn-like,button.btn-extend,button.btn-secondary,button.btn-hot,button.btn-ghost,button.gt-act,button.nf-compact-act,[data-nf-act="extend"],[data-nf-act="comment"],[data-nf-act="hot"]'))return false;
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
          if(ghostCard && !el.closest('button,.btn,.react-bar,.post-actions,.normal-feed-post-actions,.nf-compact-acts,.dx-actions,input,textarea,a,.bottom-nav,.nav-row,#extend-modal .modal,#btn-confirm-ext,#btn-cancel-ext')){
            try{e.preventDefault();e.stopPropagation()}catch(err){}
            return;
          }
        }
        if(el.closest('button,.btn,.react-bar,.post-actions,.normal-feed-post-actions,.nf-compact-acts,.dx-actions,input,textarea,a,.bottom-nav,.nav-row'))return;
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
        if(act==='expand-text'){
          var card=hit.closest('article.normal-feed-post');
          var txt=card&&card.querySelector('.nf-confession-text');
          if(txt){
            var opened=txt.classList.toggle('is-expanded');
            if(opened) txt.classList.remove('is-clamped');
            else txt.classList.add('is-clamped');
            hit.textContent=opened?'See less':'See more';
            hit.setAttribute('aria-expanded', opened?'true':'false');
          }
          return;
        }
        if(act==='lb'){
          window.__blockFeedTap=Date.now()+500;
          window.__suppressDetailOpen=Date.now()+500;
          var lbImg=hit.querySelector('img')||(ev.target&&ev.target.closest&&ev.target.closest('img'))||hit;
          if(lbImg){
            if(!lbImg.getAttribute('data-i')) lbImg.setAttribute('data-i', hit.getAttribute('data-nf-i')||'0');
            if(!lbImg.getAttribute('data-pid')) lbImg.setAttribute('data-pid', id);
            if(typeof openLightboxFromEl==='function') openLightboxFromEl(lbImg);
          }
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
          // ALL POSTS compact row toggles Hot on/off for the same user.
          hotBumpWall(id,{allowAnon:true, allowToggle:hit.getAttribute('data-nf-compact-hot')==='1'});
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
        +'<div style="font-weight:800;color:var(--orange)">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user||''):(p.user||''))+'</div>'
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
        // Merge local `posts` only — never dump the full GoonTok __videoCache into Wall.
        // Catalog clips belong in Videos / VIDEOS sub-view, not mixed into POSTS chronology.
        (posts||[]).forEach(function(p){
          if(!p||isDeletedId(p.id))return;
          if(typeof isWallCatalogVideoPost==='function' && isWallCatalogVideoPost(p)) return;
          // Timed/Extended exposures stay on Feed → EXTENDED; matchesWallFilter excludes them from All Posts.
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
        // Must match production columns. media_url / thumb_url / media_type /
        // comments_count are NOT on posts yet — selecting them returns HTTP 400.
        var WALL_SB_COLS='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
        function mapWallRows(rows){
          return wallFilterMapped((rows||[]).map(function(r){
            var mapped=null;
            try{mapped=cfRowToFeed(r)}catch(e){mapped=null}
            if(mapped) mapped.hotCount=postHotCount(mapped);
            return mapped;
          }).filter(Boolean));
        }
        function pushWallUnique(targetList, rows){
          (rows||[]).forEach(function(mapped){
            if(!mapped||isDeletedId(mapped.id))return;
            if(!targetList.some(function(p){return String(p.id)===String(mapped.id)})) targetList.push(mapped);
          });
          return targetList;
        }
        function fetchWallSbRecent(limit){
          // Prefer anon REST (same as Extend) so a poison user JWT cannot empty the Wall.
          return fetchWallSbPage(0, limit||40).then(function(pack){return (pack&&pack.mapped)||[]});
        }
        function fetchWallSbPage(offset, limit){
          // Progressive Wall discovery — CF /feed is usually empty, so SB offset
          // paging is required or older Wall / confession / game posts never arrive.
          // CRITICAL: page permanent Wall-tagged rows only. A global created_at page
          // is ~75% Extended/Stories/GoonTok → first paint often had ≤3 confessions
          // and looked "done" while most Wall content was still pages away.
          offset=Math.max(0, Number(offset)||0);
          limit=Math.max(12, Math.min(80, Number(limit)||40));
          var WALL_SB_FILTER='expires_at=is.null&or=(tags.cs.%7Bnormal_feed%7D,tags.cs.%7Bconfession%7D,tags.cs.%7Bconfessions%7D,tags.cs.%7Bwall_text%7D,tags.cs.%7Bconfession_post%7D,tags.cs.%7Bgenerated_id%7D,tags.cs.%7Bgenerated_pea%7D,tags.cs.%7Bidcard%7D,tags.cs.%7Bpea%7D,tags.cs.%7Broulette%7D,tags.cs.%7Bdice%7D,tags.cs.%7Btic_tac_toe%7D,tags.cs.%7Bpublic_task%7D,tags.cs.%7Bchallenge_proof%7D,tags.cs.%7Bprofile_gallery%7D)&order=created_at.desc&offset='+offset;
          function pack(rows, ok){
            rows=Array.isArray(rows)?rows:[];
            // ok:false means transport/timeout/error — must NOT flip __wallDone.
            return {rawCount:rows.length, mapped:mapWallRows(rows), ok:ok!==false};
          }
          if(typeof fetchPublicSbPosts==='function'){
            return Promise.resolve(fetchPublicSbPosts(WALL_SB_FILTER, limit))
              .then(function(rows){return pack(rows, true)})
              .catch(function(){return pack([], false)});
          }
          if(typeof sb==='undefined' || !sb) return Promise.resolve(pack([], false));
          return sbQueryTimeout(
            sb.from('posts').select(WALL_SB_COLS).is('expires_at', null).or('tags.cs.{normal_feed},tags.cs.{confession},tags.cs.{confessions},tags.cs.{wall_text},tags.cs.{confession_post},tags.cs.{generated_id},tags.cs.{generated_pea},tags.cs.{idcard},tags.cs.{pea},tags.cs.{roulette},tags.cs.{dice},tags.cs.{tic_tac_toe},tags.cs.{public_task},tags.cs.{challenge_proof},tags.cs.{profile_gallery}').order('created_at',{ascending:false}).range(offset, offset+limit-1).then(function(res){
              if(res&&res.error){ try{noteSupabaseOutage(res.error)}catch(e){} return pack([], false); }
              return pack((res&&res.data)||[], true);
            }),
            7000,
            pack([], false)
          ).catch(function(){return pack([], false)});
        }
        function mergeSbIdPeaInto(targetList){
          // Page through ALL ID/PEA tagged posts (was hard-capped per tag → incomplete archives).
          // Primary generated_* first; legacy idcard/id/pea still fetched in parallel.
          var tags=['generated_id','generated_pea','idcard','pea','id'];
          return sbQueryTimeout(
            Promise.resolve(fetchSbPostsByTagsPaged(tags,{cols:WALL_SB_COLS,pageSize:100,maxPages:30})).then(function(rows){
              pushWallUnique(targetList, mapWallRows(rows||[]));
              try{window.__idPeaCorpusAt=Date.now()}catch(eMark){}
              return targetList;
            }),
            45000,
            targetList
          ).catch(function(){return targetList});
        }
        // CRITICAL: CF /feed is often empty. Always page Supabase with offset so
        // infinite scroll keeps discovering Wall / confession / game / ID·PEA rows.
        // Never mark the wall "done" just because CF returned [].
        var sbOffset=0;
        if(more){
          sbOffset=Math.max(0, Number(window.__wallSbOffset)||0);
        }else if(!quiet){
          window.__wallSbOffset=0;
          sbOffset=0;
        }else{
          // Quiet refresh re-reads the newest page without rewinding the pager.
          sbOffset=0;
        }
        var cfP=Promise.resolve(fetchCfFeed(null, pageSize)).catch(function(){return[]});
        var sbPageP=fetchWallSbPage(sbOffset, 40);
        var firstParts=await Promise.all([cfP, sbPageP]);
        var sbPack=firstParts[1]||{rawCount:0,mapped:[]};
        var sbRawCount=Number(sbPack.rawCount)||0;
        var list=mapWallRows(firstParts[0]||[]);
        pushWallUnique(list, sbPack.mapped||[]);
        list=wallMergeLocalExtras(list).sort(function(a,b){return wallRankScore(b)-wallRankScore(a)});
        try{list=pinBrandNewFirst(list, BRAND_NEW_MS)}catch(e){}
        if(more){
          window.__wallSbOffset=sbOffset+sbRawCount;
        }else if(!quiet){
          window.__wallSbOffset=sbRawCount;
        }else{
          window.__wallSbOffset=Math.max(Number(window.__wallSbOffset)||0, sbRawCount);
        }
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
          // Preserve category corpora already merged while this recent-window fetch
          // was in flight — otherwise a late assign wipes ID/PEA / games / confessions.
          var prevCorpus=normalFeedPosts||[];
          normalFeedPosts=list;
          try{
            if(prevCorpus.length){
              pushWallUnique(normalFeedPosts, prevCorpus.filter(function(p){
                if(!p) return false;
                if(typeof isPeaOrIdPost==='function' && isPeaOrIdPost(p)) return true;
                if(typeof isGameTaskWallPost==='function' && isGameTaskWallPost(p)) return true;
                if(typeof isWallTextPost==='function' && isWallTextPost(p)) return true;
                if(typeof isWallNormalPost==='function' && isWallNormalPost(p)) return true;
                return false;
              }));
            }
          }catch(eKeepCorpus){}
        }
        window.__wallFetchedAt=Date.now();
        // Exhaustion is decided by a successful Supabase page length — not CF emptiness
        // and not a timed-out/failed empty pack (ok:false must keep paging available).
        if(more || !quiet){
          var sbOk=sbPack && sbPack.ok!==false;
          window.__wallDone=!!sbOk && sbRawCount<40;
        }
        if(more) window.__wallVisible=Math.min(normalFeedPosts.length, (window.__wallVisible||8)+8);
        else if(quiet) window.__wallVisible=Math.min(normalFeedPosts.length, Math.max(Number(window.__wallVisible)||8, 8));
        else window.__wallVisible=Math.min(12, normalFeedPosts.length);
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
          // Background enrich — run ID/PEA, GAMES, CONFESSIONS, POSTS corpora in
          // parallel so one category never blocks another. Each corpus re-renders
          // ALL (and its own chip) when rows arrive; never flash a thin first page
          // as the complete feed.
          var wallBeforeSb=(normalFeedPosts&&normalFeedPosts.length)||0;
          var hadCards=false;
          try{hadCards=!!document.querySelector('#explore-normal-posts article.normal-feed-post, #normal-feed-posts article.normal-feed-post')}catch(e){}
          function softWallRefreshFromCorpus(){
            try{
              normalFeedPosts=pinBrandNewFirst((normalFeedPosts||[]).sort(function(a,b){return wallRankScore(b)-wallRankScore(a)}), BRAND_NEW_MS);
              writePostCache('rs_wall_cache',normalFeedPosts);
            }catch(e){}
            try{renderNormalFeed({force:!hadCards && !(normalFeedPosts&&normalFeedPosts.length), keepVisible:true})}catch(eRen){}
          }
          // Wider permanent Wall page (same filter as fetchWallSbPage) — advance
          // offset only by what this enrich actually covers from 0, never jump past
          // an unfetched gap if the first page was smaller.
          Promise.resolve(fetchWallSbRecent(80)).then(function(moreRecent){
            var before=(normalFeedPosts&&normalFeedPosts.length)||0;
            pushWallUnique(normalFeedPosts||[], moreRecent||[]);
            var got=Array.isArray(moreRecent)?moreRecent.length:0;
            if(got>0){
              try{window.__wallSbOffset=Math.max(Number(window.__wallSbOffset)||0, got)}catch(eOff){}
            }
            if(((normalFeedPosts&&normalFeedPosts.length)||0)>before || (before===0 && wallBeforeSb===0)){
              softWallRefreshFromCorpus();
            }
          }).catch(function(){});
          // ID/PEA — independent of confession/games/posts corpora.
          Promise.resolve(mergeSbIdPeaInto(normalFeedPosts||[])).then(function(merged){
            if(merged && merged.length>wallBeforeSb){
              normalFeedPosts=merged;
              softWallRefreshFromCorpus();
            }
          }).catch(function(){});
          try{
            if(typeof ensureWallCategoryCorpus==='function'){
              ensureWallCategoryCorpus('tasks',{force:false,keepVisible:true});
              ensureWallCategoryCorpus('text',{force:false,keepVisible:true});
              ensureWallCategoryCorpus('normal',{force:false,keepVisible:true});
            }
          }catch(eCatPrefetch){}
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
        var src=list||[];
        // Wall cache: keep a diverse sample so cold paint of ID/PEA / GAMES /
        // CONFESSIONS is not emptied by taking only the newest 120 mixed rows.
        if(key==='rs_wall_cache' && src.length>120){
          var picked=[], seenPick={};
          function take(pred, budget){
            for(var i=0;i<src.length && budget>0;i++){
              var p=src[i];
              if(!p||p.id==null)continue;
              var k=String(p.id);
              if(seenPick[k])continue;
              if(pred && !pred(p))continue;
              seenPick[k]=1;picked.push(p);budget--;
            }
          }
          take(function(p){return typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)}, 40);
          take(function(p){return typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}, 30);
          take(function(p){return typeof isWallTextPost==='function'&&isWallTextPost(p)}, 30);
          take(null, 120-picked.length);
          src=picked;
        }else{
          src=src.slice(0,120);
        }
        var slim=src.map(function(p){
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
        // Live Extend feed columns live in SB_FEED_COLS (shared). Do NOT request
        // deletion_tier / free_deletion_enabled / owner_token_hash — missing columns
        // return HTTP 400 and empty the whole Live Feed.
        // CRITICAL (normal vs Incognito): CF /feed often returns []. Public feed reads
        // MUST use anon-key fetchPublicSbPosts — never the user session JWT.
        // First paint uses small pages; background enrich widens the window.
        window.__feedNetDone=false;
        // First paint: small pages. CF /feed is often empty — SB is the real source.
        // Do not wait on a 160-row payload before the first visible posts.
        var FIRST_CF=48, FIRST_FEAT=12, FIRST_TIMED=40, FIRST_RECENT=36;
        var cfP=sbQueryTimeout(Promise.resolve(fetchCfFeed('', FIRST_CF)).catch(function(){return[]}),4500,[]);
        var featP=sbQueryTimeout(Promise.resolve(fetchCfFeed('featured', FIRST_FEAT)).catch(function(){return[]}),4500,[]);
        // Anon REST — immune to poison user JWT / auth-lock refresh hangs.
        var timedP=fetchPublicSbPosts(
          'expires_at=gt.'+encodeURIComponent(nowIso)+'&order=expires_at.desc',
          FIRST_TIMED
        );
        var recentP=fetchPublicSbPosts('order=created_at.desc', FIRST_RECENT);
        function paintIncoming(rows){
          try{
            if(!(rows&&rows.length)) return;
            mergeFeedRows(rows);
            try{writePostCache('rs_home_cache', posts)}catch(eC){}
            paintFeedSafe();
          }catch(e){}
        }
        // Progressive paint — first non-empty source wins the race to the screen.
        cfP.then(paintIncoming);
        featP.then(paintIncoming);
        timedP.then(paintIncoming);
        recentP.then(paintIncoming);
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
        try{
          var got=Math.max((parts[0]||[]).length,(parts[2]||[]).length,(cfRows||[]).length);
          if(got>0 && got<FIRST_TIMED) window.__feedNetDone=true;
        }catch(e){}
        // Background enrich — wider pages after first visible posts are on screen.
        if(!window.__feedEnriching){
          window.__feedEnriching=true;
          setTimeout(function(){
            Promise.all([
              sbQueryTimeout(Promise.resolve(fetchCfFeed('', 120)).catch(function(){return[]}),8000,[]),
              fetchPublicSbPosts('expires_at=gt.'+encodeURIComponent(new Date().toISOString())+'&order=expires_at.desc', 120),
              fetchPublicSbPosts('order=created_at.desc', 80)
            ]).then(function(wide){
              var before=(posts&&posts.length)||0;
              (wide||[]).forEach(function(rows){ try{mergeFeedRows(rows||[])}catch(e){} });
              if(((posts&&posts.length)||0)>before){
                try{writePostCache('rs_home_cache', posts)}catch(e){}
                paintFeedSafe();
              }
            }).catch(function(){}).finally(function(){window.__feedEnriching=false});
          }, 700);
        }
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
