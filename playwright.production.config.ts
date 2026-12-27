import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/smoke.spec.ts",
  forbidOnly: true,
  retries: 1,
  workers: 1,
  use: { baseURL: "https://jlowe.ai", serviceWorkers: "block" },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 5"] },
  ],
});
