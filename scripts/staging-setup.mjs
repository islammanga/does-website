// Sets up the TEST Supabase project for the end-to-end tests (docs/TESTING.md):
//   1. checks it really is the test project (see "Safety" below);
//   2. runs every supabase/NN-*.sql file in order (each once; new files on later runs);
//   3. runs the security tests in supabase/tests/rls.sql;
//   4. adds a small set of test data and three test accounts (admin, partner,
//      deactivated partner), with new random passwords in e2e/.users.json (git-ignored).
// Run: npm run test:setup      Safe to run again.
//
// Safety: it only works on a database marked as the test copy (table _dose_staging).
// It adds that mark only to an EMPTY project (no accounts, no projects), so the live
// database, which has both, can never be set up or tested by mistake.
import fs from "node:fs";
import crypto from "node:crypto";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { testEnv } from "./test-env.mjs";

let env;
let db;
const say = (s) => console.log(s);
const hideDb = (s) => String(s).replace(/postgres(ql)?:\/\/\S+/g, "[database address]");

async function one(sql, params) { return (await db.query(sql, params)).rows[0]; }

async function guard() {
  const { marked } = await one("select to_regclass('public._dose_staging') is not null as marked");
  if (marked) return say("✓ This is the marked test database.");
  const { users } = await one("select count(*)::int as users from auth.users");
  // Postgres reads the whole query before running it, so the count only runs when the table exists.
  const { has_projects } = await one("select to_regclass('public.projects') is not null as has_projects");
  const { projects } = has_projects ? await one("select count(*)::int as projects from public.projects") : { projects: 0 };
  if (users > 0 || projects > 0) {
    throw new Error(`STOP: this database already has ${users} accounts and ${projects} projects and is not marked as the test copy. ` +
      "Use a new, empty Supabase project for the tests (docs/TESTING.md). Nothing was changed.");
  }
  await db.query(`create table public._dose_staging (created_at timestamptz not null default now());
    alter table public._dose_staging enable row level security;
    insert into public._dose_staging default values;
    create table public._dose_staging_files (name text primary key, applied_at timestamptz not null default now());
    alter table public._dose_staging_files enable row level security;`);
  say("✓ Empty project: marked as the test database.");
}

async function runSql(name, sql) {
  try {
    await db.query("begin");
    await db.query(sql);
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    throw new Error(`${name} failed: ${hideDb(e.message)}`);
  }
}

async function migrate() {
  const files = fs.readdirSync("supabase").filter((f) => /^\d+-.*\.sql$/.test(f)).sort();
  const done = new Set((await db.query("select name from public._dose_staging_files")).rows.map((r) => r.name));
  let n = 0;
  for (const f of files) {
    if (done.has(f)) continue;
    await runSql(f, fs.readFileSync(`supabase/${f}`, "utf8"));
    await db.query("insert into public._dose_staging_files (name) values ($1)", [f]);
    say(`  ran ${f}`); n++;
  }
  await db.query("notify pgrst, 'reload schema'");
  say(n ? `✓ Database files: ${n} run.` : "✓ Database files: all already run.");
}

async function security() {
  await runSql("supabase/tests/rls.sql", fs.readFileSync("supabase/tests/rls.sql", "utf8"));
  say("✓ Security tests (rls.sql) passed.");
}

// The test data. Fixed names, so the tests can look for them; replaced on every run.
async function seed() {
  await runSql("test data", `
    delete from public.market_projects where key = 'e2e|test-gardens';
    delete from public.projects where slug = 'e2e-test-gardens';
    insert into public.areas (slug, name_en, name_ar, is_published) values ('e2e-test-area', 'E2E Test Area', 'منطقة الاختبار', true)
      on conflict (slug) do update set is_published = true;
    insert into public.developers (slug, name_en, name_ar, is_published) values ('e2e-test-developer', 'E2E Test Developer', 'مطور الاختبار', true)
      on conflict (slug) do update set is_published = true;
    insert into public.projects (slug, name_en, name_ar, developer_id, area_id, is_published, status, price_from, latitude, longitude)
      select 'e2e-test-gardens', 'E2E Test Gardens', 'حدائق الاختبار', d.id, a.id, true, 'under_construction', 4000000, 30.02, 31.47
      from public.developers d, public.areas a where d.slug = 'e2e-test-developer' and a.slug = 'e2e-test-area';
    insert into public.project_private (project_id, commission_pct)
      select id, 2.5 from public.projects where slug = 'e2e-test-gardens';
    insert into public.market_projects (key, list_name, region, destination, developer, name, project_id, payment_plan, latitude, longitude)
      select 'e2e|test-gardens', 'E2E Test List', 'E2E Test Area', 'E2E Test Area', 'E2E Test Developer', 'E2E Test Gardens', id,
             '10% down payment, 8 years', 30.02, 31.47
      from public.projects where slug = 'e2e-test-gardens';
    insert into public.market_units (market_project_id, phase, unit_type, category, bedrooms, bua_from, price_from, ppm_from, sort_order)
      select id, 'Phase 1', 'Apartment', 'apartment', 2, 100, 4000000, 40000, 1 from public.market_projects where key = 'e2e|test-gardens'
      union all
      select id, 'Phase 1', 'Apartment', 'apartment', 3, 150, 6150000, 41000, 2 from public.market_projects where key = 'e2e|test-gardens';
  `);
  say("✓ Test data: one project (E2E Test Gardens) with its partner price list.");
}

async function accounts() {
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const wanted = [
    { key: "admin", email: "e2e-admin@example.com", name: "E2E Admin", role: "admin", active: true },
    { key: "partner", email: "e2e-partner@example.com", name: "E2E Partner", role: "member", active: true },
    { key: "inactive", email: "e2e-inactive@example.com", name: "E2E Inactive", role: "member", active: false },
  ];
  const { data: list, error: le } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (le) throw new Error(`Listing accounts failed: ${le.message}`);
  const out = {};
  for (const w of wanted) {
    const password = crypto.randomBytes(18).toString("base64url");
    let id = list.users.find((u) => u.email === w.email)?.id;
    if (id) {
      const { error } = await admin.auth.admin.updateUserById(id, { password, ban_duration: "none" });
      if (error) throw new Error(`${w.email}: ${error.message}`);
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email: w.email, password, email_confirm: true, user_metadata: { full_name: w.name } });
      if (error) throw new Error(`${w.email}: ${error.message}`);
      id = data.user.id;
    }
    const { error: pe } = await admin.from("profiles").upsert({ id, email: w.email, full_name: w.name, role: w.role, is_active: w.active });
    if (pe) throw new Error(`${w.email} profile: ${pe.message}`);
    out[w.key] = { email: w.email, password };
  }
  fs.writeFileSync("e2e/.users.json", JSON.stringify(out, null, 2), { mode: 0o600 });
  say("✓ Test accounts: admin, partner, deactivated partner (passwords in e2e/.users.json).");
}

try {
  env = testEnv();
  db = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl: { rejectUnauthorized: false } });
  await db.connect();
  await guard();
  await migrate();
  await security();
  await seed();
  await accounts();
  say("\nThe test database is ready. Run the tests with: npm run test:e2e");
} catch (e) {
  console.error(`\n✗ ${hideDb(e.message)}`);
  process.exitCode = 1;
} finally {
  await db?.end().catch(() => {});
}
