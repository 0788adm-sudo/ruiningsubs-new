#!/usr/bin/env node
'use strict';
/**
 * Patch: harden XP redemption (registered-only, Redeem UX, post picker)
 * and public SubN identifiers (OG/Telegram, stable display, floor 6482).
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function must(cond, msg) {
  if (!cond) throw new Error(msg);
}

function replaceOnce(src, find, repl, label) {
  var i = src.indexOf(find);
  must(i >= 0, 'missing block: ' + label);
  return src.slice(0, i) + repl + src.slice(i + find.length);
}

function replaceAllSafe(src, find, repl, label, minCount) {
  minCount = minCount == null ? 1 : minCount;
  var count = 0;
  var out = src;
  var idx = out.indexOf(find);
  while (idx >= 0) {
    out = out.slice(0, idx) + repl + out.slice(idx + find.length);
    count++;
    idx = out.indexOf(find, idx + repl.length);
  }
  must(count >= minCount, 'replaceAll ' + label + ' expected >=' + minCount + ' got ' + count);
  return out;
}

/* —— api/game-xp.js —— */
(function patchGameXp() {
  var file = path.join(root, 'api/game-xp.js');
  var src = fs.readFileSync(file, 'utf8');
  if (src.indexOf('function isAnonymousUsername(') >= 0) {
    console.log('api/game-xp.js already patched');
    return;
  }

  // Insert after logSuspicious so bearerToken / sbRest / logSuspicious exist.
  var logFn = 'async function logSuspicious(username, reason, detail) {';
  var logAt = src.indexOf(logFn);
  must(logAt >= 0, 'logSuspicious missing');
  var afterLog = src.indexOf('\n}\n', logAt);
  must(afterLog > logAt, 'logSuspicious end missing');
  afterLog += 3; // past \n}\n
  var helpers =
    '\nfunction isAnonymousUsername(u) {\n' +
    '  u = normUser(u);\n' +
    "  return !u || u === 'guest' || u === 'anon' || /^anon[_:]/i.test(u) || /^anon\\d*$/i.test(u) || /^anon_\\d+$/i.test(u);\n" +
    '}\n\n' +
    '/** XP rewards / ledger mutations: registered accounts only (never anon session). */\n' +
    'async function requireRegisteredXpUser(req, body, opts) {\n' +
    '  opts = opts || {};\n' +
    "  var user = normUser((body && (body.user || body.username)) || '');\n" +
    "  var userId = String((body && (body.user_id || body.userId)) || '').trim().slice(0, 80);\n" +
    '  if (isAnonymousUsername(user)) {\n' +
    "    await logSuspicious(user || 'anon', 'anon_xp_blocked', { action: opts.action || 'xp', userId: userId || null });\n" +
    "    return { ok: false, status: 403, error: 'registered_only', message: 'XP rewards require a registered account' };\n" +
    '  }\n' +
    "  if (!user) return { ok: false, status: 401, error: 'need_user' };\n" +
    '\n' +
    '  // Prefer auth-bound identity when a Supabase access token is present (blocks XP theft / transfers).\n' +
    '  var token = bearerToken(req);\n' +
    '  if (token && SB_URL && SB_KEY) {\n' +
    '    try {\n' +
    "      var ar = await fetch(SB_URL + '/auth/v1/user', {\n" +
    "        headers: { Authorization: 'Bearer ' + token, apikey: SB_KEY },\n" +
    "        cache: 'no-store'\n" +
    '      });\n' +
    '      if (ar.ok) {\n' +
    '        var authUser = await ar.json().catch(function () { return null; });\n' +
    "        var authId = authUser && authUser.id ? String(authUser.id) : '';\n" +
    '        if (authId) {\n' +
    "          var byId = await sbRest('/rest/v1/profiles?user_id=eq.' + encodeURIComponent(authId) + '&select=username,user_id&limit=1');\n" +
    '          var row = byId.ok && Array.isArray(byId.data) && byId.data[0] ? byId.data[0] : null;\n' +
    '          if (!row) {\n' +
    "            var byName = await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(user) + '&select=username,user_id&limit=1');\n" +
    '            row = byName.ok && Array.isArray(byName.data) && byName.data[0] ? byName.data[0] : null;\n' +
    '            if (row && row.user_id && String(row.user_id) !== authId) {\n' +
    "              await logSuspicious(user, 'xp_auth_user_mismatch', { authId: authId, profile_user_id: row.user_id });\n" +
    "              return { ok: false, status: 403, error: 'auth_mismatch', message: 'Authenticated account does not own this XP balance' };\n" +
    '            }\n' +
    '          }\n' +
    '          if (row && row.username) {\n' +
    '            var authName = normUser(row.username);\n' +
    '            if (authName && user && authName !== user) {\n' +
    "              await logSuspicious(user, 'xp_username_spoof', { authName: authName, claimed: user, authId: authId });\n" +
    "              return { ok: false, status: 403, error: 'auth_mismatch', message: 'Cannot redeem XP for another account' };\n" +
    '            }\n' +
    '            user = authName || user;\n' +
    '            userId = authId;\n' +
    '          } else {\n' +
    '            userId = authId;\n' +
    '          }\n' +
    '        }\n' +
    '      } else if (opts.requireAuth) {\n' +
    "        return { ok: false, status: 401, error: 'auth_required', message: 'Sign in to redeem XP rewards' };\n" +
    '      }\n' +
    '    } catch (eAuth) {\n' +
    '      if (opts.requireAuth) {\n' +
    "        return { ok: false, status: 401, error: 'auth_required', message: 'Sign in to redeem XP rewards' };\n" +
    '      }\n' +
    '    }\n' +
    '  } else if (opts.requireAuth) {\n' +
    "    return { ok: false, status: 401, error: 'auth_required', message: 'Sign in to redeem XP rewards' };\n" +
    '  }\n' +
    '\n' +
    '  // Soft profile presence check — registered XP should not live on anon_* keys.\n' +
    '  try {\n' +
    "    var prof = await sbRest('/rest/v1/profiles?username=eq.' + encodeURIComponent(user) + '&select=username,user_id&limit=1');\n" +
    '    if (prof.ok && Array.isArray(prof.data) && prof.data[0] && prof.data[0].user_id) {\n' +
    "      var pud = String(prof.data[0].user_id || '');\n" +
    '      if (/^anon_/i.test(pud) && opts.requireAuth) {\n' +
    "        await logSuspicious(user, 'xp_profile_anon_user_id', { user_id: pud });\n" +
    "        return { ok: false, status: 403, error: 'registered_only', message: 'XP rewards require a registered account' };\n" +
    '      }\n' +
    '      if (!userId && pud) userId = pud;\n' +
    '    }\n' +
    '  } catch (eProf) {}\n' +
    '\n' +
    '  return { ok: true, user: user, user_id: userId || null };\n' +
    '}\n';
  src = src.slice(0, afterLog) + helpers + src.slice(afterLog);

  // Wire status / history / activity / sync_grant / redeem
  src = replaceOnce(
    src,
    "if (action === 'status' || action === 'sync' || action === 'dashboard') {\n      if (!user) return json(res, 401, { ok: false, error: 'need_user' });\n",
    "if (action === 'status' || action === 'sync' || action === 'dashboard') {\n" +
      "      var regSt = await requireRegisteredXpUser(req, body, { action: action });\n" +
      "      if (!regSt.ok) return json(res, regSt.status || 403, { ok: false, error: regSt.error, message: regSt.message });\n" +
      "      user = regSt.user;\n",
    'status registered gate'
  );

  src = replaceOnce(
    src,
    "if (action === 'history' || action === 'xp_history') {\n      if (!user) return json(res, 401, { ok: false, error: 'need_user' });\n",
    "if (action === 'history' || action === 'xp_history') {\n" +
      "      var regH = await requireRegisteredXpUser(req, body, { action: action });\n" +
      "      if (!regH.ok) return json(res, regH.status || 403, { ok: false, error: regH.error, message: regH.message });\n" +
      "      user = regH.user;\n",
    'history registered gate'
  );

  src = replaceOnce(
    src,
    "if (action === 'report_activity' || action === 'activity') {\n      if (!user) return json(res, 401, { ok: false, error: 'need_user' });\n",
    "if (action === 'report_activity' || action === 'activity') {\n" +
      "      var regA = await requireRegisteredXpUser(req, body, { action: action });\n" +
      "      if (!regA.ok) return json(res, regA.status || 403, { ok: false, error: regA.error, message: regA.message });\n" +
      "      user = regA.user;\n",
    'activity registered gate'
  );

  src = replaceOnce(
    src,
    "if (action === 'sync_grant') {\n      if (!user) return json(res, 401, { ok: false, error: 'need_user' });\n",
    "if (action === 'sync_grant') {\n" +
      "      var regG = await requireRegisteredXpUser(req, body, { action: action });\n" +
      "      if (!regG.ok) return json(res, regG.status || 403, { ok: false, error: regG.error, message: regG.message });\n" +
      "      user = regG.user;\n",
    'sync_grant registered gate'
  );

  src = replaceOnce(
    src,
    "if (action === 'redeem' || action === 'redeem_reward') {\n      if (!user) return json(res, 401, { ok: false, error: 'need_user' });\n      var rewardId = String(body.reward_id || body.rewardId || '').toLowerCase().trim();\n",
    "if (action === 'redeem' || action === 'redeem_reward') {\n" +
      "      var regR = await requireRegisteredXpUser(req, body, { action: 'redeem', requireAuth: true });\n" +
      "      if (!regR.ok) return json(res, regR.status || 403, { ok: false, error: regR.error, message: regR.message });\n" +
      "      user = regR.user;\n" +
      "      var rewardId = String(body.reward_id || body.rewardId || '').toLowerCase().trim();\n",
    'redeem registered+auth gate'
  );

  // Store authenticated user_id on request payload when available
  src = replaceOnce(
    src,
    "user_id: String(body.user_id || body.userId || '').slice(0, 80) || null,\n",
    "user_id: String(regR.user_id || body.user_id || body.userId || '').slice(0, 80) || null,\n",
    'redeem request user_id'
  );

  fs.writeFileSync(file, src);
  console.log('patched api/game-xp.js');
})();

/* —— api/game-play.js Sub floor —— */
(function patchGamePlay() {
  var file = path.join(root, 'api/game-play.js');
  var src = fs.readFileSync(file, 'utf8');
  if (src.indexOf('ANON_SUB_FLOOR') >= 0) {
    console.log('api/game-play.js Sub floor already patched');
  } else {
    src = replaceOnce(
      src,
      "/** Permanent public SubN labels for anonymous users (display-only; does not rewrite posts). */\nvar BOARD_ANON_SUBS = '__ANON_SUBS__';\n",
      "/** Permanent public SubN labels for anonymous users (display-only; does not rewrite posts). */\n" +
        "var BOARD_ANON_SUBS = '__ANON_SUBS__';\n" +
        "/** New Sub numbers start at this floor when the registry is empty / below it (existing keep their number). */\n" +
        "var ANON_SUB_FLOOR = Number(process.env.ANON_SUB_FLOOR || 6482);\n",
      'ANON_SUB_FLOOR const'
    );
    src = replaceOnce(
      src,
      "  var next = (board.max || 0) + 1;\n",
      "  var next = Math.max(Number(board.max) || 0, (ANON_SUB_FLOOR || 6482) - 1) + 1;\n",
      'next Sub from floor'
    );
    fs.writeFileSync(file, src);
    console.log('patched api/game-play.js Sub floor');
  }
})();

/* —— api/og.js public Sub display —— */
(function patchOg() {
  var file = path.join(root, 'api/og.js');
  var src = fs.readFileSync(file, 'utf8');
  if (src.indexOf('function publicDisplayUser(') >= 0) {
    console.log('api/og.js already patched');
    return;
  }

  src = replaceOnce(
    src,
    "function clip(s, n) {\n",
    "function isAnonPublicName(name) {\n" +
      "  name = String(name || '').replace(/^@/, '').trim().toLowerCase();\n" +
      "  return !name || name === 'guest' || name === 'anon' || name.indexOf('anon_') === 0 || name.indexOf('anon:') === 0 || /^anon\\d*$/i.test(name);\n" +
      "}\n\n" +
      "function anonIdFromNameOrTags(user, tags) {\n" +
      "  var n = String(user || '').replace(/^@/, '').trim();\n" +
      "  if (/^anon[_:]/i.test(n)) {\n" +
      "    var id = n.replace(/^anon[_:]/i, '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);\n" +
      "    if (id.length >= 8) return id;\n" +
      "  }\n" +
      "  var arr = normalizeTags(tags);\n" +
      "  for (var i = 0; i < arr.length; i++) {\n" +
      "    var m = String(arr[i] || '').match(/^anon_id:(.+)$/i);\n" +
      "    if (m && m[1]) {\n" +
      "      var aid = String(m[1]).toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);\n" +
      "      if (aid.length >= 8) return aid;\n" +
      "    }\n" +
      "  }\n" +
      "  return '';\n" +
      "}\n\n" +
      "async function lookupAnonSubNumber(anonId) {\n" +
      "  anonId = String(anonId || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);\n" +
      "  if (anonId.length < 8) return null;\n" +
      "  try {\n" +
      "    var rows = await fetchJson(CF_API + '/notifs?to=' + encodeURIComponent('__ANON_SUBS__') + '&limit=800', {\n" +
      "      Accept: 'application/json',\n" +
      "      Origin: SITE,\n" +
      "      'User-Agent': 'Mozilla/5.0 RuiningSubsOG/1.0'\n" +
      "    });\n" +
      "    var list = (rows && (rows.notifications || rows.notifs || rows.data)) || [];\n" +
      "    var found = null;\n" +
      "    var max = 0;\n" +
      "    for (var i = 0; i < list.length; i++) {\n" +
      "      var raw = list[i] && list[i].message;\n" +
      "      var msg = null;\n" +
      "      try { msg = typeof raw === 'object' ? raw : JSON.parse(String(raw || '')); } catch (e) { msg = null; }\n" +
      "      if (!msg) continue;\n" +
      "      var id = String(msg.anonymous_user_id || msg.anon_id || msg.id || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 48);\n" +
      "      var num = Number(msg.sub_number || msg.n || 0) || 0;\n" +
      "      if (num > max) max = num;\n" +
      "      if (id === anonId && num > 0) {\n" +
      "        if (!found || num < found) found = num;\n" +
      "      }\n" +
      "    }\n" +
      "    if (found) return found;\n" +
      "  } catch (e) {}\n" +
      "  return null;\n" +
      "}\n\n" +
      "async function publicDisplayUser(user, tags) {\n" +
      "  var raw = String(user || '').replace(/^@/, '').trim();\n" +
      "  if (!raw) return 'Sub0';\n" +
      "  if (/^Sub\\d+$/i.test(raw)) return 'Sub' + raw.replace(/^Sub/i, '');\n" +
      "  if (!isAnonPublicName(raw) && !anonIdFromNameOrTags(raw, tags)) return raw;\n" +
      "  if (/^Anon_\\d{1,6}$/i.test(raw)) return 'Sub' + raw.replace(/^Anon_/i, '');\n" +
      "  var rest = raw.replace(/^anon[_:]?/i, '');\n" +
      "  if (/^\\d{1,6}$/.test(rest)) return 'Sub' + rest;\n" +
      "  var anonId = anonIdFromNameOrTags(raw, tags) || (rest.length >= 8 ? rest : '');\n" +
      "  if (anonId) {\n" +
      "    var n = await lookupAnonSubNumber(anonId);\n" +
      "    if (n) return 'Sub' + n;\n" +
      "  }\n" +
      "  // Never leak long anon_* ids in OG / Telegram previews.\n" +
      "  return 'Sub';\n" +
      "}\n\n" +
      "function clip(s, n) {\n",
    'og publicDisplayUser helpers'
  );

  // Also select tags for anon_id (already selected)
  src = replaceOnce(
    src,
    "    var user = String(post.username || post.user || '').replace(/^@/, '');\n" +
      "    var rawTitle = String(post.title || '').trim();\n" +
      "    var rawDesc = String(post.description || post.desc || '').trim();\n" +
      "    var title = clip((user ? user + ': ' : '') + (rawTitle || 'Exposure post'), 90);\n" +
      "    var desc = clip(rawDesc || rawTitle || 'Open this exposure on ruinexpose.com', 180);\n" +
      "    var image = pickImage(post);\n" +
      "    var imgAlt = clip((rawTitle || 'Public exposure photo') + (user ? ' by @' + user : ''), 120);\n",
    "    var userRaw = String(post.username || post.user || '').replace(/^@/, '');\n" +
      "    var user = await publicDisplayUser(userRaw, post.tags);\n" +
      "    var rawTitle = String(post.title || '').trim();\n" +
      "    var rawDesc = String(post.description || post.desc || '').trim();\n" +
      "    var title = clip((user ? user + ': ' : '') + (rawTitle || 'Exposure post'), 90);\n" +
      "    var desc = clip(rawDesc || rawTitle || 'Open this exposure on ruinexpose.com', 180);\n" +
      "    var image = pickImage(post);\n" +
      "    var imgAlt = clip((rawTitle || 'Public exposure photo') + (user ? ' by @' + user : ''), 120);\n",
    'og use publicDisplayUser'
  );

  fs.writeFileSync(file, src);
  console.log('patched api/og.js');
})();

/* —— app.js frontend —— */
(function patchApp() {
  var file = path.join(root, 'app.js');
  var src = fs.readFileSync(file, 'utf8');

  // 1) shortDisplayUser — no hash inventing; schedule ensure; keep consistency
  if (src.indexOf('// Temporary fallback until consecutive Sub is assigned/loaded from server.') >= 0) {
    src = replaceOnce(
      src,
      "        try{ if(!__anonSubMap[rest]) loadLocalAnonSubMap(); }catch(e){}\n" +
        "        if(__anonSubMap[rest]) return 'Sub'+__anonSubMap[rest];\n" +
        "        var h=0;\n" +
        "        for(var i=0;i<rest.length;i++){ h=((h<<5)-h)+rest.charCodeAt(i); h|=0; }\n" +
        "        // Temporary fallback until consecutive Sub is assigned/loaded from server.\n" +
        "        var num=(Math.abs(h)%9000)+1;\n" +
        "        return 'Sub'+num;\n",
      "        try{ if(!__anonSubMap[rest]) loadLocalAnonSubMap(); }catch(e){}\n" +
        "        if(__anonSubMap[rest]) return 'Sub'+__anonSubMap[rest];\n" +
        "        // Never invent a hash Sub — that created unstable public names.\n" +
        "        // Ask the server for a permanent SubN once; until then show Sub… (not anon_*).\n" +
        "        try{\n" +
        "          if(typeof ensureAnonSubNumbers==='function' && !window.__rsSubEnsureBusy){\n" +
        "            window.__rsSubEnsureBusy=1;\n" +
        "            ensureAnonSubNumbers([rest]).then(function(){\n" +
        "              window.__rsSubEnsureBusy=0;\n" +
        "              try{ if(typeof refreshProfileUI==='function') refreshProfileUI(); }catch(eR){}\n" +
        "            }).catch(function(){ window.__rsSubEnsureBusy=0; });\n" +
        "          }\n" +
        "        }catch(eE){}\n" +
        "        return 'Sub…';\n",
      'shortDisplayUser stable fallback'
    );
  }

  // 2) apiGameXp — attach Supabase bearer for registered ops
  if (src.indexOf('payload.admin_token) headers.Authorization') >= 0 && src.indexOf('Authorization from session for XP') < 0) {
    src = replaceOnce(
      src,
      "      var headers={'Content-Type':'application/json'};\n" +
        "      try{if(payload.admin_token) headers.Authorization='Bearer '+payload.admin_token}catch(eH){}\n" +
        "      var r=await fetch('/api/game-xp',{method:'POST',headers:headers,body:JSON.stringify(payload),cache:'no-store'});\n",
      "      var headers={'Content-Type':'application/json'};\n" +
        "      try{if(payload.admin_token) headers.Authorization='Bearer '+payload.admin_token}catch(eH){}\n" +
        "      // Authorization from session for XP — server rejects anon + username spoofing.\n" +
        "      try{\n" +
        "        if(!headers.Authorization && sb && sb.auth){\n" +
        "          var sessXp=null;\n" +
        "          try{sessXp=(await sb.auth.getSession()).data.session}catch(eSess){}\n" +
        "          if(sessXp && sessXp.access_token){\n" +
        "            headers.Authorization='Bearer '+sessXp.access_token;\n" +
        "            if(!payload.user_id && sessXp.user) payload.user_id=sessXp.user.id;\n" +
        "          }\n" +
        "        }\n" +
        "      }catch(eAuthHdr){}\n" +
        "      var r=await fetch('/api/game-xp',{method:'POST',headers:headers,credentials:'include',body:JSON.stringify(payload),cache:'no-store'});\n",
      'apiGameXp auth header'
    );
  }

  // 3) games2RedeemHtml — always show Redeem; guest-aware
  if (src.indexOf('function games2RedeemHtml(st){') >= 0) {
    var start = src.indexOf('function games2RedeemHtml(st){');
    var end = src.indexOf('function games2HistoryHtml(st){', start);
    must(start > 0 && end > start, 'games2RedeemHtml bounds');
    var newRedeem =
      'function games2RedeemHtml(st, opts){\n' +
      '      opts=opts||{};\n' +
      '      var registered=!!opts.registered;\n' +
      '      var rewards=(st&&st.rewards)||[];\n' +
      '      var html=\'<div id="rs-g2-redeem" class="rs-g2-section"><div class="rs-g2-sec-kicker">XP REWARDS</div>\';\n' +
      '      html+=\'<div class="rs-g2-sec-sub">500 XP — PIN · 3,000 XP — PRINT IN PUBLIC</div>\';\n' +
      '      if(!registered){\n' +
      '        html+=\'<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">📌 REWARD</div><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Pin one eligible post. Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="pin">REDEEM</button></div></div>\';\n' +
      '        html+=\'<div class="rs-game-card rs-g2-reward"><div class="rs-game-cat">📣 REWARD</div><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Submit one eligible post for Print in Public (admin review). Registered accounts only.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">REDEEM</button></div></div>\';\n' +
      '        html+=\'<div class="rs-g2-missing">Sign in with a registered account to redeem XP. Guest / anonymous sessions cannot redeem.</div></div>\';\n' +
      '        return html;\n' +
      '      }\n' +
      '      if(!rewards.length){\n' +
      '        html+=\'<div class="rs-game-card rs-g2-reward" data-reward="pin"><div class="rs-game-cat">📌 REWARD</div><div class="rs-game-name">500 XP — PIN</div><div class="rs-game-desc">Redeem 500 XP to pin one eligible post.</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="pin">REDEEM</button></div></div>\';\n' +
      '        html+=\'<div class="rs-game-card rs-g2-reward" data-reward="print_in_public"><div class="rs-game-cat">📣 REWARD</div><div class="rs-game-name">3,000 XP — PRINT IN PUBLIC</div><div class="rs-game-desc">Redeem 3,000 XP to submit one eligible post for Print in Public (admin review).</div><div class="rs-game-foot"><button type="button" class="btn rs-game-btn" data-g2-redeem="print_in_public">REDEEM</button></div></div></div>\';\n' +
      '        return html;\n' +
      '      }\n' +
      '      rewards.forEach(function(r){\n' +
      '        var icon=r.kind===\'pin\'?\'📌\':\'📣\';\n' +
      '        html+=\'<div class="rs-game-card rs-g2-reward" data-reward="\'+esc(r.id)+\'">\';\n' +
      '        html+=\'<div class="rs-game-cat">\'+icon+\' REWARD</div>\';\n' +
      '        html+=\'<div class="rs-game-name">\'+esc(r.label||((Number(r.xp_cost)||0).toLocaleString()+\' XP — \'+r.name))+\'</div>\';\n' +
      '        html+=\'<div class="rs-game-desc">\'+esc(r.description||\'\')+\'</div>\';\n' +
      '        html+=\'<div class="rs-g2-bar"><i style="width:\'+(r.progress_pct||0)+\'%"></i></div>\';\n' +
      '        html+=\'<div class="rs-g2-meta">Your XP: \'+(Number(r.user_xp)||0).toLocaleString()+\' / \'+(Number(r.xp_cost)||0).toLocaleString()+\'</div>\';\n' +
      '        if(r.requirements_missing&&r.requirements_missing.length) html+=\'<div class="rs-g2-missing">Missing: \'+esc(r.requirements_missing.join(\' · \'))+\'</div>\';\n' +
      '        else if(!r.can_redeem&&(r.missing_xp||0)>0) html+=\'<div class="rs-g2-missing">Need \'+(Number(r.missing_xp)||0).toLocaleString()+\' more XP</div>\';\n' +
      '        html+=\'<div class="rs-game-foot">\';\n' +
      '        html+=\'<button type="button" class="btn rs-game-btn\'+(r.can_redeem?\'\':\' is-locked\')+\'" data-g2-redeem="\'+esc(r.id)+\'"\'+(r.can_redeem?\'\':\' data-locked="1"\')+\'>REDEEM</button>\';\n' +
      '        html+=\'</div></div>\';\n' +
      '      });\n' +
      '      var reqs=(st&&st.requests)||[];\n' +
      '      if(reqs.length){\n' +
      '        html+=\'<div class="rs-g2-sec-sub" style="margin-top:10px">Your requests</div>\';\n' +
      '        reqs.slice(0,5).forEach(function(q){\n' +
      '          html+=\'<div class="rs-game-card"><div class="rs-game-name">\'+esc(q.reward_name||q.reward_kind)+\' · #\'+esc(q.post_id)+\'</div>\';\n' +
      '          html+=\'<div class="rs-game-desc">Status: <b>\'+esc(String(q.status||\'\').toUpperCase())+\'</b>\'+(q.reject_reason?(\' · \'+esc(q.reject_reason)):\'\')+\'</div></div>\';\n' +
      '        });\n' +
      '      }\n' +
      '      return html+\'</div>\';\n' +
      '    }\n';
    src = src.slice(0, start) + newRedeem + src.slice(end);
  }

  // 4) redeemGames2Reward — post picker modal + missing XP messaging
  if (src.indexOf('async function redeemGames2Reward(rewardId){') >= 0) {
    var rs = src.indexOf('async function redeemGames2Reward(rewardId){');
    var re = src.indexOf('window.redeemGames2Reward=redeemGames2Reward;', rs);
    must(rs > 0 && re > rs, 'redeemGames2Reward bounds');
    var newFn =
      'async function pickEligiblePostForReward(rewardId){\n' +
      '      return new Promise(function(resolve){\n' +
      '        var mine=[];\n' +
      '        try{\n' +
      '          var uname=String(currentUser.name||\'\').replace(/^@/,\'\').toLowerCase();\n' +
      '          var pool=(posts||[]).concat(typeof normalFeedPosts!==\'undefined\'?(normalFeedPosts||[]):[]);\n' +
      '          var seen={};\n' +
      '          mine=pool.filter(function(p){\n' +
      '            if(!p||!p.id||seen[p.id]) return false;\n' +
      '            var owner=String(p.user||p.username||\'\').replace(/^@/,\'\').toLowerCase();\n' +
      '            var ok=false;\n' +
      '            try{ok=typeof sameAccountPost===\'function\'?sameAccountPost(p,currentUser.name):(owner===uname)}catch(e){ok=owner===uname}\n' +
      '            if(!ok) return false;\n' +
      '            // Eligible: not deleted, preferably still live / own publication.\n' +
      '            if(p.deleted||p.removed) return false;\n' +
      '            seen[p.id]=1;\n' +
      '            return true;\n' +
      '          });\n' +
      '        }catch(e){mine=[]}\n' +
      '        if(!mine.length){resolve(null);return}\n' +
      '        if(mine.length===1){resolve(mine[0]);return}\n' +
      '        var ov=document.createElement(\'div\');\n' +
      '        ov.className=\'modal-bg show\';\n' +
      '        ov.style.zIndex=\'12050\';\n' +
      '        ov.setAttribute(\'data-rs-xp-pick\',\'1\');\n' +
      '        var rows=mine.slice(0,20).map(function(p){\n' +
      '          var title=String(p.title||p.desc||\'Post\').slice(0,64);\n' +
      '          return \'<button type="button" class="btn btn-secondary" data-xp-pick="\'+esc(String(p.id))+\'" style="width:100%;text-align:left;margin:0 0 8px">#\'+esc(String(p.id))+\' · \'+esc(title)+\'</button>\';\n' +
      '        }).join(\'\');\n' +
      '        ov.innerHTML=\'<div class="modal" style="max-width:420px"><div class="modal-h"><strong>Select a post</strong><button type="button" class="icon-btn" data-xp-pick-close="1">✕</button></div><div class="modal-b"><div style="font-size:13px;color:var(--muted);margin-bottom:10px">Choose which eligible post to use for <b>\'+esc(String(rewardId||\'reward\').toUpperCase())+\'</b>.</div>\'+rows+\'</div></div>\';\n' +
      '        function close(val){ try{ov.remove()}catch(e){} resolve(val||null); }\n' +
      '        ov.addEventListener(\'click\',function(ev){\n' +
      '          if(ev.target===ov || (ev.target&&ev.target.getAttribute&&ev.target.getAttribute(\'data-xp-pick-close\'))) close(null);\n' +
      '          var btn=ev.target&&ev.target.closest?ev.target.closest(\'[data-xp-pick]\'):null;\n' +
      '          if(btn){\n' +
      '            var id=btn.getAttribute(\'data-xp-pick\');\n' +
      '            var hit=mine.filter(function(p){return String(p.id)===String(id)})[0]||null;\n' +
      '            close(hit);\n' +
      '          }\n' +
      '        });\n' +
      '        document.body.appendChild(ov);\n' +
      '      });\n' +
      '    }\n' +
      '    async function redeemGames2Reward(rewardId){\n' +
      '      try{\n' +
      '        if(typeof isRegistered!==\'function\'||!isRegistered()){\n' +
      '          toast(\'Register / sign in to redeem XP\');\n' +
      '          try{if(typeof showAuth===\'function\') showAuth(\'login\')}catch(eA){}\n' +
      '          return;\n' +
      '        }\n' +
      '        rewardId=String(rewardId||\'\').toLowerCase().trim();\n' +
      '        if(!rewardId) return;\n' +
      '        // Prefer live status for missing XP messaging before spending a pick.\n' +
      '        var st=null;\n' +
      '        try{st=await loadGames2Status(true)}catch(eS){st=__rsGames2Cache}\n' +
      '        var card=null;\n' +
      '        try{\n' +
      '          ((st&&st.rewards)||[]).forEach(function(r){\n' +
      '            if(r&&(String(r.id)===rewardId||String(r.kind)===rewardId)) card=r;\n' +
      '          });\n' +
      '        }catch(eC){}\n' +
      '        if(card && !card.can_redeem){\n' +
      '          if(card.requirements_missing&&card.requirements_missing.length){\n' +
      '            toast(\'Missing: \'+card.requirements_missing.join(\' · \'));\n' +
      '            return;\n' +
      '          }\n' +
      '          var need=Number(card.missing_xp)||Math.max(0,(Number(card.xp_cost)||0)-(Number(card.user_xp)||0));\n' +
      '          if(need>0){ toast(\'Need \'+need.toLocaleString()+\' more XP\'); return; }\n' +
      '        }\n' +
      '        var pick=await pickEligiblePostForReward(rewardId);\n' +
      '        if(!pick){toast(\'Publish a post first, then redeem\');return}\n' +
      '        var j=await apiGameXp({action:\'redeem\',reward_id:rewardId,post_id:String(pick.id)});\n' +
      '        if(!j||!j.ok){\n' +
      '          if(j&&j.error===\'registered_only\'){ toast(j.message||\'Registered accounts only\'); return; }\n' +
      '          if(j&&j.error===\'auth_required\'){ toast(j.message||\'Sign in to redeem\'); try{showAuth(\'login\')}catch(e){} return; }\n' +
      '          if(j&&j.error===\'insufficient_xp\'){\n' +
      '            var miss=Number(j.missing_xp)||Math.max(0,(Number(j.need)||0)-(Number(j.xp)||0));\n' +
      '            toast(miss>0?(\'Need \'+miss.toLocaleString()+\' more XP\'):\'Not enough XP\');\n' +
      '            return;\n' +
      '          }\n' +
      '          if(j&&j.missing&&j.missing.length) toast(j.missing.join(\' · \'));\n' +
      '          else toast((j&&(j.message||j.error))||\'Redeem failed\');\n' +
      '          return;\n' +
      '        }\n' +
      '        // XP deducted server-side — refresh balance + history immediately.\n' +
      '        try{ if(j.xp!=null && typeof setUserXp===\'function\') setUserXp(Number(j.xp)||0); }catch(eX){}\n' +
      '        __rsGames2Cache=null;\n' +
      '        toast(((j.request&&j.request.reward_name)||rewardId)+\' · PENDING · XP updated\');\n' +
      '        try{await loadGames2Status(true)}catch(eL){}\n' +
      '        try{renderChallengesHub()}catch(e){}\n' +
      '      }catch(e){toast(\'Redeem failed\')}\n' +
      '    }\n' +
      '    window.pickEligiblePostForReward=pickEligiblePostForReward;\n';
    src = src.slice(0, rs) + newFn + src.slice(re);
  }

  // 5) renderChallengesHub — always show XP Rewards (guest locked)
  if (src.indexOf('html+=games2RedeemHtml(g2st);') >= 0) {
    src = replaceOnce(
      src,
      "      html+=games2PendingTasksHtml();\n" +
        "      if(registered){\n" +
        "        html+=games2RedeemHtml(g2st);\n" +
        "        html+=games2HistoryHtml(g2st);\n" +
        "      }\n",
      "      html+=games2PendingTasksHtml();\n" +
        "      html+=games2RedeemHtml(g2st,{registered:registered});\n" +
        "      if(registered){\n" +
        "        html+=games2HistoryHtml(g2st);\n" +
        "      }\n",
      'hub always show rewards'
    );
  }

  // 6) Public render leaks — apply shortDisplayUser on common feed/search/story surfaces
  var leakReplacements = [
    [
      "html+='<div style=\"font-weight:900\">@'+esc(q.username)+' · '+esc(q.reward_name||q.reward_kind)+'</div>';",
      "html+='<div style=\"font-weight:900\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(q.username):q.username)+' · '+esc(q.reward_name||q.reward_kind)+'</div>';"
    ],
    [
      "+'<div class=\"wall-day-photo-meta\">@'+esc(p.user||'')+'</div>'",
      "+'<div class=\"wall-day-photo-meta\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user||''):(p.user||''))+'</div>'"
    ],
    [
      "<div style=\"font-weight:700;color:var(--orange)\">@'+esc(a.name)+'</div>'",
      "<div style=\"font-weight:700;color:var(--orange)\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(a.name):a.name)+'</div>'"
    ],
    [
      "<div class=\"post-desc\">@'+esc(p.user)+' · '",
      "<div class=\"post-desc\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user):p.user)+' · '"
    ],
    [
      "if(u)u.textContent='@'+(s.user||'anon');",
      "if(u)u.textContent='@'+(typeof shortDisplayUser==='function'?shortDisplayUser(s.user||'anon'):(s.user||'anon'));"
    ],
    [
      "+'<div style=\"font-size:11px;padding:6px\">@'+esc(p.user||'')+' · 👀 '",
      "+'<div style=\"font-size:11px;padding:6px\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user||''):(p.user||''))+' · 👀 '"
    ],
    [
      "+'<div style=\"font-weight:800;color:var(--orange)\">@'+esc(p.user||'')+'</div>'",
      "+'<div style=\"font-weight:800;color:var(--orange)\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(p.user||''):(p.user||''))+'</div>'"
    ],
    [
      "box.innerHTML=rows.length?rows.map(function(x){return '<div class=\"notif-item\" style=\"cursor:pointer;padding:8px\" onclick=\"openUser(\\''+String(x.follower).replace(/'/g,'')+'\\')\">@'+esc(x.follower)+'</div>'}).join(''):",
      "box.innerHTML=rows.length?rows.map(function(x){return '<div class=\"notif-item\" style=\"cursor:pointer;padding:8px\" onclick=\"openUser(\\''+String(x.follower).replace(/'/g,'')+'\\')\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(x.follower):x.follower)+'</div>'}).join(''):"
    ],
    [
      "box.innerHTML=rows2.length?rows2.map(function(x){return '<div class=\"notif-item\" style=\"cursor:pointer;padding:8px\" onclick=\"openUser(\\''+String(x.following).replace(/'/g,'')+'\\')\">@'+esc(x.following)+'</div>'}).join(''):",
      "box.innerHTML=rows2.length?rows2.map(function(x){return '<div class=\"notif-item\" style=\"cursor:pointer;padding:8px\" onclick=\"openUser(\\''+String(x.following).replace(/'/g,'')+'\\')\">@'+esc(typeof shortDisplayUser==='function'?shortDisplayUser(x.following):x.following)+'</div>'}).join(''):"
    ]
  ];
  leakReplacements.forEach(function (pair, i) {
    if (src.indexOf(pair[0]) >= 0) {
      src = replaceOnce(src, pair[0], pair[1], 'leak#' + i);
    } else {
      console.log('skip leak#' + i + ' (already patched or missing)');
    }
  });

  fs.writeFileSync(file, src);
  console.log('patched app.js');
})();

/* —— index.html CSS for locked redeem —— */
(function patchHtml() {
  var file = path.join(root, 'index.html');
  var src = fs.readFileSync(file, 'utf8');
  if (src.indexOf('.rs-game-btn.is-locked') >= 0) {
    console.log('index.html CSS already patched');
    return;
  }
  src = replaceOnce(
    src,
    '    .rs-g2-hist-row .neg{color:#ff8a8a;font-weight:800}\n',
    '    .rs-g2-hist-row .neg{color:#ff8a8a;font-weight:800}\n' +
      '    .rs-game-btn.is-locked{opacity:.55;filter:grayscale(.15)}\n' +
      '    .rs-g2-reward .rs-game-foot{margin-top:10px}\n',
    'locked redeem css'
  );
  fs.writeFileSync(file, src);
  console.log('patched index.html');
})();

console.log('patch complete');
