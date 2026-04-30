// @ts-check
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir:             './tests',
  timeout:             60000,
  retries:             1,
  fullyParallel:       false,   // tenant state depends on order, keep sequential
  reporter: [
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['list'],
  ],
  use: {
    screenshot:  'only-on-failure',
    video:       'retain-on-failure',
    headless:    true,
    // Slow down 300ms so actions are visible when running --headed
    // launchOptions: { slowMo: 300 },
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
});