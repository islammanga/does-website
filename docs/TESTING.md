# Automated tests

Browser tests that open the site the way a visitor, a partner and an admin would, and check that the important things still work:

- every public page opens, in English and Arabic, and missing pages answer "404";
- a visitor's enquiry is saved;
- an admin can create a project;
- a partner sees the partner-only prices, and a visitor doesn't;
- a deactivated account can't sign in.

They run against a **separate test copy of the database**, never the live one. The test copy starts empty; the setup command builds it from the files in `supabase/` and adds test accounts and one test project.

## Safety

- The setup only works on an **empty** Supabase project, which it then marks as the test copy (a `_dose_staging` table). The live database has accounts and projects and no mark, so it is refused, and nothing is changed.
- The tests refuse to start unless the database carries that mark.
- If `.env.test.local` holds the same Supabase address as `.env.local` (the live site), everything stops.
- While testing, every other live setting (email sending, bot check, map key) is switched off, so no real emails go out.

## One-time setup (about 5 minutes)

1. **Create the test project.** In Supabase, click **New project**. Name it `dose-test`, choose the same region as the live project, let Supabase generate a database password, and copy that password somewhere safe. The free plan is enough.
2. **Copy its keys into a file on your computer.** In the website folder, copy `.env.test.example` to a new file named `.env.test.local`, then fill it in from the **test** project. Don't paste them into a chat. The file is git-ignored, so it never reaches GitHub.
   - `SUPABASE_URL` and `SUPABASE_ANON_KEY`: **Project Settings → API** (Project URL; the `anon` `public` key).
   - `SUPABASE_SERVICE_ROLE_KEY`: same page, the `service_role` key.
   - `SUPABASE_DB_URL`: the **Connect** button at the top → **Session pooler** → the URI, with `[YOUR-PASSWORD]` replaced by the database password from step 1. It must contain `pooler.supabase.com`: the "Direct connection" address (`db.….supabase.co`) doesn't work on most home networks.
3. **Build the test database:** `npm run test:setup`. It prints a ✓ for each part. It's safe to run again; on later runs it only adds new `supabase/` files.
4. **Install the test browser** (once per computer): `npx playwright install chromium`.

## Running the tests

```
npm run test:e2e
```

This builds the site, starts it on port 3210 against the test database, and runs every test (a few minutes). A failing test prints what it expected and what it found. A screenshot and a step-by-step trace are kept in `test-results/` (open with `npx playwright show-trace <file>`).

After adding a new `supabase/NN-….sql` file, run `npm run test:setup` again before testing.
