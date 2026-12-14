-- Public IA Generador — add 3 new templates (batch 2).
-- Safe to run multiple times. App also reads assets/public-ia/templates.json.

INSERT INTO public.public_ia_templates
  (id, name, image_url, width, height, slot_x, slot_y, slot_w, slot_h, aspect, active, sort_order)
VALUES
  ('sidewalk-crew-1', 'Sidewalk Crew', '/assets/public-ia/sidewalk-crew-1.jpg', 1086, 1448, 657, 116, 314, 528, '3:4', true, 7),
  ('plaza-women-2', 'Plaza Women 2', '/assets/public-ia/plaza-women-2.jpg', 1086, 1448, 722, 169, 295, 491, '3:4', true, 8),
  ('urban-street-1', 'Urban Street', '/assets/public-ia/urban-street-1.jpg', 1086, 1448, 633, 167, 259, 492, '3:4', true, 9)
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
