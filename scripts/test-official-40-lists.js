#!/usr/bin/env node
'use strict';
/**
 * Official source-of-truth lock for Roulette 40 + Triki 40.
 * Spanish lists provided by product owner; app keeps English translations.
 * This test locks structure, reward slots, and semantic markers — no invented challenges.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

function extractOptions(varName) {
  var start = app.indexOf('var ' + varName + ' = [');
  assert(start > 0, varName + ' present');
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
    else if (ch === ']') { depth--; if (depth === 0) { end = i; break; } }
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
  return opts;
}

function classify(o) {
  return {
    coin: /coins_prize\s*:\s*true|rewardKind\s*:\s*'coins_10'/.test(o),
    pin: /pin_prize\s*:\s*true|\bpin\s*:\s*true/.test(o),
    confess: /confession\s*:\s*true|loss_task\s*:\s*'confess_something'/.test(o),
    text: o
  };
}

var roulette = extractOptions('ROULETTE_OPTIONS').map(classify);
var triki = extractOptions('TRIKI_OPTIONS').map(classify);

assert(roulette.length === 40, 'Roulette exactly 40 (got ' + roulette.length + ')');
assert(triki.length === 40, 'Triki exactly 40 (got ' + triki.length + ')');

function rewardSlots(list) {
  return {
    coins: list.map(function (x, i) { return x.coin ? i + 1 : 0; }).filter(Boolean),
    pins: list.map(function (x, i) { return x.pin ? i + 1 : 0; }).filter(Boolean),
    confess: list.map(function (x, i) { return x.confess ? i + 1 : 0; }).filter(Boolean)
  };
}

var r = rewardSlots(roulette);
var t = rewardSlots(triki);
assert(r.coins.join(',') === '3,10,18', 'Roulette coins at 3,10,18');
assert(r.pins.join(',') === '5,8,12,15,20,24,30', 'Roulette pins at 5,8,12,15,20,24,30');
assert(r.confess.join(',') === '31,32,33,34,35,36,37,38,39,40', 'Roulette confessions 31–40');
assert(t.coins.join(',') === '3,10,18', 'Triki coins at 3,10,18');
assert(t.pins.join(',') === '5,8,12,15,20,24,30', 'Triki pins at 5,8,12,15,20,24,30');
assert(t.confess.join(',') === '31,32,33,34,35,36,37,38,39,40', 'Triki confessions 31–40');

// Semantic locks from official Spanish lists (English translations)
assert(/public toilet/i.test(roulette[0].text), 'R1 public toilet');
assert(/SMALL DICK/i.test(roulette[1].text) && /USELESS/i.test(roulette[1].text), 'R2 SMALL DICK / USELESS');
assert(/You win 10 coins/i.test(roulette[2].text), 'R3 coins');
assert(/pinned publication/i.test(roulette[4].text), 'R5 pin');
assert(/PISS PIG/i.test(roulette[6].text) && /SHIT SLUT/i.test(roulette[6].text), 'R7 PISS PIG / SHIT SLUT');
assert(/floor/i.test(roulette[15].text) && /lick/i.test(roulette[15].text), 'R16 floor lick');
assert(/urinal/i.test(roulette[18].text), 'R19 urinal');
assert(/inferior/i.test(roulette[30].text), 'R31 inferior confession');
assert(/findom/i.test(roulette[32].text), 'R33 findom confession');
assert(/degrading phrase/i.test(roulette[39].text), 'R40 degrading phrase');

assert(/SMALL DICK/i.test(triki[0].text) && /PUBLIC MOCKERY/i.test(triki[0].text), 'T1 SMALL DICK + PUBLIC MOCKERY');
assert(/Win or lose|walking joke/i.test(triki[1].text), 'T2 win/lose walking joke');
assert(/PISS TOILET/i.test(triki[6].text), 'T7 PISS TOILET');
assert(/FAG TOILET/i.test(triki[15].text) && /TOY DICK/i.test(triki[15].text), 'T16 FAG TOILET / TOY DICK');
assert(/underwear/i.test(triki[24].text), 'T25 underwear face');
assert(/doggy|dog position/i.test(triki[27].text), 'T28 doggy');
assert(/lost and actually felt inferior/i.test(triki[30].text), 'T31 loss inferior confession');
assert(/losing Triki/i.test(triki[31].text), 'T32 Triki-specific confession');
assert(/findom debt/i.test(triki[38].text), 'T39 findom debt');
assert(/just a game/i.test(triki[39].text), 'T40 just a game');

// Games remain separate catalogs
assert(app.indexOf('var ROULETTE_OPTIONS = [') !== app.indexOf('var TRIKI_OPTIONS = ['), 'separate option arrays');
assert(!/var ROULETTE_OPTIONS = \[[\s\S]{0,200}TRIKI_OPTIONS/.test(app), 'roulette array does not alias triki');

// UI labels must say 40, not 30
assert(/40 tasks on the wheel/.test(html), 'roulette panel says 40 tasks');
assert(/Ruin Roulette[\s\S]{0,120}40 tasks/.test(html), 'menu roulette 40 tasks');
assert(/Triki[\s\S]{0,80}40 tasks/.test(html), 'menu Triki 40 tasks');
assert(!/30 tasks on the wheel/.test(html), 'no 30-tasks wheel copy');
assert(!/30 tasks · 3 spins a day/.test(html), 'no legacy 30 spins/day menu copy');
assert(/option_count:ROULETTE_OPTIONS\.length\|\|40/.test(app), 'roulette option_count defaults to 40');
assert(/option_count:\(TRIKI_OPTIONS&&TRIKI_OPTIONS\.length\)\|\|40/.test(app), 'triki option_count defaults to 40');

console.log('\nOK · official 40+40 lists locked (Roulette 40/40 · Triki 40/40)');
