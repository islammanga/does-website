-- 15-lead-limits.sql — Phase 6.2: limits on the website's enquiry form.
-- Safe to run more than once.
--
-- Checked by the database itself, so they hold however a lead arrives:
--   * The same phone number at most 3 times an hour. Extra copies are dropped
--     quietly (we already have that visitor's details), so the form still says "Thank you".
--   * At most 30 leads from visitors in any 10 minutes, as a brake on a flood of fake
--     enquiries. Past that the form shows its usual "something went wrong" message.
-- Admins adding leads by hand are not limited.

create index if not exists leads_created_at_idx on public.leads (created_at desc);

create or replace function public.lead_limits()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  digits text := right(regexp_replace(new.phone, '\D', '', 'g'), 10);
begin
  if public.is_admin() then
    return new;
  end if;

  if (select count(*) from public.leads where created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many enquiries right now. Please try again in a few minutes.'
      using errcode = 'P0429';
  end if;

  if length(digits) >= 6 and (
    select count(*) from public.leads
    where created_at > now() - interval '1 hour'
      and right(regexp_replace(phone, '\D', '', 'g'), 10) = digits
  ) >= 3 then
    return null; -- skip this copy without an error
  end if;

  return new;
end $$;

revoke all on function public.lead_limits() from public, anon, authenticated;

drop trigger if exists lead_limits on public.leads;
create trigger lead_limits before insert on public.leads
  for each row execute function public.lead_limits();
