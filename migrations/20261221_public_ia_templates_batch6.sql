-- Public IA Generador — add 8 restroom/lounge templates as gallery slots 1–8.
-- Safe to run multiple times. App also reads assets/public-ia/templates.json.

INSERT INTO public.public_ia_templates
  (id, name, image_url, width, height, slot_x, slot_y, slot_w, slot_h, aspect, active, sort_order)
VALUES
  ('restroom-guys-point-1', 'Restroom Guys Point', '/assets/public-ia/restroom-guys-point-1.jpg', 1086, 1448, 467, 96, 459, 742, '3:4', true, 1),
  ('restroom-sinks-1', 'Restroom Sinks', '/assets/public-ia/restroom-sinks-1.jpg', 1086, 1448, 593, 38, 480, 736, '3:4', true, 2),
  ('restroom-crew-1', 'Restroom Crew', '/assets/public-ia/restroom-crew-1.jpg', 1086, 1448, 600, 38, 435, 649, '3:4', true, 3),
  ('restroom-laughs-1', 'Restroom Laughs', '/assets/public-ia/restroom-laughs-1.jpg', 1086, 1448, 427, 57, 479, 656, '3:4', true, 4),
  ('restroom-women-1', 'Restroom Women', '/assets/public-ia/restroom-women-1.jpg', 1086, 1448, 568, 83, 499, 664, '3:4', true, 5),
  ('lounge-board-1', 'Lounge Board', '/assets/public-ia/lounge-board-1.jpg', 1086, 1448, 537, 186, 485, 684, '3:4', true, 6),
  ('restroom-girl-point-1', 'Restroom Girl Point', '/assets/public-ia/restroom-girl-point-1.jpg', 1086, 1448, 435, 72, 599, 750, '3:4', true, 7),
  ('restroom-group-1', 'Restroom Group', '/assets/public-ia/restroom-group-1.jpg', 1086, 1448, 436, 163, 386, 539, '3:4', true, 8),
  ('alley-crew-1', 'Alley Crew', '/assets/public-ia/alley-crew-1.jpg', 1086, 1448, 606, 69, 358, 605, '3:4', true, 9),
  ('club-night-1', 'Club Night', '/assets/public-ia/club-night-1.jpg', 1086, 1448, 611, 201, 276, 474, '3:4', true, 10),
  ('gym-crew-1', 'Gym Crew', '/assets/public-ia/gym-crew-1.jpg', 1086, 1448, 686, 141, 334, 517, '3:4', true, 11),
  ('rooftop-crew-1', 'Rooftop Crew', '/assets/public-ia/rooftop-crew-1.jpg', 1086, 1448, 428, 571, 308, 452, '3:4', true, 12),
  ('court-crew-1', 'Court Crew', '/assets/public-ia/court-crew-1.jpg', 1086, 1448, 557, 440, 350, 480, '3:4', true, 13),
  ('night-street-girls-1', 'Night Street Girls', '/assets/public-ia/night-street-girls-1.jpg', 1086, 1448, 470, 581, 349, 482, '3:4', true, 14),
  ('plaza-crew-1', 'Plaza Crew', '/assets/public-ia/plaza-crew-1.jpg', 1086, 1448, 470, 376, 396, 541, '3:4', true, 15),
  ('street-crowd-1', 'Street Crowd', '/assets/public-ia/street-crowd-1.jpg', 1086, 1448, 664, 438, 164, 278, '3:4', true, 16),
  ('night-guys-point-1', 'Night Guys Point', '/assets/public-ia/night-guys-point-1.jpg', 1086, 1448, 425, 589, 317, 417, '3:4', true, 17),
  ('street-friends-1', 'Street Friends', '/assets/public-ia/street-friends-1.jpg', 1086, 1448, 650, 459, 170, 287, '3:4', true, 18),
  ('rooftop-girls-1', 'Rooftop Girls', '/assets/public-ia/rooftop-girls-1.jpg', 1086, 1448, 431, 619, 285, 373, '3:4', true, 19),
  ('plaza-women-1', 'Plaza Laughs', '/assets/public-ia/plaza-women-1.jpg', 864, 1152, 492, 335, 130, 282, '3:4', true, 20),
  ('club-entrance-1', 'Club Entrance', '/assets/public-ia/club-entrance-1.jpg', 1086, 1448, 280, 610, 403, 514, '3:4', true, 21),
  ('sidewalk-group-1', 'Sidewalk Group', '/assets/public-ia/sidewalk-group-1.jpg', 1086, 1448, 748, 341, 212, 316, '3:4', true, 22),
  ('disco-party-1', 'Disco Party', '/assets/public-ia/disco-party-1.jpg', 1086, 1448, 357, 673, 453, 544, '3:4', true, 23),
  ('papeleria-group-1', 'Papelería Street', '/assets/public-ia/papeleria-group-1.jpg', 1086, 1448, 703, 237, 257, 407, '3:4', true, 24),
  ('club-guys-1', 'Club Guys', '/assets/public-ia/club-guys-1.jpg', 1086, 1448, 367, 596, 388, 535, '3:4', true, 25),
  ('trees-group-1', 'Tree Line', '/assets/public-ia/trees-group-1.jpg', 1086, 1448, 730, 218, 276, 446, '3:4', true, 26),
  ('lounge-women-1', 'Lounge Women', '/assets/public-ia/lounge-women-1.jpg', 1086, 1448, 547, 215, 296, 468, '3:4', true, 27),
  ('sidewalk-crew-1', 'Sidewalk Crew', '/assets/public-ia/sidewalk-crew-1.jpg', 1086, 1448, 657, 116, 314, 528, '3:4', true, 28),
  ('plaza-women-2', 'Plaza Women 2', '/assets/public-ia/plaza-women-2.jpg', 1086, 1448, 722, 169, 295, 491, '3:4', true, 29),
  ('urban-street-1', 'Urban Street', '/assets/public-ia/urban-street-1.jpg', 1086, 1448, 633, 167, 259, 492, '3:4', true, 30)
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
