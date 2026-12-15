-- =====================================================================
--  07 — PARTNER "MARKET MAP" DATA (Phase 5)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  The market map is the full list of projects and unit prices that partners
--  see in /dashboard. It comes from Excel files (one block per project, one
--  row per unit) uploaded in Admin → Market data import.
--
--  It is kept apart from the website's own `projects` table on purpose:
--    * visitors can never read it (members only), whatever its contents;
--    * each import can replace a whole list without touching the website's
--      hand-written projects, photos or Arabic text;
--    * a market project can point at a website project (project_id), which
--      gives partners a "View on website" link.
-- =====================================================================

create table if not exists public.market_projects (
  id                 uuid primary key default gen_random_uuid(),
  key                text unique not null,          -- list|destination|developer|project, lower-case; used to match on re-import
  list_name          text not null,                 -- the sheet's title row, e.g. "Ready To Move - New Cairo"
  region             text not null default '',      -- e.g. "New Cairo", "New Capital", "West Cairo"
  destination        text not null default '',      -- e.g. "R7", "Golden Square", "Sheikh Zayed"
  developer          text not null default '',
  name               text not null,
  status             text not null default 'under_construction'
                       check (status in ('ready','under_construction')),
  phases             text default '',
  map_url            text default '',
  latitude           numeric,
  longitude          numeric,
  finishing          text default '',
  delivery           text default '',
  payment_plan       text default '',
  cash_discount      text default '',
  maintenance        text default '',
  club_fees          text default '',
  parking_fees       text default '',
  company_profile    text default '',
  project_area       text default '',
  unit_kinds         text default '',
  facilities         text default '',
  consultant         text default '',
  land_allocation    text default '',
  ministerial_decree text default '',
  launches           text default '',
  project_id         uuid references public.projects(id) on delete set null,  -- the website page, if there is one
  source_file        text default '',
  sort_order         int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists market_projects_list_idx on public.market_projects(list_name);
create index if not exists market_projects_region_idx on public.market_projects(region);

create table if not exists public.market_units (
  id                 uuid primary key default gen_random_uuid(),
  market_project_id  uuid not null references public.market_projects(id) on delete cascade,
  phase              text default '',
  unit_type          text not null default '',
  category           text not null default 'other',   -- apartment, duplex, penthouse, villa, townhouse, twinhouse, studio, chalet, office, retail, other
  bedrooms           int,                             -- null when the sheet doesn't say
  land_from          numeric, land_to   numeric,
  bua_from           numeric, bua_to    numeric,
  garden_from        numeric, garden_to numeric,
  price_from         numeric, price_to  numeric,
  ppm_from           numeric, ppm_to    numeric,      -- price per m²
  finishing          text default '',
  delivery           text default '',
  payment_plan       text default '',
  cash_discount      text default '',
  sort_order         int not null default 0
);
create index if not exists market_units_project_idx on public.market_units(market_project_id);
create index if not exists market_units_price_idx on public.market_units(price_from);

-- One row per upload, so admins can see when the data was last refreshed.
create table if not exists public.market_imports (
  id           uuid primary key default gen_random_uuid(),
  file_name    text not null default '',
  lists        text[] not null default '{}',
  projects     int not null default 0,
  units        int not null default 0,
  added        int not null default 0,
  updated      int not null default 0,
  removed      int not null default 0,
  user_id      uuid default auth.uid(),
  user_email   text default '',
  created_at   timestamptz not null default now()
);

drop trigger if exists touch_market_projects on public.market_projects;
create trigger touch_market_projects before update on public.market_projects
  for each row execute function public.touch_updated_at();

-- Security: members read, admins write. Visitors (anon) get no grant at all.
alter table public.market_projects enable row level security;
alter table public.market_units    enable row level security;
alter table public.market_imports  enable row level security;

drop policy if exists dose_market_projects_read  on public.market_projects;
drop policy if exists dose_market_projects_admin on public.market_projects;
drop policy if exists dose_market_units_read     on public.market_units;
drop policy if exists dose_market_units_admin    on public.market_units;
drop policy if exists dose_market_imports_read   on public.market_imports;
drop policy if exists dose_market_imports_admin  on public.market_imports;
create policy dose_market_projects_read  on public.market_projects for select using (public.is_member());
create policy dose_market_projects_admin on public.market_projects for all using (public.is_admin()) with check (public.is_admin());
create policy dose_market_units_read     on public.market_units for select using (public.is_member());
create policy dose_market_units_admin    on public.market_units for all using (public.is_admin()) with check (public.is_admin());
create policy dose_market_imports_read   on public.market_imports for select using (public.is_admin());
create policy dose_market_imports_admin  on public.market_imports for all using (public.is_admin()) with check (public.is_admin());

revoke all on public.market_projects, public.market_units, public.market_imports from anon;
revoke truncate, trigger, references on public.market_projects, public.market_units, public.market_imports from authenticated;
grant select, insert, update, delete on public.market_projects, public.market_units, public.market_imports to authenticated;
grant all on public.market_projects, public.market_units, public.market_imports to service_role;

-- ---------------------------------------------------------------------
-- Import: one call, one transaction. Either the whole file goes in or
-- nothing changes. Runs with the caller's rights, so RLS still applies.
--   payload = { file_name, projects: [ {key, list_name, ..., units: [ {...} ]} ] }
--   prune   = remove projects of the same lists that are not in the file
-- ---------------------------------------------------------------------
create or replace function public.market_import(payload jsonb, prune boolean default true)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  p jsonb; r public.market_projects; pid uuid;
  n_new int := 0; n_upd int := 0; n_units int := 0; n_del int := 0; n int;
  lists text[]; keys text[]; i int := 0;
begin
  if not public.is_admin() then raise exception 'Only admins can import market data'; end if;
  if jsonb_typeof(payload->'projects') <> 'array' or jsonb_array_length(payload->'projects') = 0 then
    raise exception 'The file has no projects';
  end if;
  select array_agg(distinct x->>'list_name'), array_agg(x->>'key')
    into lists, keys from jsonb_array_elements(payload->'projects') x;

  for p in select * from jsonb_array_elements(payload->'projects') loop
    i := i + 1;
    r := jsonb_populate_record(null::public.market_projects, p);
    if coalesce(r.key, '') = '' or coalesce(r.name, '') = '' or coalesce(r.list_name, '') = '' then
      raise exception 'Project % has no name', i;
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
        coalesce(payload->>'file_name',''), i)
      returning id into pid;
      n_new := n_new + 1;
    else
      -- project_id (the website link) is kept: it is set by hand, not by the file.
      update public.market_projects set list_name = r.list_name, region = coalesce(r.region,''),
        destination = coalesce(r.destination,''), developer = coalesce(r.developer,''), name = r.name,
        status = coalesce(r.status,'under_construction'), phases = coalesce(r.phases,''), map_url = coalesce(r.map_url,''),
        -- coordinates typed in by hand survive a re-import of a file that only has a short map link
        latitude = coalesce(r.latitude, latitude), longitude = coalesce(r.longitude, longitude), finishing = coalesce(r.finishing,''),
        delivery = coalesce(r.delivery,''), payment_plan = coalesce(r.payment_plan,''),
        cash_discount = coalesce(r.cash_discount,''), maintenance = coalesce(r.maintenance,''),
        club_fees = coalesce(r.club_fees,''), parking_fees = coalesce(r.parking_fees,''),
        company_profile = coalesce(r.company_profile,''), project_area = coalesce(r.project_area,''),
        unit_kinds = coalesce(r.unit_kinds,''), facilities = coalesce(r.facilities,''),
        consultant = coalesce(r.consultant,''), land_allocation = coalesce(r.land_allocation,''),
        ministerial_decree = coalesce(r.ministerial_decree,''), launches = coalesce(r.launches,''),
        source_file = coalesce(payload->>'file_name',''), sort_order = i
      where id = pid;
      delete from public.market_units where market_project_id = pid;
      n_upd := n_upd + 1;
    end if;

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

  -- Link to the website page of the same name (gives partners a "View on website" button).
  update public.market_projects mp set project_id = pr.id
  from public.projects pr
  where mp.project_id is null and lower(trim(pr.name_en)) = lower(trim(mp.name));

  if prune then
    delete from public.market_projects where list_name = any(lists) and not (key = any(keys));
    get diagnostics n_del = row_count;
  end if;

  insert into public.market_imports (file_name, lists, projects, units, added, updated, removed, user_email)
  values (coalesce(payload->>'file_name',''), lists, n_new + n_upd, n_units, n_new, n_upd, n_del,
          coalesce((select email from public.profiles where id = auth.uid()), ''));

  return jsonb_build_object('added', n_new, 'updated', n_upd, 'removed', n_del, 'units', n_units);
end $$;

revoke all on function public.market_import(jsonb, boolean) from public, anon;
grant execute on function public.market_import(jsonb, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- Dashboard filters. market_match is the one place the filters live: it
-- returns every (project, unit) pair that matches. market_search groups
-- them into projects for the list and map; market_export lists the units
-- for the Excel/CSV download. All run with the caller's rights (RLS).
-- ---------------------------------------------------------------------
create or replace function public.market_match(
  p_q text default null, p_list text default null, p_region text default null, p_destination text default null,
  p_category text default null, p_beds int default null, p_price_min numeric default null, p_price_max numeric default null,
  p_finishing text default null, p_status text default null, p_has_map boolean default null)
returns table (pid uuid, uid uuid)
language sql stable security invoker set search_path = public as $$
  select mp.id, u.id
  from public.market_projects mp
  join public.market_units u on u.market_project_id = mp.id
  where (p_q is null or mp.name ilike '%' || p_q || '%' or mp.developer ilike '%' || p_q || '%' or mp.destination ilike '%' || p_q || '%')
    and (p_list is null or mp.list_name = p_list)
    and (p_region is null or mp.region = p_region)
    and (p_destination is null or mp.destination = p_destination)
    and (p_status is null or mp.status = p_status)
    and (p_has_map is null or (mp.latitude is not null) = p_has_map)
    and (p_category is null or u.category = p_category)
    and (p_beds is null or (p_beds >= 4 and u.bedrooms >= 4) or u.bedrooms = p_beds)
    and (p_price_min is null or coalesce(u.price_to, u.price_from) >= p_price_min)
    and (p_price_max is null or u.price_from <= p_price_max)
    and (p_finishing is null or coalesce(nullif(u.finishing,''), mp.finishing) ilike '%' || p_finishing || '%');
$$;

create or replace function public.market_search(
  p_q text default null, p_list text default null, p_region text default null, p_destination text default null,
  p_category text default null, p_beds int default null, p_price_min numeric default null, p_price_max numeric default null,
  p_finishing text default null, p_status text default null, p_has_map boolean default null,
  p_sort text default 'name', p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, name text, developer text, list_name text, region text, destination text, status text,
  latitude numeric, longitude numeric, delivery text, payment_plan text, finishing text, project_id uuid,
  units int, price_min numeric, price_max numeric, ppm_min numeric, ppm_max numeric,
  bua_min numeric, bua_max numeric, beds_min int, beds_max int, categories text[], total bigint)
language sql stable security invoker set search_path = public as $$
  with m as (
    select mm.pid as mid,
           count(*)::int as n_units,
           min(u.price_from) as p_min, max(coalesce(u.price_to, u.price_from)) as p_max,
           min(u.ppm_from) as m_min, max(coalesce(u.ppm_to, u.ppm_from)) as m_max,
           min(u.bua_from) as b_min, max(coalesce(u.bua_to, u.bua_from)) as b_max,
           min(u.bedrooms) as r_min, max(u.bedrooms) as r_max,
           array_agg(distinct u.category) as cats
    from public.market_match(p_q, p_list, p_region, p_destination, p_category, p_beds, p_price_min, p_price_max, p_finishing, p_status, p_has_map) mm
    join public.market_units u on u.id = mm.uid
    group by mm.pid
  )
  select mp.id, mp.name, mp.developer, mp.list_name, mp.region, mp.destination, mp.status,
         mp.latitude, mp.longitude, mp.delivery, mp.payment_plan, mp.finishing, mp.project_id,
         m.n_units, m.p_min, m.p_max, m.m_min, m.m_max, m.b_min, m.b_max, m.r_min, m.r_max,
         m.cats, count(*) over ()
  from m join public.market_projects mp on mp.id = m.mid
  order by
    case when p_sort = 'price' then m.p_min end asc nulls last,
    case when p_sort = 'price_desc' then m.p_max end desc nulls last,
    case when p_sort = 'ppm' then m.m_min end asc nulls last,
    case when p_sort = 'developer' then lower(mp.developer) end asc,
    lower(mp.name) asc
  limit least(greatest(p_limit, 1), 1000) offset greatest(p_offset, 0);
$$;

create or replace function public.market_export(
  p_q text default null, p_list text default null, p_region text default null, p_destination text default null,
  p_category text default null, p_beds int default null, p_price_min numeric default null, p_price_max numeric default null,
  p_finishing text default null, p_status text default null, p_has_map boolean default null)
returns table (
  list_name text, region text, destination text, developer text, project text, status text, phase text,
  unit_type text, category text, bedrooms int, bua_from numeric, bua_to numeric, garden_from numeric, garden_to numeric,
  land_from numeric, land_to numeric, price_from numeric, price_to numeric, ppm_from numeric, ppm_to numeric,
  finishing text, delivery text, payment_plan text, cash_discount text, maintenance text, club_fees text,
  parking_fees text, map_url text)
language sql stable security invoker set search_path = public as $$
  select mp.list_name, mp.region, mp.destination, mp.developer, mp.name, mp.status, u.phase,
         u.unit_type, u.category, u.bedrooms, u.bua_from, u.bua_to, u.garden_from, u.garden_to,
         u.land_from, u.land_to, u.price_from, u.price_to, u.ppm_from, u.ppm_to,
         coalesce(nullif(u.finishing,''), mp.finishing), coalesce(nullif(u.delivery,''), mp.delivery),
         coalesce(nullif(u.payment_plan,''), mp.payment_plan), coalesce(nullif(u.cash_discount,''), mp.cash_discount),
         mp.maintenance, mp.club_fees, mp.parking_fees, mp.map_url
  from public.market_match(p_q, p_list, p_region, p_destination, p_category, p_beds, p_price_min, p_price_max, p_finishing, p_status, p_has_map) mm
  join public.market_projects mp on mp.id = mm.pid
  join public.market_units u on u.id = mm.uid
  order by mp.region, lower(mp.name), u.sort_order
  limit 20000;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'market_match(text, text, text, text, text, int, numeric, numeric, text, text, boolean)',
    'market_search(text, text, text, text, text, int, numeric, numeric, text, text, boolean, text, int, int)',
    'market_export(text, text, text, text, text, int, numeric, numeric, text, text, boolean)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

select 'Market map tables ready.' as result;
