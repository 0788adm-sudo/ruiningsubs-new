#!/usr/bin/env node
'use strict';
/**
 * Static checks: Recharge Coins uses a wide multi-column layout on PC
 * while keeping the existing single-column phone markup/classes.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

var fails = 0;
function ok(name, cond, detail) {
  if (cond) console.log('PASS · ' + name);
  else {
    fails++;
    console.log('FAIL · ' + name + (detail ? ' · ' + detail : ''));
  }
}

var panelStart = html.indexOf('id="panel-coins"');
var panelEnd = html.indexOf('id="panel-randomcam"');
var panel = panelStart >= 0 && panelEnd > panelStart ? html.slice(panelStart, panelEnd) : '';

ok('coins panel markup present', panel.indexOf('coins-lux-inner') >= 0 && panel.indexOf('id="coin-packs"') >= 0);
ok('mobile inner still capped by default', /#panel-coins \.coins-lux-inner\{[^}]*max-width:440px/.test(html));

var desktop900 = html.indexOf('/* PC: use the wide viewport');
ok('desktop coins CSS block present', desktop900 > 0);
var desktopCss = desktop900 > 0 ? html.slice(desktop900, desktop900 + 4500) : '';

ok('desktop widens coins panel', /#panel-coins\.coins-lux[\s\S]*?max-width:min\(1120px/.test(desktopCss));
ok('desktop inner fills panel', /#panel-coins \.coins-lux-inner\{[\s\S]*?max-width:100%/.test(desktopCss));
ok('desktop vault+flow grid', /grid-template-columns:minmax\(260px/.test(desktopCss));
ok('desktop packs 2-col at 900px', /#coin-packs\{[\s\S]*?grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(desktopCss));
ok('desktop packs 3-col at 1280px', /@media\(min-width:1280px\)[\s\S]*?#coin-packs\{[\s\S]*?repeat\(3,minmax\(0,1fr\)\)/.test(html));
ok('non-pack children span full grid', /#coin-packs > :not\(\.coins-lux-pack\)\{grid-column:1\/-1\}/.test(desktopCss));

// Generic panel width rules must not force coins back to phone width on PC.
ok('900px generic rule excludes panel-coins', !/#panel-compose,#panel-coins,#panel-print-dirty/.test(html));
ok('polish 900px rule excludes panel-coins', !/#panel-detail,#panel-compose,#panel-coins,#panel-print-dirty,#panel-messages\{/.test(html));

if (fails) {
  console.log('\n' + fails + ' failure(s)');
  process.exit(1);
}
console.log('\nAll coins desktop layout checks passed');
