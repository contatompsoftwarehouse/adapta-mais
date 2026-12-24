import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  timeout: 60000,
  workers: 2,
  testDir: "./tests/e2e",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:3100",
    channel:
      process.env.PLAYWRIGHT_CHROME_CHANNEL ||
      (process.platform === "win32" ? "msedge" : undefined),
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "npm run build -- --webpack && npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/api/health",
    timeout: 300_000,
    env: {
      NEXT_PUBLIC_DOCUMENTS_MODE: "browser",
      GEMINI_API_KEY: "",
      OPENAI_API_KEY: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
