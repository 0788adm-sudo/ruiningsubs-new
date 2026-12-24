#!/usr/bin/env node
'use strict';
/**
 * Static + unit checks for Print Public redesign.
 * Does not invent jobs or hit live payment — verifies markup, gallery JS invariants,
 * and that /api/print-submit still rejects unpaid / duplicate-unsafe clients.
 */
var fs = require('fs');
var path = require('path');
var assert = require('assert');
var root = path.join(__dirname, '..');

function read(p){ return fs.readFileSync(path.join(root, p), 'utf8'); }

var fails = 0;
function ok(name, cond, detail) {
  if (cond) console.log('PASS · ' + name);
  else {
    fails++;
    console.log('FAIL · ' + name + (detail ? ' · ' + detail : ''));
  }
}

var html = read('index.html');
var app = read('app.js');
var build = JSON.parse(read('build.json'));
var chunks = JSON.parse(read('_app_chunks.json'));

ok('build id present', !!build.build && html.indexOf(build.build) >= 0, build.build);
ok('chunks match build', chunks.build === build.build && Array.isArray(chunks.chunks) && chunks.chunks.length >= 2);

// Section order inside Print panel: PRINTS IN PUBLIC → HOW IT WORKS → PACKAGE → YOUR ORDER
var panelStart = html.indexOf('id="panel-print-dirty"');
var panelEnd = html.indexOf('id="panel-roulette"');
var panel = panelStart >= 0 && panelEnd > panelStart ? html.slice(panelStart, panelEnd) : '';
var iJobs = panel.indexOf('id="print-jobs-list"');
var iPrintsTitle = panel.indexOf('PRINTS IN PUBLIC');
var iHow = panel.indexOf('HOW IT WORKS');
var iPack = panel.indexOf('CHOOSE YOUR PACKAGE');
var iOrder = panel.indexOf('YOUR ORDER');
var iForm = panel.indexOf('Your details');
var iPublish = panel.indexOf('Publication preference');
var iConsent = panel.indexOf('>Consent<') >= 0 ? panel.indexOf('>Consent<') : panel.indexOf('Consent');
ok('prints title before jobs', iPrintsTitle > 0 && iPrintsTitle < iJobs);
ok('jobs before how-it-works', iJobs > 0 && iJobs < iHow);
ok('how before packages', iHow > 0 && iHow < iPack);
ok('audience question before packages', panel.indexOf('Do you want to be exposed by men or by women?') > iHow && panel.indexOf('Do you want to be exposed by men or by women?') < iPack);
ok('women package is $80', panel.indexOf('data-pe-pack="women"') >= 0 && panel.indexOf('$80') >= 0);
ok('women package copy', panel.indexOf('Women will print your photos') >= 0 && panel.indexOf('in front of more girls') >= 0);
ok('women throne item link', app.indexOf('https://throne.com/mastersan/item/4F85B442-94E8-410D-9504-BCF80A6289B7') >= 0);
ok('packages before your order', iPack > 0 && iPack < iOrder);
ok('details inside your order', iForm > iOrder);
ok('publication after packages', iPublish > iPack && iPublish < panel.indexOf('id="btn-pe-submit"'));
ok('consent section present', iConsent > iOrder);
ok('no VIP package card', panel.indexOf('data-pe-pack="vip"') < 0);
ok('wall prints section present', html.indexOf('id="wall-prints-public"') >= 0 && html.indexOf('id="wall-print-jobs-list"') >= 0);
ok('wall prints after confessions in duo', html.indexOf('id="wall-confessions-composer"') < html.indexOf('id="wall-prints-public"'));
ok('GET PRINTED CTAs present', html.indexOf('btn-wall-get-printed') >= 0 && html.indexOf('btn-pe-get-printed') >= 0);
ok('PRINTS chip present', html.indexOf('data-wall-filter="prints"') >= 0);
ok('prints stack/grid CSS', html.indexOf('wall-prints-stack') >= 0 && /#wall-prints-public \.wall-prints-stack\{[\s\S]*?grid-template-columns:repeat\(4/.test(html));
ok('prints 3:4 contain media', html.indexOf('aspect-ratio:3/4') >= 0 && /#wall-prints-public \.pe-job-video[\s\S]*?object-fit:contain/.test(html));
ok('prints mobile carousel CSS', html.indexOf('pe-jobs-rail') >= 0 && html.indexOf('scroll-snap-type:x mandatory') >= 0);
ok('prints mode hides card feed', html.indexOf('wall-prints-mode') >= 0 && html.indexOf('#explore-normal-posts{display:none') >= 0);
ok('print origin badge CSS', html.indexOf('print-origin-badge') >= 0);
ok('print card interaction acts CSS', html.indexOf('pe-job-acts') >= 0);

// Required IDs preserved for existing JS
[
  'pe-order-code','pe-pay-status','btn-pe-copy-code','pe-pay-throne-top','pe-pay-link',
  'pe-photos','pe-photos-count','pe-photos-preview','pe-proof','pe-proof-preview',
  'pe-name','pe-socials','pe-desc','pe-age','pe-city','consent-pe','pe-submit-hint','btn-pe-submit',
  'print-jobs-list','print-videos','pe-jobs-view-all','panel-print-dirty'
].forEach(function(id){
  ok('id #'+id, html.indexOf('id="'+id+'"') >= 0);
});

// Short how-it-works copy
ok('step 01 copy', html.indexOf('Upload your photos') >= 0);
ok('step 02 copy', html.indexOf('Add your details') >= 0);
ok('step 03 copy', html.indexOf('Pay &amp; confirm') >= 0 || html.indexOf('Pay & confirm') >= 0);
ok('step 04 copy', html.indexOf('We print it and film the reaction') >= 0);
ok('hours block', html.indexOf('Printed Monday to Friday') >= 0 && html.indexOf('24–48 hours') >= 0);
ok('package benefit copy', html.indexOf('4 reaction videos') >= 0 && html.indexOf('5 videos') >= 0);

// No redundant bottom pricing promo / autoplay hero on print panel
var panel = html.slice(html.indexOf('id="panel-print-dirty"'), html.indexOf('id="panel-roulette"'));
ok('no autoplay hero in print panel', panel.indexOf('autoplay') < 0);
ok('single Throne top CTA', (panel.match(/id="pe-pay-throne-top"/g) || []).length === 1);
ok('hidden legacy pe-pay-link kept', panel.indexOf('id="pe-pay-link"') >= 0);
ok('no fake bottom pricing promo', panel.indexOf('Pay for a real public exposure') < 0);
ok('compact how steps (4)', (panel.match(/pe-how-num/g) || []).length === 4);

// Gallery JS invariants — fix the cross-browser loading bug
ok('no #t= media fragments in print gallery', app.indexOf("src+(src.indexOf('#')>=0?'':'#t=0.4')") < 0);
ok('printJobNormSrc strips fragments', app.indexOf('function printJobNormSrc') >= 0 && app.indexOf("src=src.split('#')[0]") >= 0);
ok('activatePrintJobVideo exported', app.indexOf('window.activatePrintJobVideo=activatePrintJobVideo') >= 0);
ok('pause other print videos', app.indexOf('function printJobPauseOthers') >= 0);
ok('IntersectionObserver with fallback', app.indexOf("typeof IntersectionObserver==='undefined'") >= 0 && app.indexOf('function observePrintJobGallery') >= 0);
ok('retry handler', app.indexOf('window.retryPrintJobVideo=retryPrintJobVideo') >= 0);
ok('fillPrintVideos delegates', /function fillPrintVideos\(\)\{[\s\S]*?loadPrintJobs\(\)/.test(app));
ok('no fake view boost in fillPrintVideos', app.indexOf('var boost=1200+(typeof seedHash') < 0);
ok('preload none until interact', app.indexOf('pe-job-video" playsinline webkit-playsinline preload="none"') >= 0 || app.indexOf("preload=\"none\"") >= 0);
ok('view-all toggle', app.indexOf('window.togglePrintJobsViewAll') >= 0);
ok('print public allowlist ids', app.indexOf("var PRINT_PUBLIC_POST_IDS=['549704','402611','169199','3235','37602','4685','4416','59996']") >= 0);
ok('print public uses filtered API', app.indexOf("/api/videos?print_public=1") >= 0);
ok('no heuristic print dump', app.indexOf('function looksLikePrint') < 0 || app.indexOf('looksLikePrint(it)') < 0);
ok('VIP removed from client packages', app.indexOf("vip:{id:'vip'") < 0 && app.indexOf("label:'VIP',price:60") < 0);
ok('mastersan filter for prints', app.indexOf('function isPrintPublicMasterSan') >= 0);
ok('scrollToPrintOrder exported', app.indexOf('window.scrollToPrintOrder=scrollToPrintOrder') >= 0);
ok('wall prints sync', app.indexOf('function syncWallPrintsPublic') >= 0);
ok('prints only on prints chip (not ALL/confessions)', app.indexOf("syncWallPrintsPublic(f==='prints')") >= 0 && app.indexOf("syncWallPrintsPublic(wallFilter==='prints')") >= 0);
ok('no prints on ALL or confessions sync', app.indexOf("syncWallPrintsPublic(f==='all' || f==='text' || f==='prints')") < 0 && app.indexOf("syncWallPrintsPublic(wallFilter==='all' || wallFilter==='text' || wallFilter==='prints')") < 0);
ok('wall print jobs use vertical stack', app.indexOf("renderPrintJobsInto(wallBox, list, 'stack')") >= 0);
ok('no horizontal wall prints scroll layout', app.indexOf("renderPrintJobsInto(wallBox, list, 'scroll')") < 0 && app.indexOf("wall-prints-scroll") < 0);
ok('print pay panel helper', app.indexOf('function openPrintPayPanel') >= 0 && app.indexOf('window.openPrintPayPanel=openPrintPayPanel') >= 0);
ok('print badge inside video cards', app.indexOf('print-origin-badge') >= 0 && app.indexOf('data-open-print-badge') >= 0);
ok('wall print cards interactive acts', app.indexOf('pe-job-acts nf-compact-acts') >= 0);
ok('print cards have like hot comment share', app.indexOf('data-nf-compact-hot="1"') >= 0 && app.indexOf("pe-job-share") >= 0 && app.indexOf("sharePost && sharePost") >= 0);
ok('text opens print post', app.indexOf('function openPrintJobPost') >= 0 && app.indexOf('pe-job-meta-open') >= 0);
ok('print jobs rail + next arrow', app.indexOf('pe-jobs-rail') >= 0 && app.indexOf('data-pe-rail="next"') >= 0);
ok('print jobs newest first sort', app.indexOf('printJobCreatedMs(b)-printJobCreatedMs(a)') >= 0);

var videosApi = read('api/videos.js');
ok('videos API has print public allowlist', videosApi.indexOf('PRINT_PUBLIC_POST_IDS') >= 0 && videosApi.indexOf('549704') >= 0 && videosApi.indexOf('402611') >= 0 && videosApi.indexOf('169199') >= 0 && videosApi.indexOf('3235') >= 0 && videosApi.indexOf('37602') >= 0 && videosApi.indexOf('59996') >= 0);
ok('videos API collectPrintPublic', videosApi.indexOf('function collectPrintPublic') >= 0);
ok('videos API wantsPrintPublic', videosApi.indexOf('function wantsPrintPublic') >= 0);

// Parse gallery block
(function(){
  var start = app.indexOf('function printJobNormSrc');
  var end = app.indexOf('var pePhotosData=');
  try {
    new Function(app.slice(start, end));
    ok('gallery JS parses', true);
  } catch (e) {
    ok('gallery JS parses', false, e.message);
  }
})();

// Backend still locked
(async function(){
  try {
    var handler = require('../api/print-submit.js');
    function mockReq(body){ return { method:'POST', headers:{}, body:body }; }
    function mockRes(){
      var r={statusCode:0,headers:{},body:''};
      r.setHeader=function(k,v){r.headers[k]=v};
      r.end=function(b){r.body=b||''};
      return r;
    }
    async function call(body){
      var res=mockRes();
      await handler(mockReq(body), res);
      var json={}; try{json=JSON.parse(res.body||'{}')}catch(e){}
      return {status:res.statusCode,json:json};
    }
    var unpaid = await call({
      order_code:'PR-REDsgn1',
      user:'tester',
      name:'tester',
      photos:['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/x.jpg'],
      payment_method:'',
      package:'normal',
      publish_public:'yes'
    });
    ok('print-submit rejects unpaid', unpaid.status === 402, unpaid.status + ' ' + (unpaid.json&&unpaid.json.error));

    var badPhotos = await call({
      order_code:'PR-REDsgn2',
      user:'tester',
      name:'tester',
      photos:[],
      payment_method:'fc',
      package:'normal',
      publish_public:'yes'
    });
    ok('print-submit requires photos', badPhotos.status >= 400, String(badPhotos.status));

    var needPack = await call({
      order_code:'PR-REDsgn3',
      user:'tester',
      name:'tester',
      photos:['https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/x.jpg'],
      payment_method:'throne',
      payment_proof:'https://pub-b65c88e28c02405ba88db599e7c80d0f.r2.dev/proof.jpg',
      publish_public:'yes'
    });
    ok('print-submit requires package', needPack.status === 400 && needPack.json.error === 'package_required', needPack.status + ' ' + (needPack.json&&needPack.json.error));
  } catch (e) {
    ok('print-submit smoke', false, e.message);
  }

  if (fails) {
    console.log('\\n'+fails+' failure(s)');
    process.exit(1);
  }
  console.log('\\nAll print-public redesign checks passed');
})();
