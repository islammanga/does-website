-- =====================================================================
--  21 — UNDO A PRICE IMPORT (for 24 hours)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Before an import changes anything, a copy is kept of the price lists
--  (market_projects, market_units) and of what points at them: saved stars,
--  master plans and sent offers, plus which website pages, developers and
--  areas existed. Only the latest import's copy is kept.
--
--  market_import_undo(import) puts the price lists back, and the figures the
--  import calculated on the website pages (prices, sizes, unit cards, shown or
--  hidden), and removes the pages,
--  developers and areas the import made. A page someone has since used
--  (a lead, a master plan, a payment plan or partner details) is hidden
--  instead of deleted. Only the latest import, within 24 hours.
-- =====================================================================

create table if not exists public.market_import_backups (
  import_id     uuid primary key,
  created_at    timestamptz not null default now(),
  projects      jsonb not null default '[]',
  units         jsonb not null default '[]',
  favorites     jsonb not null default '[]',
  plan_links    jsonb not null default '[]',
  offer_links   jsonb not null default '[]',
  pages         jsonb not null default '[]',
  developer_ids uuid[] not null default '{}',
  area_ids      uuid[] not null default '{}',
  sold_back     jsonb not null default '[]',
  page_units    jsonb not null default '[]'
);
alter table public.market_import_backups enable row level security;
drop policy if exists dose_market_import_backups_read on public.market_import_backups;
create policy dose_market_import_backups_read on public.market_import_backups for select using (public.is_admin());
drop policy if exists dose_market_import_backups_admin on public.market_import_backups;
create policy dose_market_import_backups_admin on public.market_import_backups for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.market_import_backups to authenticated;
grant all on public.market_import_backups to service_role;

alter table public.market_imports
  add column if not exists undone_at timestamptz,
  add column if not exists undone_by text;

-- The copy. Security definer so it sees every partner's saved stars (their own rows only, otherwise).
create or replace function public.market_import_backup(p_import uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not public.is_admin() then raise exception 'Only admins can import market data'; end if;
  delete from public.market_import_backups where import_id <> p_import;
  insert into public.market_import_backups (import_id, projects, units, favorites, plan_links, offer_links, pages, page_units, developer_ids, area_ids)
  select p_import,
    coalesce((select jsonb_agg(to_jsonb(x)) from public.market_projects x), '[]'),
    coalesce((select jsonb_agg(to_jsonb(x)) from public.market_units x), '[]'),
    coalesce((select jsonb_agg(to_jsonb(x)) from public.favorites x where x.market_project_id is not null), '[]'),
    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'm', market_project_id)) from public.master_plans where market_project_id is not null), '[]'),
    coalesce((select jsonb_agg(jsonb_build_object('id', id, 'm', market_project_id)) from public.offers where market_project_id is not null), '[]'),
    coalesce((select jsonb_agg(to_jsonb(x)) from public.projects x), '[]'),
    coalesce((select jsonb_agg(to_jsonb(x)) from public.project_units x), '[]'),
    array(select id from public.developers), array(select id from public.areas)
  on conflict (import_id) do nothing;
end $function$;
revoke all on function public.market_import_backup(uuid) from public, anon;
grant execute on function public.market_import_backup(uuid) to authenticated;

-- The import, as in 19-price-changes.sql, plus the copy above.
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
  -- 21: one import or undo at a time; a copy of everything first, for Undo.
  perform pg_advisory_xact_lock(hashtext('dose_market_import'));
  if not exists (select 1 from public.market_import_backups where import_id = batch) then
    perform public.market_import_backup(batch);
  end if;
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

      -- A unit that is back in the sheet is no longer listed as sold (21: kept in the copy, for Undo).
      with back as (
        delete from public.market_units_sold s
        where s.market_key = r.key and exists (
          select 1 from jsonb_array_elements(coalesce(p->'units','[]'::jsonb)) as e(j), jsonb_populate_record(null::public.market_units, e.j) as u
          where public.market_unit_key(u.phase, u.unit_type, u.category, u.bedrooms, u.bua_from)
              = public.market_unit_key(s.phase, s.unit_type, s.category, s.bedrooms, s.bua_from))
        returning s.*)
      update public.market_import_backups set sold_back = sold_back || coalesce((select jsonb_agg(to_jsonb(back)) from back), '[]'::jsonb)
      where import_id = batch;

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

create or replace function public.market_import_undo(p_import uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  b public.market_import_backups; imp public.market_imports;
  cur_fav jsonb; cur_plan jsonb; cur_offer jsonb; cur_geo jsonb;
  snap uuid[]; pages uuid[]; n_pages int; n_gone int; n_units int; n_del int := 0; n_hid int := 0; n_dev int; n_area int;
begin
  if not public.is_admin() then raise exception 'Only admins can undo an import'; end if;
  perform pg_advisory_xact_lock(hashtext('dose_market_import'));
  select * into imp from public.market_imports where id = p_import;
  if imp.id is null then raise exception 'That import was not found'; end if;
  if imp.undone_at is not null then raise exception 'That import was already undone'; end if;
  if imp.created_at < now() - interval '24 hours' then raise exception 'An import can only be undone within 24 hours'; end if;
  if exists (select 1 from public.market_imports where created_at > imp.created_at) then
    raise exception 'Only the latest import can be undone';
  end if;
  select * into b from public.market_import_backups where import_id = p_import;
  if b.import_id is null then raise exception 'There is no copy to go back to for this import'; end if;

  select coalesce(array_agg((x->>'id')::uuid), '{}') into snap from jsonb_array_elements(b.projects) x;
  select coalesce(array_agg((x->>'id')::uuid), '{}') into pages from jsonb_array_elements(b.pages) x;

  -- What points at the price lists now (stars, links and map positions made since the import are kept).
  select coalesce(jsonb_agg(to_jsonb(x)), '[]') into cur_fav from public.favorites x where x.market_project_id is not null;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'm', market_project_id)), '[]') into cur_plan from public.master_plans where market_project_id is not null;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'm', market_project_id)), '[]') into cur_offer from public.offers where market_project_id is not null;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'map', map_url, 'lat', latitude, 'lng', longitude, 'geo', geo_checked_at)), '[]') into cur_geo
    from public.market_projects where geo_checked_at is not null;
  select count(*) into n_gone from public.market_projects where not (id = any(snap));
  -- 1. The price lists are put back from the copy as they were, update times included
  --    (deleted and inserted again: an update would stamp them with now).
  delete from public.market_projects;
  insert into public.market_projects select * from jsonb_populate_recordset(null::public.market_projects, b.projects);
  insert into public.market_units select * from jsonb_populate_recordset(null::public.market_units, b.units);
  get diagnostics n_units = row_count;
  -- 2. A map position checked since the import stays, if the map link is the same.
  update public.market_projects mp set latitude = (g->>'lat')::numeric, longitude = (g->>'lng')::numeric, geo_checked_at = (g->>'geo')::timestamptz
    from jsonb_array_elements(cur_geo) g
    where mp.id = (g->>'id')::uuid and mp.map_url = g->>'map'
      and (mp.geo_checked_at is distinct from (g->>'geo')::timestamptz or mp.latitude is distinct from (g->>'lat')::numeric
        or mp.longitude is distinct from (g->>'lng')::numeric);
  -- 3. Saved stars and links: those from before the import and those made since (where the project still exists).
  insert into public.favorites
    select f.* from jsonb_populate_recordset(null::public.favorites, cur_fav || b.favorites) f
    where exists (select 1 from public.market_projects mp where mp.id = f.market_project_id)
  on conflict do nothing;
  update public.master_plans m set market_project_id = (x->>'m')::uuid
    from jsonb_array_elements(cur_plan || b.plan_links) x
    where m.id = (x->>'id')::uuid and m.market_project_id is null
      and exists (select 1 from public.market_projects mp where mp.id = (x->>'m')::uuid);
  update public.offers o set market_project_id = (x->>'m')::uuid
    from jsonb_array_elements(cur_offer || b.offer_links) x
    where o.id = (x->>'id')::uuid and o.market_project_id is null
      and exists (select 1 from public.market_projects mp where mp.id = (x->>'m')::uuid);
  -- 4. Price-change history of this import goes; sold units it cleared come back.
  delete from public.market_price_changes where import_id = p_import;
  delete from public.market_units_sold where import_id = p_import;
  insert into public.market_units_sold select * from jsonb_populate_recordset(null::public.market_units_sold, b.sold_back) on conflict (id) do nothing;
  -- 5. Website pages: the figures the import calculates go back to the copy's, and so do the
  --    sample-unit cards and whether the page is shown (pages that follow the files only).
  update public.projects p set
      price_from = o.price_from, size_from = o.size_from, units_total = o.units_total,
      cash_discount_max = o.cash_discount_max, down_payment_pct = o.down_payment_pct,
      installment_years = o.installment_years, delivery_year = o.delivery_year, status = o.status,
      unit_types_en = o.unit_types_en, unit_types_ar = o.unit_types_ar, district = o.district,
      land_area_acres = o.land_area_acres, latitude = o.latitude, longitude = o.longitude,
      amenities_en = o.amenities_en, is_published = o.is_published, market_key = o.market_key
    from jsonb_populate_recordset(null::public.projects, b.pages) o
    where p.id = o.id and o.market_sync
      and (p.price_from, p.size_from, p.units_total, p.cash_discount_max, p.down_payment_pct, p.installment_years,
           p.delivery_year, p.status, p.unit_types_en, p.unit_types_ar, p.district, p.land_area_acres, p.latitude,
           p.longitude, p.amenities_en, p.is_published, p.market_key)
        is distinct from
          (o.price_from, o.size_from, o.units_total, o.cash_discount_max, o.down_payment_pct, o.installment_years,
           o.delivery_year, o.status, o.unit_types_en, o.unit_types_ar, o.district, o.land_area_acres, o.latitude,
           o.longitude, o.amenities_en, o.is_published, o.market_key);
  get diagnostics n_pages = row_count;
  delete from public.project_units u using jsonb_populate_recordset(null::public.projects, b.pages) o
    where u.project_id = o.id and o.market_sync;
  insert into public.project_units
    select x.* from jsonb_populate_recordset(null::public.project_units, b.page_units) x
    join jsonb_populate_recordset(null::public.projects, b.pages) o on o.id = x.project_id and o.market_sync
    where exists (select 1 from public.projects p where p.id = x.project_id)
  on conflict do nothing;
  -- 6. Pages, developers and areas the import made: deleted, or hidden when someone has used the page since.
  update public.projects p set is_published = false, units_total = 0
    where not (p.id = any(pages)) and p.market_key is not null and p.created_at >= b.created_at and p.is_published
      and (exists (select 1 from public.leads l where l.project_id = p.id)
        or exists (select 1 from public.master_plans m where m.project_id = p.id)
        or exists (select 1 from public.project_payment_plans x where x.project_id = p.id)
        or exists (select 1 from public.project_private x where x.project_id = p.id));
  get diagnostics n_hid = row_count;
  delete from public.projects p
    where not (p.id = any(pages)) and p.market_key is not null and p.created_at >= b.created_at
      and not exists (select 1 from public.leads l where l.project_id = p.id)
      and not exists (select 1 from public.master_plans m where m.project_id = p.id)
      and not exists (select 1 from public.project_payment_plans x where x.project_id = p.id)
      and not exists (select 1 from public.project_private x where x.project_id = p.id);
  get diagnostics n_del = row_count;
  delete from public.developers d
    where not (d.id = any(b.developer_ids)) and d.created_at >= b.created_at
      and d.sort_order = 1000 and d.name_ar = d.name_en and coalesce(d.logo_url, '') = ''
      and not exists (select 1 from public.projects p where p.developer_id = d.id);
  get diagnostics n_dev = row_count;
  delete from public.areas a
    where not (a.id = any(b.area_ids)) and a.created_at >= b.created_at
      and a.sort_order = 1000 and a.name_ar = a.name_en and coalesce(a.image_url, '') = ''
      and not exists (select 1 from public.projects p where p.area_id = a.id);
  get diagnostics n_area = row_count;

  update public.market_imports set undone_at = now(),
    undone_by = coalesce((select email from public.profiles where id = auth.uid()), '')
  where id = p_import;
  delete from public.market_import_backups where import_id = p_import;
  return jsonb_build_object('projects_removed', n_gone, 'units', n_units, 'pages_restored', n_pages, 'pages_deleted', n_del,
    'pages_hidden', n_hid, 'developers_deleted', n_dev, 'areas_deleted', n_area);
end $function$;
revoke all on function public.market_import_undo(uuid) from public, anon;
grant execute on function public.market_import_undo(uuid) to authenticated;

notify pgrst, 'reload schema';
select 'Import undo ready.' as result;
