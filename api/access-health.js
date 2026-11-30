/**
 * Public accessibility / infrastructure health probe.
 * Does not expose secrets. Used to distinguish CDN / Supabase / Cloudflare Worker
 * failures without opening the Cloudflare dashboard.
 *
 * GET /api/access-health
 */
const CF_API = process.env.CF_API || 'https://ruiningsubs-api.0788adm.workers.dev';
const SUPABASE_URL = process.env.SUPABASE_URL || 'https://snlpdolzhzcbbdyxqlnb.supabase.co';
const SUPABASE_ANON =
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNubHBkb2x6aHpjYmJkeXhxbG5iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1NTg0OTYsImV4cCI6MjEwMjEzNDQ5Nn0.sWbn1sLgG6vi6wzKxpW5-1Td47awaxhwA-4ixKXZN-E';

function withTimeout(ms, promise) {
  return new Promise(function (resolve) {
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      resolve({ ok: false, error: 'timeout', ms: ms });
    }, ms);
    promise
      .then(function (v) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(v);
      })
      .catch(function (err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ ok: false, error: String((err && err.message) || err || 'error') });
      });
  });
}

async function probe(url, opts, ms) {
  var started = Date.now();
  return withTimeout(
    ms,
    fetch(url, opts).then(async function (r) {
      var text = '';
      try {
        text = await r.text();
      } catch (e) {}
      return {
        ok: r.ok,
        status: r.status,
        ms: Date.now() - started,
        body: String(text || '').slice(0, 120)
      };
    })
  );
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'method_not_allowed' });
    return;
  }

  var site = process.env.SITE_URL || 'https://www.ruinexpose.com';
  var [html, build, cfHealth, cfFeed, sbPosts] = await Promise.all([
    probe(site + '/', { method: 'GET', headers: { Accept: 'text/html' }, cache: 'no-store' }, 5000),
    probe(site + '/build.json', { headers: { Accept: 'application/json' }, cache: 'no-store' }, 4000),
    probe(CF_API + '/health', { headers: { Origin: site }, cache: 'no-store' }, 2500),
    probe(CF_API + '/feed?limit=1', { headers: { Origin: site }, cache: 'no-store' }, 2500),
    probe(
      SUPABASE_URL + '/rest/v1/posts?select=id&limit=1',
      {
        headers: {
          apikey: SUPABASE_ANON,
          Authorization: 'Bearer ' + SUPABASE_ANON,
          Accept: 'application/json'
        },
        cache: 'no-store'
      },
      5000
    )
  ]);

  var cfSlow = !!(cfHealth && (cfHealth.error === 'timeout' || (cfHealth.ms != null && cfHealth.ms > 2000)));
  var cfOk = !!(cfHealth && cfHealth.ok && !cfSlow);
  var sbOk = !!(sbPosts && sbPosts.ok);
  var siteOk = !!(html && html.ok);
  var verdict = 'ok';
  if (!siteOk) verdict = 'site_unreachable';
  else if (!sbOk && !cfOk) verdict = 'backends_down';
  else if (!sbOk) verdict = 'supabase_degraded';
  else if (!cfOk) verdict = 'cloudflare_worker_degraded';

  res.status(200).json({
    ok: siteOk && sbOk,
    verdict: verdict,
    checked_at: new Date().toISOString(),
    site: { html: html, build: build },
    cloudflare_worker: {
      health: cfHealth,
      feed: cfFeed,
      degraded: !cfOk,
      note:
        'Empty /feed with HTTP 200 is expected — live posts are served from Supabase. Degraded means /health stall or 5xx.'
    },
    supabase: { posts: sbPosts },
    guidance: {
      france_geo_block: 'Not indicated when site.html.ok — CDG/ARN/IAD PoPs serve the same origin.',
      vpn_irrelevant:
        'If VPN from multiple countries still fails but /api/access-health is ok, failure is client-side (SW/session), not IP geo.',
      worker_fix: 'See workers/WORKER_LATENCY_PATCH.md — /health and 404s must return in <200ms without D1.'
    }
  });
};
