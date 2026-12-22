// A visitor asks for a shortlist on the Home page; the lead is saved.
import { expect, test } from "@playwright/test";
import { testDb } from "./helpers";

test("visitor submits an enquiry", async ({ page }) => {
  const name = `E2E Visitor ${Date.now()}`;
  await page.goto("/en#assist");
  const assist = page.locator(".as-panel");
  for (let i = 0; i < 3; i++) await assist.locator(".as-opt").first().click(); // goal, area, budget
  await assist.getByLabel("Full name").fill(name);
  await assist.getByPlaceholder("10 1234 5678").fill("1001234567");
  await assist.locator("button[type=submit]").click();
  await expect(page.getByText("Thank you")).toBeVisible({ timeout: 20_000 });

  const db = testDb();
  const { data } = await db.from("leads").select("id, phone, source_page").eq("name", name);
  expect(data).toHaveLength(1);
  expect(data![0].phone).toContain("1001234567");
  await db.from("leads").delete().eq("id", data![0].id);
});
