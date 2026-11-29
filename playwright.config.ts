import { defineConfig } from "@playwright/test";

const PORT = 4329;
// CI runners have few cores and render WebGL in software (SwiftShader): two workers
// starve each other's render loops, so CI runs one at a time with more headroom.
const CI = !!process.env.CI;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: CI ? 150_000 : 60_000,
  expect: { timeout: CI ? 15_000 : 5_000 },
  retries: CI ? 1 : 0,
  fullyParallel: false,
  workers: CI ? 1 : 2,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    // Locally use the installed Chrome; CI installs Playwright's Chromium.
    channel: process.env.CI ? undefined : "chrome",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
  },
  webServer: {
    command: `npx astro preview --port ${PORT}`,
    port: PORT,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
