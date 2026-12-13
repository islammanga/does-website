# Rules for working on this repo

Read `README.md` (code map) and `DEVELOPMENT_PLAN.md` (what to build next) before starting.

## Never
- Put keys or passwords in any file: not in `wrangler.jsonc`, not in code, not in docs. The GitHub repo may be public. Keys live only in Cloudflare → Worker → Settings → Variables and secrets (type **Secret**) and in a local `.env.local`, which is git-ignored.
- Use the service key (`SUPABASE_SERVICE_ROLE_KEY` / `adminClient()`) for anything except account management, and only after `requireAdmin()`.
- Edit a SQL file in `supabase/` that has already been run. Add a new numbered file (`03-…sql`) instead, and tell the owner to run it in the Supabase SQL Editor.
- Add a table without enabling row-level security and writing policies (pattern: `dose_<table>_read` / `dose_<table>_admin`, using `public.is_admin()` / `public.is_member()`).
- Rename the Worker or change `"name": "does-website"` in `wrangler.jsonc`.
- Add Tailwind or a UI kit. Style with the tokens and classes in `src/app/site.css` (public) and `src/app/(app)/app.css` (portal).

## Always
- Put every visitor-facing text in both languages: database columns `*_en` + `*_ar` (read them with `L(row, "field", locale)`) or the dictionaries in `src/lib/i18n.ts`. Check every page at `/ar` (right-to-left). Use logical CSS properties (`margin-inline-start`, `inset-inline-end`), not left/right.
- Make new editable content editable in the admin portal by adding its fields to `src/lib/admin/resources.ts`.
- Read env vars through `src/lib/env.ts` at request time. Never use `NEXT_PUBLIC_` names for Supabase.
- Before pushing, run `npm run typecheck && npm run build`. For changes that affect hosting, also run `npx opennextjs-cloudflare build && npx wrangler deploy --dry-run --outdir /tmp/cf` and keep the gzip size under 3 MiB.
- Keep server work light (Cloudflare free plan: 10 ms CPU per request). Heavy UI such as maps goes in client components loaded with `dynamic(..., { ssr: false })`.
- Make every push to `main` small and working: it deploys to the live site automatically within minutes.
- Keep accessibility: real `<button>`/`<a>`/`<label>`, `aria-label` on icon-only buttons, visible focus, text contrast at least 4.5:1.
