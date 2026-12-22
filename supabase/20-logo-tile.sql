-- =====================================================================
--  20 — DEVELOPER LOGO TILE (light / dark)
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Adds developers.logo_on_dark: show the logo on a dark tile (for white
--  logos). Until now the site guessed this from "-on-dark" in the file name;
--  this file sets the new switch for those logos, so nothing changes on screen.
--  After this, the switch in Admin → Developers decides.
-- =====================================================================

alter table public.developers
  add column if not exists logo_on_dark boolean not null default false;

update public.developers
   set logo_on_dark = true
 where logo_url like '%-on-dark%'
   and logo_on_dark = false;

notify pgrst, 'reload schema';
