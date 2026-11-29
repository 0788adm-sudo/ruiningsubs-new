/* Ruinexpose app chunk 8/8 build 202611291955 */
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
          if(pid==='panel-explore'){ try{renderExploreCommunities()}catch(e){} job=Promise.resolve(loadNormalFeed()); }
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
            if(pid==='panel-wall'||pid==='panel-explore'){
              try{refreshWallSection({force:false,quiet:true})}catch(eW){loadNormalFeed(false,{quiet:true})}
            }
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
  window.__RS_APP_BUILD=window.__RS_APP_BUILD||'202611291955';
  if(window.__rsLightEntered || window.__rsEarlyEntered || (function(){try{return localStorage.getItem('rs_age_ok')==='1'}catch(e){return false}})()){
    setTimeout(function(){ try{ if(typeof window.__rsStartApp==='function') window.__rsStartApp(); }catch(e){} }, 0);
  }
  try{window.__rsTrace && window.__rsTrace('app-chunks-ready', 8)}catch(e){}
}catch(e){}
