/* Ruinexpose app chunk 2/7 build 202611291930 */
    function bindTasksListClicks(){
      var box=document.getElementById('tasks-list');
      if(!box || box.dataset.boundClicks)return;
      box.dataset.boundClicks='1';
      box.addEventListener('click',function(ev){
        var openBtn=ev.target.closest('[data-open-task]');
        var likeBtn=ev.target.closest('[data-like-task]');
        var delBtn=ev.target.closest('[data-del-task]');
        var card=ev.target.closest('[data-task-id]');
        if(delBtn){
          ev.preventDefault();ev.stopPropagation();
          openDeleteTask(delBtn.getAttribute('data-del-task'));
          return;
        }
        if(likeBtn){
          ev.preventDefault();ev.stopPropagation();
          likeTask(likeBtn.getAttribute('data-like-task'));
          return;
        }
        if(openBtn || card){
          ev.preventDefault();
          var id=(openBtn&&openBtn.getAttribute('data-open-task'))||(card&&card.getAttribute('data-task-id'));
          if(id) openTaskDetail(id);
        }
      });
    }
        function paintTaskCovers(){
      try{
        (tasksCache||[]).forEach(function(t){
          var card=document.querySelector('.task-card[data-task-id="'+String(t.id).replace(/"/g,'')+'"]');
          if(!card)return;
          var cover=t.cover_url||(taskPhotos(t)[0])||readTaskCover(t.id)||readTaskCover(t.title)||'';
          if(!cover)return;
          var el=card.querySelector('.task-cover');
          if(!el)return;
          if(el.tagName==='IMG'){
            el.src=feedThumb(cover,720);
            el.setAttribute('data-full',cover);
          }
        });
      }catch(e){}
    }
    async function loadTasks(){
      bindTasksListClicks();
      var box=document.getElementById('tasks-list');
      if(!box)return;
      box.innerHTML='<div class="empty">Loading tasks…</div>';
      var list=[];
      var errMsg='';
      if(sb){
        async function tryTasks(sel, ordered, lim){
          var q=sb.from('tasks').select(sel);
          if(ordered) q=q.order('created_at',{ascending:false});
          return q.limit(lim||100);
        }
        var attempts=[
          ['id,title,body,username,author,image_url,created_at,status', true, 40],
          ['id,title,body,username,author,created_at,status', true, 80],
          ['id,title,body,username,created_at', true, 80]
        ];
        for(var ai=0;ai<attempts.length;ai++){
          try{
            var res=await tryTasks(attempts[ai][0], attempts[ai][1], attempts[ai][2]);
            if(res && !res.error && res.data && res.data.length){
              (res.data||[]).forEach(function(row){
                if(!list.some(function(x){return String(x.id)===String(row.id)})) list.push(row);
              });
              errMsg='';
            } else if(res && res.error) errMsg=res.error.message||errMsg;
          }catch(e){ errMsg=(e&&e.message)||errMsg; }
          if(list.length>=40) break;
        }
        try{
          var rec=await sb.from('posts').select('id,title,description,username,image_url,tags,created_at').order('created_at',{ascending:false}).limit(80);
          (rec.data||[]).forEach(function(row){
            var tags=row.tags||[];
            if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(',')}}
            var tagStr=Array.isArray(tags)?tags.join(' ').toLowerCase():String(tags||'').toLowerCase();
            var isTask= tagStr.indexOf('public_task')>=0 || tagStr.indexOf('task')>=0
              || list.some(function(x){return String(x.title||'')===String(row.title||'')});
            if(!isTask) return;
            var photos=parseImages(row.image_url).filter(function(u){return u && String(u).indexOf('http')===0});
            extractAllTaskImgs(row.description||'').forEach(function(u){if(photos.indexOf(u)<0)photos.push(u)});
            if(!photos.length) return;
            var hit=list.find(function(x){return String(x.title||'')===String(row.title||'') && String(x.username||x.author||'')===String(row.username||'')});
            if(!hit) hit=list.find(function(x){return String(x.id)==='post_'+row.id});
            if(hit){
              hit.image_url=photos[0];
              hit.image_url2=photos[1]||hit.image_url2;
              hit.cover_url=photos[0];
              hit.body=stripTaskImg(hit.body||row.description||'');
            } else {
              list.push({id:'post_'+row.id,title:row.title,body:stripTaskImg(row.description||''),username:row.username,author:row.username,image_url:photos[0],image_url2:photos[1]||null,cover_url:photos[0],created_at:row.created_at});
            }
            try{saveTaskCover(row.title,photos[0]);saveTaskCover('post_'+row.id,photos[0])}catch(e){}
          });
        }catch(e){}
        try{
          var n=await sb.from('notifications').select('id,message,from_username,created_at,type').eq('type','task_public').order('created_at',{ascending:false}).limit(80);
          (n.data||[]).forEach(function(row){
            var parsed=null; try{parsed=JSON.parse(row.message||'')}catch(e){}
            if(!parsed || !(parsed.title||parsed.body)) return;
            parsed.id=parsed.id||row.id;
            parsed.username=parsed.username||row.from_username;
            parsed.author=parsed.author||parsed.username;
            parsed.created_at=parsed.created_at||row.created_at;
            var img=parsed.image_url||parsed.cover_url||'';
            if(img && String(img).indexOf('http')!==0) img='';
            var hit=list.find(function(x){return String(x.title||'')===String(parsed.title||'')});
            if(hit){
              if(img){ hit.image_url=hit.image_url||img; hit.cover_url=hit.cover_url||img; }
            } else {
              if(img) parsed.image_url=img;
              list.push(parsed);
            }
          });
        }catch(e){}
        try{
          var loc=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[];
          loc.forEach(function(x){
            if(!list.some(function(y){return String(y.id)===String(x.id)})) list.push(x);
          });
        }catch(e2){}
      } else {
        try{list=JSON.parse(localStorage.getItem('rs_tasks')||'[]')||[]}catch(e){list=[]}
      }
      list=(list||[]).map(function(t){
        var imgs=extractAllTaskImgs(t.body||t.description||'');
        var img=t.image_url||t.cover_url||imgs[0]||'';
        if(img && String(img).indexOf('http')===0){ t.image_url=t.image_url||img; t.cover_url=t.cover_url||img; }
        if(imgs[1]) t.image_url2=t.image_url2||imgs[1];
        t.body=stripTaskImg(t.body);
        return t;
      });
      list=(list||[]).filter(function(t){
        var st=String(t.status||'active').toLowerCase();
        return st!=='rejected' && st!=='deleted' && st!=='hidden';
      });
      var now=Date.now();
      list.sort(function(a,b){
        var ap=a.pinned_until&&new Date(a.pinned_until).getTime()>now?1:0;
        var bp=b.pinned_until&&new Date(b.pinned_until).getTime()>now?1:0;
        if(ap!==bp)return bp-ap;
        return new Date(b.created_at)-new Date(a.created_at);
      });
      var seenT={};
      list.sort(function(a,b){
        var ai=(a.image_url||a.cover_url)?1:0, bi=(b.image_url||b.cover_url)?1:0;
        return bi-ai;
      });
      list=list.filter(function(x){
        var k=(String(x.title||'')+'|'+(x.body||'').slice(0,80)).toLowerCase();
        if(seenT[k]) return false;
        seenT[k]=1;
        return true;
      });
      var bankTitles={};
      try{(GEN_TASK_BANK||[]).forEach(function(g){bankTitles[String(g.title||'').toLowerCase()]=1})}catch(e){}
      list=list.filter(function(x){
        var id=String(x.id||'');
        if(id.indexOf('bank_')===0) return false;
        var title=String(x.title||'').toLowerCase();
        if(bankTitles[title] && !(x.image_url||x.cover_url)) return false;
        return true;
      });
      if(!list.length){tasksCache=[];box.innerHTML='<div class="empty">No tasks yet. Post one — anyone can publish.</div>';return}

      try{
        if(sb && list.length){
          var ids=list.map(function(x){return x.id}).filter(function(id){return id && String(id).indexOf('bank_')!==0 && String(id).indexOf('local_')!==0 && String(id).indexOf('post_')!==0}).slice(0,40);
          if(ids.length){
            sb.from('tasks').select('id,image_url').in('id', ids).then(function(res){
              (res.data||[]).forEach(function(row){
                var it=tasksCache.find(function(x){return String(x.id)===String(row.id)});
                if(it && row.image_url && String(row.image_url).indexOf('data:')!==0) it.image_url=row.image_url;
              });
              paintTaskCovers();
            }).catch(function(){});
            sb.from('task_responses').select('task_id,media_url,created_at').order('created_at',{ascending:false}).limit(80).then(function(res){
              var first={};
              (res.data||[]).forEach(function(r){
                if(!r.task_id || !r.media_url || String(r.media_url).indexOf('data:')===0) return;
                if(!first[r.task_id]) first[r.task_id]=r.media_url;
              });
              tasksCache.forEach(function(it){
                if(first[it.id]) it.cover_url=first[it.id];
                it.resp_count=(res.data||[]).filter(function(r){return String(r.task_id)===String(it.id)}).length;
              });
              paintTaskCovers();
            }).catch(function(){});
          }
        }
      }catch(e){}
      list.forEach(function(x){
        var c=readTaskCover(x.id)||readTaskCover(x.title);
        if(c){x.cover_url=x.cover_url||c;x.image_url=x.image_url||c}
      });
      tasksCache=list;
      box.innerHTML=list.map(function(t){
        var pinned=t.pinned_until&&new Date(t.pinned_until).getTime()>now;
        var pinHtml=pinned?'<div class="task-pin">Pinned '+(t.is_custom?'custom · ':'')+fmt(new Date(t.pinned_until).getTime()-now)+' left</div>':'';
        var likes=t.likes_count||0;
        var who=t.author||t.username||'admin';
        var tid=String(t.id).replace(/"/g,'');
        var photos=taskPhotos(t);
        var cover=photos[0]||t.cover_url||readTaskCover(t.id)||readTaskCover(t.title)||'';
        var mediaBlock=photos.length?taskPhotosHtml(photos,false):(cover
          ? '<img class="task-cover" src="'+feedThumb(cover,720)+'" data-full="'+cover+'" alt="" loading="lazy" onerror="this.onerror=null;this.src=this.dataset.full"/>'
          : '');
        return '<div class="task-card task-post'+(pinned?' pinned':'')+'" data-task-id="'+tid+'">'
          +'<div style="cursor:pointer">'
          +pinHtml
          +mediaBlock
          +'<div class="task-post-body">'
          +'<div class="task-post-user">@'+esc(who)+'</div>'
          +'<h3>'+esc(t.title||'Task')+'</h3>'
          +'<p>'+esc((t.body||'').slice(0,180))+((t.body||'').length>180?'…':'')+'</p>'
          +'<div class="task-post-meta">❤️ '+likes+(t.resp_count?(' · '+t.resp_count+' proofs'):'')+'</div>'
          +'</div></div>'
          +'<div style="display:flex;gap:8px;padding:0 12px 12px">'
          +'<button class="btn btn-secondary" type="button" style="flex:1;padding:10px" data-like-task="'+tid+'">❤️ Like'+(likes?(' '+likes):'')+'</button>'
          +'<button class="btn btn-primary" type="button" style="flex:1;padding:10px" data-open-task="'+tid+'">💬 Comment</button>'
          +'</div></div>';
      }).join('');
      bindTasksListClicks();
    }


    function openTaskPin(id){
      // Hidden with task paid add-ons (product rule).
      toast('Task pin is not available');
      return;
      var FEATURE_URL=(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan/item/13E99487-F711-43D2-9845-BEF75A3F8CCB');
      var ov=document.getElementById('task-pin-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='task-pin-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:5000;display:flex;align-items:flex-end;justify-content:center;padding:16px';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<div style="background:var(--card);border:1px solid var(--border);border-radius:18px 18px 0 0;width:100%;max-width:480px;padding:18px 16px calc(18px + env(safe-area-inset-bottom))">'
        +'<div style="font-size:18px;font-weight:800;margin-bottom:8px">Pin task</div>'
        +'<p style="color:var(--muted);font-size:14px;line-height:1.45;margin-bottom:10px">Pin this task on top for <strong style="color:var(--orange)">48 hours</strong>.</p>'
        +'<p style="color:var(--muted);font-size:13px;margin-bottom:12px">Price: <strong style="color:var(--orange)">$10</strong></p>'
        +'<a class="btn btn-primary" style="display:block;text-align:center;margin-bottom:10px;text-decoration:none" href="'+FEATURE_URL+'" target="_blank" rel="noopener">Pay on Throne</a>'
        +'<button class="btn btn-secondary" style="width:100%;margin-bottom:8px" type="button" id="btn-task-pin-paid">I paid — confirm</button>'
        +'<button class="btn btn-ghost" style="width:100%" type="button" id="btn-task-pin-cancel">Cancel</button></div>';
      ov.style.display='flex';
      ov.onclick=function(e){if(e.target===ov)ov.style.display='none'};
      document.getElementById('btn-task-pin-cancel').onclick=function(){ov.style.display='none'};
      document.getElementById('btn-task-pin-paid').onclick=async function(){
        ov.style.display='none';
        await notifyAdminPayment({
          kind:'task_pin_request',
          postId:id,
          user:(currentUser&&currentUser.name)||'guest',
          amount:'$10',
          label:'TASK PIN',
          message:'⭐ TASK PIN $10 — task #'+id+' by @'+((currentUser&&currentUser.name)||'guest')
        });
        toast('Pin request sent — admin verifies $10');
      };
    }
    window.openTaskPin=openTaskPin;

    async function openTaskDetail(id){
      try{
      currentTaskId=id;
      var t=tasksCache.find(function(x){return String(x.id)===String(id)});
      if(!t){toast('Task not found');return}
      var body=document.getElementById('task-detail-body');
      if(!body){toast('Task view missing');return}
      showPanel('task-detail');
      t.cover_url=t.cover_url||t.image_url||readTaskCover(t.id)||readTaskCover(t.title)||'';
      var pinned=t.pinned_until&&new Date(t.pinned_until).getTime()>Date.now();
      var resps=[];
      var isOwner=currentUser&&t.author&&String(t.author)===String(currentUser.name);
      var likes=t.likes_count||0;
      var cover=t.cover_url||(taskPhotos(t)[0])||'';
      if(cover){try{saveTaskCover(t.id,cover);saveTaskCover(t.title,cover)}catch(e){}}
      var coverHtml=cover?('<img class="task-cover" src="'+cover+'" alt="" style="width:100%;max-height:70vh;object-fit:contain;background:#0a0a0a;border-radius:12px;margin-bottom:12px"/>'):'';
      try{
        var listCard=document.querySelector('.task-card[data-task-id="'+String(t.id).replace(/"/g,'')+'"]');
        if(listCard && cover && !listCard.querySelector('.task-cover')){
          var body=listCard.querySelector('.task-post-body');
          var media='<img class="task-cover" src="'+cover+'" alt=""/>';
          if(body) body.insertAdjacentHTML('beforebegin', media);
        }
      }catch(e){}
      body.innerHTML=coverHtml+(pinned?'<div class="task-pin">Pinned</div>':'')
        +'<h3 style="margin:0 0 8px">'+esc(t.title)+'</h3>'
        +'<p style="white-space:pre-wrap;color:var(--muted);font-size:14px">'+esc(t.body||'')+'</p>'
        +taskPhotosHtml(taskPhotos(t), true)
        +'<div style="font-size:12px;color:var(--muted);margin:8px 0">By @'+esc(t.author||'admin')+' · ❤️ '+likes+'</div>'
        +'<div style="display:flex;gap:8px;margin:10px 0 4px;flex-wrap:wrap">'
        +'<button class="btn btn-secondary btn-sm" type="button" onclick="likeTask(\''+String(t.id).replace(/'/g,'')+'\')">❤️ Like</button>'
        +'<button class="btn btn-primary btn-sm" type="button" onclick="document.getElementById(\'task-resp-text\')&&document.getElementById(\'task-resp-text\').focus()">Comment</button>'
        +'<button class="btn btn-secondary btn-sm" type="button" style="display:none" onclick="openTaskPin(\''+String(t.id).replace(/'/g,'')+'\')">Pin $10</button>'
        +'<button class="btn btn-remove-led" type="button" style="display:none" onclick="openDeleteTask(\''+String(t.id).replace(/'/g,'')+'\')">Remove $10</button>'
        +'</div>'
        +'<div data-resps-wrap style="font-weight:700;margin:14px 0 8px">Comments</div>'
        +'<div id="task-comments-box">'+(resps.length?resps.map(function(r){
          var media='';
          if(r.media_url){
            var evUrl=typeof publicMediaUrl==='function'?publicMediaUrl(r.media_url):r.media_url;
            if((r.media_type||'').indexOf('video')>=0||/\.mp4|\.webm|\.mov/i.test(evUrl))
              media=typeof lazyVideoHtml==='function'?lazyVideoHtml(evUrl,'',0,''):('<video src="'+evUrl+'" controls playsinline preload="metadata" style="max-width:100%;max-height:220px;border-radius:8px;margin-top:6px"></video>');
            else media='<img src="'+evUrl+'" data-orig="'+evUrl+'" onerror="window.__nfImgRetry&&window.__nfImgRetry(this)" style="max-width:100%;max-height:220px;border-radius:8px;margin-top:6px"/>';
          }
          var isRespOwner=currentUser&&r.username&&String(r.username)===String(currentUser.name);
          return '<div class="task-resp"><strong style="color:var(--orange)" '+(userClickable(r.username)?'onclick="openUser(\''+String(r.username).replace(/'/g,'')+'\')"':'')+'>@'+esc(r.username||'anon')+'</strong><div style="margin-top:4px">'+esc(r.body||'')+'</div>'+media
            +(isRespOwner?'<button class="btn btn-danger btn-sm" type="button" style="margin-top:8px;display:none" onclick="openDeleteTaskResp('+r.id+','+t.id+')">🗑 Remove</button>':'')
            +'</div>';
        }).join(''):'<div class="empty" style="padding:12px">No comments yet — be the first</div>')+'</div>';
      document.getElementById('task-resp-text').value='';
      document.getElementById('task-resp-file').value='';
      document.getElementById('task-resp-preview').innerHTML='';
      taskRespData=null;
      showPanel('task-detail');
      if(sb){
        (async function(){
          try{
            if(!t.image_url){
              var full=await sb.from('tasks').select('image_url').eq('id',id).maybeSingle();
              if(full&&full.data&&full.data.image_url){
                t.image_url=full.data.image_url;
                var imgBox=document.querySelector('#task-detail-body .task-photo-grid, #task-detail-body img.ref');
                if(!imgBox){
                  var h=document.querySelector('#task-detail-body h3');
                  if(h) h.insertAdjacentHTML('afterend', taskPhotosHtml(taskPhotos(t), true));
                }
              }
            }
          }catch(e){}
          try{
            var merged=[];
            try{
              var rr=await sb.from('task_responses').select('id,username,body,media_url,media_type,created_at').eq('task_id',id).order('created_at',{ascending:false}).limit(40);
              merged=merged.concat(rr.data||[]);
            }catch(e){}
            try{
              var nn=await sb.from('notifications').select('id,message,from_username,created_at,type').eq('type','task_comment').order('created_at',{ascending:false}).limit(80);
              (nn.data||[]).forEach(function(n){
                var p=null; try{p=JSON.parse(n.message||'')}catch(e){}
                if(!p)return;
                if(String(p.task_id)!==String(id)) return;
                merged.push({id:n.id,username:p.username||n.from_username,body:p.body||'',media_url:p.media_url,media_type:p.media_type,created_at:p.created_at||n.created_at});
              });
            }catch(e){}
            try{
              var loc=JSON.parse(localStorage.getItem('rs_task_comments')||'[]')||[];
              loc.forEach(function(r){ if(String(r.task_id)===String(id)) merged.push(r); });
            }catch(e){}
            var seen={};
            resps=merged.filter(function(r){
              var k=(r.username||'')+'|'+(r.body||'')+'|'+(r.media_url||'');
              if(seen[k]) return false; seen[k]=1; return true;
            });
            var holder=document.getElementById('task-comments-box');
            if(holder){
              holder.innerHTML=resps.length?resps.map(function(r){
                var media='';
                if(r.media_url){
                  if((r.media_type||'').indexOf('video')>=0||/\.mp4|\.webm|\.mov/i.test(r.media_url))
                    media='<video src="'+r.media_url+'" controls playsinline style="max-width:100%;max-height:220px;border-radius:8px;margin-top:6px"></video>';
                  else media='<img src="'+r.media_url+'" style="max-width:100%;max-height:220px;border-radius:8px;margin-top:6px"/>';
                }
                return '<div class="task-resp"><strong style="color:var(--orange)">@'+esc(r.username||'anon')+'</strong><div style="margin-top:4px">'+esc(r.body||'')+'</div>'+media+'</div>';
              }).join(''):'<div class="empty" style="padding:12px">No comments yet — be the first</div>';
            }
          }catch(e){}
        })();
      }
      }catch(err){console.warn(err);toast('Could not open');}
    }
    window.openTaskDetail=openTaskDetail;

    function likeTask(id){
      var key='rs_task_liked_'+id;
      if(localStorage.getItem(key)==='1'){toast('Already liked');return}
      var t=tasksCache.find(function(x){return String(x.id)===String(id)});
      var prevCount=t?Number(t.likes_count)||0:0;
      var nextCount=prevCount+1;
      if(t){t.likes_count=nextCount}
      if(!sb || (typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
        if(t) t.likes_count=prevCount;
        noteSupabaseOutage('sb_outage');
        toast('Backend unavailable — like not saved');
        return;
      }
      try{
        sb.from('tasks').update({likes_count:nextCount}).eq('id',id).select('likes_count').maybeSingle().then(function(up){
          if(up&&up.error){
            if(t) t.likes_count=prevCount;
            noteSupabaseOutage(up.error);
            toast('Backend unavailable — like not saved');
            return;
          }
          if(!up||!up.data){
            if(t) t.likes_count=prevCount;
            toast('Like not saved — try again');
            return;
          }
          localStorage.setItem(key,'1');
          if(t&&up.data.likes_count!=null) t.likes_count=Number(up.data.likes_count)||nextCount;
          toast('❤️ Liked');
          try{loadTasks()}catch(e){}
          try{loadPrintDirty()}catch(e){}
          if(currentTaskId&&String(currentTaskId)===String(id))try{openTaskDetail(id)}catch(e){}
        }).catch(function(e){
          if(t) t.likes_count=prevCount;
          noteSupabaseOutage(e);
          toast('Backend unavailable — like not saved');
        });
      }catch(e){
        if(t) t.likes_count=prevCount;
        noteSupabaseOutage(e);
        toast('Backend unavailable — like not saved');
      }
      window.likeTask=likeTask;
    }

    function openDeleteTask(id){
      // Hidden on purpose (product rule): delete-task payments are not sold.
      toast('Delete task is not available');
      return;
      window.__deleteTaskId=id;
      var ov=document.getElementById('task-delete-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='task-delete-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:5000;display:flex;align-items:center;justify-content:center;padding:16px';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<div style="max-width:360px;width:100%;background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px">'
        +'<h3 style="margin:0 0 8px">🗑 Delete task — $10</h3>'
        +'<p style="font-size:13px;color:var(--muted);margin:0 0 12px">Pay $10 to permanently delete this task.</p>'
        
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:10px" onclick="startPayTicket({kind:\'task_delete\',label:\'Delete task\',amount:\'$10\'})">Pay $10 — ticket</button>'
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:6px" onclick="confirmDeleteTaskPaid()">I paid — confirm</button>'
        +'<button class="btn btn-ghost" type="button" style="width:100%" onclick="document.getElementById(\'task-delete-modal\').style.display=\'none\'">Cancel</button>'
        +'</div>';
      ov.style.display='flex';
      ov.onclick=function(e){if(e.target===ov)ov.style.display='none'};
    }
    async function confirmDeleteTaskPaid(){
      var id=window.__deleteTaskId;
      if(!id)return;
      await notifyAdminPayment({
        kind:'task_delete_request',
        postId:id,
        user:(currentUser&&currentUser.name)||'guest',
        amount:'$10',
        label:'DELETE TASK',
        message:'🗑 TASK DELETE $10 — task #'+id+' by @'+((currentUser&&currentUser.name)||'guest')
      });
      var ov=document.getElementById('task-delete-modal');
      if(ov)ov.style.display='none';
      toast('Delete request sent — admin verifies $10 then removes task');
      showPanel('tasks');
    }
    function openDeleteTaskResp(respId, taskId){
      // Hidden on purpose (product rule): delete-task payments are not sold.
      toast('Delete task is not available');
      return;
      window.__deleteRespId=respId;
      window.__deleteRespTaskId=taskId;
      var ov=document.getElementById('task-resp-delete-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='task-resp-delete-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:5000;display:flex;align-items:center;justify-content:center;padding:16px';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<div style="max-width:360px;width:100%;background:var(--card);border:1px solid var(--border);border-radius:16px;padding:16px">'
        +'<h3 style="margin:0 0 8px">🗑 Delete response — $10</h3>'
        +'<p style="font-size:13px;color:var(--muted);margin:0 0 12px">Pay $10 to permanently delete your response.</p>'
        
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:10px" onclick="startPayTicket({kind:\'task_delete\',label:\'Delete task\',amount:\'$10\'})">Pay $10 — ticket</button>'
        +'<button class="btn btn-secondary" type="button" style="width:100%;margin-bottom:6px" onclick="confirmDeleteTaskRespPaid()">I paid — confirm</button>'
        +'<button class="btn btn-ghost" type="button" style="width:100%" onclick="document.getElementById(\'task-resp-delete-modal\').style.display=\'none\'">Cancel</button>'
        +'</div>';
      ov.style.display='flex';
      ov.onclick=function(e){if(e.target===ov)ov.style.display='none'};
    }
    async function confirmDeleteTaskRespPaid(){
      var id=window.__deleteRespId;
      var taskId=window.__deleteRespTaskId;
      if(!id)return;
      await notifyAdminPayment({
        kind:'task_resp_delete_request',
        postId:taskId||id,
        user:(currentUser&&currentUser.name)||'guest',
        amount:'$10',
        label:'DELETE TASK RESPONSE',
        message:'🗑 TASK RESPONSE DELETE $10 — resp #'+id+' task #'+(taskId||'?')+' by @'+((currentUser&&currentUser.name)||'guest')
      });
      var ov=document.getElementById('task-resp-delete-modal');
      if(ov)ov.style.display='none';
      toast('Request sent — admin verifies $10 then deletes response');
      if(taskId)openTaskDetail(taskId);
    }


    /* ========== RUIN ROULETTE (16) ========== */
    var rouletteAngle=0;
    var rouletteSpinning=false;
    var lastRouletteOpt=null;
    var lastRoulettePlayId=null;
    var PAY10_URL=(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan/item/13E99487-F711-43D2-9845-BEF75A3F8CCB');
    var ROULETTE_OPTIONS = [
      {title:'Confession video', desc:'Film 20s at home. Say your name and “I pay to be exposed.” Face on camera. Post the video.', pay:true, color:'#5b21b6'},
      {title:'Humiliation video', desc:'Film 15s on your knees saying “I am a pathetic pig.” Shirt up or off. Post it.', pay:false, color:'#4c1d95'},
      {title:'Naked kneel photo', desc:'Fully naked, on your knees, hands on thighs, looking at the camera. Bedroom or bathroom. Post the photo.', pay:false, color:'#7048e8'},
      {title:'Owned on skin', desc:'Write ruiningsubs.com on your chest. Face + writing in one photo. Post it.', pay:false, color:'#ae3ec9'},
      {title:'Beg on camera', desc:'Video, 12s, looking down: “Please keep me exposed.” Kneeling. Post it.', pay:false, color:'#c2255c'},
      {title:'Loser mirror', desc:'Underwear or naked. Note “LOSER” on your forehead. Mirror photo. Post it.', pay:false, color:'#4263eb'},
      {title:'Sock gag photo', desc:'Used sock in your mouth. Face photo at home. Post it.', pay:false, color:'#e03131'},
      {title:'Underwear on head', desc:'Worn underwear on your head, eyes visible. Photo. Post it.', pay:false, color:'#c92a2a'},
      {title:'Spit chest', desc:'Spit on your chest. Photo. Caption: “I do what I am told.” Post it.', pay:false, color:'#1c7ed6'},
      {title:'Hands behind back', desc:'Kneel, hands behind your back, naked or underwear. Photo from the front. Post it.', pay:false, color:'#0ca678'},
      {title:'Ass up photo', desc:'On the bed, face down, ass up, underwear down or off. Face optional. Post it.', pay:false, color:'#37b24d'},
      {title:'Spread on bed', desc:'Sit on the bed, legs open to the camera. Naked. Face optional. Post it.', pay:true, color:'#74b816'},
      {title:'Timer confession', desc:'Video next to a clock. Say the time and “I belong on RuiningSubs.” Post it.', pay:false, color:'#5b21b6'},
      {title:'Write EXPOSED PIG', desc:'Write EXPOSED PIG on paper, hold it under your chin, kneeling. Photo. Post it.', pay:false, color:'#4c1d95'},
      {title:'Shirt up inspection', desc:'Pull your shirt up, hands behind head, standing. Photo front. Post it.', pay:false, color:'#7048e8'},
      {title:'Floor pig', desc:'On all fours on the bedroom floor. Look back at the camera. Photo. Post it.', pay:false, color:'#ae3ec9'},
      {title:'Wallet next to face', desc:'Hold your wallet (hide numbers) next to your face. Caption: “take it.” Post it.', pay:false, color:'#c2255c'},
      {title:'Voice shame', desc:'Video saying your first name and “I am a paying loser.” 15s. Post it.', pay:false, color:'#4263eb'},
      {title:'Two angles', desc:'Same pose, front and back, at home. Post both photos.', pay:false, color:'#e03131'},
      {title:'Count to 20', desc:'Video kneeling, counting out loud to 20. Naked or underwear. Post it.', pay:false, color:'#c92a2a'},
      {title:'Caption trap', desc:'New post titled with your city + “ruin me” plus a kneeling photo. Keep it up.', pay:false, color:'#1c7ed6'},
      {title:'Repost your worst', desc:'Repost your most embarrassing old photo. Caption: “I still am this.”', pay:false, color:'#0ca678'},
      {title:'Blindfold kneel', desc:'Blindfold or shirt over eyes, kneeling, naked. Photo. Post it.', pay:true, color:'#37b24d'},
      {title:'Collar pose', desc:'Anything as a collar (belt, tie). Kneeling photo. Post it.', pay:false, color:'#74b816'},
      {title:'Feet first', desc:'Photo of your bare feet toward the camera, then your kneeling body. Post both.', pay:false, color:'#5b21b6'},
      {title:'Sorry video', desc:'20s video apologizing for being online. On your knees. Post it.', pay:false, color:'#4c1d95'},
      {title:'Chest writing 2', desc:'Write PIG on your stomach. Photo, face in frame. Post it.', pay:false, color:'#7048e8'},
      {title:'Doorway wait', desc:'Stand in a bedroom doorway, hands at sides, underwear only. Photo. Post it.', pay:false, color:'#ae3ec9'},
      {title:'🔒 PERMANENT POST', desc:'Publish your proof as a PERMANENT Wall post. You must confirm permanence before posting. Free deletion will NOT be available for that post.', pay:false, color:'#7f1d1d', permanent:true, deletion_tier:'permanent'},
      {title:'🗑️ FREE DELETE', desc:'Publish your proof with FREE DELETION enabled. You may remove that post later without paying the usual 10 Coins.', pay:false, color:'#0ca678', free_delete:true, deletion_tier:'deletable'},
      {title:'🏆 PINNED 48h', desc:'Lucky spin — your latest post is pinned on Spotlight for 48 hours with the roulette badge.', pay:false, color:'#f5c518', pin:true, pin_prize:true},
      {title:'📅 +10 DAYS', desc:'Win reward — extend one of your timed posts by +10 real days (server updates expires_at).', pay:false, color:'#f5c518', extend_10d:true},
    ];
    var FC_PACKS = [
      {usd:5, coins:60, url:THRONE_PACK_5, paypal:PAYPAL_ME+'/5'},
      {usd:10, coins:110, url:THRONE_PACK_10, paypal:PAYPAL_ME+'/10'},
      {usd:25, coins:300, url:THRONE_PACK_25, paypal:PAYPAL_ME+'/25'},
      {usd:50, coins:600, url:THRONE_PACK_50, paypal:PAYPAL_ME+'/50'},
      {usd:99, coins:1200, url:THRONE_PACK_99, paypal:PAYPAL_ME+'/99'}
    ];
    var FC_COSTS = {pin:10, pin7:10, pin30:10, print:350, roulette:10, roulette_spin:10, roulette_pack:10, dice:10, dice_roll:10, dice_pack:10, tic_tac_toe_pack:10, triki_pack:10, delete:10, vanish:200, page:1000};
    var ROULETTE_FREE_PER_DAY=3; // legacy alias — 3 free uses per recovery cycle
    var GAME_FREE_USES=3;
    var GAME_FREE_RECOVERY_MS=24*60*60*1000; // 24h after the 3rd free use
    var GAME_PACK_USES=10;
    var DICE_PACK_FC=10;
    var TTT_PACK_FC=10;
    var ROULETTE_PACK_SPINS=10;
    var ROULETTE_PACK_FC=10;
    var RS_LIVE_GAMES={roulette:1,dice:1,tic_tac_toe:1};
    var RS_GAME_BADGES={
      roulette:{label:'ROULETTE',tag:'game_badge_roulette',panel:'roulette',emoji:'🎡'},
      dice:{label:'DICE',tag:'game_badge_dice',panel:'dice',emoji:'🎲'},
      tic_tac_toe:{label:'TIC-TAC-TOE',tag:'game_badge_ttt',panel:'challenges',emoji:'❌'},
      challenges:{label:'CHALLENGE',tag:'game_badge_challenge',panel:'challenges',emoji:'🏆'}
    };
    function detectGameOrigin(p){
      if(!p) return '';
      try{
        if(p.game_origin && RS_GAME_BADGES[p.game_origin]) return String(p.game_origin);
        if(p.gameOrigin && RS_GAME_BADGES[p.gameOrigin]) return String(p.gameOrigin);
      }catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg)) tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      for(var i=0;i<tg.length;i++){
        if(tg[i].indexOf('game_origin:')===0){
          var go=tg[i].slice('game_origin:'.length);
          if(RS_GAME_BADGES[go]) return go;
        }
      }
      if(tg.indexOf('game_badge_roulette')>=0||tg.indexOf('roulette_task')>=0) return 'roulette';
      if(tg.indexOf('game_badge_dice')>=0||tg.indexOf('exposure_dice')>=0) return 'dice';
      if(tg.indexOf('game_badge_ttt')>=0||tg.indexOf('ttt_challenge')>=0) return 'tic_tac_toe';
      if(tg.indexOf('game_badge_challenge')>=0||tg.indexOf('challenge_proof')>=0) return 'challenges';
      if(tg.indexOf('roulette')>=0 && typeof isRouletteWallPost==='function' && isRouletteWallPost(p)) return 'roulette';
      return '';
    }
    function gameOriginBadgeHtml(p){
      var id=detectGameOrigin(p);
      if(!id||!RS_GAME_BADGES[id]) return '';
      var b=RS_GAME_BADGES[id];
      return '<button type="button" class="game-origin-badge" data-open-game-badge="'+esc(id)+'" style="margin-left:6px;font-size:10px;font-weight:900;letter-spacing:.4px;color:#111;background:linear-gradient(135deg,#f5c518,#ff6a00);border:0;border-radius:999px;padding:3px 8px;cursor:pointer;min-height:28px">'+esc(b.label)+'</button>';
    }
    function openGameFromBadge(id){
      id=String(id||'');
      if(id==='roulette'){ try{window.__gamesToolReturn=null;openRoulette()}catch(e){showPanel('roulette')} return; }
      if(id==='dice'){ try{window.__gamesToolReturn=null;openDiceGame()}catch(e){showPanel('dice')} return; }
      if(id==='tic_tac_toe'){ try{openChallengesHub();startTicTacToeMenu()}catch(e){showPanel('challenges')} return; }
      if(id==='challenges'){ try{openChallengesHub()}catch(e){showPanel('challenges')} return; }
    }
    // —— Centralized game task store (shared by Roulette / Dice / TTT / Challenges) ——
    function loadGameTasks(){
      try{return JSON.parse(localStorage.getItem('rs_game_tasks')||'{}')||{}}catch(e){return{}}
    }
    function saveGameTasks(m){
      try{localStorage.setItem('rs_game_tasks',JSON.stringify(m||{}))}catch(e){}
    }
    function gameTaskUserKey(){
      try{return String((currentUser&&currentUser.name)||coinUserId()||'guest').replace(/^@/,'').toLowerCase()}catch(e){return 'guest'}
    }
    function listGameTasksForUser(){
      var m=loadGameTasks();
      var u=gameTaskUserKey();
      var arr=Array.isArray(m[u])?m[u].slice():[];
      // Merge alternate identity keys so pending tasks survive login/anon quirks.
      try{
        var alts=[];
        try{alts.push(String(coinUserId()||'').replace(/^@/,'').toLowerCase())}catch(e){}
        try{alts.push(String(localStorage.getItem('rs_uid')||'').replace(/^@/,'').toLowerCase())}catch(e){}
        alts.push('guest');
        var seen={};
        arr.forEach(function(t){ if(t&&t.id) seen[t.id]=1; });
        alts.forEach(function(k){
          if(!k||k===u||!Array.isArray(m[k])) return;
          m[k].forEach(function(t){
            if(!t||!t.id||seen[t.id]) return;
            seen[t.id]=1;
            arr.push(t);
          });
        });
      }catch(e){}
      return arr.filter(Boolean);
    }
    function persistGameTasksForUser(arr){
      var m=loadGameTasks();
      m[gameTaskUserKey()]=(arr||[]).slice(0,40);
      saveGameTasks(m);
    }
    function findGameTask(taskId){
      var arr=listGameTasksForUser();
      for(var i=0;i<arr.length;i++) if(arr[i]&&String(arr[i].id)===String(taskId)) return arr[i];
      return null;
    }
    function findGameTaskBySession(gameId, sessionId){
      var arr=listGameTasksForUser();
      for(var i=0;i<arr.length;i++){
        var t=arr[i];
        if(!t) continue;
        if(String(t.gameId||'')===String(gameId||'') && String(t.sessionId||'')===String(sessionId||'')) return t;
      }
      return null;
    }
    function assignGameTask(opts){
      opts=opts||{};
      var gameId=String(opts.gameId||'challenges');
      var sessionId=String(opts.sessionId||opts.playId||('sess_'+Date.now().toString(36)));
      var existing=findGameTaskBySession(gameId, sessionId);
      if(existing && existing.status!=='completed'){
        // Idempotent: same match/spin never duplicates a pending task.
        if(opts.challengeId) existing.challengeId=opts.challengeId;
        if(opts.title) existing.title=opts.title;
        if(opts.desc) existing.desc=opts.desc;
        if(opts.instructions) existing.instructions=opts.instructions;
        if(opts.wear) existing.wear=opts.wear;
        if(opts.pose) existing.pose=opts.pose;
        if(opts.proof) existing.proof=opts.proof;
        if(opts.where) existing.where=opts.where;
        existing.updatedAt=Date.now();
        var arr0=listGameTasksForUser().map(function(t){return (t&&t.id===existing.id)?existing:t});
        persistGameTasksForUser(arr0);
        window.__activeGameTaskId=existing.id;
        return existing;
      }
      var id='gt_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var task={
        id:id,
        gameId:gameId,
        sessionId:sessionId,
        challengeId:opts.challengeId||null,
        title:String(opts.title||'Game task'),
        desc:String(opts.desc||''),
        instructions:String(opts.instructions||opts.desc||''),
        wear:opts.wear?String(opts.wear):'',
        pose:opts.pose?String(opts.pose):'',
        proof:opts.proof?String(opts.proof):'',
        where:opts.where?String(opts.where):'',
        status:'assigned', // assigned | accepted | completed
        badge:opts.badge||gameId,
        requireMedia:opts.requireMedia!==false,
        permanent:!!opts.permanent,
        free_delete:!!opts.free_delete,
        deletion_tier:opts.deletion_tier||'',
        postId:null,
        createdAt:Date.now(),
        updatedAt:Date.now(),
        acceptedAt:null,
        completedAt:null
      };
      var arr=listGameTasksForUser();
      arr.unshift(task);
      persistGameTasksForUser(arr);
      window.__activeGameTaskId=task.id;
      try{localStorage.setItem('rs_active_game_task', JSON.stringify({id:task.id,at:Date.now()}))}catch(e){}
      return task;
    }
    function acceptGameTask(taskId){
      var arr=listGameTasksForUser();
      var found=null;
      for(var i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===String(taskId)){
          // Opening alone must NOT complete — only mark accepted.
          if(arr[i].status==='assigned') arr[i].status='accepted';
          arr[i].acceptedAt=arr[i].acceptedAt||Date.now();
          arr[i].updatedAt=Date.now();
          found=arr[i];
          break;
        }
      }
      if(found) persistGameTasksForUser(arr);
      if(found) window.__activeGameTaskId=found.id;
      return found;
    }
    function completeGameTask(taskId, postId){
      var arr=listGameTasksForUser();
      var found=null;
      for(var i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===String(taskId)){
          arr[i].status='completed';
          arr[i].postId=postId?String(postId):arr[i].postId;
          arr[i].completedAt=Date.now();
          arr[i].updatedAt=Date.now();
          found=arr[i];
          break;
        }
      }
      if(found) persistGameTasksForUser(arr);
      try{
        if(found&&(found.gameId==='roulette'||found.gameId==='dice')){
          renderProgressiveTasks(found.gameId);
        }
      }catch(e){}
      return found;
    }
    function pendingGameTasks(){
      return listGameTasksForUser().filter(function(t){return t&&t.status!=='completed'});
    }
    // —— Expandable catalog tasks + points (Coins stay separate) ——
    var RS_TASK_CATALOG_SEED=[
      {id:'pub_wall_photo',name:'Upload to the Wall',description:'Publish one clear photo on the Wall with a short caption.',requirements:'Photo post on Wall',game:'all',category:'publication',difficulty:'easy',points:15,proof_type:'wall_post'},
      {id:'pub_share_x',name:'Share a public link on X',description:'Publish a post, then share its public link on Twitter/X.',requirements:'Public URL + X share link',game:'all',category:'publication',difficulty:'medium',points:40,proof_type:'link'},
      {id:'pub_share_profile',name:'Share your profile',description:'Share your Ruining Subs profile on social media.',requirements:'Screenshot or link of the share',game:'all',category:'publication',difficulty:'easy',points:25,proof_type:'link'},
      {id:'pub_video_challenge',name:'Publish a challenge video',description:'Record yourself completing a challenge and publish the video.',requirements:'Video post with challenge named',game:'all',category:'publication',difficulty:'hard',points:60,proof_type:'video'},
      {id:'pub_invite_user',name:'Invite another user',description:'Invite another person to join and participate.',requirements:'Invite proof for admin verify',game:'all',category:'publication',difficulty:'medium',points:35,proof_type:'admin_verify'},
      {id:'pose_specific',name:'Complete a specific pose',description:'Hold the designated pose clearly for the camera.',requirements:'One clear pose photo',game:'dice',category:'pose',difficulty:'easy',points:20,proof_type:'photo'},
      {id:'pose_three_angles',name:'Three angles',description:'Take three photographs from different angles of the same pose.',requirements:'Three photos · different angles',game:'dice',category:'pose',difficulty:'medium',points:35,proof_type:'photo'},
      {id:'pose_recreate_dice',name:'Recreate the dice pose',description:'Recreate Wear + Pose from Exposure Dice and publish proof.',requirements:'Photo matching dice result',game:'dice',category:'pose',difficulty:'medium',points:30,proof_type:'wall_post'},
      {id:'pose_wall_proof',name:'Photographic proof on the Wall',description:'Publish photographic proof of your pose challenge on the Wall.',requirements:'Wall photo post',game:'dice',category:'pose',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'pose_mirror',name:'Mirror inspection',description:'Mirror selfie holding inspection pose — hands behind head.',requirements:'Mirror photo',game:'dice',category:'pose',difficulty:'easy',points:18,proof_type:'photo'},
      {id:'obey_instruction',name:'Follow a specific instruction',description:'Follow the written instruction exactly and submit proof.',requirements:'Photo or video matching instruction',game:'roulette',category:'obedience',difficulty:'medium',points:30,proof_type:'photo'},
      {id:'obey_designated',name:'Complete a designated challenge',description:'Complete the challenge landed on the wheel and publish proof.',requirements:'Proof matching roulette task',game:'roulette',category:'obedience',difficulty:'medium',points:35,proof_type:'wall_post'},
      {id:'obey_record',name:'Record yourself completing a challenge',description:'Record a short video completing a designated challenge.',requirements:'Video ≤ 60s',game:'roulette',category:'obedience',difficulty:'hard',points:55,proof_type:'video'},
      {id:'obey_publish_proof',name:'Publish proof of completion',description:'Publish proof that you completed your accepted challenge.',requirements:'Wall post with proof media',game:'roulette',category:'obedience',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'obey_written_apology',name:'Written apology on camera',description:'Write RUINED on paper, hold it on camera, and publish.',requirements:'Photo with handwritten RUINED',game:'roulette',category:'obedience',difficulty:'easy',points:22,proof_type:'photo'},
      {id:'ttt_defeat_photo',name:'Defeat photo',description:'After a Triki loss, publish a clear defeat photo on the Wall.',requirements:'Photo proof · mention defeat',game:'tic_tac_toe',category:'defeat',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'ttt_defeat_video',name:'Defeat video',description:'Record a short apology/defeat video after losing Triki.',requirements:'Video ≤ 45s',game:'tic_tac_toe',category:'defeat',difficulty:'medium',points:40,proof_type:'video'},
      {id:'ttt_three_wins_boast',name:'Three-win boast',description:'If you win a 3-game Triki session, publish a victory boast post.',requirements:'Wall post celebrating 3 wins',game:'tic_tac_toe',category:'victory',difficulty:'medium',points:45,proof_type:'wall_post'},
      {id:'ttt_kneel_photo',name:'Kneel after defeat',description:'Kneeling photo after a Triki loss — hands on thighs.',requirements:'Kneeling photo',game:'tic_tac_toe',category:'defeat',difficulty:'easy',points:25,proof_type:'photo'},
      {id:'prog_daily_wall',name:'Daily Wall proof',description:'Publish one proof post on the Wall today.',requirements:'One Wall post today',game:'all',category:'progressive',difficulty:'easy',points:12,proof_type:'wall_post'},
      {id:'prog_week_streak',name:'Three proofs in a week',description:'Complete three proof posts within seven days.',requirements:'Admin verify streak',game:'all',category:'progressive',difficulty:'hard',points:80,proof_type:'admin_verify'},
      {id:'prog_public_caption',name:'Public exposure caption',description:'Publish a post with an exposure caption naming Ruining Subs.',requirements:'Caption includes ruiningsubs',game:'all',category:'progressive',difficulty:'medium',points:28,proof_type:'wall_post'},
      {id:'prog_video_hold',name:'Hold and count',description:'Hold a pose and count out loud to 15 on video, then publish.',requirements:'Video with audible count',game:'dice',category:'progressive',difficulty:'medium',points:38,proof_type:'video'},
      {id:'prog_multi_game',name:'Cross-game proof',description:'Complete one proof from Roulette and one from Dice (any order).',requirements:'Two proofs · admin verify',game:'all',category:'progressive',difficulty:'hard',points:70,proof_type:'admin_verify'},
      {id:'soc_comment_support',name:'Comment on a Wall post',description:'Leave a comment on another user\'s Wall post.',requirements:'Link or screenshot of comment',game:'all',category:'social',difficulty:'easy',points:10,proof_type:'link'},
      {id:'soc_feature_request',name:'Nominate for spotlight',description:'Nominate another post for spotlight (admin reviews).',requirements:'Post ID + reason',game:'all',category:'social',difficulty:'easy',points:15,proof_type:'admin_verify'}
    ];
    var __taskCatalogCache=null;
    var __taskPointsCache=0;
    function loadCatalogProgress(){
      try{return JSON.parse(localStorage.getItem('rs_task_catalog_progress')||'{}')||{}}catch(e){return{}}
    }
    function saveCatalogProgress(m){
      try{localStorage.setItem('rs_task_catalog_progress',JSON.stringify(m||{}))}catch(e){}
    }
    function loadPointsLedger(){
      try{return JSON.parse(localStorage.getItem('rs_points_ledger')||'{}')||{}}catch(e){return{}}
    }
    function savePointsLedger(m){
      try{localStorage.setItem('rs_points_ledger',JSON.stringify(m||{}))}catch(e){}
    }
    function pointsUserKey(){
      try{return String((currentUser&&currentUser.name)||coinUserId()||'guest').replace(/^@/,'').toLowerCase()}catch(e){return 'guest'}
    }
    function getLocalPointsBalance(){
      var led=loadPointsLedger();
      var u=pointsUserKey();
      var rows=Array.isArray(led[u])?led[u]:[];
      var bal=0,seen={};
      rows.forEach(function(r){
        if(!r) return;
        var k=String(r.action||'')+'|'+String(r.ref_id||'');
        if(seen[k]) return;
        seen[k]=1;
        bal+=Number(r.amount)||0;
      });
      return Math.max(0,bal);
    }
    function creditLocalPoints(action, amount, refId, meta){
      var led=loadPointsLedger();
      var u=pointsUserKey();
      var rows=Array.isArray(led[u])?led[u]:[];
      var key=String(action)+'|'+String(refId);
      for(var i=0;i<rows.length;i++){
        if(String(rows[i].action)+'|'+String(rows[i].ref_id)===key) return {ok:true,reused:true,balance:getLocalPointsBalance()};
      }
      rows.unshift({action:action,amount:Number(amount)||0,ref_id:String(refId),meta:meta||{},at:Date.now()});
      led[u]=rows.slice(0,200);
      savePointsLedger(led);
      __taskPointsCache=getLocalPointsBalance();
      return {ok:true,reused:false,balance:__taskPointsCache};
    }
    function catalogProgressFor(taskId){
      var m=loadCatalogProgress();
      var u=pointsUserKey();
      var map=(m[u]&&typeof m[u]==='object')?m[u]:{};
      return map[taskId]||null;
    }
    function setCatalogProgress(taskId, patch){
      var m=loadCatalogProgress();
      var u=pointsUserKey();
      if(!m[u]||typeof m[u]!=='object') m[u]={};
      m[u][taskId]=Object.assign({}, m[u][taskId]||{}, patch||{}, {updated_at:Date.now()});
      saveCatalogProgress(m);
      return m[u][taskId];
    }
    function statusUiLabel(st){
      st=String(st||'available').toLowerCase();
      if(st==='in_progress'||st==='accepted'||st==='assigned') return 'IN PROGRESS';
      if(st==='pending_review'||st==='pending'||st==='submitted') return 'PENDING REVIEW';
      if(st==='completed') return 'COMPLETED';
      if(st==='rejected') return 'REJECTED';
      return 'AVAILABLE';
    }
    async function apiGameTasks(payload){
      payload=payload||{};
      try{
        if(!payload.user) payload.user=coinUserId();
      }catch(e){}
      var r=await fetch('/api/game-tasks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store'});
      return await r.json().catch(function(){return{ok:false}});
    }
    async function fetchTaskCatalog(game){
      game=String(game||'all');
      var list=RS_TASK_CATALOG_SEED.slice();
      try{
        var q='/api/game-tasks?action=list_catalog&game='+encodeURIComponent(game)+'&user='+encodeURIComponent(coinUserId());
        var r=await fetch(q,{cache:'no-store'});
        var j=await r.json().catch(function(){return null});
        if(j&&j.ok&&Array.isArray(j.catalog)&&j.catalog.length){
          list=j.catalog;
          if(j.points!=null) __taskPointsCache=Number(j.points)||0;
        } else {
          __taskPointsCache=getLocalPointsBalance();
        }
      }catch(e){
        __taskPointsCache=getLocalPointsBalance();
      }
      __taskCatalogCache=list;
      return list.filter(function(t){
        if(!t||t.active===false) return false;
        var g=String(t.game||'all');
        return g==='all'||g===game;
      });
    }
    function taskListElForGame(game){
      if(game==='dice') return document.getElementById('dice-task-list');
      if(game==='tic_tac_toe') return document.getElementById('ttt-task-list');
      if(game==='roulette') return document.getElementById('roulette-catalog-list');
      return null;
    }
    function pointsElForGame(game){
      if(game==='dice') return document.getElementById('dice-points-bal');
      if(game==='tic_tac_toe') return document.getElementById('ttt-points-bal');
      if(game==='roulette') return document.getElementById('roulette-points-bal');
      return null;
    }
    // —— Progressive play tasks (Roulette / Dice): max 3 per game, one per play ——
    var PROGRESSIVE_TASK_MAX=3;
    function progressiveStoreKey(){ return 'rs_progressive_play_tasks'; }
    function loadProgressiveStore(){
      try{return JSON.parse(localStorage.getItem(progressiveStoreKey())||'{}')||{}}catch(e){return{}}
    }
    function saveProgressiveStore(m){
      try{localStorage.setItem(progressiveStoreKey(),JSON.stringify(m||{}))}catch(e){}
    }
    function progressiveUserBucket(){
      var m=loadProgressiveStore();
      var u=gameTaskUserKey();
      if(!m[u]||typeof m[u]!=='object') m[u]={roulette:[],dice:[]};
      if(!Array.isArray(m[u].roulette)) m[u].roulette=[];
      if(!Array.isArray(m[u].dice)) m[u].dice=[];
      return {store:m,user:u,bucket:m[u]};
    }
    function getProgressiveEntries(game){
      game=String(game||'');
      if(game!=='roulette'&&game!=='dice') return [];
      var ctx=progressiveUserBucket();
      return (ctx.bucket[game]||[]).slice(0,PROGRESSIVE_TASK_MAX);
    }
    function syncProgressiveEntryStatus(entry){
      if(!entry) return entry;
      try{
        var gt=entry.taskId?findGameTask(entry.taskId):findGameTaskBySession(entry.game, entry.playId);
        if(gt){
          entry.taskId=gt.id;
          entry.status=gt.status||entry.status||'assigned';
          if(gt.postId) entry.postId=gt.postId;
        }
      }catch(e){}
      return entry;
    }
    function listProgressiveTasks(game){
      return getProgressiveEntries(game).map(function(e){
        e=syncProgressiveEntryStatus(Object.assign({},e,{game:game}));
        var gt=e.taskId?findGameTask(e.taskId):null;
        return {
          entry:e,
          task:gt||{
            id:e.taskId||('prog_'+e.playId),
            gameId:game,
            sessionId:e.playId,
            title:e.title||'Task',
            desc:e.desc||'',
            instructions:e.instructions||e.desc||'',
            status:e.status||'assigned',
            wear:e.wear||'',
            pose:e.pose||'',
            proof:e.proof||'',
            where:e.where||'',
            permanent:!!e.permanent,
            free_delete:!!e.free_delete,
            deletion_tier:e.deletion_tier||''
          }
        };
      });
    }
    function persistProgressiveEntries(game, arr){
      var ctx=progressiveUserBucket();
      ctx.bucket[game]=(arr||[]).slice(0,PROGRESSIVE_TASK_MAX);
      ctx.store[ctx.user]=ctx.bucket;
      saveProgressiveStore(ctx.store);
    }
    /**
     * After a completed play: append one challenge (max 3). Idempotent per playId.
     * Does not consume another play. Returns the assigned game task or null if capped.
     */
    function registerProgressivePlayTask(game, playId, opts){
      opts=opts||{};
      game=String(game||'');
      playId=String(playId||'').trim();
      if((game!=='roulette'&&game!=='dice')||!playId) return null;
      var entries=getProgressiveEntries(game);
      var existing=null;
      for(var i=0;i<entries.length;i++){
        if(String(entries[i].playId)===playId){ existing=entries[i]; break; }
      }
      if(existing){
        var reused=assignGameTask(Object.assign({},opts,{
          gameId:game,
          sessionId:playId,
          challengeId:opts.challengeId||existing.challengeId||null,
          title:opts.title||existing.title,
          desc:opts.desc||existing.desc,
          instructions:opts.instructions||existing.instructions||opts.desc||existing.desc
        }));
        existing.taskId=reused&&reused.id||existing.taskId;
        existing.status=(reused&&reused.status)||existing.status||'assigned';
        persistProgressiveEntries(game, entries);
        try{renderProgressiveTasks(game)}catch(e){}
        return reused;
      }
      // If all 3 slots completed, start a fresh progressive session.
      if(entries.length>=PROGRESSIVE_TASK_MAX){
        var allDone=entries.every(function(e){
          e=syncProgressiveEntryStatus(e);
          return String(e.status||'')==='completed';
        });
        if(allDone){
          entries=[];
        }else{
          try{renderProgressiveTasks(game)}catch(e){}
          try{toast('You already have 3 challenges — pick any below. New plays won’t add more until these are done.')}catch(e2){}
          return null; // already have 3 active/pending — no 4th
        }
      }
      var gt=assignGameTask(Object.assign({},opts,{
        gameId:game,
        sessionId:playId,
        badge:opts.badge||game
      }));
      entries.push({
        playId:playId,
        taskId:gt&&gt.id||null,
        challengeId:opts.challengeId||null,
        title:opts.title||(gt&&gt.title)||'Task',
        desc:opts.desc||(gt&&gt.desc)||'',
        instructions:opts.instructions||(gt&&gt.instructions)||'',
        wear:opts.wear||'',
        pose:opts.pose||'',
        proof:opts.proof||'',
        where:opts.where||'',
        permanent:!!opts.permanent,
        free_delete:!!opts.free_delete,
        deletion_tier:opts.deletion_tier||'',
        status:(gt&&gt.status)||'assigned',
        slot:entries.length+1,
        at:Date.now()
      });
      persistProgressiveEntries(game, entries);
      try{renderProgressiveTasks(game)}catch(e){}
      return gt;
    }
    function progressiveStatusLabel(st){
      st=String(st||'assigned').toLowerCase();
      if(st==='completed') return 'COMPLETED';
      if(st==='pending_review'||st==='submitted'||st==='pending') return 'PENDING REVIEW';
      if(st==='rejected') return 'REJECTED';
      if(st==='accepted'||st==='in_progress') return 'IN PROGRESS';
      return 'AVAILABLE';
    }
    function renderProgressiveTasks(game){
      game=String(game||'');
      if(game!=='roulette'&&game!=='dice') return;
      var rows=listProgressiveTasks(game);
      // Persist synced statuses
      try{
        persistProgressiveEntries(game, rows.map(function(r){
          return Object.assign({}, r.entry, {
            taskId:r.task&&r.task.id||r.entry.taskId,
            status:(r.task&&r.task.status)||r.entry.status
          });
        }));
      }catch(e){}
      if(game==='roulette'){
        var wrap=document.getElementById('roulette-task-picker');
        var list=document.getElementById('roulette-task-list');
        if(!wrap||!list) return;
        if(!rows.length){
          wrap.classList.remove('show');
          wrap.style.display='none';
          list.innerHTML='';
          return;
        }
        wrap.style.display='block';
        wrap.classList.add('show');
        var activeId=window.__activeGameTaskId||'';
        list.innerHTML=rows.map(function(row,i){
          var task=row.task;
          var st=String(task.status||'assigned');
          var isSel=activeId&&String(task.id)===String(activeId);
          var cls='roulette-task-btn is-available';
          if(st==='accepted'||st==='in_progress'||isSel) cls+=' is-accepted';
          if(isSel) cls+=' is-selected';
          if(st==='completed') cls+=' is-completed';
          if(st==='pending_review') cls+=' is-accepted';
          var desc=String(task.desc||task.instructions||'').replace(/\s+/g,' ').trim().slice(0,140);
          var cta=st==='completed'?'Done':(st==='pending_review'?'Under review':'Open');
          return '<button type="button" class="'+cls+'" data-prog-task="'+esc(task.id)+'" data-prog-game="roulette">'
            +'<div class="rt-top"><span class="rt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st))+'</span><span class="rt-cta">'+esc(cta)+'</span></div>'
            +'<div class="rt-title">'+esc(task.title||'Roulette task')+'</div>'
            +(desc?'<div class="rt-desc">'+esc(desc)+'</div>':'')
            +'</button>';
        }).join('');
        Array.prototype.forEach.call(list.querySelectorAll('[data-prog-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            selectProgressiveTask(btn.getAttribute('data-prog-task'),'roulette');
          };
        });
        return;
      }
      // dice
      var listEl=document.getElementById('dice-task-list');
      var sec=document.getElementById('dice-tasks-section');
      if(!listEl) return;
      if(sec){ sec.classList.add('show'); sec.style.display='block'; }
      if(!rows.length){
        listEl.innerHTML='<div style="font-size:12px;color:var(--muted)">Play to unlock up to 3 challenges. Pick any order.</div>';
        return;
      }
      listEl.innerHTML=rows.map(function(row,i){
        var task=row.task;
        var st=String(task.status||'assigned');
        var cls='game-task-card';
        if(st==='in_progress'||st==='accepted') cls+=' is-progress';
        if(st==='pending_review') cls+=' is-pending';
        if(st==='completed') cls+=' is-done';
        var desc=String(task.desc||task.instructions||'').replace(/\s+/g,' ').trim().slice(0,160);
        return '<button type="button" class="'+cls+'" data-prog-task="'+esc(task.id)+'" data-prog-game="dice">'
          +'<div class="gt-top"><span class="gt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st))+'</span></div>'
          +'<div class="gt-title">'+esc(task.title||'Dice task')+'</div>'
          +(desc?'<div class="gt-desc">'+esc(desc)+'</div>':'')
          +'</button>';
      }).join('');
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-prog-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          selectProgressiveTask(btn.getAttribute('data-prog-task'),'dice');
        };
      });
    }
    function selectProgressiveTask(taskId, game){
      game=String(game||'');
      var task=findGameTask(taskId);
      if(!task){
        // Rebuild from progressive entry if game-task store was pruned
        var rows=listProgressiveTasks(game);
        for(var i=0;i<rows.length;i++){
          if(String(rows[i].task.id)===String(taskId)||String(rows[i].entry.taskId)===String(taskId)){
            var e=rows[i].entry;
            task=assignGameTask({
              gameId:game,
              sessionId:e.playId,
              challengeId:e.challengeId||null,
              title:e.title,
              desc:e.desc,
              instructions:e.instructions||e.desc,
              wear:e.wear,pose:e.pose,proof:e.proof,where:e.where,
              permanent:!!e.permanent,free_delete:!!e.free_delete,deletion_tier:e.deletion_tier||'',
              badge:game,requireMedia:true
            });
            break;
          }
        }
      }
      if(!task){toast('Task not found');return false}
      if(task.status==='completed'){toast('Already completed');return false}
      try{acceptGameTask(task.id)}catch(e){}
      // Selecting never consumes a play.
      if(game==='roulette'){
        try{
          lastRoulettePlayId=task.sessionId||lastRoulettePlayId;
          lastRouletteOpt={title:task.title,desc:task.desc||task.instructions||'',permanent:!!task.permanent,free_delete:!!task.free_delete,deletion_tier:task.deletion_tier||''};
          window.__rouletteAccepted={playId:task.sessionId,title:task.title,at:Date.now(),challengeId:task.challengeId||null};
          localStorage.setItem('rs_roulette_accepted',JSON.stringify(window.__rouletteAccepted));
          if(task.challengeId) window.__pendingRouletteChallengeId=task.challengeId;
          window.__composerReturn='roulette';
          localStorage.setItem('rs_composer_return','roulette');
        }catch(e){}
      }else if(game==='dice'){
        try{
          window.__composerReturn='dice';
          localStorage.setItem('rs_composer_return','dice');
          if(task.challengeId) window.__pendingDiceChallengeId=task.challengeId;
        }catch(e){}
      }
      try{renderProgressiveTasks(game)}catch(e){}
      return openGameTaskPublish(task);
    }
    window.registerProgressivePlayTask=registerProgressivePlayTask;
    window.renderProgressiveTasks=renderProgressiveTasks;
    window.selectProgressiveTask=selectProgressiveTask;
    window.listProgressiveTasks=listProgressiveTasks;
    window.getProgressiveEntries=getProgressiveEntries;

    async function renderGameTasksSection(game){
      game=String(game||'roulette');
      // Roulette + Dice: progressive play challenges only (no full catalog).
      if(game==='roulette'||game==='dice'){
        try{renderProgressiveTasks(game)}catch(e){}
        return;
      }
      var listEl=taskListElForGame(game);
      var ptsEl=pointsElForGame(game);
      if(!listEl) return;
      var tasks=await fetchTaskCatalog(game);
      if(ptsEl) ptsEl.textContent='Points: '+(Number(__taskPointsCache)||getLocalPointsBalance())+' (not Coins)';
      listEl.innerHTML=(tasks||[]).map(function(t){
        var local=catalogProgressFor(t.id);
        var st=String((t.status)||(local&&local.status)||'available');
        var label=statusUiLabel(st);
        var cls='game-task-card';
        if(st==='in_progress'||st==='accepted') cls+=' is-progress';
        if(st==='pending_review') cls+=' is-pending';
        if(st==='completed') cls+=' is-done';
        return '<button type="button" class="'+cls+'" data-catalog-task="'+esc(t.id)+'" data-catalog-game="'+esc(game)+'">'
          +'<div class="gt-top"><span class="gt-status">'+esc(label)+'</span><span class="gt-pts">'+esc(String(t.points||0))+' PTS</span></div>'
          +'<div class="gt-title">'+esc(t.name||t.title||'Task')+'</div>'
          +'<div class="gt-desc">'+esc(String(t.description||t.desc||'').slice(0,160))+'</div>'
          +(t.requirements?'<div class="gt-reqs">Req: '+esc(String(t.requirements).slice(0,120))+' · '+(esc(String(t.proof_type||'photo').toUpperCase()))+'</div>':'')
          +'</button>';
      }).join('') || '<div style="font-size:12px;color:var(--muted)">No catalog tasks yet.</div>';
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-catalog-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          selectCatalogTask(btn.getAttribute('data-catalog-task'), btn.getAttribute('data-catalog-game')||game);
        };
      });
    }
    async function selectCatalogTask(taskId, game){
      taskId=String(taskId||'');
      game=String(game||'all');
      var tasks=__taskCatalogCache||RS_TASK_CATALOG_SEED;
      var t=null;
      for(var i=0;i<tasks.length;i++) if(String(tasks[i].id)===taskId){t=tasks[i];break;}
      if(!t){
        for(var j=0;j<RS_TASK_CATALOG_SEED.length;j++) if(String(RS_TASK_CATALOG_SEED[j].id)===taskId){t=RS_TASK_CATALOG_SEED[j];break;}
      }
      if(!t){toast('Task not found');return}
      var local=catalogProgressFor(taskId);
      if(local&&local.status==='completed'){toast('Already completed — points already awarded');return}
      setCatalogProgress(taskId,{status:'in_progress',selected_at:Date.now(),task:t});
      try{await apiGameTasks({action:'select_task',task_id:taskId,game:game,user:coinUserId()})}catch(e){}
      // Selecting never consumes plays/spins/rolls.
      var gt=assignGameTask({
        gameId:game==='all'?'challenges':game,
        sessionId:'catalog_'+taskId,
        challengeId:taskId,
        title:t.name,
        desc:t.description,
        instructions:(t.description||'')+'\n\nRequirements: '+(t.requirements||'')+'\nProof: '+(t.proof_type||'photo')+'\nPoints: '+(t.points||0),
        badge:game,
        requireMedia:t.proof_type!=='link'&&t.proof_type!=='admin_verify'
      });
      try{renderGameTasksSection(game)}catch(e){}
      toast('Task selected · '+(t.points||0)+' pts on approval · no play used');
      if(t.proof_type==='wall_post'||t.proof_type==='photo'||t.proof_type==='video'){
        openGameTaskPublish(gt);
      } else if(t.proof_type==='link'){
        var url=prompt('Paste your public link / proof URL:','');
        if(url){
          setCatalogProgress(taskId,{status:'pending_review',evidence:{url:url},submitted_at:Date.now()});
          try{await apiGameTasks({action:'submit_proof',task_id:taskId,url:url,user:coinUserId()})}catch(e){}
          toast('Proof submitted · PENDING REVIEW');
          try{renderGameTasksSection(game)}catch(e){}
        }
      } else {
        var note=prompt('Describe your proof for admin review:','');
        if(note){
          setCatalogProgress(taskId,{status:'pending_review',evidence:{note:note},submitted_at:Date.now()});
          try{await apiGameTasks({action:'submit_proof',task_id:taskId,note:note,user:coinUserId()})}catch(e){}
          toast('Submitted · PENDING REVIEW');
          try{renderGameTasksSection(game)}catch(e){}
        }
      }
    }
    function markCatalogTaskCompletedFromPublish(taskId, postId){
      if(!taskId) return;
      var t=null;
      var seed=RS_TASK_CATALOG_SEED;
      for(var i=0;i<seed.length;i++) if(seed[i].id===taskId){t=seed[i];break;}
      setCatalogProgress(taskId,{status:'pending_review',evidence_post_id:postId||null,submitted_at:Date.now()});
      try{apiGameTasks({action:'submit_proof',task_id:taskId,post_id:postId,user:coinUserId()})}catch(e){}
      // Points only after admin approve — do not credit here.
      return t;
    }
    window.renderGameTasksSection=renderGameTasksSection;
    window.selectCatalogTask=selectCatalogTask;
    window.fetchTaskCatalog=fetchTaskCatalog;
    window.getLocalPointsBalance=getLocalPointsBalance;
    window.creditLocalPoints=creditLocalPoints;
    window.RS_TASK_CATALOG_SEED=RS_TASK_CATALOG_SEED;
    window.apiGameTasks=apiGameTasks;

    function buildGameProofCaption(task){
      task=task||{};
      var lines=[];
      var body=String(task.instructions||task.desc||'').trim();
      if(body) lines.push(body);
      // Ensure WEAR/POSE/PROOF/WHERE blocks stay intact when present on the task.
      try{
        ['wear','pose','proof','where'].forEach(function(k){
          if(!task[k]) return;
          var label=k.toUpperCase();
          if(body.toUpperCase().indexOf(label+':')>=0) return;
          lines.push(label+': '+String(task[k]));
        });
      }catch(e){}
      if(task.challengeId) lines.push('Challenge ID: '+String(task.challengeId));
      if(task.sessionId) lines.push('Match: '+String(task.sessionId));
      return lines.join('\n').trim() || String(task.title||'Game proof');
    }
    function buildGameProofTags(task, badgeKey){
      task=task||{};
      badgeKey=badgeKey||task.badge||task.gameId||'challenges';
      var badge=RS_GAME_BADGES[badgeKey]||RS_GAME_BADGES.challenges;
      var tags=['normal_feed','exposed',badge.tag];
      tags.push('game_origin:'+badgeKey);
      tags.push('game_task:'+String(task.id||'').replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,40));
      if(task.challengeId) tags.push('challenge_id:'+String(task.challengeId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,48));
      if(task.sessionId) tags.push('play:'+String(task.sessionId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,48));
      if(task.gameId==='roulette'){ tags.push('roulette','roulette_task'); }
      if(task.gameId==='dice'){ tags.push('dice','exposure_dice'); }
      if(task.gameId==='tic_tac_toe'){ tags.push('tic_tac_toe','ttt_challenge'); }
      if(task.gameId==='challenges'||badgeKey==='challenges'){ tags.push('challenge','challenge_proof'); }
      return tags.filter(function(x,i,a){return x&&a.indexOf(x)===i});
    }
    function syncLiveGameComposerPrefill(){
      // Keep pending prefill in sync with edits so leaving the panel does not wipe the challenge text.
      try{
        if(!window.__pendingGamePublish && !window.__activeGameTaskId) return;
        var pre=window.__pendingComposerPrefill||{};
        var titleEl=document.getElementById('new-title')||document.getElementById('post-title');
        var descEl=document.getElementById('new-desc')||document.getElementById('post-desc');
        var tagsEl=document.getElementById('new-tags');
        if(titleEl) pre.title=titleEl.value;
        if(descEl) pre.desc=descEl.value;
        if(tagsEl) pre.tags=tagsEl.value;
        window.__pendingComposerPrefill=pre;
        localStorage.setItem('rs_pending_composer_prefill', JSON.stringify(pre));
        if(window.__pendingGamePublish){
          localStorage.setItem('rs_pending_game_publish', JSON.stringify(window.__pendingGamePublish));
        }
      }catch(e){}
    }
    function bindGameComposerSync(){
      if(window.__gameComposerSyncBound) return;
      window.__gameComposerSyncBound=true;
      ['new-title','new-desc','new-tags'].forEach(function(id){
        var el=document.getElementById(id);
        if(!el) return;
        el.addEventListener('input', syncLiveGameComposerPrefill);
        el.addEventListener('change', syncLiveGameComposerPrefill);
      });
    }
    function validateGameProofBeforePublish(){
      restorePendingGameComposer();
      var gpub=window.__pendingGamePublish;
      if(!gpub || !(gpub.taskId||gpub.challengeId||gpub.playId)) return true;
      var task=gpub.taskId?findGameTask(gpub.taskId):null;
      if(!task && gpub.playId) task=findGameTaskBySession(gpub.game, gpub.playId);
      if(task && task.status==='completed'){
        toast('This challenge was already completed');
        return false;
      }
      // Require media for proofs that demand it.
      if((!task || task.requireMedia!==false) && !(photos&&photos.length)){
        toast('Add proof photos/videos for this challenge');
        return false;
      }
      // Ensure identity tags still reference the assigned challenge (re-inject if user cleared them).
      try{
        var tagsEl=document.getElementById('new-tags');
        var cur=(tagsEl&&tagsEl.value||'').split(',').map(function(t){return t.trim().replace(/^#/,'')}).filter(Boolean);
        var must=buildGameProofTags(task||{
          id:gpub.taskId,
          gameId:gpub.game,
          sessionId:gpub.playId,
          challengeId:gpub.challengeId,
          badge:gpub.badge
        }, gpub.badge||gpub.game_origin||gpub.game);
        must.forEach(function(t){ if(cur.indexOf(t)<0) cur.push(t); });
        if(tagsEl) tagsEl.value=cur.join(', ');
        if(window.__pendingComposerPrefill) window.__pendingComposerPrefill.tags=cur.join(', ');
        // Soft content check: description should still mention the challenge title when possible.
        var desc=(document.getElementById('new-desc')&&document.getElementById('new-desc').value||'').trim();
        var expectedTitle=String((task&&task.title)||(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.title)||'').trim();
        if(expectedTitle && desc && desc.toLowerCase().indexOf(expectedTitle.toLowerCase().slice(0,18))<0){
          // Keep editable — warn but do not block if identity tags are intact.
          console.warn('Game proof text diverged from assigned challenge title');
        }
      }catch(e){}
      syncLiveGameComposerPrefill();
      return true;
    }
    function forceWallProofComposer(){
      // Reuse the existing New Post form — never the timed Exposure composer.
      window.__fromNormalFeed=true;
      window.__wallComposer=true;
      window.__profilePostMode=true;
      try{setProfilePostMode({keepFields:true})}catch(e){}
      showPanel('post');
      try{
        var hide=['post-gender-group','post-duration-group','post-extend-group'];
        // Keep title visible so the generated challenge title is obvious and editable.
        var tg=document.getElementById('post-title-group'); if(tg) tg.style.display='block';
        hide.forEach(function(id){var el=document.getElementById(id);if(el)el.style.display='none'});
        var title=document.getElementById('post-panel-title');
        if(title) title.textContent='New Post';
        var note=document.getElementById('profile-post-note');
        if(note){
          note.style.display='block';
          if(!window.__pendingComposerPrefill||!window.__pendingComposerPrefill.note){
            note.innerHTML='<b style="color:#ff6a00">Challenge proof · Wall</b> — add your media, review the text, then Publish. Nothing posts until you confirm.';
          }
        }
        var btn=document.getElementById('btn-publish');
        if(btn && !(window.__pendingComposerPrefill&&window.__pendingComposerPrefill.btn)) btn.textContent='Publish';
      }catch(e){}
      try{applyPendingComposerPrefill()}catch(e){}
      try{bindGameComposerSync()}catch(e){}
      try{updatePostPanelBackBtn()}catch(e){}
      setTimeout(function(){
        try{
          window.__wallComposer=true;
          window.__profilePostMode=true;
          window.__fromNormalFeed=true;
          var hide2=['post-gender-group','post-duration-group','post-extend-group'];
          var tg2=document.getElementById('post-title-group'); if(tg2) tg2.style.display='block';
          hide2.forEach(function(id){var el=document.getElementById(id);if(el)el.style.display='none'});
          var t=document.getElementById('post-panel-title');
          if(t) t.textContent='New Post';
          applyPendingComposerPrefill();
          bindGameComposerSync();
          updatePostPanelBackBtn();
        }catch(e){}
      },0);
      setTimeout(function(){ try{applyPendingComposerPrefill();updatePostPanelBackBtn()}catch(e){} },50);
    }
    function openGameTaskPublish(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      // Anonymous visitors may publish proofs — ensure a stable identity first.
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      var badgeKey=task.badge&&RS_GAME_BADGES[task.badge]?task.badge:(RS_GAME_BADGES[task.gameId]?task.gameId:'challenges');
      var badge=RS_GAME_BADGES[badgeKey]||RS_GAME_BADGES.challenges;
      var caption=buildGameProofCaption(task);
      var tags=buildGameProofTags(task, badgeKey);
      var delTier=task.deletion_tier||(task.permanent?'permanent':(task.free_delete?'deletable':''));
      // Remember which game opened New Post so ← returns to that result, not the feed.
      window.__composerReturn=String(task.gameId||badgeKey||'');
      try{localStorage.setItem('rs_composer_return', window.__composerReturn)}catch(e){}
      window.__pendingComposerPrefill={
        title:task.title,
        desc:caption,
        tags:tags.join(', '),
        note:'Challenge proof · <strong>'+esc(badge.label)+'</strong> · add media, review, then Publish. Editable — stays pending until you publish.',
        btn:'Publish',
        requireMedia:!!task.requireMedia
      };
      window.__pendingGamePublish={
        game:task.gameId,
        playId:task.sessionId,
        badge:badgeKey,
        challengeId:task.challengeId||null,
        taskId:task.id,
        game_origin:badgeKey,
        expectedTitle:task.title||'',
        requireMedia:!!task.requireMedia,
        permanent:!!(task.permanent||delTier==='permanent'),
        free_delete:!!(task.free_delete||delTier==='deletable'),
        deletion_tier:delTier||''
      };
      window.__pendingChallengePublish={
        challengeId:task.challengeId||null,
        gameId:task.gameId,
        sessionId:task.sessionId,
        taskId:task.id,
        at:Date.now()
      };
      try{localStorage.setItem('rs_pending_composer_prefill', JSON.stringify(window.__pendingComposerPrefill))}catch(e){}
      try{localStorage.setItem('rs_pending_game_publish', JSON.stringify(window.__pendingGamePublish))}catch(e){}
      if(task.permanent||delTier==='permanent'){
        try{setSelectedDeletionTier('permanent')}catch(e){}
        try{selectedDeletionTier='permanent'}catch(e){}
      }else if(task.free_delete||delTier==='deletable'){
        try{setSelectedDeletionTier('deletable')}catch(e){}
        try{selectedDeletionTier='deletable'}catch(e){}
      }
      forceWallProofComposer();
      try{updatePostPanelBackBtn()}catch(e){}
      try{if(task.gameId==='roulette') renderRouletteTaskPicker()}catch(e){}
      toast('Add your media, review, then Publish — nothing posts automatically');
      return true;
    }
    function updatePostPanelBackBtn(){
      var btn=document.getElementById('btn-post-back');
      var spacer=document.getElementById('post-panel-h-spacer');
      if(!btn) return;
      var ret='';
      try{ret=String(window.__composerReturn||localStorage.getItem('rs_composer_return')||'')}catch(e){}
      if(!ret){
        try{
          restorePendingGameComposer();
          ret=String((window.__pendingGamePublish&&window.__pendingGamePublish.game)||'');
        }catch(e){}
      }
      var show=!!ret && (ret==='roulette'||ret==='dice'||ret==='tic_tac_toe'||ret==='challenges');
      btn.style.display=show?'inline-flex':'none';
      if(spacer) spacer.style.display=show?'inline-block':'none';
      if(show && !btn.__rsBackBound){
        btn.__rsBackBound=1;
        btn.addEventListener('click',function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          backFromGameComposer();
        });
      }
    }
    function backFromGameComposer(){
      // Keep pending composer + game task state — only leave the panel.
      try{syncLiveGameComposerPrefill()}catch(e){}
      var ret='';
      try{ret=String(window.__composerReturn||localStorage.getItem('rs_composer_return')||'')}catch(e){}
      if(!ret){
        try{
          restorePendingGameComposer();
          ret=String((window.__pendingGamePublish&&window.__pendingGamePublish.game)||'');
        }catch(e){}
      }
      if(ret==='roulette'){
        try{openRoulette({restore:true})}catch(e){showPanel('roulette')}
        return;
      }
      if(ret==='dice'){
        try{openDiceGame({restore:true})}catch(e){showPanel('dice')}
        return;
      }
      if(ret==='tic_tac_toe'||ret==='challenges'){
        try{openChallengesHub()}catch(e){showPanel('challenges')}
        return;
      }
      showPanel('feed');
    }
    window.updatePostPanelBackBtn=updatePostPanelBackBtn;
    window.backFromGameComposer=backFromGameComposer;
    window.buildGameProofCaption=buildGameProofCaption;
    window.buildGameProofTags=buildGameProofTags;
    window.validateGameProofBeforePublish=validateGameProofBeforePublish;
    function restorePendingGameComposer(){
      try{
        if(!window.__pendingComposerPrefill){
          window.__pendingComposerPrefill=JSON.parse(localStorage.getItem('rs_pending_composer_prefill')||'null');
        }
        if(!window.__pendingGamePublish){
          window.__pendingGamePublish=JSON.parse(localStorage.getItem('rs_pending_game_publish')||'null');
        }
        if(!window.__composerReturn){
          window.__composerReturn=localStorage.getItem('rs_composer_return')||(window.__pendingGamePublish&&window.__pendingGamePublish.game)||null;
        }
      }catch(e){}
    }
    window.assignGameTask=assignGameTask;
    window.acceptGameTask=acceptGameTask;
    window.completeGameTask=completeGameTask;
    window.pendingGameTasks=pendingGameTasks;
    window.openGameTaskPublish=openGameTaskPublish;
    window.forceWallProofComposer=forceWallProofComposer;
    window.findGameTask=findGameTask;
    window.detectGameOrigin=detectGameOrigin;
    window.gameOriginBadgeHtml=gameOriginBadgeHtml;
    window.openGameFromBadge=openGameFromBadge;
    document.addEventListener('click',function(ev){
      var t=ev.target&&ev.target.closest&&ev.target.closest('[data-open-game-badge]');
      if(!t) return;
      try{ev.preventDefault();ev.stopPropagation()}catch(e){}
      openGameFromBadge(t.getAttribute('data-open-game-badge'));
    },true);
    function getAnonSessionId(){
      try{
        var id=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
        if(id.length>=8) return id;
        id='a'+Date.now().toString(36)+Math.random().toString(36).slice(2,12);
        localStorage.setItem('rs_anon_session', id);
        localStorage.setItem('rs_anon_id', id);
        return id;
      }catch(e){
        return 'a'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      }
    }
    function isAnonPlayer(){
      try{return typeof isAnonymousAccount==='function'?isAnonymousAccount():true}catch(e){return true}
    }
    window.getAnonSessionId=getAnonSessionId;
    window.isAnonPlayer=isAnonPlayer;
    window.GAME_FREE_USES=GAME_FREE_USES;
    window.GAME_FREE_RECOVERY_MS=GAME_FREE_RECOVERY_MS;
    window.__gameFreeLeft=window.__gameFreeLeft||{roulette:GAME_FREE_USES,dice:GAME_FREE_USES,tic_tac_toe:GAME_FREE_USES};
    window.__gameFreeRecovery=window.__gameFreeRecovery||{roulette:0,dice:0,tic_tac_toe:0};
    window.__fcLast=0;
    function formatGameRecoveryLeft(ms){
      ms=Math.max(0,Number(ms)||0);
      if(ms<=0) return '';
      var h=Math.floor(ms/3600000);
      var m=Math.floor((ms%3600000)/60000);
      var s=Math.floor((ms%60000)/1000);
      if(h>0) return h+'h '+m+'m';
      if(m>0) return m+'m '+s+'s';
      return s+'s';
    }
    function gameRecoveryEnds(id){
      var m=window.__gameFreeRecovery||{};
      return Math.max(0,Number(m[id])||0);
    }
    function gameRecoveryLabel(id){
      var ends=gameRecoveryEnds(id);
      if(!ends) return '';
      var left=ends-Date.now();
      if(left<=0) return '';
      return 'Recovers in '+formatGameRecoveryLeft(left);
    }
    window.formatGameRecoveryLeft=formatGameRecoveryLeft;
    window.gameRecoveryEnds=gameRecoveryEnds;
    window.gameRecoveryLabel=gameRecoveryLabel;
    window.__fcSpendLocks=window.__fcSpendLocks||{};
    function openNeedCoins(opts){
      opts=opts||{};
      var cost=Number(opts.cost||0)||10;
      var why=String(opts.why||'this');
      var actionKey=String(opts.action||why||'').toLowerCase();
      var isPinOrDelete=/pin|delete|remove/.test(actionKey);
      var isPrint=(String(why).toLowerCase()==='print' || cost>=350);
      // Official economy: $5 USD = 60 Coins. Pin/Delete always offer that min recharge pack.
      var pack=null;
      try{
        if(isPinOrDelete && FC_PACKS && FC_PACKS.length){
          pack=FC_PACKS.find(function(p){return Number(p.usd)===5})||FC_PACKS[0];
        }else{
          for(var i=0;i<(FC_PACKS||[]).length;i++){
            if(Number(FC_PACKS[i].coins||0)>=cost){pack=FC_PACKS[i];break}
          }
          if(!pack && FC_PACKS && FC_PACKS.length) pack=FC_PACKS[FC_PACKS.length-1];
        }
      }catch(e){}
      if(!pack) pack={usd:5,coins:60,url:(typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:''),paypal:(typeof PAYPAL_ME!=='undefined'?PAYPAL_ME+'/5':'')};
      var packUsd=Number(pack.usd||5)||5;
      var packCoins=Number(pack.coins||60)||60;
      var actionCost=(typeof FC_COSTS!=='undefined' && (FC_COSTS.pin||FC_COSTS.delete))||10;
      var actionsFromPack=Math.max(1,Math.floor(packCoins/actionCost));
      var bal=Number(window.__fcLast||0)||0;
      try{closeModals()}catch(e){}
      try{var fm=document.getElementById('feature-modal');if(fm)fm.style.display='none'}catch(e){}
      var ov=document.getElementById('need-coins-modal');
      if(!ov){
        ov=document.createElement('div');
        ov.id='need-coins-modal';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.86);z-index:9200;display:flex;align-items:flex-end;justify-content:center;padding:16px';
        document.body.appendChild(ov);
      }
      var throneUrl=pack.url||(typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:'https://throne.com/mastersan/item/86473EC5-CFDC-4A8C-93FE-153A3F248899');
      var paypalUrl=pack.paypal||((typeof PAYPAL_ME!=='undefined'?PAYPAL_ME:'https://www.paypal.me/MartinJimenez205')+'/'+packUsd);
      var whyLabel=/^pin/i.test(actionKey)?'Pin':(/delete|remove/i.test(actionKey)?'Delete':why);
      var bodyHtml='';
      if(isPrint){
        bodyHtml='<p style="color:#bdbdbd;font-size:13px;line-height:1.4;margin:0 0 12px">Print needs 350 Coins — pay $40 cash or buy a pack with enough Coins.</p>'
          +'<a class="btn" href="'+(typeof THRONE_PRINT!=='undefined'?THRONE_PRINT:'https://throne.com/mastersan/item/01F215C1-ABE2-4A81-A582-49A7AFCA9C9E')+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;width:100%;margin-bottom:8px;background:#4c1d95;color:#fff;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins()">Pay $40 on Throne</a>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:linear-gradient(135deg,#ff8a00,#ff3b1f);color:#111;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins();openCoinShop()">Buy $50 pack · 600 Coins</button>';
      }else{
        bodyHtml='<div style="background:#0c0c0e;border:1px solid rgba(255,106,0,.35);border-radius:14px;padding:14px 12px;margin-bottom:12px">'
          +'<div style="font-size:13px;color:#ffb35c;font-weight:800;margin-bottom:4px">60 Coins — $5 USD</div>'
          +'<div style="font-size:12px;color:#ddd;line-height:1.5">With those 60 Coins you can perform up to <strong style="color:#fff">'+actionsFromPack+' actions</strong> inside RuinExpose (Pin or Delete = '+actionCost+' Coins each).</div>'
          +'</div>'
          +'<div style="font-size:12px;color:#9a9aa3;margin:0 0 10px;text-align:center">Pay with an existing method · Coins credit after payment is confirmed</div>'
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">'
          +'<a class="btn" href="'+throneUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#4c1d95;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+'})}catch(e){}">Throne $'+packUsd+'</a>'
          +'<a class="btn" href="'+paypalUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#0070ba;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+',provider:\'paypal\'})}catch(e){}">PayPal $'+packUsd+'</a>'
          +'</div>'
          +'<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:8px;font-weight:800" onclick="try{navigator.clipboard.writeText(BTC_WALLET).then(function(){toast(\'BTC wallet copied\')}).catch(function(){toast(\'BTC: \'+BTC_WALLET)})}catch(e){toast(\'BTC: \'+BTC_WALLET)}">₿ Copy Bitcoin wallet</button>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:linear-gradient(135deg,#ff8a00,#ff3b1f);color:#111;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins();confirmCoinPackPaid({usd:'+packUsd+',coins:'+packCoins+',url:\''+String(throneUrl).replace(/'/g,'')+'\',paypal:\''+String(paypalUrl).replace(/'/g,'')+'\'})">I paid — request '+packCoins+' Coins</button>';
      }
      window.__coinsNeed={cost:cost,why:whyLabel,action:actionKey};
      ov.innerHTML='<div style="width:100%;max-width:400px;background:#0a0a0c;border:1px solid #1c1c22;border-radius:18px;padding:18px 16px 16px;box-shadow:0 0 0 1px rgba(124,58,237,.12)">'
        +'<div style="font-size:10px;letter-spacing:.18em;color:#7c3aed;font-weight:800;margin-bottom:4px;font-family:Oswald,sans-serif">RECHARGE COINS</div>'
        +'<div style="font-size:20px;font-weight:900;margin-bottom:6px;font-family:Oswald,sans-serif;letter-spacing:.03em;text-transform:uppercase">Recharge Coins</div>'
        +'<p style="color:#bdbdbd;font-size:13px;line-height:1.45;margin:0 0 12px">Need <strong style="color:#f5c518">'+cost+' Coins</strong> for '+esc(whyLabel)+'. Balance: <strong style="color:#fff">'+bal+'</strong>.</p>'
        +bodyHtml
        +'<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:8px" onclick="closeNeedCoins();openCoinShop({cost:'+cost+',why:\''+String(whyLabel).replace(/'/g,'')+'\',action:\''+String(actionKey).replace(/'/g,'')+'\'})">See all packs</button>'
        +'<button type="button" class="btn btn-ghost" style="width:100%" onclick="closeNeedCoins()">Not now</button>'
        +'</div>';
      ov.style.display='flex';
      ov.onclick=function(e){if(e.target===ov)closeNeedCoins()};
      try{loadFagBalance().then(function(n){
        bal=Number(n)||0;
        var tip=ov.querySelector('p');
        if(tip) tip.innerHTML='Need <strong style="color:#f5c518">'+cost+' Coins</strong> for '+esc(whyLabel)+'. Balance: <strong style="color:#fff">'+bal+'</strong>.';
      })}catch(e){}
    }
    function closeNeedCoins(){
      var ov=document.getElementById('need-coins-modal');
      if(ov)ov.style.display='none';
    }
    window.openNeedCoins=openNeedCoins;
    window.closeNeedCoins=closeNeedCoins;
    function coinUserId(){
      try{
        if(window.currentUser && window.currentUser.name) return String(window.currentUser.name).replace(/^@/,'');
      }catch(e){}
      try{
        var uid=localStorage.getItem('rs_uid')||localStorage.getItem('rs_user');
        if(uid && String(uid).toLowerCase()!=='anon' && String(uid).toLowerCase()!=='guest') return String(uid).replace(/^@/,'');
      }catch(e){}
      return 'anon_'+getAnonSessionId();
    }
    async function cfWalletGet(user){
      var r=await fetch(CF_API+'/wallet?user='+encodeURIComponent(user),{cache:'no-store'});
      var j=await r.json().catch(function(){return{}});
      return Number(j.balance)||0;
    }
    async function cfWalletAdd(user, coins){
      var body=JSON.stringify({user:user,add:Number(coins)||0,action:'admin_credit'});
      var r=await fetch(CF_API+'/wallet',{method:'POST',headers:{'Content-Type':'application/json'},body:body,cache:'no-store'});
      var j=await r.json().catch(function(){return{ok:false}});
      if(r.ok && j && j.ok!==false) return j;
      try{
        var token=await cfAdminLogin();
        r=await fetch(CF_API+'/wallet',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:body,cache:'no-store'});
        j=await r.json().catch(function(){return{ok:false}});
      }catch(e){}
      return j;
    }
    async function migrateCoinsOnRename(oldName, newName){
      oldName=String(oldName||'').replace(/^@/,'').slice(0,40);
      newName=String(newName||'').replace(/^@/,'').slice(0,40);
      if(!oldName||!newName||oldName===newName)return 0;
      var moved=0;
      try{
        var r=await fetch(CF_API+'/wallet/rename',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({from:oldName,to:newName})
        });
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok) moved=Number(j.moved||j.balance||0)||0;
      }catch(e){}
      if(!moved){
        try{
          var oldBal=await cfWalletGet(oldName);
          if(oldBal>0){
            await cfWalletAdd(newName, oldBal);
            await cfWalletSpend(oldName, oldBal, 'rename_out', newName);
            moved=oldBal;
          }
        }catch(e){}
      }
      if(window.sb){
        try{
          var w=await sb.from('coin_wallets').select('user_id,balance').in('user_id',[oldName,newName]);
          var rows=w.data||[];
          var oldRow=rows.find(function(x){return String(x.user_id)===oldName});
          var newRow=rows.find(function(x){return String(x.user_id)===newName});
          var add=Number(oldRow&&oldRow.balance)||0;
          var cur=Number(newRow&&newRow.balance)||0;
          if(add){
            await sb.from('coin_wallets').upsert({user_id:newName,balance:cur+add});
            await sb.from('coin_wallets').update({balance:0}).eq('user_id',oldName);
          }
        }catch(e){}
        try{await sb.from('coin_ledger').update({user_id:newName}).eq('user_id',oldName)}catch(e){}
        try{await sb.from('coin_payments').update({user_id:newName}).eq('user_id',oldName)}catch(e){}
        try{await sb.from('coin_payments').update({username:newName}).eq('username',oldName)}catch(e){}
      }
      try{
        var map=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
        map[oldName]=newName;
        localStorage.setItem('rs_wallet_alias',JSON.stringify(map));
      }catch(e){}
      return moved;
    }
    async function cfWalletSpend(user, coins, action, ref){
      var r=await fetch(CF_API+'/wallet',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({user:user,spend:Number(coins)||0,action:action||'spend',ref:ref||''})
      });
      return r.json().catch(function(){return{ok:false}});
    }
async function claimPayPalPack(p){
      p=p||{};
      var user=(currentUser&&currentUser.name)||'';
      var email=(currentUser&&currentUser.email)||'';
      if(!user||user==='guest'){toast('Inicia sesión para reclamar las monedas');return}
      if(!email){toast('Tu cuenta necesita un correo para verificar el pago de PayPal');return}
      toast('Verificando tu pago de $'+Number(p.usd||0)+'…');
      try{
        var r=await fetch(CF_API+'/paypal/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:user,email:email,usd:Number(p.usd||0),coins:Number(p.coins||0),paypal_id:p.paypal_id||''})});
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok){toast('+'+(j.coins||p.coins)+' Coins acreditadas 🎉');try{await loadFagBalance()}catch(e){}return}
        toast((j&&j.error)||'Todavía no encontramos el pago. Intenta de nuevo en unos minutos.');
      }catch(e){console.warn('PayPal claim',e);toast('No se pudo verificar PayPal.')}
    }
    window.claimPayPalPack=claimPayPalPack;

    function loadCoinPending(){
      try{return JSON.parse(localStorage.getItem('rs_coin_pending')||'[]')||[]}catch(e){return []}
    }
    function saveCoinPending(arr){
      try{localStorage.setItem('rs_coin_pending',JSON.stringify((arr||[]).slice(0,25)))}catch(e){}
    }
    function pushCoinPending(row){
      var arr=loadCoinPending();
      arr.unshift(row);
      saveCoinPending(arr);
      return arr;
    }
    function markCoinPendingStatus(id, status, extra){
      var arr=loadCoinPending();
      for(var i=0;i<arr.length;i++){
        if(String(arr[i].id)===String(id)){
          arr[i].status=status;
          if(extra){for(var k in extra){if(Object.prototype.hasOwnProperty.call(extra,k))arr[i][k]=extra[k]}}
          arr[i].updatedAt=Date.now();
          break;
        }
      }
      saveCoinPending(arr);
      return arr;
    }
    function renderCoinPending(){
      var box=document.getElementById('coin-pending');
      if(!box)return;
      var uid=String(coinUserId()||'').replace(/^@/,'');
      var arr=loadCoinPending().filter(function(x){
        if(!x)return false;
        var u=String(x.user||'').replace(/^@/,'');
        return !u || !uid || u===uid || u==='anon';
      });
      var pending=arr.filter(function(x){return String(x.status||'pending')==='pending'});
      var recent=arr.filter(function(x){return String(x.status||'')==='credited'}).slice(0,3);
      if(!pending.length && !recent.length){box.style.display='none';box.innerHTML='';return}
      box.style.display='block';
      var html='';
      if(pending.length){
        html+='<div class="coins-lux-pending">'
          +'<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px">'
          +'<div style="font-size:10px;letter-spacing:.18em;color:#ff6a00;font-weight:800">PENDING CREDIT</div>'
          +'<button type="button" class="coins-lux-link" style="padding:5px 10px" onclick="refreshCoinPending()">Refresh</button></div>'
          +'<div style="font-size:12px;color:#b8bcc8;line-height:1.45;margin:0 0 10px">You tapped <b style="color:#fff">I paid</b>. Master is crediting your Coins. Keep this page open — balance updates when approved.</div>'
          +pending.map(function(p){
            var when=p.at?ago(p.at):'just now';
            return '<div style="border-top:1px solid rgba(255,106,0,.22);padding:8px 0;display:flex;justify-content:space-between;gap:10px;align-items:flex-start">'
              +'<div><div style="font-weight:800;color:#fff">+'+esc(String(p.coins||0))+' Coins · $'+esc(String(p.usd||''))+'</div>'
              +'<div style="font-size:11px;color:#8b8793;margin-top:2px">@'+esc(String(p.user||uid||'you'))+' · '+esc(when)+'</div></div>'
              +'<span style="flex-shrink:0;font-size:10px;font-weight:900;letter-spacing:.6px;color:#000;background:#ff6a00;border-radius:4px;padding:4px 8px">PENDING</span></div>';
          }).join('')
          +'<a href="https://t.me/mastersan01" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;font-size:12px;color:#ff6a00;font-weight:800;text-decoration:none">Telegram @mastersan01 if it takes long →</a>'
          +'</div>';
      }
      if(recent.length){
        html+='<div class="coins-lux-credited">'
          +'<div style="font-size:10px;letter-spacing:.18em;color:#34d399;font-weight:800;margin-bottom:6px">CREDITED</div>'
          +recent.map(function(p){
            return '<div style="font-size:12px;color:#d7ebe1;padding:3px 0">+'+esc(String(p.coins||0))+' Coins · $'+esc(String(p.usd||''))+' <span style="color:#34d399;font-weight:800">✓</span></div>';
          }).join('')
          +'</div>';
      }
      box.innerHTML=html;
    }
    async function refreshCoinPending(){
      var before=Number(window.__fcLast||0);
      var after=0;
      try{after=await loadFagBalance()}catch(e){after=before}
      var arr=loadCoinPending();
      var pending=arr.filter(function(x){return String(x.status||'pending')==='pending'});
      if(pending.length && after>before){
        var gained=after-before;
        for(var i=0;i<arr.length && gained>0;i++){
          if(String(arr[i].status||'pending')!=='pending')continue;
          var c=Number(arr[i].coins||0)||0;
          if(c>0 && gained>=c){
            arr[i].status='credited';
            arr[i].creditedAt=Date.now();
            gained-=c;
          }
        }
        saveCoinPending(arr);
        toast('Coins credited · balance updated');
      }else if(pending.length){
        toast('Still pending · Master credits soon');
      }
      renderCoinPending();
      return after;
    }
    window.refreshCoinPending=refreshCoinPending;
    window.renderCoinPending=renderCoinPending;

    function syncCoinNeedBanner(){
      try{
        var el=document.getElementById('coin-need');
        if(!el) return;
        var need=window.__coinsNeed||null;
        if(!need || !(Number(need.cost)>0)){
          el.style.display='none';
          el.textContent='';
          return;
        }
        var bal=Number(window.__fcLast||0)||0;
        var cost=Number(need.cost)||0;
        var why=String(need.why||need.action||'this action');
        el.style.display='block';
        el.innerHTML='Need <strong style="color:#fff">'+cost+' Coins</strong> for '+esc(why)+' · you have <strong style="color:#fff">'+bal+'</strong>'+(bal>=cost?' · ready.':' · pick a pack below.');
      }catch(e){}
    }
    function openCoinShop(opts){
      opts=opts||{};
      if(opts.cost || opts.why || opts.action){
        window.__coinsNeed={cost:Number(opts.cost||0)||0,why:String(opts.why||opts.action||''),action:String(opts.action||opts.why||'')};
      }
      showPanel('coins');
      syncCoinNeedBanner();
      var box=document.getElementById('coin-packs');
      if(box){
        box.innerHTML='';
        var tip=document.createElement('div');
        tip.innerHTML='<div class="coins-lux-section">Packs</div><p class="coins-lux-section-sub">Pay · tap I paid · credit after admin confirms.</p>';
        box.appendChild(tip);
        FC_PACKS.forEach(function(p, idx){
          var card=document.createElement('div');
          var hot=p.usd===5;
          var premium=p.usd>=50;
          card.className='coins-lux-pack'+(hot?' is-min':'')+(premium?' is-premium':'');
          card.style.animationDelay=(0.04+idx*0.02)+'s';
          var h=document.createElement('div');
          h.className='coins-lux-pack-head';
          var badge='';
          if(hot) badge='<span class="coins-lux-badge is-min">Min</span>';
          else if(p.usd===25) badge='<span class="coins-lux-badge">Popular</span>';
          else if(premium) badge='<span class="coins-lux-badge">Premium</span>';
          h.innerHTML='<div class="coins-lux-pack-deal"><span class="coins-lux-pack-usd">$'+p.usd+'</span><span class="coins-lux-pack-arrow" aria-hidden="true">→</span><span class="coins-lux-pack-coins"><b>'+p.coins+'</b> Coins</span></div>'+badge;
          card.appendChild(h);
          var pays=document.createElement('div');
          pays.className='coins-lux-pay-row';
          function addBtn(parent, html, cls, fn){
            var x=document.createElement('button');
            x.type='button';
            x.className='coins-lux-pay'+(cls?' '+cls:'');
            x.innerHTML=html;
            x.onclick=fn;
            parent.appendChild(x);
            return x;
          }
          addBtn(pays,'<span class="pay-row"><svg class="pay-logo" width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l2.2 4.5 5 .7-3.6 3.5.9 5.1L12 14.8 7.5 16.8l.9-5.1L4.8 8.2l5-.7L12 3z" fill="#c4b5fd"/><circle cx="12" cy="12" r="9.2" stroke="rgba(196,181,253,.55)" stroke-width="1.2"/></svg> Throne</span>','throne',function(){window.open(p.url||THRONE_HOME,'_blank','noopener');startPayTicket({kind:'coins',label:p.coins+' Coins pack',amount:'$'+p.usd,coins:p.coins});});
          addBtn(pays,'PayPal','paypal',function(){window.open(p.paypal||PAYPAL_ME,'_blank','noopener');startPayTicket({kind:'coins',label:p.coins+' Coins pack',amount:'$'+p.usd,coins:p.coins,provider:'paypal'});});
          addBtn(pays,'₿ BTC','btc',function(){try{navigator.clipboard.writeText(BTC_WALLET).then(function(){toast('BTC wallet copied')}).catch(function(){toast('BTC wallet: '+BTC_WALLET)})}catch(e){toast('BTC wallet: '+BTC_WALLET)}}).title='Copy Bitcoin wallet';
          card.appendChild(pays);
          addBtn(card,'I paid — request '+p.coins+' Coins','paid',function(){confirmCoinPackPaid(p);});
          var note=document.createElement('p');
          note.className='coins-lux-pack-note';
          note.textContent='Pending until Master confirms · Coins credit after approval';
          card.appendChild(note);
          box.appendChild(card);
        });
        var printBtn=document.createElement('button');
        printBtn.type='button';
        printBtn.className='coins-lux-print-btn';
        printBtn.textContent='PRINT';
        printBtn.setAttribute('aria-label','Open Print');
        printBtn.onclick=function(){openPrintDirty()};
        box.appendChild(printBtn);
        var page=document.createElement('div');
        page.className='coins-lux-custom';
        page.innerHTML='<div class="kicker">CUSTOM</div><h3>Custom videos</h3><p>Message on Telegram for personalized exposure.</p><a class="coins-lux-pay paid" href="https://t.me/mastersan01" target="_blank" rel="noopener" style="text-align:center;text-decoration:none">Telegram · @mastersan01</a>';
        box.appendChild(page);
      }
      loadFagBalance().then(function(){syncCoinNeedBanner()}).catch(function(){syncCoinNeedBanner()});
      renderCoinPending();
      try{
        clearInterval(window.__coinPendingPoll);
        window.__coinPendingPoll=setInterval(function(){
          var arr=loadCoinPending().filter(function(x){return String(x.status||'pending')==='pending'});
          if(!arr.length){clearInterval(window.__coinPendingPoll);return}
          refreshCoinPending();
        },12000);
      }catch(e){}
    }

    function coinReqProgress(on, label){
      var box=document.getElementById('coin-packs');
      if(!box)return;
      var bar=document.getElementById('coin-req-progress');
      if(!on){if(bar)bar.remove();return}
      if(!bar){
        bar=document.createElement('div');
        bar.id='coin-req-progress';
        bar.className='coins-lux-pending';
        box.insertBefore(bar, box.firstChild);
      }
      bar.innerHTML='<div style="font-size:12px;font-weight:800;margin-bottom:6px;color:#fff">'+(label||'Sending request…')+'</div><div style="height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden"><div style="height:8px;width:35%;background:linear-gradient(90deg,#ff6a00,#9f1239);animation:coinbar 1.1s ease-in-out infinite"></div></div>';
      if(!document.getElementById('coinbar-style')){
        var st=document.createElement('style');st.id='coinbar-style';st.textContent='@keyframes coinbar{0%{width:15%;margin-left:0}50%{width:55%;margin-left:20%}100%{width:15%;margin-left:0}}';
        document.head.appendChild(st);
      }
    }
    async function confirmCoinPackPaid(p){
      p=p||{};
      var usd=Number(p.usd||10), coins=Number(p.coins||110);
      var user=coinUserId()||((currentUser&&currentUser.name)||'anon');
      user=String(user).replace(/^@/,'');
      // Anonymous sessions cannot receive Coins credit — register first.
      try{
        if((typeof isAnonymousAccount==='function'&&isAnonymousAccount()) || !user || user==='anon' || user==='guest' || /^anon[_:]/i.test(user)){
          toast('Register to recharge Coins. Guests can still pay $5 to delete a post.');
          try{showAuth('register')}catch(e){}
          return false;
        }
      }catch(e){}
      var localId='cp_'+Date.now().toString(36)+Math.floor(Math.random()*1e5).toString(36);
      var balBefore=Number(window.__fcLast||0);
      coinReqProgress(true,'Sending I paid · '+coins+' Coins for @'+user);
      toast('Sending request…');
      function rememberPending(reqId){
        pushCoinPending({
          id:localId,
          reqId:reqId||'',
          user:user,
          usd:usd,
          coins:coins,
          status:'pending',
          balBefore:balBefore,
          at:Date.now()
        });
        renderCoinPending();
        try{
          var box=document.getElementById('coin-pending');
          if(box) box.scrollIntoView({behavior:'smooth',block:'nearest'});
        }catch(e){}
      }
      try{
        var req=await cfCreateRequest({kind:'coins',user:user,amount:'$'+usd,coins:coins,provider:'manual',label:coins+' Coins recharge',payload:{requested_coins:coins,usd:usd}});
        try{await notifyAdminPayment({kind:'coins',user:user,amount:'$'+usd,label:coins+' Coins pack',message:'COIN RECHARGE REQUEST · @'+user+' · $'+usd+' · '+coins+' Coins'});}catch(e){}
        rememberPending(req&&(req.id||req.request_id)||'');
        coinReqProgress(true,'In Pending credit · waiting for Master…');
        setTimeout(function(){coinReqProgress(false)},2500);
        toast('Pending · +'+coins+' Coins for @'+user);
        try{renderAdminReqTab('pays')}catch(e){}
      }catch(e){
        try{
          await notifyAdminPayment({kind:'coins',user:user,amount:'$'+usd,label:coins+' Coins pack',message:'COIN RECHARGE REQUEST · @'+user+' · $'+usd+' · '+coins+' Coins'});
          rememberPending('');
          coinReqProgress(true,'In Pending credit · waiting for Master…');
          setTimeout(function(){coinReqProgress(false)},2500);
          toast('Pending · request sent for @'+user);
        }catch(e2){coinReqProgress(false);toast((e&&e.message)||'Could not send request.');}
      }
    }
    window.confirmCoinPackPaid=confirmCoinPackPaid;

    async function loadFagBalance(){
      var el=document.getElementById('coin-balance');
      var uid=coinUserId();
      var n=0;
      var bestWallet=String(uid||'');
      // Same numeric truth as /api/delete-post: highest of CF (exact/lowercase/aliases) and Supabase.
      // CF wallets are case-sensitive (MasterSan ≠ mastersan) — remember the funded key.
      function consider(v, walletKey){
        v=Number(v)||0;
        if(v>n){
          n=v;
          if(walletKey) bestWallet=String(walletKey);
        }
      }
      try{
        var remembered='';
        try{remembered=localStorage.getItem('rs_fc_wallet_user')||''}catch(e){}
        if(remembered && remembered!==uid){
          try{consider(await cfWalletGet(remembered), remembered)}catch(e){}
        }
      }catch(e){}
      try{consider(await cfWalletGet(uid), uid)}catch(e){}
      try{
        var low=String(uid||'').toLowerCase();
        if(low && low!==String(uid||'')) consider(await cfWalletGet(low), low);
      }catch(e){}
      try{
        var aliases=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
        var olds=Object.keys(aliases).filter(function(k){return aliases[k]===uid});
        for(var ai=0;ai<olds.length;ai++){
          try{
            var ab=await cfWalletGet(olds[ai]);
            if(ab){consider(ab, olds[ai]); try{await migrateCoinsOnRename(olds[ai],uid)}catch(e){}}
          }catch(e){}
        }
      }catch(e){}
      if(window.sb){
        try{
          var r=await sb.from('coin_wallets').select('balance').eq('user_id',uid).maybeSingle();
          if(r.data&&r.data.balance!=null) consider(r.data.balance, uid);
        }catch(e){}
        try{
          var low2=String(uid||'').toLowerCase();
          if(low2 && low2!==String(uid||'')){
            var r2=await sb.from('coin_wallets').select('balance').eq('user_id',low2).maybeSingle();
            if(r2.data&&r2.data.balance!=null) consider(r2.data.balance, low2);
          }
        }catch(e){}
      }
      try{
        if(bestWallet && n>0) localStorage.setItem('rs_fc_wallet_user', bestWallet);
      }catch(e){}
      window.__fcWalletUser=bestWallet||uid;
      try{
        var nEl=document.getElementById('coin-balance-n');
        if(nEl) nEl.textContent=String(n);
        else if(el) el.textContent='Balance: '+n+' Coins';
        var h=document.getElementById('hdr-fc');
        var hn=document.getElementById('hdr-fc-n');
        if(hn)hn.textContent=n+' Coins';
        else if(h)h.textContent=n+' Coins';
      }catch(e){}
      try{
        var prev=Number(window.__fcLast||0);
        if(n>prev){
          var arr=loadCoinPending();
          var gained=n-prev;
          var changed=false;
          for(var i=0;i<arr.length && gained>0;i++){
            if(String(arr[i].status||'pending')!=='pending')continue;
            var c=Number(arr[i].coins||0)||0;
            if(c>0 && gained>=c){arr[i].status='credited';arr[i].creditedAt=Date.now();gained-=c;changed=true}
          }
          if(changed){saveCoinPending(arr);try{renderCoinPending()}catch(e){}}
        }
      }catch(e){}
      window.__fcLast=n;
      try{renderCoinPending()}catch(e){}
      return n;
    }
    async function claimFagCoins(){
      var sel=document.getElementById('coin-paypal-pack');
      var usd=Number((sel&&sel.value)||0);
      var msg=document.getElementById('coin-msg');
      var user=(currentUser&&currentUser.name)||'';
      var email=(currentUser&&currentUser.email)||'';
      if(!user||user==='guest'){if(msg)msg.textContent='Please log in first.';return}
      if(!email){if(msg)msg.textContent='Your account needs an email to verify the PayPal payment.';return}
      if(!usd){if(msg)msg.textContent='Select the PayPal package you paid for.';return}
      if(msg)msg.textContent='Waiting for verified PayPal payment…';
      try{
        var r=await fetch(CF_API+'/paypal/claim',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({user:user,email:email,usd:usd})
        });
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok){
          if(msg)msg.textContent='+'+(j.coins||0)+' Coins added successfully.';
          toast('+'+(j.coins||0)+' Coins 🎉');
          try{await loadFagBalance()}catch(e){}
        }else{
          if(msg)msg.textContent=String((j&&j.error)||'Payment not found yet. Wait a moment and try again.');
        }
      }catch(e){
        console.warn('PayPal webhook claim',e);
        if(msg)msg.textContent='Verification failed. Please try again in a few minutes.';
      }
    }
    async function spendFagCoins(action, refId){
      var cost=FC_COSTS[action]||0;
      if(!cost) return false;
      var uid=coinUserId();
      if(!uid || uid==='anon' || uid==='guest'){
        toast('Login required');
        try{showAuth('login')}catch(e){}
        return false;
      }
      refId=String(refId||(action+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7)));
      var lockKey=uid+'|'+action+'|'+refId;
      if(window.__fcSpendLocks[lockKey]) return false;
      window.__fcSpendLocks[lockKey]=Date.now();
      try{
        // Preferred: atomic /api/fc-spend (idempotent ledger)
        try{
          var apiR=await fetch('/api/fc-spend',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({user:uid,action:action,ref:refId,coins:cost}),
            cache:'no-store'
          });
          var apiJ=await apiR.json().catch(function(){return{}});
          if(apiJ&&apiJ.ok){
            if(apiJ.balance!=null) window.__fcLast=Number(apiJ.balance)||window.__fcLast;
            if(apiJ.reused){
              toast('Already paid · '+action+' (no extra charge)');
            }else{
              toast((apiJ.label)||('-'+cost+' Coins · '+action));
            }
            try{await loadFagBalance()}catch(e){}
            return true;
          }
          if(apiJ&&apiJ.error==='insufficient'){
            toast('Insufficient Coins — need '+cost+' Coins');
            try{openNeedCoins({cost:cost,why:action,action:action})}catch(e){}
            return false;
          }
        }catch(e){}
        // Fallback: CF wallet direct
        try{
          var cf=await cfWalletSpend(uid,cost,action,refId);
          if(cf&&cf.ok){
            toast('-'+cost+' Coins · '+action);
            try{await loadFagBalance()}catch(e){}
            return true;
          }
          if(cf&&cf.error==='insufficient'){
            toast('Insufficient Coins — need '+cost+' Coins');
            try{openNeedCoins({cost:cost,why:action,action:action})}catch(e){}
            return false;
          }
        }catch(e){}
        if(window.sb){
          try{
            var w=await sb.from('coin_wallets').select('balance').eq('user_id',uid).maybeSingle();
            var bal=(w.data&&w.data.balance)||0;
            if(bal<cost){
              toast('Insufficient Coins — need '+cost+' Coins');
              try{openNeedCoins({cost:cost,why:action})}catch(e){}
              return false;
            }
            await sb.from('coin_wallets').update({balance:bal-cost}).eq('user_id',uid);
            toast('-'+cost+' Coins · '+action);
            try{await loadFagBalance()}catch(e){}
            try{await sb.from('coin_ledger').insert({user_id:uid,kind:'spend',action:action,coins:cost,ref:refId||null})}catch(e2){}
            return true;
          }catch(e){}
        }
        toast('Insufficient Coins — need '+cost+' Coins');
        try{openNeedCoins({cost:cost,why:action})}catch(e){}
        return false;
      }finally{
        setTimeout(function(){try{delete window.__fcSpendLocks[lockKey]}catch(e){}},2500);
      }
    }
    async function apiGamePlay(payload){
      payload=payload||{};
      var uid=payload.user||coinUserId();
      payload.user=uid;
      payload.anon_id=payload.anon_id||getAnonSessionId();
      if(isAnonPlayer() || String(uid).indexOf('anon_')===0){
        payload.user='anon_'+getAnonSessionId();
      }
      var r=await fetch('/api/game-play',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        credentials:'include',
        body:JSON.stringify(payload),
        cache:'no-store'
      });
      var j=await r.json().catch(function(){return{ok:false,error:'bad_json'}});
      if(j&&j.balance!=null){
        window.__fcLast=Number(j.balance)||window.__fcLast;
        try{await loadFagBalance()}catch(e){}
      }else if(j&&j.ok&&(j.coins||j.paid)){
        try{await loadFagBalance()}catch(e){}
      }
      try{
        if(j&&j.free_left_map) window.__gameFreeLeft=Object.assign({},window.__gameFreeLeft||{},j.free_left_map);
        else if(j&&j.game!=null&&j.free_left!=null){
          window.__gameFreeLeft=window.__gameFreeLeft||{};
          window.__gameFreeLeft[j.game]=Number(j.free_left)||0;
        }
        if(j&&j.recovery_ends_at_map){
          window.__gameFreeRecovery=Object.assign({},window.__gameFreeRecovery||{},j.recovery_ends_at_map);
        }else if(j&&j.game!=null&&j.recovery_ends_at!=null){
          window.__gameFreeRecovery=window.__gameFreeRecovery||{};
          window.__gameFreeRecovery[j.game]=Number(j.recovery_ends_at)||0;
        }
      }catch(e){}
      return j;
    }
    window.apiGamePlay=apiGamePlay;
    async function syncGameFreeUses(game){
      try{
        var u=coinUserId();
        var anon=getAnonSessionId();
        var q='/api/game-play?user='+encodeURIComponent(u)+'&anon_id='+encodeURIComponent(anon)+(game?('&game='+encodeURIComponent(game)):'');
        var r=await fetch(q,{cache:'no-store',credentials:'include'});
        var j=await r.json().catch(function(){return{}});
        if(j&&j.ok&&j.free_left){
          window.__gameFreeLeft=Object.assign({roulette:GAME_FREE_USES,dice:GAME_FREE_USES,tic_tac_toe:GAME_FREE_USES},j.free_left);
        }
        if(j&&j.ok&&j.recovery_ends_at){
          window.__gameFreeRecovery=Object.assign({roulette:0,dice:0,tic_tac_toe:0},j.recovery_ends_at);
        }
        if(j&&j.pack_spins!=null) window.__roulettePackSpins=Number(j.pack_spins)||0;
        if(j&&j.pack_spins_map){
          if(j.pack_spins_map.roulette!=null) window.__roulettePackSpins=Number(j.pack_spins_map.roulette)||0;
          if(j.pack_spins_map.dice!=null) window.__dicePackSpins=Number(j.pack_spins_map.dice)||0;
          if(j.pack_spins_map.tic_tac_toe!=null) window.__tttPackSpins=Number(j.pack_spins_map.tic_tac_toe)||0;
        }
        return j;
      }catch(e){return null}
    }
    window.syncGameFreeUses=syncGameFreeUses;
    function gameFreeLeft(id){
      var m=window.__gameFreeLeft||{};
      if(m[id]!=null) return Math.max(0,Number(m[id])||0);
      return GAME_FREE_USES;
    }
    async function loadAdminCoins(){
      var box=document.getElementById('admin-coins-table');
      if(!box)return;
      box.innerHTML='Loading…';
      var rows=[];
      var balances=[];
      try{
        var lg=await fetch(CF_API+'/ledger',{cache:'no-store'}).then(function(x){return x.json()});
        (lg.rows||[]).forEach(function(r){
          rows.push({user:r.user_id||'—',kind:r.kind||'',what:(r.action||'')+' · '+(r.coins||'')+' Coins',at:r.created_at,extra:r.ref||''});
        });
      }catch(e){}
      try{
        var wb=await fetch(CF_API+'/wallet/list',{cache:'no-store'}).then(function(x){return x.json()}).catch(function(){return{}});
        (wb.wallets||wb.rows||[]).forEach(function(w){
          balances.push({user:w.user_id||w.user||w.username||'—',bal:Number(w.balance||w.coins||0)||0});
        });
      }catch(e){}
      if(window.sb) try{
        var p=await sb.from('coin_payments').select('*').order('created_at',{ascending:false}).limit(80);
        (p.data||[]).forEach(function(r){
          rows.push({user:r.user_id||r.username||'—',kind:'buy',what:(r.coins||r.amount||'')+' Coins',at:r.created_at,extra:r.status||r.txn_id||''});
        });
      }catch(e){}
      if(window.sb) try{
        var ww=await sb.from('coin_wallets').select('user_id,balance').order('balance',{ascending:false}).limit(60);
        (ww.data||[]).forEach(function(w){
          if(!balances.some(function(b){return String(b.user)===String(w.user_id)}))
            balances.push({user:w.user_id,bal:Number(w.balance)||0});
        });
      }catch(e){}
      try{
        var s=await sb.from('coin_ledger').select('*').order('created_at',{ascending:false}).limit(80);
        (s.data||[]).forEach(function(r){
          rows.push({user:r.user_id||'—',kind:r.kind||'spend',what:(r.action||'')+' · '+(r.coins||'')+' Coins',at:r.created_at,extra:r.ref||''});
        });
      }catch(e){}
      rows.sort(function(a,b){return new Date(b.at||0)-new Date(a.at||0)});
      balances.sort(function(a,b){return (b.bal||0)-(a.bal||0)});
      var html='';
      if(balances.length){
        html+='<div style="margin-bottom:12px"><strong style="color:#f5c518">Balances</strong><div style="margin-top:6px">';
        html+=balances.slice(0,40).map(function(b){
          return '<div style="display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span>@'+esc(String(b.user).slice(0,28))+'</span><b style="color:#f5c518">'+Number(b.bal||0)+' Coins</b></div>';
        }).join('');
        html+='</div></div>';
      }
      if(!rows.length && !balances.length){box.innerHTML='<div class="muted">No coin rows yet. Buy/spend will show here after ledger exists.</div>';return}
      html+='<strong style="color:var(--orange)">Movements</strong>';
      html+='<table style="width:100%;border-collapse:collapse;margin-top:6px"><tr><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">User</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Type</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Detail</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">When</th></tr>'+rows.slice(0,60).map(function(r){
        return '<tr><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.user).slice(0,24))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(r.kind)+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(r.what)+' '+esc(r.extra||'')+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.at||'').slice(0,16))+'</td></tr>';
      }).join('')+'</table>';
      box.innerHTML=html;
    }
    window.loadAdminCoins=loadAdminCoins;
    async function loadAdminGames(){
      var box=document.getElementById('admin-games-table');
      var pins=document.getElementById('admin-triki-pins');
      if(box) box.innerHTML='Loading…';
      if(pins) pins.innerHTML='Loading…';
      var rows=[];
      async function pullBoard(board, typeHint){
        try{
          var r=await fetch(CF_API+'/notifs?to='+encodeURIComponent(board),{cache:'no-store'});
          var j=await r.json().catch(function(){return{}});
          ((j&&j.notifs)||[]).forEach(function(n){
            var msg={};
            try{msg=JSON.parse(n.message||'{}')||{}}catch(e){msg={message:n.message}}
            rows.push({
              user:msg.user||n.from_username||'—',
              game:msg.game||typeHint||n.type||'—',
              detail:(msg.paid?'paid '+Number(msg.coins||0)+' Coins':(msg.free?'free':'play'))
                +(msg.result?(' · '+msg.result):'')
                +(msg.wins!=null?(' · wins '+msg.wins):'')
                +(msg.options_count?(' · '+msg.options_count+' opts'):''),
              at:msg.at||n.created_at||0
            });
          });
        }catch(e){}
      }
      await pullBoard('__GAME_PLAYS__','play');
      await pullBoard('__TRIKI_SESSIONS__','tic_tac_toe');
      try{
        var local=loadGameSessions();
        Object.keys(local||{}).forEach(function(k){
          var s=local[k]; if(!s)return;
          rows.push({user:s.user||'—',game:s.gameId||'game',detail:(s.result||'')+' · xp '+(s.xpAwarded||0),at:s.at||0});
        });
      }catch(e){}
      rows.sort(function(a,b){return Number(b.at||0)-Number(a.at||0)});
      if(box){
        if(!rows.length) box.innerHTML='<div class="muted">No game plays recorded yet.</div>';
        else box.innerHTML='<table style="width:100%;border-collapse:collapse"><tr><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">User</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Game</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">Detail</th><th style="text-align:left;padding:6px;border-bottom:1px solid var(--border)">When</th></tr>'
          +rows.slice(0,80).map(function(r){
            return '<tr><td style="padding:6px;border-bottom:1px solid var(--border)">@'+esc(String(r.user).slice(0,24))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.game))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+esc(String(r.detail))+'</td><td style="padding:6px;border-bottom:1px solid var(--border)">'+(r.at?(typeof ago==='function'?ago(Number(r.at)||Date.now()):esc(String(r.at).slice(0,16))):'')+'</td></tr>';
          }).join('')+'</table>';
      }
      var pinRows=[];
      try{
        var pr=await fetch(CF_API+'/notifs?to='+encodeURIComponent('__PIN_REWARDS__'),{cache:'no-store'});
        var pj=await pr.json().catch(function(){return{}});
        ((pj&&pj.notifs)||[]).forEach(function(n){
          var msg={};try{msg=JSON.parse(n.message||'{}')||{}}catch(e){}
          pinRows.push({user:msg.user||n.from_username,post:msg.post_id||n.post_id,wins:msg.wins||3,at:msg.at||n.created_at,until:msg.until});
        });
      }catch(e){}
      try{
        var loc=JSON.parse(localStorage.getItem('rs_triki_pin_rewards')||'[]')||[];
        loc.forEach(function(x){pinRows.push({user:x.user,post:x.postId,wins:x.wins||3,at:x.at})});
      }catch(e){}
      pinRows.sort(function(a,b){return Number(b.at||0)-Number(a.at||0)});
      if(pins){
        if(!pinRows.length) pins.innerHTML='<div class="muted">No Triki pin rewards yet.</div>';
        else pins.innerHTML=pinRows.slice(0,40).map(function(r){
          return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">⭐ <b>@'+esc(String(r.user||''))+'</b> · post <code>'+esc(String(r.post||''))+'</code> · '+Number(r.wins||3)+' wins'
            +(r.at?' · '+(typeof ago==='function'?ago(Number(r.at)||Date.now()):'') :'')
            +'</div>';
        }).join('');
      }
    }
    window.loadAdminGames=loadAdminGames;
    async function adminGameTasksAuthHeaders(){
      var h={'Content-Type':'application/json'};
      try{
        var tok=(typeof cfAdminLogin==='function')?await cfAdminLogin():'';
        if(tok) h.Authorization='Bearer '+tok;
      }catch(e){}
      return h;
    }
    async function adminLoadGameTaskCatalog(){
      var box=document.getElementById('admin-game-tasks-box');
      if(box) box.textContent='Loading catalog…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'list_all_tasks'}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var list=(j&&j.catalog)||[];
        if(!list.length){
          try{
            var r2=await fetch('/api/game-tasks?action=list_catalog',{cache:'no-store'});
            var j2=await r2.json().catch(function(){return{}});
            list=(j2&&j2.catalog)||[];
          }catch(e2){}
        }
        if(!list.length && window.RS_TASK_CATALOG_SEED) list=RS_TASK_CATALOG_SEED.slice();
        if(box){
          box.innerHTML='<div style="margin-bottom:8px;color:#f5c518;font-weight:800">'+(list.length)+' tasks</div>'+list.slice(0,80).map(function(t){
            var active=t.active!==false;
            return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
              +'<b>'+esc(t.name||t.id)+'</b> · <code>'+esc(t.id)+'</code><br/>'
              +'<span style="color:var(--muted)">'+esc(t.game||'all')+' · '+esc(t.category||'')+' · '+esc(String(t.proof_type||''))+' · <span style="color:#f5c518">'+esc(String(t.points||0))+' pts</span> · '+(active?'ON':'OFF')+'</span>'
              +'<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">'
              +'<button class="btn btn-ghost btn-sm" type="button" data-adm-gt-toggle="'+esc(t.id)+'" data-adm-gt-on="'+(active?'0':'1')+'">'+(active?'Deactivate':'Activate')+'</button>'
              +'</div></div>';
          }).join('');
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-gt-toggle]'),function(btn){
            btn.onclick=async function(){
              var id=btn.getAttribute('data-adm-gt-toggle');
              var on=btn.getAttribute('data-adm-gt-on')==='1';
              try{
                var hh=await adminGameTasksAuthHeaders();
                await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:on?'activate_task':'deactivate_task',task_id:id}),cache:'no-store'});
                toast(on?'Activated':'Deactivated');
                adminLoadGameTaskCatalog();
              }catch(e){toast('Admin action failed')}
            };
          });
        }
      }catch(e){ if(box) box.textContent='Could not load catalog'; }
    }
    async function adminSaveGameTask(){
      var task={
        id:String((document.getElementById('adm-gt-id')||{}).value||'').trim(),
        name:String((document.getElementById('adm-gt-name')||{}).value||'').trim(),
        description:String((document.getElementById('adm-gt-desc')||{}).value||'').trim(),
        requirements:String((document.getElementById('adm-gt-reqs')||{}).value||'').trim(),
        game:String((document.getElementById('adm-gt-game')||{}).value||'all'),
        proof_type:String((document.getElementById('adm-gt-proof')||{}).value||'photo'),
        points:Number((document.getElementById('adm-gt-points')||{}).value||0)||0,
        category:String((document.getElementById('adm-gt-category')||{}).value||'general'),
        difficulty:'medium',
        active:true
      };
      if(!task.id||!task.name){toast('Need task id + name');return}
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'create_task',task:task}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        if(!j||!j.ok){toast((j&&j.error)||'Save failed — admin auth required');return}
        toast('Task saved');
        adminLoadGameTaskCatalog();
      }catch(e){toast('Save failed')}
    }
    async function adminLoadPendingTaskProofs(){
      var box=document.getElementById('admin-game-proofs-box');
      if(box) box.textContent='Loading pending proofs…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'list_pending_reviews'}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var pending=(j&&j.pending)||[];
        if(box){
          if(!pending.length){ box.innerHTML='<div class="muted">No pending proofs.</div>'; return; }
          box.innerHTML=pending.map(function(p){
            return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
              +'<b>@'+esc(p.username||p.user||'')+'</b> · <code>'+esc(p.task_id||'')+'</code><br/>'
              +'<span style="color:var(--muted)">'+esc(JSON.stringify(p.evidence||{}).slice(0,120))+'</span>'
              +'<div style="margin-top:6px;display:flex;gap:6px">'
              +'<button class="btn btn-primary btn-sm" type="button" data-adm-approve="'+esc(p.username||p.user||'')+'" data-adm-task="'+esc(p.task_id||'')+'">Approve</button>'
              +'<button class="btn btn-ghost btn-sm" type="button" data-adm-reject="'+esc(p.username||p.user||'')+'" data-adm-task="'+esc(p.task_id||'')+'">Reject</button>'
              +'</div></div>';
          }).join('');
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-approve]'),function(btn){
            btn.onclick=async function(){
              var u=btn.getAttribute('data-adm-approve'); var tid=btn.getAttribute('data-adm-task');
              var hh=await adminGameTasksAuthHeaders();
              var jj=await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:'approve_submission',target_user:u,task_id:tid}),cache:'no-store'}).then(function(x){return x.json()}).catch(function(){return{}});
              toast(jj&&jj.ok?('Approved · +'+(jj.points_awarded||0)+' pts'):((jj&&jj.error)||'Failed'));
              adminLoadPendingTaskProofs();
            };
          });
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-reject]'),function(btn){
            btn.onclick=async function(){
              var u=btn.getAttribute('data-adm-reject'); var tid=btn.getAttribute('data-adm-task');
              var note=prompt('Reject reason (optional)','')||'';
              var hh=await adminGameTasksAuthHeaders();
              await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:'reject_submission',target_user:u,task_id:tid,note:note}),cache:'no-store'});
              toast('Rejected');
              adminLoadPendingTaskProofs();
            };
          });
        }
      }catch(e){ if(box) box.textContent='Could not load proofs'; }
    }
    async function adminLookupUserPoints(){
      var q=String((document.getElementById('adm-gt-user-q')||{}).value||'').replace(/^@/,'').trim();
      var box=document.getElementById('admin-game-points-box');
      if(!q){toast('Enter username');return}
      if(box) box.textContent='Loading…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'user_points',target_user:q}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        if(box){
          if(!j||!j.ok){ box.textContent=(j&&j.error)||'Lookup failed'; return; }
          box.innerHTML='<div style="color:#f5c518;font-weight:900;margin-bottom:6px">@'+esc(j.user)+' · '+esc(String(j.points||0))+' points</div>'
            +'<div style="color:var(--muted);margin-bottom:8px">Completed '+(j.completed||[]).length+' · Pending '+(j.pending||[]).length+' · Rejected '+(j.rejected||[]).length+'</div>'
            +((j.history||[]).slice(0,20).map(function(hrow){
              return '<div style="padding:4px 0;border-bottom:1px solid var(--border)">'+esc(String(hrow.action||''))+' · '+(Number(hrow.amount)>0?'+':'')+esc(String(hrow.amount||0))+' · '+esc(String(hrow.ref_id||''))+'</div>';
            }).join('')||'<div class="muted">No ledger rows</div>');
        }
      }catch(e){ if(box) box.textContent='Lookup failed'; }
    }
    async function adminLoadRewardDefs(){
      var box=document.getElementById('admin-game-rewards-box');
      if(box) box.textContent='Loading reward defs…';
      try{
        var h=await adminGameTasksAuthHeaders();
        var r=await fetch('/api/game-tasks',{method:'POST',headers:h,body:JSON.stringify({action:'list_rewards'}),cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var rewards=(j&&j.rewards)||[];
        if(box){
          box.innerHTML='<div style="color:#ff8a8a;font-weight:800;margin-bottom:8px">Exposure rewards DISABLED for users (scaffold only)</div>'
            +(rewards.map(function(rw){
              return '<div style="padding:8px 0;border-bottom:1px solid var(--border)">'
                +'<b>'+esc(rw.name||rw.id)+'</b> · '+esc(String(rw.points_cost||0))+' pts · '+esc(rw.kind||'')
                +'<div style="color:var(--muted);font-size:11px;margin-top:4px">enabled='+(rw.enabled?'yes':'no')+' · published='+(rw.published?'yes':'no')+'</div>'
                +'<div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap">'
                +'<button class="btn btn-ghost btn-sm" type="button" data-adm-rw="'+esc(rw.id)+'" data-en="1" data-pub="0">Prepare (enabled, unpublished)</button>'
                +'<button class="btn btn-ghost btn-sm" type="button" data-adm-rw="'+esc(rw.id)+'" data-en="0" data-pub="0">Keep off</button>'
                +'</div></div>';
            }).join('')||'<div class="muted">No reward defs</div>');
          Array.prototype.forEach.call(box.querySelectorAll('[data-adm-rw]'),function(btn){
            btn.onclick=async function(){
              var id=btn.getAttribute('data-adm-rw');
              var en=btn.getAttribute('data-en')==='1';
              var pub=btn.getAttribute('data-pub')==='1';
              var hh=await adminGameTasksAuthHeaders();
              await fetch('/api/game-tasks',{method:'POST',headers:hh,body:JSON.stringify({action:'set_reward',id:id,enabled:en,published:pub}),cache:'no-store'});
              toast(en?'Prepared (still unpublished to users)':'Reward kept off');
              adminLoadRewardDefs();
            };
          });
        }
      }catch(e){ if(box) box.textContent='Could not load rewards'; }
    }
    window.adminLoadGameTaskCatalog=adminLoadGameTaskCatalog;
    window.adminSaveGameTask=adminSaveGameTask;
    window.adminLoadPendingTaskProofs=adminLoadPendingTaskProofs;
    window.adminLookupUserPoints=adminLookupUserPoints;
    window.adminLoadRewardDefs=adminLoadRewardDefs;
    async function loadAdminInbox(){
      var box=document.getElementById('admin-inbox');
      if(!box)return;
      box.textContent='Loading…';
      var rows=[];
      ['rs_public_exposure_req','rs_feature_req','rs_remove_req','rs_pay_req'].forEach(function(k){
        try{(JSON.parse(localStorage.getItem(k)||'[]')||[]).forEach(function(x){rows.push({type:x.kind||k.replace('rs_','').replace('_req',''),who:x.author||x.user||x.name,at:x.at||0,note:x.message||x.title||x.label||x.name||'',nid:x.id||''})})}catch(e){}
      });
      try{
        var cfN=await fetchCfNotifs('admin');
        (cfN||[]).forEach(function(n){
          // Coin payments are handled from the authoritative D1 request queue below.
          // Do not render the old notification version as a second, non-actionable row.
          if(/^(coins|pay_ticket|payment)$/i.test(String(n.type||''))) return;
          rows.push({type:n.type,who:n.from_username,at:Number(n.created_at)||Date.now(),note:(n.message||'').slice(0,160),nid:n.id});
        });
      }catch(e){}
      // D1 is the authoritative queue for coin purchases. This gives Admin a
      // working Accept button even when the old notification record has no action.
      try{
        var d1CoinRows=await cfAdminRequests('pending','coins');
        (d1CoinRows||[]).forEach(function(r){
          rows.push({
            type:'coins', who:r.user_id, at:Number(r.created_at)||Date.now(),
            note:'COIN RECHARGE REQUEST · @'+String(r.user_id||'')+' · '+String(r.amount||'')+' · '+Number(r.coins||0)+' Coins · pending',
            nid:r.id, d1:true, requestId:r.id, requestedCoins:Number(r.coins||0)
          });
        });
      }catch(e){console.warn('D1 coin inbox',e); if(/auth/i.test(String(e&&e.message||''))) toast('Admin login expired. Unlock again, then Refresh.')}
      if(window.sb){
        try{
          var r=await sb.from('notifications').select('*').order('created_at',{ascending:false}).limit(80);
          (r.data||[]).forEach(function(n){
            if(/public_exposure|remove|feature|pin|roulette|page_request|print|coin|pay_ticket|payment/i.test(String(n.type||'')+' '+String(n.message||'')))
              rows.push({type:n.type,who:n.from_username,at:new Date(n.created_at).getTime(),note:(n.message||'').slice(0,160),nid:n.id});
          });
        }catch(e){}
      }
      rows.sort(function(a,b){return (b.at||0)-(a.at||0)});
      var seen={};
      rows=rows.filter(function(r){
        var k=String(r.type||'')+'|'+String(r.who||'')+'|'+String(r.note||'').replace(/\s+/g,' ').slice(0,80);
        if(seen[k])return false;
        seen[k]=1;
        return true;
      });
      if(!rows.length){box.innerHTML='<div class="muted">No requests yet</div>';return}
      box.innerHTML=rows.slice(0,50).map(function(r){
        var coins=0;
        var m=String(r.note||'').match(/suggested\s+(\d+)\s*(?:FC|Coins)/i);
        if(m)coins=parseInt(m[1],10)||0;
        if(!coins){var m2=String(r.note||'').match(/(\d+)\s*(?:FC|Coins)/i);if(m2)coins=parseInt(m2[1],10)||0;}
        var isCoin=/coin/i.test(String(r.type||''))||/COIN RECHARGE/i.test(String(r.note||''));
        var btn='';
        if(r.d1 && r.requestId){
          var rc=Math.max(0,Math.floor(Number(r.requestedCoins||coins)||0));
          btn=rc?'<button class="btn btn-primary btn-sm" type="button" style="margin-top:6px" onclick="adminAcceptD1CoinRequest('+JSON.stringify(String(r.requestId))+','+rc+')">✓ Accept · +'+rc+' Coins</button>':'<span style="color:#f59e0b;font-size:12px">Invalid Coins amount</span>';
        }else if(isCoin&&r.who){
          btn='<button class="btn btn-primary btn-sm js-credit-fc" type="button" style="margin-top:6px" data-credit-user="'+esc(String(r.who))+'" data-credit-coins="'+(coins||110)+'" data-credit-nid="'+esc(String(r.nid||''))+'">Accept · +'+(coins||110)+' Coins</button>';
        }
        var when=r.at?ago(r.at):'';
        return '<div style="border-bottom:1px solid var(--border);padding:8px 0"><b>'+esc(r.type)+'</b> · @'+esc(r.who||'')+' <span style="color:var(--muted);font-size:11px">· '+esc(when||'just now')+'</span><div style="color:var(--muted);font-size:12px">'+esc(r.note)+'</div>'+btn+'</div>';
      }).join('');
    }
    async function adminAcceptD1CoinRequest(id,coins){
      id=String(id||'').trim();
      coins=Math.max(0,Math.floor(Number(coins)||0));
      if(!id||!coins){toast('Invalid coin request');return}
      var btns=Array.prototype.slice.call(document.querySelectorAll('button'));
      var btn=btns.find(function(b){return String(b.getAttribute('onclick')||'').indexOf('adminAcceptD1CoinRequest')>=0 && String(b.getAttribute('onclick')||'').indexOf(id)>=0});
      var oldText=btn?btn.textContent:'';
      try{
        if(btn){btn.disabled=true;btn.textContent='⏳ Adding '+coins+' Coins...';btn.style.opacity='.65'}
        toast('⏳ Processing '+coins+' Coins...');
        var out=null;
        try{out=await cfAdminApproveRequest(id,coins)}catch(e){out=null}
        if(!out||out.ok===false){
          var who='';
          try{
            var reqs=await cfAdminRequests('pending','coins');
            var hit=(reqs||[]).find(function(x){return String(x.id)===id});
            who=hit&&hit.user_id;
          }catch(e){}
          if(!who){
            var noteBtn=btn&&btn.parentNode?btn.parentNode.textContent:'';
            var mm=String(noteBtn).match(/@([A-Za-z0-9_]+)/);
            if(mm)who=mm[1];
          }
          if(!who) throw new Error('Could not find the user. Refresh and try again.');
          await adminAcceptCoins(who,coins,id);
          out={ok:true};
        }
        if(btn){btn.textContent='✓ Approved · +'+coins+' Coins';btn.style.opacity='1'}
        toast('✓ '+coins+' Coins added successfully');
        setTimeout(async function(){try{await loadAdminInbox()}catch(e){};try{await loadAdminCoins()}catch(e){}},700);
      }catch(e){
        if(btn){btn.disabled=false;btn.textContent=oldText||('✓ Accept · +'+coins+' Coins');btn.style.opacity='1'}
        toast('❌ '+((e&&e.message)||'Could not credit coins'));
        console.error('Coin approval failed',e);
      }
    }
    window.adminAcceptD1CoinRequest=adminAcceptD1CoinRequest;
    async function adminAcceptCoins(user,coins,nid){
      user=String(user||'').replace(/^@/,'').trim();
      coins=Number(coins)||110;
      if(!user){toast('No user');return}
      toast('Adding '+coins+' Coins to @'+user+'…');
      try{
        var token='';
        try{token=await cfAdminLogin()}catch(e){token=''}
        var headers={'Content-Type':'application/json'};
        if(token)headers.Authorization='Bearer '+token;
        var r=await fetch(CF_API+'/wallet',{
          method:'POST',
          headers:headers,
          body:JSON.stringify({user:user,add:coins,admin:true})
        });
        if(r.status===401){
          try{sessionStorage.removeItem('rs_cf_admin_token')}catch(e){}
          token=await cfAdminLogin();
          r=await fetch(CF_API+'/wallet',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({user:user,add:coins,admin:true})});
        }
        var cf=await r.json().catch(function(){return{}});
        if(!r.ok||!cf||cf.ok===false) throw new Error((cf&&cf.error)||('wallet HTTP '+r.status));
        var nowBal=Number(cf.balance||coins);
        if(String(coinUserId())===user){
          var hn=document.getElementById('hdr-fc-n');
          var nEl=document.getElementById('coin-balance-n');
          var el=document.getElementById('coin-balance');
          if(hn)hn.textContent=nowBal+' Coins';
          if(nEl) nEl.textContent=String(nowBal);
          else if(el) el.textContent='Balance: '+nowBal+' Coins';
        }
        try{if(nid) await fetch(CF_API+'/notifs/'+encodeURIComponent(nid),{method:'DELETE'})}catch(e){}
        toast('+'+coins+' Coins sent to @'+user+' · now '+nowBal+' Coins');
        try{alert('+'+coins+' Coins delivered to @'+user+' · balance '+nowBal)}catch(e){}
        try{loadAdminInbox()}catch(e){}
        try{loadFagBalance()}catch(e){}
      }catch(e){
        console.warn(e);
        toast((e&&e.message)||'Could not credit');
      }
    }
    window.adminAcceptCoins=adminAcceptCoins;
    window.loadAdminInbox=loadAdminInbox;
    if(!window.__creditFcBound){
      window.__creditFcBound=1;
      document.addEventListener('click',function(e){
        var b=e.target&&e.target.closest?e.target.closest('.js-credit-fc'):null;
        if(!b)return;
        e.preventDefault();
        e.stopPropagation();
        var user=b.getAttribute('data-credit-user')||'';
        var coins=Number(b.getAttribute('data-credit-coins')||0);
        var nid=b.getAttribute('data-credit-nid')||'';
        b.disabled=true;
        b.textContent='Adding '+coins+' Coins…';
        Promise.resolve(adminAcceptCoins(user,coins,nid)).then(function(){
          b.textContent='Done · +'+coins+' Coins';
        }).catch(function(){
          b.disabled=false;
          b.textContent='Accept · +'+coins+' Coins';
        });
      },true);
    }
    window.openCoinShop=openCoinShop;
    window.claimFagCoins=claimFagCoins;
    function payProgress(on, title, text, pct){
      var ov=document.getElementById('pay-progress');
      if(!on){if(ov)ov.remove();return}
      if(!ov){
        ov=document.createElement('div');
        ov.id='pay-progress';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px';
        document.body.appendChild(ov);
      }
      pct=Math.max(8,Math.min(100,Number(pct)||20));
      ov.innerHTML='<div style="width:100%;max-width:360px;background:#0c0c10;border:1px solid #2a2a32;border-radius:18px;padding:22px;text-align:center">'
        +'<div style="font-size:18px;font-weight:900;margin-bottom:8px">'+(title||'Processing payment')+'</div>'
        +'<div style="font-size:13px;color:#9a9aa8;margin-bottom:16px">'+(text||'Please wait…')+'</div>'
        +'<div style="height:10px;background:#1a1a22;border-radius:99px;overflow:hidden"><div style="height:10px;width:'+pct+'%;background:linear-gradient(90deg,#f5c518,#ff6a00);transition:width .3s"></div></div>'
        +'<div style="font-size:12px;color:#9a9aa8;margin-top:10px">'+pct+'%</div></div>';
    }
    async function payPrintWithCoins(){
      // Do NOT spend FC in the browser. /api/print-submit charges 350 FC server-side
      // after validating the order, so unpaid / forged requests cannot land in Admin.
      if(!(pePhotosData&&pePhotosData.length)){
        toast('Add 1–5 flyer photos first, then pay 350 Coins');
        return;
      }
      if(pePhotosData.length>5){toast('Max 5 flyer photos');return}
      var bal=0;
      try{bal=await cfWalletGet(coinUserId())}catch(e){}
      if(!(bal>=350)){
        try{openNeedCoins({cost:350,why:'print'})}catch(e){try{openCoinShop()}catch(err){}}
        toast('Need 350 Coins for Street Print');
        return;
      }
      window.__printPayMethod='fc';
      window.__printPaidFC=true; // UI hint only — server still verifies/charges
      try{refreshPrintPayStatus()}catch(e){}
      payProgress(true,'Print · 350 Coins','Verifying payment on server…',40);
      try{
        var sent=await submitPublicExposureRequest({forceFc:true});
        if(sent){
          payProgress(true,'Sent','Admin has your paid print request',100);
          setTimeout(function(){payProgress(false)},900);
          return;
        }
      }catch(e){}
      payProgress(false);
    }
    async function unlockRouletteWithCoins(){
      // Legacy alias — buy the 50 FC / 10-spin pack instead of a single 10 FC spin.
      return buyRoulettePack();
    }
    function rouletteBuyerId(){
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      var uid=String(coinUserId()||'').replace(/^@/,'');
      if(!uid || uid==='guest' || uid==='anon'){
        uid='anon_'+getAnonSessionId();
      }
      return uid;
    }
    function rouletteAccountType(){
      try{return (typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'anonymous':'registered'}catch(e){return 'anonymous'}
    }
    function markRoulettePackUnderReview(reqId){
      try{
        localStorage.setItem('rs_roulette_pack_pending', JSON.stringify({
          id:reqId||('rp_'+Date.now().toString(36)),
          user:rouletteBuyerId(),
          at:Date.now(),
          status:'pending'
        }));
      }catch(e){}
      var el=document.getElementById('roulette-pack-review');
      if(el){el.style.display='block';el.textContent='PAYMENT UNDER REVIEW'}
    }
    function clearRoulettePackUnderReview(){
      try{localStorage.removeItem('rs_roulette_pack_pending')}catch(e){}
      var el=document.getElementById('roulette-pack-review');
      if(el) el.style.display='none';
    }
    function restoreRoulettePackReviewBanner(){
      try{
        var p=JSON.parse(localStorage.getItem('rs_roulette_pack_pending')||'null');
        var el=document.getElementById('roulette-pack-review');
        if(el) el.style.display=(p&&p.status==='pending')?'block':'none';
      }catch(e){}
    }
    var __gamePackBusy=false;
    var __gamePackGame='roulette';
    var __gamePackPayProvider='external';
    function gamePackLabel(game){
      game=String(game||'roulette');
      if(game==='dice') return {unit:'rolls',name:'Exposure Dice',title:'OUT OF FREE PLAYS?',desc:'Unlock 10 additional plays for 10 Coins.'};
      if(game==='tic_tac_toe'||game==='triki') return {unit:'games',name:'Tic-Tac-Toe',title:'OUT OF FREE PLAYS?',desc:'Unlock 10 additional plays for 10 Coins.'};
      return {unit:'spins',name:'Ruin Roulette',title:'OUT OF FREE PLAYS?',desc:'Unlock 10 additional plays for 10 Coins.'};
    }
    function gamePackRequestKind(game){
      game=String(game||'roulette');
      if(game==='dice') return 'dice_pack_request';
      if(game==='tic_tac_toe'||game==='triki') return 'tic_tac_toe_pack_request';
      return 'roulette_pack_request';
    }
    function gamePackPendingKey(game){
      return 'rs_game_pack_pending_'+String(game||'roulette');
    }
    function markGamePackUnderReview(game, reqId){
      game=String(game||__gamePackGame||'roulette');
      try{
        localStorage.setItem(gamePackPendingKey(game), JSON.stringify({
          id:reqId||('gp_'+Date.now().toString(36)),
          user:rouletteBuyerId(),
          game:game,
          at:Date.now(),
          status:'pending'
        }));
      }catch(e){}
      if(game==='roulette'){
        try{markRoulettePackUnderReview(reqId)}catch(e){}
      }
      var el=document.getElementById('gpm-review');
      if(el){el.style.display='block';el.textContent='PAYMENT UNDER REVIEW · '+gamePackLabel(game).name}
    }
    function clearGamePackUnderReview(game){
      game=String(game||__gamePackGame||'roulette');
      try{localStorage.removeItem(gamePackPendingKey(game))}catch(e){}
      if(game==='roulette'){ try{clearRoulettePackUnderReview()}catch(e){} }
      var el=document.getElementById('gpm-review');
      if(el) el.style.display='none';
    }
    function restoreGamePackReviewBanner(game){
      game=String(game||__gamePackGame||'roulette');
      try{
        var p=JSON.parse(localStorage.getItem(gamePackPendingKey(game))||'null');
        var el=document.getElementById('gpm-review');
        if(el){
          if(p&&p.status==='pending'){
            el.style.display='block';
            el.textContent='PAYMENT UNDER REVIEW · '+(gamePackLabel(game).name);
          }else{
            el.style.display='none';
          }
        }
      }catch(e){}
    }
    async function openGamePackModal(game){
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      __gamePackGame=game;
      var meta=gamePackLabel(game);
      var ov=document.getElementById('game-pack-modal');
      var title=document.getElementById('gpm-title');
      var desc=document.getElementById('gpm-desc');
      var balEl=document.getElementById('gpm-balance');
      var gameEl=document.getElementById('gpm-game-label');
      if(title) title.textContent=meta.title;
      if(desc) desc.textContent=meta.desc;
      if(gameEl) gameEl.textContent=meta.name+' · 10 '+meta.unit;
      var bal=Number(window.__fcLast||0)||0;
      try{bal=await loadFagBalance()}catch(e){}
      if(balEl) balEl.textContent='Your Coins balance: '+bal;
      restoreGamePackReviewBanner(game);
      if(ov){ov.classList.add('show');ov.style.display='flex'}
    }
    function closeGamePackModal(){
      var ov=document.getElementById('game-pack-modal');
      if(ov){ov.classList.remove('show');ov.style.display='none'}
      __gamePackBusy=false;
    }
    async function confirmGamePackPurchase(){
      if(__gamePackBusy) return;
      __gamePackBusy=true;
      var game=__gamePackGame||'roulette';
      var btn=document.getElementById('gpm-buy');
      if(btn){btn.disabled=true;btn.textContent='PROCESSING…'}
      try{
        if(game==='dice') await buyDicePack({fromModal:true});
        else if(game==='tic_tac_toe') await buyTttPack({fromModal:true});
        else await buyRoulettePack({fromModal:true});
      } finally {
        __gamePackBusy=false;
        if(btn){btn.disabled=false;btn.textContent='BUY 10 PLAYS — 10 COINS'}
      }
    }
    function openGamePackExternalPay(provider){
      provider=String(provider||'paypal').toLowerCase();
      try{ensureAnonIdentity(false)}catch(e){}
      __gamePackPayProvider=provider;
      window.__roulettePackPayProvider=provider;
      var game=__gamePackGame||'roulette';
      var meta=gamePackLabel(game);
      if(provider==='throne'){
        try{window.open((typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:'https://throne.com/mastersan/item/86473EC5-CFDC-4A8C-93FE-153A3F248899'),'_blank','noopener')}catch(e){}
      }else{
        try{window.open((typeof PAYPAL_ME!=='undefined'?PAYPAL_ME+'/5':'https://www.paypal.me/MartinJimenez205/5'),'_blank','noopener')}catch(e){}
      }
      toast('Pay $5 for 10 '+meta.unit+' ('+meta.name+'), then tap YA PAGUÉ');
    }
    async function claimGamePackPaid(){
      if(__gamePackBusy) return;
      __gamePackBusy=true;
      var claimBtn=document.getElementById('gpm-claim');
      if(claimBtn){claimBtn.disabled=true;claimBtn.textContent='ENVIANDO…'}
      try{
        try{await ensureAnonIdentity(false)}catch(e){}
        var game=__gamePackGame||'roulette';
        if(game==='triki') game='tic_tac_toe';
        var meta=gamePackLabel(game);
        var user=rouletteBuyerId();
        var provider=String(__gamePackPayProvider||window.__roulettePackPayProvider||'external');
        var reqId='gp_'+game.slice(0,4)+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,8);
        var acct=rouletteAccountType();
        var kind=gamePackRequestKind(game);
        var atMs=Date.now();
        markGamePackUnderReview(game, reqId);
        toast('PAYMENT UNDER REVIEW');
        var msgLine=String(meta.name).toUpperCase()+' PACK · @'+user+' · '+acct+' · '+provider+' $5 · '+meta.unit+' ×10 · request '+reqId+' · '+new Date(atMs).toISOString();
        try{
          await notifyAdminPayment({
            kind:kind,
            postId:reqId,
            user:user,
            amount:'$5 / 10 '+meta.unit,
            label:String(meta.name).toUpperCase()+' 10 '+meta.unit.toUpperCase(),
            message:msgLine+' · YA PAGUÉ — grant 10 '+meta.unit+' after verified payment'
          });
        }catch(e){}
        try{
          await cfCreateRequest({
            kind:kind,
            user:user,
            amount:'$5',
            coins:0,
            provider:provider,
            label:meta.name+' 10 '+meta.unit,
            payload:{
              product:game+'_pack',
              game:game,
              spins:GAME_PACK_USES||10,
              uses:GAME_PACK_USES||10,
              usd:5,
              request_id:reqId,
              account_type:acct,
              anonymous_user_id:getAnonSessionId(),
              requested_at:atMs,
              message:msgLine
            }
          });
        }catch(e){}
        try{
          if(sb){
            await sb.from('notifications').insert({
              to_username:'admin',
              from_username:user,
              type:kind,
              post_id:null,
              message:JSON.stringify({
                user:user,
                game:game,
                game_name:meta.name,
                account_type:acct,
                anonymous_user_id:getAnonSessionId(),
                provider:provider,
                amount:'$5',
                package:'10 '+meta.unit,
                request_id:reqId,
                status:'pending',
                at:atMs,
                requested_at:atMs
              }),
              created_at:new Date(atMs).toISOString(),
              read:false
            });
          }
        }catch(e){}
        // Also mirror onto CF admin board so panel still sees the claim without Supabase.
        try{
          await fetch(CF_API+'/notifs',{
            method:'POST',
            headers:{'Content-Type':'application/json'},
            cache:'no-store',
            body:JSON.stringify({
              to_username:'admin',
              from_username:user,
              type:kind,
              post_id:reqId,
              message:JSON.stringify({
                user:user,
                game:game,
                game_name:meta.name,
                provider:provider,
                amount:'$5',
                package:'10 '+meta.unit,
                request_id:reqId,
                status:'pending',
                at:atMs,
                requested_at:atMs,
                message:msgLine
              })
            })
          });
        }catch(e){}
        toast('Solicitud enviada — admin desbloqueará 10 '+meta.unit+' de '+meta.name);
      } finally {
        __gamePackBusy=false;
        if(claimBtn){claimBtn.disabled=false;claimBtn.textContent='YA PAGUÉ — RECLAMAR'}
      }
    }
    window.openGamePackModal=openGamePackModal;
    window.closeGamePackModal=closeGamePackModal;
    window.confirmGamePackPurchase=confirmGamePackPurchase;
    window.openGamePackExternalPay=openGamePackExternalPay;
    window.claimGamePackPaid=claimGamePackPaid;

    async function buyRoulettePack(opts){
      opts=opts||{};
      try{await ensureAnonIdentity(false)}catch(e){}
      var user=rouletteBuyerId();
      if(!opts.fromModal && !opts.skipConfirm){
        openGamePackModal('roulette');
        return;
      }
      var bal=Number(window.__fcLast||0);
      try{bal=await loadFagBalance()}catch(e){}
      if(bal<ROULETTE_PACK_FC){
        toast('Insufficient Coins — need '+ROULETTE_PACK_FC+' Coins. Choose PayPal, Throne, or BTC.');
        try{openRoulettePayment()}catch(e){}
        try{openNeedCoins({cost:ROULETTE_PACK_FC,why:'roulette_pack'})}catch(e){try{openCoinShop()}catch(err){}}
        return;
      }
      var playId='roulette_pack_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var charged=null;
      try{
        charged=await apiGamePlay({
          game:'roulette',
          action:'buy_pack',
          play_id:playId,
          user:user,
          anon_id:getAnonSessionId()
        });
      }catch(e){charged={ok:false}}
      if(!charged||!charged.ok){
        if(charged&&charged.error==='insufficient'){
          toast('Insufficient Coins — need '+ROULETTE_PACK_FC+' Coins. Choose another payment method.');
          try{openRoulettePayment()}catch(e){}
          try{openNeedCoins({cost:ROULETTE_PACK_FC,why:'roulette_pack'})}catch(e){}
          return;
        }
        // Do not deduct/credit locally — pack must be atomic on the server.
        toast('Pack purchase failed — no Coins deducted. Try again.');
        return;
      }
      var d2=getRouletteSpins();
      var granted=Number(charged.spins_granted);
      if(!isFinite(granted)||granted<0) granted=0;
      if(charged.reused || granted===0){
        toast('Pack already credited');
      }else{
        d2.paidSpins=(Number(d2.paidSpins)||0)+granted;
        saveRouletteSpins(d2);
        toast('✓ '+granted+' spins for '+ROULETTE_PACK_FC+' Coins');
      }
      if(charged.pack_spins!=null) window.__roulettePackSpins=Number(charged.pack_spins)||0;
      if(charged.balance!=null) window.__fcLast=Number(charged.balance)||window.__fcLast;
      clearRoulettePackUnderReview();
      try{await loadFagBalance()}catch(e){}
      try{updateRouletteSpinsUI()}catch(e){}
      try{closeGamePackModal()}catch(e){}
    }
    function openRouletteExternalPay(provider){
      provider=String(provider||'paypal').toLowerCase();
      __gamePackGame='roulette';
      if(provider==='btc'){
        try{
          navigator.clipboard.writeText(BTC_WALLET).then(function(){toast('BTC wallet copied')}).catch(function(){toast('BTC wallet: '+BTC_WALLET)});
        }catch(e){toast('BTC wallet: '+BTC_WALLET)}
        toast('Pay $5 for 10 spins, then tap YA PAGUÉ / I PAID');
        try{openRoulettePayment()}catch(e){}
        return;
      }
      openGamePackExternalPay(provider);
      try{openRoulettePayment()}catch(e){}
    }
    async function requestRoulettePackPayPal(){
      return openRouletteExternalPay('paypal');
    }
    async function claimRoulettePackPaid(){
      __gamePackGame='roulette';
      return claimGamePackPaid();
    }
    window.buyRoulettePack=buyRoulettePack;
    window.requestRoulettePackPayPal=requestRoulettePackPayPal;
    window.openRouletteExternalPay=openRouletteExternalPay;
    window.claimRoulettePackPaid=claimRoulettePackPaid;
    async function openCustomRouletteRequest(){
      toast('Custom 30 options has been removed. Buy 10 plays for 10 Coins instead.');
      try{openGamePackModal('roulette')}catch(e){}
    }
    function applyCustomRouletteOptions(opts){
      opts=(opts||[]).map(function(o,i){
        if(typeof o==='string') return {title:o,desc:'Custom option',pay:false,color:['#5b21b6','#7048e8','#ae3ec9','#c2255c','#4263eb'][i%5]};
        return {title:o.title||('Option '+(i+1)),desc:o.desc||'Custom option',pay:false,color:o.color||'#5b21b6'};
      }).slice(0,30);
      if(opts.length>=2){
        ROULETTE_OPTIONS=opts;
        window.ROULETTE_OPTIONS=opts;
        try{buildRouletteWheel()}catch(e){}
      }
    }
    window.openCustomRouletteRequest=openCustomRouletteRequest;
    window.applyCustomRouletteOptions=applyCustomRouletteOptions;
    window.payPrintWithCoins=payPrintWithCoins;
    window.unlockRouletteWithCoins=unlockRouletteWithCoins;
    window.spendFagCoins=spendFagCoins;

    function getRouletteSpins(){
      try{
        var raw = localStorage.getItem('rs_roulette') || '{}';
        var d = JSON.parse(raw) || {};
        // Lifetime free uses — do not reset on date change.
        d.used = Number(d.used||0)||0;
        d.paidSpins = Number(d.paidSpins||0)||0;
        d.hist = Array.isArray(d.hist)?d.hist:[];
        return d;
      }catch(e){
        return {used:0, hist:[], paidSpins:0};
      }
    }
    function saveRouletteSpins(d){
      try{ localStorage.setItem('rs_roulette', JSON.stringify(d)); }catch(e){}
    }
    function updateRouletteSpinsUI(){
      var d = getRouletteSpins();
      var serverFree = (window.__gameFreeLeft&&window.__gameFreeLeft.roulette!=null)
        ? window.__gameFreeLeft.roulette
        : window.__rouletteFreeLeft;
      var freeLeft = (serverFree!=null && isFinite(Number(serverFree)))
        ? Math.max(0, Number(serverFree))
        : Math.max(0, GAME_FREE_USES - Number(d.used||0));
      window.__rouletteFreeLeft=freeLeft;
      var paidLeft = Math.max(0, d.paidSpins||0);
      if(window.__roulettePackSpins!=null && isFinite(Number(window.__roulettePackSpins))){
        paidLeft = Math.max(paidLeft, Number(window.__roulettePackSpins)||0);
      }
      var bal = Number(window.__fcLast||0);
      var recLbl=gameRecoveryLabel('roulette');
      var el = document.getElementById('roulette-spins-left');
      if(el){
        if(freeLeft>0) el.textContent = 'Free: '+freeLeft+' · Purchased: '+paidLeft+' · 24h recovery after 3 free';
        else if(recLbl) el.textContent = 'Free: 0 · Purchased: '+paidLeft+' · '+recLbl;
        else if(paidLeft>0) el.textContent = 'Free: 0 · Purchased: '+paidLeft+' · '+bal+' Coins';
        else el.textContent = 'Free: 0 · Purchased: 0 · buy 10 spins for '+ROULETTE_PACK_FC+' Coins';
      }
      var balEl=document.getElementById('roulette-fc-balance');
      if(balEl) balEl.textContent = bal+' Coins';
      var spinLabel = rouletteSpinning ? '...' : (freeLeft>0?'PLAY · free':(paidLeft>0?'PLAY · pack':'PLAY'));
      var btn = document.getElementById('btn-spin-roulette');
      if(btn){
        btn.textContent = spinLabel;
        btn.disabled=!!rouletteSpinning;
      }
      try{
        var again=document.getElementById('btn-roulette-again');
        if(again){ again.disabled=!!rouletteSpinning; again.textContent=rouletteSpinning?'Spinning…':'Spin again'; }
        document.querySelectorAll('#panel-roulette > .roulette-wrap > button.btn-primary').forEach(function(b){
          if(b.id==='btn-spin-roulette') return;
          if(!/SPIN|SPINNING/i.test(b.textContent||'')) return;
          b.disabled=!!rouletteSpinning;
          b.textContent=rouletteSpinning?'SPINNING…':'SPIN';
        });
      }catch(e){}
      // Show buy UI whenever free spins are exhausted (even if pack spins remain — allow successive packs).
      var showPay = freeLeft<=0;
      var unlockBox = document.getElementById('roulette-unlock-box');
      if(unlockBox) unlockBox.style.display = showPay ? 'block' : 'none';
      try{restoreRoulettePackReviewBanner()}catch(e){}
      var payBox = document.getElementById('roulette-pay-box');
      if(payBox) payBox.style.display = 'none';
      return {freeLeft:freeLeft, paidLeft:paidLeft, bal:bal};
    }
    async function syncRouletteServerState(){
      try{
        var j=await syncGameFreeUses('roulette');
        if(!j||!j.ok) return;
        if(j.free_left&&j.free_left.roulette!=null) window.__rouletteFreeLeft=Number(j.free_left.roulette)||0;
        if(j.pack_spins!=null){
          window.__roulettePackSpins=Number(j.pack_spins)||0;
          var d=getRouletteSpins();
          if((Number(d.paidSpins)||0)<window.__roulettePackSpins){
            d.paidSpins=window.__roulettePackSpins;
            saveRouletteSpins(d);
          }
        }
        try{updateRouletteSpinsUI()}catch(e){}
      }catch(e){}
    }
    function shadeColor(hex, percent){
      try{
        hex = hex.replace('#','');
        if(hex.length===3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
        var r = parseInt(hex.substr(0,2),16), g = parseInt(hex.substr(2,2),16), b = parseInt(hex.substr(4,2),16);
        r = Math.max(0,Math.min(255, r + Math.round(2.55*percent)));
        g = Math.max(0,Math.min(255, g + Math.round(2.55*percent)));
        b = Math.max(0,Math.min(255, b + Math.round(2.55*percent)));
        return '#' + ((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
      }catch(e){ return hex; }
    }
    function buildRouletteWheel(){
      var wheel = document.getElementById('roulette-wheel');
      if(!wheel) return;
      wheel.innerHTML = '';
      var n = ROULETTE_OPTIONS.length;
      var seg = 360 / n;
      var stops = [];
      for(var i=0;i<n;i++){
        var c = ROULETTE_OPTIONS[i].color || '#5b21b6';
        var dark = i%2===0 ? c : shadeColor(c, -18);
        stops.push(dark + ' ' + (i*seg) + 'deg ' + ((i+1)*seg) + 'deg');
      }
      wheel.style.background = 'conic-gradient(from -11.25deg, ' + stops.join(', ') + ')';
      for(var j=0;j<n;j++){
        var label = document.createElement('div');
        label.style.cssText = 'position:absolute;left:50%;top:50%;width:50%;height:50%;transform-origin:0 0;transform:rotate('+(j*seg - 90 + seg/2)+'deg);pointer-events:none';
        var span = document.createElement('div');
        span.style.cssText = 'position:absolute;left:18%;top:4%;width:78%;font-size:9px;font-weight:800;color:#111;text-align:center;line-height:1.1;text-shadow:0 1px 0 rgba(255,255,255,.35)';
        var t = ROULETTE_OPTIONS[j].title || '';
        span.textContent = t.replace(/^[^\w]+/,'').slice(0,14);
        label.appendChild(span);
        wheel.appendChild(label);
      }
      for(var k=0;k<n;k++){
        var div = document.createElement('div');
        div.style.cssText = 'position:absolute;left:50%;top:0;width:2px;height:50%;background:rgba(0,0,0,.35);transform-origin:50% 100%;transform:translateX(-50%) rotate('+(k*seg)+'deg);';
        wheel.appendChild(div);
      }
    }
    
    function openRoulettePayment(){
      var unlockBox=document.getElementById('roulette-unlock-box');
      if(unlockBox) unlockBox.style.display='block';
      var payBox=document.getElementById('roulette-pay-box');
      if(payBox) payBox.style.display='block';
      try{updateRouletteSpinsUI()}catch(e){}
      var box=document.getElementById('roulette-unlock-box');
      if(box) box.scrollIntoView({behavior:'smooth',block:'center'});
    }

    async function requestRoulettePack(){
      try{openRoulettePayment()}catch(e){}
      toast('Choose Coins, PayPal, Throne, or BTC — then claim spins');
    }

    async function checkRouletteUnlock(silent){
      try{await ensureAnonIdentity(false)}catch(e){}
      var uname=rouletteBuyerId();
      // Prefer server pack balance (works for anonymous + registered).
      try{
        var j=await syncGameFreeUses('roulette');
        if(j&&j.ok&&j.pack_spins!=null){
          window.__roulettePackSpins=Number(j.pack_spins)||0;
          var d0=getRouletteSpins();
          if((Number(d0.paidSpins)||0)<window.__roulettePackSpins){
            d0.paidSpins=window.__roulettePackSpins;
            saveRouletteSpins(d0);
          }
          if(window.__roulettePackSpins>0){
            clearRoulettePackUnderReview();
            updateRouletteSpinsUI();
            if(!silent) toast('✓ '+window.__roulettePackSpins+' pack spin'+(window.__roulettePackSpins===1?'':'s')+' available');
            return;
          }
        }
      }catch(e){}
      if(!sb){
        if(!silent) toast('No roulette unlock found yet');
        return;
      }
      try{
        var claimed={};
        try{claimed=JSON.parse(localStorage.getItem('rs_roulette_claimed')||'{}')||{}}catch(e){claimed={}}
        var r=await sb.from('notifications').select('*')
          .eq('to_username',uname)
          .eq('type','roulette_unlock')
          .order('created_at',{ascending:false})
          .limit(10);
        var rows=((r&&r.data)||[]).filter(function(row){return row&&row.id&&!claimed[String(row.id)]});
        if(!rows.length){
          if(!silent) toast('No roulette unlock found yet — payment may still be under review');
          return;
        }
        var d=getRouletteSpins();
        var added=0;
        for(var i=0;i<rows.length;i++){
          var row=rows[i];
          d.paidSpins=(d.paidSpins||0)+ROULETTE_PACK_SPINS;
          added+=ROULETTE_PACK_SPINS;
          claimed[String(row.id)]=Date.now();
          try{await sb.from('notifications').delete().eq('id',row.id)}catch(e){}
        }
        try{localStorage.setItem('rs_roulette_claimed',JSON.stringify(claimed))}catch(e){}
        saveRouletteSpins(d);
        clearRoulettePackUnderReview();
        updateRouletteSpinsUI();
        toast('✓ '+added+' roulette spins unlocked');
      }catch(e){
        if(!silent) toast('Could not check unlock');
      }
    }

    async function approveGamePack(id, username, game){
      if(!username){toast('No user');return}
      id=String(id||'');
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      var meta=gamePackLabel(game);
      var reqId=id || ('admin_pack_'+Date.now().toString(36));
      var ok=false;
      try{
        var token='';
        try{token=await cfAdminLogin()}catch(e){token=''}
        var r=await fetch('/api/game-play',{
          method:'POST',
          headers:{'Content-Type':'application/json',Authorization:token?('Bearer '+token):''},
          body:JSON.stringify({
            action:'grant_pack',
            game:game,
            target_user:String(username).replace(/^@/,''),
            user:String(username).replace(/^@/,''),
            request_id:reqId,
            play_id:reqId,
            provider:'admin_approve'
          }),
          cache:'no-store'
        });
        var j=await r.json().catch(function(){return{}});
        ok=!!(r.ok&&j&&j.ok);
        if(ok&&j.reused) toast('Already credited — no double grant');
        else if(ok) toast('APROBADO · 10 '+meta.unit+' de '+meta.name+' → @'+username);
        else toast((j&&j.error)||'Could not credit plays');
      }catch(e){toast('Could not credit plays')}
      try{
        pushNotif(username,'admin',game+'_unlock',null,
          'Payment verified — 10 '+meta.unit+' unlocked for '+meta.name+'. Open the game to play.');
      }catch(e){}
      if(sb && id){
        try{await sb.from('notifications').delete().eq('id',id)}catch(e){}
      }
      try{markDismissed('rs_roulette_dismissed', id)}catch(e){}
      try{markDismissed('rs_game_pack_dismissed', id)}catch(e){}
      try{renderAdminReqTab('roulette')}catch(e){try{renderAdmin()}catch(e2){}}
      return ok;
    }
    async function approveRoulettePack(id, username, game){
      return approveGamePack(id, username, game||'roulette');
    }

    async function dismissGamePack(id, username, game){
      id=String(id||'');
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      var meta=gamePackLabel(game);
      try{markDismissed('rs_roulette_dismissed', id)}catch(e){}
      try{markDismissed('rs_game_pack_dismissed', id)}catch(e){}
      if(username){
        try{
          var token='';
          try{token=await cfAdminLogin()}catch(e){token=''}
          await fetch('/api/game-play',{
            method:'POST',
            headers:{'Content-Type':'application/json',Authorization:token?('Bearer '+token):''},
            body:JSON.stringify({
              action:'reject_pack',
              game:game,
              target_user:String(username).replace(/^@/,''),
              user:String(username).replace(/^@/,''),
              request_id:id||('reject_'+Date.now().toString(36)),
              reason:'rejected'
            }),
            cache:'no-store'
          });
        }catch(e){}
        try{pushNotif(username,'admin',game+'_pack_rejected',null,meta.name+' pack rejected — no '+meta.unit+' credited.')}catch(e){}
      }
      if(sb && id){
        try{await sb.from('notifications').delete().eq('id',id)}catch(e){}
        try{
          var kinds=['roulette_pack_request','dice_pack_request','tic_tac_toe_pack_request','triki_pack_request','game_pack_request'];
          for(var ki=0;ki<kinds.length;ki++){
            try{await sb.from('notifications').delete().eq('type',kinds[ki]).eq('id',id)}catch(e2){}
          }
        }catch(e){}
      }
      toast('ELIMINADA · sin acreditar '+meta.unit);
      try{renderAdminReqTab('roulette')}catch(e){try{renderAdmin()}catch(e2){}}
    }
    async function dismissRoulettePack(id, username, game){
      return dismissGamePack(id, username, game||'roulette');
    }
    window.approveGamePack=approveGamePack;
    window.dismissGamePack=dismissGamePack;
    window.approveRoulettePack=approveRoulettePack;
    window.dismissRoulettePack=dismissRoulettePack;

    var DICE_WEAR=[
      'T-shirt pulled up to the chest',
      'Hoodie only — nothing underneath',
      'Underwear only',
      'Socks and underwear',
      'Shirt open, chest bare',
      'Towel wrapped loosely',
      'Collar or belt around the neck + underwear',
      'Just a tank top, bottoms off',
      'Pants down to the knees',
      'Blindfold + underwear',
      'Mirror selfie, clothes halfway off',
      'Hands covering only — otherwise bare'
    ];
    var DICE_POSE=[
      'Kneel. Hands on thighs. Look at the camera.',
      'Stand for inspection. Hands behind your head.',
      'On all fours on the bed or floor. Look back at the camera.',
      'Sit on the edge of the bed. Hands on thighs.',
      'Bent over a chair or bed edge. Steady pose.',
      'Face the wall. Hands at your sides. Ass toward camera.',
      'Lie on your back. Knees bent. Still.',
      'Nadu: kneel, chest out, palms on thighs.',
      'Humble: forehead down, hips up — hold still.',
      'Wait in a doorway. Hands at your sides.',
      'Present: hold the pose for inspection.',
      'Table: flat on your back on the bed, still.'
    ];
    var DICE_TASK=[
      'Hold the pose 20 seconds, then take one clear photo and publish it.',
      'Hold the pose 30 seconds on video, then publish the clip.',
      'Front photo of the pose. Publish it.',
      'Front and side photos of the same pose. Publish both.',
      'Write RUINED on paper, hold it in frame with the pose, photo, publish.',
      'Count out loud to 15 while holding the pose on video. Publish.',
      '15s kneeling/standing apology video in this outfit and pose. Publish.',
      'Three angles of the same pose. Publish all three.',
      'Screenshot this roll and include it with your proof photo. Publish both.',
      'Hold 30s, then freeze for a still photo. Publish photo (video optional).',
      'Caption the post: exposed on RuiningSubs — include wear + pose. Publish.',
      'Mirror proof: same pose in a mirror selfie. Publish.'
    ];
    var DICE_PROOF=DICE_TASK;
    var DICE_COMPAT=[
      [0,1,3,7,9,10],[0,1,3,7,9,10],[0,1,2,3,4,5,6,7,8,9,10,11],
      [0,1,3,7,9,10],[0,1,3,7,9,10],[0,1,3,7,9],
      [0,1,7,9,10],[0,1,3,7,9,10],[0,1,2,4,5,9],
      [0,1,7,9,10],[0,1,3,7,9,10],[0,1,2,3,7,9,10]
    ];
    var DICE_WHERE=[
      'Post it on the Wall.',
      'Post it on the Feed (timed exposure).',
      'Post it on the Wall with the Exposure Dice badge.',
      'Publish a photo proof on Wall.',
      'Publish a video proof on Wall or Feed.',
      'Wall only — keep the dice roll caption.',
      'Feed + Wall if you want both.',
      'Wall only. Confirm permanence if the roll requires it.',
      'Publish under your profile gallery, then link from Wall.',
      'Post proof and keep the game badge tags.',
      'Photo proof on Wall — include wear + pose + proof lines.',
      'Your choice of Wall or Feed — still must be published on the site.'
    ];
    function pickCoherentDiceLocal(){
      var wearIdx=Math.floor(Math.random()*12);
      var compat=DICE_COMPAT[wearIdx]||[0,1,3,7];
      var poseIdx=compat[Math.floor(Math.random()*compat.length)];
      var proofIdx=Math.floor(Math.random()*12);
      return {wearIdx:wearIdx,poseIdx:poseIdx,proofIdx:proofIdx};
    }
    function diceDayKey(){
      var u=((currentUser&&currentUser.name)||'guest').replace(/^@/,'');
      var d=new Date();
      return 'rs_dice_'+u+'_'+d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function getDiceState(){
      var used=0, paid=0;
      try{used=Number(localStorage.getItem('rs_dice_lifetime_used')||0)}catch(e){}
      try{paid=Number(localStorage.getItem('rs_dice_lifetime_paid')||0)}catch(e){}
      var serverFree=(window.__gameFreeLeft&&window.__gameFreeLeft.dice!=null)?Number(window.__gameFreeLeft.dice):null;
      var freeLeft=(serverFree!=null&&isFinite(serverFree))?Math.max(0,serverFree):Math.max(0,GAME_FREE_USES-used);
      var serverPack=(window.__dicePackSpins!=null)?Number(window.__dicePackSpins):null;
      var paidLeft=Math.max(0, paid, (serverPack!=null&&isFinite(serverPack))?serverPack:0);
      return {used:used,paid:paid,freeLeft:freeLeft,paidLeft:paidLeft};
    }
    function saveDiceUsed(){
      try{localStorage.setItem('rs_dice_lifetime_used', String((getDiceState().used||0)+1))}catch(e){}
    }
    function addPaidDiceRoll(n){
      n=Number(n)||GAME_PACK_USES||10;
      try{localStorage.setItem('rs_dice_lifetime_paid', String((getDiceState().paid||0)+n))}catch(e){}
    }
    function consumePaidDice(){
      var s=getDiceState();
      try{localStorage.setItem('rs_dice_lifetime_paid', String(Math.max(0,(s.paid||0)-1)))}catch(e){}
      if(window.__dicePackSpins!=null) window.__dicePackSpins=Math.max(0,(Number(window.__dicePackSpins)||0)-1);
    }
    function updateDiceUI(){
      var s=getDiceState();
      var bal=Number(window.__fcLast||0);
      var el=document.getElementById('dice-spins-left');
      var buy=document.getElementById('btn-dice-buy');
      var roll=document.getElementById('btn-roll-dice');
      var balEl=document.getElementById('dice-fc-balance');
      var recLbl=gameRecoveryLabel('dice');
      var packCost=(typeof DICE_PACK_FC!=='undefined'?DICE_PACK_FC:(FC_COSTS&&FC_COSTS.dice_pack)||10);
      if(balEl) balEl.textContent=bal+' Coins';
      if(el){
        if(s.freeLeft>0) el.textContent='Free: '+s.freeLeft+' · Purchased: '+s.paidLeft+' · 24h recovery after 3 free';
        else if(s.paidLeft>0) el.textContent='Free: 0 · Purchased: '+s.paidLeft+' · '+bal+' Coins';
        else if(recLbl) el.textContent='Free: 0 · Purchased: 0 · '+recLbl+' · '+packCost+' Coins → 10 rolls';
        else el.textContent='Free: 0 · Purchased: 0 · buy 10 rolls for '+packCost+' Coins';
      }
      if(buy) buy.style.display = (!s.freeLeft && !s.paidLeft)?'block':'none';
      if(roll){
        roll.textContent = s.freeLeft? 'PLAY · free' : (s.paidLeft? 'PLAY · pack' : 'Exhausted');
        roll.disabled=!!window.__diceRolling;
      }
      s.bal=bal;
      return s;
    }
    function openDiceGame(opts){
      opts=opts||{};
      showPanel('dice');
      try{syncGameFreeUses('dice').then(function(){updateDiceUI()})}catch(e){}
      try{loadFagBalance().then(function(){updateDiceUI()})}catch(e){updateDiceUI()}
      var box=document.getElementById('dice-result');
      // Returning from New Post keeps the last roll visible; fresh open hides it unless a roll is cached.
      if(opts.restore && window.lastDiceRoll && box){
        box.classList.add('show');
      }else if(!opts.restore && box){
        box.classList.remove('show');
      }
      try{renderGameTasksSection('dice')}catch(e){}
    }
    function backFromDiceGame(){
      var ret=window.__gamesToolReturn;
      window.__gamesToolReturn=null;
      if(ret==='challenges'||ret==='games'){
        showPanel('challenges');
        try{renderChallengesHub()}catch(e){}
        return;
      }
      showPanel('explore');
    }
    window.openDiceGame=openDiceGame;
    window.backFromDiceGame=backFromDiceGame;
    window.lastDiceRoll=null;
    async function buyDicePack(opts){
      opts=typeof opts==='object'&&opts?opts:{};
      var packCost=(typeof DICE_PACK_FC!=='undefined'?DICE_PACK_FC:(FC_COSTS&&FC_COSTS.dice_pack)||10);
      if(!opts.fromModal && !opts.skipConfirm){
        openGamePackModal('dice');
        return;
      }
      var bal=Number(window.__fcLast||0);
      try{bal=await loadFagBalance()}catch(e){}
      if(bal<packCost){
        toast('Insufficient Coins — need '+packCost+' Coins');
        try{openNeedCoins({cost:packCost,why:'dice_pack'})}catch(e){try{openCoinShop()}catch(err){}}
        return;
      }
      var playId='dice_pack_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var j=null;
      try{
        j=await apiGamePlay({game:'dice',action:'buy_pack',play_id:playId,user:coinUserId()});
      }catch(e){j={ok:false}}
      if(!j||!j.ok){
        if(j&&j.error==='insufficient'){
          toast('Insufficient Coins — need '+packCost+' Coins');
          try{openNeedCoins({cost:packCost,why:'dice_pack'})}catch(e){}
          return;
        }
        toast('Could not buy dice pack — try again');
        return;
      }
      var granted=Number(j.spins_granted||GAME_PACK_USES||10)||10;
      if(!j.reused) addPaidDiceRoll(granted);
      if(j.pack_spins!=null) window.__dicePackSpins=Number(j.pack_spins)||0;
      try{closeGamePackModal()}catch(e){}
      try{renderGameTasksSection('dice')}catch(e){}
      if(j.balance!=null) window.__fcLast=Number(j.balance)||window.__fcLast;
      try{await loadFagBalance()}catch(e){}
      updateDiceUI();
      toast(j.reused?'Already credited':('✓ '+granted+' dice rolls for '+packCost+' Coins'));
    }
    async function buyDiceRoll(){ return buyDicePack(); }
    window.buyDicePack=buyDicePack;
    window.buyDiceRoll=buyDiceRoll;


    function lockStore(){
      try{return JSON.parse(localStorage.getItem('rs_lockmonth')||'{}')||{}}catch(e){return {}}
    }
    function saveLock(db){try{localStorage.setItem('rs_lockmonth', JSON.stringify(db))}catch(e){}}
    function lockToday(){
      var d=new Date();
      return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    }
    function lockSeed(){return []}
    function lockDb(){
      var db=lockStore();
      if(!db.users) db.users=[];
      return db;
    }
    function openLockMonth(){
      showPanel('lockmonth');
      try{setPanelRoute('lockmonth',{replace:!!window.__routing})}catch(e){}
      renderLockMonth();
      loadLockBoard();
    }
    window.openLockMonth=openLockMonth;
    function joinLockMonth(){
      var typed=(document.getElementById('lock-name')&&document.getElementById('lock-name').value||'').trim().replace(/^@/,'');
      var name=typed || String((currentUser&&currentUser.name)||'').replace(/^@/,'');
      if(name.length<2){toast('Put the name that will show on the board');return}
      var db=lockDb();
      var me=db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0];
      if(!me){me={id:name,name:name,days:{},missed:false,published:false,reward:false};db.users.unshift(me)}
      db.me=name;
      saveLock(db);
      toast('Day 1 is open. ruiningsubs.com in the photo.');
      renderLockMonth();
    }
    window.joinLockMonth=joinLockMonth;
    function lockCount(u){return Object.keys(u.days||{}).length}
    function setLockProgress(pct){
      var bar=document.getElementById('lock-progress');
      var btn=document.getElementById('btn-lock-upload');
      if(bar) bar.style.width=Math.max(0,Math.min(100,pct))+'%';
      var lab=document.getElementById('lock-upload-label');
      if(lab) lab.textContent=pct>=100?'Day locked in.':(pct>0?'Uploading '+Math.round(pct)+'%':'Upload today · ruiningsubs.com visible');
    }
    async function uploadLockFile(file){
      setLockProgress(8);
      var fname=file.name||'lock.jpg';
      var ctype=file.type||'image/jpeg';
      var sign=await fetch(CF_API+'/sign-upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:fname,contentType:ctype})}).then(function(x){return x.json()});
      if(!sign||!sign.putPath) throw new Error('sign failed');
      setLockProgress(35);
      var put=await fetch(CF_API+sign.putPath,{method:'PUT',headers:{'Content-Type':ctype,'X-Content-Type':ctype},body:file}).then(function(x){return x.json()});
      if(!put||!put.url) throw new Error('upload failed');
      setLockProgress(80);
      return put.url;
    }
    async function submitLockDay(){
      if(typeof isRegistered!=='function' || !isRegistered()){toast('Register to enter');return}
      var db=lockDb();
      var name=String(currentUser.name||'').replace(/^@/,'');
      var me=db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0];
      if(!me){joinLockMonth();db=lockDb();me=db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0]}
      var f=document.getElementById('lock-file');
      if(!f||!f.files||!f.files[0]){toast('Pick today’s photo');return}
      try{
        var url=await uploadLockFile(f.files[0]);
        var day=lockToday();
        me.days=me.days||{};
        me.days[day]=url;
        if(lockCount(me)>=50) me.reward=true;
        saveLock(db);
        if(window.sb){
          await sb.from('notifications').insert({
            type:'lock_day',
            from_username:name,
            to_username:'lockboard',
            message:JSON.stringify({day:day,url:url,name:name})
          });
        }
        setLockProgress(100);
        toast(me.reward?'50 days. Free public exposure unlocked.':'Day locked in.');
        renderLockMonth();
        loadLockBoard();
      }catch(e){
        setLockProgress(0);
        toast('Upload failed. Try again.');
      }
    }
    window.submitLockDay=submitLockDay;
    function viewLockUser(id){
      window.__lockView=id;
      renderLockMonth();
    }
    window.viewLockUser=viewLockUser;
    function openLockPhoto(url){
      if(!url||url==='1'){toast('No photo on that day');return}
      var ov=document.getElementById('lock-photo-ov');
      if(!ov){
        ov=document.createElement('div');
        ov.id='lock-photo-ov';
        ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:9400;display:flex;align-items:center;justify-content:center;padding:18px';
        document.body.appendChild(ov);
      }
      ov.innerHTML='<button type="button" aria-label="Close" style="position:absolute;top:16px;right:16px;width:42px;height:42px;border-radius:50%;border:0;background:#fff;color:#000;font-size:22px;font-weight:900" onclick="document.getElementById(\'lock-photo-ov\').style.display=\'none\'">✕</button><img alt="" style="max-width:100%;max-height:82vh;border-radius:14px"/>';
      ov.querySelector('img').src=url;
      ov.style.display='flex';
    }
    window.openLockPhoto=openLockPhoto;
    async function loadLockBoard(){
      if(!window.sb) return;
      try{
        var r=await sb.from('notifications').select('from_username,message,created_at').eq('type','lock_day').order('created_at',{ascending:false}).limit(400);
        var rows=(r&&r.data)||[];
        var map={};
        rows.forEach(function(row){
          var msg={};
          try{msg=JSON.parse(row.message||'{}')}catch(e){}
          var name=msg.name||row.from_username||'user';
          if(!map[name]) map[name]={id:name,name:name,days:{},reward:false};
          if(msg.day&&msg.url) map[name].days[msg.day]=msg.url;
        });
        var db=lockDb();
        var mine=db.users.filter(function(u){return u.id===(db.me||'')})[0];
        db.users=Object.keys(map).map(function(k){return map[k]});
        if(mine && !map[mine.name]) db.users.unshift(mine);
        db.users.forEach(function(u){if(lockCount(u)>=50)u.reward=true});
        saveLock(db);
        renderLockMonth();
      }catch(e){}
    }
    window.loadLockBoard=loadLockBoard;
    function renderLockMonth(){
      var db=lockDb();
      var registered=typeof isRegistered==='function' && isRegistered();
      var name=registered?String(currentUser.name||'').replace(/^@/,''):'';
      var me=registered?db.users.filter(function(u){return String(u.name).toLowerCase()===name.toLowerCase()})[0]:null;
      var join=document.getElementById('lock-join');
      var box=document.getElementById('lock-me');
      var nameIn=document.getElementById('lock-name');
      if(nameIn){nameIn.style.display=me?'none':'block'; if(!nameIn.value && name) nameIn.value=name}
      if(join) join.style.display=me?'none':'block';
      if(box) box.style.display=me?'block':'none';
      var joinBtn=join&&join.querySelector('button');
      if(joinBtn) joinBtn.textContent='Start day 1';
      if(me && box){
        document.getElementById('lock-me-name').textContent='@'+me.name;
        var n=lockCount(me);
        document.getElementById('lock-me-streak').textContent=n+'/50';
        document.getElementById('lock-me-status').textContent=me.reward?'50 days. Public exposure unlocked.':'Day '+n+' of 50. Stop and it does not count.';
        var cal='';
        var keys=Object.keys(me.days||{});
        for(var i=1;i<=50;i++){
          var url=keys.length>=i?me.days[keys[i-1]]:'';
          var on=!!url;
          cal+='<button type="button" class="lock-day" data-src="'+esc(url)+'" style="aspect-ratio:1;border-radius:8px;border:0;font-size:11px;font-weight:800;background:'+(on?'#ff6a00':'#1a1a1e')+';color:'+(on?'#000':'#777')+'">'+i+'</button>';
        }
        document.getElementById('lock-cal').innerHTML=cal;
      }
      var view=window.__lockView;
      var board=document.getElementById('lock-board');
      if(!board) return;
      var list=(db.users||[]).filter(function(u){return lockCount(u)>0 || u.id===(db.me||'')});
      board.innerHTML=list.map(function(u){
        var n=lockCount(u);
        var open='<button class="btn btn-ghost btn-sm" type="button" onclick="viewLockUser(\''+String(u.id).replace(/'/g,'')+'\')">Calendar</button>';
        var extra='';
        if(view===u.id){
          var keys=Object.keys(u.days||{});
          var cells='';
          for(var i=1;i<=50;i++){
            var url=keys.length>=i?u.days[keys[i-1]]:'';
            cells+='<button type="button" class="lock-day" data-src="'+esc(url)+'" style="aspect-ratio:1;border-radius:6px;border:0;background:'+(url?'#ff6a00':'#1c1c22')+'"></button>';
          }
          extra='<div style="display:grid;grid-template-columns:repeat(10,1fr);gap:4px;margin-top:8px">'+cells+'</div><div style="font-size:11px;color:#888;margin-top:6px">Tap a day. Anyone can open the cage photo.</div>';
        }
        return '<div style="background:#101014;border:1px solid #2a2a32;border-radius:14px;padding:10px;margin-bottom:8px"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><div><strong>@'+esc(u.name)+'</strong><div style="font-size:12px;color:#aaa">'+n+' day'+(n===1?'':'s')+'</div></div>'+open+'</div>'+extra+'</div>';
      }).join('')||'<div style="color:#888;font-size:13px">No one on the board yet.</div>';
    }
    window.renderLockMonth=renderLockMonth;
    if(!window.lockDayClickBound){
      window.lockDayClickBound=1;
      document.addEventListener('click', function(ev){
        var day=ev.target.closest&&ev.target.closest('.lock-day');
        if(day){ev.preventDefault();openLockPhoto(day.getAttribute('data-src')||'');}
      });
    }


    var COMMUNITIES=[
      {id:'piggys', name:'Piggys', sub:'Feed the pig', color:'#ff6a00'},
      {id:'faggot', name:'Faggot', sub:'Out and posted', color:'#ff4d6d'},
      {id:'cucks', name:'Cucks', sub:'Watch and pay', color:'#a78bfa'},
      {id:'littledicks', name:'Little Dicks', sub:'Show it', color:'#f5c518'},
      {id:'diapers', name:'Diapers', sub:'Pañales', color:'#64d2ff'},
      {id:'exposure', name:'Public Exposure', sub:'Street and print', color:'#ff8a00'},
      {id:'shit', name:'Shit', sub:'Mess posts', color:'#84cc16'}
    ];
    function communityJoined(){
      try{return JSON.parse(localStorage.getItem('rs_communities')||'[]')||[]}catch(e){return []}
    }
    function toggleCommunity(id){
      var list=communityJoined();
      var i=list.indexOf(id);
      var counts=communityInterest();
      if(i>=0) list.splice(i,1);
      else { list.push(id); counts[id]=(counts[id]||0)+1; try{localStorage.setItem('rs_comm_interest', JSON.stringify(counts))}catch(e){} }
      try{localStorage.setItem('rs_communities', JSON.stringify(list))}catch(e){}
      try{renderPosts()}catch(e){}
      renderExploreCommunities();
      if(window.__openCommunityId===id) openCommunity(id);
    }
    window.toggleCommunity=toggleCommunity;
    function normalizeTopicKey(raw){
      return String(raw||'').toLowerCase().replace(/^#/,'').replace(/\s+/g,'').replace(/[^a-z0-9_-]/g,'').slice(0,40);
    }
    function topicAliasWords(id){
      var keys={
        piggys:['pig','piggy','piggys'],
        faggot:['fag','faggot'],
        cucks:['cuck','cucks'],
        littledicks:['littledicks','little dick','little cock','microdick','micro dick','small dick','small cock','tinydick','tiny dick'],
        diapers:['diaper','diapers','pañal','panal'],
        exposure:['exposure','publicexposure','printed','print'],
        shit:['shit','scat']
      };
      return keys[id]||[id];
    }
    function publicationPoolForTopics(){
      var seen={};
      var out=[];
      try{
        [(normalFeedPosts||[]),(posts||[]),(window.__videoCache||[])].forEach(function(arr){
          (arr||[]).forEach(function(p){
            if(!p||p.id==null) return;
            try{if(typeof isDeletedId==='function'&&isDeletedId(p.id)) return}catch(e){}
            var k=String(p.id);
            if(seen[k]) return;
            seen[k]=1;
            out.push(p);
          });
        });
      }catch(e){}
      return out;
    }
    function postMatchesTopic(p, id){
      if(!p||!id) return false;
      var nid=normalizeTopicKey(id);
      if(normalizeTopicKey(p.community)===nid) return true;
      var tags=p.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags)) tags=[];
      for(var i=0;i<tags.length;i++){
        if(normalizeTopicKey(tags[i])===nid) return true;
      }
      var blob=((p.title||'')+' '+(p.desc||'')+' '+tags.join(' ')).toLowerCase();
      var words=topicAliasWords(nid);
      for(var w=0;w<words.length;w++){
        if(blob.indexOf(String(words[w]).toLowerCase())>=0) return true;
      }
      return false;
    }
    function communityPosts(id, opts){
      opts=opts||{};
      var limit=Number(opts.limit||120)||120;
      var list=publicationPoolForTopics().filter(function(p){return postMatchesTopic(p, id)});
      try{
        if(opts.sort==='interaction' && typeof wallInteractionScore==='function'){
          list.sort(function(a,b){
            var ib=wallInteractionScore(b), ia=wallInteractionScore(a);
            if(ib!==ia) return ib-ia;
            return (Number(b.created)||0)-(Number(a.created)||0);
          });
        }else{
          list.sort(function(a,b){return (Number(b.created)||0)-(Number(a.created)||0)});
        }
      }catch(e){}
      return list.slice(0, limit);
    }
    var TOPIC_SYSTEM_TAGS={
      video:1,goontok:1,normal_feed:1,exposed:1,man:1,woman:1,trans:1,other:1,
      profile_gallery:1,profile_only:1,generated_id:1,generated_pea:1,idcard:1,id:1,pea:1,
      pinned:1,featured:1,roulette:1,dice:1,tic_tac_toe:1,exposure_dice:1,
      accountanonymous:1,accountregistered:1,
      deldeletable:1,delpermanent:1,dellocked:1,delpaid:1
    };
    function isTrendingTopicTerm(raw){
      var src=String(raw||'').toLowerCase().replace(/^#/,'');
      if(!src||/[#\s]/.test(src)) return false;
      // Filter internal tags before normalizeTopicKey strips separators (account:…, del:…).
      if(/^ext_/.test(src)||/^album:/.test(src)||/^del:/.test(src)||/^game_/.test(src)) return false;
      if(/^anon_/.test(src)||/^anon_id:/.test(src)||/^uid:/.test(src)||/^account:/.test(src)||/^gender_/.test(src)) return false;
      if(/^game_origin:/.test(src)||/^game_task:/.test(src)||/^game_badge_/.test(src)) return false;
      var t=normalizeTopicKey(raw);
      if(!t||t.length<2||t.length>30) return false;
      if(TOPIC_SYSTEM_TAGS[t]) return false;
      // Normalized forms of internal prefixes (colon/underscore already stripped).
      if(/^ext_?\d/.test(t)||/^gender_/.test(t)||/^album/.test(t)) return false;
      if(/^gameorigin/.test(t)||/^gametask/.test(t)||/^gamebadge/.test(t)) return false;
      if(/^anonid/.test(t)||/^uid/.test(t)) return false;
      return true;
    }
    /** Real hashtag/term frequencies from live publications (one count per post per term). */
    function trendingTopicStats(limit){
      var counts={};
      var pool=publicationPoolForTopics();
      (pool||[]).forEach(function(p){
        if(!p) return;
        var seen={};
        var tags=p.tags||[];
        if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
        if(!Array.isArray(tags)) tags=[];
        tags.forEach(function(raw){
          var k=normalizeTopicKey(raw);
          if(!isTrendingTopicTerm(raw)||seen[k]) return;
          seen[k]=1;
          counts[k]=(counts[k]||0)+1;
        });
        String(p.title||'').split(/\s+/).forEach(function(w){
          if(w.charAt(0)!=='#') return;
          var k=normalizeTopicKey(w);
          if(!isTrendingTopicTerm(w)||seen[k]) return;
          seen[k]=1;
          counts[k]=(counts[k]||0)+1;
        });
        var community=normalizeTopicKey(p.community);
        if(community && isTrendingTopicTerm(community) && !seen[community]){
          seen[community]=1;
          counts[community]=(counts[community]||0)+1;
        }
      });
      var stats=Object.keys(counts).map(function(k){
        return {id:k,name:k,sub:'',color:'#c4b5fd',count:counts[k],latest:0};
      });
      stats.sort(function(a,b){return (b.count-a.count) || String(a.id).localeCompare(String(b.id))});
      if(limit && stats.length>limit) stats=stats.slice(0,limit);
      return stats;
    }
    function topicStatsList(){
      // Prefer live publication frequencies; fall back to community catalog for legacy callers.
      var live=trendingTopicStats(0);
      if(live.length) return live;
      return COMMUNITIES.map(function(c){
        var list=communityPosts(c.id,{limit:500});
        var latest=0;
        list.forEach(function(p){latest=Math.max(latest, Number(p.created)||0)});
        return {id:c.id,name:c.name,sub:c.sub,color:c.color,count:list.length,latest:latest};
      });
    }
    var wallTopicsMode='popular';
    function topicChipHtml(c, limitName){
      var name=String(c.name||c.id||'');
      if(limitName) name=name.replace(/\s+/g,'');
      var safeId=String(c.id||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'");
      return '<button type="button" class="wall-topic-chip" onclick="openTopicInAllPosts(\''+safeId+'\')">'
        +'<strong>#'+esc(name)+'</strong>'
        +'<span>'+c.count+' post'+(c.count===1?'':'s')+'</span></button>';
    }
    function sortedTopicStats(mode, q, limit){
      var stats=trendingTopicStats(0);
      if(!stats.length){
        stats=COMMUNITIES.map(function(c){
          var list=communityPosts(c.id,{limit:500});
          var latest=0;
          list.forEach(function(p){latest=Math.max(latest, Number(p.created)||0)});
          return {id:c.id,name:c.name,sub:c.sub,color:c.color,count:list.length,latest:latest};
        });
      }
      if(mode==='recent'){
        stats.sort(function(a,b){return (b.latest||0)-(a.latest||0) || (b.count-a.count)});
      }else{
        stats.sort(function(a,b){return (b.count-a.count) || String(a.id).localeCompare(String(b.id))});
      }
      q=String(q||'').trim().toLowerCase();
      if(q){
        stats=stats.filter(function(c){
          return String(c.name||'').toLowerCase().indexOf(q)>=0
            || String(c.id||'').toLowerCase().indexOf(q)>=0
            || String(c.sub||'').toLowerCase().indexOf(q)>=0;
        });
      }
      if(limit && stats.length>limit) stats=stats.slice(0,limit);
      return stats;
    }
    function renderExploreCommunities(){
      var box=document.getElementById('explore-communities');
      if(!box) return;
      // Explore shows only the top 6 real hashtags/terms by publication count.
      var stats=trendingTopicStats(6);
      if(!stats.length){
        box.innerHTML='<div class="wall-topics-empty" style="color:#9a9aa3;font-size:12px;padding:8px">No topics yet</div>';
        return;
      }
      box.innerHTML=stats.map(function(c){return topicChipHtml(c,true)}).join('');
    }
    window.renderExploreCommunities=renderExploreCommunities;
    window.normalizeTopicKey=normalizeTopicKey;
    window.postMatchesTopic=postMatchesTopic;
    window.topicStatsList=topicStatsList;
    window.trendingTopicStats=trendingTopicStats;
    function renderWallTopics(){
      // Topics live in Explore; keep wall list in sync for legacy callers.
      var box=document.getElementById('wall-topics-list');
      if(box){
        var stats=sortedTopicStats(wallTopicsMode, ((document.getElementById('wall-topics-search')||{}).value||''), 0);
        box.innerHTML=stats.length?stats.map(function(c){return topicChipHtml(c,true)}).join(''):'<div class="wall-topics-empty">No matching topics</div>';
      }
      try{renderExploreCommunities()}catch(e){}
    }
    function syncWallTopicActiveUi(){
      var bar=document.getElementById('wall-topic-active');
      var lab=document.getElementById('wall-topic-active-label');
      var id=window.__wallTopicFilter||'';
      if(!bar) return;
      if(!id){
        bar.classList.remove('is-on');
        if(lab) lab.textContent='Topic';
        return;
      }
      var c=(COMMUNITIES||[]).filter(function(x){return x.id===id})[0];
      bar.classList.add('is-on');
      if(lab) lab.textContent='Topic · #'+(c?String(c.name||id).replace(/\s+/g,''):id)+' · filtered in All Posts';
    }
    function clearWallTopicFilter(){
      window.__wallTopicFilter='';
      syncWallTopicActiveUi();
      try{renderNormalFeed({force:true})}catch(e){}
    }
    window.clearWallTopicFilter=clearWallTopicFilter;
    function openTopicInAllPosts(id){
      var c=(COMMUNITIES||[]).filter(function(x){return x.id===id})[0];
      if(!c && !id) return;
      window.__wallTopicFilter=id;
      try{localStorage.setItem('rs_feed_tab','all')}catch(e){}
      try{setWallFilter('all')}catch(e){}
      try{openFeedAllPosts()}catch(e){try{showPanel('wall')}catch(e2){}}
      syncWallTopicActiveUi();
      try{renderNormalFeed({force:true})}catch(e){}
      try{
        var counts=communityInterest();
        counts[id]=(counts[id]||0)+1;
        localStorage.setItem('rs_comm_interest', JSON.stringify(counts));
      }catch(e){}
    }
    window.openTopicInAllPosts=openTopicInAllPosts;
    function openFeedAllPosts(){
      try{localStorage.setItem('rs_feed_tab','all')}catch(e){}
      try{syncFeedModeTabs('all')}catch(e){}
      try{showPanel('wall')}catch(e){}
      try{loadNormalFeed(true)}catch(e){}
    }
    window.openFeedAllPosts=openFeedAllPosts;
    function openFeedExtended(){
      try{localStorage.setItem('rs_feed_tab','extended')}catch(e){}
      try{syncFeedModeTabs('extended')}catch(e){}
      try{showPanel('feed')}catch(e){}
    }
    window.openFeedExtended=openFeedExtended;
    function syncFeedModeTabs(mode){
      mode=mode==='all'?'all':'extended';
      var wrap=document.getElementById('feed-float-switch');
      var buttons=wrap
        ? wrap.querySelectorAll('button[data-feed-tab]')
        : document.querySelectorAll('.feed-mode-tabs button[data-feed-tab]');
      buttons.forEach(function(b){
        var on=b.getAttribute('data-feed-tab')===mode;
        b.classList.toggle('active', on);
        b.setAttribute('aria-selected', on?'true':'false');
      });
    }
    function syncFeedFloatVisibility(panelName){
      var on=panelName==='feed'||panelName==='extended'||panelName==='wall';
      try{document.body.classList.toggle('feed-float-on', !!on)}catch(e){}
      var wrap=document.getElementById('feed-float-switch');
      if(wrap){
        wrap.setAttribute('aria-hidden', on?'false':'true');
        if(on) wrap.removeAttribute('hidden');
        else wrap.setAttribute('hidden','');
      }
    }
    function setupFeedModeTabs(){
      var wrap=document.getElementById('feed-float-switch');
      if(!wrap || wrap.__wired) return;
      wrap.__wired=1;
      wrap.addEventListener('click', function(ev){
        var b=ev.target&&ev.target.closest?ev.target.closest('[data-feed-tab]'):null;
        if(!b || !wrap.contains(b)) return;
        ev.preventDefault();
        var tab=b.getAttribute('data-feed-tab')||'extended';
        if(tab==='all') openFeedAllPosts();
        else openFeedExtended();
      });
      try{
        var act=document.querySelector('.panel.active');
        var pid=act&&act.id||'';
        var name=pid.indexOf('panel-')===0?pid.slice(6):'';
        syncFeedFloatVisibility(name||'feed');
        var tab='extended';
        try{tab=localStorage.getItem('rs_feed_tab')||'extended'}catch(e){}
        syncFeedModeTabs(tab);
      }catch(e){}
    }
    window.setupFeedModeTabs=setupFeedModeTabs;
    window.syncFeedModeTabs=syncFeedModeTabs;
    window.syncFeedFloatVisibility=syncFeedFloatVisibility;
    function setupWallTopicsUi(){
      document.querySelectorAll('.wall-topics-mode-chip').forEach(function(b){
        if(b.__wired) return;
        b.__wired=true;
        b.onclick=function(){
          wallTopicsMode=b.getAttribute('data-topics-mode')||'popular';
          document.querySelectorAll('.wall-topics-mode-chip').forEach(function(x){
            x.classList.toggle('on', x.getAttribute('data-topics-mode')===wallTopicsMode);
          });
          renderWallTopics();
        };
      });
      var search=document.getElementById('wall-topics-search');
      if(search && !search.__wired){
        search.__wired=true;
        search.addEventListener('input', function(){renderWallTopics()});
      }
      var wallSearch=document.getElementById('wall-search');
      if(wallSearch && !wallSearch.__wired){
        wallSearch.__wired=true;
        wallSearch.addEventListener('input', function(){
          normalFeedQuery=wallSearch.value||'';
          renderNormalFeed({force:true});
        });
        wallSearch.addEventListener('keydown', function(e){
          if(e.key==='Enter'){
            e.preventDefault();
            normalFeedQuery=wallSearch.value||'';
            renderNormalFeed({force:true});
          }
        });
      }
    }
    function openAllTopicsPanel(){
      try{showPanel('explore')}catch(e){}
      var el=document.getElementById('explore-topics-panel');
      if(el){try{el.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){}}
      renderExploreCommunities();
    }
    window.renderWallTopics=renderWallTopics;
    window.setupWallTopicsUi=setupWallTopicsUi;
    window.openAllTopicsPanel=openAllTopicsPanel;
    function communityInterest(){
      try{return JSON.parse(localStorage.getItem('rs_comm_interest')||'{}')||{}}catch(e){return{}}
    }
    function postMatchesInterest(p){
      var mine=communityJoined();
      if(!mine.length||!p) return false;
      var tags=(p.tags||[]).map(function(t){return String(t).toLowerCase().replace(/^#/,'')});
      var title=String(p.title||'').toLowerCase();
      return mine.some(function(id){return p.community===id || tags.indexOf(id)>=0 || title.indexOf('#'+id)>=0});
    }
    function openCommunity(id, opts){
      opts=opts||{};
      var c=COMMUNITIES.filter(function(x){return x.id===id})[0];
      if(!c) return;
      window.__openCommunityId=id;
      var sort=opts.sort||window.__topicFeedSort||'recent';
      window.__topicFeedSort=sort;
      showPanel('community');
      try{setPanelRoute('community',{extra:id,replace:true})}catch(e){}
      var title=document.getElementById('community-title');
      if(title) title.textContent='#'+c.name.replace(/\s+/g,'');
      var joined=communityJoined().indexOf(id)>=0;
      var list=communityPosts(id,{limit:120,sort:sort});
      var body=document.getElementById('community-body');
      if(!body) return;
      body.innerHTML='<div style="border:1px solid '+c.color+';border-radius:16px;padding:14px;margin-bottom:12px;background:#101014">'
        +'<div style="font-size:18px;font-weight:900">#'+esc(c.name.replace(/\s+/g,''))+'</div>'
        +'<div style="color:#9a9aa3;font-size:13px;margin:4px 0 10px">'+list.length+' matching publication'+(list.length===1?'':'s')+'</div>'
        +'<div style="display:flex;gap:6px;margin:0 0 10px">'
        +'<button type="button" class="btn '+(sort==='recent'?'btn-primary':'btn-ghost')+' btn-sm" onclick="openCommunity(\''+id+'\',{sort:\'recent\'})">Most Recent</button>'
        +'<button type="button" class="btn '+(sort==='interaction'?'btn-primary':'btn-ghost')+' btn-sm" onclick="openCommunity(\''+id+'\',{sort:\'interaction\'})">Most Interaction</button>'
        +'</div>'
        +'<button class="btn '+(joined?'btn-secondary':'btn-primary')+'" type="button" style="width:100%" onclick="toggleCommunity(\''+id+'\')">'+(joined?'Liked':'Like topic')+'</button>'
        +'</div>'
        +'<div style="background:#141418;border:1px solid #2a2a32;border-radius:16px;padding:12px;margin-bottom:12px">'
        +'<textarea id="topic-status" placeholder="What\'s on your mind?" style="width:100%;min-height:72px;background:#0c0c10;color:#fff;border:0;border-radius:12px;padding:10px;font-size:15px"></textarea>'
        +'<input id="topic-file" type="file" accept="image/*,video/*" multiple style="margin-top:8px;color:#aaa;font-size:12px" onchange="topicFilePicked()"/>'
        +'<div id="topic-time" style="display:none;margin-top:8px"><div style="font-size:11px;color:#aaa;margin-bottom:6px">Photo or video gets a timer. Text does not.</div>'
        +'<div style="display:flex;flex-wrap:wrap;gap:6px">'
        +'<button type="button" class="btn btn-ghost btn-sm" onclick="window.__topicMin=60">1h</button>'
        +'<button type="button" class="btn btn-ghost btn-sm" onclick="window.__topicMin=360">6h</button>'
        +'<button type="button" class="btn btn-ghost btn-sm" onclick="window.__topicMin=1440">24h</button>'
        +'</div></div>'
        +'<button class="btn btn-primary" type="button" style="width:100%;margin-top:8px" onclick="submitTopicStatus(\''+id+'\')">Post</button>'
        +'</div>'
        +(list.length?list.map(function(p){return postCardHtml(p,true)}).join(''):'<div style="color:#888;font-size:13px;padding:8px">No publications for this topic yet.</div>');
    }
    window.openCommunity=openCommunity;

    function postInTopic(id){
      window.__topicPost=id;
      showPanel('post');
      toast('Up to 5 photos or 1 video. It gets a timer and stays in this topic.');
    }
    window.postInTopic=postInTopic;

    function topicFilePicked(){
      var f=document.getElementById('topic-file');
      var box=document.getElementById('topic-time');
      if(box) box.style.display=(f&&f.files&&f.files.length)?'block':'none';
    }
    window.topicFilePicked=topicFilePicked;
    function submitTopicStatus(id){
      var text=(document.getElementById('topic-status').value||'').trim();
      var input=document.getElementById('topic-file');
      var files=input&&input.files?Array.prototype.slice.call(input.files).slice(0,5):[];
      if(!text && !files.length){toast('Write something');return}
      var user=(currentUser&&currentUser.name)?String(currentUser.name).replace(/^@/,''):('Anon_'+Math.floor(Math.random()*9000+1000));
      var mins=window.__topicMin||1440;
      var hasMedia=files.length>0;
      var post={id:'topic_'+Date.now(),user:user,title:text||id,desc:text,tags:hasMedia?[id,'exposed']:['normal_feed',id],community:id,created:Date.now(),expires:hasMedia?(Date.now()+mins*60000):0,views:0,likes:0,images:[],image:''};
      function finish(urls){
        post.images=urls||[];
        post.image=urls&&urls[0]||'';
        if(urls&&urls[0]&&/video|\.mp4|\.webm|\.mov/i.test(urls[0])) post.video=urls[0];
        posts=posts||[];
        posts.unshift(post);
        try{renderPosts()}catch(e){}
        toast(hasMedia?'Posted with timer':'Status posted. No timer.');
        openCommunity(id);
      }
      if(!files.length){finish([]);return}
      var left=files.length, urls=[];
      files.forEach(function(file,idx){
        var reader=new FileReader();
        reader.onload=function(){urls[idx]=reader.result; if(--left===0) finish(urls)};
        reader.readAsDataURL(file);
      });
    }
    window.submitTopicStatus=submitTopicStatus;



    async function rollExposureDice(opts){
      opts=opts||{};
      if(window.__diceRolling) return;
      window.__diceRolling=true;
      try{updateDiceUI()}catch(e){}
      var ids=['die-wear','die-pose','die-task'];
      var resEl=document.getElementById('dice-result');
      if(resEl) resEl.classList.remove('show');
      // Animate immediately on first tap — settle after server returns.
      ids.forEach(function(id){var el=document.getElementById(id);if(el){el.classList.add('spin');el.textContent=String(1+Math.floor(Math.random()*12))}});
      if(window.__diceTickIv){try{clearInterval(window.__diceTickIv)}catch(e){}}
      window.__diceTickIv=setInterval(function(){
        ids.forEach(function(id){var el=document.getElementById(id);if(el)el.textContent=String(1+Math.floor(Math.random()*12))});
      },90);
      function stopDiceTeaser(){
        if(window.__diceTickIv){try{clearInterval(window.__diceTickIv)}catch(e){} window.__diceTickIv=null;}
        ids.forEach(function(id){var el=document.getElementById(id);if(el)el.classList.remove('spin')});
      }
      var s=updateDiceUI();
      var useFree=!!s.freeLeft && !opts.forcePaid;
      var usePaidCredit=!!s.paidLeft && !useFree;
      if(!useFree && !usePaidCredit){
        stopDiceTeaser();
        window.__diceRolling=false;
        toast('Free uses exhausted. Buy 10 rolls for 10 Coins.');
        try{openGamePackModal('dice')}catch(e){}
        var buy=document.getElementById('btn-dice-buy');
        if(buy) buy.style.display='block';
        try{openNeedCoins({cost:(typeof DICE_PACK_FC!=='undefined'?DICE_PACK_FC:10),why:'dice_pack'})}catch(e){}
        try{updateDiceUI()}catch(e){}
        return;
      }
      var playId='dice_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var charged=null;
      try{
        charged=await apiGamePlay({
          game:'dice',
          play_id:playId,
          force_paid:!useFree,
          paid:!useFree,
          user:coinUserId()
        });
      }catch(e){charged={ok:false}}
      if(!charged||!charged.ok){
        stopDiceTeaser();
        window.__diceRolling=false;
        if(charged&&(charged.error==='free_exhausted'||charged.error==='insufficient')){
          if(charged.recovery_ends_at){
            window.__gameFreeRecovery=window.__gameFreeRecovery||{};
            window.__gameFreeRecovery.dice=Number(charged.recovery_ends_at)||0;
          }
          if(isAnonPlayer()||charged.error==='free_exhausted'){
            toast('Free uses exhausted'+(gameRecoveryLabel('dice')?(' · '+gameRecoveryLabel('dice')):'. Buy 10 rolls for 10 Coins.'));
            try{openGamePackModal('dice')}catch(e){}
          }else{
            toast('Insufficient Coins — need 10 Coins');
            try{openNeedCoins({cost:10,why:'dice'})}catch(e){}
          }
          try{updateDiceUI()}catch(e){}
          return;
        }
        // Do not roll without a recorded server attempt when free was expected.
        toast('Could not record roll on server — try again');
        try{updateDiceUI()}catch(e){}
        return;
      }else{
        if(charged.free||!charged.paid) saveDiceUsed();
        else if(usePaidCredit || charged.pack) consumePaidDice();
        if(charged.free_left!=null){
          window.__gameFreeLeft=window.__gameFreeLeft||{};
          window.__gameFreeLeft.dice=Number(charged.free_left)||0;
        }
        if(charged.pack_spins!=null) window.__dicePackSpins=Number(charged.pack_spins)||0;
        if(charged.recovery_ends_at){
          window.__gameFreeRecovery=window.__gameFreeRecovery||{};
          window.__gameFreeRecovery.dice=Number(charged.recovery_ends_at)||0;
        }
        if(charged.label) toast(charged.label);
      }
      var serverDice=charged&&charged.dice;
      var localPick=pickCoherentDiceLocal();
      var w=serverDice&&serverDice.wear_idx?Number(serverDice.wear_idx):(localPick.wearIdx+1);
      var p=serverDice&&serverDice.pose_idx?Number(serverDice.pose_idx):(localPick.poseIdx+1);
      var t=serverDice&&serverDice.proof_idx?Number(serverDice.proof_idx):(localPick.proofIdx+1);
      w=Math.max(1,Math.min(12,w)); p=Math.max(1,Math.min(12,p)); t=Math.max(1,Math.min(12,t));
      var wearTxt=(serverDice&&serverDice.wear)||DICE_WEAR[w-1];
      var poseTxt=(serverDice&&serverDice.pose)||DICE_POSE[p-1];
      var proofTxt=(serverDice&&serverDice.proof)||DICE_TASK[t-1];
      // Keep spinning briefly so the settle feels like a real toss even when API is fast.
      var settleAt=Date.now()+700;
      var waitMore=Math.max(0, settleAt-Date.now());
      setTimeout(function(){
        stopDiceTeaser();
        var dw=document.getElementById('die-wear'); if(dw) dw.textContent=String(w);
        var dp=document.getElementById('die-pose'); if(dp) dp.textContent=String(p);
        var dt=document.getElementById('die-task'); if(dt) dt.textContent=String(t);
        window.lastDiceRoll={wear:wearTxt,pose:poseTxt,task:proofTxt,proof:proofTxt,where:DICE_WHERE[Math.floor(Math.random()*DICE_WHERE.length)],n:[w,p,t],playId:playId,game:'dice'};
        try{localStorage.setItem('rs_dice_last',JSON.stringify(window.lastDiceRoll))}catch(e){}
        var wt=document.getElementById('dice-wear-text'); if(wt) wt.textContent=wearTxt;
        var pt=document.getElementById('dice-pose-text'); if(pt) pt.textContent=poseTxt;
        var tt=document.getElementById('dice-task-text'); if(tt) tt.textContent=proofTxt;
        if(resEl) resEl.classList.add('show');
        window.__diceRolling=false;
        updateDiceUI();
        try{loadFagBalance()}catch(e){}
        try{if(isRegistered()) awardGameXp('game_play','dice_'+playId)}catch(e){}
        // Register active challenge + centralized task so Post proof can complete it (anon + registered).
        try{
          var spawnId=spawnDefeatChallenge({
            id:playId,
            gameId:'dice',
            user:(currentUser&&currentUser.name)||coinUserId(),
            result:'loss',
            at:Date.now(),
            opt:{title:'Exposure Dice',desc:'WEAR: '+wearTxt+' · POSE: '+poseTxt+' · PROOF: '+proofTxt}
          });
          window.__pendingDiceChallengeId=spawnId||null;
          var whereTxt=(window.lastDiceRoll&&window.lastDiceRoll.where)||'';
          var diceTaskOpts={
            gameId:'dice',
            sessionId:playId,
            challengeId:spawnId||null,
            title:'Dice '+[w,p,t].join('-')+' · exposed',
            desc:'WEAR: '+wearTxt+'\nPOSE: '+poseTxt+'\nPROOF: '+proofTxt+(whereTxt?('\nWHERE: '+whereTxt):''),
            instructions:'WEAR: '+wearTxt+'\nPOSE: '+poseTxt+'\nPROOF: '+proofTxt+(whereTxt?('\nWHERE: '+whereTxt):''),
            wear:wearTxt,
            pose:poseTxt,
            proof:proofTxt,
            where:whereTxt,
            badge:'dice',
            requireMedia:true
          };
          // Progressive: one challenge per completed roll, max 3, pick any order.
          var prog=registerProgressivePlayTask('dice', playId, diceTaskOpts);
          if(!prog){
            // Already at 3 pending — still keep assign for this play idempotently if under cap failed mid-way
            try{assignGameTask(diceTaskOpts)}catch(e2){}
            try{renderProgressiveTasks('dice')}catch(e3){}
          }
        }catch(e){}
      }, waitMore);
    }
    window.rollExposureDice=rollExposureDice;
    function publishDiceProof(){
      var r=window.lastDiceRoll;
      if(!r){
        try{r=JSON.parse(localStorage.getItem('rs_dice_last')||'null')}catch(e){r=null}
      }
      if(!r){toast('Roll first');return}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      var title='Dice '+((r.n||[]).join('-')||'roll')+' · exposed';
      var body='WEAR: '+r.wear+'\nPOSE: '+r.pose+'\nPROOF: '+(r.proof||r.task)+(r.where?('\nWHERE: '+r.where):'');
      var task=assignGameTask({
        gameId:'dice',
        sessionId:r.playId||('dice_'+Date.now()),
        challengeId:window.__pendingDiceChallengeId||null,
        title:title,
        desc:body,
        instructions:body,
        wear:r.wear||'',
        pose:r.pose||'',
        proof:(r.proof||r.task||''),
        where:r.where||'',
        badge:'dice',
        requireMedia:true
      });
      window.__pendingDicePublish={playId:r.playId||'',at:Date.now()};
      openGameTaskPublish(task);
    }
    window.publishDiceProof=publishDiceProof;

function pendingRouletteTasks(){
      // Prefer progressive session tasks (max 3); fall back to legacy pending store.
      try{
        var prog=listProgressiveTasks('roulette').map(function(r){return r.task}).filter(function(t){return t&&t.status!=='completed'});
        if(prog.length) return prog;
      }catch(e){}
      return pendingGameTasks().filter(function(t){return t&&String(t.gameId||'')==='roulette'});
    }
    function selectRouletteTask(taskId){
      return selectProgressiveTask(taskId, 'roulette');
    }
    function renderRouletteTaskPicker(selectedId){
      if(selectedId) window.__activeGameTaskId=selectedId;
      try{renderProgressiveTasks('roulette')}catch(e){}
    }
    function restoreRouletteChallengeUI(){
      if(rouletteSpinning) return;
      var opt=lastRouletteOpt;
      var playId=lastRoulettePlayId||'';
      try{
        if(!opt||!opt.title){
          var saved=JSON.parse(localStorage.getItem('rs_roulette_last_challenge')||'null');
          if(saved&&saved.title){
            opt={
              title:saved.title,
              desc:saved.desc||'',
              permanent:!!saved.permanent,
              free_delete:!!saved.free_delete,
              deletion_tier:saved.deletion_tier||'',
              pin:!!saved.pin,
              pin_prize:!!saved.pin,
              extend_10d:!!saved.extend_10d
            };
            playId=saved.playId||playId;
            lastRouletteOpt=opt;
            lastRoulettePlayId=playId;
          }
        }
      }catch(e){}
      // Prefer showing the latest pending roulette task if last challenge was lost.
      if(!opt||!opt.title){
        try{
          var pend=pendingRouletteTasks();
          if(pend.length){
            var t=pend[0];
            opt={title:t.title,desc:t.desc||t.instructions||'',permanent:!!t.permanent,free_delete:!!t.free_delete,deletion_tier:t.deletion_tier||''};
            playId=t.sessionId||playId;
            lastRouletteOpt=opt;
            lastRoulettePlayId=playId;
          }
        }catch(e){}
      }
      var resBox=document.getElementById('roulette-result');
      if(!opt||!opt.title){
        if(resBox) resBox.classList.remove('show');
        try{renderRouletteTaskPicker()}catch(e){}
        return;
      }
      var titleEl=document.getElementById('roulette-result-title');
      var descEl=document.getElementById('roulette-result-desc');
      var payBox=document.getElementById('roulette-pay-box');
      var pubBtn=document.getElementById('btn-roulette-publish');
      var acceptBtn=document.getElementById('btn-roulette-accept');
      if(titleEl) titleEl.textContent=opt.title;
      if(descEl) descEl.textContent=opt.desc||'';
      if(payBox) payBox.style.display='none';
      var isPrize=!!(opt.pin||opt.pin_prize||opt.extend_10d);
      if(pubBtn){
        pubBtn.style.display=isPrize?'none':'block';
        pubBtn.textContent=opt.permanent?'Publish PERMANENT proof':(opt.free_delete?'Publish (free delete)':'Publish this to the feed');
      }
      if(acceptBtn){
        acceptBtn.style.display=isPrize?'none':'block';
        acceptBtn.textContent='I accept — do it';
      }
      if(resBox) resBox.classList.add('show');
      try{renderRouletteTaskPicker()}catch(e){}
    }
    function openRoulette(opts){
      opts=opts||{};
      showPanel('roulette');
      buildRouletteWheel();
      try{
        loadFagBalance().then(function(){
          return syncRouletteServerState();
        }).then(function(){updateRouletteSpinsUI()}).catch(function(){updateRouletteSpinsUI()});
      }catch(e){updateRouletteSpinsUI()}
      renderRouletteHistory();
      // Preserve spin result + pending tasks when returning from New Post / other panels.
      // Only hide the result card while a spin animation is in progress.
      if(rouletteSpinning){
        var resSpin=document.getElementById('roulette-result');
        if(resSpin) resSpin.classList.remove('show');
      }else{
        restoreRouletteChallengeUI();
        if(opts.restore){
          setTimeout(function(){
            try{
              var anchor=document.getElementById('roulette-task-picker');
              if(anchor&&anchor.classList.contains('show')){
                anchor.scrollIntoView({behavior:'smooth',block:'nearest'});
              }else{
                var r=document.getElementById('roulette-result');
                if(r&&r.classList.contains('show')) r.scrollIntoView({behavior:'smooth',block:'nearest'});
              }
            }catch(e){}
          },60);
        }
      }
      try{checkRouletteUnlock(true)}catch(e){}
      try{renderGameTasksSection('roulette')}catch(e){}
      // Custom 30 options removed — ignore any leftover local custom wheel.
    }
    window.pendingRouletteTasks=pendingRouletteTasks;
    window.selectRouletteTask=selectRouletteTask;
    window.renderRouletteTaskPicker=renderRouletteTaskPicker;
    window.restoreRouletteChallengeUI=restoreRouletteChallengeUI;
    function renderRouletteHistory(){
      var d = getRouletteSpins();
      var hist = (d.hist || []).slice(0,8);
      var box = document.getElementById('roulette-hist-list');
      var wrap = document.getElementById('roulette-history');
      if(!box || !wrap) return;
      if(!hist.length){ wrap.style.display = 'none'; return; }
      wrap.style.display = 'block';
      var pendByPlay={};
      try{
        pendingRouletteTasks().forEach(function(t){
          if(t&&t.sessionId) pendByPlay[String(t.sessionId)]=t;
        });
      }catch(e){}
      box.innerHTML = hist.map(function(h){
        var task=h&&h.playId?pendByPlay[String(h.playId)]:null;
        if(task){
          return '<button type="button" class="roulette-hist-item roulette-task-btn is-available" data-roulette-hist-task="'+esc(task.id)+'" style="width:100%;margin:0 0 6px"><span>'+esc(h.title||'')+'</span><span class="rt-cta">Open</span></button>';
        }
        return '<div class="roulette-hist-item"><span>'+esc(h.title||'')+'</span><span style="color:var(--muted);white-space:nowrap">'+ago(h.at)+'</span></div>';
      }).join('');
      Array.prototype.forEach.call(box.querySelectorAll('[data-roulette-hist-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          try{selectRouletteTask(btn.getAttribute('data-roulette-hist-task'))}catch(e){toast('Could not open task')}
        };
      });
    }
    var __rouletteTeaserRaf=null;
    function stopRouletteTeaser(){
      if(__rouletteTeaserRaf){
        try{cancelAnimationFrame(__rouletteTeaserRaf)}catch(e){}
        __rouletteTeaserRaf=null;
      }
      if(window.__rouletteTeaserAngle!=null && isFinite(window.__rouletteTeaserAngle)){
        rouletteAngle=Number(window.__rouletteTeaserAngle)||rouletteAngle;
      }
      window.__rouletteTeaserAngle=null;
    }
    function startRouletteTeaser(){
      stopRouletteTeaser();
      var wheel=document.getElementById('roulette-wheel');
      if(!wheel) return;
      wheel.style.transition='none';
      wheel.style.animation='none';
      wheel.style.willChange='transform';
      try{wheel.classList.add('is-teasing')}catch(e){}
      var base=Number(rouletteAngle)||0;
      if(!isFinite(base)) base=0;
      var t0=(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
      function frame(now){
        if(!rouletteSpinning){ stopRouletteTeaser(); return; }
        var elapsed=(now||Date.now())-t0;
        var deg=base+(elapsed/1000)*1080; // 3 rev/s while waiting on server
        window.__rouletteTeaserAngle=deg;
        wheel.style.transform='rotate('+deg+'deg)';
        __rouletteTeaserRaf=requestAnimationFrame(frame);
      }
      __rouletteTeaserRaf=requestAnimationFrame(frame);
    }
    function settleRouletteOnIndex(idx, onDone){
      // Capture live teaser angle before stopRouletteTeaser clears it into rouletteAngle.
      var live=window.__rouletteTeaserAngle;
      stopRouletteTeaser();
      var n=ROULETTE_OPTIONS.length||1;
      var seg=360/n;
      idx=((Number(idx)||0)%n+n)%n;
      var targetCenter=idx*seg+seg/2;
      var extraTurns=5+Math.floor(Math.random()*3);
      var finalAngle=extraTurns*360+(360-targetCenter);
      var current=(live!=null && isFinite(live))?Number(live):(Number(rouletteAngle)||0);
      if(!isFinite(current)) current=0;
      var currentMod=((current%360)+360)%360;
      var delta=finalAngle-currentMod;
      if(delta<360*4) delta+=360*4;
      // Animate from the normalized angle so transform values stay small and the
      // settle reliably finishes in ~6s (avoids long crawls from huge accumulated deg).
      rouletteAngle=currentMod+delta;
      var wheel=document.getElementById('roulette-wheel');
      if(wheel){
        try{wheel.classList.remove('is-teasing')}catch(e){}
        wheel.style.animation='none';
        wheel.style.transition='none';
        wheel.style.transform='rotate('+currentMod+'deg)';
        // Force reflow so the browser always paints the CSS transition.
        void wheel.offsetWidth;
        wheel.style.willChange='transform';
        wheel.style.transition='transform 6s cubic-bezier(0.12, 0.75, 0.18, 1)';
        wheel.style.transform='rotate('+rouletteAngle+'deg)';
      }
      setTimeout(function(){
        try{if(wheel) wheel.style.willChange='auto'}catch(e){}
        try{onDone&&onDone()}catch(e){}
      }, 6200);
    }
    window.spinRoulette=async function spinRoulette(opts){
      opts=opts||{};
      if(rouletteSpinning) return;
      if(window.__spinLock && Date.now()-window.__spinLock<800) return;
      // Lock + visual spin immediately so one tap feels instant (API may still be in flight).
      rouletteSpinning = true;
      window.__spinLock=Date.now();
      try{updateRouletteSpinsUI()}catch(e){}
      var resBox = document.getElementById('roulette-result');
      if(resBox) resBox.classList.remove('show');
      startRouletteTeaser();

      var state = {freeLeft:ROULETTE_FREE_PER_DAY,paidLeft:0,bal:0};
      try{state = updateRouletteSpinsUI()||state}catch(e){}
      var freeLeft = Number(state.freeLeft)||0;
      var paidLeft = Number(state.paidLeft)||0;
      var bal = Number(state.bal||window.__fcLast||0);
      var forcePaid=!!opts.forcePaid;
      var useFree=freeLeft>0 && !forcePaid;
      // Soft pre-check (authoritative charge still happens server-side). Keep teaser running.
      if(!useFree && paidLeft<=0){
        // Refresh once before aborting — free left may have recovered.
        try{await syncRouletteServerState()}catch(e){}
        try{await loadFagBalance()}catch(e){}
        try{state = updateRouletteSpinsUI()||state}catch(e){}
        freeLeft = Number(state.freeLeft)||0;
        paidLeft = Number(state.paidLeft)||0;
        bal = Number(state.bal||window.__fcLast||0);
        useFree=freeLeft>0 && !forcePaid;
      }
      if(!useFree && paidLeft<=0){
        stopRouletteTeaser();
        rouletteSpinning=false;
        try{openRoulettePayment()}catch(e){}
        try{openGamePackModal('roulette')}catch(e){}
        toast('Free uses exhausted. Get 10 additional spins for 10 Coins.');
        try{if(bal<ROULETTE_PACK_FC) openNeedCoins({cost:ROULETTE_PACK_FC,why:'roulette_pack'})}catch(e){}
        try{updateRouletteSpinsUI()}catch(e){}
        return;
      }
      var playId='roulette_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var charged=null;
      try{
        charged=await apiGamePlay({
          game:'roulette',
          play_id:playId,
          force_paid:!useFree,
          paid:!useFree,
          option_count:ROULETTE_OPTIONS.length||30,
          prize_indices:(function(){
            var idxs=[];
            for(var pi=0;pi<(ROULETTE_OPTIONS||[]).length;pi++){
              var o=ROULETTE_OPTIONS[pi];
              if(o&&(o.pin||o.pin_prize||o.extend_10d)) idxs.push(pi);
            }
            return idxs;
          })(),
          user:coinUserId()
        });
      }catch(e){charged={ok:false}}
      if(!charged||!charged.ok){
        stopRouletteTeaser();
        rouletteSpinning=false;
        if(charged&&charged.recovery_ends_at){
          window.__gameFreeRecovery=window.__gameFreeRecovery||{};
          window.__gameFreeRecovery.roulette=Number(charged.recovery_ends_at)||0;
        }
        if(charged&&(charged.error==='free_exhausted'||charged.error==='insufficient')){
          toast('Free uses exhausted'+(gameRecoveryLabel('roulette')?(' · '+gameRecoveryLabel('roulette')):'. Get 10 spins for 10 Coins.'));
          try{openRoulettePayment()}catch(e){}
          try{openGamePackModal('roulette')}catch(e){}
          try{updateRouletteSpinsUI()}catch(e){}
          return;
        }
        // Every spin must be recorded server-side — do not spin on client-only state.
        try{openRoulettePayment()}catch(e){}
        toast('Could not record spin on server — try again');
        try{updateRouletteSpinsUI()}catch(e){}
        return;
      }
      if(charged.free_left!=null) window.__rouletteFreeLeft=Number(charged.free_left)||0;
      if(charged.pack_spins!=null) window.__roulettePackSpins=Number(charged.pack_spins)||0;
      if(charged.recovery_ends_at){
        window.__gameFreeRecovery=window.__gameFreeRecovery||{};
        window.__gameFreeRecovery.roulette=Number(charged.recovery_ends_at)||0;
      }
      // Prefer server free/pack accounting over localStorage.
      if(charged.free===true) useFree=true;
      else if(charged.pack===true || charged.paid===true) useFree=false;
      if(!isFinite(rouletteAngle)) rouletteAngle=0;
      try{updateRouletteSpinsUI()}catch(e){}

      var n = ROULETTE_OPTIONS.length||1;
      // Server-authoritative landing index (fallback only if missing)
      var idx = (charged.result_idx!=null && isFinite(Number(charged.result_idx)))
        ? (Math.floor(Number(charged.result_idx)) % n)
        : Math.floor(Math.random() * n);
      if(idx<0) idx=0;

      settleRouletteOnIndex(idx, function(){
        rouletteSpinning = false;
        var opt = ROULETTE_OPTIONS[idx];
        var d = getRouletteSpins();
        if(useFree){
          d.used = (d.used || 0) + 1;
        } else if(paidLeft > 0){
          d.paidSpins = Math.max(0, (d.paidSpins||0) - 1);
        }
        d.hist = d.hist || [];
        d.hist.unshift({title: opt.title, at: Date.now(), idx: idx, playId:playId});
        d.hist = d.hist.slice(0, 12);
        saveRouletteSpins(d);
        updateRouletteSpinsUI();
        renderRouletteHistory();
        try{loadFagBalance()}catch(e){}

        lastRouletteOpt = opt;
        lastRoulettePlayId = playId;
        try{localStorage.setItem('rs_roulette_last_challenge', JSON.stringify({
          playId:playId,
          title:opt.title,
          desc:opt.desc||'',
          idx:idx,
          at:Date.now(),
          user:(currentUser&&currentUser.name)||'',
          permanent:!!opt.permanent,
          free_delete:!!opt.free_delete,
          deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':'')),
          pin:!!(opt.pin||opt.pin_prize),
          extend_10d:!!opt.extend_10d
        }))}catch(e){}
        var titleEl = document.getElementById('roulette-result-title');
        var descEl = document.getElementById('roulette-result-desc');
        var payBox = document.getElementById('roulette-pay-box');
        var payLink = document.getElementById('roulette-pay-link');
        var pubBtn = document.getElementById('btn-roulette-publish');
        var acceptBtn = document.getElementById('btn-roulette-accept');
        if(titleEl) titleEl.textContent = opt.title;
        if(descEl) descEl.textContent = opt.desc;
        if(payBox) payBox.style.display = 'none';
        if(payLink){
          payLink.href = (typeof THRONE_PACK_5!=='undefined'?THRONE_PACK_5:(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan'));
          payLink.textContent = 'Buy Coins ($5 → 60 Coins)';
        }
        var isPrize=!!(opt && (opt.pin || opt.pin_prize || opt.extend_10d));
        if(pubBtn){
          pubBtn.style.display = isPrize ? 'none' : 'block';
          pubBtn.textContent = opt && opt.permanent ? 'Publish PERMANENT proof' : (opt && opt.free_delete ? 'Publish (free delete)' : 'Publish this to the feed');
        }
        if(acceptBtn){
          acceptBtn.style.display = isPrize ? 'none' : 'block';
          acceptBtn.textContent = 'I accept — do it';
        }
        if(resBox) resBox.classList.add('show');
        try{ resBox.scrollIntoView({behavior:'smooth', block:'nearest'}); }catch(e){}
        if(opt && (opt.pin || opt.pin_prize)){
          try{grantRoulettePinReward(playId, opt)}catch(e){console.warn(e)}
          toast('🏆 PINNED reward — claim on your post');
        }else if(opt && opt.extend_10d){
          try{grantRouletteExtendReward(playId, opt)}catch(e){console.warn(e)}
          toast('📅 +10 DAYS — pick a timed post to extend');
        }else if(opt && opt.permanent){
          toast('🔒 PERMANENT — pick the task & publish proof');
        }else if(opt && opt.free_delete){
          toast('🗑️ FREE DELETE — pick the task & publish proof');
        }else{
          toast('Challenge ready — pick any task below');
        }
        try{if(isRegistered()) awardGameXp('game_play','roulette_'+playId)}catch(e){}
        // Progressive challenge after every completed spin (win or loss / prize or not). Max 3.
        if(opt){
          try{
            var spawnId=null;
            if(!isPrize){
              spawnId=spawnDefeatChallenge({
                id:playId,
                gameId:'roulette',
                user:(currentUser&&currentUser.name)||coinUserId(),
                result:'loss',
                at:Date.now(),
                opt:opt
              });
              window.__pendingRouletteChallengeId=spawnId||null;
            }
            var rouTaskOpts={
              gameId:'roulette',
              sessionId:playId,
              challengeId:spawnId||null,
              title:opt.title||'Roulette task',
              desc:opt.desc||'',
              instructions:'Roulette task: '+(opt.title||'')+((opt.desc)?('\n'+opt.desc):'')+(isPrize?'\n\n(Prize outcome — still counts as your play challenge.)':''),
              badge:'roulette',
              requireMedia:!isPrize,
              permanent:!!opt.permanent,
              free_delete:!!opt.free_delete,
              deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':''))
            };
            var progR=registerProgressivePlayTask('roulette', playId, rouTaskOpts);
            if(!progR && !isPrize){
              try{assignGameTask(rouTaskOpts)}catch(e2){}
            }
          }catch(e){}
        }
        try{renderProgressiveTasks('roulette')}catch(e){}
        try{renderRouletteTaskPicker()}catch(e){}
        try{renderRouletteHistory()}catch(e){}
      });
    };
    async function grantRouletteExtendReward(playId, opt){
      if(isAnonPlayer()){toast('Register to claim the +10 days reward');return null}
      var mine=(posts||[]).concat(normalFeedPosts||[]).filter(function(p){
        return p&&currentUser&&String(p.user||'')===String(currentUser.name||'')
          && Number(p.expires||0)>Date.now();
      });
      var postId='';
      if(mine.length){
        mine.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
        postId=String(mine[0].id||'');
      }else{
        postId=String(prompt('+10 days! Paste a timed post ID to extend:')||'').trim();
      }
      if(!postId){toast('You need a timed post for the +10 days reward');return null}
      var j=null;
      try{
        j=await apiGamePlay({
          game:'roulette',
          action:'claim_extend',
          play_id:String(playId||('roulette_ext_'+Date.now())),
          post_id:postId,
          user:coinUserId()
        });
      }catch(e){}
      if(j&&j.ok&&j.expires_at){
        try{
          var p=typeof findPostAnywhere==='function'?findPostAnywhere(postId):null;
          if(p) p.expires=Number(j.expires_at)||p.expires;
        }catch(e){}
        toast('+10 days applied to post #'+postId);
        try{renderPosts()}catch(e){}
        try{renderNormalFeed()}catch(e){}
      }else{
        toast((j&&j.label)||'Extend reward pending — try again');
      }
      return j;
    }
    window.grantRouletteExtendReward=grantRouletteExtendReward;
    async function grantRoulettePinReward(playId, opt){
      if(isAnonPlayer()){toast('Register to claim the pin reward on your post');return null}
      var mine=(posts||[]).concat(normalFeedPosts||[]).filter(function(p){
        return p&&currentUser&&String(p.user||'')===String(currentUser.name||'');
      });
      var postId='';
      if(mine.length){
        mine.sort(function(a,b){return (Number(b.created||0)||0)-(Number(a.created||0)||0)});
        postId=String(mine[0].id||'');
      }else{
        postId=String(prompt('Lucky pin! Paste your post ID to pin it:')||'').trim();
      }
      if(!postId){toast('You need one of your posts for the PINNED reward');return null}
      var j=null;
      try{
        j=await apiGamePlay({
          game:'roulette',
          action:'claim_pin',
          play_id:String(playId||('roulette_pin_'+Date.now())),
          post_id:postId,
          pin:true,
          result:{title:(opt&&opt.title)||'PINNED 48h',pin:true},
          user:coinUserId()
        });
      }catch(e){}
      var serverOk=!!(j&&(j.ok||j.featured_until||j.pin_granted));
      if(serverOk){
        try{authorizePinGrant(postId, 120000)}catch(e){}
        try{
          var until=Number(j.featured_until)|| (Date.now()+48*60*60*1000);
          rememberRouletteWonPin(postId, until, j);
          await adminPin(postId, true);
        }catch(e){}
        toast('🏆 Fijada ganada en la ruleta');
      }else if(j&&j.error==='anon_no_rewards'){
        toast('Register to claim pin rewards');
      }else{
        toast((j&&j.message)||'Pin reward pending — try again');
      }
      return j;
    }
    function rememberRouletteWonPin(postId, until, meta){
      postId=String(postId||'');
      if(!postId)return;
      try{
        var map=JSON.parse(localStorage.getItem('rs_roulette_won_pins')||'{}')||{};
        map[postId]={
          postId:postId,
          until:Number(until)||0,
          source:'roulette',
          badge:'roulette_won',
          label:'🏆 Fijada ganada en la ruleta',
          at:Date.now(),
          play_id:(meta&&meta.play_id)||''
        };
        localStorage.setItem('rs_roulette_won_pins', JSON.stringify(map));
      }catch(e){}
      try{
        (posts||[]).forEach(function(p){if(String(p.id)===postId){p.pinSource='roulette';p.rouletteWon=true;p.pinBadge='roulette_won'}});
        (normalFeedPosts||[]).forEach(function(p){if(String(p.id)===postId){p.pinSource='roulette';p.rouletteWon=true;p.pinBadge='roulette_won'}});
      }catch(e){}
    }
    function isRouletteWonPin(post){
      if(!post) return false;
      if(post.rouletteWon || post.pinSource==='roulette' || post.pinBadge==='roulette_won') return true;
      try{
        var map=JSON.parse(localStorage.getItem('rs_roulette_won_pins')||'{}')||{};
        var row=map[String(post.id||post.post_id||'')];
        if(row && row.source==='roulette'){
          if(row.until && Number(row.until)<Date.now()) return false;
          return true;
        }
      }catch(e){}
      try{
        var board=window.__pinBoard||[];
        for(var i=0;i<board.length;i++){
          var b=board[i];
          if(!b) continue;
          if(String(b.id||b.post_id)!==String(post.id)) continue;
          if(b.source==='roulette' || b.rouletteWon || b.badge==='roulette_won') return true;
        }
      }catch(e){}
      return false;
    }
    function pinBadgeHtml(post, feat){
      if(!feat) return '';
      if(isRouletteWonPin(post)){
        return '<div class="pinned-badge roulette-won">🏆 Fijada ganada en la ruleta</div>';
      }
      var pinLabel=(typeof isFeaturedProfile==='function' && isFeaturedProfile(post&&post.user))?'Featured':'Pinned';
      return '<div class="pinned-badge">'+pinLabel+'</div>';
    }
    window.grantRoulettePinReward=grantRoulettePinReward;
    window.isRouletteWonPin=isRouletteWonPin;
    window.pinBadgeHtml=pinBadgeHtml;


    function openSideMenu(){
      var bg=document.getElementById('side-menu-bg');
      var m=document.getElementById('side-menu');
      if(bg){bg.classList.add('show');bg.style.display='block';try{bg.style.pointerEvents='auto'}catch(e){}}
      if(m){m.classList.add('open');m.setAttribute('aria-hidden','false')}
    }
    function closeSideMenu(){
      var bg=document.getElementById('side-menu-bg');
      var m=document.getElementById('side-menu');
      if(m){m.classList.remove('open');m.setAttribute('aria-hidden','true')}
      if(bg){
        bg.classList.remove('show');
        // Drop hit-testing immediately — do not wait for the opacity transition
        // (an opacity:0 + display:block layer freezes the whole site).
        try{bg.style.pointerEvents='none'}catch(e){}
        setTimeout(function(){if(bg&&!bg.classList.contains('show')){bg.style.display='none'}},220);
      }
    }

    var feedSearchQuery = '';
    function applyFeedSearch(){
      var q = (feedSearchQuery||'').trim().toLowerCase();
      var box = document.getElementById('posts-container');
      if(!box) return;
      // re-render with filter via existing renderPosts if available
      try{ renderPosts(); }catch(e){}
    }
    
    function postGender(p){
      var tags=p&&p.tags;
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=[]}}
      if(!Array.isArray(tags)) tags=[];
      var s=tags.join(' ').toLowerCase();
      if(tags.indexOf('gender_woman')>=0 || /(^|\s)#?woman\b|(^|\s)#?women\b|(^|\s)#?female\b/.test(s)) return 'woman';
      if(tags.indexOf('gender_trans')>=0 || /(^|\s)#?trans\b/.test(s)) return 'trans';
      if(tags.indexOf('gender_man')>=0 || /(^|\s)#?man\b|(^|\s)#?men\b|(^|\s)#?male\b/.test(s)) return 'man';
      if(tags.indexOf('gender_other')>=0 || /(^|\s)#?other\b|(^|\s)#?nb\b|(^|\s)#?nonbinary\b/.test(s)) return 'other';
      return '';
    }
    function genderLabel(g){
      return g==='woman'?'Woman':g==='trans'?'Trans':g==='other'?'Other':g==='man'?'Man':'';
    }
    function matchesFeedGender(p, filter){
      filter=String(filter||'all');
      if(!filter || filter==='all') return true;
      var g=postGender(p);
      // Other = explicitly tagged other OR untagged (still in All).
      if(filter==='other') return g==='other' || !g;
      return g===filter;
    }
    function syncFeedGenderUi(){
      var row=document.getElementById('feed-gender-row');
      if(!row)return;
      var cur=String(feedGenderFilter||'all');
      row.querySelectorAll('[data-gf]').forEach(function(x){
        var on=x.getAttribute('data-gf')===cur;
        x.classList.toggle('sel', on);
        x.setAttribute('aria-selected', on?'true':'false');
      });
      var tog=document.getElementById('btn-gender-toggle');
      if(tog){
        var lab=cur==='all'?'All':cur==='man'?'Men':cur==='woman'?'Women':cur==='other'?'Other':'Trans';
        tog.textContent='Filter: '+lab;
      }
    }
    function setFeedGenderFilter(g, btnEl){
      g=String(g||'all');
      if(['all','man','woman','trans','other'].indexOf(g)<0) g='all';
      var now=Date.now();
      if(window.__genderStamp && now-window.__genderStamp<160 && window.__genderLast===g) return;
      window.__genderStamp=now;
      window.__genderLast=g;
      feedGenderFilter=g;
      syncFeedGenderUi();
      try{renderPosts()}catch(e){}
    }
    window.setFeedGenderFilter=setFeedGenderFilter;
    window.matchesFeedGender=matchesFeedGender;
    function setupGenderPickers(){
      var box=document.getElementById('create-gender');
      if(box && !box.dataset.bound){
        box.dataset.bound='1';
        box.addEventListener('click',function(e){
          var b=e.target.closest('.gender-btn'); if(!b)return;
          selectedGender=b.getAttribute('data-g')||'man';
          box.querySelectorAll('.gender-btn').forEach(function(x){x.classList.toggle('sel',x===b)});
        });
      }
      var flt=document.getElementById('feed-gender-filter');
      var row=document.getElementById('feed-gender-row');
      if(flt && row && !flt.dataset.bound){
        flt.dataset.bound='1';
        row.style.display='flex';
        row.style.gap='8px';
        function pick(e){
          var b=e&&e.target&&e.target.closest?e.target.closest('[data-gf]'):null;
          if(!b||!row.contains(b))return;
          try{e.preventDefault();e.stopPropagation()}catch(err){}
          setFeedGenderFilter(b.getAttribute('data-gf')||'all', b);
        }
        row.addEventListener('pointerup',function(e){
          if(e.pointerType==='mouse' && e.button!==0)return;
          pick(e);
        },true);
        row.addEventListener('click',pick,true);
        syncFeedGenderUi();
      }
    }
    function setupFeedSearch(){
      try{setupGenderPickers()}catch(e){}
      var inp = document.getElementById('feed-search');
      if(!inp) return;
      var t = null;
      inp.addEventListener('input', function(){
        feedSearchQuery = inp.value||'';
        clearTimeout(t);
        t = setTimeout(applyFeedSearch, 180);
      });
    }


    function bindAdminClicks(){
      if(window.__adminClickBound)return;
      window.__adminClickBound=true;
      document.addEventListener('click',function(ev){
        var el=ev.target;
        if(!el||!el.closest)return;
        var hit=el.closest('[data-admin]');
        if(!hit)return;
        ev.preventDefault();
        ev.stopPropagation();
        var act=hit.getAttribute('data-admin');
        var id=hit.getAttribute('data-id')||'';
        var user=hit.getAttribute('data-user')||'';
        var paid=hit.getAttribute('data-paid')==='1';
        var paidFc=hit.getAttribute('data-fc')==='1';
        var inputId=hit.getAttribute('data-input')||'';
        var requestId=hit.getAttribute('data-request-id')||'';
        try{
          if(act==='pin') return (window.approveFeature||approveFeature)(id);
          if(act==='cf-pin-approve') return (window.approveCloudflarePinRequest||approveCloudflarePinRequest)(id);
          if(act==='cf-pin-reject') return (window.rejectCloudflareRequest||rejectCloudflareRequest)(id);
          if(act==='unpin') return (window.adminUnpinFromPanel||adminUnpinFromPanel)(id);
          if(act==='unpin-dismiss') return (window.dismissFeatureReq||dismissFeatureReq)(id);
          if(act==='delete'){
            Promise.resolve((window.approveRemoveReq||approveRemoveReq)(id,{requester:user,requestId:requestId,sbRequestId:hit.getAttribute('data-sb-request-id')||''}))
              .catch(function(e){toast((e&&e.message)||'Approve failed')});
            return;
          }
          if(act==='remove-dismiss'){
            Promise.resolve((window.dismissRemoveReq||dismissRemoveReq)(id,{requester:user,paidWithFc:paidFc,requestId:requestId,sbRequestId:hit.getAttribute('data-sb-request-id')||'',nids:hit.getAttribute('data-nids')||''}))
              .catch(function(e){toast((e&&e.message)||'Reject failed')});
            return;
          }
          if(act==='remove-clear'){
            Promise.resolve((window.clearRemoveReqOnly||clearRemoveReqOnly)(id,{requester:user,requestId:requestId,sbRequestId:hit.getAttribute('data-sb-request-id')||'',nids:hit.getAttribute('data-nids')||''}))
              .catch(function(e){toast((e&&e.message)||'Clear failed')});
            return;
          }
          if(act==='remove-refund') return (window.refundRemoveReqFc||refundRemoveReqFc)(id,user);
          if(act==='pin-remind') return (window.remindPinPayment||remindPinPayment)(id,user);
          if(act==='remove-remind') return (window.remindRemovePayment||remindRemovePayment)(id,user);
          if(act==='print-approve') return (window.approveCloudflarePrintRequest||approveCloudflarePrintRequest)(id);
          if(act==='print-reject') return (window.rejectCloudflarePrintRequest||rejectCloudflarePrintRequest)(id,paid);
          if(act==='print-sent') return (window.markPrintRequestSent||markPrintRequestSent)(id);
          if(act==='coin-approve') return (window.approveCoinRequestCustom||approveCoinRequestCustom)(id,inputId);
          if(act==='coin-reject') return (window.rejectCoinRequestAdmin||rejectCoinRequestAdmin)(id);
        }catch(e){toast((e&&e.message)||'Admin action failed')}
      },true);
    }
    function setupAdminSections(){
      bindAdminClicks();
      var tabs=document.querySelectorAll('#admin-tabs .tab');
      if(!tabs.length) return;
      tabs.forEach(function(btn){
        btn.onclick=function(){
          var sec=btn.getAttribute('data-asec')||'pinned';
          openAdminSection(sec);
        };
      });
    }
    async function openAdminSection(sec){
      sec=String(sec||window.__adminSec||'pinned');
      window.__adminSec=sec;
      var tabs=document.querySelectorAll('#admin-tabs .tab');
      tabs.forEach(function(t){t.classList.toggle('active', t.getAttribute('data-asec')===sec)});
      ['pinned','pinreq','removereq','freeremoval','stories','print','coins','users','more'].forEach(function(id){
        var el=document.getElementById('asec-'+id);
        if(el) el.style.display = (id===sec) ? 'block' : 'none';
      });
      try{
        if(sec==='pinned') await renderAdminPinnedList();
        else if(sec==='pinreq'){ window.__adminReqTab='pin'; await renderAdminReqTab('pin'); }
        else if(sec==='removereq'){ window.__adminReqTab='remove'; await renderAdminReqTab('remove'); }
        else if(sec==='freeremoval'){ await renderAdminFreeRemovals(); }
        else if(sec==='stories'){ await renderAdminStories(); }
        else if(sec==='print'){ window.__adminReqTab='print'; await renderAdminReqTab('print'); }
        else if(sec==='coins'){
          window.__adminReqTab='pays';
          await renderAdminReqTab('pays');
          try{await loadAdminCoins()}catch(e){}
          try{await loadAdminInbox()}catch(e){}
        }
        else if(sec==='users') await loadAdminUsers(window.__adminUsersPage||1);
      }catch(e){console.warn('openAdminSection',e)}
      try{refreshAdminBadges()}catch(e){}
    }
    window.openAdminSection=openAdminSection;
    async function renderAdminStories(){
      var box=document.getElementById('admin-stories-list');
      if(!box)return;
      box.innerHTML='<div class="empty">Loading stories…</div>';
      try{
        var list=[];
        if(typeof pullStoriesRemote==='function') list=await pullStoriesRemote(true);
        else if(typeof loadStoriesLocal==='function') list=loadStoriesLocal();
        setAdminBadge('ab-stories', (list||[]).length);
        if(!(list||[]).length){
          box.innerHTML='<div class="empty">No active stories</div>';
          return;
        }
        box.innerHTML=list.map(function(s){
          var thumb=s.thumb||s.thumb_url||s.url||s.media_url||'';
          var id=String(s.id||'').replace(/'/g,'');
          return '<div class="admin-card" style="display:flex;gap:10px;align-items:center;margin-bottom:8px">'
            +'<img src="'+esc(typeof feedThumb==='function'?feedThumb(thumb,80):thumb)+'" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover;background:#111"/>'
            +'<div style="flex:1;min-width:0"><div style="font-weight:800">@'+esc(s.user||'')+'</div>'
            +'<div style="font-size:12px;color:var(--muted)">👁 '+(Number(s.views||0)||0)+' · ♥ '+(Number(s.likes||0)||0)+' · id '+esc(id)+'</div></div>'
            +'<button class="btn btn-danger btn-sm" type="button" onclick="adminDeleteStory(\''+id+'\')">Delete free</button></div>';
        }).join('');
      }catch(e){
        box.innerHTML='<div class="empty">Could not load stories</div>';
      }
    }
    async function adminDeleteStory(id){
      if(!id)return;
      if(!confirm('Admin delete this Story? Free · immediate'))return;
      try{
        var headers={'Content-Type':'application/json'};
        try{var tok=sessionStorage.getItem('rs_cf_admin_token');if(tok)headers.Authorization='Bearer '+tok}catch(e){}
        var r=await fetch('/api/game-play',{method:'POST',headers:headers,body:JSON.stringify({action:'stories_delete',id:String(id),story_id:String(id)}),cache:'no-store',credentials:'include'});
        var j=await r.json().catch(function(){return{}});
        if(!r.ok||j.ok===false) throw new Error((j&&j.error)||'delete_failed');
        toast('Story deleted · free');
        await renderAdminStories();
        try{renderWallStories()}catch(e){}
      }catch(e){toast((e&&e.message)||'Delete failed')}
    }
    window.renderAdminStories=renderAdminStories;
    window.adminDeleteStory=adminDeleteStory;
    function setAdminBadge(id, n){
      var el=document.getElementById(id);
      if(!el)return;
      n=Number(n||0)||0;
      if(n>0){el.hidden=false;el.textContent=String(n>99?'99+':n)}
      else {el.hidden=true;el.textContent='0'}
    }
    async function refreshAdminBadges(){
      try{
        var pinN=0;
        try{
          await loadPublicPins();
          pinN=(window.__pinBoard||[]).filter(function(p){return p&&Number(p.featuredUntil||0)>Date.now()}).length;
        }catch(e){}
        setAdminBadge('ab-pinned', pinN);
      }catch(e){}
      try{
        var featDismissed=dismissedSet('rs_feature_dismissed');
        var pinIds={};
        try{
          var rows=await cfAdminRequests('pending','pin_payment_request');
          (rows||[]).forEach(function(r){
            var id=normalizeAdminPostId(r.post_id);
            if(id && featDismissed.indexOf(id)<0) pinIds[id]=1;
          });
        }catch(e){}
        try{
          (JSON.parse(localStorage.getItem('rs_feature_req')||'[]')||[]).forEach(function(r){
            var id=normalizeAdminPostId(r.id);
            if(id && featDismissed.indexOf(id)<0) pinIds[id]=1;
          });
        }catch(e){}
        try{
          if(window.sb){
            var fr=await sb.from('notifications').select('post_id,message').in('type',['feature_request','pin_payment_request']).limit(80);
            (fr.data||[]).forEach(function(n){
              var id=normalizeAdminPostId(n.post_id);
              if(!id){var mm=String(n.message||'').match(/post\s*#([A-Za-z0-9_-]+)/i);if(mm)id=normalizeAdminPostId(mm[1])}
              if(id && featDismissed.indexOf(id)<0) pinIds[id]=1;
            });
          }
        }catch(e){}
        setAdminBadge('ab-pinreq', Object.keys(pinIds).length);
      }catch(e){setAdminBadge('ab-pinreq', 0)}
      try{
        var remDismissed=dismissedSet('rs_remove_dismissed');
        var remIds={};
        try{
          (JSON.parse(localStorage.getItem('rs_remove_req')||'[]')||[]).forEach(function(x){
            var id=normalizeAdminPostId(x.id);
            if(id && remDismissed.indexOf(id)<0) remIds[id]=1;
          });
        }catch(e){}
        try{
          if(window.sb){
            var nr=await sb.from('notifications').select('post_id,message').or('type.eq.remove_request,type.eq.remove').limit(120);
            (nr.data||[]).forEach(function(n){
              var id=normalizeAdminPostId(n.post_id);
              if(!id){var mm=String(n.message||'').match(/post\s*#([A-Za-z0-9_-]+)/i);if(mm)id=normalizeAdminPostId(mm[1])}
              if(id && remDismissed.indexOf(id)<0) remIds[id]=1;
            });
          }
        }catch(e){}
        setAdminBadge('ab-removereq', Object.keys(remIds).length);
      }catch(e){}
      try{
        var fulfilled=await loadPrintFulfilledIds();
        var prints=await cfAdminRequests('pending','print_request');
        var active=(prints||[]).filter(function(r){return fulfilled.indexOf(String(r.id))<0});
        setAdminBadge('ab-print', active.length);
      }catch(e){setAdminBadge('ab-print', 0)}
      try{
        var pays=await cfAdminRequests('pending','coins');
        setAdminBadge('ab-coins', (pays||[]).length);
      }catch(e){setAdminBadge('ab-coins', 0)}
      try{
        var frN=0;
        var tok='';
        try{tok=sessionStorage.getItem('rs_cf_admin_token')||''}catch(e){}
        if(tok){
          var frRes=await fetchWithTimeout('/api/removal-request?status=open&limit=80',{
            headers:{Authorization:'Bearer '+tok},cache:'no-store'
          },8000);
          var frJ=await frRes.json().catch(function(){return{}});
          if(frJ&&frJ.ok&&Array.isArray(frJ.requests)) frN=frJ.requests.length;
        }
        setAdminBadge('ab-freeremoval', frN);
      }catch(e){setAdminBadge('ab-freeremoval', 0)}
    }
    window.refreshAdminBadges=refreshAdminBadges;

    function setupSideMenu(){
      var openBtn=document.getElementById('btn-side-menu');
      if(openBtn)openBtn.onclick=function(){openSideMenu()};
      var closeBtn=document.getElementById('btn-side-close');
      if(closeBtn)closeBtn.onclick=function(){closeSideMenu()};
      var bg=document.getElementById('side-menu-bg');
      if(bg)bg.onclick=function(){closeSideMenu()};
      document.querySelectorAll('#side-menu .sm-item[data-sm]').forEach(function(btn){
        btn.onclick=function(){
          var a=btn.getAttribute('data-sm');
          closeSideMenu();
          if(a==='post'){
            try{restorePendingGameComposer()}catch(e){}
            if(window.__pendingComposerPrefill||window.__pendingGamePublish||window.__activeGameTaskId){
              try{forceWallProofComposer()}catch(e){try{openNormalPostComposer()}catch(e2){}}
            }else{
              try{openExtendPostComposer()}catch(e){try{setExposurePostMode()}catch(e2){}showPanel('post')}
            }
          }
          else if(a==='premium'){try{openPremium()}catch(e){}}
          else if(a==='coins'){try{openCoinShop()}catch(e){}}
          else if(a==='roulette'){try{openRoulette()}catch(e){}}
          else if(a==='dice'){try{openDiceGame()}catch(e){}}
          else if(a==='goontok'){try{openGoonTok()}catch(e){}}
          else if(a==='print'){try{openPrintDirty();setTimeout(fillPrintVideos,300)}catch(e){}}
          else if(a==='tasks'||a==='dares'){try{openTasks()}catch(e){}}
          else if(a==='gentask'){try{openGenerateTask()}catch(e){}}
          else if(a==='idcard'){try{openIdCard('id')}catch(e){}}
          else if(a==='pea'){try{openIdCard('pea')}catch(e){}}
          else if(a==='profile'){showPanel('profile')}
          else if(a==='explore'){showPanel('explore')}
          else if(a==='messages'){showPanel('messages')}
        };
      });
    }

    function setupRouletteUI(){
      // Prefer scroll-safe taps from setupTaskUI; do not clobber with raw onclick
      function softClick(id, fn){
        var el=document.getElementById(id);
        if(!el||el.__rsTapSafe)return;
        el.onclick=fn;
      }
      softClick('btn-open-games', function(){ try{openGamesHub({from:'feed'})}catch(e){openChallengesHub({from:'feed'})} });
      softClick('btn-explore-print', function(){ openPrintDirty(); });
      var exT = document.getElementById('btn-explore-tasks');
      var exC = document.getElementById('btn-explore-custom');
      if(exC) exC.onclick=function(){var m=document.getElementById('modal-custom-tasks');if(m)m.style.display='flex'};
      if(exT) exT.onclick = function(){ openTasks(); };
      var exGen=document.getElementById('btn-explore-gentask');if(exGen)exGen.onclick=function(){try{openGenerateTask()}catch(e){}};
      softClick('btn-explore-idcard', function(){ try{openIdCard('id')}catch(e){} });
      softClick('btn-explore-pea', function(){ try{openIdCard('pea')}catch(e){} });
      var exNb=document.getElementById('btn-explore-namebody');
      if(exNb) exNb.onclick=function(){try{openNameOnBody()}catch(e){}};
      var back = document.getElementById('btn-roulette-back');
      if(back) back.onclick = function(){
        var ret=window.__gamesToolReturn;
        window.__gamesToolReturn=null;
        if(ret==='challenges'||ret==='games'){
          showPanel('challenges');
          try{renderChallengesHub()}catch(e){}
          return;
        }
        showPanel('feed');
      };
      function bindSpin(el){
        if(!el||el.dataset.spinBound)return;
        el.dataset.spinBound='1';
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
          var n=Date.now();if(n-lock<600)return;lock=n;
          try{if(ev)ev.preventDefault()}catch(e){}
          try{spinRoulette()}catch(e){console.warn(e)}
        }
        el.addEventListener('touchend', fire, {passive:false});
        el.addEventListener('click', fire);
      }
      bindSpin(document.getElementById('btn-spin-roulette'));
      bindSpin(document.getElementById('btn-roulette-again'));
      document.querySelectorAll('#panel-roulette button').forEach(function(b){if(/SPIN/i.test(b.textContent||''))bindSpin(b)});
      function acceptRouletteChallenge(){
        if(!lastRouletteOpt || !lastRoulettePlayId){
          toast('Spin first to get a task');
          return false;
        }
        try{
          window.__rouletteAccepted={playId:lastRoulettePlayId, title:lastRouletteOpt.title, at:Date.now(), challengeId:window.__pendingRouletteChallengeId||null};
          localStorage.setItem('rs_roulette_accepted', JSON.stringify(window.__rouletteAccepted));
          // Mark spawned defeat/game challenge accepted in the challenge store.
          var cid=window.__pendingRouletteChallengeId;
          if(cid && currentUser && currentUser.name){
            var st=challengeUserState();
            var day=rsDayKey();
            st.accepted[day]=st.accepted[day]||{};
            st.accepted[day][cid]={at:Date.now(),from:'roulette',gameId:'roulette',sessionId:lastRoulettePlayId,status:'accepted'};
            persistChallengeUser(st);
          }
        }catch(e){}
        return true;
      }
      var accept = document.getElementById('btn-roulette-accept');
      if(accept) accept.onclick = function(){
        if(!acceptRouletteChallenge()) return;
        toast('Challenge accepted — upload proof and publish to Roulette');
        try{ publishRouletteToFeed(); }catch(e){}
      };
      var pub = document.getElementById('btn-roulette-publish');
      if(pub) pub.onclick = function(){
        // One-tap fulfill: accepting is implied when publishing from the result card.
        try{ acceptRouletteChallenge(); }catch(e){}
        publishRouletteToFeed();
      };
    }

    function publishRouletteToFeed(){
      var opt = lastRouletteOpt;
      var playId = lastRoulettePlayId || '';
      try{
        if(!opt){
          var saved=JSON.parse(localStorage.getItem('rs_roulette_last_challenge')||'null');
          if(saved&&saved.title){ opt={title:saved.title,desc:saved.desc||'',permanent:!!saved.permanent,free_delete:!!saved.free_delete,deletion_tier:saved.deletion_tier||''}; playId=saved.playId||playId; }
        }
      }catch(e){}
      if(!opt){
        var t = (document.getElementById('roulette-result-title')||{}).textContent||'';
        var d = (document.getElementById('roulette-result-desc')||{}).textContent||'';
        if(!t || t==='—'){ toast('Spin and accept a challenge first'); return; }
        opt = {title:t, desc:d};
      }
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      // Must accept the obtained challenge before publishing.
      try{
        var acc=window.__rouletteAccepted||JSON.parse(localStorage.getItem('rs_roulette_accepted')||'null');
        if(!acc || (playId && String(acc.playId)!==String(playId))){
          toast('Accept the challenge first');
          return;
        }
      }catch(e){ toast('Accept the challenge first'); return; }
      // Prevent publishing a different task than the accepted spin.
      try{
        var claimed=JSON.parse(localStorage.getItem('rs_roulette_published')||'{}')||{};
        if(playId && claimed[String(playId)]){
          toast('This spin was already published');
          return;
        }
        window.__pendingRoulettePublish={playId:playId, title:opt.title, at:Date.now()};
      }catch(e){}
      if(opt.permanent || (opt.deletion_tier==='permanent')){
        if(!confirm('This spin requires a PERMANENT publication. Free deletion will NOT be available. Continue?')){
          toast('Permanent publish cancelled');
          return;
        }
      }
      var cleanTitle = String(opt.title||'').replace(/^[^\w]+/,'').trim();
      if(cleanTitle.length>60) cleanTitle = cleanTitle.slice(0,57)+'…';
      var body = String(opt.desc||'').trim();
      var caption = 'Roulette task: '+(opt.title||'')+(body?'\n'+body:'');
      if(caption.length>280) caption = caption.slice(0,277)+'…';
      var task=assignGameTask({
        gameId:'roulette',
        sessionId:playId||('roulette_'+Date.now()),
        challengeId:window.__pendingRouletteChallengeId||(window.__rouletteAccepted&&window.__rouletteAccepted.challengeId)||null,
        title:cleanTitle || 'Roulette task',
        desc:caption,
        instructions:caption,
        badge:'roulette',
        requireMedia:true,
        permanent:!!(opt.permanent||opt.deletion_tier==='permanent'),
        free_delete:!!(opt.free_delete||opt.deletion_tier==='deletable'),
        deletion_tier:opt.deletion_tier||(opt.permanent?'permanent':(opt.free_delete?'deletable':''))
      });
      openGameTaskPublish(task);
    }


