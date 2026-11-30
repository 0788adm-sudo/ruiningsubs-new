/* Ruinexpose app chunk 4/7 build 202611300015 */
    function retryGoonTokSlide(id){
      id=String(id||'');
      var box=document.getElementById('gt-scroller');
      if(!box||!id)return;
      var slide=box.querySelector('.gt-slide[data-gid="'+id.replace(/"/g,'')+'"]');
      if(!slide)return;
      try{
        // Clear soft health so the clip can arm again.
        var hm=loadVideoHealth();
        if(hm&&hm[id]&&(hm[id].soft||hm[id].status==='needs_opt')){ delete hm[id]; saveVideoHealth(hm); }
        if(window.__gtSoftCooldown) delete window.__gtSoftCooldown[id];
        slide.removeAttribute('data-gt-error');
        var err=slide.querySelector('.gt-err'); if(err) err.hidden=true;
        slide.querySelectorAll('video[data-gt-vid]').forEach(function(v){
          try{clearTimeout(v.__gtTimer)}catch(e){}
          try{clearTimeout(v.__gtWarmTimer)}catch(e){}
          try{clearTimeout(v.__gtLoadGuard)}catch(e){}
          try{clearTimeout(v.__gtLoadUiTimer)}catch(e){}
          try{clearTimeout(v.__gtWaitTimer)}catch(e){}
          try{clearTimeout(v.__gtLoadMaxTimer)}catch(e){}
          v.__gtArmGen=(v.__gtArmGen||0)+1;
          v.__gtFailed=0;
          try{v.removeAttribute('src');v.load()}catch(e){}
          try{
            if(typeof window.__gtWindowVideos==='function' && typeof window.__gtActiveIndex==='function'){
              window.__gtWindowVideos(window.__gtActiveIndex());
            }else{
              // Force re-arm as active
              v.setAttribute('src', publicMediaUrl(v.getAttribute('data-src')||''));
              v.muted=true; v.play().catch(function(){});
            }
          }catch(e){}
        });
      }catch(e){}
    }
    window.retryGoonTokSlide=retryGoonTokSlide;
    function silentlyDropGoonTokSlide(id, reason){
      id=String(id||'');
      if(!id)return;
      // Soft timeouts / autoplay blocks must NOT remove slides — that made the
      // feed jump to "random" posts while the user was swiping.
      var why=String(reason||'playback_fail');
      if(/load_timeout|warm_|play_reject|autoplay_blocked|probe_timeout|preflight_|play_error/.test(why)){
        softFailGoonTokSlide(id, why);
        return;
      }
      if(window.__gtDropping && window.__gtDropping[id])return;
      window.__gtDropping=window.__gtDropping||{};
      window.__gtDropping[id]=1;
      markVideoBroken(id, why);
      var box=document.getElementById('gt-scroller');
      if(!box){delete window.__gtDropping[id];return}
      var slide=box.querySelector('.gt-slide[data-gid="'+id.replace(/"/g,'')+'"]');
      if(!slide){delete window.__gtDropping[id];return}
      try{
        var slides=[].slice.call(box.querySelectorAll('.gt-slide'));
        var idx=slides.indexOf(slide);
        var h=box.clientHeight||1;
        var activeIdx=Math.round((box.scrollTop||0)/h);
        var wasActive=idx===activeIdx || Math.abs(idx-activeIdx)<1;
        slide.querySelectorAll('video').forEach(function(v){
          try{clearTimeout(v.__gtTimer)}catch(e){}
          try{v.pause()}catch(e){}
          try{v.removeAttribute('src');v.load()}catch(e){}
        });
        slide.remove();
        box.setAttribute('data-gt-sig','');
        window.__gtSoftCooldown=window.__gtSoftCooldown||{};
        window.__gtSoftCooldown[id]=Date.now()+GT_SOFT_RETRY_MS;
        var remaining=[].slice.call(box.querySelectorAll('.gt-slide'));
        if(wasActive){
          if(remaining.length){
            var nextIdx=Math.min(Math.max(0,idx), remaining.length-1);
            try{
              remaining[nextIdx].scrollIntoView({block:'start',inline:'nearest'});
              box.scrollTop=nextIdx*(box.clientHeight||h);
            }catch(e){}
          }else{
            box.innerHTML='<div class="gt-empty">Finding playable videos…<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="refillGoonTokPlayable(true)">Retry</button></div>';
          }
        }
        try{bindGoonTok({preservePlay:!wasActive})}catch(e){}
        try{refillGoonTokPlayable(false)}catch(e){}
      }finally{
        setTimeout(function(){try{delete window.__gtDropping[id]}catch(e){}},400);
      }
    }
    async function refillGoonTokPlayable(forceFetch){
      if(window.__gtRefilling){
        window.__gtRefillAgain=!!(window.__gtRefillAgain||forceFetch);
        return;
      }
      window.__gtRefilling=true;
      try{
        var box=document.getElementById('gt-scroller');
        if(!box)return;
        try{pruneBrokenGoonTokSlides()}catch(e){}
        var have=gtVisibleIds();
        if(have.length>=GT_TARGET && !forceFetch)return;
        if(forceFetch || have.length<Math.min(12, GT_TARGET)){
          try{
            // Only clear the fetch lock when explicitly forced — quiet refills reuse the coalescer.
            if(forceFetch){ window.__vidFetchAt=0;window.__vidFetchP=null; }
            await fetchVideoPosts();
          }catch(e){
            try{
              await fetchCfFeed('video', 50).then(function(cf){
                (cf||[]).forEach(function(row){try{mergeVideoRow(row)}catch(e2){}});
              });
            }catch(e3){}
          }
        }
        have=gtVisibleIds();
        var pool=goontokCandidatePool();
        var present={};have.forEach(function(id){present[id]=1});
        var soft=window.__gtSoftCooldown||{};
        var now=Date.now();
        var added=0;
        // Mount the full catalog page immediately (TikTok). Hard failures drop live via armVideo.
        for(var i=0;i<pool.length && have.length+added<GT_TARGET;i++){
          var p=pool[i];
          var id=String(p.id);
          if(present[id])continue;
          if(isVideoHiddenFromGoonTok(id))continue;
          if(soft[id] && now<soft[id]) continue;
          var media=goontokPrimaryVideo(p);
          if(!media||!media.src||!isVideoUrl(media.src))continue;
          var html=goontokSlideHtml(p);
          if(!html)continue;
          if(box.querySelector('.gt-empty')) box.innerHTML='';
          box.insertAdjacentHTML('beforeend', html);
          present[id]=1;added++;
        }
        if(added){
          box.setAttribute('data-gt-sig','');
          bindGoonTok({preservePlay:true});
        }else if(!gtVisibleIds().length){
          box.innerHTML='<div class="gt-empty">No playable videos right now. Try again soon.</div>';
        }
      }finally{
        window.__gtRefilling=false;
        if(window.__gtRefillAgain){
          window.__gtRefillAgain=false;
          setTimeout(function(){refillGoonTokPlayable(false).catch(function(){})},0);
        }
      }
    }
    function pruneBrokenGoonTokSlides(){
      if(window.__gtPruning)return 0;
      window.__gtPruning=1;
      var box=document.getElementById('gt-scroller');
      if(!box){window.__gtPruning=0;return 0}
      var dropIds=[];
      [].slice.call(box.querySelectorAll('.gt-slide[data-gid]')).forEach(function(sl){
        var id=sl.getAttribute('data-gid');
        if(!id)return;
        if(isVideoHiddenFromGoonTok(id)){ dropIds.push(id); return; }
        try{
          var v=sl.querySelector('video[data-gt-vid]');
          var src=v&&(v.getAttribute('data-src')||v.getAttribute('src'));
          if(!src || (typeof isVideoUrl==='function' && !isVideoUrl(src))) dropIds.push(id);
        }catch(e){}
      });
      // Remove DOM nodes in one pass — avoid re-entrant bind/refill per slide.
      dropIds.forEach(function(id){
        try{
          markVideoBroken(id, 'prune_broken');
          var slide=box.querySelector('.gt-slide[data-gid="'+String(id).replace(/"/g,'')+'"]');
          if(!slide)return;
          slide.querySelectorAll('video').forEach(function(v){
            try{v.pause()}catch(e){}
            try{v.removeAttribute('src');v.load()}catch(e){}
          });
          slide.remove();
        }catch(e){}
      });
      if(dropIds.length){
        try{box.setAttribute('data-gt-sig','')}catch(e){}
        if(!box.querySelector('.gt-slide')){
          box.innerHTML='<div class="gt-empty">Finding playable videos…</div>';
        }
      }
      window.__gtPruning=0;
      return dropIds.length;
    }
    window.pruneBrokenGoonTokSlides=pruneBrokenGoonTokSlides;
    window.silentlyDropGoonTokSlide=silentlyDropGoonTokSlide;
    window.refillGoonTokPlayable=refillGoonTokPlayable;
    window.__gtSound=false;
    function toggleGtSound(){window.__gtSound=!window.__gtSound}
    window.toggleGtSound=toggleGtSound;
    function gtAlbumMove(btn,dir){
      try{
        var slide=btn&&btn.closest?btn.closest('.gt-slide'):null;
        var alb=slide&&slide.querySelector('.gt-album');
        if(!alb)return;
        var w=alb.clientWidth||1;
        var current=Math.round(alb.scrollLeft/w);
        var count=alb.querySelectorAll('.gt-media').length;
        var next=Math.max(0,Math.min(count-1,current+(dir||1)));
        alb.scrollTo({left:next*w,behavior:'smooth'});
      }catch(e){}
    }
    window.gtAlbumMove=gtAlbumMove;
    function bindGoonTok(opts){
      opts=opts||{};
      var preservePlay=!!opts.preservePlay;
      var sc=document.getElementById('gt-scroller');
      if(!sc||typeof sc.addEventListener!=='function')return;
      if(window.__gtObs){try{window.__gtObs.disconnect()}catch(e){}}
      if(window.__gtIO){try{window.__gtIO.disconnect()}catch(e){}}
      if(!sc.__gtMoreBound){
        sc.__gtMoreBound=1;
        sc.addEventListener('scroll', function(){
          try{
            var nearEnd=(sc.scrollTop+sc.clientHeight)>=(sc.scrollHeight-sc.clientHeight*1.6);
            if(nearEnd) loadMoreGoonTok();
          }catch(e){}
        }, {passive:true});
      }
      try{pruneBrokenGoonTokSlides()}catch(e){}
      var slides=[].slice.call(sc.querySelectorAll('.gt-slide'));
      if(!slides.length)return;
      window.__gtBound=1;
      try{
        var h=sc.clientHeight||(window.innerHeight-82);
        sc.style.setProperty('--gt-h',h+'px');
        slides.forEach(function(sl){sl.style.height=h+'px';sl.style.minHeight=h+'px';sl.style.maxHeight=h+'px'});
      }catch(e){}
      function postersOf(v){
        try{return v.parentElement?v.parentElement.querySelectorAll('.gt-poster'):[]}catch(e){return []}
      }
      function showPoster(v){
        try{
          postersOf(v).forEach(function(pst){pst.classList.remove('gt-hide');pst.style.display='';});
          v.classList.remove('gt-on');
        }catch(e){}
      }
      function hidePoster(v){
        try{
          postersOf(v).forEach(function(pst){pst.classList.add('gt-hide');pst.style.display='none'});
          v.classList.add('gt-on');
        }catch(e){}
      }
      function slideShell(v){
        try{return v.closest?v.closest('.gt-slide'):null}catch(e){return null}
      }
      function setLoad(v, on){
        try{
          var sl=slideShell(v); if(!sl)return;
          var el=sl.querySelector('.gt-load'); if(!el)return;
          try{clearTimeout(v.__gtLoadUiTimer)}catch(e){}
          try{clearTimeout(v.__gtLoadMaxTimer)}catch(e){}
          if(!on){ el.hidden=true; return; }
          // Delay chip so fast muted autoplay never flashes Loading… over the poster.
          // Cap visible time so it never sticks forever (Safari / broken CF).
          el.hidden=true;
          var err=sl.querySelector('.gt-err'); if(err) err.hidden=true;
          v.__gtLoadUiTimer=setTimeout(function(){
            try{
              if(v.__gtFailed || (!v.paused && v.readyState>=2)){ el.hidden=true; return; }
              el.hidden=false;
              v.__gtLoadUiTimer=setTimeout(function(){
                try{ if(el) el.hidden=true; }catch(e){}
              }, GT_LOAD_UI_MS);
            }catch(e){}
          }, 280);
          // Absolute safety: Loading… must never remain visible indefinitely.
          v.__gtLoadMaxTimer=setTimeout(function(){
            try{ if(el) el.hidden=true; }catch(e){}
          }, GT_LOAD_MAX_MS);
        }catch(e){}
      }
      function clearSlideError(v){
        try{
          v.__gtFailed=0;
          var sl=slideShell(v); if(!sl)return;
          sl.removeAttribute('data-gt-error');
          var err=sl.querySelector('.gt-err'); if(err) err.hidden=true;
        }catch(e){}
      }
      function clearGtVideoTimers(v){
        if(!v)return;
        try{clearTimeout(v.__gtTimer)}catch(e){}
        try{clearTimeout(v.__gtWarmTimer)}catch(e){}
        try{clearTimeout(v.__gtLoadGuard)}catch(e){}
        try{clearTimeout(v.__gtLoadUiTimer)}catch(e){}
        try{clearTimeout(v.__gtWaitTimer)}catch(e){}
        try{clearTimeout(v.__gtLoadMaxTimer)}catch(e){}
      }
      function detachVideo(v){
        // Pause far slides but KEEP the element mounted. Only drop the network buffer
        // for slides far from the viewport to save memory — never remove the slide node.
        if(!v)return;
        // Invalidate any pending warm/load/play callbacks for this element.
        v.__gtArmGen=(v.__gtArmGen||0)+1;
        try{v.pause()}catch(e){}
        clearGtVideoTimers(v);
        setLoad(v,false);
        showPoster(v);
      }
      function unloadFarVideo(v){
        detachVideo(v);
        try{
          if(v.getAttribute('src')){
            v.removeAttribute('src');
            v.removeAttribute('srcObject');
            v.load();
          }
        }catch(e){}
      }
      function slideIdOf(v){
        try{return v.getAttribute('data-gid')||(v.closest&&v.closest('.gt-slide')&&v.closest('.gt-slide').getAttribute('data-gid'))||''}catch(e){return ''}
      }
      function failVideo(v, reason){
        var id=slideIdOf(v);
        if(!id)return;
        if(v.__gtFailed)return;
        v.__gtFailed=1;
        v.__gtArmGen=(v.__gtArmGen||0)+1;
        clearGtVideoTimers(v);
        setLoad(v,false);
        showPoster(v);
        // Soft stalls keep the slide (Retry). Hard media errors leave the feed.
        showGoonTokSlideError(id, reason||'error');
      }
      function ensurePosterFromFrame(v, src){
        try{
          var sl=slideShell(v);
          var hasImg=sl&&sl.querySelector('img.gt-poster');
          if(hasImg&&hasImg.getAttribute('src')) return;
          var data=capturePosterFromVideoEl(v, src);
          if(data){
            applyPosterToGtSlide(sl, data);
            // Controlled durable recovery for old posts missing vthumb (no full download).
            try{maybePersistPosterFromActivePlayer(v, src)}catch(e2){}
          }
        }catch(e){}
      }
      function armVideo(v, play){
        if(!v)return;
        var s=publicMediaUrl(v.getAttribute('data-src')||'');
        if(s && v.getAttribute('data-src')!==s) v.setAttribute('data-src',s);
        if(!s){failVideo(v,'no_src');return}
        // Safari cannot play WebM — fail fast with Retry (no endless Loading…).
        if(play && typeof isSafariLikeBrowser==='function' && isSafariLikeBrowser() && isSafariIncompatibleVideoUrl(s)){
          setLoad(v,false);
          showPoster(v);
          failVideo(v,'incompatible_codec');
          try{enqueueVideoOptimize(slideIdOf(v),'safari_webm')}catch(e){}
          return;
        }
        var sid=slideIdOf(v);
        if(sid&&isVideoHiddenFromGoonTok(sid)){failVideo(v,'known_broken');return}
        // Soft-fail cooldown: no automatic re-arm. Manual Retry clears __gtSoftCooldown first.
        if(sid && window.__gtSoftCooldown && window.__gtSoftCooldown[sid]){
          if(Date.now()<window.__gtSoftCooldown[sid]){
            try{v.pause()}catch(e){}
            setLoad(v,false);
            showPoster(v);
            return;
          }
          try{delete window.__gtSoftCooldown[sid]}catch(e){}
        }
        // Soft-failed slides stay failed until Retry (or cooldown expiry above).
        if(v.__gtFailed){
          if(!play){
            try{v.pause()}catch(e){}
            setLoad(v,false);
            showPoster(v);
            return;
          }
          // Active slide after cooldown expiry: allow one clean re-arm.
          clearSlideError(v);
        }else if(play){
          clearSlideError(v);
        }
        var needSet=v.getAttribute('src')!==s;
        // Already playing stably — never flash Loading / restart the same clip.
        if(play && !needSet && !v.__gtFailed && !v.paused && v.readyState>=2){
          hidePoster(v);
          setLoad(v,false);
          return;
        }
        // Active slide already buffered while paused — play immediately (TikTok feel).
        if(play && !needSet && !v.__gtFailed && v.readyState>=2){
          setLoad(v,false);
          try{
            v.muted=!(window.__gtSound && window.__gtSoundUnlocked);
            var readyPlay=v.play();
            if(readyPlay&&readyPlay.then){
              readyPlay.then(function(){
                if(v.__gtFailed||!v.isConnected) return;
                hidePoster(v);setLoad(v,false);
              }).catch(function(){
                if(v.__gtFailed||!v.isConnected) return;
                v.muted=true;
                v.play().then(function(){if(!v.__gtFailed&&v.isConnected) hidePoster(v)}).catch(function(){if(v.isConnected) showPoster(v)});
              });
            }else hidePoster(v);
          }catch(e){showPoster(v)}
          return;
        }
        // Neighbor already buffered — keep poster, do not restart warm timers.
        if(!play && !needSet && v.readyState>=2 && !v.__gtFailed){
          try{v.pause()}catch(e){}
          showPoster(v);
          setLoad(v,false);
          return;
        }
        // New arm generation — stale timers/promises from a prior arm must no-op.
        clearGtVideoTimers(v);
        v.__gtArmGen=(v.__gtArmGen||0)+1;
        var armGen=v.__gtArmGen;
        function gtAlive(){
          try{
            if(!v||!v.isConnected) return false;
            if(v.__gtFailed) return false;
            if((v.__gtArmGen||0)!==armGen) return false;
            return true;
          }catch(e){return false}
        }
        if(needSet){
          try{v.preload=play?'auto':'metadata'}catch(e){}
          try{v.src=s}catch(e){}
        }
        v.playsInline=true;
        v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
        // First clip of a session starts muted (browser autoplay policy). After the
        // user unmutes, keep that preference across swipes — never force-reset sound.
        if(typeof window.__gtSound!=='boolean') window.__gtSound=false;
        if(play && !window.__gtSoundUnlocked){
          v.muted=true; v.defaultMuted=true; window.__gtSound=false;
        }else{
          v.muted=!window.__gtSound;
          v.defaultMuted=!window.__gtSound;
        }
        v.autoplay=!!play;
        v.loop=true;
        // TikTok-style: poster always under; Loading chip is brief only.
        showPoster(v);
        if(play){
          setLoad(v,true);
        }
        v.onplaying=function(){
          if(!gtAlive()) return;
          ensurePosterFromFrame(v, s);
          hidePoster(v);
          setLoad(v,false);
          clearSlideError(v);
          clearGtVideoTimers(v);
          var id=slideIdOf(v);
          if(id) markVideoPlayable(id, s);
        };
        v.onwaiting=function(){
          // Don't flash Loading on every buffer hitch — only if stalled >700ms.
          if(!(play && v.paused===false)) return;
          if(!gtAlive()) return;
          try{clearTimeout(v.__gtWaitTimer)}catch(e){}
          v.__gtWaitTimer=setTimeout(function(){
            if(!gtAlive()||v.paused) return;
            if(v.readyState<3) setLoad(v,true);
          }, 700);
        };
        v.oncanplay=function(){
          if(!gtAlive()) return;
          ensurePosterFromFrame(v, s);
          if(play){
            setLoad(v,false);
            if(v.paused) tryPlay();
            else hidePoster(v);
          }
        };
        v.onloadeddata=function(){
          if(!gtAlive()) return;
          ensurePosterFromFrame(v, s);
          if(!play){ showPoster(v); return; }
          setLoad(v,false);
          if(!v.paused) hidePoster(v);
          else tryPlay();
        };
        v.onerror=function(){
          if((v.__gtArmGen||0)!==armGen) return;
          failVideo(v,'media_error');
        };
        if(!play){
          try{v.pause()}catch(e){}
          setLoad(v,false);
          // Warm neighbor: keep poster. Do NOT drop solely for readyState===0 —
          // that remount loop caused endless Loading… on slow mobile networks.
          v.__gtWarmTimer=setTimeout(function(){
            if(!gtAlive())return;
            if(v.error){failVideo(v,'warm_error');return}
            if(v.readyState>=2 && (v.videoWidth>0 || v.duration>0)){
              var wid=slideIdOf(v);
              if(wid) markVideoPlayable(wid, s);
              ensurePosterFromFrame(v, s);
              showPoster(v);
              return;
            }
            // Still buffering — leave poster up; arm again when user swipes to it.
            showPoster(v);
            setLoad(v,false);
          }, GT_PROBE_MS);
          return;
        }
        // Hard timeout: skip unplayable Cloudflare media and auto-advance.
        v.__gtTimer=setTimeout(function(){
          if(!gtAlive())return;
          if(v.error){failVideo(v,'play_error');return}
          if(!v.paused && v.readyState>=2){ setLoad(v,false); return; }
          if(v.readyState>=2 && (v.videoWidth>0 || v.duration>0)){
            setLoad(v,false);
            ensurePosterFromFrame(v, s);
            tryPlay();
            var okId=slideIdOf(v);
            if(okId) markVideoPlayable(okId, s);
            return;
          }
          try{v.load()}catch(e){}
          tryPlay();
          v.__gtLoadGuard=setTimeout(function(){
            if(!gtAlive())return;
            if(!v.paused && v.readyState>=2){ setLoad(v,false); return; }
            if(v.readyState>=2 && (v.videoWidth>0 || v.duration>0)){
              setLoad(v,false); tryPlay(); return;
            }
            failVideo(v,'load_timeout');
          }, 2800);
        }, GT_LOAD_TIMEOUT_MS);
        var tryPlay=function(){
          if(!gtAlive())return;
          // Honor user unmute; fall back to muted only when autoplay rejects.
          try{
            if(window.__gtSound && window.__gtSoundUnlocked){ v.muted=false; v.defaultMuted=false; }
            else { v.muted=true; v.defaultMuted=true; }
          }catch(e){}
          var p=v.play();
          if(p&&p.then){
            p.then(function(){
              if(!gtAlive())return;
              ensurePosterFromFrame(v, s);
              hidePoster(v);
              setLoad(v,false);
              var id=slideIdOf(v);
              if(id) markVideoPlayable(id, s);
            }).catch(function(){
              if(!gtAlive())return;
              v.muted=true; v.defaultMuted=true;
              v.play().then(function(){
                if(!gtAlive())return;
                ensurePosterFromFrame(v, s);
                hidePoster(v);
                setLoad(v,false);
                var id=slideIdOf(v);
                if(id) markVideoPlayable(id, s);
              }).catch(function(){
                if(!gtAlive())return;
                setLoad(v,false);
                if(v.error){
                  failVideo(v, 'media_error');
                  return;
                }
                // Decoded but blocked / slow — keep slide with Retry, do NOT remove it.
                ensurePosterFromFrame(v, s);
                showPoster(v);
                setTimeout(function(){
                  if(!gtAlive()||!v.paused)return;
                  v.muted=true;
                  var r=v.play();
                  if(r&&r.then) r.catch(function(){ if(gtAlive()) failVideo(v,'autoplay_blocked'); });
                }, 500);
              });
            });
          }else{
            ensurePosterFromFrame(v, s);
            if(!v.paused) hidePoster(v); else showPoster(v);
          }
        };
        // Kick autoplay ASAP (TikTok feel).
        tryPlay();
        if(v.readyState<2){
          var once=function(){
            v.removeEventListener('loadeddata',once);
            if(!gtAlive())return;
            tryPlay();
          };
          v.addEventListener('loadeddata',once);
          setTimeout(function(){ if(gtAlive()) tryPlay(); },180);
        }
      }
      function activeIndex(){
        var top=sc.scrollTop||0;
        var h=sc.clientHeight||1;
        var i=Math.round(top/h);
        if(i<0)i=0; if(i>=slides.length)i=slides.length-1;
        return i;
      }
      function windowVideos(playIdx){
        var i=playIdx;
        slides.forEach(function(sl,n){
          var vids=sl.querySelectorAll('video[data-gt-vid]');
          var dist=Math.abs(n-i);
          if(n===i){
            // Visible: preload=auto so first frame starts quickly (single active player).
            vids.forEach(function(v){
              try{v.preload='auto'}catch(e){}
              armVideo(v,true);
            });
          } else if(n===i+1){
            // Next only: limited metadata warm — never compete with full 15MB downloads.
            vids.forEach(function(v){
              try{v.preload='metadata'}catch(e){}
              armVideo(v,false);
            });
          } else {
            // Prev + far: no download. Keep poster so swipe never hits black.
            vids.forEach(function(v){
              try{v.preload='none'}catch(e){}
              unloadFarVideo(v);
              showPoster(v);
            });
          }
        });
      }
      window.__gtWindowVideos=windowVideos;
      window.__gtActiveIndex=activeIndex;
      var last=-1;
      var scrollTO=null;
      function onScroll(){
        if(scrollTO)return;
        scrollTO=requestAnimationFrame(function(){
          scrollTO=null;
          var i=activeIndex();
          if(i===last)return;
          last=i;
          windowVideos(i);
          try{
            var id=slides[i]&&slides[i].getAttribute('data-gid');
            if(id&&typeof bumpViews==='function')bumpViews(id,1);
          }catch(e){}
        });
      }
      if(window.__gtScroll){try{sc.removeEventListener('scroll',window.__gtScroll)}catch(e){}}
      window.__gtScroll=onScroll;
      sc.addEventListener('scroll',onScroll,{passive:true});
      // IntersectionObserver backup for snap precision on iOS
      if(window.IntersectionObserver){
        window.__gtIO=new IntersectionObserver(function(entries){
          var best=null,bestRatio=0;
          entries.forEach(function(en){
            if(en.isIntersecting && en.intersectionRatio>bestRatio){
              best=en.target;bestRatio=en.intersectionRatio;
            }
          });
          if(!best)return;
          var i=slides.indexOf(best);
          if(i<0||i===last)return;
          last=i;
          windowVideos(i);
        },{root:sc,threshold:[0.55,0.7,0.85]});
        slides.forEach(function(sl){window.__gtIO.observe(sl)});
      }
      var idx=activeIndex();
      if(preservePlay && typeof window.__gtLastIdx==='number' && window.__gtLastIdx===idx){
        // Same active slide already armed — only warm new neighbors if needed.
        last=idx;
        windowVideos(idx);
      }else{
        last=-1;
        windowVideos(idx);
        last=idx;
      }
      window.__gtLastIdx=last;
      if(!sc.__gtTap){
        sc.__gtTap=1;
        sc.addEventListener('click',function(ev){
          if(ev.target&&ev.target.closest&&ev.target.closest('.gt-rail,.gt-meta,.gt-top,.gt-keep'))return;
          var slide=ev.target.closest?ev.target.closest('.gt-slide'):null;
          if(!slide)return;
          slide.querySelectorAll('video[data-gt-vid]').forEach(function(v){
            try{
              if(v.__gtFailed)return;
              if(v.paused){
                armVideo(v,true);
              }else{
                window.__gtSound=!window.__gtSound;
                window.__gtSoundUnlocked=true;
                v.muted=!window.__gtSound;
                v.defaultMuted=v.muted;
                v.play().catch(function(){});
              }
            }catch(e){}
          });
        });
      }
    }

    /* —— Background optimize queue (client-side, rate-limited; never deletes posts) —— */
    function findPostAnywhere(id){
      id=String(id||'');
      if(typeof isDeletedId==='function' && isDeletedId(id)) return null;
      var pools=[window.__videoCache||[],posts||[],normalFeedPosts||[]];
      try{pools.push(JSON.parse(localStorage.getItem('rs_videos')||'[]')||[])}catch(e){}
      for(var i=0;i<pools.length;i++){
        for(var j=0;j<(pools[i]||[]).length;j++){
          if(String(pools[i][j]&&pools[i][j].id)===id) return pools[i][j];
        }
      }
      return null;
    }
    function canRunVideoOptimizeNow(){
      try{
        if(document.hidden)return false;
        var c=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
        if(c){
          if(c.saveData)return false;
          if(c.effectiveType && /^(slow-2g|2g)$/i.test(c.effectiveType))return false;
        }
      }catch(e){}
      // At most one optimize every 3 minutes on this device
      try{
        var last=Number(localStorage.getItem('rs_video_opt_last')||0)||0;
        if(Date.now()-last<3*60*1000)return false;
      }catch(e){}
      return true;
    }
    function scheduleVideoOptimizeWorker(){
      if(window.__gtOptTimer)return;
      window.__gtOptTimer=setTimeout(function(){
        window.__gtOptTimer=null;
        runVideoOptimizeWorker().catch(function(){});
      }, 2500);
    }
    async function runVideoOptimizeWorker(){
      if(window.__gtOptRunning)return;
      // Never steal the UI while the user is publishing a video, or while Random Cam is open.
      // Also never compete with an active GoonTok / Wall player for bandwidth.
      try{
        if(window.__publishingVideo)return;
        if(document.body.classList.contains('rc-on'))return;
        var act=document.querySelector('.panel.active');
        if(act&&(act.id==='panel-randomcam'||act.id==='panel-map'||act.id==='panel-video-composer'))return;
        var busyVid=document.querySelector('#gt-scroller video[data-gt-vid][src], .lazy-video[data-lv-active="1"] video[src]');
        if(busyVid && !busyVid.paused && busyVid.readyState<3) return;
        if(document.body.classList.contains('gt-on')){
          // During GoonTok viewing, only remux when the active clip is already playing stably.
          var activeGt=document.querySelector('#gt-scroller .gt-slide video[data-gt-vid].gt-on');
          if(activeGt && (activeGt.paused || activeGt.readyState<2)) return;
        }
      }catch(e){}
      if(!canRunVideoOptimizeNow())return;
      var q=loadOptQueue();
      if(!q.length)return;
      var job=q.shift();
      saveOptQueue(q);
      if(!job||!job.id)return;
      var post=findPostAnywhere(job.id);
      if(!post)return;
      var health=videoHealthOf(job.id)||{};
      if(health.optimized||parseOptTag(post.tags)||post.optimized_url){
        markVideoHealth(job.id,'playable',{optimized:health.optimized||post.optimized_url||parseOptTag(post.tags)});
        return;
      }
      // Prefer original media for repair even if currently hidden from GoonTok as broken
      var src=post.media_url||post.video||parseOptTag(post.tags)||post.optimized_url||'';
      if(!src||!isVideoUrl(src))return;
      // fetch() needs Worker (CORS). Element playback uses R2 (Range). Probe both carefully.
      var fetchSrc=typeof fetchableMediaUrl==='function'?fetchableMediaUrl(src):src;
      var playSrc=typeof publicMediaUrl==='function'?publicMediaUrl(src):src;
      // Light existence probe via Range on R2 — never full download for probing
      var cl=0;
      try{
        var hr=await fetch(playSrc,{method:'GET',headers:{Range:'bytes=0-0'},mode:'cors',cache:'force-cache'}).catch(function(){return null});
        if(!hr || !(hr.ok||hr.status===206)){
          // R2 has no CORS → browser fetch fails. Fall back to Worker GET (full OK, no Range).
          hr=await fetch(fetchSrc,{method:'GET',headers:{Range:'bytes=0-0'},mode:'cors',cache:'force-cache'});
        }
        if(!(hr.ok||hr.status===206)){
          markVideoBroken(job.id,'origin_missing',playSrc);
          return;
        }
        var cr=hr.headers.get('Content-Range')||'';
        var m=/\/(\d+)$/.exec(cr);
        if(m) cl=Number(m[1])||0;
        if(!cl){
          var clHdr=hr.headers.get('Content-Length');
          if(clHdr) cl=Number(clHdr)||0;
        }
      }catch(e){
        markVideoNeedsOpt(job.id,'probe_network');
        return;
      }
      // Skip huge files on-device (cost/battery). Keep queued as needs_opt for later/server.
      if(cl && cl>35*1024*1024){
        markVideoNeedsOpt(job.id,'too_large_'+Math.round(cl/1024/1024)+'mb');
        return;
      }
      window.__gtOptRunning=true;
      try{
        localStorage.setItem('rs_video_opt_last',String(Date.now()));
      }catch(e){}
      try{
        var blob=await fetch(fetchSrc,{mode:'cors',cache:'force-cache'}).then(function(r){
          if(!r.ok)throw new Error('fetch '+r.status);
          return r.blob();
        });
        if(!blob||blob.size<1000){markVideoBroken(job.id,'empty_blob',src);return}
        var file=new File([blob],'src_'+job.id+'.mp4',{type:blob.type||'video/mp4'});
        var out=file;
        // Silent: background repair must not open the user-facing upload modal.
        try{if(typeof compressVideoForUpload==='function') out=await compressVideoForUpload(file,{silent:true})}catch(e){}
        // Fast Start remux (moov before mdat) — same as upload path; no recompress.
        try{if(typeof ensureMp4FastStart==='function') out=await ensureMp4FastStart(out,{silent:true})}catch(e){}
        if(!out||out.size<1000){markVideoNeedsOpt(job.id,'compress_fail');return}
        // If compress didn't shrink much and original was already small/playable, just mark needs_opt lightly
        var up=null;
        try{up=await uploadCfFile(out)}catch(e){up=null}
        if(!up){markVideoNeedsOpt(job.id,'upload_fail');return}
        var tags=withOptTag(post.tags||[], up);
        post.tags=tags;
        post.optimized_url=up;
        markVideoHealth(job.id,'playable',{optimized:up,src:up});
        // Persist opt URL via tags (API has no dedicated optimized_url column in feed)
        try{await patchCfPost(job.id,{tags:tags,thumb_url:post.thumb_url||post.poster||''})}catch(e){}
        try{
          // Reflect in local caches without deleting originals
          function bump(arr){
            return (arr||[]).map(function(x){
              if(String(x.id)!==String(job.id))return x;
              x.optimized_url=up;x.tags=tags;return x;
            });
          }
          posts=bump(posts);
          window.__videoCache=bump(window.__videoCache||[]);
          normalFeedPosts=bump(normalFeedPosts||[]);
          try{
            var loc=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
            localStorage.setItem('rs_videos',JSON.stringify(bump(loc).slice(0,60)));
          }catch(e){}
        }catch(e){}
      }catch(e){
        console.warn('optimize worker',e);
        markVideoNeedsOpt(job.id,'opt_exception');
      }finally{
        window.__gtOptRunning=false;
        // Continue queue slowly
        if(loadOptQueue().length) scheduleVideoOptimizeWorker();
      }
    }
    window.scheduleVideoOptimizeWorker=scheduleVideoOptimizeWorker;
    window.runVideoOptimizeWorker=runVideoOptimizeWorker;
    function showAuth(tab, opts){
      tab=tab||'login';
      opts=opts||{};
      // Login UI must render independently of session restore / auth hydrate.
      try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true,unlockBody:true})}catch(eRelAuth){}
      try{
        var authWrap=document.getElementById('auth-wrap');
        var loggedWrap=document.getElementById('logged-wrap');
        if(authWrap) authWrap.style.display='block';
        if(loggedWrap && !isRegistered()) loggedWrap.style.display='none';
      }catch(eShell){}
      var login=document.getElementById('auth-login');
      var reg=document.getElementById('auth-register');
      var forgot=document.getElementById('auth-forgot');
      var newpass=document.getElementById('auth-newpass');
      if(login)login.style.display=tab==='login'?'block':'none';
      if(reg)reg.style.display=tab==='register'?'block':'none';
      if(forgot)forgot.style.display=tab==='forgot'?'block':'none';
      if(newpass)newpass.style.display=tab==='newpass'?'block':'none';
      var tl=document.getElementById('tab-login');
      var tr=document.getElementById('tab-register');
      if(tl)tl.classList.toggle('active',tab==='login'||tab==='forgot');
      if(tr)tr.classList.toggle('active',tab==='register');
      var tabRow=tl?tl.parentElement:null;
      if(tabRow)tabRow.style.display=(tab==='newpass')?'none':'flex';
      // clear status when switching tabs (except when we set a message right after)
      if(tab==='login'||tab==='register'){
        /* keep status if error shown */
      }
      try{
        var authPath=tab==='register'?'/register':(tab==='forgot'?'/login':(tab==='newpass'?'/login':'/login'));
        if(!window.__routing && (location.pathname||'').indexOf('/profile')!==0){
          // Keep shareable auth URLs when auth UI is shown from profile gate.
          if(tab==='login'||tab==='register'){
            history.replaceState({panel:'profile',auth:tab},'',authPath);
          }
        }
      }catch(e){}
      // Never scroll during recovery — scrollTo/forceTop dismisses the iOS keyboard
      // and makes the password fields feel "frozen".
      if(!opts.noScroll && tab!=='newpass' && !window.__rs_recovery){
        try{window.scrollTo(0,0)}catch(e){}
      }
    }

    var normalFeedPosts=[];
    var normalFeedQuery='';

    function isRouletteWallPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('roulette')>=0||tg.indexOf('roulette_task')>=0)return true;
      var blob=(String(p.title||'')+' '+String(p.desc||'')).toLowerCase();
      return blob.indexOf('roulette order')>=0||blob.indexOf('roulette task')>=0;
    }
    // Wall · Tasks: every proof published from Roulette / Dice / Tic-Tac-Toe / Challenges (reuse existing posts).
    function isGameTaskWallPost(p){
      if(!p)return false;
      // Confessions publish into WALL → CONFESSIONS, never the GAMES filter.
      try{
        var tg0=p.tags||[];
        if(typeof tg0==='string'){try{tg0=JSON.parse(tg0)}catch(e){tg0=[]}}
        if(Array.isArray(tg0)){
          tg0=tg0.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
          if(tg0.indexOf('confession')>=0||tg0.indexOf('confessions')>=0||tg0.indexOf('wall_text')>=0||tg0.indexOf('confession_post')>=0) return false;
        }
      }catch(e){}
      try{
        var origin=typeof detectGameOrigin==='function'?detectGameOrigin(p):'';
        if(origin==='roulette'||origin==='dice'||origin==='tic_tac_toe'||origin==='challenges') return true;
      }catch(e){}
      try{if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)) return true}catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('dice')>=0||tg.indexOf('exposure_dice')>=0||tg.indexOf('game_badge_dice')>=0) return true;
      if(tg.indexOf('tic_tac_toe')>=0||tg.indexOf('ttt_challenge')>=0||tg.indexOf('game_badge_ttt')>=0) return true;
      if(tg.indexOf('game_badge_roulette')>=0||tg.indexOf('roulette_task')>=0||tg.indexOf('roulette')>=0) return true;
      if(tg.indexOf('challenge')>=0||tg.indexOf('challenge_proof')>=0||tg.indexOf('game_badge_challenge')>=0) return true;
      if(tg.indexOf('public_task')>=0) return true;
      for(var i=0;i<tg.length;i++){
        if(tg[i].indexOf('game_origin:roulette')===0||tg[i].indexOf('game_origin:dice')===0||tg[i].indexOf('game_origin:tic_tac_toe')===0||tg[i].indexOf('game_origin:challenges')===0) return true;
        if(tg[i].indexOf('game_task:')===0) return true;
      }
      var blob=(String(p.title||'')+' '+String(p.desc||'')).toLowerCase();
      if(blob.indexOf('roulette order')>=0||blob.indexOf('roulette task')>=0) return true;
      if(blob.indexOf('exposure dice')>=0||blob.indexOf('dice challenge')>=0) return true;
      if(blob.indexOf('tic-tac-toe')>=0||blob.indexOf('tic tac toe')>=0||blob.indexOf('triki')>=0) return true;
      return false;
    }
    window.isGameTaskWallPost=isGameTaskWallPost;
    // Unified community feed: discover publications from existing posts records (no copies).
    // Includes Post / Tasks / IDs·PEA / Text / print cases. Timed/Extended exposures stay on the
    // EXTENDED feed only. Excludes GoonTok catalog-only clips and admin pin/print requests.
    function isStoryPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      return tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')}).indexOf('__story__')>=0;
    }
    window.isStoryPost=isStoryPost;
    function isWallUnifiedPost(p){
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p)) return false;
      // Discover types first — games / ID·PEA stay in All Posts even with a timer.
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)) return true;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return true;
      if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)) return true;
      // Pure Extended / timed exposures live in Feed → EXTENDED only.
      if(typeof isWallTimedPost==='function'&&isWallTimedPost(p)) return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('__story__')>=0||tg.indexOf('story_deleted')>=0) return false;
      if(tg.indexOf('print_case')>=0) return true;
      if(tg.indexOf('confession')>=0||tg.indexOf('confessions')>=0||tg.indexOf('wall_text')>=0||tg.indexOf('confession_post')>=0) return true;
      if(tg.indexOf('public_task')>=0||tg.indexOf('challenge')>=0||tg.indexOf('challenge_proof')>=0) return true;
      if(tg.indexOf('dominant')>=0||tg.indexOf('dominants')>=0) return true;
      // Wall-composed / native only — never flood All Posts with GoonTok catalog rows.
      if(typeof isWallNativePost==='function') return !!isWallNativePost(p);
      if(typeof isWallTextPost==='function'&&isWallTextPost(p)) return true;
      if(typeof isWallNormalPost==='function'&&isWallNormalPost(p)) return true;
      return false;
    }
    window.isWallUnifiedPost=isWallUnifiedPost;
    function wallCategoryBadgeHtml(p){
      if(!p)return '';
      try{
        if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
          var pea=String(p.title||'').toLowerCase().indexOf('pea')>=0;
          try{
            var tg0=p.tags||[];
            if(typeof tg0==='string'){try{tg0=JSON.parse(tg0)}catch(e){tg0=[]}}
            if(Array.isArray(tg0)&&(tg0.indexOf('generated_pea')>=0||tg0.indexOf('pea')>=0)) pea=true;
          }catch(e){}
          return pea
            ?'<span class="nf-cat-badge" style="background:#34d399">PEA</span>'
            :'<span class="nf-cat-badge" style="background:#60a5fa">ID</span>';
        }
      }catch(e){}
      try{
        if(typeof gameOriginBadgeHtml==='function'){
          var g=gameOriginBadgeHtml(p);
          if(g) return g;
        }
      }catch(e){}
      try{
        if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)){
          if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)){
            return '<button type="button" class="game-origin-badge" data-open-game-badge="roulette" style="margin-left:6px">🏆 RUIN ROULETTE</button>';
          }
          return '<span class="nf-cat-badge cat-task">TASK</span>';
        }
      }catch(e){}
      try{
        var tg=p.tags||[];
        if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
        if(Array.isArray(tg)){
          tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
          if(tg.indexOf('print_case')>=0||tg.indexOf('print')>=0) return '<span class="nf-cat-badge cat-print">PRINT</span>';
          if(tg.indexOf('public_task')>=0) return '<span class="nf-cat-badge cat-task">TASK</span>';
          if(tg.indexOf('dominant')>=0||tg.indexOf('dominants')>=0){
            return '<span class="nf-cat-badge" style="background:linear-gradient(135deg,#c4b5fd,#e879f9)">DOMINANT</span>';
          }
        }
      }catch(e){}
      try{
        if(typeof isWallTimedPost==='function'&&isWallTimedPost(p)) return '<span class="nf-cat-badge cat-extend">EXTENDED</span>';
      }catch(e){}
      try{
        if((typeof isVideoPost==='function'&&isVideoPost(p))||p._kind==='video') return '<span class="nf-cat-badge cat-video">VIDEO</span>';
      }catch(e){}
      try{
        if(typeof isWallTextPost==='function'&&isWallTextPost(p)) return '<span class="nf-cat-badge cat-text">CONFESSION</span>';
      }catch(e){}
      return '<span class="nf-cat-badge cat-post">POST</span>';
    }
    window.wallCategoryBadgeHtml=wallCategoryBadgeHtml;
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
      imgs=(imgs||[]).filter(function(u){return u&&String(u).trim()&&String(u)!=='null'&&String(u)!=='undefined'});
      var isTextOnly=false;
      try{isTextOnly=typeof isWallTextPost==='function'?isWallTextPost(p):(!imgs.length)}catch(e){isTextOnly=!imgs.length}
      if(isTextOnly) imgs=[];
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
      var safeTitle=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.title||''):(p.title||'');
      var safeDesc=typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.desc||''):(p.desc||'');
      var challengeLine='';
      if(isRouletteCard && safeTitle){
        challengeLine='<div class="normal-feed-post-title" style="font-weight:800;color:#ffb35c;cursor:pointer;margin-bottom:4px" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(safeTitle)+'</div>';
      }
      var titleLine='';
      if(!isRouletteCard && safeTitle){
        titleLine='<div class="normal-feed-post-title'+(isTextOnly?' nf-confession-title':'')+'" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(safeTitle)+'</div>';
      }
      var body=safeDesc?'<div class="normal-feed-post-text'+(isTextOnly?' nf-confession-text':'')+'" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(safeDesc)+'</div>':'';
      if(!body && !media && !challengeLine && !titleLine){
        body='<div class="normal-feed-post-text" style="cursor:pointer" data-nf-act="open" data-nf-id="'+esc(String(p.id))+'">'+esc(safeTitle||'Post')+'</div>';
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
      if(isTextOnly) idPeaClass=(idPeaClass||'')+' nf-confession-card';
      return '<article class="normal-feed-post'+idPeaClass+'" data-pid="'+pid+'" data-normal-post-id="'+pid+'">'
        +'<div class="normal-feed-post-head"><div class="av" style="cursor:pointer" '+(clickable?'onclick="openUser(\''+String(p.user).replace(/'/g,'')+'\')"':'')+'>'+avatarHtml(p.user)+'</div>'
        +'<div class="normal-feed-post-meta" style="flex:1">'+userName+kindBadge+tierBadge+timerChip+'<div class="normal-feed-post-time">'+ago(p.created)+'</div></div></div>'
        +(media||'')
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
        // Secondary destinations moved to Explore — collapse to All.
        if(['trending','following','new','foryou','moment','dominants'].indexOf(f)>=0) f='all';
        if(['all','tasks','id_pea','normal','text'].indexOf(f)<0) f='all';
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
      var allowed=['all','tasks','id_pea','normal','text'];
      if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
      if(f==='extend' || f==='extend_post' || f==='extended' || f==='timed_posts' || f==='timed') f='all';
      if(f==='roulette'||f==='games') f='tasks';
      // Legacy separate ID / PEA (and old combined "generated") → unified chip.
      if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
      // CONFESSIONS = former TEXTS (filter key remains `text`).
      if(f==='confessions'||f==='confession'||f==='texts') f='text';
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
        syncWallPostsIntro(f==='normal');
        syncWallConfessionsComposer(f==='text');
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
        syncWallPostsIntro(wallFilter==='normal');
        syncWallConfessionsComposer(wallFilter==='text');
        syncWallDominantsMode();
      }catch(e){}
    }
    function syncWallPostsIntro(on){
      var el=document.getElementById('wall-posts-intro');
      if(!el) return;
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
    function isWallNormalPost(p){
      // POSTS (permanent): timeless photo/video community posts — not games / ID·PEA / confessions / timed.
      if(!p)return false;
      if(typeof isStoryPost==='function'&&isStoryPost(p))return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p))return false;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p))return false;
      if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p))return false;
      if(isWallTimedPost(p))return false;
      if(isConfessionTaggedPost(p))return false;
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
      // Regular posts = community posts that are not timed / games / ID / PEA / confessions.
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return false;
      if(isWallTimedPost(p)) return false;
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)){
        if(filter==='generated') return true;
        return false;
      }
      if(filter==='generated') return false;
      if(isWallTextPost(p)) return false;
      if(!isWallNativePost(p) && filter!=='generated') return false;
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
        all:'Nothing in All Posts yet. Publish a post, confession, or game proof.',
        normal:'No permanent posts yet.',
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
        var thumbMe=lastMe.thumb||lastMe.thumb_url||lastMe.url||lastMe.media_url||meAvatar||'';
        var isVidMe=typeof isVideoUrl==='function'&&isVideoUrl(thumbMe);
        html+='<button type="button" class="ws-item home-story-self" onclick="openStoryUser(\''+String(me).replace(/\\/g,'\\\\').replace(/'/g,'\\\'')+'\')">'
          +'<div class="ws-ring">'
          +(isVidMe
            ? '<img class="ws-av" loading="lazy" decoding="async" src="'+esc(meAvatar||(typeof feedThumb==='function'?feedThumb(thumbMe,120):thumbMe))+'" alt=""/>'
            : '<img class="ws-av" loading="lazy" decoding="async" src="'+esc(typeof feedThumb==='function'?feedThumb(thumbMe,120):thumbMe)+'" alt=""/>')
          +'<span class="ws-plus-badge" onclick="event.stopPropagation();openAddStory()" title="Add story">+</span>'
          +'</div><div class="ws-name">Your story</div></button>';
      }else{
        html+='<button type="button" class="ws-item home-story-add" onclick="openAddStory()"><div class="ws-ring add">'
          +(meAvatar
            ? '<img class="ws-av" loading="lazy" decoding="async" src="'+esc(meAvatar)+'" alt=""/><span class="ws-plus-badge">+</span>'
            : '<div class="ws-add-ico">+</div>')
          +'</div><div class="ws-name">Your story</div></button>';
      }
      html+=users.map(function(u){
        var items=byUser[u];
        var last=items[items.length-1];
        var isSeen=Number(seen[String(u).toLowerCase()]||0)>=Number(last.at||0);
        var thumb=last.thumb||last.thumb_url||last.url||last.media_url||'';
        var avatar=last.avatar_url||'';
        var isVid=typeof isVideoUrl==='function'&&isVideoUrl(thumb);
        var imgSrc=isVid && avatar ? avatar : (typeof feedThumb==='function'?feedThumb(thumb,120):thumb);
        var label=String(u||'anon');
        if(label.length>11) label=label.slice(0,10)+'…';
        return '<button type="button" class="ws-item" onclick="openStoryUser(\''+String(u).replace(/\\/g,'\\\\').replace(/'/g,'\\\'')+'\')">'
          +'<div class="ws-ring'+(isSeen?' seen':'')+'">'
          +(imgSrc
            ? '<img class="ws-av" loading="lazy" decoding="async" src="'+esc(imgSrc)+'" alt=""/>'
            : '<div class="ws-av-ph">'+esc(String(u||'?').charAt(0).toUpperCase())+'</div>')
          +'</div><div class="ws-name">'+esc(label)+'</div></button>';
      }).join('');
      return html;
    }
    function paintStoriesInto(box, list){
      if(!box)return;
      var pruned=pruneStories(list||[]);
      if(!pruned.length){
        var meA='';
        try{if(currentUser&&currentUser.avatar) meA=String(currentUser.avatar)}catch(e){}
        box.innerHTML='<button type="button" class="ws-item home-story-add" onclick="openAddStory()"><div class="ws-ring add">'
          +(meA?'<img class="ws-av" loading="lazy" src="'+esc(meA)+'" alt=""/><span class="ws-plus-badge">+</span>':'<div class="ws-add-ico">+</div>')
          +'</div><div class="ws-name">Your story</div></button>';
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
        ov.addEventListener('click',function(e){
          if(holding||moved||ov.__skipNextClick){ov.__skipNextClick=0;return}
          if(e.target&&e.target.closest&&e.target.closest('.sv-close,.sv-actions,#story-views-sheet,.sv-head,.sv-overlay-text'))return;
          var mid=ov.clientWidth/2;
          if(e.clientX<mid) storyStep(-1); else storyStep(1);
        });
        ov.addEventListener('pointerdown',function(e){
          if(e.target&&e.target.closest&&e.target.closest('.sv-close,.sv-actions,#story-views-sheet,.sv-head'))return;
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
    window.__storyTimer=null;
    window.__storyViewsSent={};
    window.__storyOverlay={text:'',x:0.5,y:0.55,scale:1};
    function closeStoryViewer(){
      clearTimeout(window.__storyTimer);
      window.__storyPaused=false;
      closeStoryViews();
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
    function storyStep(dir){
      window.__storyIdx+=(dir||1);
      if(window.__storyIdx<0){window.__storyIdx=0;return}
      if(window.__storyIdx>=window.__storyQueue.length){closeStoryViewer();return}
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
    function paintStoryActions(story){
      var box=document.getElementById('sv-actions');
      if(!box||!story)return;
      var liked=!!story.liked;
      var likeN=Number(story.likes||0)||0;
      var viewN=Number(story.views||0)||0;
      var owner=iOwnStory(story);
      var html='';
      html+='<button type="button" class="'+(liked?'on':'')+'" onclick="event.stopPropagation();toggleStoryLike(\''+String(story.id).replace(/'/g,'')+'\')">'+(liked?'♥':'♡')+' '+(likeN||'')+'</button>';
      // Views + Stats are owner-private only (never on Feed thumbnails / other viewers).
      if(owner){
        var viewLabel=(story.views==null && story.views!==0)?'👁 Stats':'👁 '+viewN+' visualizaciones';
        html+='<button type="button" onclick="event.stopPropagation();openStoryViews(\''+String(story.id).replace(/'/g,'')+'\')">'+viewLabel+'</button>';
        html+='<button type="button" class="sv-del" onclick="event.stopPropagation();deleteStoryNow(\''+String(story.id).replace(/'/g,'')+'\')">Delete</button>';
      }
      box.innerHTML=html;
    }
    function paintStoryFrame(){
      clearTimeout(window.__storyTimer);
      window.__storyPaused=false;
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
      try{
        var j=await storyApi('stories_publish',{
          media_url:url,
          url:url,
          thumb_url: okImg?url: (avatar||undefined),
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
      if(!s||!iOwnStory(s)){toast('Only you can see these stats');return}
      clearTimeout(window.__storyTimer);
      window.__storyPaused=true;
      var sh=ensureStoryViewsSheet();
      var list=document.getElementById('svs-list');
      list.innerHTML='<div style="padding:12px;color:#9a9aa3">Loading…</div>';
      sh.classList.add('on');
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
            html+='<div class="svs-row"><span>@'+esc(r.username||'user')+'</span><span style="color:#9a9aa3;font-size:11px">'+(r.viewed_at?esc(new Date(r.viewed_at).toLocaleString()):'')+'</span></div>';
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
        if(el.closest('.modal-bg,.bottom-nav,.nav-row,.feed-float-switch,#feed-float-switch,.gt-rail,.gt-top,.gt-scroller,.gt-slide,.feat-dots,.feat-nav,.feat-prev,.feat-next,.dx-actions,.dx-thumbs,.dx-nav,input,textarea,a,#react-picker,#need-coins-modal,#soft-pay-modal,#boost-modal,#lightbox,.tasks-entry,.wall-filter-bar,.wall-sort-bar,.wall-quick-actions,.wall-filter-chip,.wall-sort-chip,#wall-roulette-cta,#wall-tasks-cta,#wall-confessions-composer,.wall-confessions-composer,.wall-head,#btn-create-normal-post-explore,.entry-ico,.gender-filter,#feed-gender-filter,#feed-gender-row,.gender-btn,.feed-sort-row,.feed-search-wrap'))return false;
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
          // Timed/Extended exposures stay on Feed → EXTENDED; matchesWallFilter excludes them from All Posts.
          // Still merge so other destinations (detail, profile) can resolve the row.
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
        // CRITICAL (normal vs Incognito): CF /feed often returns []. The live feed
        // therefore depends on Supabase posts. The session-bound `sb` client sends
        // Authorization: <user JWT>. A stale/malformed JWT in a normal browser makes
        // EVERY posts query 401/PGRST301 while Incognito (anon key) works.
        // Public feed reads MUST use the anon key directly — never the user session.
        async function fetchPublicSbPosts(extraQs, limit){
          try{
            if(typeof supabaseLikelyDown==='function' && supabaseLikelyDown()) return [];
            var qs='select='+encodeURIComponent(SB_FEED_COLS);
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
        // Fetch a wide first page so Extend can scroll well past 100 live exposures
        // without an artificial 60-post ceiling. Client windowing still paints in chunks.
        window.__feedNetDone=false;
        var cfP=sbQueryTimeout(Promise.resolve(fetchCfFeed('', 160)).catch(function(){return[]}),8000,[]);
        var featP=sbQueryTimeout(Promise.resolve(fetchCfFeed('featured', 20)).catch(function(){return[]}),8000,[]);
        // Anon REST — immune to poison user JWT / auth-lock refresh hangs.
        var timedP=fetchPublicSbPosts(
          'expires_at=gt.'+encodeURIComponent(nowIso)+'&order=expires_at.desc',
          160
        );
        var recentP=fetchPublicSbPosts('order=created_at.desc', 120);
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
