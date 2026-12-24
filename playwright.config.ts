import { defineConfig, devices } from "@playwright/test";

// Needs a built app (`npm run build`) and the test database from .env, never a real one:
// the tests write to it and publish the questions.
const device = { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, actionTimeout: 6000 };
export const EMAILS = "test-results/emails.jsonl";
export const WEBHOOK_SECRET = "whsec_test";
export const CRON_SECRET = "cron-test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  projects: [
    { name: "public", testMatch: "journey.spec.ts", use: { ...device, baseURL: "http://localhost:3000" } },
    { name: "programme", testMatch: "programme.spec.ts", use: { ...device, baseURL: "http://localhost:3001" } },
  ],
  webServer: [
    { command: "npm run start", url: "http://localhost:3000", env: { SITE_URL: "http://localhost:3000", SALES_OPEN: "" } },
    { command: "node tests/e2e/stripe-stand-in.mjs", url: "http://localhost:4242/calls" },
    {
      command: "npm run start -- -p 3001", url: "http://localhost:3001",
      env: {
        SITE_URL: "http://localhost:3001", SALES_OPEN: "true", STRIPE_SECRET_KEY: "sk_test_fake", STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
        STRIPE_API_BASE: "http://localhost:4242", EMAIL_FILE: EMAILS, CRON_SECRET, ALERT_EMAIL: "owner@example.com",
        ...Object.fromEntries(["NAME", "ADDRESS", "SIRET", "VAT", "EMAIL", "PHONE", "MEDIATOR", "GUARANTEE"].map((k) => [`LEGAL_${k}`, `Test ${k}`])),
      },
    },
  ],
});
