// Settings for the end-to-end tests: the TEST Supabase project's keys, from
// .env.test.local on a computer or from GitHub secrets in CI. Never the live site's.
import fs from "node:fs";

const KEYS = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_DB_URL"];

function readFile(path) {
  if (!fs.existsSync(path)) return {};
  const out = {};
  for (const line of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
  return out;
}

/** The test project's settings. Stops with a clear message if any is missing,
 *  or if they point at the same Supabase project as the live site's .env.local. */
export function testEnv() {
  const file = readFile(".env.test.local");
  const env = {};
  for (const k of KEYS) env[k] = file[k] || process.env[`TEST_${k}`] || "";
  const missing = KEYS.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Test settings missing: ${missing.join(", ")}. Fill in .env.test.local (see docs/TESTING.md).`);
  }
  const live = readFile(".env.local").SUPABASE_URL;
  if (live && live.replace(/\/+$/, "") === env.SUPABASE_URL.replace(/\/+$/, "")) {
    throw new Error("STOP: the test settings point at the LIVE Supabase project (the one in .env.local). The tests only run on a separate test project. Nothing was changed.");
  }
  return env;
}

/** Every setting name in the live .env.local, so the test server can blank the ones
 *  the tests don't set (no real emails, no live keys picked up by accident). */
export function liveKeyNames() {
  return Object.keys(readFile(".env.local"));
}
