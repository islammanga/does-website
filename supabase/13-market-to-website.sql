-- =====================================================================
--  13 — MARKET DATA ON THE PUBLIC WEBSITE
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Every project in the market Excel files now gets a website page, and
--  each import updates the website as well as the partner dashboard.
--
--  Visitors get a teaser, not the price list (the aim is leads):
--    starting price, smallest size, unit types, down payment from X %,
--    installments up to N years, delivery year, cash discount up to X %,
--    and ONE OR TWO sample units. The full price list, price per m²,
--    fees and every payment plan stay members-only (market_* tables);
--    the page asks visitors to request them.
--
--  How it works
--    * Projects of the same name, developer and region are one website page
--      (a project can be in both "Ready To Move" and "Residential" lists).
--    * A market project already linked to a website project (project_id)
--      updates that page. Otherwise a page is made: projects.market_key.
--    * projects.market_sync = true means the import keeps the price, facts
--      and sample units up to date. Photos, descriptions and Arabic text
--      written in the admin are never overwritten. Untick it in the admin
--      to stop the updates for one project.
--    * A project that disappears from the files is unpublished, not deleted
--      (its leads and photos are kept); it comes back if it is imported again.
--    * Import "per area": payload.areas = ["<list>|<destination>", …] limits
--      the clean-up to those areas, so a file with only R7 and R8 never
--      removes projects in R3 or R5.
-- =====================================================================

-- 1. New columns -------------------------------------------------------
alter table public.projects add column if not exists market_sync       boolean not null default false;
alter table public.projects add column if not exists market_key        text;
alter table public.projects add column if not exists district          text not null default '';
alter table public.projects add column if not exists size_from         numeric;
alter table public.projects add column if not exists units_total       int;
alter table public.projects add column if not exists cash_discount_max numeric;
create unique index if not exists projects_market_key_key on public.projects(market_key);

-- Names the Excel files use for an area (one per line), e.g. "October Gardens" → 6th of October.
alter table public.areas add column if not exists market_names text not null default '';

update public.areas set market_names = E'West Cairo\nOctober Gardens\nEastern Expansions\nNorthern Expansions\nGreen Belt'
  where slug = '6th-october' and market_names = '';
update public.areas set market_names = 'El Shorouk City' where slug = 'el-shorouk' and market_names = '';
insert into public.areas (slug, name_en, name_ar, market_names, sort_order)
  values ('new-heliopolis', 'New Heliopolis', 'هليوبوليس الجديدة', '', 20)
  on conflict (slug) do nothing;

-- Pages already linked to the market data follow it from now on.
update public.projects p set market_sync = true
  where not p.market_sync and exists (select 1 from public.market_projects mp where mp.project_id = p.id);

-- 2. Helpers -----------------------------------------------------------
create or replace function public.dose_slugify(t text) returns text
language sql immutable set search_path = public as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(coalesce(t, '')), '[^a-z0-9]+', '-', 'g')), ''), 'project');
$$;

create or replace function public.dose_unique_slug(p_table text, p_base text) returns text
language plpgsql set search_path = public as $$
declare s text := public.dose_slugify(p_base); c text := s; i int := 1; taken boolean;
begin
  if p_table not in ('projects', 'developers', 'areas') then raise exception 'bad table'; end if;
  loop
    execute format('select exists (select 1 from public.%I where slug = $1)', p_table) into taken using c;
    exit when not taken;
    i := i + 1; c := s || '-' || i;
  end loop;
  return c;
end $$;

create or replace function public.market_group_key(p_region text, p_developer text, p_name text) returns text
language sql immutable set search_path = public as $$
  select lower(trim(coalesce(p_region, ''))) || '|' || lower(trim(coalesce(p_developer, ''))) || '|' || lower(trim(coalesce(p_name, '')));
$$;

-- Destination first ("Sheikh Zayed"), then region ("New Cairo"); by name or by the area's market_names.
create or replace function public.market_area_id(p_region text, p_destination text) returns uuid
language sql stable set search_path = public as $$
  select a.id
  from public.areas a
  cross join lateral (values (1, coalesce(p_destination, '')), (2, coalesce(p_region, ''))) v(rnk, nm)
  where v.nm <> ''
    and (lower(trim(a.name_en)) = lower(trim(v.nm))
         or exists (select 1 from regexp_split_to_table(a.market_names, '\s*[\n,]\s*') x
                    where x <> '' and lower(trim(x)) = lower(trim(v.nm))))
  order by v.rnk, a.sort_order
  limit 1;
$$;

create or replace function public.market_unit_label(p_category text, p_lang text, p_plural boolean default false) returns text
language sql immutable set search_path = public as $$
  select case p_lang
    when 'ar' then case p_category
      when 'apartment' then case when p_plural then 'شقق' else 'شقة' end
      when 'duplex'    then 'دوبلكس'
      when 'penthouse' then 'بنتهاوس'
      when 'villa'     then case when p_plural then 'فيلات' else 'فيلا' end
      when 'townhouse' then 'تاون هاوس'
      when 'twinhouse' then 'توين هاوس'
      when 'studio'    then case when p_plural then 'استوديوهات' else 'استوديو' end
      when 'chalet'    then case when p_plural then 'شاليهات' else 'شاليه' end
      when 'office'    then case when p_plural then 'مكاتب' else 'مكتب' end
      when 'retail'    then case when p_plural then 'محلات' else 'محل' end
      else null end
    else case p_category
      when 'apartment' then 'Apartment'
      when 'duplex'    then 'Duplex'
      when 'penthouse' then 'Penthouse'
      when 'villa'     then 'Villa'
      when 'townhouse' then 'Townhouse'
      when 'twinhouse' then 'Twin house'
      when 'studio'    then 'Studio'
      when 'chalet'    then 'Chalet'
      when 'office'    then 'Office'
      when 'retail'    then 'Shop'
      else null end || case when p_plural and p_category = 'duplex' then 'es' when p_plural then 's' else '' end
  end;
$$;

-- 3. Publish: market data → website pages ------------------------------
--    p_ids: the market projects that changed (null = all of them).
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
        select id into v_dev from public.developers where lower(trim(name_en)) = lower(trim(g.developer)) limit 1;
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

revoke all on function public.market_publish(uuid[]) from public, anon;
grant execute on function public.market_publish(uuid[]) to authenticated;
revoke all on function public.dose_unique_slug(text, text) from public, anon;
grant execute on function public.dose_unique_slug(text, text) to authenticated;

-- Map locations found later ("Find map locations") reach the website page too.
create or replace function public.market_coords_to_site() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.project_id is not null and new.latitude is not null then
    update public.projects set latitude = new.latitude, longitude = new.longitude
    where id = new.project_id and (latitude is null or (market_key is not null and market_sync));
  end if;
  return new;
end $$;
drop trigger if exists market_coords_to_site on public.market_projects;
create trigger market_coords_to_site after update of latitude, longitude on public.market_projects
  for each row when (new.latitude is distinct from old.latitude or new.longitude is distinct from old.longitude)
  execute function public.market_coords_to_site();

-- 4. Import: per-area clean-up, and the website is updated too ----------
--    (same as 09-partner-tools.sql, plus payload.areas and market_publish)
create or replace function public.market_import(payload jsonb, prune boolean default true)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  p jsonb; r public.market_projects; pid uuid;
  n_new int := 0; n_upd int := 0; n_units int := 0; n_del int := 0; n int;
  lists text[]; keys text[]; areas text[]; i int := 0; part_ids uuid[] := '{}';
  batch uuid := coalesce(nullif(payload->>'batch','')::uuid, gen_random_uuid());
  is_final boolean := coalesce((payload->>'final')::boolean, true);
  base int := coalesce((payload->>'offset')::int, 0);
  site jsonb;
begin
  if not public.is_admin() then raise exception 'Only admins can import market data'; end if;
  if jsonb_typeof(payload->'projects') <> 'array' then raise exception 'The file has no projects'; end if;

  if jsonb_typeof(payload->'lists') = 'array' then
    select array_agg(x) into lists from jsonb_array_elements_text(payload->'lists') x;
  else
    select array_agg(distinct x->>'list_name') into lists from jsonb_array_elements(payload->'projects') x;
  end if;
  if jsonb_typeof(payload->'keep_keys') = 'array' then
    select array_agg(x) into keys from jsonb_array_elements_text(payload->'keep_keys') x;
  else
    select array_agg(x->>'key') into keys from jsonb_array_elements(payload->'projects') x;
  end if;
  if jsonb_typeof(payload->'areas') = 'array' then
    select array_agg(lower(x)) into areas from jsonb_array_elements_text(payload->'areas') x;
  end if;

  for p in select * from jsonb_array_elements(payload->'projects') loop
    i := i + 1;
    r := jsonb_populate_record(null::public.market_projects, p);
    if coalesce(r.key, '') = '' or coalesce(r.name, '') = '' or coalesce(r.list_name, '') = '' then
      raise exception 'Project % has no name', base + i;
    end if;
    select id into pid from public.market_projects where key = r.key;
    if pid is null then
      insert into public.market_projects (key, list_name, region, destination, developer, name, status, phases,
        map_url, latitude, longitude, finishing, delivery, payment_plan, cash_discount, maintenance, club_fees,
        parking_fees, company_profile, project_area, unit_kinds, facilities, consultant, land_allocation,
        ministerial_decree, launches, source_file, sort_order)
      values (r.key, r.list_name, coalesce(r.region,''), coalesce(r.destination,''), coalesce(r.developer,''), r.name,
        coalesce(r.status,'under_construction'), coalesce(r.phases,''), coalesce(r.map_url,''), r.latitude, r.longitude,
        coalesce(r.finishing,''), coalesce(r.delivery,''), coalesce(r.payment_plan,''), coalesce(r.cash_discount,''),
        coalesce(r.maintenance,''), coalesce(r.club_fees,''), coalesce(r.parking_fees,''), coalesce(r.company_profile,''),
        coalesce(r.project_area,''), coalesce(r.unit_kinds,''), coalesce(r.facilities,''), coalesce(r.consultant,''),
        coalesce(r.land_allocation,''), coalesce(r.ministerial_decree,''), coalesce(r.launches,''),
        coalesce(payload->>'file_name',''), base + i)
      returning id into pid;
      n_new := n_new + 1;
    else
      update public.market_projects set list_name = r.list_name, region = coalesce(r.region,''),
        destination = coalesce(r.destination,''), developer = coalesce(r.developer,''), name = r.name,
        status = coalesce(r.status,'under_construction'), phases = coalesce(r.phases,''),
        geo_checked_at = case when map_url is distinct from coalesce(r.map_url,'') then null else geo_checked_at end,
        map_url = coalesce(r.map_url,''),
        latitude = coalesce(r.latitude, latitude), longitude = coalesce(r.longitude, longitude),
        finishing = coalesce(r.finishing,''), delivery = coalesce(r.delivery,''), payment_plan = coalesce(r.payment_plan,''),
        cash_discount = coalesce(r.cash_discount,''), maintenance = coalesce(r.maintenance,''),
        club_fees = coalesce(r.club_fees,''), parking_fees = coalesce(r.parking_fees,''),
        company_profile = coalesce(r.company_profile,''), project_area = coalesce(r.project_area,''),
        unit_kinds = coalesce(r.unit_kinds,''), facilities = coalesce(r.facilities,''),
        consultant = coalesce(r.consultant,''), land_allocation = coalesce(r.land_allocation,''),
        ministerial_decree = coalesce(r.ministerial_decree,''), launches = coalesce(r.launches,''),
        source_file = coalesce(payload->>'file_name',''), sort_order = base + i, updated_at = now()
      where id = pid;
      delete from public.market_units where market_project_id = pid;
      n_upd := n_upd + 1;
    end if;
    part_ids := part_ids || pid;

    insert into public.market_units (market_project_id, phase, unit_type, category, bedrooms, land_from, land_to,
      bua_from, bua_to, garden_from, garden_to, price_from, price_to, ppm_from, ppm_to, finishing, delivery,
      payment_plan, cash_discount, sort_order)
    select pid, coalesce(u.phase,''), coalesce(u.unit_type,''), coalesce(u.category,'other'), u.bedrooms,
      u.land_from, u.land_to, u.bua_from, u.bua_to, u.garden_from, u.garden_to, u.price_from, u.price_to,
      u.ppm_from, u.ppm_to, coalesce(u.finishing,''), coalesce(u.delivery,''), coalesce(u.payment_plan,''),
      coalesce(u.cash_discount,''), o::int
    from jsonb_array_elements(coalesce(p->'units','[]'::jsonb)) with ordinality as e(j, o),
         jsonb_populate_record(null::public.market_units, e.j) as u;
    get diagnostics n = row_count;
    n_units := n_units + n;
  end loop;

  -- Link to a hand-made website page of the same name (pages made from the files are linked by market_publish).
  update public.market_projects mp set project_id = pr.id
  from public.projects pr
  where mp.project_id is null and pr.market_key is null and lower(trim(pr.name_en)) = lower(trim(mp.name));

  if prune and is_final and lists is not null and keys is not null then
    if areas is not null then
      delete from public.market_projects
      where lower(list_name || '|' || destination) = any(areas) and not (key = any(keys));
    else
      delete from public.market_projects where list_name = any(lists) and not (key = any(keys));
    end if;
    get diagnostics n_del = row_count;
  end if;

  site := public.market_publish(part_ids);

  insert into public.market_imports as mi (id, file_name, lists, projects, units, added, updated, removed, user_email)
  values (batch, coalesce(payload->>'file_name',''), coalesce(lists, '{}'), n_new + n_upd, n_units, n_new, n_upd, n_del,
          coalesce((select email from public.profiles where id = auth.uid()), ''))
  on conflict (id) do update set projects = mi.projects + excluded.projects, units = mi.units + excluded.units,
    added = mi.added + excluded.added, updated = mi.updated + excluded.updated, removed = mi.removed + excluded.removed;

  return jsonb_build_object('added', n_new, 'updated', n_upd, 'removed', n_del, 'units', n_units) || site;
end $$;

revoke all on function public.market_import(jsonb, boolean) from public, anon;
grant execute on function public.market_import(jsonb, boolean) to authenticated;

-- 5. Put everything already imported on the website now.
select public.market_publish(null) as result;
