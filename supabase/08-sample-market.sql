-- =====================================================================
--  08 — SIX SAMPLE PROJECTS FROM THE MARKET LISTS (Phase 5)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run (it skips rows that already exist).
--
--  Six real projects taken from the owner's market Excel files (December
--  2026 prices), so the public website shows real developers, unit prices
--  and payment plans. They replace the four "[Sample] Project" rows, which
--  are hidden (not deleted). The owner will update or replace this data
--  before launch.
--
--  Photos are placeholders (picsum.photos), not photos of these projects.
--  Replace them from Admin → Projects.
-- =====================================================================

-- 1. Hide the old placeholder projects, and the placeholder developers that
--    no visible project uses any more. Nothing is deleted.
update public.projects set is_published = false, is_featured = false
  where slug in ('sample-project-1','sample-project-2','sample-project-3','sample-project-4');
update public.developers d set is_published = false, is_featured = false
  where d.slug like 'sample-developer-%'
    and not exists (select 1 from public.projects p where p.developer_id = d.id and p.is_published);

-- 2. Areas these projects need that don't exist yet.
insert into public.areas (slug, name_en, name_ar, is_featured, is_published, sort_order) values
  ('mostakbal-city', 'Mostakbal City', 'مدينة المستقبل', false, true, 70),
  ('el-shorouk',     'El Shorouk',     'الشروق',         false, true, 80),
  ('new-zayed',      'New Zayed',      'زايد الجديدة',   false, true, 90)
on conflict (slug) do nothing;

-- 3. Developers (descriptions from the company profiles in the files).
insert into public.developers (slug, name_en, name_ar, description_en, description_ar, is_featured, is_published, sort_order) values
  ('captain', 'Captain', 'كابتن',
   'Founded in 1993. Projects include Ravie, Smart Mall and Smart Tower in the New Administrative Capital, Ramatan Resort on the North Coast, Zain Bay and Cyan Bay in Ras Sedr, and Blue Bay in Ain Sokhna.',
   'تأسست عام ١٩٩٣. من مشروعاتها رافي وسمارت مول وسمارت تاور في العاصمة الإدارية الجديدة، ومنتجع رمتان في الساحل الشمالي، وزين باي وسيان باي في رأس سدر، وبلو باي في العين السخنة.',
   true, true, 1),
  ('city-edge', 'City Edge Developments', 'سيتي إيدج للتطوير العقاري',
   'Established in 2017 by the New Urban Communities Authority and the Housing and Development Bank. Projects include Al Maqsad and New Garden City in the New Administrative Capital, Latin City and Mazarine on the North Coast, North Edge in New Alamein and Etapa in Sheikh Zayed.',
   'تأسست عام ٢٠١٧ بالشراكة بين هيئة المجتمعات العمرانية الجديدة وبنك التعمير والإسكان. من مشروعاتها المقصد ونيو جاردن سيتي في العاصمة الإدارية الجديدة، ولاتين سيتي ومازارين في الساحل الشمالي، ونورث إيدج في العلمين الجديدة، وإيتابا في الشيخ زايد.',
   true, true, 2),
  ('mountain-view', 'Mountain View', 'ماونتن فيو',
   'Founded in 2005 by Eng. Amr Soliman. In New Cairo: Mountain View 1, 1.1 and 2, Hyde Park and iCity. In 6th of October: Mountain View 4, Kingsway, October Park, Chillout Park and iCity October.',
   'تأسست عام ٢٠٠٥ على يد المهندس عمرو سليمان. في القاهرة الجديدة: ماونتن فيو ١ و١٫١ و٢ وهايد بارك وآي سيتي. وفي السادس من أكتوبر: ماونتن فيو ٤ وكينجز واي وأكتوبر بارك وتشيل أوت بارك وآي سيتي أكتوبر.',
   true, true, 3),
  ('tatweer-misr', 'Tatweer Misr', 'تطوير مصر',
   'Established in 2014. Projects include Bloomfields in Mostakbal City, IL Monte Galala in Ain Sokhna, Fouka Bay and D-Bay on the North Coast, and Rivers in 6th of October.',
   'تأسست عام ٢٠١٤. من مشروعاتها بلوم فيلدز في مدينة المستقبل، وإل مونتي جلالة في العين السخنة، وفوكا باي ودي باي في الساحل الشمالي، وريفرز في السادس من أكتوبر.',
   true, true, 4),
  ('cleopatra', 'Cleopatra', 'كليوباترا',
   'Established in 1982. Developments include Cleopatra Palace and Cleopatra Plus in El Shorouk, Cleopatra Square in 6th of October, Cleopatra Plaza in Nasr City and Alexandria, and Cleo in the Fifth Settlement.',
   'تأسست عام ١٩٨٢. من مشروعاتها كليوباترا بالاس وكليوباترا بلس في الشروق، وكليوباترا سكوير في السادس من أكتوبر، وكليوباترا بلازا في مدينة نصر والإسكندرية، وكليو في التجمع الخامس.',
   true, true, 5),
  ('sodic', 'SODIC', 'سوديك',
   'One of Egypt''s best-known developers, with communities in West Cairo, East Cairo and on the North Coast, including VYE and Karmell in New Zayed.',
   'من أشهر المطورين العقاريين في مصر، ولها مجتمعات سكنية في غرب القاهرة وشرقها والساحل الشمالي، منها ڤاي وكارميل في زايد الجديدة.',
   true, true, 6)
on conflict (slug) do nothing;

-- 4. The six projects.
insert into public.projects
 (slug, developer_id, area_id, name_en, name_ar, status, unit_types_en, unit_types_ar, description_en, description_ar,
  price_from, down_payment_pct, installment_years, delivery_year, land_area_acres, latitude, longitude,
  cover_image_url, gallery, amenities_en, amenities_ar, is_featured, is_published, sort_order)
select v.slug, d.id, a.id, v.name_en, v.name_ar, v.status, v.types_en, v.types_ar, v.desc_en, v.desc_ar,
       v.price, v.dp, v.yrs, v.delivery, v.acres, v.lat, v.lng,
       'https://picsum.photos/id/' || v.cover || '/1600/1000',
       (select jsonb_agg('https://picsum.photos/id/' || g || '/1600/1000') from unnest(v.gal) g),
       v.am_en, v.am_ar, true, true, v.sort
from (values
  ('ravie', 'captain', 'new-capital', 'Ravie', 'رافي', 'under_construction',
   'Apartments · Duplexes · Town houses · Villas', 'شقق · دوبلكس · تاون هاوس · فيلات',
   'Ravie is a 33-acre compound by Captain in the R8 district of the New Administrative Capital. It has apartments from 65 m², duplexes, town houses, twin houses and standalone villas, in buildings of ground plus eight floors. Units are delivered core and shell, about four years after purchase. Payment plans run up to 12 years with 5% down.',
   'رافي كمبوند على مساحة ٣٣ فدانًا من شركة كابتن في الحي الثامن (R8) بالعاصمة الإدارية الجديدة. يضم شققًا تبدأ من ٦٥ م² ودوبلكس وتاون هاوس وتوين هاوس وفيلات مستقلة، في مبانٍ من أرضي وثمانية أدوار. تُسلَّم الوحدات نصف تشطيب (كور آند شل) بعد نحو أربع سنوات من الشراء. أنظمة السداد حتى ١٢ سنة بمقدم ٥٪.',
   2795000, 5, 12, 2030, 33, 29.966444, 31.776738, 1031, array[1048,1076,1081,1078],
   E'Swimming pool\nClubhouse\nCo-working spaces\nOutdoor gym\nPadel court\nKids area\nBBQ area\nMeditation area\nCommercial area',
   E'حمام سباحة\nنادي اجتماعي\nمساحات عمل مشتركة\nجيم مفتوح\nملعب بادل\nمنطقة أطفال\nمنطقة شواء\nمنطقة تأمل\nمنطقة تجارية', 1),
  ('jade-park', 'city-edge', 'new-capital', 'Jade Park', 'جايد بارك', 'ready',
   'Apartments · Duplexes · Penthouses', 'شقق · دوبلكس · بنتهاوس',
   'Jade Park is a 110-acre development by City Edge in the R3 district of the New Administrative Capital. Large, fully finished apartments (193–391 m²), duplexes and penthouses, with delivery in about six months. Pay over up to 12 years, or choose a shorter plan for a discount of up to 41%.',
   'جايد بارك مشروع على مساحة ١١٠ أفدنة من سيتي إيدج في الحي الثالث (R3) بالعاصمة الإدارية الجديدة. شقق واسعة كاملة التشطيب (١٩٣–٣٩١ م²) ودوبلكس وبنتهاوس، والاستلام خلال نحو ستة أشهر. السداد حتى ١٢ سنة، أو خطة أقصر بخصم يصل إلى ٤١٪.',
   13866000, 5, 12, null, 110, 30.029329, 31.694938, 162, array[49,164,188,417],
   E'Hanging gardens for residents\nUnderground and surface parking\nCCTV and intercom\nFire alarm and fire-fighting systems\nBackup power generator',
   E'حدائق معلقة للسكان\nجراج تحت الأرض وانتظار سطحي\nكاميرات مراقبة وإنتركم\nأنظمة إنذار ومكافحة حريق\nمولد كهرباء احتياطي', 2),
  ('mountain-view-1-1', 'mountain-view', 'new-cairo', 'Mountain View 1.1', 'ماونتن فيو ١٫١', 'ready',
   'Apartments · Duplexes · Penthouses · Villas', 'شقق · دوبلكس · بنتهاوس · فيلات',
   'Mountain View 1.1 is a ready-to-move community by Mountain View near Al Rehab in New Cairo. Fully finished apartments, duplexes and penthouses, plus town houses and standalone villas. Buy ready to move with 20% down over 7 years, or pay 5% down over 8 years and receive the unit in 9 months.',
   'ماونتن فيو ١٫١ مجتمع سكني جاهز للاستلام من ماونتن فيو بالقرب من الرحاب في القاهرة الجديدة. شقق ودوبلكس وبنتهاوس كاملة التشطيب، بالإضافة إلى تاون هاوس وفيلات مستقلة. استلام فوري بمقدم ٢٠٪ على ٧ سنوات، أو مقدم ٥٪ على ٨ سنوات والاستلام بعد ٩ أشهر.',
   17415570, 5, 8, null, null, 30.046627, 31.499916, 1067, array[238,1029,221],
   null, null, 3),
  ('bloomfields', 'tatweer-misr', 'mostakbal-city', 'Bloomfields', 'بلوم فيلدز', 'ready',
   'Apartments · Duplexes · Twin houses', 'شقق · دوبلكس · توين هاوس',
   'Bloomfields is a 416-acre community by Tatweer Misr in Mostakbal City, east of New Cairo. Apartments from one to four bedrooms, duplexes and twin houses, ready to move. Club membership is free and parking is included. Choose a back-loaded plan with 10% down over 9 years, or a 5-year plan with 30% off.',
   'بلوم فيلدز مجتمع سكني على مساحة ٤١٦ فدانًا من تطوير مصر في مدينة المستقبل شرق القاهرة الجديدة. شقق من غرفة إلى أربع غرف، ودوبلكس وتوين هاوس، جاهزة للاستلام. عضوية النادي مجانية والجراج مشمول. اختر خطة بمقدم ١٠٪ على ٩ سنوات بأقساط متزايدة، أو خطة ٥ سنوات بخصم ٣٠٪.',
   6598000, 5, 9, null, 416, 30.070228, 31.649477, 193, array[142,122,308],
   null, null, 4),
  ('cleopatra-palace', 'cleopatra', 'el-shorouk', 'Cleopatra Palace', 'كليوباترا بالاس', 'ready',
   'Apartments · Town houses · Twin houses · Villas', 'شقق · تاون هاوس · توين هاوس · فيلات',
   'Cleopatra Palace is a 48-acre compound of villas and apartments by Cleopatra in El Shorouk. Semi-finished three-bedroom apartments, town houses, twin houses and standalone villas, ready to move. Pay 25% down and the rest over 4 years. Club membership is free.',
   'كليوباترا بالاس كمبوند على مساحة ٤٨ فدانًا من فيلات وشقق من كليوباترا في مدينة الشروق. شقق ثلاث غرف نصف تشطيب، وتاون هاوس وتوين هاوس وفيلات مستقلة، جاهزة للاستلام. مقدم ٢٥٪ والباقي على ٤ سنوات. عضوية النادي مجانية.',
   15325185, 25, 4, null, 48, 30.115592, 31.623616, 1048, array[1076,214,1081],
   null, null, 5),
  ('vye-karmell', 'sodic', 'new-zayed', 'VYE & Karmell', 'ڤاي وكارميل', 'ready',
   'Apartments · Penthouses · Town houses · Villas', 'شقق · بنتهاوس · تاون هاوس · فيلات',
   'VYE and Karmell are neighbouring SODIC communities on a 464-acre site in New Zayed, west of Cairo. Apartments and penthouses from 108 m², town houses, twin houses and villas, ready to move. Pay 5% down and the rest over up to 10 years.',
   'ڤاي وكارميل مجتمعان سكنيان متجاوران من سوديك على مساحة ٤٦٤ فدانًا في زايد الجديدة غرب القاهرة. شقق وبنتهاوس تبدأ من ١٠٨ م²، وتاون هاوس وتوين هاوس وفيلات، جاهزة للاستلام. مقدم ٥٪ والباقي حتى ١٠ سنوات.',
   14100000, 5, 10, null, 464, 30.062812, 30.862367, 1078, array[221,1031,164],
   null, null, 6)
) as v(slug, dev, area, name_en, name_ar, status, types_en, types_ar, desc_en, desc_ar, price, dp, yrs, delivery, acres, lat, lng,
       cover, gal, am_en, am_ar, sort)
join public.developers d on d.slug = v.dev
join public.areas a on a.slug = v.area
on conflict (slug) do nothing;

-- 5. Unit types and starting prices (EGP), from the unit rows in the files.
insert into public.project_units (project_id, type_en, type_ar, bedrooms, size_from, size_to, price_from, sort_order)
select p.id, u.type_en, u.type_ar, u.beds, u.sf, u.st, u.price, u.sort
from (values
  ('ravie','Apartment','شقة','1',65,null,2795000,1),
  ('ravie','Ground apartment with garden','شقة أرضي بحديقة','2',90,null,4257143,2),
  ('ravie','Apartment','شقة','2',115,125,4600000,3),
  ('ravie','Apartment','شقة','3',128,208,4978571,4),
  ('ravie','Apartment','شقة','4',221,248,7500000,5),
  ('ravie','Duplex','دوبلكس','4 – 5',264,359,8388765,6),
  ('ravie','Town house','تاون هاوس','3',200,270,11025000,7),
  ('ravie','Twin house','توين هاوس','3',200,270,12075000,8),
  ('ravie','Standalone villa','فيلا مستقلة','3',270,290,18900000,9),
  ('jade-park','Apartment','شقة','3',193,333,13866000,1),
  ('jade-park','Apartment','شقة','4',319,391,16344000,2),
  ('jade-park','Duplex','دوبلكس','4 – 6',588,688,33268000,3),
  ('jade-park','Penthouse','بنتهاوس','5 – 6',675,1038,38362000,4),
  ('mountain-view-1-1','Apartment','شقة','3',140,null,17415570,1),
  ('mountain-view-1-1','Penthouse','بنتهاوس','3',215,255,21727585,2),
  ('mountain-view-1-1','Duplex','دوبلكس','3',235,255,22098238,3),
  ('mountain-view-1-1','Ground duplex','دوبلكس أرضي','3',235,240,26498758,4),
  ('mountain-view-1-1','Town house','تاون هاوس','3',210,null,40295051,5),
  ('mountain-view-1-1','Standalone villa','فيلا مستقلة','3 – 5',255,670,55786880,6),
  ('bloomfields','Ground apartment','شقة أرضي','1',76,null,6598000,1),
  ('bloomfields','Apartment','شقة','2',153,null,11760000,2),
  ('bloomfields','Apartment','شقة','3',168,285,11663000,3),
  ('bloomfields','Apartment','شقة','4',234,null,16099000,4),
  ('bloomfields','Duplex','دوبلكس','3',301,327,23979000,5),
  ('bloomfields','Twin house','توين هاوس','3',260,null,30516000,6),
  ('cleopatra-palace','Apartment','شقة','3',205,null,15325185,1),
  ('cleopatra-palace','Ground apartment','شقة أرضي','3',185,null,16557209,2),
  ('cleopatra-palace','Twin house','توين هاوس','3 – 4',261,293,33137552,3),
  ('cleopatra-palace','Town house (corner)','تاون هاوس (ركني)','3',329,null,42326741,4),
  ('cleopatra-palace','Standalone villa','فيلا مستقلة','4 – 5',435,578,55349812,5),
  ('vye-karmell','Apartment','شقة','2',120,null,14100000,1),
  ('vye-karmell','Penthouse','بنتهاوس','2 – 3',108,170,14700000,2),
  ('vye-karmell','Apartment','شقة','3',149,158,18700000,3),
  ('vye-karmell','Town house','تاون هاوس','',197,238,31200000,4),
  ('vye-karmell','Twin house','توين هاوس','',229,null,39100000,5),
  ('vye-karmell','Villa','فيلا','',251,383,48400000,6)
) as u(slug, type_en, type_ar, beds, sf, st, price, sort)
join public.projects p on p.slug = u.slug
where not exists (select 1 from public.project_units x where x.project_id = p.id);

-- 6. Payment plans (the first of each project is highlighted).
insert into public.project_payment_plans (project_id, name_en, name_ar, down_payment_pct, years, note_en, note_ar, is_highlighted, sort_order)
select p.id, v.n_en, v.n_ar, v.dp, v.yrs, v.note_en, v.note_ar, v.hl, v.s
from (values
  ('ravie','12 years','١٢ سنة',5,12,'Then 5% after 3 months and 10% after 12 months','ثم ٥٪ بعد ٣ أشهر و١٠٪ بعد ١٢ شهرًا',true,1),
  ('ravie','10 years · 5% off','١٠ سنوات · خصم ٥٪',10,10,'','',false,2),
  ('ravie','8 years · 10% off','٨ سنوات · خصم ١٠٪',10,8,'','',false,3),
  ('ravie','6 years · 23% off','٦ سنوات · خصم ٢٣٪',10,6,'','',false,4),
  ('jade-park','12 years','١٢ سنة',5,12,'Plus 5% after 3 months','بالإضافة إلى ٥٪ بعد ٣ أشهر',true,1),
  ('jade-park','10 years · 9.4% off','١٠ سنوات · خصم ٩٫٤٪',5,10,'','',false,2),
  ('jade-park','7 years · 23.5% off','٧ سنوات · خصم ٢٣٫٥٪',5,7,'','',false,3),
  ('jade-park','5 years · 32.5% off','٥ سنوات · خصم ٣٢٫٥٪',5,5,'','',false,4),
  ('jade-park','3 years · 41.2% off','٣ سنوات · خصم ٤١٫٢٪',5,3,'','',false,5),
  ('mountain-view-1-1','8 years · delivery in 9 months','٨ سنوات · استلام بعد ٩ أشهر',5,8,'Plus 5% after 3 months and 5% after 6 months','بالإضافة إلى ٥٪ بعد ٣ أشهر و٥٪ بعد ٦ أشهر',true,1),
  ('mountain-view-1-1','7 years · ready to move','٧ سنوات · استلام فوري',20,7,'','',false,2),
  ('bloomfields','9 years · back-loaded','٩ سنوات · أقساط متزايدة',10,9,'','',true,1),
  ('bloomfields','5 years · 30% off','٥ سنوات · خصم ٣٠٪',5,5,'','',false,2),
  ('cleopatra-palace','4 years','٤ سنوات',25,4,'','',true,1),
  ('vye-karmell','10 years · back-loaded','١٠ سنوات · أقساط متزايدة',5,10,'','',true,1),
  ('vye-karmell','8 years','٨ سنوات',5,8,'Then 3% after 6 months and 8% after 9 months','ثم ٣٪ بعد ٦ أشهر و٨٪ بعد ٩ أشهر',false,2)
) as v(slug, n_en, n_ar, dp, yrs, note_en, note_ar, hl, s)
join public.projects p on p.slug = v.slug
where not exists (select 1 from public.project_payment_plans x where x.project_id = p.id);

-- 7. Partner-only details.
insert into public.project_private (project_id, price_per_m2, payment_details, internal_notes)
select p.id, v.ppm, v.details, 'Sample taken from the market list "' || v.list || '" (December 2026). Check and update before launch.'
from (values
  ('ravie', 31185, 'Cash discount 40%. Maintenance 10%. Club free. Parking 200,000 (required).', 'Residential Projects - New Capital'),
  ('jade-park', 51235, 'Cash discount 54%. Maintenance 6%.', 'Ready To Move - New Capital'),
  ('mountain-view-1-1', 92076, 'Cash discount 25%. Maintenance 8%.', 'Ready To Move - New Cairo'),
  ('bloomfields', 66646, 'Cash discount 40%. Maintenance 10%. Club free. Parking included.', 'Ready To Move - Mostakbal City'),
  ('cleopatra-palace', 74757, 'Cash discount 25%. Maintenance 8%. Club free.', 'Residential Projects - El Shorouk City'),
  ('vye-karmell', 117500, 'Cash discount 29%.', 'Ready To Move - West Cairo')
) as v(slug, ppm, details, list)
join public.projects p on p.slug = v.slug
on conflict (project_id) do nothing;

-- 8. If the market data is already imported, link it to these pages.
update public.market_projects mp set project_id = pr.id
from public.projects pr
where mp.project_id is null and lower(trim(pr.name_en)) = lower(trim(mp.name));

select 'Six sample projects added.' as result;
