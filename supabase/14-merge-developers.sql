-- =====================================================================
--  14 — MERGE DUPLICATE DEVELOPERS (and the project pages they doubled)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  The Excel files spell some developers two ways ("Akam" / "Akam
--  Developments"), which made two developers and, for 17 projects, two
--  website pages. This file:
--    1. adds developers.market_names: other spellings used in the files
--       (one per line); imports now treat them as the same developer;
--    2. merges 22 pairs: projects move to the developer that stays, the
--       other spelling is kept in market_names, then it is deleted;
--    3. merges website pages of the same project (same area, developer and
--       name) into one: leads, master plans and market links move to the
--       page that stays; photos and texts are copied if it has none;
--    4. re-runs market_publish so every page is recalculated.
-- =====================================================================

alter table public.developers add column if not exists market_names text not null default '';

-- The developer for a name in the files: by name, or by one of its market_names.
create or replace function public.market_developer_id(p_name text) returns uuid
language sql stable set search_path = public as $$
  select d.id from public.developers d
  where coalesce(trim(p_name), '') <> ''
    and (lower(trim(d.name_en)) = lower(trim(p_name))
         or exists (select 1 from regexp_split_to_table(d.market_names, '\s*\n\s*') x
                    where x <> '' and lower(trim(x)) = lower(trim(p_name))))
  order by (lower(trim(d.name_en)) = lower(trim(p_name))) desc, d.sort_order
  limit 1;
$$;

-- Projects are grouped by region, developer (any spelling) and name.
create or replace function public.market_group_key(p_region text, p_developer text, p_name text) returns text
language sql stable set search_path = public as $$
  select lower(trim(coalesce(p_region, ''))) || '|'
      || coalesce((select lower(trim(d.name_en)) from public.developers d where d.id = public.market_developer_id(p_developer)),
                  lower(trim(coalesce(p_developer, ''))))
      || '|' || lower(trim(coalesce(p_name, '')));
$$;

-- 1–2. Merge the developers --------------------------------------------
create or replace function pg_temp.merge_dev(p_keep text, p_name text, p_others text[]) returns void
language plpgsql as $$
declare k public.developers; o public.developers;
begin
  select * into k from public.developers where slug = p_keep;
  if k.id is null then return; end if;
  for o in select * from public.developers where slug = any(p_others) and id <> k.id loop
    update public.projects set developer_id = k.id where developer_id = o.id;
    update public.developers set
      market_names   = trim(both E'\n' from market_names || E'\n' || o.name_en),
      logo_url       = case when coalesce(logo_url, '') = '' then o.logo_url else logo_url end,
      description_en = case when coalesce(description_en, '') = '' then o.description_en else description_en end,
      description_ar = case when coalesce(description_ar, '') = '' then o.description_ar else description_ar end,
      is_featured    = is_featured or o.is_featured,
      sort_order     = least(sort_order, o.sort_order)
    where id = k.id;
    delete from public.developers where id = o.id;
  end loop;
  -- the name shown on the site; the old one is kept as another spelling
  if p_name is not null and k.name_en <> p_name then
    update public.developers set
      market_names = trim(both E'\n' from market_names || E'\n' || k.name_en),
      name_en = p_name,
      name_ar = case when name_ar = k.name_en or name_ar = '' then p_name else name_ar end
    where id = k.id;
  end if;
end $$;

select pg_temp.merge_dev('akam-developments',        'Akam Developments',        array['akam']);
select pg_temp.merge_dev('ava-mina-group',           'Ava Mina Group',           array['ava-mina-amg']);
select pg_temp.merge_dev('city-edge',                'City Edge Developments',   array['city-edge-2']);
select pg_temp.merge_dev('cornerstone-development',  'Cornerstone Development',  array['cornerstone']);
select pg_temp.merge_dev('dubai-developments',       'Dubai Developments',       array['dubai']);
select pg_temp.merge_dev('gates-developments',       'Gates Developments',       array['gates']);
select pg_temp.merge_dev('living-yards',             'Living Yards',             array['living-yard']);
select pg_temp.merge_dev('mardev-developments',      'Mardev Developments',      array['mardev']);
select pg_temp.merge_dev('mbg-developments',         'MBG Developments',         array['mbg']);
select pg_temp.merge_dev('misr-italia-properties',   'Misr Italia Properties',   array['misr-italia']);
select pg_temp.merge_dev('mnt-by-al-ahly-sabbour',   'Al Ahly Sabbour',          array['mint-sabbour-developments']);
select pg_temp.merge_dev('new-jersey-developments',  'New Jersey Developments',  array['njd']);
select pg_temp.merge_dev('new-plan-developments',    'New Plan Developments',    array['new-plan']);
select pg_temp.merge_dev('ramatan-developments',     'Ramatan Developments',     array['ramatan']);
select pg_temp.merge_dev('rfco-development',         'RFCO Development',         array['rfco']);
select pg_temp.merge_dev('saudi-egyptian-developers','Saudi Egyptian Developers (SED)', array['sed']);
select pg_temp.merge_dev('sorouh-developments',      'Sorouh Developments',      array['sorouh']);
select pg_temp.merge_dev('stm-developments',         'STM Developments',         array['stm']);
select pg_temp.merge_dev('taj-misr-developments',    'Taj Misr Developments',    array['taj-misr']);
select pg_temp.merge_dev('tatweer-misr',             null,                       array['tatweer']);
select pg_temp.merge_dev('the-marq',                 'The MarQ',                 array['the-marq-communities']);
select pg_temp.merge_dev('the-waterway',             'The Waterway',             array['waterway']);

-- 3. Merge doubled project pages -----------------------------------------
do $$
declare g record; keep uuid; o uuid;
begin
  for g in
    select array_agg(p.id order by (p.market_key is null) desc, length(p.slug), p.created_at) ids
    from public.projects p
    where p.market_sync
    group by p.area_id, p.developer_id, lower(trim(p.name_en))
    having count(*) > 1
  loop
    keep := g.ids[1];
    foreach o in array g.ids[2:] loop
      update public.market_projects set project_id = keep where project_id = o;
      update public.leads          set project_id = keep where project_id = o;
      update public.master_plans   set project_id = keep where project_id = o;
      update public.projects k set
        cover_image_url = case when coalesce(k.cover_image_url, '') = '' then x.cover_image_url else k.cover_image_url end,
        gallery         = case when k.gallery = '[]'::jsonb then x.gallery else k.gallery end,
        description_en  = case when coalesce(k.description_en, '') = '' then x.description_en else k.description_en end,
        description_ar  = case when coalesce(k.description_ar, '') = '' then x.description_ar else k.description_ar end,
        is_featured     = k.is_featured or x.is_featured
      from public.projects x where k.id = keep and x.id = o;
      delete from public.projects where id = o;
    end loop;
  end loop;
end $$;

-- Imports: a new spelling of a known developer goes to that developer.
create or replace function public.market_publish(p_ids uuid[] default null)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  g record; pid uuid; v_sync boolean; v_key text; v_dev uuid; v_area uuid; v_slug text;
  n_new int := 0; n_upd int := 0; n_hidden int := 0;
  u1 public.market_units; u2 public.market_units;
  txt text; facs text;
  v_price numeric; v_size numeric; v_units int; v_down numeric; v_years int; v_cash numeric;
  v_months numeric; v_deliv int; v_ready boolean; v_types_en text; v_types_ar text;
  v_district text; v_acres numeric; v_lat numeric; v_lng numeric; v_amen text;
begin
  -- Admins through the API; the SQL Editor (no signed-in user) may run it too.
  if auth.uid() is not null and not public.is_admin() then raise exception 'Only admins can publish market data'; end if;

  for g in
    with touched as (
      select distinct public.market_group_key(region, developer, name) gk
      from public.market_projects where p_ids is null or id = any(p_ids)
    )
    select public.market_group_key(mp.region, mp.developer, mp.name) as gkey,
           array_agg(mp.id order by (mp.status = 'ready') desc, mp.updated_at desc) as ids,
           (array_agg(mp.name order by mp.updated_at desc))[1] as name,
           (array_agg(mp.developer order by mp.updated_at desc))[1] as developer,
           (array_agg(mp.region order by mp.updated_at desc))[1] as region,
           (array_agg(mp.destination order by mp.updated_at desc))[1] as destination,
           bool_or(mp.status = 'ready') as any_ready
    from public.market_projects mp
    where public.market_group_key(mp.region, mp.developer, mp.name) in (select gk from touched)
    group by 1
  loop
    -- Which website page?
    select project_id into pid from public.market_projects
      where id = any(g.ids) and project_id is not null order by updated_at desc limit 1;
    if pid is null then select id into pid from public.projects where market_key = g.gkey; end if;

    if pid is null then
      v_dev := null; v_area := null;
      if trim(g.developer) <> '' then
        v_dev := public.market_developer_id(g.developer);
        if v_dev is null then
          insert into public.developers (slug, name_en, name_ar, sort_order)
          values (public.dose_unique_slug('developers', g.developer), trim(g.developer), trim(g.developer), 1000)
          returning id into v_dev;
        end if;
      end if;
      v_area := public.market_area_id(g.region, g.destination);
      if v_area is null and trim(g.region) <> '' then
        insert into public.areas (slug, name_en, name_ar, sort_order)
        values (public.dose_unique_slug('areas', g.region), trim(g.region), trim(g.region), 1000)
        returning id into v_area;
      end if;
      v_slug := public.dose_slugify(g.name);
      if exists (select 1 from public.projects where slug = v_slug) then
        v_slug := public.dose_unique_slug('projects', g.name || ' ' || g.destination);
      end if;
      insert into public.projects (slug, name_en, name_ar, developer_id, area_id, market_key, market_sync, is_published, sort_order)
      values (v_slug, trim(g.name), trim(g.name), v_dev, v_area, g.gkey, true, true, 1000)
      returning id into pid;
      n_new := n_new + 1;
    end if;

    update public.market_projects set project_id = pid where id = any(g.ids) and project_id is distinct from pid;
    -- keep the page's key in step with the group key (it changes when developer names are merged)
    update public.projects set market_key = g.gkey
      where id = pid and market_key is not null and market_key is distinct from g.gkey
        and not exists (select 1 from public.projects x where x.market_key = g.gkey and x.id <> pid);

    select market_sync, market_key into v_sync, v_key from public.projects where id = pid;
    if not v_sync then continue; end if;

    -- Headline numbers
    select min(price_from) filter (where price_from > 0), min(bua_from) filter (where bua_from > 0), count(*)
      into v_price, v_size, v_units
      from public.market_units where market_project_id = any(g.ids);

    select string_agg(t, E'\n') into txt from (
      select payment_plan t from public.market_projects where id = any(g.ids)
      union select payment_plan from public.market_units where market_project_id = any(g.ids)) x;
    txt := coalesce(txt, '');
    select min(r.m[1]::numeric) into v_down
      from regexp_matches(txt, '(\d+(?:\.\d+)?)\s*%\s*(?:down|dp)', 'gi') r(m)
      where r.m[1]::numeric > 0 and r.m[1]::numeric <= 100;
    select max(r.m[1]::numeric)::int into v_years
      from regexp_matches(txt, '(\d+(?:\.\d+)?)\s*years?', 'gi') r(m)
      where r.m[1]::numeric between 1 and 20;

    select max(r.m[1]::numeric) into v_cash
      from (select cash_discount c from public.market_projects where id = any(g.ids)
            union select cash_discount from public.market_units where market_project_id = any(g.ids)) d,
           regexp_matches(coalesce(d.c, ''), '(\d+(?:\.\d+)?)\s*%', 'g') r(m)
      where r.m[1]::numeric > 0 and r.m[1]::numeric <= 70;

    -- Delivery: the files say "4 Years" or "6 Months" (from now) or "Ready to Move".
    select min(case when lower(r.m[2]) like 'year%' then r.m[1]::numeric * 12 else r.m[1]::numeric end) into v_months
      from (select delivery d from public.market_projects where id = any(g.ids)
            union select delivery from public.market_units where market_project_id = any(g.ids)) x,
           regexp_matches(coalesce(x.d, ''), '^\D*?(\d+(?:\.\d+)?)\s*(years?|months?)', 'i') r(m)
      where x.d !~* 'ready|r\s*t\s*m';
    v_deliv := case when v_months is null then null
                    else extract(year from now() + make_interval(months => ceil(v_months)::int))::int end;
    v_ready := g.any_ready;

    select string_agg(public.market_unit_label(c.category, 'en', true), ', ' order by c.o),
           string_agg(public.market_unit_label(c.category, 'ar', true), '، ' order by c.o)
      into v_types_en, v_types_ar
      from (select distinct u.category,
                   array_position(array['apartment','studio','duplex','penthouse','townhouse','twinhouse','villa','chalet','office','retail'], u.category) o
            from public.market_units u where u.market_project_id = any(g.ids)) c
      where c.o is not null;

    v_district := nullif(trim(regexp_replace(coalesce(g.destination, ''), '[؀-ۿ]+', '', 'g')), '');
    if lower(v_district) = lower(trim(g.region)) then v_district := null; end if;

    select (regexp_match(project_area, '(\d+(?:\.\d+)?)\s*(?:acre|feddan)', 'i'))[1]::numeric into v_acres
      from public.market_projects where id = any(g.ids) and project_area ~* '\d\s*(acre|feddan)' limit 1;
    select latitude, longitude into v_lat, v_lng
      from public.market_projects where id = any(g.ids) and latitude is not null limit 1;

    -- Amenities: the short lines of the facilities text (long sentences are left out).
    select facilities into facs from public.market_projects
      where id = any(g.ids) order by length(facilities) desc limit 1;
    select string_agg(l, E'\n' order by o) into v_amen from (
      select l, o from (
        select trim(both ' .,;:-' from regexp_replace(x, '^[^[:alnum:]]+', '')) l, o
        from regexp_split_to_table(coalesce(facs, ''), E'\n') with ordinality t(x, o)) s
      where length(l) between 3 and 40 order by o limit 12) z;
    if (select count(*) from regexp_split_to_table(coalesce(v_amen, ''), E'\n') x where x <> '') < 3 then v_amen := null; end if;

    update public.projects set
      price_from        = v_price,
      size_from         = v_size,
      units_total       = v_units,
      cash_discount_max = v_cash,
      down_payment_pct  = v_down,
      installment_years = v_years,
      delivery_year     = v_deliv,
      status            = case when v_ready then 'ready' when status = 'new_launch' then status else 'under_construction' end,
      unit_types_en     = coalesce(v_types_en, ''),
      unit_types_ar     = coalesce(v_types_ar, ''),
      district          = coalesce(v_district, ''),
      land_area_acres   = coalesce(v_acres, land_area_acres),
      latitude          = case when market_key is not null then coalesce(v_lat, latitude) else coalesce(latitude, v_lat) end,
      longitude         = case when market_key is not null then coalesce(v_lng, longitude) else coalesce(longitude, v_lng) end,
      amenities_en      = case when market_key is not null and v_amen is not null then v_amen else amenities_en end,
      -- back after being unpublished for disappearing from the files (a page an admin hid stays hidden)
      is_published      = case when market_key is not null and units_total = 0 then true else is_published end
    where id = pid;

    -- One or two sample units: the cheapest, and the cheapest of another kind.
    select * into u1 from public.market_units
      where market_project_id = any(g.ids) and price_from > 0 order by price_from, sort_order limit 1;
    select * into u2 from public.market_units
      where market_project_id = any(g.ids) and price_from > 0 and u1.id is not null and category <> u1.category
      order by price_from, sort_order limit 1;
    if u2.id is null then
      select * into u2 from public.market_units
        where market_project_id = any(g.ids) and price_from > 0 and u1.id is not null
          and bedrooms is not null and bedrooms is distinct from u1.bedrooms
        order by price_from, sort_order limit 1;
    end if;
    delete from public.project_units where project_id = pid;
    insert into public.project_units (project_id, type_en, type_ar, bedrooms, size_from, price_from, sort_order)
    select pid, coalesce(public.market_unit_label((v.u).category, 'en'), nullif((v.u).unit_type, ''), 'Unit'),
           coalesce(public.market_unit_label((v.u).category, 'ar'), nullif((v.u).unit_type, ''), 'وحدة'),
           coalesce((v.u).bedrooms::text, ''), nullif((v.u).bua_from, 0), (v.u).price_from, v.k
    from (values (1, u1), (2, u2)) v(k, u)
    where (v.u).id is not null;

    n_upd := n_upd + 1;
  end loop;

  -- Pages made from the files whose projects are no longer in any file: unpublish.
  update public.projects p set is_published = false, units_total = 0
  where p.market_key is not null and p.market_sync and coalesce(p.units_total, -1) <> 0
    and not exists (select 1 from public.market_projects mp where mp.project_id = p.id);
  get diagnostics n_hidden = row_count;

  return jsonb_build_object('site_new', n_new, 'site_updated', n_upd, 'site_hidden', n_hidden);
end $$;


-- 4. Recalculate every page.
select public.market_publish(null) as result;
