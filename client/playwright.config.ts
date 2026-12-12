import { defineConfig } from "@playwright/test";

// End-to-end tests run the real app against a fake Gemini (../e2e/mock-gemini.mjs),
// so they need no API key and never call Google.
export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:5173",
    viewport: { width: 1280, height: 800 },
    // Optional: use an already-installed Chrome/Chromium instead of downloading one.
    ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}),
  },
  webServer: [
    { command: "node ../e2e/mock-gemini.mjs", port: 9999, reuseExistingServer: !process.env.CI },
    {
      command: "npm --prefix ../server run dev",
      port: 8787,
      reuseExistingServer: !process.env.CI,
      env: { GEMINI_API_KEY: "test-key", GEMINI_BASE_URL: "http://127.0.0.1:9999", RATE_LIMIT_PER_MINUTE: "300", CLIENT_ORIGIN: "http://127.0.0.1:5173" },
    },
    { command: "npm run dev -- --host 127.0.0.1 --port 5173", port: 5173, reuseExistingServer: !process.env.CI },
  ],
});
