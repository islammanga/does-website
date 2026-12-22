import fs from "node:fs";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { testEnv } from "../scripts/test-env.mjs";

type User = { email: string; password: string };
/** The test accounts made by npm run test:setup. */
export function users(): Record<"admin" | "partner" | "inactive", User> {
  if (!fs.existsSync("e2e/.users.json")) throw new Error("Run npm run test:setup first.");
  return JSON.parse(fs.readFileSync("e2e/.users.json", "utf8"));
}

/** A service-role client on the TEST project, to check and clean up what a test wrote. */
export function testDb() {
  const env = testEnv();
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

export async function signIn(page: Page, u: User) {
  await page.goto("/login");
  await page.getByLabel("Work email").fill(u.email);
  await page.getByLabel("Password").fill(u.password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export async function signedIn(page: Page, u: User, where: RegExp) {
  await signIn(page, u);
  await expect(page).toHaveURL(where, { timeout: 30_000 });
}
