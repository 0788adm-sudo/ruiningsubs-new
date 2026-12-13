/**
 * Cloudflare TURN credential helpers (typed).
 * Runtime for Vercel lives in api/randomcam-turn.js — keep logic in sync.
 */

import type { TurnCredentialsResponse } from './types';

export const STUN_FALLBACK: RTCIceServer[] = [
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.l.google.com:19302' },
];

export async function fetchCloudflareIceServers(opts: {
  keyId: string;
  apiToken: string;
  ttl?: number;
}): Promise<RTCIceServer[]> {
  const ttl = Math.max(60, Math.min(86400, opts.ttl || 3600));
  const endpoint = `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(opts.keyId)}/credentials/generate-ice-servers`;
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${opts.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ttl }),
    cache: 'no-store',
  });
  const data = (await r.json().catch(() => ({}))) as TurnCredentialsResponse & { error?: string };
  if (!r.ok || !Array.isArray(data.iceServers) || !data.iceServers.length) {
    throw new Error(data.error || `cloudflare_turn_http_${r.status}`);
  }
  return data.iceServers;
}
