import { expect, test, type Page } from "@playwright/test";

// Development accounts created by `npm run db:seed:samples` (never present in production).
const ADMIN = { email: process.env.E2E_ADMIN_EMAIL ?? "admin@achi.test", password: process.env.E2E_ADMIN_PASSWORD ?? "dev-admin-pass-2026" };
const VIEWER = { email: process.env.E2E_VIEWER_EMAIL ?? "viewer@achi.test", password: process.env.E2E_VIEWER_PASSWORD ?? "dev-viewer-pass-2026" };

async function signIn(page: Page, who: { email: string; password: string }, next = "/") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.locator('input[type="email"]').fill(who.email);
  await page.locator('input[type="password"]').fill(who.password);
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

test.describe("authentication and admin", () => {
  test("a wrong password shows an error and stays on the sign-in page", async ({ page }) => {
    await page.goto("/login");
    await page.locator('input[type="email"]').fill(VIEWER.email);
    await page.locator('input[type="password"]').fill("definitely-wrong-password");
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByRole("alert").or(page.getByText(/invalid|noto|hatal/i)).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("regular users cannot open the admin dashboard", async ({ page }) => {
    await signIn(page, VIEWER, "/profile");
    await expect(page).toHaveURL(/\/profile/);
    const res = await page.goto("/admin");
    expect(page.url().includes("/admin") ? res?.status() : 403).not.toBe(200);
  });

  test("anonymous visitors are sent to sign in", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("administrators can reach every admin section", async ({ page }) => {
    await signIn(page, ADMIN, "/admin");
    await expect(page).toHaveURL(/\/admin$/);
    for (const path of ["/admin/events", "/admin/events/new", "/admin/streams", "/admin/categories", "/admin/catalog", "/admin/users", "/admin/notifications", "/admin/content", "/admin/takedowns", "/admin/activity", "/admin/settings"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible();
    }
  });
});
