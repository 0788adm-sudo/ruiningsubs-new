/** Shared RandomCam / Omegle-room types (Vercel + Supabase). */

export type RandomCamMatchStatus = 'active' | 'ended';

export interface ActiveMatch {
  id: string;
  user_a: string;
  user_b: string;
  username_a: string;
  username_b: string;
  initiator: string;
  status: RandomCamMatchStatus;
  offer_sdp: string | null;
  answer_sdp: string | null;
  ice_a: RTCIceCandidateInit[];
  ice_b: RTCIceCandidateInit[];
  created_at: string;
  ended_at: string | null;
  ended_by: string | null;
}

export interface RandomCamJoinResult {
  ok: boolean;
  matched: boolean;
  waiting?: boolean;
  match?: ActiveMatch;
}

export interface TurnCredentialsResponse {
  ok: boolean;
  iceServers: RTCIceServer[];
  ttl?: number;
  provider?: 'cloudflare' | 'stun-fallback';
  error?: string;
}

export interface RandomCamReportBody {
  matchId: string;
  reportedUser: string;
  reason?: string;
}
