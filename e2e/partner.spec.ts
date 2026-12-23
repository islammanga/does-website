// Partners see members-only data; visitors don't; a deactivated account can't sign in.
import { expect, test } from "@playwright/test";
import { signIn, signedIn, users } from "./helpers";

test("partner sees members-only data", async ({ page }) => {
  await signedIn(page, users().partner, /\/dashboard/);
  await page.goto("/dashboard?q=E2E");
  await page.getByRole("link", { name: "E2E Test Gardens" }).first().click();
  await expect(page.getByRole("heading", { name: "E2E Test Gardens" })).toBeVisible();
  await expect(page.locator("main")).toContainText("40,000"); // price per m², partners only
  await expect(page.locator("main")).toContainText("6,150,000"); // every unit's price
});

test("visitors can't open the partner portal or see partner prices", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/en/projects/e2e-test-gardens");
  await expect(page.locator("main")).toContainText("E2E Test Gardens");
  await expect(page.locator("main")).not.toContainText("40,000");
  await expect(page.locator("main")).not.toContainText("6,150,000");
});

test("a deactivated account is blocked", async ({ page }) => {
  await signIn(page, users().inactive);
  await expect(page).toHaveURL(/\/login\?error=inactive/, { timeout: 30_000 });
  await expect(page.getByText("This account is not active")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
