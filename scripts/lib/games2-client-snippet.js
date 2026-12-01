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
      var r=await fetch('/api/game-xp',{method:'POST',headers:headers,body:JSON.stringify(payload),cache:'no-store'});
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
            if(j.awarded&&j.awarded.length){
              try{
                var gained=j.awarded.reduce(function(s,a){return s+(Number(a.xp)||0)},0);
                if(gained>0){
                  try{if((Number(j.balance)||0)>getUserXp()) setUserXp(Number(j.balance))}catch(eX){}
                  toast('+'+gained+' XP · daily task');
                }
              }catch(eT){}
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
      var html='<div id="rs-g2-daily" class="rs-g2-section"><div class="rs-g2-sec-kicker">1 · DAILY TASKS</div>';
      html+='<div class="rs-g2-sec-sub">Auto-verified · reset '+esc(fmtGames2Reset(st&&st.resets_in_ms))+' (America/Bogota)</div>';
      if(!tasks.length){html+='<div class="rs-game-card"><div class="rs-game-desc">Loading daily tasks…</div></div></div>';return html}
      tasks.forEach(function(t){
        var pct=Math.round(100*Math.min(1,(Number(t.progress_count)||0)/Math.max(1,Number(t.target_count)||1)));
        html+='<div class="rs-game-card rs-g2-task'+(t.completed?' is-done':'')+'">';
        html+='<div class="rs-game-cat">'+esc(String(t.category||'task').toUpperCase())+(t.bonus?' · BONUS':'')+'</div>';
        html+='<div class="rs-game-name">'+esc(t.name||t.id)+'</div>';
        html+='<div class="rs-game-desc">'+esc(t.description||'')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+pct+'%"></i></div>';
        html+='<div class="rs-game-foot"><span class="rs-game-xp">'+(t.completed?('✓ +'+(t.xp_awarded||t.xp_reward)+' XP'):((t.progress_count||0)+'/'+t.target_count+' · +'+t.xp_reward+' XP'))+'</span></div></div>';
      });
      return html+'</div>';
    }
    function games2RedeemHtml(st){
      var rewards=(st&&st.rewards)||[];
      var html='<div id="rs-g2-redeem" class="rs-g2-section"><div class="rs-g2-sec-kicker">2 · REDEEM XP</div>';
      html+='<div class="rs-g2-sec-sub">500 XP — PIN · 3,000 XP — PRINT IN PUBLIC</div>';
      if(!rewards.length){
        html+='<div class="rs-game-card"><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Redeem 500 XP to pin one eligible post.</div></div>';
        html+='<div class="rs-game-card"><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Redeem 3,000 XP to feature one eligible post in the Public section.</div></div></div>';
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
        if(r.can_redeem) html+='<button type="button" class="btn rs-game-btn" data-g2-redeem="'+esc(r.id)+'">REDEEM</button>';
        else html+='<span class="rs-game-done">LOCKED</span>';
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
      var html='<div id="rs-g2-history" class="rs-g2-section"><div class="rs-g2-sec-kicker">6 · XP HISTORY</div>';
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
      var html='<div class="rs-g2-top"><div class="rs-g2-top-xp">'+xp.toLocaleString()+' XP</div>';
      if(next){
        html+='<div class="rs-g2-top-next">Next reward: '+esc(next.name)+' · '+(need>0?(need.toLocaleString()+' XP to go'):'Ready to redeem')+'</div>';
        html+='<div class="rs-g2-bar"><i style="width:'+pct+'%"></i></div>';
      }
      html+='<div class="rs-g2-top-meta">Tasks '+done+'/'+total+' · Daily reset '+esc(fmtGames2Reset(st&&st.resets_in_ms))+'</div></div>';
      return html;
    }
    async function redeemGames2Reward(rewardId){
      try{
        if(typeof isRegistered!=='function'||!isRegistered()){toast('Login required');return}
        rewardId=String(rewardId||'');
        var mine=[];
        try{
          var uname=String(currentUser.name||'').replace(/^@/,'').toLowerCase();
          mine=(posts||[]).concat(typeof normalFeedPosts!=='undefined'?(normalFeedPosts||[]):[]).filter(function(p){
            return p&&String(p.user||p.username||'').replace(/^@/,'').toLowerCase()===uname;
          });
        }catch(e){mine=[]}
        if(!mine.length){toast('Publish a post first, then redeem');return}
        var pick=mine[0];
        if(mine.length>1){
          var labels=mine.slice(0,12).map(function(p,i){return (i+1)+') #'+p.id+' '+String(p.title||p.desc||'').slice(0,40)}).join('\n');
          var ans=prompt('Select post number for this reward:\n'+labels,'1');
          var idx=Math.max(1,Math.min(mine.length,Number(ans)||1))-1;
          pick=mine[idx];
        }
        var j=await apiGameXp({action:'redeem',reward_id:rewardId,post_id:String(pick.id)});
        if(!j||!j.ok){
          if(j&&j.missing&&j.missing.length) toast(j.missing.join(' · '));
          else toast((j&&(j.message||j.error))||'Redeem failed');
          return;
        }
        toast(((j.request&&j.request.reward_name)||rewardId)+' · PENDING');
        __rsGames2Cache=null;
        try{renderChallengesHub()}catch(e){}
      }catch(e){toast('Redeem failed')}
    }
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
          html+='<div style="font-weight:900">@'+esc(q.username)+' · '+esc(q.reward_name||q.reward_kind)+'</div>';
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
