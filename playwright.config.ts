// End-to-end tests (docs/TESTING.md). They start the site on port 3210 against the
// TEST Supabase project (.env.test.local), never the live one.
import { defineConfig, devices } from "@playwright/test";
import { liveKeyNames, testEnv } from "./scripts/test-env.mjs";

const env = testEnv();
// Blank every live setting the tests don't set, so the test site can't send real
// emails or pick up a live key from .env.local (Next.js never overrides a set value).
const blank = Object.fromEntries(liveKeyNames().map((k) => [k, ""]));
const PORT = 3210;

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    // Own build folder (.next-test) and a fresh cache each run: never data cached from another database.
    command: `rm -rf .next-test/cache && npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/en`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: { ...blank, NEXT_DIST_DIR: ".next-test", SUPABASE_URL: env.SUPABASE_URL, SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY },
  },
});
