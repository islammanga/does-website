// An admin creates a project, and it is saved.
import { expect, test } from "@playwright/test";
import { signedIn, testDb, users } from "./helpers";

test("admin creates a project", async ({ page }) => {
  const name = `E2E New Project ${Date.now()}`;
  await signedIn(page, users().admin, /\/admin/);
  await page.goto("/admin/projects/new");
  await page.locator('input[name="name_en"]').fill(name);
  await page.locator('input[name="name_ar"]').fill("مشروع اختبار");
  await page.getByRole("button", { name: "Create project" }).first().click();
  await expect(page).toHaveURL(/\/admin\/projects.*saved=1/, { timeout: 30_000 });

  const db = testDb();
  const { data } = await db.from("projects").select("id, slug").eq("name_en", name);
  expect(data).toHaveLength(1);
  await db.from("projects").delete().eq("id", data![0].id);
});
