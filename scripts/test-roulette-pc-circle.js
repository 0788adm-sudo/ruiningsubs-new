#!/usr/bin/env node
'use strict';
/**
 * Regression: desktop roulette wheel must stay circular (not flattened by % height).
 * Renders a fixture with the desktop CSS and asserts width≈height via Chrome headless.
 */
var fs = require('fs');
var path = require('path');
var os = require('os');
var { spawnSync } = require('child_process');

var root = path.join(__dirname, '..');
var htmlSrc = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    process.exit(1);
  }
}

// Source-level guard (same bug class as the live PC spindle).
assert(!/#panel-roulette \.roulette-wheel-box\{[^}]*height:min\(100%/.test(htmlSrc), 'no height:min(100%) on desktop wheel');
assert(/#panel-roulette \.roulette-wheel-box\{[^}]*aspect-ratio:1\s*\/\s*1/.test(htmlSrc), 'desktop wheel uses aspect-ratio');

var fixture = `<!DOCTYPE html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<style>
:root{--orange:#ff6a00}
body{margin:0;background:#0a0a0c;color:#fff;font-family:system-ui,sans-serif}
.panel{display:none}
.panel.active{display:block}
.roulette-wheel-box{position:relative;width:min(92vw,340px);height:min(92vw,340px);margin:0 auto}
.roulette-wheel{width:100%;height:100%;border-radius:50%;border:6px solid #1a1a1a;box-shadow:0 0 0 4px var(--orange);background:conic-gradient(red,orange,yellow,green,blue,purple)}
.roulette-center{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:74px;height:74px;border-radius:50%;background:linear-gradient(145deg,#ff6a00,#ffb020);border:4px solid #1a1a1a;display:flex;align-items:center;justify-content:center;font-weight:900;color:#111}
.rs-g-stage-cluster{display:flex;flex-direction:column;align-items:center;width:100%;box-sizing:border-box}
@media (min-width:900px){
  #panel-roulette.active.rs-game-desktop-panel{
    display:grid;
    grid-template-columns:minmax(300px,0.92fr) minmax(420px,1.35fr);
    column-gap:36px;align-items:start;width:100%;box-sizing:border-box;padding:4px 8px 48px;
  }
  #panel-roulette .rs-game-desktop-wrap{display:contents}
  #panel-roulette .rs-g-info{grid-column:1;width:100%}
  #panel-roulette .rs-g-stage-cluster{
    grid-column:2;grid-row:1 / span 12;align-self:start;width:100%;min-height:420px;
    justify-content:center;padding:18px 12px 24px;box-sizing:border-box;
  }
  #panel-roulette .roulette-wheel-box{
    width:min(100%,520px);max-width:520px;height:auto;max-height:none;aspect-ratio:1 / 1;flex:0 0 auto;
  }
  #panel-roulette .roulette-center{width:96px;height:96px;font-size:18px}
}
</style></head><body>
<div id="panel-roulette" class="panel active rs-game-desktop-panel">
  <div class="rs-game-desktop-wrap roulette-wrap">
    <div class="rs-g-info"><h2>Ruin Roulette</h2><button>SPIN</button><div>YOUR TASKS</div></div>
    <div class="rs-g-stage-cluster">
      <div class="roulette-wheel-box" id="box">
        <div class="roulette-wheel" id="wheel"></div>
        <button class="roulette-center" id="hub">PLAY · free</button>
      </div>
    </div>
  </div>
</div>
<script>
  var box=document.getElementById('box').getBoundingClientRect();
  var hub=document.getElementById('hub').getBoundingClientRect();
  var out={
    boxW:Math.round(box.width),
    boxH:Math.round(box.height),
    ratio: +(box.width/Math.max(box.height,0.001)).toFixed(3),
    hubDx: Math.round((hub.left+hub.width/2)-(box.left+box.width/2)),
    hubDy: Math.round((hub.top+hub.height/2)-(box.top+box.height/2)),
    vw: window.innerWidth,
    vh: window.innerHeight
  };
  document.title='MEASURE:'+JSON.stringify(out);
</script>
</body></html>`;

var tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roulette-pc-'));
var htmlPath = path.join(tmpDir, 'fixture.html');
var outPath = path.join(tmpDir, 'out.json');
fs.writeFileSync(htmlPath, fixture);

var chrome =
  process.env.CHROME_PATH ||
  ['/usr/local/bin/google-chrome', '/usr/bin/google-chrome', '/usr/bin/chromium-browser', '/usr/bin/chromium'].find(function (p) {
    try { return fs.existsSync(p); } catch (e) { return false; }
  });
assert(chrome, 'chrome binary available');

var js = `
const url = 'file://${htmlPath.replace(/\\/g, '/')}';
const page = await chrome.newPage();
await page.setViewport({width:1440, height:900, deviceScaleFactor:1});
await page.goto(url, {waitUntil:'networkidle0', timeout:15000});
const title = await page.title();
const m = title.match(/^MEASURE:(.+)$/);
if(!m) throw new Error('no measure title: '+title);
const data = JSON.parse(m[1]);
require('fs').writeFileSync('${outPath.replace(/\\/g, '/')}', JSON.stringify(data,null,2));
console.log(JSON.stringify(data));
await chrome.close();
`;

var r = spawnSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--allow-file-access-from-files',
    '--window-size=1440,900',
    `--virtual-time-budget=3000`,
    `file://${htmlPath}`
  ],
  { encoding: 'utf8', timeout: 20000 }
);

// Prefer puppeteer-core style via chrome dump if available; fall back to dumping title via DOM.
// Headless Chrome without CDP scripting: use --dump-dom and parse title.
var dump = spawnSync(
  chrome,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--allow-file-access-from-files',
    '--window-size=1440,900',
    '--virtual-time-budget=5000',
    '--dump-dom',
    `file://${htmlPath}`
  ],
  { encoding: 'utf8', maxBuffer: 5 * 1024 * 1024, timeout: 25000 }
);

assert(dump.status === 0, 'chrome dump-dom failed: ' + (dump.stderr || dump.stdout || '').slice(0, 400));
var titleMatch = /<title>MEASURE:([^<]+)<\/title>/.exec(dump.stdout || '');
assert(titleMatch, 'measure title missing from dump-dom');
var data = JSON.parse(titleMatch[1]);
console.log('measure', data);

assert(data.vw >= 900, 'desktop viewport width');
assert(Math.abs(data.boxW - data.boxH) <= 2, 'wheel box is square (w=' + data.boxW + ' h=' + data.boxH + ')');
assert(data.boxW >= 400, 'desktop wheel is enlarged (w=' + data.boxW + ')');
assert(Math.abs(data.ratio - 1) < 0.02, 'aspect ratio ~1 (got ' + data.ratio + ')');
assert(Math.abs(data.hubDx) <= 2 && Math.abs(data.hubDy) <= 2, 'center hub centered');

console.log('OK roulette pc circle');
