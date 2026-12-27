import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Steps with their times show in the CI log where a slow test spent them.
  reporter: [['list', { printSteps: Boolean(process.env.CI) }]],
  use: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  },
});
