import { defineConfig, devices } from '@playwright/test';
import { appUrl } from './tests/support/local-env';

const baseURL = appUrl();

// S17: serial, Chromium, uses the app from `env:start` (starts it if health does not answer).
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run env:start',
    url: `${baseURL}/api/health`,
    reuseExistingServer: true,
    timeout: 300_000,
  },
});
