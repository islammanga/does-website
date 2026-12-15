-- =====================================================================
--  10 — PARTNER CONTACT DETAILS FOR PROPOSALS (Phase 5)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Every proposal PDF a partner downloads shows their name and phone number
--  at the bottom of each page. Admins set them in Admin → User accounts;
--  partners can correct their own in My account. Partners still cannot change
--  anything else about their account (access level, active, email).
-- =====================================================================

alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles drop constraint if exists profiles_phone_len;
alter table public.profiles add constraint profiles_phone_len check (char_length(phone) <= 40);

-- Partners edit only their own name and phone, through this function (the
-- profiles table itself stays admin-only for changes).
create or replace function public.set_my_contact(p_full_name text, p_phone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member() then raise exception 'Sign in first'; end if;
  if char_length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Enter your name'; end if;
  update public.profiles
     set full_name = left(trim(p_full_name), 120),
         phone     = left(regexp_replace(trim(coalesce(p_phone, '')), '[^0-9+() -]', '', 'g'), 40)
   where id = auth.uid();
end $$;

revoke all on function public.set_my_contact(text, text) from public, anon;
grant execute on function public.set_my_contact(text, text) to authenticated;

select 'Partner contact details ready.' as result;
