#!/usr/bin/env node
'use strict';
/**
 * Print Public redesign — gallery fix + conversion layout.
 * Edits app.js + index.html only. Backend /api/print-submit untouched.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function mustReplace(src, from, to, label) {
  if (src.indexOf(from) < 0) {
    console.error('MISS ·', label);
    console.error(String(from).slice(0, 240));
    process.exit(1);
  }
  if (src.indexOf(from) !== src.lastIndexOf(from)) {
    console.warn('WARN multi ·', label, '— replacing first only');
  }
  return src.replace(from, to);
}

function ok(label) {
  console.log('OK ·', label);
}

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

/* —— 1) Replace printJobCard + loadPrintJobs with robust gallery —— */
var OLD_PRINT_GALLERY = `    function printJobCard(src, poster, p){
      if(!src)return '';
      var clip=src+(src.indexOf('#')>=0?'':'#t=0.4');
      var post=poster?' poster="'+esc(poster)+'"':'';
      p=p||{};
      var views=p.views||p.view_count||0;
      var likes=p.likes||p.likes_count||0;
      var cmts=p.comments_count||p.comment_count||(Array.isArray(p.comments)?p.comments.length:0)||0;
      return '<div style="border-radius:16px;overflow:hidden;border:1px solid #222;margin-bottom:12px;background:#000">'
        +'<div style="aspect-ratio:1/1;position:relative;background:#000">'
        +'<video controls playsinline muted preload="auto" controlslist="nodownload"'+post+' style="width:100%;height:100%;display:block;background:#000;object-fit:cover" src="'+esc(clip)+'"></video></div>'
        +'<div style="display:flex;gap:14px;padding:10px 12px;font-size:12px;font-weight:800;color:#ddd;background:#0c0c10">'
        +'<span>'+esc(String(views))+' views</span>'
        +'<span>'+esc(String(likes))+' likes</span>'
        +'<span>'+esc(String(cmts))+' comments</span></div></div>';
    }
    async function loadPrintJobs(){
      var box=document.getElementById('print-jobs-list');
      if(!box)return;
      try{await fetchVideoPosts()}catch(e){}
      var FORCE_PRINT_IDS=['1b547db1-1fc0-45ff-89ed-ee343b85363d'];
      var list=[];
      try{
        var all=collectVideos()||[];
        function asItem(p){
          if(!p)return null;
          var src=p.video||p.media_url||'';
          try{
            var media=typeof postMediaList==='function'?postMediaList(p):((p.images||[]).concat([p.image,p.video,p.media_url]));
            src=(media||[]).filter(function(u){return typeof isVideoUrl==='function'?isVideoUrl(u):/\\.(mp4|webm|mov)/i.test(String(u||''))})[0]||src;
          }catch(e){}
          return src?{p:p,src:src}:null;
        }
        try{
          (posts||[]).concat(window.__videoCache||[]).concat(window.normalFeedPosts||[]).forEach(function(p){
            var it=asItem(p);
            if(!it)return;
            if(!all.some(function(x){return String(x.p&&x.p.id)===String(p.id)})) all.push(it);
          });
        }catch(e){}
        function blobOf(it){
          var p=it&&it.p||{};
          return [p.title,p.desc,p.description,p.user,p.username,it.src].join(' ').toLowerCase();
        }
        function isErnesto(it){
          return /ernesto/.test(blobOf(it));
        }
        function isPart8(it){
          return /part\\s*#?\\s*8\\b|part#8|parte\\s*8/.test(blobOf(it));
        }
        var byId={};
        all.forEach(function(it){if(it&&it.p&&it.p.id!=null)byId[String(it.p.id)]=it});
        FORCE_PRINT_IDS.forEach(function(id){if(byId[id]&&!isErnesto(byId[id])) list.push(byId[id])});
        all.forEach(function(it){
          if(!it||isErnesto(it))return;
          if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
          if(isPart8(it)) list.push(it);
        });
        if(list.length<2){
          all.forEach(function(it){
            if(list.length>=2)return;
            var u=(it.p&&(it.p.user||it.p.username||it.p.author))||'';
            if(!isMasterSanName(u)||isErnesto(it))return;
            if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
            if(/part\\s*#?\\s*8\\b|part#8/.test(blobOf(it)) || String(it.p&&it.p.id)==='1b547db1-1fc0-45ff-89ed-ee343b85363d') list.push(it);
          });
        }
        list=list.slice(0,2);
      }catch(e){list=[]}
      var html=list.map(function(it){
        var p=it.p||{};
        try{
          var live=(posts||[]).concat(window.__videoCache||[]).find(function(x){return String(x.id)===String(p.id)});
          if(live) p=Object.assign({},p,live);
        }catch(e){}
        var poster='';
        try{poster=videoPosterOf(p,it.src)||''}catch(e){}
        var views=(typeof displayViews==='function')?displayViews(p.views||0):(p.views||0);
        var likes=p.likes||p.likes_count||0;
        var cmts=p.commentCount||p.comments_count||p.comment_count||0;
        return printJobCard(it.src, poster, {views:views,likes:likes,comments_count:cmts});
      }).join('');
      box.innerHTML=html||'<div style="color:#666;font-size:12px;padding:8px 0">No print jobs yet</div>';
      Array.prototype.forEach.call(box.querySelectorAll('video'),function(v){
        v.addEventListener('loadedmetadata',function(){
          try{if(v.currentTime<0.3)v.currentTime=0.4}catch(e){}
        },{once:true});
      });
    }
    window.loadPrintJobs=loadPrintJobs;`;

var NEW_PRINT_GALLERY = `    function printJobNormSrc(src){
      src=String(src||'').trim();
      if(!src)return '';
      // Never use media-fragment seeks (#t=) — hang on moov-at-end MP4s in Chrome/Android.
      src=src.split('#')[0];
      try{if(typeof publicMediaUrl==='function') src=publicMediaUrl(src)||src}catch(e){}
      return src;
    }
    function printJobPauseOthers(except){
      try{
        document.querySelectorAll('#print-jobs-list .pe-job-card.is-playing, #print-jobs-list .pe-job-card[data-pe-active="1"]').forEach(function(card){
          if(except && card===except)return;
          var v=card.querySelector('video.pe-job-video');
          if(v){
            try{v.pause()}catch(e){}
            try{v.removeAttribute('src');v.removeAttribute('srcObject');v.load()}catch(e){}
          }
          card.classList.remove('is-playing');
          card.removeAttribute('data-pe-active');
          var play=card.querySelector('.pe-job-play');
          if(play) play.hidden=false;
          var err=card.querySelector('.pe-job-error');
          if(err) err.hidden=true;
          var poster=card.querySelector('.pe-job-poster');
          if(poster) poster.style.opacity='1';
        });
      }catch(e){}
    }
    function printJobShowError(card, msg){
      if(!card)return;
      var err=card.querySelector('.pe-job-error');
      if(err){
        err.hidden=false;
        var t=err.querySelector('.pe-job-error-text');
        if(t) t.textContent=msg||'Video unavailable';
      }
      var play=card.querySelector('.pe-job-play');
      if(play) play.hidden=false;
      card.classList.remove('is-playing');
    }
    function activatePrintJobVideo(card){
      if(!card)return;
      var raw=card.getAttribute('data-src')||'';
      var src=printJobNormSrc(raw);
      var poster=card.getAttribute('data-poster')||'';
      try{if(typeof publicMediaUrl==='function') poster=publicMediaUrl(poster)||poster}catch(e){}
      if(poster && typeof isVideoUrl==='function' && isVideoUrl(poster)) poster='';
      if(!src || src.indexOf('http')!==0){
        printJobShowError(card, 'Missing video URL');
        return;
      }
      printJobPauseOthers(card);
      card.setAttribute('data-pe-active','1');
      card.classList.add('is-playing');
      var play=card.querySelector('.pe-job-play');
      if(play) play.hidden=true;
      var err=card.querySelector('.pe-job-error');
      if(err) err.hidden=true;
      var v=card.querySelector('video.pe-job-video');
      if(!v){
        v=document.createElement('video');
        v.className='pe-job-video';
        var media=card.querySelector('.pe-job-media');
        if(media) media.appendChild(v);
      }
      v.controls=true;
      v.playsInline=true;
      v.setAttribute('playsinline','');
      v.setAttribute('webkit-playsinline','true');
      v.setAttribute('controlslist','nodownload');
      v.preload='auto';
      v.muted=false;
      v.defaultMuted=false;
      try{v.volume=1}catch(e){}
      if(poster){try{v.poster=poster;v.setAttribute('poster',poster)}catch(e){}}
      try{
        if(v.getAttribute('src')!==src){
          v.src=src;
          v.setAttribute('src',src);
        }
      }catch(e){
        printJobShowError(card, 'Could not attach video');
        return;
      }
      var onErr=function(){
        printJobShowError(card, 'Could not play — tap retry');
      };
      v.onerror=onErr;
      try{v.load()}catch(e){}
      try{
        var p=v.play();
        if(p&&p.then){
          p.then(function(){
            var posterEl=card.querySelector('.pe-job-poster');
            if(posterEl) posterEl.style.opacity='0';
          }).catch(function(){
            // Gesture may still require native controls; keep poster + play visible.
            printJobShowError(card, 'Tap ▶ on the player to start');
            try{v.controls=true}catch(e){}
          });
        }
      }catch(e){onErr()}
    }
    window.activatePrintJobVideo=activatePrintJobVideo;
    function retryPrintJobVideo(btn){
      var card=btn&&btn.closest?btn.closest('.pe-job-card'):null;
      if(!card)return;
      card.removeAttribute('data-pe-active');
      activatePrintJobVideo(card);
    }
    window.retryPrintJobVideo=retryPrintJobVideo;
    function printJobWarmCard(card){
      if(!card||card.getAttribute('data-warmed')==='1'||card.getAttribute('data-pe-active')==='1')return;
      card.setAttribute('data-warmed','1');
      var src=printJobNormSrc(card.getAttribute('data-src')||'');
      if(!src)return;
      // Lightweight reachability check — does not depend on autoplay.
      try{
        var ctrl=typeof AbortController!=='undefined'?new AbortController():null;
        var timer=setTimeout(function(){try{if(ctrl)ctrl.abort()}catch(e){}},4500);
        fetch(src,{method:'HEAD',mode:'cors',cache:'force-cache',signal:ctrl?ctrl.signal:undefined}).then(function(r){
          clearTimeout(timer);
          if(r && (r.ok || r.status===206 || r.status===405 || r.status===403)){
            card.setAttribute('data-src-ok','1');
            return;
          }
          // Some CDNs reject HEAD — try ranged GET.
          return fetch(src,{method:'GET',headers:{Range:'bytes=0-1'},mode:'cors',cache:'force-cache'}).then(function(r2){
            if(r2 && (r2.ok || r2.status===206)) card.setAttribute('data-src-ok','1');
            else card.setAttribute('data-src-ok','0');
          });
        }).catch(function(){
          clearTimeout(timer);
          // CORS/HEAD failures are not fatal — playback may still work via <video>.
          card.setAttribute('data-src-ok','unknown');
        });
      }catch(e){card.setAttribute('data-src-ok','unknown')}
      // Prefetch metadata only (no autoplay, no #t= seek).
      try{
        var v=card.querySelector('video.pe-job-video');
        if(v && !v.getAttribute('src')){
          v.preload='metadata';
          v.setAttribute('preload','metadata');
          // Do not set src until user taps — keeps gallery cards visible via poster.
        }
      }catch(e){}
    }
    function observePrintJobGallery(root){
      if(!root)return;
      var cards=root.querySelectorAll('.pe-job-card');
      if(!cards.length)return;
      function warm(el){try{printJobWarmCard(el)}catch(e){}}
      if(typeof IntersectionObserver==='undefined'){
        Array.prototype.forEach.call(cards, warm);
        return;
      }
      try{
        if(window.__peJobIO){try{window.__peJobIO.disconnect()}catch(e){}}
        window.__peJobIO=new IntersectionObserver(function(entries){
          entries.forEach(function(en){
            if(en.isIntersecting) warm(en.target);
          });
        },{root:null,rootMargin:'200px 0px',threshold:0.01});
        Array.prototype.forEach.call(cards,function(c){window.__peJobIO.observe(c)});
      }catch(e){
        Array.prototype.forEach.call(cards, warm);
      }
    }
    function printJobCard(src, poster, p){
      src=printJobNormSrc(src);
      if(!src)return '';
      p=p||{};
      poster=String(poster||'').trim();
      try{if(typeof publicMediaUrl==='function') poster=publicMediaUrl(poster)||poster}catch(e){}
      if(poster && typeof isVideoUrl==='function' && isVideoUrl(poster)) poster='';
      var views=p.views||p.view_count||0;
      var title=String(p.title||p.desc||p.description||'Completed print').slice(0,72);
      var pid=String(p.id||'').replace(/"/g,'');
      var posterHtml=poster
        ?('<img class="pe-job-poster" src="'+esc(typeof feedThumb==='function'?feedThumb(poster,640):poster)+'" alt="" loading="lazy" decoding="async"/>')
        :('<div class="pe-job-poster pe-job-poster-fallback" aria-hidden="true"></div>');
      return '<article class="pe-job-card" data-pid="'+esc(pid)+'" data-src="'+esc(src)+'" data-poster="'+esc(poster)+'">'
        +'<button type="button" class="pe-job-media" onclick="activatePrintJobVideo(this.closest(\'.pe-job-card\'))" aria-label="Play completed print video">'
        +posterHtml
        +'<video class="pe-job-video" playsinline webkit-playsinline preload="none" controlslist="nodownload"'+(poster?' poster="'+esc(poster)+'"':'')+'></video>'
        +'<span class="pe-job-play" aria-hidden="true">▶</span>'
        +'<span class="pe-job-error" hidden><span class="pe-job-error-text">Could not play</span> <span class="pe-job-retry" onclick="event.stopPropagation();retryPrintJobVideo(this)">Retry</span></span>'
        +'</button>'
        +'<div class="pe-job-meta">'
        +'<div class="pe-job-title">'+esc(title)+'</div>'
        +'<div class="pe-job-views">'+esc(String(views))+' views</div>'
        +'</div></article>';
    }
    async function loadPrintJobs(opts){
      opts=opts||{};
      var box=document.getElementById('print-jobs-list');
      if(!box)return;
      var moreBtn=document.getElementById('pe-jobs-view-all');
      try{await fetchVideoPosts()}catch(e){}
      var FORCE_PRINT_IDS=['1b547db1-1fc0-45ff-89ed-ee343b85363d'];
      var list=[];
      try{
        var all=collectVideos()||[];
        function asItem(p){
          if(!p)return null;
          var src=p.video||p.media_url||'';
          try{
            var media=typeof postMediaList==='function'?postMediaList(p):((p.images||[]).concat([p.image,p.video,p.media_url]));
            src=(media||[]).filter(function(u){return typeof isVideoUrl==='function'?isVideoUrl(u):/\\.(mp4|webm|mov)/i.test(String(u||''))})[0]||src;
          }catch(e){}
          src=printJobNormSrc(src);
          return src?{p:p,src:src}:null;
        }
        try{
          (posts||[]).concat(window.__videoCache||[]).concat(window.normalFeedPosts||[]).forEach(function(p){
            var it=asItem(p);
            if(!it)return;
            if(!all.some(function(x){return String(x.p&&x.p.id)===String(p.id)})) all.push(it);
          });
        }catch(e){}
        function blobOf(it){
          var p=it&&it.p||{};
          return [p.title,p.desc,p.description,p.user,p.username,it.src].join(' ').toLowerCase();
        }
        function isErnesto(it){
          return /ernesto/.test(blobOf(it));
        }
        function isPart8(it){
          return /part\\s*#?\\s*8\\b|part#8|parte\\s*8/.test(blobOf(it));
        }
        function looksLikePrint(it){
          return /print|street|flyer|exposure|public|part\\s*#?\\s*\\d+|parte\\s*\\d+/.test(blobOf(it));
        }
        var byId={};
        all.forEach(function(it){if(it&&it.p&&it.p.id!=null)byId[String(it.p.id)]=it});
        FORCE_PRINT_IDS.forEach(function(id){if(byId[id]&&!isErnesto(byId[id])) list.push(byId[id])});
        all.forEach(function(it){
          if(!it||isErnesto(it))return;
          if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
          if(isPart8(it)) list.push(it);
        });
        all.forEach(function(it){
          if(!it||isErnesto(it))return;
          if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
          var u=(it.p&&(it.p.user||it.p.username||it.p.author))||'';
          if(!isMasterSanName(u))return;
          if(looksLikePrint(it)) list.push(it);
        });
        if(list.length<4){
          all.forEach(function(it){
            if(list.length>=12)return;
            var u=(it.p&&(it.p.user||it.p.username||it.p.author))||'';
            if(!isMasterSanName(u)||isErnesto(it))return;
            if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
            list.push(it);
          });
        }
        window.__peJobsAll=list.slice();
        var showAll=!!(opts.showAll||window.__peJobsShowAll);
        var limit=showAll?24:6;
        list=list.slice(0,limit);
        if(moreBtn){
          var total=(window.__peJobsAll||[]).length;
          if(total>6 && !showAll){
            moreBtn.style.display='block';
            moreBtn.textContent='View all completed jobs ('+total+')';
          }else if(showAll && total>6){
            moreBtn.style.display='block';
            moreBtn.textContent='Show fewer';
          }else{
            moreBtn.style.display='none';
          }
        }
      }catch(e){list=[]}
      var html=list.map(function(it){
        var p=it.p||{};
        try{
          var live=(posts||[]).concat(window.__videoCache||[]).find(function(x){return String(x.id)===String(p.id)});
          if(live) p=Object.assign({},p,live);
        }catch(e){}
        var poster='';
        try{poster=videoPosterOf(p,it.src)||''}catch(e){}
        var views=(typeof displayViews==='function')?displayViews(p.views||0):(p.views||0);
        return printJobCard(it.src, poster, {
          id:p.id,
          title:p.title||p.desc||p.description||'Completed print',
          desc:p.desc||p.description||'',
          views:views
        });
      }).join('');
      box.innerHTML=html
        ?('<div class="pe-jobs-grid">'+html+'</div>')
        :'<div class="pe-jobs-empty">Completed print videos appear here when available.</div>';
      observePrintJobGallery(box);
    }
    window.loadPrintJobs=loadPrintJobs;
    window.togglePrintJobsViewAll=function(){
      window.__peJobsShowAll=!window.__peJobsShowAll;
      try{loadPrintJobs({showAll:window.__peJobsShowAll})}catch(e){}
    };`;

// The OLD_PRINT_GALLERY above has double-escaped regexes for the patch file string.
// Match against real app.js content instead:
var OLD_START = '    function printJobCard(src, poster, p){';
var OLD_END = '    window.loadPrintJobs=loadPrintJobs;';
var startIdx = app.indexOf(OLD_START);
var endIdx = app.indexOf(OLD_END, startIdx);
if (startIdx < 0 || endIdx < 0) {
  console.error('MISS · printJobCard/loadPrintJobs block');
  process.exit(1);
}
endIdx = endIdx + OLD_END.length;
var oldBlock = app.slice(startIdx, endIdx);
if (oldBlock.indexOf("#t=0.4") < 0) {
  console.error('MISS · expected #t=0.4 in printJobCard (already patched?)');
  process.exit(1);
}
app = app.slice(0, startIdx) + NEW_PRINT_GALLERY + app.slice(endIdx);
ok('printJobCard + loadPrintJobs rewrite');

/* —— 2) fillPrintVideos → delegate to unified gallery —— */
var OLD_FILL = `    function fillPrintVideos(){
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
    }`;

var NEW_FILL = `    function fillPrintVideos(){
      // Unified completed-jobs gallery lives in #print-jobs-list (top of Print Public).
      // Keep this hook so showPanel('print-dirty') still refreshes the gallery.
      try{loadPrintJobs()}catch(e){}
      var legacy=document.getElementById('print-videos');
      if(legacy) legacy.innerHTML='';
    }`;

app = mustReplace(app, OLD_FILL, NEW_FILL, 'fillPrintVideos unify');
ok('fillPrintVideos → loadPrintJobs');

/* —— 3) Pay status colors: premium dark (gold/muted, not green/red rainbow) —— */
app = mustReplace(
  app,
  `      if(el){
        if(window.__printPayMethod==='fc'){
          el.style.color='#22c55e';
          el.textContent='Payment: will charge 350 Coins on send (server-verified) · '+ensurePrintOrderCode();
        }else if(hasProof){
          el.style.color='#f5c518';
          el.textContent='Payment: Throne screenshot attached · code '+ensurePrintOrderCode();
        }else{
          el.style.color='#9a9aa3';
          el.textContent='Payment: not verified — pay 350 Coins or upload Throne screenshot';
        }
      }`,
  `      if(el){
        if(window.__printPayMethod==='fc'){
          el.style.color='#f5c518';
          el.textContent='Payment: will charge 350 Coins on send (server-verified) · '+ensurePrintOrderCode();
        }else if(hasProof){
          el.style.color='#f5c518';
          el.textContent='Payment: Throne screenshot attached · code '+ensurePrintOrderCode();
        }else{
          el.style.color='#9a9aa3';
          el.textContent='Payment: not verified — pay 350 Coins or upload Throne screenshot';
        }
      }`,
  'pay status colors'
);
ok('pay status colors');

app = mustReplace(
  app,
  `      if(hint){
        if(missing.length){
          hint.style.display='block';
          hint.style.color='#f87171';
          hint.textContent='Cannot send yet: '+missing.join(' · ');
        }else{
          hint.style.display='block';
          hint.style.color='#22c55e';
          hint.textContent='Ready to send. Server will reject unpaid requests.';
        }
      }`,
  `      if(hint){
        if(missing.length){
          hint.style.display='block';
          hint.style.color='#cfcfd6';
          hint.textContent='Cannot send yet: '+missing.join(' · ');
        }else{
          hint.style.display='block';
          hint.style.color='#f5c518';
          hint.textContent='Ready to send. Server will reject unpaid requests.';
        }
      }`,
  'submit hint colors'
);
ok('submit hint colors');

/* —— 4) openPrintDirty: also fillPrintVideos path already calls loadPrintJobs —— */
app = mustReplace(
  app,
  `    function openPrintDirty(){
      showPanel('print-dirty');
      var box=document.getElementById('pe-admin-compose');
      if(box)box.style.display=isSiteAdmin()?'block':'none';
      try{syncPrintOrderCodeUI()}catch(e){}
      try{loadPrintJobs()}catch(e){}
    }`,
  `    function openPrintDirty(){
      showPanel('print-dirty');
      var box=document.getElementById('pe-admin-compose');
      if(box)box.style.display=isSiteAdmin()?'block':'none';
      try{syncPrintOrderCodeUI()}catch(e){}
      try{loadPrintJobs()}catch(e){}
      try{fillPrintVideos()}catch(e){}
    }`,
  'openPrintDirty refresh'
);
ok('openPrintDirty');

fs.writeFileSync(path.join(root, 'app.js'), app);

/* —— 5) CSS for Print Public —— */
var PRINT_CSS = `
    /* —— Print Public (panel-print-dirty) —— */
    #panel-print-dirty{color:#fff}
    #panel-print-dirty .pe-page{padding:4px 2px 28px;max-width:720px;margin:0 auto}
    #panel-print-dirty .pe-section{margin:0 0 18px}
    #panel-print-dirty .pe-section-title{font-size:13px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#f5c518;margin:0 0 10px}
    #panel-print-dirty .pe-card{background:#121214;border:1px solid #2a2a32;border-radius:14px;padding:14px}
    #panel-print-dirty .pe-muted{color:#9a9aa3}
    #panel-print-dirty .pe-jobs-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:10px}
    #panel-print-dirty .pe-jobs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
    @media(min-width:720px){
      #panel-print-dirty .pe-jobs-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    }
    #panel-print-dirty .pe-job-card{background:#121214;border:1px solid #2a2a32;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;min-width:0}
    #panel-print-dirty .pe-job-media{position:relative;display:block;width:100%;aspect-ratio:1/1;padding:0;border:0;background:#000;cursor:pointer;overflow:hidden}
    #panel-print-dirty .pe-job-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#0c0c10;z-index:1;transition:opacity .2s ease}
    #panel-print-dirty .pe-job-poster-fallback{background:linear-gradient(160deg,#1a1a1e,#0a0a0c 55%,#141418)}
    #panel-print-dirty .pe-job-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;z-index:2}
    #panel-print-dirty .pe-job-card:not(.is-playing) .pe-job-video{opacity:0;pointer-events:none}
    #panel-print-dirty .pe-job-card.is-playing .pe-job-video{opacity:1;pointer-events:auto;z-index:4}
    #panel-print-dirty .pe-job-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.72);border:1px solid rgba(255,255,255,.28);color:#fff;display:flex;align-items:center;justify-content:center;font-size:16px;z-index:3;pointer-events:none;box-shadow:0 4px 16px rgba(0,0,0,.35)}
    #panel-print-dirty .pe-job-error{position:absolute;left:8px;right:8px;bottom:8px;z-index:5;background:rgba(0,0,0,.78);border:1px solid #2a2a32;border-radius:10px;padding:8px 10px;font-size:11px;color:#cfcfd6;text-align:center}
    #panel-print-dirty .pe-job-retry{color:#f5c518;font-weight:800;text-decoration:underline;cursor:pointer;margin-left:4px}
    #panel-print-dirty .pe-job-meta{padding:8px 10px 10px}
    #panel-print-dirty .pe-job-title{font-size:12px;font-weight:700;line-height:1.3;color:#ececef;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    #panel-print-dirty .pe-job-views{font-size:11px;color:#7a7a86;margin-top:4px}
    #panel-print-dirty .pe-jobs-empty{color:#7a7a86;font-size:13px;padding:12px 0}
    #panel-print-dirty .pe-view-all{width:100%;margin-top:10px;display:none}
    #panel-print-dirty .pe-how-list{display:flex;flex-direction:column;gap:8px}
    #panel-print-dirty .pe-how-row{display:grid;grid-template-columns:44px 1fr;gap:10px;align-items:start}
    #panel-print-dirty .pe-how-num{font-size:12px;font-weight:900;color:#f5c518;letter-spacing:.4px;padding-top:2px}
    #panel-print-dirty .pe-how-row b{display:block;font-size:14px;margin-bottom:2px}
    #panel-print-dirty .pe-how-row span{font-size:12px;color:#9a9aa3;line-height:1.4}
    #panel-print-dirty .pe-info{font-size:12px;color:#cfcfd6;line-height:1.45;margin-top:10px;padding-top:10px;border-top:1px solid #2a2a32}
    #panel-print-dirty .pe-pay-grid{display:grid;gap:10px}
    @media(min-width:560px){#panel-print-dirty .pe-pay-grid{grid-template-columns:1fr 1fr}}
    #panel-print-dirty .pe-pay-opt{background:#121214;border:1px solid #2a2a32;border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:8px}
    #panel-print-dirty .pe-pay-opt .pe-pay-label{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#9a9aa3;font-weight:700}
    #panel-print-dirty .pe-pay-opt .pe-pay-price{font-size:22px;font-weight:900;color:#f5c518}
    #panel-print-dirty .pe-pay-opt .pe-pay-desc{font-size:12px;color:#9a9aa3;line-height:1.4;flex:1}
    #panel-print-dirty .pe-btn{width:100%;padding:14px;border-radius:12px;font-weight:800;font-size:14px;border:0;cursor:pointer;text-align:center;text-decoration:none;display:block;box-sizing:border-box}
    #panel-print-dirty .pe-btn-gold{background:#f5c518;color:#000}
    #panel-print-dirty .pe-btn-purple{background:#4c1d95;color:#fff}
    #panel-print-dirty .pe-btn-ghost{background:transparent;color:#cfcfd6;border:1px solid #2a2a32}
    #panel-print-dirty .pe-order-code{font-size:22px;font-weight:900;letter-spacing:1px;color:#fff}
    #panel-print-dirty .pe-form-sec{margin:0 0 4px;font-size:12px;font-weight:800;letter-spacing:.8px;text-transform:uppercase;color:#9a9aa3}
    #panel-print-dirty .form-group label{color:#cfcfd6}
    #panel-print-dirty .consent-box{border-color:#2a2a32;background:#121214}
    #panel-print-dirty #pe-submit-hint{color:#cfcfd6}
`;

if (html.indexOf('#panel-print-dirty .pe-jobs-grid') < 0) {
  var styleClose = html.lastIndexOf('</style>');
  if (styleClose < 0) {
    console.error('MISS · </style>');
    process.exit(1);
  }
  html = html.slice(0, styleClose) + PRINT_CSS + html.slice(styleClose);
  ok('print CSS');
} else {
  console.log('SKIP · print CSS');
}

/* —— 6) Replace panel-print-dirty body —— */
var PANEL_START = '      <div id="panel-print-dirty" class="panel">';
var PANEL_END = '      <div id="panel-roulette" class="panel">';
var pStart = html.indexOf(PANEL_START);
var pEnd = html.indexOf(PANEL_END);
if (pStart < 0 || pEnd < 0) {
  console.error('MISS · panel-print-dirty bounds');
  process.exit(1);
}

var NEW_PANEL = `      <div id="panel-print-dirty" class="panel">
        <div class="panel-h"><button class="back" id="btn-print-dirty-back" type="button">←</button><h2>Print Public</h2><button class="btn btn-ghost btn-sm" type="button" onclick="copySectionLink('print','Print')">Share</button></div>
        <div class="pe-page">

          <section class="pe-section" aria-label="Completed jobs">
            <div class="pe-jobs-head">
              <div class="pe-section-title" style="margin:0">Completed jobs</div>
            </div>
            <div id="print-jobs-list"></div>
            <button type="button" class="pe-btn pe-btn-ghost pe-view-all" id="pe-jobs-view-all" onclick="togglePrintJobsViewAll()">View all completed jobs</button>
            <div id="print-videos" hidden aria-hidden="true"></div>
          </section>

          <section class="pe-section pe-card" aria-label="How it works">
            <div class="pe-section-title">How it works</div>
            <div class="pe-how-list">
              <div class="pe-how-row"><div class="pe-how-num">01</div><div><b>Upload your photos</b><span>Send 1–5 photos.</span></div></div>
              <div class="pe-how-row"><div class="pe-how-num">02</div><div><b>Add your details</b><span>Enter the information you want included in the flyer.</span></div></div>
              <div class="pe-how-row"><div class="pe-how-num">03</div><div><b>Complete payment</b><span>350 Coins or $40 via Throne.</span></div></div>
              <div class="pe-how-row"><div class="pe-how-num">04</div><div><b>Printing and confirmation</b><span>We process the order during our scheduled working hours and provide confirmation when completed.</span></div></div>
            </div>
            <div class="pe-info">
              <b style="color:#f5c518">Hours &amp; timing</b><br/>
              Recordings: Monday to Friday, 1:00 PM – 6:00 PM (Colombia). Saturday and Sunday: no recordings.<br/>
              Weekdays: about 24 hours. Maximum window is 48 hours. You get a photo of the print in chat as soon as it is done.
            </div>
          </section>

          <section class="pe-section" aria-label="Pricing and payment">
            <div class="pe-section-title">Pricing and payment</div>
            <div id="pe-order-box" class="pe-card" style="border-color:#f5c518;margin-bottom:12px">
              <div style="font-size:11px;letter-spacing:1.2px;color:#f5c518;font-weight:800">YOUR PRINT ORDER CODE</div>
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px">
                <code id="pe-order-code" class="pe-order-code">—</code>
                <button class="btn btn-secondary btn-sm" type="button" id="btn-pe-copy-code" style="flex-shrink:0">Copy</button>
              </div>
              <div class="pe-muted" style="font-size:12px;margin-top:8px;line-height:1.45">Put this code in your Throne note / payment memo, then upload the payment screenshot below.</div>
              <div id="pe-pay-status" class="pe-muted" style="font-size:12px;margin-top:8px">Payment: not verified yet</div>
            </div>
            <div class="pe-pay-grid">
              <div class="pe-pay-opt">
                <div class="pe-pay-label">Coins</div>
                <div class="pe-pay-price">350 Coins</div>
                <div class="pe-pay-desc">Pay using your existing coin balance. Charged on the server when you send — never marked paid without verification.</div>
                <button class="pe-btn pe-btn-gold" type="button" onclick="payPrintWithCoins()">Pay 350 Coins</button>
                <button class="pe-btn pe-btn-ghost" type="button" onclick="openCoinShop()">Need coins?</button>
              </div>
              <div class="pe-pay-opt">
                <div class="pe-pay-label">Throne</div>
                <div class="pe-pay-price">$40</div>
                <div class="pe-pay-desc">Pay externally on Throne, then upload the payment receipt with your order code.</div>
                <a class="pe-btn pe-btn-purple" id="pe-pay-throne-top" href="https://throne.com/mastersan/item/01F215C1-ABE2-4A81-A582-49A7AFCA9C9E" target="_blank" rel="noopener"><span class="pay-row"><img class="pay-logo" src="https://throne.com/favicon.ico" alt=""> Pay $40 via Throne</span></a>
              </div>
            </div>
          </section>

          <section class="pe-section" aria-label="Order form">
            <div class="pe-section-title">Order form</div>

            <div class="pe-form-sec">Your photos</div>
            <div class="form-group">
              <label>Flyer photos <span class="pe-muted" style="font-weight:500">(1–5 required)</span></label>
              <input type="file" id="pe-photos" accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp" multiple style="width:100%;padding:12px;background:var(--elev);border:1px solid var(--border);border-radius:12px;color:#fff"/>
              <div id="pe-photos-count" class="pe-muted" style="font-size:11px;margin-top:6px">0 / 5 selected · need at least 1</div>
              <div id="pe-photos-preview" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px"></div>
            </div>

            <div class="pe-form-sec">Payment receipt</div>
            <div class="form-group">
              <label>Payment screenshot <span style="color:#f5c518;font-weight:700">(required for Throne · not needed if you pay 350 Coins)</span></label>
              <input type="file" id="pe-proof" accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp" style="width:100%;padding:12px;background:var(--elev);border:1px solid var(--border);border-radius:12px;color:#fff"/>
              <div id="pe-proof-preview" style="margin-top:8px"></div>
            </div>

            <div class="pe-form-sec">Your details</div>
            <div class="form-group"><label>Name / @ / Telegram</label><input type="text" id="pe-name" placeholder="Name or @username"/></div>
            <div class="form-group"><label>Extra information <span class="pe-muted" style="font-weight:500">(optional)</span></label><input type="text" id="pe-socials" placeholder="Age, city, IG… or skip"/></div>
            <div class="form-group"><label>Description</label><textarea id="pe-desc" rows="3" placeholder="Who you are / what to print / where to paste"></textarea></div>
            <input type="hidden" id="pe-age" value=""/>
            <input type="hidden" id="pe-city" value=""/>

            <div class="pe-form-sec">Consent and authorization</div>
            <label class="consent-box"><input type="checkbox" class="consent-check" id="consent-pe"/><span>I confirm I have the legal right and explicit authorization to publish and distribute the depicted person’s image. I will not submit minors, non-consensual intimate imagery, or identifying information intended to facilitate harassment or threats.</span></label>
            <div id="pe-submit-hint" style="font-size:12px;margin:0 0 8px;display:none"></div>
            <button class="pe-btn pe-btn-gold" type="button" id="btn-pe-submit" disabled>Send paid print request</button>
            <a class="pe-btn pe-btn-purple" id="pe-pay-link" href="https://throne.com/mastersan/item/01F215C1-ABE2-4A81-A582-49A7AFCA9C9E" target="_blank" rel="noopener" style="margin-top:10px;display:none" aria-hidden="true"><span class="pay-row"><img class="pay-logo" src="https://throne.com/favicon.ico" alt=""> Pay $40 via Throne</span></a>
          </section>

          <section class="pe-section pe-card" aria-label="Order status">
            <div class="pe-section-title" style="margin-bottom:6px">Order information</div>
            <div class="pe-muted" style="font-size:13px;line-height:1.45">Payment and order code are verified on the server before the request is accepted. Duplicate clicks will not create duplicate paid charges for the same order code.</div>
            <a class="pe-btn pe-btn-ghost" href="https://t.me/mastersan01" target="_blank" rel="noopener" style="margin-top:12px">Message on Telegram</a>
          </section>

        </div>
      </div>


`;

html = html.slice(0, pStart) + NEW_PANEL + html.slice(pEnd);
ok('panel-print-dirty HTML');

fs.writeFileSync(path.join(root, 'index.html'), html);
console.log('DONE · print public redesign patched');
