-- =====================================================================
--  18 — ADMIN REDESIGN: LEADS INBOX
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  The redesigned Leads inbox (design/HANDOFF.md §6) gives every lead an owner
--  and notes, and widens the statuses to:
--    new · booked (call booked) · contacted · sale · not_now
--  Old "closed" leads (if any) become "not_now".
--  Visitors can still only add leads with status "new" (policy unchanged);
--  only admins read or change leads.
-- =====================================================================

alter table public.leads
  add column if not exists assigned_to uuid references public.profiles(id) on delete set null,
  add column if not exists notes       text not null default '' check (char_length(notes) <= 4000);

create index if not exists leads_status_idx on public.leads (status, created_at desc);

update public.leads set status = 'not_now' where status = 'closed';
alter table public.leads drop constraint if exists leads_status_check;
alter table public.leads add constraint leads_status_check
  check (status in ('new', 'booked', 'contacted', 'sale', 'not_now'));

select 'Leads inbox ready.' as result;
