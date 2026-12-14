-- Public IA Generador — templates registry + generation audit.
-- Safe to run multiple times in Supabase SQL Editor.
-- Client ships with /assets/public-ia/templates.json as the default catalog;
-- this table lets you add/disable templates without redeploying app code.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ─── public_ia_templates ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.public_ia_templates (
  id text PRIMARY KEY,
  name text NOT NULL,
  image_url text NOT NULL,
  width integer NOT NULL CHECK (width > 0),
  height integer NOT NULL CHECK (height > 0),
  slot_x integer NOT NULL CHECK (slot_x >= 0),
  slot_y integer NOT NULL CHECK (slot_y >= 0),
  slot_w integer NOT NULL CHECK (slot_w > 0),
  slot_h integer NOT NULL CHECK (slot_h > 0),
  aspect text NOT NULL DEFAULT '3:4',
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS public_ia_templates_active_sort_idx
  ON public.public_ia_templates (active, sort_order, id);

COMMENT ON TABLE public.public_ia_templates IS
  'Public IA Generador backdrop templates. slot_* is the green chroma rectangle in source pixels.';

-- Seed the six launch templates (idempotent upsert).
INSERT INTO public.public_ia_templates
  (id, name, image_url, width, height, slot_x, slot_y, slot_w, slot_h, aspect, active, sort_order)
VALUES
  ('street-crowd-1', 'Street Crowd', '/assets/public-ia/street-crowd-1.jpg', 1086, 1448, 664, 438, 164, 278, '3:4', true, 1),
  ('street-friends-1', 'Street Friends', '/assets/public-ia/street-friends-1.jpg', 1086, 1448, 650, 459, 170, 287, '3:4', true, 2),
  ('plaza-women-1', 'Plaza Laughs', '/assets/public-ia/plaza-women-1.jpg', 864, 1152, 492, 335, 130, 282, '3:4', true, 3),
  ('sidewalk-group-1', 'Sidewalk Group', '/assets/public-ia/sidewalk-group-1.jpg', 1086, 1448, 748, 341, 212, 316, '3:4', true, 4),
  ('papeleria-group-1', 'Papelería Street', '/assets/public-ia/papeleria-group-1.jpg', 1086, 1448, 703, 237, 257, 407, '3:4', true, 5),
  ('trees-group-1', 'Tree Line', '/assets/public-ia/trees-group-1.jpg', 1086, 1448, 730, 218, 276, 446, '3:4', true, 6)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  image_url = EXCLUDED.image_url,
  width = EXCLUDED.width,
  height = EXCLUDED.height,
  slot_x = EXCLUDED.slot_x,
  slot_y = EXCLUDED.slot_y,
  slot_w = EXCLUDED.slot_w,
  slot_h = EXCLUDED.slot_h,
  aspect = EXCLUDED.aspect,
  active = EXCLUDED.active,
  sort_order = EXCLUDED.sort_order,
  updated_at = now();

-- ─── public_ia_generations ───────────────────────────────────────────────────
-- Optional audit of generated compositions (links to posts when published).
CREATE TABLE IF NOT EXISTS public.public_ia_generations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  username text,
  template_id text REFERENCES public.public_ia_templates(id) ON DELETE SET NULL,
  post_id bigint,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS public_ia_generations_user_created_idx
  ON public.public_ia_generations (username, created_at DESC);
CREATE INDEX IF NOT EXISTS public_ia_generations_post_idx
  ON public.public_ia_generations (post_id)
  WHERE post_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS public_ia_generations_template_idx
  ON public.public_ia_generations (template_id, created_at DESC);

COMMENT ON TABLE public.public_ia_generations IS
  'Audit trail for Public IA compositions. post_id set when user publishes to the feed.';

-- Site-wide duration config for Public IA posts (minutes). 0 = permanent (Wall-style).
-- Reuses app client constant PUBLIC_IA_DURATION_MIN; this row is optional server source of truth.
CREATE TABLE IF NOT EXISTS public.app_feature_config (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_feature_config (key, value)
VALUES (
  'public_ia',
  jsonb_build_object(
    'duration_min', 1440,
    'watermark', 'www.ruinexpose.com',
    'watermark_color', '#FF7A00',
    'max_upload_bytes', 12000000,
    'allowed_mime', jsonb_build_array('image/jpeg','image/jpg','image/png','image/webp')
  )
)
ON CONFLICT (key) DO NOTHING;

-- ─── RLS ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.public_ia_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.public_ia_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_feature_config ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  CREATE POLICY public_ia_templates_select_active ON public.public_ia_templates
    FOR SELECT TO anon, authenticated
    USING (active = true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY public_ia_generations_select_own ON public.public_ia_generations
    FOR SELECT TO authenticated
    USING (
      user_id = auth.uid()
      OR lower(coalesce(username,'')) = lower(coalesce(auth.jwt()->>'username',''))
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY public_ia_generations_insert_auth ON public.public_ia_generations
    FOR INSERT TO authenticated
    WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY public_ia_generations_insert_anon ON public.public_ia_generations
    FOR INSERT TO anon
    WITH CHECK (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE POLICY app_feature_config_select ON public.app_feature_config
    FOR SELECT TO anon, authenticated
    USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
