-- Durable IP deny list for anonymous abuse (blackmail publishers, etc.).
-- Enforced at Vercel Edge (middleware) + /api/publish-audit stamp/check.
-- Safe to run multiple times.

CREATE TABLE IF NOT EXISTS public.ip_bans (
  ip text PRIMARY KEY,
  banned boolean NOT NULL DEFAULT true,
  reason text NOT NULL DEFAULT '',
  banned_by text NOT NULL DEFAULT 'admin',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ip_bans_banned_idx
  ON public.ip_bans (banned, updated_at DESC)
  WHERE banned = true;

COMMENT ON TABLE public.ip_bans IS
  'Visitor IPs denied site-wide (Access Denied). Prefer admin /api/publish-audit ban_ip.';

ALTER TABLE public.ip_bans ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  CREATE POLICY ip_bans_select_anon
    ON public.ip_bans
    FOR SELECT
    TO anon, authenticated
    USING (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY ip_bans_insert_anon
    ON public.ip_bans
    FOR INSERT
    TO anon, authenticated
    WITH CHECK (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE POLICY ip_bans_update_anon
    ON public.ip_bans
    FOR UPDATE
    TO anon, authenticated
    USING (true)
    WITH CHECK (true);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- Seed: NG IPv6 from anon blackmail lineage (posts #151099 → #159419/#159980/#160311).
INSERT INTO public.ip_bans (ip, banned, reason, banned_by)
VALUES (
  '2c0f:f5c0:b00:3087:5c38:f1ff:fe32:123a',
  true,
  'anon_amwjk3jpmjcjhel8c78wmbcpv blackmail/expose spam',
  'seed'
)
ON CONFLICT (ip) DO UPDATE
SET banned = true,
    reason = EXCLUDED.reason,
    updated_at = now();

-- Seed: NG IPv4 from anon_amxcaeam86yqj7al5 / Masterdominance (#160111/#160378/#165280).
INSERT INTO public.ip_bans (ip, banned, reason, banned_by)
VALUES (
  '102.89.83.180',
  true,
  'permanent ban anon_amxcaeam86yqj7al5 / Masterdominance NG',
  'seed'
)
ON CONFLICT (ip) DO UPDATE
SET banned = true,
    reason = EXCLUDED.reason,
    updated_at = now();

-- Seed: NG IPv6 from anon_amxfzigkxuntzitht (#170763).
INSERT INTO public.ip_bans (ip, banned, reason, banned_by)
VALUES (
  '2c0f:f5c0:b24:35d1:1cbd:26ff:fe9a:c37d',
  true,
  'permanent ban anon_amxfzigkxuntzitht NG post 170763',
  'seed'
)
ON CONFLICT (ip) DO UPDATE
SET banned = true,
    reason = EXCLUDED.reason,
    updated_at = now();

-- Seed: NG IPv4 from anon_amwjk3jpmjcjhel8c78wmbcpv (#170764).
INSERT INTO public.ip_bans (ip, banned, reason, banned_by)
VALUES (
  '197.211.59.200',
  true,
  'permanent ban anon_amwjk3jpmjcjhel8c78wmbcpv NG post 170764',
  'seed'
)
ON CONFLICT (ip) DO UPDATE
SET banned = true,
    reason = EXCLUDED.reason,
    updated_at = now();

-- Seed: US VPN IPv4 from Masterdominance / anon_amxcaeam86yqj7al5 (#208687).
INSERT INTO public.ip_bans (ip, banned, reason, banned_by)
VALUES (
  '104.234.53.129',
  true,
  'permanent ban Masterdominance/anon_amxcaeam86yqj7al5 post 208687 US VPN',
  'seed'
)
ON CONFLICT (ip) DO UPDATE
SET banned = true,
    reason = EXCLUDED.reason,
    updated_at = now();

-- Seed: Masterdominance profiles.ip_address companion to #208687.
INSERT INTO public.ip_bans (ip, banned, reason, banned_by)
VALUES (
  '104.234.53.104',
  true,
  'permanent ban Masterdominance profile IP companion to post 208687',
  'seed'
)
ON CONFLICT (ip) DO UPDATE
SET banned = true,
    reason = EXCLUDED.reason,
    updated_at = now();
