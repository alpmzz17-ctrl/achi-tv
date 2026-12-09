import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a running app (dev server by default).
 * Locally: `npm run db:dev`, `npm run db:seed:samples`, then `npm run test:e2e`
 * (the dev server is started automatically if it is not already running).
 * Against another deployment: E2E_BASE_URL=https://… npm run test:e2e
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: { baseURL, trace: "retain-on-failure", locale: "en-US", timezoneId: "Asia/Tashkent" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
