/* Ruinexpose app chunk 10/10 build 202612210448 */
    async function approveRemoveReq(id, opts){
      opts=opts||{};
      id=normalizeAdminPostId(id)||String(id||'');
      var requestId=String(opts.requestId||'');
      var sbRequestId=String(opts.sbRequestId||'');
      if(!id){
        toast('Missing post ID on this delete request — cannot APPROVE & DELETE');
        return false;
      }
      var lockKey='approve|'+id;
      if(adminRemoveLockHeld(lockKey)){toast('Approve already in progress — wait a few seconds or refresh');return false}
      if(!confirm('APPROVE & DELETE post #'+id+'? This permanently removes it from the database, feed, wall, search, and pins.')) return false;
      adminRemoveLockSet(lockKey);
      toast('Deleting #'+id+'…');
      var histMeta={id:id,status:'approved',requester:opts.requester||'',publisher:'',kind:'paid',by:(currentUser&&currentUser.name)||'admin',requestId:requestId,sbRequestId:sbRequestId};
      try{
        var a=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
        var hit=a.find(function(x){return normalizeAdminPostId(x.id)===id});
        if(hit){
          histMeta.requester=histMeta.requester||hit.user||hit.requester||'';
          histMeta.publisher=hit.publisher||'';
          histMeta.kind=hit.kind||'paid';
          if(!requestId && hit.requestId) requestId=String(hit.requestId);
          if(!sbRequestId && hit.sbRequestId) sbRequestId=String(hit.sbRequestId);
        }
      }catch(e){}
      try{
        var apiRes=null;
        try{
          apiRes=await adminRequestDeleteAction('approve', id, {requester:histMeta.requester,requestId:requestId});
        }catch(e){apiRes={ok:false,error:(e&&e.message)||'delete_failed'}}
        if(!(apiRes&&apiRes.ok)){
          // Verify before reporting failure — delete may have succeeded despite client error.
          var gone=false;
          try{gone=await postMissingInDb(id)}catch(e){gone=false}
          if(!gone){
            toast((apiRes&&(apiRes.detail||apiRes.error))||'Could not delete post — unlock admin and retry');
            return false;
          }
        }
        // Only mark completed after the publication is actually gone.
        var verified=false;
        try{verified=await postMissingInDb(id)}catch(e){verified=false}
        if(!verified){
          toast('Delete did not verify — request left pending');
          return false;
        }
        histMeta.status='completed';
        try{purgePostEverywhere(id)}catch(e){}
        try{recordRemoveHistory(histMeta)}catch(e){}
        // Persist SB status + local dismiss immediately, then confirm UI — CF cleanup must not block success.
        try{await resolveDeletionPaymentRequest(id,'approved',{requester:histMeta.requester,sbRequestId:sbRequestId})}catch(e){}
        try{
          var localReq=JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[];
          localStorage.setItem('rs_remove_req',JSON.stringify(localReq.filter(function(x){return normalizeAdminPostId(x.id)!==id})));
        }catch(e){}
        if(requestId) try{markDismissed('rs_remove_dismissed', requestId)}catch(e){}
        if(sbRequestId) try{markDismissed('rs_remove_dismissed', sbRequestId)}catch(e){}
        toast('COMPLETED · post #'+id+' deleted');
        adminRemoveLockClear(lockKey);
        try{await renderAdminReqTab('remove')}catch(e){}
        try{refreshAdminBadges()}catch(e){}
        // Background CF request cleanup (timed inside helper).
        try{
          clearRemoveRequestArtifacts(id,{requestId:requestId,requester:histMeta.requester,sbRequestId:sbRequestId});
        }catch(e){}
        return true;
      }finally{
        adminRemoveLockClear(lockKey);
      }
    }

    function approveFeature(id){
      if(typeof isSiteAdmin==='function' && !isSiteAdmin()){
        toast('Admin login required');
        return Promise.resolve({ok:false,error:'unauthorized'});
      }
      id=normalizeAdminPostId(id)||String(id);
      toast('Pinning #'+id+'…');
      try{
        var a=JSON.parse(localStorage.getItem('rs_feature_req')||'[]').filter(function(x){return normalizeAdminPostId(x.id)!==id});
        localStorage.setItem('rs_feature_req',JSON.stringify(a));
      }catch(e){}
      markDismissed('rs_feature_dismissed', id);
      try{authorizePinGrant(id, 120000)}catch(e){}
      return Promise.resolve(adminPin(id,true)).then(async function(res){
        // Clear matching CF pin payment requests so Approve does not leave orphans.
        try{
          var pending=await cfAdminRequests('pending','pin_payment_request');
          for(var pi=0;pi<(pending||[]).length;pi++){
            if(normalizeAdminPostId(pending[pi].post_id)===id && pending[pi].id){
              try{await cfAdminRejectRequest(String(pending[pi].id),'Approved via admin pin')}catch(e){}
            }
          }
        }catch(e){}
        try{await renderAdminPinnedList()}catch(e){}
        try{await renderAdminReqTab('pin')}catch(e){}
        try{refreshAdminBadges()}catch(e){}
        return res;
      }).catch(function(e){
        toast((e&&e.message)||'Could not approve pin');
      });
    }
    // One-shot grants after FC spend / verified Triki / admin approve — stops casual console forging.
    var __pinAuthGrants={};
    function authorizePinGrant(id, ms){
      id=String(id||'');
      if(!id)return;
      __pinAuthGrants[id]=Date.now()+(Number(ms)||90000);
    }
    function consumePinGrant(id){
      id=String(id||'');
      var t=__pinAuthGrants[id];
      if(t && Date.now()<Number(t)){ delete __pinAuthGrants[id]; return true; }
      return false;
    }
    function canAuthorizePin(id){
      try{if(typeof isSiteAdmin==='function' && isSiteAdmin()) return true}catch(e){}
      return consumePinGrant(id);
    }
    async function adminPin(id, pin){
      id=String(normalizeAdminPostId(id)||id||'');
      var until=pin?(Date.now()+48*60*60*1000):0;
      // Global Spotlight writes require admin session or a fresh payment/game grant.
      if(pin && !canAuthorizePin(id)){
        try{toast('Pin not authorized')}catch(e){}
        return {ok:false,error:'unauthorized'};
      }
      if(!pin){
        var adminOk=false;
        try{adminOk=typeof isSiteAdmin==='function'&&isSiteAdmin()}catch(e){}
        if(!adminOk){
          try{toast('Admin login required to unpin')}catch(e){}
          return {ok:false,error:'unauthorized'};
        }
      }
      try{setLocalFeatured(id, until)}catch(e){}
      var src=null;
      try{src=(posts||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      try{if(!src)src=(normalFeedPosts||[]).find(function(p){return String(p.id)===String(id)})}catch(e){}
      try{if(!src && typeof findPostAnywhere==='function') src=findPostAnywhere(id)}catch(e){}
      // Wall posts often live only in Supabase (CF /posts/:id → not found). Hydrate from SB.
      if(!src && window.sb){
        try{
          var keyLookup=/^\d+$/.test(String(id))?Number(id):id;
          var sbRow=await sb.from('posts').select('id,username,title,description,tags,image_url,created_at,expires_at,views,likes_count,extensions_count,extend_amount,featured_until').eq('id',keyLookup).maybeSingle();
          if(sbRow&&sbRow.data){
            var d=sbRow.data;
            var imgs=[];
            try{imgs=(typeof parseImages==='function'?parseImages(d.image_url):[])||[]}catch(e){imgs=[]}
            src={
              id:d.id,user:d.username||'anon',title:d.title||'',desc:d.description||'',tags:d.tags||[],
              image:imgs[0]||'',images:imgs,created:d.created_at?new Date(d.created_at).getTime():Date.now(),
              expires:d.expires_at?new Date(d.expires_at).getTime():0,
              views:Number(d.views)||0,likes:Number(d.likes_count)||0,
              extensions:Number(d.extensions_count)||0,extendAmount:(function(){var n=0;try{n=resolveExtendAmountMinutes(d,d.tags)}catch(e){n=Number(d.extend_amount)||0}return n>0?n:360})(),
              featuredUntil:d.featured_until?new Date(d.featured_until).getTime():0
            };
            try{rememberFeedPost(src)}catch(e){}
          }
        }catch(e){}
      }
      try{if(src && typeof hydratePinnedPost==='function') src=hydratePinnedPost(src)}catch(e){}
      try{
        (posts||[]).forEach(function(p){if(String(p.id)===String(id))p.featuredUntil=until});
        (normalFeedPosts||[]).forEach(function(p){if(String(p.id)===String(id))p.featuredUntil=until});
      }catch(e){}
      // Persist snap with live expires so Spotlight cards keep a real timer.
      try{
        if(pin && src){
          src.featuredUntil=until;
          saveFeaturedSnap(src, until);
        }else if(!pin){
          clearFeaturedForPost(id);
        }
      }catch(e){}
      var ok=false, err='', sbOk=false, cfMissing=false;
      var key=/^\d+$/.test(String(id))?Number(id):id;
      var iso=until?new Date(until).toISOString():null;
      try{
        var pinRes=await patchCfPost(id,{featured_until:until||0});
        if(pinRes&&pinRes.ok) ok=true;
        else {
          err=(pinRes&&pinRes.error)||'not found';
          if(/not found/i.test(String(err))) cfMissing=true;
        }
      }catch(e){err=(e&&e.message)||err; if(/not found/i.test(String(err))) cfMissing=true}
      try{
        if(window.sb){
          // Prefer return=representation so RLS "0 rows updated" is not mistaken for success.
          var up=await sb.from('posts').update({featured_until:iso, featured:!!pin}).eq('id',key).select('id');
          if(up&&!up.error && up.data && up.data.length){ ok=true; sbOk=true; }
          else if(up&&!up.error && (!up.data || !up.data.length)){
            // Authenticated JWT RLS often silently no-ops — fall back to anon REST.
            try{
              var anonOk=await adminSbAnonPatchPost(key,{featured_until:iso, featured:!!pin});
              if(anonOk){ ok=true; sbOk=true; }
              else err=err||'db_pin_no_row';
            }catch(e2){err=(e2&&e2.message)||err||'db_pin_no_row'}
          }else if(up&&up.error) err=up.error.message||err;
        }else{
          try{
            var anonOnly=await adminSbAnonPatchPost(key,{featured_until:iso, featured:!!pin});
            if(anonOnly){ ok=true; sbOk=true; }
          }catch(e){}
        }
      }catch(e){err=(e&&e.message)||err}
      // Never create a CF duplicate for an existing Supabase post (keeps #2472 identity intact).
      // Only invent a CF mirror when the row is missing from BOTH stores.
      if(!ok && !sbOk && src && typeof createCfPost==='function'){
        var sbExists=false;
        try{
          if(window.sb){
            var chk=await sb.from('posts').select('id').eq('id',key).maybeSingle();
            sbExists=!!(chk&&chk.data);
          }
        }catch(e){}
        if(sbExists){
          try{
            var retry=await adminSbAnonPatchPost(key,{featured_until:iso, featured:!!pin});
            if(retry){ ok=true; sbOk=true; err=''; }
          }catch(e){}
        }else{
          try{
            var created=await createCfPost({
              username:src.user||src.username||'anon',
              title:src.title||'Pinned',
              description:src.desc||src.description||'',
              tags:src.tags||['exposed'],
              media_url:(src.images&&src.images[0])||src.image||src.media_url||'',
              thumb_url:(src.images&&src.images[0])||src.image||'',
              media_type:src.video?'video':'image',
              expires_at:src.expires||null,
              featured_until:until||0
            });
            var row=(created&&(created.post||created.data))||created||{};
            var newId=row.id||created.id;
            if(newId){
              var oldId=id;
              id=String(newId);
              src.id=newId;
              try{setLocalFeatured(oldId, until)}catch(e){}
              try{setLocalFeatured(id, until)}catch(e){}
              try{saveFeaturedSnap(src, until)}catch(e){}
              var again=await patchCfPost(id,{featured_until:until||0});
              if(again&&again.ok) ok=true;
            }
          }catch(e){err=(e&&e.message)||err}
        }
      }
      var boardOk=false;
      try{
        if(pin){
          var snap=src||{};
          var snapExp=Number(snap.expires)||0;
          // Only persist a live exposure timer. Expired hourglasses become pin-only stubs (0)
          // so Spotlight keeps showing the paid pin for the full 48h window.
          if(snapExp && snapExp<=Date.now()) snapExp=0;
          var pinSrc='';
          try{
            if(isRouletteWonPin(snap)||isRouletteWonPin({id:id})) pinSrc='roulette';
            else if(snap&&snap.pinSource) pinSrc=String(snap.pinSource);
          }catch(e){}
          var boardRes=await fetch(CF_API+'/notifs',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({
              to_username:'__PIN_BOARD__',
              from_username:(currentUser&&currentUser.name)||'system',
              type:'pin',
              post_id:String(id),
              message:JSON.stringify({
                id:String(id),
                until:until,
                expires:snapExp,
                user:snap.user||snap.username||'',
                title:snap.title||'',
                desc:snap.desc||snap.description||'',
                image:(snap.images&&snap.images[0])||snap.image||snap.media_url||'',
                images:snap.images||[],
                tags:snap.tags||[],
                extensions:snap.extensions||0,
                extendAmount:snap.extendAmount||360,
                views:snap.views||0,
                likes:snap.likes||0,
                source:pinSrc||'admin',
                rouletteWon:pinSrc==='roulette',
                badge:pinSrc==='roulette'?'roulette_won':'',
                label:pinSrc==='roulette'?'🏆 Fijada ganada en la ruleta':''
              })
            })
          });
          var boardJson=await boardRes.json().catch(function(){return{}});
          boardOk=!!(boardRes.ok && boardJson && boardJson.ok!==false);
          // Public visibility = Supabase featured_until and/or pin board (CF D1 optional).
          if(sbOk || boardOk){ ok=true; if(cfMissing) err=''; }
        }else{
          try{clearFeaturedForPost(id)}catch(e){}
          // Drop every __PIN_BOARD__ row for this id so Spotlight / admin list stay clean after refresh.
          try{await retirePinBoardNotifs(id,{skipDb:true})}catch(e){}
          if(sbOk) ok=true;
        }
      }catch(e){}
      try{payProgress(false)}catch(e){}
      if(ok) toast(pin?'Pinned 48h · everyone can see it':'Unpinned');
      else toast((pin?'Pin failed':'Unpin failed')+(err?(' · '+err):''));
      try{await loadPublicPins()}catch(e){}
      try{await loadPosts()}catch(e){}
      try{renderPosts()}catch(e){}
      try{await renderAdminReqTab('pin')}catch(e){}
      try{if(!pin && typeof renderAdminPinnedList==='function') await renderAdminPinnedList()}catch(e){}
      if(!ok) throw new Error(err||(pin?'Pin failed':'Unpin failed'));
      return {ok:ok,id:id,until:until,sbOk:sbOk,boardOk:boardOk,cfMissing:cfMissing};
    }
    async function deleteOwnProfilePost(id){
      var post=posts.find(function(p){return String(p.id)===String(id)});
      try{if(!post && typeof findPostAnywhere==='function') post=findPostAnywhere(id)}catch(e){}
      if(!post||post.user!==currentUser.name||!isProfileOnly(post)){toast('You can only delete your own profile photos');return}
      if(typeof deletionRequiresFc==='function' && deletionRequiresFc(post)){
        window.__removePostId=id;
        return openRemove(id);
      }
      if(!confirm('Delete this photo from your profile?'))return;
      try{
        var ok=await secureDeletePost(id,{reason:'owner',allowLocalFallback:true});
        if(!ok){
          var r=await deleteCfPost(id);
          if(r&&r.ok===false) throw new Error('Could not delete');
          markDeleted(id);
          posts=posts.filter(function(p){return String(p.id)!==String(id)});
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(id)});
        }
        try{
          ['rs_home_cache','rs_wall_cache','rs_videos','rs_home_cache_v2','rs_wall_cache_v2'].forEach(function(k){
            var arr=JSON.parse(localStorage.getItem(k)||'[]')||[];
            if(Array.isArray(arr)) localStorage.setItem(k,JSON.stringify(arr.filter(function(p){return String(p.id)!==String(id)})));
          });
        }catch(e){}
        toast('Photo deleted from your profile');
        if(currentDetailId===id)showPanel('profile');
        loadMyGallery();
        updateProfilePanel();
      }catch(e){console.error(e);toast((e&&e.message)||'Could not delete photo')}
    }

    async function deletePost(id, opts){
      opts=opts||{};
      id=String(id);
      var post=(posts||[]).find(function(p){return String(p.id)===id})
        || (normalFeedPosts||[]).find(function(p){return String(p.id)===id});
      try{if(!post && typeof findPostAnywhere==='function') post=findPostAnywhere(id)}catch(e){}
      // Hard gate for local fallback — never wipe strangers' posts because a button was visible.
      if(opts.requireOwner!==false){
        var okOwner=false;
        try{okOwner=typeof canDeletePostAsOwner==='function'?canDeletePostAsOwner(post):samePostOwner(post, currentUser&&currentUser.name)}catch(e){}
        try{if(!okOwner && hasLocalOwnerToken(id)) okOwner=true}catch(e){}
        if(!okOwner){
          toast('Delete blocked — ownership not verified on server');
          throw new Error('owner_required');
        }
      }
      var cfOk=false, sbOk=false, err='';
      try{
        var cf=await deleteCfPost(id);
        if(cf&&cf.ok) cfOk=true;
      }catch(e){err=(e&&e.message)||err}
      if(sb){
        var ids=[id];
        if(!isNaN(Number(id))) ids.push(Number(id));
        for(var i=0;i<ids.length && !sbOk;i++){
          try{
            var r=await sb.from('posts').delete().eq('id',ids[i]);
            if(r&&!r.error) sbOk=true;
            else err=(r&&r.error&&r.error.message)||err;
          }catch(e){err=(e&&e.message)||err}
        }
      }
      try{await patchCfPost(id,{featured_until:0})}catch(e){}
      try{purgePostEverywhere(id)}catch(e){try{markDeleted(id)}catch(e2){}}
      toast('Post successfully deleted');
      try{renderPosts()}catch(e){}
      try{renderNormalFeed()}catch(e){}
      try{syncExtendedPanel(window.__feedRest||posts)}catch(e){}
      if(String(currentDetailId)===id)showPanel('feed');
      return true;
    }
    function updateTimers(){
      var now=Date.now();
      var pinExpired=false;
      // Chrome: avoid layout-forcing writes when the text has not changed.
      document.querySelectorAll('.timer[data-exp]').forEach(function(el){
        var exp=parseInt(el.getAttribute('data-exp'),10)||0;
        var left=exp-now;
        var txt=fmt(left);
        var v=el.querySelector('.t-val');
        if(v){
          if(v.textContent!==txt) v.textContent=txt;
        }else if(el.textContent!==txt){
          el.textContent=txt;
        }
        if(left<=0 && el.getAttribute('data-pin-timer')==='1') pinExpired=true;
      });
      // Keep Spotlight "Pinned · Xm left" labels ticking from the same pin until.
      var featSlides=null;
      document.querySelectorAll('.featured-label[data-pin-exp]').forEach(function(lab){
        var fu=parseInt(lab.getAttribute('data-pin-exp'),10)||0;
        var left=fu-now;
        if(left<=0){ pinExpired=true; return; }
        var slide=lab.closest('.feat-slide');
        var fi=slide?slide.getAttribute('data-fi'):'';
        if(featSlides==null){
          try{featSlides=document.querySelectorAll('#featured-slot .feat-slide').length}catch(e){featSlides=0}
        }
        var total=featSlides||0;
        var suffix=(total>1 && fi!=null)?(' · '+(Number(fi)+1)+'/'+total):'';
        var pid=slide&&slide.getAttribute('data-pid');
        var roulette=false;
        try{roulette=typeof isRouletteWonPin==='function'&&isRouletteWonPin({id:pid})}catch(e){}
        var next=(roulette?'🏆 Fijada ganada en la ruleta · ':'Pinned · ')+fmt(left)+' left'+suffix;
        if(lab.textContent!==next) lab.textContent=next;
      });
      // When a pin expires, drop Spotlight board rows (keep original post) and rebuild.
      if(pinExpired && !window.__pinExpiryRefreshing){
        window.__pinExpiryRefreshing=true;
        var expiredIds={};
        try{
          document.querySelectorAll('[data-pin-until]').forEach(function(node){
            var until=parseInt(node.getAttribute('data-pin-until'),10)||0;
            if(until>now)return;
            var pid=node.getAttribute('data-pid');
            if(pid){ expiredIds[String(pid)]=1; try{clearFeaturedForPost(pid)}catch(e){} }
          });
          document.querySelectorAll('.featured-label[data-pin-exp]').forEach(function(lab){
            var fu=parseInt(lab.getAttribute('data-pin-exp'),10)||0;
            if(fu>now)return;
            var slide=lab.closest('.feat-slide');
            var pid=slide&&slide.getAttribute('data-pid');
            if(pid){ expiredIds[String(pid)]=1; try{clearFeaturedForPost(pid)}catch(e){} }
          });
        }catch(e){}
        try{
          Object.keys(expiredIds).forEach(function(pid){
            try{retirePinBoardNotifs(pid).catch(function(){})}catch(e){}
          });
        }catch(e){}
        try{loadPublicPins()}catch(e){}
        try{renderPosts()}catch(e){}
        setTimeout(function(){window.__pinExpiryRefreshing=false},1500);
      }
    }
    function fmt(ms){if(ms<=0)return'EXPIRED';var s=Math.floor(ms/1000),d=Math.floor(s/86400),h=Math.floor((s%86400)/3600),m=Math.floor((s%3600)/60);if(d>0)return d+'d '+h+'h';if(h>0)return h+'h '+m+'m';return m+'m '+(s%60)+'s'}
    function fmtMin(min){min=Number(min)||0;if(min<60)return min+'m';if(min<1440)return(min/60)+'h';if(min===1440)return'24h';if(min===4320)return'3 days';return(min/1440)+'d'}
    function ago(ts){var m=Math.floor((Date.now()-ts)/60000);if(m<60)return m+'m ago';var h=Math.floor(m/60);if(h<24)return h+'h ago';return Math.floor(h/24)+'d ago'}
    function esc(t){var d=document.createElement('div');d.textContent=t||'';return d.innerHTML}
    
    function setupPullRefresh(){
      // scroll-top button
      window.addEventListener('scroll',function(){
        var b=document.getElementById('btn-scroll-top');
        if(!b)return;
        var y=window.pageYOffset||document.documentElement.scrollTop||0;
        b.style.display=y>220?'flex':'none';
        b.style.alignItems='center';
        b.style.justifyContent='center';
      },{passive:true});
      // Soft pull-to-refresh (passive only — does not block iOS scroll)
      var startY=0, pulling=false;
      var hint=document.getElementById('pull-hint');
      document.addEventListener('touchstart',function(e){
        if((window.pageYOffset||0)<=2){startY=e.touches[0].clientY;pulling=true}
        else pulling=false;
      },{passive:true});
      document.addEventListener('touchmove',function(e){
        if(!pulling||!hint)return;
        var dy=e.touches[0].clientY-startY;
        if(dy>30&&(window.pageYOffset||0)<=2){hint.textContent='↓ Release to refresh';hint.style.opacity='1'}
      },{passive:true});
      document.addEventListener('touchend',function(e){
        if(!pulling)return;
        pulling=false;
        var dy=e.changedTouches[0].clientY-startY;
        if(dy>80&&(window.pageYOffset||0)<=8){
          if(hint)hint.textContent='Refreshing…';
          var act=document.querySelector('.panel.active');
          var pid=act&&act.id||'';
          var job=Promise.resolve();
          if(pid==='panel-explore'){
            try{renderExploreCommunities()}catch(e){}
            // Static map preview — skip force re-pull on pull-to-refresh.
            job=Promise.resolve();
          }
          else if(pid==='panel-goontok') job=Promise.resolve(typeof fetchVideoPosts==='function'?fetchVideoPosts():null).then(function(){try{renderGoonTok()}catch(e){}});
          else if(pid==='panel-videos') job=Promise.resolve(fetchVideoPosts()).then(function(){try{renderVideos()}catch(e){}});
          else job=Promise.resolve(loadPosts());
          job.then(function(){
            if(hint){hint.textContent='✓ Updated';setTimeout(function(){hint.textContent='↓ Pull to refresh';hint.style.opacity='.85'},1000)}
          }).catch(function(){if(hint)hint.textContent='↓ Pull to refresh'});
        } else if(hint){hint.textContent='↓ Pull to refresh'}
      },{passive:true});
      document.addEventListener('visibilitychange',function(){
        if(document.hidden){try{stopAllMedia()}catch(e){}}
        else{
          try{
            // Resume only the active GoonTok slide if it paused — do not restart Loading.
            if(document.body.classList.contains('gt-on')){
              var sc=document.getElementById('gt-scroller');
              var slides=sc?[].slice.call(sc.querySelectorAll('.gt-slide')):[];
              var i=typeof window.__gtActiveIndex==='function'?window.__gtActiveIndex():0;
              var v=slides[i]&&slides[i].querySelector('video[data-gt-vid]');
              if(v && !v.__gtFailed && v.paused){
                try{v.muted=true;v.play().catch(function(){})}catch(e){}
              }
            }
          }catch(e){}
          // Returning from another app: re-confirm Supabase session without forcing Login flicker.
          try{revalidateAuthSession({timeout:6000,keepLocalWithoutSession:true})}catch(eAuth){}
          // Returning to the tab: quiet refresh — never wipe visible cards with a full remount.
          try{
            window.__loadPostsAt=0;
            var act=document.querySelector('.panel.active');
            var pid=act&&act.id||'';
            if(pid==='panel-feed'||pid==='panel-extended'||pid==='') loadPosts();
            if(pid==='panel-wall'){
              try{refreshWallSection({force:false,quiet:true})}catch(eW){loadNormalFeed(false,{quiet:true})}
            }
            // Explore map is a static cached preview — do not re-fetch on tab focus.
          }catch(e){}
        }
      });
      window.addEventListener('pagehide',function(){try{stopAllMedia()}catch(e){}});
      window.addEventListener('pageshow',function(ev){
        try{
          if(document.body.classList.contains('gt-on')){
            var sc=document.getElementById('gt-scroller');
            var slides=sc?[].slice.call(sc.querySelectorAll('.gt-slide')):[];
            var i=typeof window.__gtActiveIndex==='function'?window.__gtActiveIndex():0;
            var v=slides[i]&&slides[i].querySelector('video[data-gt-vid]');
            if(v && !v.__gtFailed && v.paused){
              try{v.muted=true;v.play().catch(function(){})}catch(e){}
            }
          }
        }catch(e){}
        // bfcache restore (Safari/Telegram): re-sync auth shell from persisted session.
        try{
          if(ev&&ev.persisted) revalidateAuthSession({timeout:6000,keepLocalWithoutSession:true,heavy:false});
          else syncAuthShell();
        }catch(eAuth2){}
      });
    }

    function toast(msg){try{var t=document.getElementById('toast');if(t){t.textContent=msg;t.classList.add('show');setTimeout(function(){t.classList.remove('show')},2800);return}}catch(e){}try{alert(msg)}catch(e2){}}
  
    try{
      window.approveFeature=approveFeature;window.adminPin=adminPin;window.approveRemoveReq=approveRemoveReq;window.dismissFeatureReq=dismissFeatureReq;window.dismissRemoveReq=dismissRemoveReq;window.clearRemoveReqOnly=clearRemoveReqOnly;window.confirmRemovePaid=confirmRemovePaid;window.remindRemovePayment=remindRemovePayment;window.remindPinPayment=remindPinPayment;window.remindRoulettePayment=remindRoulettePayment;window.remindPrintPayment=remindPrintPayment;window.toggleAdminUsers=toggleAdminUsers;window.adminSetUserStatus=adminSetUserStatus;window.likeTask=likeTask;window.openDeleteTask=openDeleteTask;window.confirmDeleteTaskPaid=confirmDeleteTaskPaid;window.openDeleteTaskResp=openDeleteTaskResp;window.confirmDeleteTaskRespPaid=confirmDeleteTaskRespPaid;window.openPrintDirty=openPrintDirty;window.dismissPublicExposureReq=dismissPublicExposureReq;window.compressOldPosts=compressOldPosts;window.doForgot=doForgot;
      window.approveCloudflarePinRequest=approveCloudflarePinRequest;
      window.rejectCloudflareRequest=rejectCloudflareRequest;
      window.approveCloudflarePrintRequest=approveCloudflarePrintRequest;
      window.rejectCloudflarePrintRequest=rejectCloudflarePrintRequest;
      window.markPrintRequestSent=markPrintRequestSent;
      window.approveCoinRequestCustom=approveCoinRequestCustom;
      window.rejectCoinRequestAdmin=rejectCoinRequestAdmin;
      window.setupAdminSections=setupAdminSections;
      window.bindAdminClicks=bindAdminClicks;
      window.doSaveNewPassword=doSaveNewPassword;
      window.doLogout=doLogout;
      window.doLogin=doLogin;
      window.syncAuthShell=syncAuthShell;
      window.openRecoveryUI=openRecoveryUI;
      window.showAuth=showAuth;
    }catch(e){}

/* —— chunk complete: mark app ready and start if light entry already happened —— */
try{
  window.__rsAppChunksReady=1;
  window.__RS_APP_BUILD=window.__RS_APP_BUILD||'202612210448';
  if(window.__rsLightEntered || window.__rsEarlyEntered || (function(){try{return localStorage.getItem('rs_age_ok')==='1'}catch(e){return false}})()){
    setTimeout(function(){ try{ if(typeof window.__rsStartApp==='function') window.__rsStartApp(); }catch(e){} }, 0);
  }
  try{window.__rsTrace && window.__rsTrace('app-chunks-ready', 10)}catch(e){}
}catch(e){}
