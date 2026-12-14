-- Public IA Generador — add 7 nightlife templates in varied gallery slots.
-- Also reorders full catalog so Club Night + Rooftop Crew stay first.
-- Safe to run multiple times. App also reads assets/public-ia/templates.json.

INSERT INTO public.public_ia_templates
  (id, name, image_url, width, height, slot_x, slot_y, slot_w, slot_h, aspect, active, sort_order)
VALUES
  ('club-night-1', 'Club Night', '/assets/public-ia/club-night-1.jpg', 1086, 1448, 611, 201, 276, 474, '3:4', true, 1),
  ('rooftop-crew-1', 'Rooftop Crew', '/assets/public-ia/rooftop-crew-1.jpg', 1086, 1448, 428, 571, 308, 452, '3:4', true, 2),
  ('night-street-girls-1', 'Night Street Girls', '/assets/public-ia/night-street-girls-1.jpg', 1086, 1448, 470, 581, 349, 482, '3:4', true, 3),
  ('street-crowd-1', 'Street Crowd', '/assets/public-ia/street-crowd-1.jpg', 1086, 1448, 664, 438, 164, 278, '3:4', true, 4),
  ('night-guys-point-1', 'Night Guys Point', '/assets/public-ia/night-guys-point-1.jpg', 1086, 1448, 425, 589, 317, 417, '3:4', true, 5),
  ('street-friends-1', 'Street Friends', '/assets/public-ia/street-friends-1.jpg', 1086, 1448, 650, 459, 170, 287, '3:4', true, 6),
  ('rooftop-girls-1', 'Rooftop Girls', '/assets/public-ia/rooftop-girls-1.jpg', 1086, 1448, 431, 619, 285, 373, '3:4', true, 7),
  ('plaza-women-1', 'Plaza Laughs', '/assets/public-ia/plaza-women-1.jpg', 864, 1152, 492, 335, 130, 282, '3:4', true, 8),
  ('club-entrance-1', 'Club Entrance', '/assets/public-ia/club-entrance-1.jpg', 1086, 1448, 280, 610, 403, 514, '3:4', true, 9),
  ('sidewalk-group-1', 'Sidewalk Group', '/assets/public-ia/sidewalk-group-1.jpg', 1086, 1448, 748, 341, 212, 316, '3:4', true, 10),
  ('disco-party-1', 'Disco Party', '/assets/public-ia/disco-party-1.jpg', 1086, 1448, 357, 673, 453, 544, '3:4', true, 11),
  ('papeleria-group-1', 'Papelería Street', '/assets/public-ia/papeleria-group-1.jpg', 1086, 1448, 703, 237, 257, 407, '3:4', true, 12),
  ('club-guys-1', 'Club Guys', '/assets/public-ia/club-guys-1.jpg', 1086, 1448, 367, 596, 388, 535, '3:4', true, 13),
  ('trees-group-1', 'Tree Line', '/assets/public-ia/trees-group-1.jpg', 1086, 1448, 730, 218, 276, 446, '3:4', true, 14),
  ('lounge-women-1', 'Lounge Women', '/assets/public-ia/lounge-women-1.jpg', 1086, 1448, 547, 215, 296, 468, '3:4', true, 15),
  ('sidewalk-crew-1', 'Sidewalk Crew', '/assets/public-ia/sidewalk-crew-1.jpg', 1086, 1448, 657, 116, 314, 528, '3:4', true, 16),
  ('plaza-women-2', 'Plaza Women 2', '/assets/public-ia/plaza-women-2.jpg', 1086, 1448, 722, 169, 295, 491, '3:4', true, 17),
  ('urban-street-1', 'Urban Street', '/assets/public-ia/urban-street-1.jpg', 1086, 1448, 633, 167, 259, 492, '3:4', true, 18)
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
