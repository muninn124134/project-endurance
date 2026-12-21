import { defineConfig, devices } from '@playwright/test';

// E2E scaffold. Requires the API and database to be running (see README).
// First run: pnpm --filter @athletehub/web exec playwright install chromium
export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:5173', trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
});
