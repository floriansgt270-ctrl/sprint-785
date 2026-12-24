import { defineConfig, devices } from "@playwright/test";

// Needs a built app (`npm run build`) and the test database from .env.
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  use: { baseURL: "http://localhost:3000", ...devices["Pixel 7"], viewport: { width: 360, height: 740 } },
  webServer: { command: "npm run start", url: "http://localhost:3000", reuseExistingServer: true },
});
