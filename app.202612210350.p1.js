/* Ruinexpose app chunk 2/10 build 202612210350 */
    function isFeaturedProfile(name){
      if(!name) return false;
      return FEATURED_PROFILES.indexOf(normProfileName(name)) >= 0;
    }
    function featuredProfileBadgeHtml(){
      return '<span class="featured-profile-badge" title="Featured profile" aria-label="Featured">Featured</span>';
    }
    window.isFeaturedProfile=isFeaturedProfile;
    function verifiedBadgeHtml(){
      return '<span class="verified-badge" title="Verified" aria-label="Verified"><svg viewBox="0 0 24 24" fill="none"><path d="M9.2 16.6 4.8 12.2l1.4-1.4 3 3 8-8 1.4 1.4-9.4 9.4z" fill="#fff"/></svg></span>';
    }
    /* Permanent SubN map for anonymous users (display-only; never rewrites stored usernames). */
    var __anonSubMap={}; // anonId -> sub_number
    var __anonSubLoadedAt=0;
    function rememberAnonSub(anonId, num){
      anonId=String(anonId||'').toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
      num=Number(num)||0;
      if(!anonId || anonId.length<8 || num<1) return;
      var prev=__anonSubMap[anonId];
      if(!prev || num<prev) __anonSubMap[anonId]=num;
      try{
        var local=JSON.parse(localStorage.getItem('rs_anon_sub_map')||'{}')||{};
        if(!local[anonId] || num<Number(local[anonId])){
          local[anonId]=num;
          localStorage.setItem('rs_anon_sub_map', JSON.stringify(local));
        }
      }catch(e){}
    }
    function loadLocalAnonSubMap(){
      try{
        var local=JSON.parse(localStorage.getItem('rs_anon_sub_map')||'{}')||{};
        Object.keys(local).forEach(function(k){ rememberAnonSub(k, local[k]); });
      }catch(e){}
      return __anonSubMap;
    }
    async function refreshAnonSubMap(force){
      var now=Date.now();
      loadLocalAnonSubMap();
      if(!force && __anonSubLoadedAt && (now-__anonSubLoadedAt)<60000) return __anonSubMap;
      try{
        // Bare fetch hung ~9s on cold board reads and left pending forever on stall.
        var r=await fetchWithTimeout('/api/game-play?action=list_anon_subs',{cache:'no-store',credentials:'include'},3500);
        var j=await r.json().catch(function(){return null});
        var rows=(j&&j.subs)||[];
        rows.forEach(function(row){
          if(row) rememberAnonSub(row.anonymous_user_id||row.anon_id, row.sub_number||row.n);
        });
        __anonSubLoadedAt=now;
      }catch(e){}
      return __anonSubMap;
    }
    async function ensureAnonSubNumbers(ids){
      var list=(ids||[]).map(function(x){
        return String(x||'').toLowerCase().replace(/^anon[_:]/i,'').replace(/[^a-z0-9_-]/g,'').slice(0,48);
      }).filter(function(id){ return id && id.length>=8 && !__anonSubMap[id]; });
      if(!list.length) return __anonSubMap;
      try{
        var r=await fetchWithTimeout('/api/game-play',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          credentials:'include',
          cache:'no-store',
          body:JSON.stringify({action:'ensure_anon_subs',anon_ids:list.slice(0,80)})
        },3500);
        var j=await r.json().catch(function(){return null});
        var map=(j&&j.map)||{};
        Object.keys(map).forEach(function(k){ rememberAnonSub(k, map[k]); });
        ((j&&j.subs)||[]).forEach(function(row){
          if(row) rememberAnonSub(row.anonymous_user_id||row.anon_id, row.sub_number||row.n);
        });
      }catch(e){}
      return __anonSubMap;
    }
    window.refreshAnonSubMap=refreshAnonSubMap;
    window.ensureAnonSubNumbers=ensureAnonSubNumbers;
    /**
     * Public UI handle only — never rewrite stored usernames / ids.
     * Anonymous identities (anon_<session>, guest, legacy Anon_####) → SubN.
     * Prefers consecutive server-assigned Sub numbers; hash fallback until mapped.
     * Registered / normal usernames are returned unchanged.
     */
    function shortDisplayUser(name){
      var n=String(name||'').replace(/^@+/,'').trim();
      if(!n) return 'Sub0';
      if(/^Sub\d+$/i.test(n)) return 'Sub'+String(n).replace(/^Sub/i,'');
      // Legacy public Anon_#### labels keep the same digits under Sub.
      if(/^Anon_\d{1,6}$/i.test(n)) return 'Sub'+String(n).replace(/^Anon_/i,'');
      var isAnon=(typeof isAnonymousAccountName==='function')
        ? isAnonymousAccountName(n)
        : (n==='guest' || n==='anon' || /^anon[_:]/i.test(n) || /^anon\d*$/i.test(n));
      if(isAnon){
        var rest=n.replace(/^anon[_:]?/i,'');
        if(!rest || n==='guest' || n==='anon') return 'Sub0';
        if(/^\d{1,6}$/.test(rest)) return 'Sub'+rest;
        try{ if(!__anonSubMap[rest]) loadLocalAnonSubMap(); }catch(e){}
        if(__anonSubMap[rest]) return 'Sub'+__anonSubMap[rest];
        // Never invent a hash Sub — that created unstable public names.
        // Ask the server for a permanent SubN once; until then show Sub… (not anon_*).
        try{
          if(typeof ensureAnonSubNumbers==='function' && !window.__rsSubEnsureBusy){
            window.__rsSubEnsureBusy=1;
            ensureAnonSubNumbers([rest]).then(function(){
              window.__rsSubEnsureBusy=0;
              try{ if(typeof refreshProfileUI==='function') refreshProfileUI(); }catch(eR){}
            }).catch(function(){ window.__rsSubEnsureBusy=0; });
          }
        }catch(eE){}
        return 'Sub…';
      }
      if(n.length>16) return n.slice(0,14)+'…';
      return n;
    }
    window.shortDisplayUser=shortDisplayUser;

    /* ── Permanent account identity (username is display-only) ─────────────
       Posts/comments/saves should resolve via user_id / anon_id / aliases.
       Changing username must NOT orphan publications. */
    var __usernameAliasMap={}; // lower(alias) -> {current, user_id, aliases:[]}
    var __usernameAliasLoadedAt=0;
    function normUserKey(u){
      return String(u||'').replace(/^@+/,'').trim().toLowerCase().slice(0,64);
    }
    function getAuthUserId(){
      try{
        if(currentUser&&currentUser.auth_user_id) return String(currentUser.auth_user_id);
      }catch(e){}
      try{
        var s=localStorage.getItem('rs_auth_uid');
        if(s) return String(s);
      }catch(e){}
      return '';
    }
    function getStableAnonId(){
      try{
        var a=String(localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'');
        a=a.toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
        if(a.length>=8) return a;
      }catch(e){}
      try{
        if(currentUser&&currentUser.anonymous_user_id){
          var b=String(currentUser.anonymous_user_id).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
          if(b.length>=8) return b;
        }
      }catch(e){}
      return '';
    }
    function getPermanentAccountId(){
      var auth=getAuthUserId();
      if(auth) return auth;
      var anon=getStableAnonId();
      if(anon) return 'anon_'+anon;
      try{
        if(currentUser&&currentUser.name&&!isAnonymousAccountName(currentUser.name)){
          return 'name:'+normUserKey(currentUser.name);
        }
      }catch(e){}
      return '';
    }
    function rememberAuthUserId(id){
      id=String(id||'').trim();
      if(!id) return;
      try{localStorage.setItem('rs_auth_uid',id)}catch(e){}
      try{if(currentUser) currentUser.auth_user_id=id}catch(e){}
    }
    function postTagsList(p){
      var tags=(p&&(p.tags||p.Tags))||[];
      if(typeof tags==='string'){
        try{tags=JSON.parse(tags)}catch(e){tags=String(tags).split(/[,\s]+/)}
      }
      return Array.isArray(tags)?tags:[];
    }
    function postAccountIdFromTags(p){
      var tags=postTagsList(p);
      for(var i=0;i<tags.length;i++){
        var t=String(tags[i]||'');
        var m=t.match(/^uid:(.+)$/i);
        if(m&&m[1]) return String(m[1]).trim().slice(0,64);
        var a=t.match(/^anon_id:(.+)$/i);
        if(a&&a[1]){
          var id=String(a[1]).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
          if(id) return 'anon_'+id;
        }
      }
      return '';
    }
    function postAccountId(p){
      if(!p) return '';
      if(p.user_id) return String(p.user_id);
      if(p.account_id) return String(p.account_id);
      var fromTags=postAccountIdFromTags(p);
      if(fromTags) return fromTags;
      return '';
    }
    function loadLocalUsernameAliases(){
      try{return JSON.parse(localStorage.getItem('rs_username_aliases')||'{}')||{}}catch(e){return {}}
    }
    function saveLocalUsernameAlias(oldName, newName, userId){
      oldName=String(oldName||'').replace(/^@/,'').trim();
      newName=String(newName||'').replace(/^@/,'').trim();
      if(!oldName||!newName) return;
      var map=loadLocalUsernameAliases();
      var entry={current:newName,user_id:userId||null,at:Date.now()};
      map[normUserKey(oldName)]=entry;
      map[normUserKey(newName)]=entry;
      try{localStorage.setItem('rs_username_aliases',JSON.stringify(map))}catch(e){}
      __usernameAliasMap[normUserKey(oldName)]=entry;
      __usernameAliasMap[normUserKey(newName)]=entry;
    }
    // Permanent admin purge (2026-11-24): do not re-seed UkPaki29 → UkPakiUmayr29 aliases.
    var KNOWN_USERNAME_REPAIRS={};
    var KNOWN_USERNAME_ACCOUNT_IDS={};
    var __rsAliasSeedBusy=false;
    function seedKnownUsernameAliases(){
      // Re-entrancy guard: resolveCurrentUsername → seed → isPermanentlyDeleted*
      // used to recurse infinitely once aliases existed in localStorage.
      if(__rsAliasSeedBusy) return;
      __rsAliasSeedBusy=true;
      try{
        Object.keys(KNOWN_USERNAME_REPAIRS).forEach(function(k){
          saveLocalUsernameAlias(k, KNOWN_USERNAME_REPAIRS[k], KNOWN_USERNAME_ACCOUNT_IDS[k]||null);
        });
        // Drop stale local alias entries for permanently deleted accounts.
        // Use RAW checks only — never resolveCurrentUsername from here.
        try{
          var map=loadLocalUsernameAliases();
          var changed=false;
          Object.keys(map).forEach(function(k){
            var row=map[k]||{};
            var cur=String(row.current||k||'');
            if(
              isPermanentlyDeletedUsernameRaw(k) ||
              isPermanentlyDeletedUsernameRaw(cur) ||
              (row.user_id && isPermanentlyDeletedAuthIdRaw(row.user_id))
            ){
              delete map[k];
              changed=true;
            }
          });
          if(changed) localStorage.setItem('rs_username_aliases', JSON.stringify(map));
          __usernameAliasMap=map;
        }catch(e){}
      }finally{
        __rsAliasSeedBusy=false;
      }
    }
    function aliasesForUsername(name){
      var key=normUserKey(name);
      var out=[];
      function push(n){
        n=String(n||'').replace(/^@/,'').trim();
        if(!n) return;
        if(out.every(function(x){return normUserKey(x)!==normUserKey(n)})) out.push(n);
      }
      push(name);
      var local=loadLocalUsernameAliases();
      Object.keys(local).forEach(function(k){
        var row=local[k];
        if(!row) return;
        if(normUserKey(k)===key || normUserKey(row.current)===key){
          push(k); push(row.current);
        }
      });
      Object.keys(__usernameAliasMap||{}).forEach(function(k){
        var row=__usernameAliasMap[k];
        if(!row) return;
        if(normUserKey(k)===key || normUserKey(row.current)===key || (row.user_id && key && false)){
          push(k); push(row.current);
        }
        if(row.user_id){
          var want=null;
          try{
            var hit=local[key];
            if(hit&&hit.user_id&&hit.user_id===row.user_id) want=true;
          }catch(e){}
          if(want){ push(k); push(row.current); }
        }
      });
      // Same account via shared user_id in alias map
      var uid=null;
      try{uid=(local[key]&&local[key].user_id)||(__usernameAliasMap[key]&&__usernameAliasMap[key].user_id)||null}catch(e){}
      if(uid){
        Object.keys(local).forEach(function(k){
          if(local[k]&&local[k].user_id===uid){ push(k); push(local[k].current); }
        });
        Object.keys(__usernameAliasMap||{}).forEach(function(k){
          if(__usernameAliasMap[k]&&__usernameAliasMap[k].user_id===uid){
            push(k); push(__usernameAliasMap[k].current);
          }
        });
      }
      return out;
    }
    var __rsAliasSeedOnce=false;
    function resolveCurrentUsername(name){
      var key=normUserKey(name);
      if(!key) return String(name||'');
      // Seed at most once per page — every resolve used to re-enter seed cleanup.
      if(!__rsAliasSeedOnce){
        __rsAliasSeedOnce=true;
        try{seedKnownUsernameAliases()}catch(e){}
      }
      try{
        var local=loadLocalUsernameAliases();
        if(local[key]&&local[key].current) return local[key].current;
      }catch(e){}
      try{
        if(__usernameAliasMap[key]&&__usernameAliasMap[key].current) return __usernameAliasMap[key].current;
      }catch(e){}
      try{
        if(KNOWN_USERNAME_REPAIRS[key]) return KNOWN_USERNAME_REPAIRS[key];
      }catch(e){}
      return String(name||'').replace(/^@/,'');
    }
    function displayAuthorName(postOrName){
      if(postOrName && typeof postOrName==='object'){
        var cur=resolveCurrentUsername(postOrName.user||postOrName.username||'');
        // If alias map knows this account id, prefer its current username.
        try{
          var aid=postAccountId(postOrName);
          if(aid){
            var local=loadLocalUsernameAliases();
            var hit=Object.keys(local).map(function(k){return local[k]}).find(function(r){return r&&r.user_id===aid&&r.current});
            if(hit&&hit.current) return hit.current;
            var hit2=Object.keys(__usernameAliasMap||{}).map(function(k){return __usernameAliasMap[k]}).find(function(r){return r&&r.user_id===aid&&r.current});
            if(hit2&&hit2.current) return hit2.current;
          }
        }catch(e){}
        return cur||String(postOrName.user||postOrName.username||'anon');
      }
      return resolveCurrentUsername(postOrName);
    }
    function accountNamesMatch(a,b){
      if(!a||!b) return false;
      if(normUserKey(a)===normUserKey(b)) return true;
      var aa=aliasesForUsername(a).map(normUserKey);
      var bb=aliasesForUsername(b).map(normUserKey);
      for(var i=0;i<aa.length;i++){
        if(bb.indexOf(aa[i])>=0) return true;
      }
      return false;
    }
    function sameAccountPost(post, user){
      if(!post||!user) return false;
      if(accountNamesMatch(post.user||post.username, user)) return true;
      var postId=postAccountId(post);
      var myId='';
      try{myId=getPermanentAccountId()}catch(e){}
      if(postId && myId && postId===myId) return true;
      // Compare against alias user_ids for the viewed user
      try{
        var aliases=aliasesForUsername(user);
        for(var i=0;i<aliases.length;i++){
          var row=loadLocalUsernameAliases()[normUserKey(aliases[i])]||__usernameAliasMap[normUserKey(aliases[i])];
          if(row&&row.user_id&&postId&&row.user_id===postId) return true;
        }
      }catch(e){}
      return false;
    }
    async function refreshUsernameAliasMap(force){
      var now=Date.now();
      if(!force && __usernameAliasLoadedAt && (now-__usernameAliasLoadedAt)<60000){
        return __usernameAliasMap;
      }
      seedKnownUsernameAliases();
      try{
        var local=loadLocalUsernameAliases();
        Object.keys(local).forEach(function(k){__usernameAliasMap[k]=local[k]});
      }catch(e){}
      try{
        // Never hang profile/search navigation on a stalled aliases fetch (Telegram/Safari).
        var r=await fetchWithTimeout('/api/game-play?action=list_aliases',{cache:'no-store'},2500);
        var j=await r.json().catch(function(){return {}});
        (j.aliases||[]).forEach(function(row){
          if(!row) return;
          var cur=row.current_username||row.current||'';
          var alias=row.alias||'';
          if(!cur) return;
          var entry={current:cur,user_id:row.user_id||null,at:Date.now()};
          if(alias) __usernameAliasMap[normUserKey(alias)]=entry;
          __usernameAliasMap[normUserKey(cur)]=entry;
          try{saveLocalUsernameAlias(alias||cur,cur,row.user_id||null)}catch(e){}
        });
      }catch(e){}
      __usernameAliasLoadedAt=now;
      return __usernameAliasMap;
    }
    async function serverRenameUsername(oldName, newName, userId){
      oldName=String(oldName||'').replace(/^@/,'').trim();
      newName=String(newName||'').replace(/^@/,'').trim();
      if(!oldName||!newName||normUserKey(oldName)===normUserKey(newName) && oldName===newName){
        // Still allow case-only changes through
      }
      var headers={'Content-Type':'application/json'};
      try{
        if(sb){
          var sess=await sbAuthTimeout(sb.auth.getSession(),8000);
          var token=sess&&sess.data&&sess.data.session&&sess.data.session.access_token;
          if(token) headers.Authorization='Bearer '+token;
        }
      }catch(e){}
      var body={
        action:'rename_username',
        from:oldName,
        to:newName,
        user_id:userId||getPermanentAccountId()||undefined,
        auth_user_id:getAuthUserId()||undefined,
        anon_id:getStableAnonId()||undefined
      };
      var r=await fetch('/api/game-play',{method:'POST',headers:headers,credentials:'include',body:JSON.stringify(body),cache:'no-store'});
      var j=await r.json().catch(function(){return {}});
      if(r.ok && j && j.ok!==false){
        saveLocalUsernameAlias(oldName,newName,j.user_id||userId||getPermanentAccountId());
      }
      return j;
    }
    function applyDisplayUsernameToPost(p){
      if(!p) return p;
      try{
        var shown=displayAuthorName(p);
        if(shown){
          p.user=shown;
          if(p.username!=null) p.username=shown;
        }
      }catch(e){}
      return p;
    }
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
    var PRINT_PACKAGES={
      normal:{id:'normal',label:'NORMAL',price:40,coins:350,title:'Normal',audience:'men'},
      premium:{id:'premium',label:'PREMIUM',price:50,coins:450,title:'Premium',audience:'men'},
      women:{id:'women',label:'WOMEN',price:80,coins:700,title:'Women',audience:'women'}
    };
    function getPrintAudience(){
      var v=((document.getElementById('pe-exposed-by')&&document.getElementById('pe-exposed-by').value)||'').trim().toLowerCase();
      if(v==='men'||v==='women') return v;
      return '';
    }
    function printThroneUrl(){
      if(getPrintAudience()==='women') return (typeof THRONE_PRINT_WOMEN!=='undefined'?THRONE_PRINT_WOMEN:'https://throne.com/mastersan/item/4F85B442-94E8-410D-9504-BCF80A6289B7');
      return 'https://throne.com/mastersan';
    }
    function syncPrintAudiencePackages(){
      var audience=getPrintAudience();
      Array.prototype.forEach.call(document.querySelectorAll('#pe-pack-grid .pe-pack-card'),function(btn){
        var want=String(btn.getAttribute('data-pe-audience')||'men');
        var show=audience ? want===audience : want==='men';
        btn.hidden=!show;
      });
      var note=document.getElementById('pe-pack-note');
      if(note){
        note.textContent=audience==='women'
          ?'Women package: $80. Women will print your photos and expose you in public in front of more girls. Pay on the Throne link for this option.'
          :'Men: 350 Coins pays Normal ($40). 450 pays Premium ($50). All packages can appear in reaction compilations only if you authorize it.';
      }
    }
    function getSelectedPrintPackage(){
      var id=((document.getElementById('pe-package')&&document.getElementById('pe-package').value)||'').trim().toLowerCase();
      return PRINT_PACKAGES[id]||null;
    }
    function getPrintFcCost(pack){
      pack=pack||getSelectedPrintPackage();
      if(pack && Number(pack.coins)>0) return Number(pack.coins);
      if(pack && String(pack.id||'')==='premium') return 450;
      return (typeof FC_COSTS!=='undefined' && Number(FC_COSTS.print)>0)?Number(FC_COSTS.print):350;
    }
    function printCoinsPayLabel(pack){
      pack=pack||getSelectedPrintPackage();
      if(!pack) return 'Pay with Coins';
      return 'Pay '+getPrintFcCost(pack)+' Coins';
    }
    function getPrintPublishPreference(){
      var v=((document.getElementById('pe-publish-public')&&document.getElementById('pe-publish-public').value)||'').trim().toLowerCase();
      if(v==='yes'||v==='true'||v==='1') return 'yes';
      if(v==='no'||v==='false'||v==='0') return 'no';
      return '';
    }
    function getPrintPrivateContacts(){
      return {
        email:((document.getElementById('pe-contact-email')&&document.getElementById('pe-contact-email').value)||'').trim().slice(0,180),
        telegram:((document.getElementById('pe-contact-telegram')&&document.getElementById('pe-contact-telegram').value)||'').trim().slice(0,180),
        other:((document.getElementById('pe-contact-other')&&document.getElementById('pe-contact-other').value)||'').trim().slice(0,180)
      };
    }
    function printPrivateContactReady(contacts){
      contacts=contacts||getPrintPrivateContacts();
      return !!(contacts.email||contacts.telegram||contacts.other);
    }
    function syncPrintPrivateContactUI(){
      var box=document.getElementById('pe-private-contact');
      var pref=getPrintPublishPreference();
      if(!box) return;
      if(pref==='no') box.classList.add('is-open');
      else box.classList.remove('is-open');
    }
    function syncPrintPackagePayLabels(){
      // Print Throne CTA stays price-free: users pick the option on Throne itself.
      var throneUrl=printThroneUrl();
      var throneTop=document.getElementById('pe-pay-throne-top');
      var throneLink=document.getElementById('pe-pay-link');
      var opt=throneTop&&throneTop.closest?throneTop.closest('.pe-pay-opt'):null;
      var womenPay=getPrintAudience()==='women';
      if(opt){
        var lab=opt.querySelector('.pe-pay-label');
        var pr=opt.querySelector('.pe-pay-price');
        var desc=opt.querySelector('.pe-pay-desc');
        if(lab) lab.textContent=womenPay?'Throne · $80':'Throne';
        if(pr){ pr.textContent=womenPay?'$80':''; pr.style.display=womenPay?'block':'none'; }
        if(desc) desc.textContent=womenPay
          ?'Pay $80 on Throne for the women exposure package, then upload your payment screenshot.'
          :'Visit Throne, complete your payment, and choose the option you prefer.';
      }
      if(throneTop){
        throneTop.textContent='Go to Throne';
        try{throneTop.setAttribute('href',throneUrl);throneTop.href=throneUrl}catch(e){}
      }
      if(throneLink){
        throneLink.textContent='Go to Throne';
        try{throneLink.setAttribute('href',throneUrl);throneLink.href=throneUrl}catch(e){}
      }
      var pack=getSelectedPrintPackage();
      var cost=pack?getPrintFcCost(pack):0;
      var lab=document.getElementById('pe-pay-coins-label');
      var price=document.getElementById('pe-pay-coins-price');
      var desc=document.getElementById('pe-pay-coins-desc');
      var coinsBtn=document.getElementById('btn-pe-pay-coins');
      if(lab) lab.textContent=pack?('Pay '+cost+' Coins'):'Pay with Coins';
      if(price) price.textContent=pack?(cost+' Coins · '+pack.title+' $'+pack.price):'350 or 450 Coins';
      if(desc){
        desc.textContent=pack
          ?(pack.id==='women'
            ?'700 Coins is the $80 Women option. Server saves the order, then charges 700 Coins.'
            :pack.id==='premium'
            ?'450 Coins is the $50 Premium option. Server saves the order, then charges 450 Coins.'
            :'350 Coins is the $40 Normal option. Server saves the order, then charges 350 Coins.')
          :'350 Coins = Normal $40. 450 Coins = Premium $50. 700 Coins = Women $80. Server saves the order, then charges the selected package.';
      }
      if(coinsBtn && !window.__printSubmitting) coinsBtn.textContent=printCoinsPayLabel(pack);
    }
    function selectPrintAudience(value){
      value=String(value||'').toLowerCase();
      if(value!=='men'&&value!=='women') return;
      var el=document.getElementById('pe-exposed-by');
      if(el) el.value=value;
      Array.prototype.forEach.call(document.querySelectorAll('#pe-audience-grid .pe-choice'),function(btn){
        var on=String(btn.getAttribute('data-pe-audience')||'')===value;
        btn.classList.toggle('is-selected',on);
        btn.setAttribute('aria-pressed',on?'true':'false');
      });
      syncPrintAudiencePackages();
      var current=getSelectedPrintPackage();
      if(value==='women') selectPrintPackage('women');
      else if(current && current.audience==='women'){
        if(document.getElementById('pe-package')) document.getElementById('pe-package').value='';
        if(document.getElementById('pe-package-price')) document.getElementById('pe-package-price').value='';
        Array.prototype.forEach.call(document.querySelectorAll('#pe-pack-grid .pe-pack-card'),function(btn){
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed','false');
        });
        syncPrintPackagePayLabels();
      }else syncPrintPackagePayLabels();
      try{refreshPrintPayStatus()}catch(e){}
    }
    function selectPrintPackage(packId){
      packId=String(packId||'').toLowerCase();
      var pack=PRINT_PACKAGES[packId];
      if(!pack) return;
      var audience=getPrintAudience();
      if(audience && pack.audience && pack.audience!==audience) return;
      var packEl=document.getElementById('pe-package');
      var priceEl=document.getElementById('pe-package-price');
      if(packEl) packEl.value=pack.id;
      if(priceEl) priceEl.value=String(pack.price);
      Array.prototype.forEach.call(document.querySelectorAll('#pe-pack-grid .pe-pack-card'),function(btn){
        var on=String(btn.getAttribute('data-pe-pack')||'')===pack.id;
        btn.classList.toggle('is-selected',on);
        btn.setAttribute('aria-pressed',on?'true':'false');
      });
      syncPrintPackagePayLabels();
      try{refreshPrintPayStatus()}catch(e){}
    }
    function selectPrintPublishPreference(value){
      value=String(value||'').toLowerCase();
      if(value!=='yes'&&value!=='no') return;
      var el=document.getElementById('pe-publish-public');
      if(el) el.value=value;
      Array.prototype.forEach.call(document.querySelectorAll('#pe-publish-grid .pe-choice'),function(btn){
        var on=String(btn.getAttribute('data-pe-publish')||'')===value;
        btn.classList.toggle('is-selected',on);
        btn.setAttribute('aria-pressed',on?'true':'false');
      });
      syncPrintPrivateContactUI();
      try{refreshPrintPayStatus()}catch(e){}
    }
    function resetPrintPackagePrivacyFields(){
      try{
        if(document.getElementById('pe-package')) document.getElementById('pe-package').value='';
        if(document.getElementById('pe-package-price')) document.getElementById('pe-package-price').value='';
        if(document.getElementById('pe-exposed-by')) document.getElementById('pe-exposed-by').value='';
        Array.prototype.forEach.call(document.querySelectorAll('#pe-audience-grid .pe-choice'),function(btn){
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed','false');
        });
        syncPrintAudiencePackages();
        if(document.getElementById('pe-publish-public')) document.getElementById('pe-publish-public').value='';
        if(document.getElementById('pe-contact-email')) document.getElementById('pe-contact-email').value='';
        if(document.getElementById('pe-contact-telegram')) document.getElementById('pe-contact-telegram').value='';
        if(document.getElementById('pe-contact-other')) document.getElementById('pe-contact-other').value='';
        Array.prototype.forEach.call(document.querySelectorAll('#pe-pack-grid .pe-pack-card'),function(btn){
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed','false');
        });
        Array.prototype.forEach.call(document.querySelectorAll('#pe-publish-grid .pe-choice'),function(btn){
          btn.classList.remove('is-selected');
          btn.setAttribute('aria-pressed','false');
        });
        syncPrintPrivateContactUI();
        syncPrintPackagePayLabels();
      }catch(e){}
    }
    function collectPrintPackagePrivacyMissing(){
      var missing=[];
      var pack=getSelectedPrintPackage();
      var pref=getPrintPublishPreference();
      if(!getPrintAudience()) missing.push('choose men or women');
      if(!pack) missing.push(getPrintAudience()==='women'?'select the Women $80 package':'select a package (Normal / Premium)');
      if(!pref) missing.push('choose public or private publication');
      if(pref==='no' && !printPrivateContactReady()) missing.push('add email, Telegram, or another contact for private delivery');
      return missing;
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
      var pack=getSelectedPrintPackage();
      var packMissing=collectPrintPackagePrivacyMissing();
      var coinCost=pack?getPrintFcCost(pack):0;
      var coinPay=pack?('Pay '+coinCost+' Coins'):'Pay with Coins';
      try{syncPrintPackagePayLabels()}catch(eSyncPay){}
      if(el){
        if(window.__printPayMethod==='fc'){
          el.style.color='#f5c518';
          el.textContent='Payment: '+coinPay+' charges on the server after the order is saved · '+ensurePrintOrderCode()+(pack?' · '+pack.label+' $'+pack.price+' · '+coinCost+' Coins':'');
        }else if(hasProof){
          el.style.color='#f5c518';
          el.textContent='Payment: Throne screenshot attached · '+ensurePrintOrderCode()+(pack?' · '+pack.label+' $'+pack.price:'');
        }else{
          el.style.color='#9a9aa3';
          el.textContent='Payment: upload Throne screenshot or use '+coinPay+' at the bottom'+(pack?' · selected '+pack.label+' $'+pack.price+' · '+coinCost+' Coins':' · 350 Coins = $40 · 450 Coins = $50');
        }
      }
      var missingThrone=[];
      if(photosN<1) missingThrone.push('add 1–5 flyer photos');
      if(photosN>5) missingThrone.push('max 5 flyer photos');
      if(!nameOk) missingThrone.push('fill Name / @ / Telegram');
      missingThrone=missingThrone.concat(packMissing);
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
          hint.textContent='Ready to send Throne request'+(pack?' · '+pack.label+' $'+pack.price:'');
        }
      }
      if(btn && !window.__printSubmitting){
        btn.disabled=missingThrone.length>0;
      }
      if(coinsBtn && !window.__printSubmitting){
        coinsBtn.disabled=!!(photosN<1||photosN>5||!nameOk||!consentOk||packMissing.length);
      }
    }
    window.selectPrintPackage=selectPrintPackage;
    window.selectPrintAudience=selectPrintAudience;
    window.selectPrintPublishPreference=selectPrintPublishPreference;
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
    function scrollToPrintOrder(){
      var el=document.getElementById('pe-order-form');
      if(!el) return;
      try{el.scrollIntoView({behavior:'smooth',block:'start'})}catch(e){
        try{el.scrollIntoView(true)}catch(e2){}
      }
    }
    // Print emblem on Wall / print videos → print panel, then pay/order form.
    function openPrintPayPanel(ev){
      if(ev){try{ev.preventDefault();ev.stopPropagation()}catch(e){}}
      try{openPrintDirty()}catch(e){try{showPanel('print-dirty')}catch(e2){}}
      setTimeout(function(){try{scrollToPrintOrder()}catch(e){}}, 120);
    }
    window.openPrintDirty=openPrintDirty;
    window.scrollToPrintOrder=scrollToPrintOrder;
    window.openPrintPayPanel=openPrintPayPanel;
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
        document.querySelectorAll('#print-jobs-list .pe-job-card.is-playing, #print-jobs-list .pe-job-card[data-pe-active="1"], #wall-print-jobs-list .pe-job-card.is-playing, #wall-print-jobs-list .pe-job-card[data-pe-active="1"]').forEach(function(card){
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
        var mediaWrap=card.querySelector('.pe-job-media');
        if(mediaWrap) bindVideoSeekBar(mediaWrap, v);
      }catch(e){}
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
    function printJobCard(src, poster, p, opts){
      src=printJobNormSrc(src);
      if(!src)return '';
      p=p||{};
      opts=opts||{};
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
      // Emblem inside the video (same role as game-origin badges) → pay-for-print panel.
      var printBadge='<button type="button" class="print-origin-badge" data-open-print-badge="1" aria-label="Get printed — open pay panel" onclick="event.preventDefault();event.stopPropagation();openPrintPayPanel(event)">🖨 Print</button>';
      var likesN=0, hotN=0, cmtN=0, likedMine=false, alreadyHot=false;
      if(pid){
        try{likesN=Number(p.likes||0)||(typeof countUniqueLikers==='function'?countUniqueLikers(p.likedBy,p.reactions):0)||0}catch(e){likesN=Number(p.likes||0)||0}
        try{hotN=typeof postHotCount==='function'?postHotCount(p):Number(p.hotCount||0)||0}catch(e){hotN=Number(p.hotCount||0)||0}
        try{cmtN=Number(p.commentCount||p.comments||p.comments_count||0)||0}catch(e){cmtN=0}
        try{likedMine=!!getMyReaction(p)}catch(e){}
        try{alreadyHot=typeof iAlreadyHotted==='function'&&iAlreadyHotted(pid)}catch(e){}
      }
      // Interaction row on Wall PRINTS and /print completed jobs.
      var acts='<div class="pe-job-acts nf-compact-acts" role="group" aria-label="Print post interactions">'
        +'<button type="button" class="btn btn-like nf-compact-act'+(likedMine?' on liked':'')+'" data-pid="'+esc(pid)+'" aria-label="Like" aria-pressed="'+(likedMine?'true':'false')+'">'
        +'❤️ <span data-likes-id="'+esc(pid)+'">'+likesN+'</span></button>'
        +'<button type="button" class="btn btn-hot nf-compact-act'+(alreadyHot?' on':'')+'" data-nf-id="'+esc(pid)+'" data-nf-compact-hot="1" aria-label="Hot" aria-pressed="'+(alreadyHot?'true':'false')+'">'
        +'🔥 <span data-hot-id="'+esc(pid)+'">'+hotN+'</span></button>'
        +'<button type="button" class="btn nf-compact-act nf-feed-comment" data-nf-act="comment" data-nf-id="'+esc(pid)+'" aria-label="Comments">'
        +'💬 <span data-comments-id="'+esc(pid)+'">'+cmtN+'</span></button>'
        +'<button type="button" class="btn nf-compact-act pe-job-share" data-nf-act="share" data-nf-id="'+esc(pid)+'" aria-label="Share" onclick="event.preventDefault();event.stopPropagation();sharePost && sharePost(\''+String(pid).replace(/'/g,'')+'\')">'
        +'↗ Share</button>'
        +'</div>';
      var metaOpen=pid
        ? (' role="link" tabindex="0" onclick="event.preventDefault();event.stopPropagation();openPrintJobPost('+jsId(pid)+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();event.stopPropagation();openPrintJobPost('+jsId(pid)+')}"')
        : '';
      return '<article class="pe-job-card pe-job-card-interactive" data-pid="'+esc(pid)+'" data-src="'+esc(src)+'" data-poster="'+esc(poster)+'">'
        +'<div class="pe-job-media" role="button" tabindex="0" aria-label="Play completed print video" onclick="if(!event.target.closest(\'.print-origin-badge\')&&!this.parentNode.classList.contains(\'is-playing\'))activatePrintJobVideo(this.parentNode)" onkeydown="if((event.key===\'Enter\'||event.key===\' \')&&!this.parentNode.classList.contains(\'is-playing\')){event.preventDefault();activatePrintJobVideo(this.parentNode)}">'
        +posterHtml
        +'<video class="pe-job-video" playsinline webkit-playsinline preload="none" controlslist="nodownload"'+(poster?' poster="'+esc(poster)+'"':'')+'></video>'
        +'<span class="pe-job-play" aria-hidden="true">▶</span>'
        +printBadge
        +'<span class="pe-job-error" hidden><span class="pe-job-error-text">Could not play</span> <span class="pe-job-retry" onclick="event.stopPropagation();retryPrintJobVideo(this)">Retry</span></span>'
        +'</div>'
        +'<div class="pe-job-meta pe-job-meta-open"'+metaOpen+' aria-label="Open print post">'
        +'<div class="pe-job-title">'+esc(title)+'</div>'
        +'<div class="pe-job-views">'+esc(String(views))+' views</div>'
        +'</div>'
        +acts
        +'</article>';
    }
    function openPrintJobPost(id){
      id=String(id||'');
      if(!id) return;
      try{
        if(typeof setWallFilter==='function') setWallFilter('prints');
        else wallFilter='prints';
      }catch(e){}
      try{if(typeof showPanel==='function') showPanel('wall')}catch(e){}
      try{openDetail(id)}catch(e){toast('Open post #'+id)}
    }
    window.openPrintJobPost=openPrintJobPost;
    function printJobCreatedMs(it){
      try{
        var p=it&&it.p||{};
        var raw=p.created||p.created_at||p.createdAt||0;
        if(typeof raw==='number') return raw>1e12?raw:raw*1000;
        var n=Date.parse(String(raw||''));
        return isFinite(n)?n:0;
      }catch(e){return 0}
    }
    function wirePrintJobsCarousel(root){
      if(!root) return;
      root.querySelectorAll('.pe-jobs-rail').forEach(function(rail){
        if(rail.__peRailWired) return;
        rail.__peRailWired=1;
        var track=rail.querySelector('.wall-prints-stack, .pe-jobs-grid');
        var next=rail.querySelector('[data-pe-rail="next"]');
        var prev=rail.querySelector('[data-pe-rail="prev"]');
        function step(dir){
          if(!track) return;
          var card=track.querySelector('.pe-job-card');
          var w=card?(card.getBoundingClientRect().width+12):Math.max(220, Math.floor(track.clientWidth*0.82));
          try{track.scrollBy({left:dir*w, behavior:'smooth'})}catch(e){track.scrollLeft+=(dir*w)}
        }
        if(next) next.addEventListener('click', function(ev){ev.preventDefault();ev.stopPropagation();step(1)});
        if(prev) prev.addEventListener('click', function(ev){ev.preventDefault();ev.stopPropagation();step(-1)});
      });
    }
    // Exact Print Public completed jobs (MasterSan). Backend /api/videos?print_public=1
    // returns only these IDs — no heuristic expansion of other completed work.
    var PRINT_PUBLIC_POST_IDS=['402611','169199','3235','37602','4685','4416','59996'];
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
      // Allowlisted Print Public jobs are MasterSan publications.
      var user='mastersan';
      try{
        var rawUser=String(row.username||row.user||'').trim();
        if(rawUser && typeof isMasterSanName==='function' && isMasterSanName(rawUser)) user=rawUser.replace(/^@/,'');
        else if(rawUser && isPrintPublicMasterSan({user:rawUser})) user=rawUser.replace(/^@/,'');
      }catch(e){}
      var poster=row.poster||row.thumb_url||'';
      var images=[];
      try{
        [row.media_url,row.image_url,row.video,row.image,poster,row.thumb_url].forEach(function(u){
          if(u&&images.indexOf(u)<0)images.push(u);
        });
      }catch(e){}
      var created=0;
      try{
        var rawC=row.created_at||row.created||row.createdAt||0;
        if(typeof rawC==='number') created=rawC>1e12?rawC:rawC*1000;
        else created=Date.parse(String(rawC||''))||0;
      }catch(e){created=0}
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
        views:row.views||0,
        likes:row.likes_count||row.likes||0,
        created:created,
        created_at:row.created_at||row.created||''
      };
      return {p:p,src:src};
    }
    function isPrintPublicMasterSan(p){
      if(!p) return false;
      var u=String(p.user||p.username||p.author||'').trim();
      if(typeof isMasterSanName==='function') return isMasterSanName(u);
      return /^@?mastersan\d*$/i.test(u)||/^master_san$/i.test(u);
    }
    function renderPrintJobsInto(box, list, layout){
      if(!box) return;
      layout=layout||'grid';
      var html=list.map(function(it){
        var p=it.p||{};
        try{
          var live=(posts||[]).concat(window.__videoCache||[]).concat(window.normalFeedPosts||[]).find(function(x){return String(x.id)===String(p.id)});
          if(live) p=Object.assign({},p,live);
          if(typeof findPostAnywhere==='function'){
            var anywhere=findPostAnywhere(p.id);
            if(anywhere) p=Object.assign({},p,anywhere);
          }
        }catch(e){}
        var poster='';
        try{poster=videoPosterOf(p,it.src)||p.poster||p.thumb_url||''}catch(e){poster=p.poster||p.thumb_url||''}
        var views=(typeof displayViews==='function')?displayViews(p.views||0):(p.views||0);
        return printJobCard(it.src, poster, Object.assign({}, p, {
          id:p.id,
          title:p.title||p.desc||p.description||'Completed print',
          desc:p.desc||p.description||'',
          views:views
        }), {interactive:true});
      }).join('');
      var trackClass=layout==='stack'?'wall-prints-stack':'pe-jobs-grid';
      if(!html){
        box.innerHTML=layout==='stack'
          ?'<div class="wall-prints-empty">Print videos from @mastersan appear here.</div>'
          :'<div class="pe-jobs-empty">Completed print videos appear here when available.</div>';
        return;
      }
      box.innerHTML='<div class="pe-jobs-rail" data-pe-layout="'+esc(layout)+'">'
        +'<button type="button" class="pe-rail-nav pe-rail-prev" data-pe-rail="prev" aria-label="Previous print video">‹</button>'
        +'<div class="'+trackClass+'">'+html+'</div>'
        +'<button type="button" class="pe-rail-nav pe-rail-next" data-pe-rail="next" aria-label="Next print video">➡️</button>'
        +'</div>';
      observePrintJobGallery(box);
      wirePrintJobsCarousel(box);
    }
    async function loadPrintJobs(opts){
      opts=opts||{};
      var box=document.getElementById('print-jobs-list');
      var wallBox=document.getElementById('wall-print-jobs-list');
      if(!box && !wallBox)return;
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
        // Hard cap: allowlist + mastersan-only (Prints in Public).
        var allow={};
        PRINT_PUBLIC_POST_IDS.forEach(function(id){allow[id]=1});
        list=list.filter(function(it){
          return it&&it.p&&allow[String(it.p.id)]
            &&!(typeof isStoryPost==='function'&&isStoryPost(it.p))
            &&isPrintPublicMasterSan(it.p);
        });
        // Newest → oldest for mobile swipe and desktop grids.
        list.sort(function(a,b){
          var db=printJobCreatedMs(b)-printJobCreatedMs(a);
          if(db) return db;
          return PRINT_PUBLIC_POST_IDS.indexOf(String(a.p.id))-PRINT_PUBLIC_POST_IDS.indexOf(String(b.p.id));
        });
        window.__peJobsAll=list.slice();
        window.__peJobsShowAll=false;
      }catch(e){list=[]}
      if(box) renderPrintJobsInto(box, list, 'grid');
      if(wallBox) renderPrintJobsInto(wallBox, list, 'stack');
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
      Array.prototype.forEach.call(document.querySelectorAll('#pe-pack-grid .pe-pack-card'),function(btn){
        btn.addEventListener('click', function(){
          selectPrintPackage(btn.getAttribute('data-pe-pack'));
        });
      });
      Array.prototype.forEach.call(document.querySelectorAll('#pe-audience-grid .pe-choice'),function(btn){
        btn.addEventListener('click', function(){
          selectPrintAudience(btn.getAttribute('data-pe-audience'));
        });
      });
      try{syncPrintAudiencePackages()}catch(eAud){}
      Array.prototype.forEach.call(document.querySelectorAll('#pe-publish-grid .pe-choice'),function(btn){
        btn.addEventListener('click', function(){
          selectPrintPublishPreference(btn.getAttribute('data-pe-publish'));
        });
      });
      ['pe-contact-email','pe-contact-telegram','pe-contact-other'].forEach(function(id){
        var input=document.getElementById(id);
        if(input) input.addEventListener('input', function(){try{refreshPrintPayStatus()}catch(e){}});
      });
      try{syncPrintPrivateContactUI()}catch(e){}
      try{syncPrintPackagePayLabels()}catch(e){}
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
      var pack=getSelectedPrintPackage();
      var publishPref=getPrintPublishPreference();
      var contacts=getPrintPrivateContacts();
      var packMissing=collectPrintPackagePrivacyMissing();
      if(packMissing.length){
        toast(packMissing[0].charAt(0).toUpperCase()+packMissing[0].slice(1));
        refreshPrintPayStatus();
        return false;
      }

      var wantFc=!!(opts.forceFc || window.__printPayMethod==='fc' || window.__printPaidFC);
      var coinCost=getPrintFcCost(pack);
      if(!wantFc && !peProofData){
        toast('Upload a Throne payment screenshot, or use Pay '+coinCost+' Coins at the bottom');
        refreshPrintPayStatus();
        return false;
      }

      var orderCode=ensurePrintOrderCode();
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var btn=document.getElementById('btn-pe-submit');
      var coinsBtn=document.getElementById('btn-pe-pay-coins');
      window.__printSubmitting=true;
      if(btn){btn.disabled=true;btn.setAttribute('data-label',btn.textContent);btn.textContent='Sending…'}
      if(coinsBtn){coinsBtn.disabled=true;coinsBtn.setAttribute('data-label',coinsBtn.textContent);coinsBtn.textContent=wantFc?('Charging '+coinCost+' Coins…'):'Please wait…'}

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
            payment_proof:paymentProof||'',
            package:pack.id,
            package_id:pack.id,
            package_label:pack.label,
            package_price:pack.price,
            exposed_by:getPrintAudience()||pack.audience||'',
            publish_public:publishPref,
            publication_preference:publishPref,
            contact_email:publishPref==='no'?contacts.email:'',
            contact_telegram:publishPref==='no'?contacts.telegram:'',
            contact_other:publishPref==='no'?contacts.other:''
          })
        });
        var apiJson=await apiRes.json().catch(function(){return{}});
        if(!apiRes.ok || !apiJson || apiJson.ok!==true){
          var msg=(apiJson&&(apiJson.message||apiJson.error))||('Print rejected ('+apiRes.status+')');
          toast(msg);
          return false;
        }

        var paidVia=apiJson.paid_via||paymentMethod;
        var amountLabel=apiJson.amount||(wantFc?(coinCost+' Coins'):('$'+(pack.price||40)));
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
          status:apiJson.status||'submitted',
          package:pack.id,
          package_label:pack.label,
          package_price:pack.price,
          publish_public:publishPref,
          contact_email:publishPref==='no'?contacts.email:'',
          contact_telegram:publishPref==='no'?contacts.telegram:'',
          contact_other:publishPref==='no'?contacts.other:''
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
          resetPrintPackagePrivacyFields();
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
            :('Order saved · '+pack.label+' $'+pack.price+' · '+orderCode)));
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
          coinsBtn.textContent=coinsBtn.getAttribute('data-label')||printCoinsPayLabel();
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


    /* ========== RUIN ROULETTE (100) ========== */
    var rouletteAngle=0;
    var rouletteSpinning=false;
    var lastRouletteOpt=null;
    var lastRoulettePlayId=null;
    var PAY10_URL=(typeof THRONE_PACK_10!=='undefined'?THRONE_PACK_10:'https://throne.com/mastersan/item/13E99487-F711-43D2-9845-BEF75A3F8CCB');
    var ROULETTE_OPTIONS = [
      {title:'Pin a public post for free', desc:'You win a free pin. Publish a new public post and it pins with no coin cost.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication', requireMedia:true},
      {title:'Pin a public post for free', desc:'You win a free pin. Publish a new public post and it pins with no coin cost.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication', requireMedia:true},
      {title:'Pin a public post for free', desc:'You win a free pin. Publish a new public post and it pins with no coin cost.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication', requireMedia:true},
      {title:'Pin a public post for free', desc:'You win a free pin. Publish a new public post and it pins with no coin cost.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication', requireMedia:true},
      {title:'Pin a public post for free', desc:'You win a free pin. Publish a new public post and it pins with no coin cost.', pay:false, color:'#f5c518', pin:true, pin_prize:true, rewardKind:'pin_new_publication', requireMedia:true},
      {title:'Claim 10 coins', desc:'You win 10 coins. They are added to your balance.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10', requireMedia:false},
      {title:'Claim 10 coins', desc:'You win 10 coins. They are added to your balance.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10', requireMedia:false},
      {title:'Claim 10 coins', desc:'You win 10 coins. They are added to your balance.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10', requireMedia:false},
      {title:'Claim 10 coins', desc:'You win 10 coins. They are added to your balance.', pay:false, color:'#f5c518', coins:10, coins_prize:true, rewardKind:'coins_10', requireMedia:false},
      {title:'Win free verification', desc:'You win free verification. The verified badge is granted to your account.', pay:false, color:'#22c55e', verification:true, verification_prize:true, rewardKind:'verification', requireMedia:false},
      {title:'Confess your dirtiest adult diaper fantasy', desc:'Confess your dirtiest adult diaper fantasy', pay:false, color:'#e8590c', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your dirtiest adult diaper fantasy', taskKind:'confess', requireMedia:false},
      {title:'Confess that you love drinking piss', desc:'Confess that you love drinking piss', pay:false, color:'#37b24d', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess that you love drinking piss', taskKind:'confess', requireMedia:false},
      {title:'Confess how small and pathetic your dick is', desc:'Confess how small and pathetic your dick is', pay:false, color:'#9c36b5', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess how small and pathetic your dick is', taskKind:'confess', requireMedia:false},
      {title:'Confess you\'re a complete cuckold loser', desc:'Confess you\'re a complete cuckold loser', pay:false, color:'#f08c00', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess you\'re a complete cuckold loser', taskKind:'confess', requireMedia:false},
      {title:'Confess your foot fetish in graphic detail', desc:'Confess your foot fetish in graphic detail', pay:false, color:'#74b816', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your foot fetish in graphic detail', taskKind:'confess', requireMedia:false},
      {title:'Confess you love wearing dirty socks for days', desc:'Confess you love wearing dirty socks for days', pay:false, color:'#5b21b6', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess you love wearing dirty socks for days', taskKind:'confess', requireMedia:false},
      {title:'Confess you shit yourself and get off on it', desc:'Confess you shit yourself and get off on it', pay:false, color:'#4c1d95', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess you shit yourself and get off on it', taskKind:'confess', requireMedia:false},
      {title:'Confess your most humiliating bathroom moment', desc:'Confess your most humiliating bathroom moment', pay:false, color:'#7048e8', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your most humiliating bathroom moment', taskKind:'confess', requireMedia:false},
      {title:'Confess you\'re a sissy who worships feet and socks', desc:'Confess you\'re a sissy who worships feet and socks', pay:false, color:'#ae3ec9', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess you\'re a sissy who worships feet and socks', taskKind:'confess', requireMedia:false},
      {title:'Confess your scat play desires', desc:'Confess your scat play desires', pay:false, color:'#c2255c', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your scat play desires', taskKind:'confess', requireMedia:false},
      {title:'Confess your micropenis humiliation', desc:'Confess your micropenis humiliation', pay:false, color:'#4263eb', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your micropenis humiliation', taskKind:'confess', requireMedia:false},
      {title:'Confess you get hard being publicly exposed', desc:'Confess you get hard being publicly exposed', pay:false, color:'#e03131', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess you get hard being publicly exposed', taskKind:'confess', requireMedia:false},
      {title:'Confess your cuckold fantasy involving your girlfriend', desc:'Confess your cuckold fantasy involving your girlfriend', pay:false, color:'#c92a2a', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your cuckold fantasy involving your girlfriend', taskKind:'confess', requireMedia:false},
      {title:'Confess you piss yourself at work or in public', desc:'Confess you piss yourself at work or in public', pay:false, color:'#1c7ed6', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess you piss yourself at work or in public', taskKind:'confess', requireMedia:false},
      {title:'Confess your ultimate humiliation fantasy', desc:'Confess your ultimate humiliation fantasy', pay:false, color:'#0ca678', loss_task:'confess_something', confession:true, wall_confessions:true, questionText:'Confess your ultimate humiliation fantasy', taskKind:'confess', requireMedia:false},
      {title:'Take a photo of your dirty socks and post it', desc:'Take a photo of your dirty socks and post it', pay:false, color:'#e8590c', requireMedia:true},
      {title:'Write "I have a tiny dick" on your body and post proof', desc:'Write "I have a tiny dick" on your body and post proof', pay:false, color:'#37b24d', requireMedia:true},
      {title:'Post a video sniffing your own dirty feet', desc:'Post a video sniffing your own dirty feet', pay:false, color:'#9c36b5', requireMedia:true},
      {title:'Wear an adult diaper and post a photo of it', desc:'Wear an adult diaper and post a photo of it', pay:false, color:'#f08c00', requireMedia:true},
      {title:'Record yourself saying "I\'m a worthless cuck" and post it', desc:'Record yourself saying "I\'m a worthless cuck" and post it', pay:false, color:'#74b816', requireMedia:true},
      {title:'Post a clear photo of your small penis', desc:'Post a clear photo of your small penis', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Lick your dirty socks on camera and post the video', desc:'Lick your dirty socks on camera and post the video', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'Take a piss selfie in the bathroom and post it', desc:'Take a piss selfie in the bathroom and post it', pay:false, color:'#7048e8', requireMedia:true},
      {title:'Write a humiliating caption on a photo of yourself and post it', desc:'Write a humiliating caption on a photo of yourself and post it', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Post a photo of your feet after a long day (dirty)', desc:'Post a photo of your feet after a long day (dirty)', pay:false, color:'#c2255c', requireMedia:true},
      {title:'Post a video of you begging for foot worship', desc:'Post a video of you begging for foot worship', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Post a photo of your dirty underwear', desc:'Post a photo of your dirty underwear', pay:false, color:'#e03131', requireMedia:true},
      {title:'Take a bathroom photo showing how small your cock is', desc:'Take a bathroom photo showing how small your cock is', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Record a video saying "I\'m a marica with a micro penis"', desc:'Record a video saying "I\'m a marica with a micro penis"', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Post a photo of yourself in an adult diaper', desc:'Post a photo of yourself in an adult diaper', pay:false, color:'#0ca678', requireMedia:true},
      {title:'Sniff your own piss-soaked socks on camera', desc:'Sniff your own piss-soaked socks on camera', pay:false, color:'#e8590c', requireMedia:true},
      {title:'Write "tiny dick loser" on your forehead and post a selfie', desc:'Write "tiny dick loser" on your forehead and post a selfie', pay:false, color:'#37b24d', requireMedia:true},
      {title:'Post a video of you smelling your own shit-stained underwear', desc:'Post a video of you smelling your own shit-stained underwear', pay:false, color:'#9c36b5', requireMedia:true},
      {title:'Take a photo of your feet in dirty socks and post it', desc:'Take a photo of your feet in dirty socks and post it', pay:false, color:'#f08c00', requireMedia:true},
      {title:'Record yourself confessing you\'re a cuck while looking at the camera', desc:'Record yourself confessing you\'re a cuck while looking at the camera', pay:false, color:'#74b816', requireMedia:true},
      {title:'Post a photo of your small dick next to a ruler', desc:'Post a photo of your small dick next to a ruler', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Wear dirty socks for 24h and post a close-up', desc:'Wear dirty socks for 24h and post a close-up', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'Post a video of you drinking your own piss', desc:'Post a video of you drinking your own piss', pay:false, color:'#7048e8', requireMedia:true},
      {title:'Write "I\'m a pathetic diaper pig" on paper and hold it while posting', desc:'Write "I\'m a pathetic diaper pig" on paper and hold it while posting', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Post a photo of your face with "cuck" written on it', desc:'Post a photo of your face with "cuck" written on it', pay:false, color:'#c2255c', requireMedia:true},
      {title:'Record a video of you licking the floor or something dirty', desc:'Record a video of you licking the floor or something dirty', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Post a photo of your ass in a diaper', desc:'Post a photo of your ass in a diaper', pay:false, color:'#e03131', requireMedia:true},
      {title:'Take a photo of your feet and say "worship these" in the caption', desc:'Take a photo of your feet and say "worship these" in the caption', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Post a video of you saying "I love being a sissy loser"', desc:'Post a video of you saying "I love being a sissy loser"', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Write "small dick" on your cock and post a photo', desc:'Write "small dick" on your cock and post a photo', pay:false, color:'#0ca678', requireMedia:true},
      {title:'Post a photo of your dirty socks with "sniff me" written', desc:'Post a photo of your dirty socks with "sniff me" written', pay:false, color:'#e8590c', requireMedia:true},
      {title:'Record yourself begging to be exposed more', desc:'Record yourself begging to be exposed more', pay:false, color:'#37b24d', requireMedia:true},
      {title:'Post a photo of yourself pissing in a diaper', desc:'Post a photo of yourself pissing in a diaper', pay:false, color:'#9c36b5', requireMedia:true},
      {title:'Take a close-up of your micropenis and post it', desc:'Take a close-up of your micropenis and post it', pay:false, color:'#f08c00', requireMedia:true},
      {title:'Post a video of you smelling your own feet for 30 seconds', desc:'Post a video of you smelling your own feet for 30 seconds', pay:false, color:'#74b816', requireMedia:true},
      {title:'Write "I\'m a cornudo" 10 times on paper and post the photo', desc:'Write "I\'m a cornudo" 10 times on paper and post the photo', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Post a photo of your bathroom with your dirty underwear on the floor', desc:'Post a photo of your bathroom with your dirty underwear on the floor', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'Record a video of you saying "my dick is useless"', desc:'Record a video of you saying "my dick is useless"', pay:false, color:'#7048e8', requireMedia:true},
      {title:'Post a photo of your feet after stepping on something dirty', desc:'Post a photo of your feet after stepping on something dirty', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Take a photo of your face while wearing a diaper', desc:'Take a photo of your face while wearing a diaper', pay:false, color:'#c2255c', requireMedia:true},
      {title:'Post a video of you licking dirty socks', desc:'Post a video of you licking dirty socks', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Write "piss pig" on your body and post proof', desc:'Write "piss pig" on your body and post proof', pay:false, color:'#e03131', requireMedia:true},
      {title:'Post a photo of your small cock in a bathroom mirror', desc:'Post a photo of your small cock in a bathroom mirror', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Record yourself saying "I deserve to be ruined"', desc:'Record yourself saying "I deserve to be ruined"', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Post a photo of your dirty socks with cum on them (or pretend)', desc:'Post a photo of your dirty socks with cum on them (or pretend)', pay:false, color:'#0ca678', requireMedia:true},
      {title:'Take a photo of your ass and say "cuck me"', desc:'Take a photo of your ass and say "cuck me"', pay:false, color:'#e8590c', requireMedia:true},
      {title:'Post a video of you confessing your scat fetish', desc:'Post a video of you confessing your scat fetish', pay:false, color:'#37b24d', requireMedia:true},
      {title:'Write "diaper baby" on your chest and post a selfie', desc:'Write "diaper baby" on your chest and post a selfie', pay:false, color:'#9c36b5', requireMedia:true},
      {title:'Post a photo of your feet in used socks', desc:'Post a photo of your feet in used socks', pay:false, color:'#f08c00', requireMedia:true},
      {title:'Record a video of you pissing yourself', desc:'Record a video of you pissing yourself', pay:false, color:'#74b816', requireMedia:true},
      {title:'Post a photo of your face with "tiny dick faggot" written', desc:'Post a photo of your face with "tiny dick faggot" written', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Take a photo of your dirty underwear after wearing it for days', desc:'Take a photo of your dirty underwear after wearing it for days', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'Post a video of you begging for more humiliation', desc:'Post a video of you begging for more humiliation', pay:false, color:'#7048e8', requireMedia:true},
      {title:'Write "I\'m a loser with a micro penis" and hold it up', desc:'Write "I\'m a loser with a micro penis" and hold it up', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Post a photo of your feet and toes close-up', desc:'Post a photo of your feet and toes close-up', pay:false, color:'#c2255c', requireMedia:true},
      {title:'Record yourself saying "I love being a cuckold"', desc:'Record yourself saying "I love being a cuckold"', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Post a photo of yourself in a bathroom looking pathetic', desc:'Post a photo of yourself in a bathroom looking pathetic', pay:false, color:'#e03131', requireMedia:true},
      {title:'Take a photo of your small dick and post it with a humiliating caption', desc:'Take a photo of your small dick and post it with a humiliating caption', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Post a video of you sniffing your own dirty socks', desc:'Post a video of you sniffing your own dirty socks', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Write "exposed forever" on your body and post it', desc:'Write "exposed forever" on your body and post it', pay:false, color:'#0ca678', requireMedia:true},
      {title:'Post a photo of your ass in dirty underwear', desc:'Post a photo of your ass in dirty underwear', pay:false, color:'#e8590c', requireMedia:true},
      {title:'Record a video of you saying "my girlfriend would laugh at my dick"', desc:'Record a video of you saying "my girlfriend would laugh at my dick"', pay:false, color:'#37b24d', requireMedia:true},
      {title:'Post a photo of your feet after a long day of work', desc:'Post a photo of your feet after a long day of work', pay:false, color:'#9c36b5', requireMedia:true},
      {title:'Take a photo of your face while pissing or in the bathroom', desc:'Take a photo of your face while pissing or in the bathroom', pay:false, color:'#f08c00', requireMedia:true},
      {title:'Post a video of you licking your own feet', desc:'Post a video of you licking your own feet', pay:false, color:'#74b816', requireMedia:true},
      {title:'Write "I\'m a pathetic sissy" on paper and post the photo', desc:'Write "I\'m a pathetic sissy" on paper and post the photo', pay:false, color:'#5b21b6', requireMedia:true},
      {title:'Post a photo of your dirty socks with "worship these"', desc:'Post a photo of your dirty socks with "worship these"', pay:false, color:'#4c1d95', requireMedia:true},
      {title:'Record yourself confessing you get off on being ruined', desc:'Record yourself confessing you get off on being ruined', pay:false, color:'#7048e8', requireMedia:true},
      {title:'Post a photo of your micropenis with a measuring tape', desc:'Post a photo of your micropenis with a measuring tape', pay:false, color:'#ae3ec9', requireMedia:true},
      {title:'Take a photo of your diapered ass and post it', desc:'Take a photo of your diapered ass and post it', pay:false, color:'#c2255c', requireMedia:true},
      {title:'Post a video of you saying "I deserve public exposure"', desc:'Post a video of you saying "I deserve public exposure"', pay:false, color:'#4263eb', requireMedia:true},
      {title:'Write "cuck loser" on your forehead and take a selfie', desc:'Write "cuck loser" on your forehead and take a selfie', pay:false, color:'#e03131', requireMedia:true},
      {title:'Post a photo of your feet in the dirtiest socks you have', desc:'Post a photo of your feet in the dirtiest socks you have', pay:false, color:'#c92a2a', requireMedia:true},
      {title:'Record a video of you begging to be treated like a toilet', desc:'Record a video of you begging to be treated like a toilet', pay:false, color:'#1c7ed6', requireMedia:true},
      {title:'Post a photo of yourself looking as pathetic as possible with a humiliating caption', desc:'Post a photo of yourself looking as pathetic as possible with a humiliating caption', pay:false, color:'#0ca678', requireMedia:true}
    ];
    window.ROULETTE_OPTIONS=ROULETTE_OPTIONS;
    var FC_PACKS = [
      {usd:5, coins:60, url:THRONE_PACK_5, paypal:PAYPAL_ME+'/5'},
      {usd:10, coins:110, url:THRONE_PACK_10, paypal:PAYPAL_ME+'/10'},
      {usd:25, coins:300, url:THRONE_PACK_25, paypal:PAYPAL_ME+'/25'},
      {usd:50, coins:600, url:THRONE_PACK_50, paypal:PAYPAL_ME+'/50'},
      {usd:99, coins:1200, url:THRONE_PACK_99, paypal:PAYPAL_ME+'/99'}
    ];
    var FC_COSTS = {pin:10, pin7:10, pin30:10, print:350, print_premium:450, roulette:10, roulette_spin:10, roulette_pack:10, dice:10, dice_roll:10, dice_pack:10, tic_tac_toe_pack:10, triki_pack:10, delete:10, vanish:200, page:1000};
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
      roulette:{label:'Roulette',tag:'game_badge_roulette',panel:'roulette',emoji:'🎡'},
      dice:{label:'Dice',tag:'game_badge_dice',panel:'dice',emoji:'🎲'},
      tic_tac_toe:{label:'Tic Tac Toe',tag:'game_badge_ttt',panel:'challenges',emoji:'🎮'},
      challenges:{label:'Challenge',tag:'game_badge_challenge',panel:'challenges',emoji:'🏆'}
    };
    // Normalize game_type / game_origin / tag aliases → RS_GAME_BADGES key. Never use titles.
    function normalizeGameOriginId(raw){
      var s=String(raw==null?'':raw).toLowerCase().replace(/^#/,'').trim();
      if(!s) return '';
      if(s.indexOf('game_origin:')===0) s=s.slice('game_origin:'.length);
      if(s.indexOf('game_badge_')===0) s=s.slice('game_badge_'.length);
      s=s.replace(/-/g,'_').replace(/\s+/g,'_');
      if(s==='ttt'||s==='triki'||s==='tictactoe'||s==='tic_tac_toe') return 'tic_tac_toe';
      if(s==='ruin_roulette'||s==='roulette') return 'roulette';
      if(s==='exposure_dice'||s==='dice') return 'dice';
      if(s==='challenge'||s==='challenges') return 'challenges';
      if(RS_GAME_BADGES[s]) return s;
      return '';
    }
    function detectGameOrigin(p){
      if(!p) return '';
      // Prefer explicit game identity fields (never title / description text).
      try{
        var fromField=normalizeGameOriginId(p.game_type||p.gameType||p.game_origin||p.gameOrigin||'');
        if(fromField) return fromField;
      }catch(e){}
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg)) tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      for(var i=0;i<tg.length;i++){
        if(tg[i].indexOf('game_origin:')===0||tg[i].indexOf('game_type:')===0){
          var go=normalizeGameOriginId(tg[i].indexOf('game_type:')===0?tg[i].slice('game_type:'.length):tg[i]);
          if(go) return go;
        }
      }
      // Structured badge / task tags stamped at consented game-proof publish.
      if(tg.indexOf('game_badge_roulette')>=0||tg.indexOf('roulette_task')>=0) return 'roulette';
      if(tg.indexOf('game_badge_dice')>=0||tg.indexOf('exposure_dice')>=0) return 'dice';
      if(tg.indexOf('game_badge_ttt')>=0||tg.indexOf('ttt_challenge')>=0) return 'tic_tac_toe';
      if(tg.indexOf('game_badge_challenge')>=0||tg.indexOf('challenge_proof')>=0) return 'challenges';
      // Exact game-id tags only (no title/desc heuristics).
      if(tg.indexOf('roulette')>=0) return 'roulette';
      if(tg.indexOf('dice')>=0) return 'dice';
      if(tg.indexOf('tic_tac_toe')>=0) return 'tic_tac_toe';
      return '';
    }
    function gameOriginBadgeHtml(p){
      var id=detectGameOrigin(p);
      if(!id||!RS_GAME_BADGES[id]) return '';
      // Privacy / moderation: never offer game navigation on held, hidden, or removed pubs.
      try{
        if(typeof postHasExtendSafetyHold==='function'&&postHasExtendSafetyHold(p)) return '';
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p)) return '';
        if(typeof isDeletedId==='function'&&p.id!=null&&isDeletedId(p.id)) return '';
      }catch(e){}
      var b=RS_GAME_BADGES[id];
      var label=((b.emoji?b.emoji+' ':'')+b.label).trim();
      return '<button type="button" class="game-origin-badge" data-open-game-badge="'+esc(id)+'" aria-label="Open '+esc(b.label)+' game">'+esc(label)+'</button>';
    }
    function openGameFromBadge(id){
      id=String(id||'');
      if(id==='roulette'){ try{window.__gamesToolReturn=null;openRoulette()}catch(e){showPanel('roulette')} return; }
      if(id==='dice'){ try{window.__gamesToolReturn=null;openDiceGame()}catch(e){showPanel('dice')} return; }
      if(id==='tic_tac_toe'){ try{openChallengesHub();startTicTacToeMenu()}catch(e){showPanel('challenges')} return; }
      if(id==='challenges'){ try{openChallengesHub()}catch(e){showPanel('challenges')} return; }
    }
    function isPublicIaPost(p){
      if(!p)return false;
      var tg=p.tags||[];
      if(typeof tg==='string'){try{tg=JSON.parse(tg)}catch(e){tg=[]}}
      if(!Array.isArray(tg))tg=[];
      tg=tg.map(function(x){return String(x||'').toLowerCase().replace(/^#/,'')});
      if(tg.indexOf('public_ia')>=0||tg.indexOf('generated_public_ia')>=0||tg.indexOf('public-ia')>=0) return true;
      var title=String(p.title||'').toLowerCase();
      return title.indexOf('public ia')>=0||title==='public ia'||title.indexOf('published public ia')>=0;
    }
    window.isPublicIaPost=isPublicIaPost;
    function publicIaBadgeHtml(p){
      if(!isPublicIaPost(p)) return '';
      try{
        if(typeof postHasExtendSafetyHold==='function'&&postHasExtendSafetyHold(p)) return '';
        if(typeof isAdminHiddenPost==='function'&&isAdminHiddenPost(p)) return '';
        if(typeof isDeletedId==='function'&&p.id!=null&&isDeletedId(p.id)) return '';
      }catch(e){}
      return '<button type="button" class="public-ia-badge" data-open-public-ia="1" aria-label="Open Public IA Generador">PUBLIC IA</button>';
    }
    window.publicIaBadgeHtml=publicIaBadgeHtml;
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
      return title.indexOf('PIN A NEW PUBLICATION')>=0 || title.indexOf('PINNED 48')>=0 || title.indexOf('PIN A PUBLIC POST')>=0;
    }
    function isCoinsRewardTask(task){
      if(!task) return false;
      var kind=String(task.rewardKind||task.reward_kind||'').toLowerCase();
      if(kind==='coins_10'||kind==='coins'||kind==='coin_prize') return true;
      if(task.coins_prize||task.coinsPrize) return true;
      var title=String(task.title||'').toLowerCase();
      return title.indexOf('win 10 coins')>=0 || title.indexOf('claim 10 coins')>=0 || (title.indexOf('10 coins')>=0 && title.indexOf('win')>=0);
    }
    function isVerificationRewardTask(task){
      if(!task) return false;
      var kind=String(task.rewardKind||task.reward_kind||'').toLowerCase();
      if(kind==='verification'||kind==='verified'||kind==='verified_badge') return true;
      if(task.verification_prize||task.verificationPrize||task.verification) return true;
      var title=String(task.title||'').toLowerCase();
      return title.indexOf('free verification')>=0 || title.indexOf('win verification')>=0;
    }
    function isRouletteConfessionOpt(opt){
      if(!opt) return false;
      return !!(opt.confession||opt.wall_confessions||String(opt.loss_task||'')==='confess_something'||String(opt.taskKind||'')==='confess');
    }
    function rouletteCoinsAmount(optOrTask){
      var n=Number((optOrTask&&(optOrTask.coins!=null?optOrTask.coins:optOrTask.coin_amount))||10);
      if(!isFinite(n)||n<=0) n=10;
      return Math.min(100, Math.floor(n));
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
        }).then(function(j){
          if(j && j.ok===false && j.error==='pending_cap'){
            try{
              // Do not keep a local 16th mission when the server rejects capacity.
              if(!isCapacityExemptGameTask(task) && !isInactiveGameTaskStatus(task.status)){
                var arr=listGameTasksForUser().filter(function(t){return !(t&&t.id===task.id)});
                persistGameTasksForUser(arr);
                try{markProgressiveTaskInactive(task,'deleted')}catch(eMark){}
                try{toast(j.message||('Capacity full ('+pendingTaskCapacityLabel()+')'))}catch(eT){}
                try{renderProgressiveTasks(task.gameId||'dice')}catch(eR){}
              }
            }catch(eCap){}
          }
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
        var redelete=[];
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
          var localSt=String(cur.status||'');
          var remoteSt=String(remote.status||'');
          if(localSt==='deleted' || localSt==='skipped'){
            // Local terminal delete/skip wins over stale remote assigned/accepted rows.
            if(remoteSt!==localSt){
              byId[id]=Object.assign({},remote,cur,{status:localSt,updatedAt:Math.max(localAt,remoteAt,Date.now())});
              if(localSt==='deleted') redelete.push(byId[id]);
            }else if(remoteAt>=localAt){
              byId[id]=Object.assign({},cur,remote,{status:localSt});
            }
            return;
          }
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
        // Re-assert server delete when local was deleted but remote was still active.
        redelete.forEach(function(t){
          try{
            apiGamePlay({
              action:'delete_pending_task',
              task_id:t.id,
              play_id:'del_resync_'+t.id,
              game:t.gameId||'',
              user:coinUserId(),
              reason:t.deleteReason||'user_delete_resync'
            }).catch(function(){});
          }catch(eRe){}
        });
        return merged;
      }catch(e){return []}
    }
    window.isPinPublicationTask=isPinPublicationTask;
    window.isCoinsRewardTask=isCoinsRewardTask;
    window.rouletteCoinsAmount=rouletteCoinsAmount;
    window.pullPendingTasksFromServer=pullPendingTasksFromServer;
    function findGameTask(taskId){
      var arr=listGameTasksForUser();
      for(var i=0;i<arr.length;i++) if(arr[i]&&String(arr[i].id)===String(taskId)) return arr[i];
      return null;
    }
    function findGameTaskBySession(gameId, sessionId){
      var arr=listGameTasksForUser();
      var fallback=null;
      for(var i=0;i<arr.length;i++){
        var t=arr[i];
        if(!t) continue;
        if(String(t.gameId||'')!==String(gameId||'') || String(t.sessionId||'')!==String(sessionId||'')) continue;
        // Prefer an active row; never revive deleted/skipped via session match.
        if(!isInactiveGameTaskStatus(t.status)) return t;
        if(!fallback) fallback=t;
      }
      return fallback;
    }
    function assignGameTask(opts){
      opts=opts||{};
      var gameId=String(opts.gameId||'challenges');
      var sessionId=String(opts.sessionId||opts.playId||('sess_'+Date.now().toString(36)));
      var existing=findGameTaskBySession(gameId, sessionId);
      // Deleted/skipped tasks stay terminal — spawn a fresh task for a new accept/save.
      if(existing && isInactiveGameTaskStatus(existing.status) && String(existing.status)!=='completed'){
        existing=null;
      }
      if(existing && existing.status!=='completed'){
        // Idempotent: same match/spin never duplicates a pending task.
        // Explicit null challengeId/taskKind must clear prior pollution (never keep stale routing).
        if(Object.prototype.hasOwnProperty.call(opts,'challengeId')) existing.challengeId=opts.challengeId||null;
        else if(opts.challengeId) existing.challengeId=opts.challengeId;
        if(opts.title) existing.title=opts.title;
        if(opts.desc) existing.desc=opts.desc;
        if(opts.instructions) existing.instructions=opts.instructions;
        if(opts.wear) existing.wear=opts.wear;
        if(opts.pose) existing.pose=opts.pose;
        if(opts.proof) existing.proof=opts.proof;
        if(opts.where) existing.where=opts.where;
        if(opts.diceMode||opts.mode) existing.diceMode=String(opts.diceMode||opts.mode);
        if(opts.mode_id) existing.mode_id=String(opts.mode_id);
        if(opts.diceFace!=null||opts.face!=null) existing.diceFace=Number(opts.diceFace!=null?opts.diceFace:opts.face)||existing.diceFace||0;
        if(opts.say) existing.say=String(opts.say);
        if(opts.publish) existing.publish=String(opts.publish);
        if(Object.prototype.hasOwnProperty.call(opts,'rewardKind')||Object.prototype.hasOwnProperty.call(opts,'reward_kind')){
          existing.rewardKind=opts.rewardKind||opts.reward_kind||'';
        }else if(opts.rewardKind||opts.reward_kind){
          existing.rewardKind=opts.rewardKind||opts.reward_kind;
        }
        // Explicit autoPin false / empty rewardKind must clear sticky pin flags on re-assign.
        if(Object.prototype.hasOwnProperty.call(opts,'autoPin')||Object.prototype.hasOwnProperty.call(opts,'auto_pin')){
          existing.autoPin=!!(opts.autoPin||opts.auto_pin);
        }else if(opts.autoPin||opts.auto_pin){
          existing.autoPin=true;
        }else if(Object.prototype.hasOwnProperty.call(opts,'rewardKind')||Object.prototype.hasOwnProperty.call(opts,'reward_kind')){
          existing.autoPin=String(existing.rewardKind||'')==='pin_new_publication';
        }
        if(Object.prototype.hasOwnProperty.call(opts,'taskKind')) existing.taskKind=opts.taskKind?String(opts.taskKind):'';
        else if(opts.taskKind) existing.taskKind=opts.taskKind;
        if(opts.coins!=null) existing.coins=Number(opts.coins)||existing.coins||0;
        if(opts.coins_prize||opts.coinsPrize||existing.rewardKind==='coins_10') existing.coins_prize=true;
        if(opts.coinsClaimed) existing.coinsClaimed=true;
        if(Object.prototype.hasOwnProperty.call(opts,'confession')) existing.confession=!!opts.confession;
        else if(opts.confession) existing.confession=true;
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
        if(opts.submission_type) existing.submission_type=String(opts.submission_type);
        if(opts.destination) existing.destination=String(opts.destination);
        if(opts.task_id||opts.catalog_task_id){
          existing.task_id=String(opts.task_id||opts.catalog_task_id);
          existing.catalog_task_id=String(opts.catalog_task_id||opts.task_id);
        }
        if(opts.task_title) existing.task_title=String(opts.task_title);
        if(opts.task_description) existing.task_description=String(opts.task_description);
        if(opts.created_at && !existing.created_at) existing.created_at=Number(opts.created_at)||existing.createdAt;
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
      var nowTs=Date.now();
      var task={
        id:id,
        gameId:gameId,
        sessionId:sessionId,
        challengeId:opts.challengeId||null,
        title:String(opts.title||opts.task_title||'Game task'),
        desc:String(opts.desc||opts.task_description||''),
        instructions:String(opts.instructions||opts.desc||opts.task_description||''),
        wear:opts.wear?String(opts.wear):'',
        pose:opts.pose?String(opts.pose):'',
        proof:opts.proof?String(opts.proof):'',
        where:opts.where?String(opts.where):'',
        diceMode:opts.diceMode||opts.mode||opts.mode_id?String(opts.diceMode||opts.mode||opts.mode_id):'',
        mode_id:opts.mode_id||opts.diceMode||opts.mode?String(opts.mode_id||opts.diceMode||opts.mode):'',
        diceFace:opts.diceFace!=null||opts.face!=null?Number(opts.diceFace!=null?opts.diceFace:opts.face)||0:0,
        say:opts.say?String(opts.say):'',
        publish:opts.publish?String(opts.publish):'',
        status:'assigned', // assigned | in_progress/accepted | submitted | completed | skipped | deleted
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
        submission_type:opts.submission_type?String(opts.submission_type):'',
        destination:opts.destination?String(opts.destination):'',
        task_id:opts.task_id||opts.catalog_task_id?String(opts.task_id||opts.catalog_task_id):'',
        catalog_task_id:opts.catalog_task_id||opts.task_id?String(opts.catalog_task_id||opts.task_id):'',
        task_title:opts.task_title?String(opts.task_title):String(opts.title||'Game task'),
        task_description:opts.task_description?String(opts.task_description):String(opts.desc||''),
        coins:opts.coins!=null?Number(opts.coins)||0:0,
        coins_prize:!!(opts.coins_prize||opts.coinsPrize||String(rewardKind)==='coins_10'),
        coinsClaimed:!!opts.coinsClaimed,
        confession:!!(opts.confession||opts.taskKind==='confess'),
        postId:null,
        createdAt:nowTs,
        created_at:Number(opts.created_at)||nowTs,
        updatedAt:nowTs,
        acceptedAt:null,
        completedAt:null,
        completed_at:null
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
          if(isInactiveGameTaskStatus(arr[i].status)){
            // Deleted/skipped/completed cannot be re-accepted / re-saved as active.
            found=arr[i];
            break;
          }
          // Opening alone must NOT complete — only mark accepted.
          if(arr[i].status==='assigned') arr[i].status='accepted';
          arr[i].acceptedAt=arr[i].acceptedAt||Date.now();
          arr[i].updatedAt=Date.now();
          found=arr[i];
          break;
        }
      }
      if(found && !isInactiveGameTaskStatus(found.status)) persistGameTasksForUser(arr);
      if(found && !isInactiveGameTaskStatus(found.status)) window.__activeGameTaskId=found.id;
      try{if(found && !isInactiveGameTaskStatus(found.status)) syncPendingTaskToServer(found)}catch(eAcc){}
      return found;
    }
    function taskAllowsEmptyCompletion(task){
      if(!task) return false;
      if(typeof isPinPublicationTask==='function' && isPinPublicationTask(task)) return false;
      // Media / publication proofs always need a published post id.
      if(task.requireMedia===true) return false;
      var pt=String(task.proof_type||'').toLowerCase();
      if(pt==='photo'||pt==='video'||pt==='wall_post'||pt==='link'||pt==='admin_verify') return false;
      // Exposure Dice evidence cannot complete without publication.
      if(String(task.gameId||'')==='dice' && (task.wear||task.pose||task.proof||task.diceMode||task.mode||task.diceFace)) return false;
      // Confess / humiliating answers complete only after a published confession post id.
      if(typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(task)) return false;
      if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(task)) return false;
      if(typeof isCoinsRewardTask==='function' && isCoinsRewardTask(task)) return true;
      if(String(task.taskKind||'')==='coins_reward') return true;
      if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(task)) return true;
      // Pure optional move/wear self-confirm only (requireMedia must stay false).
      if(task.requireMedia===false && (
        String(task.taskKind||'')==='self_confirm' ||
        String(task.proof_type||'')==='self_confirm' ||
        (typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(task))
      )) return true;
      return false;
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
      var allowNoPost=taskAllowsEmptyCompletion(found);
      if(!allowNoPost && !resolvedPost){
        try{toast('Publish proof before completing this challenge')}catch(eMediaToast){}
        return null;
      }
      found.status='completed';
      found.postId=resolvedPost||found.postId||null;
      found.completedAt=Date.now();
      found.completed_at=found.completedAt;
      found.updatedAt=Date.now();
      for(var j=0;j<arr.length;j++){
        if(arr[j]&&String(arr[j].id)===String(found.id)) arr[j]=found;
      }
      persistGameTasksForUser(arr);
      markProgressiveTaskInactive(found, 'completed');
      try{if(found.gameId==='dice') refreshDiceDailyStatus()}catch(eDiceDailyDone){}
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
      try{
        if(found&&found.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
      }catch(eT){}
      return found;
    }

    function isSelfConfirmLossTask(taskOrCh){
      if(!taskOrCh) return false;
      if(typeof taskOrCh==='string'){
        return String(taskOrCh).indexOf('move_')===0||String(taskOrCh).indexOf('wear_')===0;
      }
      // Publication / media-proof tasks never use the "I did it" shortcut.
      if(taskOrCh.requireMedia===true) return false;
      if(typeof isPinPublicationTask==='function' && isPinPublicationTask(taskOrCh)) return false;
      // Exposure Dice evidence (wear/pose/proof) must go through publication, not self-confirm.
      if(String(taskOrCh.gameId||'')==='dice' && (taskOrCh.wear||taskOrCh.pose||taskOrCh.proof)) return false;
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
    function isCapacityExemptGameTask(task){
      if(!task) return false;
      try{
        if(typeof isPinPublicationTask==='function' && isPinPublicationTask(task)) return true;
        if(typeof isCoinsRewardTask==='function' && isCoinsRewardTask(task)) return true;
      }catch(e){}
      return false;
    }
    function normalizeCapacityGameId(game){
      game=String(game||'').toLowerCase();
      if(game==='triki'||game==='ttt') return 'tic_tac_toe';
      return game;
    }
    function capacityPendingGameTasks(game){
      var list=pendingGameTasks().filter(function(t){ return !isCapacityExemptGameTask(t); });
      game=normalizeCapacityGameId(game);
      if(!game) return list;
      return list.filter(function(t){
        return normalizeCapacityGameId(t&&t.gameId)===game;
      });
    }
    function pendingTaskCapacityLabel(game){
      var n=0;
      try{n=capacityPendingGameTasks(game).length}catch(e){n=0}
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
        // Never remount the Games hub while Triki/loss-task play UI is on screen.
        try{
          if(typeof renderChallengesHub==='function' && (typeof __rsChallengeView==='undefined' || __rsChallengeView==='hub')){
            renderChallengesHub();
          }
        }catch(eHub){}
        try{renderProgressiveTasks('roulette')}catch(eR){}
        try{renderProgressiveTasks('dice')}catch(eD){}
        // Keep recent-spin OPEN badges in sync after delete/skip/complete.
        try{if(typeof renderRouletteHistory==='function') renderRouletteHistory()}catch(eH){}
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
          ok=confirm('Delete this pending task?\n\nThis frees 1 slot for its game ('+pendingTaskCapacityLabel(existing.gameId)+'). No XP or coins will be awarded. Game results and earned rewards stay unchanged.');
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
          // Also upsert deleted status so persistence survives even if the delete action 404s
          // (task never synced) or a concurrent stale upsert races.
          Promise.resolve()
            .then(function(){
              return apiGamePlay({
                action:'delete_pending_task',
                task_id:found.id,
                play_id:'del_'+found.id,
                game:found.gameId||'',
                user:coinUserId(),
                reason:found.deleteReason||'user_delete'
              });
            })
            .then(function(j){
              if(j&&j.ok) return j;
              // Fallback: force a deleted upsert so the board keeps the terminal status.
              return apiGamePlay({
                action:'upsert_pending_task',
                game:found.gameId||'challenges',
                play_id:found.sessionId||found.id,
                task:Object.assign({},found,{status:'deleted',deletedAt:found.deletedAt||Date.now(),updatedAt:Date.now()}),
                user:coinUserId()
              }).then(function(j2){
                if(j&&j.ok===false&&!(j2&&j2.ok)){
                  toast((j&&j.message)||(j2&&j2.message)||'Could not delete task on server');
                }
                return j2||j;
              });
            })
            .catch(function(){
              try{
                return apiGamePlay({
                  action:'upsert_pending_task',
                  game:found.gameId||'challenges',
                  play_id:found.sessionId||found.id,
                  task:Object.assign({},found,{status:'deleted',deletedAt:found.deletedAt||Date.now(),updatedAt:Date.now()}),
                  user:coinUserId()
                });
              }catch(eFb){return null}
            })
            .then(function(){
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
      if(typeof taskOrCh==='object' && isDiceCatalogEvidenceTask(taskOrCh)) return false;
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
      try{
        if(typeof ensureGamesPlaySurface==='function') ensureGamesPlaySurface();
        else showPanel('challenges',{skipHub:true});
      }catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      Array.prototype.forEach.call(document.querySelectorAll('[data-cmt-task-post]'),function(btn){
        btn.onclick=function(){
          var pid=btn.getAttribute('data-cmt-task-post');
          window.__activeCommentPostsTaskId=task.id;
          try{showPanel('feed',{skipRoute:true})}catch(e){}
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
          if(task.gameId==='roulette'){ returnToRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
      try{stampRoulettePlayHistory(task)}catch(eStamp){}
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
    function isDiceCatalogEvidenceTask(taskOrCh){
      if(!taskOrCh || typeof taskOrCh==='string') return false;
      try{
        var api=getDiceModesApi && getDiceModesApi();
        if(api && typeof api.isDiceCatalogEvidenceTask==='function') return !!api.isDiceCatalogEvidenceTask(taskOrCh);
      }catch(e){}
      if(String(taskOrCh.gameId||taskOrCh.game||'')!=='dice') return false;
      if(taskOrCh.rewardKind==='pin_new_publication'||taskOrCh.autoPin) return false;
      var mode=String(taskOrCh.mode_id||taskOrCh.diceMode||taskOrCh.mode||'');
      var face=Number(taskOrCh.diceFace||taskOrCh.face||0)||0;
      if(mode && face>=1 && face<=20) return true;
      var catalog=String(taskOrCh.catalog_task_id||taskOrCh.task_id||'');
      if(/^dice_[a-z]+_\d{1,2}$/i.test(catalog) || /^dice_legacy_/i.test(catalog)) return true;
      // Legacy 3-dice WEAR/POSE/PROOF (and Spanish-translated labels) even if proof_type was polluted to confession.
      if(taskOrCh.wear||taskOrCh.pose||taskOrCh.proof) return true;
      var blob=[taskOrCh.desc,taskOrCh.instructions,taskOrCh.title,taskOrCh.task_description].map(function(x){return String(x||'')}).join('\n');
      if(/\b(WEAR|POSE|PROOF|WHERE|VESTIMENTA|PRUEBA|D[OÓ]NDE)\s*:/i.test(blob)) return true;
      if(/^(Dice|Dados)\s+\d{1,2}\s*[-–]\s*\d{1,2}\s*[-–]\s*\d{1,2}\b/i.test(String(taskOrCh.title||''))) return true;
      return false;
    }
    function isConfessSomethingLossTask(taskOrCh){
      if(!taskOrCh) return false;
      // Exposure Dice catalog proofs never open the confession form.
      if(typeof taskOrCh==='object' && isDiceCatalogEvidenceTask(taskOrCh)) return false;
      if(typeof taskOrCh==='string'){
        return taskOrCh===CONFESS_SOMETHING_CHALLENGE_ID||taskOrCh==='defeat_text';
      }
      if(taskOrCh.confession===true) return true;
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
      if(typeof taskOrCh==='object' && isDiceCatalogEvidenceTask(taskOrCh)) return false;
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
      var fixedQ=String(base.questionText||base.question_text||base.desc||'').trim();
      var keepTitle=!!(base.confession || fixedQ || base.keepTitle);
      var rawTitle=keepTitle && base.title ? String(base.title) : ((def&&def.title)||'Confess something.');
      // Prefer the real prompt over placeholder wheel labels like "Confession 34".
      var title=rawTitle;
      if(/^confession\s*\d+$/i.test(String(rawTitle||'').trim()) && fixedQ){
        title=fixedQ.length>72 ? (fixedQ.slice(0,69)+'…') : fixedQ;
      }
      var desc=(def&&def.desc)||'Publish a confession using Wall → Confessions. Opening the section is not enough — it must be published.';
      if(fixedQ){
        desc='Answer this confession prompt and publish it with the Wall text/Confessions format.\n\n'+fixedQ;
      }
      return Object.assign({}, base, {
        challengeId:cid,
        title:title,
        desc:desc,
        instructions:(fixedQ?('Confession prompt:\n'+fixedQ+'\n\n'):'')+desc+'\n\nStatus: waiting for a published confession',
        requireMedia:false,
        taskKind:'confess',
        proof_type:'confession',
        confession:true,
        questionText:fixedQ||String(base.questionText||'')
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
          var gid=String(task.gameId||task.badge||'').toLowerCase();
          if((gid==='tic_tac_toe'||gid==='triki'||gid==='ttt') && typeof pickTrikiConfessionQuestion==='function'){
            var tq=pickTrikiConfessionQuestion(task.sessionId||task.id||'');
            if(tq){
              task.questionId=task.questionId||tq.id;
              task.questionText=tq.text;
              if(tq.title && (!task.title || task.title==='Confess something.')) task.title=tq.title;
            }
          }
        }catch(eT){}
      }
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
    function isRouletteConfessTask(task){
      return !!(task && String(task.gameId||task.badge||'').toLowerCase()==='roulette');
    }
    function ensureRouletteConfessionHost(){
      var host=document.getElementById('roulette-confession-composer');
      if(host) return host;
      var res=document.getElementById('roulette-result');
      if(!res) return null;
      host=document.createElement('div');
      host.id='roulette-confession-composer';
      host.className='roulette-confession-composer';
      host.setAttribute('aria-live','polite');
      var pub=document.getElementById('btn-roulette-publish');
      if(pub && pub.parentNode===res) res.insertBefore(host, pub);
      else{
        var desc=document.getElementById('roulette-result-desc');
        if(desc && desc.parentNode===res){
          if(desc.nextSibling) res.insertBefore(host, desc.nextSibling);
          else res.appendChild(host);
        }else res.appendChild(host);
      }
      return host;
    }
    function setRouletteConfessingUi(on){
      var res=document.getElementById('roulette-result');
      if(!res) return;
      if(on) res.classList.add('is-confessing');
      else res.classList.remove('is-confessing');
    }
    function closeRouletteConfessionComposer(opts){
      opts=opts||{};
      var host=document.getElementById('roulette-confession-composer');
      if(host){
        host.classList.remove('show');
        host.style.display='none';
        if(!opts.keepHtml) host.innerHTML='';
      }
      window.__rouletteConfessOpen=false;
      window.__rouletteConfessTaskId=null;
      setRouletteConfessingUi(false);
      if(opts.restore!==false){
        try{restoreRouletteChallengeUI()}catch(e){}
      }
    }
    function bindConfessSomethingComposerControls(task){
      var ta=document.getElementById('confess-task-text');
      var count=document.getElementById('confess-task-count');
      if(ta&&count){
        var sync=function(){count.textContent=String((ta.value||'').length)};
        ta.addEventListener('input',sync); sync();
      }
      var sub=document.getElementById('confess-task-submit');
      if(sub) sub.onclick=function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        submitConfessSomethingLossTask(task);
      };
      var skip=document.getElementById('confess-task-skip');
      if(skip) skip.onclick=function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        skipGameTask(task.id);
        if(isRouletteConfessTask(task)){
          closeRouletteConfessionComposer({restore:true});
          try{renderProgressiveTasks('roulette')}catch(eR){}
          toast('Challenge skipped');
          return;
        }
        renderConfessSomethingLossTaskPanel(findGameTask(task.id)||Object.assign({},task,{status:'skipped'}));
      };
      var back=document.getElementById('confess-task-back');
      if(back) back.onclick=function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        if(isRouletteConfessTask(task)){
          closeRouletteConfessionComposer({restore:true});
          return;
        }
        try{
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
      var cancel=document.getElementById('confess-task-cancel');
      if(cancel) cancel.onclick=function(ev){
        try{if(ev){ev.preventDefault();ev.stopPropagation()}}catch(e){}
        closeRouletteConfessionComposer({restore:true});
      };
    }
    function renderRouletteConfessionComposer(task){
      if(!task||!isConfessSomethingLossTask(task)) return false;
      task=ensureConfessSomethingAssignment(task);
      // Never leave Ruin Roulette for confession write/publish.
      try{showPanel('roulette')}catch(e){}
      var res=document.getElementById('roulette-result');
      if(res) res.classList.add('show');
      var host=ensureRouletteConfessionHost();
      if(!host){
        toast('Could not open confession editor');
        return false;
      }
      var titleEl=document.getElementById('roulette-result-title');
      var descEl=document.getElementById('roulette-result-desc');
      if(titleEl) titleEl.textContent=task.title||'Confession';
      if(descEl){
        descEl.textContent=task.questionText
          ? ('Answer this prompt and publish to Wall → Confessions.')
          : (task.desc||task.instructions||'');
      }
      var done=String(task.status)==='completed';
      var skipped=String(task.status)==='skipped';
      var q=task.questionText||'Confess something.';
      var html='<div class="rs-confession-paper">'
        +'<div class="rs-confession-kicker">CONFESSION</div>'
        +'<div class="rs-confession-q">'+esc(q)+'</div>';
      if(done){
        html+='<div class="rs-game-ok" style="color:#166534;font-weight:900;margin:0 0 8px">✓ Confession published</div>'
          +'<div style="font-size:13px;color:#5c5348;line-height:1.4">Published to Wall → Confessions. Task marked complete — no extra spin used.</div>'
          +'<div class="rs-confession-actions" style="margin-top:12px">'
          +'<button type="button" class="rs-confession-cancel" id="confess-task-cancel">Close</button></div>';
      }else if(skipped){
        html+='<div style="font-size:13px;color:#5c5348;margin-bottom:10px">Challenge skipped.</div>'
          +'<div class="rs-confession-actions">'
          +'<button type="button" class="rs-confession-cancel" id="confess-task-cancel">Close</button></div>';
      }else{
        html+='<textarea id="confess-task-text" maxlength="4000" placeholder="Write your confession…">'
          +esc(task.answerText||'')+'</textarea>'
          +'<div class="rs-confession-meta"><span>Publishes with Wall text format</span><span id="confess-task-count">0</span></div>'
          +'<div class="rs-confession-actions">'
          +'<button type="button" class="rs-confession-publish" id="confess-task-submit">Publish confession</button>'
          +'<button type="button" class="btn btn-secondary" id="confess-task-skip" style="width:100%;min-height:44px">Skip challenge</button>'
          +'<button type="button" class="rs-confession-cancel" id="confess-task-cancel">Cancel</button></div>';
      }
      html+='<div id="confess-task-msg" class="rs-game-result" style="margin-top:10px"></div></div>';
      host.innerHTML=html;
      host.classList.add('show');
      host.style.display='block';
      window.__rouletteConfessOpen=true;
      window.__rouletteConfessTaskId=task.id;
      setRouletteConfessingUi(true);
      bindConfessSomethingComposerControls(task);
      // Bring the in-panel composer into view (result card often sits below the wheel).
      try{
        var scrollTarget=res||host;
        scrollTarget.scrollIntoView({behavior:'smooth',block:'center'});
      }catch(e){}
      try{
        setTimeout(function(){
          try{
            var h=document.getElementById('roulette-confession-composer');
            if(h) h.scrollIntoView({behavior:'smooth',block:'center'});
          }catch(e2){}
        },80);
      }catch(e3){}
      return true;
    }
    function renderConfessSomethingLossTaskPanel(task){
      if(!task||!isConfessSomethingLossTask(task)) return;
      task=ensureConfessSomethingAssignment(task);
      // Roulette confessions open the existing Wall Confessions panel, not a normal task flow.
      if(isRouletteConfessTask(task)){
        openRouletteWallConfessionPanel(task);
        return;
      }
      var done=String(task.status)==='completed';
      var skipped=String(task.status)==='skipped';
      var gameLabel=(function(){
        var g=String(task.gameId||task.badge||'').toLowerCase();
        if(g==='dice') return 'DICE';
        if(g==='tic_tac_toe'||g==='triki'||g==='ttt') return 'TRIKI';
        return 'CHALLENGE';
      })();
      var displayTitle=task.questionText||task.title||'Confess something.';
      if(/^confession\s*\d+$/i.test(String(task.title||'').trim()) && task.questionText){
        displayTitle=task.questionText;
      }
      var html='<div class="rs-games-hero"><div class="rs-games-kicker">'+esc(gameLabel)+' · CONFESSION</div>'
        +'<div class="rs-games-title">'+esc(displayTitle)+'</div>'
        +'<div class="rs-games-meta">'+(done?'Completed · published to Confessions':(skipped?'Skipped':'Write your answer — publishes to Wall → Confessions'))+'</div></div>'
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
      try{
        if(typeof ensureGamesPlaySurface==='function') ensureGamesPlaySurface();
        else showPanel('challenges',{skipHub:true});
      }catch(e){}
      try{showGamePlay(html)}catch(e2){
        var play=document.getElementById('games-play')||document.getElementById('challenges-play');
        if(play){ play.style.display='block'; play.innerHTML=html; }
      }
      bindConfessSomethingComposerControls(task);
      try{if(!isRouletteConfessTask(task)) stampRoulettePlayHistory(task)}catch(eStamp){}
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
        try{
          if(task.sessionId){
            var claimed=JSON.parse(localStorage.getItem('rs_roulette_published')||'{}')||{};
            claimed[String(task.sessionId)]=Date.now();
            localStorage.setItem('rs_roulette_published', JSON.stringify(claimed));
          }
        }catch(ePubMark){}
        toast('Confession published · task complete');
        if(msg) msg.innerHTML='<div class="rs-game-ok">✓ Published to Confessions</div>';
        try{
          if(isRouletteConfessTask(task)){
            renderProgressiveTasks('roulette');
            renderRouletteTaskPicker();
            renderRouletteHistory();
          }
        }catch(eRou){}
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
      try{localStorage.setItem('rs_active_confess_task', JSON.stringify({id:task.id,at:Date.now()}))}catch(eA){}
      renderConfessSomethingLossTaskPanel(task);
      return true;
    }
    window.renderRouletteConfessionComposer=renderRouletteConfessionComposer;
    window.closeRouletteConfessionComposer=closeRouletteConfessionComposer;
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
      try{
        if(typeof ensureGamesPlaySurface==='function') ensureGamesPlaySurface();
        else showPanel('challenges',{skipHub:true});
      }catch(e){}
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
          if(task.gameId==='roulette'){ returnToRoulette(); return; }
          if(task.gameId==='dice'){ openDiceGame(); return; }
          if(task.gameId==='tic_tac_toe'){ startTicTacToeMenu(); return; }
        }catch(e){}
        try{renderChallengesHub()}catch(e2){}
      };
      try{stampRoulettePlayHistory(task)}catch(eStamp){}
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
      try{
        await assertRestrictedWordsAllowed({title:question?('Confession · '+question):'',description:text,question:question,username:currentUser&&currentUser.name});
      }catch(eRwC){
        throw new Error((eRwC&&(eRwC.userMessage||eRwC.message))||RESTRICTED_WORDS_USER_MESSAGE);
      }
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
      try{stampAnonPublishMeta(row)}catch(eStampC){}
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
