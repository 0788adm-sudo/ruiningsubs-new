(function(){
  // RandomCam — Supabase RPC matching + WebRTC + Cloudflare TURN
  var RC_AGE_KEY='rs_rc_age_ok';
  var RC_ALLOW_GUESTS=true; // cold start: guests can join without login
  function randomCamPaused(){ return window.RANDOM_CAM_ENABLED===false; }
  var rc={
    pc:null,dc:null,local:null,match:null,uid:null,username:'',
    started:false,closed:false,facing:'user',muted:false,
    iceServers:[{urls:'stun:stun.cloudflare.com:3478'},{urls:'stun:stun.l.google.com:19302'}],
    remoteStream:null,channel:null,seenIce:{},pendingIce:[],poll:null,hb:null,lobbyPoll:null,
    iceOut:[],iceFlushT:null,
    connectTimer:null,offerAt:0,appliedOffer:false,appliedAnswer:false,msgs:[],seenChat:{},
    signalChain:Promise.resolve(),remoteReady:false,soundOn:false,lobby:{searching:0,live:0,online:0}
  };

  function setIconSlot(btn, slot){
    if(!btn)return;
    var slots=btn.querySelectorAll('.rc-icon-slot');
    for(var i=0;i<slots.length;i++){
      slots[i].classList.toggle('is-shown', slots[i].getAttribute('data-slot')===slot);
    }
  }

  function updateLobbyUI(data){
    if(!data)return;
    var searching=Number(data.searching||0)||0;
    var live=Number(data.live||0)||0;
    // Total = searching/waiting + people already in a call.
    var online=Number(
      data.connected!=null?data.connected:
      (data.online!=null?data.online:(searching+live))
    );
    if(!isFinite(online)||online<0) online=searching+live;
    rc.lobby={searching:searching,live:live,online:online};
    var countEl=el('rc-lobby-count');
    var labelEl=el('rc-lobby-label');
    var dot=el('rc-lobby-dot');
    var box=el('rc-lobby');
    if(countEl) countEl.textContent=String(online);
    if(labelEl) labelEl.textContent='connected';
    if(dot) dot.classList.toggle('idle', online<=0);
    if(box){
      box.title=online
        ? ('Total connected: '+online+' (searching '+searching+' · in call '+live+')')
        : 'Nobody connected right now — tap Start';
    }
  }

  async function refreshLobby(){
    if(rc.lobbyBusy) return;
    try{ if(typeof document!=='undefined' && document.hidden) return; }catch(eH){}
    rc.lobbyBusy=true;
    var ctrl=typeof AbortController!=='undefined'?new AbortController():null;
    var t=ctrl?setTimeout(function(){try{ctrl.abort()}catch(e){}},8000):null;
    try{
      var r=await fetch('/api/randomcam',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'lobby'}),
        cache:'no-store',
        signal:ctrl?ctrl.signal:undefined
      });
      var j=await r.json().catch(function(){return{}});
      if(j&&j.ok!==false) updateLobbyUI(j);
    }catch(e){}
    finally{
      if(t) clearTimeout(t);
      rc.lobbyBusy=false;
    }
  }

  function startLobbyPoll(){
    clearInterval(rc.lobbyPoll);
    refreshLobby();
    rc.lobbyPoll=setInterval(refreshLobby,12000);
  }

  function stopLobbyPoll(){
    clearInterval(rc.lobbyPoll);rc.lobbyPoll=null;
  }

  function el(id){return document.getElementById(id)}
  function status(t){var x=el('rc-status');if(x)x.textContent=t}
  function toastMsg(t){try{if(typeof toast==='function')toast(t)}catch(e){}}
  function ageOk(){try{return localStorage.getItem(RC_AGE_KEY)==='1'}catch(e){return false}}
  function setAgeOk(){try{localStorage.setItem(RC_AGE_KEY,'1')}catch(e){}}

  function renderChat(placeholder){
    var box=el('rc-chat-log');
    if(!box)return;
    if(!rc.msgs.length){
      box.innerHTML='<div class="rc-chat-placeholder" style="color:#666;font-size:12px;text-align:center;padding:20px">'+(placeholder||'Your chat appears here when matched.')+'</div>';
      return;
    }
    box.innerHTML='';
    rc.msgs.forEach(function(m){
      var d=document.createElement('div');
      d.className='rc-msg'+(m.me?' me':'');
      d.textContent=m.text;
      if(m.id) d.setAttribute('data-id',m.id);
      box.appendChild(d);
    });
    box.scrollTop=box.scrollHeight;
    // iOS: force reflow so bubbles paint
    try{box.offsetHeight}catch(e){}
  }
  function clearChat(placeholder){
    rc.msgs=[];
    rc.seenChat={};
    renderChat(placeholder);
  }
  function log(text,me,id){
    text=String(text||'');
    if(!text)return;
    id=id||('c'+Date.now().toString(36)+Math.floor(Math.random()*1e5).toString(36));
    if(rc.seenChat[id])return;
    rc.seenChat[id]=1;
    rc.msgs.push({id:id,text:text,me:!!me});
    if(rc.msgs.length>80) rc.msgs=rc.msgs.slice(-80);
    renderChat();
  }
  function sendChatPayload(text,id){
    var payload={type:'chat',id:id,text:text,from:rc.uid,ts:Date.now()};
    var sent=false;
    if(rc.dc&&rc.dc.readyState==='open'){
      try{rc.dc.send(JSON.stringify(payload));sent=true}catch(e){}
    }
    try{
      if(rc.channel){
        rc.channel.send({type:'broadcast',event:'chat',payload:payload});
        sent=true;
      }
    }catch(e){}
    return sent;
  }

  function setButtons(on,matched){
    var a=el('rc-start'),n=el('rc-next'),e=el('rc-end'),r=el('rc-report');
    var flip=el('rc-flip'),mute=el('rc-mute'),sound=el('rc-sound');
    var input=el('rc-chat-input'),send=el('rc-chat-send');
    if(a){
      a.disabled=!!on;
      a.classList.toggle('is-busy',!!on&&!matched);
      a.classList.toggle('is-active',!!matched);
      setIconSlot(a, matched?'live':(on?'search':'play'));
      a.title=matched?'Matched':(on?'Searching…':'Start');
      a.setAttribute('aria-label',a.title);
    }
    if(n)n.disabled=!on;
    if(e)e.disabled=!on;
    if(r)r.disabled=!matched;
    if(flip)flip.disabled=!on;
    if(mute){
      mute.disabled=!on;
      mute.classList.toggle('is-off',!!rc.muted);
      mute.setAttribute('aria-pressed',rc.muted?'true':'false');
      setIconSlot(mute, rc.muted?'mic-off':'mic-on');
      mute.title=rc.muted?'Unmute mic':'Mute mic';
    }
    if(sound){
      sound.disabled=!matched;
      sound.classList.toggle('needs-tap',!!matched&&!rc.soundOn);
      sound.classList.toggle('is-active',!!rc.soundOn);
      sound.setAttribute('aria-pressed',rc.soundOn?'true':'false');
      setIconSlot(sound, rc.soundOn?'speaker-on':'speaker');
      sound.title=rc.soundOn?'Sound on':'Tap for remote sound';
    }
    if(input)input.disabled=!matched;
    if(send)send.disabled=!matched;
  }

  function showGate(which){
    var age=el('rc-age-gate'),login=el('rc-login-gate'),paused=el('rc-paused-gate');
    if(paused){
      paused.hidden=which!=='paused';
      paused.style.display=which==='paused'?'flex':'none';
    }
    if(age){
      age.hidden=which!=='age';
      age.style.display=which==='age'?'':'none';
    }
    if(login){
      login.hidden=which!=='login';
      login.style.display=which==='login'?'flex':'none';
    }
  }

  function getSb(){
    try{
      if(window.sb&&window.sb.auth) return window.sb;
      if(typeof ensureSb==='function') return ensureSb();
    }catch(e){}
    return window.sb||null;
  }

  function guestId(){
    // Per-tab id (sessionStorage) so two tabs in the same browser can match each other.
    var id='';
    try{id=sessionStorage.getItem('rs_rc_guest')||''}catch(e){}
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)){
      if(window.crypto&&crypto.randomUUID) id=crypto.randomUUID();
      else id='xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0,v=c==='x'?r:(r&0x3|0x8);return v.toString(16)});
      try{sessionStorage.setItem('rs_rc_guest',id)}catch(e){}
    }
    return id;
  }

  function enqueueSignal(fn){
    rc.signalChain=(rc.signalChain||Promise.resolve()).then(fn).catch(function(){});
    return rc.signalChain;
  }

  function iceLabel(){
    if(!rc.pc) return '';
    return ' · ice '+rc.pc.iceConnectionState+'/'+rc.pc.connectionState;
  }

  async function getSession(){
    var sb=getSb();
    if(!sb||!sb.auth) return null;
    try{
      var res=await sb.auth.getSession();
      return (res&&res.data&&res.data.session)||null;
    }catch(e){return null}
  }

  function resolveUsername(session){
    try{
      if(window.currentUser&&window.currentUser.name) return String(window.currentUser.name).replace(/^@/,'');
    }catch(e){}
    var meta=(session&&session.user&&session.user.user_metadata)||{};
    if(meta.username) return String(meta.username).replace(/^@/,'');
    if(session&&session.user&&session.user.email) return String(session.user.email).split('@')[0];
    if(rc.guest) return 'guest_'+String(rc.uid||'').slice(0,8);
    return 'user';
  }

  async function apiCall(action, extra){
    var body=Object.assign({action:action,username:rc.username||'guest',guestId:rc.guest?rc.uid:undefined},extra||{});
    var headers={'Content-Type':'application/json'};
    if(rc.accessToken) headers.Authorization='Bearer '+rc.accessToken;
    var ctrl=typeof AbortController!=='undefined'?new AbortController():null;
    var t=ctrl?setTimeout(function(){try{ctrl.abort()}catch(e){}},12000):null;
    try{
      var r=await fetch('/api/randomcam',{method:'POST',headers:headers,body:JSON.stringify(body),cache:'no-store',signal:ctrl?ctrl.signal:undefined});
      var j=await r.json().catch(function(){return{}});
      if(!r.ok||(j&&j.ok===false&&!j.matched&&j.error)){
        var err=new Error((j&&j.error)||('http_'+r.status));
        err.payload=j;
        throw err;
      }
      return j;
    }finally{
      if(t) clearTimeout(t);
    }
  }

  function mergeIceServers(list){
    var out=[];
    var seen={};
    function add(s){
      if(!s)return;
      var urls=s.urls||s.url;
      var key=JSON.stringify(urls)+'|'+(s.username||'');
      if(seen[key])return;
      seen[key]=1;
      out.push(s);
    }
    (list||[]).forEach(add);
    add({urls:'stun:stun.cloudflare.com:3478'});
    add({urls:'stun:stun.l.google.com:19302'});
    return out.length?out:[{urls:'stun:stun.cloudflare.com:3478'}];
  }

  async function loadIceServers(){
    try{
      if(rc.guest||!rc.accessToken){
        var j=await apiCall('turn');
        if(j&&Array.isArray(j.iceServers)&&j.iceServers.length){
          rc.iceServers=mergeIceServers(j.iceServers);
          return j.provider||'ok';
        }
      }else{
        var r=await fetch('/api/randomcam-turn',{
          method:'GET',
          headers:{Authorization:'Bearer '+rc.accessToken},
          cache:'no-store'
        });
        var t=await r.json().catch(function(){return{}});
        if(t&&Array.isArray(t.iceServers)&&t.iceServers.length){
          rc.iceServers=mergeIceServers(t.iceServers);
          return t.provider||'ok';
        }
      }
    }catch(e){}
    rc.iceServers=mergeIceServers(null);
    return 'stun-fallback';
  }

  async function rpc(name, args){
    if(randomCamPaused() && name!=='randomcam_leave'){
      throw new Error('paused');
    }
    if(rc.guest){
      var map={
        randomcam_join:'join',
        randomcam_next:'next',
        randomcam_leave:'leave',
        randomcam_heartbeat:'heartbeat',
        randomcam_status:'status',
        randomcam_set_sdp:'set_sdp',
        randomcam_add_ice:'add_ice',
        randomcam_report:'report'
      };
      var action=map[name];
      if(!action) throw new Error('unknown_rpc');
      var extra={};
      if(args){
        if(args.p_username!=null) extra.username=args.p_username;
        if(args.p_match_id!=null) extra.matchId=args.p_match_id;
        if(args.p_kind!=null) extra.kind=args.p_kind;
        if(args.p_sdp!=null) extra.sdp=args.p_sdp;
        if(args.p_candidate!=null) extra.candidate=args.p_candidate;
        if(args.p_candidates!=null) extra.candidates=args.p_candidates;
        if(args.p_reported_user!=null) extra.reportedUser=args.p_reported_user;
        if(args.p_reason!=null) extra.reason=args.p_reason;
        if(args.p_end_match!=null) extra.endMatch=args.p_end_match;
      }
      return apiCall(action, extra);
    }
    var sb=getSb();
    if(!sb) throw new Error('supabase_unavailable');
    var res=await sb.rpc(name, args||{});
    if(res.error) throw res.error;
    return res.data;
  }

  function partnerOf(match){
    if(!match||!rc.uid) return null;
    if(match.user_a===rc.uid) return {id:match.user_b,username:match.username_b};
    return {id:match.user_a,username:match.username_a};
  }

  function isInitiator(match){
    return !!(match&&rc.uid&&match.initiator===rc.uid);
  }

  function setupDc(ch){
    if(!ch)return;
    rc.dc=ch;
    ch.binaryType='arraybuffer';
    ch.onopen=function(){status('Live · video + chat')};
    ch.onmessage=function(ev){
      var d={};
      try{d=JSON.parse(typeof ev.data==='string'?ev.data:(''+ev.data))}catch(e){d={text:String(ev.data||'')}}
      if(d.from&&d.from===rc.uid)return;
      if(d.type==='chat'||d.text) log(String(d.text||''),false,d.id||null);
    };
    ch.onclose=function(){if(rc.dc===ch)rc.dc=null};
    ch.onerror=function(){};
  }

  function attachRemote(stream){
    if(!stream)return;
    rc.remoteStream=stream;
    var v=el('rc-remote');
    var a=el('rc-remote-audio');
    if(v){
      v.srcObject=stream;v.playsInline=true;
      v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.setAttribute('autoplay','');
      // iOS often blocks unmuted autoplay — start muted then unmute after play.
      v.muted=true;v.volume=1;
      var tryPlay=function(){
        return v.play().then(function(){
          try{v.muted=false}catch(e){}
        }).catch(function(){
          v.muted=true;
          return v.play().catch(function(){});
        });
      };
      tryPlay();
      // Re-bind if track starts late (common on mobile).
      try{
        stream.getVideoTracks().forEach(function(t){
          t.onunmute=function(){tryPlay()};
        });
      }catch(e){}
    }
    if(a){
      a.muted=false;a.volume=1;a.srcObject=stream;
      a.setAttribute('playsinline','');a.setAttribute('autoplay','');
      a.play().catch(function(){});
    }
    var q=el('rc-remote-empty');if(q)q.style.display='none';
    status('Live · stranger connected'+iceLabel());
    clearTimeout(rc.connectTimer);
  }

  function tearPc(){
    try{if(rc.dc)rc.dc.close()}catch(e){}
    try{if(rc.pc)rc.pc.close()}catch(e){}
    rc.dc=null;rc.pc=null;rc.remoteStream=null;
    rc.appliedOffer=false;rc.appliedAnswer=false;rc.seenIce={};rc.pendingIce=[];
    rc.offerAt=0;rc.remoteReady=false;
    var v=el('rc-remote');if(v){try{v.srcObject=null;v.pause()}catch(e){}}
    var a=el('rc-remote-audio');if(a){try{a.srcObject=null;a.pause()}catch(e){}}
  }

  async function unsubMatch(){
    var sb=getSb();
    if(rc.channel&&sb){
      try{await sb.removeChannel(rc.channel)}catch(e){}
    }
    rc.channel=null;
  }

  async function makePc(){
    tearPc();
    rc.pc=new RTCPeerConnection({
      iceServers:rc.iceServers,
      iceCandidatePoolSize:8,
      bundlePolicy:'max-bundle',
      rtcpMuxPolicy:'require'
    });
    rc.pc.onicecandidate=function(e){
      if(!e.candidate||!rc.match)return;
      var payload=null;
      try{payload=typeof e.candidate.toJSON==='function'?e.candidate.toJSON():null}catch(err){}
      if(!payload){
        payload={
          candidate:e.candidate.candidate||'',
          sdpMid:e.candidate.sdpMid==null?null:e.candidate.sdpMid,
          sdpMLineIndex:e.candidate.sdpMLineIndex==null?null:e.candidate.sdpMLineIndex
        };
      }
      if(!payload.candidate)return;
      queueIce(payload);
      try{
        if(rc.channel){
          rc.channel.send({type:'broadcast',event:'ice',payload:{from:rc.uid,candidate:payload}});
        }
      }catch(err){}
    };
    rc.pc.ontrack=function(e){
      try{
        if(e.streams&&e.streams[0]){attachRemote(e.streams[0]);return}
        if(!rc.remoteStream) rc.remoteStream=new MediaStream();
        if(e.track&&!rc.remoteStream.getTracks().filter(function(t){return t.id===e.track.id}).length){
          rc.remoteStream.addTrack(e.track);
        }
        attachRemote(rc.remoteStream);
      }catch(err){}
    };
    rc.pc.ondatachannel=function(ev){setupDc(ev.channel)};
    rc.pc.oniceconnectionstatechange=function(){
      if(!rc.pc)return;
      var ice=rc.pc.iceConnectionState;
      if(ice==='connected'||ice==='completed'){
        status('Live · media'+iceLabel());
        clearTimeout(rc.connectTimer);
      }else if(ice==='checking'||ice==='connected'){
        status('Connecting video…'+iceLabel());
      }else if(ice==='failed'){
        status('ICE failed · next…');
        setTimeout(function(){if(rc.started&&!rc.closed) randomCamNext()},500);
      }
    };
    rc.pc.onconnectionstatechange=function(){
      if(!rc.pc)return;
      var st=rc.pc.connectionState;
      if(st==='connected'){status('Live · stranger connected'+iceLabel());clearTimeout(rc.connectTimer)}
      if(st==='failed'){
        status('Connection failed · next…');
        setTimeout(function(){if(rc.started&&!rc.closed) randomCamNext()},700);
      }
      if(st==='disconnected'){
        status('Unstable…'+iceLabel());
        setTimeout(function(){
          if(rc.pc&&rc.pc.connectionState==='disconnected'&&rc.started&&!rc.closed) randomCamNext();
        },4000);
      }
    };
    if(isInitiator(rc.match)){
      try{setupDc(rc.pc.createDataChannel('chat',{ordered:true}))}catch(e){}
    }
    if(rc.local){
      rc.local.getTracks().forEach(function(t){
        try{rc.pc.addTrack(t,rc.local)}catch(e){}
      });
    }else{
      try{
        rc.pc.addTransceiver('audio',{direction:'recvonly'});
        rc.pc.addTransceiver('video',{direction:'recvonly'});
      }catch(e){}
    }
  }

  function armConnectWatch(){
    clearTimeout(rc.connectTimer);
    rc.connectTimer=setTimeout(function(){
      if(!rc.started||rc.closed||!rc.match)return;
      var live=rc.pc&&(rc.pc.connectionState==='connected'||rc.pc.iceConnectionState==='connected'||rc.pc.iceConnectionState==='completed');
      var hasRemote=rc.remoteStream&&rc.remoteStream.getTracks().some(function(t){return t.readyState==='live'});
      if(live&&hasRemote)return;
      status('No video · trying next…'+iceLabel());
      randomCamNext();
    },18000);
  }

  async function flushPendingIce(){
    if(!rc.pc||!rc.remoteReady)return;
    var list=rc.pendingIce.splice(0,rc.pendingIce.length);
    for(var i=0;i<list.length;i++){
      var c=list[i];
      var key=String(c&&c.candidate||'');
      if(!key||rc.seenIce[key])continue;
      try{
        await rc.pc.addIceCandidate(c);
        rc.seenIce[key]=1;
      }catch(e){
        // keep retryable on transient failure
        rc.pendingIce.push(c);
      }
    }
  }

  async function applyRemoteIce(list){
    if(!Array.isArray(list))return;
    for(var i=0;i<list.length;i++){
      var c=list[i];
      if(!c||!c.candidate)continue;
      var key=String(c.candidate);
      if(rc.seenIce[key])continue;
      if(!rc.pc||!rc.remoteReady||!rc.pc.remoteDescription){
        rc.pendingIce.push(c);
        continue;
      }
      try{
        await rc.pc.addIceCandidate(c);
        rc.seenIce[key]=1;
      }catch(e){
        rc.pendingIce.push(c);
      }
    }
    await flushPendingIce();
  }

  async function handleMatchRow(m){
    if(!m||!rc.started||rc.closed)return;
    if(m.status==='ended'){
      if(rc.match&&rc.match.id===m.id){
        status('Partner left · finding next…');
        setTimeout(function(){if(rc.started&&!rc.closed) randomCamNext()},200);
      }
      return;
    }
    if(!rc.match||rc.match.id!==m.id){
      await enterMatch(m);
      return;
    }
    rc.match=m;
    if(!rc.pc) await makePc();

    if(isInitiator(m)){
      if(!m.offer_sdp&&!rc.offerAt){
        try{
          var o=await rc.pc.createOffer({offerToReceiveAudio:true,offerToReceiveVideo:true});
          await rc.pc.setLocalDescription(o);
          rc.offerAt=Date.now();
          await rpc('randomcam_set_sdp',{p_match_id:m.id,p_kind:'offer',p_sdp:o.sdp});
          try{if(rc.channel) rc.channel.send({type:'broadcast',event:'sdp',payload:{from:rc.uid,kind:'offer',sdp:o.sdp}})}catch(e2){}
          status('Matched · offer sent…'+iceLabel());
        }catch(e){
          rc.offerAt=0;
          status('Could not create offer');
        }
      }else if(!m.offer_sdp&&rc.offerAt&&(Date.now()-rc.offerAt>8000)){
        // Offer publish may have failed — allow one retry.
        rc.offerAt=0;
      }
      if(m.answer_sdp&&!rc.appliedAnswer){
        try{
          if(rc.pc.signalingState==='have-local-offer'||rc.pc.signalingState==='have-local-pranswer'){
            await rc.pc.setRemoteDescription({type:'answer',sdp:m.answer_sdp});
            rc.appliedAnswer=true;
            rc.remoteReady=true;
            await flushPendingIce();
            status('Matched · got answer…'+iceLabel());
          }
        }catch(e){status('Answer apply failed')}
      }
      await applyRemoteIce(m.ice_b||[]);
    }else{
      if(m.offer_sdp&&!rc.appliedOffer){
        try{
          await rc.pc.setRemoteDescription({type:'offer',sdp:m.offer_sdp});
          rc.appliedOffer=true;
          rc.remoteReady=true;
          await flushPendingIce();
          var a=await rc.pc.createAnswer();
          await rc.pc.setLocalDescription(a);
          await rpc('randomcam_set_sdp',{p_match_id:m.id,p_kind:'answer',p_sdp:a.sdp});
          try{if(rc.channel) rc.channel.send({type:'broadcast',event:'sdp',payload:{from:rc.uid,kind:'answer',sdp:a.sdp}})}catch(e2){}
          status('Matched · answer sent…'+iceLabel());
        }catch(e){
          rc.appliedOffer=false;
          rc.remoteReady=false;
          status('Could not answer');
        }
      }
      await applyRemoteIce(m.ice_a||[]);
    }
  }

  async function subscribeMatch(matchId){
    await unsubMatch();
    var sb=getSb();
    if(!sb||!sb.channel)return;
    var ch=sb.channel('rc-match-'+matchId,{config:{broadcast:{self:false}}});
    ch.on('postgres_changes',{event:'*',schema:'public',table:'active_matches',filter:'id=eq.'+matchId},function(payload){
      var row=(payload&&(payload.new||payload.old))||null;
      if(row) enqueueSignal(function(){return handleMatchRow(row)});
    });
    ch.on('broadcast',{event:'ice'},function(msg){
      var p=msg&&msg.payload;
      if(!p||p.from===rc.uid||!p.candidate)return;
      enqueueSignal(function(){return applyRemoteIce([p.candidate])});
    });
    ch.on('broadcast',{event:'chat'},function(msg){
      var p=msg&&msg.payload;
      if(!p||p.from===rc.uid)return;
      if(p.type==='chat'||p.text) log(String(p.text||''),false,p.id||null);
    });
    ch.on('broadcast',{event:'sdp'},function(msg){
      var p=msg&&msg.payload;
      if(!p||p.from===rc.uid||!p.sdp||!rc.match)return;
      var row=Object.assign({},rc.match);
      if(p.kind==='offer') row.offer_sdp=p.sdp;
      if(p.kind==='answer') row.answer_sdp=p.sdp;
      enqueueSignal(function(){return handleMatchRow(row)});
    });
    ch.subscribe(function(state){
      if(state==='SUBSCRIBED'){
        try{ch.track({user:rc.uid})}catch(e){}
      }
    });
    rc.channel=ch;
  }

  async function enterMatch(m){
    rc.match=m;
    rc.appliedOffer=false;rc.appliedAnswer=false;rc.seenIce={};rc.pendingIce=[];
    rc.offerAt=0;rc.remoteReady=false;rc.soundOn=false;rc.signalChain=Promise.resolve();
    var partner=partnerOf(m);
    clearChat('Say hi — private chat with this match.');
    var q=el('rc-remote-empty');
    if(q){q.style.display='flex';q.textContent='Connecting video…'}
    status('Matched · connecting'+(partner&&partner.username?' · '+partner.username:''));
    setButtons(true,true);
    armConnectWatch();
    await subscribeMatch(m.id);
    await makePc();
    await handleMatchRow(m);
  }

  function queueIce(payload){
    if(!payload||!rc.match)return;
    rc.iceOut=(rc.iceOut||[]).concat([payload]);
    if(rc.iceFlushT)return;
    rc.iceFlushT=setTimeout(function(){ flushIce(); },400);
  }

  function flushIce(){
    rc.iceFlushT=null;
    var batch=(rc.iceOut||[]).splice(0,(rc.iceOut||[]).length);
    if(!batch.length||!rc.match)return;
    var mid=rc.match.id;
    if(rc.guest){
      rpc('randomcam_add_ice',{p_match_id:mid,p_candidates:batch}).catch(function(){});
      return;
    }
    batch.forEach(function(cand){
      rpc('randomcam_add_ice',{p_match_id:mid,p_candidate:cand}).catch(function(){});
    });
  }

  function statusPollMs(){
    var hidden=false;
    try{ hidden=!!(typeof document!=='undefined' && document.hidden); }catch(e){}
    if(rc.match) return hidden ? 12000 : 6000;
    return hidden ? 8000 : 2000;
  }

  function scheduleStatusPoll(){
    clearTimeout(rc.poll);rc.poll=null;
    if(!rc.started||rc.closed)return;
    rc.poll=setTimeout(function(){
      Promise.resolve(pollStatus()).then(scheduleStatusPoll, scheduleStatusPoll);
    }, statusPollMs());
  }

  function stopTimers(){
    clearTimeout(rc.poll);rc.poll=null;
    clearInterval(rc.hb);rc.hb=null;
    clearTimeout(rc.connectTimer);rc.connectTimer=null;
    clearTimeout(rc.iceFlushT);rc.iceFlushT=null;
    try{ flushIce(); }catch(eF){}
  }

  async function pollStatus(){
    if(!rc.started||rc.closed||rc.pollBusy)return;
    rc.pollBusy=true;
    try{
      var data=await rpc('randomcam_status');
      if(data&&(data.searching!=null||data.online!=null||data.live!=null)) updateLobbyUI(data);
      if(data&&data.matched&&data.match){
        await enqueueSignal(function(){return handleMatchRow(data.match)});
      }else if(rc.match){
        // match ended remotely
        status('Partner left · finding next…');
        rc.match=null;
        tearPc();
        setButtons(true,false);
        setTimeout(function(){if(rc.started&&!rc.closed) randomCamNext()},200);
      }else{
        status('Searching… keep this tab open');
      }
    }catch(e){
      var msg=String((e&&e.message)||e||'');
      if(/Could not find the function|schema cache|PGRST202|404/i.test(msg)){
        status('DB migration required — see docs/RANDOM_CAM.md');
      }
    }finally{
      rc.pollBusy=false;
    }
  }

  async function connect(){
    if(!ageOk()){showGate('age');status('Confirm you are 18+');return}
    try{if(typeof ensureSb==='function') await ensureSb()}catch(e){}
    var session=await getSession();
    if((!session||!session.access_token||!session.user)&&!RC_ALLOW_GUESTS){
      showGate('login');
      status('Login required');
      return;
    }
    showGate('');
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
      toastMsg('Camera is not available in this browser');
      return;
    }
    rc.closed=false;
    rc.started=true;
    rc.guest=!(session&&session.user&&session.user.id);
    rc.accessToken=(session&&session.access_token)||'';
    rc.uid=rc.guest?guestId():session.user.id;
    rc.username=resolveUsername(session);
    rc.match=null;
    rc.soundOn=false;
    setButtons(true,false);
    status('Starting camera…');
    stopLobbyPoll();

    // Drop zombie match from a previous tab/crash before joining again.
    try{await rpc('randomcam_leave',{p_end_match:true})}catch(e){}

    var provider=await loadIceServers();
    if(provider==='stun-fallback') status('STUN only · set CF TURN for NAT');

    var mediaPromise=rc.local
      ? Promise.resolve(rc.local)
      : navigator.mediaDevices.getUserMedia({
          video:{facingMode:rc.facing,width:{ideal:640},height:{ideal:480}},
          audio:{echoCancellation:true,noiseSuppression:true}
        });

    mediaPromise.then(async function(stream){
      rc.local=stream;
      var lv=el('rc-local');
      if(lv){
        lv.srcObject=stream;lv.muted=true;lv.playsInline=true;
        lv.setAttribute('playsinline','');lv.setAttribute('webkit-playsinline','');
        lv.play().catch(function(){});
      }
      status('Searching for someone…');
      var q0=el('rc-remote-empty');
      if(q0){q0.style.display='flex';q0.textContent='Searching…'}
      clearChat('Chat unlocks when you match.');
      try{
        var joined=await rpc('randomcam_join',{p_username:rc.username});
        if(joined&&joined.matched&&joined.match) await enterMatch(joined.match);
        else status('Searching… keep this tab open');
      }catch(e){
        var msg=String((e&&e.message)||e||'');
        status(/function|schema|PGRST/i.test(msg)?'Run migrations/20261213_randomcam.sql in Supabase':'Could not join queue');
        toastMsg('Random Cam join failed');
        setButtons(false,false);
        rc.started=false;
        return;
      }
      stopTimers();
      scheduleStatusPoll();
      rc.hb=setInterval(function(){
        try{ if(typeof document!=='undefined' && document.hidden) return; }catch(eHb){}
        rpc('randomcam_heartbeat').then(function(j){
          if(j&&(j.searching!=null||j.online!=null||j.live!=null)) updateLobbyUI(j);
        }).catch(function(){});
      },12000);
      pollStatus();
    }).catch(function(){
      status('Camera permission required');
      toastMsg('Allow camera and microphone');
      setButtons(false,false);
      rc.started=false;
    });
  }

  window.startRandomCam=function(){
    if(randomCamPaused()){
      showGate('paused');
      status('Paused');
      setButtons(false,false);
      return;
    }
    return connect();
  };

  window.openRandomCam=function(){
    showPanel('randomcam');
    if(randomCamPaused()){
      try{ closeRandomCam(); }catch(e){}
      showGate('paused');
      status('Paused');
      setButtons(false,false);
      return;
    }
    startLobbyPoll();
    if(!ageOk()){
      showGate('age');
      status('Confirm you are 18+');
      setButtons(false,false);
      return;
    }
    getSession().then(function(session){
      if(!session&&!RC_ALLOW_GUESTS){
        showGate('login');
        status('Login required');
        setButtons(false,false);
        return;
      }
      showGate('');
      status(session?'Ready · tap Start':(RC_ALLOW_GUESTS?'Ready · guests ok · tap Start':'Login required'));
      setButtons(false,false);
      clearChat('Tap Start to find a stranger.');
    });
  };

  window.randomCamNext=async function(){
    if(!rc.started)return;
    clearTimeout(rc.connectTimer);
    await unsubMatch();
    tearPc();
    rc.match=null;
    var q=el('rc-remote-empty');if(q){q.style.display='flex';q.textContent='Finding someone…'}
    clearChat('Finding next match…');
    status('Finding next match…');
    setButtons(true,false);
    try{
      var data=await rpc('randomcam_next',{p_username:rc.username||'user'});
      if(data&&data.matched&&data.match) await enterMatch(data.match);
    }catch(e){
      status('Next failed · retrying search…');
      try{await rpc('randomcam_join',{p_username:rc.username||'user'})}catch(e2){}
    }
  };

  window.reportRandomCam=async function(){
    if(!rc.match){toastMsg('No active match');return}
    var partner=partnerOf(rc.match);
    var reason=window.prompt('Why are you reporting this user?','abuse / harassment');
    if(reason===null)return;
    try{
      await rpc('randomcam_report',{
        p_match_id:rc.match.id,
        p_reported_user:(partner&&partner.username)||'',
        p_reason:String(reason||'abuse').slice(0,500)
      });
      toastMsg('Report submitted');
      randomCamNext();
    }catch(e){
      toastMsg('Could not submit report');
    }
  };

  window.flipRandomCam=async function(){
    if(!rc.started)return;
    rc.facing=rc.facing==='user'?'environment':'user';
    if(rc.local){rc.local.getTracks().forEach(function(t){try{t.stop()}catch(e){}})}
    rc.local=null;
    try{
      var stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:rc.facing},audio:!rc.muted});
      rc.local=stream;
      var lv=el('rc-local');
      if(lv){lv.srcObject=stream;lv.muted=true;lv.play().catch(function(){})}
      if(rc.pc){
        var senders=rc.pc.getSenders();
        stream.getTracks().forEach(function(t){
          var s=senders.filter(function(x){return x.track&&x.track.kind===t.kind})[0];
          if(s)s.replaceTrack(t);else rc.pc.addTrack(t,stream);
        });
      }
    }catch(e){toastMsg('Could not flip camera')}
  };

  window.unlockRandomSound=function(){
    var hasMedia=rc.remoteStream&&rc.remoteStream.getTracks&&rc.remoteStream.getTracks().length;
    if(!hasMedia){
      toastMsg('Still connecting — no remote media yet');
      status('Waiting for peer video…'+iceLabel());
      return;
    }
    var a=el('rc-remote-audio'),v=el('rc-remote');
    var ok=false;
    if(v){
      v.muted=false;v.volume=1;
      v.play().then(function(){ok=true}).catch(function(){});
    }
    if(a){
      a.muted=false;a.volume=1;
      a.play().then(function(){
        ok=true;
        rc.soundOn=true;
        setButtons(!!rc.started,!!rc.match);
        toastMsg('Sound on');
      }).catch(function(){toastMsg('Allow sound for this site')});
    }else{
      rc.soundOn=true;
      setButtons(!!rc.started,!!rc.match);
      if(ok) toastMsg('Sound on');
    }
  };

  window.muteRandomCam=function(){
    rc.muted=!rc.muted;
    if(rc.local) rc.local.getAudioTracks().forEach(function(t){t.enabled=!rc.muted});
    setButtons(!!rc.started,!!rc.match);
    toastMsg(rc.muted?'Mic muted':'Mic on');
  };

  window.sendRandomChat=function(){
    var i=el('rc-chat-input');
    if(!i)return;
    var t=String(i.value||'').trim().slice(0,500);
    if(!t)return;
    if(!rc.match){toastMsg('Wait until you match');return}
    i.value='';
    try{i.blur();i.focus()}catch(e){}
    var id='c'+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
    log(t,true,id);
    var ok=sendChatPayload(t,id);
    if(!ok){
      // retry shortly if DC/channel still connecting
      setTimeout(function(){sendChatPayload(t,id)},600);
    }
  };

  window.closeRandomCam=function(){
    rc.closed=true;
    rc.started=false;
    rc.soundOn=false;
    stopTimers();
    stopLobbyPoll();
    unsubMatch();
    tearPc();
    try{rpc('randomcam_leave',{p_end_match:true})}catch(e){}
    if(rc.local){rc.local.getTracks().forEach(function(t){try{t.stop()}catch(e){}})}
    rc.local=null;rc.match=null;
    var lv=el('rc-local'),rv=el('rc-remote'),ra=el('rc-remote-audio');
    if(lv){try{lv.srcObject=null;lv.pause()}catch(e){}}
    if(rv){try{rv.srcObject=null;rv.pause()}catch(e){}}
    if(ra){try{ra.srcObject=null;ra.pause()}catch(e){}}
    var q=el('rc-remote-empty');
    if(q){q.style.display='flex';q.textContent='Tap Start to find someone.'}
    setButtons(false,false);
    clearChat('Tap Start to find a stranger.');
    status(ageOk()?'Ready · tap Start':'Confirm you are 18+');
  };

  var ageBtn=el('rc-age-confirm');
  if(ageBtn){
    ageBtn.addEventListener('click',function(){
      setAgeOk();
      showGate('');
      openRandomCam();
    });
  }

  var oldShow=window.showPanel;
  if(typeof oldShow==='function'&&!oldShow.__rcWrapped){
    var wrap=function(name,opts){
      if(name!=='randomcam'){try{if(window.closeRandomCam)window.closeRandomCam()}catch(e){}}
      return oldShow.call(this,name,opts);
    };
    wrap.__rcWrapped=true;
    window.showPanel=wrap;
  }

  document.addEventListener('keydown',function(e){
    if(e.key==='Enter'&&document.activeElement===el('rc-chat-input')){
      e.preventDefault();
      sendRandomChat();
    }
  });

  window.addEventListener('beforeunload',function(){
    try{if(rc.started){rpc('randomcam_leave',{p_end_match:true})}}catch(e){}
  });

  try{
    document.addEventListener('visibilitychange', function(){
      if(document.hidden) return;
      try{ if(rc.lobbyPoll) refreshLobby(); }catch(eV){}
      try{ if(rc.started && !rc.closed) pollStatus(); }catch(eV2){}
    });
  }catch(eVis){}
})();
