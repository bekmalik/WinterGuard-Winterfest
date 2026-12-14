import { defineConfig } from "@playwright/test";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
const port = Number(process.env.WINTERGUARD_E2E_PORT ?? 3020);

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.e2e.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 900000,
  expect: { timeout: 90000 },
  use: {
    baseURL: process.env.WINTERGUARD_APP_URL ?? "http://localhost:" + port,
    channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome",
    trace: process.env.WINTERGUARD_TRACE === "1" ? "retain-on-failure" : "off",
    screenshot: "only-on-failure",
  },
  webServer: process.env.WINTERGUARD_APP_URL ? undefined : {
    command: "node node_modules/next/dist/bin/next start --port " + port,
    url: "http://localhost:" + port,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
