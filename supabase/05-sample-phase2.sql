-- =====================================================================
--  OPTIONAL SAMPLE CONTENT for the About, Contact and Developers pages.
--  Run AFTER 04-about-contact.sql. Everything is marked [Sample] (or is an
--  obvious placeholder) — replace it from the admin portal before launch:
--    Site settings  → About page, Contact page, Contact details, numbers
--    Team members   → delete the [Sample] people
--    Developers     → delete the [Sample] developers
-- =====================================================================

update public.site_settings set
  email        = case when coalesce(email, '') = '' then 'hello@example.com' else email end,
  phone_number = case when coalesce(phone_number, '') = '' then '+20 2 0000 0000' else phone_number end,
  address_en   = case when coalesce(address_en, '') = '' then '[Sample] 90th Street, New Cairo, Cairo' else address_en end,
  address_ar   = case when coalesce(address_ar, '') = '' then '[مثال] شارع التسعين، القاهرة الجديدة' else address_ar end,
  about_intro_en = '[Sample] Dose Investment is an independent real estate advisory. We help buyers and investors choose the right project, the right unit and the right payment plan, and we only list developers whose delivery record we have checked.',
  about_intro_ar = '[مثال] دوز للاستثمار شركة استشارات عقارية مستقلة. نساعد المشترين والمستثمرين على اختيار المشروع والوحدة وخطة السداد المناسبة، ولا نعرض إلا مطورين راجعنا سجل تسليمهم.',
  about_body_en = '[Sample] We started Dose because buying property in Egypt meant listening to sales pitches, not advice. Our advisors compare projects side by side, explain the real cost of every payment plan, and tell you when a project is not right for you.' || chr(10) || chr(10) || 'We are paid by developers only when you buy, so our advice costs you nothing.',
  about_body_ar = '[مثال] أسسنا دوز لأن شراء عقار في مصر كان يعني الاستماع إلى عروض البيع لا إلى النصيحة. يقارن مستشارونا المشروعات جنباً إلى جنب، ويشرحون التكلفة الحقيقية لكل خطة سداد، ويخبرونك عندما لا يناسبك المشروع.' || chr(10) || chr(10) || 'يدفع لنا المطورون فقط عند الشراء، لذلك نصيحتنا مجانية لك.',
  stat1_value = case when coalesce(stat1_value, '') = '' then '12' else stat1_value end,
  stat2_value = case when coalesce(stat2_value, '') = '' then '40+' else stat2_value end,
  stat3_value = case when coalesce(stat3_value, '') = '' then '150' else stat3_value end,
  value1_title_en = 'Advice before listings', value1_title_ar = 'النصيحة قبل العروض',
  value1_body_en  = '[Sample] We start with your budget and goals, then shortlist projects. Never the other way round.',
  value1_body_ar  = '[مثال] نبدأ بميزانيتك وأهدافك، ثم نختار المشروعات. وليس العكس أبداً.',
  value2_title_en = 'Checked developers', value2_title_ar = 'مطورون موثوقون',
  value2_body_en  = '[Sample] Every developer we list is reviewed for delivery record, finishing quality and after-sales service.',
  value2_body_ar  = '[مثال] نراجع كل مطور من حيث سجل التسليم وجودة التشطيب وخدمة ما بعد البيع.',
  value3_title_en = 'Clear numbers', value3_title_ar = 'أرقام واضحة',
  value3_body_en  = '[Sample] Prices, down payments and installments in one table, so you can compare like with like.',
  value3_body_ar  = '[مثال] الأسعار والمقدمات والأقساط في جدول واحد، لتقارن بوضوح.',
  contact_intro_en = '[Sample] Tell us what you are looking for. An advisor will call you back within one working day.',
  contact_intro_ar = '[مثال] أخبرنا بما تبحث عنه، وسيتصل بك مستشار خلال يوم عمل واحد.',
  hours_en = 'Sunday – Thursday | 10:00 – 19:00' || chr(10) || 'Saturday | 12:00 – 17:00' || chr(10) || 'Friday | Closed',
  hours_ar = 'الأحد – الخميس | ١٠:٠٠ – ١٩:٠٠' || chr(10) || 'السبت | ١٢:٠٠ – ١٧:٠٠' || chr(10) || 'الجمعة | مغلق',
  office_lat = coalesce(office_lat, 30.028800),
  office_lng = coalesce(office_lng, 31.471100)
where id = 1;

insert into public.team_members (name_en, name_ar, role_en, role_ar, sort_order)
select * from (values
  ('[Sample] Advisor One',   '[مثال] مستشار ١', 'Managing partner',      'شريك مدير',          1),
  ('[Sample] Advisor Two',   '[مثال] مستشار ٢', 'Head of advisory',      'رئيس الاستشارات',     2),
  ('[Sample] Advisor Three', '[مثال] مستشار ٣', 'Senior advisor',        'مستشار أول',          3),
  ('[Sample] Advisor Four',  '[مثال] مستشار ٤', 'Partner relations',     'علاقات الشركاء',      4)
) v(name_en, name_ar, role_en, role_ar, sort_order)
where not exists (select 1 from public.team_members where name_en like '[Sample]%');

-- More sample developers, so search and pagination (12 per page) can be seen.
insert into public.developers (slug, name_en, name_ar, description_en, description_ar, sort_order)
select 'sample-developer-' || n, '[Sample] Developer ' || n, '[مثال] مطور ' || n,
       '[Sample] A residential developer with projects in Greater Cairo.',
       '[مثال] مطور سكني لديه مشروعات في القاهرة الكبرى.', 10 + n
from generate_series(4, 14) n
on conflict (slug) do nothing;

select 'Sample content for About, Contact and Developers added.' as result;
