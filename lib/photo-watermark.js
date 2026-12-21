'use strict';

/**
 * Lightweight published-photo watermark.
 * One decode → resize → stamp → JPEG pass. No extra stored copies.
 */
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const opentype = require('opentype.js');

const MAX_EDGE = 1600;
const JPEG_QUALITY = 80;
const MAX_INPUT_BYTES = 4.5 * 1024 * 1024;
const OPACITY = 0.82;
const ORANGE = '#ff6a00';
const BRAND = 'Ruinexpose';
const TLD = '.com';

const FONT_PATH = path.join(__dirname, '..', 'assets', 'fonts', 'Anton-Regular.ttf');

var cachedFont = null;

function loadFont() {
  if (cachedFont) return cachedFont;
  var buf = fs.readFileSync(FONT_PATH);
  cachedFont = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  return cachedFont;
}

function sanitizeUsername(raw) {
  var s = String(raw || '')
    .replace(/^@+/, '')
    .trim()
    .replace(/[^\w.\-]/g, '')
    .slice(0, 32);
  return s;
}

/** Stamp only a public handle. Internal anon_* ids never go on the photo. */
function stampUsername(raw) {
  var user = sanitizeUsername(raw);
  if (!user) return '';
  if (/^Sub\d{1,8}$/i.test(user)) return 'Sub' + user.replace(/^Sub/i, '');
  if (/^anon/i.test(user) || /^guest$/i.test(user)) return '';
  return user;
}

function escapeXml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function glyphPath(font, text, x, y, size) {
  return font.getPath(String(text || ''), x, y, size).toPathData(2);
}

function textWidth(font, text, size) {
  return font.getAdvanceWidth(String(text || ''), size);
}

function roundRectPath(x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  return (
    'M' + (x + r) + ' ' + y +
    'H' + (x + w - r) +
    'Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) +
    'V' + (y + h - r) +
    'Q' + (x + w) + ' ' + (y + h) + ' ' + (x + w - r) + ' ' + (y + h) +
    'H' + (x + r) +
    'Q' + x + ' ' + (y + h) + ' ' + x + ' ' + (y + h - r) +
    'V' + (y + r) +
    'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y +
    'Z'
  );
}

function layoutWatermark(imgW, imgH, username) {
  var font = loadFont();
  var shortSide = Math.max(1, Math.min(imgW, imgH));
  var brandSize = Math.max(16, Math.min(72, Math.round(shortSide / 16)));
  var userSize = Math.max(11, Math.round(brandSize * 0.58));
  var padX = Math.max(7, Math.round(brandSize * 0.28));
  var padY = Math.max(3, Math.round(brandSize * 0.16));
  var gap = Math.max(3, Math.round(brandSize * 0.12));
  var margin = Math.max(10, Math.round(shortSide / 42));

  var brandW = textWidth(font, BRAND, brandSize);
  var tldW = textWidth(font, TLD, brandSize);
  var chipW = tldW + padX * 2;
  var chipH = brandSize + padY * 2;
  var logoW = brandW + gap + chipW;
  var user = stampUsername(username);
  var userLabel = user ? '@' + user : '';
  var userW = userLabel ? textWidth(font, userLabel, userSize) : 0;
  var blockW = Math.ceil(Math.max(logoW, userW));
  var userGap = userLabel ? Math.max(3, Math.round(userSize * 0.28)) : 0;
  var blockH = Math.ceil((userLabel ? userSize + userGap : 0) + chipH);

  // Keep the stamp inside very small photos.
  if (blockW + margin * 2 > imgW && imgW > 40) {
    var scale = (imgW - margin * 2) / blockW;
    brandSize = Math.max(12, Math.floor(brandSize * scale));
    userSize = Math.max(9, Math.round(brandSize * 0.58));
    padX = Math.max(5, Math.round(brandSize * 0.28));
    padY = Math.max(2, Math.round(brandSize * 0.16));
    gap = Math.max(2, Math.round(brandSize * 0.12));
    brandW = textWidth(font, BRAND, brandSize);
    tldW = textWidth(font, TLD, brandSize);
    chipW = tldW + padX * 2;
    chipH = brandSize + padY * 2;
    logoW = brandW + gap + chipW;
    userW = userLabel ? textWidth(font, userLabel, userSize) : 0;
    blockW = Math.ceil(Math.max(logoW, userW));
    userGap = userLabel ? Math.max(3, Math.round(userSize * 0.28)) : 0;
    blockH = Math.ceil((userLabel ? userSize + userGap : 0) + chipH);
  }

  var left = Math.max(0, imgW - margin - blockW);
  var top = Math.max(0, imgH - margin - blockH);
  return {
    font: font,
    brandSize: brandSize,
    userSize: userSize,
    padX: padX,
    padY: padY,
    gap: gap,
    brandW: brandW,
    chipW: chipW,
    chipH: chipH,
    logoW: logoW,
    userLabel: userLabel,
    userW: userW,
    userGap: userGap,
    blockW: blockW,
    blockH: blockH,
    left: left,
    top: top
  };
}

function buildOverlaySvg(layout) {
  var font = layout.font;
  var w = layout.blockW;
  var h = layout.blockH;
  var logoTop = layout.userLabel ? layout.userSize + layout.userGap : 0;
  var baseline = logoTop + layout.padY + layout.brandSize * 0.82;
  var logoLeft = w - layout.logoW;
  var chipX = logoLeft + layout.brandW + layout.gap;
  var chipY = logoTop;
  var tldX = chipX + layout.padX;
  var shadow = Math.max(1, Math.round(layout.brandSize / 18));

  var parts = [];
  parts.push(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">'
  );
  parts.push('<g opacity="' + OPACITY + '">');

  if (layout.userLabel) {
    var userX = w - layout.userW;
    var userBase = layout.userSize * 0.86;
    parts.push(
      '<path d="' + escapeXml(glyphPath(font, layout.userLabel, userX + shadow, userBase + shadow, layout.userSize)) +
        '" fill="rgba(0,0,0,0.55)"/>'
    );
    parts.push(
      '<path d="' + escapeXml(glyphPath(font, layout.userLabel, userX, userBase, layout.userSize)) + '" fill="#ffffff"/>'
    );
  }

  parts.push(
    '<path d="' + escapeXml(glyphPath(font, BRAND, logoLeft + shadow, baseline + shadow, layout.brandSize)) +
      '" fill="rgba(0,0,0,0.55)"/>'
  );
  parts.push(
    '<path d="' + escapeXml(glyphPath(font, BRAND, logoLeft, baseline, layout.brandSize)) + '" fill="#ffffff"/>'
  );
  parts.push(
    '<path d="' + roundRectPath(chipX, chipY, layout.chipW, layout.chipH, Math.max(3, Math.round(layout.brandSize * 0.16))) +
      '" fill="' + ORANGE + '"/>'
  );
  parts.push(
    '<path d="' + escapeXml(glyphPath(font, TLD, tldX, baseline, layout.brandSize)) + '" fill="#111111"/>'
  );
  parts.push('</g></svg>');
  return parts.join('');
}

function looksLikeImage(buf) {
  if (!buf || buf.length < 12) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8) return true; // jpeg
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // png
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return true; // gif
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return true;
  if (buf.slice(4, 8).toString('ascii') === 'ftyp') return true; // heic/avif-ish
  return false;
}

async function watermarkPhotoBuffer(input, username) {
  var buf = Buffer.isBuffer(input) ? input : Buffer.from(input || []);
  if (!buf.length) {
    var empty = new Error('empty_image');
    empty.code = 'empty_image';
    throw empty;
  }
  if (buf.length > MAX_INPUT_BYTES) {
    var big = new Error('image_too_large');
    big.code = 'image_too_large';
    throw big;
  }
  if (!looksLikeImage(buf)) {
    var bad = new Error('unsupported_image');
    bad.code = 'unsupported_image';
    throw bad;
  }

  var base = sharp(buf, { failOn: 'none', animated: false }).rotate();
  var meta = await base.metadata();
  if (!meta || !meta.width || !meta.height) {
    var undec = new Error('undecodable_image');
    undec.code = 'undecodable_image';
    throw undec;
  }

  var resized = base;
  if (meta.width > MAX_EDGE || meta.height > MAX_EDGE) {
    resized = base.resize({
      width: MAX_EDGE,
      height: MAX_EDGE,
      fit: 'inside',
      withoutEnlargement: true
    });
  }

  var prepared = await resized.toBuffer({ resolveWithObject: true });
  var layout = layoutWatermark(prepared.info.width, prepared.info.height, username);
  var overlay = Buffer.from(buildOverlaySvg(layout));

  var out = await sharp(prepared.data)
    .composite([{ input: overlay, left: layout.left, top: layout.top }])
    .jpeg({
      quality: JPEG_QUALITY,
      mozjpeg: true,
      chromaSubsampling: '4:2:0'
    })
    .toBuffer();

  // Keep weight close to the already-optimized upload when the stamp barely changes size.
  if (out.length > buf.length * 1.18 && buf.length > 40 * 1024) {
    var tighter = await sharp(prepared.data)
      .composite([{ input: overlay, left: layout.left, top: layout.top }])
      .jpeg({
        quality: 72,
        mozjpeg: true,
        chromaSubsampling: '4:2:0'
      })
      .toBuffer();
    if (tighter.length < out.length) out = tighter;
  }

  return {
    buffer: out,
    width: prepared.info.width,
    height: prepared.info.height,
    bytes: out.length,
    contentType: 'image/jpeg'
  };
}

module.exports = {
  watermarkPhotoBuffer: watermarkPhotoBuffer,
  sanitizeUsername: sanitizeUsername,
  stampUsername: stampUsername,
  layoutWatermark: layoutWatermark,
  MAX_EDGE: MAX_EDGE,
  JPEG_QUALITY: JPEG_QUALITY,
  MAX_INPUT_BYTES: MAX_INPUT_BYTES,
  OPACITY: OPACITY
};
