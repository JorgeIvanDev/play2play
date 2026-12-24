import { defineConfig, devices } from '@playwright/test';

/** Set E2E_BASE_URL to test a deployed preview instead of a local build. */
const deployed = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: deployed ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    // One test plays a sponsor's site that loads the widget from this computer. Chrome asks a
    // person before allowing that, and there is nobody here to ask.
    launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks'] },
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  ...(deployed
    ? {}
    : { webServer: { command: 'npm run start', port: 3000, reuseExistingServer: !process.env.CI } }),
});
