-- =====================================================================
--  04 — ABOUT & CONTACT PAGES
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Adds the editable content for the About page (intro, three values,
--  team) and the Contact page (intro, opening hours, office map pin).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. New site settings
-- ---------------------------------------------------------------------
alter table public.site_settings
  -- About page
  add column if not exists about_intro_en        text default '',
  add column if not exists about_intro_ar        text default '',
  add column if not exists values_title_en       text default 'How we work',
  add column if not exists values_title_ar       text default 'كيف نعمل',
  add column if not exists value1_title_en       text default '',
  add column if not exists value1_title_ar       text default '',
  add column if not exists value1_body_en        text default '',
  add column if not exists value1_body_ar        text default '',
  add column if not exists value2_title_en       text default '',
  add column if not exists value2_title_ar       text default '',
  add column if not exists value2_body_en        text default '',
  add column if not exists value2_body_ar        text default '',
  add column if not exists value3_title_en       text default '',
  add column if not exists value3_title_ar       text default '',
  add column if not exists value3_body_en        text default '',
  add column if not exists value3_body_ar        text default '',
  add column if not exists team_title_en         text default 'The people you will talk to',
  add column if not exists team_title_ar         text default 'الفريق الذي ستتحدث معه',
  -- Contact page
  add column if not exists contact_intro_en      text default '',
  add column if not exists contact_intro_ar      text default '',
  add column if not exists hours_en              text default '',
  add column if not exists hours_ar              text default '',
  add column if not exists office_lat            numeric(9,6),
  add column if not exists office_lng            numeric(9,6);

-- ---------------------------------------------------------------------
-- 2. Team members (About page)
-- ---------------------------------------------------------------------
create table if not exists public.team_members (
  id            uuid primary key default gen_random_uuid(),
  name_en       text not null,
  name_ar       text not null default '',
  role_en       text default '',
  role_ar       text default '',
  photo_url     text default '',
  is_published  boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists touch_team_members on public.team_members;
create trigger touch_team_members before update on public.team_members
  for each row execute function public.touch_updated_at();
drop trigger if exists audit_team_members on public.team_members;
create trigger audit_team_members after insert or update or delete on public.team_members
  for each row execute function public.write_audit();

alter table public.team_members enable row level security;
drop policy if exists dose_team_read  on public.team_members;
drop policy if exists dose_team_admin on public.team_members;
create policy dose_team_read  on public.team_members for select using (is_published or public.is_admin());
create policy dose_team_admin on public.team_members for all using (public.is_admin()) with check (public.is_admin());

-- API access (see 03-api-grants.sql). RLS above still decides which rows.
grant select on public.team_members to anon;
grant select, insert, update, delete on public.team_members to authenticated;
grant all on public.team_members to service_role;

select 'About & contact content added.' as result;
