-- =====================================================================
--  09 — PARTNER TOOLS: FAVOURITES, SHORTLIST FILTER, MAP LOOK-UPS (Phase 5)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
-- =====================================================================

-- 1. Favourites: each partner's starred market projects. A partner sees and
--    changes only their own stars; nobody else (admins included) reads them.
create table if not exists public.favorites (
  user_id            uuid not null default auth.uid() references auth.users(id) on delete cascade,
  market_project_id  uuid not null references public.market_projects(id) on delete cascade,
  created_at         timestamptz not null default now(),
  primary key (user_id, market_project_id)
);
create index if not exists favorites_project_idx on public.favorites(market_project_id);

alter table public.favorites enable row level security;
drop policy if exists dose_favorites_read   on public.favorites;
drop policy if exists dose_favorites_insert on public.favorites;
drop policy if exists dose_favorites_delete on public.favorites;
create policy dose_favorites_read   on public.favorites for select using (user_id = auth.uid() and public.is_member());
create policy dose_favorites_insert on public.favorites for insert with check (user_id = auth.uid() and public.is_member());
create policy dose_favorites_delete on public.favorites for delete using (user_id = auth.uid() and public.is_member());

revoke all on public.favorites from anon;
revoke truncate, trigger, references, update on public.favorites from authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;

-- 2. Map look-ups: short Google Maps links (maps.app.goo.gl) are opened once by
--    Admin → Market data import → "Find map locations"; this marks the ones tried.
alter table public.market_projects add column if not exists geo_checked_at timestamptz;

-- 3. The dashboard filters gain "only my shortlist" (p_favorites). The old
--    versions (without it) are dropped first, then all three are recreated.
drop function if exists public.market_search(text, text, text, text, text, int, numeric, numeric, text, text, boolean, text, int, int);
drop function if exists public.market_export(text, text, text, text, text, int, numeric, numeric, text, text, boolean);
drop function if exists public.market_match(text, text, text, text, text, int, numeric, numeric, text, text, boolean);

create or replace function public.market_match(
  p_q text default null, p_list text default null, p_region text default null, p_destination text default null,
  p_category text default null, p_beds int default null, p_price_min numeric default null, p_price_max numeric default null,
  p_finishing text default null, p_status text default null, p_has_map boolean default null, p_favorites boolean default null)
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
    and (p_favorites is not true or exists (select 1 from public.favorites f where f.market_project_id = mp.id and f.user_id = auth.uid()))
    and (p_category is null or u.category = p_category)
    and (p_beds is null or (p_beds >= 4 and u.bedrooms >= 4) or u.bedrooms = p_beds)
    and (p_price_min is null or coalesce(u.price_to, u.price_from) >= p_price_min)
    and (p_price_max is null or u.price_from <= p_price_max)
    and (p_finishing is null or coalesce(nullif(u.finishing,''), mp.finishing) ilike '%' || p_finishing || '%');
$$;

create or replace function public.market_search(
  p_q text default null, p_list text default null, p_region text default null, p_destination text default null,
  p_category text default null, p_beds int default null, p_price_min numeric default null, p_price_max numeric default null,
  p_finishing text default null, p_status text default null, p_has_map boolean default null, p_favorites boolean default null,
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
    from public.market_match(p_q, p_list, p_region, p_destination, p_category, p_beds, p_price_min, p_price_max,
                             p_finishing, p_status, p_has_map, p_favorites) mm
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
  p_finishing text default null, p_status text default null, p_has_map boolean default null, p_favorites boolean default null)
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
  from public.market_match(p_q, p_list, p_region, p_destination, p_category, p_beds, p_price_min, p_price_max,
                           p_finishing, p_status, p_has_map, p_favorites) mm
  join public.market_projects mp on mp.id = mm.pid
  join public.market_units u on u.id = mm.uid
  order by mp.region, lower(mp.name), u.sort_order
  limit 20000;
$$;

do $$
declare f text;
  sig text := 'text, text, text, text, text, int, numeric, numeric, text, text, boolean, boolean';
begin
  foreach f in array array['market_match(' || sig || ')', 'market_search(' || sig || ', text, int, int)', 'market_export(' || sig || ')']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- 4. Import in parts. The import page now sends large files in several smaller
--    requests (each one its own transaction). All parts share a batch id, so
--    they add up to one row in market_imports, and only the final part removes
--    projects that are no longer in the file (using the full key list).
--      payload.batch      uuid shared by every part (optional)
--      payload.final      true on the last part (default true)
--      payload.lists      every list in the file (default: lists in this part)
--      payload.keep_keys  every project key in the file (default: keys in this part)
create or replace function public.market_import(payload jsonb, prune boolean default true)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  p jsonb; r public.market_projects; pid uuid;
  n_new int := 0; n_upd int := 0; n_units int := 0; n_del int := 0; n int;
  lists text[]; keys text[]; i int := 0;
  batch uuid := coalesce(nullif(payload->>'batch','')::uuid, gen_random_uuid());
  is_final boolean := coalesce((payload->>'final')::boolean, true);
  base int := coalesce((payload->>'offset')::int, 0);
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
        -- a new map link is looked up again; coordinates typed in by hand survive a file with only a short link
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
        source_file = coalesce(payload->>'file_name',''), sort_order = base + i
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

  if prune and is_final and lists is not null and keys is not null then
    delete from public.market_projects where list_name = any(lists) and not (key = any(keys));
    get diagnostics n_del = row_count;
  end if;

  insert into public.market_imports as mi (id, file_name, lists, projects, units, added, updated, removed, user_email)
  values (batch, coalesce(payload->>'file_name',''), coalesce(lists, '{}'), n_new + n_upd, n_units, n_new, n_upd, n_del,
          coalesce((select email from public.profiles where id = auth.uid()), ''))
  on conflict (id) do update set projects = mi.projects + excluded.projects, units = mi.units + excluded.units,
    added = mi.added + excluded.added, updated = mi.updated + excluded.updated, removed = mi.removed + excluded.removed;

  return jsonb_build_object('added', n_new, 'updated', n_upd, 'removed', n_del, 'units', n_units);
end $$;

revoke all on function public.market_import(jsonb, boolean) from public, anon;
grant execute on function public.market_import(jsonb, boolean) to authenticated;

select 'Partner tools ready.' as result;
