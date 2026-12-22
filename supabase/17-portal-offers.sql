-- =====================================================================
--  17 — PARTNER PORTAL: OFFERS SENT
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Every offer a partner sends from "Send to client" (WhatsApp message or PDF)
--  is kept here, so "Offers sent" can list it with a follow-up status.
--  A partner sees and changes only their own offers; admins see everyone's.
--  The ★ on Find already uses public.favorites (09-partner-tools.sql).
-- =====================================================================

create table if not exists public.offers (
  id                 uuid primary key default gen_random_uuid(),
  created_by         uuid default auth.uid() references auth.users(id) on delete set null,
  client_name        text not null check (char_length(client_name) between 1 and 120),
  client_phone       text not null default '' check (char_length(client_phone) <= 40),
  language           text not null default 'en' check (language in ('en','ar')),
  channel            text not null default 'whatsapp' check (channel in ('whatsapp','pdf')),
  market_project_id  uuid references public.market_projects(id) on delete set null,
  project_name       text not null default '' check (char_length(project_name) <= 300),
  -- what was sent, as it was at the time: [{ "project", "unit", "beds", "size", "price" }, …]
  units              jsonb not null default '[]'::jsonb check (jsonb_typeof(units) = 'array' and jsonb_array_length(units) <= 40),
  total              numeric,
  plan               text not null default '' check (char_length(plan) <= 300),
  note               text not null default '' check (char_length(note) <= 1000),
  status             text not null default 'follow_up' check (status in ('follow_up','waiting','visit','sold')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists offers_created_by_idx on public.offers (created_by, created_at desc);
create index if not exists offers_created_at_idx on public.offers (created_at desc);

alter table public.offers enable row level security;
drop policy if exists dose_offers_read   on public.offers;
drop policy if exists dose_offers_insert on public.offers;
drop policy if exists dose_offers_update on public.offers;
drop policy if exists dose_offers_delete on public.offers;
drop policy if exists dose_offers_admin  on public.offers;
create policy dose_offers_read   on public.offers for select using (created_by = auth.uid() and public.is_member());
create policy dose_offers_insert on public.offers for insert with check (created_by = auth.uid() and public.is_member());
create policy dose_offers_update on public.offers for update using (created_by = auth.uid() and public.is_member()) with check (created_by = auth.uid());
create policy dose_offers_delete on public.offers for delete using (created_by = auth.uid() and public.is_member());
create policy dose_offers_admin  on public.offers for all using (public.is_admin()) with check (public.is_admin());

revoke all on public.offers from anon;
revoke truncate, trigger, references on public.offers from authenticated;
grant select, insert, update, delete on public.offers to authenticated;
grant all on public.offers to service_role;

select 'Offers sent ready.' as result;
