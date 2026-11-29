-- Emergency moderation purge record for @Sub3063
-- (anonymous_user_id amwywnn3ojr3t623r82 → username anon_amwywnn3ojr3t623r82).
-- Content rows were removed by scripts/purge-user-sub3063.js on 2026-11-29.
-- This migration is idempotent documentation + tombstone enforcement for DBs
-- that still hold residual rows. Does NOT touch other accounts or payment tables.

-- 1) Suspend / tombstone profiles (username reserved; cannot republish as active)
UPDATE public.profiles
SET status = 'suspended',
    banned = true,
    suspended = true,
    avatar_url = null,
    xp = 0,
    bio = '[suspended — emergency moderation]',
    updated_at = now()
WHERE lower(username) IN ('anon_amwywnn3ojr3t623r82', 'sub3063');

INSERT INTO public.profiles (username, status, banned, suspended, avatar_url, xp, bio, updated_at)
SELECT v.username, 'suspended', true, true, null, 0, '[suspended — emergency moderation]', now()
FROM (VALUES ('anon_amwywnn3ojr3t623r82'), ('Sub3063')) AS v(username)
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles p WHERE lower(p.username) = lower(v.username)
);

-- 2) Drop any remaining posts under this anon identity only
DELETE FROM public.posts
WHERE lower(username) = 'anon_amwywnn3ojr3t623r82'
   OR (tags @> ARRAY['anon_id:amwywnn3ojr3t623r82']::text[]);

-- 3) Soft-delete native stories when the table exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'stories'
  ) THEN
    UPDATE public.stories
    SET deleted_at = COALESCE(deleted_at, now()),
        deleted_by = COALESCE(deleted_by, 'admin:emergency_purge_sub3063')
    WHERE anon_id = 'amwywnn3ojr3t623r82'
       OR lower(username) = 'anon_amwywnn3ojr3t623r82';
  END IF;
END $$;

-- Evidence (publication IDs removed 2026-11-29):
-- 4279, 4282, 4286, 4296, 4388, 4389, 4405, 4436, 4437
-- Media keys still require manual R2 delete (Worker DELETE handler undeployed / no admin token):
-- 1795779537699-51b140ef-bb1a-4977-b678-f0b9c48a9d0c.jpg
-- 1795784563714-b941a7ac-f128-4621-9610-4770bf395c8f.jpg
-- 1795788775933-17fea3f8-514e-4da7-9f9c-7de70fdf2d7d.jpg
-- 1795811586568-1b2a7ec3-68ec-46b7-8098-65c8f0b34370.jpg
-- 1795849215352-619c381e-625e-4674-839c-046d5891e960.jpg
-- 1795854019651-21967c12-d29f-49c7-ad29-804c43843b29.jpg
-- 1795880034517-f092f371-1556-4212-8b58-1c09abd50ff8.jpg
-- 1795933407648-a2c96aaa-27d0-4f4a-8240-235e237c58f6.jpg
-- 1795933734789-b2431b37-c696-4f5d-8f49-e42e85242d50.jpg
