-- Public IA Generador — add Club Night + Rooftop Crew as gallery slots 1–2.
-- Safe to run multiple times. App also reads assets/public-ia/templates.json.

INSERT INTO public.public_ia_templates
  (id, name, image_url, width, height, slot_x, slot_y, slot_w, slot_h, aspect, active, sort_order)
VALUES
  ('club-night-1', 'Club Night', '/assets/public-ia/club-night-1.jpg', 1086, 1448, 611, 201, 276, 474, '3:4', true, 1),
  ('rooftop-crew-1', 'Rooftop Crew', '/assets/public-ia/rooftop-crew-1.jpg', 1086, 1448, 428, 571, 308, 452, '3:4', true, 2)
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

-- Shift existing templates down so the two new ones stay first.
UPDATE public.public_ia_templates SET sort_order = 3, updated_at = now() WHERE id = 'street-crowd-1';
UPDATE public.public_ia_templates SET sort_order = 4, updated_at = now() WHERE id = 'street-friends-1';
UPDATE public.public_ia_templates SET sort_order = 5, updated_at = now() WHERE id = 'plaza-women-1';
UPDATE public.public_ia_templates SET sort_order = 6, updated_at = now() WHERE id = 'sidewalk-group-1';
UPDATE public.public_ia_templates SET sort_order = 7, updated_at = now() WHERE id = 'papeleria-group-1';
UPDATE public.public_ia_templates SET sort_order = 8, updated_at = now() WHERE id = 'trees-group-1';
UPDATE public.public_ia_templates SET sort_order = 9, updated_at = now() WHERE id = 'sidewalk-crew-1';
UPDATE public.public_ia_templates SET sort_order = 10, updated_at = now() WHERE id = 'plaza-women-2';
UPDATE public.public_ia_templates SET sort_order = 11, updated_at = now() WHERE id = 'urban-street-1';
