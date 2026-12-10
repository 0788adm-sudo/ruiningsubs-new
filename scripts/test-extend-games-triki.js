#!/usr/bin/env node
/**
 * Static checks: Extend uses publisher amount + 6h re-extend;
 * Games hub keeps Ruin Roulette + Exposure Dice + Tic-Tac-Toe only.
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const htmlOnly = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
let appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
const html = htmlOnly + '\n' + fs.readFileSync(appFile, 'utf8');
const api = fs.readFileSync(path.join(root, 'api', 'extend.js'), 'utf8');
function assert(c, m) {
  if (!c) throw new Error(m);
  console.log('PASS · ' + m);
}

assert(html.includes('function postExtendMinutes'), 'postExtendMinutes helper');
assert(/Each Extender adds whatever the publisher set/.test(html), 'publisher amount comment');
assert(html.includes('function resolveExtendAmountMinutes') || html.includes('tagExtendMinutes'), 'reads ext_N tags via resolver');
assert(html.includes("toast('Extended +'+amtLab"), 'toast uses publisher amount label');
assert(html.includes('paintExtendIdleButton') && html.includes('fmtMin(postExtendMinutes(post))'), 'cooldown refresh uses publisher amount');
assert(html.includes("'⏱ +' + fmtMin(extAmt)") || html.includes("'⏱ +'+fmtMin(extAmt)"), 'feed Extend shows publisher hours only');
assert(!/fmtMin\(extAmt\)\s*\+\s*' · '\s*\+\s*\(\(p\.extensions/.test(html), 'feed Extend no longer appends extension count');
assert(html.includes('EXTEND_COOLDOWN_MS=6*60*60*1000'), '6h same-post re-extend cooldown');
assert(html.includes('__openExtTap'), 'Safari one-tap debounce');
assert(html.includes('Safari-fast path') || html.includes('hit CF directly first'), 'CF-first extend');
assert(html.includes('extendViaSupabase'), 'Supabase extend fallback');

assert(api.includes('lookupPostExtendMinutes'), 'api looks up publisher minutes');
assert(api.includes('EXTEND_MINUTES_DEFAULT'), 'api default minutes constant');
assert(!/\bEXTEND_MINUTES\b/.test(api.replace(/EXTEND_MINUTES_DEFAULT/g, '').replace(/EXTEND_MINUTES_MIN/g, '').replace(/EXTEND_MINUTES_MAX/g, '')), 'no stale EXTEND_MINUTES bare name');
assert(api.includes('clampExtendMinutes'), 'api clamps minutes');
assert(api.includes('cooldown_board') || api.includes('cooldown_check_skip'), 'api soft-fails cooldown board');
assert(api.includes('You can extend again in '), 'api English cooldown');
assert(api.includes('minutes_added'), 'api returns minutes_added');

assert(html.includes("id:'tic_tac_toe'"), 'Tic-Tac-Toe in registry');
assert(html.includes("id:'roulette'") && html.includes("id:'dice'"), 'Roulette + Dice in registry');
assert(html.includes("status:'disabled'") && html.includes("id:'word_challenge'"), 'Word Scramble disabled in registry');
assert(!html.includes("id:'memory'"), 'memory game removed');
assert(!html.includes("id:'reaction'"), 'reaction game removed');
assert(!html.includes("id:'typing'"), 'typing game removed');
assert(!html.includes("id:'sequence'"), 'sequence game removed');
assert(html.includes("name:'TRIKI'") || html.includes('TIC-TAC-TOE') || html.includes('>TRIKI<'), 'Triki / Tic-Tac-Toe label');
assert(html.includes("name:'DADOS'") || html.includes('EXPOSURE DICE'), 'Dados / Exposure Dice label');
assert(html.includes('backFromDiceGame'), 'dice back returns to games');
assert(html.includes("__gamesToolReturn='challenges'"), 'roulette/dice remember games hub');
assert(html.includes('ROULETTE · DICE · TRIKI') || html.includes('TRIKI · DADOS · RUIN ROULETTE') || html.includes('RUIN ROULETTE · EXPOSURE DICE · TIC-TAC-TOE') || html.includes('RUIN ROULETTE · EXPOSURE DICE · TRIKI'), 'promo lists three games');
assert(html.includes("allowedGames={roulette:1,dice:1,tic_tac_toe:1}"), 'hub filters to three games');
assert(htmlOnly.includes('id="btn-open-games"'), 'legacy Feed Games hook retained');
assert(htmlOnly.includes('id="btn-explore-games"'), 'Explore Games entry card');
assert(!htmlOnly.includes('id="btn-explore-roulette"') && !htmlOnly.includes('id="btn-explore-dice"'), 'Explore PLAY chips moved into Games hub');
assert(html.includes('rs-games-stack') && html.includes('data-game-panel'), 'Games hub vertical stack');
assert(html.includes("data-open-game=") && html.includes('>PLAY<'), 'each game has PLAY');
assert(!/id="btn-open-roulette"/.test(htmlOnly), 'Ruin Roulette no longer a standalone Feed card');

console.log('\nExtend + Games checks passed');
