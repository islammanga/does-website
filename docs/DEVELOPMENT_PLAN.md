# Dose Investment: development plan

> **For the developer:** give this file to Claude Code at the start of each session, together with `CLAUDE.md` (project rules) and `README.md` (code map). Work through the phases in order. Finish each task's **Done when** checks before moving on, and tick the box.

---

## 0. Where the project stands today

### Live setup

| Part | Where | Status |
|---|---|---|
| Code | GitHub `islammanga/does-website` (branch `main`) | ✅ Uploaded |
| Hosting | Cloudflare Worker **`does-website`**, which auto-deploys on every push to `main` | ✅ Builds green |
| Address | `https://does-website.islam-rashad2799.workers.dev` | ⚠️ Confirm workers.dev is **enabled** |
| Database | Supabase project `pasmjntrnrewzkukiuin` (EU West, free plan) | ✅ `01-setup.sql` + `02-sample-data.sql` run |
| Keys in Cloudflare | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | ⚠️ Must be type **Secret**, and the old exposed `sb_secret_…hV3z7f9g` key must be deleted in Supabase |
| Backups | `.github/workflows/backup.yml` (nightly, 02:17 UTC) | ✅ Secret set and test run green (2026-12-13) |

### Stack
- Next.js 15 (App Router, TypeScript, Server Components and Server Actions) with plain CSS (`src/app/site.css`). There is no Tailwind and no UI library.
- Supabase: Postgres with row-level security, Auth (email and password, **sign-ups off**), and Storage (`media` bucket is public, `documents` bucket is private).
- Cloudflare Workers via `@opennextjs/cloudflare`. Free plan limits: 3 MiB bundle (currently about 1.2 MiB) and 10 ms CPU per request.

### Already built
- **Public site, English and Arabic (RTL):**
  - Home, Projects list (search, filters, status tabs, pagination) and Project detail (gallery, facts, units table, payment plans, amenities, map, locked partner box, enquiry form), all coded from the approved designs.
  - Developers, About and Contact pages exist as *working placeholders* that still need their designs.
  - News ticker, and WhatsApp and call floating buttons, all controlled from Site settings.
- **Login:** `/login` only. There is no sign-up page. New auth users get an *inactive* profile.
- **Admin portal** (`/admin`):
  - A generic editor driven by `src/lib/admin/resources.ts`, covering projects (with partner-only details and private documents), unit types, payment plans, developers, areas, news ticker, leads and site settings.
  - User accounts (create, change role, deactivate, reset password) and an activity log.
- **Partner dashboard** (`/dashboard`): a "market map" table with members-only columns, and a project page with signed document links.

### Known gaps (planned below)
- Developers, About and Contact pages need their real designs.
- The member market map has a basic table instead of the designed one. The reference design file is *"خريطة السوق العقاري - محدّثة.html"*; ask the project owner for it.
- There is no map view, no lead email alerts, no password reset, no spam protection, no SEO files and no caching.

---

## How designs reach the developer

The brief for the full redesign was [`DESIGN_BRIEF.md`](DESIGN_BRIEF.md). The approved designs (December 2026) are in [`design/`](../design/): start with [`design/HANDOFF.md`](../design/HANDOFF.md) (what changes, what stays, the screen-to-route map and the data changes), then `design-tokens.css`, the pictures in `screens/` and the exact markup in `source/*.dc.html`. The design's fonts (Cormorant Garamond + Outfit; Amiri + IBM Plex Sans Arabic) replace option A.

Redesign order: **1** colours, fonts and shared parts (header, phone menu, footer, contact buttons, form states) ✅ · **2** public pages one by one from Home, then the Book-a-call pop-up and the Privacy page · **3** partner portal, then Send to client and Offers sent with `supabase/16-redesign.sql` (the handoff calls it 03, but run files are never edited) · **4** admin screens.

**Rule:** if a design is missing, build the page with the existing visual language and mark it `// AWAITING DESIGN` at the top of the file. Don't invent a new style.

---

## Phase 1: Verify the base and set up the workflow (about 0.5 day)

- [x] **1.1 Local development works** *(2026-12-13: all routes load locally with real data after `03-api-grants.sql`)*
  - Clone the repo and run `npm install`. Create `.env.local` from `.env.example` with the three Supabase values, which you get from the owner privately.
  - Run `npm run dev` and `npm run preview` (the Cloudflare runtime).
  - **Done when:** `/en`, `/ar`, `/en/projects`, a project page, `/login`, `/admin` and `/dashboard` all work locally against the real database.
- [x] **1.2 Smoke-test production.** *(2026-12-13: marked done by the owner. Verified by Claude: all routes, live data, `/ar` RTL, login redirects. The four manual tests below left no rows in the database, so re-check the lead form during 2.4.)* Go through each item below on the live URL.
  - **Done when:** every item passes. Log anything broken as a task in Phase 2.
  - Home shows the ticker, featured projects and developers. `/ar` is right-to-left.
  - The project enquiry form creates a row in **Admin → Leads**.
  - Admin can create a **Partner** account. That account sees `/dashboard` and gets redirected away from `/admin`.
  - A deactivated account can't sign in.
  - Uploading a photo in Admin → Projects shows it on the public project page.
- [x] **1.3 Add CI checks.** *(2026-12-13: a deliberate type error on a throwaway branch failed at `npm run typecheck`; `main` passes)* Add `.github/workflows/ci.yml`, which runs `npm ci`, `npm run typecheck` and `npm run build` on every push and pull request.
  - **Done when:** a commit with a deliberate type error fails the check.
- [x] **1.4 Track database changes.** Add `supabase/README.md` explaining that every future schema change is a new numbered file (`03-…sql`, `04-…sql`), run once in the Supabase SQL Editor, and never edited after it has run.
- [x] **1.5 Recommend making the GitHub repo private.** *(2026-12-13: recommended; repo still **public**, owner's decision)* The Cloudflare connection keeps working.

---

## Phase 2: Remaining public pages (about 3–4 days, as designs arrive)

- [x] **2.1 Developers list:** *(2026-12-13: built in the existing style, marked `AWAITING DESIGN`)* apply the design to `src/app/(site)/[locale]/developers/page.tsx`. Include search by name and pagination (12 per page), like the Projects page.
- [x] **2.2 Developer detail page** (new): *(2026-12-13: built in the existing style, marked `AWAITING DESIGN`)* `/[locale]/developers/[slug]` with logo, description, and a grid of that developer's projects using `ProjectCard`.
  - Update the developer links on Home, the project page and the Developers list to point here.
  - Add generic SEO metadata.
- [x] **2.3 About page:** apply the design. *(2026-12-13: built in the existing style; intro, story, 3 numbers, 3 values and team all editable in admin; `04-about-contact.sql`)*
  - Any text, images or stats the design adds become new `site_settings` columns. For repeating blocks such as team members or timeline items, add a new table with RLS and an admin resource.
  - **Done when:** every visible word is editable in the admin portal, in both languages.
- [x] **2.4 Contact page:** apply the design. *(2026-12-13: built in the existing style; office map, opening hours and intro editable in admin)*
  - Add a map of the office, using the same OpenStreetMap embed as the project page, from new `office_lat` and `office_lng` settings.
  - Add opening hours as a bilingual settings field.
- [x] ~~**2.5 Area page**~~ *(owner: not needed)* `/[locale]/areas/[slug]` with an area intro and its projects.
- [x] **2.6 Error pages:** branded `not-found.tsx` and `error.tsx` for the public site, in both languages.
- [x] **2.7 Arabic QA pass:** *(2026-12-13: 16 pages × 2 widths checked: no overflow, no clipped headings, no JS errors; numbers now use Arabic digits via `fmtNum`/`fmtPct`. Fixed the hidden spam field overflowing forms on mobile)* check every public page in `/ar`.
  - Mirrored layout and arrows, Arabic font, numbers and prices formatted for Arabic, no clipped headings.
  - **Done when:** there are screenshots of each page in both languages with no layout bugs.

**Done when (whole phase):** every page in the main menu matches its design at 1440 px and 390 px widths, in both languages.

---

## Phase 3: Projects page upgrades (about 2–3 days)

- [x] **3.1 Map view** on `/[locale]/projects`, using the grid/map toggle from the design.
  - Use Leaflet (`leaflet`, `react-leaflet`) in a client component loaded with `dynamic(() => import(...), { ssr: false })`, so it doesn't add to the Worker's CPU time.
  - Use free tiles (OpenStreetMap, or CARTO's dark style to match the brand) with the attribution shown.
  - Each project with `latitude`/`longitude` gets a gold pin, and a click shows a small card. The view keeps the current filters.
  - **Done when:** filters update the pins, and projects without coordinates are simply left out.
  - *Done 2026-12-15:* `?view=map` on the Projects page. CARTO's dark tiles now need an API key, so it uses free OpenStreetMap tiles darkened with CSS. Leaflet loads only in the browser (Worker bundle 1,196 KiB gzip). The count reads "3 of 4 on the map".
- [x] **3.2 Gallery lightbox** on the project page: click a photo to open it full screen, with keyboard arrows and Esc. Build it yourself with no heavy library, and include it in the RTL check.
  - *Done 2026-12-15:* native `<dialog>` (Esc, focus kept inside), arrows reversed in Arabic, "+N more" on the fifth tile.
- [x] **3.3 Share and save:** a "Copy link" and a "Share on WhatsApp" button on the project page.
  - *Done 2026-12-15:* under the price in the project header.
- [x] **3.4 Faster filters:** auto-submit the filter bar when a dropdown changes (a small client component), but keep the plain `<form>` so it still works without JavaScript.
  - *Done 2026-12-15:* `AutoSubmit` component; the Apply button stays for no-JavaScript visitors.

---

## Phase 4: Admin portal improvements (about 4–5 days)

- [x] **4.1 Feedback and safety:**
  - Show toast messages instead of the current notice strip.
  - Disable the Save button while saving.
  - Warn about unsaved changes before leaving a form.
  - *Done 2026-12-15:* `Toast`, `SubmitButton` (disabled, "Saving…" / "Uploading N files…"), `DirtyGuard` (tab close, reload and link clicks).
- [x] **4.2 Image handling:** shrink images in the browser before upload (longest side 2000 px, WebP, about 80% quality) to protect the 1 GB storage limit. Show upload progress.
  - **Done when:** a 6 MB phone photo uploads as less than 600 KB.
  - *Done 2026-12-15:* `ImageInput` shrinks to 2000 px WebP at 80% before the form is sent (8.0 MB test JPEG → 465 KB; 5 MB phone-size photos → about 400 KB). Progress shows while photos are prepared and on the Save button while uploading. A byte-by-byte upload bar isn't possible with server-action forms; photos are now small enough that uploads take seconds.
- [x] **4.3 Gallery ordering:** drag-and-drop reordering of gallery photos, and a "set as cover" option. Store the order in the `gallery` array.
  - *Done 2026-12-15:* `GalleryEditor`: drag or arrow buttons, Remove/Keep, "Set as cover" (the old cover takes the photo's place in the gallery).
- [x] **4.4 List tools:** add search, a filter (published or featured), and drag-to-reorder that writes `sort_order`. Apply this to projects, developers, areas and news items.
  - *Done 2026-12-15:* also team members and leads (search by name/phone/email). Reordering is available when no search or filter is active; only changed rows are written.
- [x] **4.5 Unit types and payment plans inside the project page:** edit them as inline rows on the project edit page instead of separate lists. Keep the existing tables.
  - *Done 2026-12-15:* `InlineRows` with add/remove/reorder and a "Gold" (highlighted) choice. The separate lists left the sidebar but still work at `/admin/project_units` and `/admin/project_payment_plans`.
- [x] **4.6 Leads:**
  - CSV export with a date range.
  - Status filter.
  - Counter badge in the sidebar.
  - Link from a lead to its project.
  - *Done 2026-12-15:* CSV at `/admin/leads-export` (Cairo dates, Excel-safe Arabic, formula-safe cells), status filter, gold badge with the number of new leads, project links in the list and on each lead.
- [x] **4.7 Lead email alerts:** when a lead is created, email the address set in a new `notify_email` setting.
  - Use a transactional email service with a free plan (for example Resend), called from the `submitLead` server action through `fetch`.
  - Store its API key as a Cloudflare **Secret**.
  - **Done when:** a test enquiry produces an email within a minute, and a failed email never blocks saving the lead.
  - *Code done 2026-12-15, waiting for the owner:* `src/lib/notify.ts`, sent after the reply (`after()`), 8-second timeout, errors only logged. Changed from the plan: the address is a Cloudflare Secret `LEAD_ALERT_TO`, not a `notify_email` setting, because `site_settings` is readable by anyone through the public API. **Owner:** create the Resend account and add the Secrets (SETUP.md, step 7b), then send a test enquiry.
- [x] **4.8 Preview before publishing:** a "Preview" link on unpublished projects that renders the public page for admins only.
  - *Done 2026-12-15:* `?preview=1` (English and Arabic links on the project edit page). The query runs as the signed-in admin, so the database rules decide; visitors get the normal 404. Gold "Preview" bar and `noindex`.
- [x] **4.9 Media library** (optional): `/admin/media` lists files in the `media` bucket, with copy-link and delete. Warn before deleting a file that is still in use.
  - *Done 2026-12-15:* folder and in-use filters, storage used, "not used anywhere" shortcut. Files in use need "Delete anyway".

---

## Phase 5: Partner dashboard, the "market map" (about 4–6 days, needs the design file)

- [x] **5.1 Get the design.** Ask the owner for *"خريطة السوق العقاري - محدّثة.html"* and add it to `design/dashboard/`.
  - List every field it shows. Any field missing from `projects` or `project_private` becomes a new column (in a new SQL file), with an admin field added in `resources.ts`.
  - *Done differently (2026-12-15):* the source is the owner's market Excel files (Ready To Move East/West Cairo, New Capital Residential; one block per project, one row per unit). The data goes in its own members-only tables (`market_projects`, `market_units`, `market_imports`; `supabase/07-market-map.sql`) instead of new columns on `projects`. Reasons: about 200 projects and 3,000 unit rows that are replaced on every import, can never leak to visitors whatever their contents, and must not overwrite the website's hand-written projects. A market project links to a website page through `project_id`, set automatically when the names match.
  - Admin → **Market data import** (`/admin/market-import`): reads .xlsx in the browser (own small reader, `src/lib/market/xlsx.ts`, no library, nothing added to the Worker), cleans prices/bedrooms/percentages/coordinates (`src/lib/market/normalize.ts`), shows a preview with warnings, then imports in one transaction (`market_import()` in the database). Re-importing a list updates it and can remove projects no longer in it; other lists aren't touched.
- [x] **5.2 Rebuild `/dashboard`** to match the design: table and card views, filters (area, developer, status, price range, delivery year), sorting and search. The dashboard can be bilingual if the design is Arabic; confirm with the owner.
  - *Done:* list with search, area, district, unit type, bedrooms, price range, finishing, status and list filters, five sort orders, 50 per page; project page with every unit (grouped by phase), payment plans, fees, company profile, facilities and licences. Filters live in one database function (`market_match`) used by the list, map and download. English only for now (the source files are English).
- [x] **5.3 Map view** for partners, reusing the Phase 3.1 component and showing members-only figures in the pin card.
  - *Done:* same Leaflet component with a light style. 128 of 203 projects have coordinates; the other 75 only have short `maps.app.goo.gl` links in the files, which can't be read without opening them (possible follow-up: resolve them during import).
- [x] **5.4 Compare:** select 2–4 projects and see them side by side.
  - *Done:* "Compare" tick boxes in the list and on project pages (kept in the browser), a bar with **Compare now**, and `/dashboard/compare` with prices, price per m², sizes, unit types, plans and fees; lowest starting price and price per m² are marked. "Compare my shortlist" when nothing is picked.
- [x] **5.5 Export:** "Download Excel" (generated server-side as CSV, or `.xlsx` with a small library that still fits the 3 MiB Worker limit; check `npx wrangler deploy --dry-run` for the size) and "Print / PDF", using a print stylesheet.
  - *Done:* "Download Excel (CSV)" at `/dashboard/export`: every unit matching the current filters, one row per unit, formula-safe cells, BOM for Arabic.
  - *Done:* client proposal PDF from Compare (`/dashboard/compare/proposal`): one fixed Dose layout, optional client name and unit price lists, the partner's name, phone and email at the bottom of every page (print stylesheet; the browser's "Save as PDF"). Partners need a phone number (My account or Admin → User accounts) before they can download one. Needs `10-partner-contact.sql`.
  - *Also done:* Admin → Market data import → **Find map locations** opens the short `maps.app.goo.gl` links (Google hosts only, 8 per request) and saves the coordinates; imports are now sent in parts of about 300 KB, so a large file never needs one big request.
- [x] **5.6 Favourites:** a new `favorites` table (`user_id`, `project_id`) with RLS that lets each user see only their own rows, plus a star toggle and a "My shortlist" filter.
  - *Done* (`supabase/09-partner-tools.sql`): stars point at `market_projects` (the dashboard's projects), not website `projects`. ☆ in the list, on project pages and on the compare page; **My shortlist** in the menu with a count; the CSV download respects it.
- [x] **5.7 My account:** partners can change their own password.
  - *Done:* `/dashboard/account` (also linked from the admin menu). The current password is checked first.
- [x] **5.8 Forgot password:** *(code done; the owner still has to do SETUP.md step 7c: URL configuration now, custom SMTP before partners use it)*
  1. Set up custom SMTP in Supabase (**Authentication → Emails → SMTP**) using the same email service as 4.7, because Supabase's built-in email has a very low hourly limit.
  2. Add "Forgot password?" to `/login`, using `resetPasswordForEmail` and a `/reset-password` page.
  3. Set Supabase **Site URL** and **Redirect URLs** to the live domain.
- [x] **5.9 RLS tests:** *(done: 24 checks, run against production in a rolled-back transaction, and shown to fail when a leaky policy is added)* a SQL script, `supabase/tests/rls.sql`, that proves:
  - anonymous visitors can't read `project_private`, `leads` or `favorites`;
  - an inactive member can't read them either;
  - an active member can read only their own favourites.
- [x] **5.10 Satellite map with master plans** (owner's priority, added 2026-12-16; like the satellite maps on big Egyptian property portals, in Dose's own style).
  - *Done:* MapLibre replaces Leaflet on the public Projects map and the partner map. Satellite photos (free Esri imagery; Mapbox satellite when a `MAPBOX_TOKEN` starting with `pk.` is set in Cloudflare), a street-map switch, name labels, a "Projects on the map" list, a count, and **Draw an area** to keep only the projects inside it. Arabic is right-to-left with Arabic digits.
  - *Done:* Admin → **Map master plans**: upload a plan image (shrunk in the browser to at most 4096 px), link it to a website or market project, then line it up over the satellite photo (drag the centre to move, drag any gold corner to turn and resize, width/height boxes, nudge buttons, see-through slider, "hold to see under"). Plans stay hidden until **Show on the map** is ticked. Needs `supabase/12-master-plans.sql`.
  - Plans load only when the map is zoomed in near them, so the page stays light.
- [x] **5.11 Market data on the website, for leads** (owner's request, 2026-12-16).
  - *Done* (`supabase/13-market-to-website.sql`): every project in the Excel files has a public page (191 published). Visitors see a teaser: starting price, sizes from, unit types, down payment from, installments up to, delivery year, cash discount up to, and one or two sample units. Locked rows and **Send me the full price list** turn the rest into a lead (the request is saved in the lead's message). Price per m², every unit, all plans and fees stay partners-only.
  - Each import updates the website too. **Per-area upload:** a file with only R7 and R8 updates only those areas (default); "replace the whole list" and "only add and update" are the other choices. Projects missing from the files are hidden, not deleted.
  - Admin: Projects → **Update from the market Excel files** (on for these pages; untick to stop updates), District; Areas → **Names used in the Excel files** (e.g. October Gardens → 6th of October). New developers were created without logos (135); add logos and photos over time.
  - *Logos (2026-12-16):* 85 developers got their logo, taken from each developer's own website, trimmed and saved as WebP in `public/developers/` (`logo_url` = `/developers/<name>.webp`). White logos end in `-on-dark` and get a dark box. Uploading a logo in Admin → Developers replaces it. Still without a logo: 56 (mostly small developers without a findable website).
  - *Duplicates merged (2026-12-16, `supabase/14-merge-developers.sql`):* 22 developers spelled two ways in the files (155 → 133) and the 17 project pages they had doubled (191 → 174 published). Admin → Developers → **Other spellings in the Excel files** lists the alternative names; an import with any of them uses that developer.

---

## Phase 6: Speed, limits and security (about 2–3 days)

- [x] **6.1 Cache public pages.** Every public page used to query Supabase on each request.
  - Done as a **data cache** rather than whole-page caching: every public read in `src/lib/data.ts` goes through `cached()` (`src/lib/cache.ts`, `unstable_cache` with the tag `site`). Pages stay dynamic, because the projects and developers lists, search and admin preview depend on the address, but they no longer wait for Supabase.
  - Storage: Workers KV `NEXT_INC_CACHE_KV` for the cached data and D1 `does-website-tag-cache` (`NEXT_TAG_CACHE_D1`) for when it was cleared. Both are free and set in `wrangler.jsonc` and `open-next.config.ts`; `opennextjs-cloudflare deploy` creates the D1 table.
  - Every admin save or delete, master-plan change, market import and "Find map locations" calls `refreshSite()`, so edits show up immediately. Otherwise data is kept for 24 hours (changes made straight in Supabase show up within a day, or after the next deploy, which starts a fresh cache).
  - Free-text searches are not cached, to stay inside KV's 1,000 free writes a day.
  - Tested locally with `opennextjs-cloudflare preview`: repeat visits went from about 2 s to about 30 ms with no Supabase call; a database change stayed hidden until the cache was cleared, then appeared.
- [x] **6.2 Spam protection.**
  - Cloudflare Turnstile on the enquiry and contact forms (`src/components/site/Turnstile.tsx`), checked in `submitLead`. Keys are the Cloudflare Secrets `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET`; without them the forms work without the check. The widget "Dose Investment enquiry forms" currently allows only the workers.dev address: **add the real domain to it at launch** (Cloudflare → Turnstile).
  - The hidden honeypot field stays.
  - `supabase/15-lead-limits.sql` (run 2026-12-16): the same phone number at most 3 times an hour (extra copies are dropped quietly), and at most 30 visitor leads in any 10 minutes. Admins are not limited.
  - The database key never reaches the browser, so the form is the only way in.
- [x] **6.3 Security headers** in `next.config.ts`: Content-Security-Policy, Strict-Transport-Security, X-Frame-Options, X-Content-Type-Options, Referrer-Policy and Permissions-Policy.
  - The policy lists every outside service: Google Fonts, Supabase, the map tiles (OpenStreetMap, Esri, Mapbox), the OpenStreetMap location embeds and Turnstile. Images may come from any https address, because admins can paste photo links. **Adding a new outside service means adding its host there.**
  - Checked: every public page in both languages, the map and the forms load with no blocked content.
- [x] **6.4 Storage backup:** the nightly Action (`.github/workflows/backup.yml`) now also copies the uploaded files (`.github/scripts/backup_files.py`), kept 7 days; the database dumps are kept 14 days.
  - The file list comes from the database. Public `media` files are downloaded by their public address, so no new key was needed.
  - The private `documents` bucket is copied with the `SUPABASE_SERVICE_ROLE_KEY` GitHub secret (added 2026-12-16 with the owner's permission). Without that secret the run skips private files and shows a warning. **When rotating keys at launch (7.6), update this secret too.**
- [x] **6.5 Error tracking:** Workers Logs are on; `docs/ERRORS.md` is a short guide for the owner on finding and reading errors.
  - Failed database reads are logged (`[data] … failed`), are never cached, and fall back to empty lists so the rest of the page still shows; a project or developer page shows the error page instead of a wrong "not found". Tested with the database unreachable.
  - Failed enquiries are logged (`[lead] …`).
- [ ] **6.6 Automated tests:** Playwright end-to-end tests for these flows, run in CI against a separate **staging** Supabase project, never production:
  - visitor submits an enquiry
  - admin creates a project
  - partner sees members-only data
  - deactivated user is blocked
  - *Started 2026-12-22:* Playwright tests in `e2e/` (public pages in both languages and the 404s, enquiry, admin creates a project, partner-only prices, deactivated account), `npm run test:setup` builds the test database from `supabase/` (refuses any database that isn't empty or marked as the test copy), guide in [`TESTING.md`](TESTING.md). **Waiting for:** the owner's test Supabase project, then a first run, then running them in CI.

---

## Phase 7: Launch (about 1–2 days)

- [ ] **7.1 Domain:** add the domain to Cloudflare and attach it to the Worker as a Custom Domain. Set Supabase **Site URL** and **Redirect URLs**, and redirect `www` to the main domain.
- [x] **7.2 SEO (technical), built early on 2026-12-17; switches on with `SITE_URL`.**
  - `src/lib/seo.tsx`: `pageMeta()` gives every public page its canonical address, `hreflang` links (en, ar, x-default), link preview (OpenGraph/Twitter; project cover, developer logo, else the home hero photo) and a description (projects without one get the automatic summary from `lib/project-summary.ts`).
  - JSON-LD: `RealEstateAgent` on the home page, `RealEstateListing` + `BreadcrumbList` on project pages, `Organization` + `BreadcrumbList` on developer pages.
  - `src/app/robots.ts` and `src/app/sitemap.ts` (every published project and developer, both languages, ~600 addresses).
  - **Search engines may list the site only when the request's host matches `SITE_URL`.** Until then, and on workers.dev, pages say `noindex` and robots.txt says `Disallow: /`. Setting `SITE_URL` is part of SETUP.md step 8.
- [ ] **7.3 Analytics:** turn on Cloudflare Web Analytics (free, no cookie banner needed) and submit the sitemap to Google Search Console.
- [x] **7.4 Default language:** the owner chose English (2026-12-16), which is already the default.
- [ ] **7.5 Content cut-over:** delete every `[Sample]` row (projects, developers, news), check the settings (WhatsApp number, phone, social links), and add real photos.
- [ ] **7.6 Final checks:**
  - Lighthouse scores of 90+ for performance, accessibility and SEO on Home and a project page, on mobile.
  - All Phase 1.2 smoke tests pass on the real domain.
  - The backup Action is green.
  - Keys have been rotated and are stored as Secrets.
- [ ] **7.7 Handover:** update `README.md` and `SETUP.md`, and write `ADMIN_GUIDE.md`, a short guide with screenshots for the people editing content.

---

## Later (not scheduled)
- Individual **Units** listings (the reference site has a Units section) with their own page and filters.
- Blog or news articles with a rich-text editor.
- WhatsApp click tracking and lead-source analytics in the admin overview.
- Multiple admin roles, such as "editor" (content only) versus "admin" (accounts too).
- Moving from OpenNext to Cloudflare's recommended Next.js route (vinext) if it becomes necessary.
- Upgrading to Supabase Pro ($25/mo) for daily backups and no pausing once the site is in real use, and to Workers Paid ($5/mo) if CPU limits are hit.
