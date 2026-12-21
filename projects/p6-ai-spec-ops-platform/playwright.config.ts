import { defineConfig, devices } from "@playwright/test";

export const ACME_AUTH_FILE = ".playwright/.auth/acme-member.json";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: process.env["CI"] ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:4178",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: {
    command: "pnpm run start:server",
    url: "http://127.0.0.1:4178/api/v1/health",
    reuseExistingServer: !process.env["CI"],
    timeout: 15_000,
  },
  projects: [
    {
      name: "setup",
      testMatch: /.*\.setup\.ts/,
    },
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        storageState: ACME_AUTH_FILE,
      },
      dependencies: ["setup"],
    },
  ],
});
