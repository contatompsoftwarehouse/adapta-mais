import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:3100",
    channel: process.env.PLAYWRIGHT_CHROME_CHANNEL || undefined,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "npm run build -- --webpack && npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/api/health",
    timeout: 120_000,
    env: {
      NEXT_PUBLIC_DOCUMENTS_MODE: "browser",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
