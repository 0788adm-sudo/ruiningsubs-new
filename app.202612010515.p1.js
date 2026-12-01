/* Ruinexpose app chunk 2/8 build 202612010515 */
    function refreshPrintPayStatus(){
      var el=document.getElementById('pe-pay-status');
      var hint=document.getElementById('pe-submit-hint');
      var btn=document.getElementById('btn-pe-submit');
      var photosN=(typeof pePhotosData!=='undefined' && pePhotosData)?pePhotosData.length:0;
      var hasProof=!!window.__peProofData;
      var payOk=printPaymentReady();
      if(el){
        if(window.__printPayMethod==='fc'){
          el.style.color='#22c55e';
          el.textContent='Payment: will charge 350 Coins on send (server-verified) · '+ensurePrintOrderCode();
        }else if(hasProof){
          el.style.color='#f5c518';
          el.textContent='Payment: Throne screenshot attached · code '+ensurePrintOrderCode();
        }else{
          el.style.color='#9a9aa3';
          el.textContent='Payment: not verified — pay 350 Coins or upload Throne screenshot';
        }
      }
      var missing=[];
      if(photosN<1) missing.push('add 1–5 flyer photos');
      if(photosN>5) missing.push('max 5 flyer photos');
      if(!payOk) missing.push('pay 350 Coins or upload payment screenshot');
      if(hint){
        if(missing.length){
          hint.style.display='block';
          hint.style.color='#f87171';
          hint.textContent='Cannot send yet: '+missing.join(' · ');
        }else{
          hint.style.display='block';
          hint.style.color='#22c55e';
          hint.textContent='Ready to send. Server will reject unpaid requests.';
        }
      }
      if(btn && !window.__printSubmitting){
        btn.disabled=missing.length>0;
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
    }
    window.openPrintDirty=openPrintDirty;
    window.copyPrintOrderCode=copyPrintOrderCode;
    window.ensurePrintOrderCode=ensurePrintOrderCode;
    function printJobCard(src, poster, p){
      if(!src)return '';
      var clip=src+(src.indexOf('#')>=0?'':'#t=0.4');
      var post=poster?' poster="'+esc(poster)+'"':'';
      p=p||{};
      var views=p.views||p.view_count||0;
      var likes=p.likes||p.likes_count||0;
      var cmts=p.comments_count||p.comment_count||(Array.isArray(p.comments)?p.comments.length:0)||0;
      return '<div style="border-radius:16px;overflow:hidden;border:1px solid #222;margin-bottom:12px;background:#000">'
        +'<div style="aspect-ratio:1/1;position:relative;background:#000">'
        +'<video controls playsinline muted preload="auto" controlslist="nodownload"'+post+' style="width:100%;height:100%;display:block;background:#000;object-fit:cover" src="'+esc(clip)+'"></video></div>'
        +'<div style="display:flex;gap:14px;padding:10px 12px;font-size:12px;font-weight:800;color:#ddd;background:#0c0c10">'
        +'<span>'+esc(String(views))+' views</span>'
        +'<span>'+esc(String(likes))+' likes</span>'
        +'<span>'+esc(String(cmts))+' comments</span></div></div>';
    }
    async function loadPrintJobs(){
      var box=document.getElementById('print-jobs-list');
      if(!box)return;
      try{await fetchVideoPosts()}catch(e){}
      var FORCE_PRINT_IDS=['1b547db1-1fc0-45ff-89ed-ee343b85363d'];
      var list=[];
      try{
        var all=collectVideos()||[];
        function asItem(p){
          if(!p)return null;
          var src=p.video||p.media_url||'';
          try{
            var media=typeof postMediaList==='function'?postMediaList(p):((p.images||[]).concat([p.image,p.video,p.media_url]));
            src=(media||[]).filter(function(u){return typeof isVideoUrl==='function'?isVideoUrl(u):/\.(mp4|webm|mov)/i.test(String(u||''))})[0]||src;
          }catch(e){}
          return src?{p:p,src:src}:null;
        }
        try{
          (posts||[]).concat(window.__videoCache||[]).concat(window.normalFeedPosts||[]).forEach(function(p){
            var it=asItem(p);
            if(!it)return;
            if(!all.some(function(x){return String(x.p&&x.p.id)===String(p.id)})) all.push(it);
          });
        }catch(e){}
        function blobOf(it){
          var p=it&&it.p||{};
          return [p.title,p.desc,p.description,p.user,p.username,it.src].join(' ').toLowerCase();
        }
        function isErnesto(it){
          return /ernesto/.test(blobOf(it));
        }
        function isPart8(it){
          return /part\s*#?\s*8\b|part#8|parte\s*8/.test(blobOf(it));
        }
        var byId={};
        all.forEach(function(it){if(it&&it.p&&it.p.id!=null)byId[String(it.p.id)]=it});
        FORCE_PRINT_IDS.forEach(function(id){if(byId[id]&&!isErnesto(byId[id])) list.push(byId[id])});
        all.forEach(function(it){
          if(!it||isErnesto(it))return;
          if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
          if(isPart8(it)) list.push(it);
        });
        if(list.length<2){
          all.forEach(function(it){
            if(list.length>=2)return;
            var u=(it.p&&(it.p.user||it.p.username||it.p.author))||'';
            if(!isMasterSanName(u)||isErnesto(it))return;
            if(list.some(function(x){return String(x.p&&x.p.id)===String(it.p&&it.p.id)}))return;
            if(/part\s*#?\s*8\b|part#8/.test(blobOf(it)) || String(it.p&&it.p.id)==='1b547db1-1fc0-45ff-89ed-ee343b85363d') list.push(it);
          });
        }
        list=list.slice(0,2);
      }catch(e){list=[]}
      var html=list.map(function(it){
        var p=it.p||{};
        try{
          var live=(posts||[]).concat(window.__videoCache||[]).find(function(x){return String(x.id)===String(p.id)});
          if(live) p=Object.assign({},p,live);
        }catch(e){}
        var poster='';
        try{poster=videoPosterOf(p,it.src)||''}catch(e){}
        var views=(typeof displayViews==='function')?displayViews(p.views||0):(p.views||0);
        var likes=p.likes||p.likes_count||0;
        var cmts=p.commentCount||p.comments_count||p.comment_count||0;
        return printJobCard(it.src, poster, {views:views,likes:likes,comments_count:cmts});
      }).join('');
      box.innerHTML=html||'<div style="color:#666;font-size:12px;padding:8px 0">No print jobs yet</div>';
      Array.prototype.forEach.call(box.querySelectorAll('video'),function(v){
        v.addEventListener('loadedmetadata',function(){
          try{if(v.currentTime<0.3)v.currentTime=0.4}catch(e){}
        },{once:true});
      });
    }
    window.loadPrintJobs=loadPrintJobs;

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
      var sub=document.getElementById('btn-pe-submit');
      if(sub)sub.onclick=submitPublicExposureRequest;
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
      if(!name) name=(currentUser&&currentUser.name)||'Anon';
      if(!pePhotosData.length){toast('Add at least 1 flyer photo');refreshPrintPayStatus();return false}
      if(pePhotosData.length>5){toast('Max 5 flyer photos');refreshPrintPayStatus();return false}

      var wantFc=!!(opts.forceFc || window.__printPayMethod==='fc' || window.__printPaidFC);
      if(!wantFc && !peProofData){
        toast('Pay 350 Coins or upload a Throne payment screenshot first');
        refreshPrintPayStatus();
        return false;
      }

      var orderCode=ensurePrintOrderCode();
      var author=(currentUser&&currentUser.name)||('Anon_'+Math.floor(Math.random()*9000+1000));
      var btn=document.getElementById('btn-pe-submit');
      window.__printSubmitting=true;
      if(btn){btn.disabled=true;btn.setAttribute('data-label',btn.textContent);btn.textContent='Sending…'}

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
          paid:true,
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
            ?('Paid '+amountLabel+' · sent · '+orderCode)
            :('Paid request sent · '+orderCode+' · Admin notified')));
        showPanel('print-dirty');
        return true;
      }catch(e){
        console.warn('print submit',e);
        toast((e&&e.message)||'Could not send print request');
        return false;
      }finally{
        window.__printSubmitting=false;
        if(btn){
          btn.textContent=btn.getAttribute('data-label')||'Send paid print request';
          try{refreshPrintPayStatus()}catch(e){btn.disabled=false}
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
        try{await sb.from('comments').insert({post_id:item.postId,username:(currentUser&&currentUser.name)||'guest',text:text})}catch(e){}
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
      {title:'Defeat response', desc:'Post a short written response about this spin on the Wall.', pay:false, color:'#e03131', loss_task:'defeat_response'},
      {title:'Defeat pose photo', desc:'Optional photo proof: calm standing or kneeling pose. Skip anytime.', pay:false, color:'#c92a2a', loss_task:'defeat_photo'},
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
        if(found){
          syncPendingTaskToServer(found);
          apiGamePlay({
            action:'complete_pending_task',
            task_id:found.id,
            post_id:found.postId||postId||'',
            game:found.gameId||'',
            user:coinUserId()
          }).catch(function(){});
        }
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
      try{
        // Clear progressive store status so caps free a slot (skipped ≠ completed reward).
        ['roulette','dice'].forEach(function(g){
          var entries=getProgressiveEntries(g).map(function(e){
            if(found && (String(e.taskId)===String(found.id) || String(e.playId)===String(found.sessionId))){
              e.status='skipped';
            }
            return e;
          });
          persistProgressiveEntries(g, entries);
        });
      }catch(eProg){}
      try{
        if(found&&(found.gameId==='roulette'||found.gameId==='dice')) renderProgressiveTasks(found.gameId);
        if(found&&found.gameId==='tic_tac_toe') renderGameTasksSection('tic_tac_toe');
        if(typeof renderChallengesHub==='function') renderChallengesHub();
      }catch(eUi){}
      toast('Challenge skipped — no reward');
      return found;
    }
    function pendingGameTasks(){
      return listGameTasksForUser().filter(function(t){
        if(!t) return false;
        var st=String(t.status||'');
        return st!=='completed' && st!=='skipped';
      });
    }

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
          var res=await sb.from('comments').select('id,username,user').eq('post_id', postId).limit(200);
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
        completeGameTask(task.id, null);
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
        // Keep completed briefly for UI; hide skipped from the active picker.
        return String((row.task&&row.task.status)||(row.entry&&row.entry.status)||'')!=='skipped';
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
      // Cap applies to pending (non-completed) challenges only — completed do not block new ones.
      // Shared across Roulette / Dice / Triki (not per-game silos).
      var pendingCount=entries.filter(function(e){
        var st=String(e.status||'');
        return st!=='completed' && st!=='skipped';
      }).length;
      var globalPending=0;
      try{globalPending=pendingGameTasks().length}catch(eG){globalPending=pendingCount}
      if(pendingCount>=PROGRESSIVE_TASK_MAX || globalPending>=PROGRESSIVE_TASK_MAX){
        try{renderProgressiveTasks(game)}catch(e){}
        try{toast('You already have '+PROGRESSIVE_TASK_MAX+' pending challenges — complete some before generating more.')}catch(e2){}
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
          var isPin=isPinPublicationTask(task);
          var isSel=activeId&&String(task.id)===String(activeId);
          var cls='roulette-task-btn is-available';
          if(isPin) cls+=' is-pin-reward';
          if(st==='accepted'||st==='in_progress'||isSel) cls+=' is-accepted';
          if(isSel) cls+=' is-selected';
          if(st==='completed') cls+=' is-completed';
          if(st==='pending_review') cls+=' is-accepted';
          var desc=isPin
            ? pinPublicationPublicCopy()
            : sanitizeTaskPublicText(task.desc||task.instructions||'').replace(/\s+/g,' ').trim().slice(0,180);
          var cta=st==='completed'?'Done':(isPin?'Publish & pin':'Open');
          return '<button type="button" class="'+cls+'" data-prog-task="'+esc(task.id)+'" data-prog-game="roulette">'
            +'<div class="rt-top"><span class="rt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="rt-cta">'+esc(cta)+'</span></div>'
            +'<div class="rt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Roulette task'))+'</div>'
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
        listEl.innerHTML='<div style="font-size:12px;color:var(--muted)">Play to unlock up to '+PROGRESSIVE_TASK_MAX+' challenges. Pick any order.</div>';
        return;
      }
      listEl.innerHTML=rows.map(function(row,i){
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
        return '<button type="button" class="'+cls+'" data-prog-task="'+esc(task.id)+'" data-prog-game="dice">'
          +'<div class="gt-top"><span class="gt-status">Task '+(i+1)+' · '+esc(progressiveStatusLabel(st,task))+'</span><span class="gt-cta" style="font-size:11px;font-weight:900;letter-spacing:.06em;opacity:.9">'+esc(ctaD)+'</span></div>'
          +'<div class="gt-title">'+esc(isPin?'PIN A NEW PUBLICATION':(task.title||'Dice task'))+'</div>'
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
          return t && String(t.gameId||'')==='tic_tac_toe' && t.status!=='completed' && t.status!=='skipped';
        });
        if(!assigned.length){
          listEl.innerHTML='<div style="font-size:12px;color:var(--muted);line-height:1.45">No assigned match tasks right now. Defeat tasks appear after a loss. PIN A NEW PUBLICATION appears after a 3-win reward.</div>';
          return;
        }
        listEl.innerHTML=assigned.map(function(t){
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
            +'<button type="button" class="btn btn-primary btn-sm" style="width:100%;margin-top:8px;font-weight:900;min-height:44px" data-view-task="'+esc(t.id)+'">'+ctaTxt+'</button>'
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

    function sanitizeTaskPublicText(text){
      // Strip internal matching / telegram / play identifiers from user-facing copy.
      var s=String(text||'');
      s=s.replace(/\bMatch:\s*\S+/gi,'');
      s=s.replace(/\btele(?:gram)?:\s*@?[\w.-]+/gi,'');
      s=s.replace(/\bChallenge ID:\s*\S+/gi,'');
      s=s.replace(/\bplay:\s*\S+/gi,'');
      s=s.replace(/\bsession(?:Id|_id)?:\s*\S+/gi,'');
      s=s.replace(/\btask_id:\s*\S+/gi,'');
      s=s.replace(/\broulett[e]?_[a-z0-9]+_[a-z0-9]+/gi,'');
      s=s.replace(/[ \t]{2,}/g,' ').replace(/\n{3,}/g,'\n\n').trim();
      return s;
    }
    function pinPublicationPublicCopy(){
      return 'Create a new post (photo or video). Do not choose an existing publication. After successfully publishing, your new post will be pinned automatically.';
    }
    /**
     * Shared PIN A NEW PUBLICATION unlock for Roulette / Dice / Triki.
     * Creates one pending reward task (autoPin) + server grant. Idempotent per session.
     */
    function unlockPinPublicationReward(game, sessionId, opts){
      opts=opts||{};
      game=String(game||'roulette');
      if(game==='triki') game='tic_tac_toe';
      sessionId=String(sessionId||opts.playId||('pin_'+game+'_'+Date.now().toString(36))).trim();
      if(!sessionId) return null;
      if(typeof isAnonPlayer==='function' && isAnonPlayer()){
        try{toast('Register to unlock PIN A NEW PUBLICATION')}catch(e){}
        return null;
      }
      var globalPending=0;
      try{globalPending=pendingGameTasks().length}catch(eGP){}
      if(globalPending>=(window.PROGRESSIVE_TASK_MAX||15)){
        try{toast('You already have '+(window.PROGRESSIVE_TASK_MAX||15)+' pending challenges — complete some before claiming the PIN reward')}catch(e){}
        return null;
      }
      var taskOpts={
        gameId:game,
        sessionId:sessionId,
        challengeId:opts.challengeId||null,
        title:'PIN A NEW PUBLICATION',
        desc:pinPublicationPublicCopy(),
        instructions:'PIN A NEW PUBLICATION\n'+pinPublicationPublicCopy(),
        badge:opts.badge||game,
        requireMedia:true,
        rewardKind:'pin_new_publication',
        autoPin:true
      };
      var pinTask=null;
      // Roulette + Dice: progressive play store. Triki: direct game-task store.
      if(game==='roulette'||game==='dice'){
        pinTask=registerProgressivePlayTask(game, sessionId, taskOpts);
      }else{
        pinTask=assignGameTask(taskOpts);
      }
      if(!pinTask) return null;
      try{
        apiGamePlay({
          action:'grant_pin_publication_task',
          game:game,
          play_id:sessionId,
          session_id:sessionId,
          task_id:pinTask.id,
          user:coinUserId()
        }).catch(function(){});
      }catch(eGrant){}
      try{
        if(game==='roulette') renderProgressiveTasks('roulette');
        else if(game==='dice') renderProgressiveTasks('dice');
        else renderGameTasksSection('tic_tac_toe');
      }catch(eRend){}
      return pinTask;
    }
    window.unlockPinPublicationReward=unlockPinPublicationReward;
    function buildGameProofCaption(task){
      task=task||{};
      // Pin rewards: clean user-facing instructions only — never Match/tele/IDs.
      if(isPinPublicationTask(task)){
        return 'PIN A NEW PUBLICATION\n'+pinPublicationPublicCopy();
      }
      var lines=[];
      var body=sanitizeTaskPublicText(task.instructions||task.desc||'');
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
      // Keep Match / Challenge IDs out of the visible caption — they stay in tags for validation.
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
      // Comment-on-3-posts loss task → feed comment UI (never the media proof composer).
      try{
        if(typeof isCommentPostsLossTask==='function' && isCommentPostsLossTask(task)){
          return openCommentPostsLossTask(task);
        }
      }catch(eCmt){}
      // Confess something → Wall Confessions section (opening alone does not complete).
      try{
        if(typeof isConfessSomethingLossTask==='function' && isConfessSomethingLossTask(task) && String(task.challengeId||'')!=='defeat_text'){
          return openConfessSomethingLossTask(task);
        }
      }catch(eConfess){}
      // Humiliating question → dedicated answer UI (never media composer).
      try{
        if(typeof isHumiliatingAnswerLossTask==='function' && isHumiliatingAnswerLossTask(task)){
          return openHumiliatingAnswerLossTask(task);
        }
      }catch(eHum){}
      // Movement / clothing optional self-confirm tasks.
      try{
        if(typeof isSelfConfirmLossTask==='function' && isSelfConfirmLossTask(task)){
          return openSelfConfirmLossTask(task);
        }
      }catch(eSelf){}
      // Confession tasks → paper writing UI (never the media proof composer).
      try{
        var confDef=task.challengeId?getChallengeDef(task.challengeId):null;
        if((confDef&&typeof isConfessionChallenge==='function'&&isConfessionChallenge(confDef)) || task.proof_type==='confession'){
          if(task.challengeId){
            try{openChallenge(task.challengeId);return true}catch(eOpen){}
          }
        }
      }catch(eConf){}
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
      var isPinReward=isPinPublicationTask(task);
      window.__pendingComposerPrefill={
        title:isPinReward?'PIN A NEW PUBLICATION':task.title,
        desc:isPinReward?('PIN A NEW PUBLICATION\n'+pinPublicationPublicCopy()):caption,
        tags:tags.join(', '),
        note:isPinReward
          ?('Reward · <strong>PIN A NEW PUBLICATION</strong> · upload a NEW photo or video, then Publish. Your new post pins automatically for 48 hours. Selecting this does not use another spin, roll, or game.')
          :('Challenge proof · <strong>'+esc(badge.label)+'</strong> · add media, review, then Publish. Editable — stays pending until you publish.'),
        btn:isPinReward?'Publish & pin':'Publish',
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
        deletion_tier:delTier||'',
        rewardKind:task.rewardKind||(isPinReward?'pin_new_publication':''),
        autoPin:!!(task.autoPin||isPinReward)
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
      toast(isPinReward
        ?'Publish a NEW photo/video — it pins automatically after success'
        :'Add your media, review, then Publish — nothing posts automatically');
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
      var isRoulettePack=/roulette/.test(actionKey)||/roulette/.test(String(why).toLowerCase());
      var isPrint=(String(why).toLowerCase()==='print' || cost>=350);
      // Official economy: $5 USD = 60 Coins. Pin/Delete/Roulette always highlight that min recharge pack.
      var pack=null;
      try{
        if((isPinOrDelete||isRoulettePack) && FC_PACKS && FC_PACKS.length){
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
      var needLine=isRoulettePack
        ?('Not enough Coins. Recharge your wallet to unlock 10 spins. Need <strong style="color:#f5c518">'+cost+' Coins</strong>. Balance: <strong style="color:#fff">'+bal+'</strong>.')
        :('Need <strong style="color:#f5c518">'+cost+' Coins</strong> for '+esc(whyLabel)+'. Balance: <strong style="color:#fff">'+bal+'</strong>.');
      if(isRoulettePack && !isPrint){
        bodyHtml='<div style="background:#0c0c0e;border:1px solid rgba(255,106,0,.55);border-radius:14px;padding:14px 12px;margin-bottom:12px;box-shadow:0 0 0 1px rgba(255,106,0,.18)">'
          +'<div style="font-size:11px;letter-spacing:.12em;color:#ff6a00;font-weight:800;margin-bottom:4px">HIGHLIGHTED PACK</div>'
          +'<div style="font-size:14px;color:#ffb35c;font-weight:900;margin-bottom:4px">$5 · 60 Coins</div>'
          +'<div style="font-size:12px;color:#ddd;line-height:1.5">Buy Coins, then unlock 10 spins for 10 Coins.</div>'
          +'</div>'
          +'<div style="font-size:12px;color:#9a9aa3;margin:0 0 10px;text-align:center">Pay with an existing method · Coins credit after payment is confirmed</div>'
          +'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">'
          +'<a class="btn" href="'+throneUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#4c1d95;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+'})}catch(e){}">Throne $'+packUsd+'</a>'
          +'<a class="btn" href="'+paypalUrl+'" target="_blank" rel="noopener" style="display:block;text-align:center;text-decoration:none;background:#0070ba;color:#fff;border:0;font-weight:900;padding:13px;border-radius:12px" onclick="try{startPayTicket({kind:\'coins\',label:\''+packCoins+' Coins pack\',amount:\'$'+packUsd+'\',coins:'+packCoins+',provider:\'paypal\'})}catch(e){}">PayPal $'+packUsd+'</a>'
          +'</div>'
          +'<button type="button" class="btn btn-secondary" style="width:100%;margin-bottom:8px;font-weight:800" onclick="try{navigator.clipboard.writeText(BTC_WALLET).then(function(){toast(\'BTC wallet copied\')}).catch(function(){toast(\'BTC: \'+BTC_WALLET)})}catch(e){toast(\'BTC: \'+BTC_WALLET)}">₿ Copy Bitcoin wallet</button>'
          +'<button type="button" class="btn" style="width:100%;margin-bottom:8px;background:linear-gradient(135deg,#ff8a00,#ff3b1f);color:#111;border:0;font-weight:900;padding:14px;border-radius:14px" onclick="closeNeedCoins();confirmCoinPackPaid({usd:'+packUsd+',coins:'+packCoins+',url:\''+String(throneUrl).replace(/'/g,'')+'\',paypal:\''+String(paypalUrl).replace(/'/g,'')+'\'})">Buy Coins</button>';
      }
      ov.innerHTML='<div style="width:100%;max-width:400px;background:#0a0a0c;border:1px solid #1c1c22;border-radius:18px;padding:18px 16px 16px;box-shadow:0 0 0 1px rgba(124,58,237,.12)">'
        +'<div style="font-size:10px;letter-spacing:.18em;color:#7c3aed;font-weight:800;margin-bottom:4px;font-family:Oswald,sans-serif">RECHARGE COINS</div>'
        +'<div style="font-size:20px;font-weight:900;margin-bottom:6px;font-family:Oswald,sans-serif;letter-spacing:.03em;text-transform:uppercase">Recharge Coins</div>'
        +'<p style="color:#bdbdbd;font-size:13px;line-height:1.45;margin:0 0 12px">'+needLine+'</p>'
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
      // CF miss/cold paths intermittently hang ~8–9s (same class as /avatars 404).
      // Never await bare fetch — post-login loadFagBalance probed MasterSan + mastersan
      // sequentially and froze navigation until both returned.
      try{
        if(typeof cfLikelyDown==='function' && cfLikelyDown()) return null;
        var r=await (typeof cfFetch==='function'
          ? cfFetch('/wallet?user='+encodeURIComponent(user),{cache:'no-store'},2500)
          : fetchWithTimeout(CF_API+'/wallet?user='+encodeURIComponent(user),{cache:'no-store'},2500));
        if(!r || !r.ok) return 0;
        var j=await r.json().catch(function(){return{}});
        return Number(j.balance)||0;
      }catch(e){ return 0; }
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

    var __fcBalInflight=null;
    async function loadFagBalance(){
      // Coalesce — boot + login + intervals used to stack 4× sequential CF wallet
      // probes (exact + lowercase + aliases). A single hung miss froze the shell.
      if(__fcBalInflight) return __fcBalInflight;
      __fcBalInflight=(async function(){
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
        // Skip casefold probe when exact wallet already funded — CF miss on
        // "mastersan" while "MasterSan" hits used to hang ~8s after every login.
        if(low && low!==String(uid||'') && n<=0) consider(await cfWalletGet(low), low);
      }catch(e){}
      try{
        var aliases=JSON.parse(localStorage.getItem('rs_wallet_alias')||'{}')||{};
        var olds=Object.keys(aliases).filter(function(k){return aliases[k]===uid});
        // Cap alias probes — never walk a long rename chain on the login path.
        for(var ai=0;ai<olds.length && ai<4;ai++){
          try{
            var ab=await cfWalletGet(olds[ai]);
            if(ab){consider(ab, olds[ai]); try{await migrateCoinsOnRename(olds[ai],uid)}catch(e){}}
          }catch(e){}
          if(n>0) break;
        }
      }catch(e){}
      if(window.sb){
        try{
          var r=await sbQueryTimeout(sb.from('coin_wallets').select('balance').eq('user_id',uid).maybeSingle(),4000,{data:null,error:null});
          if(r&&r.data&&r.data.balance!=null) consider(r.data.balance, uid);
        }catch(e){}
        try{
          var low2=String(uid||'').toLowerCase();
          if(low2 && low2!==String(uid||'') && n<=0){
            var r2=await sbQueryTimeout(sb.from('coin_wallets').select('balance').eq('user_id',low2).maybeSingle(),4000,{data:null,error:null});
            if(r2&&r2.data&&r2.data.balance!=null) consider(r2.data.balance, low2);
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
      })().finally(function(){ __fcBalInflight=null; });
      return __fcBalInflight;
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
      // Preserve funded CF wallet casing — never let lowercasing erase the balance key.
      if(!payload.wallet_user){
        try{payload.wallet_user=String(window.__fcWalletUser||localStorage.getItem('rs_fc_wallet_user')||uid||'')}catch(eW){payload.wallet_user=uid}
      }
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
        var lgR=await fetchWithTimeout(CF_API+'/ledger',{cache:'no-store'},3500);
        var lg=lgR&&lgR.ok?await lgR.json().catch(function(){return{}}):{};
        (lg.rows||[]).forEach(function(r){
          rows.push({user:r.user_id||'—',kind:r.kind||'',what:(r.action||'')+' · '+(r.coins||'')+' Coins',at:r.created_at,extra:r.ref||''});
        });
      }catch(e){}
      try{
        var wbR=await fetchWithTimeout(CF_API+'/wallet/list',{cache:'no-store'},3500);
        var wb=wbR&&wbR.ok?await wbR.json().catch(function(){return{}}):{};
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
