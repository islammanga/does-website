-- =====================================================================
--  16 — REDESIGN: PUBLIC WEBSITE
--  Run ONCE in Supabase → SQL Editor → New query → paste → Run.
--  Safe to re-run.
--
--  Adds what the redesigned public pages can show or save (design/HANDOFF.md §6):
--    1. Bookings: the pop-up's answers in their own lead columns.
--    2. Developers: founded year, chairman, "Dose reviewed".
--    3. Site settings: fourth figure, privacy policy, registration numbers, TikTok.
--  The website works before this is run: bookings are written into the lead's
--  message, and the new fields simply don't show.
--  Portal and admin additions (offers, lead owner and notes, new lead statuses)
--  come in a later file.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Leads: the booking pop-up's answers
-- ---------------------------------------------------------------------
alter table public.leads
  add column if not exists method    text check (method in ('call','meeting','video','site','pricelist','form')),
  add column if not exists budget    text check (char_length(budget) <= 40),
  add column if not exists timeline  text check (char_length(timeline) <= 40),
  add column if not exists pay_by    text check (char_length(pay_by) <= 20),
  add column if not exists slot_at   timestamptz;

create index if not exists leads_slot_at_idx on public.leads (slot_at) where slot_at is not null;

-- ---------------------------------------------------------------------
-- 2. Developers
-- ---------------------------------------------------------------------
alter table public.developers
  add column if not exists founded_year  int check (founded_year between 1900 and 2100),
  add column if not exists chairman_en   text default '',
  add column if not exists chairman_ar   text default '',
  add column if not exists is_reviewed   boolean not null default false;

-- ---------------------------------------------------------------------
-- 3. Site settings
-- ---------------------------------------------------------------------
alter table public.site_settings
  -- the fourth figure on Home and About (e.g. "Families and investors advised")
  add column if not exists stat4_value          text default '',
  add column if not exists stat4_label_en       text default '',
  add column if not exists stat4_label_ar       text default '',
  -- Privacy page: each line starting with "## " is a section heading
  add column if not exists privacy_en           text default '',
  add column if not exists privacy_ar           text default '',
  -- shown on the Privacy page and in the footer
  add column if not exists commercial_reg_no    text default '',
  add column if not exists brokerage_licence_no text default '',
  add column if not exists tiktok_url           text default '';

-- Row-level security is unchanged: these are new columns on tables that already
-- have their policies (leads: visitors may only add; developers and settings:
-- everyone reads, admins write).
