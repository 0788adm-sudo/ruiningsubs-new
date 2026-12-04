/**
 * Cloudflare Worker Cron Trigger — permanent Story expiry purge.
 *
 * Deploy alongside the existing ruiningsubs-api Worker (or as a thin cron Worker).
 * Calls the Vercel `/api/stories-purge` endpoint so Supabase deletes + R2 cleanup
 * reuse the same Node helpers (lib/stories.js).
 *
 * wrangler.toml excerpt:
 *
 *   [triggers]
 *   crons = ["*/10 * * * *"]
 *
 *   [vars]
 *   PURGE_URL = "https://www.ruinexpose.com/api/stories-purge"
 *
 *   # Secret (wrangler secret put CRON_SECRET):
 *   # CRON_SECRET = same value as Vercel CRON_SECRET / STORIES_PURGE_SECRET
 *
 * Safety:
 * - Only Stories tagged __story__ (or native stories table) with expires_at <= now
 * - Skips media keys still referenced by other posts
 * - Does not touch Goontok / normal Print posts
 */
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runPurge(env, event));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/cron/stories-purge' || url.pathname === '/stories/purge') {
      const auth = String(request.headers.get('Authorization') || '');
      const secret = String(env.CRON_SECRET || '');
      if (secret && auth !== 'Bearer ' + secret) {
        return json({ ok: false, error: 'unauthorized' }, 401);
      }
      const result = await runPurge(env, { cron: 'manual' });
      return json(result, result && result.ok === false ? 500 : 200);
    }
    return json({ ok: true, service: 'stories-expire-cron' }, 200);
  }
};

async function runPurge(env, event) {
  const purgeUrl = String(env.PURGE_URL || 'https://www.ruinexpose.com/api/stories-purge').replace(
    /\/$/,
    ''
  );
  const secret = String(env.CRON_SECRET || env.STORIES_PURGE_SECRET || '');
  const limit = Number(env.PURGE_LIMIT || 100) || 100;
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  };
  if (secret) {
    headers.Authorization = 'Bearer ' + secret;
    headers['x-cron-secret'] = secret;
  }
  try {
    const r = await fetch(purgeUrl + '?limit=' + encodeURIComponent(String(limit)), {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        action: 'stories_purge_expired',
        limit: limit,
        source: 'cf_cron',
        cron: (event && event.cron) || 'scheduled'
      })
    });
    const text = await r.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = { raw: String(text).slice(0, 300) };
    }
    return {
      ok: r.ok && !(data && data.ok === false),
      status: r.status,
      scheduled_at: (event && event.scheduledTime) || Date.now(),
      result: data
    };
  } catch (e) {
    return {
      ok: false,
      error: 'purge_request_failed',
      detail: String(e && e.message ? e.message : e).slice(0, 240)
    };
  }
}

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*'
    }
  });
}
