-- 06: sample map locations and gallery photos for the 4 [Sample] projects (Phase 3).
-- Run once. Replace with real coordinates/photos from the admin portal later.
-- Photos are placeholder images from picsum.photos (fixed photo ids: buildings, cities, coast).
update public.projects set latitude = 30.0288, longitude = 31.4711,
  cover_image_url = 'https://picsum.photos/id/1031/1600/1000',
  gallery = '["https://picsum.photos/id/1048/1600/1000","https://picsum.photos/id/1076/1600/1000","https://picsum.photos/id/1081/1600/1000","https://picsum.photos/id/1078/1600/1000","https://picsum.photos/id/221/1600/1000","https://picsum.photos/id/214/1600/1000"]'::jsonb
  where slug = 'sample-project-1';
update public.projects set latitude = 31.2350, longitude = 27.8620,
  cover_image_url = 'https://picsum.photos/id/162/1600/1000',
  gallery = '["https://picsum.photos/id/49/1600/1000","https://picsum.photos/id/164/1600/1000","https://picsum.photos/id/188/1600/1000","https://picsum.photos/id/417/1600/1000"]'::jsonb
  where slug = 'sample-project-2';
update public.projects set latitude = 30.0196, longitude = 31.7500,
  cover_image_url = 'https://picsum.photos/id/1067/1600/1000',
  gallery = '["https://picsum.photos/id/238/1600/1000","https://picsum.photos/id/1029/1600/1000"]'::jsonb
  where slug = 'sample-project-3';
-- sample-project-4 deliberately has no location, to prove projects without one are left off the map.
update public.projects set
  cover_image_url = 'https://picsum.photos/id/193/1600/1000',
  gallery = '["https://picsum.photos/id/142/1600/1000","https://picsum.photos/id/122/1600/1000","https://picsum.photos/id/308/1600/1000"]'::jsonb
  where slug = 'sample-project-4';
