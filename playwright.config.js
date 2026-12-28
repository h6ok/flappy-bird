import { defineConfig } from '@playwright/test';

// Only Chromium is needed locally; CI also runs firefox and webkit.
const browserName = process.env.E2E_BROWSER ?? 'chromium';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  // Two Firefox windows on one CI screen starve each other: one stood still for up to a minute while the other played.
  workers: browserName === 'firefox' ? 1 : undefined,
  // CI machines draw in software and differ twofold in speed; these tests check behaviour, not speed.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  forbidOnly: Boolean(process.env.CI),
  // Steps with their times show in the CI log where a slow test spent them.
  reporter: [['list', { printSteps: Boolean(process.env.CI) }]],
  use: {
    browserName,
    // Headless Firefox has no WebGL without a GPU; in a window (Xvfb on CI) it does.
    headless: browserName !== 'firefox',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  },
});
