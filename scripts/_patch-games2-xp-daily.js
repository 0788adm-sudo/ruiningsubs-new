#!/usr/bin/env node
'use strict';
/**
 * Games 2.0 patcher — applies app.js / index.html / game-tasks / vercel changes.
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');

function mustReplace(src, from, to, label) {
  if (src.indexOf(from) < 0) {
    console.error('MISS ·', label);
    console.error(String(from).slice(0, 220));
    process.exit(1);
  }
  if (src.indexOf(from) !== src.lastIndexOf(from)) {
    console.warn('WARN multi ·', label, '— replacing first only');
  }
  return src.replace(from, to);
}

function insertBefore(src, anchor, insert, label) {
  if (src.indexOf(insert.slice(0, 60)) >= 0) {
    console.log('SKIP ·', label);
    return src;
  }
  if (src.indexOf(anchor) < 0) {
    console.error('MISS anchor ·', label);
    process.exit(1);
  }
  return src.replace(anchor, insert + anchor);
}

function insertAfter(src, anchor, insert, label) {
  if (src.indexOf(insert.slice(0, 60)) >= 0) {
    console.log('SKIP ·', label);
    return src;
  }
  if (src.indexOf(anchor) < 0) {
    console.error('MISS anchor ·', label);
    process.exit(1);
  }
  return src.replace(anchor, anchor + insert);
}

var app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
var html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var tasks = fs.readFileSync(path.join(root, 'api/game-tasks.js'), 'utf8');
var vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
var snippet = fs.readFileSync(path.join(root, 'scripts/lib/games2-client-snippet.js'), 'utf8');
var n = 0;

function ok(label) { n++; console.log('OK ·', label); }

// 1) Photo challenge bans
app = mustReplace(
  app,
  'var RS_REMOVED_DAILY_IDS={exp_presence:1,pro_check:1,pro_avatar:1,com_encourage:1,ob_evening:1,game_word:1};',
  'var RS_REMOVED_DAILY_IDS={exp_presence:1,pro_check:1,pro_avatar:1,com_encourage:1,ob_evening:1,game_word:1,exp_wall:1,exp_photo:1,pro_shot:1,cre_photo:1,dis_proof:1,eli_wall_series:1,defeat_photo:1,defeat_video:1,defeat_response:1};',
  'removed daily ids'
);
ok('removed daily ids');

[
  ['exp_wall', 'EXPOSURE'],
  ['exp_photo', 'EXPOSURE'],
  ['pro_shot', 'PROFILE'],
  ['cre_photo', 'CREATIVITY'],
  ['dis_proof', 'DISCIPLINE'],
  ['eli_wall_series', 'EXPOSURE'],
  ['defeat_response', 'GAMES'],
  ['defeat_photo', 'GAMES'],
  ['defeat_video', 'GAMES']
].forEach(function (pair) {
  var a = "{id:'" + pair[0] + "',cat:'" + pair[1] + "'";
  var b = "{id:'" + pair[0] + "',cat:'" + pair[1] + "',hidden:true";
  if (app.indexOf(b) >= 0) {
    console.log('SKIP hidden ·', pair[0]);
    return;
  }
  app = mustReplace(app, a, b, 'hide ' + pair[0]);
  ok('hide ' + pair[0]);
});

app = mustReplace(
  app,
  "var pool=[\n        'defeat_text','defeat_photo','defeat_video','defeat_response',\n        'comment_on_3_random_posts','confess_something','answer_humiliating_question',\n        'move_living_room','move_bedroom','move_bathroom','move_another_room','move_elsewhere','move_step_outside','move_short_walk',\n        'wear_change_shirt','wear_different_outfit','wear_unusual_look','wear_change_combo','wear_remove_accessory','wear_new_look'\n      ];",
  "var pool=[\n        'defeat_text',\n        'comment_on_3_random_posts','confess_something','answer_humiliating_question',\n        'move_living_room','move_bedroom','move_bathroom','move_another_room','move_elsewhere','move_step_outside','move_short_walk',\n        'wear_change_shirt','wear_different_outfit','wear_unusual_look','wear_change_combo','wear_remove_accessory','wear_new_look'\n      ];",
  'defeat pool'
);
ok('defeat pool');

var beforeLoss = app;
app = app.replace(/loss_task:'defeat_photo'/g, "loss_task:'confess_something'");
app = app.replace(/loss_task:'defeat_video'/g, "loss_task:'comment_on_3_random_posts'");
app = app.replace(/loss_task:'defeat_response'/g, "loss_task:'answer_humiliating_question'");
if (app !== beforeLoss) ok('loss_task redirects');

// 2) Inject client module
app = insertBefore(app, '    async function apiGameTasks(payload){', snippet + '\n', 'games2 module');
ok('games2 module');

// 3) Hub UI
app = mustReplace(
  app,
  "html+='<div class=\"rs-games-kicker\">🎮 GAMES</div>';\n      html+='<div class=\"rs-games-title\">Play free · no login required</div>';",
  "html+='<div class=\"rs-games-kicker\">🎮 GAMES 2.0</div>';\n      html+='<div class=\"rs-games-title\">Daily tasks · Redeem XP · Play</div>';",
  'hub title'
);
ok('hub title');

var oldNav = "      if(registered){\n        html+=rsXpGoalProgressHtml(xp);\n        html+=rsPromoStripHtml({\n          title:'🏆 REACH 10,000 XP',\n          sub:'UNLOCK A SPECIAL REWARD'\n        });\n      }\n\n      // Games stack: Roulette · Dice · Triki shown together (no horizontal tabs).\n      window.__gamesHubSelected=String(window.__gamesHubSelected||'roulette');\n      html+='<div style=\"font-size:11px;font-weight:900;letter-spacing:.14em;color:#c4b5fd;margin:4px 0 8px\">GAMES</div>';\n      html+='<div class=\"rs-games-stack\" role=\"list\" aria-label=\"Games\">';\n      var gameOrder={roulette:0,dice:1,tic_tac_toe:2};";

var newNav = "      var g2st=null;\n      try{g2st=__rsGames2Cache}catch(e){}\n      if(registered){\n        html+=games2HeroStatsHtml(g2st,xp);\n        html+=games2NotifsHtml(g2st&&g2st.notifications);\n        html+=games2DailyTasksHtml(g2st);\n        html+=games2RedeemHtml(g2st);\n        try{loadGames2Status(false).then(function(st){if(st&&typeof renderChallengesHub==='function'&&__rsChallengeView==='hub'){if(!window.__rsG2Painted){window.__rsG2Painted=1;renderChallengesHub();setTimeout(function(){window.__rsG2Painted=0},1500)}}})}catch(eG2){}\n      }\n\n      // Games stack order: Dice · Roulette · Tic Tac Toe\n      window.__gamesHubSelected=String(window.__gamesHubSelected||'dice');\n      html+='<div style=\"font-size:11px;font-weight:900;letter-spacing:.14em;color:#c4b5fd;margin:14px 0 8px\">3–5 · DICE · ROULETTE · TIC TAC TOE</div>';\n      html+='<div class=\"rs-games-stack\" role=\"list\" aria-label=\"Games\">';\n      var gameOrder={dice:0,roulette:1,tic_tac_toe:2};";

app = mustReplace(app, oldNav, newNav, 'hub nav/sections');
ok('hub nav/sections');

app = mustReplace(
  app,
  "html+='<div style=\"font-size:11px;font-weight:900;letter-spacing:.14em;color:#ffb35c;margin:8px 0 10px\">TODAY’S CHALLENGES</div>';",
  "html+='<div style=\"font-size:11px;font-weight:900;letter-spacing:.14em;color:#9a9aa3;margin:8px 0 10px\">LEGACY TEXT CHALLENGES</div>';",
  'legacy challenges label'
);
ok('legacy challenges label');

app = mustReplace(
  app,
  "      }catch(e){}\n\n      box.innerHTML=html;\n      var claimBtn=document.getElementById('btn-daily-claim');",
  "      }catch(e){}\n\n      if(registered){ html+=games2HistoryHtml(g2st); }\n\n      box.innerHTML=html;\n      var claimBtn=document.getElementById('btn-daily-claim');",
  'xp history in hub'
);
ok('xp history in hub');

app = insertAfter(
  app,
  "      Array.prototype.forEach.call(box.querySelectorAll('[data-open-task]'),function(btn){\n        btn.onclick=function(){\n          var tid=btn.getAttribute('data-open-task');\n          try{openGameTaskPublish(tid)}catch(e){toast('Could not open task')}\n        };\n      });\n    }",
  "\n      Array.prototype.forEach.call(box.querySelectorAll('[data-g2-redeem]'),function(btn){\n        btn.onclick=function(){ redeemGames2Reward(btn.getAttribute('data-g2-redeem')); };\n      });\n      Array.prototype.forEach.call(box.querySelectorAll('.rs-g2-notif[data-nid]'),function(el){\n        el.addEventListener('click',function(){\n          var nid=el.getAttribute('data-nid');\n          try{apiGameXp({action:'mark_notif_seen',notif_id:nid}).then(function(){el.style.opacity='.55'})}catch(e){}\n        });\n      });\n    }",
  'redeem handlers'
);
ok('redeem handlers');

// 4) Activity hooks
app = insertAfter(
  app,
  "          try{grantXp('like', String(id), true)}catch(e){try{awardXp(5,'react')}catch(e2){}}",
  "\n          try{reportDailyActivity('like', String(id))}catch(eDA){}",
  'like hook'
);
ok('like hook');

app = insertAfter(
  app,
  "try{if(isRegistered()){grantXp('comment', String(postId), true);bumpCommentsGiven()}}catch(e){try{awardXp(10,'comment')}catch(e2){}}",
  "\n      try{if(isRegistered()) reportDailyActivity('comment', String(postId))}catch(eDAC){}",
  'comment hook'
);
ok('comment hook');

app = insertAfter(
  app,
  "if(navigator.share){\n        try{await navigator.share(shareData);return;}\n        catch(e){if(e&&e.name==='AbortError')return;}\n      }",
  "\n      try{if(typeof reportDailyActivity==='function') reportDailyActivity('repost', String(id))}catch(eRep){}",
  'repost hook'
);
ok('repost hook');

// Also count clipboard share as repost
app = insertAfter(
  app,
  "if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(pack);toast('Hook + link copied');return;}",
  "\n        try{if(typeof reportDailyActivity==='function') reportDailyActivity('repost', String(id))}catch(eRep2){}",
  'repost clipboard hook'
);
ok('repost clipboard hook');

app = insertAfter(
  app,
  'async function openUser(username){',
  "\n      try{if(username&&typeof reportDailyActivity==='function') reportDailyActivity('profile_visit', String(username).replace(/^@/,''))}catch(ePV){}",
  'profile hook'
);
ok('profile hook');

app = insertAfter(
  app,
  'function showPanel(name, opts){',
  "\n      try{\n        var sec=String(name||'').toLowerCase();\n        if(/^(wall|explore|feed|games|challenges|map|roulette|dice|spotlight|goontok|videos|print|coins|profile)$/.test(sec)){\n          if(typeof reportDailyActivity==='function') reportDailyActivity('section_explore', sec);\n        }\n      }catch(eSec){}",
  'section hook'
);
ok('section hook');

// Extend confirmed — inject before return inside extendOk success
app = mustReplace(
  app,
  "            toast('Extended +'+amtLab);\n            return;\n          }",
  "            toast('Extended +'+amtLab);\n            try{\n              var confExp=Number(extJ.expires_at)||expires;\n              if(typeof reportDailyActivity==='function') reportDailyActivity('extend', String(id), {confirmed_expires_at:confExp});\n            }catch(eExtDA){}\n            return;\n          }",
  'extend hook'
);
ok('extend hook');

// Game completions
app = insertAfter(
  app,
  "try{if(isRegistered()) awardGameXp('game_play','dice_'+playId)}catch(e){}",
  "\n        try{if(isRegistered()) reportDailyActivity('dice_complete', String(playId||('dice_'+Date.now())))}catch(eD2){}",
  'dice complete hook'
);
ok('dice complete hook');

app = insertAfter(
  app,
  "try{if(isRegistered()) awardGameXp('game_play','roulette_'+playId)}catch(e){}",
  "\n        try{if(isRegistered()) reportDailyActivity('roulette_complete', String(playId||('roulette_'+Date.now())))}catch(eR2){}",
  'roulette complete hook'
);
ok('roulette complete hook');

app = insertAfter(
  app,
  "try{xp=isAnonPlayer()?0:awardGameXp(action, session.id)}catch(e){xp=0}",
  "\n      try{if(!isAnonPlayer()) reportDailyActivity('ttt_complete', String(session.id||('ttt_'+Date.now())))}catch(eT2){}",
  'ttt complete hook'
);
ok('ttt complete hook');

// Admin tab switcher — ensure xpreq section loads
if (app.indexOf("if(sec==='gamesreq')") >= 0 || app.indexOf('data-asec="gamesreq"') >= 0) {
  // Find admin section switch and add xpreq
  if (app.indexOf("sec==='xpreq'") < 0 && app.indexOf("asec==='xpreq'") < 0) {
    // Common pattern in this codebase
    var adminSwitchPatterns = [
      "if(id==='gamesreq'){try{renderAdminGamesRequests()}catch(e){}}",
      "if(sec==='gamesreq') try{renderAdminGamesRequests()}catch(e){}",
      "if(name==='gamesreq'){renderAdminGamesRequests()}"
    ];
    var hooked = false;
    adminSwitchPatterns.forEach(function (p) {
      if (hooked) return;
      if (app.indexOf(p) >= 0) {
        app = insertAfter(app, p, "\n      if(id==='xpreq'||sec==='xpreq'||name==='xpreq'){try{renderAdminXpRewardRequests()}catch(e){}}", 'admin xpreq switch');
        // The above may reference undefined vars — use a safer broad hook below instead
        hooked = true;
      }
    });
  }
}

// Safer: hook wherever renderAdminGamesRequests is called from tab handler
if (app.indexOf('renderAdminXpRewardRequests()') < 0 || app.split('renderAdminXpRewardRequests').length < 3) {
  app = insertAfter(
    app,
    'renderAdminGamesRequests()',
    ";\n          try{if((document.getElementById('asec-xpreq')||{}).style&&document.getElementById('asec-xpreq').style.display!=='none') renderAdminXpRewardRequests()}catch(eXpReq){}",
    'admin gamesreq adjacent'
  );
  // Actually better: search for tab click handler with data-asec
}

// Find admin tab activation
var tabHook = "var sec=t.getAttribute('data-asec')";
if (app.indexOf(tabHook) >= 0 && app.indexOf("sec==='xpreq'") < 0) {
  // insert after gamesreq handling near tabs
  app = insertAfter(
    app,
    tabHook,
    ";\n        try{if(sec==='xpreq'){setTimeout(function(){renderAdminXpRewardRequests()},0)}}catch(eXR){}",
    'admin tab xpreq'
  );
  ok('admin tab xpreq');
}

// 5) Deactivate photo catalog tasks in game-tasks seed
var photoIds = [
  'pose_specific', 'pose_three_angles', 'pose_mirror', 'obey_instruction',
  'obey_written_apology', 'ttt_defeat_photo', 'ttt_kneel_photo',
  'pub_wall_photo', 'pub_video_challenge', 'obey_record', 'prog_video_hold'
];
photoIds.forEach(function (id) {
  var needle = "{ id: '" + id + "'";
  var alt = '{ id: "' + id + '"';
  if (tasks.indexOf(needle) >= 0) {
    tasks = tasks.replace(needle, "{ id: '" + id + "', active: false");
    ok('deactivate task ' + id);
  }
});
// Also force proof_type photo tasks inactive via normalize filter note in seed comments
if (tasks.indexOf('GAMES2_PHOTO_TASKS_DISABLED') < 0) {
  tasks = insertAfter(
    tasks,
    'var SEED_CATALOG = [',
    '\n  // GAMES2_PHOTO_TASKS_DISABLED — photo/video proof catalog rows marked active:false below\n',
    'tasks comment'
  );
  ok('tasks comment');
}

// Prefer auto non-photo catalog: leave comment/confession/self_confirm active

// 6) index.html CSS + admin section
var css = `
    /* Games 2.0 */
    .rs-g2-top{margin:10px 0 14px;padding:14px;border-radius:16px;background:linear-gradient(145deg,rgba(255,106,0,.12),rgba(124,58,237,.14));border:1px solid rgba(255,106,0,.28)}
    .rs-g2-top-xp{font-size:28px;font-weight:900;letter-spacing:.02em;color:#fff}
    .rs-g2-top-next,.rs-g2-top-meta,.rs-g2-sec-sub,.rs-g2-meta{font-size:12px;color:#c9c9d1;margin-top:6px}
    .rs-g2-sec-kicker{font-size:11px;font-weight:900;letter-spacing:.16em;color:#ffb35c;margin:16px 0 8px}
    .rs-g2-bar{height:8px;border-radius:999px;background:#1c1c22;overflow:hidden;margin-top:8px}
    .rs-g2-bar>i{display:block;height:100%;background:linear-gradient(90deg,#ff6a00,#7c3aed)}
    .rs-g2-task.is-done{border-color:rgba(52,199,89,.45)}
    .rs-g2-missing{margin-top:8px;font-size:12px;color:#ff8a8a;font-weight:700}
    .rs-g2-notifs{margin:10px 0}
    .rs-g2-notif{padding:12px;border-radius:14px;background:#141418;border:1px solid rgba(245,197,24,.35);margin-bottom:8px}
    .rs-g2-notif-title{font-weight:900;color:#f5c518}
    .rs-g2-notif-body{font-size:12px;color:#c9c9d1;margin-top:4px}
    .rs-g2-notif-status{font-size:11px;font-weight:900;margin-top:6px;color:#c4b5fd}
    .rs-g2-hist-row{display:flex;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid #222;font-size:12px}
    .rs-g2-hist-row .pos{color:#34c759;font-weight:800}
    .rs-g2-hist-row .neg{color:#ff8a8a;font-weight:800}
`;

if (html.indexOf('.rs-g2-top{') < 0) {
  html = insertAfter(html, '.rs-games-hero{padding:16px 14px;border-radius:18px;margin:0 0 14px;background:linear-gradient(145deg,rgba(124,58,237,.2),rgba(255,106,0,.1));border:1px solid rgba(124,58,237,.35)}', css, 'css');
  ok('css');
}

if (html.indexOf('data-asec="xpreq"') < 0) {
  html = mustReplace(
    html,
    '<button type="button" class="tab" data-asec="gamesreq">Games Requests<span class="admin-badge" id="ab-gamesreq" hidden>0</span></button>',
    '<button type="button" class="tab" data-asec="gamesreq">Games Requests<span class="admin-badge" id="ab-gamesreq" hidden>0</span></button>\n            <button type="button" class="tab" data-asec="xpreq">REWARD REQUESTS<span class="admin-badge" id="ab-xpreq" hidden>0</span></button>',
    'admin tab'
  );
  ok('admin tab');
}

if (html.indexOf('id="asec-xpreq"') < 0) {
  html = mustReplace(
    html,
    '          <div class="admin-sec" id="asec-gamesreq" style="display:none">',
    `          <div class="admin-sec" id="asec-xpreq" style="display:none">
            <div class="admin-card" style="margin-bottom:10px">
              <strong>REWARD REQUESTS</strong>
              <p style="font-size:12px;color:var(--muted);margin:4px 0 8px">PIN (500 XP) and PRINT IN PUBLIC (3,000 XP) redemptions. APPROVE delivers the reward with no Coins charge. REJECT refunds XP. Dual approve/reject is blocked.</p>
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                <button class="btn btn-secondary btn-sm" type="button" onclick="renderAdminXpRewardRequests()">↻ Refresh</button>
                <select id="admin-xpreq-filter" onchange="renderAdminXpRewardRequests()" style="padding:6px 8px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--text);font-size:12px">
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="all">All</option>
                </select>
              </div>
            </div>
            <div id="admin-xp-reward-list"><div class="empty">Open to load…</div></div>
          </div>

          <div class="admin-sec" id="asec-gamesreq" style="display:none">`,
    'admin section'
  );
  ok('admin section');
}

// 7) vercel maxDuration
if (!vercel.functions['api/game-xp.js']) {
  vercel.functions['api/game-xp.js'] = { maxDuration: 30 };
  ok('vercel function');
}

fs.writeFileSync(path.join(root, 'app.js'), app);
fs.writeFileSync(path.join(root, 'index.html'), html);
fs.writeFileSync(path.join(root, 'api/game-tasks.js'), tasks);
fs.writeFileSync(path.join(root, 'vercel.json'), JSON.stringify(vercel, null, 2) + '\n');
console.log('DONE · patches', n);
