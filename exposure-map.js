(function(){
  var MAP_API=(window.CF_API||'https://ruiningsubs-api.0788adm.workers.dev');
  var pins=[];
  var markerLayer=null;
  var clusterGroup=null;
  var previewMap=null;
  var previewCluster=null;
  var previewLayer=null;
  var leafletLoading=null;
  // City-level privacy: no street zoom, no exact house coordinates.
  var MAP_MAX_ZOOM=11;
  var PREVIEW_MAX_MARKERS=10;
  var DIR_PAGE_SIZE=25;
  var PINS_CACHE_TTL_MS=5*60*1000;
  var pinsFetchAt=0;
  var pinsFetchPromise=null;
  var pinsHydrated=false;
  var dirAggCache=null;
  var dirExpanded={};
  var dirCountryExpanded={};
  var dirCountryShown={};
  var dirSearchShown=0;
  var dirSearchTimer=null;
  var previewStaticDrawn=false;
  var CONTINENT_ORDER=[
    {id:'north_america',label:'North America'},
    {id:'south_america',label:'South America'},
    {id:'europe',label:'Europe'},
    {id:'asia',label:'Asia'},
    {id:'africa',label:'Africa'},
    {id:'oceania',label:'Oceania'}
  ];
  var COUNTRY_TO_CONTINENT={
    'united states':'north_america','usa':'north_america','us':'north_america','america':'north_america',
    'canada':'north_america','mexico':'north_america','guatemala':'north_america','honduras':'north_america',
    'salvador':'north_america','el salvador':'north_america','nicaragua':'north_america','costa rica':'north_america',
    'panama':'north_america','belize':'north_america','cuba':'north_america','jamaica':'north_america',
    'haiti':'north_america','dominican republic':'north_america','puerto rico':'north_america',
    'trinidad and tobago':'north_america','bahamas':'north_america','barbados':'north_america',
    'colombia':'south_america','brazil':'south_america','brasil':'south_america','argentina':'south_america',
    'chile':'south_america','peru':'south_america','venezuela':'south_america','ecuador':'south_america',
    'bolivia':'south_america','paraguay':'south_america','uruguay':'south_america','guyana':'south_america',
    'suriname':'south_america','french guiana':'south_america',
    'united kingdom':'europe','uk':'europe','england':'europe','scotland':'europe','wales':'europe','ireland':'europe',
    'france':'europe','germany':'europe','deutschland':'europe','spain':'europe','españa':'europe','italy':'europe',
    'italia':'europe','portugal':'europe','netherlands':'europe','holland':'europe','belgium':'europe',
    'poland':'europe','sweden':'europe','norway':'europe','norge':'europe','denmark':'europe','finland':'europe',
    'switzerland':'europe','austria':'europe','romania':'europe','hungary':'europe','czech':'europe',
    'czech republic':'europe','czechia':'europe','greece':'europe','turkey':'europe','türkiye':'europe',
    'ukraine':'europe','russia':'europe','portugal':'europe','croatia':'europe','serbia':'europe',
    'bulgaria':'europe','slovakia':'europe','slovenia':'europe','lithuania':'europe','latvia':'europe',
    'estonia':'europe','iceland':'europe','luxembourg':'europe','malta':'europe','cyprus':'europe',
    'bosnia':'europe','albania':'europe','moldova':'europe','belarus':'europe','north macedonia':'europe',
    'japan':'asia','india':'asia','china':'asia','korea':'asia','south korea':'asia','north korea':'asia',
    'philippines':'asia','thailand':'asia','vietnam':'asia','indonesia':'asia','malaysia':'asia',
    'singapore':'asia','israel':'asia','saudi arabia':'asia','uae':'asia','united arab emirates':'asia',
    'pakistan':'asia','bangladesh':'asia','taiwan':'asia','hong kong':'asia','nepal':'asia','sri lanka':'asia',
    'cambodia':'asia','laos':'asia','myanmar':'asia','iran':'asia','iraq':'asia','jordan':'asia',
    'lebanon':'asia','kuwait':'asia','qatar':'asia','oman':'asia','bahrain':'asia','afghanistan':'asia',
    'kazakhstan':'asia','uzbekistan':'asia','mongolia':'asia','georgia':'asia','armenia':'asia','azerbaijan':'asia',
    'egypt':'africa','south africa':'africa','nigeria':'africa','morocco':'africa','algeria':'africa',
    'tunisia':'africa','kenya':'africa','ghana':'africa','ethiopia':'africa','tanzania':'africa',
    'uganda':'africa','senegal':'africa','ivory coast':'africa','cote divoire':'africa',"cote d'ivoire":'africa',
    'cameroon':'africa','angola':'africa','mozambique':'africa','zimbabwe':'africa','libya':'africa',
    'sudan':'africa','rwanda':'africa','botswana':'africa','namibia':'africa','zambia':'africa',
    'australia':'oceania','new zealand':'oceania','fiji':'oceania','papua new guinea':'oceania',
    'samoa':'oceania','tonga':'oceania','vanuatu':'oceania','guam':'oceania','new caledonia':'oceania'
  };
  var COUNTRY_FLAG={
    'united states':'🇺🇸','usa':'🇺🇸','us':'🇺🇸','colombia':'🇨🇴','brazil':'🇧🇷','brasil':'🇧🇷',
    'mexico':'🇲🇽','spain':'🇪🇸','españa':'🇪🇸','france':'🇫🇷','germany':'🇩🇪','deutschland':'🇩🇪',
    'united kingdom':'🇬🇧','uk':'🇬🇧','england':'🇬🇧','canada':'🇨🇦','argentina':'🇦🇷','chile':'🇨🇱',
    'peru':'🇵🇪','venezuela':'🇻🇪','ecuador':'🇪🇨','italy':'🇮🇹','portugal':'🇵🇹','netherlands':'🇳🇱',
    'belgium':'🇧🇪','poland':'🇵🇱','australia':'🇦🇺','japan':'🇯🇵','india':'🇮🇳','philippines':'🇵🇭',
    'dominican republic':'🇩🇴','puerto rico':'🇵🇷','cuba':'🇨🇺','uruguay':'🇺🇾','paraguay':'🇵🇾',
    'bolivia':'🇧🇴','costa rica':'🇨🇷','panama':'🇵🇦','guatemala':'🇬🇹','honduras':'🇭🇳','salvador':'🇸🇻',
    'nicaragua':'🇳🇮','ireland':'🇮🇪','sweden':'🇸🇪','norway':'🇳🇴','denmark':'🇩🇰','finland':'🇫🇮',
    'switzerland':'🇨🇭','austria':'🇦🇹','romania':'🇷🇴','hungary':'🇭🇺','czech':'🇨🇿','greece':'🇬🇷',
    'turkey':'🇹🇷','russia':'🇷🇺','ukraine':'🇺🇦','china':'🇨🇳','korea':'🇰🇷','south korea':'🇰🇷',
    'thailand':'🇹🇭','vietnam':'🇻🇳','indonesia':'🇮🇩','malaysia':'🇲🇾','singapore':'🇸🇬','egypt':'🇪🇬',
    'south africa':'🇿🇦','nigeria':'🇳🇬','morocco':'🇲🇦','algeria':'🇩🇿','tunisia':'🇹🇳','israel':'🇮🇱'
  };
  function normUser(u){return String(u||'').replace(/^@/,'').trim().toLowerCase()}
  // Stable per-account key. Never collapse distinct guests/anons into one "guest" pin.
  function pinUserKey(p){
    var u=normUser(p&&p.user);
    if(u && u!=='guest' && u!=='anon') return u;
    if(p && p.uid){
      var uid=normUser(p.uid);
      if(uid && uid!=='guest' && uid!=='anon') return uid;
    }
    // Last-resort uniqueness so a bare guest still keeps its own marker.
    if(p && p.lat!=null && p.lng!=null && p.t) return 'pin:'+Number(p.lat)+','+Number(p.lng)+':'+Number(p.t);
    return u||('pin:'+Date.now());
  }
  function resolveMapPinUser(){
    try{
      if(window.currentUser && currentUser.name){
        var n=String(currentUser.name).replace(/^@/,'').trim();
        if(n && n.toLowerCase()!=='guest' && n.toLowerCase()!=='anon') return n;
      }
    }catch(e){}
    try{
      if(typeof getStableAnonId==='function'){
        var id=getStableAnonId();
        if(id) return 'anon_'+id;
      }
    }catch(e){}
    try{
      var aid=localStorage.getItem('rs_anon_id')||localStorage.getItem('rs_anon_session')||'';
      aid=String(aid).toLowerCase().replace(/[^a-z0-9_-]/g,'').slice(0,48);
      if(aid.length>=6) return 'anon_'+aid;
    }catch(e){}
    var minted='anon_'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    try{localStorage.setItem('rs_anon_id', minted.replace(/^anon_/,''))}catch(e){}
    return minted;
  }
  function isAnonMapUser(name){
    var n=String(name||'').replace(/^@/,'').trim().toLowerCase();
    if(!n || n==='guest' || n==='anon') return true;
    try{if(typeof isAnonymousAccountName==='function') return isAnonymousAccountName(n)}catch(e){}
    return n.indexOf('anon_')===0 || n.indexOf('anon:')===0 || /^anon\d*$/i.test(n);
  }
  function countryFlag(name){
    var k=String(name||'').trim().toLowerCase();
    if(!k) return '';
    if(COUNTRY_FLAG[k]) return COUNTRY_FLAG[k];
    var parts=k.split(/[;,/]/).map(function(x){return x.trim()}).filter(Boolean);
    for(var i=parts.length-1;i>=0;i--){ if(COUNTRY_FLAG[parts[i]]) return COUNTRY_FLAG[parts[i]]; }
    return '🌍';
  }
  // Strip street / house numbers — keep city / region only.
  function sanitizePlaceText(s){
    s=String(s||'').replace(/\s+/g,' ').trim();
    if(!s) return '';
    // Compound street names: …straat 33 / …straße 22 / Bugginger Straße 37
    s=s.replace(/\b(?:[\wÀ-ÿ.\-]+\s+)?[\wÀ-ÿ.\-]*(straße|strasse|straat|street|avenue|ave\.?|road|rd\.?|blvd\.?|boulevard|lane|ln\.?|drive|dr\.?|weg|calle|avenida|rua|plaza|plaats|plein)\.?\s*\d{0,5}[A-Za-z]?\b/ig,'');
    s=s.replace(/\b\d{1,5}\s*[A-Za-zÀ-ÿ.\-]*\s*(straße|strasse|straat|str\.?|street|st\.?|avenue|ave\.?|road|rd\.?|blvd\.?|boulevard|lane|ln\.?|drive|dr\.?|weg|calle|avenida|rua|plaza|plaats|plein)\b[^,]*/ig,'');
    s=s.replace(/\b\d{4,6}\b/g,''); // postal codes
    s=s.replace(/\s{2,}/g,' ').replace(/^[,.\-\s]+|[,.\-\s]+$/g,'').trim();
    return s.slice(0,40);
  }
  function fuzzCoords(lat,lng){
    // ~1–2 km city-level blur (never publish exact coordinates).
    lat=Number(lat); lng=Number(lng);
    if(!isFinite(lat)||!isFinite(lng)) return {lat:0,lng:0};
    return {lat:Math.round(lat*50)/50, lng:Math.round(lng*50)/50};
  }
  function continentForPin(p){
    var keys=[String(p&&p.country||'').trim().toLowerCase(), String(p&&p.city||'').trim().toLowerCase()];
    for(var i=0;i<keys.length;i++){
      if(keys[i] && COUNTRY_TO_CONTINENT[keys[i]]) return COUNTRY_TO_CONTINENT[keys[i]];
    }
    var lat=Number(p&&p.lat), lng=Number(p&&p.lng);
    if(!isFinite(lat)||!isFinite(lng)) return 'oceania';
    if(lat>=7 && lat<=72 && lng>=-170 && lng<=-50) return 'north_america';
    if(lat>=7 && lat<=25 && lng>=-90 && lng<=-60) return 'north_america';
    if(lat>=-56 && lat<=13 && lng>=-82 && lng<=-34) return 'south_america';
    if(lat>=34 && lat<=72 && lng>=-25 && lng<=45) return 'europe';
    if(lat>=-35 && lat<=38 && lng>=-20 && lng<=52) return 'africa';
    if(lat>=-50 && lat<=0 && lng>=110 && lng<=180) return 'oceania';
    if(lat>=-10 && lat<=80 && lng>=40 && lng<=180) return 'asia';
    if(lng<-100 || lng>150) return 'oceania';
    return 'asia';
  }
  function titleCasePlace(s){
    s=String(s||'').trim();
    if(!s) return '';
    // Keep short acronyms (UK, USA, UAE) uppercase; otherwise title-case words.
    if(/^[A-Z]{2,4}$/.test(s)) return s;
    return s.toLowerCase().replace(/\b([a-zÀ-ÿ])/g, function(m){return m.toUpperCase()});
  }
  function countryLabelForPin(p){
    var c=sanitizePlaceText(p&&p.country||'');
    if(c) return titleCasePlace(c);
    var city=sanitizePlaceText(p&&p.city||'');
    if(city && COUNTRY_TO_CONTINENT[city.toLowerCase()]) return titleCasePlace(city);
    return 'Unspecified';
  }
  function buildDirectoryAgg(){
    var byContinent={};
    CONTINENT_ORDER.forEach(function(c){
      byContinent[c.id]={id:c.id,label:c.label,total:0,countries:{}};
    });
    (pins||[]).forEach(function(p){
      if(!p||p.lat==null||p.lng==null) return;
      var cid=continentForPin(p);
      var bucket=byContinent[cid];
      if(!bucket){
        bucket=byContinent[cid]={id:cid,label:cid,total:0,countries:{}};
      }
      bucket.total++;
      var country=countryLabelForPin(p);
      var ck=country.toLowerCase();
      if(!bucket.countries[ck]) bucket.countries[ck]={name:country,count:0,pins:[]};
      bucket.countries[ck].count++;
      bucket.countries[ck].pins.push(p);
    });
    dirAggCache={
      total:(pins||[]).length,
      continents:CONTINENT_ORDER.map(function(c){
        var b=byContinent[c.id];
        var countries=Object.keys(b.countries).map(function(k){return b.countries[k]})
          .sort(function(a,b2){return b2.count-a.count || String(a.name).localeCompare(String(b2.name))});
        return {id:c.id,label:c.label,total:b.total,countries:countries};
      })
    };
    return dirAggCache;
  }
  function getDirectoryAgg(){
    if(dirAggCache && dirAggCache.total===(pins||[]).length) return dirAggCache;
    return buildDirectoryAgg();
  }
  function addBasemap(targetMap){
    if(!targetMap||!window.L)return null;
    // CAUSE: CARTO free basemap CDN now returns HTTP 200 watermark tiles
    // ("API KEY REQUIRED" / etag wm-*) instead of real map imagery. Leaflet
    // never fires tileerror, so the old Esri fallback never ran.
    // FIX: use Esri World Dark Gray as primary (already the project's dark
    // fallback). No invented API keys; markers/pins unchanged.
    var primary=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',{
      maxZoom:MAP_MAX_ZOOM, attribution:'© Esri © OpenStreetMap contributors',
      errorTileUrl:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
    });
    primary.addTo(targetMap);
    // Secondary dark fallback if Esri fails (Carto still watermarked without key — skip).
    var failed=0;
    primary.on('tileerror',function(){
      failed++;
      if(failed<3)return;
      if(targetMap.__rsFallback)return;
      targetMap.__rsFallback=1;
      try{
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',{
          maxZoom:MAP_MAX_ZOOM, attribution:'© Esri'
        }).addTo(targetMap);
      }catch(e){}
    });
    return primary;
  }
  function showMapFail(el, msg){
    if(!el)return;
    var prev=el.parentNode&&el.parentNode.querySelector('.explore-map-fail');
    if(prev) prev.remove();
    var d=document.createElement('div');
    d.className='explore-map-fail';
    d.textContent=msg||'Map failed to load. Tap Open Map to retry.';
    if(el.parentNode) el.parentNode.appendChild(d);
  }
  function loadPins(){try{pins=JSON.parse(localStorage.getItem('rs_map_pins')||'[]')||[]}catch(e){pins=[]}}
  function savePins(){try{localStorage.setItem('rs_map_pins',JSON.stringify((pins||[]).slice(-200)))}catch(e){}}
  // One pin per account (latest wins). Anonymous + registered both keep a marker.
  // Never key by city alone — multiple people in the same city must each appear.
  function mergePins(extra){
    var byUser={};
    function consider(p){
      if(!p)return;
      var lat=Number(p.lat), lng=Number(p.lng);
      if(!isFinite(lat)||!isFinite(lng))return;
      var u=pinUserKey(p);
      if(!u)return;
      var prev=byUser[u];
      var t=Number(p.t)||0;
      if(!prev || t>=(Number(prev.t)||0)){
        var fuzz=fuzzCoords(lat,lng);
        var rawUser=String(p.user||u).replace(/^@/,'');
        byUser[u]={
          user:rawUser,
          uid:u,
          city:sanitizePlaceText(p.city||'')||'City',
          country:sanitizePlaceText(p.country||p.countryName||''),
          note:String(p.note||'').slice(0,80),
          lat:fuzz.lat, lng:fuzz.lng,
          t:t||Date.now(),
          _geoHealed:!!p._geoHealed
        };
      }
    }
    (pins||[]).forEach(consider);
    (extra||[]).forEach(consider);
    pins=Object.keys(byUser).map(function(k){return byUser[k]});
    pins.sort(function(a,b){return Number(a.t||0)-Number(b.t||0)});
    savePins();
    dirAggCache=null;
    previewStaticDrawn=false;
  }
  async function pushPin(pin){
    try{
      var key=pinUserKey(pin);
      var r=await fetch(MAP_API+'/notifs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to_username:'__MAP_PINS__',from_username:pin.user||key||'anon',type:'pin',post_id:key,message:JSON.stringify(pin)})});
      if(!r.ok) throw new Error('HTTP '+r.status);
      pinsFetchAt=0; // allow a fresh pull after write
      return true;
    }catch(e){
      if(typeof toast==='function')toast('Saved on this phone · sync pending');
      return false;
    }
  }
  // Prefer country/city/town results over houses/stations (avoids "Venezuela" railway in AR, etc.).
  function pickGeocodeFeature(features, city, country){
    var list=(features||[]).slice();
    if(!list.length) return null;
    var ctry=String(country||'').trim().toLowerCase();
    var cty=String(city||'').trim().toLowerCase();
    function rank(f){
      var p=(f&&f.properties)||{};
      var typ=String(p.type||p.osm_value||'').toLowerCase();
      var name=String(p.name||'').toLowerCase();
      var pc=String(p.country||'').toLowerCase();
      var score=0;
      if(typ==='country') score+=80;
      else if(typ==='state'||typ==='region') score+=55;
      else if(typ==='city'||typ==='town'||typ==='municipality'||typ==='county') score+=70;
      else if(typ==='village'||typ==='hamlet'||typ==='locality') score+=40;
      else score+=5;
      if(ctry && (pc===ctry || name===ctry)) score+=50;
      if(cty && name===cty) score+=35;
      if(cty && cty===ctry && typ==='country') score+=60;
      if(typ==='house'||typ==='street'||String(p.osm_key||'')==='railway') score-=40;
      return score;
    }
    list.sort(function(a,b){return rank(b)-rank(a)});
    return list[0]||null;
  }
  async function geocodePlace(city, country){
    city=String(city||'').trim();
    country=String(country||'').trim();
    if(!city || city.length<2) return null;
    var q=city+(country?(', '+country):'');
    var r=await fetch('https://photon.komoot.io/api/?limit=5&q='+encodeURIComponent(q));
    var j=await r.json();
    var f=pickGeocodeFeature((j&&j.features)||[], city, country);
    if(!f||!f.geometry||!f.geometry.coordinates) return null;
    var props=f.properties||{};
    var fuzz=fuzzCoords(Number(f.geometry.coordinates[1]), Number(f.geometry.coordinates[0]));
    return {
      lat:fuzz.lat,
      lng:fuzz.lng,
      country:sanitizePlaceText(props.country||props.countrycode||country||''),
      name:sanitizePlaceText(props.name||city||'')
    };
  }
  // Rough country centroids — detect pins whose text says X but coords are elsewhere
  // (classic bug: map-tap pending kept while city text was typed as a country).
  var COUNTRY_ROUGH={
    venezuela:{lat:8,lng:-66,r:14}, colombia:{lat:4,lng:-74,r:12}, brazil:{lat:-10,lng:-55,r:20}, brasil:{lat:-10,lng:-55,r:20},
    mexico:{lat:23,lng:-102,r:16}, argentina:{lat:-34,lng:-64,r:18}, chile:{lat:-33,lng:-71,r:16}, peru:{lat:-10,lng:-75,r:14},
    ecuador:{lat:-1,lng:-78,r:8}, 'united states':{lat:39,lng:-98,r:28}, usa:{lat:39,lng:-98,r:28}, us:{lat:39,lng:-98,r:28},
    canada:{lat:56,lng:-96,r:28}, 'united kingdom':{lat:54,lng:-2,r:8}, uk:{lat:54,lng:-2,r:8}, england:{lat:52,lng:-1,r:6},
    germany:{lat:51,lng:10,r:8}, deutschland:{lat:51,lng:10,r:8}, france:{lat:46,lng:2,r:8}, spain:{lat:40,lng:-4,r:8},
    españa:{lat:40,lng:-4,r:8}, italy:{lat:42,lng:12,r:8}, netherlands:{lat:52,lng:5,r:4}, norway:{lat:62,lng:10,r:12},
    norge:{lat:62,lng:10,r:12}, sweden:{lat:62,lng:15,r:10}, australia:{lat:-25,lng:134,r:22}, japan:{lat:36,lng:138,r:10},
    india:{lat:22,lng:79,r:18}, china:{lat:35,lng:105,r:22}, russia:{lat:60,lng:100,r:35}
  };
  function pinLooksMisplaced(p){
    if(!p||p.lat==null||p.lng==null) return false;
    var keys=[String(p.country||'').trim().toLowerCase(), String(p.city||'').trim().toLowerCase()];
    for(var i=0;i<keys.length;i++){
      var rough=COUNTRY_ROUGH[keys[i]];
      if(!rough) continue;
      if(Math.abs(Number(p.lat)-rough.lat)>rough.r || Math.abs(Number(p.lng)-rough.lng)>rough.r*1.6) return true;
    }
    return false;
  }
  async function healMisplacedPins(list, limit){
    var out=list||[];
    var changed=false;
    var max=typeof limit==='number'?limit:8;
    var healed=0;
    for(var i=0;i<out.length;i++){
      if(healed>=max) break;
      var p=out[i];
      if(!p||p._geoHealed||!pinLooksMisplaced(p)) continue;
      try{
        var geo=await geocodePlace(p.city||p.country, p.country&&p.country!==p.city?p.country:'');
        if(geo && isFinite(geo.lat) && isFinite(geo.lng)){
          p.lat=geo.lat; p.lng=geo.lng; p._geoHealed=true;
          if(geo.country && !p.country) p.country=geo.country;
          changed=true;
          healed++;
        }
      }catch(e){}
    }
    return changed;
  }
  async function pullPins(opts){
    opts=opts||{};
    var now=Date.now();
    if(!opts.force && pinsFetchAt && (now-pinsFetchAt)<PINS_CACHE_TTL_MS){
      return (pins||[]).length;
    }
    if(pinsFetchPromise && !opts.force) return pinsFetchPromise;
    pinsFetchPromise=(async function(){
      try{
        var r=await fetch(MAP_API+'/notifs?to=__MAP_PINS__',{cache:'no-store'});
        var j=await r.json().catch(function(){return{}});
        var remote=((j&&j.notifs)||[]).map(function(n){
          try{
            var p=JSON.parse(n.message||'{}');
            if(!p) return null;
            // Preserve from_username / post_id when message omitted a stable user.
            if(!p.user && n.from_username) p.user=n.from_username;
            if(!p.uid && n.post_id) p.uid=n.post_id;
            return p;
          }catch(e){return null}
        }).filter(function(x){return x && x.lat!=null && x.lng!=null && isFinite(Number(x.lat)) && isFinite(Number(x.lng))});
        if(remote.length){
          // Heal only when opening the directory (or forced) — never on Explore preview.
          if(opts.heal){
            try{ await healMisplacedPins(remote, 6); }catch(e){}
          }
          mergePins(remote);
        }
        pinsFetchAt=Date.now();
        pinsHydrated=true;
        return remote.length;
      }catch(e){
        pinsHydrated=true;
        return 0;
      }finally{
        pinsFetchPromise=null;
      }
    })();
    return pinsFetchPromise;
  }
  // Continuous live polling removed — Explore must stay static/lightweight.
  var pinPollTimer=null;
  function startPinPolling(){
    // no-op: map is a static preview / directory, not a live tracker
    if(pinPollTimer){ clearInterval(pinPollTimer); pinPollTimer=null; }
  }
  function stopPinPolling(){
    if(!pinPollTimer) return;
    clearInterval(pinPollTimer);
    pinPollTimer=null;
  }
  function updateExploreMapMeta(){
    var el=document.getElementById('explore-map-meta');
    if(!el)return;
    var n=(pins||[]).length;
    if(!pinsHydrated && !n){el.textContent='Loading locations…';return}
    if(!n){el.textContent='No locations yet · open map to browse or add yours';return}
    el.textContent=n+' location'+(n===1?'':'s')+' registered · tap to open directory';
  }
  function updateDirectoryTotal(){
    var el=document.getElementById('map-dir-total');
    if(!el)return;
    var n=(pins||[]).length;
    if(!n){el.innerHTML='No locations registered yet';return}
    el.innerHTML='<span>'+n+'</span> location'+(n===1?'':'s')+' registered';
  }
  function samplePreviewPins(list, maxN){
    var src=(list||[]).filter(function(p){return p&&p.lat!=null&&p.lng!=null});
    if(src.length<=maxN) return src.slice();
    // Spread sample across the list so continents aren't all from one region.
    var out=[];
    var step=src.length/maxN;
    for(var i=0;i<maxN;i++){
      out.push(src[Math.min(src.length-1, Math.floor(i*step))]);
    }
    return out;
  }
  function bumpExploreMapPreview(){
    if(!previewMap)return;
    try{previewMap.invalidateSize(false)}catch(e){}
  }
  function bindExploreMapPreviewKeepAlive(el){
    // One-shot size fix when first visible — no scroll redraw loop.
    if(!el||el.__rsPreviewKeepAlive)return;
    el.__rsPreviewKeepAlive=1;
    var wrap=el.parentNode;
    var target=wrap||el;
    if(window.IntersectionObserver){
      try{
        var io=new IntersectionObserver(function(entries){
          for(var i=0;i<entries.length;i++){
            if(entries[i].isIntersecting){
              bumpExploreMapPreview();
              try{io.disconnect()}catch(e){}
              break;
            }
          }
        },{root:null,threshold:[0.1]});
        io.observe(target);
        el.__rsPreviewIO=io;
      }catch(e){}
    }
  }
  function startPreview(){
    var el=document.getElementById('explore-map-preview');
    if(!el)return;
    if(!window.L){
      showMapFail(el,'Map library failed to load.');
      return;
    }
    try{
      var fail=el.parentNode&&el.parentNode.querySelector('.explore-map-fail');
      if(fail) fail.remove();
    }catch(e){}
    // Lock the preview box height before Leaflet measures it (avoids mid-scroll jumps).
    try{
      var wrap=el.parentNode;
      if(wrap&&wrap.classList&&wrap.classList.contains('explore-map-preview-wrap')){
        var h=wrap.getBoundingClientRect().height||0;
        if(h>0){
          wrap.style.height=h+'px';
          wrap.style.minHeight=h+'px';
          wrap.style.maxHeight=h+'px';
        }
      }
      el.style.height='100%';
      el.style.width='100%';
    }catch(eLock){}
    bindExploreMapPreviewKeepAlive(el);
    if(previewMap){
      setTimeout(bumpExploreMapPreview,80);
      return;
    }
    previewMap=L.map(el,{
      worldCopyJump:true,
      zoomControl:false,
      attributionControl:false,
      dragging:false,
      touchZoom:false,
      scrollWheelZoom:false,
      doubleClickZoom:false,
      boxZoom:false,
      keyboard:false,
      maxZoom:MAP_MAX_ZOOM
    }).setView([20,0],1);
    addBasemap(previewMap);
    // Lightweight layer — no markerCluster on Explore preview (cheaper on mobile).
    previewLayer=L.layerGroup().addTo(previewMap);
    previewCluster=null;
    setTimeout(bumpExploreMapPreview,120);
  }
  function ensureLeaflet(cb){
    if(window.L && window.L.markerClusterGroup){ cb(); return; }
    if(window.L && !window.L.markerClusterGroup){
      loadClusterLib(cb); return;
    }
    if(leafletLoading){ leafletLoading.then(cb); return; }
    leafletLoading=new Promise(function(resolve){
      var css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(css);
      var js=document.createElement('script');js.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      js.onload=function(){ loadClusterLib(resolve); };
      js.onerror=function(){
        // CDN fallback (jsDelivr) if unpkg is blocked
        var js2=document.createElement('script');
        js2.src='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js';
        js2.onload=function(){ loadClusterLib(resolve); };
        js2.onerror=function(){ resolve(); };
        document.body.appendChild(js2);
      };
      document.body.appendChild(js);
    });
    leafletLoading.then(cb);
  }
  function loadClusterLib(done){
    if(window.L && window.L.markerClusterGroup){ done(); return; }
    var ccss=document.createElement('link');ccss.rel='stylesheet';ccss.href='https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css';document.head.appendChild(ccss);
    var ccss2=document.createElement('link');ccss2.rel='stylesheet';ccss2.href='https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css';document.head.appendChild(ccss2);
    var cjs=document.createElement('script');cjs.src='https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js';
    cjs.onload=function(){ done(); };
    cjs.onerror=function(){ done(); };
    document.body.appendChild(cjs);
  }
  window.refreshExploreMapPreview=function(opts){
    opts=opts||{};
    stopPinPolling();
    loadPins(); mergePins([]);
    if((pins||[]).length) pinsHydrated=true;
    updateExploreMapMeta();
    ensureLeaflet(function(){
      startPreview();
      redrawPreviewMarkers({force:!!opts.force});
      updateExploreMapMeta();
      // Preview path: cached pull, no heal, no continuous polling.
      pullPins({force:!!opts.force, heal:false}).then(function(){
        redrawPreviewMarkers({force:true});
        updateExploreMapMeta();
      }).catch(function(){});
    });
  };
  function publicPinMeta(p){
    var raw=String(p.user||p.uid||'anon').replace(/^@/,'');
    var who=(typeof shortDisplayUser==='function')?shortDisplayUser(raw):raw;
    var anon=isAnonMapUser(raw);
    var city=sanitizePlaceText(p.city||'');
    var country=sanitizePlaceText(p.country||'');
    var flag=countryFlag(country||city);
    var label=country?(flag+' '+country):(city?(flag+' '+city):(flag+' Location'));
    return {who:who,raw:raw,anon:anon,city:city,country:country,flag:flag,label:label,note:String(p.note||'').slice(0,80)};
  }
  function locRowHtml(p){
    var m=publicPinMeta(p);
    var place=(m.city&&m.country && m.city.toLowerCase()!==m.country.toLowerCase())
      ?(m.city+' · '+m.country)
      :(m.country||m.city||'Location');
    var nameHtml=m.anon
      ?('<strong>@'+m.who.replace(/</g,'')+'</strong>')
      :('<button type="button" onclick="openUser(\''+m.raw.replace(/'/g,'')+'\')" style="background:none;border:0;color:#fff;font-weight:800;padding:0">@'+m.who.replace(/</g,'')+'</button>');
    return '<div class="map-dir-loc">'+nameHtml+' · '+m.flag+' '+String(place).replace(/</g,'')+'</div>';
  }
  function renderDirectoryShell(){
    var box=document.getElementById('map-dir-continents');
    if(!box) return;
    updateDirectoryTotal();
    var agg=getDirectoryAgg();
    box.innerHTML=agg.continents.map(function(c){
      var open=!!dirExpanded[c.id];
      return '<div class="map-dir-continent'+(open?' open':'')+'" data-continent="'+c.id+'">'
        +'<button type="button" class="map-dir-continent-btn" data-continent-toggle="'+c.id+'" aria-expanded="'+(open?'true':'false')+'">'
        +'<span>'+c.label+'</span>'
        +'<span style="display:flex;align-items:center;gap:10px">'
        +'<span class="map-dir-count">'+c.total+' location'+(c.total===1?'':'s')+'</span>'
        +'<span class="map-dir-chevron" aria-hidden="true">›</span>'
        +'</span></button>'
        +'<div class="map-dir-continent-body" data-continent-body="'+c.id+'">'
        +(open?renderContinentBody(c):'<div class="map-dir-empty" style="padding:8px 4px;color:#666;font-size:12px">Expand to load countries</div>')
        +'</div></div>';
    }).join('');
    if(!box.__rsDirBound){
      box.__rsDirBound=1;
      box.addEventListener('click',function(ev){
        var t=ev.target;
        if(!t) return;
        var ct=t.closest('[data-continent-toggle]');
        if(ct){
          var id=ct.getAttribute('data-continent-toggle');
          dirExpanded[id]=!dirExpanded[id];
          renderDirectoryShell();
          return;
        }
        var cy=t.closest('[data-country-toggle]');
        if(cy){
          var key=cy.getAttribute('data-country-toggle');
          dirCountryExpanded[key]=!dirCountryExpanded[key];
          if(dirCountryExpanded[key] && !dirCountryShown[key]) dirCountryShown[key]=DIR_PAGE_SIZE;
          renderDirectoryShell();
          return;
        }
        var more=t.closest('[data-country-more]');
        if(more){
          var mk=more.getAttribute('data-country-more');
          dirCountryShown[mk]=(dirCountryShown[mk]||DIR_PAGE_SIZE)+DIR_PAGE_SIZE;
          renderDirectoryShell();
        }
      });
    }
  }
  function renderContinentBody(c){
    if(!c.countries.length){
      return '<div style="padding:10px 4px;color:#666;font-size:13px">No locations in this continent yet.</div>';
    }
    return c.countries.map(function(country){
      var key=c.id+'::'+String(country.name||'').toLowerCase();
      var open=!!dirCountryExpanded[key];
      var shown=dirCountryShown[key]||DIR_PAGE_SIZE;
      var list=country.pins||[];
      var slice=open?list.slice(0,shown):[];
      var more=open && list.length>shown;
      return '<div class="map-dir-country'+(open?' open':'')+'">'
        +'<button type="button" class="map-dir-country-btn" data-country-toggle="'+key.replace(/"/g,'&quot;')+'">'
        +'<span>'+countryFlag(country.name)+' '+String(country.name).replace(/</g,'')+'</span>'
        +'<span class="map-dir-count">'+country.count+'</span>'
        +'</button>'
        +'<div class="map-dir-country-locs">'
        +slice.map(locRowHtml).join('')
        +(more?('<button type="button" class="map-dir-more" data-country-more="'+key.replace(/"/g,'&quot;')+'">Show more</button>'):'')
        +'</div></div>';
    }).join('');
  }
  function renderDirectorySearch(q){
    var box=document.getElementById('map-dir-search-results');
    var continents=document.getElementById('map-dir-continents');
    if(!box) return;
    q=String(q||'').trim().toLowerCase();
    if(!q){
      box.style.display='none';
      box.innerHTML='';
      if(continents) continents.style.display='';
      return;
    }
    if(continents) continents.style.display='none';
    box.style.display='block';
    var matches=(pins||[]).filter(function(p){
      var m=publicPinMeta(p);
      var hay=((m.city||'')+' '+(m.country||'')+' '+(m.who||'')+' '+(m.note||'')).toLowerCase();
      return hay.indexOf(q)>=0;
    });
    if(!matches.length){
      box.innerHTML='<div class="map-dir-empty">No locations match “'+String(q).replace(/</g,'')+'”</div>';
      return;
    }
    var shown=dirSearchShown||DIR_PAGE_SIZE;
    if(shown<DIR_PAGE_SIZE) shown=DIR_PAGE_SIZE;
    dirSearchShown=shown;
    var slice=matches.slice(0,shown);
    box.innerHTML='<div style="font-size:12px;font-weight:800;color:#9a9aa3;margin:0 0 8px">'
      +matches.length+' match'+(matches.length===1?'':'es')+'</div>'
      +slice.map(locRowHtml).join('')
      +(matches.length>shown
        ?('<button type="button" class="map-dir-more" id="map-dir-search-more">Show more</button>')
        :'');
    var moreBtn=document.getElementById('map-dir-search-more');
    if(moreBtn){
      moreBtn.onclick=function(){
        dirSearchShown=(dirSearchShown||DIR_PAGE_SIZE)+DIR_PAGE_SIZE;
        renderDirectorySearch(q);
      };
    }
  }
  function wireDirectorySearch(){
    var inp=document.getElementById('map-dir-search');
    if(!inp || inp.dataset.dirBound) return;
    inp.dataset.dirBound='1';
    inp.addEventListener('input',function(){
      clearTimeout(dirSearchTimer);
      var val=inp.value||'';
      dirSearchTimer=setTimeout(function(){
        dirSearchShown=DIR_PAGE_SIZE;
        renderDirectorySearch(val);
      },180);
    });
  }
  function list(){
    // Legacy pin list kept hidden — directory UI is the source of truth now.
    var box=document.getElementById('map-pin-list');
    if(box){ box.innerHTML=''; box.style.display='none'; }
    renderDirectoryShell();
    updateDirectoryTotal();
  }
  window.openExposureMap=async function(){
    stopPinPolling();
    if(typeof showPanel==='function') showPanel('map');
    loadPins(); mergePins([]);
    wireDirectorySearch();
    list();
    updateDirectoryTotal();
    setTimeout(boot,30);
    try{
      await pullPins({force:false, heal:true});
      list();
      redrawMarkers();
      // Keep Explore preview in sync once, without starting live updates.
      redrawPreviewMarkers({force:true});
      updateExploreMapMeta();
      updateDirectoryTotal();
      var qEl=document.getElementById('map-dir-search');
      if(qEl && qEl.value) renderDirectorySearch(qEl.value);
    }catch(e){}
  };
  var map, pending;
  function boot(){
    if(map){ setTimeout(function(){try{map.invalidateSize();redrawMarkers()}catch(e){}},200); return; }
    ensureLeaflet(function(){
      if(!window.L){
        var m=document.getElementById('rs-map');
        if(m)m.textContent='Map failed to load. Try again.';
        return;
      }
      start();
    });
  }
  function start(){
    if(map||!window.L){
      if(!window.L){
        var miss=document.getElementById('rs-map');
        if(miss) showMapFail(miss,'Map failed to load. Check connection and retry.');
      }
      return;
    }
    var el=document.getElementById('rs-map');if(!el)return;
    try{
      var fail=el.parentNode&&el.parentNode.querySelector('.explore-map-fail');
      if(fail) fail.remove();
    }catch(e){}
    map=L.map(el,{worldCopyJump:true,maxZoom:MAP_MAX_ZOOM}).setView([20,0],2);
    addBasemap(map);
    if(L.markerClusterGroup){
      clusterGroup=L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:48,spiderfyOnMaxZoom:true});
      map.addLayer(clusterGroup);
      markerLayer=clusterGroup;
    }else{
      markerLayer=L.layerGroup().addTo(map);
    }
    loadPins(); mergePins([]);
    redrawMarkers();
    map.on('click',function(e){
      var fuzz=fuzzCoords(e.latlng.lat,e.latlng.lng);
      pending={lat:fuzz.lat,lng:fuzz.lng};
      placePendingMarker(pending);
      updateSelectedLabel();
      if(typeof toast==='function')toast('City area selected · confirm below');
      try{
        var add=document.getElementById('map-dir-add');
        if(add && !add.open) add.open=true;
      }catch(e2){}
    });
    setTimeout(function(){try{map.invalidateSize(true)}catch(e){}},200);
    setTimeout(function(){try{map.invalidateSize(true)}catch(e){}},700);
    // Directory map uses cached pins; heal already requested by openExposureMap.
    pullPins({force:false, heal:false}).then(function(){redrawMarkers();list()});
    wireMapSearch();
  }
  var pendingMarker=null;
  function placePendingMarker(ll){
    if(!map||!window.L||!ll)return;
    if(pendingMarker){try{map.removeLayer(pendingMarker)}catch(e){}}
    pendingMarker=L.marker([ll.lat,ll.lng],{draggable:true,autoPan:true});
    try{
      pendingMarker.setIcon(L.divIcon({
        className:'rs-pending-pin',
        html:'<div style="width:18px;height:18px;border-radius:50%;background:#ff6a00;border:3px solid #fff;box-shadow:0 0 0 6px rgba(255,106,0,.35)"></div>',
        iconSize:[18,18],iconAnchor:[9,9]
      }));
    }catch(e){}
    pendingMarker.addTo(map);
    pendingMarker.on('dragend',function(){
      var p=pendingMarker.getLatLng();
      pending=p;
      updateSelectedLabel();
    });
  }
  function updateSelectedLabel(){
    var box=document.getElementById('map-selected');
    if(!box)return;
    var city=(document.getElementById('map-city')&&document.getElementById('map-city').value||'').trim();
    var country=(document.getElementById('map-country')&&document.getElementById('map-country').value||'').trim();
    if(!pending && !city){box.classList.remove('on');box.textContent='';return}
    var label=(city||'Selected point')+(country?(', '+country):'');
    box.classList.add('on');
    box.innerHTML='Selected location:<br><span style="color:#ffb35c">'+label+'</span>';
  }
  var geoTimer=null;
  function wireMapSearch(){
    var cityEl=document.getElementById('map-city');
    var countryEl=document.getElementById('map-country');
    if(cityEl && !cityEl.dataset.geoBound){
      cityEl.dataset.geoBound='1';
      cityEl.addEventListener('input',function(){
        updateSelectedLabel();
        clearTimeout(geoTimer);
        geoTimer=setTimeout(function(){geocodeCityToMap(true)},420);
      });
      cityEl.addEventListener('keydown',function(e){
        if(e.key==='Enter'){e.preventDefault();clearTimeout(geoTimer);geocodeCityToMap(true)}
      });
    }
    if(countryEl && !countryEl.dataset.geoBound){
      countryEl.dataset.geoBound='1';
      countryEl.addEventListener('input',function(){updateSelectedLabel()});
    }
  }
  async function geocodeCityToMap(center){
    var city=(document.getElementById('map-city')&&document.getElementById('map-city').value||'').trim();
    var country=(document.getElementById('map-country')&&document.getElementById('map-country').value||'').trim();
    if(!city || city.length<2)return;
    try{
      var geo=await geocodePlace(city, country);
      if(!geo) return;
      pending={lat:geo.lat,lng:geo.lng};
      try{
        if(!country && geo.country){
          var cEl=document.getElementById('map-country');
          if(cEl && !cEl.value) cEl.value=geo.country;
        }
      }catch(e){}
      if(map){
        placePendingMarker(pending);
        if(center) try{map.setView([pending.lat,pending.lng],Math.min(7,MAP_MAX_ZOOM))}catch(e){}
      }
      updateSelectedLabel();
    }catch(e){}
  }
  window.focusMapSelection=function(){
    if(typeof toast==='function')toast('Tap the map to place your marker');
    try{
      var add=document.getElementById('map-dir-add');
      if(add && !add.open) add.open=true;
    }catch(e){}
    var el=document.getElementById('rs-map');
    if(el) try{el.scrollIntoView({behavior:'smooth',block:'center'})}catch(e){}
    if(map){try{map.invalidateSize()}catch(e){}}
    if(!pending){
      // If city typed, geocode first
      geocodeCityToMap(true);
    }
  };
  // Small deterministic offset so multiple accounts in the same city stay distinct on the map.
  function markerLatLng(p){
    var lat=Number(p.lat), lng=Number(p.lng);
    if(!isFinite(lat)||!isFinite(lng)) return null;
    var key=pinUserKey(p);
    var h=0;
    for(var i=0;i<key.length;i++){ h=((h<<5)-h)+key.charCodeAt(i); h|=0; }
    var dlat=(((h%7)-3)*0.018);
    var dlng=((((h>>4)%7)-3)*0.018);
    return [lat+dlat, lng+dlng];
  }
  function redrawMarkers(){
    if(!map||!window.L)return;
    if(!markerLayer) markerLayer=L.layerGroup().addTo(map);
    if(clusterGroup) clusterGroup.clearLayers();
    else markerLayer.clearLayers();
    (pins||[]).forEach(function(p){addMarker(p)});
  }
  function redrawPreviewMarkers(opts){
    opts=opts||{};
    if(!previewMap||!window.L)return;
    if(previewStaticDrawn && !opts.force) return;
    if(!previewLayer){
      previewLayer=L.layerGroup().addTo(previewMap);
      previewCluster=null;
    }
    try{previewLayer.clearLayers()}catch(e){}
    var sample=samplePreviewPins(pins, PREVIEW_MAX_MARKERS);
    sample.forEach(function(p){
      if(!p||p.lat==null||p.lng==null)return;
      var ll=markerLatLng(p); if(!ll)return;
      var marker=L.circleMarker(ll,{radius:6,color:'#ff6a00',fillColor:'#ff6a00',fillOpacity:.85,interactive:false});
      previewLayer.addLayer(marker);
    });
    try{
      if(sample.length>1){
        var bounds=L.latLngBounds(sample.map(function(p){return markerLatLng(p)||[p.lat,p.lng]}));
        if(bounds&&bounds.isValid&&bounds.isValid()) previewMap.fitBounds(bounds.pad(0.35),{maxZoom:3,animate:false});
        else previewMap.setView([20,0],1);
      }else if(sample.length===1){
        var one=markerLatLng(sample[0])||[sample[0].lat,sample[0].lng];
        previewMap.setView(one,2);
      }else{
        previewMap.setView([20,0],1);
      }
    }catch(e){
      try{previewMap.setView([20,0],1)}catch(e2){}
    }
    previewStaticDrawn=true;
  }
  async function enrichPopupStats(who){
    var xp=0, level=1, rank='Rookie';
    try{
      if(window.sb){
        var r=await sb.from('profiles').select('xp').eq('username',who).maybeSingle();
        if(r&&r.data&&r.data.xp!=null) xp=Number(r.data.xp)||0;
      }
    }catch(e){}
    try{
      if(typeof levelForXp==='function'){ var lv=levelForXp(xp); rank=(lv&&lv.current&&lv.current.name)||rank; }
      if(typeof numericLevelForXp==='function') level=numericLevelForXp(xp);
    }catch(e){}
    return {xp:xp,level:level,rank:rank};
  }
  function addMarker(p){
    if(!map||!window.L||!p)return;
    var ll=markerLatLng(p); if(!ll)return;
    var m=publicPinMeta(p);
    var safe=String(m.raw||m.who).replace(/'/g,'').replace(/"/g,'');
    var placeLine=m.label+(m.city&&m.country&&m.city.toLowerCase()!==m.country.toLowerCase()?('<br>'+m.city):'');
    var html='<div style="min-width:160px">'
      +'<div style="font-weight:900;font-size:14px">@'+String(m.who).replace(/</g,'')+(m.anon?' <span style="font-weight:700;color:#888;font-size:11px">anonymous</span>':'')+'</div>'
      +'<div style="margin:4px 0;color:#444">'+placeLine+'</div>'
      +(m.note?('<div style="font-size:12px;color:#555;margin:4px 0">'+String(m.note).replace(/</g,'')+'</div>'):'')
      +(m.anon
        ?'<div style="font-size:12px;color:#777;margin:4px 0">Public location only</div>'
        :('<div class="rs-map-stats" data-user="'+safe+'" style="font-size:12px;color:#555;margin:4px 0">Level · Rank · XP</div>'
          +'<button type="button" onclick="openUser(\''+safe+'\')" style="margin-top:6px;border:0;border-radius:999px;background:#7c3aed;color:#fff;padding:8px 12px;font-weight:800;width:100%">VIEW PROFILE</button>'))
      +'</div>';
    var marker=L.circleMarker(ll,{radius:9,color:'#ff6a00',fillColor:'#ff6a00',fillOpacity:.9});
    marker.bindPopup(html);
    if(!m.anon){
      marker.on('popupopen',function(){
        enrichPopupStats(m.raw).then(function(st){
          var el=document.querySelector('.rs-map-stats[data-user="'+safe+'"]');
          if(el) el.textContent='Level '+st.level+' · '+st.rank+' · '+Number(st.xp||0).toLocaleString()+' XP';
        });
      });
    }
    (clusterGroup||markerLayer).addLayer(marker);
  }
  window.saveMapPin=async function(){
    var city=sanitizePlaceText((document.getElementById('map-city')&&document.getElementById('map-city').value||''));
    var country=sanitizePlaceText((document.getElementById('map-country')&&document.getElementById('map-country').value||''));
    var note=(document.getElementById('map-note')&&document.getElementById('map-note').value||'').trim().slice(0,80);
    if(!city){if(typeof toast==='function')toast('Add a city name (no street address)');var c=document.getElementById('map-city'); if(c)c.focus(); return}
    // ROOT FIX: typed city/country always wins over a stale map-tap pending.
    // (Bug: Venezuela text + Netherlands tap → list said Venezuela, marker sat in Europe.)
    var geoCountry='';
    var geo=null;
    try{ geo=await geocodePlace(city, country); }catch(e){ geo=null; }
    if(geo){
      pending={lat:geo.lat,lng:geo.lng};
      geoCountry=geo.country||'';
      placePendingMarker(pending);
    }else if(pendingMarker){
      try{pending=pendingMarker.getLatLng()}catch(e){}
    }
    if(!pending){if(typeof toast==='function')toast('Search a city or tap the map first');return}
    var fuzz=fuzzCoords(pending.lat,pending.lng);
    loadPins();
    var user=resolveMapPinUser();
    var pin={user:user,uid:pinUserKey({user:user}),city:city||'City',country:country||geoCountry||'',note:note,lat:fuzz.lat,lng:fuzz.lng,t:Date.now()};
    // Reflect sanitized city back into the form so users learn the rule.
    try{
      var cityEl=document.getElementById('map-city');
      if(cityEl) cityEl.value=pin.city;
      var countryEl=document.getElementById('map-country');
      if(countryEl && pin.country) countryEl.value=pin.country;
    }catch(e){}
    mergePins([pin]);
    var ok=await pushPin(pin);
    redrawMarkers(); redrawPreviewMarkers({force:true}); updateExploreMapMeta(); list();
    updateDirectoryTotal();
    updateSelectedLabel();
    stopPinPolling();
    if(map){try{map.setView([pin.lat,pin.lng],Math.min(6,MAP_MAX_ZOOM))}catch(e){}}
    // 10 XP only when a registered user successfully confirms a location pin (server-deduped forever).
    var mapXpGot=0;
    try{
      if(ok && typeof isRegistered==='function' && isRegistered() && typeof grantXp==='function'){
        mapXpGot=grantXp('map_pin', 'map_pin:'+String((window.currentUser&&currentUser.name)||'').toLowerCase(), false);
      }
    }catch(e){mapXpGot=0}
    if(typeof toast==='function'){
      if(ok && mapXpGot>0) toast('Confirmed · +10 XP · '+pin.city+(pin.country?(', '+pin.country):''));
      else if(ok) toast('Confirmed · '+pin.city+(pin.country?(', '+pin.country):'')+' (city only)');
      else toast('Saved on this device');
    }
    pending=null;
    if(pendingMarker){try{map.removeLayer(pendingMarker)}catch(e){} pendingMarker=null;}
  };
})();
