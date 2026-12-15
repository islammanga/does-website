-- =====================================================================
--  11 — EXACT ORDER FOR THE PARTNER CSV EXPORT (Phase 5)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Supabase sends at most 1,000 rows per request, so the dashboard's
--  "Download Excel (CSV)" now fetches the units 1,000 at a time. For the
--  pieces to join up exactly, the order must never tie: two projects can
--  share a name (e.g. in two lists), so the project id and unit id break ties.
--  Same columns and permissions as in 09; only the "order by" changed.
-- =====================================================================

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
  order by mp.region, lower(mp.name), mp.id, u.sort_order, u.id
  limit 20000;
$$;

select 'Market export order fixed.' as result;
