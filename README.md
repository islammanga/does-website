# Dose Investment website

Public website (English and Arabic), partner dashboard and admin portal.

- **Non-technical setup:** see [SETUP.md](SETUP.md).
- **Stack:** Next.js 15 (App Router) · Supabase (Postgres, Auth, Storage) · Cloudflare Workers via `@opennextjs/cloudflare`.

## Map of the code

```
src/
  app/
    (site)/[locale]/        Public website, /en/… and /ar/… (RTL)
      page.tsx              Home          ← designed
      projects/page.tsx     Projects list ← designed
      projects/[slug]/      Project page  ← designed
      developers/ about/ contact/   working placeholders; replace once designed
    (app)/                  Private area (English only)
      login/                Sign in (no sign-up anywhere)
      dashboard/            Partner "market map" with members-only fields
      admin/                Admin portal (generic editor, users, activity log)
    site.css                Design tokens + all public styles (gold/black brand)
  components/site/          Ticker, header/footer, floating WhatsApp/call, cards, lead form
  components/admin/         Admin shell + generic record form
  lib/
    i18n.ts                 Languages, UI wording in EN/AR, DEFAULT_LOCALE
    data.ts                 Public read queries
    admin/resources.ts      ← What the admin portal can edit (add a field = one line)
    admin/actions.ts        Save/delete/upload, create/disable accounts
    auth.ts                 requireMember / requireAdmin
  middleware.ts             "/" → default language; login check for /admin and /dashboard
supabase/
  01-setup.sql              Schema, row-level security, storage buckets, audit log (re-runnable)
  02-sample-data.sql        Optional [Sample] content
.github/workflows/backup.yml  Nightly pg_dump → GitHub artifact
```

## Security model

Security is enforced in the database (row-level security), not only in the UI.

| Who | Can |
|---|---|
| Visitor | Read published areas, developers, projects, units, plans, news and settings. Insert leads. |
| Partner (`role = member`, active) | Everything above, plus `project_private` and the private `documents` bucket |
| Admin (`role = admin`, active) | Everything, including leads, profiles and the audit log |

- New `auth.users` rows get an **inactive** profile, so a self-created account can't see anything.
- Accounts are created in **Admin → User accounts**, which uses the service key on the server only.
- Disabling an account also bans it in Supabase Auth.

## Turning a new design into a page

1. Add the page under `src/app/(site)/[locale]/…`. Reuse the classes in `site.css` and the components in `components/site`.
2. Put every visitor-facing text in the database (`*_en` / `*_ar` columns) or in `lib/i18n.ts`.
3. If it needs new editable content:
   1. Add columns in a new `supabase/03-….sql` file and run it in the SQL Editor.
   2. Add the fields to `lib/admin/resources.ts`.
   3. Add or adjust the security policies in that same SQL file.

## Local development

```bash
npm install
cp .env.example .env.local     # fill in the 3 Supabase values
npm run dev                    # http://localhost:3000
npm run preview                # run it inside the Cloudflare runtime locally
```

Environment variables are read **at request time**, so changing them in Cloudflare needs no rebuild.

## Known limits and next steps

- **Free Workers plan:** 3 MiB bundle limit (the current bundle is about 1.2 MiB gzipped) and 10 ms CPU per request. If pages hit Error 1102, upgrade to Workers Paid ($5/mo); no code changes are needed.
- **Cloudflare's recommendation:** Cloudflare now recommends *vinext* for new Next.js apps on Workers. OpenNext is still supported and is what this project uses.
- **Caching:** public pages render fresh on every request, with no cache yet. Adding OpenNext caching is a later optimisation.
- **Projects page:** has no map view yet, because it needs a maps provider. The project page uses an OpenStreetMap embed when latitude/longitude are set.
- **Lead emails:** new leads aren't emailed yet; they appear in **Admin → Leads**. A transactional email service can be added later.
- **Backups:** `pg_dump` covers the database only. Storage files (photos and documents) are not backed up.
