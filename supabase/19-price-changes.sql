-- =====================================================================
--  19 — PRICE IMPORT: PRICE CHANGES AND SOLD UNITS
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Until now a new price sheet simply replaced a project's units. From now on
--  the import also keeps:
--    * market_price_changes: each unit whose starting price moved (was → now)
--    * market_units_sold:     each unit that is no longer in the sheet ("sold out"),
--                             including the units of projects that leave the files
--  The units themselves are still replaced as before, so the partner search,
--  the Excel export and the website only ever show units that are for sale.
--  A unit is the same unit in two sheets when phase, unit type, category,
--  bedrooms and "size from" match (see market_unit_key below).
--  Partners can read both lists; only admins (through the import) write them.
--  History older than a year is removed at each import.
-- =====================================================================

-- How a unit is recognised from one sheet to the next. The import page uses the same rule.
create or replace function public.market_unit_key(p_phase text, p_unit_type text, p_category text, p_bedrooms int, p_bua_from numeric)
returns text language sql immutable set search_path = public as $$
  select lower(trim(coalesce(p_phase, ''))) || '|' || lower(trim(coalesce(p_unit_type, ''))) || '|'
      || lower(coalesce(nullif(p_category, ''), 'other')) || '|' || coalesce(p_bedrooms::text, '') || '|'
      || coalesce(trim_scale(round(p_bua_from, 2))::text, '')
$$;

create table if not exists public.market_price_changes (
  id           uuid primary key default gen_random_uuid(),
  import_id    uuid,
  market_key   text not null,
  project_name text not null default '',
  region       text not null default '',
  destination  text not null default '',
  phase        text not null default '',
  unit_type    text not null default '',
  category     text not null default 'other',
  bedrooms     int,
  bua_from     numeric,
  bua_to       numeric,
  was_from     numeric,
  now_from     numeric,
  was_to       numeric,
  now_to       numeric,
  changed_at   timestamptz not null default now()
);
create index if not exists market_price_changes_key_idx on public.market_price_changes (market_key, changed_at desc);
create index if not exists market_price_changes_import_idx on public.market_price_changes (import_id);

create table if not exists public.market_units_sold (
  id           uuid primary key default gen_random_uuid(),
  import_id    uuid,
  market_key   text not null,
  project_name text not null default '',
  region       text not null default '',
  destination  text not null default '',
  phase        text not null default '',
  unit_type    text not null default '',
  category     text not null default 'other',
  bedrooms     int,
  bua_from     numeric,
  bua_to       numeric,
  price_from   numeric,
  price_to     numeric,
  sold_at      timestamptz not null default now()
);
create index if not exists market_units_sold_key_idx on public.market_units_sold (market_key, sold_at desc);
create index if not exists market_units_sold_import_idx on public.market_units_sold (import_id);

alter table public.market_price_changes enable row level security;
alter table public.market_units_sold enable row level security;
drop policy if exists dose_market_price_changes_read on public.market_price_changes;
create policy dose_market_price_changes_read on public.market_price_changes for select using (public.is_member());
drop policy if exists dose_market_price_changes_admin on public.market_price_changes;
create policy dose_market_price_changes_admin on public.market_price_changes for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists dose_market_units_sold_read on public.market_units_sold;
create policy dose_market_units_sold_read on public.market_units_sold for select using (public.is_member());
drop policy if exists dose_market_units_sold_admin on public.market_units_sold;
create policy dose_market_units_sold_admin on public.market_units_sold for all using (public.is_admin()) with check (public.is_admin());

-- Table access for signed-in users; the policies above decide which rows (as in 03-api-grants.sql).
grant select, insert, delete on public.market_price_changes, public.market_units_sold to authenticated;
grant all on public.market_price_changes, public.market_units_sold to service_role;

alter table public.market_imports
  add column if not exists sold int not null default 0,
  add column if not exists price_changes int not null default 0;

-- The import, as in 13-market-to-website.sql, plus the two lists above.
CREATE OR REPLACE FUNCTION public.market_import(payload jsonb, prune boolean DEFAULT true)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  p jsonb; r public.market_projects; pid uuid;
  n_new int := 0; n_upd int := 0; n_units int := 0; n_del int := 0; n int; n_sold int := 0; n_moved int := 0;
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
      -- 19: before the units are replaced, keep what changed: price moves, and units no longer in the sheet.
      insert into public.market_price_changes (import_id, market_key, project_name, region, destination,
        phase, unit_type, category, bedrooms, bua_from, bua_to, was_from, now_from, was_to, now_to)
      select batch, r.key, r.name, coalesce(r.region,''), coalesce(r.destination,''),
        o.phase, o.unit_type, o.category, o.bedrooms, o.bua_from, o.bua_to, o.price_from, nu.price_from, o.price_to, nu.price_to
      from (select distinct on (k) public.market_unit_key(x.phase, x.unit_type, x.category, x.bedrooms, x.bua_from) k, x.*
            from public.market_units x where x.market_project_id = pid order by k, x.sort_order) o
      join (select distinct on (k) public.market_unit_key(u.phase, u.unit_type, u.category, u.bedrooms, u.bua_from) k, u.price_from, u.price_to
            from jsonb_array_elements(coalesce(p->'units','[]'::jsonb)) as e(j), jsonb_populate_record(null::public.market_units, e.j) as u
            order by k) nu using (k)
      where o.price_from is not null and nu.price_from is not null and o.price_from <> nu.price_from;
      get diagnostics n = row_count;
      n_moved := n_moved + n;

      insert into public.market_units_sold (import_id, market_key, project_name, region, destination,
        phase, unit_type, category, bedrooms, bua_from, bua_to, price_from, price_to)
      select batch, r.key, r.name, coalesce(r.region,''), coalesce(r.destination,''),
        o.phase, o.unit_type, o.category, o.bedrooms, o.bua_from, o.bua_to, o.price_from, o.price_to
      from public.market_units o
      where o.market_project_id = pid
        and not exists (
          select 1 from jsonb_array_elements(coalesce(p->'units','[]'::jsonb)) as e(j), jsonb_populate_record(null::public.market_units, e.j) as u
          where public.market_unit_key(u.phase, u.unit_type, u.category, u.bedrooms, u.bua_from)
              = public.market_unit_key(o.phase, o.unit_type, o.category, o.bedrooms, o.bua_from));
      get diagnostics n = row_count;
      n_sold := n_sold + n;

      -- A unit that is back in the sheet is no longer listed as sold.
      delete from public.market_units_sold s
      where s.market_key = r.key and exists (
        select 1 from jsonb_array_elements(coalesce(p->'units','[]'::jsonb)) as e(j), jsonb_populate_record(null::public.market_units, e.j) as u
        where public.market_unit_key(u.phase, u.unit_type, u.category, u.bedrooms, u.bua_from)
            = public.market_unit_key(s.phase, s.unit_type, s.category, s.bedrooms, s.bua_from));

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
    -- 19: the units of projects that leave the files are kept as sold.
    insert into public.market_units_sold (import_id, market_key, project_name, region, destination,
      phase, unit_type, category, bedrooms, bua_from, bua_to, price_from, price_to)
    select batch, mp.key, mp.name, mp.region, mp.destination,
      u.phase, u.unit_type, u.category, u.bedrooms, u.bua_from, u.bua_to, u.price_from, u.price_to
    from public.market_projects mp join public.market_units u on u.market_project_id = mp.id
    where not (mp.key = any(keys))
      and case when areas is not null then lower(mp.list_name || '|' || mp.destination) = any(areas) else mp.list_name = any(lists) end;
    get diagnostics n = row_count;
    n_sold := n_sold + n;

    if areas is not null then
      delete from public.market_projects
      where lower(list_name || '|' || destination) = any(areas) and not (key = any(keys));
    else
      delete from public.market_projects where list_name = any(lists) and not (key = any(keys));
    end if;
    get diagnostics n_del = row_count;
  end if;

  site := public.market_publish(part_ids);

  insert into public.market_imports as mi (id, file_name, lists, projects, units, added, updated, removed, user_email, sold, price_changes)
  values (batch, coalesce(payload->>'file_name',''), coalesce(lists, '{}'), n_new + n_upd, n_units, n_new, n_upd, n_del,
          coalesce((select email from public.profiles where id = auth.uid()), ''), n_sold, n_moved)
  on conflict (id) do update set projects = mi.projects + excluded.projects, units = mi.units + excluded.units,
    added = mi.added + excluded.added, updated = mi.updated + excluded.updated, removed = mi.removed + excluded.removed,
    sold = mi.sold + excluded.sold, price_changes = mi.price_changes + excluded.price_changes;

  -- History older than a year is dropped.
  if is_final then
    delete from public.market_units_sold where sold_at < now() - interval '1 year';
    delete from public.market_price_changes where changed_at < now() - interval '1 year';
  end if;

  return jsonb_build_object('added', n_new, 'updated', n_upd, 'removed', n_del, 'units', n_units, 'sold', n_sold, 'price_changes', n_moved) || site;
end $function$;

select 'Price changes and sold units ready.' as result;
