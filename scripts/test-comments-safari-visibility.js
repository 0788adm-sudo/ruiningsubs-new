#!/usr/bin/env node
'use strict';
/**
 * Comments Safari / cross-browser visibility — regression guards.
 * Root causes covered:
 * 1) Remote comments fetched but never painted into .cmt-list
 * 2) addComment not exported on window (inline onclick / Safari)
 * 3) Silent empty / hung CF fetch without timeout or user feedback
 * 4) Optimistic paint + CF/SB dual write path
 */
var fs = require('fs');
var path = require('path');
var root = path.join(__dirname, '..');
var build = JSON.parse(fs.readFileSync(path.join(root, 'build.json'), 'utf8'));
var appFile = path.join(root, 'app.' + build.build + '.js');
if (!fs.existsSync(appFile)) appFile = path.join(root, 'app.js');
var app = fs.readFileSync(appFile, 'utf8');
var sql = fs.readFileSync(path.join(root, 'migrations/20261210_comments_public_rls.sql'), 'utf8');

function assert(c, m) {
  if (!c) {
    console.error('FAIL:', m);
    process.exit(1);
  }
  console.log('PASS ·', m);
}

assert(app.includes('function paintDetailComments'), 'paintDetailComments helper');
assert(app.includes('function fetchPostCommentsRemote'), 'fetchPostCommentsRemote helper');
assert(app.includes('function bindDetailCommentForm'), 'bindDetailCommentForm helper');
assert(app.includes('window.addComment=addComment'), 'addComment exported on window');
assert(app.includes('class="cmt-list"') || app.includes("className='cmt-list'") || app.includes('className="cmt-list"'), 'cmt-list container');
assert(app.includes('id="cmt-send"') || app.includes("id='cmt-send'"), 'cmt-send button id');
assert(!/cmt-box > div:last-of-type/.test(app), 'removed dead DOM query that never painted');
assert(app.includes("previous code fetched but never updated the DOM") || app.includes('PAINT them'), 'documents paint fix');
assert(app.includes("toast('Write a comment first')"), 'empty comment shows toast');
assert(app.includes("toast('Sending…')") || app.includes("btn.textContent='Sending…'"), 'send shows progress');
assert(app.includes('Comment not posted — network error') || app.includes('sign in again and retry'), 'actionable Safari/network errors');
assert(app.includes("fetchWithTimeout(CF_API+'/posts/'") && app.includes('/comments'), 'comment POST uses timeout');
assert(app.includes(".from('comments').insert"), 'Supabase insert fallback retained');
assert(app.includes("_optimistic") || app.includes("optimisticList"), 'optimistic UI');
assert(app.includes('bindDetailCommentForm(post.id)'), 'detail binds send listeners');
assert(app.includes('enterkeyhint="send"') || app.includes("enterkeyhint='send'"), 'Enter-to-send hint');
assert(
  /function commentCardHtml[\s\S]{0,900}shortDisplayUser/.test(app),
  'comment cards use shortDisplayUser (anon_* → SubN)'
);
assert(
  /function paintDetailComments[\s\S]{0,2500}ensureAnonSubNumbers/.test(app),
  'comment paint resolves anon authors via Sub registry'
);
assert(sql.includes('comments_select_public'), 'RLS public SELECT policy SQL');
assert(sql.includes('comments_insert_public'), 'RLS public INSERT policy SQL');
assert(sql.includes('USING (true)'), 'SELECT allows all viewers');

console.log('\nOK · comments-safari-visibility');
