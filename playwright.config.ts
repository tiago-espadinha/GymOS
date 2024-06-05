import { defineConfig, devices } from "@playwright/test";

// Set E2E_PORT when another server already holds 4173.
const port = Number(process.env.E2E_PORT ?? 4173);
const origin = `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: origin,
    // The app resolves its language from the device; pin English so the suite does not follow the machine.
    locale: "en-US",
    trace: "on-first-retry",
    // Interface motion (150 ms slides) would slow and flake the specs; the ones that test it opt back in.
    reducedMotion: "reduce",
  },
  projects: [
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    // The timer specs again at desktop width, where the session splits around the timer.
    {
      name: "wide-chromium",
      testMatch: /(rest-timer|timed-set|rest-cleanup|timer-wave|timer-cue|one-timer)\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    // The date picker, the timer's wave mask, sheet scroll locking and the typed set fields again in WebKit
    // (Safari: native date placeholder, CSS masks, scroll chaining, a tap dropping the selection).
    {
      name: "mobile-webkit",
      testMatch:
        /(date-picker|timer-wave|picker-scroll|edit-session|live-set-time|timer-settings|motion-controls|motion-sheets|motion-tabs|motion-graph|motion-small)\.spec\.ts/,
      use: { ...devices["iPhone 13"] },
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    url: origin,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
