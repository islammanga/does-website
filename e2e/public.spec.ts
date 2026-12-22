// Every public page opens, in both languages; missing pages answer 404.
import { expect, test } from "@playwright/test";

const PAGES = ["", "/projects", "/projects?view=map", "/projects/e2e-test-gardens", "/developers", "/developers/e2e-test-developer", "/about", "/contact", "/privacy", "/map"];

for (const locale of ["en", "ar"]) {
  for (const path of PAGES) {
    test(`${locale}${path || "/"} opens`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const res = await page.goto(`/${locale}${path}`);
      expect(res?.status()).toBe(200);
      await expect(page.locator("main")).toBeVisible();
      expect(errors).toEqual([]);
    });
  }
}

for (const path of ["/en/no-such-page", "/ar/projects/no-such-project", "/en/developers/no-such-developer"]) {
  test(`${path} answers 404`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
}
