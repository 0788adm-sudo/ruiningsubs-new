#!/usr/bin/env node
'use strict';
/**
 * Feed redesign + content restoration:
 * - Fix Wall "Load more" to page Supabase (CF /feed is empty)
 * - Compact clickable preview cards (actions live in detail)
 * - Confession interleave on ALL (2 media + 1 confession)
 * - Undo full-width confession/photo cards that hid discovery
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function mustReplace(src, from, to, label) {
  if (src.indexOf(from) < 0) {
    console.error('MISS ·', label);
    console.error(String(from).slice(0, 280));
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

/* ═══════════════════════════════════════════════════════════════
 * 1) Compact preview card renderer
 * ═══════════════════════════════════════════════════════════════ */
var OLD_CARD_START = '    function normalFeedPostHtml(p){';
var OLD_CARD_END = '    function interactionScore(p){';
var cardStart = app.indexOf(OLD_CARD_START);
var cardEnd = app.indexOf(OLD_CARD_END);
if (cardStart < 0 || cardEnd < 0 || cardEnd <= cardStart) {
  console.error('MISS · normalFeedPostHtml block');
  process.exit(1);
}

var NEW_CARD = `    function normalFeedPostHtml(p){
      // Compact clickable preview — full Hot/React/Save/Comments live in openDetail.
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
        s=String(s||'').replace(/\\s+/g,' ').trim();
        if(!s) return '';
        if(s.length<=max) return s;
        return s.slice(0, Math.max(0, max-1)).replace(/\\s+\\S*$/,'')+'…';
      }
      var titleLine='';
      var body='';
      if(isTextOnly){
        var confText=previewClamp(safeDesc||safeTitle||'Confession', 180);
        body='<div class="normal-feed-post-text nf-confession-text nf-compact-text">'+esc(confText)+'</div>';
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
        ? '<span class="normal-feed-post-user" style="cursor:pointer" onclick="event.preventDefault();event.stopPropagation();openUser(\\''+String(p.user).replace(/'/g,'')+'\\')">@'+esc(userShown)+'</span>'
        : '<span class="normal-feed-post-user">@'+esc(userShown)+'</span>';
      var pid=esc(String(p.id));
      var kindBadge='';
      try{
        if(typeof wallCategoryBadgeHtml==='function') kindBadge=wallCategoryBadgeHtml(p)||'';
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
      var tierBadge='';
      try{
        var tier=typeof postDeletionTier==='function'?postDeletionTier(p):'';
        if(tier==='deletable') tierBadge='<span class="del-tier-badge nf-tier-compact" style="background:#14532d;color:#bbf7d0">Deletable</span>';
        else if(tier==='locked') tierBadge='<span class="del-tier-badge nf-tier-compact" style="background:#7c2d12;color:#fdba74">Locked</span>';
        else if(tier==='permanent') tierBadge='<span class="del-tier-badge nf-tier-compact" style="background:#7f1d1d;color:#fecaca">Permanent</span>';
      }catch(e){}
      var summary=reactionSummary(p)||{};
      var reactBits=[];
      ['❤️','😍','😂','🤏','👏'].forEach(function(e){
        var n=Number(summary[e]||0)||0;
        if(n>0) reactBits.push('<span class="nf-compact-react">'+e+' '+n+'</span>');
      });
      var likesN=Number(p.likes||0)||0;
      var foot='<div class="normal-feed-post-stats nf-compact-foot" aria-label="Post stats">'
        +'<span class="nf-stat-views">👁 '+esc(String(viewLabel))+'</span>'
        +'<span class="nf-stat-likes">❤ <span data-likes-id="'+pid+'">'+likesN+'</span></span>'
        +(hotN?'<span class="nf-stat-hot">🔥 '+hotN+'</span>':'')
        +(reactBits.length?'<span class="nf-compact-reacts">'+reactBits.slice(0,3).join('')+'</span>':'')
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
        ? 'onclick="event.preventDefault();event.stopPropagation();openUser(\\''+String(p.user).replace(/'/g,'')+'\\')"'
        : '';
      return '<article class="normal-feed-post'+idPeaClass+'" data-pid="'+pid+'" data-normal-post-id="'+pid+'" data-nf-act="open" data-nf-id="'+pid+'" role="button" tabindex="0" aria-label="Open publication">'
        +'<div class="normal-feed-post-head"><div class="av" style="cursor:pointer" '+avOpen+'>'+avatarHtml(p.user)+'</div>'
        +'<div class="normal-feed-post-meta" style="flex:1">'+userName+kindBadge+tierBadge+timerChip+'<div class="normal-feed-post-time">'+ago(p.created)+'</div></div></div>'
        +(media||'')
        +'<div class="normal-feed-post-body">'+(titleLine||'')+(body||'')+'</div>'
        +foot
        +'</article>';
    }

`;

app = app.slice(0, cardStart) + NEW_CARD + app.slice(cardEnd);
ok('normalFeedPostHtml compact preview');

/* ═══════════════════════════════════════════════════════════════
 * 2) Confession interleave helper + wire into buildWallFilteredList
 * ═══════════════════════════════════════════════════════════════ */
var INTERLEAVE_FN = `    function interleaveWallConfessions(list){
      // ALL feed target: 2 regular photo/video pubs → 1 confession → repeat.
      // Never duplicate; if confessions run out, keep regulars; never hide other types.
      list=Array.isArray(list)?list.slice():[];
      if(list.length<3) return list;
      var conf=[], rest=[];
      list.forEach(function(p){
        var isConf=false;
        try{
          if(typeof isConfessionTaggedPost==='function'&&isConfessionTaggedPost(p)) isConf=true;
          else if(typeof isWallTextPost==='function'&&isWallTextPost(p)) isConf=true;
        }catch(e){isConf=false}
        if(isConf) conf.push(p);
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
        for(var n=0;n<2 && ri<rest.length;n++) pushUnique(rest[ri++]);
        if(ci<conf.length) pushUnique(conf[ci++]);
      }
      return out;
    }
    window.interleaveWallConfessions=interleaveWallConfessions;
`;

if (app.indexOf('function interleaveWallConfessions') >= 0) {
  ok('interleaveWallConfessions already present');
} else {
  app = mustReplace(
    app,
    '    function buildWallFilteredList(){',
    INTERLEAVE_FN + '    function buildWallFilteredList(){',
    'insert interleaveWallConfessions'
  );
  ok('interleaveWallConfessions inserted');
}

var OLD_SORT_TAIL = `      if(wallSortMode==='interaction') list.sort(sortByInteraction);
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
    }`;

var NEW_SORT_TAIL = `      if(wallSortMode==='interaction') list.sort(sortByInteraction);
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
    }`;

app = mustReplace(app, OLD_SORT_TAIL, NEW_SORT_TAIL, 'wire confession interleave');
ok('confession interleave wired');

/* ═══════════════════════════════════════════════════════════════
 * 3) softPatchWallCards — compact foot instead of picker buttons
 * ═══════════════════════════════════════════════════════════════ */
var OLD_SOFT = `    function softPatchWallCards(box, list){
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
    }`;

var NEW_SOFT = `    function softPatchWallCards(box, list){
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
    }`;

app = mustReplace(app, OLD_SOFT, NEW_SOFT, 'softPatchWallCards');
ok('softPatchWallCards updated');

/* ═══════════════════════════════════════════════════════════════
 * 4) wallSkeletonHtml — compact 2-col friendly
 * ═══════════════════════════════════════════════════════════════ */
app = mustReplace(
  app,
  `    function wallSkeletonHtml(n){
      n=n||3;
      var cards='';
      for(var i=0;i<n;i++) cards+='<div class="wall-skel-card"><div class="wall-skel-media"><span class="nf-media-shimmer"></span></div><div class="wall-skel-line"></div><div class="wall-skel-line short"></div></div>';
      return '<div class="wall-skel" aria-hidden="true">'+cards+'</div>';
    }`,
  `    function wallSkeletonHtml(n){
      n=n||6;
      var cards='';
      for(var i=0;i<n;i++) cards+='<div class="wall-skel-card nf-compact-skel"><div class="wall-skel-media"><span class="nf-media-shimmer"></span></div><div class="wall-skel-line"></div><div class="wall-skel-line short"></div></div>';
      return '<div class="wall-skel wall-skel-compact" aria-hidden="true">'+cards+'</div>';
    }`,
  'wallSkeletonHtml'
);
ok('wallSkeletonHtml compact');

/* ═══════════════════════════════════════════════════════════════
 * 5) loadNormalFeed — Supabase offset pagination (CF is empty)
 * ═══════════════════════════════════════════════════════════════ */
var OLD_FETCH_WALL = `        function fetchWallSbRecent(limit){
          // Prefer anon REST (same as Extend) so a poison user JWT cannot empty the Wall.
          if(typeof fetchPublicSbPosts==='function'){
            return Promise.resolve(fetchPublicSbPosts('order=created_at.desc', limit||40)).then(function(rows){
              return mapWallRows(rows||[]);
            }).catch(function(){return []});
          }
          if(typeof sb==='undefined' || !sb) return Promise.resolve([]);
          return sbQueryTimeout(
            sb.from('posts').select(WALL_SB_COLS).order('created_at',{ascending:false}).limit(limit||40).then(function(res){
              if(res&&res.error){ try{noteSupabaseOutage(res.error)}catch(e){} return []; }
              return mapWallRows((res&&res.data)||[]);
            }),
            7000,
            []
          ).catch(function(){return []});
        }`;

var NEW_FETCH_WALL = `        function fetchWallSbRecent(limit){
          // Prefer anon REST (same as Extend) so a poison user JWT cannot empty the Wall.
          return fetchWallSbPage(0, limit||40).then(function(pack){return (pack&&pack.mapped)||[]});
        }
        function fetchWallSbPage(offset, limit){
          // Progressive Wall discovery — CF /feed is usually empty, so SB offset
          // paging is required or older Wall / confession / game posts never arrive.
          offset=Math.max(0, Number(offset)||0);
          limit=Math.max(12, Math.min(80, Number(limit)||40));
          function pack(rows){
            rows=Array.isArray(rows)?rows:[];
            return {rawCount:rows.length, mapped:mapWallRows(rows)};
          }
          if(typeof fetchPublicSbPosts==='function'){
            return Promise.resolve(fetchPublicSbPosts('order=created_at.desc&offset='+offset, limit)).then(pack).catch(function(){return pack([])});
          }
          if(typeof sb==='undefined' || !sb) return Promise.resolve(pack([]));
          return sbQueryTimeout(
            sb.from('posts').select(WALL_SB_COLS).order('created_at',{ascending:false}).range(offset, offset+limit-1).then(function(res){
              if(res&&res.error){ try{noteSupabaseOutage(res.error)}catch(e){} return pack([]); }
              return pack((res&&res.data)||[]);
            }),
            7000,
            pack([])
          ).catch(function(){return pack([])});
        }`;

app = mustReplace(app, OLD_FETCH_WALL, NEW_FETCH_WALL, 'fetchWallSbPage');
ok('fetchWallSbPage added');

var OLD_LOAD_CORE = `        // CRITICAL: CF /feed is often empty. Race CF + SB recent so cold Wall is not
        // blocked on an empty CF round-trip before Supabase starts.
        var cfP=Promise.resolve(fetchCfFeed(null, pageSize)).catch(function(){return[]});
        var sbFirstP=!more ? fetchWallSbRecent(40) : Promise.resolve([]);
        var firstParts=await Promise.all([cfP, sbFirstP]);
        var list=mapWallRows(firstParts[0]||[]);
        pushWallUnique(list, firstParts[1]||[]);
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
          // Preserve ID/PEA rows already merged by ensureIdPeaWallCorpus while this
          // recent-window fetch was in flight — otherwise a late assign wipes PEAs.
          var prevCorpus=normalFeedPosts||[];
          normalFeedPosts=list;
          try{
            if(prevCorpus.length && typeof isPeaOrIdPost==='function'){
              pushWallUnique(normalFeedPosts, prevCorpus.filter(function(p){
                return p && typeof isPeaOrIdPost==='function' && isPeaOrIdPost(p);
              }));
            }
          }catch(eKeepIdPea){}
        }
        window.__wallFetchedAt=Date.now();
        window.__wallDone=list.length<pageSize;
        if(more) window.__wallVisible=Math.min(normalFeedPosts.length, (window.__wallVisible||8)+8);
        else if(quiet) window.__wallVisible=Math.min(normalFeedPosts.length, Math.max(Number(window.__wallVisible)||8, 8));
        else window.__wallVisible=Math.min(8, normalFeedPosts.length);`;

var NEW_LOAD_CORE = `        // CRITICAL: CF /feed is often empty. Always page Supabase with offset so
        // infinite scroll keeps discovering Wall / confession / game / ID·PEA rows.
        // Never mark the wall "done" just because CF returned [].
        var sbOffset=more ? Math.max(0, Number(window.__wallSbOffset)||0) : 0;
        if(!more && !quiet) window.__wallSbOffset=0;
        var cfP=Promise.resolve(fetchCfFeed(null, pageSize)).catch(function(){return[]});
        var sbPageP=fetchWallSbPage(sbOffset, more?40:40);
        var firstParts=await Promise.all([cfP, sbPageP]);
        var sbPack=firstParts[1]||{rawCount:0,mapped:[]};
        var sbRawCount=Number(sbPack.rawCount)||0;
        var list=mapWallRows(firstParts[0]||[]);
        pushWallUnique(list, sbPack.mapped||[]);
        list=wallMergeLocalExtras(list).sort(function(a,b){return wallRankScore(b)-wallRankScore(a)});
        try{list=pinBrandNewFirst(list, BRAND_NEW_MS)}catch(e){}
        window.__wallSbOffset=sbOffset+sbRawCount;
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
          // Preserve ID/PEA rows already merged by ensureIdPeaWallCorpus while this
          // recent-window fetch was in flight — otherwise a late assign wipes PEAs.
          var prevCorpus=normalFeedPosts||[];
          normalFeedPosts=list;
          try{
            if(prevCorpus.length && typeof isPeaOrIdPost==='function'){
              pushWallUnique(normalFeedPosts, prevCorpus.filter(function(p){
                return p && typeof isPeaOrIdPost==='function' && isPeaOrIdPost(p);
              }));
            }
          }catch(eKeepIdPea){}
        }
        window.__wallFetchedAt=Date.now();
        // Exhaustion is decided by Supabase page length — not CF emptiness.
        window.__wallDone=sbRawCount<(more?40:40);
        if(more) window.__wallVisible=Math.min(normalFeedPosts.length, (window.__wallVisible||8)+8);
        else if(quiet) window.__wallVisible=Math.min(normalFeedPosts.length, Math.max(Number(window.__wallVisible)||8, 8));
        else window.__wallVisible=Math.min(12, normalFeedPosts.length);`;

app = mustReplace(app, OLD_LOAD_CORE, NEW_LOAD_CORE, 'loadNormalFeed SB offset paging');
ok('loadNormalFeed SB offset paging');

// After background enrich of 80 recent, advance offset so "more" does not re-fetch 0..80 forever.
var OLD_ENRICH_MARK = `            return fetchWallSbRecent(80).then(function(moreRecent){
              pushWallUnique(merged||normalFeedPosts||[], moreRecent||[]);
              return merged||normalFeedPosts||[];
            });`;
var NEW_ENRICH_MARK = `            return fetchWallSbRecent(80).then(function(moreRecent){
              pushWallUnique(merged||normalFeedPosts||[], moreRecent||[]);
              try{window.__wallSbOffset=Math.max(Number(window.__wallSbOffset)||0, 80)}catch(eOff){}
              return merged||normalFeedPosts||[];
            });`;
app = mustReplace(app, OLD_ENRICH_MARK, NEW_ENRICH_MARK, 'enrich advances __wallSbOffset');
ok('enrich advances __wallSbOffset');

/* ═══════════════════════════════════════════════════════════════
 * 6) CSS — compact cards, undo full-bleed confession/photo
 * ═══════════════════════════════════════════════════════════════ */

var OLD_CONF_PHOTO_CSS_START = '    /* Confessions = full-width long status posts in ALL POSTS (and CONFESSIONS filter). */';
var OLD_CONF_PHOTO_CSS_END = '    #explore-normal-wrap.wall-dominants-mode #wall-confessions-composer,';
var cssStart = html.indexOf(OLD_CONF_PHOTO_CSS_START);
var cssEnd = html.indexOf(OLD_CONF_PHOTO_CSS_END);
if (cssStart < 0 || cssEnd < 0 || cssEnd <= cssStart) {
  console.error('MISS · confession/photo CSS block');
  process.exit(1);
}

var NEW_CONF_PHOTO_CSS = `    /* Compact confession + media preview cards (full content opens in detail). */
    #explore-normal-posts article.nf-confession-card,
    article.nf-confession-card{
      background:linear-gradient(165deg,#14141c 0%,#0e0e14 100%);
      border:1px solid rgba(167,139,250,.28);
      box-shadow:0 0 14px rgba(124,58,237,.08);
    }
    #explore-normal-posts > article.nf-confession-card,
    #explore-normal-posts > article.nf-photo-card,
    #explore-normal-posts > article.nf-compact-card{
      grid-column:auto;
      max-width:none;
      width:100%;
      justify-self:stretch;
      contain-intrinsic-size:auto 220px;
      cursor:pointer;
      -webkit-tap-highlight-color:rgba(255,106,0,.2);
    }
    #explore-normal-posts article.nf-confession-card .normal-feed-post-media{display:none!important;height:0!important;min-height:0!important;padding:0!important;margin:0!important}
    #explore-normal-posts article.nf-confession-card .normal-feed-post-head{
      padding:10px 10px 6px!important;
      gap:8px!important;
    }
    #explore-normal-posts article.nf-confession-card .normal-feed-post-head .av{
      width:32px!important;height:32px!important;flex-basis:32px!important;
    }
    #explore-normal-posts article.nf-confession-card .normal-feed-post-body{
      padding:2px 10px 6px!important;
    }
    #explore-normal-posts article.nf-confession-card .nf-confession-text,
    .nf-confession-text.nf-compact-text{
      font-size:12px!important;
      line-height:1.45!important;
      color:#e8e8ef!important;
      white-space:normal!important;
      word-break:break-word;
      display:-webkit-box!important;
      -webkit-box-orient:vertical!important;
      -webkit-line-clamp:5!important;
      overflow:hidden!important;
      max-height:none!important;
      margin:0!important;
    }
    #explore-normal-posts article.nf-confession-card .normal-feed-post-stats{
      padding:0 10px 10px!important;
      font-size:10px!important;
      gap:8px;
    }
    #explore-normal-posts article.nf-confession-card .normal-feed-reacts,
    #explore-normal-posts article.nf-confession-card .normal-feed-post-actions,
    #explore-normal-posts article.nf-photo-card .normal-feed-post-actions,
    #explore-normal-posts article.nf-compact-card .normal-feed-post-actions,
    #explore-normal-posts article.nf-compact-card .normal-feed-reacts,
    #explore-normal-posts article.nf-compact-card .nf-action-hint{
      display:none!important;
    }
    #explore-normal-posts article.nf-compact-card .nf-compact-media,
    #explore-normal-posts article.nf-photo-card .normal-feed-post-media.nf-compact-media{
      position:relative;
      margin:0 8px 6px!important;
      aspect-ratio:4/5;
      overflow:hidden;
      background:#16161c;
      border-radius:10px!important;
      border:1px solid rgba(255,255,255,.06)!important;
    }
    #explore-normal-posts .nf-compact-media .nf-media-frame,
    #explore-normal-posts .nf-compact-media .nf-compact-thumb,
    #explore-normal-posts .nf-compact-media img{
      width:100%!important;
      height:100%!important;
      object-fit:cover!important;
      display:block;
      max-height:none!important;
      border-radius:0!important;
      aspect-ratio:auto!important;
    }
    #explore-normal-posts .nf-compact-thumb-ph{
      display:block;width:100%;height:100%;
      background:linear-gradient(145deg,#1a1a22,#121218 60%,#1c1428);
    }
    #explore-normal-posts .nf-compact-play{
      position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
      width:36px;height:36px;border-radius:50%;
      background:rgba(0,0,0,.55);color:#fff;
      display:flex;align-items:center;justify-content:center;
      font-size:13px;font-weight:900;pointer-events:none;
      border:1px solid rgba(255,255,255,.2);
      box-shadow:0 0 12px rgba(255,106,0,.25);
      z-index:3;
    }
    #explore-normal-posts .nf-compact-more{
      position:absolute;left:8px;bottom:8px;z-index:3;
      background:rgba(0,0,0,.72);color:#fff;
      font-size:10px;font-weight:900;padding:3px 7px;border-radius:8px;
      border:1px solid rgba(255,255,255,.14);
    }
    #explore-normal-posts .nf-compact-foot{
      display:flex!important;flex-wrap:wrap;align-items:center;gap:6px 8px;
      padding:0 8px 8px!important;font-size:10px!important;font-weight:800;color:#9a9aa3;
    }
    #explore-normal-posts .nf-compact-reacts{display:inline-flex;gap:4px;flex-wrap:wrap}
    #explore-normal-posts .nf-compact-react{opacity:.9}
    #explore-normal-posts .nf-tier-compact{
      margin-left:0!important;font-size:8px!important;padding:1px 5px!important;
    }
    #explore-normal-posts.wall-text-mode{
      grid-template-columns:1fr!important;
      gap:10px!important;
    }
    @media(min-width:900px){
      #explore-normal-posts.wall-text-mode{grid-template-columns:1fr 1fr!important;max-width:none;margin:0}
      #explore-normal-posts .nf-compact-media{aspect-ratio:3/4}
    }
`;

html = html.slice(0, cssStart) + NEW_CONF_PHOTO_CSS + html.slice(cssEnd);
ok('replaced full-width confession/photo CSS');

// Hide residual action bars on compact cards in the main ALL POSTS grid CSS.
html = mustReplace(
  html,
  `#explore-normal-posts .normal-feed-post-actions{
  display:grid!important;
  grid-template-columns:1fr 1fr 1fr;
  gap:4px!important;
  padding:2px 6px 8px!important;
  margin-top:auto;
  align-items:stretch;
}`,
  `#explore-normal-posts .normal-feed-post-actions{
  display:none!important;
}
#explore-normal-posts article.nf-compact-card{
  contain-intrinsic-size:auto 240px;
}
#explore-normal-posts .wall-skel-compact{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px;
}
#explore-normal-posts .nf-compact-skel .wall-skel-media{
  aspect-ratio:4/5;
  max-height:none;
}`,
  'hide feed action bars + compact skel'
);
ok('hide feed action bars');

// Bottom padding so last cards clear fixed nav.
html = mustReplace(
  html,
  `#explore-normal-posts{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px;
  padding:0 2px 28px;
  align-items:stretch;
}`,
  `#explore-normal-posts{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:10px;
  padding:0 2px calc(36px + env(safe-area-inset-bottom,0px));
  align-items:stretch;
  overflow-x:hidden;
  max-width:100%;
}`,
  'explore-normal-posts mobile padding'
);
ok('explore-normal-posts mobile padding');

/* ═══════════════════════════════════════════════════════════════
 * Write files
 * ═══════════════════════════════════════════════════════════════ */
fs.writeFileSync(path.join(root, 'app.js'), app);
fs.writeFileSync(path.join(root, 'index.html'), html);
ok('wrote app.js + index.html');
console.log('\\nPatch complete');
