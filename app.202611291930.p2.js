/* Ruinexpose app chunk 3/7 build 202611291930 */
    function setupTaskUI(){
      try{ setupRouletteUI(); }catch(e){ console.warn('roulette', e); }
      try{ setupSideMenu(); }catch(e){ console.warn('side menu', e); }
      try{ setupAdminSections(); }catch(e){}
      try{ setupFreeRemovalUi(); }catch(e){}
      try{ setupFeedSearch(); }catch(e){}
      var b=document.getElementById('btn-open-tasks');
      if(b)b.onclick=function(){openTasks()};
      function tapOpen(el, fn){
        if(!el||el.__rsTapSafe)return;
        el.__rsTapSafe=1;
        var sx=0,sy=0,moved=0,lock=0;
        // iPhone Safari/Chrome: ignore taps that were actually scrolls
        el.addEventListener('touchstart',function(e){
          var t=e.changedTouches&&e.changedTouches[0];
          if(!t)return;
          sx=t.clientX;sy=t.clientY;moved=0;
        },{passive:true});
        el.addEventListener('touchmove',function(e){
          var t=e.changedTouches&&e.changedTouches[0];
          if(!t)return;
          if(Math.abs(t.clientX-sx)>14||Math.abs(t.clientY-sy)>14) moved=1;
        },{passive:true});
        function fire(ev){
          if(moved){try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){} return}
          var n=Date.now();
          if(n-lock<550)return;
          lock=n;
          try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
          fn();
        }
        el.addEventListener('touchend',fire,{passive:false});
        el.addEventListener('click',function(ev){
          if(moved){ev.preventDefault();ev.stopPropagation();return}
          fire(ev);
        });
      }
      tapOpen(document.getElementById('btn-open-print-dirty'), function(){openPrintDirty()});
      tapOpen(document.getElementById('btn-open-games'), function(){try{openGamesHub({from:'feed'})}catch(e){openChallengesHub({from:'feed'})}});
      tapOpen(document.getElementById('btn-open-tasks'), function(){openTasks()});
      // Explore + Wall entry rows — same scroll-safe tap (replace fragile inline onclick)
      [
        ['btn-explore-idcard', function(){openIdCard('id')}],
        ['btn-explore-pea', function(){openIdCard('pea')}],
        ['btn-explore-print', function(){openPrintDirty()}],
        ['btn-explore-randomcam', function(){openRandomCam()}],
        ['btn-explore-goontok', function(){openGoonTok()}],
        ['btn-explore-games', function(){openChallengesHub({from:'explore'})}],
        ['btn-explore-videos', function(){showPanel('videos')}],
        ['btn-explore-roulette', function(){openRoulette()}],
        ['btn-explore-dice', function(){openDiceGame()}],
        ['btn-explore-triki', function(){try{openChallengesHub({from:'explore'});startTicTacToeMenu()}catch(e){showPanel('challenges')}}],
        ['btn-explore-browse-all', function(){openFeedAllPosts()}],
        ['btn-wall-generate-id', function(){openIdCard('id')}],
        ['btn-wall-generate-pea', function(){openIdCard('pea')}]
      ].forEach(function(pair){
        var el=document.getElementById(pair[0]);
        if(!el)return;
        try{el.removeAttribute('onclick')}catch(e){}
        tapOpen(el, function(){try{pair[1]()}catch(e){}});
      });
      var printBack=document.getElementById('btn-print-dirty-back');
      if(printBack)printBack.onclick=function(){showPanel('explore')};
      try{setupPublicExposureForm()}catch(e){console.warn(e)}
      var back=document.getElementById('btn-tasks-back');
      if(back)back.onclick=function(){showPanel('feed')};
      var back2=document.getElementById('btn-task-detail-back');
      if(back2)back2.onclick=function(){openTasks()};
      var freeBtn=document.getElementById('btn-post-task-free');
      if(freeBtn)freeBtn.onclick=function(){document.getElementById('modal-task-free').style.display='flex'};
      var genBtn=document.getElementById('btn-generate-task');
      if(genBtn)genBtn.onclick=function(){try{openGenerateTask()}catch(e){console.warn(e)}};
      var freeClose=document.getElementById('btn-task-free-close');
      if(freeClose)freeClose.onclick=function(){document.getElementById('modal-task-free').style.display='none'};
      var freeFile=document.getElementById('task-free-file');
      if(freeFile)freeFile.onchange=function(e){
        var files=Array.prototype.slice.call((e.target.files||[]),0,2);
        if(!files.length)return;
        window.__taskFreeFiles=files;
        window.__taskFreeImgs=[];
        var prev=document.getElementById('task-free-preview');
        if(prev)prev.innerHTML='';
        files.forEach(function(f,i){
          if(f.size>12*1024*1024){toast('Max 12MB per photo');return}
          var r=new FileReader();
          r.onload=function(){
            window.__taskFreeImgs[i]=r.result;
            if(i===0) window.__taskFreeImg=r.result;
            if(prev)prev.innerHTML=window.__taskFreeImgs.filter(Boolean).map(function(src){
              return '<img src="'+src+'" style="width:100%;max-height:160px;object-fit:cover;border-radius:8px"/>';
            }).join('');
          };
          r.readAsDataURL(f);
        });
        window.__taskFreeFile=files[0]||null;
      };
      var freeSub=document.getElementById('btn-task-free-submit');
      if(freeSub)freeSub.onclick=submitFreeTask;
      var reqFile=document.getElementById('task-req-file');
      if(reqFile)reqFile.onchange=function(e){
        var f=e.target.files&&e.target.files[0];
        if(!f)return;
        if(f.size>3.5*1024*1024){toast('Max ~3.5MB');e.target.value='';return}
        var r=new FileReader();
        r.onload=function(){window.__taskReqImg=r.result;var p=document.getElementById('task-req-preview');if(p)p.innerHTML='<img src="'+r.result+'" style="max-width:100%;max-height:160px;border-radius:8px"/>'};
        r.readAsDataURL(f);
      };
      var req=document.getElementById('btn-request-task');
      if(req)req.onclick=function(){
        document.getElementById('task-req-pay').href=TASK_THRONE;
        document.getElementById('modal-task-req').style.display='flex';
      };
      var close=document.getElementById('btn-task-req-close');
      if(close)close.onclick=function(){document.getElementById('modal-task-req').style.display='none'};
      var sub=document.getElementById('btn-task-req-submit');
      if(sub)sub.onclick=submitTaskRequest;
      var file=document.getElementById('task-resp-file');
      if(file)file.onchange=function(e){
        var f=e.target.files&&e.target.files[0];
        if(!f)return;
        if(f.size>12*1024*1024){toast('Max 12MB');e.target.value='';return}
        if(f.type.indexOf('video')===0){
          // rough duration check not always available; accept
        }
        var reader=new FileReader();
        reader.onload=function(){
          taskRespData={dataUrl:reader.result,type:f.type,name:f.name};
          var prev=document.getElementById('task-resp-preview');
          if(f.type.indexOf('video')===0)prev.innerHTML='<video src="'+reader.result+'" controls playsinline style="max-width:100%;max-height:160px;border-radius:8px"></video>';
          else prev.innerHTML='<img src="'+reader.result+'" style="max-width:100%;max-height:160px;border-radius:8px"/>';
        };
        reader.readAsDataURL(f);
      };
      var send=document.getElementById('btn-send-task-resp');
      if(send)send.onclick=submitTaskResponse;
      var create=document.getElementById('btn-admin-create-task');
      if(create)create.onclick=adminCreateTask;
    }

    
    
    async function uploadTaskPhoto(file, dataUrl){
      if(!sb){toast('No server');return null}
      var blob=file||null;
      if(!blob && dataUrl){
        try{blob=await(await fetch(dataUrl)).blob()}catch(e){}
      }
      if(!blob){toast('Pick a photo');return null}
      var path='feed/task_'+Date.now()+'_'+Math.floor(Math.random()*99999)+'.jpg';
      var up=await sb.storage.from('posts').upload(path, blob, {contentType:blob.type||'image/jpeg', upsert:true});
      if(up && up.error){
        console.warn(up.error);
        toast('Photo upload failed: '+(up.error.message||'storage'));
        return null;
      }
      var pub=sb.storage.from('posts').getPublicUrl(path);
      var url=pub&&pub.data&&pub.data.publicUrl;
      if(!url){toast('No public photo URL');return null}
      return url;
    }

    async function submitFreeTask(){
      if(window.__taskPublishing){toast('Already publishing…');return}
      if(!requireConsent('consent-task-free')) return;
      window.__taskPublishing=true;
      var title=(document.getElementById('task-free-title').value||'').trim();
      var body=(document.getElementById('task-free-body').value||'').trim();
      if(!title){window.__taskPublishing=false;toast('Add a title');return}
      var files=window.__taskFreeFiles||(window.__taskFreeFile?[window.__taskFreeFile]:[]);
      if(!files.length && !window.__taskFreeImg){
        window.__taskPublishing=false;toast('Add at least one photo of you');return;
      }
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var preview=window.__taskFreeImg||null;
      var image_url=null;
      var extraUrls=[];
      toast('Uploading photo…');
      try{
        image_url=await uploadTaskPhoto(files[0]||window.__taskFreeFile||null, preview);
        if(files[1]){
          extraUrls.push(await uploadTaskPhoto(files[1], (window.__taskFreeImgs&&window.__taskFreeImgs[1])||null));
        } else if(window.__taskFreeImgs && window.__taskFreeImgs[1]){
          extraUrls.push(await uploadTaskPhoto(null, window.__taskFreeImgs[1]));
        }
        extraUrls=extraUrls.filter(function(u){return u && String(u).indexOf('http')===0});
      }catch(e){console.warn(e)}
      if(!image_url){
        toast('Photo did not upload — check Storage. Publishing text anyway.');
      } else {
        preview=image_url;
      }
      var cat=window.__taskCategory||null;
      var storedImg=(image_url&&String(image_url).indexOf('http')===0)?image_url:null;
      if(storedImg && body.indexOf(storedImg)<0) body=body+'\n@@IMG@@'+storedImg;
      extraUrls.forEach(function(u){ if(body.indexOf(u)<0) body=body+'\n@@IMG@@'+u; });
      var row={title:title,body:body,image_url:storedImg,image_url2:extraUrls[0]||null,cover_url:preview||image_url||storedImg,author:author,username:author,is_custom:false,status:'active',pinned_until:null,likes_count:0,created_at:new Date().toISOString()};
      if(cat)row.category=cat;
      if(sb && image_url && String(image_url).indexOf('http')===0){
        try{
          var far=new Date(Date.now()+1000*60*60*24*365).toISOString();
          var allPhotos=[image_url].concat(extraUrls).filter(function(u){return u && String(u).indexOf('http')===0});
          var publicImages=JSON.stringify(allPhotos);
          var pres=await sb.from('posts').insert({
            username:author,
            title:title,
            description:body||title,
            tags:['public_task','task'],
            image_url:publicImages,
            expires_at:far,
            extend_amount:0
          }).select('id,image_url').limit(1);
          if(pres && pres.error){
            pres=await sb.from('posts').insert({
              username:author,title:title,description:body||title,
              tags:['public_task'],image_url:allPhotos[0]||image_url,expires_at:far
            }).select('id,image_url').limit(1);
          }
          if(pres && !pres.error && pres.data && pres.data[0] && pres.data[0].image_url){
            image_url=pres.data[0].image_url;
            row.image_url=image_url;
          }
          try{saveTaskCover(title, image_url)}catch(e){}
        }catch(e){console.warn('task post',e)}
      }
      if(sb){
        try{
          var res=await sb.from('tasks').insert(row);
          if(res.error){
            // retry without optional columns
            delete row.category;delete row.likes_count;delete row.image_url2;delete row.cover_url;
            res=await sb.from('tasks').insert(row);
            if(res.error)throw res.error;
          }
        }catch(e){
          console.warn(e);
        }
        try{
          var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
          if(!row.id) row.id='local_'+Date.now();
          loc=loc.filter(function(x){return String(x.id)!==String(row.id)});
          loc.unshift(row);
          localStorage.setItem('rs_tasks',JSON.stringify(loc.slice(0,40)));
        }catch(e){}
        try{
          if(sb) sb.from('notifications').insert({
            to_username:'public',from_username:row.author||row.username||'user',
            type:'task_public',post_id:null,
            message:JSON.stringify({id:row.id,title:row.title,body:row.body,username:row.author,created_at:row.created_at,image_url:(row.image_url&&String(row.image_url).indexOf('data:')!==0)?row.image_url:null}),
            read:false
          }).then(function(){});
        }catch(e){}
      } else {
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
        row.id=Date.now();
        loc.unshift(row);
        localStorage.setItem('rs_tasks',JSON.stringify(loc));
      }
      window.__taskFreeImg=null;
      window.__taskCategory=null;
      window.__taskPublishing=false;
      document.getElementById('modal-task-free').style.display='none';
      document.getElementById('task-free-title').value='';
      document.getElementById('task-free-body').value='';
      document.getElementById('task-free-file').value='';
      document.getElementById('task-free-preview').innerHTML='';
      toast('Task published');
      try{
        row.id=row.id||('local_'+Date.now());
        try{saveTaskCover(row.id, preview||image_url);saveTaskCover(row.title, preview||image_url)}catch(e){}
        tasksCache=[row].concat((tasksCache||[]).filter(function(x){return String(x.title)!==String(row.title)}));
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
        loc.unshift(row);
        localStorage.setItem('rs_tasks', JSON.stringify(loc.slice(0,20).map(function(x){
          var copy=Object.assign({},x);
          if(copy.image_url&&String(copy.image_url).indexOf('data:')===0) copy.image_url=copy.cover_url&&String(copy.cover_url).indexOf('data:')!==0?copy.cover_url:null;
          return copy;
        })));
      }catch(e){}
      try{await loadTasks()}catch(e){}
      try{
        var keep=preview||image_url;
        if(keep){
          (tasksCache||[]).forEach(function(x){
            if(String(x.title)===String(title) && String(x.author||x.username)===String(author)){
              if(!x.image_url || String(x.image_url).indexOf('http')!==0) x.image_url=keep;
              x.cover_url=keep;
            }
          });
          (document.querySelectorAll('.task-card')).forEach(function(card){
            var h=card.querySelector('h3');
            if(!h || h.textContent!==title) return;
            if(card.querySelector('.task-cover')) return;
            var vid=/\.mp4|\.webm|\.mov/i.test(keep);
            var media=vid
              ? '<video class="task-cover" src="'+keep+'" muted playsinline></video>'
              : '<img class="task-cover" src="'+keep+'" alt=""/>';
            var body=card.querySelector('.task-post-body')||card.firstElementChild;
            if(body) body.insertAdjacentHTML('beforebegin', media);
            else card.insertAdjacentHTML('afterbegin', media);
          });
          paintTaskCovers();
        }
      }catch(e){}
    }

    async function submitTaskRequest(){
      if(window.__taskPublishing){toast('Already publishing…');return}
      if(!requireConsent('consent-task-req')) return;
      window.__taskPublishing=true;
      var title=(document.getElementById('task-req-title').value||'').trim();
      var body=(document.getElementById('task-req-body').value||'').trim();
      if(!title){toast('Add a title');return}
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var image_url=window.__taskReqImg||null;
      if(image_url&&sb&&String(image_url).indexOf('data:')===0){
        try{
          var blob=await(await fetch(image_url)).blob();
          var path='tasks/'+Date.now()+'_req.jpg';
          var up=await sb.storage.from('posts').upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:false});
          if(!up.error){var pub=sb.storage.from('posts').getPublicUrl(path);image_url=pub.data.publicUrl}
        }catch(e){console.warn(e)}
      }
      var row={title:title,body:body,author:author,is_custom:true,status:'pending',pinned_until:null,image_url:image_url,created_at:new Date().toISOString()};
      if(sb){
        try{
          var res=await sb.from('tasks').insert(row).select().single();
          if(res.error)throw res.error;
        }catch(e){
          console.warn(e);
          var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]');
          row.id=Date.now();
          loc.unshift(row);
          localStorage.setItem('rs_task_pending',JSON.stringify(loc.slice(0,30)));
        }
      } else {
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]');
        row.id=Date.now();
        loc.unshift(row);
        localStorage.setItem('rs_task_pending',JSON.stringify(loc.slice(0,30)));
      }
      document.getElementById('modal-task-req').style.display='none';
      window.__taskReqImg=null;
      try{document.getElementById('task-req-title').value='';document.getElementById('task-req-body').value='';document.getElementById('task-req-file').value='';document.getElementById('task-req-preview').innerHTML=''}catch(e){}
      toast('Submitted — wait for admin approval');
      window.__taskPublishing=false;
    }

    async function submitTaskResponse(){
      if(window.__taskRespPublishing){toast('Already sending…');return}
      window.__taskRespPublishing=true;
      if(!requireConsent('consent-task-resp')) return;
      if(!currentTaskId)return;
      var body=(document.getElementById('task-resp-text').value||'').trim();
      if(!body&&!taskRespData){toast('Write something or add media');return}
      var username=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var media_url=null, media_type=null;
      if(taskRespData){
        media_url=taskRespData.dataUrl;
        media_type=taskRespData.type;
        // Prefer storage if available
        if(sb&&taskRespData.dataUrl&&taskRespData.dataUrl.indexOf('data:')===0){
          try{
            var blob=await(await fetch(taskRespData.dataUrl)).blob();
            var path='task-resp/'+Date.now()+'_'+(taskRespData.name||'file').replace(/[^a-z0-9.]/gi,'_');
            var up=await sb.storage.from('posts').upload(path,blob,{contentType:taskRespData.type,upsert:false});
            if(!up.error){
              var pub=sb.storage.from('posts').getPublicUrl(path);
              media_url=pub.data.publicUrl;
            }
          }catch(e){console.warn(e)}
        }
      }
      var row={task_id:currentTaskId,username:username,body:body,media_url:media_url,media_type:media_type,created_at:new Date().toISOString()};
      var saved=false;
      if(sb){
        try{
          var res=await sb.from('task_responses').insert(row);
          if(res && !res.error) saved=true;
        }catch(e){console.warn(e)}
        if(!saved){
          try{
            var nres=await sb.from('notifications').insert({
              to_username:'public',from_username:username,
              type:'task_comment',post_id:null,
              message:JSON.stringify({task_id:String(currentTaskId),username:username,body:body,media_url:(media_url&&String(media_url).indexOf('data:')!==0)?media_url:null,media_type:media_type,created_at:row.created_at}),
              read:false
            });
            if(nres && !nres.error) saved=true;
          }catch(e2){console.warn(e2)}
        }
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_comments')||'[]')||[];
        loc.unshift(row);
        localStorage.setItem('rs_task_comments',JSON.stringify(loc.slice(0,200)));
        saved=true;
      }catch(e){}
      if(!saved){window.__taskRespPublishing=false;toast('Could not save comment');return}
      toast('Comment posted');
      window.__taskRespPublishing=false;
      taskRespData=null;
      try{document.getElementById('task-resp-text').value='';document.getElementById('task-resp-file').value='';document.getElementById('task-resp-preview').innerHTML=''}catch(e){}
      openTaskDetail(currentTaskId);
    }

    async function adminCreateTask(){
      var title=(document.getElementById('admin-task-title').value||'').trim();
      var body=(document.getElementById('admin-task-body').value||'').trim();
      if(!title){toast('Title required');return}
      var image_url=null;
      var file=document.getElementById('admin-task-img').files[0];
      if(file&&sb){
        try{
          var path='tasks/'+Date.now()+'_'+file.name.replace(/[^a-z0-9.]/gi,'_');
          var up=await sb.storage.from('posts').upload(path,file,{upsert:false});
          if(!up.error){var pub=sb.storage.from('posts').getPublicUrl(path);image_url=pub.data.publicUrl}
        }catch(e){}
      } else if(file){
        image_url=await new Promise(function(resolve){var r=new FileReader();r.onload=function(){resolve(r.result)};r.readAsDataURL(file)});
      }
      var row={title:title,body:body,image_url:image_url,author:(currentUser&&currentUser.name)||'Master',is_custom:false,status:'active',pinned_until:null,created_at:new Date().toISOString()};
      if(sb){
        try{
          var res=await sb.from('tasks').insert(row);
          if(res.error)throw res.error;
        }catch(e){
          toast('DB error — saved locally');
          var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
          row.id=Date.now();
          loc.unshift(row);
          localStorage.setItem('rs_tasks',JSON.stringify(loc));
        }
      } else {
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
        row.id=Date.now();
        loc.unshift(row);
        localStorage.setItem('rs_tasks',JSON.stringify(loc));
      }
      document.getElementById('admin-task-title').value='';
      document.getElementById('admin-task-body').value='';
      document.getElementById('admin-task-img').value='';
      toast('Task published');
      loadAdminTaskPending();
    }

    async function loadAdminTaskPending(){
      var box=document.getElementById('admin-task-pending');
      if(!box)return;
      var pending=[], active=[];
      if(sb){
        try{
          var res=await sb.from('tasks').select('*').eq('status','pending').order('created_at',{ascending:false}).limit(20);
          pending=res.data||[];
        }catch(e){}
        try{
          var res2=await sb.from('tasks').select('*').eq('status','active').order('created_at',{ascending:false}).limit(80);
          active=res2.data||[];
        }catch(e){}
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]')||[];
        pending=pending.concat(loc.filter(function(x){return x.status==='pending'}));
        var act=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
        // merge local active not already in list
        act.forEach(function(t){
          if(!active.some(function(a){return String(a.id)===String(t.id)}))active.push(t);
        });
      }catch(e){}
      var html='';
      if(pending.length){
        html+='<div style="font-size:13px;margin:8px 0 6px;color:var(--orange)">Pending custom ($10)</div>'+pending.map(function(t){
          return '<div style="background:var(--bg);border-radius:10px;padding:10px;margin-bottom:8px"><strong>'+esc(t.title)+'</strong><div style="font-size:12px;color:var(--muted)">@'+esc(t.author||'')+' · ID '+t.id+'</div><p style="font-size:12px;margin:6px 0">'+esc((t.body||'').slice(0,100))+'</p><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" type="button" onclick="approveTask('+t.id+')">Approve 48h pin</button><button class="btn btn-danger btn-sm" type="button" onclick="rejectTask('+t.id+')">Reject</button><button class="btn btn-ghost btn-sm" type="button" onclick="deleteTask('+t.id+')">Delete</button></div></div>';
        }).join('');
      } else {
        html+='<div style="font-size:12px;color:var(--muted);margin-top:8px">No pending custom tasks</div>';
      }
      html+='<div style="font-size:13px;margin:14px 0 6px;color:var(--orange)">All active tasks</div>';
      if(!active.length){
        html+='<div style="font-size:12px;color:var(--muted)">No active tasks</div>';
      } else {
        html+=active.map(function(t){
          var pin=t.pinned_until&&new Date(t.pinned_until).getTime()>Date.now()?' · pinned':'';
          return '<div style="background:var(--bg);border-radius:10px;padding:10px;margin-bottom:8px;display:flex;gap:8px;align-items:flex-start">'+(t.image_url?'<img src="'+t.image_url+'" style="width:48px;height:48px;object-fit:cover;border-radius:8px;flex-shrink:0"/>':'')+'<div style="flex:1;min-width:0"><strong style="font-size:13px">'+esc(t.title)+'</strong><div style="font-size:11px;color:var(--muted)">@'+esc(t.author||'')+' · ID '+t.id+(t.is_custom?' · paid':' · admin')+pin+'</div><button class="btn btn-danger btn-sm" type="button" style="margin-top:6px" onclick="deleteTask('+t.id+')">Delete task</button></div></div>';
        }).join('');
      }
      box.innerHTML=html;
    }
    async function deleteTask(id){
      if(!confirm('Delete this task and its responses?'))return;
      if(sb){
        try{
          await sb.from('task_responses').delete().eq('task_id',id);
        }catch(e){}
        try{
          var res=await sb.from('tasks').delete().eq('id',id);
          if(res.error)throw res.error;
        }catch(e){console.warn(e);toast('DB delete failed');}
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]').filter(function(x){return String(x.id)!==String(id)});
        localStorage.setItem('rs_tasks',JSON.stringify(loc));
        var pend=JSON.parse(localStorage.getItem('rs_task_pending')||'[]').filter(function(x){return String(x.id)!==String(id)});
        localStorage.setItem('rs_task_pending',JSON.stringify(pend));
      }catch(e){}
      toast('Task deleted');
      loadAdminTaskPending();
      try{loadTasks()}catch(e){}
    }
    async function approveTask(id){
      var until=new Date(Date.now()+48*3600*1000).toISOString();
      if(sb){
        try{
          await sb.from('tasks').update({status:'active',pinned_until:until,is_custom:true}).eq('id',id);
        }catch(e){toast('Error');return}
      }
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]');
        var t=loc.find(function(x){return x.id===id});
        if(t){
          t.status='active';t.pinned_until=until;t.is_custom=true;
          loc=loc.filter(function(x){return x.id!==id});
          localStorage.setItem('rs_task_pending',JSON.stringify(loc));
          var act=JSON.parse(localStorage.getItem('rs_tasks')||'[]');
          act.unshift(t);
          localStorage.setItem('rs_tasks',JSON.stringify(act));
        }
      }catch(e){}
      toast('Approved — task pinned 48h');
      loadAdminTaskPending();
      try{loadTasks()}catch(e){}
    }

    async function rejectTask(id){
      if(sb){try{await sb.from('tasks').update({status:'rejected'}).eq('id',id)}catch(e){}}
      try{
        var loc=JSON.parse(localStorage.getItem('rs_task_pending')||'[]').filter(function(x){return x.id!==id});
        localStorage.setItem('rs_task_pending',JSON.stringify(loc));
      }catch(e){}
      toast('Rejected');
      loadAdminTaskPending();
    }


    
    var TG_HIDE_KEY='rs_tg_hide_v2';
    var TG_SOFT_KEY='rs_tg_soft_v2';
    var TG_SOFT_MS=30*24*60*60*1000; // "Maybe later" suppresses for 30 days across refreshes/navigation
    function tgPrefHidePermanent(){
      try{
        if(localStorage.getItem(TG_HIDE_KEY)==='1') return true;
        // Migrate legacy keys so returning users are not re-prompted after key renames.
        if(localStorage.getItem('rs_tg_hide')==='1' || localStorage.getItem('rs_tg_dont')==='1'){
          localStorage.setItem(TG_HIDE_KEY,'1');
          return true;
        }
      }catch(e){}
      return false;
    }
    function tgPrefSoftActive(){
      try{
        var t=Number(localStorage.getItem(TG_SOFT_KEY)||0)||0;
        if(t>0 && (Date.now()-t)<TG_SOFT_MS) return true;
      }catch(e){}
      return false;
    }
    function tgRememberHide(permanent){
      try{
        if(permanent){
          localStorage.setItem(TG_HIDE_KEY,'1');
          localStorage.removeItem(TG_SOFT_KEY);
        }else{
          localStorage.setItem(TG_SOFT_KEY,String(Date.now()));
        }
      }catch(e){}
    }
    function setupTelegramPopup(){
      var modal=document.getElementById('modal-tg');
      if(!modal)return;
      function closeTg(permanent){
        var dont=document.getElementById('tg-dont');
        var forever=!!permanent || !!(dont&&dont.checked);
        tgRememberHide(forever);
        modal.classList.remove('show');
        // Independent group invite starts after the channel invitation is closed.
        try{onTelegramChannelClosed()}catch(e){}
      }
      var join=document.getElementById('tg-join');
      if(join)join.onclick=function(){tgRememberHide(true)};
      var dx=document.getElementById('tg-close-x');
      if(dx)dx.onclick=function(){closeTg(false)};
      var dis=document.getElementById('tg-dismiss');
      if(dis)dis.onclick=function(){closeTg(false)};
      // Backdrop tap closes without re-prompting every refresh.
      if(!modal._tgBgBound){
        modal._tgBgBound=1;
        modal.addEventListener('click',function(ev){
          if(ev.target===modal) closeTg(false);
        });
      }
    }
    function maybeShowTelegram(){
      // Never show on SPA section switches — only enterSite calls this once per page life.
      if(window.__rs_recovery || window.__rs_recovery_ui_ready) return;
      if(window.__tgShownThisLife) return;
      if(tgPrefHidePermanent() || tgPrefSoftActive()) return;
      var modal=document.getElementById('modal-tg');
      if(!modal)return;
      if(modal.classList.contains('show'))return;
      window.__tgShownThisLife=true;
      modal.classList.add('show');
    }
    window.maybeShowTelegram=maybeShowTelegram;
    window.setupTelegramPopup=setupTelegramPopup;
    window.tgPrefHidePermanent=tgPrefHidePermanent;

    /* —— Official RUINEXPOSE Telegram GROUP invitation (separate from channel) —— */
    var TG_GROUP_HIDE_KEY='rs_tg_group_hide_v1';
    function tgGroupFirstMs(){return (window.__TG_GROUP_FIRST_MS>0)?Number(window.__TG_GROUP_FIRST_MS):60000}
    function tgGroupRetryMs(){return (window.__TG_GROUP_RETRY_MS>0)?Number(window.__TG_GROUP_RETRY_MS):300000}
    function tgGroupPrefHidePermanent(){
      try{return localStorage.getItem(TG_GROUP_HIDE_KEY)==='1'}catch(e){return false}
    }
    function tgGroupRememberHidePermanent(){
      try{localStorage.setItem(TG_GROUP_HIDE_KEY,'1')}catch(e){}
    }
    function tgGroupChannelVisible(){
      var m=document.getElementById('modal-tg');
      return !!(m&&m.classList.contains('show'));
    }
    function tgGroupVisible(){
      var m=document.getElementById('modal-tg-group');
      return !!(m&&(m.classList.contains('show')||m.classList.contains('hiding')));
    }
    function tgGroupPageActive(){
      try{
        if(document.hidden) return false;
        if(typeof document.visibilityState==='string' && document.visibilityState==='hidden') return false;
      }catch(e){}
      return true;
    }
    function tgGroupNeededMs(){
      var n=Number(window.__tgGroupDismissCount||0)||0;
      return n<=0 ? tgGroupFirstMs() : tgGroupRetryMs();
    }
    function stopTgGroupWatch(){
      if(window.__tgGroupTickTimer){
        try{clearInterval(window.__tgGroupTickTimer)}catch(e){}
        window.__tgGroupTickTimer=null;
      }
      window.__tgGroupLastTick=0;
    }
    function closeTgGroupModal(opts){
      opts=opts||{};
      var modal=document.getElementById('modal-tg-group');
      if(!modal)return;
      if(!modal.classList.contains('show')&&!modal.classList.contains('hiding'))return;
      modal.setAttribute('aria-hidden','true');
      modal.classList.remove('show');
      modal.classList.add('hiding');
      // Never let the fade-out layer keep eating taps (esp. if animation is skipped).
      try{modal.style.pointerEvents='none'}catch(ePe){}
      setTimeout(function(){
        modal.classList.remove('hiding');
        try{modal.style.pointerEvents=''}catch(e2){}
      },240);
      if(opts.permanent){
        tgGroupRememberHidePermanent();
        window.__tgGroupDismissCount=2;
        stopTgGroupWatch();
        window.__tgGroupWatchStarted=false;
        return;
      }
      // Soft dismiss: session counter. One retry after 5 min active, then never again this page life.
      window.__tgGroupDismissCount=(Number(window.__tgGroupDismissCount||0)||0)+1;
      window.__tgGroupActiveMs=0;
      window.__tgGroupLastTick=0;
      if(window.__tgGroupDismissCount>=2){
        stopTgGroupWatch();
        window.__tgGroupWatchStarted=false;
        return;
      }
      // Keep watching for the 5-minute active-browsing retry.
      if(!window.__tgGroupTickTimer) startTgGroupActiveWatch(true);
    }
    function showTgGroupModal(){
      if(window.__rs_recovery || window.__rs_recovery_ui_ready) return;
      if(tgGroupPrefHidePermanent()) return;
      if((Number(window.__tgGroupDismissCount||0)||0)>=2) return;
      if(tgGroupChannelVisible()) return; // never overlap channel invitation
      if(tgGroupVisible()) return;
      var modal=document.getElementById('modal-tg-group');
      if(!modal)return;
      modal.classList.remove('hiding');
      modal.classList.add('show');
      modal.setAttribute('aria-hidden','false');
      // opacity:1 + pointer-events come from CSS .show — reset any inline none from close.
      try{modal.style.pointerEvents='';modal.style.opacity=''}catch(ePe){}
      window.__tgGroupActiveMs=0;
      window.__tgGroupLastTick=0;
    }
    function tgGroupTick(){
      if(tgGroupPrefHidePermanent()){stopTgGroupWatch();return}
      if((Number(window.__tgGroupDismissCount||0)||0)>=2){stopTgGroupWatch();return}
      var now=Date.now();
      var last=Number(window.__tgGroupLastTick||0)||0;
      // Pause while tab inactive, or while either invitation is on screen.
      var counting=tgGroupPageActive() && !tgGroupChannelVisible() && !tgGroupVisible();
      if(counting && last>0){
        var delta=now-last;
        if(delta>0 && delta<5000) window.__tgGroupActiveMs=(Number(window.__tgGroupActiveMs||0)||0)+delta;
      }
      window.__tgGroupLastTick=now;
      if(!counting) return;
      if((Number(window.__tgGroupActiveMs||0)||0)>=tgGroupNeededMs()){
        showTgGroupModal();
      }
    }
    function startTgGroupActiveWatch(resumeOnly){
      if(tgGroupPrefHidePermanent()) return;
      if((Number(window.__tgGroupDismissCount||0)||0)>=2) return;
      if(!resumeOnly){
        if(window.__tgGroupWatchStarted) return;
        window.__tgGroupWatchStarted=true;
        window.__tgGroupDismissCount=Number(window.__tgGroupDismissCount||0)||0;
        window.__tgGroupActiveMs=0;
      }else if(!window.__tgGroupWatchStarted){
        window.__tgGroupWatchStarted=true;
      }
      window.__tgGroupLastTick=Date.now();
      if(window.__tgGroupTickTimer) return;
      window.__tgGroupTickTimer=setInterval(function(){try{tgGroupTick()}catch(e){}},250);
    }
    function onTelegramChannelClosed(){
      // Channel closed → begin 1 minute active-browsing countdown for the group invite.
      startTgGroupActiveWatch(false);
    }
    function armTgGroupAfterChannelDecision(){
      // If channel never appeared (prefs / already shown), start the group timer now.
      if(tgGroupChannelVisible()){
        window.__tgGroupWaitChannelClose=true;
        return;
      }
      startTgGroupActiveWatch(false);
    }
    function setupTgGroupPopup(){
      var modal=document.getElementById('modal-tg-group');
      if(!modal||modal._tgGroupBound) return;
      modal._tgGroupBound=1;
      var dx=document.getElementById('tg-group-close-x');
      if(dx)dx.onclick=function(){closeTgGroupModal({permanent:false})};
      var join=document.getElementById('tg-group-join');
      if(join)join.addEventListener('click',function(){
        closeTgGroupModal({permanent:true});
      });
      modal.addEventListener('click',function(ev){
        if(ev.target===modal) closeTgGroupModal({permanent:false});
      });
      if(!window.__tgGroupVisBound){
        window.__tgGroupVisBound=1;
        document.addEventListener('visibilitychange',function(){
          // Reset tick anchor so hidden time is never credited.
          window.__tgGroupLastTick=Date.now();
        });
      }
    }
    window.setupTgGroupPopup=setupTgGroupPopup;
    window.startTgGroupActiveWatch=startTgGroupActiveWatch;
    window.armTgGroupAfterChannelDecision=armTgGroupAfterChannelDecision;
    window.onTelegramChannelClosed=onTelegramChannelClosed;
    window.tgGroupPrefHidePermanent=tgGroupPrefHidePermanent;
    window.showTgGroupModal=showTgGroupModal;
    window.closeTgGroupModal=closeTgGroupModal;
    window.tgGroupTick=tgGroupTick;


    function getProfileShareUrl(username){
      username=username||((currentUser&&currentUser.name)||'');
      return location.origin+location.pathname+'#profile-'+encodeURIComponent(username);
    }
    async function shareProfile(){
      var username=(currentUser&&currentUser.name)||'';
      if(!username){toast('Profile unavailable');return}
      var url=getProfileShareUrl(username);
      var data={title:'@'+username+' is on RuiningSubs',text:'@'+username+' is public on RuiningSubs. Open the profile before they hide it.\n'+url,url:url};
      try{
        if(navigator.share){
          await navigator.share(data);
          return;
        }
      }catch(e){
        if(e&&e.name==='AbortError')return;
      }
      try{
        if(navigator.clipboard&&window.isSecureContext){
          await navigator.clipboard.writeText(url);
          toast('Profile link copied');
          return;
        }
      }catch(e){}
      try{
        var ta=document.createElement('textarea');
        ta.value=url;ta.style.position='fixed';ta.style.opacity='0';
        document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();
        toast('Profile link copied');
      }catch(e){toast('Copy the profile URL from the browser')}
    }

    function bindBottomNav(){
      function applyNav(target){
        if(!target)return;
        var now=Date.now();
        if(window.__navStamp && now-window.__navStamp<280 && window.__navLast===target)return;
        window.__navStamp=now;
        window.__navLast=target;
        try{
          if(target==='post'){
            if(document.body.classList.contains('gt-on') || (typeof currentRouteSlug==='function' && currentRouteSlug()==='goontok')){
              if(typeof openVideoComposer==='function') openVideoComposer();
              return;
            }
            // Pending game proof always opens Wall composer — never timed Exposure.
            try{
              restorePendingGameComposer();
              if(window.__pendingComposerPrefill || window.__pendingGamePublish || window.__activeGameTaskId){
                if(typeof forceWallProofComposer==='function'){ forceWallProofComposer(); return; }
                if(typeof openNormalPostComposer==='function'){ openNormalPostComposer(); return; }
              }
            }catch(e){}
            // Context-aware: Wall → permanent composer; Extend/elsewhere → timed exposure.
            try{
              var act=document.querySelector('.panel.active');
              var pid=act&&act.id||'';
              if(pid==='panel-wall'||pid==='panel-explore'||pid==='panel-roulette'||pid==='panel-dice'||pid==='panel-challenges'||pid==='panel-games'){
                if(typeof openNormalPostComposer==='function'){ openNormalPostComposer(); return; }
              }
            }catch(e){}
            try{openExtendPostComposer()}catch(e){try{setExposurePostMode()}catch(e2){}}
          }
          if(target==='goontok'){openGoonTok();return;}
          if(target==='feed'){
            var tab='extended';
            try{tab=localStorage.getItem('rs_feed_tab')||'extended'}catch(e){}
            if(tab==='all'){openFeedAllPosts();return;}
            openFeedExtended();
            return;
          }
          if(target==='wall'){openFeedAllPosts();return;}
          showPanel(target);
        }catch(err){console.warn(err)}
      }
      window.applyNav=applyNav;
      if(window.__bottomNavBound)return;
      window.__bottomNavBound=true;
      document.querySelectorAll('.nav-row [data-p]').forEach(function(btn){
        var navSx=0,navSy=0,navMoved=false;
        btn.addEventListener('pointerdown',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          navSx=e.clientX||0;navSy=e.clientY||0;navMoved=false;
          // Bottom nav must never inherit a stuck global scroll latch from login keyboard dismiss.
          try{if(typeof rsGestureClear==='function') rsGestureClear()}catch(eClr){}
        },{passive:true});
        btn.addEventListener('pointermove',function(e){
          if(Math.abs((e.clientX||0)-navSx)>18||Math.abs((e.clientY||0)-navSy)>18) navMoved=true;
        },{passive:true});
        btn.addEventListener('pointerup',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          // Only the local latch — global rsTapWasScroll used to swallow every nav tap after auth.
          if(navMoved) return;
          e.preventDefault();
          e.stopPropagation();
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel){}
          applyNav(btn.getAttribute('data-p'));
        },true);
        btn.addEventListener('click',function(e){
          if(navMoved){
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          e.preventDefault();
          try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRel){}
          applyNav(btn.getAttribute('data-p'));
        },true);
      });
      // No document-level touchend → nav. It converted scroll lifts into nav jumps.
    }
    window.bindBottomNav=bindBottomNav;
    function setupUI(){
      // Bind bottom nav first so a later setup error cannot leave the app unnavigable.
      try{bindBottomNav()}catch(e){console.warn('bindBottomNav',e)}
      try{setupFeedModeTabs()}catch(e){}
      try{setupWallTopicsUi()}catch(e){}
      try{setupTelegramPopup()}catch(e){}
      try{setupTgGroupPopup()}catch(e){}
      try{setupTaskUI()}catch(e){console.warn(e)}
      var bshare=document.getElementById('btn-share-profile');if(bshare)bshare.onclick=shareProfile;
      var bp=document.getElementById('btn-open-premium');if(bp)bp.remove();
      var bgp=document.getElementById('btn-go-public');if(bgp)bgp.onclick=function(){try{openExtendPostComposer()}catch(e){setExposurePostMode();showPanel('post')}};
      
      var bf=document.getElementById('btn-follow');if(bf)bf.onclick=toggleFollow;
      var bm=document.getElementById('btn-msg-user');if(bm)bm.onclick=function(){openChat(viewingUser||null)};
      var clist=document.getElementById('conv-list');
      if(clist&&!clist._bound){
        clist._bound=1;
        clist.addEventListener('click',function(e){
          var row=e.target.closest?e.target.closest('.wa-row'):null;
          if(!row)return;
          var u=row.getAttribute('data-user');
          if(u){e.preventDefault();openChat(u)}
        },true);
      }
      var bcb=document.getElementById('btn-chat-back');if(bcb)bcb.onclick=function(){
        chatWith=null;
        window.__chatLoadWho=null;
        window.__chatLoadTok=(window.__chatLoadTok||0)+1;
        try{clearChatWatchdog()}catch(e){}
        try{stopDmRealtime()}catch(e){}
        document.getElementById('chat-view').style.display='none';
        document.getElementById('conv-list').style.display='block';
        var gb=document.getElementById('global-chat-box');if(gb)gb.style.display='none';
        var ob=document.getElementById('btn-open-ruined');if(ob)ob.style.display='block';
        var box=document.getElementById('chat-msgs');if(box){box.removeAttribute('data-who');box.innerHTML=''}
        loadConversations();
      };
      var bms=document.getElementById('btn-msg-send');if(bms)bms.onclick=sendMessage;
      var bgs=document.getElementById('btn-global-send');if(bgs)bgs.onclick=sendGlobalChat;
      var bds=document.getElementById('btn-dom-send');if(bds)bds.onclick=sendDomChat;
      var bdu=document.getElementById('btn-dom-unlock');if(bdu)bdu.onclick=unlockDomTribute;
      var bdst=document.getElementById('btn-dom-staff');if(bdst)bdst.onclick=openDomStaff;
      var bdb=document.getElementById('btn-dom-chat-back');if(bdb)bdb.onclick=function(){
        if(staffDomId && staffTicket){
          staffTicket='';
          var chat=document.getElementById('dom-chat-view');
          var staff=document.getElementById('dom-staff-view');
          if(chat)chat.style.display='none';
          if(staff)staff.style.display='block';
          loadDomChat();
          return;
        }
        activeDomId='';staffDomId='';staffTicket='';openVerifiedDoms();
      };
      var din=document.getElementById('dom-chat-in');
      if(din)din.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();sendDomChat();}});
      var gin=document.getElementById('global-chat-in');
      if(gin)gin.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();sendGlobalChat();}});
      var mti=document.getElementById('msg-text');if(mti)mti.addEventListener('keydown',function(e){if(e.key==='Enter')sendMessage()});
      var bmp=document.getElementById('btn-msg-photo');if(bmp)bmp.style.display='none';
      var mpi=document.getElementById('msg-photo');if(mpi)mpi.onchange=function(e){
        var f=e.target.files[0];if(!f)return;if(f.size>1.2*1024*1024){toast('Max 1.2MB');return}
        var r=new FileReader();r.onload=function(ev){msgPhoto=ev.target.result;document.getElementById('msg-photo-name').textContent='Photo attached'};r.readAsDataURL(f);
      };
      var bs=document.getElementById('btn-search');if(bs)bs.onclick=doSearch;
      var bsc=document.getElementById('btn-search-clear');if(bsc)bsc.onclick=clearExploreSearch;
      var sq=document.getElementById('search-q');if(sq)sq.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();doSearch()}});
      var _pt=document.getElementById('btn-profile-top');if(_pt)_pt.onclick=function(){forceTop();showPanel('profile');setTimeout(forceTop,50)};
      var _lg=document.getElementById('btn-home-logo');if(_lg)_lg.onclick=goHome;
      function tapOnce(el, fn){
        if(!el)return;
        var lock=0, sx=0, sy=0, moved=false;
        el.addEventListener('touchstart', function(ev){
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t)return;
          sx=t.clientX; sy=t.clientY; moved=false;
        }, {passive:true});
        el.addEventListener('touchmove', function(ev){
          var t=ev.changedTouches&&ev.changedTouches[0];
          if(!t)return;
          if(Math.abs(t.clientX-sx)>12||Math.abs(t.clientY-sy)>12) moved=true;
        }, {passive:true});
        function fire(ev){
          if(moved || (typeof rsTapWasScroll==='function' && rsTapWasScroll())) return;
          var now=Date.now();
          if(now-lock<350)return;
          lock=now;
          try{if(ev)ev.preventDefault()}catch(e){}
          fn(ev);
        }
        el.addEventListener('touchend', fire, {passive:false});
        el.addEventListener('click', fire);
      }
      tapOnce(document.getElementById('btn-notifs'), function(){
        forceTop();
        showPanel('notifs');
        try{clearNotifBadgeNow()}catch(e){}
        loadNotifs().then(function(){try{markNotifsRead()}catch(e){}});
        setTimeout(forceTop,50);
      });
      tapOnce(document.getElementById('btn-hdr-msg'), function(){
        try{clearMsgBadgeNow()}catch(e){}
        try{markMessagesRead(null)}catch(e){}
        showPanel('messages');
      });
      tapOnce(document.getElementById('btn-hdr-profile'), function(){showPanel('profile')});
      tapOnce(document.getElementById('btn-side-menu'), function(){openSideMenu()});
      document.getElementById('btn-back').onclick=function(){
        var dest=window.__detailFrom||'feed';
        window.__detailFrom=null;
        currentDetailId=null;
        try{sessionStorage.removeItem('rs_open_post')}catch(e){}
        try{if(typeof restoreDefaultSeoMeta==='function')restoreDefaultSeoMeta()}catch(e){}
        try{
          var path=sectionPathFor(dest==='detail'?'extend':dest);
          history.replaceState({panel:dest==='detail'?'feed':dest},'',path);
        }catch(e){}
        showPanel(dest==='detail'?'feed':dest,{fromDetail:true,keepScroll:true});
        if(dest==='goontok'){
          try{setTimeout(function(){restoreGoonTokScroll()}, 30)}catch(e){}
          try{setTimeout(function(){restoreGoonTokScroll()}, 160)}catch(e){}
        }
      };
      document.getElementById('btn-user-back').onclick=function(){
        var dest=window.__userFrom||'explore';
        window.__userFrom=null;
        if(dest==='user'||dest==='detail') dest='explore';
        showPanel(dest,{keepScroll:true});
      };
      document.getElementById('btn-publish').onclick=createPost;
      document.getElementById('media-upload').onclick=function(){document.getElementById('photo-input').click()};
      document.getElementById('photo-input').onchange=handlePhoto;
      function cancelExtendModal(){
        var id=String(currentExtendPostId||'');
        var post=null;
        try{post=id&&typeof findPostAnywhere==='function'?findPostAnywhere(id):null}catch(e){}
        closeModals();
        // Never leave a stuck Extending… if the user said No.
        if(id && !getLocalExtendCooldown(id)){
          try{restoreExtendButtons(id, post)}catch(e){}
        }
      }
      document.getElementById('btn-cancel-ext').onclick=cancelExtendModal;
      var extX=document.getElementById('btn-extend-x');
      if(extX) extX.onclick=cancelExtendModal;
      var extC=document.getElementById('btn-confirm-ext');
      if(extC && !extC._fast){
        extC._fast=1;
        // Instant Yes: hide modal on pointerdown (before paint) — never wait on click/network.
        function onYesExtend(e){
          try{e.preventDefault();e.stopPropagation()}catch(err){}
          if(window.__extYesTap && Date.now()-window.__extYesTap<500) return;
          window.__extYesTap=Date.now();
          window.__blockFeedTap=Date.now()+400;
          try{
            var m=document.getElementById('extend-modal');
            if(m){m.classList.remove('show');m.style.display='none'}
          }catch(err2){}
          try{confirmExtend()}catch(err3){console.warn(err3)}
        }
        extC.addEventListener('pointerdown', onYesExtend, {passive:false});
        extC.onclick=onYesExtend;
      }
      document.getElementById('btn-cancel-rm').onclick=closeModals;
      var btnCancelPin=document.getElementById('btn-cancel-pin');
      if(btnCancelPin) btnCancelPin.onclick=closeModals;
      var pinMod=document.getElementById('pin-modal');
      if(pinMod) pinMod.onclick=function(e){if(e.target===pinMod)closeModals()};
      var bdc=document.getElementById('btn-donate-close'); if(bdc)bdc.onclick=closeModals;
      var dmod=document.getElementById('donate-modal');
      if(dmod)dmod.onclick=function(e){if(e.target===dmod)closeModals()};
      var brp=document.getElementById('btn-remove-paid');if(brp)brp.onclick=confirmRemovePaid;
      var lo=document.getElementById('btn-logout');
      if(lo)lo.onclick=function(){ try{doLogout()}catch(e){console.warn(e)} };
      document.getElementById('btn-admin-back').onclick=function(){
        showPanel('feed');
      };
      var balo=document.getElementById('btn-admin-logout');
      if(balo)balo.onclick=function(){
        clearAdminSession();
        toast('Admin logged out');
        openAdminRoute({keepScroll:true});
      };
      var bau=document.getElementById('btn-admin-unlock');
      if(bau)bau.onclick=async function(){
        var v=((document.getElementById('admin-pass-input')||{}).value||'').trim();
        if(!v){toast('Enter admin password');return}
        if(!adminGateOpen()){toast('Open /admin to sign in');return}
        bau.disabled=true;
        try{
          try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
          await cfAdminLogin(v);
          try{document.getElementById('admin-pass-input').value=''}catch(e){}
          var lock=document.getElementById('admin-lock');
          var body=document.getElementById('admin-body');
          var loBtn=document.getElementById('btn-admin-logout');
          if(lock)lock.style.display='none';
          if(body)body.style.display='block';
          if(loBtn)loBtn.style.display='inline-flex';
          toast('Admin unlocked');
          try{purgeBlockedPins()}catch(e){}
          try{setupAdminSections()}catch(e){}
          renderAdmin();
        }catch(e){
          console.error('Cloudflare admin login',e);
          clearAdminSession();
          try{sessionStorage.setItem('rs_admin_gate','1')}catch(e2){}
          toast((e&&e.message)||'Wrong password or admin login failed');
        }
        bau.disabled=false;
      };
      var api=document.getElementById('admin-pass-input');
      if(api)api.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();if(bau)bau.click()}});
      var aus=document.getElementById('admin-user-search');
      if(aus)aus.addEventListener('input',function(){
        clearTimeout(window.__adminUsersSearchT);
        window.__adminUsersSearchT=setTimeout(function(){try{loadAdminUsers(1)}catch(e){}},280);
      });
      document.getElementById('tab-login').onclick=function(){showAuth('login')};
      document.getElementById('tab-register').onclick=function(){showAuth('register')};
      document.getElementById('btn-forgot').onclick=function(){
        var le=document.getElementById('login-email');
        var fe=document.getElementById('forgot-email');
        if(le&&fe&&le.value)fe.value=le.value;
        showAuth('forgot');
      };
      document.getElementById('btn-back-login').onclick=function(){showAuth('login')};
      document.getElementById('btn-login').onclick=doLogin;
      document.getElementById('btn-register').onclick=doRegister;
      var brs=document.getElementById('btn-reset'); if(brs) brs.onclick=doForgot;
      var bsp=document.getElementById('btn-save-pass'); if(bsp)bsp.onclick=doSaveNewPassword;
      try{bindPasswordToggles()}catch(ePw){}
      var bcp=document.getElementById('btn-cancel-pass'); if(bcp)bcp.onclick=function(){
        clearRecoveryModeFlags();
        showAuth('login');
        try{syncAuthShell()}catch(e){}
      };
      var brr=document.getElementById('btn-recovery-resend'); if(brr)brr.onclick=function(){
        clearRecoveryModeFlags();
        showAuth('forgot');
        setAuthStatus('Enter your email to receive a new reset link');
        setRecoverySessionStatus('','ok');
        try{syncAuthShell()}catch(e){}
      };
      var bep=document.getElementById('btn-edit-profile'); if(bep) bep.onclick=function(){
        openEditProfileModal();
      };
      document.getElementById('avatar-upload').onclick=function(){document.getElementById('avatar-input').click()};
      function openBannerPicker(){
        if(!isRegistered()){toast('Login to change cover');try{showAuth('login')}catch(e){}return;}
        openEditProfileModal({pick:'banner'});
      }
      var buEl=document.getElementById('banner-upload');
      if(buEl) buEl.onclick=openBannerPicker;
      var bEdit=document.getElementById('btn-banner-edit');
      if(bEdit) bEdit.onclick=openBannerPicker;
      var pen=document.getElementById('btn-av-pencil');
      if(pen)pen.onclick=function(){
        if(!isRegistered()){toast('Login to change photo');try{showAuth('login')}catch(e){}return;}
        openEditProfileModal({pick:'avatar'});
      };
      var bCloseEdit=document.getElementById('btn-close-edit-profile');
      if(bCloseEdit) bCloseEdit.onclick=function(){closeEditProfileModal()};
      var editModalBg=document.getElementById('edit-profile-modal');
      if(editModalBg) editModalBg.addEventListener('click',function(ev){
        if(ev.target===editModalBg) closeEditProfileModal();
      });
      var euCheck=document.getElementById('edit-username');
      if(euCheck){
        var unTimer=null;
        euCheck.addEventListener('input',function(){
          clearTimeout(unTimer);
          unTimer=setTimeout(function(){checkUsernameAvailabilityUI()},350);
        });
      }
      document.getElementById('avatar-input').onchange=function(e){
        var f=e.target.files[0];if(!f)return;
        if(f.size>3500000){toast('Max 3.5MB');return}
        if(!f.type||f.type.indexOf('image')!==0){toast('Image only');return}
        var r=new FileReader();
        r.onload=function(ev){
          var img=new Image();
          img.onload=function(){
            try{
              var max=1000,w=img.width,h=img.height;
              if(w>max||h>max){var s=Math.min(max/w,max/h);w=Math.round(w*s);h=Math.round(h*s)}
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(img,0,0,w,h);
              avatarData=c.toDataURL('image/jpeg',0.78);
              toast('Photo ready — tap Save profile');
            }catch(err){avatarData=ev.target.result;toast('Photo ready — tap Save profile')}
          };
          img.onerror=function(){toast('Invalid image')};
          img.src=ev.target.result;
        };
        r.readAsDataURL(f);
      };
      var bannerInp=document.getElementById('banner-input');
      if(bannerInp) bannerInp.onchange=function(e){
        var f=e.target.files[0];if(!f)return;
        if(f.size>4500000){toast('Max 4.5MB');return}
        if(!f.type||f.type.indexOf('image')!==0){toast('Image only');return}
        var r=new FileReader();
        r.onload=function(ev){
          var img=new Image();
          img.onload=function(){
            try{
              var maxW=1600,maxH=900,w=img.width,h=img.height;
              var s=Math.min(1, maxW/w, maxH/h);
              w=Math.round(w*s); h=Math.round(h*s);
              var c=document.createElement('canvas');c.width=w;c.height=h;
              c.getContext('2d').drawImage(img,0,0,w,h);
              bannerData=c.toDataURL('image/jpeg',0.82);
              try{paintProfileBanner('profile-banner', bannerData)}catch(eP){}
              var bu2=document.getElementById('banner-upload');
              if(bu2) bu2.textContent='Cover ready — tap Save profile';
              toast('Cover ready — tap Save profile');
            }catch(err){bannerData=ev.target.result;toast('Cover ready — tap Save profile')}
          };
          img.onerror=function(){toast('Invalid image')};
          img.src=ev.target.result;
        };
        r.readAsDataURL(f);
      };
      var bspProf=document.getElementById('btn-save-profile'); if(bspProf) bspProf.onclick=saveProfile;
      var bmr=document.getElementById('btn-mark-read'); if(bmr) bmr.onclick=markNotifsRead;
      try{bindBottomNav()}catch(e){}
      function setFeedFilter(f, tabEl){
        f=String(f||'new');
        if(f==='ending'||f==='soon')f='ending';
        var now=Date.now();
        if(window.__filterStamp && now-window.__filterStamp<220 && window.__filterLast===f)return;
        window.__filterStamp=now;
        window.__filterLast=f;
        currentFilter=f;
        document.querySelectorAll('#panel-feed .tab').forEach(function(x){
          x.classList.toggle('active', x===tabEl || x.getAttribute('data-f')===f);
        });
        try{renderPosts()}catch(e){}
      }
      window.setFeedFilter=setFeedFilter;
      document.querySelectorAll('#panel-feed .tab').forEach(function(t){
        function go(e){
          if(e){try{e.preventDefault();e.stopPropagation()}catch(err){}}
          setFeedFilter(t.getAttribute('data-f'), t);
        }
        t.addEventListener('pointerup',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          go(e);
        },true);
        t.addEventListener('click',go,true);
      });
      // Gender chips stay always visible — bound in setupGenderPickers / setFeedGenderFilter.
      try{setupGenderPickers();syncFeedGenderUi()}catch(e){}
      document.querySelectorAll('#create-dur .dur-btn').forEach(function(b){b.onclick=function(){document.querySelectorAll('#create-dur .dur-btn').forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');selectedCreateMin=parseInt(b.getAttribute('data-m'),10)}});
      document.querySelectorAll('#ext-dur .dur-btn').forEach(function(b){b.onclick=function(){document.querySelectorAll('#ext-dur .dur-btn').forEach(function(x){x.classList.remove('sel')});b.classList.add('sel');selectedExtendAmount=parseInt(b.getAttribute('data-m'),10)}});
      document.querySelectorAll('#create-del-tier .del-tier-btn').forEach(function(b){
        b.onclick=function(){setSelectedDeletionTier(b.getAttribute('data-tier')||'deletable')};
      });
      try{setSelectedDeletionTier(selectedDeletionTier||'deletable')}catch(e){}
      document.querySelectorAll('.modal-bg').forEach(function(m){
        m.onclick=function(e){
          if(e.target!==m) return;
          // Chrome synthesizes a click on the new overlay after Extend pointerup —
          // never treat that ghost hit as an intentional backdrop dismiss.
          if(window.__suppressModalClose && Date.now()<window.__suppressModalClose) return;
          if(m.id==='extend-modal' && window.__suppressDetailOpen && Date.now()<window.__suppressDetailOpen) return;
          closeModals();
        };
      });
    }
    
    function renderTrendingTags(){
      // Trending Topics chips live in explore-topics-panel (top 6 real terms).
      try{renderExploreCommunities()}catch(e){}
    }
    function openExploreTrending(){
      try{showPanel('explore')}catch(e){}
      try{renderExploreCommunities()}catch(e){}
      // Also surface high-engagement publications in search results area.
      try{
        var pool=(typeof publicationPoolForTopics==='function'?publicationPoolForTopics():(posts||[])).slice();
        pool.sort(function(a,b){
          if(typeof wallInteractionScore==='function'){
            var ib=wallInteractionScore(b), ia=wallInteractionScore(a);
            if(ib!==ia) return ib-ia;
          }
          return (Number(b.created)||0)-(Number(a.created)||0);
        });
        var top=pool.slice(0,12);
        var results=document.getElementById('search-results');
        if(results && top.length){
          results.style.display='block';
          results.innerHTML='<div class="explore-search-head"><span>Trending publications</span><button type="button" class="btn btn-ghost btn-sm" onclick="clearExploreSearch()">Clear</button></div>'
            +'<div class="user-posts-grid">'+top.map(function(p){return postCardHtml(p,true)}).join('')+'</div>';
          try{setExploreBrowseHidden(true)}catch(e){}
          try{setExploreSearchClearVisible(true)}catch(e){}
          try{scrollToExploreResults()}catch(e){}
        }
      }catch(e){}
    }
    window.openExploreTrending=openExploreTrending;

    function setExploreSearchClearVisible(on){
      var clr=document.getElementById('btn-search-clear');
      if(clr) clr.style.display=on?'inline-flex':'none';
    }
    function setExploreBrowseHidden(on){
      var browse=document.getElementById('explore-browse');
      if(browse) browse.style.display=on?'none':'';
    }
    function scrollToExploreResults(){
      var box=document.getElementById('search-results');
      if(!box)return;
      try{
        // Keep results above the fixed bottom nav on iPhone/Android.
        var nav=document.querySelector('.bottom-nav');
        var pad=(nav&&nav.offsetHeight)?(nav.offsetHeight+12):96;
        var top=box.getBoundingClientRect().top+(window.pageYOffset||document.documentElement.scrollTop||0)-12;
        var se=document.scrollingElement||document.documentElement;
        if(se&&typeof se.scrollTo==='function') se.scrollTo({top:Math.max(0,top),behavior:'smooth'});
        else box.scrollIntoView({behavior:'smooth',block:'start'});
        box.style.paddingBottom=pad+'px';
      }catch(e){
        try{box.scrollIntoView({behavior:'smooth',block:'start'})}catch(e2){}
      }
    }
    function clearExploreSearch(){
      var inp=document.getElementById('search-q');
      if(inp) inp.value='';
      var box=document.getElementById('search-results');
      if(box){box.style.display='none';box.innerHTML=''}
      setExploreSearchClearVisible(false);
      setExploreBrowseHidden(false);
      try{normalFeedQuery='';renderNormalFeed()}catch(e){}
      try{
        if(typeof refreshExploreMapPreview==='function') refreshExploreMapPreview();
      }catch(e){}
      try{
        var se=document.scrollingElement||document.documentElement;
        if(se&&typeof se.scrollTo==='function') se.scrollTo({top:0,behavior:'smooth'});
        else window.scrollTo(0,0);
      }catch(e){}
    }
    window.clearExploreSearch=clearExploreSearch;

    async function doSearch(){
      var q=(document.getElementById('search-q').value||'').trim();
      var box=document.getElementById('search-results');
      if(!box)return;
      if(!q){
        clearExploreSearch();
        return;
      }
      box.style.display='block';
      setExploreSearchClearVisible(true);
      setExploreBrowseHidden(true);
      var isTag=q.charAt(0)==='#';
      var term=q.replace(/^#/,'').toLowerCase().replace(/^@/,'');
      if(!term){
        box.innerHTML='<div class="explore-search-head"><span>Search</span></div><div class="explore-search-empty">Search accounts, words or #tags</div>';
        scrollToExploreResults();
        return;
      }
      box.innerHTML='<div class="explore-search-head"><span>Searching…</span></div>';
      scrollToExploreResults();

      // --- Accounts ---
      var accounts=[];
      var seen={};
      function addAcc(name, row){
        if(!name||name.indexOf('Anon_')===0)return;
        var key=String(name).toLowerCase();
        if(seen[key])return;
        if(key.indexOf(term)<0 && !(row&&row.bio&&String(row.bio).toLowerCase().indexOf(term)>=0))return;
        seen[key]=true;
        accounts.push({name:name,row:row||profileCache[name]||null});
      }
      // from posts authors
      posts.forEach(function(p){if(p.user)addAcc(p.user,profileCache[p.user])});
      // from profile cache
      Object.keys(profileCache||{}).forEach(function(n){addAcc(n,profileCache[n])});
      // from supabase
      if(sb&&!isTag){
        try{
          var r=await sb.from('profiles').select('username,avatar_url,bio,twitter,telegram,link').ilike('username','%'+term+'%').limit(20);
          if(r.error)r=await sb.from('profiles').select('username,avatar_url,bio').ilike('username','%'+term+'%').limit(20);
          (r.data||[]).forEach(function(row){addAcc(row.username,row);if(row.username)profileCache[row.username]=row});
        }catch(e){}
      }
      accounts=accounts.filter(function(a){return String(a.name).toLowerCase().indexOf(term)>=0}).slice(0,15);

      // --- Posts (title, desc, tags, user) ---
      var list=posts.filter(function(p){
        var t=(p.title||'').toLowerCase();
        var d=(p.desc||'').toLowerCase();
        var tags=(p.tags||[]).join(' ').toLowerCase();
        var u=(p.user||'').toLowerCase();
        if(isTag)return tags.indexOf(term)>=0||t.indexOf('#'+term)>=0;
        return t.indexOf(term)>=0||d.indexOf(term)>=0||tags.indexOf(term)>=0||u.indexOf(term)>=0;
      });

      var total=(isTag?0:accounts.length)+list.length;
      if(!total){
        box.innerHTML='<div class="explore-search-head"><span>0 results</span><button type="button" class="btn btn-ghost btn-sm" onclick="clearExploreSearch()">Clear</button></div><div class="explore-search-empty">No results found</div>';
        scrollToExploreResults();
        return;
      }
      var countLabel=total+' result'+(total===1?'':'s');
      var parts=[];
      if(accounts.length&&!isTag) parts.push(accounts.length+' account'+(accounts.length===1?'':'s'));
      if(list.length) parts.push(list.length+' post'+(list.length===1?'':'s'));
      if(parts.length) countLabel+=' · '+parts.join(' · ');
      var html='<div class="explore-search-head"><span>'+esc(countLabel)+'</span><button type="button" class="btn btn-ghost btn-sm" onclick="clearExploreSearch()">Clear</button></div>';
      if(accounts.length&&!isTag){
        html+='<div style="font-size:12px;color:var(--muted);margin:4px 0 8px;font-weight:700">Accounts</div>';
        html+=accounts.map(function(a){
          var av=avatarHtml(a.name);
          var bio='';
          try{
            var rawBio=a.row&&a.row.bio?String(a.row.bio):'';
            var cleanBio=typeof parseProfileExtra==='function'?(parseProfileExtra(rawBio).text||''):rawBio.replace(/<!--[\s\S]*?-->/g,'').trim();
            if(cleanBio) bio=esc(cleanBio.slice(0,60));
          }catch(e){}
          // data-user + getAttribute avoids broken onclick when names contain quotes.
          return '<div class="post explore-search-hit" role="button" tabindex="0" style="cursor:pointer;padding:10px;margin-bottom:8px" data-user="'+String(a.name).replace(/"/g,'&quot;')+'" onclick="event.preventDefault();event.stopPropagation();openUser(this.getAttribute(\'data-user\'))"><div style="display:flex;gap:10px;align-items:center"><div class="av" style="width:44px;height:44px;border-radius:50%;overflow:hidden;flex-shrink:0;background:var(--elev);display:flex;align-items:center;justify-content:center;font-weight:700">'+av+'</div><div style="min-width:0"><div style="font-weight:700;color:var(--orange)">@'+esc(a.name)+'</div>'+(bio?'<div style="font-size:12px;color:var(--muted)">'+bio+'</div>':'')+'</div></div></div>';
        }).join('');
      }
      if(list.length){
        html+='<div style="font-size:12px;color:var(--muted);margin:12px 0 8px;font-weight:700">Posts'+(isTag?' · #'+esc(term):'')+'</div>';
        html+=list.map(function(p){
          try{if(typeof hydratePinnedPost==='function') p=hydratePinnedPost(p)}catch(e){}
          var pinUntil=0;
          try{pinUntil=typeof getPinUntil==='function'?getPinUntil(p):(Number(p.featuredUntil)||0)}catch(e){}
          var expMs=Number(p.expires)||0;
          var timerExp=(expMs>Date.now())?expMs:(pinUntil>Date.now()?pinUntil:0);
          var timerTxt=timerExp?fmt(timerExp-Date.now()):'—';
          var pinHtml=pinUntil>Date.now()?'<span style="color:var(--orange);font-weight:800">Pinned · '+fmt(pinUntil-Date.now())+'</span>':'';
          // jsId quotes UUID/CF ids — bare openDetail(+p.id) throws for hyphenated ids and freezes navigation.
          return '<div class="post explore-search-hit" role="button" tabindex="0" style="cursor:pointer;padding:10px" data-pid="'+String(p.id).replace(/"/g,'&quot;')+'" onclick="event.preventDefault();event.stopPropagation();window.__suppressDetailOpen=0;openDetail('+jsId(p.id)+')"><div style="display:flex;gap:10px;align-items:flex-start">'+postThumb(p)+'<div style="flex:1;min-width:0"><div class="post-title">'+esc(p.title)+(genderLabel(postGender(p))?' <span class="post-gender">'+genderLabel(postGender(p))+'</span>':'')+'</div><div class="post-desc">@'+esc(p.user)+' · '+(p.tags||[]).map(function(tg){return '#'+tg}).join(' ')+'</div><div class="post-stats" style="padding:8px 0 0;border:0"><span>👀 '+displayViews(p.views)+'</span><span>❤️ '+(p.likes||0)+'</span><span>⏱ '+timerTxt+'</span>'+(pinHtml?' · '+pinHtml:'')+'</div></div></div></div>';
        }).join('');
      }
      box.innerHTML=html;
      scrollToExploreResults();
    }
    
    function loadFollowingLocal(){
      try{
        var raw=JSON.parse(localStorage.getItem('rs_following')||'[]')||[];
        if(Array.isArray(raw)) return raw.map(function(u){return String(u||'')}).filter(Boolean);
        return Object.keys(raw||{});
      }catch(e){return []}
    }
    function saveFollowingLocal(list){
      try{
        var seen={};
        var out=[];
        (list||[]).forEach(function(u){
          var s=String(u||'').replace(/^@/,'');
          if(!s)return;
          var k=s.toLowerCase();
          if(seen[k])return;
          seen[k]=1;out.push(s);
        });
        localStorage.setItem('rs_following',JSON.stringify(out.slice(0,500)));
      }catch(e){}
    }
    function setFollowingLocal(user, on){
      var list=loadFollowingLocal();
      var k=String(user||'').toLowerCase();
      list=list.filter(function(u){return String(u).toLowerCase()!==k});
      if(on) list.unshift(String(user).replace(/^@/,''));
      saveFollowingLocal(list);
    }
    async function syncFollowingFromServer(){
      if(!isRegistered()||!sb||!currentUser||!currentUser.name)return loadFollowingLocal();
      try{
        var r=await sb.from('follows').select('following').eq('follower',currentUser.name);
        var list=((r&&r.data)||[]).map(function(x){return x&&x.following}).filter(Boolean);
        saveFollowingLocal(list);
        return list;
      }catch(e){return loadFollowingLocal()}
    }
    async function toggleFollow(){
      if(!isRegistered()){toast('Login to follow');return}
      if(!viewingUser||viewingUser===currentUser.name)return;
      if(!sb)return;
      try{
        var r=await sb.from('follows').select('*').eq('follower',currentUser.name).eq('following',viewingUser).maybeSingle();
        if(r.data){
          await sb.from('follows').delete().eq('follower',currentUser.name).eq('following',viewingUser);
          setFollowingLocal(viewingUser,false);
          document.getElementById('btn-follow').textContent='Follow';
          toast('Unfollowed');
        }else{
          await sb.from('follows').insert({follower:currentUser.name,following:viewingUser});
          setFollowingLocal(viewingUser,true);
          document.getElementById('btn-follow').textContent='Following';
          toast('Following');
          try{await pushNotif(viewingUser,currentUser.name,'follow',null,'👤 @'+currentUser.name+' started following you')}catch(e){}
        }
      }catch(e){toast('Error')}
    }
    function chatPromiseTimeout(promise, ms, fallback){
      ms=Number(ms)||5000;
      var settled=false;
      return new Promise(function(resolve){
        var t=setTimeout(function(){
          if(settled)return;
          settled=true;
          resolve(fallback);
        }, ms);
        Promise.resolve(promise).then(function(v){
          if(settled)return;
          settled=true;
          clearTimeout(t);
          resolve(v);
        }).catch(function(){
          if(settled)return;
          settled=true;
          clearTimeout(t);
          resolve(fallback);
        });
      });
    }
    function sameChatUser(a,b){
      return String(a||'').replace(/^@/,'').toLowerCase()===String(b||'').replace(/^@/,'').toLowerCase();
    }
    function mergeChatRows(rows){
      rows=(rows||[]).filter(function(m){return m && (m.body||m.text)});
      rows.sort(function(a,b){return new Date(a.created_at||0)-new Date(b.created_at||0)});
      var seen={};
      return rows.filter(function(m){
        var body=String(m.body||m.text||'');
        // Dedup ignoring timestamp jitter between SB ISO and CF ms epoch for same body.
        var k=String(m.from_user||m.username||'').toLowerCase()+'|'+body;
        var ts=new Date(m.created_at||0).getTime()||0;
        var bucket=Math.floor(ts/60000);
        var k2=k+'|'+bucket;
        if(seen[k2]||seen[k+'|'+ts])return false;
        seen[k2]=1;seen[k+'|'+ts]=1;return true;
      });
    }
    function paintChatMsgs(box, rows, who){
      if(!box)return;
      if(who && box.getAttribute('data-who') && box.getAttribute('data-who')!==String(who))return;
      rows=mergeChatRows(rows);
      if(!rows.length){
        box.innerHTML='<div class="empty">Say hi<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadChat({force:true})">Refresh</button></div>';
        try{window.__lastChatCount=0}catch(e){}
        return;
      }
      var meName=currentUser&&currentUser.name;
      box.innerHTML=rows.map(function(m){
        var from=m.from_user||m.username||'';
        var body=m.body||m.text||'';
        var mine=sameChatUser(from, meName);
        return '<div style="display:flex;justify-content:'+(mine?'flex-end':'flex-start')+';margin:0 6px 8px">'
          +'<div class="wa-bubble '+(mine?'wa-me':'wa-them')+'">'+linkifyChat(body)
          +'<div class="wa-time-in">'+ago(new Date(m.created_at||Date.now()).getTime())+'</div></div></div>';
      }).join('');
      box.scrollTop=box.scrollHeight;
      try{window.__lastChatCount=rows.length}catch(e){}
    }
    function chatLoadingHtml(){
      return '<div class="empty" data-chat-loading="1">Loading…</div>';
    }
    function chatFailHtml(){
      return '<div class="empty">Could not load chat.<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadChat({force:true})">Try again</button></div>';
    }
    function clearChatWatchdog(){
      try{clearTimeout(window.__chatWatchdog)}catch(e){}
      window.__chatWatchdog=null;
    }
    function armChatWatchdog(box, who, tok){
      clearChatWatchdog();
      window.__chatWatchdog=setTimeout(function(){
        try{
          if(tok!==window.__chatLoadTok)return;
          if(!box || box.getAttribute('data-who')!==String(who))return;
          if(box.querySelector('.wa-bubble'))return;
          if(box.querySelector('[data-chat-loading]')) box.innerHTML=chatFailHtml();
        }catch(e){}
      }, 7000);
    }
    async function openChat(user){
      user=user||viewingUser;
      if(!isRegistered()){toast('Login to message');return}
      if(!user){toast('No user selected');return}
      if(sameChatUser(user, currentUser.name)){toast('Cannot message yourself');return}
      if(String(user).indexOf('Anon_')===0){toast('Only registered users');return}
      chatWith=String(user).replace(/^@/,'');msgPhoto=null;
      markMessagesRead(chatWith);
      var pn=document.getElementById('msg-photo-name');if(pn)pn.textContent='';
      var box=document.getElementById('chat-msgs');
      if(box){box.setAttribute('data-who',chatWith);box.innerHTML=chatLoadingHtml();}
      var cw=document.getElementById('chat-with');
      cw.innerHTML='';
      var a=document.createElement('span');
      a.textContent='@'+chatWith;
      a.style.color='var(--orange)';
      a.style.cursor='pointer';
      a.className='post-user clickable';
      a.onclick=function(e){e.stopPropagation();openUser(chatWith)};
      cw.appendChild(a);
      showPanel('messages');
      document.getElementById('msg-need-login').style.display='none';
      document.getElementById('msg-ui').style.display='block';
      document.getElementById('conv-list').style.display='none';
      document.getElementById('chat-view').style.display='block';
      var gb=document.getElementById('global-chat-box');if(gb)gb.style.display='none';
      var ob=document.getElementById('btn-open-ruined');if(ob)ob.style.display='none';
      try{subscribeDmRealtime(chatWith)}catch(e){}
      await loadChat({force:true});
    }
    window.openChat=openChat;
    async function loadConversations(){
      var box=document.getElementById('conv-list');
      if(!box)return;
      if(!isRegistered()){
        document.getElementById('msg-need-login').style.display='block';
        document.getElementById('msg-ui').style.display='none';
        return;
      }
      document.getElementById('msg-need-login').style.display='none';
      document.getElementById('msg-ui').style.display='block';
      if(chatWith){
        document.getElementById('chat-view').style.display='block';
        document.getElementById('conv-list').style.display='none';
        return;
      }
      document.getElementById('chat-view').style.display='none';
      document.getElementById('conv-list').style.display='block';
      var ob=document.getElementById('btn-open-ruined');if(ob)ob.style.display='block';
      try{
        if(!box.innerHTML || box.querySelector('.empty')) box.innerHTML='<div class="empty">Loading…</div>';
        var me=currentUser.name;
        var map={};
        // 1) Same-origin /api/dm inbox (case-insensitive, bounded).
        try{
          var ir=await fetchWithTimeout('/api/dm?me='+encodeURIComponent(me),{cache:'no-store'},6500);
          var ij=await ir.json().catch(function(){return{}});
          ((ij&&ij.conversations)||[]).forEach(function(c){
            if(!c||!c.user||!c.last)return;
            var row=c.last;
            if(!row.from_user){
              row={from_user:me,to_user:c.user,body:row.body,created_at:row.created_at};
            }
            map[String(c.user).toLowerCase()]=Object.assign({__other:c.user}, row);
          });
        }catch(e){}
        // 2) Direct Supabase fallback with ilike (case-insensitive).
        if(!Object.keys(map).length && sb){
          var r1=await chatPromiseTimeout(sb.from('messages').select('*').ilike('from_user',me).order('created_at',{ascending:false}).limit(50),7000,{data:[],error:{message:'timeout'}});
          var r2=await chatPromiseTimeout(sb.from('messages').select('*').ilike('to_user',me).order('created_at',{ascending:false}).limit(50),7000,{data:[],error:{message:'timeout'}});
          var rows=(r1&&r1.data||[]).concat(r2&&r2.data||[]);
          rows.sort(function(a,b){return new Date(b.created_at)-new Date(a.created_at)});
          rows.forEach(function(m){
            var other=sameChatUser(m.from_user,me)?m.to_user:m.from_user;
            var key=String(other||'').toLowerCase();
            if(key && !map[key]) map[key]=Object.assign({__other:other}, m);
          });
        }
        var keys=Object.keys(map);
        if(!keys.length){box.innerHTML='<div class="empty">No chats yet</div>';return}
        var readMap=getMsgReadMap();
        box.innerHTML=keys.map(function(k){
          var m=map[k];
          var u=m.__other||(sameChatUser(m.from_user,me)?m.to_user:m.from_user);
          var preview=m.body?m.body:'';
          var ts=new Date(m.created_at).getTime();
          var unread=!sameChatUser(m.from_user,me) && ts>(readMap[String(u)]||readMap.__all||0);
          return '<div class="wa-row" data-user="'+esc(String(u))+'" onclick="window.openChat&&window.openChat(this.getAttribute(\'data-user\'))">'
            +'<div class="av">'+avatarHtml(u)+'</div>'
            +'<div style="min-width:0;flex:1"><div class="wa-name">@'+esc(u)+'</div><div class="wa-prev">'+esc(preview)+'</div></div>'
            +'<div class="wa-meta"><div class="wa-time">'+ago(ts)+'</div>'+(unread?'<div class="wa-dot"></div>':'')+'</div></div>';
        }).join('');
        try{prefetchAvatars(keys.map(function(k){var m=map[k];return {user:m.__other||m.from_user}})).then(function(){paintAvatarsInDom()})}catch(e){}
      }catch(e){console.error(e);box.innerHTML='<div class="empty">Error loading messages<br><button class="btn btn-secondary btn-sm" style="margin-top:12px" type="button" onclick="loadConversations()">Retry</button></div>'}
    }
    function dmThreadId(a,b){
      return '__dm_'+[String(a||''),String(b||'')].map(function(x){return x.toLowerCase()}).sort().join('__');
    }
    function stopDmRealtime(){
      try{
        if(window.__dmChannel && sb){
          sb.removeChannel(window.__dmChannel);
        }
      }catch(e){}
      window.__dmChannel=null;
      window.__dmChannelWho=null;
    }
    function subscribeDmRealtime(who){
      who=String(who||'');
      if(!sb || !who || !currentUser || !currentUser.name) return;
      if(window.__dmChannelWho===who && window.__dmChannel) return;
      stopDmRealtime();
      window.__dmChannelWho=who;
      try{
        var me=currentUser.name;
        var ch=sb.channel('dm-live-'+dmThreadId(me,who));
        var bump=function(row){
          try{
            if(!row||!chatWith||!sameChatUser(chatWith,who))return;
            var a=row.from_user,b=row.to_user;
            var involves=(sameChatUser(a,me)&&sameChatUser(b,who))||(sameChatUser(a,who)&&sameChatUser(b,me));
            if(!involves)return;
            loadChat({force:false});
          }catch(e){}
        };
        ch.on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},function(payload){
          bump(payload&&payload.new);
        });
        ch.subscribe();
        window.__dmChannel=ch;
      }catch(e){window.__dmChannel=null}
    }
    async function loadChat(opts){
      opts=opts||{};
      var box=document.getElementById('chat-msgs');
      if(!chatWith||!box)return;
      var who=String(chatWith);
      // Soft poll refreshes reuse the open token so they never cancel the first paint.
      var tok;
      if(opts.force){
        tok=++window.__chatLoadTok;
        window.__chatLoadWho=who;
      }else if(window.__chatLoadWho===who && window.__chatLoadTok){
        tok=window.__chatLoadTok;
      }else{
        tok=++window.__chatLoadTok;
        window.__chatLoadWho=who;
      }
      var stillMine=function(){return tok===window.__chatLoadTok && String(chatWith)===who && box.getAttribute('data-who')===who};
      box.setAttribute('data-who',who);
      var showingMsgs=!!box.querySelector('.wa-bubble');
      if(opts.force || !showingMsgs) box.innerHTML=chatLoadingHtml();
      armChatWatchdog(box, who, tok);
      var rows=[];
      var threadKey=dmThreadId(currentUser&&currentUser.name,who);
      var me=currentUser&&currentUser.name;
      function assimilate(list){
        (list||[]).forEach(function(m){
          if(!m)return;
          rows.push({
            from_user:m.from_user||m.username,
            to_user:m.to_user||who,
            body:m.body||m.text||'',
            created_at:m.created_at
          });
        });
      }
      function paintNow(){
        if(!stillMine())return;
        try{paintChatMsgs(box, rows, who); if(box.querySelector('.wa-bubble')) clearChatWatchdog()}catch(e){}
      }
      // 1) Instant local cache so the thread never sits on Loading forever.
      try{
        var loc0=JSON.parse(localStorage.getItem('rs_cmt_'+threadKey)||'[]')||[];
        assimilate(loc0.map(function(m){return {from_user:m.username,to_user:who,body:m.text||m.body||'',created_at:m.created_at}}));
        if(rows.length) paintNow();
      }catch(e){}
      // 2) Prefer same-origin /api/dm (case-insensitive + CF mirror, hard timeout).
      try{
        if(me){
          var apiP=fetchWithTimeout('/api/dm?me='+encodeURIComponent(me)+'&with='+encodeURIComponent(who),{cache:'no-store'},6500)
            .then(function(r){return r.json().catch(function(){return{}})})
            .catch(function(){return{}});
          var apiJ=await chatPromiseTimeout(apiP, 6500, {});
          if(!stillMine())return;
          if(apiJ && Array.isArray(apiJ.messages) && apiJ.messages.length){
            assimilate(apiJ.messages);
            paintNow();
          }
        }
      }catch(e){}
      // 3) Direct Supabase with ilike (survives casing drift between login + stored rows).
      try{
        if(sb && me){
          var pair=await chatPromiseTimeout(Promise.all([
            sb.from('messages').select('*').ilike('from_user',me).ilike('to_user',who).order('created_at',{ascending:true}).limit(120),
            sb.from('messages').select('*').ilike('from_user',who).ilike('to_user',me).order('created_at',{ascending:true}).limit(120)
          ]),5500,[{data:[]},{data:[]}]);
          if(!stillMine())return;
          assimilate(pair&&pair[0]&&pair[0].data);
          assimilate(pair&&pair[1]&&pair[1].data);
          paintNow();
        }
      }catch(e){}
      if(!stillMine())return;
      // 4) CF mirror as last resort (flaky — short timeout).
      if(!box.querySelector('.wa-bubble')){
        try{
          var cr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(threadKey)+'/comments',{cache:'no-store'},3500);
          var cj=await cr.json().catch(function(){return{}});
          var extra=(cj&&(cj.comments||cj.data||cj))||[];
          if(Array.isArray(extra)) assimilate(extra);
        }catch(e){}
      }
      if(!stillMine())return;
      try{
        var loc=JSON.parse(localStorage.getItem('rs_cmt_'+threadKey)||'[]')||[];
        assimilate(loc.map(function(m){return {from_user:m.username,to_user:who,body:m.text||m.body||'',created_at:m.created_at}}));
      }catch(e){}
      if(!stillMine())return;
      try{
        paintChatMsgs(box, rows, who);
        clearChatWatchdog();
      }catch(e){
        console.error(e);
        if(stillMine() && !box.querySelector('.wa-bubble')) box.innerHTML=chatFailHtml();
        clearChatWatchdog();
      }
    }
    function showMsgToast(from, text){
      var el=document.getElementById('msg-toast');
      if(!el)return;
      el.innerHTML='<b>@'+esc(from)+'</b><div style="font-size:13px;color:#ddd">'+esc(String(text||'').slice(0,80))+'</div>';
      el.style.display='block';
      el.onclick=function(){el.style.display='none';try{openChat(from)}catch(e){}};
      clearTimeout(window.__msgToastT);
      window.__msgToastT=setTimeout(function(){el.style.display='none'},5000);
    }
    async function pollMessagesLive(){
      if(!isRegistered()||!currentUser||!currentUser.name)return;
      try{await updateMsgBadge()}catch(e){}
      var pan=document.getElementById('panel-messages');
      var open=pan&&pan.classList.contains('active');
      if(open && chatWith){
        // Soft refresh — keep visible bubbles while fetching; never reset to Loading.
        try{await loadChat({force:false});markMessagesRead(chatWith)}catch(e){}
        return;
      }
      if(open && !chatWith){
        try{await loadConversations()}catch(e){}
      }
      if(!sb)return;
      try{
        var r=await chatPromiseTimeout(
          sb.from('messages').select('from_user,body,created_at').eq('to_user',currentUser.name).order('created_at',{ascending:false}).limit(1),
          5000,
          {data:[]}
        );
        var last=(r.data&&r.data[0])||null;
        if(!last)return;
        var ts=new Date(last.created_at).getTime();
        var prev=Number(window.__lastInboxTs||0)||0;
        if(!prev){window.__lastInboxTs=ts;return;}
        if(ts>prev && last.from_user!==currentUser.name && !(open && chatWith===last.from_user)){
          showMsgToast(last.from_user, last.body||'New message');
        }
        window.__lastInboxTs=Math.max(prev,ts);
      }catch(e){}
    }
    var GLOBAL_CHAT_ID='__rs_global';
    function chatBlocked(text){
      var raw=String(text||'');
      var s=(' '+raw.toLowerCase().replace(/[0-9@._\-\/\\]+/g,' ')+' ');
      var hits=[' cp ',' c p ','child porn','childporn','kiddie','pedo','paedo','pedophile','lolicon','shotacon',' loli ',' shota ','underage','under age','preteen','pre teen','minor porn','child sex','kids porn','jailbait','maptard','nbp'];
      for(var i=0;i<hits.length;i++){if(s.indexOf(hits[i])>=0)return true;}
      if(/\bcp\b/i.test(raw))return true;
      if(/\b(8|9|10|11|12|13|14|15|16|17)\s*(yo|yr|year)\b/i.test(raw))return true;
      if(/\bi\s*['’]?m\s*(a\s+)?dom\b/i.test(raw))return true;
      if(/\bi am (a )?dom\b/i.test(raw))return true;
      if(/\bimdom\b/i.test(raw))return true;
      return false;
    }
    function linkifyChat(text){
      var raw=String(text||'');
      return esc(raw).replace(/(https?:\/\/[^\s<]+)/g,function(u){
        var clean=u.replace(/[.,;!?)]+$/,'');
        var tail=u.slice(clean.length);
        return '<a href="'+clean+'" target="_blank" rel="noopener" style="color:#7ec8ff;text-decoration:underline;word-break:break-all">'+clean+'</a>'+tail;
      });
    }
    function paintGlobalChat(rows){
      var box=document.getElementById('global-chat-msgs');
      if(!box)return;
      rows=rows||[];
      if(!rows.length){box.innerHTML='<div class="empty">Lobby is empty. Say hi.</div>';return;}
      box.innerHTML=rows.map(function(m){
        var who=m.username||m.user||'user';
        var mine=currentUser&&String(currentUser.name)===String(who);
        return '<div style="margin:0 0 10px;display:flex;gap:8px;align-items:flex-start">'
          +'<div class="av" style="width:28px;height:28px;font-size:11px;flex:0 0 28px">'+avatarHtml(who)+'</div>'
          +'<div style="min-width:0;flex:1"><div style="font-size:12px;font-weight:800;color:'+(mine?'#ff6a00':'#fff')+'">@'+esc(who)+' <span style="color:#666;font-weight:600">'+esc(ago(new Date(m.created_at||Date.now()).getTime()))+'</span></div>'
          +'<div style="font-size:14px;line-height:1.4;word-break:break-word">'+linkifyChat(m.text||m.body||'')+'</div></div></div>';
      }).join('');
      box.scrollTop=box.scrollHeight;
      try{prefetchAvatars(rows.map(function(m){return {user:m.username||m.user}})).then(function(){paintAvatarsInDom()})}catch(e){}
    }
    async function loadGlobalChat(){
      var rows=[];
      try{
        var r=await fetch(CF_API+'/posts/'+encodeURIComponent(GLOBAL_CHAT_ID)+'/comments',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        rows=(j&&(j.comments||j.data||j))||[];
        if(!Array.isArray(rows))rows=[];
      }catch(e){}
      if(!rows.length){
        try{rows=JSON.parse(localStorage.getItem('rs_cmt_'+GLOBAL_CHAT_ID)||'[]')||[]}catch(e){rows=[]}
      }
      rows=rows.filter(function(m){return !chatBlocked(m.text||m.body||'')});
      rows.sort(function(a,b){return new Date(a.created_at||0)-new Date(b.created_at||0)});
      paintGlobalChat(rows.slice(-80));
    }
    async function sendGlobalChat(){
      if(!isRegistered()){toast('Register to chat');showPanel('profile');return;}
      var input=document.getElementById('global-chat-in');
      var text=(input&&input.value||'').trim();
      if(!text)return;
      if(text.length>240){toast('Max 240 characters');return;}
      if(chatBlocked(text)){toast('That message is not allowed');return;}
      var who=currentUser.name;
      var saved=false;
      try{
        var cr=await fetch(CF_API+'/posts/'+encodeURIComponent(GLOBAL_CHAT_ID)+'/comments',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:who,text:text})
        });
        var cj=await cr.json().catch(function(){return{}});
        if(cj&&cj.ok)saved=true;
      }catch(e){}
      try{
        var key='rs_cmt_'+GLOBAL_CHAT_ID;
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:who,text:text,created_at:new Date().toISOString()});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
      }catch(e){}
      if(input)input.value='';
      await loadGlobalChat();
      if(!saved)toast('Saved on this phone. Server may still catch up.');
    }
    window.sendGlobalChat=sendGlobalChat;
    window.loadGlobalChat=loadGlobalChat;
    var VERIFIED_DOMS=[
      {id:'d1',name:'Master V',offer:'Verbal. Tasks. Tribute.',online:true},
      {id:'d2',name:'Sir R',offer:'Print orders. Public ruin.',online:true},
      {id:'d3',name:'Dom K',offer:'Chat sessions. Exposure tasks.',online:true},
      {id:'d4',name:'Handler N',offer:'Long sessions. Ownership talk.',online:false}
    ];
    var activeDomId='';
    var staffDomId='';
    var staffTicket='';
    function maskSubId(name){
      var s=String(name||'anon');
      var h=0;
      for(var i=0;i<s.length;i++) h=((h<<5)-h)+s.charCodeAt(i)|0;
      return 'Sub #'+String(1000+Math.abs(h%9000));
    }
    function domBlocked(text){
      if(typeof chatBlocked==='function' && chatBlocked(text)) return true;
      var s=' '+String(text||'').toLowerCase()+' ';
      return /telegram|whatsapp|instagram|snapchat|kik |discord|\.me\/|t\.me\/|wa\.me|add me|my number|llámame|escribi?me al/.test(s);
    }
    function openVerifiedDoms(){
      staffDomId='';
      staffTicket='';
      activeDomId='';
      showPanel('doms');
      var chat=document.getElementById('dom-chat-view');
      var staff=document.getElementById('dom-staff-view');
      if(chat)chat.style.display='none';
      if(staff)staff.style.display='none';
      paintDomGrid();
    }
    window.openVerifiedDoms=openVerifiedDoms;
    function paintDomGrid(){
      var box=document.getElementById('dom-grid');
      if(!box)return;
      box.style.display='grid';
      box.innerHTML=VERIFIED_DOMS.map(function(d){
        var letter=esc((d.name||'D').replace(/^Master |^Sir |^Dom |^Handler |^Boss /,'').charAt(0)||'D');
        return '<article style="background:#0c0c10;border:1px solid #222;border-radius:16px;padding:14px;margin:0 0 10px">'
          +'<div style="display:flex;gap:12px;align-items:center">'
          +'<div class="av" style="width:54px;height:54px;font-size:20px;background:linear-gradient(135deg,#ff6a00,#4c1d95)">'+letter+'</div>'
          +'<div style="flex:1;min-width:0"><div style="font-weight:900">'+esc(d.name)+' <span style="font-size:10px;color:#ff6a00">VERIFIED</span></div>'
          +'<div style="font-size:12px;color:#9a9aa3;margin-top:3px">'+esc(d.offer)+'</div>'
          +'<div style="font-size:11px;margin-top:4px;color:'+(d.online?'#22c55e':'#666')+'">'+(d.online?'● Online':'○ Offline')+'</div></div></div>'
          +'<button class="btn btn-primary btn-sm" type="button" style="width:100%;margin-top:12px" onclick="openDomChat(\''+d.id+'\')">Chat</button>'
          +'</article>';
      }).join('');
    }
    function openDomChat(id){
      activeDomId=id;
      var d=VERIFIED_DOMS.filter(function(x){return x.id===id})[0];
      var grid=document.getElementById('dom-grid');
      var view=document.getElementById('dom-chat-view');
      var staff=document.getElementById('dom-staff-view');
      if(grid)grid.style.display='none';
      if(staff)staff.style.display='none';
      if(view)view.style.display='block';
      var t=document.getElementById('dom-chat-title');
      if(t)t.textContent=d?d.name:'Chat';
      var gift=document.getElementById('btn-dom-unlock');
      if(gift)gift.style.display=staffDomId?'none':'block';
      loadDomChat();
    }
    window.openDomChat=openDomChat;
    function domThreadId(id){return '__dom_'+String(id||'')}
    function parseDomWho(who){
      who=String(who||'');
      if(who.indexOf('DOM:')===0){
        var rest=who.slice(4);
        var parts=rest.split('>');
        return {isDom:true,domId:parts[0],ticket:parts[1]||''};
      }
      return {isDom:false,domId:'',ticket:who};
    }
    async function fetchDomRows(id){
      var rows=[];
      try{
        var r=await fetch(CF_API+'/posts/'+encodeURIComponent(domThreadId(id))+'/comments',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        rows=(j&&(j.comments||j.data||j))||[];
        if(!Array.isArray(rows))rows=[];
      }catch(e){}
      if(!rows.length){
        try{rows=JSON.parse(localStorage.getItem('rs_cmt_'+domThreadId(id))||'[]')||[]}catch(e){rows=[]}
      }
      return rows.filter(function(m){return !domBlocked(m.text||m.body||'')});
    }
    function paintStaffTickets(rows){
      var box=document.getElementById('dom-staff-list');
      if(!box)return;
      var map={};
      rows.forEach(function(m){
        var w=parseDomWho(m.username);
        var t=w.ticket||(!w.isDom?String(m.username||''):'');
        if(!t||String(t).indexOf('Sub #')!==0) return;
        if(!map[t]) map[t]={ticket:t,n:0,last:m.text||'',at:m.created_at||''};
        map[t].n++;
        map[t].last=m.text||m.body||map[t].last;
        map[t].at=m.created_at||map[t].at;
      });
      var keys=Object.keys(map);
      if(!keys.length){box.innerHTML='<div class="empty">No leads yet</div>';return;}
      box.innerHTML=keys.map(function(k){
        var x=map[k];
        return '<div role="button" onclick="openStaffTicket(\''+esc(k)+'\')" style="background:#0c0c10;border:1px solid #222;border-radius:14px;padding:12px;margin:0 0 8px;cursor:pointer">'
          +'<div style="font-weight:800">'+esc(k)+'</div>'
          +'<div style="font-size:12px;color:#888;margin-top:4px">'+esc(String(x.last||'').slice(0,80))+'</div></div>';
      }).join('');
    }
    window.openStaffTicket=function(ticket){
      staffTicket=ticket;
      var list=document.getElementById('dom-staff-view');
      var chat=document.getElementById('dom-chat-view');
      var gift=document.getElementById('btn-dom-unlock');
      if(list)list.style.display='none';
      if(chat)chat.style.display='block';
      if(gift)gift.style.display='none';
      var t=document.getElementById('dom-chat-title');
      if(t)t.textContent=ticket;
      loadDomChat();
    };
    async function loadDomChat(){
      var box=document.getElementById('dom-chat-msgs');
      if(!box||!activeDomId)return;
      var rows=await fetchDomRows(activeDomId);
      if(staffDomId && !staffTicket){
        paintStaffTickets(rows);
        return;
      }
      if(staffDomId && staffTicket){
        rows=rows.filter(function(m){
          var w=parseDomWho(m.username);
          if(!w.isDom) return String(m.username)===staffTicket;
          return w.ticket===staffTicket;
        });
      }
      if(!rows.length){box.innerHTML='<div class="empty">No messages yet</div>';return;}
      box.innerHTML=rows.map(function(m){
        var w=parseDomWho(m.username);
        var label=w.isDom?(VERIFIED_DOMS.filter(function(x){return x.id===w.domId})[0]||{}).name||'Dominant':(m.username||'Sub');
        return '<div style="margin:0 0 10px"><div style="font-size:12px;font-weight:800;color:'+(w.isDom?'#ff6a00':'#aaa')+'">'+esc(label)+'</div><div style="font-size:14px;line-height:1.4">'+esc(m.text||m.body||'')+'</div></div>';
      }).join('');
      box.scrollTop=box.scrollHeight;
    }
    async function sendDomChat(){
      if(!activeDomId)return;
      if(!staffDomId && !isRegistered()){toast('Register first');showPanel('profile');return;}
      var input=document.getElementById('dom-chat-in');
      var text=(input&&input.value||'').trim();
      if(!text)return;
      if(domBlocked(text)){toast('Not allowed. Stay on this page.');return;}
      var who=staffDomId?('DOM:'+staffDomId+'>'+(staffTicket||'')):maskSubId(currentUser.name);
      try{
        await fetch(CF_API+'/posts/'+encodeURIComponent(domThreadId(activeDomId))+'/comments',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({username:who,text:text})
        });
      }catch(e){}
      try{
        var key='rs_cmt_'+domThreadId(activeDomId);
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:who,text:text,created_at:new Date().toISOString()});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
      }catch(e){}
      if(input)input.value='';
      loadDomChat();
    }
    window.sendDomChat=sendDomChat;
    async function unlockDomTribute(){
      try{window.open('https://throne.com/mastersan','_blank','noopener')}catch(e){}
    }
    window.unlockDomTribute=unlockDomTribute;
    function openDomStaff(){
      var pin=prompt('Pin');
      var map={d1:'dom1',d2:'dom2',d3:'dom3',d4:'dom4'};
      var hit='';
      Object.keys(map).forEach(function(id){if(String(pin||'')===map[id])hit=id});
      if(!hit){toast('Wrong pin');return;}
      staffDomId=hit;
      staffTicket='';
      activeDomId=hit;
      var grid=document.getElementById('dom-grid');
      var chat=document.getElementById('dom-chat-view');
      var staff=document.getElementById('dom-staff-view');
      var gift=document.getElementById('btn-dom-unlock');
      if(grid)grid.style.display='none';
      if(chat)chat.style.display='none';
      if(gift)gift.style.display='none';
      if(staff)staff.style.display='block';
      loadDomChat();
      toast('Leads. Not paid.');
    }
    window.openDomStaff=openDomStaff;
    async function sendMessage(){
      if(!isRegistered()||!chatWith){toast('Login required');return}
      var body=(document.getElementById('msg-text').value||'').trim();
      if(!body){toast('Text only');return}
      if(chatBlocked(body)){toast('That message is not allowed');return;}
      var who=String(chatWith);
      var created=new Date().toISOString();
      var ok=false;
      // Optimistic local + paint first so Send never feels stuck behind CF/Supabase.
      try{
        var key='rs_cmt_'+dmThreadId(currentUser.name,who);
        var arr=JSON.parse(localStorage.getItem(key)||'[]')||[];
        arr.push({username:currentUser.name,text:body,created_at:created});
        localStorage.setItem(key,JSON.stringify(arr.slice(-80)));
        ok=true;
      }catch(e){}
      try{
        var box=document.getElementById('chat-msgs');
        if(box && box.getAttribute('data-who')===who){
          var optimistic=[{from_user:currentUser.name,to_user:who,body:body,created_at:created}];
          try{
            if(box.querySelector('.empty')) paintChatMsgs(box, optimistic, who);
            else{
              box.insertAdjacentHTML('beforeend',
                '<div style="display:flex;justify-content:flex-end;margin:0 6px 8px">'
                +'<div class="wa-bubble wa-me">'+linkifyChat(body)
                +'<div class="wa-time-in">just now</div></div></div>');
              box.scrollTop=box.scrollHeight;
            }
          }catch(e2){}
        }
      }catch(e){}
      document.getElementById('msg-text').value='';
      // Prefer same-origin /api/dm (writes SB + mirrors CF with timeouts).
      try{
        var pr=await fetchWithTimeout('/api/dm',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'send',from:currentUser.name,to:who,body:body})
        },7000);
        var pj=await pr.json().catch(function(){return{}});
        if(pj&&pj.ok) ok=true;
      }catch(e){}
      if(!ok){
        try{
          if(sb){
            var ins=await chatPromiseTimeout(
              sb.from('messages').insert({from_user:currentUser.name,to_user:who,body:body,image_url:null}),
              6000,
              {error:{message:'timeout'}}
            );
            if(ins && !ins.error)ok=true;
          }
        }catch(e){}
      }
      if(!ok){
        try{
          var cr=await fetchWithTimeout(CF_API+'/posts/'+encodeURIComponent(dmThreadId(currentUser.name,who))+'/comments',{
            method:'POST',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({username:currentUser.name,text:body})
          },3500);
          var cj=await cr.json().catch(function(){return{}});
          if(cj&&(cj.ok||cj.comment||cj.id))ok=true;
        }catch(e){}
      }
      try{await loadChat({force:false})}catch(e){}
      if(!ok)toast('Error sending');
    }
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
        return id==='panel-wall'||id==='panel-explore';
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
      'detail':'',
      'auth':'login',
      'doms':'doms',
      'dice':'dice',
      'challenges':'games',
      'games':'games',
      'community':'c',
      'lockmonth':'caged50',
      'user':'u',
      'packages':'coins'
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
      'login':'profile','register':'profile','auth':'profile',
      'coins':'coins','buy':'coins','fagcoins':'coins','packages':'coins',
      'doms':'doms','dominants':'doms','verified':'doms',
      'dice':'dice',
      'games':'challenges','challenges':'challenges',
      'c':'community','community':'community',
      'caged50':'lockmonth','lockmonth':'lockmonth','caged':'lockmonth',
      'u':'user','user':'user'
    };
    var SECTION_LABELS={
      extend:'Extend',feed:'Extend',wall:'Wall',goontok:'GoonTok',explore:'Explore',
      spotlight:'Spotlight',videos:'Videos',print:'Print',games:'Games',challenges:'Games',
      profile:'Profile',messages:'Messages',coins:'Coins',map:'Map',roulette:'Ruin Roulette',
      dice:'Exposure Dice',randomcam:'RandomCam',alerts:'Alerts',notifs:'Alerts',
      new:'New post',idcard:'ID Card',pea:'PEA',tasks:'Tasks',doms:'Verified Doms',
      caged50:'Caged 50',login:'Login','upload-video':'Publish video',admin:'Admin'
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
        if(slug==='normal'||slug==='wall'||slug==='thewall'){ showPanel('wall'); return true; }
        if(slug==='coins'||slug==='buy'||slug==='fagcoins'||slug==='packages'){ try{openCoinShop()}catch(e){showPanel('coins')} return true; }
        if(slug==='goontok'||slug==='goon'||slug==='tiktok'){ try{openGoonTok()}catch(e){showPanel('goontok')} return true; }
        if(slug==='randomcam'||slug==='random'||slug==='ome'||slug==='chat'){ try{openRandomCam()}catch(e){showPanel('randomcam')} return true; }
        if(slug==='map'||slug==='exposuremap'){ try{openExposureMap()}catch(e){showPanel('map')} return true; }
        if(slug==='dice'){ try{openDiceGame()}catch(e){showPanel('dice')} return true; }
        if(slug==='roulette'||slug==='ruleta'){ try{openRoulette()}catch(e){showPanel('roulette')} return true; }
        if(slug==='print'||slug==='print-dirty'||slug==='exposure'){ try{openPrintDirty()}catch(e){showPanel('print-dirty')} return true; }
        if(slug==='games'||slug==='challenges'){ try{openChallengesHub()}catch(e){showPanel('challenges')} return true; }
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
    window.scheduleVideoPosterFill=scheduleVideoPosterFill;
    window.__gtPosterJobs=window.__gtPosterJobs||{};
    function scheduleVideoPosterFill(src, applyFn){
      // Cache-only. Never spin up a secondary <video>/full download just for posters.
      // Durable thumbs are written at upload (R2 + vthumb) or via scripts/backfill-vthumbs.js.
      src=typeof publicMediaUrl==='function'?publicMediaUrl(src):String(src||'');
      if(!src||isImageUrl(src))return;
      var cached=videoPosterOf(null, src);
      if(cached){try{if(applyFn)applyFn(cached)}catch(e){}return}
    }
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
      // Catalog card — 16:9 thumb + title/creator/views. No Download in Videos UI.
      return '<article class="vid-catalog-card" data-pid="'+String(p.id).replace(/"/g,'')+'" onclick="openDetail('+jsId(p.id)+')">'
        +'<div class="vid-thumb" onclick="event.stopPropagation();playListedVideo(this,\''+String(it.src||'').replace(/'/g,'')+'\',\''+String(poster||'').replace(/'/g,'')+'\')">'
        +(poster
          ?('<img class="vid-thumb-img" src="'+esc(feedThumb(poster,640))+'" alt="" loading="lazy" decoding="async"/>')
          :('<div class="vid-thumb-ph" style="width:100%;height:100%;min-height:96px;display:flex;align-items:center;justify-content:center;color:#f5c518;font-size:28px;background:#111">▶</div>'))
        +'<span class="vid-play" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:40px;height:40px;border-radius:50%;background:rgba(0,0,0,.55);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;pointer-events:none">▶</span>'
        +'</div>'
        +'<div class="vid-catalog-body">'
        +'<h4>'+esc(p.title||'Video')+'</h4>'
        +'<div class="vid-meta">@'+esc(p.user||'')+' · '+timeAgo(p.created)+'<br>👀 <span data-views-id="'+String(p.id).replace(/"/g,'')+'">'+(typeof displayViews==='function'?displayViews(p.views||0):(p.views||0))+'</span> · ❤️ '+(p.likes||0)+(liked?' · liked':'')+(saved?' · saved':'')+'</div>'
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
              var ppath='pe_'+Date.now()+'_thumb.jpg';
              var upP=await sb.storage.from('posts').upload(ppath,shot,{contentType:'image/jpeg',upsert:true});
              if(upP&&!upP.error){
                var pubP=sb.storage.from('posts').getPublicUrl(ppath);
                posterUrl=pubP&&pubP.data&&pubP.data.publicUrl||'';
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
      // Drop ghost overlays before section switches so nav never feels "frozen".
      try{if(typeof releaseInteractionBlockers==='function') releaseInteractionBlockers({})}catch(eRelNav){}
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
        try{if(typeof restoreDefaultSeoMeta==='function')restoreDefaultSeoMeta()}catch(e){}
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
      document.querySelectorAll('.panel').forEach(function(p){p.classList.remove('active')});
      var panel=document.getElementById('panel-'+name);if(panel)panel.classList.add('active');
      try{if(!(opts.fromDetail&&name==='detail'))setPanelRoute(name)}catch(e){}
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
          try{fetchVideoPosts().then(function(){renderHomeVideos()})}catch(e){try{renderHomeVideos()}catch(e2){}}
          try{if(name==='extended')syncExtendedPanel(window.__feedRest||posts)}catch(e){}
          startViewVisit('feed');
        }
      }
      if(name==='profile'){var mine=posts.filter(function(p){return p.user===currentUser.name});document.getElementById('profile-extra').innerHTML=mine.length?'You have '+mine.length+' active exposure(s).':'';refreshProfileUI();updateProfilePanel();if(!isRegistered()&&!window.__rs_recovery)showAuth('login')}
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
      if(name==='games'||name==='challenges'){try{renderChallengesHub()}catch(e){try{renderGamesHub()}catch(e2){}}}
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
      if(name==='feed'){try{fetchVideoPosts()}catch(e){}}
      if(name==='doms'){try{if(!activeDomId)paintDomGrid()}catch(e){}}
      if(name==='messages'){if(!chatWith){loadConversations();try{loadGlobalChat()}catch(e){};markMessagesRead(null)}else{markMessagesRead(chatWith)}updateMsgBadge();}
      if(keep){
        if(name!=='detail') restoreFeedScroll();
      }else{
        setTimeout(forceTop,0);
        setTimeout(forceTop,50);
      }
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
    // Unified community feed: every Wall publication type from existing posts records (no copies).
    // Includes Post / Extend / Tasks / IDs·PEA / Text / print cases. Excludes GoonTok catalog-only clips
    // (those stay in GoonTok) and admin pin/print requests (stripped earlier in buildWallFilteredList).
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
      if(typeof isPeaOrIdPost==='function'&&isPeaOrIdPost(p)) return true;
      if(typeof isGameTaskWallPost==='function'&&isGameTaskWallPost(p)) return true;
      if(typeof isRouletteWallPost==='function'&&isRouletteWallPost(p)) return true;
      if(typeof isWallTimedPost==='function'&&isWallTimedPost(p)) return true;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('__story__')>=0||tg.indexOf('story_deleted')>=0) return false;
      if(tg.indexOf('print_case')>=0) return true;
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
        if(typeof isWallTextPost==='function'&&isWallTextPost(p)) return '<span class="nf-cat-badge cat-text">TEXT</span>';
      }catch(e){}
      return '<span class="nf-cat-badge cat-post">POST</span>';
    }
    window.wallCategoryBadgeHtml=wallCategoryBadgeHtml;
