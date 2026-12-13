-- =====================================================================
--  03 — LET THE WEBSITE READ AND WRITE THE TABLES
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Why: this project's tables were created with only REFERENCES/TRIGGER/
--  TRUNCATE rights for the API roles. Newer Supabase projects no longer give the website's roles
--  (anon = visitors, authenticated = logged-in users, service_role =
--  admin key) access to new tables automatically. Without this file every
--  query fails with "permission denied", and the site shows no projects.
--
--  This does NOT weaken security: every table has row-level security
--  (01-setup.sql, section 3), and those policies still decide which rows
--  each person can see or change. Grants only open the door; RLS is the lock.
-- =====================================================================

-- Remove table-wide rights that RLS can't control (TRUNCATE empties a table
-- regardless of policies). Visitors and logged-in users never need them.
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

-- Visitors: read public content, send enquiries.
grant select on
  public.site_settings, public.news_items, public.areas, public.developers,
  public.projects, public.project_units, public.project_payment_plans
  to anon;
grant insert on public.leads to anon;

-- Logged-in users (partners and admins). RLS limits what each one can do.
grant select, insert, update, delete on
  public.profiles, public.site_settings, public.news_items, public.areas,
  public.developers, public.projects, public.project_units,
  public.project_payment_plans, public.project_private, public.leads
  to authenticated;
grant select on public.audit_log to authenticated;

-- Admin key (used only for account management, after requireAdmin()).
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

select 'Dose API grants applied.' as result;
