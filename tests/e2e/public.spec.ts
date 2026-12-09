import { expect, test } from "@playwright/test";

test.describe("public site", () => {
  test("home page renders navigation and content without console errors @mobile", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.locator("header")).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
    expect(errors, errors.join("\n")).toEqual([]);
  });

  test("every image on the home page loads @mobile", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const broken = await page.evaluate(() =>
      [...document.images].filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.currentSrc || img.src),
    );
    expect(broken).toEqual([]);
  });

  test("main sections are reachable", async ({ page }) => {
    for (const path of ["/live", "/schedule", "/sport/football", "/search?q=a", "/pages/terms", "/takedown"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBeLessThan(400);
      await expect(page.getByRole("main")).toBeVisible();
    }
  });

  test("language can be switched to Turkish", async ({ page, context }) => {
    await context.addCookies([{ name: "achi_locale", value: "tr", url: page.url() === "about:blank" ? "http://localhost:3000" : page.url() }]);
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  });

  test("unknown events show the not-found page and are not indexed", async ({ page }) => {
    // Streamed responses keep HTTP 200 once headers are sent; Next.js marks them noindex instead.
    const res = await page.goto("/events/this-event-does-not-exist");
    expect([200, 404]).toContain(res?.status());
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await expect(page.getByRole("link", { name: /home|bosh|ana sayfa/i }).first()).toBeVisible();
  });

  test("public API and health check respond", async ({ request }) => {
    const health = await request.get("/api/health");
    expect(health.ok()).toBe(true);
    expect((await health.json()).database).toBe("ok");
    const events = await request.get("/api/events");
    expect(events.ok()).toBe(true);
    expect((await events.json()).ok).toBe(true);
  });
});
