/* Ruinexpose app chunk 8/10 build 202612260630 */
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
      detailTitle=typeof christmasSpotlightTitle==='function'?christmasSpotlightTitle(post.id, detailTitle):detailTitle;
      var detailDesc=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(post.desc||''):(post.desc||'');
      var detailXmas=typeof isChristmasSpotlightPost==='function'&&isChristmasSpotlightPost(post.id);
      if(detailXmas) detailTitle=CHRISTMAS_SPOTLIGHT_TITLE;
      // Same Wall/Feed identity badge — Public IA / game route navigation.
      var detailGameBadge='';
      try{
        if(typeof publicIaBadgeHtml==='function') detailGameBadge=publicIaBadgeHtml(post)||'';
        if(!detailGameBadge && typeof gameOriginBadgeHtml==='function') detailGameBadge=gameOriginBadgeHtml(post)||'';
      }catch(eBadge){detailGameBadge=''}
      var detailDisplayName=isVerifiedUser(post.user)?nameWithVerified(post.user):('@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(post.user):post.user));
      var detailTimerHtml=permanent?'':hourTimerHtml(post.expires,rem);
      var detailHeadEnd=(detailGameBadge||detailTimerHtml)
        ? ('<div class="post-h-end">'+(detailGameBadge||'')+(detailTimerHtml||'')+'</div>')
        : '';
      var showTechId=false;
      try{showTechId=typeof isAdmin==='function'&&isAdmin()}catch(eAdm){showTechId=false}
      var techIdHtml=showTechId?('<p style="font-size:11px;color:var(--muted);text-align:center;margin-top:10px">Post ID: '+esc(String(post.id))+'</p>'):'';
      document.getElementById('detail-content').innerHTML='<div class="post'+(detailXmas?' christmas-spotlight':'')+'"><div class="post-h"><div class="av">'+avatarHtml(post.user)+'</div><div class="post-meta"><div class="'+uCls+'" '+uClick+'>'+detailDisplayName+'</div><div class="post-time">'+ago(post.created)+'</div></div>'+detailHeadEnd+'</div><div class="post-b"><div class="dx-title">'+esc(detailTitle)+(tierBadgeDetail?' '+tierBadgeDetail:'')+'</div>'+(detailDesc?'<div class="dx-desc">'+esc(detailDesc)+'</div>':'')+'<div class="tags">'+publicTags(post.tags||[]).map(function(t){return '<span class="tag">#'+esc(t)+'</span>'}).join('')+'</div></div>'+media+((!permanent && rem>0 && rem<4*3600000)?'<div style="margin:8px 14px;background:rgba(255,59,48,.14);border:1px solid rgba(255,59,48,.4);color:#ff8a8a;border-radius:12px;padding:10px 12px;font-size:13px;font-weight:800;text-align:center;display:flex;align-items:center;justify-content:center;gap:6px"><i class="neon-ico ico-hourglass st-ico"></i> '+fmt(rem)+' left · extend or he’s gone</div>':'')+dxStats+reactBarHtml(post)+'<div style="padding:12px 14px">'+acts+contactNotice+'</div>'+extHtml+'<div class="cmt-box" style="padding:0 14px 14px"><div class="cmt-in"><input type="text" id="cmt-in" autocomplete="off" enterkeyhint="send" placeholder="Say it to '+esc(who)+'…"/><button class="btn btn-primary btn-sm" type="button" id="cmt-send" data-post-id="'+esc(String(post.id))+'" onclick="try{addComment('+jsId(post.id)+')}catch(e){console.error(e)}">Send</button></div><div class="cmt-list">'+(comments.map(function(c,ci){return commentCardHtml(post,c,ci)}).join('')||'<div class="cmt">Nobody has spoken to him yet.</div>')+'</div>'+techIdHtml+'</div></div>';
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
          // Confessions must use the full-width text card here too, or the square
          // "Photo unavailable" tile stays on screen if the gallery refresh is slow.
          upBox.innerHTML=typeof profilePublicationsHtml==='function'
            ? profilePublicationsHtml(ups,{mine:false,empty:'No publications yet'})
            : '<div class="user-posts-grid">'+ups.slice(0,24).map(function(p){return postCardHtml(p,true)}).join('')+'</div>';
        }else{
          upBox.innerHTML='<div class="gallery-empty">Loading gallery…</div>';
        }
      }
      if(gCount) gCount.textContent=ups.length?(ups.length+' posts'):'';
      var fb=document.getElementById('btn-follow');
      var mb=document.getElementById('btn-msg-user');
      var can=isRegistered()&&currentUser&&currentUser.name&&!accountNamesMatch(username, currentUser.name);
      if(fb){fb.style.display=can?'inline-flex':'none';setFollowButtonLabel('Follow')}
      if(mb) mb.style.display=can?'inline-flex':'none';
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
          fb.style.display=can?'inline-flex':'none';setFollowButtonLabel('Follow');
          if(can&&sb){
            sbQueryTimeout(sb.from('follows').select('*').eq('follower',currentUser.name).eq('following',username).maybeSingle(),5000,{data:null})
              .then(function(r){if(stillHere()&&r&&r.data)setFollowButtonLabel('Following')});
          }
        }
        if(mb) mb.style.display=can?'inline-flex':'none';
        ups=posts.filter(function(x){return sameAccountPost(x, username)});
        try{paintJoinedDate('user-joined', p, ups)}catch(eJ){}
        if(statsEl){
          statsEl.innerHTML=profileStatsHtml(ups,{comments:0,saves:sumSavesOnPosts(ups),username:username,xp:otherXp});
        }

        var gallery=[];
        var uname=normUserKey(username);
        var galleryTimedOut=false;
        try{
          var sbRows=await sbQueryTimeout(Promise.resolve(fetchSbPostsForAccount(username,{limit:120})).catch(function(){return[]}),28000,null);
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
        try{
          (normalFeedPosts||[]).forEach(function(item){
            if(!item||item.id==null)return;
            var who=String(item.user||item.username||'');
            if(!accountNamesMatch(who, username) && normUserKey(who)!==uname) return;
            if(!gallery.some(function(g){return String(g.id)===String(item.id)})) gallery.push(item);
          });
        }catch(eMemGal){}
        if(gallery.length) galleryTimedOut=false;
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
    
    var idFaceImg=null,idBodyImg=null,idExtraImgs=[],idCardDataUrl='',idShareBusy=false;
    var idBrandMark=null,idBrandMarkLoading=false;
    var ID_ORANGE='#ff6a00',ID_YELLOW='#ffd400',ID_HEAD='Oswald, Impact, Arial Narrow, sans-serif',ID_BODY='Inter, system-ui, -apple-system, Arial, sans-serif';
    function loadIdBrandMark(){
      if(idBrandMark||idBrandMarkLoading)return;
      idBrandMarkLoading=true;
      var img=new Image();
      img.onload=function(){idBrandMark=img;idBrandMarkLoading=false};
      img.onerror=function(){idBrandMarkLoading=false};
      img.src='/logo-mark.png';
    }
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
      drawCoverPhoto(ctx,img,x,y,w,h,12,'PHOTO');
    }
    function drawCoverPhoto(ctx,img,x,y,w,h,r,tag){
      ctx.save();
      idRoundRect(ctx,x,y,w,h,r||12);ctx.clip();
      ctx.fillStyle='#111';ctx.fillRect(x,y,w,h);
      if(img){
        try{
          var iw=img.width||1,ih=img.height||1,scale=Math.max(w/iw,h/ih);
          ctx.drawImage(img,x+(w-iw*scale)/2,y+(h-ih*scale)/2,iw*scale,ih*scale);
        }catch(e){}
      }else{
        ctx.fillStyle='#8a8a8a';ctx.font='800 14px '+ID_BODY;ctx.textAlign='center';
        ctx.fillText(tag||'PHOTO',x+w/2,y+h/2+5);
      }
      ctx.restore();
      ctx.strokeStyle=ID_ORANGE;ctx.lineWidth=3;
      idRoundRect(ctx,x,y,w,h,r||12);ctx.stroke();
      if(tag){
        ctx.fillStyle='rgba(0,0,0,0.72)';
        idRoundRect(ctx,x+8,y+h-30,Math.min(w-16,78),22,7);ctx.fill();
        ctx.fillStyle=ID_YELLOW;ctx.font='800 11px '+ID_BODY;ctx.textAlign='left';
        ctx.fillText(tag,x+16,y+h-14);
      }
    }
    function idPublicHandle(social){
      var h=String(social||'').replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig,'').replace(/\d{6,}/g,'').trim();
      if(!h) return 'Anonymous';
      h=h.replace(/^@+/,'');
      return ('@'+h).slice(0, 24);
    }
    function idPublicCity(raw){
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
    function idCardPhotoList(){
      var list=[];
      if(idFaceImg) list.push({img:idFaceImg,tag:'FACE'});
      if(idBodyImg) list.push({img:idBodyImg,tag:'BODY'});
      (idExtraImgs||[]).forEach(function(img,i){
        if(img) list.push({img:img,tag:'SHOT '+(i+1)});
      });
      return list;
    }
    function drawCardWatermark(ctx,W,H){
      ctx.save();
      ctx.globalAlpha=0.11;
      ctx.fillStyle=ID_ORANGE;
      ctx.font='800 42px '+ID_HEAD;
      ctx.textAlign='center';
      ctx.translate(W/2,H/2);
      ctx.rotate(-Math.PI/7);
      for(var row=-3;row<=3;row++){
        for(var col=-2;col<=2;col++){
          ctx.fillText('ruinexpose.com',col*280,row*150);
        }
      }
      ctx.restore();
    }
    function drawThickOrangeFrame(ctx,W,H){
      ctx.strokeStyle=ID_ORANGE;ctx.lineWidth=14;
      idRoundRect(ctx,16,16,W-32,H-32,28);ctx.stroke();
      ctx.strokeStyle='#1a1a1a';ctx.lineWidth=2;
      idRoundRect(ctx,28,28,W-56,H-56,22);ctx.stroke();
    }
    function drawRuiningSubsLogo(ctx,cx,y,size){
      var mark=idBrandMark;
      ctx.font='800 '+size+'px '+ID_HEAD;
      var s1='Ruining',s2='Subs';
      var w1=ctx.measureText(s1).width,w2=ctx.measureText(s2).width;
      var markS=mark?Math.round(size*1.05):0;
      var chipPad=Math.max(8,Math.round(size*0.16));
      var total=markS+(markS?12:0)+w1+10+w2+chipPad*2;
      var x=cx-total/2;
      if(mark){
        try{
          ctx.save();
          ctx.beginPath();
          ctx.arc(x+markS/2,y-size*0.38,markS/2,0,Math.PI*2);
          ctx.clip();
          ctx.drawImage(mark,x,y-size*0.38-markS/2,markS,markS);
          ctx.restore();
        }catch(e){}
        x+=markS+12;
      }
      ctx.textAlign='left';
      ctx.fillStyle='#fff';ctx.fillText(s1,x,y);
      var chipX=x+w1+10,chipH=Math.round(size*0.82),chipY=y-size*0.74;
      ctx.fillStyle=ID_ORANGE;
      idRoundRect(ctx,chipX,chipY,w2+chipPad*2,chipH,7);ctx.fill();
      ctx.fillStyle='#111';ctx.fillText(s2,chipX+chipPad,y-1);
      return total;
    }
    function drawFitText(ctx,text,x,y,maxW,weight,size,minSize){
      var fs=size;
      ctx.font=weight+' '+fs+'px '+ID_BODY;
      while(fs>minSize && ctx.measureText(text).width>maxW){
        fs-=1;
        ctx.font=weight+' '+fs+'px '+ID_BODY;
      }
      ctx.fillText(text,x,y);
    }
    var idRenderMode = 'id';

    function renderIdCard(){
      if(idRenderMode === 'pea'){ renderPeaCard(); return; }
      renderIdCardLayout();
    }

    function renderIdCardLayout(){
      var c=document.getElementById('id-canvas');
      if(!c)return;
      loadIdBrandMark();
      // Landscape identification-card size (ID-1), not 3:4.
      c.width=1200;c.height=756;
      var ctx=c.getContext('2d');
      var W=c.width,H=c.height;
      var loc=(document.getElementById('id-loc')||{}).value||'';
      var social=(document.getElementById('id-social')||{}).value||'';
      var fileNo='RS-'+String(Date.now()).slice(-6);
      var photos=idCardPhotoList();
      var main=photos[0]||null;
      var bodyShot=idBodyImg?{img:idBodyImg,tag:'BODY'}:(photos[1]||null);

      ctx.fillStyle='#050505';ctx.fillRect(0,0,W,H);
      var bg=ctx.createLinearGradient(0,0,W,H);
      bg.addColorStop(0,'#141414');bg.addColorStop(0.5,'#0a0a0a');bg.addColorStop(1,'#050505');
      ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
      var glow=ctx.createRadialGradient(W*0.5,40,10,W*0.5,60,360);
      glow.addColorStop(0,'rgba(255,106,0,0.28)');glow.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
      drawCardWatermark(ctx,W,H);
      drawThickOrangeFrame(ctx,W,H);

      ctx.fillStyle='#000';
      ctx.fillRect(28,26,W-56,78);
      ctx.fillStyle=ID_ORANGE;ctx.fillRect(28,100,W-56,6);
      ctx.textAlign='center';
      ctx.fillStyle=ID_YELLOW;
      ctx.font='800 36px '+ID_HEAD;
      ctx.fillText('IDENTIFICATION CARD',W/2,64);
      ctx.fillStyle=ID_ORANGE;
      ctx.font='800 13px '+ID_BODY;
      ctx.fillText('PUBLIC FILE  ·  '+fileNo+'  ·  RUINEXPOSE',W/2,88);

      drawRuiningSubsLogo(ctx,W/2,136,32);
      ctx.textAlign='center';
      ctx.fillStyle='#d8d8d8';ctx.font='800 11px '+ID_BODY;
      ctx.fillText('E X P O S U R E   H A R D',W/2,154);

      ctx.fillStyle=ID_ORANGE;
      idRoundRect(ctx,36,164,W-72,34,8);ctx.fill();
      ctx.fillStyle='#111';ctx.font='800 16px '+ID_BODY;ctx.textAlign='center';
      ctx.fillText('FILED PUBLIC  ·  CANNOT BE ERASED FOR FREE',W/2,187);

      drawCoverPhoto(ctx,main&&main.img,36,210,368,392,14,'FACE');
      drawCoverPhoto(ctx,bodyShot&&bodyShot.img,416,210,300,188,12,'BODY');

      var thumbs=photos.slice(0,6);
      while(thumbs.length<4) thumbs.push({img:null,tag:'SHOT'});
      var cols=thumbs.length>4?3:2;
      var rows=Math.ceil(thumbs.length/cols);
      var gridX=416,gridY=408,gridW=300,gridH=194,gap=8;
      var tw=(gridW-gap*(cols-1))/cols,th=(gridH-gap*(rows-1))/rows;
      thumbs.forEach(function(item,i){
        var col=i%cols,row=Math.floor(i/cols);
        drawCoverPhoto(ctx,item.img,gridX+col*(tw+gap),gridY+row*(th+gap),tw,th,8,item.img?item.tag:'');
      });

      function chip(x,y,w,h,label,val){
        ctx.fillStyle='#101010';
        idRoundRect(ctx,x,y,w,h,12);ctx.fill();
        ctx.strokeStyle='rgba(255,106,0,0.85)';ctx.lineWidth=2;
        idRoundRect(ctx,x,y,w,h,12);ctx.stroke();
        ctx.textAlign='left';
        ctx.fillStyle=ID_ORANGE;ctx.font='800 11px '+ID_BODY;
        ctx.fillText(label,x+14,y+22);
        ctx.fillStyle='#fff';
        drawFitText(ctx,String(val||'—'),x+14,y+50,w-28,'800',22,13);
      }
      chip(728,210,436,78,'PUBLIC HANDLE',idPublicHandle(social));
      chip(728,298,436,78,'CITY',idPublicCity(loc));
      chip(728,386,436,78,'CONSENT','Shared by choice');

      ctx.fillStyle='#101010';
      idRoundRect(ctx,728,474,436,128,12);ctx.fill();
      ctx.strokeStyle='rgba(255,106,0,0.7)';ctx.lineWidth=2;
      idRoundRect(ctx,728,474,436,128,12);ctx.stroke();
      ctx.textAlign='center';
      ctx.fillStyle='#fff';ctx.font='800 13px '+ID_BODY;
      ctx.fillText('EXPOSED ON',946,500);
      ctx.font='800 28px '+ID_HEAD;
      var r1='Ruin',r2='Expose';
      var rw1=ctx.measureText(r1).width,rw2=ctx.measureText(r2).width;
      var rx=946-(rw1+rw2+12)/2;
      ctx.textAlign='left';
      ctx.fillStyle='#fff';ctx.fillText(r1,rx,534);
      idRoundRect(ctx,rx+rw1+6,512,rw2+14,28,6);ctx.fillStyle=ID_ORANGE;ctx.fill();
      ctx.fillStyle='#111';ctx.fillText(r2,rx+rw1+13,534);
      ctx.textAlign='center';
      ctx.fillStyle=ID_YELLOW;ctx.font='800 22px '+ID_HEAD;
      ctx.fillText('ruinexpose.com',946,572);
      ctx.fillStyle='#cfcfcf';ctx.font='700 11px '+ID_BODY;
      ctx.fillText('Screenshot  ·  Share',946,592);

      ctx.fillStyle='#000';
      ctx.fillRect(28,618,W-56,110);
      ctx.fillStyle=ID_ORANGE;ctx.fillRect(28,618,W-56,5);
      drawRuiningSubsLogo(ctx,W/2,668,34);
      ctx.textAlign='center';
      ctx.fillStyle=ID_YELLOW;ctx.font='800 26px '+ID_HEAD;
      ctx.fillText('ruinexpose.com',W/2,704);
      ctx.fillStyle='#cfcfcf';ctx.font='700 12px '+ID_BODY;
      ctx.fillText('EXPOSED ON RuinExpose  ·  ruinexpose.com',W/2,722);

      try{idCardDataUrl=c.toDataURL('image/jpeg',0.93);}catch(e){idCardDataUrl=null;}
      var act=document.getElementById('id-actions');if(act)act.style.display='block';
      try{var b=document.getElementById('btn-id-share-here');if(b)b.onclick=idCardShareHere;}catch(e){}
    }

    function renderPeaCard(){
      var c=document.getElementById('id-canvas');
      if(!c)return;
      loadIdBrandMark();
      // Vertical 3:4 PEA — photos dominate, consent stays secondary
      c.width=1080;c.height=1440;
      var ctx=c.getContext('2d');
      var W=c.width,H=c.height;
      var loc=(document.getElementById('id-loc')||{}).value||'';
      var social=(document.getElementById('id-social')||{}).value||'';

      ctx.fillStyle='#050505';ctx.fillRect(0,0,W,H);
      var g1=ctx.createLinearGradient(0,0,0,H);
      g1.addColorStop(0,'#16110a');g1.addColorStop(0.35,'#0b0b0b');g1.addColorStop(1,'#050505');
      ctx.fillStyle=g1;ctx.fillRect(0,0,W,H);
      var glow=ctx.createRadialGradient(W*0.5,40,20,W*0.5,80,520);
      glow.addColorStop(0,'rgba(255,106,0,0.3)');glow.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=glow;ctx.fillRect(0,0,W,H);
      drawCardWatermark(ctx,W,H);
      drawThickOrangeFrame(ctx,W,H);

      ctx.fillStyle='#000';
      ctx.fillRect(36,36,W-72,132);
      ctx.fillStyle=ID_ORANGE;ctx.fillRect(36,162,W-72,8);
      ctx.textAlign='center';
      ctx.fillStyle=ID_YELLOW;ctx.font='800 42px '+ID_HEAD;
      ctx.fillText('PUBLIC EXPOSURE AGREEMENT',W/2,98);
      ctx.fillStyle=ID_ORANGE;ctx.font='800 15px '+ID_BODY;
      ctx.fillText('SIGNED IN PUBLIC  ·  RUINEXPOSE',W/2,136);

      function peaChip(x,y,w,h,label,val){
        ctx.fillStyle='#101010';
        idRoundRect(ctx,x,y,w,h,12);ctx.fill();
        ctx.strokeStyle='rgba(255,106,0,0.55)';ctx.lineWidth=1.5;
        idRoundRect(ctx,x,y,w,h,12);ctx.stroke();
        ctx.textAlign='left';
        ctx.fillStyle=ID_ORANGE;ctx.font='800 11px '+ID_BODY;
        ctx.fillText(label,x+12,y+18);
        ctx.fillStyle='#fff';
        drawFitText(ctx,String(val||'—'),x+12,y+42,w-24,'800',18,12);
      }
      peaChip(48,186,312,58,'HANDLE',idPublicHandle(social));
      peaChip(376,186,312,58,'CITY',idPublicCity(loc));
      peaChip(704,186,328,58,'CONSENT','Shared by choice');

      ctx.textAlign='center';
      ctx.fillStyle='#8d8d8d';ctx.font='600 12px '+ID_BODY;
      ctx.fillText('Adult · self-published · handle and city only · no street address, phone, birth date, or ID documents',W/2,264);

      var gap=14,phW=(W-96-gap)/2,phH=880,phY=278;
      drawCoverPhoto(ctx,idFaceImg,48,phY,phW,phH,16,'FACE');
      drawCoverPhoto(ctx,idBodyImg,48+phW+gap,phY,phW,phH,16,'BODY');

      ctx.fillStyle='#000';
      ctx.fillRect(36,1174,W-72,230);
      ctx.fillStyle=ID_ORANGE;ctx.fillRect(36,1174,W-72,8);
      drawRuiningSubsLogo(ctx,W/2,1260,60);
      ctx.textAlign='center';
      ctx.fillStyle=ID_YELLOW;ctx.font='800 48px '+ID_HEAD;
      ctx.fillText('ruinexpose.com',W/2,1326);
      ctx.fillStyle='#fff';ctx.font='800 18px '+ID_BODY;
      ctx.fillText('EXPOSED ON RuinExpose',W/2,1360);
      ctx.fillStyle='#9a9a9a';ctx.font='600 12px '+ID_BODY;
      ctx.fillText('Signed voluntarily  ·  public  ·  no reversal',W/2,1388);

      try{idCardDataUrl=c.toDataURL('image/jpeg',0.92);}catch(e){idCardDataUrl=null;}
      var act=document.getElementById('id-actions');if(act)act.style.display='block';
      try{var b=document.getElementById('btn-id-share-here');if(b)b.onclick=idCardShareHere;}catch(e){}
    }

async function onIdFace(e){
      idFaceImg=await loadIdImage(e.target.files&&e.target.files[0]);
      toast(idFaceImg?'Face loaded':'Face failed');
      try{if(idFaceImg)renderIdCard()}catch(err){}
    }
    async function onIdBody(e){
      idBodyImg=await loadIdImage(e.target.files&&e.target.files[0]);
      toast(idBodyImg?'Body loaded':'Body failed');
      try{if(idBodyImg)renderIdCard()}catch(err){}
    }
    async function onIdExtra(e){
      var files=[].slice.call((e.target&&e.target.files)||[],0,4);
      idExtraImgs=[];
      for(var i=0;i<files.length;i++){
        var img=await loadIdImage(files[i]);
        if(img)idExtraImgs.push(img);
      }
      toast(idExtraImgs.length?(idExtraImgs.length+' collage photo'+(idExtraImgs.length===1?'':'s')+' loaded'):'Collage photos failed');
      try{if(idExtraImgs.length)renderIdCard()}catch(err){}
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
        sheet.innerHTML='<p style="color:#ff6a00;font-family:system-ui;font-weight:700;margin:0 0 10px;text-align:center">Hold the image → Save to Photos</p>'
          +'<img src="'+idCardDataUrl+'" alt="ID" style="max-width:100%;max-height:70vh;border-radius:12px;border:2px solid #ff6a00"/>'
          +'<button type="button" style="margin-top:14px;padding:12px 20px;border-radius:12px;border:0;background:#ff6a00;color:#000;font-weight:800;width:100%;max-width:320px">Close</button>';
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
      var panel=document.getElementById('panel-idcard');
      if(panel){
        if(idRenderMode==='pea') panel.classList.add('pea-mode');
        else panel.classList.remove('pea-mode');
      }
      try{loadIdBrandMark()}catch(e){}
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
      var bIdExtra=document.getElementById('id-extra');if(bIdExtra)bIdExtra.onchange=onIdExtra;
      try{loadIdBrandMark()}catch(e){}
      var bIdRen=document.getElementById('btn-id-render');if(bIdRen)bIdRen.onclick=renderIdCard;
      var bIdDl=document.getElementById('btn-id-download');if(bIdDl)bIdDl.onclick=downloadIdCard;
      var bIdShare=document.getElementById('btn-id-share-here');if(bIdShare)bIdShare.onclick=idCardShareHere;
      var bIdProf=document.getElementById('btn-id-profile');if(bIdProf)bIdProf.onclick=idCardToProfile;
      var bIdLink=document.getElementById('btn-id-share-link');if(bIdLink)bIdLink.onclick=copyIdPageLink;
    }

    /* ─── Public IA Generador ─────────────────────────────────────────────── */
    // Duration for timed feed posts (minutes). 0 = permanent Wall-style. Overridable via
    // Supabase app_feature_config.key='public_ia' after migration 20261214_public_ia_generador.sql.
    var PUBLIC_IA_DURATION_MIN=1440;
    var PUBLIC_IA_MAX_BYTES=12*1024*1024;
    var PUBLIC_IA_WATERMARK='www.ruinexpose.com';
    var PUBLIC_IA_WATERMARK_COLOR='#FF7A00';
    var PUBLIC_IA_ALLOWED=/^image\/(jpeg|jpg|png|webp)$/i;
    var piaState={
      templates:[],
      templateId:'',
      userImg:null,
      userObjectUrl:'',
      resultDataUrl:'',
      busy:false,
      step:'template'
    };
    var piaTemplatesLoaded=false;

    function piaRevokeUserUrl(){
      try{if(piaState.userObjectUrl) URL.revokeObjectURL(piaState.userObjectUrl)}catch(e){}
      piaState.userObjectUrl='';
    }

    function piaIsChromaGreen(r,g,b){
      return g>=140 && g>(r+40) && g>(b+40) && r<130 && b<130;
    }

    function piaLoadImage(src){
      return new Promise(function(resolve,reject){
        var img=new Image();
        try{img.crossOrigin='anonymous'}catch(e){}
        img.onload=function(){resolve(img)};
        img.onerror=function(){reject(new Error('Could not load image'))};
        img.src=src;
      });
    }

    function piaSyncDock(){
      var dock=document.getElementById('pia-dock');
      var dTpl=document.getElementById('pia-dock-template');
      var dUp=document.getElementById('pia-dock-upload');
      var step=piaState.step||'template';
      var show=step==='template'||step==='upload';
      if(dock){
        if(show)dock.classList.add('on');
        else dock.classList.remove('on');
      }
      if(dTpl)dTpl.style.display=step==='template'?'flex':'none';
      if(dUp)dUp.style.display=step==='upload'?'flex':'none';
      var cont=document.getElementById('btn-pia-to-upload');
      if(cont)cont.disabled=!piaState.templateId;
      var gen=document.getElementById('btn-pia-generate');
      if(gen&&!piaState.busy){
        gen.disabled=!piaState.userImg;
        if(!piaState.busy) gen.textContent='GENERATE IMAGE';
      }
    }

    function piaSetStep(step){
      piaState.step=step||'template';
      var s1=document.getElementById('pia-step-template');
      var s2=document.getElementById('pia-step-upload');
      var s3=document.getElementById('pia-step-result');
      if(s1)s1.style.display=piaState.step==='template'?'block':'none';
      if(s2)s2.style.display=piaState.step==='upload'?'block':'none';
      if(s3)s3.style.display=piaState.step==='result'?'block':'none';
      var p1=document.getElementById('pia-pill-1');
      var p2=document.getElementById('pia-pill-2');
      var p3=document.getElementById('pia-pill-3');
      function pill(el,mode){
        if(!el)return;
        el.classList.remove('on','done');
        if(mode)el.classList.add(mode);
      }
      pill(p1, piaState.step==='template'?'on':'done');
      pill(p2, piaState.step==='upload'?'on':(piaState.step==='result'?'done':''));
      pill(p3, piaState.step==='result'?'on':'');
      piaSyncDock();
      try{
        var panel=document.getElementById('panel-public-ia');
        if(panel&&typeof panel.scrollIntoView==='function'){
          panel.scrollIntoView({block:'start',behavior:'smooth'});
        }else{
          window.scrollTo(0, Math.max(0,(window.scrollY||0)-40));
        }
      }catch(eScroll){}
    }

    function piaSetProgress(on, msg){
      var el=document.getElementById('pia-progress');
      if(!el)return;
      if(on){el.classList.add('on');el.textContent=msg||'Generating…'}
      else el.classList.remove('on');
    }

    async function piaFetchTemplates(){
      var list=[];
      // Prefer live Supabase catalog when migration is applied; fall back to static JSON.
      try{
        if(typeof sb!=='undefined' && sb){
          var res=await sb.from('public_ia_templates').select('id,name,image_url,width,height,slot_x,slot_y,slot_w,slot_h,aspect,active,sort_order').eq('active',true).order('sort_order',{ascending:true});
          if(res&&!res.error&&Array.isArray(res.data)&&res.data.length){
            list=res.data.map(function(r){
              return {
                id:String(r.id),
                name:String(r.name||r.id),
                image:String(r.image_url||''),
                width:Number(r.width)||0,
                height:Number(r.height)||0,
                slot:{x:Number(r.slot_x)||0,y:Number(r.slot_y)||0,w:Number(r.slot_w)||0,h:Number(r.slot_h)||0},
                aspect:String(r.aspect||'3:4'),
                active:r.active!==false,
                sort:Number(r.sort_order)||0
              };
            });
          }
        }
      }catch(e){}
      if(!list.length){
        try{
          var r=await fetch('/assets/public-ia/templates.json',{cache:'no-store'});
          var j=await r.json();
          if(j&&Array.isArray(j.templates)){
            list=j.templates.filter(function(t){return t&&t.active!==false}).slice().sort(function(a,b){return (a.sort||0)-(b.sort||0)});
          }
          if(j&&j.defaults&&j.defaults.duration_min!=null){
            var d=Number(j.defaults.duration_min);
            if(isFinite(d)&&d>=0) PUBLIC_IA_DURATION_MIN=d;
          }
          if(j&&j.watermark&&j.watermark.text) PUBLIC_IA_WATERMARK=String(j.watermark.text);
          if(j&&j.watermark&&j.watermark.color) PUBLIC_IA_WATERMARK_COLOR=String(j.watermark.color);
        }catch(e2){}
      }
      try{
        if(typeof sb!=='undefined' && sb){
          var cfg=await sb.from('app_feature_config').select('value').eq('key','public_ia').maybeSingle();
          var v=cfg&&cfg.data&&cfg.data.value;
          if(v&&typeof v==='object'){
            if(v.duration_min!=null&&isFinite(Number(v.duration_min))) PUBLIC_IA_DURATION_MIN=Number(v.duration_min);
            if(v.watermark) PUBLIC_IA_WATERMARK=String(v.watermark);
            if(v.watermark_color) PUBLIC_IA_WATERMARK_COLOR=String(v.watermark_color);
            if(v.max_upload_bytes!=null&&isFinite(Number(v.max_upload_bytes))) PUBLIC_IA_MAX_BYTES=Number(v.max_upload_bytes);
          }
        }
      }catch(e3){}
      piaState.templates=list;
      piaTemplatesLoaded=true;
      return list;
    }

    function piaRenderGallery(){
      var box=document.getElementById('pia-gallery');
      if(!box)return;
      var list=piaState.templates||[];
      if(!list.length){
        box.innerHTML='<div style="color:var(--muted);font-size:13px;grid-column:1/-1">No templates available</div>';
        return;
      }
      box.innerHTML=list.map(function(t){
        var on=String(t.id)===String(piaState.templateId)?' on':'';
        return '<button type="button" class="pia-tpl'+on+'" data-pia-tpl="'+String(t.id).replace(/"/g,'&quot;')+'" aria-label="'+String(t.name||t.id).replace(/"/g,'&quot;')+'">'
          +'<img src="'+String(t.image||'').replace(/"/g,'&quot;')+'" alt="'+String(t.name||'').replace(/"/g,'&quot;')+'" loading="lazy"/>'
          +'<span class="pia-tpl-name">'+String(t.name||t.id).replace(/</g,'&lt;')+'</span>'
          +'</button>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-pia-tpl]'),function(btn){
        btn.onclick=function(){
          piaState.templateId=btn.getAttribute('data-pia-tpl')||'';
          piaRenderGallery();
          // Tap template → jump straight to upload; Generate stays pinned in the dock.
          piaSetStep('upload');
          if(piaState.userImg){
            toast('Template ready — tap Generate');
          }else{
            toast('Template selected — upload your photo');
          }
        };
      });
      piaSyncDock();
    }

    function piaSelectedTemplate(){
      var id=String(piaState.templateId||'');
      for(var i=0;i<(piaState.templates||[]).length;i++){
        if(String(piaState.templates[i].id)===id) return piaState.templates[i];
      }
      return null;
    }

    function piaApplyWatermark(ctx,w,h){
      var text=PUBLIC_IA_WATERMARK||'www.ruinexpose.com';
      var size=Math.max(16, Math.round(w/28));
      ctx.save();
      ctx.font='800 '+size+'px Barlow, Oswald, system-ui, sans-serif';
      ctx.textAlign='right';
      ctx.textBaseline='bottom';
      var margin=Math.max(12, Math.round(w/40));
      var x=w-margin;
      var y=h-margin;
      ctx.lineWidth=Math.max(2, Math.round(size/10));
      ctx.strokeStyle='rgba(0,0,0,.72)';
      ctx.fillStyle=PUBLIC_IA_WATERMARK_COLOR||'#FF7A00';
      ctx.shadowColor='rgba(0,0,0,.65)';
      ctx.shadowBlur=Math.max(2, Math.round(size/6));
      ctx.shadowOffsetX=1;
      ctx.shadowOffsetY=1;
      ctx.strokeText(text,x,y);
      ctx.fillText(text,x,y);
      ctx.restore();
    }

    function piaCompose(templateImg, userImg, slot){
      var tw=templateImg.naturalWidth||templateImg.width;
      var th=templateImg.naturalHeight||templateImg.height;
      var canvas=document.createElement('canvas');
      canvas.width=tw;
      canvas.height=th;
      var ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(templateImg,0,0,tw,th);

      var sx=Math.max(0, Math.min(tw-1, Math.round(Number(slot.x)||0)));
      var sy=Math.max(0, Math.min(th-1, Math.round(Number(slot.y)||0)));
      var sw=Math.max(1, Math.min(tw-sx, Math.round(Number(slot.w)||1)));
      var sh=Math.max(1, Math.min(th-sy, Math.round(Number(slot.h)||1)));

      // Prefer configured slot; if green density is weak, auto-detect bbox inside the template.
      try{
        var probe=ctx.getImageData(sx,sy,sw,sh);
        var greenN=0;
        for(var i=0;i<probe.data.length;i+=16){
          if(piaIsChromaGreen(probe.data[i],probe.data[i+1],probe.data[i+2])) greenN++;
        }
        if(greenN < (sw*sh)/40){
          var full=ctx.getImageData(0,0,tw,th);
          var minX=tw,minY=th,maxX=0,maxY=0,found=0;
          for(var y=0;y<th;y+=2){
            for(var x=0;x<tw;x+=2){
              var o=(y*tw+x)*4;
              if(piaIsChromaGreen(full.data[o],full.data[o+1],full.data[o+2])){
                found++;
                if(x<minX)minX=x; if(x>maxX)maxX=x;
                if(y<minY)minY=y; if(y>maxY)maxY=y;
              }
            }
          }
          if(found>80){
            sx=minX; sy=minY; sw=Math.max(1,maxX-minX+1); sh=Math.max(1,maxY-minY+1);
          }
        }
      }catch(eProbe){}

      // Cover-crop user photo into slot (no stretch). Prefer 3:4 content when slot is close.
      var uw=userImg.naturalWidth||userImg.width;
      var uh=userImg.naturalHeight||userImg.height;
      var targetAspect=sw/sh;
      var prefer34=3/4;
      var useAspect=(Math.abs(targetAspect-prefer34)/prefer34 < 0.18) ? prefer34 : targetAspect;
      var srcAspect=uw/uh;
      var cropW,cropH,cropX,cropY;
      if(srcAspect > useAspect){
        cropH=uh;
        cropW=uh*useAspect;
        cropX=(uw-cropW)/2;
        cropY=0;
      }else{
        cropW=uw;
        cropH=uw/useAspect;
        cropX=0;
        cropY=(uh-cropH)/2;
      }
      // Then cover the actual slot rect from that 3:4 (or slot) crop.
      var scale=Math.max(sw/cropW, sh/cropH);
      var drawW=cropW*scale;
      var drawH=cropH*scale;
      var offX=sx+(sw-drawW)/2;
      var offY=sy+(sh-drawH)/2;

      var layer=document.createElement('canvas');
      layer.width=sw;
      layer.height=sh;
      var lctx=layer.getContext('2d');
      lctx.drawImage(userImg, cropX, cropY, cropW, cropH, (sw-drawW)/2, (sh-drawH)/2, drawW, drawH);

      // Chroma-key paste: only replace green pixels so overlapping fingers stay intact.
      var base=ctx.getImageData(sx,sy,sw,sh);
      var over=lctx.getImageData(0,0,sw,sh);
      for(var p=0;p<base.data.length;p+=4){
        if(piaIsChromaGreen(base.data[p],base.data[p+1],base.data[p+2])){
          base.data[p]=over.data[p];
          base.data[p+1]=over.data[p+1];
          base.data[p+2]=over.data[p+2];
          base.data[p+3]=255;
        }
      }
      ctx.putImageData(base,sx,sy);
      piaApplyWatermark(ctx,tw,th);
      return canvas.toDataURL('image/jpeg',0.92);
    }

    async function piaGenerate(){
      if(piaState.busy){toast('Already generating…');return}
      var tpl=piaSelectedTemplate();
      if(!tpl){toast('Choose a template first');return}
      if(!piaState.userImg){toast('Upload a photo first');return}
      piaState.busy=true;
      piaSetProgress(true,'Composing image…');
      var btn=document.getElementById('btn-pia-generate');
      if(btn){btn.disabled=true;btn.textContent='Generating…'}
      try{
        piaSetProgress(true,'Loading template…');
        var templateImg=await piaLoadImage(tpl.image);
        piaSetProgress(true,'Inserting photo · watermark…');
        // Yield so the progress label paints on iPhone before heavy pixel work.
        await new Promise(function(r){setTimeout(r,30)});
        var dataUrl=piaCompose(templateImg, piaState.userImg, tpl.slot||{});
        piaState.resultDataUrl=dataUrl;
        var img=document.getElementById('pia-result-img');
        if(img)img.src=dataUrl;
        piaSetStep('result');
        toast('Image ready');
      }catch(e){
        console.warn('public ia generate',e);
        toast((e&&e.message)||'Could not generate image');
      }finally{
        piaState.busy=false;
        piaSetProgress(false);
        piaSyncDock();
      }
    }

    function piaDownload(){
      if(!piaState.resultDataUrl){toast('Generate an image first');return}
      try{
        var a=document.createElement('a');
        a.href=piaState.resultDataUrl;
        a.download='public-ia-'+String(piaState.templateId||'shot')+'-'+Date.now()+'.jpg';
        document.body.appendChild(a);
        a.click();
        setTimeout(function(){try{a.remove()}catch(e){}},200);
        toast('Download started');
      }catch(e){toast('Download failed')}
    }

    async function piaRecordGeneration(postId, imageUrl){
      try{
        if(typeof sb==='undefined'||!sb) return;
        var uid=null;
        try{uid=(typeof getPermanentAccountId==='function'?getPermanentAccountId():null)||null}catch(e){}
        await sb.from('public_ia_generations').insert({
          user_id:uid||null,
          username:(currentUser&&currentUser.name)||null,
          template_id:piaState.templateId||null,
          post_id:postId||null,
          image_url:imageUrl||null
        });
      }catch(e){}
    }

    function piaOpenPublishComposer(){
      if(!piaState.resultDataUrl){toast('Generate an image first');return}
      if(typeof requireConsent==='function' && !requireConsent('consent-public-ia')) return;
      // Same pattern as ID → New Exposure: open the real publish panel so the user
      // can edit title, initial duration, and extend amount before posting.
      var src=piaState.resultDataUrl;
      var tpl=piaSelectedTemplate();
      var defaultTitle='Public IA';
      var defaultDesc=(tpl&&tpl.name)?('Public IA · '+tpl.name):'Public IA composition';
      window.__pendingPublicIaPublish={
        templateId:piaState.templateId||null,
        at:Date.now()
      };
      window.__pendingComposerPrefill={
        title:defaultTitle,
        desc:defaultDesc,
        tags:'public_ia, generated_public_ia',
        note:'<b style="color:#ff7a00">PUBLIC IA</b> — Edit the title, choose how long it stays up and the extend amount, then Publish. Appears in <b>Feed → Extend</b> while the timer runs (not in Wall / All Posts, which are permanent).',
        btn:'Publish Public IA'
      };
      try{localStorage.setItem('rs_pending_composer_prefill', JSON.stringify(window.__pendingComposerPrefill))}catch(e){}
      photos=[src];
      try{renderPhotoPreviews()}catch(e){}
      try{setExposurePostMode()}catch(e){}
      // setExposurePostMode clears composerReturn unless a game is pending — re-apply after.
      try{
        window.__composerReturn='public-ia';
        localStorage.setItem('rs_composer_return','public-ia');
      }catch(e){}
      try{
        var titleEl=document.getElementById('new-title');
        if(titleEl) titleEl.value=defaultTitle;
        var descEl=document.getElementById('new-desc');
        if(descEl) descEl.value=defaultDesc;
        var tagsEl=document.getElementById('new-tags');
        if(tagsEl) tagsEl.value='public_ia, generated_public_ia';
        var note=document.getElementById('profile-post-note');
        if(note){
          note.style.display='block';
          note.innerHTML=window.__pendingComposerPrefill.note;
        }
        var btn=document.getElementById('btn-publish');
        if(btn) btn.textContent='Publish Public IA';
        var panelTitle=document.getElementById('post-panel-title');
        if(panelTitle) panelTitle.textContent='Publish Public IA';
      }catch(e){}
      try{applyPendingComposerPrefill()}catch(e){}
      showPanel('post');
      try{updatePostPanelBackBtn()}catch(e){}
      try{setPanelRoute('post',{path:'/new',replace:false})}catch(e){}
      toast('Choose title + duration, then Publish — appears in Feed → Extend');
      try{
        setTimeout(function(){
          var el=document.getElementById('new-title');
          if(el){el.focus();try{el.select()}catch(e2){}}
        },280);
      }catch(e){}
    }
    // Keep old name as alias so any leftover onclick/wiring still opens the composer.
    async function piaPublish(){
      piaOpenPublishComposer();
    }

    function piaOnFileChange(ev){
      var input=ev&&ev.target;
      var file=input&&input.files&&input.files[0];
      if(!file)return;
      var type=String(file.type||'').toLowerCase();
      var name=String(file.name||'').toLowerCase();
      var okType=PUBLIC_IA_ALLOWED.test(type) || /\.(jpe?g|png|webp)$/i.test(name);
      if(!okType){
        toast('Use JPG, JPEG, PNG or WEBP');
        try{input.value=''}catch(e){}
        return;
      }
      if(file.size>PUBLIC_IA_MAX_BYTES){
        toast('Photo too large (max 12 MB)');
        try{input.value=''}catch(e){}
        return;
      }
      piaRevokeUserUrl();
      var url=URL.createObjectURL(file);
      piaState.userObjectUrl=url;
      var img=new Image();
      img.onload=function(){
        piaState.userImg=img;
        var thumb=document.getElementById('pia-user-thumb');
        if(thumb)thumb.src=url;
        var wrap=document.getElementById('pia-upload-preview');
        if(wrap)wrap.style.display='flex';
        var meta=document.getElementById('pia-user-meta');
        if(meta)meta.textContent=(img.naturalWidth||img.width)+'×'+(img.naturalHeight||img.height)+' · ready';
        piaSyncDock();
        piaState.resultDataUrl='';
        toast('Photo ready — tap Generate below');
      };
      img.onerror=function(){
        toast('Could not read that photo');
        piaRevokeUserUrl();
        piaState.userImg=null;
        piaSyncDock();
      };
      img.src=url;
    }

    function openPublicIaGenerador(){
      showPanel('public-ia');
      try{
        setPanelRoute('public-ia',{path:'/public-ia',replace:true});
      }catch(e){}
      piaSetStep(piaState.resultDataUrl?'result':(piaState.userImg&&piaState.templateId?'upload':'template'));
      piaFetchTemplates().then(function(){
        piaRenderGallery();
      }).catch(function(){
        piaRenderGallery();
      });
    }
    window.openPublicIaGenerador=openPublicIaGenerador;

    function wirePublicIa(){
      var back=document.getElementById('btn-public-ia-back');
      if(back)back.onclick=function(){try{showPanel('explore')}catch(e){}};
      var link=document.getElementById('btn-public-ia-share-link');
      if(link)link.onclick=function(){
        var url=location.origin+'/public-ia';
        try{
          if(navigator.clipboard&&navigator.clipboard.writeText){
            navigator.clipboard.writeText(url).then(function(){toast('Link copied')}).catch(function(){toast(url)});
          }else toast(url);
        }catch(e){toast(url)}
      };
      var toUp=document.getElementById('btn-pia-to-upload');
      if(toUp)toUp.onclick=function(){
        if(!piaState.templateId){toast('Choose a template');return}
        piaSetStep('upload');
      };
      var backTpl=document.getElementById('btn-pia-back-tpl');
      if(backTpl)backTpl.onclick=function(){piaSetStep('template')};
      var file=document.getElementById('pia-file');
      if(file)file.onchange=piaOnFileChange;
      var change=document.getElementById('btn-pia-change-photo');
      if(change)change.onclick=function(){
        var f=document.getElementById('pia-file');
        if(f) f.click();
      };
      var gen=document.getElementById('btn-pia-generate');
      if(gen)gen.onclick=function(){piaGenerate()};
      var dl=document.getElementById('btn-pia-download');
      if(dl)dl.onclick=function(){piaDownload()};
      var pub=document.getElementById('btn-pia-publish');
      if(pub)pub.onclick=function(){piaOpenPublishComposer()};
      window.piaOpenPublishComposer=piaOpenPublishComposer;
      var re=document.getElementById('btn-pia-reedit');
      if(re)re.onclick=function(){
        piaState.resultDataUrl='';
        piaSetStep(piaState.userImg?'upload':'template');
      };
      var ex=document.getElementById('btn-explore-public-ia');
      if(ex&&!ex.__rsTapSafe)ex.onclick=function(){openPublicIaGenerador()};
    }
    window.wirePublicIa=wirePublicIa;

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
        try{fitPostTitleBox()}catch(eFitTitle){}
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
      // Leaving game-proof mode — hide game back arrow unless a pending game / Public IA publish remains.
      if(!(window.__pendingGamePublish||window.__activeGameTaskId||window.__gameTimedPublish||window.__pendingPublicIaPublish)){
        try{window.__composerReturn=null;localStorage.removeItem('rs_composer_return')}catch(e){}
        try{window.__gameTimedPublish=false}catch(e2){}
      }
      try{updatePostPanelBackBtn()}catch(e){}
      try{hideAllPostsGuestInvite()}catch(e){}
      try{closeAllPostsGuestModal()}catch(e){}
      var title=document.getElementById('post-panel-title'); if(title)title.textContent='New Exposure';
      var tg=document.getElementById('post-title-group'); if(tg)tg.style.display='block';
      try{bindPostTitleBox();fitPostTitleBox()}catch(eFitTitle3){}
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
    window.applyAllPostsPublicPhotoCopy=applyAllPostsPublicPhotoCopy;
    window.syncAllPostsGuestInvite=syncAllPostsGuestInvite;
    window.markGuestContinueAllPosts=markGuestContinueAllPosts;
    window.goRegisterFromAllPostsInvite=goRegisterFromAllPostsInvite;



    function requireConsent(id){
      var el=document.getElementById(id);
      if(!el || !el.checked){
        toast('Check the consent box first — you deserve it.');
        try{ if(el) el.closest('.consent-box').scrollIntoView({behavior:'smooth',block:'center'}); }catch(e){}
        return false;
      }
      return true;
    }

    function setPublishProgress(pct, label){
      var wrap=document.getElementById('publish-progress-wrap');
      var bar=document.getElementById('publish-progress-bar');
      var lab=document.getElementById('publish-progress-label');
      if(wrap)wrap.style.display='block';
      if(bar)bar.style.width=Math.max(0,Math.min(100,pct||0))+'%';
      if(lab)lab.textContent=label||'Publishing…';
    }
    function hidePublishProgress(){
      var wrap=document.getElementById('publish-progress-wrap');
      if(wrap)wrap.style.display='none';
      var bar=document.getElementById('publish-progress-bar');
      if(bar)bar.style.width='0%';
    }
    async function createPost(){
      if(!requireConsent('consent-publish')) return;
      try{
        var pubName=(currentUser&&currentUser.name)||'';
        var pubAuth='';
        try{pubAuth=String((currentUser&&currentUser.auth_user_id)||getAuthUserId()||'')}catch(eA){}
        if(isPermanentlyDeletedAccount(pubName, pubAuth) || isUserBanned(pubName)){
          toast('This account was permanently deleted and cannot publish');
          return;
        }
        if(typeof enforceCurrentAccount==='function' && (await enforceCurrentAccount())===false) return;
      }catch(e){}
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      // Server-side restricted-word gate (anonymous only) before any upload/save.
      try{
        var earlyTitle=(document.getElementById('new-title')&&document.getElementById('new-title').value||'').trim();
        var earlyDesc=(document.getElementById('new-desc')&&document.getElementById('new-desc').value||'').trim();
        var earlyTags=(document.getElementById('new-tags')&&document.getElementById('new-tags').value||'').split(',').map(function(t){return t.trim()}).filter(Boolean);
        await assertRestrictedWordsAllowed({title:earlyTitle,description:earlyDesc,tags:earlyTags,username:currentUser&&currentUser.name});
      }catch(eEarlyRw){
        toast((eEarlyRw&&(eEarlyRw.userMessage||eEarlyRw.message))||RESTRICTED_WORDS_USER_MESSAGE);
        return;
      }
      // Game proofs: validate challenge linkage before upload — never auto-publish from "Publicar prueba".
      try{
        if(window.__pendingGamePublish || window.__activeGameTaskId){
          if(typeof validateGameProofBeforePublish==='function' && !validateGameProofBeforePublish()) return;
        }
      }catch(e){}
      // Game/challenge media proofs are timed Feed posts (never permanent Wall profileMode).
      var isGameTimedPub=!!(window.__pendingGamePublish||window.__gameTimedPublish||window.__activeGameTaskId);
      if(isGameTimedPub){
        window.__profilePostMode=false;
        window.__wallComposer=false;
        window.__fromNormalFeed=false;
        window.__gameTimedPublish=true;
      }
      var profileMode=window.__profilePostMode===true && !isGameTimedPub;
      var rawDesc=(document.getElementById('new-desc')&&document.getElementById('new-desc').value||'').trim();
      var titleInput=(document.getElementById('new-title')&&document.getElementById('new-title').value||'').trim();
      var title;
      if(isGameTimedPub && titleInput){
        // Keep generated challenge title on timed game proofs.
        title=titleInput.slice(0,90);
      }else if(profileMode){
        // Plain Wall uses first line / Photo.
        if(rawDesc){
          title=rawDesc.split(/\n/)[0].trim().slice(0,60) || 'Status';
        } else {
          title='Photo';
        }
      } else {
        title=titleInput;
      }
      var desc=document.getElementById('new-desc').value.trim();
      var tags=document.getElementById('new-tags').value.split(',').map(function(t){return t.trim().replace(/^#/,'')}).filter(Boolean);
      if(!profileMode && (!title||title.length<3)){toast('Title min 3');return}
      // Timed game proofs may require media via validateGameProofBeforePublish; Feed exposures always need a photo.
      if(!profileMode && !isGameTimedPub && !photos.length){toast('Add at least 1 photo');return}
      // All Posts public photo posts require a photo; game proofs keep their own media rules.
      var isGameProofPub=!!(window.__pendingGamePublish||window.__activeGameTaskId||window.__gameTimedPublish||(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.requireMedia));
      if(profileMode && !isGameProofPub && !photos.length){toast('Add at least 1 photo for All Posts');return}
      if((profileMode||isGameTimedPub) && isGameProofPub && !photos.length && !desc){toast('Write a status or add at least 1 photo');return}
      if(!currentUser||!currentUser.name){toast('Wait — user not ready');return}
      if(window.__publishing){toast('Already publishing…');return}
      window.__publishing=true;
      var btn=document.getElementById('btn-publish');
      if(btn){if(!btn.getAttribute('data-label'))btn.setAttribute('data-label',btn.textContent||'Publish');btn.disabled=true;btn.textContent='Publishing…'}
      setPublishProgress(8, photos.length ? 'Uploading photos…' : 'Saving status…');
      toast(photos.length ? 'Publishing… step 1/3 photos' : 'Publishing status…');
      try{
        var uploaded=[];
        window.__lastUploadPosters={};
        if(photos.length){
          uploaded=await uploadPostPhotos(photos.slice(0,getPhotoMax()));
          if(!uploaded.length) throw new Error('Photo did not upload. Try a smaller photo.');
        }
        // Prefer a real image thumb for video Wall/roulette proofs (never pack MP4 as thumb_url).
        var uploadPoster='';
        try{
          var posterMap=window.__lastUploadPosters||{};
          Object.keys(posterMap).forEach(function(k){ if(!uploadPoster && posterMap[k]) uploadPoster=posterMap[k]; });
        }catch(e){}
        var imageField=uploaded.length ? (uploaded.length===1?uploaded[0]:JSON.stringify(uploaded)) : null;
        // hard size guard — huge base64 can make insert "succeed" nowhere
        var sizeApprox=String(imageField).length;
        if(sizeApprox>900000){
          toast('Photos still large — compressing more…');
          var smaller=[];
          for(var i=0;i<photos.length&&i<getPhotoMax();i++){
            try{
              if(typeof compressDataUrl==='function' && String(photos[i]).indexOf('data:')===0){
                smaller.push(await compressDataUrl(photos[i],720,120000,0.45));
              }else smaller.push(photos[i]);
            }catch(e){smaller.push(photos[i])}
          }
          try{uploaded=await uploadPostPhotos(smaller)}catch(e){uploaded=smaller}
          imageField=uploaded.length===1?uploaded[0]:JSON.stringify(uploaded);
        }
        setPublishProgress(55,'Saving post…');
        toast('Publishing… step 2/3 saving');
        var albumTag=packAlbumTag(uploaded);
        var delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable';
        // Game challenge outcomes override deletion policy (permanent vs free-delete never mix).
        try{
          var gp=window.__pendingGamePublish;
          if(gp&&gp.deletion_tier){
            if(gp.permanent||gp.deletion_tier==='permanent'){
              delTier='permanent';
            }else if(gp.free_delete||gp.deletion_tier==='deletable'){
              delTier='deletable';
            }else{
              delTier=normalizeDeletionTier(gp.deletion_tier)||delTier;
            }
          }
        }catch(e){}
        var hasUploadedVideo=uploaded.some(function(u){return /\.mp4|\.webm|\.mov|\.m4v/i.test(String(u||''))});
        // Timed game proofs always get Feed expiry (even with video). Permanent Wall/GoonTok videos stay null.
        var useTimedExpiry=!!isGameTimedPub || !(profileMode || hasUploadedVideo);
        var pubTags=(function(){var g=selectedGender||'man';var base=profileMode?(tags.concat(['profile_gallery','normal_feed'])):((tags.length?tags.slice():['exposed']));if(!profileMode){base=base.filter(function(x){return String(x).indexOf('gender_')!==0 && String(x).indexOf('ext_')!==0 && String(x).indexOf('album:')!==0 && String(x).indexOf('del:')!==0});base.push('gender_'+g);if(base.indexOf(g)<0)base.push(g);base.push('ext_'+(selectedExtendAmount||1440));if(isGameTimedPub&&base.indexOf('normal_feed')<0)base.push('normal_feed');if(isGameTimedPub&&typeof GAME_EXTEND_FEED_TAG==='string'&&GAME_EXTEND_FEED_TAG&&base.indexOf(GAME_EXTEND_FEED_TAG)<0)base.push(GAME_EXTEND_FEED_TAG);}if(albumTag)base.push(albumTag);base=withDeletionTierTag(base,delTier);try{var acct=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'account:anonymous':'account:registered';if(base.indexOf(acct)<0)base.push(acct);var aid='';try{aid=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'')}catch(eA){}if(aid&&base.indexOf('anon_id:'+aid.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40))<0)base.push('anon_id:'+aid.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40));try{var perm=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';if(perm&&base.indexOf('uid:'+perm)<0)base.push('uid:'+String(perm).slice(0,64));}catch(eUid){}}catch(eAc){}try{var gpub=window.__pendingGamePublish;if(gpub&&gpub.badge&&RS_GAME_BADGES[gpub.badge]){var bt=RS_GAME_BADGES[gpub.badge].tag;if(base.indexOf(bt)<0)base.push(bt);}if(gpub&&gpub.game==='roulette'&&base.indexOf('roulette_task')<0)base.push('roulette_task');if(gpub&&gpub.game==='dice'&&base.indexOf('exposure_dice')<0)base.push('exposure_dice');if(gpub&&gpub.game==='tic_tac_toe'&&base.indexOf('ttt_challenge')<0)base.push('ttt_challenge');if(gpub&&(gpub.game==='challenges'||gpub.badge==='challenges')&&base.indexOf('challenge_proof')<0)base.push('challenge_proof');if(gpub&&gpub.game_origin&&base.indexOf('game_origin:'+gpub.game_origin)<0)base.push('game_origin:'+gpub.game_origin);if(gpub&&gpub.taskId&&base.indexOf('game_task:'+String(gpub.taskId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,40))<0)base.push('game_task:'+String(gpub.taskId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,40));}catch(eG){}try{if(hasUploadedVideo){if(base.indexOf('video')<0)base.push('video');if(!isGameTimedPub&&base.indexOf('goontok')<0)base.push('goontok');if(uploadPoster&&typeof withVthumbTag==='function')base=withVthumbTag(base,uploadPoster);}}catch(eV){}return base.filter(function(x,i,a){return x&&a.indexOf(x)===i});})();
        // Stamp Public IA tags even if the user cleared the tags field in the composer.
        try{
          var piaPending=!!window.__pendingPublicIaPublish;
          var piaTagged=Array.isArray(pubTags)&&(pubTags.indexOf('public_ia')>=0||pubTags.indexOf('generated_public_ia')>=0);
          if(piaPending||piaTagged){
            if(pubTags.indexOf('public_ia')<0) pubTags.push('public_ia');
            if(pubTags.indexOf('generated_public_ia')<0) pubTags.push('generated_public_ia');
          }
        }catch(ePiaTags){}
        // Video Wall posts are permanent clips (same as GoonTok composer) — no Extend timer.
        // Timed game proofs keep the Feed timer even when media is video.
        if(hasUploadedVideo){
          try{imageField=uploaded.filter(function(u){return /\.mp4|\.webm|\.mov|\.m4v/i.test(String(u||''))})[0]||uploaded[0]||imageField}catch(e){}
        }
        var payload={
          username:currentUser.name,
          title:title,
          description:desc||'',
          tags:pubTags,
          image_url:imageField,
          expires_at:useTimedExpiry ? new Date(Date.now()+Math.max(15,selectedCreateMin||60)*60000).toISOString() : null,
          extend_amount:useTimedExpiry ? (selectedExtendAmount||1440) : 0,
          deletion_tier:delTier,
          free_deletion_enabled: delTier==='deletable',
          views:0,likes_count:0,extensions_count:0,saves_count:0,downloads_count:0
        };
        try{
          var pubUid=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
          if(pubUid) payload.user_id=String(pubUid).slice(0,64);
        }catch(ePubUid){}
        var cfRes=null;
        try{
          var mediaIsVideo=hasUploadedVideo||uploaded.some(function(u){return /\.mp4|\.webm|\.mov|\.m4v/i.test(String(u||''))});
          var mediaUrl=mediaIsVideo
            ?(uploaded.filter(function(u){return /\.mp4|\.webm|\.mov|\.m4v/i.test(String(u||''))})[0]||uploaded[0]||'')
            :(uploaded[0]||'');
          var thumbUrl=uploadPoster
            ||uploaded.find(function(u){return u && !/\.mp4|\.webm|\.mov|\.m4v/i.test(u)})
            ||'';
          cfRes=await createCfPost({
            username:payload.username,
            title:payload.title,
            description:payload.description+(uploaded.length>1 && !mediaIsVideo?('\n@@ALBUM@@'+JSON.stringify(uploaded)):''),
            tags:payload.tags,
            media_url:mediaUrl,
            thumb_url:thumbUrl,
            media_type:mediaIsVideo?'video':'image',
            expires_at:payload.expires_at||null,
            extend_amount:payload.extend_amount||0,
            extend_mins:payload.extend_amount||0,
            deletion_tier:delTier,
            deletionTier:delTier,
            free_deletion_enabled: delTier==='deletable'
          });
        }catch(e){console.warn('cf create',e); cfRes=null}
        var row=(cfRes&&(cfRes.post||cfRes.data))||null;
        if(!row || !row.id){
          if(typeof sb!=='undefined' && sb){
            setPublishProgress(70,'Cloud busy · saving another way…');
            var sbPayload={
              username:payload.username,
              title:payload.title,
              description:payload.description,
              tags:payload.tags,
              image_url:payload.image_url,
              expires_at:payload.expires_at,
              extend_amount:payload.extend_amount||0,
              deletion_tier:delTier,
              free_deletion_enabled: delTier==='deletable'
            };
            if(payload.user_id) sbPayload.user_id=payload.user_id;
            var sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            if(sbRes&&sbRes.error && /user_id/i.test(String(sbRes.error.message||''))){
              delete sbPayload.user_id;
              sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            }
            if(sbRes&&sbRes.error && /free_deletion_enabled/i.test(String(sbRes.error.message||''))){
              delete sbPayload.free_deletion_enabled;
              sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            }
            if(sbRes&&sbRes.error && /deletion_tier/i.test(String(sbRes.error.message||''))){
              delete sbPayload.deletion_tier;
              delete sbPayload.free_deletion_enabled;
              sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            }
            if(sbRes&&sbRes.error){
              sbRes=await sb.from('posts').insert({
                username:payload.username,title:payload.title,description:payload.description,
                tags:payload.tags,image_url:payload.image_url,expires_at:payload.expires_at,
                extend_amount:payload.extend_amount||0
              }).select('*').limit(1);
            }
            if(sbRes&&!sbRes.error&&sbRes.data&&sbRes.data[0]) row=sbRes.data[0];
          }
        }
        if(!row || !row.id) throw new Error('Post did not save. The server is busy, try again.');
        try{stampAnonPublishMeta(row, payload&&payload.username)}catch(eStampP){}
        // Ensure posts.extend_amount matches Extend amount (not the 360 DB default / cooldown).
        if(useTimedExpiry){
          try{
            var wantExt=Number(payload.extend_amount)||0;
            if(!(wantExt>0)){
              try{wantExt=resolveExtendAmountMinutes(row, payload.tags||row.tags)||0}catch(eW){wantExt=0}
            }
            if(!(wantExt>0)) wantExt=Number(selectedExtendAmount)||1440;
            if(wantExt>0 && Number(row.extend_amount)!==wantExt){
              var patchedExt=await reconcilePostExtendAmount(row.id, wantExt);
              row.extend_amount=wantExt;
              if(patchedExt&&patchedExt.extend_amount!=null) row.extend_amount=patchedExt.extend_amount;
            }
          }catch(eExtFix){console.warn('extend_amount reconcile',eExtFix)}
        }
        // Bind free-deletion + private owner token to this post id (DB + this browser).
        try{await persistOwnerDeleteProof(row.id, delTier)}catch(e){console.warn('owner delete proof',e)}
        // Soft verify with short timeout — never stall publish UI waiting on CF.
        try{
          var check=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(String(row.id)),{cache:'no-store'}, 2500);
          if(check && !check.ok && window.sb){
            var chk=await sb.from('posts').select('id').eq('id',row.id).limit(1);
            if(!(chk&&chk.data&&chk.data[0])) throw new Error('Saved locally but others cannot see it yet. Try again.');
          }
        }catch(e){if(String(e&&e.message||'').indexOf('others cannot')>=0)throw e}
        if(false){
          row={
            id:'cf_'+Date.now(),
            username:payload.username,
            title:payload.title,
            description:payload.description,
            tags:payload.tags,
            image_url:payload.image_url,
            expires_at:payload.expires_at,
            created_at:new Date().toISOString()
          };
        }
        if(!row.image_url) row.image_url=payload.image_url;
        if(!row.username) row.username=payload.username;
        setPublishProgress(88,'Showing on feed…');
        toast('Publishing… step 3/3 showing');
        // put on feed immediately even if reload is slow
        if(row){
          try{
            var localTags=row.tags||payload.tags||[];
            if(typeof localTags==='string'){try{localTags=JSON.parse(localTags)}catch(e){localTags=[]}}
            if(albumTag && localTags.indexOf(albumTag)<0) localTags.push(albumTag);
            if(profileMode){
              if(!Array.isArray(localTags))localTags=[];
              if(localTags.indexOf('profile_gallery')<0)localTags.push('profile_gallery');
              if(localTags.indexOf('normal_feed')<0)localTags.push('normal_feed');
            }
            if(isGameTimedPub && Array.isArray(localTags) && localTags.indexOf('normal_feed')<0) localTags.push('normal_feed');
            if(isGameTimedPub && Array.isArray(localTags) && typeof GAME_EXTEND_FEED_TAG==='string' && GAME_EXTEND_FEED_TAG && localTags.indexOf(GAME_EXTEND_FEED_TAG)<0) localTags.push(GAME_EXTEND_FEED_TAG);
            var imgs=mergePostImages(row.image_url||payload.image_url||'', localTags, uploaded.concat(extractAlbumMarker(row.description||payload.description||'')));
            var localExpires=useTimedExpiry
              ? (row.expires_at?new Date(row.expires_at).getTime():(payload.expires_at?new Date(payload.expires_at).getTime():0))
              : 0;
            var local={
              id:row.id,user:row.username,title:row.title,desc:stripAlbumMarker(row.description||payload.description||''),tags:localTags,
              created:new Date(row.created_at||Date.now()).getTime(),
              expires:localExpires,
              views:0,likes:0,extensions:0,extendAmount:useTimedExpiry ? (function(){var n=0;try{n=resolveExtendAmountMinutes(row,localTags)}catch(e){}if(!(n>0))n=Number(row.extend_amount||row.extend_mins||payload.extend_amount||selectedExtendAmount)||0;return n>0?n:1440})() : 0,
              extenders:[],likedBy:[],image:row.image_url,images:imgs,featuredUntil:0,
              savesCount:0,downloadsCount:0,reactions:{},_needImg:false,_imgFail:false,
              deletionTier:normalizeDeletionTier(row.deletion_tier)||delTier||'deletable',
              freeDeletionEnabled: delTier==='deletable',
              free_deletion_enabled: delTier==='deletable'
            };
            imageCache[String(local.id)]={images:imgs.slice(),image:imgs[0]||row.image_url,allImgs:imgs.slice()};
            posts=posts.filter(function(p){return String(p.id)!==String(local.id)});
            // Permanent profile/normal posts stay available for detail/reactions but never as timed exposures
            posts.unshift(local);
            // Also pin onto Wall immediately so new posts don't wait on CF feed lag.
            try{
              normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(local.id)});
              normalFeedPosts.unshift(local);
              window.__wallVisible=Math.max(Number(window.__wallVisible)||12, Math.min(24, (normalFeedPosts.length||1)));
              try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eW){}
              try{writePostCache('rs_home_cache', posts)}catch(eH){}
            }catch(eN){}
          }catch(e){console.warn(e)}
        }
        if(row&&row.id){
          try{
            localStorage.setItem('rs_last_pub',JSON.stringify({id:row.id,t:Date.now(),title:row.title,desc:row.description||payload.description||'',tags:row.tags||payload.tags||[],user:row.username,expires:row.expires_at||payload.expires_at,image:row.image_url,extendAmount:(function(){var n=Number(row.extend_amount||row.extend_mins||payload.extend_amount||selectedExtendAmount)||0;return n>0?n:1440})()}));
          }catch(e){}
          try{
            var mineIds=JSON.parse(localStorage.getItem('rs_my_post_ids')||'[]')||[];
            mineIds.unshift(String(row.id));
            localStorage.setItem('rs_my_post_ids', JSON.stringify(mineIds.slice(0,200)));
          }catch(eM){}
        }
        var isRoulettePub=false;
        var isGameTaskPub=false;
        try{
          isRoulettePub=(tags||[]).some(function(t){return String(t).toLowerCase().replace(/^#/,'')==='roulette'||String(t).toLowerCase().replace(/^#/,'')==='roulette_task'});
          if(!isRoulettePub && window.__pendingRoulettePublish) isRoulettePub=true;
          isGameTaskPub=isRoulettePub
            || !!(window.__pendingGamePublish&&window.__pendingGamePublish.game)
            || !!(window.__pendingDicePublish)
            || !!(window.__pendingChallengePublish)
            || (tags||[]).some(function(t){
              var x=String(t).toLowerCase().replace(/^#/,'');
              return x==='dice'||x==='exposure_dice'||x==='tic_tac_toe'||x==='ttt_challenge'
                || x.indexOf('game_origin:')===0||x.indexOf('game_task:')===0
                || x.indexOf('game_badge_')===0;
            });
        }catch(e){}
        if(isGameTaskPub||isRoulettePub){
          try{
            var spinKey=(window.__pendingGamePublish&&window.__pendingGamePublish.playId)
              ||(window.__pendingRoulettePublish&&window.__pendingRoulettePublish.playId)
              ||(window.__pendingDicePublish&&window.__pendingDicePublish.playId)
              ||('pub_'+(row&&row.id));
            if(spinKey) markGamePlayPublished(spinKey, row&&row.id);
            window.__pendingRoulettePublish=null;
          }catch(e){}
        }
        try{
          var gpub=window.__pendingGamePublish;
          if(gpub&&row&&row.id){
            fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs',{
              method:'POST',headers:{'Content-Type':'application/json'},
              body:JSON.stringify({
                to_username:'__GAME_EVIDENCE__',
                from_username:(currentUser&&currentUser.name)||'guest',
                type:'game_evidence',
                post_id:String(row.id),
                message:JSON.stringify({
                  user:(currentUser&&currentUser.name)||'',
                  game:gpub.game||'',
                  play_id:gpub.playId||'',
                  post_id:String(row.id),
                  challenge_id:gpub.challengeId||(window.__pendingChallengePublish&&window.__pendingChallengePublish.challengeId)||'',
                  deletion_tier:delTier,
                  permanent:!!gpub.permanent,
                  free_delete:!!gpub.free_delete,
                  status:'published',
                  at:Date.now()
                })
              })
            }).catch(function(){});
            try{if(isRegistered()) grantXp('challenge_xp_20', 'game_evidence:'+row.id, true)}catch(eX){}
          }
          // Mark active game/defeat challenge completed when proof is published on Wall.
          try{
            completeChallengeFromPublish(row&&row.id, {
              challengeId:(gpub&&gpub.challengeId)||(window.__pendingChallengePublish&&window.__pendingChallengePublish.challengeId)||null,
              sessionId:(gpub&&gpub.playId)||(window.__pendingChallengePublish&&window.__pendingChallengePublish.sessionId)||''
            });
          }catch(eC){}
          try{
            var tid=(gpub&&gpub.taskId)||(window.__pendingChallengePublish&&window.__pendingChallengePublish.taskId)||null;
            var gtForPin=tid?findGameTask(tid):null;
            // PIN reward applies ONLY when this publish was opened for that pin task.
            // Never steal an unrelated pending PIN while publishing a different challenge.
            if(gpub&&gpub.playId&&gtForPin&&isPinPublicationTask(gtForPin)){
              if(String(gtForPin.sessionId||'')!==String(gpub.playId)){
                gtForPin=null;
                tid=gpub.taskId||null;
                if(tid) gtForPin=findGameTask(tid);
              }
            }
            var needsAutoPin=!!(
              (gpub&&gpub.autoPin) ||
              (gpub&&String(gpub.rewardKind||'')==='pin_new_publication') ||
              (gtForPin&&isPinPublicationTask(gtForPin)&&gpub&&String(gpub.taskId||'')===String(gtForPin.id||''))
            );
            var pinOk=true;
            if(needsAutoPin && row&&row.id){
              pinOk=false;
              // Idempotency: block double-click / refresh retries for the same post+task.
              var pinLockKey='rs_pin_claim_'+String(tid||'none')+'_'+String(row.id);
              var alreadyClaimed=false;
              try{
                var priorLock=JSON.parse(localStorage.getItem(pinLockKey)||'null');
                if(priorLock&&priorLock.ok&&priorLock.at&&(Date.now()-Number(priorLock.at))<48*60*60*1000){
                  alreadyClaimed=true;
                  pinOk=true;
                }
              }catch(eLock){}
              if(!alreadyClaimed){
                try{
                  // 1) Spotlight write path (Supabase + CF + pin board) — required for public pin.
                  try{authorizePinGrant(String(row.id), 180000)}catch(eAuth){}
                  var adminPinRes=null;
                  try{adminPinRes=await adminPin(String(row.id), true)}catch(ePin){adminPinRes=null}
                  var adminPinOk=!!(adminPinRes&&adminPinRes.ok);
                  // 2) Server reward claim (consumes pending task once; dual-writes featured_until).
                  var pinClaim=null;
                  var pinGameSrc=String((gpub&&gpub.game)||(gtForPin&&gtForPin.gameId)||'roulette');
                  if(pinGameSrc==='triki') pinGameSrc='tic_tac_toe';
                  try{
                    pinClaim=await apiGamePlay({
                      action:'claim_pin_new',
                      game:pinGameSrc,
                      play_id:(gpub&&gpub.playId)||(gtForPin&&gtForPin.sessionId)||('pinpub_'+row.id),
                      session_id:(gpub&&gpub.playId)||(gtForPin&&gtForPin.sessionId)||'',
                      task_id:tid||'',
                      post_id:String(row.id),
                      user:coinUserId()
                    });
                  }catch(eClaimApi){pinClaim=null}
                  var claimOk=!!(pinClaim&&pinClaim.ok&&(pinClaim.pin_granted||pinClaim.reused||pinClaim.featured_until));
                  pinOk=!!(adminPinOk||claimOk);
                  var untilPin=Number(pinClaim&&pinClaim.featured_until)||(adminPinRes&&adminPinRes.until)||(Date.now()+48*60*60*1000);
                  if(pinOk){
                    try{
                      // Roulette keeps the special "won on roulette" badge; Dice/Triki still get featured_until.
                      if(pinGameSrc==='roulette'){
                        rememberRouletteWonPin(String(row.id), untilPin, pinClaim||{featured_until:untilPin});
                      }else{
                        try{
                          (posts||[]).forEach(function(p){
                            if(String(p.id)===String(row.id)){p.pinSource=pinGameSrc;p.featuredUntil=untilPin}
                          });
                          (normalFeedPosts||[]).forEach(function(p){
                            if(String(p.id)===String(row.id)){p.pinSource=pinGameSrc;p.featuredUntil=untilPin}
                          });
                        }catch(eSrc){}
                      }
                    }catch(eRem){}
                    try{
                      (posts||[]).forEach(function(p){if(String(p.id)===String(row.id)){p.featuredUntil=untilPin}});
                      (normalFeedPosts||[]).forEach(function(p){if(String(p.id)===String(row.id)){p.featuredUntil=untilPin}});
                    }catch(eFeat){}
                    try{localStorage.setItem(pinLockKey, JSON.stringify({ok:true,at:Date.now(),post_id:String(row.id),task_id:tid||'',until:untilPin,game:pinGameSrc}))}catch(eSaveLock){}
                    // If Spotlight succeeded but server claim failed, still complete the pending task.
                    if(adminPinOk && !claimOk && tid){
                      try{
                        await apiGamePlay({
                          action:'complete_pending_task',
                          task_id:tid,
                          post_id:String(row.id),
                          game:pinGameSrc,
                          user:coinUserId()
                        });
                      }catch(eComp){}
                    }
                  }else{
                    toast((pinClaim&&(pinClaim.message||pinClaim.error))||'Published, but pin failed — reward stays pending');
                  }
                }catch(eClaim){
                  pinOk=false;
                  toast('Published, but pin failed — reward stays pending');
                }
              }
            }
            // Never mark pin reward completed unless publication + pin both succeeded.
            if(tid && (!needsAutoPin || pinOk)) completeGameTask(tid, row&&row.id);
            try{
              var gtDone=findGameTask(tid);
              var catId=gtDone&&gtDone.challengeId;
              if(catId&&String(gtDone.sessionId||'').indexOf('catalog_')===0){
                markCatalogTaskCompletedFromPublish(catId, row&&row.id);
              }
            }catch(eCat){}
            window.__lastPinPublishOk=!!(needsAutoPin && pinOk);
          }catch(eT){}
          window.__pendingGamePublish=null;
          window.__pendingDicePublish=null;
          window.__pendingChallengePublish=null;
          window.__pendingComposerPrefill=null;
          window.__pendingPublicIaPublish=null;
          window.__activeGameTaskId=null;
          window.__composerReturn=null;
          window.__gameTimedPublish=false;
          try{localStorage.removeItem('rs_pending_composer_prefill')}catch(eL){}
          try{localStorage.removeItem('rs_pending_game_publish')}catch(eL2){}
          try{localStorage.removeItem('rs_active_game_task')}catch(eL3){}
          try{localStorage.removeItem('rs_composer_return')}catch(eL4){}
          try{updatePostPanelBackBtn()}catch(eL5){}
        }catch(e){}
        try{
          var piaTagsOk=Array.isArray(payload.tags)&&(payload.tags.indexOf('public_ia')>=0||payload.tags.indexOf('generated_public_ia')>=0);
          if(piaTagsOk && row && row.id!=null && typeof piaRecordGeneration==='function'){
            piaRecordGeneration(row.id, row.image_url||payload.image_url||'');
          }
          if(piaTagsOk){
            try{piaState.resultDataUrl=''}catch(eClr){}
          }
        }catch(ePiaRec){}
        if(!profileMode){
          if(window.__lastPinPublishOk){
            toast('Published & pinned globally · ID '+(row&&row.id?row.id:''));
            window.__lastPinPublishOk=false;
          }else{
            var isPublicIaPub=false;
            try{isPublicIaPub=Array.isArray(payload.tags)&&(payload.tags.indexOf('public_ia')>=0||payload.tags.indexOf('generated_public_ia')>=0)}catch(ePI){}
            toast((isGameTaskPub||isRoulettePub)
              ? ('Published to Feed to Extend + WALL → GAMES · ID '+(row&&row.id?row.id:'')+' · same timer in both')
              : (isPublicIaPub
                ? ('Published Public IA · ID '+(row&&row.id?row.id:'')+' · look in Feed → Extend (Newest)')
                : ('Published in Extended · ID '+(row&&row.id?row.id:'')+' · visible to everyone while the timer runs')));
          }
        }
        try{
          var pubId=(row&&row.id)||(saved&&saved.id)||('pub:'+Date.now());
          grantXp(profileMode?'profile_gallery':'publish', String(pubId), false);
        }catch(e){try{awardXp(25,profileMode?'profile_gallery':'publish')}catch(e2){}}
        try{unlockBadge('first_post')}catch(e){}
        try{
          if(row&&row.id){
            notifyFollowersOfPublish(row.id, row.title||payload.title||'');
          }
        }catch(e){}
        try{removePhoto()}catch(e){}
        try{
          document.getElementById('new-title').value='';
          document.getElementById('new-desc').value='';
          document.getElementById('new-tags').value='';
          try{fitPostTitleBox()}catch(eFitTitle2){}
        }catch(e){}
        if(isGameTaskPub||isRoulettePub){
          try{setExposurePostMode()}catch(e){}
          try{window.__gameTimedPublish=false}catch(eG){}
          // Same post-publish surface as regular Extend: Newest first so Roulette / Dice / TTT
          // proofs are visible immediately in Feed to Extend.
          currentFilter='new';
          try{
            document.querySelectorAll('.feed-tabs .tab,[data-filter]').forEach(function(b){
              b.classList.toggle('active', (b.getAttribute('data-filter')||'')==='new');
            });
            document.querySelectorAll('button.tab').forEach(function(b){
              var tx=(b.textContent||'').trim();
              if(tx==='Newest')b.classList.add('active');
              if(tx==='Most Time'||tx==='Ending Soon'||tx==='Top Extend')b.classList.remove('active');
            });
          }catch(eTabs){}
          try{renderPosts({force:true})}catch(eR){}
          try{renderNormalFeed({force:true,keepVisible:true})}catch(eW){}
          try{showPanel('feed')}catch(eF){}
          try{
            window.scrollTo(0,0);
            var feedPanelG=document.getElementById('panel-feed');
            if(feedPanelG) feedPanelG.scrollTop=0;
            var postsBoxG=document.getElementById('posts-container');
            if(postsBoxG) postsBoxG.scrollTop=0;
          }catch(eScrollG){}
          return;
        }
        if(profileMode){
          var fromNormal=window.__fromNormalFeed===true;
          window.__fromNormalFeed=false;
          setExposurePostMode();
          try{updateProfilePanel()}catch(e){}
          try{loadMyGallery()}catch(e){}
          if(fromNormal){
            try{showPanel('wall')}catch(e){}
            try{openFeedAllPosts()}catch(e){try{loadNormalFeed()}catch(e2){}}
            toast('Published in All Posts — not in Extended');
          }else{
            showPanel('profile');
            toast('Saved on your profile. Not shown in Extended.');
          }
          return;
        }
        currentFilter='new';
        try{
          document.querySelectorAll('.feed-tabs .tab,[data-filter]').forEach(function(b){
            b.classList.toggle('active', (b.getAttribute('data-filter')||'')==='new');
          });
          // tabs by text
          document.querySelectorAll('button.tab').forEach(function(b){
            var tx=(b.textContent||'').trim();
            if(tx==='Newest')b.classList.add('active');
            if(tx==='Most Time'||tx==='Ending Soon'||tx==='Top Extend')b.classList.remove('active');
          });
        }catch(e){}
        setPublishProgress(100,'Published');
        showPanel('feed');
        try{renderPosts()}catch(e){}
        try{renderNormalFeed()}catch(e){}
        // Jump to top so the new post is #1 on screen immediately.
        try{
          window.scrollTo(0,0);
          var feedPanel=document.getElementById('panel-feed');
          if(feedPanel) feedPanel.scrollTop=0;
          var postsBox=document.getElementById('posts-container');
          if(postsBox) postsBox.scrollTop=0;
          var feedScroll=document.querySelector('#panel-feed .feed-scroll, #panel-feed .scroll, #panel-feed');
          if(feedScroll) feedScroll.scrollTop=0;
        }catch(e){}
        // Bust coalesce lock so the post-publish refresh always runs.
        try{window.__loadPostsAt=0;window.__loadPostsBusy=null}catch(e){}
        // Refresh soon — Newest + brand-new pin so every client sees it first after network merge.
        setTimeout(function(){
          Promise.resolve(loadPosts()).then(function(){
            try{currentFilter='new';renderPosts()}catch(e){}
            try{renderNormalFeed()}catch(e){}
            try{window.scrollTo(0,0)}catch(e){}
          }).catch(function(){});
          try{loadNormalFeed()}catch(e){}
        },250);
      }catch(e){
        console.error(e);
        var msg=(e&&e.message)||(e&&e.error_description)||'Error publishing';
        if(/row-level|RLS|policy/i.test(msg))msg='Publish blocked (database policy). Tell admin.';
        if(/payload|too large|request entity/i.test(msg))msg='Photos too heavy. Use fewer/smaller photos.';
        if(/JWT|auth|session/i.test(msg))msg='Session issue — try login again, then publish.';
        toast(msg);
      }finally{
        window.__publishing=false;
        if(btn){btn.disabled=false;btn.textContent=btn.getAttribute('data-label')||btn.dataset.label||'Publish'}
        setTimeout(hidePublishProgress,900);
      }
    }
    function readCardExpires(id){
      id=String(id||'').replace(/"/g,'');
      var el=document.querySelector('[data-pid="'+id+'"] .timer[data-exp]')
        || document.querySelector('[data-normal-post-id="'+id+'"] .timer[data-exp]')
        || document.querySelector('#detail-content .timer[data-exp]');
      return el?Number(el.getAttribute('data-exp'))||0:0;
    }
    function syncPostExpiresEverywhere(id, expires, extensions){
      id=String(id||'');
      function touch(list){
        try{
          (list||[]).forEach(function(p){
            if(!p||String(p.id)!==id)return;
            if(expires) p.expires=Number(expires)||p.expires;
            if(extensions!=null) p.extensions=Number(extensions)||0;
          });
        }catch(e){}
      }
      touch(posts); touch(normalFeedPosts); touch(window.__videoCache);
      try{
        document.querySelectorAll('[data-pid="'+id.replace(/"/g,'')+'"] .nf-timer-chip,[data-normal-post-id="'+id.replace(/"/g,'')+'"] .nf-timer-chip').forEach(function(chip){
          if(!expires || typeof fmt!=='function') return;
          chip.setAttribute('data-exp', String(expires));
          var txt=fmt(Number(expires)-Date.now());
          var v=chip.querySelector('.t-val');
          if(v) v.textContent=txt;
          else chip.textContent='⏱ '+txt;
        });
      }catch(e){}
    }
    /** Idle Extend label: publisher hours only — never append extension count. */
    function paintExtendIdleButton(b, amtLabel){
      if(!b) return;
      amtLabel=String(amtLabel||fmtMin(EXTEND_ADD_MINUTES));
      if(b.classList.contains('dx-ext')){
        b.innerHTML='<b>Extend +'+amtLabel+'</b><i>keep him on the board</i>';
        return;
      }
      // Feed / Wall compact cards: timer + publisher amount (e.g. ⏱ +24h).
      b.innerHTML='⏱ +'+amtLabel;
    }
    function restoreExtendButtons(id, post, amtLabel){
      id=String(id||'');
      amtLabel=amtLabel||fmtMin(postExtendMinutes(post));
      try{
        document.querySelectorAll('.btn-extend[data-pid="'+id.replace(/"/g,'')+'"],[data-pid="'+id.replace(/"/g,'')+'"] .btn-extend,.dx-ext.btn-extend[data-pid="'+id.replace(/"/g,'')+'"]').forEach(function(b){
          if(b.classList.contains('is-cooling'))return;
          b.disabled=false;
          b.removeAttribute('aria-disabled');
          b.style.opacity='';
          paintExtendIdleButton(b, amtLabel);
        });
      }catch(e){}
    }
    function paintPostExtend(id, expires, extensions, remainingMs){
      id=String(id||'');
      remainingMs = remainingMs!=null ? Number(remainingMs)||0 : getLocalExtendCooldown(id);
      var postForAmt=null;
      try{postForAmt=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      var amtLabel=fmtMin(postExtendMinutes(postForAmt));
      if(expires) syncPostExpiresEverywhere(id, expires, extensions);
      document.querySelectorAll('[data-pid="'+id+'"],[data-normal-post-id="'+id+'"],#detail-content .post,#detail-content').forEach(function(card){
        try{
          if(expires){
            card.querySelectorAll('.timer[data-exp]').forEach(function(t){
              t.setAttribute('data-exp',String(expires));
              var v=t.querySelector('.t-val');
              var txt=fmt(expires-Date.now());
              if(v)v.textContent=txt;else t.textContent=txt;
            });
          }
          card.querySelectorAll('.st-extends').forEach(function(s){
            var ico=s.querySelector('i');
            s.innerHTML=(ico?ico.outerHTML:'')+(Number(extensions)||0);
          });
          card.querySelectorAll('.btn-extend,.dx-ext.btn-extend').forEach(function(b){
            paintExtendButtonState(b, remainingMs);
            if(remainingMs>0){
              if(b.classList.contains('dx-ext')){
                b.innerHTML='<b>Extended</b><i>'+fmtExtendCountdown(remainingMs)+'</i>';
              }else{
                b.innerHTML='Extended <span class="ext-cd">'+fmtExtendCountdown(remainingMs)+'</span>';
              }
            }else{
              b.disabled=false;
              b.classList.remove('is-cooling');
              b.style.opacity='';
              paintExtendIdleButton(b, amtLabel);
            }
          });
        }catch(e){}
      });
      // Keep GoonTok Extend chrome in sync with cooldown / timer.
      try{
        var slide=document.querySelector('.gt-slide[data-gid="'+id.replace(/"/g,'')+'"]');
        if(slide){
          slide.querySelectorAll('.gt-ext,.gt-keep').forEach(function(b){
            if(remainingMs>0){
              b.disabled=true;
              b.classList.add('is-cooling');
              if(b.classList.contains('gt-keep')) b.textContent='Extended · '+fmtExtendCountdown(remainingMs);
              else b.innerHTML='<span class="ico">⏱</span><span class="lab">WAIT</span>';
            }else{
              b.disabled=false;
              b.classList.remove('is-cooling');
              if(b.classList.contains('gt-keep')) b.textContent='Extend +'+amtLabel+' · keep this clip live';
              else b.innerHTML='<span class="ico">⏱</span><span class="lab">EXTEND</span>';
            }
          });
        }
      }catch(e){}
    }
    var EXTEND_COOLDOWN_MS=6*60*60*1000; // 6h — same user can re-extend the same post after this
    var EXTEND_ADD_MINUTES=360; // fallback when post has no public extend amount
    function postExtendMinutes(post){
      // Each Extender adds whatever the publisher set publicly (extend_amount / ext_N).
      // NEVER use EXTEND_COOLDOWN_MS here — cooldown is a wait period, not an add amount.
      var n=0;
      try{n=resolveExtendAmountMinutes(post)}catch(e){n=0}
      if(n>0) return n;
      return EXTEND_ADD_MINUTES; // legacy posts with no public amount
    }
    function extendUserId(){
      try{
        if(currentUser&&currentUser.name) return String(currentUser.name).replace(/^@/,'').trim();
      }catch(e){}
      try{initUser()}catch(e){}
      try{
        if(currentUser&&currentUser.name) return String(currentUser.name).replace(/^@/,'').trim();
      }catch(e){}
      return '';
    }
    function extendCooldownKey(user, postId){
      return String(user||'').toLowerCase()+'|'+String(postId||'');
    }
    function readExtendCooldownMap(){
      try{return JSON.parse(localStorage.getItem('rs_ext_cd')||'{}')||{}}catch(e){return{}}
    }
    function writeExtendCooldownMap(map){
      try{localStorage.setItem('rs_ext_cd',JSON.stringify(map||{}))}catch(e){}
    }
    function getLocalExtendCooldown(postId){
      var user=extendUserId();
      if(!user||!postId)return 0;
      var map=readExtendCooldownMap();
      var row=map[extendCooldownKey(user,postId)];
      var at=Number(row&&row.at)||0;
      if(!at)return 0;
      return Math.max(0, EXTEND_COOLDOWN_MS-(Date.now()-at));
    }
    function setLocalExtendCooldown(postId, at, remainingMs){
      var user=extendUserId();
      if(!user||!postId)return;
      var map=readExtendCooldownMap();
      map[extendCooldownKey(user,postId)]={at:Number(at)||Date.now(), remaining:Number(remainingMs)||EXTEND_COOLDOWN_MS};
      // prune old
      try{
        Object.keys(map).forEach(function(k){
          var a=Number(map[k]&&map[k].at)||0;
          if(!a || Date.now()-a>EXTEND_COOLDOWN_MS*3) delete map[k];
        });
      }catch(e){}
      writeExtendCooldownMap(map);
    }
    function fmtExtendCountdown(ms){
      ms=Math.max(0,Number(ms)||0);
      var totalSec=Math.ceil(ms/1000);
      var h=Math.floor(totalSec/3600);
      var m=Math.floor((totalSec%3600)/60);
      var s=totalSec%60;
      // 6h cooldown → HH:MM:SS (e.g. 05:59:59); under 1h stays MM:SS
      if(h>0) return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
      return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
    }
    function fmtExtendCooldown(ms){
      ms=Math.max(0,Number(ms)||0);
      if(ms<=0) return 'Ready to extend';
      return 'You can extend again in '+fmtExtendCountdown(ms);
    }
    async function fetchExtendCooldownStatus(postId){
      var user=extendUserId();
      postId=String(postId||'');
      if(!user||!postId) return {available:true,remaining_ms:0};
      var local=getLocalExtendCooldown(postId);
      try{
        var r=await fetch('/api/extend?user='+encodeURIComponent(user)+'&post_id='+encodeURIComponent(postId),{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        if(j && j.remaining_ms!=null){
          if(Number(j.remaining_ms)>0) setLocalExtendCooldown(postId, Date.now()-(EXTEND_COOLDOWN_MS-Number(j.remaining_ms)), j.remaining_ms);
          return {available:!!j.available, remaining_ms:Number(j.remaining_ms)||0, raw:j};
        }
      }catch(e){}
      return {available:local<=0, remaining_ms:local};
    }
    function paintExtendButtonState(btn, remainingMs){
      if(!btn)return;
      remainingMs=Math.max(0,Number(remainingMs)||0);
      if(remainingMs>0){
        btn.disabled=true;
        btn.classList.add('is-cooling');
        btn.setAttribute('aria-disabled','true');
        btn.innerHTML='Extended <span class="ext-cd">'+fmtExtendCountdown(remainingMs)+'</span>';
      }else{
        btn.disabled=false;
        btn.classList.remove('is-cooling');
        btn.removeAttribute('aria-disabled');
      }
    }
    function refreshExtendCooldownButtons(root){
      root=root||document;
      var user=extendUserId();
      if(!user)return;
      root.querySelectorAll('.btn-extend[data-pid], .btn-extend').forEach(function(btn){
        try{
          var art=btn.closest('[data-pid],[data-normal-post-id],[data-gid]');
          var id=btn.getAttribute('data-pid')||(art&&(art.getAttribute('data-pid')||art.getAttribute('data-normal-post-id')||art.getAttribute('data-gid')));
          if(!id)return;
          var rem=getLocalExtendCooldown(id);
          if(rem>0) paintExtendButtonState(btn, rem);
        }catch(e){}
      });
      if(window.__extCdTimer) return;
      window.__extCdTimer=setInterval(function(){
        var any=false;
        document.querySelectorAll('.btn-extend.is-cooling').forEach(function(btn){
          var art=btn.closest('[data-pid],[data-normal-post-id],[data-gid]');
          var id=btn.getAttribute('data-pid')||(art&&(art.getAttribute('data-pid')||art.getAttribute('data-normal-post-id')||art.getAttribute('data-gid')));
          if(!id)return;
          var rem=getLocalExtendCooldown(id);
          if(rem>0){ paintExtendButtonState(btn, rem); any=true; }
          else{
            btn.disabled=false;
            btn.classList.remove('is-cooling');
            var post=null;
            try{post=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
            paintExtendIdleButton(btn, fmtMin(postExtendMinutes(post)));
          }
        });
        var cdEl=document.getElementById('extend-cooldown');
        if(cdEl && cdEl.style.display!=='none' && currentExtendPostId){
          var rem2=getLocalExtendCooldown(currentExtendPostId);
          if(rem2>0){ cdEl.textContent=fmtExtendCooldown(rem2)+' · '+fmtExtendCountdown(rem2); any=true; }
          else{
            cdEl.style.display='none';
            var conf=document.getElementById('btn-confirm-ext');
            var confPost=null;
            try{confPost=typeof findPostAnywhere==='function'?findPostAnywhere(currentExtendPostId):null}catch(e){}
            if(conf){conf.disabled=false;conf.textContent='Yes · +'+fmtMin(postExtendMinutes(confPost))}
          }
        }
        if(!any && !document.querySelector('.btn-extend.is-cooling')){
          clearInterval(window.__extCdTimer); window.__extCdTimer=null;
        }
      }, 1000);
    }
    window.refreshExtendCooldownButtons=refreshExtendCooldownButtons;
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
      // Game pubs always Extend (selected amount). Non-game posts without a timer → Hot.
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


    function normalizeCommentRow(x){
      x=x||{};
      var text=String(x.text||x.body||x.message||x.comment||'').trim();
      var username=String(x.username||x.user||x.author||'anon').replace(/^@/,'').trim()||'anon';
      var created='';
      try{
        if(x.created_at!=null && x.created_at!==''){
          var ms=typeof adminRequestTimestamp==='function'?adminRequestTimestamp(x.created_at):Number(x.created_at);
          if(ms>0) created=new Date(ms).toISOString();
          else {
            var parsed=Date.parse(String(x.created_at));
            if(isFinite(parsed)&&parsed>0) created=new Date(parsed).toISOString();
          }
        }
      }catch(e){}
      if(!created){
        try{created=new Date(Number(x.created||x.at||Date.now())||Date.now()).toISOString()}catch(e2){created=new Date().toISOString()}
      }
      var row={username:username,text:text,created_at:created};
      if(x.id!=null) row.id=String(x.id);
      if(x.user_id!=null) row.user_id=String(x.user_id);
      if(x._seed||x._auto||x._optimistic) {
        if(x._seed) row._seed=1;
        if(x._auto) row._auto=1;
        if(x._optimistic) row._optimistic=1;
      }
      return row;
    }
    function commentRowsEqual(a,b){
      if(!a||!b) return false;
      if(a.id&&b.id&&String(a.id)===String(b.id)) return true;
      return String(a.username||'').toLowerCase()===String(b.username||'').toLowerCase()
        && String(a.text||'')===String(b.text||'');
    }
    function mergeCommentLists(){
      var out=[];
      for(var ai=0;ai<arguments.length;ai++){
        var list=arguments[ai];
        if(!list||!list.length) continue;
        for(var i=0;i<list.length;i++){
          var row=normalizeCommentRow(list[i]);
          if(!row.text) continue;
          if(out.some(function(z){return commentRowsEqual(z,row)})) continue;
          out.push(row);
        }
      }
      try{
        out.sort(function(a,b){
          var ta=Date.parse(a.created_at||'')||0;
          var tb=Date.parse(b.created_at||'')||0;
          return ta-tb;
        });
      }catch(e){}
      return out;
    }
    function paintDetailComments(post, comments){
      try{
        var hold=document.getElementById('detail-content');
        if(!hold||!post) return;
        var list=hold.querySelector('.cmt-list');
        if(!list){
          var box=hold.querySelector('.cmt-box');
          if(!box) return;
          list=document.createElement('div');
          list.className='cmt-list';
          var form=box.querySelector('.cmt-in');
          if(form&&form.nextSibling) box.insertBefore(list, form.nextSibling);
          else box.appendChild(list);
        }
        var rows=Array.isArray(comments)?comments:[];
        var html=rows.map(function(c,ci){return commentCardHtml(post,c,ci)}).join('');
        list.innerHTML=html||'<div class="cmt">Nobody has spoken to him yet.</div>';
        try{
          var n=rows.filter(function(c){return c&&String(c.text||'').trim()}).length;
          var cid=String(post.id).replace(/"/g,'');
          document.querySelectorAll('[data-comments-id="'+cid+'"]').forEach(function(el){el.textContent=String(n)});
        }catch(eCount){}
        // Resolve anon_* comment authors to stable SubN (same registry as posts), then re-paint once.
        try{
          var anonIds=[];
          rows.forEach(function(c){
            var u=String(c&&(c.username||c.user)||'').replace(/^@+/,'').trim();
            if(!u) return;
            var isAnon=(typeof isAnonymousAccountName==='function')?isAnonymousAccountName(u):/^anon[_:]/i.test(u);
            if(!isAnon) return;
            var rest=u.replace(/^anon[_:]?/i,'');
            if(rest && rest.length>=8 && !/^\d{1,6}$/.test(rest)) anonIds.push(rest);
          });
          if(anonIds.length && typeof ensureAnonSubNumbers==='function'){
            var paintKey=String(post.id)+'|'+anonIds.slice().sort().join(',');
            if(window.__rsCmtSubEnsureKey!==paintKey){
              window.__rsCmtSubEnsureKey=paintKey;
              ensureAnonSubNumbers(anonIds).then(function(){
                if(String(currentDetailId)!==String(post.id)) return;
                try{
                  var latest=(window.__detailComments&&window.__detailComments[String(post.id)])||rows;
                  paintDetailComments(post, latest);
                }catch(eRepaint){}
              }).catch(function(){});
            }
          }
        }catch(eEnsure){}
      }catch(ePaint){ try{console.error('[comments] paint failed', ePaint)}catch(e2){} }
    }
    async function fetchPostCommentsRemote(postId){
      postId=String(postId||'');
      var remote=[];
      var errors=[];
      // D1 comments for CF UUID posts only — numeric Supabase ids use SB below (major D1 saver).
      var sbNumericPost=/^\d+$/.test(postId);
      if(postId && !sbNumericPost && !(typeof cfLikelyDown==='function' && cfLikelyDown())){
        try{
          var r=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(postId)+'/comments',{cache:'no-store'},8000);
          var j=await r.json().catch(function(){return{}});
          var list=j.comments||j.data||[];
          if(Array.isArray(list)) remote=mergeCommentLists(remote, list);
          else if(!r.ok) errors.push('cf_http_'+r.status);
        }catch(eCf){
          errors.push(eCf&&eCf.message||'cf_comments_fail');
          try{if(typeof noteCfOutage==='function') noteCfOutage('comments_get')}catch(eN){}
          try{console.warn('[comments] CF load failed', eCf)}catch(eW){}
        }
      }
      // Supabase fallback / merge so comments stay public across browsers.
      if(sb && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
        try{
          var res=await sb.from('comments').select('id,username,text,created_at,user_id').eq('post_id', postId).order('created_at',{ascending:true}).limit(300);
          if(res&&res.error){
            // Older schemas may lack user_id.
            if(/column|user_id/i.test(String(res.error.message||''))){
              res=await sb.from('comments').select('id,username,text,created_at').eq('post_id', postId).limit(300);
            }
          }
          if(res&&res.error){
            errors.push(res.error.message||'sb_comments_fail');
            try{noteSupabaseOutage(res.error)}catch(eO){}
            try{console.warn('[comments] SB load failed', res.error)}catch(eW2){}
          }else if(res&&!res.error){
            remote=mergeCommentLists(remote, res.data||[]);
          }
        }catch(eSb){
          errors.push(eSb&&eSb.message||'sb_comments_exc');
          try{noteSupabaseOutage(eSb)}catch(eO2){}
          try{console.warn('[comments] SB load exception', eSb)}catch(eW3){}
        }
      }
      return {comments:remote, errors:errors};
    }
    function bindDetailCommentForm(postId){
      try{
        var input=document.getElementById('cmt-in');
        var btn=document.getElementById('cmt-send')||(document.querySelector('.cmt-in button'));
        // Ensure Send always hits window.addComment (Safari inline-handler safety).
        // Do NOT add a second click listener — onclick already calls addComment.
        if(btn){
          try{btn.setAttribute('data-post-id', String(postId))}catch(eD){}
          if(typeof window.addComment!=='function' && typeof addComment==='function'){
            window.addComment=addComment;
          }
          if(typeof window.addComment!=='function'){
            try{console.error('[comments] addComment missing on window — Send will no-op')}catch(eMiss){}
          }
        }
        if(input && !input.__rsCmtBound){
          input.__rsCmtBound=1;
          input.addEventListener('keydown', function(ev){
            if(!ev) return;
            var key=ev.key||ev.keyCode;
            if(key==='Enter'||key===13){
              try{ev.preventDefault()}catch(e){}
              var fn2=window.addComment||addComment;
              if(typeof fn2==='function') Promise.resolve(fn2(postId)).catch(function(err){try{console.error('[comments] send',err)}catch(e3){}});
              else try{toast('Comment UI not ready — refresh and try again')}catch(e4){}
            }
          });
        }
      }catch(eBind){ try{console.warn('[comments] bind failed', eBind)}catch(e){} }
    }
    window.normalizeCommentRow=normalizeCommentRow;
    window.mergeCommentLists=mergeCommentLists;
    window.paintDetailComments=paintDetailComments;
    window.fetchPostCommentsRemote=fetchPostCommentsRemote;
    window.bindDetailCommentForm=bindDetailCommentForm;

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
      var rawUser=String(c.username||c.user||'anon').replace(/^@+/,'').trim()||'anon';
      // Same public alias as anonymous posts: anon_* / guest → SubN (never leak anon_…).
      var shown=(typeof shortDisplayUser==='function')?shortDisplayUser(rawUser):rawUser;
      var name=esc(shown);
      var replyName=String(shown||rawUser).replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      var del=admin?'<button type="button" class="cmt-del" onclick="adminDeleteComment(\''+pid+'\','+i+')">Delete</button>':'';
      var line=String(c.text||c.body||c.message||c.comment||'').trim();
      if(!line) return '';
      var isAuto=!!(c._seed||c._auto||(rawUser&&/^(rx_|board_|feed_|auto_|pulse_bot)/.test(rawUser)));
      var autoBadge=isAuto?'<span class="cmt-auto-badge" title="Automated interaction suggestion">auto</span>':'';
      var cardCls=isAuto?'cmt-card cmt-card-auto':'cmt-card';
      return '<div class="'+cardCls+'" data-ci="'+i+'"'+(isAuto?' data-auto="1"':'')+'><div style="font-size:13px;font-weight:800;color:#ff6a00;cursor:pointer;display:flex;align-items:center;gap:6px;flex-wrap:wrap" onclick="openUser(\''+String(rawUser).replace(/'/g,'')+'\')">@'+name+autoBadge+'</div><div class="cmt-text">'+esc(line)+'</div><div class="cmt-acts"><button type="button" class="'+mine+'" onclick="likeComment(\''+pid+'\','+i+')">👍 '+(likes?likes+' ':'')+'Like</button><button type="button" onclick="replyComment(\''+pid+'\',\''+replyName+'\')">↩ Reply</button><button type="button" onclick="reactComment(\''+pid+'\','+i+')">'+(react||'😊')+' React</button>'+del+'<button type="button" class="cmt-report" onclick="reportComment(\''+pid+'\','+i+',\''+replyName+'\')">⚑ Report</button></div></div>';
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
      postId=String(postId==null?'':postId);
      var input=document.getElementById('cmt-in');
      var btn=document.getElementById('cmt-send')||(document.querySelector('.cmt-in button'));
      var text=(input&&input.value||'').trim();
      if(!postId){
        toast('Missing post — reopen and try again');
        try{console.error('[comments] missing postId')}catch(e){}
        return;
      }
      if(!text){
        toast('Write a comment first');
        try{if(input)input.focus()}catch(e){}
        return;
      }
      window.__commentLock=window.__commentLock||{};
      var lockKey=String(postId)+'|'+text.slice(0,80);
      var now=Date.now();
      if(window.__commentLock[lockKey] && now-window.__commentLock[lockKey]<1800){
        toast('Sending…');
        return;
      }
      window.__commentLock[lockKey]=now;
      var who=(currentUser&&currentUser.name)||null;
      try{if(!who) who=localStorage.getItem('rs_guest_name')}catch(eG){}
      if(!who){
        who='Guest_'+Math.floor(1000+Math.random()*9000);
        try{localStorage.setItem('rs_guest_name',who)}catch(e){}
      }
      var uid='';
      try{uid=String((currentUser&&currentUser.auth_user_id)||(typeof getAuthUserId==='function'&&getAuthUserId())||'')}catch(eUid){}
      var optimistic=normalizeCommentRow({username:who,text:text,created_at:new Date().toISOString(),_optimistic:1,id:'opt_'+now});
      var prior=[];
      try{
        prior=(window.__detailComments&&window.__detailComments[String(postId)])||[];
      }catch(eP){}
      if(!prior.length){
        try{
          var loc0=JSON.parse(localStorage.getItem('rs_cmt_'+String(postId))||'[]')||[];
          prior=mergeCommentLists(loc0);
        }catch(eL){}
      }
      var optimisticList=mergeCommentLists(prior, [optimistic]);
      try{window.__detailComments=window.__detailComments||{};window.__detailComments[String(postId)]=optimisticList}catch(eS){}
      var post=(posts||[]).find(function(p){return String(p.id)===String(postId)});
      try{if(!post&&typeof findPostAnywhere==='function')post=findPostAnywhere(postId)}catch(e){}
      try{paintDetailComments(post||{id:postId}, optimisticList)}catch(ePaint){}
      if(input) input.value='';
      if(btn){try{btn.disabled=true;btn.setAttribute('data-label',btn.textContent||'Send');btn.textContent='Sending…'}catch(eB){}}
      var saved=false;
      var savedRow=null;
      var lastErr=null;
      // 1) Cloudflare Worker (authoritative public comments store)
      if(!(typeof cfLikelyDown==='function' && cfLikelyDown())){
        try{
          var cr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(postId)+'/comments',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({username:who,text:text,user_id:uid||undefined}),
            cache:'no-store'
          },10000);
          var cj=await cr.json().catch(function(){return{}});
          if(cj&&cj.ok){
            saved=true;
            savedRow=normalizeCommentRow(cj.comment||{username:who,text:text});
          }else{
            lastErr=cj&&(cj.error||cj.message)||('comment_http_'+cr.status);
            try{console.error('[comments] CF insert failed', lastErr, cj)}catch(eC){}
          }
        }catch(e){
          lastErr=e;
          try{if(typeof noteCfOutage==='function') noteCfOutage('comments_post')}catch(eN){}
          try{console.warn('[comments] CF insert exception', e)}catch(eW){}
        }
      }
      // 2) Supabase fallback — keep public visibility even when CF is degraded
      if(!saved && sb && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
        try{
          var payload={post_id:postId,username:who,text:text};
          if(uid) payload.user_id=uid;
          var ins=await sb.from('comments').insert(payload).select('id,username,text,created_at,user_id').maybeSingle();
          if(ins&&ins.error){
            // Retry without user_id / select for older schemas
            var ins2=await sb.from('comments').insert({post_id:postId,username:who,text:text});
            if(ins2&&ins2.error){
              lastErr=ins2.error;
              try{noteSupabaseOutage(ins2.error)}catch(eO){}
              try{console.error('[comments] SB insert failed', ins2.error)}catch(eC2){}
            }else if(!(ins2&&ins2.error)){
              saved=true;
              savedRow=optimistic;
            }
          }else if(!(ins&&ins.error)){
            saved=true;
            savedRow=normalizeCommentRow(ins.data||optimistic);
          }
        }catch(e){
          lastErr=e;
          try{noteSupabaseOutage(e)}catch(eO2){}
          try{console.warn('[comments] SB insert exception', e)}catch(eW2){}
        }
      }
      if(btn){
        try{btn.disabled=false;btn.textContent=btn.getAttribute('data-label')||'Send'}catch(eB2){}
      }
      if(!saved){
        try{
          // Roll back optimistic row
          var rolled=mergeCommentLists(prior);
          window.__detailComments[String(postId)]=rolled;
          paintDetailComments(post||{id:postId}, rolled);
          if(input) input.value=text;
        }catch(eRoll){}
        var msg='Comment not posted — backend unavailable';
        try{
          var detail=String((lastErr&&(lastErr.message||lastErr.error_description||lastErr))||'');
          if(/JWT|session|auth|login|not authenticated|row-level security|RLS|permission|401/i.test(detail)){
            msg='Could not post comment — sign in again and retry';
          }else if(/Failed to fetch|NetworkError|abort|timeout|cf_degraded/i.test(detail)){
            msg='Comment not posted — network error (try again)';
          }
        }catch(eM){}
        try{noteSupabaseOutage(lastErr||'comment_failed')}catch(eN3){}
        toast(msg);
        try{console.error('[comments] save failed', lastErr)}catch(eLog){}
        return;
      }
      try{
        var key='rs_cmt_'+String(postId);
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push(savedRow||optimistic);
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
      }catch(e){}
      try{
        var confirmed=mergeCommentLists(prior, [savedRow||optimistic]);
        window.__detailComments=window.__detailComments||{};
        window.__detailComments[String(postId)]=confirmed;
        paintDetailComments(post||{id:postId}, confirmed);
      }catch(eConf){}
      try{if(isRegistered()){grantXp('comment', String(postId), true);bumpCommentsGiven()}}catch(e){try{awardXp(10,'comment')}catch(e2){}}
      try{if(isRegistered()) reportDailyActivity('comment', String(postId))}catch(eDAC){}
      try{if(post){noteEngagementAuthor(post.user);noteEngagementTags(post.tags);maybeViralReward(post)}}catch(e){}
      if(post&&sb)try{await pushNotif(post.user,who,'comment',postId,'💬 @'+who+' commented on your post')}catch(e){}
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
      // Soft refresh from network so other users' comments stay in sync (do not remount whole detail — Safari openDetail lock can no-op).
      try{
        fetchPostCommentsRemote(postId).then(function(pack){
          if(String(currentDetailId)!==String(postId)) return;
          var merged=mergeCommentLists(
            (window.__detailComments&&window.__detailComments[String(postId)])||[],
            pack&&pack.comments
          );
          window.__detailComments[String(postId)]=merged;
          paintDetailComments(post||{id:postId}, merged);
        }).catch(function(){});
      }catch(eRef){}
    }
    window.addComment=addComment;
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
      if(typeof sbBackgroundPollOk==='function' && !sbBackgroundPollOk()) return;
      try{
        var r=await (typeof chatPromiseTimeout==='function'
          ? chatPromiseTimeout(sb.from('messages').select('from_user,created_at').ilike('to_user',currentUser.name).order('created_at',{ascending:false}).limit(40),4500,{data:[]})
          : sbQueryTimeout(sb.from('messages').select('from_user,created_at').ilike('to_user',currentUser.name).order('created_at',{ascending:false}).limit(40),4500,{data:[]}));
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
      if(typeof sbBackgroundPollOk==='function' && !sbBackgroundPollOk()){
        if(open)renderNotifs();
        return;
      }
      try{
        ensureNotifsRealtime();
        var names=notifRecipientTargets(currentUser.name);
        if(names.indexOf(currentUser.name)<0) names.unshift(currentUser.name);
        var r=await sbQueryTimeout(
          sb.from('notifications').select('*').in('to_username', names).order('created_at',{ascending:false}).limit(80),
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
        // MasterSan inbox: merge Cloudflare admin-request notifs so print / blackmail
        // removal alerts still appear when only the CF channel landed.
        try{
          if(typeof isMasterSanName==='function' && isMasterSanName(currentUser.name) && typeof fetchCfNotifs==='function'){
            var cfSeen={};
            var cfRows=[];
            var cfNames=names.slice();
            ['mastersan','MasterSan','mastersan01','admin'].forEach(function(alias){
              if(cfNames.every(function(x){return String(x)!==alias})) cfNames.push(alias);
            });
            for(var ni=0;ni<cfNames.length;ni++){
              var cfPart=[];
              try{cfPart=await fetchCfNotifs(cfNames[ni])}catch(eCf){cfPart=[]}
              (cfPart||[]).forEach(function(n){
                if(!n || !isAdminRequestNotifType(n.type)) return;
                var ck=String(n.id||'')+'|'+String(n.to_username||'');
                if(cfSeen[ck]) return;
                cfSeen[ck]=1;
                var created=n.created_at;
                if(typeof created==='number' && created>0) created=new Date(created).toISOString();
                cfRows.push({
                  id:n.id,
                  to_username:n.to_username||currentUser.name,
                  from_username:n.from_username||n.from||'system',
                  type:n.type,
                  post_id:n.post_id||'',
                  message:n.message||'',
                  created_at:created||new Date().toISOString(),
                  read:!!n.read,
                  _cf:true
                });
              });
            }
            if(cfRows.length) notifs=notifs.concat(cfRows);
          }
        }catch(eMerge){}
        // De-dupe like fan-out (same like mirrored to MasterSan + mastersan).
        var seenLike={};
        notifs=notifs.filter(function(n){
          if(String(n.type||'')!=='like') return true;
          var k=String(n.from_username||'').toLowerCase()+'|'+String(n.post_id||'');
          if(seenLike[k]) return false;
          seenLike[k]=1;
          return true;
        });
        // De-dupe admin-request fan-out (SB + CF, MasterSan + mastersan).
        var seenAdminReq={};
        notifs=notifs.filter(function(n){
          if(!isAdminRequestNotifType(n&&n.type)) return true;
          var k=String(n.type||'').toLowerCase()+'|'+String(n.from_username||'').toLowerCase()+'|'+String(n.post_id||'')+'|'+String(n.message||'').slice(0,140);
          if(seenAdminReq[k]) return false;
          seenAdminReq[k]=1;
          return true;
        });
        notifs.sort(function(a,b){
          return (new Date(b&&b.created_at||0).getTime()||0)-(new Date(a&&a.created_at||0).getTime()||0);
        });
        if(notifs.length>120) notifs=notifs.slice(0,120);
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
    
    function isAdminRequestNotifType(type){
      type=String(type||'').toLowerCase();
      if(!type) return false;
      if(type==='content_removal'||type==='print_order'||type==='print_request'||type==='remove_request'||type==='remove') return true;
      if(type==='coins'||type==='pin_payment_request'||type==='feature_request'||type==='pin_publish') return true;
      if(type==='page_request'||type==='pay_ticket'||type==='payment') return true;
      if(type.indexOf('pack_request')>=0||type==='game_pack_request'||type==='roulette_pack'||type==='dice_pack') return true;
      if(type==='task_pack_request'||type==='task_custom_request') return true;
      return false;
    }
    window.isAdminRequestNotifType=isAdminRequestNotifType;
    function notifIconFor(type){
      type=String(type||'').toLowerCase();
      if(type==='content_removal'||type==='remove_request'||type==='remove')return '🚨';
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
            if(sb&&n.id&&!n._cf){sb.from('notifications').update({read:true}).eq('id',n.id).then(function(){})}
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
          if(String(n.type||'')==='content_removal' || /REMOVAL REQUEST/i.test(String(n.message||''))){
            try{
              openAdminRoute({keepScroll:true});
              try{if(typeof openAdminSection==='function') openAdminSection('freeremoval')}catch(eFr){}
            }catch(eAd){}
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
      // pickNow: click file input in the same user gesture (mobile Safari/Chrome).
      // Without it, delayed input.click() after setTimeout is silently blocked.
      if(opts.pick==='avatar'){
        var avInp=document.getElementById('avatar-input');
        if(avInp){
          if(opts.pickNow){ try{avInp.click()}catch(eAv){} }
          else { setTimeout(function(){try{avInp.click()}catch(e){}},120); }
        }
      } else if(opts.pick==='banner'){
        var bnInp=document.getElementById('banner-input');
        if(bnInp){
          if(opts.pickNow){ try{bnInp.click()}catch(eBn){} }
          else { setTimeout(function(){try{bnInp.click()}catch(e){}},120); }
        }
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
