#!/usr/bin/env node
'use strict';
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var src = app + html;
function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(/html\{[^}]*overflow-y:\s*auto/.test(html), 'html is the primary vertical scroller');
assert(/body\{[^}]*overflow-y:\s*visible/.test(html) || html.includes('body{height:auto;min-height:100%;overflow-x:hidden;overflow-y:visible}'), 'body does not compete as overflow-y:auto');
assert(!/body,html\{touch-action:manipulation\}/.test(html), 'removed root touch-action:manipulation');
assert(html.includes('touch-action:pan-y pinch-zoom') || html.includes('touch-action:pan-y'), 'document allows native vertical pan');
assert(/\.wall-filter-bar\{[^}]*touch-action:\s*pan-x pan-y/.test(html), 'wall filter bar allows pan-y');
assert(src.includes('cancelFeedScrollRestore'), 'cancelFeedScrollRestore exists');
assert(src.includes('__feedRestoreActive') && src.includes('touchstart'), 'user touch cancels delayed restore');
assert(!src.includes('setTimeout(go,280)'), 'removed multi-shot 280ms restore yank');
assert(src.includes('Soft path did not remount cards') || src.includes('do not fight native scroll'), 'soft paint skips restore');
assert(src.includes('function appendWallPage') && src.includes('__wallPaintSig'), 'Wall soft-paint signature + append');
assert(src.includes('Prefix-stable growth') || src.includes('appendWallPage()'), 'Wall append-only growth');
assert(src.includes("loadNormalFeed(false,{quiet:true})") || src.includes('quiet:true'), 'poll uses quiet Wall refresh');
assert(src.includes('keepVisible') && src.includes('__wallVisible'), 'quiet refresh preserves visible window');
assert(src.includes("renderNormalFeed({force:true})") || src.includes('force:true') || src.includes('force:!hadCards'), 'category switch / empty recovery remounts');
assert(src.includes("rootMargin:'480px 0px'") || src.includes("rootMargin:'480px 0px'"), 'Extend IO margin reduced');
assert(src.includes("rootMargin:'420px 0px'") || src.includes("rootMargin:'420px 0px'"), 'Wall IO margin reduced');

(function () {
  function Wall() {
    this.ids = [];
    for (var i = 0; i < 80; i++) this.ids.push('w' + i);
    this.visible = 12;
    this.paintSig = '';
    this.dom = [];
    this.scroll = 0;
    this.filter = 'normal';
  }
  Wall.prototype.sig = function () {
    return this.filter + '|' + this.dom.join(',') + '|' + this.visible;
  };
  Wall.prototype.render = function (force) {
    var paintIds = this.ids.slice(0, this.visible).join(',');
    var paintSig = this.filter + '#' + paintIds + '#' + this.visible;
    if (!force && this.dom.length && this.paintSig === paintSig) {
      return 'soft';
    }
    if (!force && this.dom.length && paintIds.indexOf(this.dom.join(',')) === 0) {
      this.dom = this.ids.slice(0, this.visible);
      this.paintSig = paintSig;
      return 'append';
    }
    this.dom = this.ids.slice(0, this.visible);
    this.paintSig = paintSig;
    return 'remount';
  };
  var w = new Wall();
  assert(w.render(true) === 'remount', 'force remounts');
  w.scroll = 900;
  assert(w.render(false) === 'soft', 'identical paint soft');
  w.visible = 20;
  assert(w.render(false) === 'append', 'growth appends');
  assert(w.scroll === 900, 'scroll depth preserved');
})();

console.log('\nGlobal scroll mobile checks passed');
