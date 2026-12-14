/* Ruinexpose app chunk 6/9 build 202612140330 */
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
      // Fast invalidate — avoids GET __PIN_BOARD__ (120 rows) + N DELETEs on D1.
      if(!opts.scanBoard && !opts.onlyNotifId){
        try{
          var boardsFast=['__PIN_BOARD__','__PIN_REWARDS__'];
          for(var bi=0;bi<boardsFast.length;bi++){
            await fetchWithTimeout(CF_API+'/notifs',{
              method:'POST',
              headers:{'Content-Type':'application/json'},
              body:JSON.stringify({
                to_username:boardsFast[bi],
                from_username:'system',
                type:'pin_invalidated',
                post_id:postId,
                message:JSON.stringify({post_id:postId,invalidated:true,reason:opts.reason||'retire',at:Date.now()})
              }),
              cache:'no-store'
            },4000);
          }
          try{clearFeaturedForPost(postId)}catch(e){}
          if(!opts.skipDb){
            try{
              if(typeof sb!=='undefined' && sb){
                var key=/^\d+$/.test(postId)?Number(postId):postId;
                await sb.from('posts').update({featured_until:null}).eq('id', key);
              }
            }catch(e){}
          }
          return 0;
        }catch(eFast){}
      }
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
    async function loadPublicPins(opts){
      opts=opts||{};
      try{
        var PIN_CACHE_MS=90000;
        if(!opts.force && window.__pinBoardCacheAt && (Date.now()-Number(window.__pinBoardCacheAt||0))<PIN_CACHE_MS && Array.isArray(window.__pinBoard)&&window.__pinBoard.length){
          try{renderPosts()}catch(e){}
          return window.__pinBoard;
        }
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
        try{window.__pinBoardCacheAt=Date.now()}catch(e){}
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
              // Never invent a timer for catalog videos — timed game proofs keep Feed expiry.
              try{
                var isVid=!!(mapped._kind==='video'||mapped.media_type==='video'||(typeof isVideoPost==='function'&&isVideoPost(mapped)));
                if(isVid && !(typeof videoPostKeepsExtendTimer==='function'&&videoPostKeepsExtendTimer(mapped))){ mapped.expires=0; }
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
                if(isVid2 && !(typeof videoPostKeepsExtendTimer==='function'&&videoPostKeepsExtendTimer(mapped2))){ mapped2.expires=0; }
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
          if(t0&&t0.closest&&!t0.closest('article.post,article.normal-feed-post,article.id-archive-card,article.pe-job-card,.home-strip-card,.btn-extend,.btn-like,.btn-hot,.gt-ext,.gt-keep,.dx-ext,[data-nf-act],#posts-container,#explore-normal-posts,#normal-feed-posts,#extended-panel-posts,#featured-slot,#home-random-strip,#home-post-strip,#wall-print-jobs-list,#wall-prints-public')){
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
          // Permanent Wall-tagged rows. Live timed game proofs merge in on page 0 (same posts.id).
          var WALL_SB_FILTER='expires_at=is.null&or=(tags.cs.%7Bnormal_feed%7D,tags.cs.%7Bconfession%7D,tags.cs.%7Bconfessions%7D,tags.cs.%7Bwall_text%7D,tags.cs.%7Bconfession_post%7D,tags.cs.%7Bgenerated_id%7D,tags.cs.%7Bgenerated_pea%7D,tags.cs.%7Bidcard%7D,tags.cs.%7Bpea%7D,tags.cs.%7Broulette%7D,tags.cs.%7Bdice%7D,tags.cs.%7Btic_tac_toe%7D,tags.cs.%7Bpublic_task%7D,tags.cs.%7Bchallenge_proof%7D,tags.cs.%7Bprofile_gallery%7D)&order=created_at.desc&offset='+offset;
          function pack(rows, ok){
            rows=Array.isArray(rows)?rows:[];
            // ok:false means transport/timeout/error — must NOT flip __wallDone.
            return {rawCount:rows.length, mapped:mapWallRows(rows), ok:ok!==false};
          }
          function fetchTimedGameWallPage(){
            // Separate query — do not loosen the permanent Wall page into all Extended posts.
            var nowIso=new Date().toISOString();
            var gameOr='tags.cs.{roulette},tags.cs.{roulette_task},tags.cs.{dice},tags.cs.{exposure_dice},tags.cs.{tic_tac_toe},tags.cs.{ttt_challenge},tags.cs.{challenge_proof},tags.cs.{public_task},tags.cs.{game_badge_roulette},tags.cs.{game_badge_dice},tags.cs.{game_badge_ttt},tags.cs.{game_badge_challenge}';
            var gameLimit=Math.max(12, Math.min(40, limit||40));
            function viaPublic(){
              if(typeof fetchPublicSbPosts!=='function') return Promise.resolve([]);
              var qs='expires_at=gt.'+encodeURIComponent(nowIso)
                +'&or=(tags.cs.%7Broulette%7D,tags.cs.%7Broulette_task%7D,tags.cs.%7Bdice%7D,tags.cs.%7Bexposure_dice%7D,tags.cs.%7Btic_tac_toe%7D,tags.cs.%7Bttt_challenge%7D,tags.cs.%7Bchallenge_proof%7D,tags.cs.%7Bpublic_task%7D,tags.cs.%7Bgame_badge_roulette%7D,tags.cs.%7Bgame_badge_dice%7D,tags.cs.%7Bgame_badge_ttt%7D,tags.cs.%7Bgame_badge_challenge%7D)'
                +'&order=created_at.desc&offset=0';
              return Promise.resolve(fetchPublicSbPosts(qs, gameLimit)).catch(function(){return []});
            }
            function viaSb(){
              if(typeof sb==='undefined' || !sb) return Promise.resolve([]);
              return sbQueryTimeout(
                sb.from('posts').select(WALL_SB_COLS).gt('expires_at', nowIso).or(gameOr).order('created_at',{ascending:false}).range(0, gameLimit-1).then(function(res){
                  if(res&&res.error) return [];
                  return (res&&res.data)||[];
                }),
                5000,
                []
              ).catch(function(){return []});
            }
            return viaPublic().then(function(rows){
              if(rows&&rows.length) return rows;
              return viaSb();
            }).catch(function(){return viaSb()});
          }
          function withTimedGames(rows, ok){
            rows=Array.isArray(rows)?rows:[];
            if(offset!==0) return Promise.resolve(pack(rows, ok));
            return fetchTimedGameWallPage().then(function(extra){
              return pack(rows.concat(extra||[]), ok);
            }).catch(function(){return pack(rows, ok)});
          }
          if(typeof fetchPublicSbPosts==='function'){
            return Promise.resolve(fetchPublicSbPosts(WALL_SB_FILTER, limit))
              .then(function(rows){return withTimedGames(rows, true)})
              .catch(function(){return withTimedGames([], false)});
          }
          if(typeof sb==='undefined' || !sb) return Promise.resolve(pack([], false));
          return sbQueryTimeout(
            sb.from('posts').select(WALL_SB_COLS).is('expires_at', null).or('tags.cs.{normal_feed},tags.cs.{confession},tags.cs.{confessions},tags.cs.{wall_text},tags.cs.{confession_post},tags.cs.{generated_id},tags.cs.{generated_pea},tags.cs.{idcard},tags.cs.{pea},tags.cs.{roulette},tags.cs.{dice},tags.cs.{tic_tac_toe},tags.cs.{public_task},tags.cs.{challenge_proof},tags.cs.{profile_gallery}').order('created_at',{ascending:false}).range(offset, offset+limit-1).then(function(res){
              if(res&&res.error){ try{noteSupabaseOutage(res.error)}catch(e){} return withTimedGames([], false); }
              return withTimedGames((res&&res.data)||[], true);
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
      // Resume only an explicitly opened game/PIN publish binding — not a bare active task id.
      if(window.__pendingComposerPrefill || window.__pendingGamePublish){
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
        // Single CF feed probe per refresh — featured/timed/recent come from Supabase (D1 /feed is usually empty).
        var cfP=cfFeedLikelyEmpty()
          ? Promise.resolve([])
          : sbQueryTimeout(Promise.resolve(fetchCfFeed('', FIRST_CF)).catch(function(){return[]}),4500,[]);
        // Anon REST — immune to poison user JWT / auth-lock refresh hangs.
        var timedP=fetchPublicSbPosts(
          'expires_at=gt.'+encodeURIComponent(nowIso)+'&order=expires_at.desc',
          FIRST_TIMED
        );
        var recentP=fetchPublicSbPosts('order=created_at.desc', FIRST_RECENT);
        var featP=fetchPublicSbPosts(
          'featured_until=gt.'+encodeURIComponent(nowIso)+'&order=featured_until.desc',
          FIRST_FEAT
        );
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
      if(box&&!(posts&&posts.length) && !/wall-skel|feed-skel|early-media/.test(box.innerHTML||'')){
        var skLoad='';
        for(var ski=0;ski<6;ski++){
          skLoad+='<div class="wall-skel-card nf-compact-skel"><div class="wall-skel-media"><span class="nf-media-shimmer"></span></div><div class="wall-skel-line"></div><div class="wall-skel-line short"></div></div>';
        }
        box.innerHTML='<div class="wall-skel wall-skel-compact feed-skel-grid" aria-hidden="true">'+skLoad+'</div>';
      }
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
      var text=esc(typeof sanitizePublicPostText==='function'?sanitizePublicPostText(p.desc||''):(p.desc||''));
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
      // Own profile: games/tasks XP + streak live in #profile-level-card (paintProfileRetention).
      // Cosmetic Rookie/Regular ranks are not shown — Score already lists XP.
      return '<div class="profile-stats-grid">'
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
      // Streak day milestones no longer grant XP — streak is informational only.
      streak_3:{xp:0,dailyCap:0,dedupe:'forever'},
      streak_7:{xp:0,dailyCap:0,dedupe:'forever'},
      streak_14:{xp:0,dailyCap:0,dedupe:'forever'},
      streak_30:{xp:0,dailyCap:0,dedupe:'forever'},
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
      // America/Bogota calendar day — must match api/game-xp.js dayKeyBogota.
      try{
        return new Intl.DateTimeFormat('en-CA',{
          timeZone:'America/Bogota',
          year:'numeric',
          month:'2-digit',
          day:'2-digit'
        }).format(new Date(ts||Date.now()));
      }catch(e){
        var d=new Date((ts||Date.now())-5*60*60*1000);
        return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
      }
    }
    function rsPrevDayKey(key){
      var p=String(key||'').split('-').map(Number);
      if(p.length!==3||!p[0])return '';
      // Noon Bogota ≈ 17:00 UTC (Colombia has no DST).
      var utc=Date.UTC(p[0],p[1]-1,p[2],17,0,0)-86400000;
      return rsDayKey(utc);
    }
    function applyServerLoginToStreak(login){
      if(!login||!isRegistered()||!currentUser||!currentUser.name)return null;
      try{
        var user=currentUser.name;
        var map=loadStreakMap();
        var st=map[user]||{current:0,best:0,lastDay:'',days:[]};
        var serverDays=Array.isArray(login.days)?login.days.map(String):[];
        var last=String(login.last_login_date||'');
        var streak=Math.max(0,Number(login.login_days)||0);
        var best=Math.max(0,Number(login.best_login_days)||0,streak,Number(st.best)||0);
        // Prefer server totals — localStorage alone always reset to day 1 across devices.
        if(last){
          st.current=streak||st.current||0;
          st.best=best;
          st.lastDay=last;
          var merged={};
          (st.days||[]).concat(serverDays).forEach(function(d){if(d)merged[String(d)]=1});
          if(last) merged[last]=1;
          st.days=Object.keys(merged).sort().slice(-40);
          st.totalLoginDays=Math.max(0,Number(login.total_login_days)||0,st.days.length);
          map[user]=st;
          saveStreakMap(map);
        }
        return st;
      }catch(e){return null}
    }
    window.applyServerLoginToStreak=applyServerLoginToStreak;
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
      // No XP rewards for streak day milestones (info-only streak).
      return '';
    }
    function nextStreakReward(n){
      // Deprecated — streak no longer promises day-based XP rewards.
      return 0;
    }
    /** Next redeemable XP reward (Verified / PIN / Print) for profile progress. */
    function nextXpRewardInfo(xp, opts){
      opts=opts||{};
      xp=Math.max(0,Number(xp)||0);
      var hasVerified=!!opts.verified;
      try{
        if(!hasVerified && currentUser && currentUser.name && typeof isXpVerifiedUser==='function'){
          hasVerified=!!isXpVerifiedUser(currentUser.name);
        }
      }catch(eV){}
      try{
        if(!hasVerified && __rsGames2Cache && __rsGames2Cache.verified_badge) hasVerified=true;
      }catch(eC){}
      var catalog=[
        {id:'verified_badge',name:'VERIFIED BADGE',cost:200,skip:hasVerified},
        {id:'pin',name:'PIN',cost:500,skip:false},
        {id:'print_in_public',name:'PRINT IN PUBLIC',cost:3000,skip:false}
      ];
      for(var i=0;i<catalog.length;i++){
        var r=catalog[i];
        if(r.skip) continue;
        if(xp < r.cost){
          return {
            id:r.id,
            name:r.name,
            cost:r.cost,
            have:xp,
            need:Math.max(0,r.cost-xp),
            pct:Math.max(0,Math.min(100,Math.round((xp/Math.max(1,r.cost))*100))),
            ready:false
          };
        }
      }
      // All XP thresholds met — next gate is Print streak or already maxed.
      var print=catalog[catalog.length-1];
      return {
        id:print.id,
        name:print.name,
        cost:print.cost,
        have:xp,
        need:0,
        pct:100,
        ready:true
      };
    }
    window.nextXpRewardInfo=nextXpRewardInfo;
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
      // Optimistic local bump (America/Bogota); server recordLoginDay is authoritative.
      if(st.lastDay!==today){
        var yest=rsPrevDayKey(today);
        if(st.lastDay===yest) st.current=(Number(st.current)||0)+1;
        else st.current=1;
        st.best=Math.max(Number(st.best)||0, st.current);
        st.lastDay=today;
        st.days=(st.days||[]).concat([today]).slice(-40);
        st.totalLoginDays=Math.max(Number(st.totalLoginDays)||0, (st.days||[]).length);
        map[user]=st;
        saveStreakMap(map);
        // Streak is informational only — no day-milestone XP. Cosmetic 7-day badge still unlocks.
        if(st.current>=7){
          try{unlockBadge('streak_7')}catch(eB){}
        }
        if(st.current===1||st.current===7||(st.current>0&&st.current%10===0)){
          try{pushNotif(user,'system','streak',null,'🔥 '+st.current+' day streak')}catch(e){}
        }
      }
      // Server ping (status/ping_login) persists login_days — do not auto-grant daily_login XP.
      if(!window.__rsLoginPingBusy){
        window.__rsLoginPingBusy=1;
        Promise.resolve(typeof apiGameXp==='function'?apiGameXp({action:'ping_login'}):null).then(function(j){
          window.__rsLoginPingBusy=0;
          if(j&&j.ok&&j.login){
            try{applyServerLoginToStreak(j.login)}catch(eA){}
            try{
              if(j.history&&j.history.length){
                __rsGames2Cache=Object.assign(__rsGames2Cache||{},j,{_at:Date.now()});
              }else if(j.login){
                __rsGames2Cache=Object.assign(__rsGames2Cache||{},{login:j.login,eligibility:j.eligibility,_at:Date.now()});
              }
            }catch(eC){}
            if(!window.__rsPaintRetentionSched){
              window.__rsPaintRetentionSched=1;
              setTimeout(function(){
                window.__rsPaintRetentionSched=0;
                try{paintProfileRetention()}catch(e){}
              },0);
            }
          }
        }).catch(function(){window.__rsLoginPingBusy=0});
      }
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
      // Games/tasks XP progress only — no cosmetic Rookie/Regular ranks.
      // Achievements render once in #profile-badges-row.
      var st=streak||{current:0,best:0,days:[]};
      var dayBucket=null;
      try{
        var led=loadXpLedger();
        var un=(currentUser&&currentUser.name)||'';
        dayBucket=(led[un]&&led[un][rsDayKey()])||null;
      }catch(e){}
      var earnedToday=dayBucket?Number(dayBucket.earned)||dayXpTotal(dayBucket):0;
      var remain=Math.max(0,RS_DAILY_XP_CAP-earnedToday);
      var nextRw=nextXpRewardInfo(xp);
      var nextRwLine=nextRw.ready
        ? ('Next XP reward: '+nextRw.name+' · ready to redeem')
        : ('Next XP reward: '+nextRw.name+' · '+nextRw.need.toLocaleString()+' XP left ('+Number(xp||0).toLocaleString()+' / '+nextRw.cost.toLocaleString()+')');
      var streakCur=Number(st.current)||0;
      var streakBest=Number(st.best)||0;
      return '<div class="rs-g2-top-xp" style="font-size:22px;margin:0 0 2px">'+Number(xp||0).toLocaleString()+' XP</div>'
        +'<div style="font-size:11px;color:#9a9aa3;margin:6px 0 0">Today '+earnedToday.toLocaleString()+' / '+RS_DAILY_XP_CAP.toLocaleString()+' XP'
        +(remain<=0?' · daily cap reached':' · '+remain.toLocaleString()+' left')+'</div>'
        +'<div style="font-size:12px;color:#cfcfd6;margin:8px 0 0">'+esc(nextRwLine)+'</div>'
        +'<div class="rs-g2-bar" style="margin-top:6px"><i style="width:'+(nextRw.pct||0)+'%"></i></div>'
        +'<div class="rs-streak-chip">🔥 '+streakCur+' day streak · best '+streakBest
        +(streakCur>=20?' · Print streak ready':' · Print needs 20-day streak ('+Math.min(streakCur,20)+'/20)')
        +'</div>'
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
      try{
        if(__rsGames2Cache&&__rsGames2Cache.xp!=null) xp=Math.max(0, Number(__rsGames2Cache.xp)||0);
        if(__rsGames2Cache&&__rsGames2Cache.login){
          var lg=__rsGames2Cache.login;
          st={
            current:Number(lg.login_days)||0,
            best:Math.max(Number(lg.best_login_days)||0, Number(st.best)||0),
            lastDay:lg.last_login_date||st.lastDay||'',
            days:Array.isArray(lg.days)&&lg.days.length?lg.days:(st.days||[]),
            totalLoginDays:Number(lg.total_login_days)||0
          };
        }
      }catch(eSrv){}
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
      {id:'ob_yes',cat:'OBEDIENCE',icon:'👑',title:'QUICK CHALLENGE',desc:'Do a small action now (tidy up, hydrate, or hold a posture) and confirm it.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Action completed:',hidden:true},
      {id:'ob_timer',cat:'OBEDIENCE',icon:'👑',title:'15 MINUTES',desc:'Set a 15 min timer, finish a useful task, and report what you did.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Task finished:'},
      {id:'ob_focus',cat:'OBEDIENCE',icon:'👑',title:'FOCUS',desc:'10 minutes on profile or Wall without switching apps. Say the result.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Result:'},
      // EXPOSURE
      // Removed from Daily Challenges UI (kept id for historical completions)
      {id:'exp_presence',cat:'EXPOSURE',icon:'📸',title:'PRESENCE',desc:'Post on Wall and say in one sentence what you decided to show.',difficulty:'MEDIUM',evidence:'SCREENSHOT',validate:'photo',hours:24,prompt:'What did you show?',hidden:true},
      {id:'exp_wall',cat:'EXPOSURE',hidden:true,icon:'📸',title:'CHECK-IN WALL',desc:'Post something new on Wall and upload a screenshot of the post.',difficulty:'HARD',evidence:'SCREENSHOT',validate:'photo',hours:24},
      {id:'exp_caption',cat:'EXPOSURE',icon:'📸',title:'CAPTION',desc:'Write a short caption that owns what you are sharing.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Your caption:'},
      {id:'exp_photo',cat:'EXPOSURE',hidden:true,icon:'📸',title:'PRESENCE PHOTO',desc:'Upload a presence photo you are willing to stand by.',difficulty:'MEDIUM',evidence:'IMAGE',validate:'photo',hours:24},
      // PROFILE
      {id:'pro_check',cat:'PROFILE',icon:'🎯',title:'PROFILE CHECK',desc:'Update your bio and avatar so they match your style. Then present evidence.',difficulty:'MEDIUM',evidence:'PROFILE_ACTION',validate:'bio',hours:24,hidden:true},
      {id:'pro_bio',cat:'PROFILE',icon:'🎯',title:'QUICK BIO',desc:'Rewrite your bio in one clear line.',difficulty:'EASY',evidence:'PROFILE_ACTION',validate:'bio',hours:24},
      {id:'pro_avatar',cat:'PROFILE',icon:'🎯',title:'AVATAR',desc:'Change your avatar to one you would defend in public.',difficulty:'MEDIUM',evidence:'PROFILE_ACTION',validate:'avatar',hours:24,hidden:true},
      {id:'pro_shot',cat:'PROFILE',hidden:true,icon:'🎯',title:'PROFILE SCREENSHOT',desc:'Upload a screenshot of your updated profile.',difficulty:'EASY',evidence:'SCREENSHOT',validate:'photo',hours:24},
      // COMMUNITY
      {id:'com_engage',cat:'COMMUNITY',icon:'🤝',title:'ENGAGE',desc:'Like or comment on a post. Say which one and why.',difficulty:'EASY',evidence:'COMMUNITY_ACTION',validate:'engage',hours:24,prompt:'What did you interact with?'},
      {id:'com_encourage',cat:'COMMUNITY',icon:'🤝',title:'ENCOURAGE',desc:'Leave an encouraging comment (no graphic content). Paste it here.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Comment:',hidden:true},
      {id:'com_follow',cat:'COMMUNITY',icon:'🤝',title:'FOLLOW',desc:'Follow someone whose presence you respect. Say who and why.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Who and why:'},
      {id:'com_map',cat:'COMMUNITY',icon:'🤝',title:'MAP PIN',desc:'Set or update your city on Exposure Map.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'City / country:'},
      // CREATIVITY
      {id:'cre_tagline',cat:'CREATIVITY',icon:'✨',title:'TAGLINE',desc:'Invent a short tagline for your profile.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Tagline:'},
      {id:'cre_wall_line',cat:'CREATIVITY',icon:'✨',title:'WALL LINE',desc:'Write a strong caption (max. 120 characters).',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Caption:'},
      {id:'cre_photo',cat:'CREATIVITY',hidden:true,icon:'✨',title:'FRAME',desc:'Upload a creative photo of the board mood.',difficulty:'HARD',evidence:'IMAGE',validate:'photo',hours:24},
      // DISCIPLINE
      {id:'dis_streak',cat:'DISCIPLINE',icon:'🔥',title:'STREAK',desc:'Claim Daily Devotion if you can and report your streak day.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Streak day:'},
      {id:'dis_morning',cat:'DISCIPLINE',icon:'🔥',title:'MORNING',desc:'Wake up → hydrate → plan. Log the 3 steps.',difficulty:'EASY',evidence:'TEXT',validate:'text',hours:24,prompt:'Checklist:',hidden:true},
      {id:'dis_noskip',cat:'DISCIPLINE',icon:'🔥',title:'NO SKIP',desc:'Finish today\'s challenges without skipping. Confirm what you completed.',difficulty:'MEDIUM',evidence:'TEXT',validate:'text',hours:24,prompt:'Completed:'},
      {id:'dis_proof',cat:'DISCIPLINE',hidden:true,icon:'🔥',title:'PROOF',desc:'Screenshot that shows profile or Wall improvement today.',difficulty:'MEDIUM',evidence:'SCREENSHOT',validate:'photo',hours:24},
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
      {id:'eli_profile_overhaul',cat:'PROFILE',icon:'🎯',title:'FULL PROFILE',desc:'Redo bio and avatar so both fit together. Then present evidence.',difficulty:'ELITE',evidence:'PROFILE_ACTION',validate:'bio',hours:24},
      {id:'eli_wall_series',cat:'EXPOSURE',hidden:true,icon:'📸',title:'PRESENCE SERIES',desc:'Post on Wall, upload a screenshot, and a short note of what you showed.',difficulty:'ELITE',evidence:'SCREENSHOT',validate:'photo',hours:24,prompt:'What did you show and why?'},
      {id:'eli_discipline_day',cat:'DISCIPLINE',icon:'🔥',title:'FULL DAY',desc:'Complete the rest of today\'s challenges and summarize how you stayed on track.',difficulty:'ELITE',evidence:'TEXT',validate:'text',hours:24,prompt:'How you did it:'}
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
        if(title==='PRESENCIA'||title==='PRESENCE'||title==='PRUEBA DE PERFIL'||title==='PROFILE CHECK'||title==='ANIMO'||title==='ENCOURAGE'||title==='AVATAR') return false;
        if(title==='RETO RAPIDO'||title.indexOf('RETO RAPIDO')>=0||title==='QUICK CHALLENGE'||title==='MANANA'||title==='MORNING') return false;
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
          if(t==='PRESENCIA'||t==='PRESENCE'||t==='PRUEBA DE PERFIL'||t==='PROFILE CHECK'||t==='ANIMO'||t==='ENCOURAGE'||t==='AVATAR') return false;
          if(t==='RETO RAPIDO'||t.indexOf('RETO RAPIDO')>=0||t==='QUICK CHALLENGE'||t==='MANANA'||t==='MORNING') return false;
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
        toast(j.reused?'Already claimed today':('Daily XP · +'+gained+' XP'));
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
      if(play){
        play.style.display='none';
        play.innerHTML='';
        try{play.classList.remove('rs-ttt-desktop')}catch(eClr){}
      }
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
        try{stampAnonPublishMeta(row)}catch(eStampC2){}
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

