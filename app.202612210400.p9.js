/* Ruinexpose app chunk 10/10 build 202612210400 */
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
  window.__RS_APP_BUILD=window.__RS_APP_BUILD||'202612210400';
  if(window.__rsLightEntered || window.__rsEarlyEntered || (function(){try{return localStorage.getItem('rs_age_ok')==='1'}catch(e){return false}})()){
    setTimeout(function(){ try{ if(typeof window.__rsStartApp==='function') window.__rsStartApp(); }catch(e){} }, 0);
  }
  try{window.__rsTrace && window.__rsTrace('app-chunks-ready', 10)}catch(e){}
}catch(e){}
