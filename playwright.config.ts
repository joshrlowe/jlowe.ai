import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT || 3000);
const baseURL = `http://localhost:${port}`;
const endpoint = process.env.PW_LINUX_WS;
const built = Boolean(process.env.PLAYWRIGHT_USE_BUILD);

const desktop = (name: string, device: string) => ({
  name,
  testIgnore: "**/visual.spec.ts",
  use: { ...devices[device], viewport: { width: 1280, height: 720 } },
});

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ["html", { open: "never" }],
    ["list"],
    ...(process.env.CI ? [["github"] as ["github"]] : []),
  ],
  use: {
    baseURL,
    connectOptions: endpoint ? { wsEndpoint: endpoint, exposeNetwork: "<loopback>" } : undefined,
    // Service workers can bypass request interception in the contact tests.
    serviceWorkers: "block",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    actionTimeout: 15000,
  },
  timeout: 30000,
  expect: { timeout: 10000 },
  projects:
    process.env.PW_VISUAL && endpoint
      ? [
          {
            name: "visual",
            testMatch: "**/visual.spec.ts",
            snapshotPathTemplate: "{testDir}/{testFileName}-snapshots/{arg}-chromium-linux{ext}",
            use: {
              ...devices["Desktop Chrome"],
              contextOptions: { reducedMotion: "reduce" },
              video: "off",
            },
          },
        ]
      : [
          desktop("chromium", "Desktop Chrome"),
          desktop("firefox", "Desktop Firefox"),
          desktop("webkit", "Desktop Safari"),
          { name: "Mobile Chrome", testMatch: "**/smoke.spec.ts", use: devices["Pixel 5"] },
          { name: "Mobile Safari", testMatch: "**/smoke.spec.ts", use: devices["iPhone 12"] },
        ],
  webServer: {
    command: built ? "npm start" : "npx --no-install next dev",
    env: {
      // Also pin the server when launching Playwright directly from an IDE.
      DATABASE_URL: "postgresql://portfolio:local-only@127.0.0.1:55433/portfolio",
      NEXTAUTH_URL: baseURL,
      PORT: String(port),
      ...(built ? { NODE_ENV: "production" } : {}),
      DISABLE_CONTACT_DELIVERY: "1",
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
