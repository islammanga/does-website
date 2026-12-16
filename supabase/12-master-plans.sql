-- =====================================================================
--  12 — MASTER PLANS ON THE SATELLITE MAP
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  A master plan is an image (stored in the public `media` bucket) laid over
--  the satellite map at the compound's real position. An admin places it in
--  Admin → Master plans by moving, turning and sizing it until its roads match
--  the satellite photo. We store that placement (centre, size in metres,
--  rotation) and the four corners the map needs.
--
--  Who sees what:
--    * visitors: published plans of published website projects;
--    * partners: every published plan (also market-map projects);
--    * admins:   everything, and only they can change anything.
-- =====================================================================

create table if not exists public.master_plans (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid references public.projects(id) on delete cascade,
  market_project_id uuid references public.market_projects(id) on delete set null,
  name              text not null default '',
  image_path        text not null,
  image_width       int  not null check (image_width  between 16 and 8192),
  image_height      int  not null check (image_height between 16 and 8192),
  center_lat        numeric not null check (center_lat between 20 and 33),
  center_lng        numeric not null check (center_lng between 24 and 38),
  width_m           numeric not null check (width_m  between 20 and 50000),
  height_m          numeric not null check (height_m between 20 and 50000),
  rotation          numeric not null default 0 check (rotation > -360 and rotation < 360),
  corners           jsonb   not null,   -- [[lng,lat] top-left, top-right, bottom-right, bottom-left]
  opacity           numeric not null default 0.9 check (opacity between 0.2 and 1),
  is_published      boolean not null default false,
  sort_order        int     not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint master_plans_linked check (project_id is not null or market_project_id is not null),
  constraint master_plans_corners check (jsonb_typeof(corners) = 'array' and jsonb_array_length(corners) = 4)
);
create index if not exists master_plans_project_idx on public.master_plans (project_id);
create index if not exists master_plans_market_idx  on public.master_plans (market_project_id);

drop trigger if exists touch_master_plans on public.master_plans;
create trigger touch_master_plans before update on public.master_plans
  for each row execute function public.touch_updated_at();
drop trigger if exists audit_master_plans on public.master_plans;
create trigger audit_master_plans after insert or update or delete on public.master_plans
  for each row execute function public.write_audit();

alter table public.master_plans enable row level security;
drop policy if exists dose_master_plans_read  on public.master_plans;
drop policy if exists dose_master_plans_admin on public.master_plans;
create policy dose_master_plans_read on public.master_plans for select using (
  public.is_admin()
  or (is_published and public.is_member())
  or (is_published and project_id is not null
      and exists (select 1 from public.projects p where p.id = project_id and p.is_published))
);
create policy dose_master_plans_admin on public.master_plans for all
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.master_plans from anon, authenticated;
grant select on public.master_plans to anon;
grant select, insert, update, delete on public.master_plans to authenticated;
grant all on public.master_plans to service_role;

select 'Master plans ready.' as result;
