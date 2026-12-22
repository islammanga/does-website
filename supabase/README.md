# Database changes

The database schema lives in the numbered SQL files in this folder. Each file is run **once**, by hand, in Supabase → **SQL Editor** → **New query** → paste → **Run**.

| File | Status |
|---|---|
| `01-setup.sql` | ✅ Run in production |
| `02-sample-data.sql` | ✅ Run in production (delete the `[Sample]` rows before launch) |
| `03-api-grants.sql` | ✅ Run in production 2026-12-13 (fixed "permission denied" on every table) |
| `04-about-contact.sql` | ✅ Run in production 2026-12-13 (About/Contact settings, `team_members` table) |
| `05-sample-phase2.sql` | ✅ Run in production 2026-12-13 (optional `[Sample]` About/Contact text, team, 11 extra developers; replace before launch) |
| `06-sample-phase3.sql` | ✅ Run in production 2026-12-15 (optional: map locations for 3 `[Sample]` projects, placeholder photos for all 4; replace before launch) |
| `07-market-map.sql` | ✅ Run in production 2026-12-15 (partner market map: `market_projects`, `market_units`, `market_imports`, import/search/export functions; members read, admins write) |
| `08-sample-market.sql` | ✅ Run in production 2026-12-15 (six real projects from the market files on the public site, with developers, units and payment plans; hides the four `[Sample]` projects; placeholder photos; replace before launch) |
| `09-partner-tools.sql` | ✅ Run in production 2026-12-15 (favourites, "My shortlist" filter, map look-up flag, import in parts) |
| `10-partner-contact.sql` | ✅ Run in production 2026-12-15 (partner phone number; `set_my_contact` for name and phone in My account) |
| `11-export-order.sql` | ✅ Run in production 2026-12-15 (exact order for the partner CSV export, which is now fetched 1,000 rows at a time) |
| `12-master-plans.sql` | ✅ Run in production 2026-12-16 (`master_plans`: project master-plan images laid over the satellite map; visitors see published plans of published projects, partners see all published plans) |
| `13-market-to-website.sql` | ✅ Run in production 2026-12-16 (every market project gets a website page with a teaser: starting price, facts and 1–2 sample units; imports update the website and can be limited to the areas in the file) |
| `14-merge-developers.sql` | ✅ Run in production 2026-12-16 (22 duplicate developers merged, 17 doubled project pages merged; `developers.market_names` keeps the other spellings so imports don't make duplicates again) |
| `15-lead-limits.sql` | ✅ Run in production 2026-12-16 (enquiry limits: same phone at most 3 times an hour, at most 30 visitor leads in 10 minutes) |
| `16-redesign.sql` | ✅ Run in production 2026-12-22 (redesign: booking answers on leads; developer founded year, chairman, reviewed; fourth figure, privacy text, registration numbers, TikTok in Site settings) |
| `17-portal-offers.sql` | â Run in production 2026-12-22 (Offers sent: every offer a partner sends from Send to client, with its follow-up status; partners see their own, admins all) |
| `18-admin-leads.sql` | ✅ Run in production 2026-12-22 (Leads inbox: who a lead is assigned to, notes, and the statuses New · Call booked · Contacted · Sale · Not now) |
| `19-price-changes.sql` | ✅ Run in production 2026-12-22 (Price import keeps price moves and sold-out units: market_price_changes, market_units_sold; market_import updated) |
| `20-logo-tile.sql` | ✅ Run in production 2026-12-22 (developers.logo_on_dark: light or dark logo tile, set from the old "-on-dark" file names) |
| `21-import-undo.sql` | ✅ Run in production 2026-12-22 (Undo the latest price import for 24 hours: market_import_backups, market_import_undo; market_import keeps a copy first) |
| `tests/rls.sql` | Security tests. Run any time; it changes nothing. Last run 2026-12-15: all 29 checks passed. |

## Rules

1. **Never edit a file that has already been run.** Production would no longer match the file, and nobody could tell what is really in the database.
2. **Every change is a new file** with the next number: `03-short-description.sql`, `04-…sql`, and so on.
3. **Make it safe to re-run** where you can: `create table if not exists`, `add column if not exists`, `drop policy if exists` before `create policy`.
4. **Every new table gets row-level security** turned on, plus policies named `dose_<table>_read` / `dose_<table>_admin` that use `public.is_admin()` / `public.is_member()`.
   It also needs **grants** for the API roles (see `03-api-grants.sql` for the pattern). Newer Supabase projects don't add them automatically, and without them every query fails with "permission denied".
5. **New editable fields** also go into `src/lib/admin/resources.ts`, so admins can edit them.
6. When the file has been run, **add it to the table above** with ✅ and the date, in the same pull request or the next one.

## Workflow for a developer

1. Write `supabase/0N-description.sql`.
2. Test it on a staging Supabase project if one exists. Never test on production.
3. Push the code and the SQL file together, and tell the owner: "please run `0N-description.sql` in the SQL Editor."
4. The owner runs it, and the table above is updated.

Code that depends on the new columns must cope with them not existing yet, or must be deployed only after the SQL has been run.
