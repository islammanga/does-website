-- =====================================================================
--  DOSE INVESTMENT — DATABASE SETUP
--  Run this ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run: it only creates what is missing.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. USER PROFILES & ROLES
--    Every login account (auth.users) gets a profile row automatically.
--    role: 'admin' (manages everything) or 'member' (sees the dashboard).
--    New accounts start INACTIVE, so anyone who somehow signs up on their
--    own gets no access. Accounts made in the admin portal are activated.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'member' check (role in ('admin','member')),
  is_active   boolean not null default false,
  created_at  timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and is_active);
$$;

-- Used once from the SQL Editor to promote the first account to admin.
create or replace function public.make_admin(user_email text)
returns text language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.profiles set role = 'admin', is_active = true
   where lower(email) = lower(user_email);
  get diagnostics n = row_count;
  if n = 0 then
    return 'No account found for ' || user_email || '. Create it first in Authentication → Users.';
  end if;
  return user_email || ' is now an admin.';
end $$;
revoke execute on function public.make_admin(text) from public, anon, authenticated;

-- Keeps updated_at current on every edit
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------------
-- 2. CONTENT TABLES  (every visible text has an _en and an _ar version)
-- ---------------------------------------------------------------------
create table if not exists public.site_settings (
  id                   int primary key default 1 check (id = 1),
  whatsapp_number      text default '',
  whatsapp_message_en  text default 'Hello, I would like to know more.',
  whatsapp_message_ar  text default 'مرحباً، أود معرفة المزيد.',
  phone_number         text default '',
  show_whatsapp        boolean default true,
  show_call            boolean default true,
  email                text default '',
  address_en           text default '',
  address_ar           text default '',
  facebook_url         text default '',
  instagram_url        text default '',
  linkedin_url         text default '',
  youtube_url          text default '',
  hero_kicker_en       text default 'Real estate investment advisory',
  hero_kicker_ar       text default 'استشارات الاستثمار العقاري',
  hero_title_en        text default 'Property decisions, measured in the right dose.',
  hero_title_ar        text default 'قرارات عقارية بالجرعة الصحيحة.',
  hero_subtitle_en     text default '',
  hero_subtitle_ar     text default '',
  hero_image_url       text default '',
  about_title_en       text default 'Advice first. Listings second.',
  about_title_ar       text default 'النصيحة أولاً، ثم العروض.',
  about_body_en        text default '',
  about_body_ar        text default '',
  about_image_url      text default '',
  stat1_value text default '', stat1_label_en text default 'Years in market',    stat1_label_ar text default 'سنوات في السوق',
  stat2_value text default '', stat2_label_en text default 'Partner developers', stat2_label_ar text default 'مطورون شركاء',
  stat3_value text default '', stat3_label_en text default 'Projects listed',    stat3_label_ar text default 'مشروعات معروضة',
  updated_at           timestamptz not null default now()
);
insert into public.site_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.news_items (
  id          uuid primary key default gen_random_uuid(),
  text_en     text not null,
  text_ar     text not null default '',
  link_url    text default '',
  is_active   boolean not null default true,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.areas (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique not null,
  name_en       text not null,
  name_ar       text not null default '',
  image_url     text default '',
  is_featured   boolean not null default false,
  is_published  boolean not null default true,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.developers (
  id              uuid primary key default gen_random_uuid(),
  slug            text unique not null,
  name_en         text not null,
  name_ar         text not null default '',
  logo_url        text default '',
  description_en  text default '',
  description_ar  text default '',
  is_featured     boolean not null default false,
  is_published    boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.projects (
  id                 uuid primary key default gen_random_uuid(),
  slug               text unique not null,
  developer_id       uuid references public.developers(id) on delete set null,
  area_id            uuid references public.areas(id) on delete set null,
  name_en            text not null,
  name_ar            text not null default '',
  status             text not null default 'under_construction'
                       check (status in ('new_launch','under_construction','ready')),
  unit_types_en      text default '',
  unit_types_ar      text default '',
  description_en     text default '',
  description_ar     text default '',
  price_from         numeric,
  down_payment_pct   numeric,
  installment_years  int,
  delivery_year      int,
  land_area_acres    numeric,
  latitude           numeric,
  longitude          numeric,
  cover_image_url    text default '',
  gallery            jsonb not null default '[]'::jsonb,
  amenities_en       text default '',   -- one per line
  amenities_ar       text default '',
  nearby_en          text default '',   -- one per line: "Place | 10 min"
  nearby_ar          text default '',
  brochure_url       text default '',
  master_plan_url    text default '',
  is_featured        boolean not null default false,
  is_published       boolean not null default true,
  sort_order         int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists projects_area_idx on public.projects(area_id);
create index if not exists projects_dev_idx  on public.projects(developer_id);

create table if not exists public.project_units (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  type_en     text not null,
  type_ar     text not null default '',
  bedrooms    text default '',
  size_from   numeric,
  size_to     numeric,
  price_from  numeric,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.project_payment_plans (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects(id) on delete cascade,
  name_en           text not null,
  name_ar           text not null default '',
  down_payment_pct  numeric,
  years             int,
  note_en           text default '',
  note_ar           text default '',
  is_highlighted    boolean not null default false,
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- MEMBERS-ONLY details. Visitors can never read this table.
create table if not exists public.project_private (
  project_id        uuid primary key references public.projects(id) on delete cascade,
  price_per_m2      numeric,
  units_available   int,
  commission_pct    numeric,
  payment_details   text default '',
  internal_notes    text default '',
  documents         jsonb not null default '[]'::jsonb,  -- [{name, path}] in the private "documents" bucket
  updated_at        timestamptz not null default now()
);

-- Contact-form and enquiry submissions
create table if not exists public.leads (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 1 and 200),
  phone        text not null check (char_length(phone) between 3 and 40),
  email        text default '' check (char_length(email) <= 200),
  message      text default '' check (char_length(message) <= 4000),
  project_id   uuid references public.projects(id) on delete set null,
  unit_type    text default '' check (char_length(unit_type) <= 100),
  best_time    text default '' check (char_length(best_time) <= 100),
  source_page  text default '' check (char_length(source_page) <= 300),
  status       text not null default 'new' check (status in ('new','contacted','closed')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- Who changed what
create table if not exists public.audit_log (
  id          bigserial primary key,
  user_id     uuid,
  user_email  text,
  action      text not null,
  table_name  text not null,
  record_id   text,
  created_at  timestamptz not null default now()
);

create or replace function public.write_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare rid text;
begin
  if tg_op = 'DELETE' then rid := coalesce(to_jsonb(old)->>'id', to_jsonb(old)->>'project_id');
  else rid := coalesce(to_jsonb(new)->>'id', to_jsonb(new)->>'project_id'); end if;
  insert into public.audit_log (user_id, user_email, action, table_name, record_id)
  values (auth.uid(), (select email from public.profiles where id = auth.uid()),
          lower(tg_op), tg_table_name, rid);
  return null;
end $$;

-- updated_at + audit triggers on every content table
do $$
declare t text;
begin
  foreach t in array array['site_settings','news_items','areas','developers','projects',
                           'project_units','project_payment_plans','project_private','leads']
  loop
    execute format('drop trigger if exists touch_%1$s on public.%1$s', t);
    execute format('create trigger touch_%1$s before update on public.%1$s
                    for each row execute function public.touch_updated_at()', t);
    execute format('drop trigger if exists audit_%1$s on public.%1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s
                    for each row execute function public.write_audit()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 3. SECURITY (Row Level Security)
--    Visitors: read published content, send leads.
--    Members:  + read project_private.
--    Admins:   everything.
-- ---------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.site_settings         enable row level security;
alter table public.news_items            enable row level security;
alter table public.areas                 enable row level security;
alter table public.developers            enable row level security;
alter table public.projects              enable row level security;
alter table public.project_units         enable row level security;
alter table public.project_payment_plans enable row level security;
alter table public.project_private       enable row level security;
alter table public.leads                 enable row level security;
alter table public.audit_log             enable row level security;

do $$
declare r record;
begin
  -- drop our old policies so this file can be re-run
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and policyname like 'dose_%'
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles
create policy dose_profiles_read  on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy dose_profiles_admin on public.profiles for all    using (public.is_admin()) with check (public.is_admin());

-- settings
create policy dose_settings_read  on public.site_settings for select using (true);
create policy dose_settings_admin on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

-- published content, readable by everyone
create policy dose_news_read   on public.news_items for select using (is_active or public.is_admin());
create policy dose_news_admin  on public.news_items for all using (public.is_admin()) with check (public.is_admin());
create policy dose_areas_read  on public.areas for select using (is_published or public.is_admin());
create policy dose_areas_admin on public.areas for all using (public.is_admin()) with check (public.is_admin());
create policy dose_devs_read   on public.developers for select using (is_published or public.is_admin());
create policy dose_devs_admin  on public.developers for all using (public.is_admin()) with check (public.is_admin());
create policy dose_proj_read   on public.projects for select using (is_published or public.is_admin());
create policy dose_proj_admin  on public.projects for all using (public.is_admin()) with check (public.is_admin());
create policy dose_units_read  on public.project_units for select
  using (exists (select 1 from public.projects p where p.id = project_id and (p.is_published or public.is_admin())));
create policy dose_units_admin on public.project_units for all using (public.is_admin()) with check (public.is_admin());
create policy dose_plans_read  on public.project_payment_plans for select
  using (exists (select 1 from public.projects p where p.id = project_id and (p.is_published or public.is_admin())));
create policy dose_plans_admin on public.project_payment_plans for all using (public.is_admin()) with check (public.is_admin());

-- members-only
create policy dose_private_read  on public.project_private for select using (public.is_member());
create policy dose_private_admin on public.project_private for all using (public.is_admin()) with check (public.is_admin());

-- leads: anyone can send one, only admins can read them
create policy dose_leads_insert on public.leads for insert with check (status = 'new');
create policy dose_leads_admin  on public.leads for all using (public.is_admin()) with check (public.is_admin());

-- audit log: admins read only
create policy dose_audit_read on public.audit_log for select using (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. FILE STORAGE
--    "media"     – public photos and logos (admins upload)
--    "documents" – private files for members (price lists, contracts)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 10485760)
on conflict (id) do nothing;
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 26214400)
on conflict (id) do nothing;

drop policy if exists dose_media_read      on storage.objects;
drop policy if exists dose_media_write     on storage.objects;
drop policy if exists dose_media_update    on storage.objects;
drop policy if exists dose_media_delete    on storage.objects;
drop policy if exists dose_docs_read       on storage.objects;
drop policy if exists dose_docs_write      on storage.objects;
drop policy if exists dose_docs_delete     on storage.objects;

create policy dose_media_read   on storage.objects for select using (bucket_id = 'media');
create policy dose_media_write  on storage.objects for insert with check (bucket_id = 'media' and public.is_admin());
create policy dose_media_update on storage.objects for update using (bucket_id = 'media' and public.is_admin());
create policy dose_media_delete on storage.objects for delete using (bucket_id = 'media' and public.is_admin());
create policy dose_docs_read    on storage.objects for select using (bucket_id = 'documents' and public.is_member());
create policy dose_docs_write   on storage.objects for insert with check (bucket_id = 'documents' and public.is_admin());
create policy dose_docs_delete  on storage.objects for delete using (bucket_id = 'documents' and public.is_admin());

select 'Dose database setup complete.' as result;
