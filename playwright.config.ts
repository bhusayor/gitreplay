import { defineConfig, devices } from "@playwright/test";

const url = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./src/tests/e2e",
  use: { baseURL: url, ...devices["Desktop Chrome"] },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: `${url}/api/health`,
    timeout: 30_000,
  },
});
