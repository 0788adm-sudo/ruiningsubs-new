#!/usr/bin/env node
'use strict';
/**
 * Compare official Roulette/Triki 40 lists (semantic EN keys) vs app.js implementations.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

function extractOptions(varName) {
  var start = app.indexOf('var ' + varName + ' = [');
  if (start < 0) throw new Error('missing ' + varName);
  var blockStart = app.indexOf('[', start);
  var depth = 0, inStr = false, strQ = '', esc = false, end = -1;
  for (var i = blockStart; i < app.length; i++) {
    var ch = app[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === strQ) inStr = false;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = true; strQ = ch; continue; }
    if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) { end = i; break; }
    }
  }
  var block = app.slice(blockStart, end + 1);
  var opts = [];
  depth = 0; inStr = false; esc = false; var objStart = -1;
  for (var j = 1; j < block.length; j++) {
    ch = block[j];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === strQ) inStr = false;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = true; strQ = ch; continue; }
    if (ch === '{') { if (depth === 0) objStart = j; depth++; }
    else if (ch === '}') {
      depth--;
      if (depth === 0 && objStart >= 0) {
        opts.push(block.slice(objStart, j + 1));
        objStart = -1;
      }
    }
  }
  return opts.map(function (o, idx) {
    var title = (o.match(/title:'((?:\\'|[^'])*)'/) || o.match(/title:"((?:\\"|[^"])*)"/) || [])[1] || '';
    var desc = (o.match(/desc:'((?:\\'|[^'])*)'/) || o.match(/desc:"((?:\\"|[^"])*)"/) || [])[1] || '';
    var q = (o.match(/questionText:'((?:\\'|[^'])*)'/) || o.match(/questionText:"((?:\\"|[^"])*)"/) || [])[1] || '';
    return {
      n: idx + 1,
      title: title.replace(/\\'/g, "'"),
      desc: desc.replace(/\\'/g, "'"),
      q: q.replace(/\\'/g, "'"),
      coin: /coins_prize\s*:\s*true|rewardKind\s*:\s*'coins_10'/.test(o),
      pin: /pin_prize\s*:\s*true|\bpin\s*:\s*true/.test(o),
      confess: /confession\s*:\s*true|loss_task\s*:\s*'confess_something'/.test(o),
      media: /requireMedia\s*:\s*true/.test(o),
      raw: o
    };
  });
}

// Official Roulette expectations (semantic markers from Spanish source of truth)
var R_OFF = [
  { n:1, kind:'media', keys:['toilet','piss','orín','20'] },
  { n:2, kind:'media', keys:['small dick','pene pequeño','useless','inútil'] },
  { n:3, kind:'coins' },
  { n:4, kind:'media', keys:['soft','flácido','proud','orgulloso'] },
  { n:5, kind:'pin' },
  { n:6, kind:'media', keys:['slap','abofete','ridiculous','ridículo'] },
  { n:7, kind:'media', keys:['piss pig','shit slut'] },
  { n:8, kind:'pin' },
  { n:9, kind:'media', keys:['walking','chiste','tongue','lengua'] },
  { n:10, kind:'coins' },
  { n:11, kind:'media', keys:['laugh','rían','small'] },
  { n:12, kind:'pin' },
  { n:13, kind:'media', keys:['forehead','frente','ass','culo','pig'] },
  { n:14, kind:'media', keys:['public mockery','burla pública'] },
  { n:15, kind:'pin' },
  { n:16, kind:'media', keys:['lick','lamiendo','floor','suelo'] },
  { n:17, kind:'media', keys:['laugh','reír'] },
  { n:18, kind:'coins' },
  { n:19, kind:'media', keys:['urinal','urinario','joke','broma'] },
  { n:20, kind:'pin' },
  { n:21, kind:'media', keys:['laughingstock','hazmerreír'] },
  { n:22, kind:'media', keys:['piss on me','orínenme','ridiculous','ridículo'] },
  { n:23, kind:'media', keys:['slap','abofete','twice','dos','small'] },
  { n:24, kind:'pin' },
  { n:25, kind:'media', keys:['toilet','baño','joke','chiste'] },
  { n:26, kind:'media', keys:['piss','mean','laugh','rían'] },
  { n:27, kind:'media', keys:['shit pig','pequeño','small'] },
  { n:28, kind:'media', keys:['pathetic','patético'] },
  { n:29, kind:'media', keys:['silent','silencio','kneel','rodillas'] },
  { n:30, kind:'pin' },
  { n:31, kind:'confess', keys:['inferior'] },
  { n:32, kind:'confess', keys:['trash','basura'] },
  { n:33, kind:'confess', keys:['findom'] },
  { n:34, kind:'confess', keys:['fetish','fetiche'] },
  { n:35, kind:'confess', keys:['caught','descubren'] },
  { n:36, kind:'confess', keys:['ruin','ruin'] },
  { n:37, kind:'confess', keys:['obey','obedec'] },
  { n:38, kind:'confess', keys:['dominant','dominante'] },
  { n:39, kind:'confess', keys:['expos'] },
  { n:40, kind:'confess', keys:['degrad'] }
];

var T_OFF = [
  { n:1, kind:'media', keys:['small dick','pene pequeño','public mockery','burla'] },
  { n:2, kind:'media', keys:['win or lose','gane o pierda','joke','chiste'] },
  { n:3, kind:'coins' },
  { n:4, kind:'media', keys:['soft','flácido','insignificant','insignificante'] },
  { n:5, kind:'pin' },
  { n:6, kind:'media', keys:['slap','abofete','15'] },
  { n:7, kind:'media', keys:['piss toilet'] },
  { n:8, kind:'pin' },
  { n:9, kind:'media', keys:['mock','burlen','size','tamaño'] },
  { n:10, kind:'coins' },
  { n:11, kind:'media', keys:['toilet','joke','broma'] },
  { n:12, kind:'pin' },
  { n:13, kind:'media', keys:['naked','desnudo','defeat','derrot'] },
  { n:14, kind:'media', keys:['slap','cachet','small','pequeño','useless','inútil'] },
  { n:15, kind:'pin' },
  { n:16, kind:'media', keys:['fag toilet','toy','juguete'] },
  { n:17, kind:'media', keys:['piss','orin','laugh','rían'] },
  { n:18, kind:'coins' },
  { n:19, kind:'media', keys:['laughingstock','hazmerreír'] },
  { n:20, kind:'pin' },
  { n:21, kind:'media', keys:['mouth','boca','open','abierta'] },
  { n:22, kind:'media', keys:['shit pig','cerdo','proud','orgulloso'] },
  { n:23, kind:'media', keys:['size','tamaño','mock','burlen'] },
  { n:24, kind:'pin' },
  { n:25, kind:'media', keys:['underwear','ropa interior','face','cara'] },
  { n:26, kind:'media', keys:['toilet','baño','joke','chiste'] },
  { n:27, kind:'media', keys:['public toilet','baño público','mockery','burla'] },
  { n:28, kind:'media', keys:['dog','perro'] },
  { n:29, kind:'media', keys:['meat','carne','piss','meado'] },
  { n:30, kind:'pin' },
  { n:31, kind:'confess', keys:['lost','perdiste','inferior'] },
  { n:32, kind:'confess', keys:['triki','losing','perder'] },
  { n:33, kind:'confess', keys:['punish','castigo'] },
  { n:34, kind:'confess', keys:['humiliat','humill'] },
  { n:35, kind:'confess', keys:['ashamed','vergüenza'] },
  { n:36, kind:'confess', keys:['useless','inútil','exposable','cajero'] },
  { n:37, kind:'confess', keys:['proof','prueba','degrad'] },
  { n:38, kind:'confess', keys:['humiliation','humillación'] },
  { n:39, kind:'confess', keys:['findom','debt','deuda'] },
  { n:40, kind:'confess', keys:['game','juego'] }
];

function matchKeys(text, keys) {
  var t = String(text || '').toLowerCase();
  // Pass if ANY key group alternative matches — keys are OR within synonyms listed as separate
  // We require at least 1 key hit for confess/media (loose semantic check)
  var hits = 0;
  keys.forEach(function (k) {
    if (t.indexOf(String(k).toLowerCase()) >= 0) hits++;
  });
  return hits;
}

function check(name, impl, official) {
  console.log('\n==== ' + name + ' ====');
  console.log('Implemented count:', impl.length);
  var issues = [];
  if (impl.length !== 40) issues.push({ n:0, msg:'count is ' + impl.length + ' not 40' });
  official.forEach(function (off) {
    var got = impl[off.n - 1];
    if (!got) {
      issues.push({ n:off.n, msg:'MISSING' });
      return;
    }
    var blob = (got.title + ' ' + got.desc + ' ' + got.q).toLowerCase();
    if (off.kind === 'coins') {
      if (!got.coin) issues.push({ n:off.n, msg:'expected coins prize', title:got.title });
    } else if (off.kind === 'pin') {
      if (!got.pin) issues.push({ n:off.n, msg:'expected pin prize', title:got.title });
    } else if (off.kind === 'confess') {
      if (!got.confess) issues.push({ n:off.n, msg:'expected confession', title:got.title });
      if (off.keys && matchKeys(blob, off.keys) < 1) {
        issues.push({ n:off.n, msg:'confession text drift', title:got.title, desc:got.desc.slice(0,80), q:got.q.slice(0,80) });
      }
    } else {
      if (got.coin || got.pin) issues.push({ n:off.n, msg:'unexpected prize flags', title:got.title });
      if (off.keys && matchKeys(blob, off.keys) < 1) {
        issues.push({ n:off.n, msg:'media text drift / mismatch', title:got.title, desc:got.desc.slice(0,100) });
      }
    }
  });
  // Reward position summary
  var coins = impl.filter(function (x) { return x.coin; }).map(function (x) { return x.n; });
  var pins = impl.filter(function (x) { return x.pin; }).map(function (x) { return x.n; });
  var conf = impl.filter(function (x) { return x.confess; }).map(function (x) { return x.n; });
  console.log('Coins @', coins.join(','));
  console.log('Pins @', pins.join(','));
  console.log('Confess @', conf.join(','));
  if (!issues.length) console.log('OK · all 40 match official structure/semantics');
  else {
    console.log('ISSUES:', issues.length);
    issues.forEach(function (i) {
      console.log(' - #' + i.n + ': ' + i.msg + (i.title ? (' · ' + i.title) : '') + (i.desc ? (' · ' + i.desc) : '') + (i.q ? (' · q:' + i.q) : ''));
    });
  }
  return issues;
}

var roulette = extractOptions('ROULETTE_OPTIONS');
var triki = extractOptions('TRIKI_OPTIONS');
var ri = check('ROULETTE', roulette, R_OFF);
var ti = check('TRIKI', triki, T_OFF);

console.log('\n==== TITLE DUMP ROULETTE ====');
roulette.forEach(function (o) { console.log(o.n + '. ' + o.title); });
console.log('\n==== TITLE DUMP TRIKI ====');
triki.forEach(function (o) { console.log(o.n + '. ' + o.title); });

process.exit(ri.length || ti.length ? 1 : 0);
