/* Ruinexpose app chunk 5/10 build 202612252345 */
    async function persistDmSend(who, body, clientId){
      var ok=false;
      var saved=null;
      var threadKey=dmThreadId(currentUser.name, who);
      var minId=maxDmId(threadKey);
      var since=new Date().toISOString();
      try{
        var pr=await fetchWithTimeout('/api/dm',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'send',from:currentUser.name,to:who,body:body,client_id:clientId})
        },10000);
        var pj=await pr.json().catch(function(){return{}});
        if(pj&&pj.ok){
          ok=true;
          saved=pj.message||null;
        }
      }catch(e){}
      if(!ok){
        // The insert may have landed even if the response timed out. Confirm before inserting again.
        try{
          var landed=await findLandedDm(who, body, since, minId);
          if(landed && landed.id){
            ok=true;
            saved=landed;
          }
        }catch(e){}
      }
      if(!ok){
        try{
          if(sb){
            var ins=await chatPromiseTimeout(
              sb.from('messages').insert({from_user:currentUser.name,to_user:who,body:body,image_url:null}).select('id,from_user,to_user,body,created_at,image_url,read'),
              7000,
              {error:{message:'timeout'},data:null}
            );
            if(ins && !ins.error){
              ok=true;
              saved=Array.isArray(ins.data)?ins.data[0]:ins.data;
            }else{
              var landed2=await findLandedDm(who, body, since, minId);
              if(landed2 && landed2.id){
                ok=true;
                saved=landed2;
              }
            }
          }
        }catch(e){}
      }
      return {ok:ok, message:saved};
    }
    async function retryFailedDm(clientId){
      if(!isRegistered()||!chatWith||!clientId)return;
      var who=String(chatWith);
      var threadKey=dmThreadId(currentUser.name,who);
      var rows=getDmMemCache(threadKey);
      var hit=null;
      for(var i=0;i<rows.length;i++){
        if(rows[i] && String(rows[i].client_id||'')===String(clientId)){hit=rows[i];break;}
      }
      if(!hit||!hit.body)return;
      rows=markDmClientStatus(threadKey, clientId, {pending:true, failed:false});
      var box=document.getElementById('chat-msgs');
      if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
      var res=await queueDmPersist(function(){return persistDmSend(who, hit.body, clientId)});
      if(res.ok){
        var confirmed=dmNormalizeRow(Object.assign({}, res.message||hit, {
          id:(res.message&&res.message.id)!=null?res.message.id:hit.id,
          client_id:clientId,
          from_user:currentUser.name,
          to_user:who,
          body:hit.body,
          pending:false,
          failed:false,
          created_at:(res.message&&res.message.created_at)||hit.created_at
        }), who);
        rows=markDmClientStatus(threadKey, clientId, confirmed);
        upsertDmMemCache(threadKey, [confirmed]);
        rows=getDmMemCache(threadKey);
        persistDmLocal(threadKey, rows);
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
      }else{
        rows=markDmClientStatus(threadKey, clientId, {pending:false, failed:true});
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
        toast('Could not send. Tap Retry.');
      }
    }
    window.retryFailedDm=retryFailedDm;
    async function sendMessage(){
      if(!isRegistered()||!chatWith){toast('Login required');return}
      var input=document.getElementById('msg-text');
      var body=(input&&input.value||'').trim();
      if(!body){return}
      if(window.__dmSendTapAt && Date.now()-window.__dmSendTapAt<400 && window.__dmSendTapBody===body) return;
      window.__dmSendTapAt=Date.now();
      window.__dmSendTapBody=body;
      if(input) input.value='';
      if(chatBlocked(body)){toast('That message is not allowed');if(input) input.value=body;return;}
      var who=String(chatWith);
      var created=new Date().toISOString();
      var clientId=newDmClientId();
      var threadKey=dmThreadId(currentUser.name,who);
      // Optimistic local + paint first so Send never feels stuck behind CF/Supabase.
      var optimistic=dmNormalizeRow({
        client_id:clientId,
        from_user:currentUser.name,
        to_user:who,
        body:body,
        created_at:created,
        pending:true
      }, who);
      var rows=upsertDmMemCache(threadKey, [optimistic]);
      persistDmLocal(threadKey, rows);
      var box=document.getElementById('chat-msgs');
      if(box && box.getAttribute('data-who')===who){
        paintChatMsgs(box, rows, who, {forceScroll:true});
      }
      var res=await queueDmPersist(function(){return persistDmSend(who, body, clientId)});
      if(res.ok){
        var confirmed=dmNormalizeRow(Object.assign({}, res.message||{}, {
          id:(res.message&&res.message.id)!=null?res.message.id:null,
          client_id:clientId,
          from_user:currentUser.name,
          to_user:who,
          body:body,
          pending:false,
          failed:false,
          created_at:(res.message&&res.message.created_at)||created
        }), who);
        // Drop the pending twin, keep the confirmed row.
        rows=getDmMemCache(threadKey).filter(function(m){
          return !(m && String(m.client_id||'')===String(clientId) && m.pending);
        });
        setDmMemCache(threadKey, rows.concat([confirmed]));
        rows=getDmMemCache(threadKey);
        persistDmLocal(threadKey, rows);
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
      }else{
        rows=markDmClientStatus(threadKey, clientId, {pending:false, failed:true});
        if(box && box.getAttribute('data-who')===who) paintChatMsgs(box, rows, who, {forceScroll:true});
        toast('Could not send. Tap Retry.');
      }
    }
    window.sendMessage=sendMessage;
    function forceTop(){
      try{cancelFeedScrollRestore()}catch(e){}
      window.__forceTopGen=(Number(window.__forceTopGen)||0)+1;
      var gen=window.__forceTopGen;
      function go(){
        if(gen!==window.__forceTopGen)return;
        try{
          var se=document.scrollingElement||document.documentElement;
          if(se) se.scrollTop=0;
        }catch(e){}
        try{window.scrollTo(0,0)}catch(e){}
      }
      go();
      requestAnimationFrame(go);
    }
    function currentScrollY(){
      try{
        var se=document.scrollingElement||document.documentElement;
        return Number((se&&se.scrollTop)||window.pageYOffset||document.documentElement.scrollTop||document.body.scrollTop||0)||0;
      }catch(e){return 0}
    }
    function saveFeedScroll(){
      try{
        window.__feedY=currentScrollY();
      }catch(e){}
    }
    function restoreFeedScroll(yOverride){
      var y=yOverride!=null?Number(yOverride)||0:(Number(window.__feedY||0)||0);
      // Skip no-op restores — they fight native momentum on iPhone.
      try{
        if(Math.abs(currentScrollY()-y)<8) return;
      }catch(e){}
      window.__feedRestoreGen=(Number(window.__feedRestoreGen)||0)+1;
      var gen=window.__feedRestoreGen;
      window.__feedRestoreTarget=y;
      window.__feedRestoreActive=true;
      function go(){
        if(gen!==window.__feedRestoreGen)return;
        try{
          var se=document.scrollingElement||document.documentElement;
          if(se) se.scrollTop=y;
        }catch(e){}
        try{window.scrollTo(0,y)}catch(e){}
      }
      go();
      requestAnimationFrame(go);
      // One deferred settle only — multi-shot 40/120/280ms yanks the finger mid-scroll.
      setTimeout(function(){
        if(gen!==window.__feedRestoreGen)return;
        window.__feedRestoreActive=false;
        go();
      },48);
    }
    function cancelFeedScrollRestore(){
      window.__feedRestoreGen=(Number(window.__feedRestoreGen)||0)+1;
      window.__feedRestoreActive=false;
      window.__forceTopGen=(Number(window.__forceTopGen)||0)+1;
    }
    // Continuously remember Extend scroll; cancel delayed restores when the user scrolls.
    if(!window.__feedScrollTrackBound){
      window.__feedScrollTrackBound=true;
      window.addEventListener('scroll',function(){
        try{
          var y=currentScrollY();
          if(window.__feedRestoreActive){
            var target=Number(window.__feedRestoreTarget||0)||0;
            if(Math.abs(y-target)>72) cancelFeedScrollRestore();
          }
          if(isExtendFeedActive && isExtendFeedActive()) saveFeedScroll();
          if(typeof isWallFeedActive==='function' && isWallFeedActive()){
            window.__wallY=y;
          }
        }catch(e){}
      },{passive:true});
      document.addEventListener('touchstart',function(){
        try{
          if(window.__feedRestoreActive) cancelFeedScrollRestore();
        }catch(e){}
      },{passive:true});
    }
    function isWallFeedActive(){
      try{
        var act=document.querySelector('.panel.active');
        var id=act&&act.id||'';
        // All Posts only — Explore must stay a static discovery hub (no wall remounts mid-scroll).
        return id==='panel-wall';
      }catch(e){return false}
    }
    var PANEL_ROUTE={
      'feed':'extend',
      'extended':'extend',
      'wall':'wall',
      'explore':'explore',
      'goontok':'goontok',
      'randomcam':'randomcam',
      'videos':'videos',
      'video-post':'upload-video',
      'map':'map',
      'coins':'coins',
      'print-dirty':'print',
      'roulette':'roulette',
      'messages':'messages',
      'profile':'profile',
      'admin':'admin',
      'tasks':'tasks',
      'task-detail':'tasks',
      'notifs':'alerts',
      'post':'new',
      'idcard':'idcard',
      'public-ia':'public-ia',
      'detail':'',
      'auth':'login',
      'doms':'doms',
      'dice':'dice',
      'challenges':'games',
      'games':'games',
      'community':'c',
      'lockmonth':'caged50',
      'user':'u',
      'packages':'coins',
      'privacy':'privacy'
    };
    var ROUTE_PANEL={
      '':'feed','feed':'feed','home':'feed','extend':'feed','spotlight':'feed',
      'wall':'wall','thewall':'wall','normal':'wall',
      'explore':'explore','search':'explore',
      'goontok':'goontok','goon':'goontok','tiktok':'goontok',
      'randomcam':'randomcam','random':'randomcam','ome':'randomcam','chat':'randomcam',
      'videos':'videos','video':'videos',
      'upload-video':'video-post','videopost':'video-post','video-post':'video-post',
      'map':'map','exposuremap':'map',
      'print':'print-dirty','print-dirty':'print-dirty','exposure':'print-dirty',
      'roulette':'roulette','ruleta':'roulette',
      'messages':'messages','inbox':'messages',
      'profile':'profile','me':'profile',
      'admin':'admin','rs-ops':'admin',
      'tasks':'tasks','dares':'tasks',
      'alerts':'notifs','notifs':'notifs',
      'new':'post','post':'post','create':'post',
      'idcard':'idcard','id':'idcard','pea':'idcard',
      'public-ia':'public-ia','publicia':'public-ia','public_ia':'public-ia','ia':'public-ia','generador':'public-ia',
      'login':'profile','register':'profile','auth':'profile',
      'coins':'coins','buy':'coins','fagcoins':'coins','packages':'coins',
      'doms':'doms','dominants':'doms','verified':'doms',
      'dice':'dice',
      'games':'challenges','challenges':'challenges',
      'c':'community','community':'community',
      'caged50':'lockmonth','lockmonth':'lockmonth','caged':'lockmonth',
      'u':'user','user':'user',
      'privacy':'privacy','security':'privacy','legal':'privacy'
    };
    var SECTION_LABELS={
      extend:'Extend',feed:'Extend',wall:'Wall',goontok:'GoonTok',explore:'Explore',
      spotlight:'Spotlight',videos:'Videos',print:'Print',games:'Games',challenges:'Games',
      profile:'Profile',messages:'Messages',coins:'Coins',map:'Map',roulette:'Ruin Roulette',
      dice:'Exposure Dice',randomcam:'RandomCam',alerts:'Alerts',notifs:'Alerts',
      new:'New post',idcard:'ID Card',pea:'PEA','public-ia':'Public IA Generador',
      tasks:'Tasks',doms:'Verified Doms',
      caged50:'Caged 50',login:'Login','upload-video':'Publish video',admin:'Admin',
      privacy:'Privacy & Security'
    };
    function routePathParts(){
      try{
        return String((location.pathname||'/').replace(/\/+$/,'')||'/').split('/').filter(Boolean);
      }catch(e){return []}
    }
    function currentRouteSlug(){
      // Prefer pathname so /goontok wins over leftover hashes.
      try{
        var parts=routePathParts();
        if(parts[0]==='admin') return 'admin';
        if(parts[0]==='index.html') parts=parts.slice(1);
        if(parts[0]==='post'||parts[0]==='p'||/^\d+$/.test(parts[0]||'')) return '';
        if(parts.length) return String(parts[0]).toLowerCase();
      }catch(e){}
      try{
        var q=new URLSearchParams(location.search||'');
        if(q.has('goontok')||q.get('view')==='goontok') return 'goontok';
        var view=String(q.get('view')||q.get('section')||'').toLowerCase();
        if(view) return view;
      }catch(e){}
      var h=(location.hash||'').replace(/^#\/?/,'').split('?')[0];
      if(h){
        if(h.indexOf('p=')===0||h.indexOf('post-')===0||h.indexOf('profile-')===0) return '';
        return h.split('/')[0].toLowerCase();
      }
      return '';
    }
    // Wall subsection URLs: /wall/games, /wall/posts, /wall/confessions, …
    // Internal filter keys stay tasks/normal/text/…; public path slugs are stable share links.
    function wallFilterPathSlug(f){
      f=String(f||'all').toLowerCase();
      if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
      if(f==='roulette'||f==='games') f='tasks';
      if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
      if(f==='confessions'||f==='confession'||f==='texts') f='text';
      if(f==='video'||f==='wall_videos'||f==='wall_video') f='videos';
      if(f==='print'||f==='prints_in_public'||f==='print_public') f='prints';
      if(f==='tasks') return 'games';
      if(f==='normal') return 'posts';
      if(f==='id_pea') return 'id-pea';
      if(f==='text') return 'confessions';
      if(f==='prints') return 'prints';
      if(f==='videos') return 'videos';
      return 'all';
    }
    function wallFilterFromPathSlug(slug){
      slug=String(slug||'').toLowerCase().replace(/^\/+/,'');
      try{slug=decodeURIComponent(slug)}catch(e){}
      if(!slug||slug==='all') return 'all';
      if(slug==='games'||slug==='tasks'||slug==='roulette') return 'tasks';
      if(slug==='posts'||slug==='post'||slug==='normal'||slug==='regular'||slug==='regular-posts') return 'normal';
      if(slug==='id-pea'||slug==='id_pea'||slug==='idpea'||slug==='ids'||slug==='id'||slug==='pea') return 'id_pea';
      if(slug==='confessions'||slug==='confession'||slug==='text'||slug==='texts') return 'text';
      if(slug==='prints'||slug==='print') return 'prints';
      if(slug==='videos'||slug==='video') return 'videos';
      return '';
    }
    function wallSectionPath(filter){
      var slug=wallFilterPathSlug(filter);
      return (!slug||slug==='all')?'/wall':('/wall/'+encodeURIComponent(slug));
    }
    function syncWallFilterRoute(filter, opts){
      opts=opts||{};
      if(opts.skipRoute) return;
      try{
        var next=wallSectionPath(filter);
        var curPath=(location.pathname||'/').replace(/\/+$/,'')||'/';
        var wantPath=String(next).replace(/\/+$/,'')||'/';
        var onWallPath=/^\/wall$/i.test(curPath)||/^\/wall\//i.test(curPath);
        var panel=document.getElementById('panel-wall');
        var onWall=!!(panel&&panel.classList.contains('active'));
        if(!onWall && !onWallPath && !window.__routing && !opts.force) return;
        if(curPath===wantPath && !location.hash && !location.search){
          try{sessionStorage.setItem('rs_panel','wall')}catch(e){}
          return;
        }
        var state={panel:'wall', wallFilter:String(filter||'all')};
        var slug=wallFilterPathSlug(filter);
        if(slug && slug!=='all') state.extra=slug;
        // Chip switches stay on /wall/* — replace so Back leaves Wall instead of
        // stacking every filter tap. Entering Wall from another section still pushes
        // via setPanelRoute/showPanel.
        if(opts.replace || window.__routing || onWallPath) history.replaceState(state,'', next);
        else history.pushState(state,'', next);
        try{sessionStorage.setItem('rs_panel','wall')}catch(e2){}
      }catch(e3){}
    }
    window.wallFilterPathSlug=wallFilterPathSlug;
    window.wallFilterFromPathSlug=wallFilterFromPathSlug;
    window.wallSectionPath=wallSectionPath;
    window.syncWallFilterRoute=syncWallFilterRoute;
    function sectionPathFor(nameOrSlug, extra){
      var key=String(nameOrSlug||'extend').toLowerCase();
      if(key==='feed'||key==='home'||key==='extended') key='extend';
      if(key==='spotlight') return '/spotlight';
      if(key==='pea') return '/pea';
      if(key==='create') key='new';
      var slug=PANEL_ROUTE[key];
      if(slug===undefined){
        if(ROUTE_PANEL[key]) slug=key;
        else slug=key;
      }
      if(!slug||slug==='feed') slug='extend';
      var path='/'+String(slug).replace(/^\/+/,'');
      if(slug==='wall' || key==='wall' || key==='thewall' || key==='normal'){
        // Prefer explicit extra (public slug or internal filter), else current wallFilter.
        var wallExtra=extra!=null && String(extra)!==''?String(extra).replace(/^\/+/,''):'';
        var wallFilt='';
        if(wallExtra){
          wallFilt=wallFilterFromPathSlug(wallExtra);
          if(!wallFilt && ['all','tasks','id_pea','normal','text','videos','prints'].indexOf(wallExtra)>=0) wallFilt=wallExtra;
        }
        if(!wallFilt){
          try{wallFilt=typeof wallFilter!=='undefined'?String(wallFilter||'all'):'all'}catch(eWf){wallFilt='all'}
        }
        return wallSectionPath(wallFilt||'all');
      }
      if(extra!=null && String(extra)!==''){
        path+='/'+encodeURIComponent(String(extra).replace(/^\/+/,''));
      }else if(key==='community'||slug==='c'){
        var cid=window.__openCommunityId||'';
        if(cid) path+='/'+encodeURIComponent(String(cid));
      }else if(key==='user'||slug==='u'){
        var un=window.viewingUser||'';
        if(un) path+='/'+encodeURIComponent(String(un));
      }
      return path;
    }
    function sectionShareUrl(section, extra){
      var origin=(location.origin&&location.origin.indexOf('http')===0)?location.origin:siteOrigin();
      return origin+sectionPathFor(section, extra);
    }
    function copySectionLink(section, label, extra){
      var slug=String(section||'extend').toLowerCase();
      var url=sectionShareUrl(slug, extra);
      var name=label||SECTION_LABELS[slug]||slug;
      var pack=name+' on RuiningSubs\n'+url;
      if(navigator.share){
        navigator.share({title:name,text:pack,url:url}).catch(function(){});
        return;
      }
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(url).then(function(){toast(name+' link copied')}).catch(function(){toast(url)});
        return;
      }
      try{
        var ta=document.createElement('textarea');
        ta.value=url;ta.style.position='fixed';ta.style.left='-9999px';
        document.body.appendChild(ta);ta.focus();ta.select();document.execCommand('copy');ta.remove();
        toast(name+' link copied');
      }catch(e){toast(url)}
    }
    window.sectionPathFor=sectionPathFor;
    window.sectionShareUrl=sectionShareUrl;
    window.copySectionLink=copySectionLink;
    function scrollToSpotlight(){
      try{
        var keepRoute=window.__routing;
        window.__routing=true;
        showPanel('feed');
        window.__routing=keepRoute;
        try{history.replaceState({panel:'feed',spotlight:1},'','/spotlight')}catch(e){}
        try{sessionStorage.setItem('rs_panel','feed')}catch(e){}
        var go=function(){
          var sl=document.getElementById('featured-slot');
          if(sl) sl.scrollIntoView({behavior:'smooth',block:'start'});
        };
        setTimeout(go,60);
        setTimeout(go,240);
      }catch(e){}
    }
    window.scrollToSpotlight=scrollToSpotlight;
    function anchorRouletteHistory(){
      var path=(location.pathname||'/').replace(/\/+$/,'')||'/';
      var state={panel:'roulette', rsBack:'roulette'};
      try{state.playId=lastRoulettePlayId?String(lastRoulettePlayId):''}catch(e){state.playId=''}
      try{state.taskId=window.__activeGameTaskId?String(window.__activeGameTaskId):''}catch(e2){state.taskId=''}
      try{state.scrollY=window.pageYOffset||document.documentElement.scrollTop||0}catch(e3){state.scrollY=0}
      try{
        if(path==='/roulette') history.replaceState(state,'','/roulette');
        else history.pushState(state,'','/roulette');
      }catch(e4){}
    }
    function stampRoulettePlayHistory(task){
      if(!task||task.id==null) return;
      try{
        var path=(location.pathname||'/').replace(/\/+$/,'')||'/';
        if(path!=='/games' && path!=='/challenges') return;
        var st=history.state&&typeof history.state==='object'?history.state:{};
        var next={};
        try{Object.keys(st).forEach(function(k){next[k]=st[k]})}catch(e){}
        next.panel='challenges';
        next.rsPlayTask=String(task.id);
        next.rsPlayGame=String(task.gameId||'');
        history.replaceState(next,'', path);
      }catch(e2){}
    }
    function returnToRoulette(){
      // Pop the page that was pushed on top of roulette. Pushing /roulette again
      // would leave the destination underneath and trap Back in a loop.
      if(window.__leftRouletteViaPush){
        window.__leftRouletteViaPush=false;
        try{history.back();return}catch(e){}
      }
      try{
        window.__routing=true;
        showPanel('roulette');
        history.replaceState({panel:'roulette', rsBack:'roulette'},'','/roulette');
      }catch(e2){
        try{showPanel('roulette')}catch(e3){}
      }
      window.__routing=false;
      try{openRoulette({restore:true})}catch(e4){}
    }
    window.anchorRouletteHistory=anchorRouletteHistory;
    window.stampRoulettePlayHistory=stampRoulettePlayHistory;
    window.returnToRoulette=returnToRoulette;
    function setPanelRoute(name, opts){
      opts=opts||{};
      if(window.__routing && !opts.force)return;
      if(name==='detail')return;
      // During boot only: keep ?p=/#p= while restoring feed so openHashPost can consume it.
      // After boot, section taps must clear sticky post ids so posts never re-open alone.
      try{if(window.__routing && typeof parseSharedPostId==='function' && parseSharedPostId() && name==='feed' && !opts.force)return;}catch(e){}
      var slug=PANEL_ROUTE[name];
      if(slug===undefined)slug=name;
      if(name==='print-dirty'){try{fillPrintVideos()}catch(e){}}
      if(!slug) slug='extend';
      try{
        if(name==='admin'){
          if((location.pathname||'')!=='/admin' || location.hash){
            history.replaceState({panel:'admin'},'','/admin');
          }
          try{sessionStorage.setItem('rs_panel','admin')}catch(e){}
          return;
        }
        var next=opts.path||sectionPathFor(name==='feed'?'extend':(slug||name), opts.extra);
        var curPath=(location.pathname||'/').replace(/\/+$/,'')||'/';
        var wantPath=String(next).replace(/\/+$/,'')||'/';
        if(curPath===wantPath && !location.hash && !location.search){
          try{if(name&&name!=='detail')sessionStorage.setItem('rs_panel',name)}catch(e){}
          return;
        }
        var state={panel:name};
        if(opts.extra) state.extra=opts.extra;
        // pushState for real section navigation so browser Back/Forward works.
        // replaceState for boot/restore and in-place updates.
        if(opts.replace || window.__routing){
          history.replaceState(state,'', next);
        }else{
          history.pushState(state,'', next);
        }
      }catch(e){
        try{location.hash=slug||'extend'}catch(e2){}
      }
      try{if(name&&name!=='detail')sessionStorage.setItem('rs_panel',name)}catch(e){}
    }
    function applyLocationRoute(){
      if(typeof parseSharedPostId==='function' && parseSharedPostId()) return false;
      var parts=routePathParts();
      var slug=currentRouteSlug();
      if(!slug){
        try{
          var last=sessionStorage.getItem('rs_panel')||'';
          if(last && last!=='detail'){
            slug=PANEL_ROUTE[last]!==undefined?PANEL_ROUTE[last]:last;
            if(!slug)slug='extend';
          }
        }catch(e){}
      }
      if(!slug)return false;
      window.__routing=true;
      try{
        if(slug==='spotlight'){ try{scrollToSpotlight()}catch(e){showPanel('feed')} return true; }
        if(slug==='extend'||slug==='feed'||slug==='home'){ showPanel('feed'); return true; }
        if(slug==='normal'||slug==='wall'||slug==='thewall'){
          // /wall/games · /wall/posts · /wall/confessions · /wall/prints · /wall/id-pea · /wall/videos
          var wallSub='';
          try{wallSub=parts[1]?decodeURIComponent(String(parts[1])):''}catch(eSub){wallSub=parts[1]||''}
          var wallFiltRoute=wallFilterFromPathSlug(wallSub);
          if(wallFiltRoute){
            try{
              if(typeof setWallFilter==='function') setWallFilter(wallFiltRoute,{skipRoute:true});
              else wallFilter=wallFiltRoute;
            }catch(eFilt){try{wallFilter=wallFiltRoute}catch(eFilt2){}}
          }
          showPanel('wall');
          // Plain /wall keeps the remembered chip; rewrite URL so refresh stays put.
          try{
            if(!wallSub && typeof syncWallFilterRoute==='function'){
              syncWallFilterRoute(typeof wallFilter!=='undefined'?wallFilter:'all',{replace:true,force:true});
            }
          }catch(eSyncWall){}
          return true;
        }
        if(slug==='coins'||slug==='buy'||slug==='fagcoins'||slug==='packages'){ try{openCoinShop()}catch(e){showPanel('coins')} return true; }
        if(slug==='goontok'||slug==='goon'||slug==='tiktok'){ try{openGoonTok()}catch(e){showPanel('goontok')} return true; }
        if(slug==='randomcam'||slug==='random'||slug==='ome'||slug==='chat'){ try{openRandomCam()}catch(e){showPanel('randomcam')} return true; }
        if(slug==='map'||slug==='exposuremap'){ try{openExposureMap()}catch(e){showPanel('map')} return true; }
        if(slug==='dice'){ try{openDiceGame()}catch(e){showPanel('dice')} return true; }
        if(slug==='roulette'||slug==='ruleta'){
          window.__leftRouletteViaPush=false;
          try{openRoulette({restore:true})}catch(e){showPanel('roulette')}
          return true;
        }
        if(slug==='print'||slug==='print-dirty'||slug==='exposure'){ try{openPrintDirty()}catch(e){showPanel('print-dirty')} return true; }
        if(slug==='games'||slug==='challenges'){
          var playSt=null;
          try{playSt=history.state||null}catch(eSt){playSt=null}
          if(playSt && playSt.rsPlayTask){
            try{showPanel('challenges',{skipHub:true})}catch(eP){}
            try{
              var playTask=typeof findGameTask==='function'?findGameTask(playSt.rsPlayTask):null;
              if(playTask){
                if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(playTask)) renderCommentPostsLossTaskPanel(playTask);
                else if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(playTask)) renderHumiliatingAnswerLossTaskPanel(playTask);
                else if(typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(playTask)) renderSelfConfirmLossTaskPanel(playTask);
                else if(typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(playTask)) renderConfessSomethingLossTaskPanel(playTask);
              }else{
                openChallengesHub();
              }
            }catch(ePlay){ try{openChallengesHub()}catch(e2){showPanel('challenges')} }
            return true;
          }
          try{openChallengesHub()}catch(e){showPanel('challenges')}
          return true;
        }
        if(slug==='caged50'||slug==='lockmonth'||slug==='caged'){ try{openLockMonth()}catch(e){showPanel('lockmonth')} return true; }
        if(slug==='c'||slug==='community'){
          var cid=parts[1]||window.__openCommunityId||'';
          if(cid && typeof openCommunity==='function') openCommunity(decodeURIComponent(cid));
          else showPanel('community');
          return true;
        }
        if(slug==='u'||slug==='user'){
          var uname=parts[1]||'';
          if(uname && typeof openUser==='function') openUser(decodeURIComponent(uname));
          else showPanel('profile');
          return true;
        }
        if(slug==='upload-video'||slug==='videopost'||slug==='video-post'){ showPanel('video-post'); return true; }
        if(slug==='admin'||slug==='rs-ops'){ try{openAdminRoute({keepScroll:true})}catch(e){} return true; }
        if(slug==='login'||slug==='register'||slug==='auth'){
          showPanel('profile');
          try{showAuth(slug==='register'?'register':'login')}catch(e){}
          return true;
        }
        if(slug==='pea'){ try{openIdCard('pea')}catch(e){showPanel('idcard')} return true; }
        if(slug==='id'||slug==='idcard'){ try{openIdCard('id')}catch(e){showPanel('idcard')} return true; }
        if(slug==='public-ia'||slug==='publicia'||slug==='public_ia'||slug==='ia'||slug==='generador'){
          try{openPublicIaGenerador()}catch(e){showPanel('public-ia')}
          return true;
        }
        if(slug==='privacy'||slug==='security'||slug==='legal'){ try{openPrivacyPage({fromRoute:true})}catch(e){showPanel('privacy')} return true; }
        var panel=ROUTE_PANEL[slug];
        if(!panel) return false;
        showPanel(panel);
        return true;
      }catch(e){return false}
      finally{ window.__routing=false; }
    }
    function goHome(){
      try{if(typeof setGlobalFeedMode==='function')setGlobalFeedMode('extended')}catch(e){}
      showPanel('feed');
      try{window.scrollTo(0,0)}catch(e){}
    }
    function openPrivacyPage(opts){
      opts=opts||{};
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        if(pid && pid!=='panel-privacy'){
          window.__privacyFrom=pid.replace('panel-','');
        }
      }catch(e){}
      try{if(typeof closeSideMenu==='function') closeSideMenu()}catch(e){}
      showPanel('privacy', {fromRoute:!!opts.fromRoute, keepScroll:!!opts.keepScroll});
      try{window.scrollTo(0,0)}catch(e){}
      try{if(typeof mountFreeRemovalSlots==='function') mountFreeRemovalSlots()}catch(e){}
      return true;
    }
    function goBackFromPrivacy(){
      var from='';
      try{from=String(window.__privacyFrom||'')}catch(e){}
      window.__privacyFrom=null;
      if(from && from!=='privacy' && from!=='detail'){
        try{showPanel(from);return}catch(e){}
      }
      try{goHome()}catch(e){showPanel('feed')}
    }
    window.openPrivacyPage=openPrivacyPage;
    window.goBackFromPrivacy=goBackFromPrivacy;
    function isImageUrl(u){
      var s=String(u||'').split('?')[0].split('#')[0].toLowerCase();
      return /\.(jpe?g|png|gif|webp|avif|bmp|heic|heif)(\/)?$/.test(s);
    }
    function isVideoUrl(u){
      u=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
      var s=String(u||'').split('?')[0].split('#')[0].toLowerCase();
      if(!s)return false;
      if(isImageUrl(s))return false;
      if(/\.(mp4|webm|mov|m4v|m4a|ogg|qt)(\/)?$/.test(s))return true;
      if(s.indexOf('_v.mp4')>=0||s.indexOf('_v.webm')>=0||s.indexOf('_v.mov')>=0)return true;
      if(s.indexOf('/vid/')>=0 || s.indexOf('/videos/')>=0 || s.indexOf('/object/public/videos/')>=0 || s.indexOf('/object/public/vids/')>=0)return true;
      if(s.indexOf('/object/public/posts/')>=0 && /(_v\.|video)/.test(s))return true;
      return false;
    }
    function isVideoPost(p){
      if(!p)return false;
      if(p.media_type==='video'||p._kind==='video')return true;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s#]+/)}}
      if(!Array.isArray(tags))tags=[];
      var tagged=tags.map(function(t){return String(t||'').toLowerCase().replace(/^#/,'')}).indexOf('video')>=0;
      var urls=postMediaList(p).concat([p.media_url,p.video,p.image]);
      if(urls.some(isVideoUrl))return true;
      if(tagged && urls.some(function(u){return u && !isImageUrl(u)}))return true;
      return false;
    }
    function postMediaList(p){
      var imgs=(p&&p.images&&p.images.length)?p.images:((p&&p.image)?[p.image]:[]);
      return imgs.filter(Boolean);
    }
    function rememberVideos(list){
      try{
        var cur=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        (list||[]).forEach(function(p){
          if(!p||!p.id)return;
          cur=cur.filter(function(x){return String(x.id)!==String(p.id)});
          cur.unshift({id:p.id,user:p.user,title:p.title,desc:p.desc,tags:p.tags,image:p.image,images:p.images,poster:p.poster||'',media_url:p.media_url||p.video||p.image||'',thumb_url:p.thumb_url||p.poster||'',media_type:'video',video:p.video||p.media_url||'',created:p.created,expires:p.expires||0,views:p.views||0,likes:p.likes||0});
        });
        localStorage.setItem('rs_videos',JSON.stringify(cur.slice(0,200)));
      }catch(e){}
    }
    function mergeRememberedVideos(){
      try{
        var cur=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        cur.forEach(function(p){
          if(!(posts||[]).some(function(x){return String(x.id)===String(p.id)})){
            posts=posts||[];posts.push(p);
          }
        });
      }catch(e){}
    }
    function collectVideos(){
      mergeRememberedVideos();
      var all=(posts||[]).concat(window.normalFeedPosts||[]).concat(window.__videoCache||[]);
      var seen={};var list=[];
      all.forEach(function(p){
        if(!p||isDeletedId(p.id)||seen[String(p.id)])return;
        // Stories are ephemeral — never leak into Goontok / Print video pools.
        if(typeof isStoryPost==='function'&&isStoryPost(p))return;
        var media=postMediaList(p);
        if(p.video)media.push(p.video);
        if(p.image)media.push(p.image);
        var vids=media.filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)});
        var tagged=typeof isVideoPost==='function'&&isVideoPost(p);
        if(!vids.length && tagged){
          media.forEach(function(u){
            var s=String(u||'');
            if(s.indexOf('http')===0 && s.indexOf('.jpg')<0 && s.indexOf('.jpeg')<0 && s.indexOf('.png')<0 && s.indexOf('.webp')<0) vids.push(s);
          });
        }
        if(!vids.length)return;
        var src=vids[0];
        if(seen[String(p.id)]||seen['src:'+src])return;
        seen[String(p.id)]=1;
        seen['src:'+src]=1;
        list.push({p:p,src:src});
      });
      list.sort(function(a,b){return ((b.p&&b.p.created)||0)-((a.p&&a.p.created)||0)});
      window.__videoCache=list.map(function(it){return it.p});
      rememberVideos(window.__videoCache);
      return list;
    }
    function collectMediaTiles(){
      return collectVideos().slice(0,4);
    }
    function timeAgo(t){
      var d=Date.now()-(t||0);if(d<0)d=0;
      if(d<3600000)return Math.max(1,Math.floor(d/60000))+'m ago';
      if(d<86400000)return Math.floor(d/3600000)+'h ago';
      return Math.floor(d/86400000)+'d ago';
    }
    function loadVideoPosterMap(){
      try{return JSON.parse(localStorage.getItem('rs_vposter')||'{}')||{}}catch(e){return{}}
    }
    function cacheVideoPosterUrl(src, poster){
      src=String(src||'').trim(); poster=String(poster||'').trim();
      if(!src||!poster)return;
      try{
        var map=loadVideoPosterMap();
        map[src]=poster;
        var keys=Object.keys(map);
        if(keys.length>180){
          keys.slice(0, keys.length-140).forEach(function(k){delete map[k]});
        }
        localStorage.setItem('rs_vposter',JSON.stringify(map));
      }catch(e){
        try{
          // Quota — drop oldest half and retry once
          var map2=loadVideoPosterMap();
          var ks=Object.keys(map2);
          ks.slice(0, Math.floor(ks.length/2)).forEach(function(k){delete map2[k]});
          map2[src]=poster;
          localStorage.setItem('rs_vposter',JSON.stringify(map2));
        }catch(e2){}
      }
    }
    function videoPosterOf(p, src){
      function ok(u){
        u=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
        return u && !(typeof isVideoUrl==='function' && isVideoUrl(u)) && !/\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(String(u));
      }
      if(p&&ok(p.poster))return publicMediaUrl(p.poster);
      if(p&&ok(p.thumb_url))return publicMediaUrl(p.thumb_url);
      try{
        var tagged=typeof parseVthumbTag==='function'?parseVthumbTag(p&&p.tags):'';
        if(ok(tagged)) return tagged;
      }catch(e){}
      try{
        var map=loadVideoPosterMap();
        var pub=typeof publicMediaUrl==='function'?publicMediaUrl(src):src;
        if(src&&map[src])return map[src];
        if(pub&&map[pub])return map[pub];
        var imgs0=postMediaList(p||{});
        for(var i=0;i<imgs0.length;i++){
          var u=imgs0[i];
          if(map[u])return map[u];
          var pu=typeof publicMediaUrl==='function'?publicMediaUrl(u):u;
          if(pu&&map[pu])return map[pu];
        }
      }catch(e){}
      var imgs=postMediaList(p||{});
      var shot=imgs.filter(ok)[0];
      return shot?publicMediaUrl(shot):'';
    }
    function capturePosterFromVideoEl(v, src){
      try{
        if(!v||!v.videoWidth||!v.videoHeight)return '';
        var w=v.videoWidth,h=v.videoHeight,max=720;
        if(w>max){h=Math.round(h*(max/w));w=max}
        var c=document.createElement('canvas');c.width=w;c.height=h;
        c.getContext('2d').drawImage(v,0,0,w,h);
        var data=c.toDataURL('image/jpeg',0.72);
        if(data&&data.length>800){
          cacheVideoPosterUrl(src||v.getAttribute('data-src')||v.src||'', data);
          return data;
        }
      }catch(e){}
      return '';
    }
    window.capturePosterFromVideoEl=capturePosterFromVideoEl;
    window.cacheVideoPosterUrl=cacheVideoPosterUrl;
    window.__gtPosterJobs=window.__gtPosterJobs||{};
    function scheduleVideoPosterFill(src, applyFn){
      // Cache-only. Never spin up a secondary <video>/full download just for posters.
      // Durable thumbs are written at upload (R2 + vthumb) or via scripts/backfill-vthumbs.js.
      src=typeof publicMediaUrl==='function'?publicMediaUrl(src):String(src||'');
      if(!src||isImageUrl(src))return;
      var cached=videoPosterOf(null, src);
      if(cached){try{if(applyFn)applyFn(cached)}catch(e){}return}
    }
    window.scheduleVideoPosterFill=scheduleVideoPosterFill;
    function applyPosterToGtSlide(slide, poster){
      if(!slide||!poster)return;
      try{
        var media=slide.querySelector('.gt-media');
        if(!media)return;
        var pst=media.querySelector('.gt-poster');
        if(pst&&pst.tagName==='IMG'){
          pst.src=poster;pst.classList.remove('gt-poster-empty');
          return;
        }
        // Replace empty shell or video-frame poster with a real image thumb
        if(pst) pst.remove();
        var img=document.createElement('img');
        img.className='gt-poster';
        img.alt='';
        img.decoding='async';
        img.src=poster;
        media.insertBefore(img, media.firstChild);
        try{
          var main=media.querySelector('video[data-gt-vid]');
          if(main) main.setAttribute('poster', poster);
        }catch(e){}
      }catch(e){}
    }
    function playListedVideo(el, src, poster){
      if(!el||!src)return;
      if(el.querySelector('video')){try{el.querySelector('video').play()}catch(e){}return;}
      el.innerHTML='';
      var v=document.createElement('video');
      v.src=src;if(poster)v.poster=poster;
      v.controls=true;v.playsInline=true;v.setAttribute('playsinline','');v.autoplay=true;v.style.cssText='width:100%;max-height:420px;display:block;background:#000';
      el.appendChild(v);
      try{ bindVideoSeekBar(el, v); }catch(e){}
      try{v.play()}catch(e){}
    }
    window.playListedVideo=playListedVideo;
    function videoCard(it,mini){
      var p=it.p||{};
      var pid=String(p.id||'').replace(/'/g,'');
      var vid=isVideoUrl(it.src);
      var poster=videoPosterOf(p,it.src);
      if(!poster && it.src){
        try{
          scheduleVideoPosterFill(it.src, function(data){
            var row=document.querySelector('.vid-row[data-pid="'+String(p.id).replace(/"/g,'')+'"], .vid-card[data-pid="'+String(p.id).replace(/"/g,'')+'"]');
            if(!row||!data)return;
            var img=row.querySelector('img.vid-thumb-img, .vid-thumb img, img');
            if(img){img.src=typeof feedThumb==='function'?feedThumb(data,640):data;img.style.display='block'}
            try{p.poster=data;p.thumb_url=p.thumb_url||data}catch(e){}
          });
        }catch(e){}
      }
      var media;
      if(mini){
        if(poster) media='<img class="vid-thumb-img" src="'+esc(feedThumb(poster,360))+'" alt="" loading="lazy" decoding="async"/>';
        else media='<div class="vid-thumb-ph" style="width:100%;height:100%;min-height:120px;background:linear-gradient(160deg,#1a1024,#0a0a0a);display:flex;align-items:center;justify-content:center;color:#f5c518;font-size:28px">▶</div>';
        return '<div class="vid-card" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="openDetail('+jsId(p.id)+')">'+media+'<span class="vid-play" style="position:absolute;inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;pointer-events:none">▶</span></div>';
      }
      // Poster/image only — no secondary <video src> (avoids duplicate metadata/full downloads).
      media=poster
        ?('<div style="position:relative;width:100%;height:220px;background:#111;overflow:hidden"><img class="vid-thumb-img" src="'+esc(feedThumb(poster,640))+'" alt="" loading="lazy" decoding="async" style="width:100%;height:100%;object-fit:cover;display:block;background:#111"/></div>')
        :(vid
          ?('<div style="position:relative;width:100%;height:220px;background:#111;overflow:hidden;display:flex;align-items:center;justify-content:center"><div class="vid-thumb-ph" style="color:#f5c518;font-size:36px">▶</div></div>')
          :('<img class="vid-thumb-img" src="'+esc(it.src||'')+'" alt="" loading="lazy"/>'));
      var liked=false,saved=false;
      try{liked=!!(typeof getMyReaction==='function'&&getMyReaction(p))}catch(e){}
      try{saved=!!(typeof isSaved==='function'&&isSaved(p.id))}catch(e){}
      var topicChips='';
      try{
        var tg=p.tags||[];
        if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
        if(Array.isArray(tg)){
          topicChips=tg.map(function(t){return String(t||'').replace(/^#/,'').trim()}).filter(function(t){
            if(!t||t.length>24) return false;
            var low=t.toLowerCase();
            return ['video','goontok','normal_feed','exposed','man','woman','trans','other'].indexOf(low)<0 && low.indexOf('ext_')!==0 && low.indexOf('album:')!==0 && low.indexOf('del:')!==0 && low.indexOf('game_')!==0 && low.indexOf('anon_')!==0 && low.indexOf('uid:')!==0 && low.indexOf('account:')!==0;
          }).slice(0,3).map(function(t){return '<span class="vid-topic-chip">#'+esc(t)+'</span>'}).join('');
        }
      }catch(e){}
      var likeN=Number(p.likes||0)||0;
      var cmtN=0;
      try{
        cmtN=Number(p.comments_count||p.comment_count||0)||0;
        if(!cmtN && Array.isArray(p.comments)) cmtN=p.comments.length;
      }catch(eC){cmtN=0}
      // Catalog card — 16:9 thumb + title/creator/views + discreet like/comments row.
      return '<article class="vid-catalog-card" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="openDetail('+jsId(p.id)+')">'
        +'<div class="vid-thumb" onclick="event.stopPropagation();playListedVideo(this,\''+String(it.src||'').replace(/'/g,'')+'\',\''+String(poster||'').replace(/'/g,'')+'\')">'
        +(poster
          ?('<img class="vid-thumb-img" src="'+esc(feedThumb(poster,640))+'" alt="" loading="lazy" decoding="async"/>')
          :('<div class="vid-thumb-ph" style="width:100%;height:100%;min-height:96px;display:flex;align-items:center;justify-content:center;color:#f5c518;font-size:28px;background:#111">▶</div>'))
        +'<span class="vid-play" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;pointer-events:none">▶</span>'
        +'</div>'
        +'<div class="vid-catalog-body">'
        +'<h4>'+esc(p.title||'Video')+'</h4>'
        +'<div class="vid-meta">@'+esc(p.user||'')+' · '+timeAgo(p.created)+'<br>👀 <span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+(typeof displayViews==='function'?displayViews(p.views||0):(p.views||0))+'</span>'+(saved?' · saved':'')+'</div>'
        +'<div class="vid-acts" onclick="event.stopPropagation()">'
        +'<button type="button" class="btn-like'+(liked?' on liked':'')+'" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="quickLike('+jsId(p.id)+',event)">'+(liked?'♥':'♡')+' Like <span data-likes-id="'+String(p.id).replace(/"/g,'')+'">'+likeN+'</span></button>'
        +'<button type="button" onclick="openDetail('+jsId(p.id)+',true)">💬 Comments'+(cmtN?' <span data-comments-id="'+String(p.id).replace(/"/g,'')+'">'+cmtN+'</span>':'')+'</button>'
        +'</div>'
        +(topicChips?'<div class="vid-topics">'+topicChips+'</div>':'')
        +'</div></article>';
    }
    function _videoCardOldUnused(){ var p=it&&it.p; var media='';
      return '<div class="vid-card" onclick="openDetail(\''+String(p.id).replace(/'/g,'')+'\')">'+media+(mini?'':'<div class="t">'+esc(p.title||p.user||'Clip')+'</div><div class="m">@'+esc(p.user||'')+'</div>')+'</div>';
    }
    function renderHomeVideos(){
      var box=document.getElementById('home-videos');
      if(!box)return;
      var list=collectMediaTiles();
      if(!list.length){
        try{
          var cur=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
          list=cur.filter(function(p){
            if(isDeletedId(p.id))return false;
            var media=postMediaList(p);
            return media.some(isVideoUrl);
          }).slice(0,4).map(function(p){
            var media=postMediaList(p);
            return {p:p,src:media.filter(isVideoUrl)[0]};
          });
        }catch(e){}
      }
      box.innerHTML=list.length?list.map(function(it){return videoCard(it,true)}).join(''):'<div class="empty" style="grid-column:1/-1">No clips yet</div>';
    }
    function personalPageContact(){
      var tg='', tw='';
      try{tg=((document.getElementById('page-contact-tg')||{}).value||'').trim()}catch(e){}
      try{tw=((document.getElementById('page-contact-x')||{}).value||'').trim()}catch(e){}
      return {tg:tg.slice(0,60), tw:tw.slice(0,60)};
    }
    async function notifyPersonalPageRequest(opts){
      opts=opts||{};
      var user=(currentUser&&currentUser.name)||coinUserId()||'guest';
      user=String(user).replace(/^@/,'');
      var c=personalPageContact();
      if(!c.tg && !c.tw){
        toast('Add your Telegram or Twitter so admin can contact you');
        return false;
      }
      var contact='TG: '+(c.tg||'—')+' · X: '+(c.tw||'—');
      var amount=opts.amount||'1000 Coins';
      var msg='🌐 PERSONAL PAGE · @'+user+' · '+amount+' · contact '+contact+(opts.note?(' · '+opts.note):'');
      try{
        await cfCreateRequest({kind:'page_request',user:user,amount:amount,coins:opts.coins||0,provider:opts.provider||'fc',label:'PERSONAL PAGE',payload:{message:msg,telegram:c.tg,twitter:c.tw,product:'Personal page'}});
      }catch(e){console.warn('page request',e)}
      try{
        await notifyAdminPayment({kind:'page_request',user:user,amount:amount,label:'PERSONAL PAGE',message:msg});
      }catch(e){}
      if(window.sb){
        try{await sb.from('notifications').insert({to_username:'admin',from_username:user,type:'page_request',message:msg,created_at:new Date().toISOString(),read:false})}catch(e){}
      }
      try{
        await pushNotif(user,'admin','page_request_ack',null,'Personal page request received. Admin will contact you on '+(c.tg||c.tw)+'.');
      }catch(e){}
      return true;
    }
    async function buyPersonalPage(){
      var c=personalPageContact();
      if(!c.tg && !c.tw){toast('Add your Telegram or Twitter so admin can contact you');return}
      var ok=await spendFagCoins('page','personal');
      if(!ok){try{openCoinShop()}catch(e){}return}
      var sent=await notifyPersonalPageRequest({amount:'1000 Coins',coins:1000,provider:'fc',note:'paid with Coins'});
      if(sent) toast('Paid 1000 Coins. Admin was notified to contact you.');
    }
    async function confirmPersonalPagePaid(){
      var sent=await notifyPersonalPageRequest({amount:'$99',coins:0,provider:'throne',note:'I paid $99 on Throne'});
      if(sent) toast('Request sent. Admin will verify $99 and contact you.');
    }
    window.buyPersonalPage=buyPersonalPage;
    window.confirmPersonalPagePaid=confirmPersonalPagePaid;
    function rowLooksVideo(row){
      if(!row)return false;
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).toLowerCase().split(/[^a-z0-9_]+/)}}
      if(!Array.isArray(tags))tags=[];
      tags=tags.map(function(x){return String(x||'').toLowerCase()});
      if(tags.indexOf('video')>=0||tags.indexOf('videos')>=0)return true;
      var raw=String(row.image_url||row.image||'');
      if(/\.(mp4|webm|mov|m4v)(\?|$)/i.test(raw))return true;
      if(raw.indexOf('_v.mp4')>=0||raw.indexOf('_v.webm')>=0)return true;
      try{
        var imgs=parseImages(row.image_url||row.image||'');
        if((imgs||[]).some(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)}))return true;
      }catch(e){}
      return false;
    }
    function mergeVideoRow(row){
      if(!row||row.id==null)return;
      var mapped=null;
      try{if(typeof cfRowToFeed==='function' && (row.media_url||row.thumb_url||row.image_url)) mapped=cfRowToFeed(row.username?row:row)}catch(e){}
      var imgs=[];try{imgs=parseImages(row.image_url||row.media_url)}catch(e){imgs=row.image_url?[row.image_url]:[]}
      if(row.media_url && imgs.indexOf(row.media_url)<0) imgs.unshift(row.media_url);
      if(row.thumb_url && imgs.indexOf(row.thumb_url)<0) imgs.push(row.thumb_url);
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))tags=[];
      if(tags.indexOf('video')<0)tags=tags.concat(['video']);
      var poster=(row.thumb_url&&!(typeof isVideoUrl==='function'&&isVideoUrl(row.thumb_url)))?publicMediaUrl(row.thumb_url):publicMediaUrl(((imgs||[]).filter(function(u){return u&&!(typeof isVideoUrl==='function'&&isVideoUrl(u))})[0]||''));
      var vsrc=publicMediaUrl((imgs||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||row.media_url||imgs[0]||'');
      var rowExp=0;
      try{
        if(row.expires_at) rowExp=new Date(row.expires_at).getTime();
        else if(row.expires) rowExp=Number(row.expires)||0;
        if(!isFinite(rowExp)) rowExp=0;
      }catch(e){rowExp=0}
      try{
        var xm=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};
        if(xm[row.id]&&Number(xm[row.id].expires)>rowExp) rowExp=Number(xm[row.id].expires);
      }catch(e){}
      imgs=(imgs||[]).map(function(u){return publicMediaUrl(u)}).filter(Boolean);
      vsrc=publicMediaUrl(vsrc);
      poster=publicMediaUrl(poster);
      // Gallery must be video-only; thumbnails stay in poster/thumb_url.
      var splitM=typeof splitVideoAndPoster==='function'?splitVideoAndPoster(imgs.concat(vsrc?[vsrc]:[])):{videos:vsrc?[vsrc]:[],posters:poster?[poster]:[]};
      vsrc=publicMediaUrl(splitM.videos[0]||vsrc||'');
      poster=publicMediaUrl(poster||splitM.posters[0]||'');
      var post=mapped||{id:row.id,user:row.username||row.user||'anon',title:row.title||'',desc:row.description||row.desc||'',tags:tags,created:row.created_at?new Date(row.created_at).getTime():Date.now(),expires:0,views:row.views||0,likes:row.likes_count||row.likes||0,image:vsrc,images:vsrc?[vsrc]:[],poster:poster,video:vsrc,media_url:vsrc||publicMediaUrl(row.media_url)||'',thumb_url:poster,media_type:'video',featuredUntil:0,_kind:'video',_cf:true};
      post._kind='video';
      post.media_type=post.media_type||'video';
      post.media_url=publicMediaUrl(post.media_url||row.media_url||vsrc);
      post.video=publicMediaUrl(post.video||vsrc);
      post.image=publicMediaUrl(post.image||vsrc);
      post.images=post.media_url?[post.media_url]:[];
      post.thumb_url=publicMediaUrl(post.thumb_url||poster);
      post.poster=publicMediaUrl(post.poster||poster);
      post.expires=0;
      try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(post)}catch(e){}
      try{
        var opt=row.optimized_url||parseOptTag(post.tags)||'';
        if(opt) post.optimized_url=opt;
      }catch(e){}
      // Videos stay permanent even if a legacy expires_at was stored.
      post.expires=0;
      function upsert(arr){
        arr=arr||[];
        var i=-1;
        for(var n=0;n<arr.length;n++){
          if(String(arr[n].id)===String(post.id)) i=n;
          else if(post.video && (arr[n].video===post.video || arr[n].image===post.video)) i=n;
        }
        if(i<0) arr.unshift(post);
        else {
          var cur=arr[i];
          cur.image=cur.image||post.image;
          cur.video=cur.video||post.video;
          cur.poster=cur.poster||post.poster;
          cur.images=(post.images&&post.images.length)?post.images:cur.images;
          // Keep gallery video-only if a legacy thumb snuck into images[].
          try{if(typeof sanitizeVideoPostMedia==='function') sanitizeVideoPostMedia(cur)}catch(e){}
          cur.tags=post.tags||cur.tags;
          cur._kind='video';
          cur.expires=0;
        }
        return arr;
      }
      posts=upsert(posts);
      window.normalFeedPosts=upsert(window.normalFeedPosts||[]);
      // Keep the dedicated video cache in sync so Videos + GoonTok see publishes instantly.
      try{window.__videoCache=upsert(window.__videoCache||[])}catch(e){}
    }
    function sbRowToVideoRow(row){
      if(!row||row.id==null)return null;
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))tags=[];
      var imgs=[];
      try{imgs=parseImages(row.image_url||row.media_url||'')}catch(e){imgs=row.image_url?[row.image_url]:[]}
      try{
        // Albums often stash mp4s only in album: tags / @@ALBUM@@ markers.
        if(typeof unpackAlbumTags==='function') unpackAlbumTags(tags).forEach(function(u){if(u&&imgs.indexOf(u)<0)imgs.push(u)});
        if(typeof extractAlbumMarker==='function') extractAlbumMarker(row.description||row.desc||'').forEach(function(u){if(u&&imgs.indexOf(u)<0)imgs.push(u)});
      }catch(e){}
      imgs=(imgs||[]).map(function(u){return publicMediaUrl(u)}).filter(Boolean);
      var vsrc=(imgs||[]).filter(function(u){return typeof isVideoUrl==='function'&&isVideoUrl(u)})[0]||'';
      if(!vsrc && row.media_url && isVideoUrl(publicMediaUrl(row.media_url))) vsrc=publicMediaUrl(row.media_url);
      if(!vsrc) return null;
      if(tags.indexOf('video')<0) tags=tags.concat(['video']);
      var poster=publicMediaUrl((imgs||[]).filter(function(u){return u&&!isVideoUrl(u)})[0]||row.thumb_url||'');
      // Never echo the packed [video,thumb] JSON back into image_url — video URL only.
      return {
        id:row.id,
        username:row.username||row.user||'anon',
        title:row.title||'',
        description:row.description||row.desc||'',
        tags:tags,
        image_url:vsrc,
        media_url:vsrc,
        thumb_url:poster,
        optimized_url:row.optimized_url||'',
        media_type:'video',
        created_at:row.created_at||Date.now(),
        expires_at:null,
        views:row.views||0,
        likes_count:row.likes_count||row.likes||0
      };
    }
    async function fetchVideoPosts(){
      if(window.__vidFetchP && Date.now()-(window.__vidFetchAt||0)<15000) return window.__vidFetchP;
      window.__vidFetchAt=Date.now();
      window.__vidFetchP=(async function(){
      try{
        // Playback files are on Cloudflare R2. CF D1 /feed?type=video is empty
        // (POST /posts broken) — catalog is Supabase image_url → R2/worker keys.
        // Prefer same-origin /api/videos (rewrites worker /media to R2).
        var serverIds={};
        function ingestSbVideoRows(rows){
          (rows||[]).forEach(function(row){
            var v=sbRowToVideoRow(row);
            if(!v)return;
            serverIds[String(v.id)]=true;
            mergeVideoRow(v);
          });
        }
        // Prefer /api/videos (already scans SB). Only fan out extra REST when the catalog is thin.
        // posts.media_url does NOT exist — never put it in filters (400 kills the scan
        // and Videos/GoonTok shrink to ~1–2 tagged leftovers).
        var sbHeaders={
          apikey:SUPABASE_KEY,
          Authorization:'Bearer '+SUPABASE_KEY,
          Accept:'application/json'
        };
        var sbCols='id,username,title,tags,image_url,created_at,expires_at,views,likes_count';
        async function sbRestGet(path){
          for(var attempt=0;attempt<2;attempt++){
            try{
              var r=await fetchWithTimeout(SUPABASE_URL+path,{headers:sbHeaders,cache:'no-store'},9000);
              if(r&&r.ok){
                var j=await r.json();
                return Array.isArray(j)?j:[];
              }
              if(r&&(r.status===522||r.status===520||r.status===500||r.status===429)){
                await new Promise(function(res){setTimeout(res,400*(attempt+1))});
                continue;
              }
              return [];
            }catch(e){
              if(attempt>=1) return [];
              await new Promise(function(res){setTimeout(res,400*(attempt+1))});
            }
          }
          return [];
        }
        function countServerIds(){
          var n=0;try{Object.keys(serverIds).forEach(function(){n++})}catch(e){}
          return n;
        }
        // PRIMARY: *.mp4* works (~78 rows / <1s). *http%.mp4% / */media% currently 500.
        var primaryMp4='/rest/v1/posts?select='+sbCols+'&image_url=ilike.*.mp4*&order=created_at.desc&limit=100';
        try{
          var raced=await Promise.all([
            fetchWithTimeout('/api/videos',{cache:'no-store'},12000)
              .then(function(r){return r&&r.ok?r.json():null})
              .catch(function(){return null}),
            sbRestGet(primaryMp4)
          ]);
          if(raced[0]&&Array.isArray(raced[0].posts)&&raced[0].posts.length){
            ingestSbVideoRows(raced[0].posts);
          }
          ingestSbVideoRows(raced[1]||[]);
        }catch(e){console.warn('api/primary video race',e)}

        // CF feeds are often empty — never block catalog on them.
        try{
          Promise.resolve(fetchCfFeed('video', 50)).then(function(cf){
            (cf||[]).forEach(function(row){
              if(!row||row.id==null)return;
              if(row.media_type==='video' || (typeof isVideoPost==='function' && isVideoPost(row)) ||
                 (typeof isVideoUrl==='function' && (isVideoUrl(row.media_url)||isVideoUrl(row.video)||isVideoUrl(row.image)))){
                serverIds[String(row.id)]=true;
                try{mergeVideoRow(row.username!=null?row:{
                  id:row.id,username:row.user,title:row.title,description:row.desc,tags:row.tags,
                  media_url:row.media_url||row.video||row.image,thumb_url:row.thumb_url||row.poster,
                  media_type:'video',created_at:row.created,expires_at:row.expires?new Date(row.expires).toISOString():null,
                  views:row.views,likes_count:row.likes
                })}catch(e){}
              }
            });
          }).catch(function(){});
        }catch(e){}

        // Skip duplicate webm/mov/tag + supabase-js triple query when primary catalog is healthy.
        var gotPrimary=countServerIds();
        if(gotPrimary<24){
          try{
            var sbPaths=[
              '/rest/v1/posts?select='+sbCols+'&image_url=ilike.*.webm*&order=created_at.desc&limit=40',
              '/rest/v1/posts?select='+sbCols+'&image_url=ilike.*.mov*&order=created_at.desc&limit=40',
              '/rest/v1/posts?select='+sbCols+'&tags=cs.%7Bvideo%7D&order=created_at.desc&limit=80',
              '/rest/v1/posts?select='+sbCols+'&tags=cs.%7Bgoontok%7D&order=created_at.desc&limit=80'
            ];
            var sbRest=await Promise.all(sbPaths.map(sbRestGet));
            sbRest.forEach(ingestSbVideoRows);
            if(countServerIds()<8){
              ingestSbVideoRows(await sbRestGet(primaryMp4));
            }
          }catch(e){console.warn('sb video rest batch',e)}
          if(sb && countServerIds()<24){
            try{
              var sbColsJs='id,username,title,tags,image_url,created_at,expires_at,views,likes_count';
              var sbJs=await Promise.all([
                sb.from('posts').select(sbColsJs).ilike('image_url','%.mp4%').order('created_at',{ascending:false}).limit(100),
                sb.from('posts').select(sbColsJs).contains('tags',['video']).order('created_at',{ascending:false}).limit(80),
                sb.from('posts').select(sbColsJs).contains('tags',['goontok']).order('created_at',{ascending:false}).limit(80)
              ].map(function(p){
                return Promise.resolve(p).then(function(r){return (r&&!r.error&&r.data)||[]}).catch(function(){return []});
              }));
              sbJs.forEach(ingestSbVideoRows);
            }catch(e){}
          }
        }

        try{
          var current=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
          current=current.filter(function(p){
            if(!p||!p.id)return false;
            if(isDeletedId(p.id))return false;
            if(p.media_url && typeof isVideoUrl==='function' && !isVideoUrl(p.media_url) && !isVideoUrl(p.image||'')) return false;
            return true;
          });
          current.forEach(function(p){
            try{mergeVideoRow({
              id:p.id,username:p.user,title:p.title,description:p.desc,tags:p.tags||['video'],
              media_url:p.media_url||p.video||p.image,thumb_url:p.thumb_url||p.poster,
              media_type:'video',created_at:p.created,expires_at:p.expires?new Date(p.expires).toISOString():null,
              views:p.views,likes_count:p.likes
            })}catch(e){}
          });
          localStorage.setItem('rs_videos',JSON.stringify(current.slice(0,200)));
        }catch(e){}

        try{
          posts=(posts||[]).filter(function(p){return !isDeletedId(p.id)});
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return !isDeletedId(p.id)});
          window.__videoCache=(window.__videoCache||[]).filter(function(p){return !isDeletedId(p.id)});
        }catch(e){}
      }catch(e){
        console.warn('cf videos',e);
      }

      try{
        rememberVideos((posts||[]).filter(function(p){return !isDeletedId(p.id)&&isVideoPost(p)}));
      }catch(e){}
      // Rebuild video cache so Videos grid + GoonTok see the full Supabase set
      try{
        var rebuilt=collectVideos();
        window.__videoCache=(rebuilt||[]).map(function(it){return it.p}).filter(Boolean);
        // Newest first for TikTok-style discovery
        window.__videoCache.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
      }catch(e){}
      })();
      return window.__vidFetchP;
    }
    window.fetchVideoPosts=fetchVideoPosts;
    window.collectVideos=collectVideos;

    function renderVideos(){
      var box=document.getElementById('videos-grid');
      fetchVideoPosts().then(function(){drawVideoGrid()});
      drawVideoGrid();
    }
    function drawVideoGrid(){
      var box=document.getElementById('videos-grid');
      var q=((document.getElementById('videos-search')||{}).value||'').toLowerCase().trim();
      var list=collectVideos();
      var g=window.__videoFilter||'views';
      if(g==='man'||g==='woman'||g==='trans'||g==='other')list=list.filter(function(it){
        var tags=(it.p&&it.p.tags)||[];
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
        return (tags.join(' ')+' '+(it.p.title||'')).toLowerCase().indexOf(g)>=0;
      });
      if(g==='new'){
        list=list.slice().sort(function(a,b){return (Number(b.p&&b.p.created)||0)-(Number(a.p&&a.p.created)||0)});
      }else if(g==='trending'){
        list=list.slice().sort(function(a,b){
          var pa=a.p||{}, pb=b.p||{};
          var ageA=Math.max(1,(Date.now()-(Number(pa.created)||0))/3600000);
          var ageB=Math.max(1,(Date.now()-(Number(pb.created)||0))/3600000);
          var sa=((Number(pa.views)||0)*0.4+(Number(pa.likes)||0)*8)/Math.pow(ageA/12,0.7);
          var sb=((Number(pb.views)||0)*0.4+(Number(pb.likes)||0)*8)/Math.pow(ageB/12,0.7);
          if(sb!==sa) return sb-sa;
          return (Number(pb.created)||0)-(Number(pa.created)||0);
        });
      }else{
        // Most Viewed (default catalog sort)
        list=list.slice().sort(function(a,b){
          var va=Number(a.p&&a.p.views)||0, vb=Number(b.p&&b.p.views)||0;
          if(vb!==va) return vb-va;
          return (Number(b.p&&b.p.created)||0)-(Number(a.p&&a.p.created)||0);
        });
      }
      if(q)list=list.filter(function(it){
        var p=it.p||{};
        return (String(p.title||'')+' '+String(p.user||'')+' '+String((p.tags||[]).join(' '))).toLowerCase().indexOf(q)>=0;
      });
      if(box)box.innerHTML=list.length?list.map(function(it){return videoCard(it,false)}).join(''):'<div class="empty" style="grid-column:1/-1">No videos yet. Upload a clip (max 100 MB).</div>';
      try{prefetchAvatars(list.map(function(it){return it.p}))}catch(e){}
      try{bindImpressions('videos')}catch(e){}
      renderHomeVideos();
      var up=document.getElementById('video-upload');
      if(up && !up._bound){up._bound=1;up.onchange=function(e){startVideoPost(e)}}
    }
    function openVideoComposer(){
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      showPanel('video-post');
      var up=document.getElementById('video-upload');
      if(up && !up._bound){up._bound=1;up.onchange=function(e){startVideoPost(e)}}
    }
    window.openVideoComposer=openVideoComposer;
    window.__videoFilter='views';
    window.__vpGender='man';
    function setVideoFilter(g){
      g=String(g||'views');
      if(g==='all'||g==='recommended') g='views';
      window.__videoFilter=g;
      document.querySelectorAll('.vf').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-g')===window.__videoFilter)});
      renderVideos();
    }
    function setVpGender(g){
      window.__vpGender=g||'man';
      document.querySelectorAll('.vg').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-g')===window.__vpGender)});
    }
    function showVideoProgress(title,status,pct){
      pct=Math.max(0,Math.min(100,Number(pct)||0));
      var m=document.getElementById('video-upload-progress');
      if(m){m.classList.add('show');m.setAttribute('aria-hidden','false')}
      var t=document.getElementById('vup-title'),s=document.getElementById('vup-status');
      var f=document.getElementById('vup-fill'),p=document.getElementById('vup-percent');
      if(t)t.textContent=title||'Preparing video…';if(s)s.textContent=status||'Please wait';
      if(f)f.style.width=pct+'%';if(p)p.textContent=Math.round(pct)+'%';
      var box=document.getElementById('vp-inline-progress');
      if(box){
        box.style.display='block';
        var it=document.getElementById('vp-inline-title'),is=document.getElementById('vp-inline-status');
        var iff=document.getElementById('vp-inline-fill'),ip=document.getElementById('vp-inline-pct');
        if(it)it.textContent=title||'Uploading…';
        if(is)is.textContent=status||'Please wait';
        if(iff)iff.style.width=pct+'%';
        if(ip)ip.textContent=Math.round(pct)+'%';
      }
    }
    function updateVideoProgress(title,status,pct){showVideoProgress(title,status,pct)}
    function hideVideoProgress(){
      var m=document.getElementById('video-upload-progress');
      if(m){m.classList.remove('show');m.setAttribute('aria-hidden','true')}
    }
    function startVideoProgressTicker(from,to,duration){
      var start=Date.now(),timer=setInterval(function(){
        var pct=from+(to-from)*Math.min(1,(Date.now()-start)/duration);
        updateVideoProgress('Uploading video…','Sending your video securely',pct);
        if(pct>=to)clearInterval(timer);
      },180);
      return timer;
    }

    async function startVideoPost(e){
      var f=(e.target.files||[])[0];
      e.target.value='';
      if(!f)return;
      if(f.size>100*1024*1024){toast('Max 100 MB');return}

      // Do NOT transcode the video in the iPhone/browser.
      // That was the main source of freezes and failed publishes.
      window.__vpFile=f;
      window.__vpData=null;
      window.__vpPosterBlob=null;
      window.__vpPosterDataUrl='';

      showVideoProgress('Video ready','Making thumbnail · '+Math.max(1,Math.round(f.size/1024/1024))+' MB',8);
      try{
        if(window.__vpBlobUrl){try{URL.revokeObjectURL(window.__vpBlobUrl)}catch(err){}}
        var url=URL.createObjectURL(f);window.__vpBlobUrl=url;
        var prev=document.getElementById('vp-preview');
        if(prev)prev.innerHTML='<video src="'+url+'" controls playsinline preload="metadata" style="width:100%;max-height:240px;background:#111;border-radius:12px"></video>';
      }catch(err){}
      grabVideoPoster(f).then(function(shot){
        if(!shot){hideVideoProgress();toast('Video ready');return}
        window.__vpPosterBlob=shot;
        try{
          var r=new FileReader();
          r.onload=function(){
            window.__vpPosterDataUrl=r.result||'';
            var prev=document.getElementById('vp-preview');
            if(prev && window.__vpPosterDataUrl){
              var img=prev.querySelector('img.vp-thumb');
              if(!img){img=document.createElement('img');img.className='vp-thumb';img.style.cssText='width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-bottom:8px';prev.insertBefore(img,prev.firstChild)}
              img.src=window.__vpPosterDataUrl;
            }
          };
          r.readAsDataURL(shot);
        }catch(e){}
        hideVideoProgress();
        toast('Video ready');
      });
    }
    function safeCompressVideoFile(file,onProgress){
      // Kept as a compatibility helper for older callers, but never used
      // for the dedicated video publisher. Returning the original File is
      // intentional: transcoding on mobile is slow and unreliable.
      if(onProgress)try{onProgress(100)}catch(e){}
      return Promise.resolve(file);
    }
    function shrinkVideoFile(file){
      return new Promise(function(resolve){
        if(!file)return resolve(file);
        if(file.size<6*1024*1024)return resolve(file);
        var url=URL.createObjectURL(file);
        var v=document.createElement('video');
        v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;
        var done=false;
        function fail(){if(done)return;done=true;URL.revokeObjectURL(url);resolve(file)}
        v.onerror=fail;
        setTimeout(fail,25000);
        v.onloadeddata=function(){
          try{
            var w=v.videoWidth||640,h=v.videoHeight||360,max=480;
            if(w>max){h=Math.round(h*(max/w));w=max}
            var c=document.createElement('canvas');c.width=w;c.height=h;
            var ctx=c.getContext('2d');
            if(!c.captureStream||typeof MediaRecorder==='undefined')return fail();
            var stream=c.captureStream(12);
            var mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp8')?'video/webm;codecs=vp8':'video/webm';
            var rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:350000});
            var chunks=[];
            rec.ondataavailable=function(ev){if(ev.data&&ev.data.size)chunks.push(ev.data)};
            rec.onstop=function(){
              URL.revokeObjectURL(url);
              done=true;
              var blob=new Blob(chunks,{type:'video/webm'});
              if(blob.size<1000)return resolve(file);
              resolve(new File([blob],'clip.webm',{type:'video/webm'}));
            };
            rec.start(200);
            var t=0,dur=Math.min(isFinite(v.duration)?v.duration:20,60);
            function tick(){
              if(t>=dur){try{rec.stop()}catch(e){}return}
              try{v.currentTime=t}catch(e){}
              try{ctx.drawImage(v,0,0,w,h)}catch(e){}
              t+=1/12;
              setTimeout(tick,90);
            }
            tick();
          }catch(e){fail()}
        };
      });
    }
    function grabVideoPosterFromUrl(url){
      return new Promise(function(resolve){
        try{
          // Prefer Worker URL for canvas (CORS *). R2 public host has no ACAO → tainted canvas.
          var playUrl=typeof publicMediaUrl==='function'?publicMediaUrl(url):url;
          url=(typeof fetchableMediaUrl==='function'?fetchableMediaUrl(url):'')||playUrl;
          var v=document.createElement('video');
          v.muted=true;v.playsInline=true;v.preload='auto';
          // Try CORS first (Worker /media). If that fails, retry R2 without crossOrigin.
          var triedNoCors=false;
          function arm(cross, usePlay){
            try{if(cross)v.crossOrigin='anonymous';else v.removeAttribute('crossorigin')}catch(e){}
            try{v.src=usePlay?playUrl:url}catch(e){}
          }
          var done=false;
          function fail(){
            if(done)return;
            if(!triedNoCors){
              triedNoCors=true;
              arm(false, true);
              try{v.load()}catch(e){}
              return;
            }
            done=true;resolve(null);
          }
          setTimeout(fail,9000);
          v.onerror=fail;
          v.onloadeddata=function(){try{v.currentTime=Math.min(1.1,Math.max(0.4,(v.duration||2)*0.1))}catch(e){fail()}};
          v.onseeked=function(){
            if(done)return;
            try{
              var w=v.videoWidth||640,h=v.videoHeight||360,max=640;
              if(w>max){h=Math.round(h*(max/w));w=max}
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(v,0,0,w,h);
              c.toBlob(function(blob){done=true;resolve(blob&&blob.size>400?blob:null)},'image/jpeg',0.72);
            }catch(e){fail()}
          };
          arm(true, false);
        }catch(e){resolve(null)}
      });
    }
    function grabVideoPoster(file){
      return new Promise(function(resolve){
        try{
          var url=URL.createObjectURL(file);
          var v=document.createElement('video');
          v.muted=true;v.playsInline=true;v.preload='auto';
          v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
          v.src=url;
          var done=false;
          function finish(blob){
            if(done)return;done=true;
            try{URL.revokeObjectURL(url)}catch(e){}
            resolve(blob&&blob.size>400?blob:null);
          }
          function snap(){
            if(done)return;
            try{
              var w=v.videoWidth||640,h=v.videoHeight||360,max=720;
              if(!w||!h)return false;
              if(w>max){h=Math.round(h*(max/w));w=max}
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(v,0,0,w,h);
              c.toBlob(function(blob){finish(blob)},'image/jpeg',0.78);
              return true;
            }catch(e){return false}
          }
          function seekBit(){
            try{
              var d=isFinite(v.duration)&&v.duration>0?v.duration:2;
              v.currentTime=Math.min(0.35, Math.max(0.05, d*0.04));
            }catch(e){snap()}
          }
          v.onerror=function(){finish(null)};
          v.onloadedmetadata=seekBit;
          v.onloadeddata=function(){if(!snap())seekBit()};
          v.onseeked=function(){snap()};
          v.oncanplay=function(){if(v.videoWidth)snap()};
          try{var p=v.play();if(p&&p.then)p.then(function(){try{v.pause()}catch(e){}seekBit()}).catch(function(){seekBit()})}catch(e){seekBit()}
          setTimeout(function(){if(!done){if(!snap())finish(null)}},8000);
        }catch(e){resolve(null)}
      });
    }
    // MP4 Fast Start remux (equivalent to: ffmpeg -c copy -movflags +faststart).
    // Detects moov-at-end, relocates moov before mdat, no recompress / quality loss.
    function __mp4ReadU32(u8, off){return ((u8[off]<<24)|(u8[off+1]<<16)|(u8[off+2]<<8)|u8[off+3])>>>0}
    function __mp4WriteU32(u8, off, val){val=val>>>0;u8[off]=(val>>>24)&255;u8[off+1]=(val>>>16)&255;u8[off+2]=(val>>>8)&255;u8[off+3]=val&255}
    function __mp4ReadU64(u8, off){return __mp4ReadU32(u8,off)*4294967296+__mp4ReadU32(u8,off+4)}
    function __mp4WriteU64(u8, off, val){__mp4WriteU32(u8,off,Math.floor(val/4294967296)>>>0);__mp4WriteU32(u8,off+4,val>>>0)}
    function __mp4TypeAt(u8, off){return String.fromCharCode(u8[off],u8[off+1],u8[off+2],u8[off+3])}
    function inspectMp4Buffer(buf){
      try{
        var u8=buf instanceof Uint8Array?buf:new Uint8Array(buf);
        if(!u8||u8.length<16) return {ok:false,reason:'too_small',faststart:false};
        var boxes=[], offset=0;
        while(offset+8<=u8.length){
          var size=__mp4ReadU32(u8,offset), type=__mp4TypeAt(u8,offset+4), header=8;
          if(size===1){if(offset+16>u8.length)break;size=__mp4ReadU64(u8,offset+8);header=16}
          else if(size===0) size=u8.length-offset;
          if(size<header||offset+size>u8.length)break;
          boxes.push({type:type,offset:offset,size:size,header:header});
          offset+=size;
        }
        var moov=null,mdat=null;
        for(var i=0;i<boxes.length;i++){
          if(boxes[i].type==='moov'&&!moov) moov=boxes[i];
          if(boxes[i].type==='mdat'&&!mdat) mdat=boxes[i];
        }
        return {ok:!!(moov&&mdat),reason:(!moov?'no_moov':(!mdat?'no_mdat':'ok')),boxes:boxes,moov:moov,mdat:mdat,faststart:!!(moov&&mdat&&moov.offset<mdat.offset),size:u8.length,u8:u8};
      }catch(e){return {ok:false,reason:'parse_error',faststart:false}}
    }
    function __mp4PatchChunkOffsets(moov, delta){
      if(!delta) return moov;
      var out=new Uint8Array(moov.length); out.set(moov);
      var stack=[{start:8,end:out.length}];
      while(stack.length){
        var cur=stack.pop(), i=cur.start;
        while(i+8<=cur.end){
          var size=__mp4ReadU32(out,i), typ=__mp4TypeAt(out,i+4), hdr=8;
          if(size===1){if(i+16>cur.end)break;size=__mp4ReadU64(out,i+8);hdr=16}
          else if(size===0) size=cur.end-i;
          if(size<hdr||i+size>cur.end)break;
          if(typ==='trak'||typ==='mdia'||typ==='minf'||typ==='stbl'||typ==='edts') stack.push({start:i+hdr,end:i+size});
          else if(typ==='stco'){
            var n=__mp4ReadU32(out,i+hdr+4), p=i+hdr+8;
            for(var s=0;s<n&&p+4<=i+size;s++,p+=4) __mp4WriteU32(out,p,__mp4ReadU32(out,p)+delta);
          }else if(typ==='co64'){
            var n64=__mp4ReadU32(out,i+hdr+4), q=i+hdr+8;
            for(var c=0;c<n64&&q+8<=i+size;c++,q+=8) __mp4WriteU64(out,q,__mp4ReadU64(out,q)+delta);
          }
          i+=size;
        }
      }
      return out;
    }
    function remuxMp4FastStartBuffer(buf){
      var info=inspectMp4Buffer(buf);
      if(!info.ok) return {ok:false,changed:false,buffer:info.u8||null,error:info.reason||'bad_mp4'};
      if(info.faststart) return {ok:true,changed:false,buffer:info.u8,info:info};
      var u8=info.u8, boxes=info.boxes, moovBox=info.moov;
      var head=[], tail=[], seenMdat=false;
      for(var j=0;j<boxes.length;j++){
        var bx=boxes[j];
        if(bx.type==='moov') continue;
        if(bx.type==='mdat') seenMdat=true;
        if(!seenMdat) head.push(bx); else tail.push(bx);
      }
      var moovBytes=u8.subarray(moovBox.offset, moovBox.offset+moovBox.size);
      var patched=__mp4PatchChunkOffsets(moovBytes, moovBox.size);
      var out=new Uint8Array(u8.length), o=0;
      for(var a=0;a<head.length;a++){out.set(u8.subarray(head[a].offset,head[a].offset+head[a].size),o);o+=head[a].size}
      out.set(patched,o); o+=patched.length;
      for(var t=0;t<tail.length;t++){out.set(u8.subarray(tail[t].offset,tail[t].offset+tail[t].size),o);o+=tail[t].size}
      if(o!==u8.length) return {ok:false,changed:false,buffer:u8,error:'size_mismatch'};
      var check=inspectMp4Buffer(out);
      if(!check.ok||!check.faststart) return {ok:false,changed:false,buffer:u8,error:'validate_failed'};
      return {ok:true,changed:true,buffer:out,info:check};
    }
    async function ensureMp4FastStart(file, opts){
      // opts.silent: background optimize must NEVER show the upload progress modal
      // (same ghost-UI leak that compressVideoForUpload already guards against).
      opts=opts||{};
      var showUi=!!opts.showProgress || (!opts.silent && !!window.__publishingVideo);
      try{
        if(!file) return file;
        var name=String(file.name||'').toLowerCase();
        var type=String(file.type||'').toLowerCase();
        var isMp4=(type.indexOf('mp4')>=0)||/\.mp4$/i.test(name)||/\.m4v$/i.test(name);
        if(!isMp4) return file;
        // Skip huge in-browser remux to avoid iPhone OOM; R2 Range still plays moov-at-end.
        if(file.size>55*1024*1024) return file;
        if(showUi){
          try{if(typeof updateVideoProgress==='function') updateVideoProgress('Preparing video…','Fast Start remux (no quality loss)',10)}catch(e){}
        }
        var ab=await file.arrayBuffer();
        var before=inspectMp4Buffer(ab);
        if(!before.ok) return file;
        if(before.faststart){ file.__rsFastStart=1; return file; }
        var remuxed=remuxMp4FastStartBuffer(ab);
        if(!remuxed.ok||!remuxed.changed||!remuxed.buffer){
          // Keep original intact — never publish a broken processed file.
          return file;
        }
        var out=new File([remuxed.buffer], file.name||('gt_'+Date.now()+'.mp4'), {type:file.type||'video/mp4'});
        out.__rsFastStart=1;
        try{if(file.__rsOptimized) out.__rsOptimized=1}catch(e){}
        return out;
      }catch(e){
        console.warn('faststart skip', e);
        return file;
      }
    }
    window.inspectMp4Buffer=inspectMp4Buffer;
    window.remuxMp4FastStartBuffer=remuxMp4FastStartBuffer;
    window.ensureMp4FastStart=ensureMp4FastStart;
    async function persistVthumbForPost(postId, posterUrl){
      try{
        if(!postId||!posterUrl) return false;
        if(typeof isVideoUrl==='function' && isVideoUrl(posterUrl)) return false;
        var list=(window.__videoCache||[]).concat(posts||[]);
        var post=null;
        for(var i=0;i<list.length;i++){ if(String(list[i].id)===String(postId)){ post=list[i]; break; } }
        var tags=(post&&post.tags)||[];
        if(typeof tags==='string'){ try{tags=JSON.parse(tags)}catch(e){tags=[]} }
        if(!Array.isArray(tags)) tags=[];
        if(typeof withVthumbTag==='function') tags=withVthumbTag(tags, posterUrl);
        if(post){ post.tags=tags; post.poster=posterUrl; post.thumb_url=posterUrl; }
        if(typeof patchCfPost==='function'){
          await patchCfPost(postId, {tags:tags, thumb_url:posterUrl});
          return true;
        }
      }catch(e){}
      return false;
    }
    // Controlled recovery for old posts missing vthumb: at most one durable upload at a time,
    // only from an already-decoded main player frame (never a full remote download).
    window.__gtVthumbPersist=window.__gtVthumbPersist||{};
    async function maybePersistPosterFromActivePlayer(v, src){
      try{
        var id=v&&(v.getAttribute('data-gid')||'');
        if(!id||!src) return;
        if(window.__gtVthumbPersist[id]) return;
        var existing=typeof videoPosterOf==='function'?videoPosterOf(null, src):'';
        if(existing && String(existing).indexOf('http')===0) return;
        var data=typeof capturePosterFromVideoEl==='function'?capturePosterFromVideoEl(v, src):'';
        if(!data||data.indexOf('data:')!==0) return;
        window.__gtVthumbPersist[id]=1;
        var blob=await (await fetch(data)).blob();
        if(!blob||blob.size<400){ delete window.__gtVthumbPersist[id]; return; }
        var thumbFile=new File([blob],'vthumb_'+id+'_'+Date.now()+'.jpg',{type:'image/jpeg'});
        var url='';
        try{ if(typeof uploadCfFile==='function') url=await uploadCfFile(thumbFile); }catch(e){}
        if(!url){ delete window.__gtVthumbPersist[id]; return; }
        cacheVideoPosterUrl(src, url);
        await persistVthumbForPost(id, url);
      }catch(e){ try{delete window.__gtVthumbPersist[id]}catch(e2){} }
    }
    window.maybePersistPosterFromActivePlayer=maybePersistPosterFromActivePlayer;
    window.persistVthumbForPost=persistVthumbForPost;

    async function compressVideoForUpload(file, opts){
      // Best-effort mobile-friendly re-encode for huge originals (keeps payments/publish flow intact).
      // CRITICAL: never publish a recompressed clip that drops/kills the audio track.
      // Prior MediaRecorder path muted the source element → MediaElementSource went silent after
      // ~1–2s (or entirely), which matched "audio disappears after 2 seconds" on Wall/Feed.
      // Prefer returning the original (Fast Start remux preserves AAC/audio bit-exact) unless
      // we can verify the output kept a live audio track for the full duration.
      // opts.silent: background optimize must NEVER show the upload progress modal.
      opts=opts||{};
      var showUi=!!opts.showProgress || (!opts.silent && !!window.__publishingVideo);
      function prog(title,status,pct){
        if(!showUi)return;
        try{if(typeof updateVideoProgress==='function') updateVideoProgress(title,status,pct)}catch(e){}
      }
      try{
        if(!file||file.size<18*1024*1024)return file;
        if(typeof MediaRecorder==='undefined')return file;
        var url=URL.createObjectURL(file);
        var v=document.createElement('video');
        // Must NOT stay muted — muted elements feed silence into MediaElementSource.
        v.muted=false;v.volume=0.0001;v.playsInline=true;v.src=url;
        await new Promise(function(res,rej){
          v.onloadedmetadata=function(){res()};
          v.onerror=function(){rej(new Error('meta'))};
          setTimeout(function(){rej(new Error('meta timeout'))},8000);
        });
        var inputHasAudio=false;
        try{
          // captureStream exposes tracks when the element has decoded an audio stream.
          if(typeof v.captureStream==='function'){
            var probe=v.captureStream();
            inputHasAudio=!!(probe&&probe.getAudioTracks&&probe.getAudioTracks().length);
            try{probe.getTracks().forEach(function(t){t.stop()})}catch(e){}
          }
        }catch(e){}
        // Heuristic: most phone camera uploads include audio; assume yes unless proven empty.
        if(!inputHasAudio) inputHasAudio=true;
        var maxW=720;
        var vw=v.videoWidth||720, vh=v.videoHeight||1280;
        var w=vw, h=vh;
        if(w>maxW){h=Math.round(h*(maxW/w));w=maxW}
        var canvas=document.createElement('canvas');
        canvas.width=w;canvas.height=h;
        var ctx=canvas.getContext('2d');
        if(!v.captureStream && !canvas.captureStream){URL.revokeObjectURL(url);return file}
        var stream=canvas.captureStream?canvas.captureStream(24):null;
        if(!stream){URL.revokeObjectURL(url);return file}
        var audioOk=false;
        var aCtx=null;
        try{
          aCtx=new (window.AudioContext||window.webkitAudioContext)();
          try{ if(aCtx.state==='suspended') await aCtx.resume(); }catch(e){}
          var srcNode=aCtx.createMediaElementSource(v);
          var dest=aCtx.createMediaStreamDestination();
          // Do NOT connect to aCtx.destination (avoids speaker feedback / ducking).
          srcNode.connect(dest);
          var aTracks=dest.stream.getAudioTracks?dest.stream.getAudioTracks():[];
          if(aTracks&&aTracks.length){
            aTracks.forEach(function(t){stream.addTrack(t)});
            audioOk=true;
          }
        }catch(e){ audioOk=false; }
        // If we cannot attach a real audio track, keep the original file intact
        // (Fast Start remux still runs later and preserves AAC/audio fully).
        if(inputHasAudio && !audioOk){
          try{URL.revokeObjectURL(url)}catch(e){}
          try{ if(aCtx) aCtx.close(); }catch(e){}
          return file;
        }
        var mime='';
        // Prefer codecs that keep an audio stream. Avoid bare video/webm / video/mp4
        // that some engines accept as video-only.
        ['video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/mp4'].forEach(function(m){
          if(!mime && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) mime=m;
        });
        if(!mime){URL.revokeObjectURL(url);try{if(aCtx)aCtx.close()}catch(e){}return file}
        // If the only supported mime has no audio codec token and input has audio, skip.
        if(inputHasAudio && /webm/i.test(mime) && !/opus|vorbis/i.test(mime)){
          URL.revokeObjectURL(url);try{if(aCtx)aCtx.close()}catch(e){}return file;
        }
        var chunks=[];
        var rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1800000});
        rec.ondataavailable=function(ev){if(ev.data&&ev.data.size)chunks.push(ev.data)};
        var done=new Promise(function(res){rec.onstop=function(){res()}});
        prog('Compressing video…','Making a mobile-friendly copy (keeping audio)',12);
        rec.start(250);
        v.playbackRate=1;
        await v.play().catch(function(){});
        // Keep element unmuted for the audio graph; tiny volume avoids speaker bleed.
        try{v.muted=false;v.volume=0.0001}catch(e){}
        var draw=function(){
          if(v.paused||v.ended)return;
          ctx.drawImage(v,0,0,w,h);
          requestAnimationFrame(draw);
        };
        draw();
        var fullMs=Math.min(90000, (v.duration||30)*1000+500);
        await new Promise(function(res){
          v.onended=function(){res()};
          setTimeout(function(){try{v.pause()}catch(e){}res()}, fullMs);
        });
        try{rec.stop()}catch(e){}
        await done;
        try{URL.revokeObjectURL(url)}catch(e){}
        try{ if(aCtx) aCtx.close(); }catch(e){}
        if(!chunks.length)return file;
        var blob=new Blob(chunks,{type:mime});
        if(blob.size<50000 || blob.size>file.size*0.98)return file;
        // Verify the recompressed clip still has an audio track when the source did.
        if(inputHasAudio){
          var kept=false;
          try{
            var checkUrl=URL.createObjectURL(blob);
            var cv=document.createElement('video');
            cv.muted=true;cv.preload='metadata';cv.src=checkUrl;
            await new Promise(function(res){
              var to=setTimeout(function(){res()},5000);
              cv.onloadedmetadata=function(){clearTimeout(to);res()};
              cv.onerror=function(){clearTimeout(to);res()};
            });
            try{
              if(typeof cv.captureStream==='function'){
                try{await cv.play()}catch(e){}
                var cs=cv.captureStream();
                kept=!!(cs&&cs.getAudioTracks&&cs.getAudioTracks().length);
                try{cv.pause()}catch(e){}
                try{cs.getTracks().forEach(function(t){t.stop()})}catch(e){}
              }
            }catch(e){}
            try{URL.revokeObjectURL(checkUrl)}catch(e){}
          }catch(e){kept=false}
          if(!kept){
            console.warn('video compress discarded — output missing audio track');
            return file;
          }
        }
        var ext=mime.indexOf('webm')>=0?'webm':'mp4';
        prog('Compression done','Uploading optimized clip',28);
        var outFile=new File([blob],'gt_'+Date.now()+'.'+ext,{type:mime});
        outFile.__rsOptimized=1;
        return outFile;
      }catch(e){
        console.warn('video compress skip',e);
        return file;
      }
    }
    async function uploadRawVideo(file){
      if(!file){window.__vpErr='No storage';return null}
      window.__vpWasOptimized=false;
      window.__vpFastStart=false;
      try{
        var before=file;
        file=await compressVideoForUpload(file);
        if(file&&file.__rsOptimized) window.__vpWasOptimized=true;
        if(file!==before && file&&file.size<before.size) window.__vpWasOptimized=true;
      }catch(e){}
      try{
        // Fast Start remux before publish — moov at front, no recompress.
        var preFs=file;
        file=await ensureMp4FastStart(file);
        if(file&&file.__rsFastStart) window.__vpFastStart=true;
        // Validate remuxed bytes before upload; never publish a broken processed file.
        if(file && file!==preFs){
          var probe=await file.arrayBuffer();
          var info=inspectMp4Buffer(probe);
          if(!info.ok || !info.faststart){
            console.warn('faststart validation failed — uploading original');
            file=preFs;
            window.__vpFastStart=false;
          }else{
            // Re-wrap once after validation read (arrayBuffer consumed on some engines).
            file=new File([probe], preFs.name||file.name||('gt_'+Date.now()+'.mp4'), {type:file.type||'video/mp4'});
            file.__rsFastStart=1;
            if(preFs.__rsOptimized) file.__rsOptimized=1;
          }
        }
      }catch(e){console.warn('faststart',e)}
      try{
        var cfUrl=await uploadCfFile(file);
        if(cfUrl)return cfUrl;
      }catch(e){console.warn('cf upload',e)}
      if(!sb){window.__vpErr='No storage';return null}

      var buckets=['videos','posts'];
      var type=String(file.type||'').toLowerCase();
      var name=String(file.name||'').toLowerCase();
      var ext='mp4';
      if(type.indexOf('webm')>=0 || /\.webm$/i.test(name)) ext='webm';
      else if(type.indexOf('quicktime')>=0 || /\.mov$/i.test(name)) ext='mov';
      else if(type.indexOf('mp4')>=0 || /\.mp4$/i.test(name)) ext='mp4';

      // Unique path = no CDN overwrite/stale-cache problem.
      var path='pe_'+Date.now()+'_'+Math.random().toString(36).slice(2,8)+'_v.'+ext;
      var ctype=file.type || (ext==='webm'?'video/webm':ext==='mov'?'video/quicktime':'video/mp4');

      // Supabase recommends TUS for files >6 MB because it is resumable and
      // exposes real progress events. It also resumes after interruptions.
      async function tusUpload(bucket){
        if(!window.tus || !window.tus.Upload) throw new Error('Resumable uploader unavailable');

        var sessRes=await sbAuthTimeout(sb.auth.getSession(),8000);
        var session=sessRes&&sessRes.data&&sessRes.data.session;
        if(!session||!session.access_token) throw new Error('Session expired. Log in again.');

        var projectId=String(SUPABASE_URL||'').replace(/^https?:\/\//,'').split('.')[0];
        if(!projectId) throw new Error('Supabase project not found');

        var endpoint='https://'+projectId+'.storage.supabase.co/storage/v1/upload/resumable';

        return new Promise(function(resolve,reject){
          var upload=new tus.Upload(file,{
            endpoint:endpoint,
            retryDelays:[0,3000,5000,10000,20000],
            headers:{
              authorization:'Bearer '+session.access_token,
              'x-upsert':'true'
            },
            uploadDataDuringCreation:true,
            removeFingerprintOnSuccess:true,
            metadata:{
              bucketName:bucket,
              objectName:path,
              contentType:ctype,
              cacheControl:'31536000'
            },
            chunkSize:6*1024*1024,
            onError:function(err){
              reject(err||new Error('Upload failed'));
            },
            onProgress:function(bytesUploaded,bytesTotal){
              var pct=bytesTotal?((bytesUploaded/bytesTotal)*100):0;
              updateVideoProgress(
                'Uploading video…',
                Math.round(bytesUploaded/1024/1024)+' / '+Math.max(1,Math.round(bytesTotal/1024/1024))+' MB · resumable',
                pct
              );
            },
            onSuccess:function(){
              resolve(true);
            }
          });

          upload.findPreviousUploads().then(function(previousUploads){
            if(previousUploads&&previousUploads.length){
              upload.resumeFromPreviousUpload(previousUploads[0]);
            }
            upload.start();
          }).catch(reject);
        });
      }

      var last='Upload failed';
      // Prefer the videos bucket. Fall back to posts only if that bucket is not writable.
      for(var b=0;b<buckets.length;b++){
        try{
          updateVideoProgress('Connecting…','Opening resumable upload',0);
          await tusUpload(buckets[b]);
          var pub=sb.storage.from(buckets[b]).getPublicUrl(path);
          var url=pub&&pub.data&&pub.data.publicUrl;
          if(url){
            window.__vpErr='';
            return url;
          }
        }catch(e){
          last=(e&&e.message)||last;
          // For very small files, a normal upload is a safe fallback.
          if(file.size<=6*1024*1024){
            try{
              var up=await sb.storage.from(buckets[b]).upload(path,file,{
                contentType:ctype,
                cacheControl:'31536000',
                upsert:true
              });
              if(up&&!up.error){
                var pub2=sb.storage.from(buckets[b]).getPublicUrl(path);
                var url2=pub2&&pub2.data&&pub2.data.publicUrl;
                if(url2){
                  updateVideoProgress('Upload complete','Small file uploaded',100);
                  window.__vpErr='';
                  return url2;
                }
              }
              last=(up&&up.error&&(up.error.message||up.error.error))||last;
            }catch(e2){last=(e2&&e2.message)||last}
          }
        }
      }
      window.__vpErr=last;
      return null;
    }
    async function publishVideoPost(){
      var vpConsent=document.getElementById('vp-consent'); if(vpConsent) vpConsent.checked=true;
      var title=(document.getElementById('vp-title').value||'').trim();
      var desc=(document.getElementById('vp-desc').value||'').trim();
      var tags=(document.getElementById('vp-tags').value||'').split(/[,\s]+/).map(function(t){return t.replace(/^#/,'').trim()}).filter(Boolean);
      if(title.length<3){title='Exposed video'; var ti=document.getElementById('vp-title'); if(ti) ti.value=title}
      if(!window.__vpFile && !window.__vpData){toast('Pick a video first');return}
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      tags.push('video');
      tags.push('goontok');
      tags.push(window.__vpGender||'man');
      if(window.__publishingVideo){toast('Already publishing');return}
      window.__publishingVideo=true;
      var pubBtn=document.querySelector('#panel-video-composer .btn-primary, button[onclick="publishVideoPost()"]');
      if(pubBtn){pubBtn.disabled=true;pubBtn.setAttribute('data-label',pubBtn.textContent);pubBtn.textContent='Publishing…'}
      showVideoProgress('Uploading video…','Starting secure upload',6);
      toast('Uploading video…');
      try{
        var imageField=null;
        if(window.__vpFile) imageField=await uploadRawVideo(window.__vpFile);
        if(!imageField && window.__vpData){
          var uploaded=await uploadPostPhotos([window.__vpData]);
          imageField=uploaded[0];
        }
        if(!imageField || String(imageField).indexOf('http')!==0){toast(window.__vpErr||'Upload failed');window.__publishingVideo=false;return}
        updateVideoProgress('Upload complete','Making thumbnail…',82);
        // Always generate a real poster from the local file — never download the just-uploaded MP4.
        if(!window.__vpPosterBlob && window.__vpFile && typeof grabVideoPoster==='function'){
          try{window.__vpPosterBlob=await grabVideoPoster(window.__vpFile)}catch(e){}
        }
        var posterUrl='';
        try{
          var shot=window.__vpPosterBlob||null;
          if(!shot && window.__vpFile) shot=await grabVideoPoster(window.__vpFile);
          // Do NOT call grabVideoPosterFromUrl here (full remote download). Local file only.
          if(shot){
            var thumbFile=new File([shot],'thumb_'+Date.now()+'.jpg',{type:'image/jpeg'});
            try{posterUrl=await uploadCfFile(thumbFile)}catch(e){}
            if(!posterUrl && sb){
              try{
                if(typeof watermarkPublishedPhoto==='function'){
                  shot=await watermarkPublishedPhoto(shot instanceof File?shot:new File([shot],'thumb.jpg',{type:'image/jpeg'}));
                }
              }catch(eWm){shot=null}
              if(!shot){posterUrl='';}
              else {
                var ppath='pe_'+Date.now()+'_thumb.jpg';
                var upP=await sb.storage.from('posts').upload(ppath,shot,{contentType:'image/jpeg',upsert:true});
                if(upP&&!upP.error){
                  var pubP=sb.storage.from('posts').getPublicUrl(ppath);
                  posterUrl=pubP&&pubP.data&&pubP.data.publicUrl||'';
                }
              }
            }
          }
        }catch(e){}
        updateVideoProgress('Almost done','Publishing so everyone can see it…',94);
        // Videos are permanent — no auto-expiry / no Extend timer. Thumb is preview-only.
        // If upload was already mobile-optimized, stamp optv so GoonTok prefers it
        try{
          if(window.__vpWasOptimized) tags=withOptTag(tags, imageField);
        }catch(e){}
        try{
          if(posterUrl && typeof withVthumbTag==='function') tags=withVthumbTag(tags, posterUrl);
        }catch(e){}
        var cfVid=await createCfPost({
          username:(currentUser&&currentUser.name)||'anon',
          title:title,
          description:desc,
          tags:tags,
          media_url:imageField,
          thumb_url:posterUrl||'',
          media_type:'video',
          expires_at:null,
          extend_amount:0,
          extend_mins:0
        });
        var saved=cfVid&&cfVid.post;
        if(!saved||!saved.id) throw new Error('Video did not save');
        try{stampAnonPublishMeta(saved)}catch(eStampV){}
        mergeVideoRow({
          id:saved.id,
          username:saved.username||((currentUser&&currentUser.name)||'anon'),
          title:title,
          description:desc,
          tags:tags,
          image_url:imageField,
          media_url:imageField,
          thumb_url:posterUrl||saved.thumb_url||'',
          optimized_url:parseOptTag(tags)||'',
          created_at:saved.created_at||Date.now(),
          expires_at:null,
          expires:0,
          views:0,likes_count:0
        });
        try{
          (posts||[]).forEach(function(p){if(String(p.id)===String(saved.id)){p.expires=0;p.extendAmount=0;p.optimized_url=parseOptTag(tags)||p.optimized_url||'';p.poster=posterUrl||p.poster;p.thumb_url=posterUrl||p.thumb_url;p.images=[imageField];p.image=imageField;p.media_url=imageField;p.video=imageField;p.media_type='video';p._kind='video'}});
        }catch(e){}
        try{markVideoPlayable(saved.id, imageField); if(parseOptTag(tags)) markVideoHealth(saved.id,'playable',{optimized:imageField,src:imageField})}catch(e){}
        rememberVideos((posts||[]).filter(function(p){return String(p.id)===String(saved.id)}));
        // Pin brand-new video to the front of GoonTok/Videos for everyone (by created).
        try{
          var just={
            id:saved.id,user:saved.username||((currentUser&&currentUser.name)||'anon'),title:title,desc:desc,tags:tags,
            created:Date.now(),expires:0,views:0,likes:0,image:imageField,images:[imageField],
            media_url:imageField,video:imageField,thumb_url:posterUrl||'',poster:posterUrl||'',media_type:'video',_kind:'video'
          };
          window.__videoCache=(window.__videoCache||[]).filter(function(x){return String(x.id)!==String(saved.id)});
          window.__videoCache.unshift(just);
          window.__gtLoaded=Math.max(Number(window.__gtLoaded)||GT_PAGE, GT_PAGE);
          try{localStorage.setItem('rs_last_vid',JSON.stringify({id:saved.id,t:Date.now(),src:imageField,title:title,user:just.user}))}catch(eL){}
        }catch(e){}
        try{
          if(posterUrl) cacheVideoPosterUrl(imageField, posterUrl);
          else if(window.__vpPosterDataUrl) cacheVideoPosterUrl(imageField, window.__vpPosterDataUrl);
        }catch(e){}
        window.__vpFile=null;
        window.__vpData=null;
        updateVideoProgress('Video published','Live on GoonTok',100);
        setTimeout(hideVideoProgress,500);
        toast(cfVid.deduped?'Already live':'Video live on GoonTok');
        try{if(typeof renderPosts==='function')renderPosts()}catch(e){}
        try{showPanel('goontok')}catch(e){try{openGoonTok()}catch(e2){}}
        try{if(typeof renderGoonTok==='function')renderGoonTok()}catch(e){}
        try{window.__vidFetchAt=0;window.__vidFetchP=null}catch(e){}
        try{await fetchVideoPosts()}catch(e){}
        try{drawVideoGrid()}catch(e){try{renderVideos()}catch(err){}}
        try{if(typeof renderGoonTok==='function')renderGoonTok()}catch(e){}
        try{if(typeof renderNormalFeed==='function')renderNormalFeed()}catch(e){}
        try{if(typeof renderPosts==='function')renderPosts()}catch(e){}
      }catch(e){
        console.error('publishVideoPost',e);
        hideVideoProgress();
        toast((e&&e.message)||window.__vpErr||'Publish failed');
      }finally{
        window.__publishingVideo=false;
        if(pubBtn){pubBtn.disabled=false;pubBtn.textContent=pubBtn.getAttribute('data-label')||'Publish'}
      }
    }
    window.setVideoFilter=setVideoFilter;window.setVpGender=setVpGender;window.publishVideoPost=publishVideoPost;
    window.startVideoPost=startVideoPost;
    window.renderVideos=renderVideos;
    function stopAllMedia(){
      try{
        document.querySelectorAll('video,audio').forEach(function(v){
          try{v.pause();v.muted=true;v.currentTime=v.currentTime}catch(e){}
        });
      }catch(e){}
    }
    var WALL_CACHE_TTL_MS=45000; // reuse in-memory Wall for 45s between section hops
    function wallCacheFresh(){
      var at=Number(window.__wallFetchedAt||0)||0;
      if(!at) return false;
      if(Date.now()-at>WALL_CACHE_TTL_MS) return false;
      if(!(typeof normalFeedPosts!=='undefined' && normalFeedPosts && normalFeedPosts.length)) return false;
      return true;
    }
    function refreshWallSection(opts){
      opts=opts||{};
      var quiet=opts.quiet!==false;
      var force=!!opts.force;
      try{setupWallTopicsUi();renderWallTopics()}catch(e){}
      try{renderWallStories()}catch(e){}
      try{renderWallHot()}catch(e){}
      if(!force && wallCacheFresh()){
        try{renderNormalFeed({keepVisible:true})}catch(e){}
        return false;
      }
      try{
        loadNormalFeed(false,{quiet:quiet && !!(normalFeedPosts&&normalFeedPosts.length)});
      }catch(e){}
      return true;
    }
    function scheduleSectionPrefetch(which){
      which=String(which||'');
      try{
        if(window.__sectionPrefetchT) clearTimeout(window.__sectionPrefetchT);
      }catch(e){}
      window.__sectionPrefetchT=setTimeout(function(){
        try{
          if(document.hidden) return;
          var act=document.querySelector('.panel.active');
          var pid=act&&act.id||'';
          if(which==='goontok'){
            if(pid==='panel-goontok') return;
            var n=0;try{n=(window.__videoCache&&window.__videoCache.length)||0}catch(e){}
            if(n>=12 && window.__vidFetchAt && Date.now()-(window.__vidFetchAt||0)<60000) return;
            if(typeof fetchVideoPosts==='function') fetchVideoPosts().catch(function(){});
          }else if(which==='wall'){
            if(pid==='panel-wall'||pid==='panel-explore') return;
            if(wallCacheFresh()) return;
            if(typeof loadNormalFeed==='function') loadNormalFeed(false,{quiet:true});
          }
        }catch(e){}
      }, 900);
    }
    window.refreshWallSection=refreshWallSection;
    window.scheduleSectionPrefetch=scheduleSectionPrefetch;
    window.wallCacheFresh=wallCacheFresh;
    function showPanel(name, opts){
      opts=opts||{};
      try{
        // Count only real panel switches — never prefetch, recovery, detail-back, or same-panel redraws.
        var skipSec=!!(opts.quiet||opts.prefetch||opts.fromRecovery||opts.fromDetail||opts.skipXpSection);
        if(!skipSec){
          var sec=String(name||'').toLowerCase();
          if(sec==='challenges') sec='games';
          if(sec==='idcard'||sec==='id'||sec==='pea') sec='explore';
          var cur='';
          try{
            var act=document.querySelector('.panel.active');
            cur=act&&act.id?String(act.id).replace(/^panel-/,'').toLowerCase():'';
            if(cur==='challenges') cur='games';
            if(cur==='idcard'||cur==='id'||cur==='pea') cur='explore';
          }catch(eCur){}
          var target=sec;
          var same=(cur===target)||(cur===String(name||'').toLowerCase());
          if(!same && /^(wall|explore|feed|games|map|roulette|dice|spotlight|goontok|videos|print|coins|profile)$/.test(sec)){
            if(typeof reportDailyActivity==='function') reportDailyActivity('section_explore', sec);
          }
        }
      }catch(eSec){}
      // Drop ghost overlays before section switches so nav never feels "frozen".
      try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({force:true})}catch(eRelNav){}
      if(name==='packages'){openCoinShop();return;}
      if(name==='admin' && !opts.fromSecret && !adminGateOpen()){
        // No public Admin control — require unlinked /admin (or #admin) entry first
        showPanel('feed');
        return;
      }
      // Leaving detail / switching sections must never auto-reopen a previous post
      // via hash/route. Do NOT set __blockFeedTap here — that caused "tap 2–3 times"
      // right after opening Wall/Extend/GoonTok.
      if(name!=='detail'){
        try{
          if(!window.__routing && !opts.fromRoute){
            // Only for automatic hash/route reopen — openCardFromEvent ignores this flag.
            window.__suppressAutoOpenPost=Date.now()+500;
            if(!opts.keepPostHash){
              window.__openedHashPost=null;
              currentDetailId=null;
            }
          }
        }catch(e){}
        try{
          if(typeof applySectionSeoMeta==='function') applySectionSeoMeta(name);
          else if(typeof restoreDefaultSeoMeta==='function') restoreDefaultSeoMeta();
        }catch(e){}
      }
      try{document.body.classList.toggle('gt-on',name==='goontok')}catch(e){}
      try{document.body.classList.toggle('rc-on',name==='randomcam')}catch(e){}
      if(name!=='goontok'&&name!=='randomcam'){
        // Defer media teardown so Chrome paints the new panel first (nav feels instant).
        try{
          requestAnimationFrame(function(){
            try{
              if(!document.body.classList.contains('gt-on') && !document.body.classList.contains('rc-on')) stopAllMedia();
            }catch(e){}
          });
        }catch(e){try{stopAllMedia()}catch(e2){}}
      }
      // Clear ghost compress/upload modal when leaving sections if no user publish is active.
      // Background optimize used to leave "Compressing video… 12%" stuck on Map etc.
      if(name!=='video-composer' && !window.__publishingVideo){
        try{if(typeof hideVideoProgress==='function') hideVideoProgress()}catch(e){}
      }
      if(name!=='feed')viewingSaved=false;
      try{var ad=document.getElementById('fc-ad');if(ad)ad.style.display=(name==='feed'||name==='explore')?'flex':'none'}catch(e){}
      var keep=!!(opts.keepScroll||opts.fromDetail||opts.fromRecovery||name==='detail'||window.__rs_recovery_ui_ready);
      if(!keep) forceTop();
      // Leaving roulette must keep /roulette in history so browser Back returns here.
      try{
        if(!opts.skipRoute && !opts.fromRoute && !window.__routing && name && name!=='roulette' && name!=='detail'){
          var actNow=document.querySelector('.panel.active');
          var curId=actNow&&actNow.id?String(actNow.id).replace(/^panel-/,''):'';
          if(curId==='roulette'){
            anchorRouletteHistory();
            window.__leftRouletteViaPush=true;
          }
        }
      }catch(eAnchor){}
      document.querySelectorAll('.panel').forEach(function(p){p.classList.remove('active')});
      var panel=document.getElementById('panel-'+name);if(panel)panel.classList.add('active');
      if(name==='post'){try{bindPostTitleBox();fitPostTitleBox();requestAnimationFrame(function(){try{fitPostTitleBox()}catch(eFitPost){}})}catch(eTitlePanel){}}
      try{if(!opts.skipRoute && !(opts.fromDetail&&name==='detail'))setPanelRoute(name)}catch(e){}
      try{if(name&&name!=='detail')sessionStorage.setItem('rs_panel',name)}catch(e){}
      document.querySelectorAll('.nav-row .nav-item').forEach(function(n){
        var dp=n.getAttribute('data-p');
        // FEED owns both EXTENDED (panel-feed) and ALL POSTS (panel-wall).
        var on=dp===name || ((name==='extended'||name==='wall') && dp==='feed');
        n.classList.toggle('active', on);
      });
      try{
        if(name==='feed'||name==='extended'){
          localStorage.setItem('rs_feed_tab','extended');
          if(typeof syncFeedModeTabs==='function') syncFeedModeTabs('extended');
        }else if(name==='wall'){
          localStorage.setItem('rs_feed_tab','all');
          if(typeof syncFeedModeTabs==='function') syncFeedModeTabs('all');
          if(typeof syncWallTopicActiveUi==='function') syncWallTopicActiveUi();
        }
        if(typeof syncFeedFloatVisibility==='function') syncFeedFloatVisibility(name);
      }catch(e){}
      if(name==='admin'){var unlocked=typeof isSiteAdmin==='function'&&isSiteAdmin();var lock=document.getElementById('admin-lock');var body=document.getElementById('admin-body');var loBtn=document.getElementById('btn-admin-logout');if(unlocked){if(lock)lock.style.display='none';if(body)body.style.display='block';if(loBtn)loBtn.style.display='inline-flex';try{setupAdminSections();renderAdminReqTab(window.__adminReqTab||'pin')}catch(e){renderAdmin()}}else{if(lock)lock.style.display='block';if(body)body.style.display='none';if(loBtn)loBtn.style.display='none';try{sessionStorage.removeItem('rs_admin')}catch(e){}}}
      if(name==='feed' || name==='extended'){
        if(opts.fromDetail && posts && posts.length){
          try{startViewVisit('feed')}catch(e){}
          try{if(name==='extended')syncExtendedPanel(window.__feedRest||posts)}catch(e){}
        }else{
          if(!viewingSaved)loadPosts();else renderSavedPostsOnly();
          // Defer GoonTok/home-video catalog — competing with first-paint feed on
          // mobile Safari saturates the connection and leaves black media shells.
          try{
            if(!window.__feedVideoPrefetchT){
              window.__feedVideoPrefetchT=setTimeout(function(){
                window.__feedVideoPrefetchT=0;
                try{fetchVideoPosts().then(function(){renderHomeVideos()})}catch(e){try{renderHomeVideos()}catch(e2){}}
              }, 1600);
            }
          }catch(e){try{renderHomeVideos()}catch(e2){}}
          try{if(name==='extended')syncExtendedPanel(window.__feedRest||posts)}catch(e){}
          startViewVisit('feed');
        }
      }
      if(name==='profile'){
        var mine=posts.filter(function(p){return p.user===currentUser.name});
        var pe=document.getElementById('profile-extra');
        if(pe) pe.innerHTML=mine.length?'You have '+mine.length+' active exposure(s).':'';
        refreshProfileUI();
        // If boot/session hydrate owns the profile refresh, do not stack another
        // alias+posts storm on top (authenticated nav freeze).
        try{
          if(__rsAuthHydrateInflight){ /* hydrate in flight */ }
          else if(typeof scheduleAuthenticatedHydrate==='function' && isRegistered()){
            scheduleAuthenticatedHydrate({reason:'profile-nav',delay:0});
          }else{
            updateProfilePanel();
          }
        }catch(eProfNav){try{updateProfilePanel()}catch(e2){}}
        if(!isRegistered()&&!window.__rs_recovery)showAuth('login');
      }
      if(name==='notifs'){notifs=[];renderNotifs();loadNotifs();}
      if(name==='explore'){
        try{renderTrendingTags()}catch(e){}
        try{setupWallTopicsUi();renderExploreCommunities()}catch(e){}
        /* Explore is a discovery hub — do not treat it as another community feed. */
        try{if(typeof refreshExploreMapPreview==='function')refreshExploreMapPreview()}catch(e){}
        startViewVisit('explore');
      }
      if(name==='wall'){
        try{refreshWallSection({force:!!opts.forceRefresh})}catch(e){}
        try{setupWallTopicsUi();renderWallTopics()}catch(e){}
        try{scheduleSectionPrefetch('goontok')}catch(e){}
      }
      // Loss-task / in-play surfaces call showPanel('challenges',{skipHub:true}) so we must
      // NOT remount the Games hub here — that wipe was sending Triki/Roulette back to hub.
      if((name==='games'||name==='challenges') && !(opts&&opts.skipHub)){
        try{renderChallengesHub()}catch(e){try{renderGamesHub()}catch(e2){}}
      }
      if(name==='goontok'){
        // openGoonTok already fetches + paints; avoid a second remount/re-arm storm.
        // Returning from detail: preserve scroll + keep armed players (TikTok feel).
        if(opts&&opts.fromDetail){
          try{bindGoonTok({preservePlay:true})}catch(e){}
          try{restoreGoonTokScroll()}catch(e){}
        }else if(!window.__gtOpening){
          try{
            var haveGt=0;try{haveGt=(window.__videoCache&&window.__videoCache.length)||0}catch(e0){}
            var gtFresh=window.__vidFetchAt && (Date.now()-(window.__vidFetchAt||0)<15000) && haveGt>=8;
            if(gtFresh){
              try{renderGoonTok({quiet:true})}catch(e){}
            }else if(typeof fetchVideoPosts==='function'){
              fetchVideoPosts().then(function(){renderGoonTok({quiet:true})}).catch(function(){renderGoonTok({quiet:true})});
            }else{
              renderGoonTok({quiet:true});
            }
          }catch(e){try{renderGoonTok({quiet:true})}catch(e2){}}
        }
        startViewVisit('goontok');
        try{scheduleSectionPrefetch('wall')}catch(e){}
      }
      if(name==='videos'){try{fetchVideoPosts().then(function(){try{renderVideos()}catch(e){}})}catch(e){}try{renderVideos()}catch(e){}startViewVisit('videos')}
      if(name==='idcard'){try{loadIdArchive()}catch(e){}startViewVisit('idcard')}
      if(name==='privacy'){
        try{if(typeof mountFreeRemovalSlots==='function') mountFreeRemovalSlots()}catch(e){}
        try{window.scrollTo(0,0)}catch(e){}
      }
      // Feed video catalog is deferred inside the feed/extended branch above — do not
      // fire a second fetchVideoPosts() here (was racing first-paint media).
      if(name==='doms'){try{if(!activeDomId)paintDomGrid()}catch(e){}}
      if(name==='messages'){if(!chatWith){loadConversations()}else{markMessagesRead(chatWith)}if(typeof updateMsgBadge==='function')updateMsgBadge();}
      if(keep){
        if(name!=='detail') restoreFeedScroll();
      }else{
        setTimeout(forceTop,0);
        setTimeout(forceTop,50);
      }
      // Soft-refresh Coins from DB truth on every real section enter (throttled).
      // Buys must not be the only place that re-syncs the wallet.
      try{
        if(!opts.quiet && !opts.prefetch && typeof loadFagBalance==='function'){
          var nowBal=Date.now();
          if(!window.__fcBalNavAt || (nowBal-Number(window.__fcBalNavAt||0))>2000){
            window.__fcBalNavAt=nowBal;
            Promise.resolve().then(function(){ return loadFagBalance(); }).catch(function(){});
          }
        }
      }catch(eBalNav){}
    }
    var gtTab='feed';
    var GT_TARGET=80;
    var GT_PAGE=24;
    var GT_PROBE_MS=6000; // warm neighbors patiently on mobile
    var GT_LOAD_TIMEOUT_MS=9000; // soft-fail slow clips; never leave Loading forever
    var GT_LOAD_UI_MS=900; // brief Loading chip; poster stays underneath
    var GT_LOAD_MAX_MS=3200; // hard cap: Loading… chip always hides by this time
    var GT_BROKEN_TTL=45*60*1000; // retry failed media after 45m (was 6h — starved the feed)
    var GT_SOFT_RETRY_MS=90*1000; // allow soft-failed slides to retry in-place
    var GT_PREFLIGHT_MS=2800;
    function isSafariLikeBrowser(){
      try{
        var ua=navigator.userAgent||'';
        var iOS=/iP(hone|ad|od)/i.test(ua);
        var webkit=/WebKit/i.test(ua);
        var chrome=/CriOS|Chrome|Chromium|Edg|Firefox|FxiOS|OPR|Opera/i.test(ua);
        if(iOS && webkit) return true;
        if(/Safari/i.test(ua) && webkit && !chrome) return true;
      }catch(e){}
      return false;
    }
    function isSafariIncompatibleVideoUrl(url){
      // Safari/iOS has no VP8/VP9/Opus WebM decode — fail fast instead of endless Loading…
      return /\.webm(\?|#|$)/i.test(String(url||''));
    }
    function saveGoonTokScroll(){
      try{
        var sc=document.getElementById('gt-scroller');
        if(!sc)return;
        window.__gtScrollY=sc.scrollTop||0;
        if(typeof window.__gtActiveIndex==='function') window.__gtSavedIdx=window.__gtActiveIndex();
        else window.__gtSavedIdx=window.__gtLastIdx||0;
      }catch(e){}
    }
    function restoreGoonTokScroll(){
      try{
        var sc=document.getElementById('gt-scroller');
        if(!sc)return;
        var y=Number(window.__gtScrollY||0)||0;
        var idx=Number(window.__gtSavedIdx);
        function go(){
          try{
            if(isFinite(idx) && idx>=0){
              var h=sc.clientHeight||1;
              sc.scrollTop=idx*h;
            }else{
              sc.scrollTop=y;
            }
          }catch(e){}
        }
        go();
        requestAnimationFrame(go);
        setTimeout(go,40);
        setTimeout(function(){
          go();
          try{
            if(typeof window.__gtWindowVideos==='function'){
              var i=typeof window.__gtActiveIndex==='function'?window.__gtActiveIndex():(window.__gtLastIdx||0);
              window.__gtWindowVideos(i);
            }
          }catch(e){}
        },120);
      }catch(e){}
    }
    window.saveGoonTokScroll=saveGoonTokScroll;
    window.restoreGoonTokScroll=restoreGoonTokScroll;
    window.isSafariLikeBrowser=isSafariLikeBrowser;
    // Verify the media can actually decode — URL existence alone is not enough.
    function probeVideoPlayable(url, ms){
      return new Promise(function(resolve){
        url=publicMediaUrl(String(url||''));
        if(!url||(typeof isVideoUrl==='function'&&!isVideoUrl(url))){resolve({ok:false,reason:'bad_url'});return}
        var done=false;
        var v=document.createElement('video');
        v.muted=true; v.defaultMuted=true; v.playsInline=true; v.preload='auto';
        v.setAttribute('playsinline',''); v.setAttribute('webkit-playsinline','');
        v.style.cssText='position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
        function finish(ok, reason){
          if(done)return; done=true;
          try{clearTimeout(timer)}catch(e){}
          try{v.onerror=v.onloadeddata=v.oncanplay=null}catch(e){}
          try{v.pause();v.removeAttribute('src');v.load()}catch(e){}
          try{if(v.parentNode)v.parentNode.removeChild(v)}catch(e){}
          resolve({ok:!!ok,reason:String(reason||'')});
        }
        var timer=setTimeout(function(){finish(false,'probe_timeout')}, Math.max(2500, Number(ms)||GT_PROBE_MS));
        v.onerror=function(){finish(false,'media_error')};
        function maybeOk(){
          if(v.error){finish(false,'media_error');return}
          if(v.readyState>=2 && (v.videoWidth>0 || v.duration>0 || !isNaN(v.duration))) finish(true,'ready');
        }
        v.onloadeddata=maybeOk;
        v.oncanplay=maybeOk;
        try{document.body.appendChild(v); v.src=url; v.load()}catch(e){finish(false,'src_fail')}
      });
    }
    window.probeVideoPlayable=probeVideoPlayable;
    function loadVideoHealth(){
      try{return JSON.parse(localStorage.getItem('rs_video_health')||'{}')||{}}catch(e){return{}}
    }
    function saveVideoHealth(map){
      try{
        var keys=Object.keys(map||{});
        if(keys.length>300){
          keys.sort(function(a,b){return Number((map[a]&&map[a].at)||0)-Number((map[b]&&map[b].at)||0)});
          keys.slice(0,keys.length-250).forEach(function(k){delete map[k]});
        }
        localStorage.setItem('rs_video_health',JSON.stringify(map||{}));
      }catch(e){}
    }
    function videoHealthOf(id){
      var m=loadVideoHealth();
      var h=m[String(id)]||null;
      if(!h)return null;
      if((h.status==='broken'||h.status==='error') && h.at && Date.now()-Number(h.at)>GT_BROKEN_TTL){
        // Allow retry after TTL (CDN may have recovered / opt finished)
        delete m[String(id)];
        saveVideoHealth(m);
        return null;
      }
      return h;
    }
    function markVideoHealth(id, status, extra){
      if(!id)return;
      var m=loadVideoHealth();
      var cur=m[String(id)]||{};
      m[String(id)]=Object.assign({},cur,extra||{},{status:status,at:Date.now()});
      saveVideoHealth(m);
    }
    function markVideoPlayable(id, src){
      markVideoHealth(id,'playable',{src:src||''});
    }
    function markVideoBroken(id, reason, src){
      // Soft timeouts must NOT hide clips forever — only hard media errors leave the pool.
      var why=String(reason||'fail');
      if(/load_timeout|probe_timeout|warm_|preflight_|play_reject|autoplay_blocked|prune_/.test(why)){
        markVideoNeedsOpt(id, why);
        return;
      }
      markVideoHealth(id,'broken',{reason:why.slice(0,80),src:src||''});
      enqueueVideoOptimize(id, reason||'broken');
    }
    function markVideoNeedsOpt(id, reason){
      var h=videoHealthOf(id);
      if(h&&h.status==='playable'&&h.optimized)return;
      if(h&&h.status==='broken'&&!h.soft)return;
      markVideoHealth(id,'needs_opt',{reason:String(reason||'needs_opt').slice(0,80),soft:1});
      enqueueVideoOptimize(id, reason||'needs_opt');
    }
    function isVideoHiddenFromGoonTok(id){
      var h=videoHealthOf(id);
      if(!h)return false;
      // Soft/needs_opt stay in the pool — only hard broken/error hide.
      if(h.soft || h.status==='needs_opt') return false;
      return h.status==='broken' || h.status==='error';
    }
    function parseOptTag(tags){
      tags=tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags))return '';
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'');
        if(t.indexOf('optv:')===0) return t.slice(5);
      }
      return '';
    }
    function withOptTag(tags, url){
      tags=Array.isArray(tags)?tags.slice():[];
      tags=tags.filter(function(t){return String(t||'').indexOf('optv:')!==0});
      if(url) tags.push('optv:'+String(url));
      return tags;
    }
    function loadOptQueue(){
      try{return JSON.parse(localStorage.getItem('rs_video_opt_queue')||'[]')||[]}catch(e){return[]}
    }
    function saveOptQueue(arr){
      try{localStorage.setItem('rs_video_opt_queue',JSON.stringify((arr||[]).slice(0,80)))}catch(e){}
    }
    function enqueueVideoOptimize(id, reason){
      id=String(id||'');
      if(!id)return;
      var q=loadOptQueue().filter(function(x){return x&&x.id!==id});
      q.unshift({id:id,reason:String(reason||'').slice(0,60),at:Date.now()});
      saveOptQueue(q);
      try{scheduleVideoOptimizeWorker()}catch(e){}
    }
    function goontokPrimaryVideo(p){
      if(!p)return null;
      // GoonTok is video-only — never mount photo albums as fake clips.
      var health=videoHealthOf(p.id)||{};
      var opt=publicMediaUrl(p.optimized_url||health.optimized||parseOptTag(p.tags)||'');
      var candidates=[];
      if(opt) candidates.push(opt);
      if(p.media_url) candidates.push(p.media_url);
      if(p.video) candidates.push(p.video);
      try{
        if(p.videos&&p.videos.length) candidates=candidates.concat(p.videos);
        // Prefer explicit video fields first. Only fall back to images[] when items are real video URLs.
        if(p.images&&p.images.length) candidates=candidates.concat(p.images);
        else if(p.image) candidates=candidates.concat((typeof parseImages==='function')?parseImages(p.image):[p.image]);
      }catch(e){}
      var safari=typeof isSafariLikeBrowser==='function'&&isSafariLikeBrowser();
      var mp4='', webm='', other='';
      for(var i=0;i<candidates.length;i++){
        var u=publicMediaUrl(String(candidates[i]||''));
        if(!u||isImageUrl(u)||!isVideoUrl(u))continue;
        if(/\.(mp4|m4v|mov)(\?|#|$)/i.test(u)){ if(!mp4) mp4=u; }
        else if(/\.webm(\?|#|$)/i.test(u)){ if(!webm) webm=u; }
        else if(!other) other=u;
      }
      // Safari cannot decode WebM/VP8 — prefer H.264 MP4. Skip WebM-only rows on Safari.
      var src=mp4||other||(!safari?webm:'');
      if(!src)return null;
      var poster='';
      try{poster=publicMediaUrl(p.thumb_url||p.poster||videoPosterOf(p, src)||'')}catch(e){poster=publicMediaUrl(p.thumb_url||p.poster||'')}
      if(poster && (isVideoUrl(poster) || poster===src)) poster='';
      return {type:'video',src:src,poster:poster,optimized:!!(opt&&src===opt)};
    }
    function goontokMedia(p){
      // Primary clip for the slide; keep extras available without a hard feed cap of 2.
      var m=goontokPrimaryVideo(p);
      if(!m)return [];
      var out=[m];
      try{
        var extras=[];
        if(p.videos&&p.videos.length) extras=extras.concat(p.videos);
        if(p.images&&p.images.length) extras=extras.concat(p.images);
        for(var i=0;i<extras.length && out.length<6;i++){
          var u=publicMediaUrl(String(extras[i]||''));
          if(!u||isImageUrl(u)||!isVideoUrl(u)) continue;
          if(out.some(function(x){return x.src===u})) continue;
          out.push({type:'video',src:u,poster:m.poster||'',optimized:false});
        }
      }catch(e){}
      return out;
    }
    function goontokCandidatePool(){
      var seen={},out=[];
      function add(p){
        if(!p||p.id==null)return;
        var k=String(p.id);
        if(seen[k]||(typeof isDeletedId==='function'&&isDeletedId(k)))return;
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p))return;
        if(isVideoHiddenFromGoonTok(k))return;
        // Strict: must resolve to a real playable video URL (not photo albums).
        var media=goontokPrimaryVideo(p);
        if(!media||!media.src||!isVideoUrl(media.src))return;
        var blob=((p.title||'')+' '+(p.desc||'')+' '+(Array.isArray(p.tags)?p.tags.join(' '):'')+' '+(p.user||'')).toLowerCase();
        if(/\b(teen|underage|under age|preteen|loli|shota|years ?old|yearsold|#15|#16|#17)\b/.test(blob))return;
        seen[k]=1;out.push(p);
      }
      (window.__videoCache||[]).forEach(function(p){
        if(typeof isVideoPost==='function' && !isVideoPost(p)) return;
        add(p);
      });
      try{
        var vids=JSON.parse(localStorage.getItem('rs_videos')||'[]')||[];
        vids.forEach(function(p){
          if(typeof isVideoPost==='function' && !isVideoPost(p)) return;
          add(p);
        });
      }catch(e){}
      (posts||[]).forEach(function(p){
        if(typeof isVideoPost==='function' && !isVideoPost(p)) return;
        add(p);
      });
      (normalFeedPosts||[]).forEach(function(p){
        if(typeof isVideoPost==='function'&&isVideoPost(p)) add(p);
      });
      if(gtTab==='follow'){
        var fol={};
        loadFollowingLocal().forEach(function(u){fol[String(u).toLowerCase()]=1});
        out=out.filter(function(p){return fol[String(p.user||'').toLowerCase()]});
      }
      // Stable ranking: HOT boosts priority, but a day-seeded rotate mix keeps the feed
      // from freezing on the same top clips. Do NOT sort by videoHealth — that remounted
      // the whole scroller every time a slide became "playable" and wiped prior videos.
      var rotSeed=0;
      try{
        var day=new Date();
        var dkey=day.getUTCFullYear()+'-'+(day.getUTCMonth()+1)+'-'+day.getUTCDate();
        for(var si=0;si<dkey.length;si++) rotSeed=(rotSeed*31+dkey.charCodeAt(si))>>>0;
      }catch(e){rotSeed=1}
      function gtRot(id){
        var s=rotSeed;
        var str=String(id||'');
        for(var i=0;i<str.length;i++) s=(s*1664525+str.charCodeAt(i)+1013904223)>>>0;
        return s%1000;
      }
      out.sort(function(a,b){
        // Stable ranking — never re-order by live playable health (that caused
        // "random" clips while swiping as health flipped and slides remounted).
        var newA=(typeof isBrandNewPost==='function'&&isBrandNewPost(a))?1:0;
        var newB=(typeof isBrandNewPost==='function'&&isBrandNewPost(b))?1:0;
        if(newB!==newA) return newB-newA;
        if(newA&&newB) return (Number(b.created||0)||0)-(Number(a.created||0)||0);
        var hotA=typeof postHotCount==='function'?postHotCount(a):Number(a.hotCount||0);
        var hotB=typeof postHotCount==='function'?postHotCount(b):Number(b.hotCount||0);
        if(gtTab==='feed'){
          // Feed = newest first (deterministic).
          return (Number(b.created)||0)-(Number(a.created)||0);
        }
        if(gtTab==='foryou'){
          var scoreA=hotA*40+(Number(a.likes)||0)*6+(Number(a.views)||0)*0.15+gtRot(a.id)*0.08;
          var scoreB=hotB*40+(Number(b.likes)||0)*6+(Number(b.views)||0)*0.15+gtRot(b.id)*0.08;
          if(scoreB!==scoreA) return scoreB-scoreA;
        }else if(hotB!==hotA){
          return hotB-hotA;
        }
        return (Number(b.created)||0)-(Number(a.created)||0);
      });
      return out;
    }
    function goontokList(){
      // Deduped pool of all available published videos. Grow window.__gtLoaded as user scrolls.
      var pool=goontokCandidatePool();
      var want=Math.max(GT_PAGE, Number(window.__gtLoaded)||GT_PAGE);
      want=Math.min(pool.length, Math.max(want, GT_PAGE));
      window.__gtLoaded=want;
      return pool.slice(0, want);
    }
    function loadMoreGoonTok(){
      var now=Date.now();
      if(window.__gtLoadMoreAt && now-window.__gtLoadMoreAt<700) return;
      window.__gtLoadMoreAt=now;
      var pool=goontokCandidatePool();
      var have=Number(window.__gtLoaded)||GT_PAGE;
      if(have>=pool.length){
        // Exhausted local pool — soft refill without clearing the fetch lock every swipe.
        if(!window.__gtEndFetchAt || now-window.__gtEndFetchAt>60000){
          window.__gtEndFetchAt=now;
          try{refillGoonTokPlayable(false)}catch(e){}
        }
        return;
      }
      window.__gtLoaded=Math.min(pool.length, have+GT_PAGE);
      try{renderGoonTok({quiet:true})}catch(e){}
    }
    function setGoonTokTab(tab){
      gtTab=tab||'foryou';
      ['follow','foryou','feed'].forEach(function(t){
        var el=document.getElementById('gt-tab-'+t);
        if(el)el.classList.toggle('on',t===gtTab);
      });
      if(gtTab==='follow'){
        syncFollowingFromServer().then(function(){renderGoonTok()}).catch(function(){renderGoonTok()});
        return;
      }
      renderGoonTok();
    }
    function openGoonTok(){
      window.__gtOpening=1;
      try{showPanel('goontok')}catch(e){}
      window.__gtOpening=0;
      // Soft-fail cooldown map (session) — stop remount loops of the same clip.
      if(!window.__gtSoftCooldown) window.__gtSoftCooldown={};
      // Clear only expired soft health so a prior bad probe pass can't starve the feed forever.
      try{
        var hm=loadVideoHealth();
        var changed=false;
        var now=Date.now();
        Object.keys(hm||{}).forEach(function(k){
          var h=hm[k];
          if(!h)return;
          if((h.soft || h.status==='needs_opt') && h.at && now-Number(h.at)>GT_BROKEN_TTL){
            delete hm[k]; changed=true;
          }
        });
        if(changed) saveVideoHealth(hm);
      }catch(e){}
      // Paint cached videos immediately — do not wipe or re-arm if already mounted.
      try{renderGoonTok({quiet:true})}catch(e){}
      var jobs=[];
      // Respect the 15s fetch coalescer; only force a fresh pull if catalog is empty.
      var haveVids=0;
      try{haveVids=(window.__videoCache&&window.__videoCache.length)||0}catch(e){}
      if(haveVids<8){
        try{window.__vidFetchAt=0;window.__vidFetchP=null}catch(e){}
      }
      if(typeof fetchVideoPosts==='function') jobs.push(Promise.resolve(fetchVideoPosts()));
      if(typeof syncFollowingFromServer==='function') jobs.push(Promise.resolve(syncFollowingFromServer()));
      if(jobs.length){
        Promise.all(jobs.map(function(j){return Promise.resolve(j).catch(function(){})})).then(function(){
          try{window.__gtLoaded=Math.max(Number(window.__gtLoaded)||0, GT_PAGE)}catch(e){}
          renderGoonTok({quiet:true});
          try{refillGoonTokPlayable(false)}catch(e){}
        }).catch(function(){renderGoonTok({quiet:true})});
      }
    }
    function goontokShareUrl(){
      return typeof sectionShareUrl==='function'?sectionShareUrl('goontok'):((location.origin&&location.origin.indexOf('http')===0)?location.origin:siteOrigin())+'/goontok';
    }
    function copyGoonTokLink(){
      if(typeof copySectionLink==='function'){copySectionLink('goontok','GoonTok');return;}
      var url=goontokShareUrl();
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(url).then(function(){toast('GoonTok link copied')}).catch(function(){toast(url)});
        return;
      }
      toast(url);
    }
    window.openGoonTok=openGoonTok;
    window.copyGoonTokLink=copyGoonTokLink;
    window.goontokShareUrl=goontokShareUrl;
    window.setGoonTokTab=setGoonTokTab;
    function goontokTimed(p){
      // Videos are permanent on GoonTok — never show Extend / countdown chrome.
      return false;
    }
    function goontokSlideHtml(p){
      var m=goontokPrimaryVideo(p);
      if(!m)return '';
      if(isVideoHiddenFromGoonTok(p.id))return '';
      var pst=m.poster||'';
      if(!pst){
        // Cache-only fill — never download the remote MP4 solely for a poster.
        try{
          scheduleVideoPosterFill(m.src, function(data){
            var box=document.getElementById('gt-scroller');
            if(!box)return;
            var slide=box.querySelector('.gt-slide[data-gid="'+String(p.id).replace(/"/g,'')+'"]');
            applyPosterToGtSlide(slide, data);
            try{if(p){p.poster=data;p.thumb_url=p.thumb_url||data}}catch(e){}
          });
        }catch(e){}
      }
      var hotN=typeof postHotCount==='function'?postHotCount(p):Number(p.hotCount||0);
      var timed=goontokTimed(p);
      var alreadyCd=0;try{alreadyCd=typeof getLocalExtendCooldown==='function'?getLocalExtendCooldown(p.id):0}catch(e){alreadyCd=0}
      var alreadyExt=alreadyCd>0;
      var extAmt=typeof postExtendMinutes==='function'?postExtendMinutes(p):(Number(p.extendAmount)||360);
      // Single player only. Missing durable thumb → empty poster shell (no gt-poster-vid).
      // Main player uses clean R2 src (Range). No secondary metadata download.
      var posterHtml=pst
        ?('<img class="gt-poster" src="'+esc(pst)+'" alt="" decoding="async" fetchpriority="high"/>')
        :('<img class="gt-poster gt-poster-empty" alt="" aria-hidden="true"/>');
      var album='<div class="gt-media" data-i="0">'
        +posterHtml
        +'<video playsinline webkit-playsinline loop muted preload="none" poster="'+(pst?esc(pst):'')+'" data-src="'+esc(m.src)+'" data-gt-vid="1" data-gid="'+esc(String(p.id))+'" style="width:100%;height:100%;object-fit:contain;object-position:center;background:#000"></video>'
        +'<div class="gt-load" hidden>Loading…</div>'
        +'<div class="gt-err" hidden><div>Video stalled</div><button type="button" class="btn btn-secondary btn-sm gt-retry" style="margin-top:8px;pointer-events:auto">Retry</button></div>'
        +'</div>';
      var tags=(p.tags||[]).filter(function(t){var s=String(t||'');return s.indexOf('album:')!==0&&s.indexOf('optv:')!==0&&s.indexOf('vthumb:')!==0&&!/^hot:\d+$/i.test(s)}).slice(0,6).map(function(t){return '#'+String(t).replace(/^#/,'')}).join(' ');
      var av=avatarHtml(p.user);
      var likes=Number(p.likes)||0;
      var comments=Number(p.commentCount||p.comments||0);
      var extBtn=timed
        ?('<button class="gt-act gt-ext'+(alreadyExt?' is-cooling':'')+'" type="button" '+(alreadyExt?'disabled':'')+' onclick="event.stopPropagation();window.__blockFeedTap=Date.now()+800;window.__suppressDetailOpen=Date.now()+800;window.__suppressModalClose=Date.now()+900;openExtend(\''+String(p.id).replace(/'/g,'')+'\')"><span class="ico">⏱</span><span class="lab">'+(alreadyExt?'WAIT':'EXTEND')+'</span></button>')
        :'';
      var keepBtn=timed
        ?('<button class="gt-keep'+(alreadyExt?' is-cooling':'')+'" type="button" '+(alreadyExt?'disabled':'')+' onclick="event.stopPropagation();window.__blockFeedTap=Date.now()+800;window.__suppressDetailOpen=Date.now()+800;window.__suppressModalClose=Date.now()+900;openExtend(\''+String(p.id).replace(/'/g,'')+'\')">'+(alreadyExt?('Extended · '+fmtExtendCountdown(alreadyCd)):('Extend +'+fmtMin(extAmt)+' · keep this clip live'))+'</button>')
        :'';
      return '<div class="gt-slide" data-gid="'+String(p.id).replace(/"/g,'')+'">'+
        '<div class="gt-album">'+album+'</div>'+
        keepBtn+
        '<div class="gt-rail">'+
          '<div class="gt-av" onclick="event.stopPropagation();openUser(\''+String(p.user||'').replace(/'/g,'')+'\')">'+av+'</div>'+
          '<span class="gt-plus">+</span>'+
          '<button class="gt-act" type="button" onclick="event.stopPropagation();openReact(\''+String(p.id).replace(/'/g,'')+'\',event)"><span class="ico">♥</span><span data-likes-id="'+String(p.id).replace(/"/g,'')+'">'+likes+'</span></button>'+
          '<button class="gt-act" type="button" onclick="event.stopPropagation();openDetail(\''+String(p.id).replace(/'/g,'')+'\',true)"><span class="ico">💬</span>'+comments+'</button>'+
          '<button class="gt-act gt-hot" type="button" aria-label="Hot '+hotN+'" onclick="event.stopPropagation();hotBumpGoonTok(\''+String(p.id).replace(/'/g,'')+'\')"><span class="ico">🔥</span><span class="lab">HOT</span><span class="gt-hot-n">'+hotN+'</span></button>'+
          extBtn+
          (typeof universalDeleteButtonHtml==='function'?universalDeleteButtonHtml(p,{style:'gt'}):('<button class="gt-act gt-del" type="button" aria-label="Delete" onclick="event.stopPropagation();openRemove(\''+String(p.id).replace(/'/g,'')+'\')"><span class="ico">🗑</span><span class="lab">DEL</span></button>'))+
          '<button class="gt-act gt-share" type="button" onclick="event.stopPropagation();sharePost && sharePost(\''+String(p.id).replace(/'/g,'')+'\')"><span class="ico">↗</span>Share</button>'+
        '</div>'+
        '<div class="gt-meta">'+
          '<div class="gt-user" onclick="event.stopPropagation();openUser(\''+String(p.user||'').replace(/'/g,'')+'\')">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user||'anon'):(p.user||'anon'))+'</div>'+
          '<div class="gt-title">'+esc(p.title||'')+'</div>'+
          (p.desc?'<div class="gt-desc">'+esc(String(p.desc).slice(0,180))+(String(p.desc).length>180?'…':'')+'</div>':'')+
          (tags?'<div class="gt-tags">'+esc(tags)+'</div>':'')+
        '</div>'+
      '</div>';
    }
    function renderGoonTok(opts){
      opts=opts||{};
      var quiet=!!opts.quiet;
      var box=document.getElementById('gt-scroller');
      if(!box)return;
      var list=goontokList();
      if(!list.length){
        if(!box.querySelector('.gt-slide')){
          box.innerHTML='<div class="gt-empty">Finding playable videos…</div>';
        }
        if(!quiet) try{refillGoonTokPlayable(false)}catch(e){}
        return;
      }
      var existing=gtVisibleIds();
      var tabChanged=box.getAttribute('data-gt-tab')!==gtTab;
      // Keep already-mounted slides alive. Only full-rebuild on first paint or tab change.
      // Never wipe the scroller just because ranking/health/fetch reordered the pool.
      if(existing.length && !tabChanged && box.querySelector('.gt-slide')){
        var present={};
        existing.forEach(function(id){present[id]=1});
        var added=0;
        list.forEach(function(p){
          var id=String(p.id);
          if(present[id])return;
          if(window.__gtSoftCooldown && window.__gtSoftCooldown[id] && Date.now()<window.__gtSoftCooldown[id]) return;
          var html=goontokSlideHtml(p);
          if(!html)return;
          box.insertAdjacentHTML('beforeend', html);
          present[id]=1;added++;
        });
        box.setAttribute('data-gt-tab',gtTab);
        box.setAttribute('data-gt-sig',gtVisibleIds().join(',')+'|'+gtTab);
        // Only rebind/re-arm when new slides were actually mounted.
        if(added>0 || !window.__gtBound) bindGoonTok({preservePlay:true});
        if(!quiet) try{refillGoonTokPlayable(false)}catch(e){}
        try{scheduleVideoOptimizeWorker()}catch(e){}
        return;
      }
      var sig=list.map(function(p){return String(p.id)}).join(',')+'|'+gtTab;
      if(box.getAttribute('data-gt-sig')===sig && box.querySelector('.gt-slide')){
        if(!window.__gtBound) bindGoonTok({preservePlay:true});
        return;
      }
      var keepScroll=box.scrollTop||0;
      box.setAttribute('data-gt-sig',sig);
      box.setAttribute('data-gt-tab',gtTab);
      // First paint: mount a full page of clips (TikTok feel). Drop hard failures live.
      var paint=list.slice(0, Math.max(GT_PAGE, 24));
      box.innerHTML=paint.map(goontokSlideHtml).filter(Boolean).join('');
      if(!box.querySelector('.gt-slide')){
        box.innerHTML='<div class="gt-empty">Finding playable videos…</div>';
      }
      try{box.scrollTop=keepScroll}catch(e){}
      bindGoonTok({preservePlay:false});
      if(!quiet) try{refillGoonTokPlayable(false)}catch(e){}
      try{scheduleVideoOptimizeWorker()}catch(e){}
    }
    function gtVisibleIds(){
      var box=document.getElementById('gt-scroller');
      if(!box)return [];
      return [].slice.call(box.querySelectorAll('.gt-slide[data-gid]')).map(function(el){return el.getAttribute('data-gid')});
    }
    function showGoonTokSlideError(id, reason){
      // Soft stalls keep the slide + Retry. Only hard media errors leave the feed.
      var why=String(reason||'playback_fail');
      if(/media_error|no_src|known_broken|origin_missing|empty_blob/.test(why)){
        silentlyDropGoonTokSlide(id, why);
        return;
      }
      softFailGoonTokSlide(id, why);
    }
    function softFailGoonTokSlide(id, reason){
      id=String(id||'');
      if(!id)return;
      markVideoNeedsOpt(id, reason||'soft_fail');
      // Real cooldown: block auto re-arm of this slide until Retry or expiry.
      window.__gtSoftCooldown=window.__gtSoftCooldown||{};
      window.__gtSoftCooldown[id]=Date.now()+GT_SOFT_RETRY_MS;
      var box=document.getElementById('gt-scroller');
      if(!box)return;
      var slide=box.querySelector('.gt-slide[data-gid="'+id.replace(/"/g,'')+'"]');
      if(!slide)return;
      try{
        slide.setAttribute('data-gt-error','1');
        var err=slide.querySelector('.gt-err');
        var load=slide.querySelector('.gt-load');
        if(load) load.hidden=true;
        if(err){
          err.hidden=false;
          var label=err.querySelector('div');
          if(label){
            var why=String(reason||'');
            label.textContent=/incompatible_codec|safari_webm/i.test(why)
              ? 'Format not supported on iPhone'
              : (/load_timeout|warm_|probe_/i.test(why) ? 'Slow connection' : 'Video stalled');
          }
          var btn=err.querySelector('.gt-retry');
          if(btn && !btn.__bound){
            btn.__bound=1;
            btn.addEventListener('click', function(ev){
              ev.preventDefault();ev.stopPropagation();
              retryGoonTokSlide(id);
            });
          }
        }
        slide.querySelectorAll('video[data-gt-vid]').forEach(function(v){
          try{clearTimeout(v.__gtTimer)}catch(e){}
          try{clearTimeout(v.__gtWarmTimer)}catch(e){}
          try{clearTimeout(v.__gtLoadGuard)}catch(e){}
          try{clearTimeout(v.__gtLoadUiTimer)}catch(e){}
          try{clearTimeout(v.__gtWaitTimer)}catch(e){}
          try{clearTimeout(v.__gtLoadMaxTimer)}catch(e){}
          v.__gtArmGen=(v.__gtArmGen||0)+1;
          try{v.pause()}catch(e){}
          // Keep failed=1 so bind/windowVideos cannot clearSlideError→re-arm in a loop.
          v.__gtFailed=1;
        });
      }catch(e){}
    }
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
          try{ if(v.parentElement) bindVideoSeekBar(v.parentElement, v); }catch(e){}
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
          if(ev.target&&ev.target.closest&&ev.target.closest('.gt-rail,.gt-meta,.gt-top,.gt-keep,.rs-seek'))return;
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
        if(typeof isPublicIaPost==='function'&&isPublicIaPost(p)){
          return '<button type="button" class="public-ia-badge" data-open-public-ia="1" aria-label="Open Public IA Generador">PUBLIC IA</button>';
        }
      }catch(e){}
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
        // Game proofs without a resolvable game_type/origin stay generic TASK
        // (never invent a game from publication titles).
        if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)){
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
      // Timed game/challenge proofs keep Extend even when media is video.
      var isGameTimed=false;
      try{isGameTimed=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}catch(eG){isGameTimed=false}
      // GoonTok / catalog videos are permanent — never treat as timed exposures.
      // Exception: game proofs published with a Feed timer.
      if(!isGameTimed){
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
      }
      var exp=Number(p.expires||0);
      if(!exp||!isFinite(exp))return false;
      var now=Date.now();
      if(exp<=now)return false;
      if(exp>now+60*24*3600*1000)return false;
      return true;
    }
    window.postHasActiveTimer=postHasActiveTimer;
    // Timed game pubs (Roulette / Dice / Tic-Tac-Toe / Challenges) join Extend feed
    // and show Add Time on Wall — same lifecycle as Roulette timed exposures.
    // Permanent / timeless historical game Wall posts stay out (no live timer).
    var GAME_EXTEND_FEED_TAG='feat:game_extend_v1';
    // Legacy cutoff kept for analytics / older clients; eligibility uses the live timer.
    var GAME_EXTEND_FEED_LIVE_AT=Date.UTC(2026,11,9,22,45,0);
    function postHasGameExtendFeature(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      for(var i=0;i<tg.length;i++){
        var t=String(tg[i]||'').toLowerCase().replace(/^#/,'');
        if(t===GAME_EXTEND_FEED_TAG || t==='feat_game_extend_v1' || t==='game_extend_v1') return true;
      }
      var created=Number(p.created||0)||0;
      if(created>0 && created>=GAME_EXTEND_FEED_LIVE_AT) return true;
      // Any consented game proof that already has a live Feed timer belongs in Extend
      // (Roulette / Dice / Tic Tac Toe share one query + countdown).
      try{if(typeof postHasActiveTimer==='function'&&postHasActiveTimer(p)) return true}catch(e){}
      return false;
    }
    function postHasExtendSafetyHold(p){
      if(!p)return true;
      try{if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p)) return true}catch(e){}
      try{if(typeof isDeletedId==='function'&&isDeletedId(p.id)) return true}catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      for(var i=0;i<tg.length;i++){
        var t=String(tg[i]||'').toLowerCase().replace(/^#/,'');
        if(t==='admin_hidden'||t==='report_hold'||t==='removal_hold'||t==='nc_report'||t==='nonconsensual'||t==='privacy_hold'||t==='harassment_hold') return true;
      }
      return false;
    }
    function isGameExtendFeedEligible(p){
      if(!p)return false;
      if(postHasExtendSafetyHold(p)) return false;
      var isGame=false;
      try{isGame=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}catch(e){isGame=false}
      if(!isGame){
        try{isGame=typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)}catch(e2){isGame=false}
      }
      if(!isGame) return false;
      // Roulette / Dice / Tic Tac Toe: one Extend rule — live Feed timer only.
      // Permanent historical game Wall rows (no timer) remain excluded.
      try{
        if(typeof postHasActiveTimer==='function') return !!postHasActiveTimer(p);
      }catch(e){}
      var exp=Number(p.expires||0);
      var now=Date.now();
      return !!(exp && isFinite(exp) && exp>now && exp<=now+60*24*3600*1000);
    }
    window.GAME_EXTEND_FEED_TAG=GAME_EXTEND_FEED_TAG;
    window.GAME_EXTEND_FEED_LIVE_AT=GAME_EXTEND_FEED_LIVE_AT;
    window.postHasGameExtendFeature=postHasGameExtendFeature;
    window.postHasExtendSafetyHold=postHasExtendSafetyHold;
    window.isGameExtendFeedEligible=isGameExtendFeedEligible;
    // Unified action gate: game pubs + regular timed posts → Extend / Add Time.
    // Game proofs (Roulette / Dice / Tic Tac Toe / Challenges) always use Extend
    // with the publisher's selected amount — never Hot / Fire on Wall or Feed.
    function postShowsExtendAction(p){
      if(!p)return false;
      var isGame=false;
      try{isGame=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}catch(e){isGame=false}
      if(!isGame){
        try{isGame=typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)}catch(e2){isGame=false}
      }
      if(isGame) return true;
      try{if(typeof postHasActiveTimer==='function') return !!postHasActiveTimer(p)}catch(e){}
      return false;
    }
    window.postShowsExtendAction=postShowsExtendAction;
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
    function clearIHotted(id){
      try{
        var u=(currentUser&&currentUser.name)||'guest';
        var m=JSON.parse(localStorage.getItem('rs_hot_votes')||'{}')||{};
        delete m[u+'|'+String(id)];
        localStorage.setItem('rs_hot_votes',JSON.stringify(m));
      }catch(e){}
    }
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
      // Eligible timed game pubs → Add Time only (never Fire/Hot for the same live timer).
      var allowHot=true;
      try{
        if(!opts.fromGoonTok && typeof isGameExtendFeedEligible==='function' && isGameExtendFeedEligible(p)){
          allowHot=false;
        }else if(opts.fromGoonTok || opts.skipTimer || isVideo){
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
      // Compact ALL POSTS card — confession Q+A + Like/Hot; comments open in detail only.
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
      // Game / Public IA badge as its own chip (not nested in username) so compact Wall grids cannot clip it.
      var gameBadge='';
      try{if(typeof publicIaBadgeHtml==='function') gameBadge=publicIaBadgeHtml(p)||''}catch(e){gameBadge=''}
      try{if(!gameBadge&&typeof gameOriginBadgeHtml==='function') gameBadge=gameOriginBadgeHtml(p)||''}catch(e){gameBadge=''}
      var kindBadge='';
      try{
        if(!gameBadge && typeof wallCategoryBadgeHtml==='function') kindBadge=wallCategoryBadgeHtml(p)||'';
      }catch(e){}
      var timeless=isTimelessWallPost(p);
      var hotN=postHotCount(p);
      var alreadyHot=false;
      try{alreadyHot=typeof iAlreadyHotted==='function'&&iAlreadyHotted(p.id)}catch(e){}
      var isGameCard=false;
      try{isGameCard=typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)}catch(e){isGameCard=false}
      if(!isGameCard){
        try{isGameCard=typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)}catch(e2){isGameCard=false}
      }
      var wallExtAmtChip=(typeof postExtendMinutes==='function'?postExtendMinutes(p):(Number(p.extendAmount)||360));
      var timerChip='';
      if(!timeless){
        var rem=Number(p.expires||0)-Date.now();
        if(rem>0 && typeof fmt==='function'){
          // class "timer" + data-exp so updateTimers / extend sync tick WALL the same as Feed.
          timerChip='<span class="nf-timer-chip timer" data-exp="'+Number(p.expires)+'">⏱ <span class="t-val">'+esc(fmt(rem))+'</span></span>';
        }
      }else if(isGameCard){
        // Game pubs never show Hot — surface the selected Extend amount instead.
        timerChip='<span class="nf-timer-chip">⏱ +'+esc(typeof fmtMin==='function'?fmtMin(wallExtAmtChip):((wallExtAmtChip||360)+'m'))+'</span>';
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
      // Like/Hot counts live on the compact action row; comments open in detail.
      // Game pubs + timed posts → Add Time (Extend). Games never use Fire/Hot here.
      var wallShowExtend=false;
      try{wallShowExtend=!!isGameCard || (typeof postShowsExtendAction==='function'&&postShowsExtendAction(p))}catch(e){wallShowExtend=!!isGameCard}
      var alreadyExtCd=0;
      try{alreadyExtCd=typeof getLocalExtendCooldown==='function'?getLocalExtendCooldown(p.id):0}catch(e){alreadyExtCd=0}
      var alreadyExt=alreadyExtCd>0;
      var wallExtAmt=(typeof postExtendMinutes==='function'?postExtendMinutes(p):(Number(p.extendAmount)||360));
      var wallMidAct=wallShowExtend
        ? ('<button type="button" class="btn btn-extend nf-compact-act'+(alreadyExt?' is-cooling':'')+'" data-nf-act="extend" data-nf-id="'+pid+'" data-pid="'+pid+'" '+(alreadyExt?'disabled aria-disabled="true"':'')+' aria-label="Add Time" onclick="event.preventDefault();event.stopPropagation();window.__blockFeedTap=Date.now()+800;window.__suppressDetailOpen=Date.now()+800;window.__suppressModalClose=Date.now()+900;openExtend('+jsId(p.id)+')">'
          +(alreadyExt?('⏱ '+fmtExtendCountdown(alreadyExtCd)):('⏱ +'+fmtMin(wallExtAmt)))+'</button>')
        : ('<button type="button" class="btn btn-hot nf-compact-act'+(alreadyHot?' on':'')+'" data-nf-id="'+pid+'" data-nf-compact-hot="1" aria-label="Hot" aria-pressed="'+(alreadyHot?'true':'false')+'">'
          +'🔥 <span data-hot-id="'+pid+'">'+hotN+'</span></button>');
      var foot=isTextOnly
        ? ('<div class="normal-feed-post-stats nf-compact-foot" aria-label="Post stats">'
          +'<span class="nf-stat-views">👁 '+esc(String(viewLabel))+'</span>'
          +'</div>')
        : '';
      // Comment opens only inside post detail — omit the feed Comment control.
      var acts='<div class="nf-compact-acts" role="group" aria-label="Post interactions">'
        +'<button type="button" class="btn btn-like nf-compact-act'+(likedMine?' on liked':'')+'" data-pid="'+pid+'" aria-label="Like" aria-pressed="'+(likedMine?'true':'false')+'">'
        +'❤️ <span data-likes-id="'+pid+'">'+likesN+'</span></button>'
        +wallMidAct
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
      // Game badge sits in the head end (top-right) so compact 2-col Wall cards cannot clip it.
      var wallHeadEnd=(gameBadge||timerChip)
        ? ('<div class="nf-head-end">'+(gameBadge||'')+(timerChip||'')+'</div>')
        : '';
      return '<article class="normal-feed-post'+idPeaClass+'" data-pid="'+pid+'" data-normal-post-id="'+pid+'" role="button" tabindex="0" aria-label="Open publication">'
        +'<div class="normal-feed-post-head"><div class="av" style="cursor:pointer" '+avOpen+'>'+avatarHtml(p.user)+'</div>'
        +'<div class="normal-feed-post-meta" style="flex:1">'+userName+kindBadge+tierBadge+'<div class="normal-feed-post-time">'+ago(p.created)+'</div></div>'
        +wallHeadEnd+'</div>'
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
        // Deep link wins over localStorage so refresh on /wall/games stays on Games.
        try{
          var pathParts=String((location.pathname||'/').replace(/\/+$/,'')||'/').split('/').filter(Boolean);
          if(pathParts[0]==='index.html') pathParts=pathParts.slice(1);
          var root=String(pathParts[0]||'').toLowerCase();
          if(root==='wall'||root==='normal'||root==='thewall'){
            var sub=pathParts[1]?String(pathParts[1]):'';
            var fromUrl=typeof wallFilterFromPathSlug==='function'?wallFilterFromPathSlug(sub):(function(s){
              s=String(s||'').toLowerCase();
              if(!s||s==='all') return 'all';
              if(s==='games'||s==='tasks'||s==='roulette') return 'tasks';
              if(s==='posts'||s==='post'||s==='normal') return 'normal';
              if(s==='id-pea'||s==='id_pea'||s==='id'||s==='pea') return 'id_pea';
              if(s==='confessions'||s==='confession'||s==='text'||s==='texts') return 'text';
              if(s==='prints'||s==='print') return 'prints';
              if(s==='videos'||s==='video') return 'videos';
              return '';
            })(sub);
            if(fromUrl){
              localStorage.setItem('rs_wall_filter',fromUrl);
              return fromUrl;
            }
          }
        }catch(eUrlFilt){}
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
        if(f==='print'||f==='prints_in_public'||f==='print_public') f='prints';
        // Secondary destinations moved to Explore — collapse to All.
        if(['trending','following','new','foryou','moment','dominants'].indexOf(f)>=0) f='all';
        if(['all','tasks','id_pea','normal','text','videos','prints'].indexOf(f)<0) f='all';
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
    function setWallFilter(f, opts){
      opts=opts||{};
      f=String(f||'all');
      // Primary All Posts chips: ALL / GAMES / POSTS / ID / PEA / CONFESSIONS / PRINTS
      // (Timed/Extended exposures stay on Feed → EXTENDED — no TIMED chip here.)
      // POSTS = former REGULAR POSTS (filter key remains `normal`).
      // VIDEOS = sub-view under POSTS (banner button — not a primary chip).
      // Share links: /wall · /wall/games · /wall/posts · /wall/id-pea · /wall/confessions · /wall/prints · /wall/videos
      var allowed=['all','tasks','id_pea','normal','text','videos','prints'];
      if(f==='post'||f==='posts'||f==='regular'||f==='regular_posts') f='normal';
      if(f==='extend' || f==='extend_post' || f==='extended' || f==='timed_posts' || f==='timed') f='all';
      if(f==='roulette'||f==='games') f='tasks';
      // Legacy separate ID / PEA (and old combined "generated") → unified chip.
      if(f==='id'||f==='pea'||f==='generated'||f==='idpea'||f==='ids_pea') f='id_pea';
      // CONFESSIONS = former TEXTS (filter key remains `text`).
      if(f==='confessions'||f==='confession'||f==='texts') f='text';
      if(f==='video'||f==='wall_videos'||f==='wall_video') f='videos';
      if(f==='print'||f==='prints_in_public'||f==='print_public') f='prints';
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
      // Keep the address bar on the active Wall section so refresh does not jump away.
      try{
        if(!opts.skipRoute && typeof syncWallFilterRoute==='function'){
          syncWallFilterRoute(f,{replace:!!opts.replace});
        }
      }catch(eRoute){}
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
        // PRINTS is its own section only — never on ALL or CONFESSIONS.
        syncWallPrintsPublic(f==='prints');
      }catch(e){}
      // Instant client filter — remount this category only (do not keep previous tab cards).
      // Confessions are short text rows, so start with a deeper window than photo chips.
      window.__wallVisible=(f==='text')?24:12;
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
                  // Keep any depth the reader already scrolled. Resetting to 12 made
                  // CONFESSIONS snap back to the newest day while older pages were in memory.
                  var floor=f==='text'?36:12;
                  window.__wallVisible=Math.max(Number(window.__wallVisible)||0, floor);
                  renderNormalFeed({force:true, keepVisible:true});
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
              if(!keep) window.__wallVisible=Math.min(wallFilter==='text'?24:12, normalFeedPosts.length||12);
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
      if(!force && window[atKey] && (Date.now()-window[atKey])<60000 && !(kind==='text' && !window.__confessDone)){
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
      var pageSize=kind==='normal'?40:40;
      var maxPages=kind==='text'?16:(kind==='normal'?25:20);
      var textPack=null;
      window[loadKey]=Promise.resolve(
        kind==='text' && typeof fetchWallConfessionsPaged==='function'
          ? fetchWallConfessionsPaged({cols:cols,pageSize:24,maxPages:maxPages}).then(function(pack){
              textPack=pack||{rows:[],complete:false,ok:false};
              if(textPack.cursor) window.__confessCursor=textPack.cursor;
              if(textPack.complete) window.__confessDone=true;
              return textPack.rows||[];
            })
          : (typeof fetchSbPostsByTagsPaged==='function'
            ? fetchSbPostsByTagsPaged(tags,{cols:cols,pageSize:pageSize,maxPages:maxPages})
            : [])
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
          if(!p) return false;
          // Timed game proofs expire out of WALL GAMES — never keep a permanent leftover.
          var exp=Number(p.expires||0);
          if(exp>0 && exp<=Date.now()) return false;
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
        // Stamp confession corpus only after the cursor walk reached the last page.
        // A timeout mid-walk must stay retryable so older days keep loading.
        if(kind!=='text' || (textPack && textPack.complete)){
          window[atKey]=Date.now();
        }else if(kind==='text'){
          try{window[atKey]=0}catch(eAt){}
        }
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
              if(!keep) window.__wallVisible=Math.min(wallFilter==='text'?24:12, normalFeedPosts.length||12);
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
    async function loadMoreWallConfessions(){
      if(window.__confessDone) return 0;
      if(window.__confessPaging) return 0;
      window.__confessPaging=true;
      var added=0;
      try{
        var cols='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
        var cursor=String(window.__confessCursor||'');
        var pack=await fetchWallConfessionsPaged({cols:cols,pageSize:24,maxPages:2,cursor:cursor});
        if(pack && pack.cursor) window.__confessCursor=pack.cursor;
        if(pack && pack.complete) window.__confessDone=true;
        var rows=(pack&&pack.rows)||[];
        if(!Array.isArray(normalFeedPosts)) normalFeedPosts=[];
        var seen={};
        normalFeedPosts.forEach(function(p){if(p&&p.id!=null)seen[String(p.id)]=1});
        rows.forEach(function(r){
          var mapped=null;
          try{mapped=typeof cfRowToFeed==='function'?cfRowToFeed(r):r}catch(e){mapped=null}
          if(!mapped||mapped.id==null)return;
          if(typeof isWallTextPost==='function' && !isWallTextPost(mapped))return;
          var k=String(mapped.id);
          if(seen[k])return;
          seen[k]=1;
          normalFeedPosts.push(mapped);
          added++;
        });
        if(added){
          try{window.__wallRest=null}catch(eR){}
          try{renderNormalFeed({keepVisible:true})}catch(eRen){}
        }
        if(!(pack&&pack.ok) && !window.__confessDone){
          var now=Date.now();
          if(!window.__confessRetryAt || now-window.__confessRetryAt>1200){
            window.__confessRetryAt=now;
            setTimeout(function(){
              try{
                if((wallFilter==='text'||wallFilter==='confessions') && !window.__confessDone) appendWallPage();
              }catch(eRetry){}
            }, 900);
          }
        }
      }catch(e){
        added=0;
      }finally{
        window.__confessPaging=false;
      }
      return added;
    }
    window.loadMoreWallConfessions=loadMoreWallConfessions;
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
        syncWallPrintsPublic(wallFilter==='prints');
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
        if(note) note.textContent=inVideos?'Showing video publications · Most Recent / Most Interaction apply':'Opens the Videos catalog · /videos';
      }
    }
    function openWallVideosView(){
      // POSTS VIDEOS button opens the Videos catalog at /videos (not the Wall videos sub-view).
      try{
        if(typeof showPanel==='function'){
          showPanel('videos');
          return;
        }
      }catch(e){}
      try{ location.assign('/videos'); }catch(e2){}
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
      try{syncWallFeatureDuo()}catch(e){}
    }
    function syncWallPrintsPublic(on){
      var el=document.getElementById('wall-prints-public');
      if(!el) return;
      if(on){
        el.hidden=false;
        el.classList.add('is-on');
        el.style.display='block';
        try{loadPrintJobs()}catch(e){}
      }else{
        el.hidden=true;
        el.classList.remove('is-on');
        el.style.display='none';
      }
      try{
        var panel=document.getElementById('panel-wall');
        if(panel) panel.classList.toggle('wall-prints-mode', !!on);
      }catch(e){}
      try{syncWallFeatureDuo()}catch(e){}
    }
    function syncWallFeatureDuo(){
      var duo=document.getElementById('wall-feature-duo');
      if(!duo) return;
      var conf=document.getElementById('wall-confessions-composer');
      var prints=document.getElementById('wall-prints-public');
      var hasConf=!!(conf&&conf.classList.contains('is-on')&&!conf.hidden);
      var hasPrints=!!(prints&&prints.classList.contains('is-on')&&!prints.hidden);
      duo.classList.toggle('has-confessions', hasConf);
      duo.classList.toggle('has-prints', hasPrints);
      duo.style.display=(hasConf||hasPrints)?'grid':'none';
    }
    window.syncWallPrintsPublic=syncWallPrintsPublic;
    // Cycling prompts for WALL → CONFESSIONS composer (question mode).
    var WALL_CONFESSION_CYCLE_QUESTIONS=[
      "How do you feel when they humiliate you in public?",
      "Have you ever wanted to taste your own piss?",
      "How many cocks have you sucked in your life?",
      "Confirm something dirty you’ve never told anyone.",
      "Do you get hard when they treat you like trash?",
      "Have you ever jerked off thinking about everyone seeing how pathetic you are?",
      "How much money have you spent just to be humiliated?",
      "Does it turn you on when strangers comment on your face and call you a faggot?",
      "Have you ever smelled your own socks while you came?",
      "How many times have you imagined being used in public?",
      "Confirm if you’ve ever come just from reading humiliating comments about you.",
      "Do you like being called faggot or fag?",
      "Have you ever wanted to swallow cum from someone you don’t even know?",
      "How do you feel after paying to be treated like a loser?",
      "Have you ever exposed yourself in the street or in a public place?",
      "Do you get hard thinking about more people seeing your confession?",
      "How many times have you fantasized about being someone’s pet?",
      "Confirm something that embarrasses you to admit but turns you on.",
      "Have you ever licked the floor or something dirty while jerking off?",
      "Does it turn you on when people laugh at how submissive and weak you are?",
      "How many cocks would you like to suck in a single day?",
      "Have you ever wanted someone to piss on you?",
      "How do you feel when you see your own exposed photo?",
      "Confirm if you’ve ever come thinking about your own humiliating comments.",
      "Do you like being used just for your money and your face of shame?",
      "Have you ever recorded a dirty video just so others can see it and comment?",
      "How much does it turn you on when they tell you you’re a failure?",
      "Have you ever tasted your own cum?",
      "Confirm something dirty you did that embarrasses you but you want everyone to know.",
      "Does it turn you on imagining strangers are reading this and laughing at you?",
      "How many times have you jerked off after being humiliated?",
      "Have you ever wanted to be the sex toy of several guys at once?",
      "How do you feel when someone calls you pathetic and asks for more money?",
      "Confirm if you get hard just knowing your confession will be public.",
      "Do you like being treated worse than you deserve?",
      "Have you ever paid to be humiliated even harder?",
      "How many times have you fantasized about being used and left exposed?",
      "Confirm something that disgusts you to admit but makes you horny.",
      "Does it turn you on when people comment on how much of a faggot and submissive you are?",
      "How do you feel right now knowing everyone will read your answer and comment on you?"
    ];
    var wallConfessionComposerMode='free';
    var wallConfessionQuestionQueue=[];
    var wallConfessionQuestionPos=0;
    var wallConfessionActiveQuestion='';
    window.WALL_CONFESSION_CYCLE_QUESTIONS=WALL_CONFESSION_CYCLE_QUESTIONS;

    function resetWallConfessionQuestionQueue(opts){
      opts=opts||{};
      var list=WALL_CONFESSION_CYCLE_QUESTIONS.filter(function(q){return !!String(q||'').trim()});
      wallConfessionQuestionQueue=list.slice();
      if(!wallConfessionQuestionQueue.length){
        wallConfessionQuestionPos=0;
        wallConfessionActiveQuestion='';
        return;
      }
      var start=0;
      if(opts.random!==false){
        start=Math.floor(Math.random()*wallConfessionQuestionQueue.length);
      }
      if(start>0){
        wallConfessionQuestionQueue=wallConfessionQuestionQueue.slice(start).concat(wallConfessionQuestionQueue.slice(0,start));
      }
      wallConfessionQuestionPos=0;
      wallConfessionActiveQuestion=String(wallConfessionQuestionQueue[0]||'');
    }
    function currentWallConfessionQuestion(){
      if(wallConfessionComposerMode!=='question') return '';
      if(wallConfessionActiveQuestion) return wallConfessionActiveQuestion;
      if(wallConfessionQuestionQueue.length){
        wallConfessionActiveQuestion=String(wallConfessionQuestionQueue[wallConfessionQuestionPos]||wallConfessionQuestionQueue[0]||'');
        return wallConfessionActiveQuestion;
      }
      return '';
    }
    function clearWallConfessionDraft(){
      var ta=document.getElementById('wall-confession-status');
      if(ta){
        ta.value='';
        ta.style.height='';
      }
      var count=document.getElementById('wall-confession-count');
      if(count) count.textContent='0 / 4000';
    }
    function syncWallConfessionComposerModeUI(){
      var root=document.getElementById('wall-confessions-composer');
      var prompt=document.getElementById('wall-confessions-prompt');
      var enterBtn=document.getElementById('btn-wall-confession-enter-q');
      var nextBtn=document.getElementById('btn-wall-confession-next-q');
      var skipBtn=document.getElementById('btn-wall-confession-skip');
      var freeBtn=document.getElementById('btn-wall-confession-free');
      var ta=document.getElementById('wall-confession-status');
      var onQuestion=wallConfessionComposerMode==='question';
      if(root){
        root.classList.toggle('is-question', onQuestion);
        root.setAttribute('data-mode', onQuestion?'question':'free');
      }
      if(prompt){
        if(onQuestion){
          var q=currentWallConfessionQuestion()||'Answer this confession prompt.';
          prompt.textContent=q;
        }else{
          prompt.textContent='What’s on your mind?';
        }
      }
      if(enterBtn) enterBtn.hidden=!!onQuestion;
      if(nextBtn) nextBtn.hidden=!onQuestion;
      if(skipBtn) skipBtn.hidden=!onQuestion;
      if(freeBtn) freeBtn.hidden=!onQuestion;
      if(ta){
        ta.placeholder=onQuestion?'Write your answer…':'Write something…';
      }
    }
    function setWallConfessionComposerMode(mode, opts){
      opts=opts||{};
      mode=mode==='question'?'question':'free';
      wallConfessionComposerMode=mode;
      if(mode==='question'){
        if(!wallConfessionQuestionQueue.length || opts.resetQueue){
          resetWallConfessionQuestionQueue({random:opts.random!==false});
        }else if(opts.advance){
          advanceWallConfessionQuestion({skip:false,silent:true});
        }
        if(!wallConfessionActiveQuestion && wallConfessionQuestionQueue.length){
          wallConfessionActiveQuestion=String(wallConfessionQuestionQueue[wallConfessionQuestionPos]||'');
        }
        if(opts.clearDraft!==false) clearWallConfessionDraft();
        try{expandWallConfessionComposer({keepMode:true})}catch(e){}
      }else{
        wallConfessionActiveQuestion='';
        wallConfessionQuestionQueue=[];
        wallConfessionQuestionPos=0;
        if(opts.clearDraft) clearWallConfessionDraft();
      }
      syncWallConfessionComposerModeUI();
      if(mode==='question'){
        var ta=document.getElementById('wall-confession-status');
        if(ta){try{ta.focus()}catch(eF){}}
      }
    }
    function advanceWallConfessionQuestion(opts){
      opts=opts||{};
      if(!wallConfessionQuestionQueue.length){
        resetWallConfessionQuestionQueue({random:true});
      }
      if(!wallConfessionQuestionQueue.length){
        setWallConfessionComposerMode('free',{clearDraft:true});
        return;
      }
      if(opts.skip){
        // Remove the current prompt from this session's cycle.
        wallConfessionQuestionQueue.splice(wallConfessionQuestionPos,1);
        if(!wallConfessionQuestionQueue.length){
          if(!opts.silent){try{toast('No more questions — back to free text')}catch(eT){}}
          setWallConfessionComposerMode('free',{clearDraft:true});
          return;
        }
        if(wallConfessionQuestionPos>=wallConfessionQuestionQueue.length) wallConfessionQuestionPos=0;
      }else{
        wallConfessionQuestionPos=(wallConfessionQuestionPos+1)%wallConfessionQuestionQueue.length;
      }
      wallConfessionActiveQuestion=String(wallConfessionQuestionQueue[wallConfessionQuestionPos]||'');
      if(opts.clearDraft!==false) clearWallConfessionDraft();
      syncWallConfessionComposerModeUI();
      var ta=document.getElementById('wall-confession-status');
      if(ta){try{ta.focus()}catch(e){}}
    }
    function collapseWallConfessionComposer(){
      var expanded=document.getElementById('wall-confessions-expanded');
      var collapsed=document.getElementById('wall-confessions-collapsed');
      if(expanded) expanded.hidden=true;
      if(collapsed) collapsed.hidden=false;
      clearWallConfessionDraft();
      try{setWallConfessionComposerMode('free',{clearDraft:false})}catch(eM){
        wallConfessionComposerMode='free';
        wallConfessionActiveQuestion='';
        wallConfessionQuestionQueue=[];
        wallConfessionQuestionPos=0;
        syncWallConfessionComposerModeUI();
      }
      try{setWallConfessionTier('deletable')}catch(e){}
    }
    function expandWallConfessionComposer(opts){
      opts=opts||{};
      var expanded=document.getElementById('wall-confessions-expanded');
      var collapsed=document.getElementById('wall-confessions-collapsed');
      if(collapsed) collapsed.hidden=true;
      if(expanded) expanded.hidden=false;
      if(!opts.keepMode && wallConfessionComposerMode!=='question'){
        syncWallConfessionComposerModeUI();
      }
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
