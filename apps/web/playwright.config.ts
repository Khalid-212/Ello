import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.CI ? {} : { channel: "chrome" as const }),
      },
    },
  ],
  webServer: {
    command: `npx next start --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      ),
      PORT: String(port),
      AUTH_MAILBOX: "1",
      AUTH_MAILBOX_FILE: "/tmp/ello-e2e-mailbox.jsonl",
      BETTER_AUTH_URL: baseURL,
      DATABASE_URL:
        process.env.PLAYWRIGHT_DATABASE_URL ||
        process.env.TEST_DATABASE_URL ||
        (process.env.CI
          ? process.env.DATABASE_URL || ""
          : "postgresql://ello:ello@127.0.0.1:5439/ello_test"),
      DIRECT_URL:
        process.env.PLAYWRIGHT_DATABASE_URL ||
        process.env.TEST_DATABASE_URL ||
        (process.env.CI
          ? process.env.DIRECT_URL || process.env.DATABASE_URL || ""
          : "postgresql://ello:ello@127.0.0.1:5439/ello_test"),
    },
  },
});
