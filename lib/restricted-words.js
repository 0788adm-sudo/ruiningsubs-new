/**
 * Restricted-word matching for anonymous publications.
 * Case-insensitive; normalizes punctuation / spacing / Unicode.
 * Matches whole words and punctuation-separated variants (e.g. re-share → reshare).
 */
'use strict';

var USER_MESSAGE =
  'Your post contains a restricted term. Please edit your content and try again.';

var DEFAULT_TERMS = [
  { id: 'wanted', term: 'wanted', active: true },
  { id: 'reshare', term: 'reshare', active: true }
];

function normalizeText(input) {
  var s = String(input == null ? '' : input);
  try {
    s = s.normalize('NFKD');
  } catch (e) {}
  s = s.replace(/[\u0300-\u036f]/g, '');
  s = s.toLowerCase();
  // Map common lookalikes / separators to spaces, keep letters+digits as tokens.
  s = s.replace(/[^a-z0-9]+/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

function tokenize(input) {
  var n = normalizeText(input);
  return n ? n.split(' ') : [];
}

function termCompact(term) {
  return tokenize(term).join('');
}

/**
 * True when `text` contains `term` as a complete word or punctuation-separated
 * variant. "unwanted" / "reshared" do not match "wanted" / "reshare".
 */
function textContainsTerm(text, term) {
  var needle = termCompact(term);
  if (!needle) return false;
  var tokens = tokenize(text);
  if (!tokens.length) return false;

  for (var i = 0; i < tokens.length; i++) {
    if (tokens[i] === needle) return true;
    var acc = '';
    for (var j = i; j < tokens.length; j++) {
      acc += tokens[j];
      if (acc === needle) return true;
      if (acc.length >= needle.length) break;
    }
  }
  return false;
}

function collectPublishText(fields) {
  fields = fields || {};
  var parts = [];
  function push(v) {
    if (v == null) return;
    if (Array.isArray(v)) {
      v.forEach(push);
      return;
    }
    if (typeof v === 'object') {
      try {
        parts.push(JSON.stringify(v));
      } catch (e) {
        parts.push(String(v));
      }
      return;
    }
    var s = String(v);
    if (s) parts.push(s);
  }
  push(fields.title);
  push(fields.description);
  push(fields.desc);
  push(fields.text);
  push(fields.content);
  push(fields.body);
  push(fields.caption);
  push(fields.question);
  push(fields.tags);
  push(fields.hashtags);
  push(fields.tag_list);
  // Extra free-form fields sometimes attached to publish payloads.
  push(fields.subtitle);
  push(fields.note);
  push(fields.notes);
  push(fields.message);
  return parts.join(' ');
}

function normalizeTermRecord(raw, idx) {
  var term = normalizeText((raw && (raw.term || raw.word || raw.value || raw.id)) || '');
  term = term.replace(/\s+/g, ''); // store canonical compact form for wanted/reshare
  // Prefer spaced original for multi-word admin entry, but matching uses compact+token runs.
  var display = String((raw && (raw.term || raw.word || raw.value)) || term)
    .trim()
    .toLowerCase()
    .slice(0, 64);
  if (!term) return null;
  var id = String((raw && raw.id) || term || 't' + (idx || 0))
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 48);
  var active = raw && raw.active === false ? false : true;
  return { id: id || term, term: display || term, active: active };
}

function activeTerms(list) {
  var src = Array.isArray(list) && list.length ? list : DEFAULT_TERMS;
  var out = [];
  var seen = {};
  src.forEach(function (raw, i) {
    var rec = normalizeTermRecord(raw, i);
    if (!rec || !rec.active) return;
    var key = termCompact(rec.term);
    if (!key || seen[key]) return;
    seen[key] = 1;
    out.push(rec);
  });
  return out;
}

function findRestrictedMatch(fields, terms) {
  var hay = collectPublishText(fields);
  if (!normalizeText(hay)) return null;
  var list = activeTerms(terms);
  for (var i = 0; i < list.length; i++) {
    if (textContainsTerm(hay, list[i].term)) {
      return { term: list[i].term, id: list[i].id };
    }
  }
  return null;
}

function isAnonymousPublisher(opts) {
  opts = opts || {};
  // Registered only when server verified a real Supabase user JWT.
  // Username from the client is never trusted alone.
  if (opts.authUser && opts.authUser.id) {
    var uname = String(opts.authUser.username || '')
      .replace(/^@/, '')
      .trim()
      .toLowerCase();
    // Edge: JWT somehow bound to an anon_* username — still treat as anonymous.
    if (uname && isAnonymousUsername(uname)) return true;
    return false;
  }
  return true;
}

function isAnonymousUsername(name) {
  name = String(name || '')
    .replace(/^@/, '')
    .trim()
    .toLowerCase();
  return (
    !name ||
    name === 'guest' ||
    name === 'anon' ||
    name.indexOf('anon_') === 0 ||
    name.indexOf('anon:') === 0 ||
    /^anon\d*$/i.test(name) ||
    /^anon_\d+$/i.test(name)
  );
}

function evaluatePublish(fields, terms, opts) {
  opts = opts || {};
  if (!isAnonymousPublisher(opts)) {
    return { ok: true, anonymous: false, blocked: false };
  }
  var hit = findRestrictedMatch(fields, terms);
  if (!hit) {
    return { ok: true, anonymous: true, blocked: false };
  }
  return {
    ok: false,
    anonymous: true,
    blocked: true,
    error: 'restricted_term',
    message: USER_MESSAGE,
    matched_term: hit.term,
    matched_id: hit.id
  };
}

module.exports = {
  USER_MESSAGE: USER_MESSAGE,
  DEFAULT_TERMS: DEFAULT_TERMS,
  normalizeText: normalizeText,
  tokenize: tokenize,
  termCompact: termCompact,
  textContainsTerm: textContainsTerm,
  collectPublishText: collectPublishText,
  normalizeTermRecord: normalizeTermRecord,
  activeTerms: activeTerms,
  findRestrictedMatch: findRestrictedMatch,
  isAnonymousUsername: isAnonymousUsername,
  isAnonymousPublisher: isAnonymousPublisher,
  evaluatePublish: evaluatePublish
};
