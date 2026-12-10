-- =====================================================================
--  OPTIONAL SAMPLE DATA, so the site isn't empty on day one.
--  Run AFTER 01-setup.sql. Everything is clearly marked [Sample] —
--  delete it from the admin portal once real content is in.
-- =====================================================================

insert into public.news_items (text_en, text_ar, sort_order) values
 ('[Sample] New launch in New Cairo — bookings now open', '[مثال] إطلاق جديد في القاهرة الجديدة — الحجز متاح الآن', 1),
 ('[Sample] Extended payment plans on selected projects', '[مثال] خطط سداد ممتدة على مشروعات مختارة', 2),
 ('[Sample] Visit our stand at the next property expo', '[مثال] زوروا جناحنا في معرض العقارات القادم', 3);

insert into public.areas (slug, name_en, name_ar, is_featured, sort_order) values
 ('new-cairo',     'New Cairo',      'القاهرة الجديدة', true, 1),
 ('north-coast',   'North Coast',    'الساحل الشمالي',  true, 2),
 ('new-capital',   'New Capital',    'العاصمة الإدارية', true, 3),
 ('6th-october',   '6th of October', 'السادس من أكتوبر', true, 4),
 ('sheikh-zayed',  'Sheikh Zayed',   'الشيخ زايد',      true, 5),
 ('ain-sokhna',    'Ain Sokhna',     'العين السخنة',    true, 6)
on conflict (slug) do nothing;

insert into public.developers (slug, name_en, name_ar, description_en, description_ar, is_featured, sort_order) values
 ('sample-developer-1', '[Sample] Developer One',   '[مثال] المطور الأول',  'Short description of the developer.', 'وصف مختصر للمطور.', true, 1),
 ('sample-developer-2', '[Sample] Developer Two',   '[مثال] المطور الثاني', 'Short description of the developer.', 'وصف مختصر للمطور.', true, 2),
 ('sample-developer-3', '[Sample] Developer Three', '[مثال] المطور الثالث', 'Short description of the developer.', 'وصف مختصر للمطور.', true, 3)
on conflict (slug) do nothing;

insert into public.projects
 (slug, developer_id, area_id, name_en, name_ar, status, unit_types_en, unit_types_ar,
  description_en, description_ar, price_from, down_payment_pct, installment_years, delivery_year, land_area_acres,
  amenities_en, amenities_ar, nearby_en, nearby_ar, is_featured, sort_order)
select v.slug, d.id, a.id, v.name_en, v.name_ar, v.status, v.types_en, v.types_ar,
       'Project description goes here. Edit it in the admin portal.', 'يكتب وصف المشروع هنا من لوحة التحكم.',
       v.price, v.dp, v.yrs, v.delivery, v.acres,
       E'Clubhouse\nSwimming pools\nLandscaped parks\nGym & spa\n24/7 security',
       E'نادي اجتماعي\nحمامات سباحة\nمساحات خضراء\nجيم وسبا\nأمن على مدار الساعة',
       E'Main road | 5 min\nUniversity | 10 min\nMall | 12 min',
       E'الطريق الرئيسي | 5 دقائق\nالجامعة | 10 دقائق\nالمول | 12 دقيقة',
       v.featured, v.sort
from (values
  ('sample-project-1','sample-developer-1','new-cairo',   '[Sample] Project One',  '[مثال] المشروع الأول',  'new_launch',         'Apartments · Duplexes', 'شقق · دوبلكس', 5500000, 10, 8, 2029, 45, true, 1),
  ('sample-project-2','sample-developer-2','north-coast', '[Sample] Project Two',  '[مثال] المشروع الثاني', 'under_construction', 'Chalets · Twin houses','شاليهات · توين هاوس', 7200000, 5, 10, 2028, 120, true, 2),
  ('sample-project-3','sample-developer-3','new-capital', '[Sample] Project Three','[مثال] المشروع الثالث', 'ready',              'Apartments',           'شقق', 4100000, 20, 6, 2026, 30, true, 3),
  ('sample-project-4','sample-developer-1','sheikh-zayed','[Sample] Project Four', '[مثال] المشروع الرابع', 'under_construction', 'Villas · Townhouses',  'فيلات · تاون هاوس', 12500000, 10, 7, 2029, 80, true, 4)
) as v(slug, dev, area, name_en, name_ar, status, types_en, types_ar, price, dp, yrs, delivery, acres, featured, sort)
join public.developers d on d.slug = v.dev
join public.areas a on a.slug = v.area
on conflict (slug) do nothing;

insert into public.project_units (project_id, type_en, type_ar, bedrooms, size_from, size_to, price_from, sort_order)
select p.id, u.type_en, u.type_ar, u.beds, u.sf, u.st, u.price, u.sort
from public.projects p
cross join (values
  ('Apartment','شقة','1 – 3', 95, 210, 1.00, 1),
  ('Duplex','دوبلكس','3 – 4', 220, 320, 1.6, 2)
) as u(type_en, type_ar, beds, sf, st, price, sort)
where p.slug like 'sample-project-%'
  and not exists (select 1 from public.project_units x where x.project_id = p.id);
update public.project_units u set price_from = round(p.price_from * u.price_from)
from public.projects p where p.id = u.project_id and u.price_from < 10;

insert into public.project_payment_plans (project_id, name_en, name_ar, down_payment_pct, years, is_highlighted, sort_order)
select p.id, v.n_en, v.n_ar, v.dp, v.yrs, v.hl, v.s
from public.projects p
cross join (values ('Plan A','الخطة أ',10,8,false,1), ('Plan B','الخطة ب',5,10,true,2), ('Cash','كاش',100,0,false,3))
  as v(n_en, n_ar, dp, yrs, hl, s)
where p.slug like 'sample-project-%'
  and not exists (select 1 from public.project_payment_plans x where x.project_id = p.id);

insert into public.project_private (project_id, price_per_m2, units_available, commission_pct, payment_details, internal_notes)
select id, 45000, 24, 2.5, 'Sample member-only payment details.', 'Sample internal note — only logged-in members see this.'
from public.projects where slug like 'sample-project-%'
on conflict (project_id) do nothing;

select 'Sample data added.' as result;
