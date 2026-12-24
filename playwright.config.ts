import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  webServer: {
    command:
      "wrangler dev --local --port 8787 --ip 127.0.0.1 --var AI_ATTEMPTS_PER_DAY:0 --var GEMINI_API_KEY:test-only",
    url: "http://127.0.0.1:8787/api/health",
    timeout: 90000,
    reuseExistingServer: false,
  },
  timeout: 60000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:8787",
    channel: process.platform === "win32" ? "msedge" : "chromium",
  },
  workers: 2,
  projects: [
    { name: "tablet", use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    {
      name: "compacto",
      testMatch: /accessibility\.spec\.ts/,
      use: { viewport: { width: 320, height: 568 } },
    },
    { name: "desktop" },
    {
      name: "celular",
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
});
