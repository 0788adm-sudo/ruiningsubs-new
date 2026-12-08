/* Ruinexpose app chunk 6/9 build 202612081730 */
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
          // NEVER call updateProfilePanel from grantXp — that re-entered
          // loadXpFromProfile → tickDailyRetention → grantXp after every login
          // while My Profile was active (toast "Signed in" + dead nav).
          if(document.getElementById('panel-profile')&&document.getElementById('panel-profile').classList.contains('active')){
            if(!window.__rsPaintRetentionSched){
              window.__rsPaintRetentionSched=1;
              setTimeout(function(){
                window.__rsPaintRetentionSched=0;
                try{paintProfileRetention()}catch(eP){}
              },0);
            }
          }
          if((document.getElementById('panel-challenges')&&document.getElementById('panel-challenges').classList.contains('active'))
            ||(document.getElementById('panel-games')&&document.getElementById('panel-games').classList.contains('active'))){
            if(!window.__rsChallengesSched){
              window.__rsChallengesSched=1;
              setTimeout(function(){
                window.__rsChallengesSched=0;
                try{renderChallengesHub()}catch(e){try{renderGamesHub()}catch(e2){}}
              },0);
            }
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
      // Re-entrancy guard — paintProfileRetention used to call tick which called
      // paint again (and grantXp → paint) on the post-login profile path.
      if(window.__rsTickRetentionBusy) return getStreakState(currentUser.name);
      window.__rsTickRetentionBusy=1;
      try{
      var user=currentUser.name;
      var today=rsDayKey();
      var map=loadStreakMap();
      var st=map[user]||{current:0,best:0,lastDay:'',days:[]};
      if(st.lastDay===today){
        // Streak already counted today — do NOT auto-grant daily_login XP.
        // Daily XP is claimed explicitly via server claim_daily (24h cooldown).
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
      // Keep streak milestones; daily login XP moved to server claim_daily to avoid double grants.
      var reward=streakRewardAction(st.current);
      if(reward){
        // Forever-deduped milestone — cannot re-claim the same streak reward
        grantXp(reward, 'milestone:'+reward, true);
        if(st.current>=7) unlockBadge('streak_7');
        try{pushNotif(user,'system','streak',null,'🔥 '+st.current+' day streak · bonus XP')}catch(e){}
      }
      // Schedule paint — never call paintProfileRetention synchronously here
      // (it calls tickDailyRetention and used to recurse on first login of the day).
      if(!window.__rsPaintRetentionSched){
        window.__rsPaintRetentionSched=1;
        setTimeout(function(){
          window.__rsPaintRetentionSched=0;
          try{paintProfileRetention()}catch(e){}
        },0);
      }
      return st;
      }finally{ window.__rsTickRetentionBusy=0; }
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
      // Schedule paint — never recurse into tick/paint while unlocking a streak of badges.
      if(!window.__rsPaintRetentionSched){
        window.__rsPaintRetentionSched=1;
        setTimeout(function(){
          window.__rsPaintRetentionSched=0;
          try{paintProfileRetention()}catch(e){}
        },0);
      }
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
      if(window.__rsPaintRetentionBusy) return;
      window.__rsPaintRetentionBusy=1;
      try{
      // Tick only when not already inside tick (avoids tick↔paint recursion).
      if(!window.__rsTickRetentionBusy){
        try{tickDailyRetention()}catch(eTick){}
      }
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
      }finally{ window.__rsPaintRetentionBusy=0; }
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
      {id:'ob_yes',cat:'OBEDIENCE',icon:'👑',title:'RETO RÁPIDO',desc:'Haz una acción pequeña ahora (ordenar, hidratarte o postura) y confírmala.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Acción completada:',hidden:true},
      {id:'ob_timer',cat:'OBEDIENCE',icon:'👑',title:'15 MINUTOS',desc:'Pon un timer de 15 min, termina una tarea útil y reporta qué hiciste.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Tarea terminada:'},
      {id:'ob_focus',cat:'OBEDIENCE',icon:'👑',title:'FOCO',desc:'10 minutos en perfil o Wall sin cambiar de app. Di el resultado.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Resultado:'},
      // EXPOSURE
      // Removed from Daily Challenges UI (kept id for historical completions)
      {id:'exp_presence',cat:'EXPOSURE',icon:'📸',title:'PRESENCIA',desc:'Publica en Wall y di en una frase qué decidiste mostrar.',difficulty:'MEDIUM',evidence:'SCREENSHOT',validate:'photo',hours:24,prompt:'¿Qué mostraste?',hidden:true},
      {id:'exp_wall',cat:'EXPOSURE',hidden:true,icon:'📸',title:'CHECK-IN WALL',desc:'Publica algo nuevo en Wall y sube captura del post.',difficulty:'HARD',evidence:'SCREENSHOT',validate:'photo',hours:24},
      {id:'exp_caption',cat:'EXPOSURE',icon:'📸',title:'CAPTION',desc:'Escribe un caption corto que asuma lo que compartes.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Tu caption:'},
      {id:'exp_photo',cat:'EXPOSURE',hidden:true,icon:'📸',title:'FOTO PRESENCIA',desc:'Sube una foto de presencia que estés dispuesto a sostener.',difficulty:'MEDIUM',evidence:'IMAGE',validate:'photo',hours:24},
      // PROFILE
      {id:'pro_check',cat:'PROFILE',icon:'🎯',title:'PRUEBA DE PERFIL',desc:'Actualiza bio y avatar para que reflejen tu estilo. Luego presenta evidencia.',difficulty:'MEDIUM',evidence:'PROFILE_ACTION',validate:'bio',hours:24,hidden:true},
      {id:'pro_bio',cat:'PROFILE',icon:'🎯',title:'BIO RÁPIDA',desc:'Reescribe tu bio en una línea clara.',difficulty:'EASY',evidence:'PROFILE_ACTION',validate:'bio',hours:24},
      {id:'pro_avatar',cat:'PROFILE',icon:'🎯',title:'AVATAR',desc:'Cambia tu avatar a uno que defenderías en público.',difficulty:'MEDIUM',evidence:'PROFILE_ACTION',validate:'avatar',hours:24,hidden:true},
      {id:'pro_shot',cat:'PROFILE',hidden:true,icon:'🎯',title:'CAPTURA PERFIL',desc:'Sube una captura de tu perfil actualizado.',difficulty:'EASY',evidence:'SCREENSHOT',validate:'photo',hours:24},
      // COMMUNITY
      {id:'com_engage',cat:'COMMUNITY',icon:'🤝',title:'ENGAGE',desc:'Like o comenta un post. Di cuál y por qué.',difficulty:'EASY',evidence:'COMMUNITY_ACTION',validate:'engage',hours:24,prompt:'¿Con qué interactuaste?'},
      {id:'com_encourage',cat:'COMMUNITY',icon:'🤝',title:'ÁNIMO',desc:'Deja un comentario alentador (sin contenido gráfico). Pégalo aquí.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Comentario:',hidden:true},
      {id:'com_follow',cat:'COMMUNITY',icon:'🤝',title:'FOLLOW',desc:'Sigue a alguien cuya presencia respetes. Di quién y por qué.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Quién y por qué:'},
      {id:'com_map',cat:'COMMUNITY',icon:'🤝',title:'PIN MAPA',desc:'Pon o actualiza tu ciudad en Exposure Map.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Ciudad / país:'},
      // CREATIVITY
      {id:'cre_tagline',cat:'CREATIVITY',icon:'✨',title:'TAGLINE',desc:'Inventa un tagline corto para tu perfil.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Tagline:'},
      {id:'cre_wall_line',cat:'CREATIVITY',icon:'✨',title:'LÍNEA WALL',desc:'Escribe un caption fuerte (máx. 120 caracteres).',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Caption:'},
      {id:'cre_photo',cat:'CREATIVITY',hidden:true,icon:'✨',title:'FRAME',desc:'Sube una foto creativa del mood del board.',difficulty:'HARD',evidence:'IMAGE',validate:'photo',hours:24},
      // DISCIPLINE
      {id:'dis_streak',cat:'DISCIPLINE',icon:'🔥',title:'STREAK',desc:'Reclama Daily Devotion si puedes y reporta tu día de racha.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Día de racha:'},
      {id:'dis_morning',cat:'DISCIPLINE',icon:'🔥',title:'MAÑANA',desc:'Despertar → hidratar → plan. Loguea los 3 pasos.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Checklist:',hidden:true},
      {id:'dis_noskip',cat:'DISCIPLINE',icon:'🔥',title:'SIN SKIP',desc:'Termina los retos de hoy sin saltarte. Confirma qué completaste.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Completado:'},
      {id:'dis_proof',cat:'DISCIPLINE',hidden:true,icon:'🔥',title:'PRUEBA',desc:'Captura que demuestre mejora de perfil o Wall hoy.',difficulty:'MEDIUM',evidence:'SCREENSHOT',validate:'photo',hours:24},
      // GAMES defs (hub shows live games above daily list)
      {id:'game_word',cat:'GAMES',icon:'🔤',title:'WORD SCRAMBLE',desc:'Disabled.',difficulty:'EASY',evidence:'GAME_RESULT',validate:'game',hours:24,gameId:'word_challenge',hidden:true},
      {id:'game_ttt',cat:'GAMES',icon:'🎯',title:'TIC-TAC-TOE',desc:'Play Tic-Tac-Toe. Auto-verified result.',difficulty:'MEDIUM',evidence:'GAME_RESULT',validate:'game',hours:24,gameId:'tic_tac_toe'},
      {id:'defeat_response',cat:'GAMES',hidden:true,icon:'⚔️',title:'DEFEAT RESPONSE',desc:'You lost. Post your response on Wall and upload a screenshot.',difficulty:'MEDIUM',evidence:'WALL_POST',validate:'photo',hours:48,prompt:'What was your response?',spawn:'defeat',xp:20,proof_type:'photo'},
      // Text-based defeat challenge → normal confession task (publishes to WALL → CONFESSIONS).
      {id:'defeat_text',cat:'CONFESSION',icon:'✍️',title:'DEFEAT CONFESSION',desc:'Write a short confession about your loss and publish it on Wall → Confessions.',difficulty:'EASY',evidence:'WALL_POST',validate:'text',hours:48,prompt:'Write your confession here…',spawn:'defeat',xp:15,proof_type:'confession',confession:true,min_chars:40},
      {id:'defeat_photo',cat:'GAMES',hidden:true,icon:'📷',title:'DEFEAT POSE',desc:'Kneel, hands on thighs, hold a paper that says I LOST. Photograph it and publish proof.',difficulty:'MEDIUM',evidence:'WALL_POST',validate:'photo',hours:48,prompt:'Upload the photo proof.',spawn:'defeat',xp:20,proof_type:'photo'},
      {id:'defeat_video',cat:'GAMES',hidden:true,icon:'🎥',title:'DEFEAT HOLD',desc:'Hold a kneeling pose for 20 seconds on video, then publish the clip as proof.',difficulty:'HARD',evidence:'WALL_POST',validate:'video',hours:48,prompt:'Upload the video proof.',spawn:'defeat',xp:25,proof_type:'video'},
      // Global loss task — possible consequence on Roulette / Triki / Dice losses.
      {id:'comment_on_3_random_posts',cat:'COMMUNITY',icon:'💬',title:'Comment on 3 Random Posts',desc:'Enter the feed and comment on 3 random posts. Share what you think about each one.',difficulty:'EASY',evidence:'COMMUNITY_ACTION',validate:'comment_posts',hours:48,prompt:'Comment on each assigned post.',spawn:'defeat',xp:20,proof_type:'comment_posts',comment_need:3},
      {id:'confess_something',cat:'CONFESSION',icon:'✍️',title:'Confess something.',desc:'Write your confession in the task UI. It publishes automatically to Wall → Confessions. Opening alone does not complete the task.',difficulty:'EASY',evidence:'WALL_POST',validate:'confess',hours:48,prompt:'Confess something.',spawn:'defeat',xp:15,proof_type:'confession',confession:true,wall_confessions:true,min_chars:1},
      {id:'answer_humiliating_question',cat:'OBEDIENCE',icon:'😳',title:'Answer a humiliating question',desc:'Answer the randomly assigned humiliating question in writing. The answer is published automatically to Confessions.',difficulty:'MEDIUM',evidence:'TEXT',validate:'humiliating_answer',hours:48,prompt:'Write your answer…',spawn:'defeat',xp:20,proof_type:'humiliating_answer',min_chars:40},
      {id:'move_living_room',cat:'MOVEMENT',icon:'🛋️',title:'Go to the living room',desc:'Stand up and go to the living room (or your main shared space). Confirm when you are there.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_bedroom',cat:'MOVEMENT',icon:'🛏️',title:'Go to your bedroom',desc:'Go to your bedroom. Complete this challenge somewhere different from where you started.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_bathroom',cat:'MOVEMENT',icon:'🚿',title:'Go to the bathroom',desc:'Go to the bathroom and confirm you completed the move. Keep it safe and private.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_another_room',cat:'MOVEMENT',icon:'🚪',title:'Move to another room',desc:'Move to another room in your home — somewhere different from where you are currently sitting.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_elsewhere',cat:'MOVEMENT',icon:'🚶',title:'Go somewhere different',desc:'Go somewhere different from where you are currently sitting. Confirm when you arrive.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you moved.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_step_outside',cat:'MOVEMENT',icon:'🌤️',title:'Step outside for a moment',desc:'Step outside somewhere safe and legal for a moment (balcony, yard, doorway). Do not disturb strangers.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you stepped outside safely.',spawn:'defeat',xp:12,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'move_short_walk',cat:'MOVEMENT',icon:'👟',title:'Take a short walk',desc:'Take a short walk somewhere safe. Stay legal and respectful — no trespassing, no harassment.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you walked somewhere safe.',spawn:'defeat',xp:12,proof_type:'self_confirm',taskKind:'self_confirm',category:'movement'},
      {id:'wear_change_shirt',cat:'CLOTHING',icon:'👕',title:'Change your shirt',desc:'Change your shirt to a different one. Optional — skip anytime. Keep it safe and consensual.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you changed shirts.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_different_outfit',cat:'CLOTHING',icon:'🧥',title:'Put on a different outfit',desc:'Put on a different outfit combination than what you are wearing now.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm you changed outfits.',spawn:'defeat',xp:12,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_unusual_look',cat:'CLOTHING',icon:'✨',title:'Wear something unusual',desc:'Wear something you normally would not choose. Keep it safe, legal, and optional.',difficulty:'MEDIUM',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm your new look.',spawn:'defeat',xp:15,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_change_combo',cat:'CLOTHING',icon:'🔁',title:'Change your outfit combination',desc:'Change at least one layer or accessory so your outfit combination is different.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm the combination change.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_remove_accessory',cat:'CLOTHING',icon:'🧢',title:'Remove an optional accessory',desc:'Remove an optional accessory (hat, watch, glasses you do not need). Never remove required medical items.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm accessory removed.',spawn:'defeat',xp:8,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      {id:'wear_new_look',cat:'CLOTHING',icon:'🪞',title:'Choose a different look',desc:'Choose a different look for the next few minutes. Optional entertainment challenge — skip anytime.',difficulty:'EASY',evidence:'SELF_CONFIRM',validate:'self_confirm',hours:48,prompt:'Confirm your different look.',spawn:'defeat',xp:10,proof_type:'self_confirm',taskKind:'self_confirm',category:'clothing'},
      // CONFESSIONS — normal question tasks (not a 4th game). Expand RS_CONFESSION_QUESTIONS to add more.
      {id:'confession_write',cat:'CONFESSION',icon:'✍️',title:'CONFESSION',desc:'Answer the assigned question and publish your confession on Wall → Confessions.',difficulty:'EASY',evidence:'WALL_POST',validate:'text',hours:48,prompt:'Write your confession here…',xp:15,proof_type:'confession',confession:true,min_chars:40},
      {id:'confession_deep',cat:'CONFESSION',icon:'🖤',title:'DEEP CONFESSION',desc:'Answer a harder confession question and publish it publicly on Wall → Confessions.',difficulty:'MEDIUM',evidence:'WALL_POST',validate:'text',hours:48,prompt:'Write your confession here…',xp:25,proof_type:'confession',confession:true,min_chars:80},
      // ELITE
      {id:'eli_profile_overhaul',cat:'PROFILE',icon:'🎯',title:'PERFIL COMPLETO',desc:'Rehaz bio y avatar para que ambos encajen. Luego presenta evidencia.',difficulty:'ELITE',evidence:'PROFILE_ACTION',validate:'bio',hours:24},
      {id:'eli_wall_series',cat:'EXPOSURE',hidden:true,icon:'📸',title:'SERIE PRESENCIA',desc:'Publica en Wall, sube captura y una nota corta de qué mostraste.',difficulty:'ELITE',evidence:'SCREENSHOT',validate:'photo',hours:24,prompt:'¿Qué mostraste y por qué?'},
      {id:'eli_discipline_day',cat:'DISCIPLINE',icon:'🔥',title:'DÍA COMPLETO',desc:'Completa el resto de retos de hoy y resume cómo te mantuviste.',difficulty:'ELITE',evidence:'TEXT',validate:'text',hours:24,prompt:'Cómo lo lograste:'}
    ];

    // Configurable confession questions — easy to expand. Assigned per confession task.
    var RS_CONFESSION_QUESTIONS=[
      {id:'years_started', text:'How many years ago did you get started?'},
      {id:'pathetic', text:'How pathetic do you consider yourself?'},
      {id:'ruined', text:'How ruined do you want to become?'},
      {id:'began', text:'How did it all begin?'},
      {id:'biggest', text:'What is your biggest confession?'},
      {id:'inferior', text:'How inferior do you feel?'},
      {id:'humiliating', text:'What is the most humiliating thing you’ve ever admitted?'},
      {id:'never_public', text:'What have you never dared to confess publicly?'},
      {id:'defeat_reflect', text:'What does this defeat say about you?', defeat:true},
      {id:'why_lost', text:'Why did you lose — and what will you confess because of it?', defeat:true},
      {id:'awkward_moment', text:'Tell the community about an awkward experience you still think about.'},
      {id:'funny_secret', text:'Reveal a funny secret you have never said out loud here.'},
      {id:'uncomfortable_truth', text:'Share an uncomfortable truth about yourself.'},
      {id:'never_admitted', text:'Share something you have never admitted publicly.'},
      {id:'cringe_story', text:'What is your most cringe story from the last year?'},
      {id:'why_here', text:'Why are you really on this site — be honest.'},
      {id:'fear_expose', text:'What are you most afraid of people finding out?'},
      {id:'last_dare', text:'What was the last dare you accepted, and how did it go?'},
      {id:'soft_spot', text:'What soft spot or weakness do you try to hide?'},
      {id:'regret_post', text:'What post or message do you regret the most?'},
      {id:'public_vs_private', text:'How different is your public self from your private self?'},
      {id:'one_sentence', text:'Summarize yourself in one humiliating sentence.'},
      {id:'defeat_lesson', text:'What lesson should this loss teach the community about you?', defeat:true},
      {id:'next_loss', text:'If you lose again, what confession will you owe?', defeat:true}
    ];
    // Triki / Tic-Tac-Toe defeat confessions — text-only Wall → Confessions prompts.
    // Triki / Tic-Tac-Toe outcome pool (40) — same reward kinds as Roulette.
    var TRIKI_OPTIONS = [
      {title:'SMALL DICK', desc:'Write “SMALL DICK” on your chest and “PUBLIC MOCKERY” on your stomach. Clear photo.', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Walking joke', desc:'Kneel and say: “Win or lose, I am still a walking joke.” 20 seconds.', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'You win 10 coins', desc:'You win 10 coins. Tap Claim to credit them to your account immediately.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10'},
      {title:'Soft dick photo', desc:'Take a clear photo of your soft dick with the text: “Proud of how insignificant I am.”', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'Face slap', desc:'Record 15 seconds of slapping your face while looking at the camera.', pay:false, color:'#c2255c', requireMedia:true},
      {title:'PISS TOILET', desc:'Write “PISS TOILET” on your chest. Photo.', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'Mock my size', desc:'20s video confessing that you like people mocking your size.', pay:false, color:'#e03131', requireMedia:true},
      {title:'You win 10 coins', desc:'You win 10 coins. Tap Claim to credit them to your account immediately.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10'},
      {title:'Toilet + joke', desc:'Kneel, hands behind your back, and say: “My dick is a joke. Use me as a toilet and a laugh.”', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'Defeated nude', desc:'Photo completely naked looking down with a defeated expression.', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Small & useless', desc:'Record 15 seconds of slapping yourself and saying “Small and useless.”', pay:false, color:'#0ca678', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'FAG TOILET', desc:'Write “FAG TOILET” and “TOY DICK” on your torso. Photo.', pay:false, color:'#37b24d', requireMedia:true},
      {title:'Piss + laugh', desc:'Say on video: “I want people to laugh at me while they piss on my face.” 20s.', pay:false, color:'#74b816', requireMedia:true},
      {title:'You win 10 coins', desc:'You win 10 coins. Tap Claim to credit them to your account immediately.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10'},
      {title:'Laughingstock', desc:'Photo of your dick + face in the same frame with the text “Laughingstock.”', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'Open mouth', desc:'15s video offering your open mouth without speaking.', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'SHIT PIG', desc:'Write “SHIT PIG” on your chest and “PROUD TO BE SMALL” on your stomach. Photo.', pay:false, color:'#7048e8', requireMedia:true},
      {title:'Size for mockery', desc:'Record 20 seconds saying: “My size only exists so people can mock me.”', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'Underwear face', desc:'Photo on your knees with your underwear on your face.', pay:false, color:'#c2255c', requireMedia:true},
      {title:'Toilet joke kneel', desc:'Kneel, forehead on the floor, and say: “Use me as a toilet and a joke.”', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Public toilet', desc:'Write “PUBLIC TOILET + MOCKERY” on your chest. Photo with face.', pay:false, color:'#e03131', requireMedia:true},
      {title:'Doggy pose', desc:'15s video in doggy position looking at the camera.', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Useless meat', desc:'Say on video: “I am a small useless piece of meat ready to be pissed and shat on.” 20s.', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Pinned publication', desc:'You win a pinned publication', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
      {title:'Confession 31', desc:'Tell what went through your head when you lost and actually felt inferior.', pay:false, color:'#5b21b6', loss_task:'confess_something', confession:true, questionText:'Tell what went through your head when you lost and actually felt inferior.', requireMedia:false},
      {title:'Confession 32', desc:'Confess if losing Triki turned you on… and which fetish shows up when you get beaten.', pay:false, color:'#4c1d95', loss_task:'confess_something', confession:true, questionText:'Confess if losing Triki turned you on… and which fetish shows up when you get beaten.', requireMedia:false},
      {title:'Confession 33', desc:'Say what humiliating punishment you deserve for this loss (pay, kneel, expose… be specific).', pay:false, color:'#7048e8', loss_task:'confess_something', confession:true, questionText:'Say what humiliating punishment you deserve for this loss (pay, kneel, expose… be specific).', requireMedia:false},
      {title:'Confession 34', desc:'Tell about a time they humiliated you and instead of getting mad… you liked it. What happened after.', pay:false, color:'#ae3ec9', loss_task:'confess_something', confession:true, questionText:'Tell about a time they humiliated you and instead of getting mad… you liked it. What happened after.', requireMedia:false},
      {title:'Confession 35', desc:'Confess what shame hits harder: being seen losing, being seen turned on, or being seen paying.', pay:false, color:'#c2255c', loss_task:'confess_something', confession:true, questionText:'Confess what shame hits harder: being seen losing, being seen turned on, or being seen paying.', requireMedia:false},
      {title:'Confession 36', desc:'Say how you look at yourself after losing: useless, exposable, ATM… pick one and explain with no filter.', pay:false, color:'#4263eb', loss_task:'confess_something', confession:true, questionText:'Say how you look at yourself after losing: useless, exposable, ATM… pick one and explain with no filter.', requireMedia:false},
      {title:'Confession 37', desc:'Tell what you would do if they forced you to post degrading proof for this loss.', pay:false, color:'#e03131', loss_task:'confess_something', confession:true, questionText:'Tell what you would do if they forced you to post degrading proof for this loss.', requireMedia:false},
      {title:'Confession 38', desc:'Confess since when you have known you are the type who loses and then asks for more humiliation.', pay:false, color:'#c92a2a', loss_task:'confess_something', confession:true, questionText:'Confess since when you have known you are the type who loses and then asks for more humiliation.', requireMedia:false},
      {title:'Confession 39', desc:'Say what they would “charge” you for this match if the loss were a findom debt… and admit it ugly.', pay:false, color:'#1c7ed6', loss_task:'confess_something', confession:true, questionText:'Say what they would “charge” you for this match if the loss were a findom debt… and admit it ugly.', requireMedia:false},
      {title:'Confession 40', desc:'Write the most ruined confession this loss would force out of you if you could not hide behind “it was just a game.”', pay:false, color:'#0ca678', loss_task:'confess_something', confession:true, questionText:'Write the most ruined confession this loss would force out of you if you could not hide behind “it was just a game.”', requireMedia:false}
    ];
    window.TRIKI_OPTIONS=TRIKI_OPTIONS;
    var RS_TRIKI_CONFESSION_QUESTIONS=[
      {id:'triki_inferior_moment', title:'Confession 31', text:'Tell what went through your head when you lost and actually felt inferior.'},
      {id:'triki_loss_turned_on', title:'Confession 32', text:'Confess if losing Triki turned you on… and which fetish shows up when you get beaten.'},
      {id:'triki_loss_punishment', title:'Confession 33', text:'Say what humiliating punishment you deserve for this loss (pay, kneel, expose… be specific).'},
      {id:'triki_liked_humiliation', title:'Confession 34', text:'Tell about a time they humiliated you and instead of getting mad… you liked it. What happened after.'},
      {id:'triki_worse_shame', title:'Confession 35', text:'Confess what shame hits harder: being seen losing, being seen turned on, or being seen paying.'},
      {id:'triki_after_loss_look', title:'Confession 36', text:'Say how you look at yourself after losing: useless, exposable, ATM… pick one and explain with no filter.'},
      {id:'triki_forced_proof', title:'Confession 37', text:'Tell what you would do if they forced you to post degrading proof for this loss.'},
      {id:'triki_asks_for_more', title:'Confession 38', text:'Confess since when you have known you are the type who loses and then asks for more humiliation.'},
      {id:'triki_findom_debt', title:'Confession 39', text:'Say what they would “charge” you for this match if the loss were a findom debt… and admit it ugly.'},
      {id:'triki_not_just_a_game', title:'Confession 40', text:'Write the most ruined confession this loss would force out of you if you could not hide behind “it was just a game.”'}
    ];
    function pickTrikiTaskOption(sessionId){
      var list=(TRIKI_OPTIONS||[]).filter(Boolean);
      if(!list.length) return null;
      var recent=[];
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        recent=JSON.parse(localStorage.getItem('rs_triki_task_hist_'+u)||'[]')||[];
        if(!Array.isArray(recent)) recent=[];
      }catch(eR){recent=[]}
      var freshIdx=[];
      for(var i=0;i<list.length;i++){
        if(recent.indexOf(i)<0) freshIdx.push(i);
      }
      if(!freshIdx.length){
        for(var j=0;j<list.length;j++) freshIdx.push(j);
      }
      var seed=String((currentUser&&currentUser.name)||'guest')+'|'+(sessionId||'')+'|triki_task';
      var h=0; for(var s=0;s<seed.length;s++) h=(h*31+seed.charCodeAt(s))>>>0;
      var idx=freshIdx[h%freshIdx.length];
      if(idx==null||idx<0||idx>=list.length) idx=h%list.length;
      try{
        var u2=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var hist=recent.filter(function(n){return Number(n)!==Number(idx)});
        hist.unshift(Number(idx));
        localStorage.setItem('rs_triki_task_hist_'+u2, JSON.stringify(hist.slice(0,30)));
      }catch(eH){}
      var opt=Object.assign({}, list[idx]);
      opt._idx=idx;
      return opt;
    }
    function pickTrikiConfessionQuestion(sessionId){
      var list=RS_TRIKI_CONFESSION_QUESTIONS.filter(function(q){return q&&q.text});
      if(!list.length) return {id:'triki_default', title:'Triki confession', text:'Tell what this Triki loss proves about you.'};
      var recent=[];
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        recent=JSON.parse(localStorage.getItem('rs_triki_confess_q_hist_'+u)||'[]')||[];
        if(!Array.isArray(recent)) recent=[];
      }catch(eR){recent=[]}
      var fresh=list.filter(function(q){return recent.indexOf(String(q.id))<0});
      if(!fresh.length) fresh=list;
      var seed=String((currentUser&&currentUser.name)||'guest')+'|'+(sessionId||'')+'|triki_confess';
      var h=0; for(var i=0;i<seed.length;i++) h=(h*31+seed.charCodeAt(i))>>>0;
      var pick=fresh[h%fresh.length]||fresh[0]||list[0];
      try{
        var u2=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var hist=recent.filter(function(id){return id!==String(pick.id)});
        hist.unshift(String(pick.id));
        localStorage.setItem('rs_triki_confess_q_hist_'+u2, JSON.stringify(hist.slice(0,24)));
      }catch(eH){}
      return pick;
    }
    window.RS_TRIKI_CONFESSION_QUESTIONS=RS_TRIKI_CONFESSION_QUESTIONS;
    window.pickTrikiConfessionQuestion=pickTrikiConfessionQuestion;
    window.pickTrikiTaskOption=pickTrikiTaskOption;
    function isConfessionChallenge(ch){
      if(!ch) return false;
      if(ch.confession===true||ch.proof_type==='confession') return true;
      var cat=String(ch.cat||'').toUpperCase();
      if(cat==='CONFESSION'||cat==='CONFESIÓN'||cat==='CONFESION') return true;
      return ch.id==='defeat_text'||ch.id==='confess_something'||String(ch.id||'').indexOf('confession_')===0;
    }
    function pickConfessionQuestion(ch, opts){
      opts=opts||{};
      var list=RS_CONFESSION_QUESTIONS.filter(function(q){return q&&q.text});
      if(!list.length) return {id:'default', text:(ch&&ch.prompt)||'What is your biggest confession?'};
      var wantDefeat=!!(ch&&(ch.spawn==='defeat'||ch.id==='defeat_text'||opts.defeat));
      var pool=list.filter(function(q){return wantDefeat?!!q.defeat:!q.defeat});
      if(!pool.length) pool=list;
      // Sticky per user/day/challenge so refresh keeps the same assigned question.
      var seed='';
      try{seed=String((currentUser&&currentUser.name)||'guest')+'|'+rsDayKey()+'|'+(ch&&ch.id||'confession')+'|'+(opts.sessionId||'')}catch(e){seed=String(Date.now())}
      var recent=[];
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        recent=JSON.parse(localStorage.getItem('rs_confess_q_hist_'+u)||'[]')||[];
        if(!Array.isArray(recent)) recent=[];
      }catch(eR){recent=[]}
      var fresh=pool.filter(function(q){return recent.indexOf(String(q.id))<0});
      if(!fresh.length) fresh=pool;
      var idx=hashStr(seed)%fresh.length;
      var chosen=fresh[idx]||fresh[0]||pool[0];
      try{
        var u2=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var hist=recent.filter(function(id){return id!==String(chosen.id)});
        hist.unshift(String(chosen.id));
        localStorage.setItem('rs_confess_q_hist_'+u2, JSON.stringify(hist.slice(0,24)));
      }catch(eH){}
      return chosen;
    }
    window.RS_CONFESSION_QUESTIONS=RS_CONFESSION_QUESTIONS;
    window.isConfessionChallenge=isConfessionChallenge;
    window.pickConfessionQuestion=pickConfessionQuestion;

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
    var RS_CHALLENGE_SET_VER='2026-12-01-xp-cleanup';
    // Retired from daily generation: RETO RÁPIDO (ob_yes) + MAÑANA (dis_morning) and other obsolete cards.
    var RS_REMOVED_DAILY_IDS={exp_presence:1,pro_check:1,pro_avatar:1,com_encourage:1,ob_evening:1,game_word:1,exp_wall:1,exp_photo:1,pro_shot:1,cre_photo:1,dis_proof:1,eli_wall_series:1,defeat_photo:1,defeat_video:1,defeat_response:1,ob_yes:1,dis_morning:1};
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
      // Also permanently ban RETO RÁPIDO (ob_yes) + MAÑANA (dis_morning).
      var pool=allChallengeDefs().filter(function(c){
        if(!c||!c.id) return false;
        if(c.hidden||RS_REMOVED_DAILY_IDS[c.id]) return false;
        if(c.spawn==='defeat') return false;
        if(c.cat==='GAMES'||c.evidence==='GAME_RESULT') return false;
        var title=String(c.title||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
        if(title==='PRESENCIA'||title==='PRUEBA DE PERFIL'||title==='ANIMO'||title==='AVATAR') return false;
        if(title==='RETO RAPIDO'||title.indexOf('RETO RAPIDO')>=0||title==='MANANA') return false;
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
          var t=String(def.title||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
          if(t==='PRESENCIA'||t==='PRUEBA DE PERFIL'||t==='ANIMO'||t==='AVATAR') return false;
          if(t==='RETO RAPIDO'||t.indexOf('RETO RAPIDO')>=0||t==='MANANA') return false;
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
    async function claimDailyReward(){
      if(!isRegistered()){toast('Login first');showAuth('login');return}
      if(window.__rsDailyClaimBusy){toast('Claim already in progress');return}
      window.__rsDailyClaimBusy=1;
      try{
        // Update streak calendar only — XP comes solely from server claim_daily.
        try{tickDailyRetention()}catch(eTick){}
        var j=await apiGameXp({action:'claim_daily'});
        if(!j||!j.ok){
          if(j&&j.error==='already_claimed'){
            var rem=Number((j.daily_claim&&j.daily_claim.next_claim_in_ms)||0);
            toast(rem>0?('Next claim in '+fmtGames2Reset(rem)):((j.message)||'Already claimed'));
          }else if(j&&j.error==='auth_required'){
            toast(j.message||'Sign in to claim');
            try{showAuth('login')}catch(e){}
          }else{
            toast((j&&(j.message||j.error))||'Claim failed');
          }
          try{
            if(j&&j.daily_claim&&__rsGames2Cache){
              __rsGames2Cache.daily_claim=j.daily_claim;
              if(j.xp!=null) __rsGames2Cache.xp=j.xp;
            }
          }catch(eC){}
          try{renderChallengesHub()}catch(eR){}
          return;
        }
        try{ if(j.xp!=null && typeof setUserXp==='function') setUserXp(Math.max(0,Number(j.xp)||0)); }catch(eX){}
        // Mark local anti-farm ledger claimed WITHOUT adding XP again (server already credited).
        try{
          var gate=canGrantXp('daily_reward', rsDayKey());
          if(gate&&gate.ok){
            gate.bucket.counts.daily_reward=(Number(gate.bucket.counts.daily_reward||0)||0)+1;
            if(gate.dedupeKey) gate.bucket.seen[gate.dedupeKey]=1;
            gate.bucket.events=gate.bucket.events||{};
            gate.bucket.events[gate.eventId]=1;
            saveXpLedger(gate.ledger);
          }
        }catch(eL){}
        var st=getStreakState(currentUser.name);
        var dayN=((Number(st.current)||1)-1)%7+1;
        if(dayN===7) try{unlockBadge('daily_7')}catch(e){}
        var gained=Number(j.granted!=null?j.granted:((j.daily_claim&&j.daily_claim.amount)||0))||0;
        toast(j.reused?'Already claimed in this window':('Daily XP · +'+gained+' XP'));
        try{pushNotif(currentUser.name,'system','streak',null,'🎁 Daily XP claimed · +'+gained)}catch(e){}
        __rsGames2Cache=null;
        try{await loadGames2Status(true)}catch(eS){}
        try{renderChallengesHub()}catch(e){}
        try{paintProfileRetention()}catch(e){}
      }catch(e){toast('Claim failed')}
      finally{ window.__rsDailyClaimBusy=0; }
    }
    function dailyClaimStatus(){
      try{
        var dc=__rsGames2Cache&&__rsGames2Cache.daily_claim;
        if(dc) return {available:!!dc.can_claim, reason:dc.can_claim?'ok':'cooldown', next_claim_in_ms:dc.next_claim_in_ms||0};
      }catch(e){}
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
      // Force sticky-set cleanup so retired RETO RÁPIDO / MAÑANA never linger in storage.
      try{if(registered) pickDailyChallenges(4)}catch(ePick){}
      var html='';
      html+='<div class="rs-games-hero">';
      html+='<div class="rs-games-kicker">🎮 GAMES &amp; XP</div>';
      html+='<div class="rs-games-title">Play · Earn XP · Redeem</div>';
      if(!registered){
        html+='<div class="rs-games-meta">Guest play · 3 free uses per game · 24h recovery · XP only when registered</div>';
      }
      html+='</div>';

      var g2st=null;
      try{g2st=__rsGames2Cache}catch(e){}
      // SECTION order: XP header → MAIN GAMES → Daily XP → Pending → Rewards
      if(registered){
        html+=games2HeroStatsHtml(g2st,xp);
        html+=games2NotifsHtml(g2st&&g2st.notifications);
        try{loadGames2Status(false).then(function(st){if(st&&typeof renderChallengesHub==='function'&&__rsChallengeView==='hub'){if(!window.__rsG2Painted){window.__rsG2Painted=1;renderChallengesHub();setTimeout(function(){window.__rsG2Painted=0},1500)}}})}catch(eG2){}
      }
      html+=games2MainGamesHtml(registered);
      if(registered){
        html+=games2DailyClaimHtml(g2st);
        html+=games2DailyTasksHtml(g2st);
      }
      html+=games2PendingTasksHtml();
      html+=games2RedeemHtml(g2st,{registered:registered});
      if(registered){
        html+=games2HistoryHtml(g2st);
      }

      box.innerHTML=html;
      Array.prototype.forEach.call(box.querySelectorAll('[data-open-game]'),function(btn){
        btn.onclick=function(){openRegisteredGame(btn.getAttribute('data-open-game'))};
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-open-task]'),function(btn){
        btn.onclick=function(){
          var tid=btn.getAttribute('data-open-task');
          try{openGameTaskPublish(tid)}catch(e){toast('Could not open task')}
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-del-pending-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          if(btn.disabled) return;
          btn.disabled=true;
          try{deleteGameTask(btn.getAttribute('data-del-pending-task'))}catch(eDel){}
          setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-g2-claim-daily]'),function(btn){
        btn.onclick=function(){ claimDailyReward(); };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-g2-redeem]'),function(btn){
        btn.onclick=function(){ redeemGames2Reward(btn.getAttribute('data-g2-redeem')); };
      });
      Array.prototype.forEach.call(box.querySelectorAll('.rs-g2-notif[data-nid]'),function(el){
        el.addEventListener('click',function(){
          var nid=el.getAttribute('data-nid');
          try{apiGameXp({action:'mark_notif_seen',notif_id:nid}).then(function(){el.style.opacity='.55'})}catch(e){}
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll('details.rs-pend-group'),function(d){
        d.addEventListener('toggle',function(){
          window.__rsPendOpen=window.__rsPendOpen||{};
          window.__rsPendOpen[d.getAttribute('data-pend-group')]=!!d.open;
        });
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
      // Global loss task: comment on 3 random posts → dedicated feed-comment UI.
      try{
        if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(id)){
          var cmtTask=null;
          pendingGameTasks().forEach(function(t){
            if(!cmtTask && isCommentPostsLossTask(t) && String(t.challengeId||'')===String(id)) cmtTask=t;
          });
          if(!cmtTask){
            pendingGameTasks().forEach(function(t){
              if(!cmtTask && isCommentPostsLossTask(t)) cmtTask=t;
            });
          }
          if(cmtTask){ openCommentPostsLossTask(cmtTask); return; }
          var spawnedMeta=null;
          try{
            var stC=challengeUserState();
            spawnedMeta=(stC.spawned&&(stC.spawned[id]||null))||null;
          }catch(eSp){}
          cmtTask=assignGameTask(buildCommentPostsLossTaskOpts({
            gameId:(spawnedMeta&&spawnedMeta.gameId)||'challenges',
            sessionId:(spawnedMeta&&spawnedMeta.sessionId)||('comment_'+Date.now()),
            badge:(spawnedMeta&&spawnedMeta.gameId)||'challenges'
          }, id));
          openCommentPostsLossTask(cmtTask);
          return;
        }
      }catch(eOpenCmt){}
      // Confess something → Wall Confessions loss-task UI.
      try{
        if(typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(id) && String(id)!=='defeat_text'){
          var confTask=null;
          pendingGameTasks().forEach(function(t){
            if(!confTask && isConfessSomethingLossTask(t) && String(t.challengeId||'')===String(id)) confTask=t;
          });
          if(confTask){ openConfessSomethingLossTask(confTask); return; }
          var spawnedMetaC=null;
          try{
            var stConf=challengeUserState();
            spawnedMetaC=(stConf.spawned&&(stConf.spawned[id]||null))||null;
          }catch(eSpC){}
          confTask=assignGameTask(buildConfessSomethingLossTaskOpts({
            gameId:(spawnedMetaC&&spawnedMetaC.gameId)||'challenges',
            sessionId:(spawnedMetaC&&spawnedMetaC.sessionId)||('confess_'+Date.now()),
            badge:(spawnedMetaC&&spawnedMetaC.gameId)||'challenges'
          }, id));
          openConfessSomethingLossTask(confTask);
          return;
        }
      }catch(eOpenConf){}
      // Humiliating question → dedicated answer UI.
      try{
        if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(id)){
          var humTask=null;
          pendingGameTasks().forEach(function(t){
            if(!humTask && isHumiliatingAnswerLossTask(t) && String(t.challengeId||'')===String(id)) humTask=t;
          });
          if(humTask){ openHumiliatingAnswerLossTask(humTask); return; }
          var spawnedMetaH=null;
          try{
            var stH=challengeUserState();
            spawnedMetaH=(stH.spawned&&(stH.spawned[id]||null))||null;
          }catch(eSpH){}
          humTask=assignGameTask(buildHumiliatingAnswerLossTaskOpts({
            gameId:(spawnedMetaH&&spawnedMetaH.gameId)||'challenges',
            sessionId:(spawnedMetaH&&spawnedMetaH.sessionId)||('hum_'+Date.now()),
            badge:(spawnedMetaH&&spawnedMetaH.gameId)||'challenges'
          }, id));
          openHumiliatingAnswerLossTask(humTask);
          return;
        }
      }catch(eOpenHum){}
      // Ensure sticky daily set exists first
      var daily=pickDailyChallenges(4);
      var ch=null;
      for(var i=0;i<daily.length;i++) if(daily[i].id===id) ch=daily[i];
      if(!ch){
        var def0=getChallengeDef(id);
        // Defeat / confession tasks + today's set only (blocks farming arbitrary pool IDs)
        if(!isTodaysChallenge(id) && !(def0&&def0.spawn==='defeat') && !(def0&&isConfessionChallenge(def0))){toast('Not in today’s challenges');return}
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

    function renderConfessionPaper(el, ch, status){
      var xpAmt=challengeXpFor(ch);
      var q=pickConfessionQuestion(ch);
      window.__activeConfession={
        challengeId:ch&&ch.id||null,
        questionId:q.id,
        question:q.text,
        minChars:Math.max(20, Number(ch&&ch.min_chars)||40),
        at:Date.now()
      };
      var html='<button type="button" class="btn btn-ghost btn-sm" id="ch-back">← Back</button>';
      html+='<div class="rs-game-play-title">'+esc((ch.icon||'✍️')+' '+(ch.title||'CONFESSION'))+'</div>';
      html+='<div class="rs-game-play-sub">CONFESSION TASK · '+esc(ch.difficulty||'EASY')+' · +'+xpAmt+' XP</div>';
      if(status==='completed'){
        html+='<div class="rs-game-ok">✓ CONFESSION PUBLISHED · +'+xpAmt+' XP</div>';
        html+='<button type="button" class="btn rs-game-btn" id="ch-back2" style="width:100%;margin-top:12px">BACK</button>';
        html+='<button type="button" class="btn btn-secondary" id="ch-view-confessions" style="width:100%;margin-top:8px;min-height:44px;font-weight:800">View Wall → Confessions</button>';
        el.innerHTML=html;
        document.getElementById('ch-back').onclick=function(){renderChallengesHub()};
        document.getElementById('ch-back2').onclick=function(){renderChallengesHub()};
        var viewBtn=document.getElementById('ch-view-confessions');
        if(viewBtn) viewBtn.onclick=function(){
          try{showPanel('wall');setWallFilter('text');loadNormalFeed(true)}catch(e){}
        };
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
      html+='<div class="rs-confession-paper">';
      html+='<div class="rs-confession-kicker">CONFESSION</div>';
      html+='<div class="rs-confession-q">'+esc(q.text)+'</div>';
      html+='<textarea id="confession-text" maxlength="4000" placeholder="Write your confession here…"></textarea>';
      html+='<div class="rs-confession-meta"><span>Min '+esc(String(window.__activeConfession.minChars))+' characters</span><span id="confession-count">0</span></div>';
      html+='<div class="rs-confession-actions">';
      html+='<button type="button" class="rs-confession-publish" id="btn-publish-confession">PUBLISH CONFESSION</button>';
      html+='<button type="button" class="rs-confession-cancel" id="btn-cancel-confession">Cancel</button>';
      html+='</div></div>';
      html+='<div id="ch-msg" class="rs-game-result"></div>';
      el.innerHTML=html;
      document.getElementById('ch-back').onclick=function(){renderChallengesHub()};
      var cancel=document.getElementById('btn-cancel-confession');
      if(cancel) cancel.onclick=function(){renderChallengesHub()};
      var ta=document.getElementById('confession-text');
      var count=document.getElementById('confession-count');
      if(ta&&count){
        var syncCount=function(){count.textContent=String((ta.value||'').length)};
        ta.addEventListener('input',syncCount);
        syncCount();
      }
      var pub=document.getElementById('btn-publish-confession');
      if(pub) pub.onclick=function(){publishConfessionTask(ch)};
    }
    function renderChallengeDetail(el, ch, status){
      if(isConfessionChallenge(ch)){
        renderConfessionPaper(el, ch, status);
        return;
      }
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
      // Confession tasks use the paper writing UI — never the media proof composer.
      if(isConfessionChallenge(ch)){
        try{openChallenge(ch.id)}catch(e){toast('Could not open confession')}
        return;
      }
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
    async function publishConfessionTask(ch){
      var btn=document.getElementById('btn-publish-confession');
      var msg=document.getElementById('ch-msg');
      var ta=document.getElementById('confession-text');
      var text=String((ta&&ta.value)||'').trim();
      var active=window.__activeConfession||{};
      var minChars=Math.max(20, Number((ch&&ch.min_chars)||active.minChars||40));
      var question=String(active.question||(ch&&ch.prompt)||'What is your biggest confession?');
      if(!ch){toast('Confession task missing');return}
      try{
        if(typeof ensureConfessionPublisherIdentity==='function') await ensureConfessionPublisherIdentity();
        else if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false);
      }catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload');return}
      var validatedTask=typeof validateConfessionText==='function'
        ? validateConfessionText(text,{minChars:minChars})
        : {ok:text.length>=minChars && text.length<=4000, reason:text.length<minChars?('Write at least '+minChars+' characters'):'Confession too long'};
      if(!validatedTask.ok){
        toast(validatedTask.reason||'Invalid confession');
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+esc(validatedTask.reason||'Invalid confession')+'</div>';
        return;
      }
      text=validatedTask.text||text;
      var rateTask=typeof confessionRateGuard==='function'?confessionRateGuard():{ok:true};
      if(rateTask&&rateTask.ok===false){
        toast(rateTask.reason||'Too many confessions');
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+esc(rateTask.reason||'Too many confessions')+'</div>';
        return;
      }
      if(window.__publishingConfession){toast('Already publishing…');return}
      window.__publishingConfession=true;
      if(btn){btn.disabled=true;btn.textContent='PUBLISHING…'}
      try{
        var st=challengeUserState();
        var day=rsDayKey();
        st.accepted[day]=st.accepted[day]||{};
        st.accepted[day][ch.id]=Object.assign({}, st.accepted[day][ch.id]||{}, {at:Date.now(),status:'accepted',from:'confession'});
        persistChallengeUser(st);
        var title=('Confession · '+question).slice(0,90);
        var desc=text;
        var delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable';
        var tags=['normal_feed','confession','confessions','wall_text','confession_post','exposed'];
        try{
          var acct=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'account:anonymous':'account:registered';
          tags.push(acct);
        }catch(eAc){}
        try{
          var perm=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
          if(perm) tags.push('uid:'+String(perm).slice(0,64));
        }catch(eUid){}
        tags=withDeletionTierTag(tags, delTier);
        tags=tags.filter(function(x,i,a){return x&&a.indexOf(x)===i});
        var payload={
          username:currentUser.name,
          title:title,
          description:desc,
          tags:tags,
          media_url:'',
          thumb_url:'',
          media_type:'image',
          expires_at:null,
          extend_amount:0,
          deletion_tier:delTier,
          free_deletion_enabled:delTier==='deletable'
        };
        try{
          var pubUid=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
          if(pubUid) payload.user_id=String(pubUid).slice(0,64);
        }catch(ePubUid){}
        var cfRes=null;
        try{cfRes=await createCfPost(payload)}catch(e){console.warn('confession cf',e);cfRes=null}
        var row=(cfRes&&(cfRes.post||cfRes.data))||null;
        if(!row||!row.id){
          if(typeof sb!=='undefined'&&sb){
            var sbPayload={
              username:payload.username,
              title:payload.title,
              description:payload.description,
              tags:payload.tags,
              image_url:null,
              expires_at:null,
              extend_amount:0,
              deletion_tier:delTier,
              free_deletion_enabled:delTier==='deletable'
            };
            if(payload.user_id) sbPayload.user_id=payload.user_id;
            var sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            if(sbRes&&sbRes.error&&/user_id|deletion_tier|free_deletion/i.test(String(sbRes.error.message||''))){
              delete sbPayload.user_id;
              delete sbPayload.deletion_tier;
              delete sbPayload.free_deletion_enabled;
              sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            }
            if(sbRes&&!sbRes.error&&sbRes.data&&sbRes.data[0]) row=sbRes.data[0];
          }
        }
        if(!row||!row.id) throw new Error('Confession did not save. Try again.');
        try{if(typeof bumpConfessionRate==='function'&&rateTask&&rateTask.ok) bumpConfessionRate(rateTask)}catch(eRateT){}
        var local={
          id:row.id,
          user:row.username||currentUser.name,
          title:row.title||title,
          desc:row.description||desc,
          tags:row.tags||tags,
          created:new Date(row.created_at||Date.now()).getTime(),
          expires:0,
          views:0,likes:0,extensions:0,extendAmount:0,extenders:[],likedBy:[],
          image:'',images:[],featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},
          deletionTier:delTier,freeDeletionEnabled:delTier==='deletable',free_deletion_enabled:delTier==='deletable'
        };
        try{
          posts=(posts||[]).filter(function(p){return String(p.id)!==String(local.id)});
          posts.unshift(local);
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(local.id)});
          normalFeedPosts.unshift(local);
          try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eW){}
          try{writePostCache('rs_home_cache', posts)}catch(eH){}
        }catch(eN){}
        try{
          completeChallengeFromPublish(row.id,{
            challengeId:ch.id,
            sessionId:(window.__pendingChallengePublish&&window.__pendingChallengePublish.sessionId)||''
          });
        }catch(eC){}
        // Also complete any pending loss-task confess assignments (shared engine).
        try{
          var linkedTask=null;
          pendingGameTasks().forEach(function(t){
            if(linkedTask) return;
            if(String(t.challengeId||'')===String(ch.id)) linkedTask=t;
            else if(typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(t)) linkedTask=t;
          });
          if(linkedTask){
            try{completeGameTask(linkedTask.id, row.id)}catch(eGt){}
            try{completeConfessSomethingChallenge(linkedTask, row.id)}catch(eCs){}
          }
          if(typeof onConfessionPublishedForLossTasks==='function') onConfessionPublishedForLossTasks(row.id);
        }catch(eLoss){}
        window.__pendingChallengePublish=null;
        window.__activeConfession=null;
        toast('Published to Wall → Confessions');
        try{showPanel('wall');setWallFilter('text');loadNormalFeed(true)}catch(eNav){}
        try{renderNormalFeed({force:true})}catch(eR){}
      }catch(err){
        console.warn(err);
        toast((err&&err.message)||'Could not publish confession');
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+esc((err&&err.message)||'Publish failed')+'</div>';
        if(btn){btn.disabled=false;btn.textContent='PUBLISH CONFESSION'}
      }finally{
        window.__publishingConfession=false;
      }
    }
    window.publishConfessionTask=publishConfessionTask;
    window.renderConfessionPaper=renderConfessionPaper;

    var CONFESSION_MIN_CHARS=3;
    var CONFESSION_MIN_INTERVAL_MS=45000;
    var CONFESSION_HOURLY_LIMIT=6;
    var CONFESSION_DAILY_LIMIT=20;

    function confessionPublisherKey(){
      var aid='';
      try{aid=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(e){}
      var uid='';
      try{uid=String((currentUser&&currentUser.name)||localStorage.getItem('rs_uid')||'guest').replace(/^@/,'').toLowerCase().slice(0,64)}catch(e2){}
      return (aid||uid||'guest').slice(0,64);
    }
    function loadConfessionRateState(){
      try{return JSON.parse(localStorage.getItem('rs_confession_rate_v1')||'{}')||{}}catch(e){return{}}
    }
    function saveConfessionRateState(st){
      try{localStorage.setItem('rs_confession_rate_v1',JSON.stringify(st||{}))}catch(e){}
    }
    function confessionRateGuard(){
      var key=confessionPublisherKey();
      var st=loadConfessionRateState();
      var row=st[key]||{last:0,hour:[],day:[]};
      var now=Date.now();
      var hourCut=now-60*60*1000;
      var dayCut=now-24*60*60*1000;
      row.hour=(row.hour||[]).filter(function(t){return Number(t)>hourCut});
      row.day=(row.day||[]).filter(function(t){return Number(t)>dayCut});
      if(row.last && (now-Number(row.last))<CONFESSION_MIN_INTERVAL_MS){
        var waitSec=Math.ceil((CONFESSION_MIN_INTERVAL_MS-(now-Number(row.last)))/1000);
        return {ok:false,reason:'Wait '+waitSec+'s before another confession'};
      }
      if(row.hour.length>=CONFESSION_HOURLY_LIMIT) return {ok:false,reason:'Confession limit: '+CONFESSION_HOURLY_LIMIT+'/hour. Try later.'};
      if(row.day.length>=CONFESSION_DAILY_LIMIT) return {ok:false,reason:'Confession limit: '+CONFESSION_DAILY_LIMIT+'/day. Try tomorrow.'};
      return {ok:true,key:key,row:row,st:st,now:now};
    }
    function bumpConfessionRate(guard){
      if(!guard||!guard.ok) return;
      var row=guard.row||{last:0,hour:[],day:[]};
      row.last=guard.now||Date.now();
      row.hour=row.hour||[];
      row.day=row.day||[];
      row.hour.push(row.last);
      row.day.push(row.last);
      guard.st[guard.key]=row;
      saveConfessionRateState(guard.st);
    }
    function validateConfessionText(text, opts){
      opts=opts||{};
      text=String(text||'').trim();
      var minChars=Math.max(1, Number(opts.minChars)||CONFESSION_MIN_CHARS);
      if(text.length<minChars) return {ok:false,reason:minChars<=3?'Write something first':'Write at least '+minChars+' characters'};
      if(text.length>4000) return {ok:false,reason:'Confession too long (4000 max)'};
      // Repeated-character spam (e.g. "aaaaaaa…")
      if(text.length>=12){
        var compact=text.replace(/\s+/g,'');
        if(compact.length>=10 && /^(.)\1+$/.test(compact)) return {ok:false,reason:'Content looks like spam'};
      }
      var urls=(text.match(/https?:\/\/|www\./ig)||[]).length;
      if(urls>=4) return {ok:false,reason:'Too many links — remove spam links'};
      // Block obvious personal contact dumps for guest privacy / spam
      var emails=(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig)||[]).length;
      if(emails>=2) return {ok:false,reason:'Remove personal contact details'};
      return {ok:true,text:text};
    }
    async function ensureConfessionPublisherIdentity(){
      try{if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false)}catch(e){}
      if(currentUser&&currentUser.name) return currentUser;
      var aid='';
      try{aid=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48)}catch(eA){}
      if(!aid || aid.length<8){
        aid='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
        try{localStorage.setItem('rs_anon_id',aid);localStorage.setItem('rs_anon_session',aid)}catch(eS){}
      }
      currentUser={name:'anon_'+aid,role:'guest',account_type:'anonymous',anonymous_user_id:aid};
      try{
        localStorage.setItem('rs_uid',currentUser.name);
        localStorage.setItem('rs_role','guest');
      }catch(eL){}
      return currentUser;
    }
    async function insertConfessionViaRpc(payload){
      if(typeof sb==='undefined'||!sb||typeof sb.rpc!=='function') return null;
      try{
        var res=await sb.rpc('publish_guest_confession',{
          p_username:payload.username,
          p_description:payload.description,
          p_title:payload.title||'',
          p_deletion_tier:payload.deletion_tier||'deletable',
          p_anon_id:String((currentUser&&currentUser.anonymous_user_id)||localStorage.getItem('rs_anon_id')||'').slice(0,48),
          p_user_id:payload.user_id||null
        });
        if(res&&!res.error&&res.data){
          if(Array.isArray(res.data)&&res.data[0]) return res.data[0];
          if(res.data.id) return res.data;
        }
      }catch(e){}
      return null;
    }

    async function publishConfessionStatus(){
      var btn=document.getElementById('btn-wall-confession-publish');
      var ta=document.getElementById('wall-confession-status');
      var hp=document.getElementById('wall-confession-hp');
      // Honeypot — bots that fill hidden fields are rejected silently.
      if(hp&&String(hp.value||'').trim()){toast('Could not publish');return}
      var validated=validateConfessionText((ta&&ta.value)||'',{minChars:CONFESSION_MIN_CHARS});
      if(!validated.ok){toast(validated.reason);return}
      var text=validated.text;
      await ensureConfessionPublisherIdentity();
      if(!currentUser||!currentUser.name){toast('Could not start guest session. Reload and try again.');return}
      var rate=confessionRateGuard();
      if(!rate.ok){toast(rate.reason);return}
      if(window.__publishingConfessionStatus){toast('Already publishing…');return}
      var delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable';
      try{
        var onTier=document.querySelector('#wall-confessions-composer .wall-conf-tier.on');
        if(onTier) delTier=normalizeDeletionTier(onTier.getAttribute('data-tier'))||delTier;
      }catch(eT){}
      window.__publishingConfessionStatus=true;
      if(btn){btn.disabled=true;btn.textContent='PUBLISHING…'}
      try{
        // Title left empty so the card shows the status body once (no title+desc duplicate).
        var title='';
        var tags=['normal_feed','confession','confessions','wall_text','confession_post','status'];
        try{
          var acct=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'account:anonymous':'account:registered';
          tags.push(acct);
        }catch(eAc){}
        try{
          var aidTag=String((currentUser&&currentUser.anonymous_user_id)||localStorage.getItem('rs_anon_id')||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,40);
          if(aidTag) tags.push('anon_id:'+aidTag);
        }catch(eAid){}
        try{
          var perm=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
          if(perm) tags.push('uid:'+String(perm).slice(0,64));
        }catch(eUid){}
        tags=withDeletionTierTag(tags, delTier);
        tags=tags.filter(function(x,i,a){return x&&a.indexOf(x)===i});
        var payload={
          username:currentUser.name,
          title:title,
          description:text,
          tags:tags,
          media_url:'',
          thumb_url:'',
          media_type:'image',
          expires_at:null,
          extend_amount:0,
          deletion_tier:delTier,
          free_deletion_enabled:delTier==='deletable'
        };
        try{
          var pubUid=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
          if(pubUid) payload.user_id=String(pubUid).slice(0,64);
        }catch(ePubUid){}
        var row=null;
        // Prefer narrow guest confession RPC when available (does not open other tables).
        try{
          if(typeof isAnonymousAccount==='function'&&isAnonymousAccount()){
            row=await insertConfessionViaRpc(payload);
          }
        }catch(eRpc){row=null}
        if(!row||!row.id){
          var cfRes=null;
          try{cfRes=await createCfPost(payload)}catch(e){console.warn('status cf',e);cfRes=null}
          row=(cfRes&&(cfRes.post||cfRes.data))||null;
        }
        if(!row||!row.id){
          if(typeof sb!=='undefined'&&sb){
            var sbPayload={
              username:payload.username,
              title:payload.title,
              description:payload.description,
              tags:payload.tags,
              image_url:null,
              expires_at:null,
              extend_amount:0,
              deletion_tier:delTier,
              free_deletion_enabled:delTier==='deletable'
            };
            if(payload.user_id) sbPayload.user_id=payload.user_id;
            var sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            if(sbRes&&sbRes.error&&/user_id|deletion_tier|free_deletion/i.test(String(sbRes.error.message||''))){
              delete sbPayload.user_id;
              delete sbPayload.deletion_tier;
              delete sbPayload.free_deletion_enabled;
              sbRes=await sb.from('posts').insert(sbPayload).select('*').limit(1);
            }
            if(sbRes&&!sbRes.error&&sbRes.data&&sbRes.data[0]) row=sbRes.data[0];
          }
        }
        if(!row||!row.id) throw new Error('Could not publish. Try again.');
        bumpConfessionRate(rate);
        var local={
          id:row.id,
          user:row.username||currentUser.name,
          title:row.title||title,
          desc:row.description||text,
          tags:row.tags||tags,
          created:new Date(row.created_at||Date.now()).getTime(),
          expires:0,
          views:0,likes:0,extensions:0,extendAmount:0,extenders:[],likedBy:[],
          image:'',images:[],featuredUntil:0,savesCount:0,downloadsCount:0,reactions:{},
          deletionTier:delTier,freeDeletionEnabled:delTier==='deletable',free_deletion_enabled:delTier==='deletable'
        };
        try{
          posts=(posts||[]).filter(function(p){return String(p.id)!==String(local.id)});
          posts.unshift(local);
          normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(local.id)});
          normalFeedPosts.unshift(local);
          try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eW){}
          try{writePostCache('rs_home_cache', posts)}catch(eH){}
        }catch(eN){}
        // Auto-verify Confess something loss tasks only after a successful publish.
        try{if(typeof onConfessionPublishedForLossTasks==='function') onConfessionPublishedForLossTasks(row.id)}catch(eLossC){}
        toast('Published to Confessions');
        try{collapseWallConfessionComposer()}catch(eC){}
        try{showPanel('wall');setWallFilter('text');loadNormalFeed(true)}catch(eNav){}
        try{renderNormalFeed({force:true})}catch(eR){}
      }catch(err){
        console.warn(err);
        toast((err&&err.message)||'Could not publish');
      }finally{
        window.__publishingConfessionStatus=false;
        if(btn){btn.disabled=false;btn.textContent='PUBLISH'}
      }
    }
    window.publishConfessionStatus=publishConfessionStatus;
    window.validateConfessionText=validateConfessionText;
    window.ensureConfessionPublisherIdentity=ensureConfessionPublisherIdentity;
    function completeCommentPostsChallenge(task){
      if(!task||!isCommentPostsLossTask(task)) return false;
      if(!currentUser||!currentUser.name) return false;
      if(String(task.status)==='completed' && task._challengeXpDone) return true;
      var chId=task.challengeId||COMMENT_POSTS_CHALLENGE_ID;
      var ch=getChallengeDef(chId);
      if(!ch) ch={id:chId,title:task.title||'Comment on 3 Random Posts',xp:20};
      var st=challengeUserState();
      var day=rsDayKey();
      var spawnMeta=(st.spawned&&st.spawned[chId])||null;
      var key=challengeCompletedId(chId, day);
      if(spawnMeta&&spawnMeta.sessionId) key=key+'|'+spawnMeta.sessionId;
      else if(task.sessionId) key=key+'|'+task.sessionId;
      if(st.completions[key]&&st.completions[key].status==='completed'){
        task._challengeXpDone=true;
        return true;
      }
      var awarded=0;
      try{awarded=awardChallengeXp(ch)}catch(e){awarded=0}
      st.completions[key]={
        status:'completed',day:day,xp:awarded,at:Date.now(),challengeId:chId,
        evidenceStatus:'FEED_COMMENTS',postId:'',sessionId:task.sessionId||(spawnMeta&&spawnMeta.sessionId)||'',
        assignedPostIds:(task.assignedPostIds||[]).slice(),
        commentProgress:Number(task.commentProgress)||COMMENT_POSTS_NEED
      };
      st.completions[chId]={status:'completed',day:day,xp:awarded,at:Date.now(),postId:''};
      st.stats.completed=(Number(st.stats.completed)||0)+1;
      if(spawnMeta){ try{delete st.spawned[chId]}catch(e){} if(spawnMeta.key) try{delete st.spawned[spawnMeta.key]}catch(e2){} }
      persistChallengeUser(st);
      task._challengeXpDone=true;
      try{pushNotif(currentUser.name,'system','badge',null,'✓ Challenge complete · '+ch.title+(awarded?(' · +'+awarded+' XP'):''))}catch(e){}
      return true;
    }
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

    function awardChallengeXp(ch){
      var def=getChallengeDef(ch&&ch.id)||ch;
      var xp=challengeXpFor(def);
      var action=challengeXpAction(xp);
      var ref=challengeCompletedId(def.id, rsDayKey());
      if(challengeXpRemainingToday()<xp){
        toast('Daily challenge XP limit reached.');
        return 0;
      }
      var got=grantXp(action, ref, true);
      if(got<=0) return 0;
      return got;
    }

    // —— Game Registry (extend without rewriting Challenges hub) ——
    var RS_WORD_BANK_DEFAULT=['SUB','FAGGOT','YES SIR','SUMISO','ESCLAVE','CUCK','OBEDIENTE','SLAVE','PIGGY','RUINED','DEVOTION','DISCIPLINE','EXPOSURE','OBEY','MASTER','KNEEL','SUBMIT','SERVICE','WALL','PIN'];
    function loadWordBank(){
      try{
        var custom=JSON.parse(localStorage.getItem('rs_word_bank')||'[]');
        if(Array.isArray(custom)&&custom.length) return custom.map(function(w){return String(w||'').toUpperCase().trim()}).filter(Boolean);
      }catch(e){}
      try{
        var adm=challengeAdminState();
        if(adm&&Array.isArray(adm.wordBank)&&adm.wordBank.length) return adm.wordBank.map(function(w){return String(w||'').toUpperCase().trim()}).filter(Boolean);
      }catch(e){}
      return RS_WORD_BANK_DEFAULT.slice();
    }
      var RS_GAME_REGISTRY=[
      {id:'roulette',name:'RUIN ROULETTE',desc:'Spin the wheel. 3 free spins · 24h recovery · pack 10 Coins for 10 more.',category:'GAMES',difficulty:'EASY',xp:10,duration:'spin',mode:'SOLO',status:'live',open:function(){window.__gamesToolReturn='challenges';try{openRoulette()}catch(e){showPanel('roulette')}}},
      {id:'dice',name:'EXPOSURE DICE',desc:'Play dice and compete for rewards. 3 free rolls · 24h recovery · pack 10 Coins for 10 more.',category:'GAMES',difficulty:'EASY',xp:10,duration:'roll',mode:'SOLO',status:'live',open:function(){window.__gamesToolReturn='challenges';try{openDiceGame()}catch(e){showPanel('dice')}}},
      {id:'tic_tac_toe',name:'TRIKI',desc:'Play Tic Tac Toe and compete for rewards. 3 free sessions · 24h recovery · pack 10 Coins for 10 more.',category:'GAMES',difficulty:'MEDIUM',xp:25,duration:'~2m',mode:'VS_RS',status:'live',open:function(){startTicTacToeMenu()}},
      {id:'word_challenge',name:'WORD SCRAMBLE',desc:'Disabled.',category:'GAMES',difficulty:'EASY',xp:20,duration:'~60s',mode:'SOLO',status:'disabled',open:function(){toast('Game not available')}}
    ];
    function getGameDef(id){
      for(var i=0;i<RS_GAME_REGISTRY.length;i++) if(RS_GAME_REGISTRY[i].id===id) return RS_GAME_REGISTRY[i];
      return null;
    }
    function loadGameSessions(){
      try{return JSON.parse(localStorage.getItem('rs_game_sessions')||'{}')||{}}catch(e){return{}}
    }
    function saveGameSessions(m){
      try{
        var keys=Object.keys(m||{});
        if(keys.length>80){
          keys.sort(function(a,b){return Number((m[a]&&m[a].at)||0)-Number((m[b]&&m[b].at)||0)});
          keys.slice(0,keys.length-60).forEach(function(k){delete m[k]});
        }
        localStorage.setItem('rs_game_sessions',JSON.stringify(m||{}));
      }catch(e){}
    }
    function newGameSessionId(){
      return 'gs_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
    }
    function completionKeyGame(user, gameId, sessionId){
      return String(user||'')+'|'+String(gameId||'')+'|'+String(sessionId||'');
    }
    function persistGameResult(session){
      if(!session||!session.id)return session;
      var m=loadGameSessions();
      m[session.id]=session;
      saveGameSessions(m);
      // Best-effort admin mirror (no secrets)
      try{
        fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            to_username:'__GAME_RESULTS__',
            from_username:session.user||'guest',
            type:'game_result',
            post_id:String(session.id),
            message:JSON.stringify({
              id:session.id,user:session.user,opponent:session.opponent||'',
              gameId:session.gameId,mode:session.mode,result:session.result,
              xp:session.xpAwarded||0,at:session.at||Date.now()
            })
          })
        }).catch(function(){});
      }catch(e){}
      return session;
    }
    function awardGameXp(action, sessionId, forceAmount){
      if(!isRegistered())return 0;
      var rule=RS_XP_ACTIONS[action];
      if(!rule)return 0;
      if(challengeXpRemainingToday()<(forceAmount||rule.xp)){
        toast('Daily game XP limit reached.');
        return 0;
      }
      return grantXp(action, String(sessionId||''), true);
    }
    function pickDefeatChallengeId(session){
      // Shared loss-task pool for Roulette / Dice / Triki. Keep existing tasks; add new ones.
      // Shared loss pool for Roulette / Dice / Triki — every game can assign every task type.
      var pool=[
        'defeat_text',
        'comment_on_3_random_posts','confess_something','answer_humiliating_question',
        'move_living_room','move_bedroom','move_bathroom','move_another_room','move_elsewhere','move_step_outside','move_short_walk',
        'wear_change_shirt','wear_different_outfit','wear_unusual_look','wear_change_combo','wear_remove_accessory','wear_new_look'
      ];
      var seed=String((session&&session.id)||Date.now());
      var h=0; for(var i=0;i<seed.length;i++) h=(h*31+seed.charCodeAt(i))>>>0;
      return pool[h%pool.length];
    }
    function spawnDefeatChallenge(session){
      if(!session)return null;
      if(!currentUser||!currentUser.name){
        toast('Login to accept the defeat challenge');
        return null;
      }
      var st=challengeUserState();
      st.spawned=st.spawned||{};
      var spawnId=(session&&session.forceId)?String(session.forceId):pickDefeatChallengeId(session);
      var key=completionKeyGame(currentUser.name, session.gameId||'ttt', session.id)+'|'+spawnId;
      if(st.spawned[key] && st.spawned[spawnId]) return spawnId;
      var doneKey=challengeCompletedId(spawnId, rsDayKey())+'|'+session.id;
      if(st.completions[doneKey]) return spawnId;
      var def=getChallengeDef(spawnId)||getChallengeDef('defeat_response');
      st.spawned[key]={
        day:rsDayKey(),
        sessionId:session.id,
        gameId:session.gameId||'tic_tac_toe',
        challengeId:spawnId,
        proof_type:(def&&def.proof_type)||'photo',
        status:'pending',
        at:Date.now(),
        key:key
      };
      // Also index by challenge id for openChallenge compatibility
      st.spawned[spawnId]={
        day:rsDayKey(),
        sessionId:session.id,
        gameId:session.gameId||'tic_tac_toe',
        challengeId:spawnId,
        proof_type:(def&&def.proof_type)||'photo',
        at:Date.now(),
        key:key
      };
      st.accepted[rsDayKey()]=st.accepted[rsDayKey()]||{};
      // Keep as available until user explicitly accepts via Accept & fulfill / Wall publish.
      if(!st.accepted[rsDayKey()][spawnId]){
        st.accepted[rsDayKey()][spawnId]={at:Date.now(),from:'defeat',gameId:session.gameId||'tic_tac_toe',sessionId:session.id,status:'pending'};
      }
      persistChallengeUser(st);
      try{
        fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({
            to_username:'__GAME_CHALLENGES__',
            from_username:currentUser.name,
            type:'game_defeat_challenge',
            post_id:String(session.id||''),
            message:JSON.stringify({
              user:currentUser.name,gameId:session.gameId,sessionId:session.id,
              challengeId:spawnId,proof_type:(def&&def.proof_type)||'photo',
              status:'pending',at:Date.now()
            })
          })
        }).catch(function(){});
      }catch(e){}
      toast('Optional defeat task assigned — open View task when ready');
      return spawnId;
    }
    function openRegisteredGame(id){
      id=String(id||'');
      if(['roulette','dice','tic_tac_toe'].indexOf(id)<0){toast('Game not available');return}
      var g=getGameDef(id);
      if(!g){toast('Game not found');return}
      if(g.status!=='live'){toast('Game not available');return}
      if(typeof g.open==='function') g.open();
    }
    function gamesPlayBox(){
      return document.getElementById('games-play')||document.getElementById('challenges-play');
    }
    function gamesHubBox(){
      return document.getElementById('games-hub')||document.getElementById('challenges-hub');
    }
    // Keep Triki / loss-task play UI on the Games panel without remounting the hub.
    // showPanel('challenges') alone remounts hub and was wiping post-match task screens.
    function ensureGamesPlaySurface(){
      try{
        var panel=document.getElementById('panel-challenges')||document.getElementById('panel-games');
        var already=!!(panel&&panel.classList.contains('active'));
        if(!already){
          showPanel('challenges',{skipHub:true});
        }
      }catch(e){
        try{showPanel('challenges',{skipHub:true})}catch(e2){}
      }
      try{__rsChallengeView='play'}catch(eV){}
      var hub=gamesHubBox();
      var play=gamesPlayBox();
      if(hub) hub.style.display='none';
      if(play) play.style.display='block';
      return play;
    }
    function showGamePlay(html){
      // Mark in-play so async hub refreshes (daily XP / pending sync) do not remount hub.
      try{__rsChallengeView='play'}catch(eV){}
      var hub=gamesHubBox();
      var play=gamesPlayBox();
      if(hub)hub.style.display='none';
      if(!play)return;
      play.style.display='block';
      play.innerHTML=html;
    }
    window.ensureGamesPlaySurface=ensureGamesPlaySurface;

    // —— WORD CHALLENGE ——
    var __wordState=null;
    function scrambleWord(w){
      var chars=String(w||'').split('');
      for(var i=chars.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1));
        var t=chars[i];chars[i]=chars[j];chars[j]=t;
      }
      var out=chars.join('');
      if(out===w&&chars.length>1) return scrambleWord(w);
      return out;
    }
    function startWordChallenge(){
      var bank=loadWordBank();
      if(!bank.length){toast('Word bank empty');return}
      var sessionId=newGameSessionId();
      __wordState={
        sessionId:sessionId,
        round:0,
        score:0,
        combo:0,
        correct:0,
        endsAt:Date.now()+60000,
        current:null,
        answered:{}
      };
      renderWordRound();
      if(__wordState.timer) clearInterval(__wordState.timer);
      __wordState.timer=setInterval(function(){
        if(!__wordState)return;
        var left=Math.max(0,__wordState.endsAt-Date.now());
        var el=document.getElementById('word-timer');
        if(el) el.textContent=Math.ceil(left/1000)+'s';
        if(left<=0){clearInterval(__wordState.timer);finishWordChallenge()}
      },200);
    }
    function renderWordRound(){
      if(!__wordState)return;
      var bank=loadWordBank();
      var word=bank[Math.floor(Math.random()*bank.length)];
      // avoid immediate repeat
      var guard=0;
      while(__wordState.current&&__wordState.current.answer===word&&guard++<8){
        word=bank[Math.floor(Math.random()*bank.length)];
      }
      var scrambled=scrambleWord(word.replace(/\s+/g,''));
      // keep spaces visually for multi-word by showing letter groups
      __wordState.current={answer:word,scrambled:scrambled};
      __wordState.round++;
      var left=Math.max(0,__wordState.endsAt-Date.now());
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">🎮 WORD CHALLENGE</div>'
        +'<div class="rs-games-title">Unscramble</div>'
        +'<div class="rs-games-meta">Round '+__wordState.round+' · Score '+__wordState.score+' · Combo ×'+__wordState.combo
        +' · <span id="word-timer">'+Math.ceil(left/1000)+'s</span></div></div>'
        +'<div class="rs-game-card" style="text-align:center">'
        +'<div style="font-size:28px;font-weight:900;letter-spacing:.2em;margin:12px 0;color:#ffb35c">'+esc(scrambled.split('').join(' '))+'</div>'
        +'<input id="word-answer" autocomplete="off" autocapitalize="characters" placeholder="Type the word" style="width:100%;padding:14px;border-radius:12px;border:1px solid #2a2a32;background:#101014;color:#fff;font-size:18px;font-weight:800;text-align:center;letter-spacing:.08em"/>'
        +'<button type="button" class="btn btn-primary" id="word-submit" style="width:100%;margin-top:10px;min-height:48px;font-weight:900">SUBMIT</button>'
        +'<div id="word-msg" style="margin-top:10px;min-height:24px"></div>'
        +'<button type="button" class="btn btn-ghost" id="word-back" style="width:100%;margin-top:8px">← Back</button>'
        +'</div>'
      );
      var inp=document.getElementById('word-answer');
      var btn=document.getElementById('word-submit');
      var back=document.getElementById('word-back');
      if(inp){inp.focus();inp.onkeydown=function(e){if(e.key==='Enter'){e.preventDefault();submitWordAnswer()}}}
      if(btn) btn.onclick=function(){submitWordAnswer()};
      if(back) back.onclick=function(){
        if(__wordState&&__wordState.timer) clearInterval(__wordState.timer);
        __wordState=null;
        renderChallengesHub();
      };
    }
    function submitWordAnswer(){
      if(!__wordState||!__wordState.current)return;
      var raw=String((document.getElementById('word-answer')||{}).value||'').toUpperCase().replace(/\s+/g,' ').trim();
      var expect=String(__wordState.current.answer||'').toUpperCase().replace(/\s+/g,' ').trim();
      var msg=document.getElementById('word-msg');
      if(!raw){if(msg)msg.innerHTML='<div class="rs-game-fail">Type an answer</div>';return}
      if(raw===expect){
        __wordState.combo++;
        __wordState.correct++;
        var add=10+Math.min(20,__wordState.combo*2);
        __wordState.score+=add;
        if(msg)msg.innerHTML='<div class="rs-game-ok">✓ +'+add+' · combo ×'+__wordState.combo+'</div>';
        setTimeout(function(){renderWordRound()},350);
      }else{
        __wordState.combo=0;
        if(msg)msg.innerHTML='<div class="rs-game-fail">Wrong — try next</div>';
        setTimeout(function(){renderWordRound()},500);
      }
    }
    function finishWordChallenge(){
      if(!__wordState)return;
      if(__wordState.timer) clearInterval(__wordState.timer);
      var st=__wordState;
      __wordState=null;
      var result=st.correct>=3?'win':(st.correct>0?'draw':'loss');
      var session={
        id:st.sessionId,
        user:currentUser.name,
        opponent:'',
        gameId:'word_challenge',
        mode:'SOLO',
        result:result,
        score:st.score,
        correct:st.correct,
        rounds:st.round,
        at:Date.now(),
        xpAwarded:0,
        xpGranted:false
      };
      var action=result==='win'?'game_word_win':'game_play';
      var xp=awardGameXp(action, session.id);
      session.xpAwarded=xp;
      session.xpGranted=xp>0;
      persistGameResult(session);
      try{unlockBadge('first_game')}catch(e){}
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">🎮 WORD CHALLENGE</div>'
        +'<div class="rs-games-title">'+(result==='win'?'NICE':'ROUND OVER')+'</div>'
        +'<div class="rs-games-meta">Score '+st.score+' · Correct '+st.correct+' · +'+xp+' XP</div></div>'
        +'<div class="rs-game-card"><button type="button" class="btn btn-primary" id="word-again" style="width:100%;min-height:48px;font-weight:900">PLAY AGAIN</button>'
        +'<button type="button" class="btn btn-ghost" id="word-hub" style="width:100%;margin-top:8px">← Games hub</button></div>'
      );
      var a=document.getElementById('word-again'); if(a)a.onclick=function(){startWordChallenge()};
      var h=document.getElementById('word-hub'); if(h)h.onclick=function(){renderChallengesHub()};
      try{paintProfileRetention()}catch(e){}
    }

    // —— TIC-TAC-TOE / TRIKI ——
    var __ttt=null;
    var __tttChallenge=null; // {sessionId, wins, games, max:3}
    function getTrikiChallenge(){
      if(__tttChallenge&&__tttChallenge.games<3&&!__tttChallenge.done) return __tttChallenge;
      __tttChallenge={
        sessionId:'ttt_ch_'+Date.now().toString(36),
        wins:0,
        games:0,
        max:3,
        done:false,
        pinGranted:false
      };
      return __tttChallenge;
    }
    function tttPackLeft(){
      return Math.max(0, Number(window.__tttPackSpins||0)||0);
    }
    async function buyTttPack(opts){
      opts=opts||{};
      var packCost=(typeof TTT_PACK_FC!=='undefined'?TTT_PACK_FC:(FC_COSTS&&(FC_COSTS.tic_tac_toe_pack||FC_COSTS.triki_pack))||10);
      if(!opts.fromModal && !opts.skipConfirm){ openGamePackModal('tic_tac_toe'); return; }
      var bal=Number(window.__fcLast||0);
      try{bal=await loadFagBalance()}catch(e){}
      if(bal<packCost){
        toast('Insufficient Coins — need '+packCost+' Coins');
        try{openNeedCoins({cost:packCost,why:'tic_tac_toe_pack'})}catch(e){try{openCoinShop()}catch(err){}}
        return;
      }
      var playId='ttt_pack_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var j=null;
      try{j=await apiGamePlay({game:'tic_tac_toe',action:'buy_pack',play_id:playId,user:coinUserId(),wallet_user:String(window.__fcWalletUser||coinUserId()||'')})}catch(e){j={ok:false}}
      if(!j||!j.ok){
        if(j&&j.error==='insufficient'){toast('Insufficient Coins — need '+packCost+' Coins');try{openNeedCoins({cost:packCost,why:'tic_tac_toe_pack'})}catch(e){}return}
        toast('Could not buy Triki pack — try again');
        return;
      }
      if(j.pack_spins!=null) window.__tttPackSpins=Number(j.pack_spins)||0;
      else if(!j.reused) window.__tttPackSpins=(Number(window.__tttPackSpins)||0)+(Number(j.spins_granted)||GAME_PACK_USES||10);
      if(j.balance!=null) window.__fcLast=Number(j.balance)||window.__fcLast;
      try{await loadFagBalance()}catch(e){}
      toast(j.reused?'Already credited':('✓ '+(j.spins_granted||10)+' Triki games for '+packCost+' Coins'));
      try{closeGamePackModal()}catch(e){}
      startTicTacToeMenu();
      try{renderGameTasksSection('tic_tac_toe')}catch(e){}
    }
    window.buyTttPack=buyTttPack;
    async function ensureTttFreeUse(){
      var left=gameFreeLeft('tic_tac_toe');
      var packLeft=tttPackLeft();
      if(left<=0 && packLeft<=0){
        toast('Free Tic-Tac-Toe uses exhausted · buy 10 games for 10 Coins');
        try{openGamePackModal('tic_tac_toe')}catch(e){}
        return false;
      }
      if(__tttChallenge && __tttChallenge.freeConsumed && left>0) return true;
      if(__tttChallenge && __tttChallenge.packConsumed && left<=0 && packLeft>0){
        // Pack is per partida — consume again below when starting a new game after session reset
      }
      var sid=(__tttChallenge&&__tttChallenge.sessionId)||('ttt_ch_'+Date.now().toString(36));
      var j=null;
      try{
        j=await apiGamePlay({
          game:'tic_tac_toe',
          action:'consume_free',
          play_id:(left>0?'ttt_free_':'ttt_pack_')+sid+'_'+Date.now().toString(36).slice(-4),
          session_id:sid,
          games:0,
          wins:0,
          consume_pack:left<=0
        });
      }catch(e){}
      if(j&&j.error==='free_exhausted'){
        window.__gameFreeLeft=window.__gameFreeLeft||{};
        window.__gameFreeLeft.tic_tac_toe=0;
        if(j.pack_spins!=null) window.__tttPackSpins=Number(j.pack_spins)||0;
        toast('Free Tic-Tac-Toe uses exhausted · buy 10 games for 10 Coins');
        try{openGamePackModal('tic_tac_toe')}catch(e){}
        return false;
      }
      if(j&&j.ok){
        if(__tttChallenge){
          if(j.pack){ __tttChallenge.packConsumed=true; __tttChallenge.freeConsumed=true; }
          else __tttChallenge.freeConsumed=true;
        }
        if(j.free_left!=null){
          window.__gameFreeLeft=window.__gameFreeLeft||{};
          window.__gameFreeLeft.tic_tac_toe=Number(j.free_left)||0;
        }
        if(j.pack_spins!=null) window.__tttPackSpins=Number(j.pack_spins)||0;
        return true;
      }
      // Soft-allow offline if API unavailable but local counter remains
      return left>0 || packLeft>0;
    }
    function startTicTacToeMenu(){
      var ch=getTrikiChallenge();
      var left=gameFreeLeft('tic_tac_toe');
      var packLeft=tttPackLeft();
      var exhausted=left<=0 && packLeft<=0 && !(ch.freeConsumed && ch.games<3);
      var recLbl=gameRecoveryLabel('tic_tac_toe');
      var packCost=(typeof TTT_PACK_FC!=='undefined'?TTT_PACK_FC:10);
      var lastBanner='';
      try{
        var last=window.__tttLastResult||JSON.parse(localStorage.getItem('rs_ttt_last_result')||'null');
        if(last && last.at && (Date.now()-Number(last.at))<6*60*60*1000){
          lastBanner='<div class="rs-game-card" style="border-color:rgba(245,197,24,.35);margin-bottom:10px">'
            +'<div style="font-size:11px;letter-spacing:1px;color:#f5c518;font-weight:900;margin-bottom:6px">LAST MATCH</div>'
            +'<div style="font-weight:900;margin-bottom:4px">'+esc(last.title||String(last.result||'result').toUpperCase())+'</div>'
            +(last.taskTitle?'<div style="font-size:13px;color:var(--muted);line-height:1.45">Task: '+esc(last.taskTitle)+' — open YOUR MATCH TASKS below.</div>':'')
            +'</div>';
        }
      }catch(eLastB){}
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">⭕ TIC-TAC-TOE</div>'
        +'<div class="rs-games-title">vs Ruiningsubs</div>'
        +'<div class="rs-games-meta">3 free sessions · then 24h recovery · 10 Coins → 10 games · '+(isAnonPlayer()?'guest play · no XP':'XP when you win')+'</div>'
        +'<div style="margin-top:8px;font-size:13px;color:#f5c518;font-weight:800">Games '+ch.games+'/'+ch.max+' · Wins '+ch.wins+'/3 · Free: '+left+' · Purchased: '+packLeft+'</div>'
        +(exhausted?'<div style="margin-top:8px;font-size:12px;color:#ff8a8a;font-weight:800">Free uses exhausted'+(recLbl?(' · '+recLbl):'')+'</div>':'')
        +'</div>'
        +lastBanner
        +'<div class="rs-game-card">'
        +'<button type="button" class="btn btn-primary" id="ttt-vs-rs" style="width:100%;margin-bottom:8px;min-height:48px;font-weight:900"'+(ch.games>=3||exhausted?' disabled':'')+'>PLAY VS RUININGSUBS</button>'
        +(exhausted?'<button type="button" class="btn btn-secondary" id="ttt-buy-pack" style="width:100%;margin-bottom:8px;background:#f5c518;color:#000;font-weight:900">Buy 10 games — '+packCost+' Coins</button>':'')
        +(ch.games>=3?'<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Session complete.</div><button type="button" class="btn btn-primary" id="ttt-reset-ch" style="width:100%;margin-bottom:8px"'+(left<=0&&packLeft<=0?' disabled':'')+'>New challenge ×3</button>':'')
        +'<button type="button" class="btn btn-ghost" id="ttt-back" style="width:100%">← Games list</button>'
        +'</div>'
        +'<div class="game-tasks-section show" id="ttt-tasks-section" style="max-width:360px;margin:16px auto 0">'
        +'<h4>YOUR MATCH TASKS <span id="ttt-task-capacity" style="font-weight:800;letter-spacing:.04em;color:#f5c518">Capacity —/15</span></h4>'
        +'<p class="gt-hint">Only tasks assigned to you after a match appear here. Max 15 active across Roulette, Dice, and Triki — delete a pending task to free a slot.</p>'
        +'<div class="gt-points" id="ttt-points-bal">Points: —</div>'
        +'<div id="ttt-task-list"></div></div>'
      );
      var playBtn=document.getElementById('ttt-vs-rs');
      if(playBtn) playBtn.onclick=async function(){
        if(getTrikiChallenge().games>=3){toast('Maximum 3 games per session');return}
        var ok=await ensureTttFreeUse();
        if(!ok){startTicTacToeMenu();return}
        beginTicTacToe('ruiningsubs');
      };
      var buyPackBtn=document.getElementById('ttt-buy-pack');
      if(buyPackBtn) buyPackBtn.onclick=function(){openGamePackModal('tic_tac_toe')};
      try{
        var host=document.getElementById('game-play-body')||document.getElementById('challenges-play')||document.querySelector('#panel-challenges .rs-game-card');
        if(host && !document.getElementById('ttt-tasks-section')){
          var sec=document.createElement('div');
          sec.id='ttt-tasks-section';
          sec.className='game-tasks-section show';
          sec.style.maxWidth='360px';
          sec.style.margin='16px auto 0';
          sec.innerHTML='<h4>YOUR MATCH TASKS <span id="ttt-task-capacity" style="font-weight:800;letter-spacing:.04em;color:#f5c518">Capacity —/15</span></h4><p class="gt-hint">Only tasks assigned to you after a match appear here. Max 15 active across Roulette, Dice, and Triki — delete a pending task to free a slot.</p><div class="gt-points" id="ttt-points-bal">Points: —</div><div id="ttt-task-list"></div>';
          var playRoot=document.getElementById('challenges-play')||host.parentNode;
          if(playRoot) playRoot.appendChild(sec);
        }
        renderGameTasksSection('tic_tac_toe');
      }catch(e){}
      var reset=document.getElementById('ttt-reset-ch');
      if(reset) reset.onclick=async function(){
        if(gameFreeLeft('tic_tac_toe')<=0 && tttPackLeft()<=0){toast('Free Tic-Tac-Toe uses exhausted'+(gameRecoveryLabel('tic_tac_toe')?(' · '+gameRecoveryLabel('tic_tac_toe')):' · buy 10 games for 10 Coins'));return}
        __tttChallenge=null;
        startTicTacToeMenu();
      };
      var b=document.getElementById('ttt-back'); if(b)b.onclick=function(){renderChallengesHub()};
    }
    function beginTicTacToe(mode){
      mode='ruiningsubs';
      var ch=getTrikiChallenge();
      if(ch.games>=3){toast('Maximum 3 games per session');startTicTacToeMenu();return}
      // Bias toward easier AI so players win more often (still random, never guaranteed).
      var roll=Math.random();
      var difficulty=roll<0.55?'easy':(roll<0.85?'medium':'hard');
      __ttt={
        sessionId:ch.sessionId+'_g'+(ch.games+1),
        challengeId:ch.sessionId,
        mode:mode,
        board:['','','','','','','','',''],
        turn:'X',
        you:'X',
        opponent:'Ruiningsubs',
        over:false,
        winner:null,
        note:'',
        difficulty:difficulty,
        finishing:false
      };
      renderTtt();
    }
    function tttWinner(b){
      var lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      for(var i=0;i<lines.length;i++){
        var a=lines[i][0],c=lines[i][1],d=lines[i][2];
        if(b[a]&&b[a]===b[c]&&b[a]===b[d]) return b[a];
      }
      if(b.every(function(x){return !!x})) return 'draw';
      return null;
    }
    function tttEmptyCells(b){
      var out=[];
      for(var i=0;i<9;i++){ if(!b[i]) out.push(i); }
      return out;
    }
    function tttShuffle(arr){
      var a=arr.slice();
      for(var i=a.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1));
        var t=a[i]; a[i]=a[j]; a[j]=t;
      }
      return a;
    }
    function tttWinningCells(b, mark){
      var hits=[];
      var empties=tttEmptyCells(b);
      for(var i=0;i<empties.length;i++){
        var idx=empties[i];
        b[idx]=mark;
        if(tttWinner(b)===mark) hits.push(idx);
        b[idx]='';
      }
      return hits;
    }
    function tttForkCells(b, mark){
      var forks=[];
      var empties=tttEmptyCells(b);
      for(var i=0;i<empties.length;i++){
        var idx=empties[i];
        b[idx]=mark;
        if(tttWinningCells(b, mark).length>=2) forks.push(idx);
        b[idx]='';
      }
      return forks;
    }
    function tttPickPreferred(b, preferred){
      for(var i=0;i<preferred.length;i++){
        var idx=preferred[i];
        if(!b[idx]) return idx;
      }
      return -1;
    }
    function tttBestAiMove(b, ai, you){
      var win=tttShuffle(tttWinningCells(b, ai));
      if(win.length) return win[0];
      var block=tttShuffle(tttWinningCells(b, you));
      if(block.length) return block[0];
      var fork=tttShuffle(tttForkCells(b, ai));
      if(fork.length) return fork[0];
      var blockFork=tttShuffle(tttForkCells(b, you));
      if(blockFork.length) return blockFork[0];
      if(!b[4]) return 4;
      var oppCorner=tttPickPreferred(b, tttShuffle([0,2,6,8].filter(function(c){
        return b[c]===you && !b[8-c];
      }).map(function(c){ return 8-c; })));
      if(oppCorner>=0) return oppCorner;
      var corner=tttPickPreferred(b, tttShuffle([0,2,6,8]));
      if(corner>=0) return corner;
      var side=tttPickPreferred(b, tttShuffle([1,3,5,7]));
      if(side>=0) return side;
      var any=tttEmptyCells(b);
      return any.length?any[0]:-1;
    }
    function tttAiMove(){
      if(!__ttt||__ttt.over||__ttt.finishing)return;
      var b=__ttt.board.slice();
      var ai=__ttt.you==='X'?'O':'X';
      var you=__ttt.you;
      var empties=tttEmptyCells(b);
      if(!empties.length)return;
      var diff=__ttt.difficulty||'medium';
      var idx=-1;
      var mustWin=tttWinningCells(b, ai);
      var mustBlock=tttWinningCells(b, you);
      // Always take an immediate win so Ruiningsubs can actually finish games.
      if(mustWin.length){
        idx=tttShuffle(mustWin)[0];
      }else if(diff==='hard'){
        // Hard still blunders more often so players keep a fair chance.
        if(Math.random()<0.18 && empties.length>1){
          var avoid=mustBlock.length?mustBlock:[];
          var soft=empties.filter(function(i){ return avoid.indexOf(i)<0; });
          idx=tttShuffle(soft.length?soft:empties)[0];
        }else{
          idx=tttBestAiMove(b, ai, you);
        }
      }else if(diff==='medium'){
        if(mustBlock.length && Math.random()<0.65){
          idx=tttShuffle(mustBlock)[0];
        }else if(Math.random()<0.40){
          idx=tttBestAiMove(b, ai, you);
        }else{
          var midPool=empties.slice();
          if(mustBlock.length && Math.random()<0.35) midPool=mustBlock.slice();
          idx=tttShuffle(midPool)[0];
        }
      }else{
        // Easy: miss blocks often; mostly random empties so players win more.
        if(mustBlock.length && Math.random()<0.35){
          idx=tttShuffle(mustBlock)[0];
        }else if(Math.random()<0.20){
          idx=tttBestAiMove(b, ai, you);
        }else{
          idx=tttShuffle(empties)[0];
        }
      }
      if(idx<0) idx=tttShuffle(empties)[0];
      if(idx>=0) applyTttMove(idx, true);
    }
    function applyTttMove(idx, fromAi){
      if(!__ttt||__ttt.over||__ttt.finishing)return;
      idx=Number(idx);
      if(idx<0||idx>8||__ttt.board[idx])return;
      if(!fromAi && __ttt.turn!==__ttt.you)return;
      var mark=__ttt.turn;
      __ttt.board[idx]=mark;
      var w=tttWinner(__ttt.board);
      if(w){
        __ttt.over=true;
        __ttt.winner=w;
        __ttt.finishing=true;
        // Paint final board immediately so draws/wins are visible before async persist.
        renderTtt();
        finishTtt();
        return;
      }
      __ttt.turn=(__ttt.turn==='X')?'O':'X';
      renderTtt();
      if(__ttt.turn!==__ttt.you && !__ttt.over){
        setTimeout(tttAiMove, 280);
      }
    }
    function renderTtt(){
      if(!__ttt)return;
      var isDraw=__ttt.over&&__ttt.winner==='draw';
      var isLoss=__ttt.over&&__ttt.winner&&__ttt.winner!=='draw'&&__ttt.winner!==__ttt.you;
      var isWin=__ttt.over&&__ttt.winner===__ttt.you;
      var endMsg=isDraw?'DRAW / EMPATE':(isWin?'YOU WON':(isLoss?'YOU LOST':(__ttt.over?'Game over':'')));
      // Keep RETRY on the board view for draws (finishTtt also offers RETRY on the result screen).
      var showRetry=isDraw;
      var cells=__ttt.board.map(function(v,i){
        var disabled=__ttt.over||(__ttt.turn!==__ttt.you)||!!v;
        return '<button type="button" data-cell="'+i+'" class="ttt-cell" '+(disabled?'disabled ':'')+'style="width:100%;aspect-ratio:1;border-radius:14px;border:1px solid #2a2a32;background:#101014;color:#fff;font-size:28px;font-weight:900;opacity:'+(__ttt.over&&!v?'0.55':'1')+'">'+(v||'')+'</button>';
      }).join('');
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">⭕ TIC-TAC-TOE</div>'
        +'<div class="rs-games-title">vs Ruiningsubs</div>'
        +'<div class="rs-games-meta">You '+__ttt.you+' · vs '+esc(__ttt.opponent)
        +(__ttt.over?'':(' · turn '+__ttt.turn))+'</div></div>'
        +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:320px;margin:0 auto 12px">'+cells+'</div>'
        +'<div id="ttt-msg" style="text-align:center;min-height:28px;font-weight:800">'+(endMsg||'')+'</div>'
        +(showRetry?'<button type="button" class="btn btn-primary" id="ttt-retry" style="width:100%;margin-bottom:8px;min-height:48px;font-weight:900">RETRY</button>':'')
        +'<button type="button" class="btn btn-ghost" id="ttt-menu" style="width:100%">← Menu</button>'
      );
      Array.prototype.forEach.call(document.querySelectorAll('[data-cell]'),function(btn){
        btn.onclick=function(){
          if(!__ttt||__ttt.over)return;
          if(__ttt.turn!==__ttt.you)return;
          applyTttMove(btn.getAttribute('data-cell'), false);
        };
      });
      var retry=document.getElementById('ttt-retry');
      if(retry) retry.onclick=function(){
        // If finishTtt already counted the draw, just start the next board.
        if(getTrikiChallenge().games>=3){startTicTacToeMenu();return}
        beginTicTacToe('ruiningsubs');
      };
      var m=document.getElementById('ttt-menu'); if(m)m.onclick=function(){startTicTacToeMenu()};
    }
    function listTrikiRetoDefs(){
      var cats={'PUBLICATION':1,'PUBLICACIÓN':1,'EXPOSURE':1,'EXPOSICIÓN':1,'CONFESSION':1,'CONFESIÓN':1,'HUMILIATION':1,'HUMILLACIÓN':1,'HUMILLACION':1,'OTHER':1,'OTROS':1,'OBEDIENCE':1,'GAMES':1};
      return allChallengeDefs(false).filter(function(c){
        if(!c||c.spawn==='defeat') return true;
        var cat=String(c.cat||'').toUpperCase();
        return !!cats[cat] || /public|expos|confes|humill|reto/i.test(String(c.title||'')+' '+String(c.desc||''));
      }).slice(0,12);
    }
    function showTrikiRetosSection(){
      var retos=listTrikiRetoDefs();
      var html='<div style="margin:12px 0;padding:12px;border:1px solid rgba(255,106,0,.35);border-radius:14px;background:rgba(255,106,0,.06)">'
        +'<div style="font-size:11px;letter-spacing:1px;color:#ffb35c;font-weight:900;margin-bottom:6px">AVAILABLE CHALLENGES</div>'
        +'<p style="font-size:12px;color:var(--muted);margin:0 0 10px;line-height:1.4">Nothing posts automatically. You must <b>accept</b> a challenge explicitly.</p>';
      if(!retos.length){
        html+='<div style="font-size:12px;color:var(--muted)">Admin has not set challenges yet. Use Defeat Response.</div>';
      }else{
        retos.forEach(function(c){
          html+='<div style="padding:10px;border:1px solid var(--border);border-radius:12px;margin-bottom:8px;background:#0c0c10">'
            +'<div style="font-weight:800">'+(c.icon||'🎯')+' '+esc(c.title)+'</div>'
            +'<div style="font-size:11px;color:var(--muted);margin:4px 0 8px">'+esc(c.cat||'')+' · '+esc(String(c.desc||'').slice(0,120))+'</div>'
            +'<button type="button" class="btn btn-primary btn-sm" data-accept-reto="'+esc(c.id)+'" style="font-weight:900">I accept this challenge</button>'
            +'</div>';
        });
      }
      html+='</div>';
      return html;
    }
    async function grantTrikiPinReward(ch){
      if(!ch||ch.pinGranted||ch.wins<3) return null;
      // Idempotent: same challenge session grants one PIN A NEW PUBLICATION task (not an existing-post pin).
      var rewardKey='triki_pin_'+String(ch.sessionId||'');
      try{
        var prior=JSON.parse(localStorage.getItem('rs_triki_pin_rewards')||'[]')||[];
        var hit=prior.find(function(r){return r&&String(r.session)===String(ch.sessionId)});
        if(hit){
          ch.pinGranted=true;
          var existingTask=hit.taskId?findGameTask(hit.taskId):null;
          if(!existingTask){
            existingTask=pendingGameTasks().find(function(t){
              return t&&isPinPublicationTask(t)&&String(t.sessionId||'')===String(ch.sessionId||'');
            })||null;
          }
          return {task:existingTask,taskId:hit.taskId||(existingTask&&existingTask.id)||null,reused:true,granted:true};
        }
      }catch(e){}
      // Also reuse an already-assigned pin task for this session.
      try{
        var already=listGameTasksForUser().find(function(t){
          return t&&isPinPublicationTask(t)&&String(t.sessionId||'')===String(ch.sessionId||'')&&t.status!=='completed';
        });
        if(already){
          ch.pinGranted=true;
          return {task:already,taskId:already.id,reused:true,granted:true};
        }
      }catch(e2){}
      // Shared unlock path — identical to Roulette / Dice pin rewards.
      var pinTask=unlockPinPublicationReward('tic_tac_toe', ch.sessionId||rewardKey, {badge:'tic_tac_toe'});
      if(!pinTask){
        var cappedNow=false;
        try{cappedNow=pendingGameTasks().length>=(window.PROGRESSIVE_TASK_MAX||15)}catch(eC){}
        return {granted:false,capped:!!cappedNow};
      }
      ch.pinGranted=true;
      ch.done=true;
      try{
        localStorage.setItem('rs_triki_pin_rewards',JSON.stringify((function(){
          var arr=[];try{arr=JSON.parse(localStorage.getItem('rs_triki_pin_rewards')||'[]')||[]}catch(e){}
          arr=arr.filter(function(r){return !(r&&String(r.session)===String(ch.sessionId))});
          arr.unshift({
            user:coinUserId(),
            session:ch.sessionId,
            taskId:pinTask&&pinTask.id,
            kind:'pin_new_publication',
            at:Date.now(),
            wins:ch.wins,
            granted:true
          });
          return arr.slice(0,40);
        })()));
      }catch(e){}
      toast('Congratulations! Reward unlocked: PIN A NEW PUBLICATION — open it anytime');
      return {task:pinTask,taskId:pinTask&&pinTask.id,granted:true};
    }
    async function finishTtt(){
      if(!__ttt)return;
      // Snapshot immediately — UI must not wait on network before showing DRAW/RETRY.
      var ended={
        sessionId:__ttt.sessionId,
        opponent:__ttt.opponent,
        mode:__ttt.mode,
        board:__ttt.board.slice(),
        winner:__ttt.winner,
        you:__ttt.you
      };
      var result='draw';
      if(ended.winner==='draw') result='draw';
      else if(ended.winner===ended.you) result='win';
      else result='loss';
      var ch=getTrikiChallenge();
      ch.games=Math.min(3,(ch.games||0)+1);
      if(result==='win') ch.wins=(ch.wins||0)+1;
      if(ch.games>=3) ch.done=true;

      var session={
        id:ended.sessionId,
        user:(currentUser&&currentUser.name)||coinUserId(),
        opponent:ended.opponent,
        gameId:'tic_tac_toe',
        mode:ended.mode,
        result:result,
        board:ended.board.slice(),
        at:Date.now(),
        xpAwarded:0,
        xpGranted:false,
        challengeId:ch.sessionId,
        challengeWins:ch.wins,
        challengeGames:ch.games
      };
      var action=result==='win'?'game_ttt_win':(result==='draw'?'game_ttt_draw':'game_play');
      var xp=0;
      try{xp=isAnonPlayer()?0:awardGameXp(action, session.id)}catch(e){xp=0}
      try{if(!isAnonPlayer()) reportDailyActivity('ttt_complete', String(session.id||('ttt_'+Date.now())))}catch(eT2){}
      session.xpAwarded=xp;
      session.xpGranted=xp>0;
      try{persistGameResult(session)}catch(e){}

      var title=result==='win'?'Congratulations! You won.':(result==='draw'?'DRAW / EMPATE':'You lost this match.');
      var spawnedId=null;
      var lossTask=null;
      var winRewardHtml='';
      var outcomeCard='';
      var trikiOpt=null;
      var trikiIsPin=false;
      var trikiIsCoins=false;
      var trikiIsConfess=false;
      // Draw is NOT a defeat and does not consume a Triki task outcome.
      // Win/loss land on one of the 40 Triki tasks (activities / pin / coins / confessions).
      if(result==='win'||result==='loss'){
        try{trikiOpt=(typeof pickTrikiTaskOption==='function')?pickTrikiTaskOption(session.id):null}catch(ePick){trikiOpt=null}
        if(trikiOpt){
          trikiIsPin=!!(trikiOpt.pin||trikiOpt.pin_prize||trikiOpt.rewardKind==='pin_new_publication');
          trikiIsCoins=!!(trikiOpt.coins_prize||trikiOpt.coins||trikiOpt.rewardKind==='coins_10');
          trikiIsConfess=!!(trikiOpt.confession||trikiOpt.loss_task==='confess_something');
          session.trikiOptIdx=trikiOpt._idx;
          session.trikiOptTitle=trikiOpt.title||'';
          session.coins_prize=!!trikiIsCoins;
          session.pin_prize=!!trikiIsPin;
          try{
            if(trikiIsPin){
              lossTask=unlockPinPublicationReward('tic_tac_toe', session.id, {badge:'tic_tac_toe'});
            }else if(trikiIsCoins){
              lossTask=unlockCoinsReward('tic_tac_toe', session.id, {
                badge:'tic_tac_toe',
                title:trikiOpt.title||'You win 10 coins',
                desc:trikiOpt.desc||'',
                coins:rouletteCoinsAmount(trikiOpt)
              });
            }else if(trikiIsConfess){
              session.forceId='confess_something';
              session.questionText=trikiOpt.questionText||trikiOpt.desc||'';
              try{spawnedId=spawnDefeatChallenge(session)}catch(eSp){}
              var confessOpts={
                gameId:'tic_tac_toe',
                sessionId:session.id,
                challengeId:spawnedId||'confess_something',
                title:trikiOpt.title||'Triki confession',
                desc:trikiOpt.desc||trikiOpt.questionText||'',
                instructions:'',
                badge:'tic_tac_toe',
                confession:true,
                requireMedia:false,
                questionText:trikiOpt.questionText||trikiOpt.desc||'',
                keepTitle:true
              };
              try{
                if(typeof enrichLossTaskOptsFromSpawn==='function'){
                  confessOpts=enrichLossTaskOptsFromSpawn(confessOpts, spawnedId||'confess_something');
                }
              }catch(eEn){}
              if(!confessOpts.instructions){
                confessOpts.instructions=(confessOpts.desc||'')+'\n\nPublishes to Wall → Confessions';
              }
              lossTask=assignGameTask(confessOpts);
              try{if(lossTask&&typeof ensureConfessSomethingAssignment==='function') ensureConfessSomethingAssignment(lossTask)}catch(eEnsC){}
            }else{
              var mediaOpts={
                gameId:'tic_tac_toe',
                sessionId:session.id,
                challengeId:null,
                title:trikiOpt.title||'Triki task',
                desc:trikiOpt.desc||'',
                instructions:'Triki task: '+(trikiOpt.title||'')+((trikiOpt.desc)?('\n'+trikiOpt.desc):''),
                badge:'tic_tac_toe',
                requireMedia:trikiOpt.requireMedia!==false,
                confession:false
              };
              lossTask=assignGameTask(mediaOpts);
            }
          }catch(eAssign){console.warn(eAssign)}
        }
      }
      if(result==='win'){
        if(ch.wins>=3){
          winRewardHtml='<div class="rs-game-card" style="border-color:rgba(245,197,24,.45);margin-bottom:10px">'
            +'<div style="font-size:11px;letter-spacing:1px;color:#f5c518;font-weight:900;margin-bottom:6px">VICTORY BONUS</div>'
            +'<div style="font-weight:900;margin-bottom:4px">3 wins — bonus PIN A NEW PUBLICATION</div>'
            +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:10px">Publish a new photo or video whenever you want — it pins globally after Publish succeeds. No admin approval.</div>'
            +'<button type="button" class="btn btn-primary" id="ttt-open-pin-task" style="width:100%;min-height:48px;font-weight:900">Open PIN reward</button>'
            +'</div>';
        }else{
          winRewardHtml='<div class="rs-game-card" style="border-color:rgba(124,58,237,.35);margin-bottom:10px">'
            +'<div style="font-size:11px;letter-spacing:1px;color:#c4b5fd;font-weight:900;margin-bottom:6px">VICTORY</div>'
            +'<div style="font-weight:900;margin-bottom:4px">Congratulations! You won.</div>'
            +'<div style="font-size:13px;color:var(--muted);line-height:1.45">Progress: '+ch.wins+'/3 wins toward bonus PIN A NEW PUBLICATION.</div></div>';
        }
      }
      var spawnDef=spawnedId?getChallengeDef(spawnedId):null;
      var canRetry=result==='draw' && ch.games<3;
      var lossXp=20;
      try{if(spawnDef&&(spawnDef.xp||spawnDef.points)) lossXp=Number(spawnDef.xp||spawnDef.points)||20}catch(e){}
      var boardHtml='';
      try{
        boardHtml='<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;max-width:220px;margin:0 auto 12px">'+ended.board.map(function(v){
          return '<div style="aspect-ratio:1;border-radius:12px;border:1px solid #2a2a32;background:#101014;color:#fff;font-size:22px;font-weight:900;display:flex;align-items:center;justify-content:center">'+(v||'')+'</div>';
        }).join('')+'</div>';
      }catch(e){}
      var guestBlockedPrize=false;
      try{guestBlockedPrize=!!(typeof isAnonPlayer==='function' && isAnonPlayer() && (trikiIsPin||trikiIsCoins))}catch(eG){}
      if(trikiOpt && (result==='win'||result==='loss')){
        var kicker=trikiIsPin?'PIN REWARD':(trikiIsCoins?'COIN REWARD':(trikiIsConfess?'CONFESSION':(result==='loss'?'DEFEAT TASK':'MATCH TASK')));
        var cta=trikiIsPin?'Open PIN reward':(trikiIsCoins?'Preparing…':(trikiIsConfess?'Write confession':'View task'));
        if(guestBlockedPrize && !lossTask) cta='Register to unlock';
        var border=trikiIsPin||trikiIsCoins?'rgba(245,197,24,.45)':'rgba(255,106,0,.45)';
        outcomeCard='<div class="rs-game-card" style="border-color:'+border+';margin-bottom:10px">'
          +'<div style="font-size:11px;letter-spacing:1px;color:#ffb35c;font-weight:900;margin-bottom:6px">'+kicker+'</div>'
          +'<div style="font-weight:900;margin-bottom:4px">'+esc(trikiOpt.title||'Triki task')+'</div>'
          +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:8px">'+esc(trikiOpt.desc||'')+'</div>'
          +(guestBlockedPrize && !lossTask
            ? '<div style="font-size:12px;color:#ff8a8a;margin-bottom:10px">Registered account required to keep this reward. Guest play does not store pin/coin prizes.</div>'
            :(trikiIsCoins?'<div style="font-size:12px;color:#f5c518;margin-bottom:10px">Tap Claim — 10 Coins credit immediately. No admin approval.</div>'
            :(trikiIsPin?'<div style="font-size:12px;color:#f5c518;margin-bottom:10px">Publish a NEW photo/video to redeem. Pins automatically — no admin approval.</div>'
              :(trikiIsConfess?'<div style="font-size:12px;color:#c4b5fd;margin-bottom:10px">Answer here — publishes to Wall → Confessions without leaving Triki.</div>'
                :'<div style="font-size:12px;color:#c4b5fd;margin-bottom:10px">Reward: +'+lossXp+' XP</div>'))))
          +'<button type="button" class="btn btn-primary" id="ttt-open-spawn" style="width:100%;min-height:48px;font-weight:900'+(trikiIsCoins && lossTask?';background:#f5c518;color:#000;border:0':'')+'"'+(trikiIsCoins && lossTask?' disabled':'')+'>'+cta+'</button>'
          +'</div>';
      }else if(result==='loss'){
        outcomeCard='<div class="rs-game-card" style="border-color:rgba(255,106,0,.35);margin-bottom:10px">'
          +'<div style="font-weight:900;margin-bottom:4px">You lost this match.</div>'
          +'<div style="font-size:13px;color:var(--muted)">No task required for this result.</div></div>';
      }
      var capNow='—/15';
      try{capNow=pendingTaskCapacityLabel()}catch(eCap){}
      var tasksStrip='';
      if(lossTask || result==='win' || result==='loss'){
        var assignLine=lossTask
          ? ('Assigned: <b style="color:#fff">'+esc(lossTask.title||(trikiOpt&&trikiOpt.title)||'Match task')+'</b> · Capacity '+esc(capNow)+' shared with Roulette &amp; Dice.')
          : (guestBlockedPrize
            ? ('Reward shown above requires a registered account · Capacity '+esc(capNow)+'.')
            : ('No new task stored this match · Capacity '+esc(capNow)+'.'));
        tasksStrip='<div class="rs-game-card" style="margin-bottom:10px;border-color:rgba(245,197,24,.28)">'
          +'<div style="font-size:11px;letter-spacing:1px;color:#f5c518;font-weight:900;margin-bottom:6px">MATCH RESULT · TASKS</div>'
          +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:10px">'+assignLine+'</div>'
          +'<button type="button" class="btn btn-secondary" id="ttt-open-tasks" style="width:100%;min-height:48px;font-weight:900">Open my Triki tasks</button>'
          +'</div>';
      }
      try{
        window.__tttLastResult={
          result:result,
          title:title,
          sessionId:session.id,
          taskId:lossTask&&lossTask.id||null,
          taskTitle:(lossTask&&lossTask.title)||'',
          coins:!!(trikiIsCoins && lossTask),
          pin:!!(trikiIsPin && lossTask),
          confess:!!trikiIsConfess,
          at:Date.now()
        };
        localStorage.setItem('rs_ttt_last_result', JSON.stringify(window.__tttLastResult));
      }catch(eLast){}
      showGamePlay(
        '<div class="rs-games-hero"><div class="rs-games-kicker">⭕ TIC-TAC-TOE</div>'
        +'<div class="rs-games-title">'+title+'</div>'
        +'<div class="rs-games-meta">vs '+esc(session.opponent)+' · +'+xp+' XP · Game '+ch.games+'/3 · Wins '+ch.wins+'/3'
        +(result==='draw'?' · draw — not a defeat':'')+'</div></div>'
        +(result==='loss'?boardHtml:'')
        +(result==='win'?winRewardHtml:'')
        +outcomeCard
        +tasksStrip
        +'<div class="rs-game-card">'
        +(canRetry?'<button type="button" class="btn btn-primary" id="ttt-retry" style="width:100%;margin-bottom:8px;min-height:48px;font-weight:900">RETRY</button>':'')
        +(ch.games<3?'<button type="button" class="btn btn-secondary" id="ttt-again" style="width:100%;min-height:48px;font-weight:900">NEXT GAME ('+ch.games+'/3)</button>'
          :'<button type="button" class="btn btn-secondary" id="ttt-again" style="width:100%;min-height:48px;font-weight:900">SUMMARY / NEW</button>')
        +'<button type="button" class="btn btn-ghost" id="ttt-hub" style="width:100%;margin-top:8px">← Triki hub</button></div>'
      );
      var os=document.getElementById('ttt-open-spawn');
      if(os) os.onclick=function(){
        try{
          if(guestBlockedPrize && !lossTask){
            toast('Register to unlock this reward');
            return;
          }
          if(trikiIsCoins){
            if(os.disabled){toast('Syncing reward — try again in a moment');return}
            claimGameCoinsReward('tic_tac_toe', session.id, trikiOpt||lossTask);
            return;
          }
          if(lossTask){
            window.__composerReturn='tic_tac_toe';
            try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCr){}
            openGameTaskPublish(lossTask);
            return;
          }
          var cid=spawnedId||'confess_something';
          var def=getChallengeDef(cid);
          openChallengeWallPublish(Object.assign({},def||{},{id:cid}));
        }catch(e){toast('Open Triki hub → YOUR MATCH TASKS')}
      };
      var openTasksBtn=document.getElementById('ttt-open-tasks');
      if(openTasksBtn) openTasksBtn.onclick=function(){ startTicTacToeMenu(); };
      var retryBtn=document.getElementById('ttt-retry');
      if(retryBtn) retryBtn.onclick=function(){
        // Draw already recorded; restart board vs same opponent without touching other game records.
        beginTicTacToe('ruiningsubs');
      };
      var a=document.getElementById('ttt-again'); if(a)a.onclick=function(){startTicTacToeMenu()};
      var h=document.getElementById('ttt-hub'); if(h)h.onclick=function(){startTicTacToeMenu()};
      __ttt=null;

      // On loss: open the assigned task immediately inside the Triki/Games play surface.
      // Skip pin/coin prizes (those keep Claim / Open PIN on the result card).
      // Idempotent: assignGameTask already dedupes by session — do not re-assign here.
      if(result==='loss' && lossTask && !trikiIsCoins && !trikiIsPin){
        try{
          window.__composerReturn='tic_tac_toe';
          try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCrAuto){}
          // Defer one tick so the result DOM + __rsChallengeView='play' settle before task UI.
          setTimeout(function(){
            try{openGameTaskPublish(lossTask)}catch(eAutoOpen){}
          }, 0);
        }catch(eLossOpen){}
      }

      // Persist result — await for coin prizes so Claim is eligible before tap.
      var resultPayload={
        game:'tic_tac_toe',
        action:'result',
        play_id:session.id,
        session_id:ch.sessionId,
        wins:ch.wins,
        games:ch.games,
        result:result,
        coins_prize:!!session.coins_prize,
        pin_prize:!!session.pin_prize,
        result_idx:session.trikiOptIdx!=null?session.trikiOptIdx:null,
        option_count:(TRIKI_OPTIONS&&TRIKI_OPTIONS.length)||40,
        user:coinUserId()
      };
      try{
        if(trikiIsCoins && lossTask){
          try{syncPendingTaskToServer(lossTask)}catch(eSyncCoin){}
          await apiGamePlay(resultPayload);
          if(os){os.disabled=false;os.textContent='Claim'}
        }else{
          apiGamePlay(resultPayload).catch(function(){});
          if(os && trikiIsCoins){os.disabled=false;os.textContent='Claim'}
        }
      }catch(e){
        if(os && trikiIsCoins){os.disabled=false;os.textContent='Claim'}
      }
      try{unlockBadge('first_game')}catch(e){}
      // Pin reward only on verified 3-win challenge completion — creates a pending PIN A NEW PUBLICATION task.
      if(result==='win' && ch.wins>=3 && !ch.pinGranted){
        try{
          var pinInfo=await grantTrikiPinReward(ch);
          var pinBtn=document.getElementById('ttt-open-pin-task');
          if(pinBtn){
            pinBtn.onclick=function(){
              try{
                var t=(pinInfo&&pinInfo.task)||(pinInfo&&pinInfo.taskId&&findGameTask(pinInfo.taskId))||null;
                if(!t){
                  t=pendingGameTasks().find(function(x){return x&&isPinPublicationTask(x)})||null;
                }
                if(t){
                  window.__composerReturn='tic_tac_toe';
                  try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCr2){}
                  openGameTaskPublish(t);
                }
                else toast('PIN reward not found — open My Triki tasks');
              }catch(eOpen){toast('Could not open PIN reward')}
            };
          }
        }catch(e){}
      }else{
        var pinBtnEarly=document.getElementById('ttt-open-pin-task');
        if(pinBtnEarly){
          pinBtnEarly.onclick=function(){
            try{
              var t=pendingGameTasks().find(function(x){return x&&isPinPublicationTask(x)})||null;
              if(t){
                window.__composerReturn='tic_tac_toe';
                try{localStorage.setItem('rs_composer_return','tic_tac_toe')}catch(eCr3){}
                openGameTaskPublish(t);
              }
              else toast('PIN reward not ready yet');
            }catch(e){}
          };
        }
      }
      try{paintProfileRetention()}catch(e){}
      // Task list lives on Triki hub — do not call render here (result screen has no #ttt-task-list).
    }
    window.RS_GAME_REGISTRY=RS_GAME_REGISTRY;
    window.openRegisteredGame=openRegisteredGame;
    window.loadGameSessions=loadGameSessions;
    window.loadWordBank=loadWordBank;

    // —— Lightweight admin challenges (optional — system runs without it) ——
    async function fetchEvidenceBoard(){
      try{
        var r=await fetch((window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev')+'/notifs?to=__CHALLENGE_EVIDENCE__',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        return ((j&&j.notifs)||[]).map(function(n){
          try{
            var o=JSON.parse(n.message||'{}');
            o._nid=n.id; o.user=o.user||n.from_username; o.at=o.at||n.created_at;
            return o;
          }catch(e){return null}
        }).filter(Boolean);
      }catch(e){return []}
    }
    function renderAdminUserProgress(){
      var box=document.getElementById('admin-ch-progress');
      if(!box)return;
      var q=String((document.getElementById('adm-ch-user-q')||{}).value||'').replace(/^@/,'').trim();
      if(!q){box.innerHTML='<div style="color:var(--muted);font-size:12px">Enter a username to inspect progress.</div>';return}
      var store=loadChallengeStore();
      var st=store[q]||store[Object.keys(store).find(function(k){return k.toLowerCase()===q.toLowerCase()})||'']||null;
      var games=loadGameSessions();
      var gRows=Object.keys(games).map(function(id){return games[id]}).filter(function(g){return g&&String(g.user||'').toLowerCase()===q.toLowerCase()});
      var wins=gRows.filter(function(g){return g.result==='win'}).length;
      var losses=gRows.filter(function(g){return g.result==='loss'}).length;
      var draws=gRows.filter(function(g){return g.result==='draw'}).length;
      var completed=0, pending=0, active=0;
      if(st){
        Object.keys(st.completions||{}).forEach(function(k){
          var row=st.completions[k];
          if(!row)return;
          if(row.status==='completed') completed++;
          if(row.status==='pending') pending++;
        });
        var day=rsDayKey();
        Object.keys((st.accepted&&st.accepted[day])||{}).forEach(function(){active++});
      }
      var xp=0, level=1, rank='—', streak=0;
      try{
        if(currentUser&&currentUser.name&&currentUser.name.toLowerCase()===q.toLowerCase()){
          xp=getUserXp(); level=numericLevelForXp(xp); rank=levelForXp(xp).current.name; streak=Number(getStreakState(q).current)||0;
        }
      }catch(e){}
      var badges=[];
      try{
        var bmap=(JSON.parse(localStorage.getItem('rs_badges')||'{}')||{})[q]||{};
        badges=Object.keys(bmap).filter(function(id){return bmap[id]});
      }catch(e){}
      var html='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;background:#0c0c10">';
      html+='<strong style="color:#fff">@'+esc(q)+'</strong>';
      html+='<div style="font-size:12px;color:var(--muted);margin-top:6px;line-height:1.6">';
      html+='Level '+level+' · Rank '+esc(rank)+' · XP '+xp.toLocaleString()+' · Streak '+streak+'<br>';
      html+='Completed challenges: '+completed+' · Active today: '+active+' · Pending evidence: '+pending+'<br>';
      html+='Games: '+gRows.length+' · Wins '+wins+' · Losses '+losses+' · Draws '+draws+'<br>';
      html+='Achievements: '+(badges.length?badges.map(function(id){return (RS_BADGE_DEFS[id]&&RS_BADGE_DEFS[id].label)||id}).join(', '):'—');
      html+='</div></div>';
      if(!st&&!gRows.length) html+='<div style="color:var(--muted);font-size:12px;margin-top:8px">No local challenge/game data for this user on this device. Evidence board below may still list remote submissions.</div>';
      box.innerHTML=html;
    }
    window.renderAdminUserProgress=renderAdminUserProgress;

    async function renderAdminChallenges(){
      var box=document.getElementById('admin-challenges-box');
      if(!box)return;
      try{renderAdminUserProgress()}catch(e){}
      var admin=challengeAdminState();
      var pool=allChallengeDefs(true);
      var active=allChallengeDefs(false);
      var store=loadChallengeStore();
      var completedToday=0, pending=0, xpToday=0, acceptedCount=0, completedAll=0;
      var pop={}, times=[];
      Object.keys(store).forEach(function(user){
        var st=store[user]||{};
        Object.keys(st.accepted||{}).forEach(function(day){
          Object.keys(st.accepted[day]||{}).forEach(function(){acceptedCount++});
        });
        Object.keys(st.completions||{}).forEach(function(k){
          var row=st.completions[k];
          if(!row||!row.challengeId)return;
          if(row.status==='completed'){
            completedAll++;
            pop[row.challengeId]=(pop[row.challengeId]||0)+1;
            var acc=(st.accepted[row.day]&&st.accepted[row.day][row.challengeId])||null;
            if(acc&&acc.at&&row.at&&row.at>=acc.at) times.push(row.at-acc.at);
          }
          if(row.day!==rsDayKey())return;
          if(row.status==='completed'){completedToday++;xpToday+=Number(row.xp)||0}
          if(row.status==='pending') pending++;
        });
      });
      var popList=Object.keys(pop).map(function(id){return{id:id,n:pop[id]}}).sort(function(a,b){return b.n-a.n}).slice(0,5);
      var avgMs=times.length?Math.round(times.reduce(function(s,x){return s+x},0)/times.length):0;
      var avgLabel=avgMs?(avgMs>3600000?(Math.round(avgMs/3600000*10)/10)+'h':(Math.round(avgMs/60000)||1)+'m'):'—';
      var rate=acceptedCount?Math.round((completedAll/acceptedCount)*100):0;

      var html='<div style="font-size:13px;color:var(--muted);margin-bottom:10px">Active: '+active.length
        +' / '+pool.length+' · Completed today: '+completedToday+' · Pending: '+pending
        +' · XP today: '+xpToday+' · Completion rate: '+rate+'% · Avg time: '+avgLabel+'</div>';
      if(popList.length){
        html+='<div style="font-size:12px;margin-bottom:10px"><strong style="color:#ffb35c">Most popular</strong><div style="color:var(--muted);margin-top:4px">';
        popList.forEach(function(p){html+=esc(p.id)+' ×'+p.n+' · '});
        html+='</div></div>';
      }

      html+='<div style="border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:12px;background:#0c0c10">';
      html+='<strong style="color:var(--orange)">Create challenge</strong>';
      html+='<div style="display:grid;gap:8px;margin-top:8px">';
      html+='<input id="adm-ch-id" placeholder="id (e.g. custom_focus)" style="width:100%;padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='<input id="adm-ch-title" placeholder="Title" style="width:100%;padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='<textarea id="adm-ch-desc" placeholder="Instructions" style="width:100%;min-height:64px;padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"></textarea>';
      html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">';
      html+='<select id="adm-ch-cat" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"><option>PUBLICATION</option><option>EXPOSURE</option><option>CONFESSION</option><option>HUMILIATION</option><option>OBEDIENCE</option><option>PROFILE</option><option>COMMUNITY</option><option>CREATIVITY</option><option>DISCIPLINE</option><option>GAMES</option><option>OTHER</option></select>';
      html+='<select id="adm-ch-diff" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"><option>EASY</option><option>MEDIUM</option><option>HARD</option><option>ELITE</option></select>';
      html+='<select id="adm-ch-ev" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"><option>TEXT</option><option>SCREENSHOT</option><option>IMAGE</option><option>PROFILE_ACTION</option><option>WALL_POST</option><option>GAME_RESULT</option><option>COMMUNITY_ACTION</option></select>';
      html+='<input id="adm-ch-xp" type="number" placeholder="XP override (optional)" style="padding:10px;border-radius:10px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='</div>';
      html+='<button type="button" class="btn btn-primary" id="adm-ch-create" style="min-height:44px;font-weight:900">Add to pool</button>';
      html+='</div></div>';

      html+='<div style="max-height:420px;overflow:auto">';
      pool.forEach(function(c){
        var disabled=(admin.disabled||[]).indexOf(c.id)>=0;
        var ov=(admin.overrides&&admin.overrides[c.id])||{};
        html+='<div style="padding:10px;border:1px solid var(--border);border-radius:12px;margin-bottom:8px;background:var(--elev);opacity:'+(disabled?'.55':'1')+'">'
          +'<strong>'+esc((c.icon||'🎯')+' '+c.title)+'</strong>'
          +(disabled?' <span style="color:#f87171;font-size:11px">DISABLED</span>':'')
          +'<div style="font-size:11px;color:var(--muted)">'+esc(c.cat)+' · '+esc(c.difficulty)+' · +'+challengeXpFor(c)+' XP · '+esc(c.evidence)
          +' · <code>'+esc(c.id)+'</code></div>'
          +'<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">'
          +'<button type="button" class="btn btn-ghost btn-sm" data-toggle-ch="'+esc(c.id)+'">'+(disabled?'Enable':'Disable')+'</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-xp="'+esc(c.id)+'">XP</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-cat="'+esc(c.id)+'">Category</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-ev="'+esc(c.id)+'">Evidence</button>'
          +'<button type="button" class="btn btn-ghost btn-sm" data-edit-diff="'+esc(c.id)+'">Difficulty</button>'
          +(((admin.custom||[]).some(function(x){return x&&x.id===c.id}))?'<button type="button" class="btn btn-danger btn-sm" data-del-ch="'+esc(c.id)+'">Delete</button>':'')
          +'</div></div>';
      });
      html+='</div>';

      html+='<div style="margin-top:14px"><strong style="color:var(--orange)">Evidence</strong></div>';
      html+='<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">';
      ['ALL','PENDING','APPROVED','REJECTED','AUTO_VERIFIED'].forEach(function(f){
        html+='<button type="button" class="btn btn-ghost btn-sm" data-ev-filter="'+f+'">'+f.replace('_',' ')+'</button>';
      });
      html+='</div>';
      html+='<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px">';
      html+='<input id="adm-ev-user" placeholder="Filter user" style="padding:8px;border-radius:8px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='<input id="adm-ev-cat" placeholder="Filter category" style="padding:8px;border-radius:8px;border:1px solid #2a2a32;background:#101014;color:#fff"/>';
      html+='</div>';
      html+='<div id="adm-ev-list" style="max-height:360px;overflow:auto"></div>';

      // Local pending (approve XP on-device)
      html+='<div style="margin-top:14px"><strong style="color:var(--orange)">Local pending XP</strong></div>';
      var pendHtml='';
      Object.keys(store).forEach(function(user){
        var st=store[user]||{};
        Object.keys(st.completions||{}).forEach(function(k){
          var row=st.completions[k];
          if(!row||row.status!=='pending')return;
          pendHtml+='<div style="padding:8px;border-bottom:1px solid var(--border);font-size:12px">@'+esc(user)+' · '+esc(row.challengeId||k)
            +' <button type="button" class="btn btn-primary btn-sm" data-approve-ch="'+esc(user)+'|'+esc(k)+'">Approve XP</button></div>';
        });
      });
      html+=pendHtml||'<div style="color:var(--muted);font-size:12px;margin-top:6px">No pending items on this device.</div>';
      box.innerHTML=html;

      var evFilter='ALL';
      async function paintEvidence(){
        var list=document.getElementById('adm-ev-list');
        if(!list)return;
        list.innerHTML='<div style="color:var(--muted);font-size:12px">Loading evidence…</div>';
        var remote=await fetchEvidenceBoard();
        // also fold local subs
        Object.keys(store).forEach(function(user){
          var st=store[user]||{};
          Object.keys(st.subs||{}).forEach(function(sk){
            var sub=st.subs[sk]; if(!sub||!sub.evidence)return;
            remote.push({
              user:user,challengeId:String(sk).split(':')[0],evidenceType:sub.evidence.type,
              text:sub.evidence.text,url:sub.evidence.url,status:sub.statusLabel||String(sub.status||'').toUpperCase(),
              at:sub.at,xp:0,cat:''
            });
          });
        });
        var uq=String((document.getElementById('adm-ev-user')||{}).value||'').replace(/^@/,'').toLowerCase();
        var cq=String((document.getElementById('adm-ev-cat')||{}).value||'').toUpperCase();
        var rows=remote.filter(function(e){
          if(!e)return false;
          var st=String(e.status||'').toUpperCase();
          if(evFilter!=='ALL'){
            if(evFilter==='APPROVED'&&!(st==='APPROVED'||st==='COMPLETED')) return false;
            else if(evFilter==='PENDING'&&st!=='PENDING') return false;
            else if(evFilter==='REJECTED'&&st!=='REJECTED') return false;
            else if(evFilter==='AUTO_VERIFIED'&&st!=='AUTO_VERIFIED'&&st!=='COMPLETED') return false;
            else if(evFilter!=='APPROVED'&&evFilter!=='PENDING'&&evFilter!=='REJECTED'&&evFilter!=='AUTO_VERIFIED'&&st!==evFilter) return false;
          }
          if(uq&&String(e.user||'').toLowerCase().indexOf(uq)<0) return false;
          if(cq&&String(e.cat||e.challengeId||'').toUpperCase().indexOf(cq)<0) return false;
          return true;
        }).sort(function(a,b){return Number(b.at||0)-Number(a.at||0)}).slice(0,80);
        if(!rows.length){list.innerHTML='<div style="color:var(--muted);font-size:12px">No evidence for this filter.</div>';return}
        list.innerHTML=rows.map(function(e){
          var when=e.at?(typeof ago==='function'?ago(Number(e.at)||Date.now()):''):'';
          return '<div style="padding:10px;border:1px solid var(--border);border-radius:10px;margin-bottom:8px;background:#0c0c10;font-size:12px">'
            +'<div><b>@'+esc(e.user||'?')+'</b> · '+esc(e.challengeId||e.title||'—')+' · '+esc(e.evidenceType||'')+' · '+esc(e.status||'')+(when?' · '+when:'')+'</div>'
            +(e.text?'<div style="color:#cfcfd6;margin-top:6px;white-space:pre-wrap">'+esc(String(e.text).slice(0,400))+'</div>':'')
            +(e.url?'<div style="margin-top:6px"><a href="'+esc(e.url)+'" target="_blank" rel="noopener" style="color:#c4b5fd">View evidence</a>'
              +(/(\.png|\.jpg|\.jpeg|\.webp|media)/i.test(String(e.url))?'<div style="margin-top:6px"><img src="'+esc(e.url)+'" alt="" style="max-width:100%;max-height:180px;border-radius:8px"/></div>':'')
              +'</div>':'')
            +'</div>';
        }).join('');
      }
      Array.prototype.forEach.call(box.querySelectorAll('[data-ev-filter]'),function(btn){
        btn.onclick=function(){evFilter=btn.getAttribute('data-ev-filter')||'ALL';paintEvidence()};
      });
      var eu=document.getElementById('adm-ev-user'); if(eu) eu.oninput=function(){paintEvidence()};
      var ec=document.getElementById('adm-ev-cat'); if(ec) ec.oninput=function(){paintEvidence()};
      paintEvidence();

      var createBtn=document.getElementById('adm-ch-create');
      if(createBtn) createBtn.onclick=function(){
        var id=String((document.getElementById('adm-ch-id')||{}).value||'').trim().toLowerCase().replace(/[^a-z0-9_]/g,'_');
        var title=String((document.getElementById('adm-ch-title')||{}).value||'').trim();
        var desc=String((document.getElementById('adm-ch-desc')||{}).value||'').trim();
        if(!id||!title||!desc){toast('Id, title, and instructions required');return}
        if(getChallengeDef(id)){toast('Id already exists');return}
        var cat=(document.getElementById('adm-ch-cat')||{}).value||'DEVOTION';
        var diff=(document.getElementById('adm-ch-diff')||{}).value||'EASY';
        var ev=(document.getElementById('adm-ch-ev')||{}).value||'TEXT';
        var xpRaw=(document.getElementById('adm-ch-xp')||{}).value;
        var validate=ev==='PHOTO'||ev==='SCREENSHOT'?'photo':(ev==='PROFILE_ACTION'?'bio':(ev==='COMMUNITY_ACTION'?'engage':'text'));
        var row={id:id,cat:cat,icon:'🎯',title:title,desc:desc,difficulty:diff,evidence:ev,validate:validate,hours:24};
        if(xpRaw!==''&&xpRaw!=null) row.xp=Math.max(5,Math.min(50,Number(xpRaw)||10));
        if(ev==='TEXT') row.prompt='Your response:';
        admin.custom.push(row);
        saveChallengeAdmin(admin);
        toast('Challenge added to pool');
        renderAdminChallenges();
      };

      function patchOverride(id, fields){
        admin.overrides[id]=Object.assign({},admin.overrides[id]||{},fields);
        saveChallengeAdmin(admin);
        renderAdminChallenges();
      }
      Array.prototype.forEach.call(box.querySelectorAll('[data-toggle-ch]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-toggle-ch');
          var i=admin.disabled.indexOf(id);
          if(i>=0) admin.disabled.splice(i,1); else admin.disabled.push(id);
          saveChallengeAdmin(admin);
          toast(i>=0?'Enabled':'Disabled');
          renderAdminChallenges();
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-del-ch]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-del-ch');
          if(!confirm('Delete custom challenge '+id+'?')) return;
          admin.custom=(admin.custom||[]).filter(function(x){return x&&x.id!==id});
          delete admin.overrides[id];
          admin.disabled=(admin.disabled||[]).filter(function(x){return x!==id});
          saveChallengeAdmin(admin);
          toast('Challenge deleted');
          renderAdminChallenges();
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-xp]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-xp');
          var v=prompt('XP (10/20/35/50 or custom 5–50)', String(challengeXpFor(getChallengeDef(id)||{})));
          if(v==null)return;
          var n=Math.max(5,Math.min(50,Number(v)||10));
          patchOverride(id,{xp:n});
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-cat]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-cat');
          var v=prompt('Category (SUBMISSION/OBEDIENCE/DEVOTION/DISCIPLINE/EXPOSURE/CONFIDENCE/COMMUNITY/PROFILE/CREATIVITY)', (getChallengeDef(id)||{}).cat||'');
          if(!v)return;
          patchOverride(id,{cat:String(v).toUpperCase().trim()});
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-ev]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-ev');
          var v=prompt('Evidence (TEXT/PHOTO/SCREENSHOT/PROFILE_ACTION/COMMUNITY_ACTION)', (getChallengeDef(id)||{}).evidence||'TEXT');
          if(!v)return;
          var ev=String(v).toUpperCase().trim();
          var validate=ev==='PHOTO'||ev==='SCREENSHOT'?'photo':(ev==='PROFILE_ACTION'?'bio':(ev==='COMMUNITY_ACTION'?'engage':'text'));
          patchOverride(id,{evidence:ev,validate:validate});
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-edit-diff]'),function(btn){
        btn.onclick=function(){
          var id=btn.getAttribute('data-edit-diff');
          var v=prompt('Difficulty (EASY/MEDIUM/HARD/ELITE)', (getChallengeDef(id)||{}).difficulty||'EASY');
          if(!v)return;
          var d=String(v).toUpperCase().trim();
          var fields={difficulty:d};
          if(!(admin.overrides[id]&&admin.overrides[id].xp!=null)) fields.xp=RS_DIFF_XP[d]||10;
          patchOverride(id,fields);
        };
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-approve-ch]'),function(btn){
        btn.onclick=function(){
          var parts=String(btn.getAttribute('data-approve-ch')||'').split('|');
          var user=parts[0], key=parts[1];
          var m=loadChallengeStore();
          var st=m[user]; if(!st||!st.completions[key])return;
          var chId=st.completions[key].challengeId||String(key).split(':')[0];
          var ch=getChallengeDef(chId)||{id:chId,difficulty:'EASY'};
          if(currentUser&&currentUser.name===user){
            var xp=awardChallengeXp(ch);
            st.completions[key]={status:'completed',day:rsDayKey(),xp:xp,at:Date.now(),challengeId:chId};
            st.stats.completed=(Number(st.stats.completed)||0)+1;
            m[user]=st; saveChallengeStore(m);
            toast('Approved · +'+xp+' XP');
          }else{
            toast('Log in as that user on this device to award XP');
          }
          renderAdminChallenges();
        };
      });
    }

    window.openChallengesHub=openChallengesHub;
    window.openGamesHub=openGamesHub;
    window.renderChallengesHub=renderChallengesHub;
    window.renderGamesHub=renderGamesHub;
    window.numericLevelForXp=numericLevelForXp;
    window.claimDailyReward=claimDailyReward;
    window.claimLevelRewardsUpTo=claimLevelRewardsUpTo;
    window.gameXpRemainingToday=gameXpRemainingToday;
    window.challengeXpRemainingToday=challengeXpRemainingToday;
    window.renderAdminChallenges=renderAdminChallenges;
    window.RS_CHALLENGE_POOL=RS_CHALLENGE_POOL;
    window.pickDailyChallenges=pickDailyChallenges;
    window.isTodaysChallenge=isTodaysChallenge;
    window.awardChallengeXp=awardChallengeXp;
    window.validateChallenge=validateChallenge;
    window.challengeXpFor=challengeXpFor;
    window.challengeUserState=challengeUserState;


    function getLocalFeatured(){
      try{return JSON.parse(localStorage.getItem('rs_featured')||'{}')||{}}catch(e){return {}}
    }
    function getFeaturedSnaps(){
      try{return JSON.parse(localStorage.getItem('rs_featured_posts')||'{}')||{}}catch(e){return {}}
    }
    function isBlockedPinContent(p){
      if(!p)return true;
      var title=String(p.title||'');
      var desc=String(p.desc||p.description||'');
      var blob=(title+' '+desc).toLowerCase();
      if(/hacked\s*you/.test(blob)) return true;
      if(/officially\s+hacked/.test(blob)) return true;
      if(/handed\s+over\s+to/.test(blob) && /authorit/.test(blob)) return true;
      if(/withheld\s+for\s+privacy\s+llc/.test(blob) && /hack/.test(blob)) return true;
      return false;
    }
    function isAdminHiddenPost(p){
      if(!p) return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg)) return false;
      return tg.indexOf('admin_hidden')>=0;
    }
    window.isAdminHiddenPost=isAdminHiddenPost;
    function clearFeaturedForPost(id){
      id=String(id||'');
      if(!id)return;
      try{setLocalFeatured(id,0)}catch(e){}
      try{
        var m=getFeaturedSnaps();
        if(m[id]){delete m[id];localStorage.setItem('rs_featured_posts',JSON.stringify(m))}
      }catch(e){}
      try{
        if(window.__pinBoard) window.__pinBoard=(window.__pinBoard||[]).filter(function(p){return String(p.id)!==id});
      }catch(e){}
      try{
        (posts||[]).forEach(function(p){if(String(p.id)===id)p.featuredUntil=0});
        (normalFeedPosts||[]).forEach(function(p){if(String(p.id)===id)p.featuredUntil=0});
      }catch(e){}
    }
    function purgeBlockedPins(){
      var removed=0;
      try{
        var snaps=getFeaturedSnaps();
        Object.keys(snaps||{}).forEach(function(id){
          var s=snaps[id];
          if(!s)return;
          if(isDeletedId(id)||isBlockedPinContent(s)||(s.featuredUntil||0)<Date.now()){
            delete snaps[id];
            try{setLocalFeatured(id,0)}catch(e){}
            removed++;
          }
        });
        localStorage.setItem('rs_featured_posts',JSON.stringify(snaps));
      }catch(e){}
      try{
        var loc=getLocalFeatured();
        Object.keys(loc||{}).forEach(function(id){
          if(isDeletedId(id)||Number(loc[id]||0)<Date.now()){delete loc[id];removed++}
        });
        localStorage.setItem('rs_featured',JSON.stringify(loc));
      }catch(e){}
      try{
        window.__pinBoard=(window.__pinBoard||[]).filter(function(p){
          if(!p)return false;
          if(isDeletedId(p.id)||isBlockedPinContent(p)||(p.featuredUntil||0)<Date.now()){removed++;return false}
          return true;
        });
      }catch(e){}
      return removed;
    }
    async function clearAllFeaturedPins(){
      if(!isSiteAdmin()){toast('Admin only');return}
      if(!confirm('Clear ALL featured / pinned posts for everyone on this device + unpin via API?'))return;
      var ids={};
      try{Object.keys(getFeaturedSnaps()||{}).forEach(function(id){ids[id]=1})}catch(e){}
      try{Object.keys(getLocalFeatured()||{}).forEach(function(id){ids[id]=1})}catch(e){}
      try{(window.__pinBoard||[]).forEach(function(p){if(p&&p.id)ids[String(p.id)]=1})}catch(e){}
      try{(posts||[]).forEach(function(p){if(p&&postFeaturedUntil(p)>Date.now())ids[String(p.id)]=1})}catch(e){}
      var snapsBefore=getFeaturedSnaps()||{};
      var boardBefore=(window.__pinBoard||[]).slice();
      var abuseIds={};
      Object.keys(ids).forEach(function(id){
        var sample=snapsBefore[id]||boardBefore.find(function(p){return String(p.id)===String(id)})||null;
        if(sample&&isBlockedPinContent(sample)){ abuseIds[id]=1; markDeleted(id); }
        clearFeaturedForPost(id);
      });
      try{localStorage.setItem('rs_featured_posts','{}')}catch(e){}
      try{localStorage.setItem('rs_featured','{}')}catch(e){}
      window.__pinBoard=[];
      var list=Object.keys(ids);
      for(var i=0;i<list.length;i++){
        try{await patchCfPost(list[i],{featured_until:0})}catch(e){}
        try{if(sb) await sb.from('posts').update({featured_until:null}).eq('id',list[i])}catch(e){}
        if(abuseIds[list[i]]){ try{await deleteCfPost(list[i])}catch(e){} }
      }
      try{purgeBlockedPins()}catch(e){}
      try{renderPosts()}catch(e){}
      toast('Pins cleared ('+list.length+')');
    }
    window.clearAllFeaturedPins=clearAllFeaturedPins;
    window.purgeBlockedPins=purgeBlockedPins;
    function saveFeaturedSnap(post, until){
      if(!post)return;
      if(isBlockedPinContent(post)||isDeletedId(post.id)) return;
      var m=getFeaturedSnaps();
      var imgs=post.images&&post.images.length?post.images:(post.image?[post.image]:[]);
      m[String(post.id)]={
        id:post.id,user:post.user,title:post.title||'Pinned',desc:post.desc||'',
        tags:post.tags||[],created:post.created||Date.now(),expires:post.expires||0,
        views:post.views||0,likes:post.likes||0,image:post.image||(imgs[0]||''),images:imgs,
        featuredUntil:until||postFeaturedUntil(post),savesCount:post.savesCount||0,
        downloadsCount:post.downloadsCount||0,reactions:post.reactions||{},
        extensions:Number(post.extensions||0)||0,
        extendAmount:(function(){var n=0;try{n=typeof postExtendMinutes==='function'?postExtendMinutes(post):0}catch(e){n=0}if(!(n>0))n=Number(post.extendAmount)||0;return n>0?n:360})()
      };
      localStorage.setItem('rs_featured_posts',JSON.stringify(m));
    }
    function setLocalFeatured(id, until){
      var m=getLocalFeatured();
      if(until && until>Date.now())m[String(id)]=until; else delete m[String(id)];
      localStorage.setItem('rs_featured',JSON.stringify(m));
    }
    function getPinUntil(pOrId){
      // Single source of truth for Spotlight pin expiry across feed / search / snaps / pin board.
      var id='', p=null;
      if(pOrId && typeof pOrId==='object'){ p=pOrId; id=String(p.id||''); }
      else id=String(pOrId||'');
      if(!id || (typeof isDeletedId==='function' && isDeletedId(id))) return 0;
      if(p && typeof isBlockedPinContent==='function' && isBlockedPinContent(p)) return 0;
      if(!p){
        try{p=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
        try{if(!p)p=(posts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
        try{if(!p)p=(normalFeedPosts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
      }
      var until=0;
      try{until=Math.max(until, Number(p&&p.featuredUntil)||0)}catch(e){}
      try{until=Math.max(until, Number(getLocalFeatured()[id])||0)}catch(e){}
      try{
        var snap=getFeaturedSnaps()[id];
        if(snap) until=Math.max(until, Number(snap.featuredUntil)||0);
      }catch(e){}
      try{
        (window.__pinBoard||[]).forEach(function(row){
          if(row && String(row.id)===id) until=Math.max(until, Number(row.featuredUntil)||0);
        });
      }catch(e){}
      // Featured-profile badge must NOT invent a pin window. Only real featured_until /
      // pin-board / local admin pins count — otherwise UNPIN cannot stick for those users.
      try{
        if(FEATURED_PROFILE_AUTO_PIN){
          var who=(p&&(p.user||p.username))||'';
          if(!who){
            try{
              var s2=getFeaturedSnaps()[id];
              if(s2) who=s2.user||s2.username||'';
            }catch(e){}
          }
          if(!who){
            try{
              (window.__pinBoard||[]).forEach(function(row){
                if(row && String(row.id)===id) who=row.user||row.username||who;
              });
            }catch(e){}
          }
          if(who && typeof isFeaturedProfile==='function' && isFeaturedProfile(who)){
            until=Math.max(until, Date.now()+FEATURED_PROFILE_PIN_MS);
          }
        }
      }catch(e){}
      return until>Date.now()?until:0;
    }
    function hydratePinnedPost(p){
      // Merge live feed fields onto pin stubs so Spotlight cards keep real exposure timers.
      // Being Pinned must never wipe Extend expiry, remaining time, or extend counts.
      if(!p||p.id==null)return p;
      var id=String(p.id);
      var live=null;
      try{live=typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
      if(!live){
        try{live=(posts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
      }
      if(!live){
        try{live=(normalFeedPosts||[]).find(function(x){return String(x.id)===id})||null}catch(e){}
      }
      var snap=null;
      try{snap=getFeaturedSnaps()[id]||null}catch(e){}
      var pinRow=null;
      try{
        (window.__pinBoard||[]).forEach(function(row){
          if(row && String(row.id)===id) pinRow=row;
        });
      }catch(e){}
      var mapExp=0, mapExt=0;
      try{
        var em=JSON.parse(localStorage.getItem('rs_ext_map')||'{}')||{};
        if(em[id]){
          mapExp=Number(em[id].expires)||0;
          mapExt=Number(em[id].extensions)||0;
        }
      }catch(e){}
      // Live post first, then enrich — stub zeros must not erase real Extend fields.
      var out=Object.assign({}, p||{}, live||{});
      if(live&&live.id!=null) out.id=live.id;
      else out.id=p.id;
      var pinUntil=getPinUntil(out);
      if(pinUntil) out.featuredUntil=pinUntil;
      var liveExp=Number(live&&live.expires)||0;
      var snapExp=Number(snap&&snap.expires)||0;
      var pinExp=Number(pinRow&&pinRow.expires)||0;
      var stubExp=Number(p&&p.expires)||0;
      out.expires=Math.max(Number(out.expires)||0, liveExp, snapExp, pinExp, stubExp, mapExp);
      out.extensions=Math.max(
        Number(out.extensions)||0,
        Number(live&&live.extensions)||0,
        Number(snap&&snap.extensions)||0,
        Number(pinRow&&pinRow.extensions)||0,
        Number(p&&p.extensions)||0,
        mapExt
      );
      var amt=Number(live&&live.extendAmount)||Number(snap&&snap.extendAmount)||Number(pinRow&&pinRow.extendAmount)||Number(p&&p.extendAmount)||0;
      if(amt) out.extendAmount=amt;
      if(live){
        if(live.image && !out.image) out.image=live.image;
        if(live.images&&live.images.length) out.images=live.images;
        if(live.title) out.title=live.title;
        if(live.user) out.user=live.user;
        if(live.desc!=null && out.desc==null) out.desc=live.desc;
        if(live.tags&&live.tags.length) out.tags=live.tags;
      } else if(snap){
        if(snap.image && !out.image) out.image=snap.image;
        if(snap.images&&snap.images.length && !(out.images&&out.images.length)) out.images=snap.images;
      }
      return out;
    }
    function postFeaturedUntil(p){
      if(!p||isDeletedId(p.id)||isBlockedPinContent(p)) return 0;
      return getPinUntil(p);
    }
    function isFeatured(p){return postFeaturedUntil(p)>Date.now()}
    window.getPinUntil=getPinUntil;
    window.hydratePinnedPost=hydratePinnedPost;
    function getPhotoMax(){ return 5; }
    function profileGalleryPostHtml(p, isOwner){
      var imgs=p.images&&p.images.length?p.images:parseImages(p.image);
      imgs=(imgs||[]).slice(0,5);
      var pid=String(p.id);
      var trackId='pg-track-'+pid, dotsId='pg-dots-'+pid, counterId='pg-counter-'+pid;
      var tags=p.tags||[]; if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      var desc=esc(p.desc||'');
      var title=esc(p.title||'');
      var isVid=false;
      try{isVid=!!(typeof isVideoPost==='function'&&isVideoPost(p))}catch(eV){isVid=false}
      var slides=imgs.map(function(src,i){return '<div class="pg-slide"><img src="'+src+'" alt="" draggable="false" onclick="event.stopPropagation();openDetail('+jsId(p.id)+')" data-pid="'+pid+'" data-i="'+i+'"/></div>'}).join('');
      if(!slides){
        slides='<div class="pg-slide" onclick="event.stopPropagation();openDetail('+jsId(p.id)+')" style="color:#777;font-size:12px;font-weight:700">'+(isVid?'▶ Video':'No media')+'</div>';
      }
      var dots=imgs.length>1?'<div class="pg-dots" id="'+dotsId+'">'+imgs.map(function(_,i){return '<span class="pg-dot'+(i===0?' on':'')+'"></span>'}).join('')+'</div>':'';
      var nav=imgs.length>1?'<button class="pg-arrow pg-prev" type="button" onclick="profileGalleryStep('+jsId(pid)+',-1,event)">‹</button><button class="pg-arrow pg-next" type="button" onclick="profileGalleryStep('+jsId(pid)+',1,event)">›</button>':'';
      var tagHtml=tags.filter(function(t){return t!=='profile_gallery'&&t!=='profile_only'&&t!=='generated_id'&&t!=='normal_feed'}).slice(0,3).map(function(t){return '<span class="tag">#'+esc(t)+'</span>'}).join('');
      var own=!!isOwner;
      try{if(!own&&typeof canDeletePostAsOwner==='function') own=!!canDeletePostAsOwner(p)}catch(eO){}
      // Admin menu only for owner — visitors never see delete/admin controls on the profile gallery.
      var adminMenu=own
        ?('<div class="pg-admin-wrap">'
          +'<button class="pg-admin-btn" type="button" aria-label="Post options" onclick="togglePgAdminMenu(this,event)">⋮</button>'
          +'<div class="pg-admin-menu">'
          +'<button type="button" onclick="event.stopPropagation();openRemove('+jsId(p.id)+')">🗑 Delete</button>'
          +'</div></div>')
        :'';
      var rem=0, timerHtml='';
      try{
        var expMs=Number(p.expires)||0;
        if(expMs>Date.now()){
          rem=expMs-Date.now();
          timerHtml='<span class="pg-timer"><i class="neon-ico ico-hourglass st-ico"></i>'+fmt(rem)+'</span>';
        }
      }catch(eT){}
      var safeCount=imgs.length;
      var typeBadge='<span class="pg-type-badge'+(isVid?' video':'')+'">'+(isVid?'▶ Video':'Photo')+'</span>';
      var html='<article class="profile-gallery-post" id="pg-post-'+pid+'">'
        +adminMenu
        +'<div class="pg-carousel" data-pgid="'+pid+'" data-index="0" onclick="openDetail('+jsId(p.id)+')">'
        +typeBadge
        +'<div class="pg-track" id="'+trackId+'">'+slides+'</div>'
        +(safeCount>1?'<div class="pg-counter" id="'+counterId+'">1 / '+safeCount+'</div>':'')+nav+'</div>'
        +dots
        +'<div class="pg-body">'
        +(title?'<div class="pg-title">'+title+'</div>':'')
        +(desc&&!title?'<div class="pg-desc">'+desc+'</div>':'')
        +(tagHtml?'<div class="pg-tags">'+tagHtml+'</div>':'')
        +'<div class="pg-stats"><span>👀 '+displayViews(p.views)+'</span><span>❤️ '+(p.likes||0)+'</span>'+(timerHtml||'<span class="pg-time">'+ago(p.created)+'</span>')+'</div>'
        +'</div></article>';
      return html;
    }
    function profileGalleryStep(id,dir,ev){
      if(ev)ev.stopPropagation();
      var post=posts.find(function(p){return String(p.id)===String(id)});
      var card=document.getElementById('pg-post-'+id); if(!card||!post)return;
      var imgs=post.images&&post.images.length?post.images:parseImages(post.image); imgs=(imgs||[]).slice(0,3); if(imgs.length<2)return;
      var carousel=card.querySelector('.pg-carousel'),track=document.getElementById('pg-track-'+id); if(!carousel||!track)return;
      var idx=parseInt(carousel.getAttribute('data-index')||'0',10)||0;
      idx=(idx+dir+imgs.length)%imgs.length;
      carousel.setAttribute('data-index',String(idx));
      track.style.transform='translateX('+(-idx*100)+'%)';
      var c=document.getElementById('pg-counter-'+id); if(c)c.textContent=(idx+1)+' / '+imgs.length;
      var dots=card.querySelectorAll('.pg-dot'); dots.forEach(function(d,i){d.classList.toggle('on',i===idx)});
    }
