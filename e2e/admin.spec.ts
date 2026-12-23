// An admin creates a project, and it is saved.
import { expect, test } from "@playwright/test";
import { signedIn, testDb, users } from "./helpers";

test.afterEach(async () => {
  await testDb().from("projects").delete().like("name_en", "E2E New Project %");
});

test("admin creates a project", async ({ page }) => {
  const name = `E2E New Project ${Date.now()}`;
  await signedIn(page, users().admin, /\/admin/);
  await page.goto("/admin/projects/new");
  await page.locator('input[name="name_en"]').fill(name);
  await page.locator('input[name="name_ar"]').fill("مشروع اختبار");
  await page.getByRole("button", { name: "Create project" }).first().click();
  // After saving, the editor opens the new project's own page.
  await expect(page).toHaveURL(/\/admin\/projects\/[0-9a-f-]{36}/, { timeout: 30_000 });

  const { data } = await testDb().from("projects").select("id, sort_order").eq("name_en", name);
  expect(data).toHaveLength(1);
  expect(page.url()).toContain(data![0].id);
});
