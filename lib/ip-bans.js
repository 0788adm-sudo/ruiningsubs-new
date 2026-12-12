/**
 * IP ban helpers for anonymous abuse denial.
 * Used by /api/publish-audit (ban/unban/check) and tests.
 * Middleware inlines a compatible matcher (Edge can't require this file).
 */
'use strict';

function normalizeIp(raw) {
  var s = String(raw || '')
    .trim()
    .toLowerCase();
  if (!s) return '';
  // Strip IPv4-mapped IPv6 and zone ids.
  if (s.indexOf('::ffff:') === 0) s = s.slice(7);
  var zone = s.indexOf('%');
  if (zone >= 0) s = s.slice(0, zone);
  return s.slice(0, 80);
}

function isIpv4(s) {
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(String(s || ''));
}

function isIpv6(s) {
  var t = String(s || '');
  return /^[0-9a-f:]+$/i.test(t) && t.indexOf(':') >= 0 && t.length >= 3;
}

/** First 4 hextets → /64 network key for residential IPv6 bans. */
function ipv6Prefix64(ip) {
  var n = normalizeIp(ip);
  if (!isIpv6(n)) return '';
  var parts = n.split(':');
  // Expand compressed :: lightly for prefix compare — pad empty slots.
  if (n.indexOf('::') >= 0) {
    var sides = n.split('::');
    var left = sides[0] ? sides[0].split(':').filter(Boolean) : [];
    var right = sides[1] ? sides[1].split(':').filter(Boolean) : [];
    var missing = 8 - left.length - right.length;
    if (missing < 0) missing = 0;
    parts = left.concat(Array(missing).fill('0')).concat(right);
  }
  while (parts.length < 8) parts.push('0');
  return parts
    .slice(0, 4)
    .map(function (h) {
      return (h || '0').toLowerCase();
    })
    .join(':');
}

/**
 * True when visitorIp matches a banned entry.
 * Exact match for IPv4; exact or same /64 for IPv6.
 */
function ipMatchesBan(visitorIp, bannedIp) {
  var a = normalizeIp(visitorIp);
  var b = normalizeIp(bannedIp);
  if (!a || !b) return false;
  if (a === b) return true;
  if (isIpv6(a) && isIpv6(b)) {
    var pa = ipv6Prefix64(a);
    var pb = ipv6Prefix64(b);
    return !!(pa && pb && pa === pb);
  }
  return false;
}

function findMatchingBan(visitorIp, bannedList) {
  var list = bannedList || [];
  for (var i = 0; i < list.length; i++) {
    var entry = list[i];
    var bip = typeof entry === 'string' ? entry : entry && entry.ip;
    if (ipMatchesBan(visitorIp, bip)) {
      return typeof entry === 'string' ? { ip: entry } : entry;
    }
  }
  return null;
}

module.exports = {
  normalizeIp: normalizeIp,
  isIpv4: isIpv4,
  isIpv6: isIpv6,
  ipv6Prefix64: ipv6Prefix64,
  ipMatchesBan: ipMatchesBan,
  findMatchingBan: findMatchingBan
};
