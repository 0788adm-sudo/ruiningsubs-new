/* Ruinexpose app chunk 2/8 build 202612050500 */
    async function fetchSbPostsForAccount(username, opts){
      opts=opts||{};
      var limit=Number(opts.limit||120)||120;
      if(!sb) return [];
      try{await refreshUsernameAliasMap(false)}catch(e){}
      var names=aliasesForUsername(username);
      var rows=[];
      var seen={};
      function absorb(list){
        (list||[]).forEach(function(row){
          if(!row||row.id==null) return;
          var id=String(row.id);
          if(seen[id]) return;
          seen[id]=1;
          rows.push(row);
        });
      }
      var cols='id,username,title,description,tags,image_url,expires_at,created_at,views,likes_count,extensions_count,extend_amount,extenders,liked_by,featured_until,saves_count,downloads_count,reactions';
      // Cap aliases and fetch in parallel — sequential per-alias awaits stacked
      // multi-second waits on every authenticated profile hydrate.
      names=(names||[]).filter(Boolean).slice(0,4);
      try{
        var cols2=cols+',user_id';
        var parts=names.map(function(nm){
          return sbQueryTimeout(
            sb.from('posts').select(cols2).ilike('username', nm).order('created_at',{ascending:false}).limit(limit),
            5000,
            {data:null,error:null}
          ).then(function(r){
            if(r&&r.error&&/user_id/i.test(String(r.error.message||''))){
              return sbQueryTimeout(
                sb.from('posts').select(cols).ilike('username', nm).order('created_at',{ascending:false}).limit(limit),
                5000,
                {data:null,error:null}
              );
            }
            return r;
          }).catch(function(){return {data:null,error:null}});
        });
        var settled=await Promise.all(parts);
        settled.forEach(function(r){ if(r&&!r.error) absorb(r.data); });
      }catch(e){
        try{
          var parts2=names.map(function(nm){
            return sbQueryTimeout(
              sb.from('posts').select(cols).ilike('username', nm).order('created_at',{ascending:false}).limit(limit),
              5000,
              {data:null,error:null}
            );
          });
          var settled2=await Promise.all(parts2);
          settled2.forEach(function(r2){ if(r2&&!r2.error) absorb(r2.data); });
        }catch(e2){}
      }
      // Also match permanent anon_id tag when known for this account
      try{
        var uid=null;
        var local=loadLocalUsernameAliases();
        var key=normUserKey(username);
        uid=(local[key]&&local[key].user_id)||(__usernameAliasMap[key]&&__usernameAliasMap[key].user_id)||null;
        if(uid && String(uid).indexOf('anon_')===0){
          var anon=String(uid).replace(/^anon_/,'');
          var tag='anon_id:'+anon;
          var tr=await sbQueryTimeout(sb.from('posts').select(cols).contains('tags',[tag]).order('created_at',{ascending:false}).limit(limit),7000,{data:null,error:{message:'timeout'}});
          if(tr && !tr.error) absorb(tr.data);
        } else if(uid){
          try{
            var ur=await sbQueryTimeout(sb.from('posts').select(cols+',user_id').eq('user_id',uid).order('created_at',{ascending:false}).limit(limit),7000,{data:null,error:null});
            if(ur && !ur.error) absorb(ur.data);
          }catch(e3){}
        }
      }catch(e){}
      return rows.map(function(row){
        var item=null;
        try{item=typeof cfRowToFeed==='function'?cfRowToFeed(row):null}catch(e){item=null}
        if(!item){
          item={
            id:row.id,
            user:row.username||'anon',
            title:row.title||'',
            desc:row.description||'',
            tags:row.tags||[],
            created:row.created_at?new Date(row.created_at).getTime():Date.now(),
            expires:row.expires_at?new Date(row.expires_at).getTime():0,
            views:Number(row.views||0)||0,
            likes:Number(row.likes_count||0)||0,
            image:row.image_url||'',
            images:[],
            featuredUntil:row.featured_until?new Date(row.featured_until).getTime():0,
            user_id:row.user_id||null
          };
        } else if(row.user_id){
          item.user_id=row.user_id;
        }
        return applyDisplayUsernameToPost(item);
      });
    }
    window.normUserKey=normUserKey;
    window.getPermanentAccountId=getPermanentAccountId;
    window.displayAuthorName=displayAuthorName;
    window.sameAccountPost=sameAccountPost;
    window.fetchSbPostsForAccount=fetchSbPostsForAccount;
    window.serverRenameUsername=serverRenameUsername;
    window.refreshUsernameAliasMap=refreshUsernameAliasMap;
    try{seedKnownUsernameAliases()}catch(e){}

    function nameWithVerified(name){
      var raw = String(name||'').replace(/^@/,'');
      var n = typeof shortDisplayUser==='function'?shortDisplayUser(raw):raw;
      var badge = isVerifiedUser(raw) ? verifiedBadgeHtml() : '';
      return '<span class="name-with-verified"><span class="name-text">@'+esc(n)+'</span>'+badge+'</span>';
    }

    function parseProfileExtra(bio){
      var out={text:String(bio||''),h:'',c:'',i:'',l:'',bn:''};
      var m=out.text.match(/<!--rsx:([\s\S]*?)-->/);
      if(m){
        out.text=out.text.replace(m[0],'').trim();
        try{
          var j=JSON.parse(m[1]);
          out.h=j.h||'';out.c=j.c||'';out.i=j.i||'';out.l=j.l||'';out.bn=j.bn||j.banner||'';
        }catch(e){}
      }
      return out;
    }
    function packProfileBio(text, extra){
      extra=extra||{};
      var clean=String(text||'').replace(/<!--rsx:[\s\S]*?-->/g,'').trim();
      var payload={h:extra.h||'',c:extra.c||'',i:extra.i||'',l:extra.l||'',bn:extra.bn||''};
      if(!payload.h&&!payload.c&&!payload.i&&!payload.l&&!payload.bn)return clean;
      return clean+(clean?'\n\n':'')+'<!--rsx:'+JSON.stringify(payload)+'-->';
    }
    function profileChipsHtml(extra){
      extra=extra||{};
      var bits=[];
      if(extra.h)bits.push(esc(extra.h));
      if(extra.c)bits.push(esc(extra.c));
      if(extra.i)bits.push(esc(extra.i));
      if(extra.l)bits.push('wants '+esc(extra.l));
      if(!bits.length)return '';
      return '<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:10px 0 0">'+bits.map(function(b){return '<span style="font-size:11px;font-weight:700;color:#ffd7b0;background:rgba(255,122,24,.12);border:1px solid rgba(255,122,24,.35);border-radius:999px;padding:5px 10px">'+b+'</span>'}).join('')+'</div>';
    }
    function paintProfileBanner(elId, bannerUrl){
      var el=document.getElementById(elId); if(!el)return;
      var url=String(bannerUrl||'').trim();
      if(url && (/^https?:\/\//i.test(url) || url.indexOf('data:image')===0)){
        el.classList.add('has-cover');
        el.style.backgroundImage='linear-gradient(180deg,rgba(5,5,6,.15) 0%,rgba(5,5,6,.72) 100%),url("'+String(url).replace(/"/g,'%22')+'")';
        el.style.backgroundSize='cover';
        el.style.backgroundPosition='center';
      }else{
        el.classList.remove('has-cover');
        el.style.backgroundImage='';
        el.style.backgroundSize='';
        el.style.backgroundPosition='';
      }
    }
    function formatJoinedLabel(iso){
      if(!iso)return '';
      try{
        var d=new Date(iso);
        if(isNaN(d.getTime()))return '';
        var months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return 'Joined '+months[d.getMonth()]+' '+d.getFullYear();
      }catch(e){return ''}
    }
    function paintJoinedDate(elId, profile, postsList){
      var el=document.getElementById(elId); if(!el)return;
      var label=formatJoinedLabel(profile&&(profile.created_at||profile.createdAt));
      if(!label && postsList && postsList.length){
        var oldest=null;
        postsList.forEach(function(p){
          var t=Number(p&&p.created)||0;
          if(t && (!oldest || t<oldest)) oldest=t;
        });
        if(oldest) label=formatJoinedLabel(new Date(oldest).toISOString());
      }
      if(label){el.textContent=label;el.style.display='block'}
      else{el.textContent='';el.style.display='none'}
    }
    function togglePgAdminMenu(btn, ev){
      if(ev){try{ev.preventDefault();ev.stopPropagation()}catch(e){}}
      var wrap=btn&&btn.closest?btn.closest('.pg-admin-wrap'):null;
      var menu=wrap?wrap.querySelector('.pg-admin-menu'):null;
      if(!menu)return;
      var open=menu.classList.contains('open');
      document.querySelectorAll('.pg-admin-menu.open').forEach(function(m){m.classList.remove('open')});
      if(!open) menu.classList.add('open');
    }
    window.togglePgAdminMenu=togglePgAdminMenu;
    if(!window.__pgAdminDocBound){
      window.__pgAdminDocBound=1;
      document.addEventListener('click',function(e){
        if(e.target&&e.target.closest&&e.target.closest('.pg-admin-wrap'))return;
        document.querySelectorAll('.pg-admin-menu.open').forEach(function(m){m.classList.remove('open')});
      },true);
    }
    function refreshProfileUI(){
      var rawName=(currentUser&&currentUser.name)||'';
      var shownName=(typeof shortDisplayUser==='function')?shortDisplayUser(rawName):rawName;
      var pn=document.getElementById('profile-name');
      if(pn){
        if(isVerifiedUser(rawName)){
          pn.innerHTML=nameWithVerified(rawName)+(isFeaturedProfile(rawName)?featuredProfileBadgeHtml():'');
        }else if(isFeaturedProfile(rawName)){
          pn.innerHTML='@'+esc(shownName)+featuredProfileBadgeHtml();
        }else pn.textContent='@'+shownName;
      }
      var pr=document.getElementById('profile-role');
      if(pr){
        if(isVerifiedUser(rawName) && isFeaturedProfile(rawName)) pr.innerHTML='<span style="color:#1d9bf0;font-weight:700">Verified</span> · Featured';
        else if(isVerifiedUser(rawName)) pr.innerHTML='<span style="color:#1d9bf0;font-weight:700">Verified</span> · Creator';
        else if(isFeaturedProfile(rawName)) pr.innerHTML='<span style="color:var(--orange);font-weight:700">Featured</span>';
        else pr.textContent=isRegistered()?'Registered':'Guest';
      }
      var av=document.getElementById('profile-avatar');
      var pen=document.getElementById('btn-av-pencil');
      if(pen)pen.style.display=isRegistered()?'flex':'none';
      loadProfile(rawName).then(function(p){
        if(p&&p.avatar_url){
          av.innerHTML='<img src="'+p.avatar_url+'" alt=""/>';
          rememberAvatar(rawName,p.avatar_url);
          try{fetch(CF_API+'/avatars',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({user:rawName,url:p.avatar_url})})}catch(e){}
        }
        else{av.textContent=shownName.charAt(0).toUpperCase();av.innerHTML=shownName.charAt(0).toUpperCase()}
        var px=parseProfileExtra(p&&p.bio?p.bio:'');
        try{paintProfileBanner('profile-banner', px.bn||'')}catch(eBn){}
        try{paintJoinedDate('profile-joined', p, window.__profileStatsPosts||[])}catch(eJ){}
        document.getElementById('profile-bio').innerHTML=(px.text?esc(px.text):'')+profileChipsHtml(px);
        var links=document.getElementById('profile-links');links.innerHTML='';
        if(p&&p.twitter){var _tw=String(p.twitter).replace(/^@/,'');links.innerHTML+='<a href="'+linkUrl(p.twitter,'x')+'" target="_blank" rel="noopener">𝕏 @'+esc(_tw||'twitter')+'</a>';}
        if(p&&p.telegram){var _tg=String(p.telegram).replace(/^@/,'').replace(/^.*t.me\//i,'');links.innerHTML+='<a href="'+linkUrl(p.telegram,'tg')+'" target="_blank" rel="noopener">✈️ @'+esc(_tg||'telegram')+'</a>';}
        if(p&&p.link){links.innerHTML+='<a href="'+linkUrl(p.link,'web')+'" target="_blank" rel="noopener">🔗 Link</a>';}
        try{if(currentUser&&currentUser.name) paintProfileStoryRing('profile-av-wrap', currentUser.name, true)}catch(e){}
      });
    }
    function linkUrl(v,type){
      if(!v)return '#';
      v=String(v).trim();
      if(v.indexOf('http')===0)return v;
      if(type==='x')return 'https://x.com/'+v.replace(/^@/,'');
      if(type==='tg'){
        if(/t\.me\//i.test(v))return v.indexOf('http')===0?v:('https://'+v.replace(/^\/\//,''));
        var h=v.replace(/^@/,'');
        // phone or private invite codes
        if(/^\+?\d{6,}$/.test(h))return 'https://t.me/'+h;
        if(/^\+/.test(h))return 'https://t.me/'+h; // +invite hash
        return 'https://t.me/'+h;
      }
      if(type==='web'){
        if(v.indexOf('http')===0)return v;
        return 'https://'+v.replace(/^\/\//,'');
      }
      return 'https://t.me/'+v.replace(/^@/,'');
    }
    function formatTgLabel(v){
      if(!v)return 'Telegram';
      v=String(v).trim();
      var path=v;
      if(/t\.me\//i.test(v))path=v.replace(/^.*t\.me\//i,'').split(/[/?#]/)[0];
      path=path.replace(/^@/,'');
      // real usernames: start with letter, reasonable length
      if(/^[a-zA-Z][a-zA-Z0-9_]{3,31}$/.test(path))return '@'+path;
      // phones / invite hashes / junk → clean label
      return 'Telegram';
    }
    function formatXLabel(v){
      if(!v)return 'Twitter';
      v=String(v).trim().replace(/^@/,'').replace(/^.*x\.com\//i,'').replace(/^.*twitter\.com\//i,'').split(/[/?#]/)[0];
      if(/^[a-zA-Z0-9_]{1,15}$/.test(v))return '@'+v;
      return 'Twitter';
    }
    async function loadProfile(username, force){
      if(!username)return null;
      if(!force&&profileCache[username]!==undefined&&profileCache[username]!==null)return profileCache[username];
      if(!sb)return profileCache[username]||null;
      try{
        // Production profiles has NO created_at (PostgREST 42703). Selecting it
        // caused a 400 on every feed/profile paint, then a second select('*').
        // Keep the column list aligned with the live schema.
        var PROFILE_COLS='username,bio,avatar_url,twitter,telegram,link,xp,updated_at';
        var r=await sbQueryTimeout(sb.from('profiles').select(PROFILE_COLS).eq('username',username).maybeSingle(),7000,{data:null,error:{message:'timeout'}});
        if(r.error){
          r=await sbQueryTimeout(sb.from('profiles').select('*').eq('username',username).maybeSingle(),7000,{data:null,error:null});
        }
        if((!r.data) && username){
          try{
            var r2=await sbQueryTimeout(sb.from('profiles').select(PROFILE_COLS).ilike('username',username).maybeSingle(),7000,{data:null,error:{message:'timeout'}});
            if(r2&&r2.error) r2=await sbQueryTimeout(sb.from('profiles').select('*').ilike('username',username).maybeSingle(),7000,{data:null,error:null});
            if(r2&&r2.data) r=r2;
          }catch(e2){}
        }
        var row=r.data||null;
        // Follow soft-merge marker left on orphan profile rows after a rename.
        try{
          var m=row&&row.bio&&String(row.bio).match(/<!--merged:@([A-Za-z0-9_]+)-->/);
          if(m&&m[1]&&normUserKey(m[1])!==normUserKey(username)){
            try{saveLocalUsernameAlias(username, m[1], null)}catch(eA){}
            var cur=await loadProfile(m[1], true);
            if(cur){profileCache[username]=cur;return cur}
          }
        }catch(eM){}
        profileCache[username]=row;
        return profileCache[username];
      }catch(e){profileCache[username]=null;return null}
    }
    async function loadAvatarUrlCache(){
      try{return JSON.parse(localStorage.getItem('rs_av_cache')||'{}')||{}}catch(e){return {}}
    }
    function saveAvatarUrlCache(){
      try{localStorage.setItem('rs_av_cache',JSON.stringify(avatarUrlCache||{}))}catch(e){}
    }
    function rememberAvatar(username, url){
      if(!username||!url)return;
      avatarUrlCache[username]=url;
      if(profileCache[username]&&typeof profileCache[username]==='object')profileCache[username].avatar_url=url;
      else if(profileCache[username]===undefined||profileCache[username]===null)profileCache[username]={username:username,avatar_url:url};
      try{
        var all=loadAvatarUrlCache();all[username]=url;
        var keys=Object.keys(all);
        if(keys.length>80){keys.slice(0,keys.length-80).forEach(function(k){delete all[k]});}
        localStorage.setItem('rs_av_cache',JSON.stringify(all));
      }catch(e){}
    }
    function prefetchAvatars(list){
      if(!list||!list.length)return Promise.resolve();
      // seed memory from localStorage once
      if(!window.__av_seeded){
        window.__av_seeded=1;
        try{
          var stored=loadAvatarUrlCache();
          Object.keys(stored).forEach(function(u){
            if(stored[u]){avatarUrlCache[u]=stored[u];
              if(profileCache[u]===undefined)profileCache[u]={username:u,avatar_url:stored[u]};
            }
          });
        }catch(e){}
      }
      var names=[];
      list.forEach(function(p){
        var u=p.user||p.username;
        if(!u)return;
        if(avatarUrlFor(u))return;
        if(names.indexOf(u)<0)names.push(u);
      });
      if(!names.length)return Promise.resolve();
      // CF /avatars currently 404s after ~8–9s (Worker catch-all). Never await that hang —
      // it froze feed paint / navigation for returning Chrome/Safari users. Hard timeout +
      // sticky dead flag + circuit breaker so only Supabase fills avatars after the first miss.
      var cfP=Promise.resolve();
      if(!window.__cfAvatarsDead && !(typeof cfLikelyDown==='function' && cfLikelyDown())){
        cfP=(typeof cfFetch==='function'
          ? cfFetch('/avatars?users='+encodeURIComponent(names.slice(0,40).join(',')),{cache:'no-store'},2000)
          : fetchWithTimeout(CF_API+'/avatars?users='+encodeURIComponent(names.slice(0,40).join(',')),{cache:'no-store'},2000)
        ).then(function(r){
          if(r && (r.status===404||r.status===501||r.status===502||r.status===503)){ window.__cfAvatarsDead=1; return null; }
          return r&&r.ok?r.json():null;
        }).then(function(j){
          if(!j)return;
          var map=(j&&j.avatars)||{};
          Object.keys(map).forEach(function(u){if(map[u])rememberAvatar(u,map[u])});
        }).catch(function(){ window.__cfAvatarsDead=1; });
      }
      var sbP=(!sb)?Promise.resolve():sb.from('profiles').select('username,avatar_url,bio,twitter,telegram,link').in('username',names.slice(0,40))
        .then(function(r){
          (r.data||[]).forEach(function(row){
            profileCache[row.username]=row;
            if(row.avatar_url)rememberAvatar(row.username,row.avatar_url);
          });
        }).catch(function(){});
      return Promise.all([cfP,sbP]).then(function(){
        try{paintAvatarsInDom()}catch(e){}
        try{if(!viewingSaved)renderPosts()}catch(e){}
      });
    }
    function avatarUrlFor(username){
      if(!username)return '';
      if(avatarUrlCache[username])return avatarUrlCache[username];
      var low=String(username).toLowerCase();
      var keys=Object.keys(avatarUrlCache||{});
      for(var i=0;i<keys.length;i++){if(keys[i].toLowerCase()===low && avatarUrlCache[keys[i]])return avatarUrlCache[keys[i]];}
      var p=profileCache[username];
      if(!p){
        var pk=Object.keys(profileCache||{});
        for(var j=0;j<pk.length;j++){if(pk[j].toLowerCase()===low){p=profileCache[pk[j]];break;}}
      }
      if(p&&p.avatar_url)return p.avatar_url;
      try{
        var st=loadAvatarUrlCache();
        if(st[username])return st[username];
        var sk=Object.keys(st||{});
        for(var k=0;k<sk.length;k++){if(sk[k].toLowerCase()===low && st[sk[k]])return st[sk[k]];}
      }catch(e){}
      return '';
    }
    function avatarHtml(username){
      var letter=(username||'A').charAt(0).toUpperCase();
      var u=esc(username||'');
      if(!username)return letter;
      var url=avatarUrlFor(username);
      if(url)return '<img data-av="'+u+'" src="'+esc(url)+'" alt="'+u+'" loading="eager" decoding="async"/>';
      return '<span data-av="'+u+'">'+letter+'</span>';
    }
    function paintAvatarsInDom(){
      try{
        document.querySelectorAll('[data-av]').forEach(function(el){
          var u=el.getAttribute('data-av');
          var url=avatarUrlFor(u);
          if(!url)return;
          if(el.tagName==='IMG'){
            if(el.getAttribute('src')!==url)el.setAttribute('src',url);
            return;
          }
          var img=document.createElement('img');
          img.setAttribute('data-av',u);
          img.setAttribute('src',url);
          img.setAttribute('alt',u);
          img.loading='eager';
          el.replaceWith(img);
        });
      }catch(e){}
    }
    
    
    var GEN_TASK_BANK=[
      {title:'Kneel & thank', body:'Kneel on camera, say your real first name, and thank the feed for exposing you. Post the clip as proof.'},
      {title:'Write on body', body:'Write RUININGSUBS.COM and your @handle on your chest. Photo proof required.'},
      {title:'Public mirror shot', body:'Full body mirror photo naked or in underwear. Face visible. Caption: I deserve this.'},
      {title:'Sock worship tribute', body:'Lick or kiss your own dirty socks on camera for 30 seconds. Send proof.'},
      {title:'Confess in comments', body:'Comment under 3 feed posts with your real city and what you are.'},
      {title:'Pathetic pose', body:'On all fours, face to camera, tongue out. Post it.'},
      {title:'Edge denial', body:'Edge 10 minutes without cumming. Screenshot timer + ruined face.'},
      {title:'ID + body', body:'Generate a PEA and publish it to the public archive on this site.'},
      {title:'Hold sign', body:'Handwritten sign with your name + "owned by the feed". Photo with face.'},
      {title:'Bathroom exposure', body:'Photo on the toilet, pants down, face visible. Caption your age and city.'},
      {title:'Compare & rank', body:'Post a body shot and beg to be ranked against other faggots in the comments.'},
      {title:'Voice note shame', body:'Record 20s audio saying your name and that you consent to permanent exposure. Upload.'}
    ];

    var TASK_PACK_PRICE='$10';
    var CUSTOM_TASK_PRICE='$10';
    function getTaskCredits(){
      try{
        var d=JSON.parse(localStorage.getItem('rs_task_credits')||'{}')||{};
        return {freeUsed:Number(d.freeUsed||0), extra:Number(d.extra||0), claimed:d.claimed||[]};
      }catch(e){return {freeUsed:0,extra:0,claimed:[]}}
    }
    function saveTaskCredits(d){
      try{localStorage.setItem('rs_task_credits',JSON.stringify(d))}catch(e){}
    }
    function taskCreditsLeft(){
      var d=getTaskCredits();
      var freeLeft=Math.max(0,3-(d.freeUsed||0));
      return {freeLeft:freeLeft, extra:Math.max(0,d.extra||0), total:freeLeft+Math.max(0,d.extra||0), raw:d};
    }
    function updateTaskCreditsUI(){
      var s=taskCreditsLeft();
      var el=document.getElementById('task-rolls-status');
      if(el){
        if(s.total>0) el.textContent = s.freeLeft>0 ? (s.freeLeft+' free randoms left') : (s.extra+' paid randoms left');
        else el.textContent = '0 randoms left — pay $10 for 20 more';
      }
      var box=document.getElementById('task-pack-box');
      if(box) box.style.display = s.total>0 ? 'none' : 'block';
      var btn=document.getElementById('btn-generate-task');
      if(btn) btn.textContent = s.total>0 ? ('Random task — '+(s.freeLeft>0?(s.freeLeft+' free'):(s.extra+' left'))) : 'Random task — locked';
    }
    function consumeTaskCredit(){
      var d=getTaskCredits();
      if((d.freeUsed||0)<3){d.freeUsed=(d.freeUsed||0)+1;saveTaskCredits(d);return true}
      if((d.extra||0)>0){d.extra=d.extra-1;saveTaskCredits(d);return true}
      return false;
    }
    async function claimTaskUnlocks(){
      if(!sb||!isRegistered())return;
      try{
        var r=await sb.from('notifications').select('*').eq('to_username',currentUser.name).in('type',['task_unlock','task_custom_list']).order('created_at',{ascending:false}).limit(10);
        var rows=r.data||[];
        var d=getTaskCredits();
        d.claimed=d.claimed||[];
        rows.forEach(function(row){
          var id=String(row.id||'');
          if(!id||d.claimed.indexOf(id)>=0)return;
          d.claimed.push(id);
          if(row.type==='task_unlock'){
            d.extra=(d.extra||0)+20;
            toast('✓ 20 random tasks unlocked');
          }
          if(row.type==='task_custom_list'){
            showCustomTaskList(row.message||'');
            toast('Your custom task list arrived');
          }
          try{sb.from('notifications').delete().eq('id',row.id).then(function(){})}catch(e){}
        });
        d.claimed=d.claimed.slice(-40);
        saveTaskCredits(d);
        updateTaskCreditsUI();
      }catch(e){console.warn('claim task unlocks',e)}
    }
    function showCustomTaskList(msg){
      var box=document.getElementById('random-task-result');
      if(!box)return;
      box.style.display='block';
      box.innerHTML='<div style="font-size:11px;letter-spacing:1px;color:var(--orange);font-weight:800;margin-bottom:6px">YOUR CUSTOM LIST</div><div style="font-size:14px;line-height:1.5;white-space:pre-wrap">'+esc(msg)+'</div>';
    }
    function pickRandomHardTask(){
      var bank=(typeof GEN_TASK_BANK!=='undefined'&&GEN_TASK_BANK.length)?GEN_TASK_BANK:[];
      var extra=[
        {title:'Diaper on camera', body:'Put a diaper on. Front photo, face in frame. Post it and send the link.'},
        {title:'Wet the diaper', body:'Piss in the diaper. Photo of the wet front. Post + link.'},
        {title:'Kiss the toilet seat', body:'Kneel and kiss the toilet seat. Photo of lips on the porcelain + face. Post it.'},
        {title:'Lick the rim', body:'Lick the inner rim of the toilet. Photo or 8s video. Post a still + link.'},
        {title:'Shit on tongue', body:'Photo of your shit on your tongue. Post a public version (crop if needed) and send proof.'},
        {title:'Public stall exposure', body:'Public bathroom stall selfie, pants down, face visible. Post + link.'},
        {title:'Confession post', body:'Post that you wear diapers / kiss toilets when ordered. Photo attached. Link is proof.'}
      ];
      bank=bank.concat(extra);
      return bank[Math.floor(Math.random()*bank.length)];
    }
    async function requestTaskPack(){
      // Hidden on purpose (product rule): task pack is not sold.
      toast('Task pack is not available');
      return;
      if(!isRegistered()){toast('Login first so admin can unlock your 20 tasks');return}
      var user=(currentUser&&currentUser.name)||'guest';
      await notifyAdminPayment({
        kind:'task_pack_request',
        postId:null,
        user:user,
        amount:'$10',
        label:'TASK PACK 20',
        message:'🎲 TASK PACK $10 — @'+user+' paid/requested 20 extra random tasks. Verify payment, then Unlock 20.'
      });
      toast('Request sent. Admin verifies $10 and unlocks 20 tasks.');
    }
    async function checkTaskPackUnlock(){
      await claimTaskUnlocks();
      var s=taskCreditsLeft();
      if(s.extra>0) toast('You have '+s.extra+' paid randoms');
      else toast('No unlock found yet');
    }
    async function submitCustomTasks(){
      // Hidden on purpose (product rule): custom tasks are not sold.
      toast('Custom tasks are not available');
      return;
      if(!isRegistered()){toast('Login first');return}
      var secrets=(document.getElementById('custom-task-secrets')||{}).value||'';
      secrets=secrets.trim();
      if(secrets.length<12){toast('Write your secrets / fetishes first');return}
      var c=document.getElementById('consent-custom-tasks');
      if(c&&!c.checked){toast('Accept the consent');return}
      var user=(currentUser&&currentUser.name)||'guest';
      await notifyAdminPayment({
        kind:'task_custom_request',
        postId:null,
        user:user,
        amount:'$10',
        label:'CUSTOM TASK LIST',
        message:'📝 CUSTOM $10 — @'+user+' paid/requested a personalized list.\nSECRETS:\n'+secrets.slice(0,1800)
      });
      toast('Sent. Admin verifies $10 and writes your list.');
      var m=document.getElementById('modal-custom-tasks');
      if(m)m.style.display='none';
    }
    function approveTaskPack(id, username){
      if(!username){toast('No user');return}
      pushNotif(username,'admin','task_unlock',null,'🎲 $10 verified — 20 random tasks unlocked. Open Public Tasks and tap Random.');
      if(sb && id){sb.from('notifications').delete().eq('id',id).then(function(){})}
      toast('20 tasks unlocked for @'+username);
      try{renderAdminReqTab('taskpack')}catch(e){}
    }
    function dismissTaskPack(id){
      id=String(id||'');
      markDismissed('rs_taskpack_dismissed',id);
      if(sb && id){sb.from('notifications').delete().eq('id',id).then(function(){})}
      toast('Dismissed');
      try{renderAdminReqTab('taskpack')}catch(e){}
    }
    function approveCustomTasks(id, username){
      if(!username){toast('No user');return}
      var ta=document.getElementById('custom-admin-list-'+String(id).replace(/[^a-zA-Z0-9_-]/g,'_'));
      var list=ta&&ta.value?ta.value.trim():'';
      if(list.length<8){toast('Write the custom list first');return}
      pushNotif(username,'admin','task_custom_list',null,list);
      if(sb && id){sb.from('notifications').delete().eq('id',id).then(function(){})}
      toast('List sent to @'+username);
      try{renderAdminReqTab('taskpack')}catch(e){}
    }
    async function renderAdminTaskPacks(box){
      box=box||document.getElementById('admin-req-taskpack');
      if(!box)return;
      var dismissed=dismissedSet('rs_taskpack_dismissed');
      var rows=[];
      if(sb){
        try{
          var a=await sb.from('notifications').select('*').in('type',['task_pack_request','task_custom_request']).order('created_at',{ascending:false}).limit(40);
          rows=(a.data||[]).filter(function(r){return dismissed.indexOf(String(r.id))<0});
        }catch(e){}
      }
      if(!rows.length){box.innerHTML='<div class="empty">No task pack / custom requests</div>';return}
      box.innerHTML='<div style="background:rgba(180,0,255,.10);border:1px solid rgba(180,0,255,.4);border-radius:12px;padding:10px"><strong style="color:#c77dff">🎲 Task requests ('+rows.length+')</strong>'+rows.map(function(r){
        var u=r.from_username||'?';
        var custom=r.type==='task_custom_request';
        var sid=String(r.id).replace(/[^a-zA-Z0-9_-]/g,'_');
        var uid=String(r.id).replace(/'/g,"\\'");
        var un=String(u).replace(/'/g,"\\'");
        return '<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(180,0,255,.18)">'
          +'<strong>@'+esc(u)+'</strong> · '+(custom?'Custom $10':'Pack $10')
          +' <span style="color:var(--muted);font-size:11px">'+(r.created_at?ago(new Date(r.created_at).getTime()):'')+'</span>'
          +'<div style="font-size:12px;color:var(--muted);margin:6px 0;white-space:pre-wrap">'+esc(r.message||'')+'</div>'
          +(custom?'<textarea id="custom-admin-list-'+sid+'" placeholder="Write the personalized task list here…" style="width:100%;min-height:80px;margin:0 0 8px"></textarea>':'')
          +'<div style="display:flex;gap:5px;flex-wrap:wrap">'
          +(custom
            ?'<button class="btn btn-primary btn-sm" type="button" onclick="approveCustomTasks(\''+uid+'\',\''+un+'\')">Send list</button>'
            :'<button class="btn btn-primary btn-sm" type="button" onclick="approveTaskPack(\''+uid+'\',\''+un+'\')">Unlock 20</button>')
          +'<button class="btn btn-ghost btn-sm" type="button" onclick="dismissTaskPack(\''+uid+'\')">✕</button>'
          +'</div></div>';
      }).join('')+'</div>';
    }
    window.approveTaskPack=approveTaskPack;
    window.dismissTaskPack=dismissTaskPack;
    window.approveCustomTasks=approveCustomTasks;
    window.requestTaskPack=requestTaskPack;
    window.checkTaskPackUnlock=checkTaskPackUnlock;

    function openGenerateTask(){
      try{closeSideMenu()}catch(e){}
      showPanel('tasks');
      updateTaskCreditsUI();
      var left=taskCreditsLeft();
      if(left.total<=0){
        var box=document.getElementById('task-pack-box');
        if(box) box.style.display='block';
        toast('3 free used. Pay $10 for 20 more');
        return;
      }
      if(!consumeTaskCredit()){
        toast('No randoms left');
        updateTaskCreditsUI();
        return;
      }
      updateTaskCreditsUI();
      var pick=pickRandomHardTask();
      var res=document.getElementById('random-task-result');
      if(res){
        res.style.display='block';
        res.innerHTML='<div style="font-size:11px;letter-spacing:1px;color:var(--orange);font-weight:800;margin-bottom:6px">YOUR RANDOM TASK</div><div style="font-weight:800;font-size:16px;margin-bottom:6px">'+esc(pick.title)+'</div><div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:10px">'+esc(pick.body)+'</div><button class="btn btn-primary btn-sm" type="button" onclick="publishPickedTask()">Publish this task</button>';
      }
      window.__pickedTask=pick;
      toast(pick.title);
    }
    window.openGenerateTask=openGenerateTask;

    function openTasks(){
      try{openIdCard('id')}catch(e){showPanel('idcard')}
    }
    function isSiteAdmin(){
      // Only after a successful Worker /admin/login — username alone is NOT enough.
      try{
        if(sessionStorage.getItem('rs_admin')!=='1') return false;
        if(!sessionStorage.getItem('rs_cf_admin_token')) return false;
        return true;
      }catch(e){return false}
    }
    function isAdmin(){ return isSiteAdmin(); }
    function isMasterSanName(n){
      n=String(n||'').replace(/^@/,'').toLowerCase();
      return ['mastersan','mastersan01','master_san','mastersan1','ruiningsubs','ruiningsubscom'].indexOf(n)>=0;
    }
    function ensurePrintOrderCode(forceNew){
      try{
        if(!forceNew && window.__printOrderCode) return window.__printOrderCode;
        var code='PR-'+Math.random().toString(36).slice(2,6).toUpperCase()+Date.now().toString(36).slice(-3).toUpperCase();
        window.__printOrderCode=code;
        return code;
      }catch(e){
        window.__printOrderCode='PR-'+String(Date.now()).slice(-6);
        return window.__printOrderCode;
      }
    }
    function printPaymentReady(){
      return !!(window.__peProofData) || window.__printPayMethod==='fc';
    }
    function refreshPrintPayStatus(){
      var el=document.getElementById('pe-pay-status');
      var hint=document.getElementById('pe-submit-hint');
      var btn=document.getElementById('btn-pe-submit');
      var coinsBtn=document.getElementById('btn-pe-pay-coins');
      var photosN=(typeof pePhotosData!=='undefined' && pePhotosData)?pePhotosData.length:0;
      var hasProof=!!window.__peProofData;
      var nameOk=!!((document.getElementById('pe-name')&&document.getElementById('pe-name').value||'').trim());
      var consentOk=!!(document.getElementById('consent-pe')&&document.getElementById('consent-pe').checked);
      if(el){
        if(window.__printPayMethod==='fc'){
          el.style.color='#f5c518';
          el.textContent='Payment: Pay 350 Coins charges on the server after the order is saved · '+ensurePrintOrderCode();
        }else if(hasProof){
          el.style.color='#f5c518';
          el.textContent='Payment: Throne screenshot attached · '+ensurePrintOrderCode();
        }else{
          el.style.color='#9a9aa3';
          el.textContent='Payment: upload Throne screenshot or use Pay 350 Coins at the bottom';
        }
      }
      var missingThrone=[];
      if(photosN<1) missingThrone.push('add 1–5 flyer photos');
      if(photosN>5) missingThrone.push('max 5 flyer photos');
      if(!nameOk) missingThrone.push('fill Name / @ / Telegram');
      if(!hasProof) missingThrone.push('upload Throne payment screenshot');
      if(!consentOk) missingThrone.push('check consent');
      if(hint){
        if(missingThrone.length){
          hint.style.display='block';
          hint.style.color='#cfcfd6';
          hint.textContent='Throne send blocked: '+missingThrone.join(' · ');
        }else{
          hint.style.display='block';
          hint.style.color='#f5c518';
          hint.textContent='Ready to send Throne request';
        }
      }
      if(btn && !window.__printSubmitting){
        btn.disabled=missingThrone.length>0;
      }
      if(coinsBtn && !window.__printSubmitting){
        coinsBtn.disabled=!!(photosN<1||photosN>5||!nameOk||!consentOk);
      }
    }
    function syncPrintOrderCodeUI(){
      var code=ensurePrintOrderCode();
      var codeEl=document.getElementById('pe-order-code');
      if(codeEl) codeEl.textContent=code;
      refreshPrintPayStatus();
    }
    function copyPrintOrderCode(){
      var code=ensurePrintOrderCode();
      function ok(){toast('Code '+code+' copied — paste it in your Throne note')}
      try{
        if(navigator.clipboard&&navigator.clipboard.writeText){
          navigator.clipboard.writeText(code).then(ok).catch(function(){
            try{prompt('Copy this order code',code)}catch(e){}
            ok();
          });
          return;
        }
      }catch(e){}
      try{prompt('Copy this order code',code)}catch(e2){}
      ok();
    }
    function openPrintDirty(){
      showPanel('print-dirty');
      var box=document.getElementById('pe-admin-compose');
      if(box)box.style.display=isSiteAdmin()?'block':'none';
      try{syncPrintOrderCodeUI()}catch(e){}
      try{loadPrintJobs()}catch(e){}
      try{fillPrintVideos()}catch(e){}
    }
    window.openPrintDirty=openPrintDirty;
    window.copyPrintOrderCode=copyPrintOrderCode;
    window.ensurePrintOrderCode=ensurePrintOrderCode;
    function printJobNormSrc(src){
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
      var poster=card.querySelector('.pe-job-poster');
      if(poster) poster.style.opacity='1';
      var v=card.querySelector('video.pe-job-video');
      if(v){
        try{v.pause()}catch(e){}
        try{v.removeAttribute('src');v.removeAttribute('srcObject');v.load()}catch(e){}
      }
      card.classList.remove('is-playing');
      card.removeAttribute('data-pe-active');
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
        printJobShowError(card, 'Could not play — tap Retry');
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
            // Keep player mounted with controls; restore poster behind it for context.
            try{v.controls=true}catch(e){}
            var posterEl=card.querySelector('.pe-job-poster');
            if(posterEl) posterEl.style.opacity='0.35';
            var err=card.querySelector('.pe-job-error');
            if(err){
              err.hidden=false;
              var t=err.querySelector('.pe-job-error-text');
              if(t) t.textContent='Tap ▶ on the player to start';
            }
          });
        }else{
          var posterEl2=card.querySelector('.pe-job-poster');
          if(posterEl2) posterEl2.style.opacity='0';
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
    function printJobPosterImgError(img){
      try{
        if(!img||!img.parentNode)return;
        var card=img.closest?img.closest('.pe-job-card'):null;
        img.onerror=null;
        var d=document.createElement('div');
        d.className='pe-job-poster pe-job-poster-fallback';
        d.setAttribute('aria-hidden','true');
        img.parentNode.replaceChild(d, img);
        if(card) card.setAttribute('data-poster','');
      }catch(e){}
    }
    window.printJobPosterImgError=printJobPosterImgError;
    function printJobPosterIsBlank(dataUrl){
      // Reject near-black first frames so cards keep the PRINT fallback instead of a black hole.
      try{
        if(!dataUrl || dataUrl.indexOf('data:image')!==0) return false;
        if(dataUrl.length<900) return true;
        var img=new Image();
        img.src=dataUrl;
        // data: URLs decode synchronously in modern browsers once .src is set
        if(!img.width||!img.height) return false;
        var c=document.createElement('canvas');
        var w=Math.min(48, img.width), h=Math.max(1, Math.round(img.height*(w/img.width)));
        c.width=w;c.height=h;
        var ctx=c.getContext('2d');
        ctx.drawImage(img,0,0,w,h);
        var d=ctx.getImageData(0,0,w,h).data;
        var sum=0,n=0;
        for(var i=0;i<d.length;i+=16){ sum+=d[i]+d[i+1]+d[i+2]; n++; }
        return n>0 && (sum/(n*3))<12;
      }catch(e){return false}
    }
    function printJobCapturePoster(v, src){
      try{
        if(!v||!v.videoWidth||!v.videoHeight) return '';
        var w=v.videoWidth,h=v.videoHeight,max=720;
        if(w>max){h=Math.round(h*(max/w));w=max}
        var c=document.createElement('canvas');c.width=w;c.height=h;
        var ctx=c.getContext('2d');
        ctx.drawImage(v,0,0,w,h);
        var sample=ctx.getImageData(0,0,Math.min(48,w),Math.min(48,h)).data;
        var sum=0,n=0;
        for(var i=0;i<sample.length;i+=16){ sum+=sample[i]+sample[i+1]+sample[i+2]; n++; }
        if(n>0 && (sum/(n*3))<12) return '';
        var data=c.toDataURL('image/jpeg',0.72);
        if(data&&data.length>800){
          try{if(typeof cacheVideoPosterUrl==='function') cacheVideoPosterUrl(src||'', data)}catch(e){}
          return data;
        }
      }catch(e){}
      return '';
    }
    function printJobApplyPoster(card, poster){
      if(!card||!poster)return;
      poster=String(poster||'').trim();
      if(!poster)return;
      try{if(typeof publicMediaUrl==='function') poster=publicMediaUrl(poster)||poster}catch(e){}
      if(typeof isVideoUrl==='function' && isVideoUrl(poster)) return;
      if(printJobPosterIsBlank(poster)) return;
      card.setAttribute('data-poster',poster);
      var img=card.querySelector('img.pe-job-poster');
      var fallback=card.querySelector('.pe-job-poster-fallback');
      if(img){
        img.src=(typeof feedThumb==='function'?feedThumb(poster,640):poster);
        img.style.opacity='1';
      }else if(fallback){
        var next=document.createElement('img');
        next.className='pe-job-poster';
        next.alt='';
        next.loading='lazy';
        next.decoding='async';
        next.src=(typeof feedThumb==='function'?feedThumb(poster,640):poster);
        fallback.parentNode.replaceChild(next, fallback);
      }
      var v=card.querySelector('video.pe-job-video');
      if(v){try{v.setAttribute('poster',poster);v.poster=poster}catch(e){}}
    }
    function printJobWarmCard(card){
      if(!card||card.getAttribute('data-warmed')==='1'||card.getAttribute('data-pe-active')==='1')return;
      card.setAttribute('data-warmed','1');
      var src=printJobNormSrc(card.getAttribute('data-src')||'');
      if(!src)return;
      var existing=card.getAttribute('data-poster')||'';
      if(existing){
        printJobApplyPoster(card, existing);
        return;
      }
      // Prefer cached/durable thumbs — never CORS-fetch the video blob (R2 blocks local origins).
      try{
        if(typeof scheduleVideoPosterFill==='function'){
          scheduleVideoPosterFill(src, function(data){ if(data) printJobApplyPoster(card, data); });
        }
      }catch(e){}
      // Non-Safari only: one quiet metadata probe to mint a local poster when none exists.
      // Do not autoplay. Do not use #t= fragments. Skip on Safari to avoid starving playback.
      try{
        var safari=typeof isSafariLikeBrowser==='function'&&isSafariLikeBrowser();
        if(safari) return;
        if(window.__pePosterBusy) return;
        var v=card.querySelector('video.pe-job-video');
        if(!v||v.getAttribute('src')) return;
        window.__pePosterBusy=1;
        v.muted=true;
        v.playsInline=true;
        v.setAttribute('playsinline','');
        v.preload='metadata';
        v.setAttribute('preload','metadata');
        var done=function(){ window.__pePosterBusy=0; };
        var finish=function(){
          try{v.removeAttribute('src');v.removeAttribute('srcObject');v.load()}catch(e){}
          done();
        };
        var tryCapture=function(){
          try{
            if(card.getAttribute('data-pe-active')==='1'){finish();return}
            var data=printJobCapturePoster(v, src);
            if(data){ printJobApplyPoster(card, data); finish(); return; }
            // First frame often black — soft-seek without media-fragment URLs.
            if(v.readyState>=1 && v.duration && isFinite(v.duration) && v.currentTime<0.2){
              var onSeek=function(){
                try{
                  var data2=printJobCapturePoster(v, src);
                  if(data2) printJobApplyPoster(card, data2);
                }catch(e){}
                finish();
              };
              v.addEventListener('seeked', onSeek, {once:true});
              try{v.currentTime=Math.min(0.35, Math.max(0.15, (v.duration||1)*0.05))}catch(e){finish();return}
              setTimeout(function(){ try{v.removeEventListener('seeked', onSeek)}catch(e){} finish(); }, 2500);
              return;
            }
          }catch(e){}
          finish();
        };
        v.addEventListener('loadeddata', tryCapture, {once:true});
        v.addEventListener('error', function(){ finish(); }, {once:true});
        setTimeout(function(){ if(window.__pePosterBusy) finish(); }, 8000);
        v.src=src;
        v.setAttribute('src',src);
        try{v.load()}catch(e){}
      }catch(e){ window.__pePosterBusy=0; }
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
      if(poster && printJobPosterIsBlank(poster)) poster='';
      var posterHtml=poster
        ?('<img class="pe-job-poster" src="'+esc(typeof feedThumb==='function'?feedThumb(poster,640):poster)+'" alt="" loading="lazy" decoding="async" onerror="printJobPosterImgError(this)"/>')
        :('<div class="pe-job-poster pe-job-poster-fallback" aria-hidden="true"></div>');
      return '<article class="pe-job-card" data-pid="'+esc(pid)+'" data-src="'+esc(src)+'" data-poster="'+esc(poster)+'">'
        +'<div class="pe-job-media" role="button" tabindex="0" aria-label="Play completed print video" onclick="if(!this.parentNode.classList.contains(\'is-playing\'))activatePrintJobVideo(this.parentNode)" onkeydown="if((event.key===\'Enter\'||event.key===\' \')&&!this.parentNode.classList.contains(\'is-playing\')){event.preventDefault();activatePrintJobVideo(this.parentNode)}">'
        +posterHtml
        +'<video class="pe-job-video" playsinline webkit-playsinline preload="none" controlslist="nodownload"'+(poster?' poster="'+esc(poster)+'"':'')+'></video>'
        +'<span class="pe-job-play" aria-hidden="true">▶</span>'
        +'<span class="pe-job-error" hidden><span class="pe-job-error-text">Could not play</span> <span class="pe-job-retry" onclick="event.stopPropagation();retryPrintJobVideo(this)">Retry</span></span>'
        +'</div>'
        +'<div class="pe-job-meta">'
        +'<div class="pe-job-title">'+esc(title)+'</div>'
        +'<div class="pe-job-views">'+esc(String(views))+' views</div>'
        +'</div></article>';
    }
    // Exact Print Public completed jobs (MasterSan). Backend /api/videos?print_public=1
    // returns only these IDs — no heuristic expansion of other completed work.
    var PRINT_PUBLIC_POST_IDS=['3235','37602','4685','4416'];
    function printPublicRowToItem(row){
      if(!row||row.id==null)return null;
      // Stories must never appear in Print Public completed jobs.
      if(typeof isStoryPost==='function'&&isStoryPost(row))return null;
      var src=printJobNormSrc(row.media_url||row.image_url||row.video||row.image||'');
      if(!src){
        try{
          var media=typeof postMediaList==='function'?postMediaList(row):((row.images||[]).concat([row.image,row.video,row.media_url]));
          var vids=(media||[]).filter(function(u){return typeof isVideoUrl==='function'?isVideoUrl(u):/\.(mp4|webm|mov|m4v)/i.test(String(u||''))});
          var prefer=vids.filter(function(u){return /\.mp4(\?|#|$)/i.test(String(u||'').split('#')[0])});
          src=printJobNormSrc(prefer[0]||vids[0]||'');
        }catch(e){}
      }
      if(!src)return null;
      var user=row.username||row.user||'MasterSan';
      var poster=row.poster||row.thumb_url||'';
      var images=[];
      try{
        [row.media_url,row.image_url,row.video,row.image,poster,row.thumb_url].forEach(function(u){
          if(u&&images.indexOf(u)<0)images.push(u);
        });
      }catch(e){}
      var p={
        id:row.id,
        user:user,
        username:user,
        title:row.title||'',
        desc:row.description||row.desc||row.title||'',
        tags:row.tags||[],
        image:poster||images[0]||'',
        images:images,
        video:src,
        media_url:src,
        poster:poster,
        views:row.views||0
      };
      return {p:p,src:src};
    }
    async function loadPrintJobs(opts){
      opts=opts||{};
      var box=document.getElementById('print-jobs-list');
      if(!box)return;
      var moreBtn=document.getElementById('pe-jobs-view-all');
      if(moreBtn) moreBtn.style.display='none';
      var list=[];
      try{
        var apiPosts=null;
        try{
          var apiRes=await fetch('/api/videos?print_public=1',{cache:'no-store'});
          if(apiRes&&apiRes.ok){
            var apiJson=await apiRes.json();
            if(apiJson&&Array.isArray(apiJson.posts)) apiPosts=apiJson.posts;
          }
        }catch(e){}
        if(apiPosts&&apiPosts.length){
          list=apiPosts.map(printPublicRowToItem).filter(Boolean);
        }else{
          // Fallback: still enforce the same allowlist from local video caches only.
          try{await fetchVideoPosts()}catch(e){}
          var byId={};
          function remember(p){
            if(!p||p.id==null)return;
            if(typeof isStoryPost==='function'&&isStoryPost(p))return;
            var id=String(p.id);
            if(PRINT_PUBLIC_POST_IDS.indexOf(id)<0)return;
            var it=printPublicRowToItem(p);
            if(it) byId[id]=it;
          }
          try{(collectVideos()||[]).forEach(function(it){remember(it&&it.p)})}catch(e){}
          try{(posts||[]).concat(window.__videoCache||[]).concat(window.normalFeedPosts||[]).forEach(remember)}catch(e){}
          list=PRINT_PUBLIC_POST_IDS.map(function(id){return byId[id]}).filter(Boolean);
        }
        // Hard cap: never show anything outside the allowlist / curated order.
        var allow={};
        PRINT_PUBLIC_POST_IDS.forEach(function(id){allow[id]=1});
        list=list.filter(function(it){
          return it&&it.p&&allow[String(it.p.id)]&&!(typeof isStoryPost==='function'&&isStoryPost(it.p));
        });
        list.sort(function(a,b){
          return PRINT_PUBLIC_POST_IDS.indexOf(String(a.p.id))-PRINT_PUBLIC_POST_IDS.indexOf(String(b.p.id));
        });
        window.__peJobsAll=list.slice();
        window.__peJobsShowAll=false;
      }catch(e){list=[]}
      var html=list.map(function(it){
        var p=it.p||{};
        try{
          var live=(posts||[]).concat(window.__videoCache||[]).find(function(x){return String(x.id)===String(p.id)});
          if(live) p=Object.assign({},p,live);
        }catch(e){}
        var poster='';
        try{poster=videoPosterOf(p,it.src)||p.poster||p.thumb_url||''}catch(e){poster=p.poster||p.thumb_url||''}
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
      // Print Public is a fixed 4-video allowlist — no expanded completed-jobs dump.
      window.__peJobsShowAll=false;
      try{loadPrintJobs({showAll:false})}catch(e){}
    };

    var pePhotosData=[]; // flyer photos (1–5)
    var peProofData=''; // payment screenshot data URL
    function updatePePhotosCount(){
      var el=document.getElementById('pe-photos-count');
      var n=pePhotosData.length||0;
      if(el) el.textContent=n+' / 5 selected · '+(n<1?'need at least 1':(n>5?'too many':'ok'));
      try{refreshPrintPayStatus()}catch(e){}
    }
    function setupPublicExposureForm(){
      try{syncPrintOrderCodeUI()}catch(e){}
      var input=document.getElementById('pe-photos');
      if(input)input.onchange=function(e){
        var files=Array.prototype.slice.call(e.target.files||[]);
        if(files.length>5){toast('Max 5 flyer photos');files=files.slice(0,5)}
        pePhotosData=[];
        var preview=document.getElementById('pe-photos-preview');
        if(preview)preview.innerHTML='';
        files.forEach(function(f){
          var ok=/image|heic|heif|jpeg|jpg|png|webp/i.test((f.type||'')+' '+(f.name||''));
          if(!ok){toast('Use a photo from your camera roll');return}
          if(f.size>30*1024*1024){toast('That file is too heavy — pick a smaller photo');return}
          var r=new FileReader();
          r.onload=function(){
            pePhotosData.push(r.result);
            updatePePhotosCount();
            if(preview)preview.innerHTML+='<img src="'+r.result+'" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px;border:1px solid var(--border)"/>';
          };
          r.readAsDataURL(f);
        });
        updatePePhotosCount();
      };
      var proof=document.getElementById('pe-proof');
      if(proof)proof.onchange=function(e){
        var f=(e.target.files&&e.target.files[0])||null;
        peProofData='';
        window.__peProofData='';
        if(window.__printPayMethod==='throne') window.__printPayMethod='';
        var preview=document.getElementById('pe-proof-preview');
        if(preview)preview.innerHTML='';
        if(!f){refreshPrintPayStatus();return}
        var ok=/image|heic|heif|jpeg|jpg|png|webp/i.test((f.type||'')+' '+(f.name||''));
        if(!ok){toast('Payment proof must be a screenshot/photo');e.target.value='';refreshPrintPayStatus();return}
        if(f.size>30*1024*1024){toast('Screenshot too heavy');e.target.value='';refreshPrintPayStatus();return}
        var r=new FileReader();
        r.onload=function(){
          peProofData=r.result;
          window.__peProofData=peProofData;
          window.__printPayMethod='throne';
          if(preview)preview.innerHTML='<div style="font-size:11px;color:#22c55e;margin-bottom:6px">Payment screenshot ready</div><img src="'+r.result+'" style="width:100%;max-height:220px;object-fit:contain;border-radius:10px;border:1px solid #f5c518;background:#000"/>';
          refreshPrintPayStatus();
        };
        r.readAsDataURL(f);
      };
      var copyBtn=document.getElementById('btn-pe-copy-code');
      if(copyBtn)copyBtn.onclick=copyPrintOrderCode;
      function remindCodeBeforeThrone(ev){
        try{
          var code=ensurePrintOrderCode();
          if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(code).catch(function(){});
          toast('Order code '+code+' copied — paste it in Throne note, then upload the screenshot');
        }catch(e){}
      }
      ['pe-pay-link','pe-pay-throne-top'].forEach(function(id){
        var a=document.getElementById(id);
        if(a) a.addEventListener('click', remindCodeBeforeThrone);
      });
      var consent=document.getElementById('consent-pe');
      if(consent) consent.addEventListener('change', function(){try{refreshPrintPayStatus()}catch(e){}});
      var nameInput=document.getElementById('pe-name');
      if(nameInput) nameInput.addEventListener('input', function(){try{refreshPrintPayStatus()}catch(e){}});
      var sub=document.getElementById('btn-pe-submit');
      if(sub)sub.onclick=function(){return submitPublicExposureRequest({forceFc:false})};
      var adb=document.getElementById('btn-pe-admin-post');
      if(adb)adb.onclick=submitAdminPrintFollowup;
      try{refreshPrintPayStatus()}catch(e){}
    }

    async function submitPublicExposureRequest(opts){
      opts=opts||{};
      if(window.__printSubmitting){toast('Already sending…');return false}
      if(!requireConsent('consent-pe')) return false;
      var name=(document.getElementById('pe-name')&&document.getElementById('pe-name').value||'').trim();
      var age=(document.getElementById('pe-age')&&document.getElementById('pe-age').value||'').trim();
      var city=(document.getElementById('pe-city')&&document.getElementById('pe-city').value||'').trim();
      var socials=(document.getElementById('pe-socials')&&document.getElementById('pe-socials').value||'').trim();
      var story=(document.getElementById('pe-desc')&&document.getElementById('pe-desc').value||'').trim();
      if(story) socials=socials? (socials+' · '+story):story;
      if(!name){toast('Fill Name / @ / Telegram');refreshPrintPayStatus();return false}
      if(!pePhotosData.length){toast('Add at least 1 flyer photo');refreshPrintPayStatus();return false}
      if(pePhotosData.length>5){toast('Max 5 flyer photos');refreshPrintPayStatus();return false}

      var wantFc=!!(opts.forceFc || window.__printPayMethod==='fc' || window.__printPaidFC);
      if(!wantFc && !peProofData){
        toast('Upload a Throne payment screenshot, or use Pay 350 Coins at the bottom');
        refreshPrintPayStatus();
        return false;
      }

      var orderCode=ensurePrintOrderCode();
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var btn=document.getElementById('btn-pe-submit');
      var coinsBtn=document.getElementById('btn-pe-pay-coins');
      window.__printSubmitting=true;
      if(btn){btn.disabled=true;btn.setAttribute('data-label',btn.textContent);btn.textContent='Sending…'}
      if(coinsBtn){coinsBtn.disabled=true;coinsBtn.setAttribute('data-label',coinsBtn.textContent);coinsBtn.textContent=wantFc?'Charging 350 Coins…':'Please wait…'}

      try{
        toast('Uploading photos…');
        var photos=[];
        for(var i=0;i<pePhotosData.length;i++){
          var dataUrl=pePhotosData[i];
          try{
            if(typeof compressDataUrl==='function' && String(dataUrl).indexOf('data:')===0){
              dataUrl=await compressDataUrl(dataUrl,900,140000,0.62);
            }
          }catch(e){}
          var url=await uploadPePublicUrl(dataUrl, i);
          if(url && String(url).indexOf('http')===0) photos.push(url);
        }
        photos=(photos||[]).filter(function(u){return String(u).indexOf('http')===0});
        if(!photos.length || photos.length>5){
          toast('Could not upload flyer photos. Try smaller images.');
          return false;
        }

        var paymentProof='';
        var paymentMethod=wantFc?'fc':'throne';
        if(!wantFc){
          try{
            var proofSrc=peProofData;
            if(typeof compressDataUrl==='function' && String(proofSrc).indexOf('data:')===0){
              proofSrc=await compressDataUrl(proofSrc,1100,180000,0.7);
            }
            paymentProof=await uploadPePublicUrl(proofSrc, 'proof');
          }catch(e){console.warn('proof upload',e)}
          if(!paymentProof || String(paymentProof).indexOf('http')!==0){
            toast('Could not upload payment screenshot. Try again.');
            return false;
          }
        }

        // Secure server intake — validates payment. Do NOT call CF /requests directly from the browser for prints.
        var apiRes=await fetch('/api/print-submit',{
          method:'POST',
          headers:{
            'Content-Type':'application/json',
            'Idempotency-Key':orderCode
          },
          cache:'no-store',
          body:JSON.stringify({
            order_code:orderCode,
            user:author,
            name:name,
            age:age,
            city:city,
            socials:socials,
            photos:photos,
            payment_method:paymentMethod,
            payment_proof:paymentProof||''
          })
        });
        var apiJson=await apiRes.json().catch(function(){return{}});
        if(!apiRes.ok || !apiJson || apiJson.ok!==true){
          var msg=(apiJson&&(apiJson.message||apiJson.error))||('Print rejected ('+apiRes.status+')');
          toast(msg);
          return false;
        }

        var paidVia=apiJson.paid_via||paymentMethod;
        var amountLabel=apiJson.amount||(wantFc?'350 Coins':'$40');
        var req={
          id:Date.now(),
          name:name,
          age:age,
          city:city,
          socials:socials,
          photos:photos,
          payment_proof:paymentProof||'',
          order_code:orderCode,
          paid_via:paidVia,
          author:author,
          at:Date.now(),
          paid:paidVia==='fc',
          payment_status:apiJson.payment_status||(wantFc?'pending':'pending_payment_verification'),
          cf_request_id:apiJson.request_id||'',
          status:apiJson.status||'submitted'
        };
        try{
          var arr=JSON.parse(localStorage.getItem('rs_public_exposure_req')||'[]')||[];
          arr.unshift(req);
          localStorage.setItem('rs_public_exposure_req',JSON.stringify(arr.slice(0,40)));
        }catch(e){}

        try{
          document.getElementById('pe-name').value='';
          document.getElementById('pe-age').value='';
          document.getElementById('pe-city').value='';
          document.getElementById('pe-socials').value='';
          if(document.getElementById('pe-desc')) document.getElementById('pe-desc').value='';
          document.getElementById('pe-photos').value='';
          document.getElementById('pe-photos-preview').innerHTML='';
          if(document.getElementById('pe-proof')) document.getElementById('pe-proof').value='';
          if(document.getElementById('pe-proof-preview')) document.getElementById('pe-proof-preview').innerHTML='';
          var consentEl=document.getElementById('consent-pe'); if(consentEl) consentEl.checked=false;
        }catch(e){}
        pePhotosData=[];
        peProofData='';
        window.__peProofData='';
        window.__printPaidFC=false;
        window.__printPayMethod='';
        updatePePhotosCount();
        ensurePrintOrderCode(true);
        syncPrintOrderCodeUI();
        try{await loadFagBalance()}catch(e){}
        toast(apiJson.deduped
          ?('Already submitted · '+orderCode)
          :(paidVia==='fc'
            ?('Order saved · '+amountLabel+' charged · Pending · '+orderCode)
            :('Order saved · '+orderCode)));
        showPanel('print-dirty');
        return true;
      }catch(e){
        console.warn('print submit',e);
        toast((e&&e.message)||'Could not send print request');
        return false;
      }finally{
        window.__printSubmitting=false;
        if(btn){
          btn.textContent=btn.getAttribute('data-label')||'Send Throne print request';
          try{refreshPrintPayStatus()}catch(e){btn.disabled=false}
        }
        if(coinsBtn){
          coinsBtn.textContent=coinsBtn.getAttribute('data-label')||'Pay 350 Coins';
          try{refreshPrintPayStatus()}catch(e){coinsBtn.disabled=false}
        }
      }
    }

    async function uploadPePublicUrl(dataUrl, i){
      if(!dataUrl) return '';
      if(String(dataUrl).indexOf('http')===0) return dataUrl;
      var src=dataUrl;
      try{
        if(typeof compressDataUrl==='function' && String(src).indexOf('data:')===0){
          src=await compressDataUrl(src,1000,160000,0.62);
        }
      }catch(e){}
      var blob=null;
      try{
        if(typeof dataUrlToBlob==='function') blob=dataUrlToBlob(src);
        if(!blob && String(src).indexOf('data:')===0) blob=await(await fetch(src)).blob();
      }catch(e){}
      if(!blob) return '';
      try{
        var file=new File([blob],'pe'+i+'.jpg',{type:blob.type||'image/jpeg'});
        var cfUrl=await uploadCfFile(file);
        if(cfUrl) return cfUrl;
      }catch(e){}
      if(!sb) return '';
      var stamp=Date.now()+'_'+(i||0)+'_'+Math.floor(Math.random()*99999);
      var paths=['pe_print_'+stamp+'.jpg','feed/pe_print_'+stamp+'.jpg','print/pe_'+stamp+'.jpg'];
      var buckets=['posts','videos'];
      for(var b=0;b<buckets.length;b++){
        for(var p=0;p<paths.length;p++){
          try{
            var up=await sb.storage.from(buckets[b]).upload(paths[p], blob, {contentType:'image/jpeg', upsert:true});
            if(up && !up.error){
              var pub=sb.storage.from(buckets[b]).getPublicUrl(paths[p]);
              var url=pub&&pub.data&&pub.data.publicUrl;
              if(url) return url;
            }
          }catch(e){}
        }
      }
      return '';
    }
    function peMediaTag(src){
      src=String(src||'');
      if(!src)return '';
      if(/^data:video/i.test(src) || /\.mp4(\?|$)/i.test(src) || /\.webm(\?|$)/i.test(src) || /\.mov(\?|$)/i.test(src) || /video\//i.test(src)){
        return '<video src="'+src+'" controls playsinline webkit-playsinline="true" style="width:100%;max-height:420px;border-radius:12px;background:#000;margin-top:6px"></video>';
      }
      var thumb=feedThumb(src,720);
      return '<img src="'+thumb+'" data-orig="'+src+'" alt="" loading="lazy" onclick="openTaskPhoto(this)" style="width:100%;max-height:480px;object-fit:contain;border-radius:12px;background:#000;margin-top:6px;display:block" onerror="this.onerror=null;if(this.dataset.orig)this.src=this.dataset.orig"/>';
    }
    function peSlim(item){
      item=item||{};
      function okUrl(u){
        u=String(u||'');
        return u && u.indexOf('data:')!==0 && u.length<2000;
      }
      return {
        id:String(item.id||('pe_'+Date.now())),
        postId:item.postId||null,
        name:item.name||'Exposure',
        age:item.age||'',
        city:item.city||'',
        socials:String(item.socials||'').slice(0,400),
        photos:(item.photos||[]).filter(okUrl).slice(0,12),
        proof:(item.proof||[]).filter(okUrl).slice(0,8),
        author:item.author||'print',
        note:String(item.note||'').slice(0,800),
        replies:(item.replies||[]).slice(-40).map(function(r){
          return {user:r.user||'user',text:String(r.text||'').slice(0,400),photos:(r.photos||[]).filter(okUrl).slice(0,6),admin:!!r.admin,at:r.at||Date.now()};
        }),
        reactions:item.reactions||{},
        at:item.at||Date.now()
      };
    }
    function peCaseFromPost(row){
      if(!row)return null;
      var extra={};
      try{extra=JSON.parse(row.description||'')}catch(e){extra={}}
      var tags=row.tags||[];
      if(typeof tags==='string'){try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(',')}}
      var tagStr=(Array.isArray(tags)?tags.join(' '):String(tags||''))+' '+(row.title||'');
      var isPrint= (extra&&extra.pe===1) || /print_case|PRINT ·/i.test(tagStr);
      if(!isPrint) return null;
      extra=extra&&typeof extra==='object'?extra:{};
      var photos=[];
      try{photos=parseImages(row.image_url)}catch(e){photos=row.image_url?[row.image_url]:[]}
      if(extra.photos&&extra.photos.length){
        extra.photos.forEach(function(u){if(u&&photos.indexOf(u)<0)photos.push(u)});
      }
      photos=photos.filter(function(u){return u && String(u).indexOf('http')===0});
      return {
        id:String(extra.caseId||('post_'+row.id)),
        postId:row.id,
        name:(row.title||'').replace(/^PRINT · /, '') || extra.name || 'Exposure',
        age:extra.age||'',
        city:extra.city||'',
        socials:extra.socials||'',
        photos:photos,
        author:row.username||extra.author||'',
        note:extra.note||'',
        replies:extra.replies||[],
        reactions:extra.reactions||row.reactions||{},
        at:row.created_at?new Date(row.created_at).getTime():Date.now()
      };
    }
    async function upsertPrintPost(item){
      if(!sb)return item;
      item=peSlim(item);
      var far=new Date(Date.now()+10*365*24*3600*1000).toISOString();
      var desc=JSON.stringify({pe:1,caseId:item.id,name:item.name,age:item.age,city:item.city,socials:item.socials,note:item.note,replies:item.replies,reactions:item.reactions,author:item.author,photos:item.photos||[]});
      var payload={
        username:item.author||'print',
        title:'PRINT · '+(item.name||'case'),
        description:desc,
        tags:['print_case','print', String(item.id)],
        image_url: (item.photos&&item.photos.length===1)?item.photos[0]:JSON.stringify(item.photos||[]),
        expires_at:far
      };
      try{
        var media=(item.photos&&item.photos[0])||'';
        if(item.postId){
          var up=await patchCfPost(item.postId,{
            title:payload.title,
            description:payload.description,
            tags:payload.tags,
            media_url:media,
            thumb_url:media
          });
          if(up && up.ok) return item;
        }
        var ins=await createCfPost({
          username:payload.username,
          title:payload.title,
          description:payload.description,
          tags:payload.tags,
          media_url:media,
          thumb_url:media,
          media_type:'image',
          expires_at:null
        });
        if(ins && ins.post && ins.post.id){
          item.postId=ins.post.id;
        }
      }catch(e){console.warn('upsertPrintPost',e)}
      return item;
    }
    function peCaseHtml(c, canReply){
      var admin=isSiteAdmin();
      var cid=String(c.id).replace(/'/g,"\\'");
      var photos=(c.photos||[]).filter(Boolean);
      var proof=(c.proof||[]).filter(Boolean);
      if(!proof.length && (c.replies||[]).length){
        (c.replies||[]).forEach(function(r){
          if(r && r.admin && (r.photos||[]).length) proof=proof.concat(r.photos);
        });
      }
      var media='';
      if(photos.length===1) media=peMediaTag(photos[0]);
      else if(photos.length>1){
        media='<div class="pe-carousel"><div class="pe-carousel-track">'
          +photos.map(function(src){return peMediaTag(src)}).join('')
          +'</div><div class="pe-carousel-count">1/'+photos.length+'</div></div>';
      }
      if(proof.length){
        media += '<div style="margin-top:12px;padding-top:10px;border-top:1px solid #1c1c24">'
          +'<div style="font-size:11px;font-weight:800;letter-spacing:.8px;color:#b7a8d4;margin-bottom:8px">WHAT THEY PAID FOR</div>'
          +proof.map(function(src){return peMediaTag(src)}).join('')
          +'</div>';
      }
      var reactions=c.reactions||{};
      var reactRow='<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">'+['🔥','😂','😮','👎'].map(function(e){
        var n=reactions[e]||0;
        return '<button type="button" class="btn btn-ghost btn-sm" style="padding:6px 10px" onclick="reactPublicExposure(\''+cid+'\',\''+e+'\')">'+e+(n?' '+n:'')+'</button>';
      }).join('')+'</div>';
      var replies=c.replies||[];
      var replyHtml=replies.map(function(r,ri){
        var im=(r.photos||[]).map(function(src){return peMediaTag(src)}).join('');
        var isAd=!!r.admin;
        return '<div style="margin-top:10px;padding:10px;border-radius:12px;background:'+(isAd?'rgba(124,58,237,.10)':'rgba(255,255,255,.04)')+';border:1px solid '+(isAd?'rgba(124,58,237,.35)':'var(--border)')+'">'
          +'<div style="font-size:11px;font-weight:800;color:'+(isAd?'var(--orange)':'var(--muted)')+'">'+(isAd?'Admin · ':'')+'@'+esc(r.user||'user')+' · '+ago(r.at||Date.now())+'</div>'
          +(r.text?'<div style="font-size:13px;margin-top:4px;white-space:pre-wrap">'+esc(r.text)+'</div>':'')
          +im+'</div>';
      }).join('');
      var replyBox='';
      if(admin){
        replyBox+='<div style="margin-top:12px;padding:10px;border:1px solid var(--orange);border-radius:12px">'
          +'<div style="font-size:12px;font-weight:800;color:var(--orange);margin-bottom:6px">Admin proof — photos / video</div>'
          +'<textarea id="pe-reply-'+String(c.id)+'" placeholder="Proof / update for this paid print…" style="min-height:56px"></textarea>'
          +'<input type="file" id="pe-reply-file-'+String(c.id)+'" accept="image/*,video/*,.mp4,.mov,video/mp4,video/quicktime" multiple style="font-size:12px;margin:6px 0;width:100%"/>'
          +'<button class="btn btn-primary btn-sm" type="button" style="width:100%" onclick="replyPublicExposure(\''+cid+'\',true)">Publish proof</button>'
          +'</div>';
      }
      replyBox+='<div style="margin-top:10px">'
        +'<textarea id="pe-comment-'+String(c.id)+'" placeholder="Comment (text only)…" style="min-height:48px"></textarea>'
        +'<button class="btn btn-secondary btn-sm" type="button" style="width:100%;margin-top:6px" onclick="commentPublicExposure(\''+cid+'\')">Comment</button>'
        +'</div>';
      var openBtn=c.postId?('<button class="btn btn-ghost btn-sm" type="button" style="width:100%;margin-top:8px" onclick="openDetail('+JSON.stringify(String(c.postId))+')">Open as feed post</button>'):'';
      return '<article class="pe-case" data-peid="'+esc(String(c.id))+'" style="background:var(--card);border:1px solid var(--border);border-radius:16px;padding:12px;margin-bottom:12px">'
        +'<div style="font-weight:800;font-size:16px">'+esc(c.name||'Exposure')+'</div>'
        +'<div style="font-size:12px;color:var(--muted);margin:4px 0 8px">@'+esc(c.author||'')+(c.age?' · '+esc(c.age)+'y':'')+(c.city?' · '+esc(c.city):'')+'</div>'
        +(c.socials?'<div style="font-size:13px;white-space:pre-wrap;margin-bottom:8px">'+esc(c.socials)+'</div>':'')
        +media
        +(c.note?'<div style="font-size:13px;margin-top:6px;white-space:pre-wrap">'+esc(c.note)+'</div>':'')
        +reactRow+replyHtml+replyBox+openBtn
        +'</article>';
    }
    async function loadPublicExposureLive(){
      var box=document.getElementById('pe-live-list');
      if(!box)return;
      var list=[];
      try{list=JSON.parse(localStorage.getItem('rs_public_exposure_live')||'[]')||[]}catch(e){list=[]}
      if(sb){
        try{
          var pr=await sb.from('posts').select('*').contains('tags',['print_case']).order('created_at',{ascending:false}).limit(60);
          if(pr.error || !(pr.data||[]).length){
            var pr2=await sb.from('posts').select('*').ilike('title','PRINT%').order('created_at',{ascending:false}).limit(60);
            if(pr2 && pr2.data) pr={data:(pr.data||[]).concat(pr2.data)};
          }
          (pr.data||[]).forEach(function(row){
            var c=peCaseFromPost(row);
            if(!c)return;
            var i=list.findIndex(function(x){return String(x.id)===String(c.id) || String(x.postId)===String(row.id)});
            if(i>=0) list[i]=Object.assign({},list[i],c);
            else list.push(c);
          });
        }catch(e){console.warn('load pe posts',e)}
        try{
          var res=await sb.from('notifications').select('*').eq('type','public_exposure_live').order('created_at',{ascending:false}).limit(40);
          (res.data||[]).forEach(function(n){
            var parsed=null;
            try{parsed=JSON.parse(n.message||'')}catch(e){}
            if(!parsed)return;
            parsed.id=parsed.id||n.id;
            if(!list.some(function(x){return String(x.id)===String(parsed.id)})) list.push(parsed);
          });
        }catch(e){}
      }
      if(sb){
        try{
          var tall={};
          var rx=await sb.from('notifications').select('message').eq('type','pe_react').limit(200);
          (rx.data||[]).forEach(function(n){
            var m=null; try{m=JSON.parse(n.message||'')}catch(e){}
            if(!m||!m.caseId||!m.emoji)return;
            var k=String(m.caseId);
            tall[k]=tall[k]||{};
            tall[k][m.emoji]=(tall[k][m.emoji]||0)+1;
          });
          list.forEach(function(it){
            var add=tall[String(it.id)];
            if(!add)return;
            it.reactions=it.reactions||{};
            Object.keys(add).forEach(function(em){
              it.reactions[em]=Math.max(Number(it.reactions[em]||0), add[em]);
            });
          });
        }catch(e){}
      }
      list.forEach(function(it){
        try{
          var loc=JSON.parse(localStorage.getItem('rs_pe_react_'+it.id)||'null');
          if(loc&&typeof loc==='object'){
            it.reactions=it.reactions||{};
            Object.keys(loc).forEach(function(k){
              it.reactions[k]=Math.max(Number(it.reactions[k]||0), Number(loc[k]||0));
            });
          }
        }catch(e){}
      });
      list.sort(function(a,b){return (b.at||0)-(a.at||0)});
      box.innerHTML=list.length?list.map(function(c){return peCaseHtml(c,true)}).join(''):'<div class="empty">No approved cases yet</div>';
      window.__peLive=list;
      try{localStorage.setItem('rs_public_exposure_live',JSON.stringify(list.map(peSlim).slice(0,40)))}catch(e){}
    }
    async function savePublicExposureLive(item){
      item=peSlim(item);
      item=await upsertPrintPost(item);
      var list=[];
      try{list=JSON.parse(localStorage.getItem('rs_public_exposure_live')||'[]')||[]}catch(e){list=[]}
      list=list.filter(function(x){return String(x.id)!==String(item.id)});
      list.unshift(item);
      try{localStorage.setItem('rs_public_exposure_live',JSON.stringify(list.slice(0,40)))}catch(e){}
      if(sb){
        try{
          await sb.from('notifications').insert({
            to_username:'public',
            from_username:(currentUser&&currentUser.name)||'admin',
            type:'public_exposure_live',
            post_id:item.postId||null,
            message:JSON.stringify(item),
            created_at:new Date().toISOString(),
            read:false
          });
        }catch(e){console.warn('pe notif',e)}
      }
      window.__peLive=list;
      return item;
    }
    async function approvePublicExposureReq(id){
      if(String(id).indexOf('PRINT-')===0){
        try{var rr=await cfAdminApproveRequest(String(id),0);toast('Accepted & published');await renderAdminPrints();try{await loadPosts()}catch(e){};return}catch(e){toast((e&&e.message)||'Could not publish');return}
      }

      id=String(id);
      var found=null;
      try{
        var arr=JSON.parse(localStorage.getItem('rs_public_exposure_req')||'[]')||[];
        found=arr.find(function(x){return String(x.id)===id})||null;
      }catch(e){}
      if(!found && window.__peAdminCache){
        found=window.__peAdminCache.find(function(x){return String(x.id)===id})||null;
      }
      if(!found){toast('Request not found');return}
      var first='';
      try{
        var ta=document.getElementById('pe-admin-first-'+id.replace(/[^a-zA-Z0-9_-]/g,'_'));
        first=(ta&&ta.value||'').trim();
      }catch(e){}
      var photos=[];
      var raw=(found.photos||[]).filter(Boolean);
      for(var pi=0;pi<raw.length;pi++){
        var u=raw[pi];
        if(String(u).indexOf('http')===0) photos.push(u);
        else {
          var up=await uploadPePublicUrl(u, pi);
          if(up) photos.push(up);
        }
      }
      if(!photos.length){toast('No public photos on this request — ask them to resend');return}
      var item={
        id:'pe_'+Date.now(),
        name:found.name||'',
        age:found.age||'',
        city:found.city||'',
        socials:found.socials||'',
        photos:photos,
        author:found.author||'',
        note:'',
        replies:first?[{user:(currentUser&&currentUser.name)||'admin',text:first,photos:[],admin:true,at:Date.now()}]:[],
        reactions:{},
        at:Date.now()
      };
      toast('Publishing…');
      await savePublicExposureLive(item);
      try{await dismissPublicExposureReq(id,true)}catch(e){}
      toast('Published in Public exposure + feed');
      try{showPanel('print-dirty')}catch(e){}
      try{loadPosts()}catch(e){}
    }
    async function uploadPeMedia(file, i){
      if(!file)return null;
      var max=80*1024*1024;
      if(file.size>max){
        toast('File too heavy ('+Math.round(file.size/1024/1024)+'MB). Under 80MB.');
        return null;
      }
      if(!sb){toast('No connection to Storage');return null}
      var name=(file.name||'file').toLowerCase();
      var isVid=/video|mp4|mov|quicktime|webm/i.test((file.type||'')+' '+name);
      var ext=(name.split('.').pop()||'').replace(/[^a-z0-9]/g,'') || (isVid?'mp4':'jpg');
      if(ext==='qt') ext='mov';
      var path='pe_'+Date.now()+'_'+i+'_'+Math.floor(Math.random()*9999)+'.'+ext;
      var ctypes=[file.type, isVid?'video/mp4':'image/jpeg','application/octet-stream',''];
      var lastErr='';
      for(var t=0;t<ctypes.length;t++){
        try{
          var opts={upsert:true};
          if(ctypes[t]) opts.contentType=ctypes[t];
          var up=await sb.storage.from('posts').upload(path,file,opts);
          if(up&&!up.error){
            var pub=sb.storage.from('posts').getPublicUrl(path);
            var url=pub&&pub.data&&pub.data.publicUrl;
            if(url) return url;
          }
          lastErr=(up&&up.error&&(up.error.message||up.error.error||''))||'';
        }catch(e){lastErr=(e&&e.message)||String(e)}
      }
      toast('Upload failed: '+(lastErr||'storage blocked the file'));
      return null;
    }
    async function replyPublicExposure(id, asAdmin){
      if(asAdmin && !isSiteAdmin()){toast('Only admin');return}
      if(!asAdmin){return commentPublicExposure(id)}
      id=String(id);
      var ta=document.getElementById('pe-reply-'+id);
      var text=(ta&&ta.value||'').trim();
      var input=document.getElementById('pe-reply-file-'+id);
      var files=input&&input.files?Array.prototype.slice.call(input.files,0,5):[];
      if(!text && !files.length){toast('Add text, photo or video');return}
      var list=window.__peLive||[];
      var item=list.find(function(x){return String(x.id)===id});
      if(!item){toast('Case not found — open Print again');return}
      toast('Uploading…');
      var photos=[];
      for(var i=0;i<files.length;i++){
        var url=await uploadPeMedia(files[i], i);
        if(url)photos.push(url);
      }
      if(files.length && !photos.length){toast('Media did not upload. Try MP4 / JPG under 40MB.');return}
      item.replies=item.replies||[];
      item.replies.push({user:(currentUser&&currentUser.name)||'admin',text:text,photos:photos,admin:true,at:Date.now()});
      if(photos.length){
        item.proof=item.proof||[];
        photos.forEach(function(u){if(item.proof.indexOf(u)<0)item.proof.push(u)});
      }
      await savePublicExposureLive(item);
      toast(photos.length?'Proof published':'Note published');
      loadPublicExposureLive();
      try{loadPosts()}catch(e){}
    }
    async function commentPublicExposure(id){
      var ta=document.getElementById('pe-comment-'+id);
      var text=(ta&&ta.value||'').trim();
      if(!text){toast('Write a comment');return}
      var list=window.__peLive||[];
      var item=list.find(function(x){return String(x.id)===String(id)});
      if(!item){toast('Case not found');return}
      item.replies=item.replies||[];
      item.replies.push({user:(currentUser&&currentUser.name)||'guest',text:text,photos:[],admin:false,at:Date.now()});
      await savePublicExposureLive(item);
      if(sb && item.postId){
        try{
          var peIns=await sb.from('comments').insert({post_id:item.postId,username:(currentUser&&currentUser.name)||'guest',text:text});
          if(!(peIns&&peIns.error)){
            try{if(isRegistered()&&typeof reportDailyActivity==='function') reportDailyActivity('comment', String(item.postId))}catch(ePeDA){}
          }
        }catch(e){}
      }
      toast('Comment posted');
      loadPublicExposureLive();
    }
    async function reactPublicExposure(id, emoji){
      id=String(id||'');
      var list=window.__peLive||[];
      var item=list.find(function(x){return String(x.id)===id});
      if(!item){
        try{await loadPublicExposureLive()}catch(e){}
        list=window.__peLive||[];
        item=list.find(function(x){return String(x.id)===id});
      }
      if(!item){toast('Case not found');return}
      item.reactions=item.reactions||{};
      item.reactions[emoji]=(item.reactions[emoji]||0)+1;
      try{
        var rk='rs_pe_react_'+id;
        localStorage.setItem(rk, JSON.stringify(item.reactions));
      }catch(e){}
      try{await savePublicExposureLive(item)}catch(e){console.warn(e)}
      if(sb){
        try{
          await sb.from('notifications').insert({
            to_username:'public',
            from_username:(currentUser&&currentUser.name)||'guest',
            type:'pe_react',
            post_id:item.postId||null,
            message:JSON.stringify({caseId:id,emoji:emoji}),
            read:false
          });
        }catch(e){}
      }
      loadPublicExposureLive();
    }
    async function reportPeComment(caseId, idx){
      toast('Reported to admin');
    }
    async function submitAdminPrintFollowup(){
      if(!isSiteAdmin()){toast('Only admin');return}
      var text=(document.getElementById('pe-admin-text')&&document.getElementById('pe-admin-text').value||'').trim();
      var input=document.getElementById('pe-admin-photos');
      var files=input&&input.files?Array.prototype.slice.call(input.files,0,5):[];
      if(!text && !files.length){toast('Write something or add photo/video');return}
      toast('Uploading…');
      var photos=[];
      for(var i=0;i<files.length;i++){
        var url=await uploadPeMedia(files[i], i);
        if(url) photos.push(url);
      }
      if(files.length && !photos.length){toast('Upload failed — try MP4/JPG');return}
      var item={
        id:'pe_admin_'+Date.now(),
        name:'Admin proof',
        age:'',city:'',socials:'',
        photos:photos,
        author:(currentUser&&currentUser.name)||'MasterSan',
        note:text,
        replies:[],
        reactions:{},
        at:Date.now()
      };
      await savePublicExposureLive(item);
      try{document.getElementById('pe-admin-text').value='';if(input)input.value='';}catch(e){}
      toast('Published');
      loadPublicExposureLive();
      try{loadPosts()}catch(e){}
    }

    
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
      {title:'Confession prompt', desc:'Answer: What have you never dared to confess publicly? Write it and publish to Confessions.', pay:false, color:'#5b21b6', loss_task:'confess_something'},
      {title:'Humiliating question', desc:'Answer a randomly assigned humiliating question. Your answer publishes automatically to Confessions.', pay:false, color:'#4c1d95', loss_task:'answer_humiliating_question'},
      {title:'Comment on 3 posts', desc:'Enter the Feed and comment on 3 randomly assigned posts. Progress 0/3 → 3/3.', pay:false, color:'#7048e8', loss_task:'comment_on_3_random_posts'},
      {title:'Go to the living room', desc:'Stand up and go to the living room (or main shared space). Optional — skip anytime.', pay:false, color:'#ae3ec9', loss_task:'move_living_room'},
      {title:'Go to your bedroom', desc:'Go to your bedroom and confirm. Optional entertainment challenge.', pay:false, color:'#c2255c', loss_task:'move_bedroom'},
      {title:'Move to another room', desc:'Move somewhere different from where you are currently sitting.', pay:false, color:'#4263eb', loss_task:'move_another_room'},
      {title:'Step outside safely', desc:'Step outside somewhere safe and legal for a moment. No trespassing, no harassment.', pay:false, color:'#e03131', loss_task:'move_step_outside'},
      {title:'Short safe walk', desc:'Take a short walk somewhere safe. Keep it legal and respectful.', pay:false, color:'#c92a2a', loss_task:'move_short_walk'},
      {title:'Change your shirt', desc:'Change into a different shirt. Optional — skip anytime.', pay:false, color:'#1c7ed6', loss_task:'wear_change_shirt'},
      {title:'Different outfit', desc:'Put on a different outfit combination than what you are wearing now.', pay:false, color:'#0ca678', loss_task:'wear_different_outfit'},
      {title:'Unusual look', desc:'Wear something you normally would not choose. Keep it safe and optional.', pay:false, color:'#37b24d', loss_task:'wear_unusual_look'},
      {title:'Remove an accessory', desc:'Remove an optional accessory (hat, watch). Never remove required medical items.', pay:false, color:'#74b816', loss_task:'wear_remove_accessory'},
      {title:'Timer confession', desc:'Write a timed confession about why you are on this site. Publish to Confessions.', pay:false, color:'#5b21b6', loss_task:'confess_something'},
      {title:'Awkward experience', desc:'Confess an awkward experience you still think about. Publish it.', pay:false, color:'#4c1d95', loss_task:'confess_something'},
      {title:'Uncomfortable truth', desc:'Share an uncomfortable truth about yourself in Confessions.', pay:false, color:'#7048e8', loss_task:'confess_something'},
      {title:'Rank yourself', desc:'Answer: Rank yourself from 1–10 as a loser and justify it. Publishes to Confessions.', pay:false, color:'#ae3ec9', loss_task:'answer_humiliating_question'},
      {title:'Funny secret', desc:'Reveal a funny secret you have never said out loud here.', pay:false, color:'#c2255c', loss_task:'confess_something'},
      {title:'Voice shame note', desc:'Write (not film) what you would hate saying out loud — publish as a confession.', pay:false, color:'#4263eb', loss_task:'answer_humiliating_question'},
      {title:'Defeat response', desc:'Post a short written response about this spin on the Wall.', pay:false, color:'#e03131', loss_task:'answer_humiliating_question'},
      {title:'Defeat pose photo', desc:'Optional photo proof: calm standing or kneeling pose. Publish proof on the Wall — or skip.', pay:false, color:'#c92a2a', loss_task:'defeat_photo', requireMedia:true},
      {title:'Caption trap', desc:'New post titled with your city + “ruin me”. Keep it up — or skip.', pay:false, color:'#1c7ed6'},
      {title:'Repost your worst', desc:'Repost your most embarrassing old photo. Caption: “I still am this.” Optional.', pay:false, color:'#0ca678'},
      {title:'Choose a different look', desc:'Choose a different look for a few minutes. Entertainment only — skip anytime.', pay:false, color:'#37b24d', loss_task:'wear_new_look'},
      {title:'Go to the bathroom', desc:'Go to the bathroom (private) and confirm. Optional.', pay:false, color:'#74b816', loss_task:'move_bathroom'},
      {title:'Go somewhere different', desc:'Go somewhere different from where you are currently sitting.', pay:false, color:'#5b21b6', loss_task:'move_elsewhere'},
      {title:'Change outfit combo', desc:'Change your outfit combination (at least one layer or accessory).', pay:false, color:'#4c1d95', loss_task:'wear_change_combo'},
      {title:'Deep confession', desc:'Answer a harder confession prompt and publish it publicly.', pay:false, color:'#7048e8', loss_task:'confess_something'},
      {title:'Sorry note', desc:'Write a short apology note for being online and publish it as a confession.', pay:false, color:'#ae3ec9', loss_task:'confess_something'},
      {title:'🔒 PERMANENT POST', desc:'Publish your proof as a PERMANENT Wall post. You must confirm permanence before posting. Free deletion will NOT be available for that post.', pay:false, color:'#7f1d1d', permanent:true, deletion_tier:'permanent'},
      {title:'🗑️ FREE DELETE', desc:'Publish your proof with FREE DELETION enabled. You may remove that post later without paying the usual 10 Coins.', pay:false, color:'#0ca678', free_delete:true, deletion_tier:'deletable'},
      {title:'📌 PIN A NEW PUBLICATION', desc:'Reward: publish a NEW photo or video. After Publish succeeds, it is pinned globally for everyone. Open anytime from Your Tasks — selecting it does not use another spin.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication'},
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
      // Keep enough room for 15 pending + completed history.
      m[gameTaskUserKey()]=(arr||[]).slice(0,80);
      saveGameTasks(m);
    }
    function isPinPublicationTask(task){
      if(!task) return false;
      var kind=String(task.rewardKind||task.reward_kind||'').toLowerCase();
      if(kind==='pin_new_publication'||kind==='pin_new'||kind==='pin_publication') return true;
      if(task.autoPin||task.auto_pin) return true;
      var title=String(task.title||'').toUpperCase();
      return title.indexOf('PIN A NEW PUBLICATION')>=0 || title.indexOf('PINNED 48')>=0;
    }
    function syncPendingTaskToServer(task){
      if(!task||!task.id) return;
      try{
        apiGamePlay({
          action:'upsert_pending_task',
          game:task.gameId||'challenges',
          play_id:task.sessionId||task.id,
          task:task,
          user:coinUserId()
        }).catch(function(){});
      }catch(e){}
    }
    async function pullPendingTasksFromServer(){
      try{
        var j=await apiGamePlay({action:'list_pending_tasks',user:coinUserId()});
        if(!(j&&j.ok&&Array.isArray(j.tasks))) return [];
        var local=listGameTasksForUser();
        var byId={};
        local.forEach(function(t){if(t&&t.id) byId[String(t.id)]=t});
        j.tasks.forEach(function(remote){
          if(!remote||!remote.id) return;
          var id=String(remote.id);
          var cur=byId[id];
          if(!cur){
            byId[id]=remote;
            return;
          }
          // Prefer completed / newer remote status without duplicating.
          var remoteAt=Number(remote.updatedAt||remote.updated_at||0)||0;
          var localAt=Number(cur.updatedAt||0)||0;
          if(String(remote.status)==='completed' && String(cur.status)!=='completed'){
            byId[id]=Object.assign({},cur,remote,{status:'completed'});
          }else if((String(remote.status)==='deleted'||String(remote.status)==='skipped') && !isInactiveGameTaskStatus(cur.status)){
            byId[id]=Object.assign({},cur,remote,{status:String(remote.status)});
          }else if(remoteAt>=localAt){
            byId[id]=Object.assign({},cur,remote);
          }
        });
        var merged=Object.keys(byId).map(function(k){return byId[k]});
        merged.sort(function(a,b){return Number(b.updatedAt||b.createdAt||0)-Number(a.updatedAt||a.createdAt||0)});
        persistGameTasksForUser(merged);
        return merged;
      }catch(e){return []}
    }
    window.isPinPublicationTask=isPinPublicationTask;
    window.pullPendingTasksFromServer=pullPendingTasksFromServer;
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
        if(opts.rewardKind||opts.reward_kind) existing.rewardKind=opts.rewardKind||opts.reward_kind;
        if(opts.autoPin||opts.auto_pin||existing.rewardKind==='pin_new_publication') existing.autoPin=true;
        if(opts.taskKind) existing.taskKind=opts.taskKind;
        if(opts.requireMedia===false) existing.requireMedia=false;
        else if(opts.requireMedia===true) existing.requireMedia=true;
        if(Array.isArray(opts.assignedPostIds) && opts.assignedPostIds.length){
          // Keep first assignment for this instance — do not reshuffle on idempotent re-assign.
          if(!Array.isArray(existing.assignedPostIds) || !existing.assignedPostIds.length){
            existing.assignedPostIds=opts.assignedPostIds.map(String);
          }
        }
        if(opts.commentNeed!=null) existing.commentNeed=Number(opts.commentNeed)||existing.commentNeed||3;
        if(opts.commentedPostIds && typeof opts.commentedPostIds==='object') existing.commentedPostIds=opts.commentedPostIds;
        if(opts.commentProgress!=null) existing.commentProgress=Number(opts.commentProgress)||0;
        // Keep first assigned humiliating question for this session — do not reshuffle.
        if(opts.questionId && !existing.questionId) existing.questionId=String(opts.questionId);
        if(opts.questionText && !existing.questionText) existing.questionText=String(opts.questionText);
        if(opts.answerText!=null && String(opts.answerText)) existing.answerText=String(opts.answerText);
        if(opts.answerSaved) existing.answerSaved=true;
        if(opts.proof_type) existing.proof_type=String(opts.proof_type);
        existing.updatedAt=Date.now();
        var arr0=listGameTasksForUser().map(function(t){return (t&&t.id===existing.id)?existing:t});
        persistGameTasksForUser(arr0);
        window.__activeGameTaskId=existing.id;
        try{syncPendingTaskToServer(existing)}catch(eSync0){}
        return existing;
      }
      var id='gt_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,7);
      var rewardKind=String(opts.rewardKind||opts.reward_kind||'').trim();
      if(rewardKind==='pin'||rewardKind==='pin_new'||rewardKind==='pin_publication') rewardKind='pin_new_publication';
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
        rewardKind:rewardKind,
        autoPin:!!(opts.autoPin||opts.auto_pin||rewardKind==='pin_new_publication'),
        taskKind:opts.taskKind?String(opts.taskKind):'',
        assignedPostIds:Array.isArray(opts.assignedPostIds)?opts.assignedPostIds.map(String):[],
        commentNeed:opts.commentNeed!=null?Number(opts.commentNeed)||3:null,
        commentedPostIds:(opts.commentedPostIds&&typeof opts.commentedPostIds==='object')?opts.commentedPostIds:{},
        commentProgress:opts.commentProgress!=null?Number(opts.commentProgress)||0:0,
        questionId:opts.questionId?String(opts.questionId):'',
        questionText:opts.questionText?String(opts.questionText):'',
        answerText:opts.answerText?String(opts.answerText):'',
        answerSaved:!!opts.answerSaved,
        proof_type:opts.proof_type?String(opts.proof_type):'',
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
      try{syncPendingTaskToServer(task)}catch(eSync){}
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
      try{if(found) syncPendingTaskToServer(found)}catch(eAcc){}
      return found;
    }
    function completeGameTask(taskId, postId){
      var arr=listGameTasksForUser();
      var found=null;
      for(var i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===String(taskId)){
          found=arr[i];
          break;
        }
      }
      if(!found) return null;
      if(String(found.status)==='completed') return found;
      var resolvedPost=postId?String(postId):(found.postId?String(found.postId):'');
      // PIN rewards and media proofs cannot complete via "I did it" / empty completion.
      if(isPinPublicationTask(found) && !resolvedPost){
        try{toast('Publish a NEW photo/video to redeem PIN A NEW PUBLICATION')}catch(ePinToast){}
        return null;
      }
      var allowNoPost=
        (typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(found)) ||
        (typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(found)) ||
        (typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(found)) ||
        (typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(found)) ||
        found.requireMedia===false ||
        String(found.taskKind||'')==='self_confirm' ||
        String(found.proof_type||'')==='self_confirm';
      if(!allowNoPost && found.requireMedia!==false && !resolvedPost){
        try{toast('Publish proof before completing this challenge')}catch(eMediaToast){}
        return null;
      }
      found.status='completed';
      found.postId=resolvedPost||found.postId||null;
      found.completedAt=Date.now();
      found.updatedAt=Date.now();
      for(var j=0;j<arr.length;j++){
        if(arr[j]&&String(arr[j].id)===String(found.id)) arr[j]=found;
      }
      persistGameTasksForUser(arr);
      markProgressiveTaskInactive(found, 'completed');
      try{
        syncPendingTaskToServer(found);
        apiGamePlay({
          action:'complete_pending_task',
          task_id:found.id,
          post_id:found.postId||'',
          game:found.gameId||'',
          user:coinUserId()
        }).catch(function(){});
      }catch(eSyncC){}
      try{
        if(found&&(found.gameId==='roulette'||found.gameId==='dice')){
          renderProgressiveTasks(found.gameId);
        }
      }catch(e){}
      return found;
    }

    function isSelfConfirmLossTask(taskOrCh){
      if(!taskOrCh) return false;
      if(typeof taskOrCh==='string'){
        return String(taskOrCh).indexOf('move_')===0||String(taskOrCh).indexOf('wear_')===0;
      }
      if(String(taskOrCh.taskKind||'')==='self_confirm') return true;
      var cid=String(taskOrCh.challengeId||taskOrCh.id||'');
      if(cid.indexOf('move_')===0||cid.indexOf('wear_')===0) return true;
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null;
        if(def&&(def.validate==='self_confirm'||def.proof_type==='self_confirm'||def.taskKind==='self_confirm')) return true;
      }catch(e){}
      return false;
    }
    function buildSelfConfirmLossTaskOpts(base, spawnId){
      base=base||{};
      var cid=String(spawnId||base.challengeId||'');
      var def=null;
      try{def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null}catch(e){}
      var title=(def&&def.title)||'Optional challenge';
      var desc=(def&&def.desc)||'Complete this optional challenge, or skip it anytime.';
      var cat=(def&&(def.category||def.cat))||'general';
      return Object.assign({}, base, {
        challengeId:cid,
        title:title,
        desc:desc,
        instructions:desc+'\n\nThis challenge is optional. You may skip it with no reward.',
        requireMedia:false,
        taskKind:'self_confirm',
        proof_type:'self_confirm',
        category:String(cat).toLowerCase()
      });
    }
    function isInactiveGameTaskStatus(status){
      var st=String(status||'');
      return st==='completed' || st==='skipped' || st==='deleted';
    }
    function pendingTaskCapacityLabel(){
      var n=0;
      try{n=pendingGameTasks().length}catch(e){n=0}
      return n+'/'+(window.PROGRESSIVE_TASK_MAX||15);
    }
    function markProgressiveTaskInactive(found, status){
      if(!found) return;
      try{
        ['roulette','dice'].forEach(function(g){
          var entries=getProgressiveEntries(g).map(function(e){
            if(String(e.taskId)===String(found.id) || String(e.playId)===String(found.sessionId)){
              e.status=status;
            }
            return e;
          });
          persistProgressiveEntries(g, entries);
        });
      }catch(eProg){}
    }
    function refreshGameTaskPanels(found){
      try{
        if(found&&(found.gameId==='roulette'||found.gameId==='dice')) renderProgressiveTasks(found.gameId);
        if(found&&found.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        if(typeof renderChallengesHub==='function') renderChallengesHub();
        try{renderProgressiveTasks('roulette')}catch(eR){}
        try{renderProgressiveTasks('dice')}catch(eD){}
      }catch(eUi){}
    }
    function skipGameTask(taskId, reason){
      taskId=String(taskId||'');
      var arr=listGameTasksForUser();
      var found=null;
      for(var i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===String(taskId)){
          // Skipping never grants completion rewards.
          if(String(arr[i].status)==='completed'){
            toast('Already completed');
            return arr[i];
          }
          if(String(arr[i].status)==='deleted'){
            toast('Already deleted');
            return arr[i];
          }
          arr[i].status='skipped';
          arr[i].skippedAt=Date.now();
          arr[i].skipReason=String(reason||'user_decline').slice(0,80);
          arr[i].updatedAt=Date.now();
          found=arr[i];
          break;
        }
      }
      if(found) persistGameTasksForUser(arr);
      try{
        if(found){
          syncPendingTaskToServer(found);
          apiGamePlay({
            action:'skip_pending_task',
            task_id:found.id,
            game:found.gameId||'',
            user:coinUserId(),
            reason:found.skipReason||'user_decline'
          }).catch(function(){});
        }
      }catch(eSkip){}
      markProgressiveTaskInactive(found, 'skipped');
      refreshGameTaskPanels(found);
      toast('Challenge skipped — no reward');
      return found;
    }
    var __deletingGameTaskIds={};
    function deleteGameTask(taskId, opts){
      opts=opts||{};
      taskId=String(taskId||'');
      if(!taskId) return null;
      if(__deletingGameTaskIds[taskId]){
        toast('Delete already in progress');
        return null;
      }
      var existing=findGameTask(taskId);
      if(!existing){
        toast('Task not found');
        return null;
      }
      if(String(existing.status)==='completed'){
        toast('Completed tasks stay in history');
        return existing;
      }
      if(String(existing.status)==='deleted'){
        toast('Already deleted');
        return existing;
      }
      if(!opts.confirmed){
        var ok=false;
        try{
          ok=confirm('Delete this pending task?\n\nThis frees 1 slot ('+pendingTaskCapacityLabel()+'). No XP or coins will be awarded. Game results and earned rewards stay unchanged.');
        }catch(eConf){ok=false}
        if(!ok) return null;
      }
      __deletingGameTaskIds[taskId]=1;
      var arr=listGameTasksForUser();
      var found=null;
      for(var i=0;i<arr.length;i++){
        if(arr[i]&&String(arr[i].id)===String(taskId)){
          if(String(arr[i].status)==='completed'){
            delete __deletingGameTaskIds[taskId];
            toast('Completed tasks stay in history');
            return arr[i];
          }
          arr[i].status='deleted';
          arr[i].deletedAt=Date.now();
          arr[i].deleteReason=String(opts.reason||'user_delete').slice(0,80);
          arr[i].updatedAt=Date.now();
          found=arr[i];
          break;
        }
      }
      if(found) persistGameTasksForUser(arr);
      markProgressiveTaskInactive(found, 'deleted');
      refreshGameTaskPanels(found);
      try{
        if(found){
          // Server validates ownership + idempotency; deletion never awards XP/coins.
          apiGamePlay({
            action:'delete_pending_task',
            task_id:found.id,
            play_id:'del_'+found.id,
            game:found.gameId||'',
            user:coinUserId(),
            reason:found.deleteReason||'user_delete'
          }).then(function(j){
            try{
              if(j&&j.ok===false){
                toast((j&&j.message)||'Could not delete task');
              }
            }catch(eMsg){}
          }).catch(function(){}).then(function(){
            delete __deletingGameTaskIds[taskId];
          });
        }else{
          delete __deletingGameTaskIds[taskId];
        }
      }catch(eDel){
        delete __deletingGameTaskIds[taskId];
      }
      toast('Task deleted — slot freed · no reward');
      return found;
    }
    function pendingGameTasks(){
      return listGameTasksForUser().filter(function(t){
        if(!t) return false;
        return !isInactiveGameTaskStatus(t.status);
      });
    }
    window.deleteGameTask=deleteGameTask;
    window.pendingTaskCapacityLabel=pendingTaskCapacityLabel;

    // —— Global loss task: Comment on 3 Random Posts (Roulette / Triki / Dice) ——
    var COMMENT_POSTS_CHALLENGE_ID='comment_on_3_random_posts';
    var COMMENT_POSTS_NEED=3;
    function isCommentPostsLossTask(taskOrCh){
      if(!taskOrCh) return false;
      if(typeof taskOrCh==='string'){
        return taskOrCh===COMMENT_POSTS_CHALLENGE_ID;
      }
      if(String(taskOrCh.taskKind||'')==='comment_posts') return true;
      var cid=String(taskOrCh.challengeId||taskOrCh.id||'');
      if(cid===COMMENT_POSTS_CHALLENGE_ID) return true;
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null;
        if(def&&(def.validate==='comment_posts'||def.proof_type==='comment_posts')) return true;
      }catch(e){}
      return false;
    }
    function commentPostsProgressLabel(task){
      var need=Number((task&&task.commentNeed)||COMMENT_POSTS_NEED)||COMMENT_POSTS_NEED;
      var got=Number((task&&task.commentProgress)||0)||0;
      if(got>need) got=need;
      return got+'/'+need;
    }
    function pickRandomEligibleFeedPostIds(n, excludeUser){
      n=Math.max(1, Number(n)||COMMENT_POSTS_NEED);
      excludeUser=String(excludeUser||(currentUser&&currentUser.name)||'').replace(/^@/,'');
      var seen={}, pool=[];
      function consider(p){
        if(!p||p.id==null||p.id==='') return;
        var id=String(p.id);
        if(seen[id]) return;
        if(id.indexOf('__')===0) return;
        try{if(typeof isDeletedId==='function'&&isDeletedId(id)) return}catch(e){}
        if(excludeUser){
          try{if(typeof sameAccountPost==='function'&&sameAccountPost(p, excludeUser)) return}catch(e2){}
          try{
            var owner=String(p.user||p.username||'').replace(/^@/,'');
            if(owner && typeof accountNamesMatch==='function' && accountNamesMatch(owner, excludeUser)) return;
            if(owner && owner.toLowerCase()===excludeUser.toLowerCase()) return;
          }catch(e3){}
        }
        seen[id]=1;
        pool.push(id);
      }
      try{(typeof posts!=='undefined'&&posts||[]).forEach(consider)}catch(e){}
      try{(typeof normalFeedPosts!=='undefined'&&normalFeedPosts||[]).forEach(consider)}catch(e){}
      try{(window.__videoCache||[]).forEach(consider)}catch(e){}
      for(var i=pool.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1));
        var tmp=pool[i]; pool[i]=pool[j]; pool[j]=tmp;
      }
      return pool.slice(0, n);
    }
    function buildCommentPostsLossTaskOpts(base, spawnId){
      base=base||{};
      var cid=String(spawnId||COMMENT_POSTS_CHALLENGE_ID);
      var def=null;
      try{def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null}catch(e){}
      var title=(def&&def.title)||'Comment on 3 Random Posts';
      var desc=(def&&def.desc)||'Enter the feed and comment on 3 random posts. Share what you think about each one.';
      var ids=pickRandomEligibleFeedPostIds(COMMENT_POSTS_NEED);
      return Object.assign({}, base, {
        challengeId:cid,
        title:title,
        desc:desc,
        instructions:desc+'\n\nProgress: 0/'+COMMENT_POSTS_NEED,
        requireMedia:false,
        taskKind:'comment_posts',
        assignedPostIds:ids,
        commentNeed:COMMENT_POSTS_NEED,
        commentedPostIds:{},
        commentProgress:0
      });
    }
    function ensureCommentPostsAssignment(task){
      if(!task||!isCommentPostsLossTask(task)) return task;
      task.taskKind='comment_posts';
      task.requireMedia=false;
      task.commentNeed=Number(task.commentNeed)||COMMENT_POSTS_NEED;
      task.assignedPostIds=Array.isArray(task.assignedPostIds)?task.assignedPostIds.map(String):[];
      task.commentedPostIds=(task.commentedPostIds&&typeof task.commentedPostIds==='object')?task.commentedPostIds:{};
      task.commentProgress=Number(task.commentProgress)||0;
      if(task.assignedPostIds.length < task.commentNeed){
        var have={};
        task.assignedPostIds.forEach(function(id){have[String(id)]=1});
        var extra=pickRandomEligibleFeedPostIds(task.commentNeed);
        extra.forEach(function(id){
          if(task.assignedPostIds.length>=task.commentNeed) return;
          if(have[String(id)]) return;
          have[String(id)]=1;
          task.assignedPostIds.push(String(id));
        });
      }
      var progLabel=commentPostsProgressLabel(task);
      var baseDesc='Enter the feed and comment on 3 random posts. Share what you think about each one.';
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(task.challengeId||COMMENT_POSTS_CHALLENGE_ID):null;
        if(def&&def.desc) baseDesc=def.desc;
      }catch(e){}
      task.desc=baseDesc+' · Progress '+progLabel;
      task.instructions=baseDesc+'\n\nProgress: '+progLabel;
      var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
      persistGameTasksForUser(arr);
      try{syncPendingTaskToServer(task)}catch(e){}
      return task;
    }
    async function userHasDbCommentOnPost(postId, username){
      postId=String(postId||'');
      username=String(username||'').replace(/^@/,'');
      if(!postId||!username) return false;
      var matched=false;
      var authoritative=false;
      function nameHit(u){
        u=String(u||'').replace(/^@/,'');
        if(!u) return false;
        try{if(typeof accountNamesMatch==='function') return accountNamesMatch(u, username)}catch(e){}
        return u.toLowerCase()===username.toLowerCase();
      }
      try{
        var r=await fetch((window.CF_API||CF_API||'')+'/posts/'+encodeURIComponent(postId)+'/comments',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var list=j.comments||j.data||[];
        if(Array.isArray(list)){
          authoritative=true;
          for(var i=0;i<list.length;i++){
            if(nameHit(list[i]&&(list[i].username||list[i].user))){ matched=true; break; }
          }
        }
      }catch(e){}
      if(!matched && sb && !(typeof supabaseLikelyDown==='function' && supabaseLikelyDown())){
        try{
          // comments table has username (not user) — selecting `user` returns 400/42703.
          var res=await sb.from('comments').select('id,username').eq('post_id', postId).limit(200);
          if(res&&res.error && /column .*user/i.test(String(res.error.message||''))){
            res=await sb.from('comments').select('id,username').eq('post_id', postId).limit(200);
          }
          if(res&&!res.error){
            authoritative=true;
            var rows=res.data||[];
            for(var k=0;k<rows.length;k++){
              if(nameHit(rows[k]&&(rows[k].username||rows[k].user))){ matched=true; break; }
            }
          }
        }catch(e2){}
      }
      // Never trust local-only caches for completion — only DB/API evidence.
      return !!(matched && authoritative);
    }
    async function syncCommentPostsLossProgress(task, opts){
      opts=opts||{};
      if(!task||!isCommentPostsLossTask(task)) return task;
      task=ensureCommentPostsAssignment(task);
      if(String(task.status)==='completed') return task;
      var who=String((currentUser&&currentUser.name)||localStorage.getItem('rs_guest_name')||'').replace(/^@/,'');
      if(!who) return task;
      var ids=(task.assignedPostIds||[]).map(String);
      var need=Number(task.commentNeed)||COMMENT_POSTS_NEED;
      var commented={};
      var count=0;
      for(var i=0;i<ids.length;i++){
        var pid=ids[i];
        var ok=false;
        try{ok=await userHasDbCommentOnPost(pid, who)}catch(e){ok=false}
        if(ok){
          commented[pid]=1;
          count++;
        }
      }
      // One valid comment per assigned post — never inflate beyond unique assigned IDs.
      if(count>need) count=need;
      task.commentedPostIds=commented;
      task.commentProgress=count;
      task=ensureCommentPostsAssignment(task);
      if(count>=need && ids.length>0){
        if(String(task.status)!=='completed'){
          completeGameTask(task.id, null);
          try{completeCommentPostsChallenge(task)}catch(eC){}
          toast('Task complete · '+commentPostsProgressLabel(task));
        }else{
          try{completeCommentPostsChallenge(task)}catch(eC2){}
        }
      }else if(opts.toastProgress){
        toast('Progress '+commentPostsProgressLabel(task));
      }
      try{renderCommentPostsLossTaskPanel(task)}catch(e){}
      try{
        if(task.gameId==='roulette'||task.gameId==='dice') renderProgressiveTasks(task.gameId);
      }catch(e2){}
      try{
        if(task.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
      }catch(e3){}
      return findGameTask(task.id)||task;
    }
    function resolveAssignedFeedPost(pid){
      pid=String(pid||'');
      var p=null;
      try{if(typeof findPostAnywhere==='function') p=findPostAnywhere(pid)}catch(e){}
      if(p) return p;
      return {id:pid,user:'?',title:'Post #'+pid,desc:''};
    }
    function renderCommentPostsLossTaskPanel(task){
      if(!task||!isCommentPostsLossTask(task)) return;
      task=ensureCommentPostsAssignment(task);
      var prog=commentPostsProgressLabel(task);
      var ids=task.assignedPostIds||[];
      var doneMap=task.commentedPostIds||{};
      var rows=ids.map(function(pid, idx){
        var p=resolveAssignedFeedPost(pid);
        var done=!!doneMap[String(pid)];
        var title=String(p.title||p.desc||('Post #'+pid)).replace(/\s+/g,' ').trim().slice(0,80);
        var who=String(p.user||p.username||'?').replace(/^@/,'');
        return '<div class="rs-game-card" style="margin-bottom:8px;border-color:'+(done?'rgba(34,197,94,.45)':'rgba(255,106,0,.35)')+'">'
          +'<div style="font-size:11px;font-weight:900;letter-spacing:.08em;color:'+(done?'#4ade80':'#ffb35c')+';margin-bottom:4px">POST '+(idx+1)+' · '+(done?'DONE':'TO COMMENT')+'</div>'
          +'<div style="font-weight:800;margin-bottom:4px">'+esc(title||('Post #'+pid))+'</div>'
          +'<div style="font-size:12px;color:var(--muted);margin-bottom:10px">@'+esc(who)+'</div>'
          +'<button type="button" class="btn '+(done?'btn-secondary':'btn-primary')+'" style="width:100%;min-height:44px;font-weight:900" data-cmt-task-post="'+esc(String(pid))+'">'+(done?'View post':'Comment on this post')+'</button>'
          +'</div>';
      }).join('');
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">LOSS TASK</div>'
        +'<div class="rs-games-title">'+esc(task.title||'Comment on 3 Random Posts')+'</div>'
        +'<div class="rs-games-meta">Progress '+esc(prog)+' · comments verified in database</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:8px">'+esc('Enter the feed and comment on 3 random posts. Share what you think about each one.')+'</div>'
        +'<div style="font-size:22px;font-weight:900;color:#ffb35c">'+esc(prog)+'</div></div>'
        +rows
        +'<div class="rs-game-card">'
        +'<button type="button" class="btn btn-secondary" id="cmt-task-refresh" style="width:100%;margin-bottom:8px;min-height:44px;font-weight:900">Refresh progress</button>'
        +'<button type="button" class="btn btn-ghost" id="cmt-task-feed" style="width:100%;margin-bottom:8px">Open feed</button>'
        +(String(task.status)!=='completed'?'<button type="button" class="btn btn-secondary" id="cmt-task-skip" style="width:100%;margin-bottom:8px;min-height:44px">Skip challenge</button>':'')
        +'<button type="button" class="btn btn-ghost" id="cmt-task-back" style="width:100%">← Back</button></div>';
      try{showPanel('challenges')}catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      Array.prototype.forEach.call(document.querySelectorAll('[data-cmt-task-post]'),function(btn){
        btn.onclick=function(){
          var pid=btn.getAttribute('data-cmt-task-post');
          window.__activeCommentPostsTaskId=task.id;
          try{showPanel('feed')}catch(e){}
          try{openDetail(pid, true)}catch(e2){toast('Open post #'+pid)}
        };
      });
      var ref=document.getElementById('cmt-task-refresh');
      if(ref) ref.onclick=function(){ syncCommentPostsLossProgress(task,{toastProgress:true}); };
      var feedBtn=document.getElementById('cmt-task-feed');
      if(feedBtn) feedBtn.onclick=function(){
        window.__activeCommentPostsTaskId=task.id;
        try{showPanel('feed')}catch(e){}
        toast('Comment on your 3 assigned posts · '+commentPostsProgressLabel(task));
      };
      var skipC=document.getElementById('cmt-task-skip');
      if(skipC) skipC.onclick=function(){ skipGameTask(task.id); try{renderChallengesHub()}catch(e){} };
      var back=document.getElementById('cmt-task-back');
      if(back) back.onclick=function(){
        try{
          if(task.gameId==='roulette'){ openRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
    }
    function openCommentPostsLossTask(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      task=ensureCommentPostsAssignment(task);
      window.__activeGameTaskId=task.id;
      window.__activeCommentPostsTaskId=task.id;
      renderCommentPostsLossTaskPanel(task);
      syncCommentPostsLossProgress(task,{toastProgress:false});
      return true;
    }
    async function onCommentSavedForLossTasks(postId, who){
      postId=String(postId||'');
      if(!postId) return;
      var pending=pendingGameTasks().filter(isCommentPostsLossTask);
      if(!pending.length) return;
      for(var i=0;i<pending.length;i++){
        var t=ensureCommentPostsAssignment(pending[i]);
        var ids=(t.assignedPostIds||[]).map(String);
        if(ids.indexOf(postId)<0) continue;
        // DB is source of truth — re-verify all assigned posts after each save.
        await syncCommentPostsLossProgress(t,{toastProgress:true});
      }
    }
    window.isCommentPostsLossTask=isCommentPostsLossTask;
    window.openCommentPostsLossTask=openCommentPostsLossTask;
    window.commentPostsProgressLabel=commentPostsProgressLabel;
    window.ensureCommentPostsAssignment=ensureCommentPostsAssignment;
    window.syncCommentPostsLossProgress=syncCommentPostsLossProgress;
    window.buildCommentPostsLossTaskOpts=buildCommentPostsLossTaskOpts;
    window.pickRandomEligibleFeedPostIds=pickRandomEligibleFeedPostIds;
    window.onCommentSavedForLossTasks=onCommentSavedForLossTasks;

    // —— Shared loss tasks: Confess something + Answer a humiliating question ——
    var CONFESS_SOMETHING_CHALLENGE_ID='confess_something';
    var HUMILIATING_ANSWER_CHALLENGE_ID='answer_humiliating_question';
    var HUMILIATING_ANSWER_MIN_CHARS=40;
    var RS_HUMILIATING_QUESTIONS=[
      {id:'hum_admit_pathetic', text:'What is the most pathetic thing about you that strangers on this site should know?'},
      {id:'hum_beg_public', text:'Describe how you would beg publicly if someone ordered you to — in detail.'},
      {id:'hum_worst_secret', text:'What humiliating secret would ruin your reputation if it were pinned on the Wall?'},
      {id:'hum_inferior', text:'Why do you feel inferior — and what would you let people do because of it?'},
      {id:'hum_lost_deserve', text:'What does this loss prove you deserve, and how should others treat you for it?'},
      {id:'hum_expose_wish', text:'What part of your life do you secretly want exposed, even though it would humiliate you?'},
      {id:'hum_obey_stranger', text:'What would you obey from a stranger on RuiningSubs that you would never admit offline?'},
      {id:'hum_look_down', text:'Write how you want to be looked down on. Be specific and honest.'},
      {id:'hum_awkward_crush', text:'What is the most awkward crush story you have never told publicly?'},
      {id:'hum_lie_caught', text:'What lie did you tell that still makes you cringe when you remember it?'},
      {id:'hum_social_fail', text:'Describe your most embarrassing social failure in detail.'},
      {id:'hum_family_almost', text:'What almost got discovered by family or coworkers — and how close was it?'},
      {id:'hum_search_history', text:'What search history would humiliate you the most if someone read it aloud?'},
      {id:'hum_money_weak', text:'What money habit or spending weakness would you hate strangers knowing?'},
      {id:'hum_voice_crack', text:'What would you hate saying out loud on camera, and why?'},
      {id:'hum_nickname', text:'What insulting nickname fits you too well — and why does it sting?'},
      {id:'hum_public_panic', text:'Describe a moment you panicked in public and still replay it.'},
      {id:'hum_jealous', text:'Who are you jealous of online, and what does that say about you?'},
      {id:'hum_apology', text:'Write the apology you owe someone but never sent.'},
      {id:'hum_rank_yourself', text:'Rank yourself from 1–10 as a loser and justify the score without flattering yourself.'},
      {id:'hum_first_time', text:'What was the first humiliating thing you ever posted or almost posted online?'},
      {id:'hum_double_life', text:'What double life detail would shock people who know you offline?'},
      {id:'hum_dare_accept', text:'Which dare would you accept even though it terrifies you — and why?'},
      {id:'hum_screen_lock', text:'What is on your phone lock screen / home screen that you hope nobody notices?'},
      {id:'hum_last_message', text:'What is the most embarrassing message you ever sent and immediately regretted?'}
    ];
    function isConfessSomethingLossTask(taskOrCh){
      if(!taskOrCh) return false;
      if(typeof taskOrCh==='string'){
        return taskOrCh===CONFESS_SOMETHING_CHALLENGE_ID||taskOrCh==='defeat_text';
      }
      if(String(taskOrCh.taskKind||'')==='confess') return true;
      var cid=String(taskOrCh.challengeId||taskOrCh.id||'');
      if(cid===CONFESS_SOMETHING_CHALLENGE_ID) return true;
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null;
        if(def&&(def.validate==='confess'||def.proof_type==='confession')&&(cid===CONFESS_SOMETHING_CHALLENGE_ID||def.wall_confessions===true)) return true;
      }catch(e){}
      return false;
    }
    function isHumiliatingAnswerLossTask(taskOrCh){
      if(!taskOrCh) return false;
      if(typeof taskOrCh==='string') return taskOrCh===HUMILIATING_ANSWER_CHALLENGE_ID;
      if(String(taskOrCh.taskKind||'')==='humiliating_answer') return true;
      var cid=String(taskOrCh.challengeId||taskOrCh.id||'');
      if(cid===HUMILIATING_ANSWER_CHALLENGE_ID) return true;
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null;
        if(def&&(def.validate==='humiliating_answer'||def.proof_type==='humiliating_answer')) return true;
      }catch(e){}
      return false;
    }
    function loadRecentHumiliatingQuestionIds(){
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var raw=JSON.parse(localStorage.getItem('rs_hum_q_hist_'+u)||'[]');
        return Array.isArray(raw)?raw.map(String).slice(0,40):[];
      }catch(e){return []}
    }
    function rememberHumiliatingQuestionId(qid){
      qid=String(qid||'');
      if(!qid) return;
      try{
        var u=String((currentUser&&currentUser.name)||'guest').replace(/^@/,'').toLowerCase();
        var hist=loadRecentHumiliatingQuestionIds().filter(function(id){return id!==qid});
        hist.unshift(qid);
        localStorage.setItem('rs_hum_q_hist_'+u, JSON.stringify(hist.slice(0,24)));
      }catch(e){}
    }
    function pickHumiliatingQuestion(sessionId){
      var list=RS_HUMILIATING_QUESTIONS.filter(function(q){return q&&q.text});
      if(!list.length) return {id:'default', text:'What is the most humiliating thing you will admit right now?'};
      var recent=loadRecentHumiliatingQuestionIds();
      var fresh=list.filter(function(q){return recent.indexOf(String(q.id))<0});
      if(!fresh.length) fresh=list.slice();
      // Prefer freshness; still sticky per session so refresh keeps the same question.
      var seed=String((currentUser&&currentUser.name)||'guest')+'|'+(sessionId||'')+'|humiliating';
      var h=0; for(var i=0;i<seed.length;i++) h=(h*31+seed.charCodeAt(i))>>>0;
      var pick=fresh[h%fresh.length]||fresh[0]||list[0];
      try{rememberHumiliatingQuestionId(pick.id)}catch(e){}
      return pick;
    }
    function buildConfessSomethingLossTaskOpts(base, spawnId){
      base=base||{};
      var cid=String(spawnId||CONFESS_SOMETHING_CHALLENGE_ID);
      var def=null;
      try{def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null}catch(e){}
      var title=(def&&def.title)||'Confess something.';
      var desc=(def&&def.desc)||'Publish a confession using Wall → Confessions. Opening the section is not enough — it must be published.';
      return Object.assign({}, base, {
        challengeId:cid,
        title:title,
        desc:desc,
        instructions:desc+'\n\nStatus: waiting for a published confession',
        requireMedia:false,
        taskKind:'confess',
        proof_type:'confession'
      });
    }
    function buildHumiliatingAnswerLossTaskOpts(base, spawnId){
      base=base||{};
      var cid=String(spawnId||HUMILIATING_ANSWER_CHALLENGE_ID);
      var def=null;
      try{def=(typeof getChallengeDef==='function')?getChallengeDef(cid):null}catch(e){}
      var title=(def&&def.title)||'Answer a humiliating question';
      var sessionId=String(base.sessionId||base.playId||'');
      var q=pickHumiliatingQuestion(sessionId||cid);
      var desc=(def&&def.desc)||'Answer the assigned humiliating question in writing. Your answer must be saved before this task completes.';
      return Object.assign({}, base, {
        challengeId:cid,
        title:title,
        desc:desc,
        instructions:desc+'\n\nQuestion: '+q.text,
        requireMedia:false,
        taskKind:'humiliating_answer',
        proof_type:'humiliating_answer',
        questionId:q.id,
        questionText:q.text,
        answerText:'',
        answerSaved:false
      });
    }
    function enrichLossTaskOptsFromSpawn(baseOpts, spawnId){
      baseOpts=baseOpts||{};
      var sid=String(spawnId||baseOpts.challengeId||'');
      if(!sid) return baseOpts;
      try{
        if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask({challengeId:sid})){
          return buildCommentPostsLossTaskOpts(baseOpts, sid);
        }
      }catch(e1){}
      try{
        if(isConfessSomethingLossTask({challengeId:sid}) || sid===CONFESS_SOMETHING_CHALLENGE_ID){
          return buildConfessSomethingLossTaskOpts(baseOpts, sid);
        }
      }catch(e2){}
      try{
        if(isHumiliatingAnswerLossTask({challengeId:sid}) || sid===HUMILIATING_ANSWER_CHALLENGE_ID){
          return buildHumiliatingAnswerLossTaskOpts(baseOpts, sid);
        }
      }catch(e3){}
      try{
        if(isSelfConfirmLossTask({challengeId:sid}) || sid.indexOf('move_')===0 || sid.indexOf('wear_')===0){
          return buildSelfConfirmLossTaskOpts(baseOpts, sid);
        }
      }catch(e4sc){}
      // Confession-style defeat_text still needs no media composer.
      try{
        var def=(typeof getChallengeDef==='function')?getChallengeDef(sid):null;
        if(def&&(def.proof_type==='confession'||def.confession===true||def.validate==='text')){
          baseOpts.requireMedia=false;
          if(def.proof_type) baseOpts.proof_type=def.proof_type;
        }
      }catch(e4){}
      return baseOpts;
    }
    function ensureHumiliatingAnswerAssignment(task){
      if(!task||!isHumiliatingAnswerLossTask(task)) return task;
      task.taskKind='humiliating_answer';
      task.requireMedia=false;
      task.proof_type='humiliating_answer';
      if(!task.questionText){
        var q=pickHumiliatingQuestion(task.sessionId||task.id||'');
        task.questionId=task.questionId||q.id;
        task.questionText=q.text;
      }
      task.answerText=task.answerText?String(task.answerText):'';
      task.answerSaved=!!task.answerSaved;
      var baseDesc='Answer the assigned humiliating question in writing. Your answer must be saved before this task completes.';
      task.desc=baseDesc;
      task.instructions=baseDesc+'\n\nQuestion: '+task.questionText+(task.answerSaved?'\n\nStatus: answer saved':'');
      var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
      persistGameTasksForUser(arr);
      try{syncPendingTaskToServer(task)}catch(e){}
      return task;
    }
    function ensureConfessSomethingAssignment(task){
      if(!task||!isConfessSomethingLossTask(task)) return task;
      task.taskKind='confess';
      task.requireMedia=false;
      task.proof_type='confession';
      if(!task.questionText){
        try{
          var ch={id:task.challengeId||CONFESS_SOMETHING_CHALLENGE_ID,spawn:'defeat'};
          var q=(typeof pickConfessionQuestion==='function')?pickConfessionQuestion(ch,{sessionId:task.sessionId||task.id||'',defeat:true}):null;
          if(q){ task.questionId=q.id; task.questionText=q.text; }
        }catch(e){}
      }
      if(!task.questionText) task.questionText='Confess something embarrassing you have never admitted publicly.';
      var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
      persistGameTasksForUser(arr);
      try{syncPendingTaskToServer(task)}catch(e){}
      return task;
    }
    function renderConfessSomethingLossTaskPanel(task){
      if(!task||!isConfessSomethingLossTask(task)) return;
      task=ensureConfessSomethingAssignment(task);
      var done=String(task.status)==='completed';
      var skipped=String(task.status)==='skipped';
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">LOSS TASK · CONFESSION</div>'
        +'<div class="rs-games-title">'+esc(task.title||'Confess something.')+'</div>'
        +'<div class="rs-games-meta">'+(done?'Completed · published to Confessions':(skipped?'Skipped':'Optional · write your answer and publish'))+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:11px;font-weight:900;letter-spacing:.08em;color:#ffb35c;margin-bottom:6px">YOUR PROMPT</div>'
        +'<div style="font-weight:800;line-height:1.4;margin-bottom:8px">'+esc(task.questionText||'Confess something.')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Your answer publishes automatically to Wall → Confessions. Empty answers are rejected.</div></div>';
      if(done){
        html+='<div class="rs-game-card" style="margin-bottom:10px"><div class="rs-game-ok">✓ PUBLISHED</div></div>';
      }else if(!skipped){
        html+='<div class="rs-game-card" style="margin-bottom:10px">'
          +'<textarea id="confess-task-text" maxlength="4000" placeholder="Write your confession…" style="width:100%;min-height:140px;border-radius:14px;border:1px solid #2a2a32;background:#0c0c10;color:#fff;padding:12px;font-size:15px">'
          +esc(task.answerText||'')+'</textarea>'
          +'<div class="rs-confession-meta" style="margin-top:8px"><span>Publishes to Confessions</span><span id="confess-task-count">0</span></div>'
          +'<button type="button" class="btn btn-primary" id="confess-task-submit" style="width:100%;margin-top:12px;min-height:48px;font-weight:900">Publish confession</button></div>';
      }
      html+='<div class="rs-game-card">'
        +(!done&&!skipped?'<button type="button" class="btn btn-secondary" id="confess-task-skip" style="width:100%;margin-bottom:8px;min-height:44px">Skip challenge</button>':'')
        +'<button type="button" class="btn btn-ghost" id="confess-task-back" style="width:100%">← Back</button></div>'
        +'<div id="confess-task-msg" class="rs-game-result"></div>';
      try{showPanel('challenges')}catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      var ta=document.getElementById('confess-task-text');
      var count=document.getElementById('confess-task-count');
      if(ta&&count){
        var sync=function(){count.textContent=String((ta.value||'').length)};
        ta.addEventListener('input',sync); sync();
      }
      var sub=document.getElementById('confess-task-submit');
      if(sub) sub.onclick=function(){submitConfessSomethingLossTask(task)};
      var skip=document.getElementById('confess-task-skip');
      if(skip) skip.onclick=function(){ skipGameTask(task.id); renderConfessSomethingLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'})); };
      var back=document.getElementById('confess-task-back');
      if(back) back.onclick=function(){
        try{
          if(task.gameId==='roulette'){ openRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
    }
    async function submitConfessSomethingLossTask(task){
      if(!task||!isConfessSomethingLossTask(task)) return false;
      if(String(task.status)==='completed'){toast('Already completed');return true}
      var ta=document.getElementById('confess-task-text');
      var text=String((ta&&ta.value)||task.answerText||'').trim();
      var msg=document.getElementById('confess-task-msg');
      var btn=document.getElementById('confess-task-submit');
      if(text.length<1){ toast('Write something first'); if(msg) msg.innerHTML='<div class="rs-game-fail">Empty answers are not published.</div>'; return false; }
      if(window.__savingConfessTask){toast('Publishing…');return false}
      window.__savingConfessTask=true;
      if(btn){btn.disabled=true;btn.textContent='PUBLISHING…'}
      try{
        task=ensureConfessSomethingAssignment(task);
        var published=await publishTextAsConfession({
          text:text,
          question:task.questionText||'Confess something.',
          minChars:1,
          gameId:task.gameId,
          challengeId:task.challengeId||CONFESS_SOMETHING_CHALLENGE_ID,
          taskId:task.id
        });
        task.answerText=text.slice(0,4000);
        task.postId=String(published.id);
        var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
        persistGameTasksForUser(arr);
        completeGameTask(task.id, published.id);
        try{completeConfessSomethingChallenge(task, published.id)}catch(eC){}
        toast('Confession published · task complete');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ Published to Confessions</div>';
        try{if(typeof showPanel==='function'){/* stay on task UI */}}catch(e){}
        renderConfessSomethingLossTaskPanel(findGameTask(task.id)||task);
        return true;
      }catch(err){
        console.warn(err);
        toast((err&&err.message)||'Could not publish');
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+esc((err&&err.message)||'Publish failed')+'</div>';
        if(btn){btn.disabled=false;btn.textContent='Publish confession'}
        return false;
      }finally{
        window.__savingConfessTask=false;
      }
    }
    function openConfessSomethingLossTask(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      task=ensureConfessSomethingAssignment(task);
      window.__activeGameTaskId=task.id;
      window.__activeConfessTaskId=task.id;
      renderConfessSomethingLossTaskPanel(task);
      return true;
    }
    function renderHumiliatingAnswerLossTaskPanel(task){
      if(!task||!isHumiliatingAnswerLossTask(task)) return;
      task=ensureHumiliatingAnswerAssignment(task);
      var done=String(task.status)==='completed'||!!task.answerSaved;
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">LOSS TASK</div>'
        +'<div class="rs-games-title">'+esc(task.title||'Answer a humiliating question')+'</div>'
        +'<div class="rs-games-meta">'+(done?'Published to Confessions · task complete':'Write your answer — it publishes to Confessions')+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:11px;font-weight:900;letter-spacing:.08em;color:#ffb35c;margin-bottom:6px">YOUR QUESTION</div>'
        +'<div style="font-weight:800;line-height:1.4;margin-bottom:8px">'+esc(task.questionText||'')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Min '+HUMILIATING_ANSWER_MIN_CHARS+' characters · publishes automatically to Confessions</div></div>';
      if(done){
        html+='<div class="rs-game-card" style="margin-bottom:10px"><div class="rs-game-ok">✓ ANSWER SAVED</div>'
          +'<div style="font-size:13px;color:var(--muted);margin-top:8px;white-space:pre-wrap">'+esc(String(task.answerText||'').slice(0,800))+'</div></div>';
      }else{
        html+='<div class="rs-game-card" style="margin-bottom:10px">'
          +'<textarea id="hum-answer-text" maxlength="4000" placeholder="Write your answer…" style="width:100%;min-height:140px;border-radius:14px;border:1px solid #2a2a32;background:#0c0c10;color:#fff;padding:12px;font-size:15px">'
          +esc(task.answerText||'')+'</textarea>'
          +'<div class="rs-confession-meta" style="margin-top:8px"><span>Min '+HUMILIATING_ANSWER_MIN_CHARS+' characters</span><span id="hum-answer-count">0</span></div>'
          +'<button type="button" class="btn btn-primary" id="hum-answer-submit" style="width:100%;margin-top:12px;min-height:48px;font-weight:900">Publish answer to Confessions</button></div>';
      }
      html+='<div class="rs-game-card">'
        +(!done?'<button type="button" class="btn btn-secondary" id="hum-answer-skip" style="width:100%;margin-bottom:8px;min-height:44px">Skip challenge</button>':'')
        +'<button type="button" class="btn btn-ghost" id="hum-answer-back" style="width:100%">← Back</button></div>'
        +'<div id="hum-answer-msg" class="rs-game-result"></div>';
      try{showPanel('challenges')}catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      var ta=document.getElementById('hum-answer-text');
      var count=document.getElementById('hum-answer-count');
      if(ta&&count){
        var sync=function(){count.textContent=String((ta.value||'').length)};
        ta.addEventListener('input',sync); sync();
      }
      var sub=document.getElementById('hum-answer-submit');
      if(sub) sub.onclick=function(){submitHumiliatingAnswer(task)};
      var skipH=document.getElementById('hum-answer-skip');
      if(skipH) skipH.onclick=function(){ skipGameTask(task.id); renderHumiliatingAnswerLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'})); };
      var back=document.getElementById('hum-answer-back');
      if(back) back.onclick=function(){
        try{
          if(task.gameId==='roulette'){ openRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
    }
    function openHumiliatingAnswerLossTask(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      task=ensureHumiliatingAnswerAssignment(task);
      window.__activeGameTaskId=task.id;
      window.__activeHumiliatingTaskId=task.id;
      renderHumiliatingAnswerLossTaskPanel(task);
      return true;
    }
    async function submitHumiliatingAnswer(task){
      if(!task||!isHumiliatingAnswerLossTask(task)) return false;
      if(String(task.status)==='completed'&&task.answerSaved){toast('Already completed');return true}
      var ta=document.getElementById('hum-answer-text');
      var text=String((ta&&ta.value)||task.answerText||'').trim();
      var msg=document.getElementById('hum-answer-msg');
      var btn=document.getElementById('hum-answer-submit');
      if(text.length<HUMILIATING_ANSWER_MIN_CHARS){
        toast('Write at least '+HUMILIATING_ANSWER_MIN_CHARS+' characters');
        if(msg) msg.innerHTML='<div class="rs-game-fail">Write at least '+HUMILIATING_ANSWER_MIN_CHARS+' characters.</div>';
        return false;
      }
      if(window.__savingHumiliatingAnswer){toast('Saving…');return false}
      window.__savingHumiliatingAnswer=true;
      if(btn){btn.disabled=true;btn.textContent='SAVING…'}
      try{
        task=ensureHumiliatingAnswerAssignment(task);
        // Publish to Confessions FIRST — only then mark complete.
        var published=await publishTextAsConfession({
          text:text,
          question:task.questionText||'Humiliating question',
          minChars:HUMILIATING_ANSWER_MIN_CHARS,
          gameId:task.gameId,
          challengeId:task.challengeId||HUMILIATING_ANSWER_CHALLENGE_ID,
          taskId:task.id
        });
        task.answerText=text.slice(0,4000);
        task.answerSaved=true;
        task.postId=String(published.id);
        task.updatedAt=Date.now();
        var arr=listGameTasksForUser().map(function(t){return (t&&t.id===task.id)?task:t});
        persistGameTasksForUser(arr);
        try{syncPendingTaskToServer(task)}catch(eSync){}
        try{
          await apiGamePlay({
            action:'upsert_pending_task',
            user:coinUserId(),
            game:task.gameId||'',
            task:Object.assign({}, task, {answerSaved:true, answerText:task.answerText, postId:task.postId})
          });
        }catch(eApi){}
        completeGameTask(task.id, published.id);
        try{completeHumiliatingAnswerChallenge(task)}catch(eC){}
        toast('Answer published to Confessions · task complete');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ Published to Confessions — task complete</div>';
        try{
          if(task.gameId==='roulette'||task.gameId==='dice') renderProgressiveTasks(task.gameId);
        }catch(eR){}
        try{
          if(task.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        }catch(eT){}
        renderHumiliatingAnswerLossTaskPanel(findGameTask(task.id)||task);
        return true;
      }catch(err){
        console.warn(err);
        toast((err&&err.message)||'Could not save answer');
        if(msg) msg.innerHTML='<div class="rs-game-fail">'+esc((err&&err.message)||'Save failed')+'</div>';
        if(btn){btn.disabled=false;btn.textContent='Submit answer'}
        return false;
      }finally{
        window.__savingHumiliatingAnswer=false;
      }
    }
    function completeHumiliatingAnswerChallenge(task){
      if(!task||!isHumiliatingAnswerLossTask(task)) return false;
      if(!currentUser||!currentUser.name) return false;
      if(task._challengeXpDone) return true;
      var chId=task.challengeId||HUMILIATING_ANSWER_CHALLENGE_ID;
      var ch=getChallengeDef(chId)||{id:chId,title:task.title||'Answer a humiliating question',xp:20};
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
        evidenceStatus:'HUMILIATING_ANSWER',postId:'',sessionId:task.sessionId||(spawnMeta&&spawnMeta.sessionId)||'',
        questionId:task.questionId||'',answerSaved:true
      };
      st.completions[chId]={status:'completed',day:day,xp:awarded,at:Date.now(),postId:''};
      st.stats.completed=(Number(st.stats.completed)||0)+1;
      if(spawnMeta){ try{delete st.spawned[chId]}catch(e){} if(spawnMeta.key) try{delete st.spawned[spawnMeta.key]}catch(e2){} }
      persistChallengeUser(st);
      task._challengeXpDone=true;
      try{pushNotif(currentUser.name,'system','badge',null,'✓ Challenge complete · '+ch.title+(awarded?(' · +'+awarded+' XP'):''))}catch(e){}
      return true;
    }
    function completeConfessSomethingChallenge(task, postId){
      if(!task||!isConfessSomethingLossTask(task)) return false;
      if(!currentUser||!currentUser.name) return false;
      if(task._challengeXpDone && String(task.status)==='completed') return true;
      var chId=task.challengeId||CONFESS_SOMETHING_CHALLENGE_ID;
      var ch=getChallengeDef(chId)||{id:chId,title:task.title||'Confess something.',xp:15};
      var st=challengeUserState();
      var day=rsDayKey();
      var spawnMeta=(st.spawned&&st.spawned[chId])||null;
      var key=challengeCompletedId(chId, day);
      if(spawnMeta&&spawnMeta.sessionId) key=key+'|'+spawnMeta.sessionId;
      else if(task.sessionId) key=key+'|'+task.sessionId;
      if(!(st.completions[key]&&st.completions[key].status==='completed')){
        var awarded=0;
        try{awarded=awardChallengeXp(ch)}catch(e){awarded=0}
        st.completions[key]={
          status:'completed',day:day,xp:awarded,at:Date.now(),challengeId:chId,
          evidenceStatus:'CONFESSION_PUBLISHED',postId:String(postId||''),sessionId:task.sessionId||(spawnMeta&&spawnMeta.sessionId)||''
        };
        st.completions[chId]={status:'completed',day:day,xp:awarded,at:Date.now(),postId:String(postId||'')};
        st.stats.completed=(Number(st.stats.completed)||0)+1;
        if(spawnMeta){ try{delete st.spawned[chId]}catch(e){} if(spawnMeta.key) try{delete st.spawned[spawnMeta.key]}catch(e2){} }
        persistChallengeUser(st);
        try{pushNotif(currentUser.name,'system','badge',null,'✓ Challenge complete · '+ch.title+(awarded?(' · +'+awarded+' XP'):''))}catch(e){}
      }
      task._challengeXpDone=true;
      return true;
    }
    function onConfessionPublishedForLossTasks(postId){
      postId=String(postId||'');
      if(!postId) return;
      // Only confess_something (taskKind confess) — never mark complete just for browsing Wall.
      var pending=pendingGameTasks().filter(function(t){
        if(!t||String(t.status)==='completed') return false;
        if(String(t.taskKind||'')==='confess') return true;
        return String(t.challengeId||'')===CONFESS_SOMETHING_CHALLENGE_ID;
      });
      // Also honor explicitly marked active confess task (user opened from task UI).
      var activeId=window.__activeConfessTaskId||window.__pendingConfessTaskId||'';
      try{
        if(!activeId){
          var raw=JSON.parse(localStorage.getItem('rs_active_confess_task')||'null');
          if(raw&&raw.id) activeId=raw.id;
        }
      }catch(e){}
      if(activeId){
        var active=findGameTask(activeId);
        if(active && pending.indexOf(active)<0) pending.push(active);
      }
      if(!pending.length) return;
      pending.forEach(function(t){
        if(!t||String(t.status)==='completed') return;
        try{completeGameTask(t.id, postId)}catch(eC){}
        try{completeConfessSomethingChallenge(t, postId)}catch(eX){}
        try{
          if(t.gameId==='roulette'||t.gameId==='dice') renderProgressiveTasks(t.gameId);
        }catch(eR){}
        try{
          if(t.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        }catch(eT){}
      });
      window.__activeConfessTaskId=null;
      window.__pendingConfessTaskId=null;
      try{localStorage.removeItem('rs_active_confess_task')}catch(e2){}
      toast('Confession published · task complete');
    }
    window.isConfessSomethingLossTask=isConfessSomethingLossTask;
    window.isHumiliatingAnswerLossTask=isHumiliatingAnswerLossTask;
    window.buildConfessSomethingLossTaskOpts=buildConfessSomethingLossTaskOpts;
    window.buildHumiliatingAnswerLossTaskOpts=buildHumiliatingAnswerLossTaskOpts;
    window.enrichLossTaskOptsFromSpawn=enrichLossTaskOptsFromSpawn;
    window.openConfessSomethingLossTask=openConfessSomethingLossTask;
    window.openHumiliatingAnswerLossTask=openHumiliatingAnswerLossTask;
    window.submitHumiliatingAnswer=submitHumiliatingAnswer;
    window.onConfessionPublishedForLossTasks=onConfessionPublishedForLossTasks;
    window.pickHumiliatingQuestion=pickHumiliatingQuestion;
    window.loadRecentHumiliatingQuestionIds=loadRecentHumiliatingQuestionIds;
    window.rememberHumiliatingQuestionId=rememberHumiliatingQuestionId;
    window.RS_HUMILIATING_QUESTIONS=RS_HUMILIATING_QUESTIONS;
    window.CONFESS_SOMETHING_CHALLENGE_ID=CONFESS_SOMETHING_CHALLENGE_ID;
    window.HUMILIATING_ANSWER_CHALLENGE_ID=HUMILIATING_ANSWER_CHALLENGE_ID;

    // —— Expandable catalog tasks + points (Coins stay separate) ——
    async function publishTextAsConfession(opts){
      opts=opts||{};
      var question=String(opts.question||'').trim();
      var minChars=Math.max(1, Number(opts.minChars)||1);
      var validated=typeof validateConfessionText==='function'
        ? validateConfessionText(opts.text||'',{minChars:minChars})
        : {ok:!!String(opts.text||'').trim(), text:String(opts.text||'').trim(), reason:'Write something first'};
      if(!validated.ok) throw new Error(validated.reason||'Invalid confession');
      var text=validated.text;
      // Prevent empty / duplicate rapid submits.
      var dupKey=String((currentUser&&currentUser.name)||'')+'|'+text.slice(0,120)+'|'+question.slice(0,60);
      if(window.__lastConfessionDupKey===dupKey && (Date.now()-(window.__lastConfessionDupAt||0))<8000){
        throw new Error('Duplicate submission blocked');
      }
      var rate=typeof confessionRateGuard==='function'?confessionRateGuard():{ok:true};
      if(rate&&rate.ok===false) throw new Error(rate.reason||'Too many confessions');
      try{
        if(typeof ensureConfessionPublisherIdentity==='function') await ensureConfessionPublisherIdentity();
        else if(typeof ensureAnonIdentity==='function') await ensureAnonIdentity(false);
      }catch(e){}
      if(!currentUser||!currentUser.name) throw new Error('Identity not ready');
      var title=question?('Confession · '+question).slice(0,90):'';
      var delTier='deletable';
      try{delTier=normalizeDeletionTier(selectedDeletionTier)||'deletable'}catch(e){}
      var tags=['normal_feed','confession','confessions','wall_text','confession_post','status','exposed'];
      if(opts.gameId) tags.push('game_origin:'+String(opts.gameId));
      if(opts.challengeId) tags.push('challenge_id:'+String(opts.challengeId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,48));
      if(opts.taskId) tags.push('game_task:'+String(opts.taskId).replace(/[^a-zA-Z0-9_\-]/g,'').slice(0,40));
      try{
        var acct=(typeof isAnonymousAccount==='function'&&isAnonymousAccount())?'account:anonymous':'account:registered';
        tags.push(acct);
      }catch(eAc){}
      try{
        var perm=(typeof getPermanentAccountId==='function'?getPermanentAccountId():'')||'';
        if(perm) tags.push('uid:'+String(perm).slice(0,64));
      }catch(eUid){}
      try{tags=withDeletionTierTag(tags, delTier)}catch(eT){}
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
      var cfRes=null;
      try{cfRes=await createCfPost(payload)}catch(e){cfRes=null}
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
      if(!row||!row.id) throw new Error('Confession did not save');
      window.__lastConfessionDupKey=dupKey;
      window.__lastConfessionDupAt=Date.now();
      try{if(typeof bumpConfessionRate==='function'&&rate&&rate.ok) bumpConfessionRate(rate)}catch(eRate){}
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
        deletionTier:delTier,freeDeletionEnabled:true,free_deletion_enabled:true
      };
      try{
        posts=(posts||[]).filter(function(p){return String(p.id)!==String(local.id)});
        posts.unshift(local);
        normalFeedPosts=(normalFeedPosts||[]).filter(function(p){return String(p.id)!==String(local.id)});
        normalFeedPosts.unshift(local);
        try{writePostCache('rs_wall_cache', normalFeedPosts)}catch(eW){}
        try{writePostCache('rs_home_cache', posts)}catch(eH){}
      }catch(eN){}
      return {ok:true, post:local, id:row.id};
    }
    window.publishTextAsConfession=publishTextAsConfession;

    function renderSelfConfirmLossTaskPanel(task){
      if(!task||!isSelfConfirmLossTask(task)) return;
      var done=String(task.status)==='completed';
      var skipped=String(task.status)==='skipped';
      var cat=String(task.category||'');
      if(!cat){
        if(String(task.challengeId||'').indexOf('move_')===0) cat='movement';
        else if(String(task.challengeId||'').indexOf('wear_')===0) cat='clothing';
        else cat='optional';
      }
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">LOSS TASK · '+esc(String(cat).toUpperCase())+'</div>'
        +'<div class="rs-games-title">'+esc(task.title||'Optional challenge')+'</div>'
        +'<div class="rs-games-meta">'+(done?'Completed':(skipped?'Skipped':'Optional entertainment — skip anytime'))+'</div></div>'
        +'<div class="rs-game-card" style="margin-bottom:10px">'
        +'<div style="font-size:13px;color:var(--muted);line-height:1.45;margin-bottom:8px">'+esc(task.desc||task.instructions||'')+'</div>'
        +'<div style="font-size:12px;color:var(--muted)">Safe · legal · respectful. No forced undressing, no dangerous behavior, no harassment.</div></div>';
      if(done) html+='<div class="rs-game-card" style="margin-bottom:10px"><div class="rs-game-ok">✓ COMPLETED</div></div>';
      else if(!skipped){
        html+='<div class="rs-game-card" style="margin-bottom:10px">'
          +'<button type="button" class="btn btn-primary" id="self-confirm-done" style="width:100%;min-height:48px;font-weight:900;margin-bottom:8px">I did it</button>'
          +'<button type="button" class="btn btn-secondary" id="self-confirm-skip" style="width:100%;min-height:44px">Skip challenge</button></div>';
      }
      html+='<div class="rs-game-card"><button type="button" class="btn btn-ghost" id="self-confirm-back" style="width:100%">← Back</button></div>';
      try{showPanel('challenges')}catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      var doneBtn=document.getElementById('self-confirm-done');
      if(doneBtn) doneBtn.onclick=function(){
        // Never allow PIN / media-proof rewards through the self-confirm shortcut.
        if(isPinPublicationTask(task) || (task.requireMedia!==false && !(typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(task)))){
          toast('This reward needs publication proof — open Publish instead');
          try{openGameTaskPublish(task)}catch(eOpen){}
          return;
        }
        if(!(typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(task))){
          toast('This challenge requires proof — use Post proof');
          try{openGameTaskPublish(task)}catch(eOpen2){}
          return;
        }
        var done=completeGameTask(task.id, null);
        if(!done) return;
        toast('Challenge completed');
        try{
          if(task.gameId==='roulette'||task.gameId==='dice') renderProgressiveTasks(task.gameId);
          if(task.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        }catch(e){}
        renderSelfConfirmLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'completed'}));
      };
      var skipBtn=document.getElementById('self-confirm-skip');
      if(skipBtn) skipBtn.onclick=function(){
        skipGameTask(task.id);
        renderSelfConfirmLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'}));
      };
      var back=document.getElementById('self-confirm-back');
      if(back) back.onclick=function(){
        try{
          if(task.gameId==='roulette'){ openRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
    }
    function openSelfConfirmLossTask(taskOrId){
      var task=typeof taskOrId==='object'&&taskOrId?taskOrId:findGameTask(taskOrId);
      if(!task){toast('Task not found');return false}
      try{if(typeof ensureAnonIdentity==='function') ensureAnonIdentity(false)}catch(e){}
      if(!currentUser||!currentUser.name){toast('Identity not ready — reload and try again');return false}
      acceptGameTask(task.id);
      window.__activeGameTaskId=task.id;
      renderSelfConfirmLossTaskPanel(task);
      return true;
    }
    window.isSelfConfirmLossTask=isSelfConfirmLossTask;
    window.buildSelfConfirmLossTaskOpts=buildSelfConfirmLossTaskOpts;
    window.openSelfConfirmLossTask=openSelfConfirmLossTask;
    window.skipGameTask=skipGameTask;

    var RS_TASK_CATALOG_SEED=[
      {id:'pub_wall_photo',active:false,name:'Upload to the Wall',description:'Publish one clear photo on the Wall with a short caption.',requirements:'Photo post on Wall',game:'all',category:'publication',difficulty:'easy',points:15,proof_type:'wall_post'},
      {id:'pub_share_x',name:'Share a public link on X',description:'Publish a post, then share its public link on Twitter/X.',requirements:'Public URL + X share link',game:'all',category:'publication',difficulty:'medium',points:40,proof_type:'link'},
      {id:'pub_share_profile',name:'Share your profile',description:'Share your Ruining Subs profile on social media.',requirements:'Screenshot or link of the share',game:'all',category:'publication',difficulty:'easy',points:25,proof_type:'link'},
      {id:'pub_video_challenge',active:false,name:'Publish a challenge video',description:'Record yourself completing a challenge and publish the video.',requirements:'Video post with challenge named',game:'all',category:'publication',difficulty:'hard',points:60,proof_type:'video'},
      {id:'pub_invite_user',name:'Invite another user',description:'Invite another person to join and participate.',requirements:'Invite proof for admin verify',game:'all',category:'publication',difficulty:'medium',points:35,proof_type:'admin_verify'},
      {id:'pose_specific',active:false,name:'Complete a specific pose',description:'Hold the designated pose clearly for the camera.',requirements:'One clear pose photo',game:'dice',category:'pose',difficulty:'easy',points:20,proof_type:'photo'},
      {id:'pose_three_angles',active:false,name:'Three angles',description:'Take three photographs from different angles of the same pose.',requirements:'Three photos · different angles',game:'dice',category:'pose',difficulty:'medium',points:35,proof_type:'photo'},
      {id:'pose_recreate_dice',active:false,name:'Recreate the dice pose',description:'Recreate Wear + Pose from Exposure Dice and publish proof.',requirements:'Photo matching dice result',game:'dice',category:'pose',difficulty:'medium',points:30,proof_type:'wall_post'},
      {id:'pose_wall_proof',active:false,name:'Photographic proof on the Wall',description:'Publish photographic proof of your pose challenge on the Wall.',requirements:'Wall photo post',game:'dice',category:'pose',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'pose_mirror',active:false,name:'Mirror inspection',description:'Mirror selfie holding inspection pose — hands behind head.',requirements:'Mirror photo',game:'dice',category:'pose',difficulty:'easy',points:18,proof_type:'photo'},
      {id:'obey_instruction',active:false,name:'Follow a specific instruction',description:'Follow the written instruction exactly and submit proof.',requirements:'Photo or video matching instruction',game:'roulette',category:'obedience',difficulty:'medium',points:30,proof_type:'photo'},
      {id:'obey_designated',name:'Complete a designated challenge',description:'Complete the challenge landed on the wheel and publish proof.',requirements:'Proof matching roulette task',game:'roulette',category:'obedience',difficulty:'medium',points:35,proof_type:'wall_post'},
      {id:'obey_record',active:false,name:'Record yourself completing a challenge',description:'Record a short video completing a designated challenge.',requirements:'Video ≤ 60s',game:'roulette',category:'obedience',difficulty:'hard',points:55,proof_type:'video'},
      {id:'obey_publish_proof',active:false,name:'Publish proof of completion',description:'Publish proof that you completed your accepted challenge.',requirements:'Wall post with proof media',game:'roulette',category:'obedience',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'obey_written_apology',active:false,name:'Written apology on camera',description:'Write RUINED on paper, hold it on camera, and publish.',requirements:'Photo with handwritten RUINED',game:'roulette',category:'obedience',difficulty:'easy',points:22,proof_type:'photo'},
      {id:'ttt_defeat_photo',active:false,name:'Defeat photo',description:'After a Triki loss, publish a clear defeat photo on the Wall.',requirements:'Photo proof · mention defeat',game:'tic_tac_toe',category:'defeat',difficulty:'easy',points:20,proof_type:'wall_post'},
      {id:'ttt_defeat_video',active:false,name:'Defeat video',description:'Record a short apology/defeat video after losing Triki.',requirements:'Video ≤ 45s',game:'tic_tac_toe',category:'defeat',difficulty:'medium',points:40,proof_type:'video'},
      {id:'ttt_three_wins_boast',name:'Three-win boast',description:'If you win a 3-game Triki session, publish a victory boast post.',requirements:'Wall post celebrating 3 wins',game:'tic_tac_toe',category:'victory',difficulty:'medium',points:45,proof_type:'wall_post'},
      {id:'ttt_kneel_photo',active:false,name:'Kneel after defeat',description:'Kneeling photo after a Triki loss — hands on thighs.',requirements:'Kneeling photo',game:'tic_tac_toe',category:'defeat',difficulty:'easy',points:25,proof_type:'photo'},
      {id:'prog_daily_wall',name:'Daily Wall proof',description:'Publish one proof post on the Wall today.',requirements:'One Wall post today',game:'all',category:'progressive',difficulty:'easy',points:12,proof_type:'wall_post'},
      {id:'prog_week_streak',name:'Three proofs in a week',description:'Complete three proof posts within seven days.',requirements:'Admin verify streak',game:'all',category:'progressive',difficulty:'hard',points:80,proof_type:'admin_verify'},
      {id:'prog_public_caption',name:'Public exposure caption',description:'Publish a post with an exposure caption naming Ruining Subs.',requirements:'Caption includes ruiningsubs',game:'all',category:'progressive',difficulty:'medium',points:28,proof_type:'wall_post'},
      {id:'prog_video_hold',active:false,name:'Hold and count',description:'Hold a pose and count out loud to 15 on video, then publish.',requirements:'Video with audible count',game:'dice',category:'progressive',difficulty:'medium',points:38,proof_type:'video'},
      {id:'prog_multi_game',name:'Cross-game proof',description:'Complete one proof from Roulette and one from Dice (any order).',requirements:'Two proofs · admin verify',game:'all',category:'progressive',difficulty:'hard',points:70,proof_type:'admin_verify'},
      {id:'soc_comment_support',name:'Comment on a Wall post',description:'Leave a comment on another user\'s Wall post.',requirements:'Link or screenshot of comment',game:'all',category:'social',difficulty:'easy',points:10,proof_type:'link'},
      {id:'soc_feature_request',name:'Nominate for spotlight',description:'Nominate another post for spotlight (admin reviews).',requirements:'Post ID + reason',game:'all',category:'social',difficulty:'easy',points:15,proof_type:'admin_verify'},
      {id:'comment_on_3_random_posts',name:'Comment on 3 Random Posts',description:'Enter the feed and comment on 3 random posts. Share what you think about each one.',requirements:'One valid comment on each of 3 assigned posts (DB verified)',game:'all',category:'social',difficulty:'easy',points:20,proof_type:'comment_posts'},
      {id:'confess_something',name:'Confess something.',description:'Write your confession in the task UI. It publishes automatically to Wall → Confessions.',requirements:'Successfully published confession post',game:'all',category:'confession',difficulty:'easy',points:15,proof_type:'confession'},
      {id:'answer_humiliating_question',name:'Answer a humiliating question',description:'Answer the randomly assigned question. The answer publishes automatically to Confessions.',requirements:'Published confession answer',game:'all',category:'obedience',difficulty:'medium',points:20,proof_type:'humiliating_answer'},
      {id:'move_living_room',name:'Go to the living room',description:'Go to the living room or main shared space. Optional — skip anytime.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_bedroom',name:'Go to your bedroom',description:'Go to your bedroom. Optional entertainment challenge.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_bathroom',name:'Go to the bathroom',description:'Go to the bathroom (private). Optional.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_another_room',name:'Move to another room',description:'Move to another room. Optional.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_elsewhere',name:'Go somewhere different',description:'Go somewhere different from where you are sitting.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'move_step_outside',name:'Step outside for a moment',description:'Step outside somewhere safe and legal. No trespassing.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:12,proof_type:'self_confirm'},
      {id:'move_short_walk',name:'Take a short walk',description:'Take a short walk somewhere safe and respectful.',requirements:'Self-confirm or skip',game:'all',category:'movement',difficulty:'easy',points:12,proof_type:'self_confirm'},
      {id:'wear_change_shirt',name:'Change your shirt',description:'Change your shirt. Optional — skip anytime.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'wear_different_outfit',name:'Put on a different outfit',description:'Put on a different outfit. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:12,proof_type:'self_confirm'},
      {id:'wear_unusual_look',name:'Wear something unusual',description:'Wear something you normally would not choose. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'medium',points:15,proof_type:'self_confirm'},
      {id:'wear_change_combo',name:'Change your outfit combination',description:'Change your outfit combination. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'},
      {id:'wear_remove_accessory',name:'Remove an optional accessory',description:'Remove an optional accessory. Optional.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:8,proof_type:'self_confirm'},
      {id:'wear_new_look',name:'Choose a different look',description:'Choose a different look. Optional entertainment.',requirements:'Self-confirm or skip',game:'all',category:'clothing',difficulty:'easy',points:10,proof_type:'self_confirm'}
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
    /* —— Games 2.0: server XP daily tasks + Redeem XP (PIN / PRINT IN PUBLIC) —— */
    var __rsGames2Cache=null;
    var __rsGames2Busy={};
    async function apiGameXp(payload){
      payload=payload||{};
      try{if(!payload.user) payload.user=typeof coinUserId==='function'?coinUserId():((currentUser&&currentUser.name)||'')}catch(e){}
      try{
        if(sb&&sb.auth&&!payload.user_id){
          var sess=null;
          try{sess=(await sb.auth.getSession()).data.session}catch(eS){}
          if(sess&&sess.user) payload.user_id=sess.user.id;
        }
      }catch(e){}
      var headers={'Content-Type':'application/json'};
      try{if(payload.admin_token) headers.Authorization='Bearer '+payload.admin_token}catch(eH){}
      // Authorization from session for XP — server rejects anon + username spoofing.
      try{
        if(!headers.Authorization && sb && sb.auth){
          var sessXp=null;
          try{sessXp=(await sb.auth.getSession()).data.session}catch(eSess){}
          if(sessXp && sessXp.access_token){
            headers.Authorization='Bearer '+sessXp.access_token;
            if(!payload.user_id && sessXp.user) payload.user_id=sessXp.user.id;
          }
        }
      }catch(eAuthHdr){}
      var r=await fetch('/api/game-xp',{method:'POST',headers:headers,credentials:'include',body:JSON.stringify(payload),cache:'no-store'});
      return await r.json().catch(function(){return{ok:false}});
    }
    window.apiGameXp=apiGameXp;
    function reportDailyActivity(activity, refId, meta){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()||!currentUser||!currentUser.name) return Promise.resolve(null);
        activity=String(activity||'');
        refId=String(refId||'');
        if(!activity||!refId) return Promise.resolve(null);
        var key=activity+'|'+refId;
        if(__rsGames2Busy[key]) return Promise.resolve(null);
        __rsGames2Busy[key]=1;
        return apiGameXp({action:'report_activity',activity:activity,ref_id:refId,meta:meta||{}}).then(function(j){
          delete __rsGames2Busy[key];
          if(j&&j.ok){
            __rsGames2Cache=Object.assign(__rsGames2Cache||{},{xp:j.balance!=null?j.balance:null,tasks:j.tasks,day_key:j.day_key,resets_in_ms:j.resets_in_ms,_at:Date.now()});
            var awarded=j.awarded&&j.awarded.length;
            if(awarded){
              try{
                var gained=j.awarded.reduce(function(s,a){return s+(Number(a.xp)||0)},0);
                if(gained>0){
                  try{if((Number(j.balance)||0)>getUserXp()) setUserXp(Number(j.balance))}catch(eX){}
                  toast('+'+gained+' XP · daily task');
                }
              }catch(eT){}
            }
            // Repaint hub on progress too (not only on XP award) so bars stay live.
            var progressed=!!(j.updated&&j.updated.some(function(u){return u&&!u.duplicate_ref}));
            if(awarded||progressed){
              try{if(typeof renderChallengesHub==='function'&&__rsChallengeView==='hub') renderChallengesHub()}catch(eR){}
            }
          }
          return j;
        }).catch(function(){delete __rsGames2Busy[key];return null});
      }catch(e){return Promise.resolve(null)}
    }
    window.reportDailyActivity=reportDailyActivity;
    async function loadGames2Status(force){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()) return null;
        if(!force && __rsGames2Cache && (Date.now()-(__rsGames2Cache._at||0))<20000) return __rsGames2Cache;
        var j=await apiGameXp({action:'status'});
        if(j&&j.ok){
          j._at=Date.now();
          __rsGames2Cache=j;
          try{if((Number(j.xp)||0)>getUserXp()) setUserXp(Number(j.xp)||0)}catch(e){}
          return j;
        }
      }catch(e){}
      return __rsGames2Cache;
    }
    window.loadGames2Status=loadGames2Status;
    function fmtGames2Reset(ms){
      ms=Math.max(0,Number(ms)||0);
      var sec=Math.floor(ms/1000);
      var h=Math.floor(sec/3600), m=Math.floor((sec%3600)/60), s=sec%60;
      return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
    }
    function games2NotifsHtml(list){
      list=(list||[]).filter(function(n){return n&&!n.seen}).slice(0,4);
      if(!list.length) return '';
      var html='<div class="rs-g2-notifs">';
      list.forEach(function(n){
        html+='<div class="rs-g2-notif" data-nid="'+esc(n.id)+'">';
        html+='<div class="rs-g2-notif-title">'+esc(n.title||'Notification')+'</div>';
        html+='<div class="rs-g2-notif-body">'+esc(n.body||'')+'</div>';
        if(n.status) html+='<div class="rs-g2-notif-status">'+esc(String(n.status).toUpperCase())+'</div>';
        if(n.cta==='redeem_pin') html+='<button type="button" class="btn rs-game-btn" data-g2-redeem="pin">Request PIN</button>';
        if(n.cta==='redeem_print_in_public') html+='<button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">Request PRINT IN PUBLIC</button>';
        html+='</div>';
      });
      return html+'</div>';
    }
    function games2DailyTasksHtml(st){
      var tasks=(st&&st.tasks)||[];
      var html='<div id="rs-g2-daily" class="rs-g2-section"><div class="rs-g2-sec-kicker">DAILY XP TASKS</div>';
      html+='<div class="rs-g2-sec-sub">Auto-verified from real activity · resets '+esc(fmtGames2Reset(st&&st.resets_in_ms))+' (America/Bogota)</div>';
      if(!tasks.length){html+='<div class="rs-game-card"><div class="rs-game-desc">Loading daily tasks…</div></div></div>';return html}
      tasks.forEach(function(t){
        var pct=Math.round(100*Math.min(1,(Number(t.progress_count)||0)/Math.max(1,Number(t.target_count)||1)));
        html+='<div class="rs-game-card rs-g2-task'+(t.completed?' is-done':'')+'">';
        html+='<div class="rs-game-cat">'+esc(String(t.category||'task').toUpperCase())+(t.bonus?' · BONUS':'')+(t.completed?' · DONE':'')+'</div>';
        html+='<div class="rs-game-name">'+esc(t.name||t.id)+'</div>';
        html+='<div class="rs-game-desc">'+esc(t.description||'')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+pct+'%"></i></div>';
        html+='<div class="rs-game-foot"><span class="rs-game-xp">'+(t.completed?('✓ +'+(t.xp_awarded||t.xp_reward)+' XP'):((t.progress_count||0)+'/'+t.target_count+' · +'+t.xp_reward+' XP'))+'</span></div></div>';
      });
      return html+'</div>';
    }
    function games2PendingTasksHtml(){
      var pend=[];
      try{pend=pendingGameTasks()||[]}catch(e){pend=[]}
      try{
        Promise.resolve(pullPendingTasksFromServer()).then(function(merged){
          try{
            if(merged && merged.length && typeof renderChallengesHub==='function'){
              var after=pendingGameTasks();
              if(after.length!==pend.length) renderChallengesHub();
            }
          }catch(eRedraw){}
        }).catch(function(){});
      }catch(ePull){}
      if(!pend.length) return '';
      function pendStatusRank(task){
        var s=String((task&&task.status)||'assigned').toLowerCase();
        if(s==='accepted'||s==='active'||s==='in_progress') return 0;
        if(s==='assigned'||s==='pending') return 1;
        if(s==='completed'||s==='done') return 3;
        if(s==='expired'||s==='failed') return 4;
        return 2;
      }
      var groups={roulette:[],dice:[],tic_tac_toe:[],other:[]};
      pend.forEach(function(task){
        var gid=String(task.gameId||task.badge||'other');
        if(gid==='roulette') groups.roulette.push(task);
        else if(gid==='dice') groups.dice.push(task);
        else if(gid==='tic_tac_toe'||gid==='triki'||gid==='ttt') groups.tic_tac_toe.push(task);
        else groups.other.push(task);
      });
      Object.keys(groups).forEach(function(k){
        groups[k].sort(function(a,b){return pendStatusRank(a)-pendStatusRank(b)});
      });
      var capHub=pend.length+'/'+PROGRESSIVE_TASK_MAX;
      var html='<div id="rs-g2-pending" class="rs-g2-section"><div class="rs-g2-sec-kicker">PENDING GAME TASKS · '+esc(capHub)+'</div>';
      html+='<div class="rs-g2-sec-sub">Grouped by game · active first · expand a group to act · delete frees one slot</div>';
      if(pend.length>=PROGRESSIVE_TASK_MAX){
        html+='<div style="font-size:12px;color:#fca5a5;line-height:1.4;margin:0 0 10px">Capacity full ('+esc(capHub)+'). Complete or delete a pending task before receiving another mission.</div>';
      }
      [
        {key:'roulette',label:'RUIN ROULETTE',tone:'#fb7185'},
        {key:'dice',label:'DADOS DE EXPOSICIÓN',tone:'#60a5fa'},
        {key:'tic_tac_toe',label:'TRIKI',tone:'#34d399'},
        {key:'other',label:'OTHER',tone:'#fbbf24'}
      ].forEach(function(g){
        var list=groups[g.key]||[];
        if(!list.length) return;
        var open=!!(window.__rsPendOpen&&window.__rsPendOpen[g.key]);
        var counts={active:0,pending:0,done:0,expired:0};
        list.forEach(function(t){
          var r=pendStatusRank(t);
          if(r===0) counts.active++;
          else if(r===3) counts.done++;
          else if(r===4) counts.expired++;
          else counts.pending++;
        });
        html+='<details class="rs-pend-group" data-pend-group="'+esc(g.key)+'"'+(open?' open':'')+'>';
        html+='<summary style="border-color:'+g.tone+'33"><span style="color:'+g.tone+'">'+esc(g.label)+'</span><span>'+list.length+' · A'+counts.active+'/P'+counts.pending+'/D'+counts.done+'/E'+counts.expired+'</span></summary>';
        list.slice(0,20).forEach(function(task){
          var badge=RS_GAME_BADGES[task.badge]||RS_GAME_BADGES[task.gameId]||RS_GAME_BADGES.challenges;
          var isPin=isPinPublicationTask(task);
          var isCmt=typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask(task);
          var isConfess=typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(task);
          var isHum=typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(task);
          var isSelf=typeof isSelfConfirmLossTask==='function'&&isSelfConfirmLossTask(task);
          try{if(isCmt) task=ensureCommentPostsAssignment(task)||task}catch(eEnsP){}
          try{if(isHum) task=ensureHumiliatingAnswerAssignment(task)||task}catch(eEnsH){}
          var stRaw=String(task.status||'assigned').toLowerCase();
          var stLabel=isPin?'PIN A NEW PUBLICATION':progressiveStatusLabel(task.status||'assigned', task);
          var cta=isPin?'PUBLISH &amp; PIN':(isCmt?('OPEN · '+commentPostsProgressLabel(task)):(isConfess?'WRITE CONFESSION':(isHum?'ANSWER QUESTION':(isSelf?'OPEN · OPTIONAL':(task.status==='accepted'?'PUBLISH PROOF':'ACCEPT &amp; FULFILL')))));
          var canDelete=stRaw!=='completed' && stRaw!=='deleted' && stRaw!=='done';
          html+='<div class="rs-game-card rs-pend-card st-'+esc(stRaw)+(isPin?' is-pin-reward':'')+'">';
          html+='<div class="rs-game-cat">'+(badge?badge.label:'TASK')+' · '+esc(stLabel)+'</div>';
          html+='<div class="rs-game-name">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Game task'))+'</div>';
          html+='<div class="rs-game-desc">'+esc(isPin?pinPublicationPublicCopy():sanitizeTaskPublicText(task.desc||task.instructions||'').slice(0,160))+'</div>';
          html+='<div class="rs-game-foot" style="flex-wrap:wrap;gap:8px"><span class="rs-game-xp">'+esc(stRaw.toUpperCase())+'</span>';
          html+='<button type="button" class="btn rs-game-btn" data-open-task="'+esc(task.id)+'">'+cta+'</button>';
          if(canDelete) html+='<button type="button" class="btn btn-danger btn-sm" data-del-pending-task="'+esc(task.id)+'" style="font-weight:900">DELETE</button>';
          html+='</div></div>';
        });
        html+='</details>';
      });
      return html+'</div>';
    }
    function games2RedeemHtml(st, opts){
      opts=opts||{};
      var registered=!!opts.registered;
      var rewards=(st&&st.rewards)||[];
      var html='<div id="rs-g2-redeem" class="rs-g2-section"><div class="rs-g2-sec-kicker">XP REWARDS</div>';
      html+='<div class="rs-g2-sec-sub">500 XP — PIN · 3,000 XP — PRINT IN PUBLIC</div>';
      if(!registered){
        html+='<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">📌 REWARD</div><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Pin one eligible post. Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="pin">REDEEM</button></div></div>';
        html+='<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">📣 REWARD</div><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Submit one eligible post for Print in Public (admin review). Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">REDEEM</button></div></div>';
        html+='<div class="rs-g2-missing">Sign in with a registered account to redeem XP. Guest / anonymous sessions cannot redeem.</div></div>';
        return html;
      }
      if(!rewards.length){
        html+='<div class="rs-game-card rs-g2-reward" data-reward="pin"><div class="rs-game-cat">📌 REWARD</div><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Redeem 500 XP to pin one eligible post.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="pin">REDEEM</button></div></div>';
        html+='<div class="rs-game-card rs-g2-reward" data-reward="print_in_public"><div class="rs-game-cat">📣 REWARD</div><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Redeem 3,000 XP to submit one eligible post for Print in Public (admin review).</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">REDEEM</button></div></div></div>';
        return html;
      }
      rewards.forEach(function(r){
        var icon=r.kind==='pin'?'📌':'📣';
        html+='<div class="rs-game-card rs-g2-reward" data-reward="'+esc(r.id)+'">';
        html+='<div class="rs-game-cat">'+icon+' REWARD</div>';
        html+='<div class="rs-game-name">'+esc(r.label||((Number(r.xp_cost)||0).toLocaleString()+' XP — '+r.name))+'</div>';
        html+='<div class="rs-game-desc">'+esc(r.description||'')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+(r.progress_pct||0)+'%"></i></div>';
        html+='<div class="rs-g2-meta">Your XP: '+(Number(r.user_xp)||0).toLocaleString()+' / '+(Number(r.xp_cost)||0).toLocaleString()+'</div>';
        if(r.requirements_missing&&r.requirements_missing.length) html+='<div class="rs-g2-missing">Missing: '+esc(r.requirements_missing.join(' · '))+'</div>';
        else if(!r.can_redeem&&(r.missing_xp||0)>0) html+='<div class="rs-g2-missing">Need '+(Number(r.missing_xp)||0).toLocaleString()+' more XP</div>';
        html+='<div class="rs-game-foot">';
        html+='<button type="button" class="btn rs-game-btn'+(r.can_redeem?'':' is-locked')+'" data-g2-redeem="'+esc(r.id)+'"'+(r.can_redeem?'':' data-locked="1"')+'>REDEEM</button>';
        html+='</div></div>';
      });
      var reqs=(st&&st.requests)||[];
      if(reqs.length){
        html+='<div class="rs-g2-sec-sub" style="margin-top:10px">Your requests</div>';
        reqs.slice(0,5).forEach(function(q){
          html+='<div class="rs-game-card"><div class="rs-game-name">'+esc(q.reward_name||q.reward_kind)+' · #'+esc(q.post_id)+'</div>';
          html+='<div class="rs-game-desc">Status: <b>'+esc(String(q.status||'').toUpperCase())+'</b>'+(q.reject_reason?(' · '+esc(q.reject_reason)):'')+'</div></div>';
        });
      }
      return html+'</div>';
    }
function games2HistoryHtml(st){
      var hist=(st&&st.history)||[];
      var html='<div id="rs-g2-history" class="rs-g2-section"><div class="rs-g2-sec-kicker">XP HISTORY</div>';
      if(!hist.length){html+='<div class="rs-game-card"><div class="rs-game-desc">No XP movements yet.</div></div></div>';return html}
      hist.slice(0,25).forEach(function(e){
        var amt=Number(e.amount)||0;
        html+='<div class="rs-g2-hist-row"><span>'+esc(e.action||'xp')+'</span><span class="'+(amt<0?'neg':'pos')+'">'+(amt>=0?'+':'')+amt+' XP</span><span>'+esc(String(e.status||'applied'))+'</span></div>';
      });
      return html+'</div>';
    }
    function games2HeroStatsHtml(st, fallbackXp){
      var xp=st&&st.xp!=null?Number(st.xp):Number(fallbackXp)||0;
      var done=st&&st.tasks_completed!=null?st.tasks_completed:0;
      var total=st&&st.tasks_total!=null?st.tasks_total:10;
      var next=st&&st.next_reward;
      var need=next?Number(next.need)||0:0;
      var pct=next?Number(next.pct)||0:0;
      var html='<div class="rs-g2-top rs-g2-top-compact"><div class="rs-g2-top-xp">'+xp.toLocaleString()+' XP</div>';
      if(next){
        html+='<div class="rs-g2-top-next">Next: '+esc(next.name)+' · '+(need>0?(need.toLocaleString()+' XP left'):'Ready')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+pct+'%"></i></div>';
      }
      html+='<div class="rs-g2-top-meta">Daily '+done+'/'+total+' · Reset '+esc(fmtGames2Reset(st&&st.resets_in_ms))+' · America/Bogota</div></div>';
      return html;
    }
    function games2MainGamesHtml(registered){
      window.__gamesHubSelected=String(window.__gamesHubSelected||'roulette');
      var html='<div id="rs-g2-maingames" class="rs-g2-section"><div class="rs-g2-sec-kicker">MAIN GAMES</div>';
      html+='<div class="rs-g2-sec-sub">Ruin Roulette · Dados · Triki — free plays, recovery, XP</div>';
      html+='<div class="rs-games-stack rs-games-stack-primary" role="list" aria-label="Main games">';
      // Exact order required: Roulette → Dice → Triki
      var gameOrder={roulette:0,dice:1,tic_tac_toe:2};
      var allowedGames={roulette:1,dice:1,tic_tac_toe:1};
      var featuredGames=RS_GAME_REGISTRY.filter(function(g){return g&&g.status==='live'&&allowedGames[g.id]}).slice().sort(function(a,b){
        return (gameOrder[a.id]!=null?gameOrder[a.id]:9)-(gameOrder[b.id]!=null?gameOrder[b.id]:9);
      }).slice(0,3);
      featuredGames.forEach(function(g){
        var ico=g.id==='tic_tac_toe'?'⭕':g.id==='roulette'?'🎰':g.id==='dice'?'🎲':'🎮';
        var skin=g.id==='tic_tac_toe'?' rs-game-triki':(g.id==='roulette'?' rs-game-roulette':(g.id==='dice'?' rs-game-dice':''));
        var title=g.id==='tic_tac_toe'?'TRIKI':(g.id==='dice'?'DADOS DE EXPOSICIÓN':(g.id==='roulette'?'RUIN ROULETTE':g.name));
        var left=gameFreeLeft(g.id);
        var rec=gameRecoveryLabel(g.id);
        var freeTxt=left>0?(left+' free left'):(rec||'Free uses exhausted · 24h recovery');
        var packTxt=(g.id==='roulette'||g.id==='dice'||g.id==='tic_tac_toe')?'10 Coins → 10 more':'';
        html+='<div class="rs-game-panel on" data-game-panel="'+esc(g.id)+'" role="listitem">';
        html+='<div class="rs-game-card rs-game-live'+skin+'">';
        html+='<div class="rs-game-ico" aria-hidden="true">'+ico+'</div>';
        html+='<div class="rs-game-cat">'+esc(g.category)+'</div>';
        html+='<div class="rs-game-name">'+esc(title)+'</div>';
        html+='<div class="rs-game-desc">'+esc(g.desc)+'</div>';
        html+='<div class="rs-game-meta-row">';
        html+='<span>'+esc(freeTxt)+'</span>';
        html+='<span>'+esc(rec||'24h recovery')+'</span>';
        if(packTxt) html+='<span>'+esc(packTxt)+'</span>';
        html+='</div>';
        html+='<div class="rs-free-left'+(left<=0?' exhausted':'')+'">'+esc(left>0?('Free uses: '+left+' / 3'):(rec||'Recovering · 24h cycle'))+'</div>';
        html+='<div class="rs-game-foot" style="margin-top:12px"><span class="rs-game-xp">'+(registered&&g.xp?('+'+g.xp+' XP'):'3 free · 24h')+'</span>';
        html+='<button type="button" class="btn rs-game-btn" data-open-game="'+esc(g.id)+'">PLAY</button></div></div>';
        html+='</div>';
      });
      html+='</div></div>';
      return html;
    }
    async function pickEligiblePostForReward(rewardId){
      return new Promise(function(resolve){
        var mine=[];
        try{
          var uname=String(currentUser.name||'').replace(/^@/,'').toLowerCase();
          var pool=(posts||[]).concat(typeof normalFeedPosts!=='undefined'?(normalFeedPosts||[]):[]);
          var seen={};
          mine=pool.filter(function(p){
            if(!p||!p.id||seen[p.id]) return false;
            var owner=String(p.user||p.username||'').replace(/^@/,'').toLowerCase();
            var ok=false;
            try{ok=typeof sameAccountPost==='function'?sameAccountPost(p,currentUser.name):(owner===uname)}catch(e){ok=owner===uname}
            if(!ok) return false;
            // Eligible: not deleted, preferably still live / own publication.
            if(p.deleted||p.removed) return false;
            seen[p.id]=1;
            return true;
          });
        }catch(e){mine=[]}
        if(!mine.length){resolve(null);return}
        if(mine.length===1){resolve(mine[0]);return}
        var ov=document.createElement('div');
        ov.className='modal-bg show';
        ov.style.zIndex='12050';
        ov.setAttribute('data-rs-xp-pick','1');
        var rows=mine.slice(0,20).map(function(p){
          var title=String(p.title||p.desc||'Post').slice(0,64);
          return '<button type="button" class="btn btn-secondary" data-xp-pick="'+esc(String(p.id))+'" style="width:100%;text-align:left;margin:0 0 8px">#'+esc(String(p.id))+' · '+esc(title)+'</button>';
        }).join('');
        ov.innerHTML='<div class="modal" style="max-width:420px"><div class="modal-h"><strong>Select a post</strong><button type="button" class="icon-btn" data-xp-pick-close="1">✕</button></div><div class="modal-b"><div style="font-size:13px;color:var(--muted);margin-bottom:10px">Choose which eligible post to use for <b>'+esc(String(rewardId||'reward').toUpperCase())+'</b>.</div>'+rows+'</div></div>';
        function close(val){ try{ov.remove()}catch(e){} resolve(val||null); }
        ov.addEventListener('click',function(ev){
          if(ev.target===ov || (ev.target&&ev.target.getAttribute&&ev.target.getAttribute('data-xp-pick-close'))) close(null);
          var btn=ev.target&&ev.target.closest?ev.target.closest('[data-xp-pick]'):null;
          if(btn){
            var id=btn.getAttribute('data-xp-pick');
            var hit=mine.filter(function(p){return String(p.id)===String(id)})[0]||null;
            close(hit);
          }
        });
        document.body.appendChild(ov);
      });
    }
    async function redeemGames2Reward(rewardId){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()){
          toast('Register / sign in to redeem XP');
          try{if(typeof showAuth==='function') showAuth('login')}catch(eA){}
          return;
        }
        rewardId=String(rewardId||'').toLowerCase().trim();
        if(!rewardId) return;
        // Prefer live status for missing XP messaging before spending a pick.
        var st=null;
        try{st=await loadGames2Status(true)}catch(eS){st=__rsGames2Cache}
        var card=null;
        try{
          ((st&&st.rewards)||[]).forEach(function(r){
            if(r&&(String(r.id)===rewardId||String(r.kind)===rewardId)) card=r;
          });
        }catch(eC){}
        if(card && !card.can_redeem){
          if(card.requirements_missing&&card.requirements_missing.length){
            toast('Missing: '+card.requirements_missing.join(' · '));
            return;
          }
          var need=Number(card.missing_xp)||Math.max(0,(Number(card.xp_cost)||0)-(Number(card.user_xp)||0));
          if(need>0){ toast('Need '+need.toLocaleString()+' more XP'); return; }
        }
        var pick=await pickEligiblePostForReward(rewardId);
        if(!pick){toast('Publish a post first, then redeem');return}
        var j=await apiGameXp({action:'redeem',reward_id:rewardId,post_id:String(pick.id)});
        if(!j||!j.ok){
          if(j&&j.error==='registered_only'){ toast(j.message||'Registered accounts only'); return; }
          if(j&&j.error==='auth_required'){ toast(j.message||'Sign in to redeem'); try{showAuth('login')}catch(e){} return; }
          if(j&&j.error==='insufficient_xp'){
            var miss=Number(j.missing_xp)||Math.max(0,(Number(j.need)||0)-(Number(j.xp)||0));
            toast(miss>0?('Need '+miss.toLocaleString()+' more XP'):'Not enough XP');
            return;
          }
          if(j&&j.missing&&j.missing.length) toast(j.missing.join(' · '));
          else toast((j&&(j.message||j.error))||'Redeem failed');
          return;
        }
        // XP deducted server-side — refresh balance + history immediately.
        try{ if(j.xp!=null && typeof setUserXp==='function') setUserXp(Number(j.xp)||0); }catch(eX){}
        __rsGames2Cache=null;
        toast(((j.request&&j.request.reward_name)||rewardId)+' · PENDING · XP updated');
        try{await loadGames2Status(true)}catch(eL){}
        try{renderChallengesHub()}catch(e){}
      }catch(e){toast('Redeem failed')}
    }
    window.pickEligiblePostForReward=pickEligiblePostForReward;
window.redeemGames2Reward=redeemGames2Reward;
    async function renderAdminXpRewardRequests(){
      var box=document.getElementById('admin-xp-reward-list');
      if(!box) return;
      box.innerHTML='Loading…';
      try{
        var token='';
        try{token=localStorage.getItem('rs_admin_token')||localStorage.getItem('admin_token')||''}catch(e){}
        if(!token&&sb&&sb.auth){try{var s=(await sb.auth.getSession()).data.session;if(s) token=s.access_token||''}catch(e){}}
        var filter=(document.getElementById('admin-xpreq-filter')||{}).value||'pending';
        var j=await apiGameXp({action:'admin_list_requests',status:filter,admin_token:token});
        if(!(j&&j.ok)){box.innerHTML='<div class="empty">'+(j&&j.error||'Failed')+'</div>';return}
        var list=j.requests||[];
        if(!list.length){box.innerHTML='<div class="empty">No requests</div>';return}
        var html='';
        list.forEach(function(q){
          html+='<div class="admin-card" style="margin-bottom:10px">';
          html+='<div style="font-weight:900">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(q.username):q.username)+' · '+esc(q.reward_name||q.reward_kind)+'</div>';
          html+='<div style="font-size:12px;color:var(--muted);margin:4px 0">User ID: '+esc(q.user_id||'—')+' · Post #'+esc(q.post_id)+'</div>';
          html+='<div style="font-size:12px">XP before: '+(q.xp_before||0)+' · Spent: '+(q.xp_spent||0)+' · Status: <b>'+esc(String(q.status||'').toUpperCase())+'</b></div>';
          html+='<div style="font-size:12px">Age: '+(q.account_age_days||0)+'d · Active days: '+(q.active_days||0)+' · Extensions: '+(q.extensions_count||0)+'</div>';
          html+='<div style="font-size:11px;color:var(--muted)">'+esc(q.created_at?new Date(q.created_at).toLocaleString():'')+'</div>';
          if(String(q.status)==='pending'){
            html+='<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">';
            html+='<button class="btn btn-primary btn-sm" type="button" data-xp-approve="'+esc(q.id)+'">APPROVE</button>';
            html+='<button class="btn btn-danger btn-sm" type="button" data-xp-reject="'+esc(q.id)+'">REJECT</button></div>';
          }else if(q.reject_reason){
            html+='<div style="font-size:12px;margin-top:6px">Reason: '+esc(q.reject_reason)+'</div>';
          }
          html+='</div>';
        });
        box.innerHTML=html;
        Array.prototype.forEach.call(box.querySelectorAll('[data-xp-approve]'),function(btn){
          btn.onclick=async function(){
            var r=await apiGameXp({action:'admin_approve',request_id:btn.getAttribute('data-xp-approve'),admin_token:token});
            toast((r&&r.ok)?'Approved':((r&&r.error)||'Failed'));
            renderAdminXpRewardRequests();
          };
        });
        Array.prototype.forEach.call(box.querySelectorAll('[data-xp-reject]'),function(btn){
          btn.onclick=async function(){
            var reason=prompt('Reject reason (XP refunded):','Does not meet requirements')||'Rejected';
            var r=await apiGameXp({action:'admin_reject',request_id:btn.getAttribute('data-xp-reject'),reason:reason,admin_token:token});
            toast((r&&r.ok)?'Rejected + XP refunded':((r&&r.error)||'Failed'));
            renderAdminXpRewardRequests();
          };
        });
        var badge=document.getElementById('ab-xpreq');
        if(badge){
          var pendingCount=0;
          try{
            var pj=await apiGameXp({action:'admin_list_requests',status:'pending',admin_token:token});
            pendingCount=(pj&&pj.requests&&pj.requests.length)||0;
          }catch(e){pendingCount=list.filter(function(x){return x.status==='pending'}).length}
          if(pendingCount>0){badge.hidden=false;badge.textContent=String(pendingCount)} else badge.hidden=true;
        }
      }catch(e){box.innerHTML='<div class="empty">Error loading</div>'}
    }
    window.renderAdminXpRewardRequests=renderAdminXpRewardRequests;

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
    // —— Progressive play tasks (Roulette / Dice): max 15 pending, one per play ——
    var PROGRESSIVE_TASK_MAX=15;
    window.PROGRESSIVE_TASK_MAX=PROGRESSIVE_TASK_MAX;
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
      // Keep pending + recent completed for UI (cap is on pending only).
      return (ctx.bucket[game]||[]).slice(0,40);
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
            deletion_tier:e.deletion_tier||'',
            rewardKind:e.rewardKind||'',
            autoPin:!!e.autoPin
          }
        };
      }).filter(function(row){
        // Keep completed briefly for UI; hide skipped/deleted from the active picker.
        var st=String((row.task&&row.task.status)||(row.entry&&row.entry.status)||'');
        return st!=='skipped' && st!=='deleted';
      });
    }
    function persistProgressiveEntries(game, arr){
      var ctx=progressiveUserBucket();
      ctx.bucket[game]=(arr||[]).slice(0,40);
      ctx.store[ctx.user]=ctx.bucket;
      saveProgressiveStore(ctx.store);
    }
    /**
     * After a completed play: append one challenge (max 15 pending). Idempotent per playId.
     * Does not consume another play. Returns the assigned game task or null if capped.
     */
    function registerProgressivePlayTask(game, playId, opts){
      opts=opts||{};
      game=String(game||'');
      playId=String(playId||'').trim();
      if((game!=='roulette'&&game!=='dice')||!playId) return null;
      var entries=getProgressiveEntries(game).map(function(e){return syncProgressiveEntryStatus(Object.assign({},e))});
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
          instructions:opts.instructions||existing.instructions||opts.desc||existing.desc,
          rewardKind:opts.rewardKind||existing.rewardKind||'',
          autoPin:!!(opts.autoPin||existing.autoPin)
        }));
        existing.taskId=reused&&reused.id||existing.taskId;
        existing.status=(reused&&reused.status)||existing.status||'assigned';
        if(opts.rewardKind) existing.rewardKind=opts.rewardKind;
        if(opts.autoPin||existing.rewardKind==='pin_new_publication') existing.autoPin=true;
        persistProgressiveEntries(game, entries);
        try{renderProgressiveTasks(game)}catch(e){}
        return reused;
      }
      // Cap applies to pending (non-completed/deleted) challenges only — completed stay in history.
      // Shared across Roulette / Dice / Triki (not per-game silos).
      // PIN A NEW PUBLICATION bypasses the challenge capacity — never lose a won reward.
      var isPinProgressive=!!(opts.autoPin||opts.auto_pin||String(opts.rewardKind||opts.reward_kind||'')==='pin_new_publication');
      var pendingCount=entries.filter(function(e){
        return !isInactiveGameTaskStatus(e.status);
      }).length;
      var globalPending=0;
      try{globalPending=pendingGameTasks().length}catch(eG){globalPending=pendingCount}
      if(!isPinProgressive && (pendingCount>=PROGRESSIVE_TASK_MAX || globalPending>=PROGRESSIVE_TASK_MAX)){
        try{renderProgressiveTasks(game)}catch(e){}
        try{toast('Capacity full ('+pendingTaskCapacityLabel()+'). Complete or delete a pending task before receiving another mission.')}catch(e2){}
        return null;
      }
      // Drop oldest completed entries when the store grows large (keep pending intact).
      if(entries.length>=36){
        var pendKeep=entries.filter(function(e){return String(e.status||'')!=='completed'});
        var doneKeep=entries.filter(function(e){return String(e.status||'')==='completed'}).slice(0,8);
        entries=pendKeep.concat(doneKeep);
      }
      var gt=assignGameTask(Object.assign({},opts,{
        gameId:game,
        sessionId:playId,
        badge:opts.badge||game
      }));
      entries.unshift({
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
        rewardKind:opts.rewardKind||(gt&&gt.rewardKind)||'',
        autoPin:!!(opts.autoPin||(gt&&gt.autoPin)),
        taskKind:opts.taskKind||(gt&&gt.taskKind)||'',
        assignedPostIds:Array.isArray(opts.assignedPostIds)?opts.assignedPostIds.slice():((gt&&gt.assignedPostIds)||[]),
        commentNeed:opts.commentNeed!=null?opts.commentNeed:((gt&&gt.commentNeed)||null),
        commentedPostIds:(opts.commentedPostIds||(gt&&gt.commentedPostIds)||{}),
        commentProgress:opts.commentProgress!=null?opts.commentProgress:((gt&&gt.commentProgress)||0),
        questionId:opts.questionId||(gt&&gt.questionId)||'',
        questionText:opts.questionText||(gt&&gt.questionText)||'',
        answerText:opts.answerText||(gt&&gt.answerText)||'',
        answerSaved:!!(opts.answerSaved||(gt&&gt.answerSaved)),
        status:(gt&&gt.status)||'assigned',
        slot:pendingCount+1,
        at:Date.now()
      });
      persistProgressiveEntries(game, entries);
      try{renderProgressiveTasks(game)}catch(e){}
      return gt;
    }
    function progressiveStatusLabel(st, task){
      if(task&&isPinPublicationTask(task)&&String(st||'')!=='completed') return 'PIN A NEW PUBLICATION';
      if(task&&typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask(task)&&String(st||'')!=='completed'){
        return 'COMMENTS '+commentPostsProgressLabel(task);
      }
      if(task&&typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(task)&&String(st||'')!=='completed'){
        return 'CONFESS';
      }
      if(task&&typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(task)&&String(st||'')!=='completed'){
        return task.answerSaved?'ANSWER SAVED':'ANSWER QUESTION';
      }
      if(task&&typeof isSelfConfirmLossTask==='function'&&isSelfConfirmLossTask(task)&&String(st||'')!=='completed'&&String(st||'')!=='skipped'){
        var cat=String(task.category||'').toLowerCase();
        if(cat==='movement'||String(task.challengeId||'').indexOf('move_')===0) return 'MOVEMENT';
        if(cat==='clothing'||String(task.challengeId||'').indexOf('wear_')===0) return 'CLOTHING';
        return 'OPTIONAL';
      }
      st=String(st||'assigned').toLowerCase();
      if(st==='skipped') return 'SKIPPED';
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
            status:(r.task&&r.task.status)||r.entry.status,
            rewardKind:(r.task&&r.task.rewardKind)||r.entry.rewardKind||'',
            autoPin:!!((r.task&&r.task.autoPin)||r.entry.autoPin)
          });
        }));
      }catch(e){}
      var capLabel=pendingTaskCapacityLabel();
      var pendingRows=rows.filter(function(r){return !isInactiveGameTaskStatus((r.task&&r.task.status)||(r.entry&&r.entry.status))});
      if(game==='roulette'){
        var wrap=document.getElementById('roulette-task-picker');
        var list=document.getElementById('roulette-task-list');
        var capElR=document.getElementById('roulette-task-capacity');
        if(capElR) capElR.textContent='Capacity '+capLabel;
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
        var capNoteR=pendingRows.length>=PROGRESSIVE_TASK_MAX
          ? '<div class="rt-cap-full">Capacity full ('+esc(capLabel)+'). Complete or delete a pending task before receiving another mission.</div>'
          : '<div class="rt-cap">Active '+esc(capLabel)+'</div>';
        list.innerHTML=capNoteR+rows.map(function(row,i){
          var task=row.task;
          var st=String(task.status||'assigned');
          var isPin=isPinPublicationTask(task);
          var isSel=activeId&&String(task.id)===String(activeId);
          var cls='roulette-task-card is-available';
          if(isPin) cls+=' is-pin-reward';
          if(st==='accepted'||st==='in_progress'||isSel) cls+=' is-accepted';
          if(isSel) cls+=' is-selected';
          if(st==='completed') cls+=' is-completed';
          if(st==='pending_review') cls+=' is-accepted';
          var desc=isPin
            ? pinPublicationPublicCopy()
            : sanitizeTaskPublicText(task.desc||task.instructions||'').replace(/\s+/g,' ').trim().slice(0,180);
          var cta=st==='completed'?'Done':(isPin?'Publish & pin':'Open');
          var delBtn=(st!=='completed')
            ? '<button type="button" class="btn btn-danger btn-sm rt-del-btn" data-del-task="'+esc(task.id)+'">DELETE</button>'
            : '';
          return '<div class="'+cls+'" data-prog-wrap="'+esc(task.id)+'">'
            +'<button type="button" class="roulette-task-btn '+(isPin?'is-pin-reward':'')+(st==='completed'?' is-completed':'')+(isSel?' is-selected is-accepted':'')+'" data-prog-task="'+esc(task.id)+'" data-prog-game="roulette">'
            +'<div class="rt-top"><span class="rt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="rt-cta">'+esc(cta)+'</span></div>'
            +'<div class="rt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Roulette task'))+'</div>'
            +(desc?'<div class="rt-desc">'+esc(desc)+'</div>':'')
            +'</button>'
            +(delBtn?'<div class="rt-actions">'+delBtn+'</div>':'')
            +'</div>';
        }).join('');
        Array.prototype.forEach.call(list.querySelectorAll('[data-prog-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            selectProgressiveTask(btn.getAttribute('data-prog-task'),'roulette');
          };
        });
        Array.prototype.forEach.call(list.querySelectorAll('[data-del-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            if(btn.disabled) return;
            btn.disabled=true;
            try{deleteGameTask(btn.getAttribute('data-del-task'))}catch(eDel){}
            setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
          };
        });
        return;
      }
      // dice
      var listEl=document.getElementById('dice-task-list');
      var sec=document.getElementById('dice-tasks-section');
      var capElD=document.getElementById('dice-task-capacity');
      if(capElD) capElD.textContent='Capacity '+capLabel;
      if(!listEl) return;
      if(sec){ sec.classList.add('show'); sec.style.display='block'; }
      if(!rows.length){
        listEl.innerHTML='<div style="font-size:12px;color:var(--muted)">Play to unlock up to '+PROGRESSIVE_TASK_MAX+' challenges. Capacity '+esc(capLabel)+'. Pick any order.</div>';
        return;
      }
      var capNoteD=pendingRows.length>=PROGRESSIVE_TASK_MAX
        ? '<div class="gt-cap-full">Capacity full ('+esc(capLabel)+'). Complete or delete a pending task before receiving another mission.</div>'
        : '<div class="gt-cap">Active '+esc(capLabel)+'</div>';
      listEl.innerHTML=capNoteD+rows.map(function(row,i){
        var task=row.task;
        var st=String(task.status||'assigned');
        var isPin=isPinPublicationTask(task);
        var cls='game-task-card';
        if(isPin) cls+=' is-pin-reward';
        if(st==='in_progress'||st==='accepted') cls+=' is-progress';
        if(st==='pending_review') cls+=' is-pending';
        if(st==='completed') cls+=' is-done';
        var desc=isPin
          ? pinPublicationPublicCopy()
          : sanitizeTaskPublicText(task.desc||task.instructions||'').replace(/\s+/g,' ').trim().slice(0,200);
        var ctaD=st==='completed'?'Done':(st==='skipped'?'Skipped':(isPin?'Publish & pin':'Open'));
        var delBtnD=(st!=='completed')
          ? '<button type="button" class="btn btn-danger btn-sm gt-del-btn" data-del-task="'+esc(task.id)+'">DELETE</button>'
          : '';
        return '<div class="'+cls+'" data-prog-wrap="'+esc(task.id)+'">'
          +'<button type="button" class="gt-open-btn" data-prog-task="'+esc(task.id)+'" data-prog-game="dice" style="display:block;width:100%;text-align:left;background:transparent;border:0;padding:0;color:inherit;font:inherit;cursor:pointer">'
          +'<div class="gt-top"><span class="gt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="gt-cta" style="font-size:11px;font-weight:900;letter-spacing:.06em;opacity:.9">'+esc(ctaD)+'</span></div>'
          +'<div class="gt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Dice task'))+'</div>'
          +(desc?'<div class="gt-desc">'+esc(desc)+'</div>':'')
          +'</button>'
          +(delBtnD?'<div class="gt-actions" style="display:flex;gap:8px;margin-top:8px">'+delBtnD+'</div>':'')
          +'</div>';
      }).join('');
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-prog-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          selectProgressiveTask(btn.getAttribute('data-prog-task'),'dice');
        };
      });
      Array.prototype.forEach.call(listEl.querySelectorAll('[data-del-task]'),function(btn){
        btn.onclick=function(ev){
          try{ev.preventDefault();ev.stopPropagation()}catch(e){}
          if(btn.disabled) return;
          btn.disabled=true;
          try{deleteGameTask(btn.getAttribute('data-del-task'))}catch(eDel){}
          setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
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
            var rebuildOpts={
              gameId:game,
              sessionId:e.playId,
              challengeId:e.challengeId||null,
              title:e.title,
              desc:e.desc,
              instructions:e.instructions||e.desc,
              wear:e.wear,pose:e.pose,proof:e.proof,where:e.where,
              permanent:!!e.permanent,free_delete:!!e.free_delete,deletion_tier:e.deletion_tier||'',
              rewardKind:e.rewardKind||'',autoPin:!!e.autoPin,
              badge:game,requireMedia:true
            };
            if(e.challengeId && typeof enrichLossTaskOptsFromSpawn==='function'){
              rebuildOpts=enrichLossTaskOptsFromSpawn(rebuildOpts, e.challengeId);
            }else if(e.taskKind==='comment_posts'||(typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask({challengeId:e.challengeId,taskKind:e.taskKind}))){
              rebuildOpts=buildCommentPostsLossTaskOpts(rebuildOpts, e.challengeId||COMMENT_POSTS_CHALLENGE_ID);
            }
            if(Array.isArray(e.assignedPostIds)&&e.assignedPostIds.length) rebuildOpts.assignedPostIds=e.assignedPostIds.map(String);
            if(e.commentNeed!=null) rebuildOpts.commentNeed=e.commentNeed;
            if(e.commentedPostIds) rebuildOpts.commentedPostIds=e.commentedPostIds;
            if(e.commentProgress!=null) rebuildOpts.commentProgress=e.commentProgress;
            if(e.questionId) rebuildOpts.questionId=e.questionId;
            if(e.questionText) rebuildOpts.questionText=e.questionText;
            if(e.answerText) rebuildOpts.answerText=e.answerText;
            if(e.answerSaved) rebuildOpts.answerSaved=!!e.answerSaved;
            if(e.taskKind) rebuildOpts.taskKind=e.taskKind;
            task=assignGameTask(rebuildOpts);
            break;
          }
        }
      }
      if(!task){toast('Task not found');return false}
      if(task.status==='completed'){toast('Already completed');return false}
      if(task.status==='skipped'){toast('Challenge was skipped');return false}
      if(task.status==='deleted'){toast('Task was deleted');return false}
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
      if(ptsEl) ptsEl.textContent='Points: '+(Number(__taskPointsCache)||getLocalPointsBalance())+' (not Coins)';
      // Tic-Tac-Toe: only show tasks genuinely assigned to this user (match-linked).
      // Never dump the full defeat/catalog list as if they were all pending.
      if(game==='tic_tac_toe'){
        try{pullPendingTasksFromServer()}catch(ePullT){}
        var assigned=pendingGameTasks().filter(function(t){
          return t && String(t.gameId||'')==='tic_tac_toe' && !isInactiveGameTaskStatus(t.status);
        });
        var capLabelT=pendingTaskCapacityLabel();
        var capElT=document.getElementById('ttt-task-capacity');
        if(capElT) capElT.textContent='Capacity '+capLabelT;
        if(!assigned.length){
          listEl.innerHTML='<div style="font-size:12px;color:var(--muted);line-height:1.45">No assigned match tasks right now. Defeat tasks appear after a loss. PIN A NEW PUBLICATION appears after a 3-win reward.<br>Capacity '+esc(capLabelT)+'.</div>';
          return;
        }
        var capNoteT=assigned.length>=(window.PROGRESSIVE_TASK_MAX||15)
          ? '<div class="gt-cap-full">Capacity full ('+esc(capLabelT)+'). Complete or delete a pending task before receiving another mission.</div>'
          : '<div class="gt-cap">Active '+esc(capLabelT)+'</div>';
        listEl.innerHTML=capNoteT+assigned.map(function(t){
          var st=String(t.status||'assigned');
          var isPin=isPinPublicationTask(t);
          var isCmt=typeof isCommentPostsLossTask==='function'&&isCommentPostsLossTask(t);
          var isConfess=typeof isConfessSomethingLossTask==='function'&&isConfessSomethingLossTask(t);
          var isHum=typeof isHumiliatingAnswerLossTask==='function'&&isHumiliatingAnswerLossTask(t);
          var isSelf=typeof isSelfConfirmLossTask==='function'&&isSelfConfirmLossTask(t);
          try{if(isCmt) t=ensureCommentPostsAssignment(t)||t}catch(eEnsT){}
          try{if(isHum) t=ensureHumiliatingAnswerAssignment(t)||t}catch(eEnsH){}
          var label=isPin?'PIN A NEW PUBLICATION':(isCmt?('COMMENTS '+commentPostsProgressLabel(t)):(isConfess?'CONFESS':(isHum?(t.answerSaved?'ANSWER SAVED':'ANSWER QUESTION'):(isSelf?progressiveStatusLabel(st,t):(st==='accepted'?'IN PROGRESS':(st==='assigned'?'AVAILABLE':'PENDING'))))));
          var xpHint=isPin?'PIN':'';
          try{
            if(!isPin){
              var def=t.challengeId?getChallengeDef(t.challengeId):null;
              if(def&&def.xp) xpHint='+'+def.xp+' XP';
              else if(def&&def.points) xpHint='+'+def.points+' pts';
              else xpHint='+20 XP';
            }
          }catch(eX){}
          var cls='game-task-card '+(isPin?'is-pin-reward':'is-progress');
          var reqTxt=isPin?'Create a new post — it pins automatically after publish':(isCmt?'Comment on 3 assigned feed posts':(isConfess?'Write &amp; auto-publish to Confessions':(isHum?'Answer publishes to Confessions':(isSelf?'Optional — confirm or skip':'Complete the assigned match task'))));
          var ctaTxt=isPin?'Publish &amp; pin':(isCmt?('Open · '+commentPostsProgressLabel(t)):(isConfess?'Write confession':(isHum?'Answer question':(isSelf?'Open challenge':'View task'))));
          return '<div class="'+cls+'" data-assigned-task="'+esc(t.id)+'">'
            +'<div class="gt-top"><span class="gt-status">'+esc(label)+'</span><span class="gt-pts">'+esc(xpHint)+'</span></div>'
            +'<div class="gt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(t.title||'Match task'))+'</div>'
            +'<div class="gt-desc">'+esc(isPin?pinPublicationPublicCopy():sanitizeTaskPublicText(t.desc||t.instructions||'').slice(0,200))+'</div>'
            +'<div class="gt-reqs">'+esc(reqTxt)+'</div>'
            +'<div class="gt-actions" style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">'
            +'<button type="button" class="btn btn-primary btn-sm" style="flex:1;font-weight:900;min-height:44px" data-view-task="'+esc(t.id)+'">'+ctaTxt+'</button>'
            +'<button type="button" class="btn btn-danger btn-sm gt-del-btn" style="min-height:44px;font-weight:900" data-del-task="'+esc(t.id)+'">DELETE</button>'
            +'</div>'
            +'</div>';
        }).join('');
        Array.prototype.forEach.call(listEl.querySelectorAll('[data-view-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            var tid=btn.getAttribute('data-view-task');
            var task=null;
            try{
              pendingGameTasks().forEach(function(x){if(x&&String(x.id)===String(tid)) task=x});
            }catch(e2){}
            if(task) openGameTaskPublish(task);
            else toast('Task not found');
          };
        });
        Array.prototype.forEach.call(listEl.querySelectorAll('[data-del-task]'),function(btn){
          btn.onclick=function(ev){
            try{ev.preventDefault();ev.stopPropagation()}catch(e){}
            if(btn.disabled) return;
            btn.disabled=true;
            try{deleteGameTask(btn.getAttribute('data-del-task'))}catch(eDel){}
            setTimeout(function(){try{btn.disabled=false}catch(e2){}},800);
          };
        });
        return;
      }
      var tasks=await fetchTaskCatalog(game);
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

