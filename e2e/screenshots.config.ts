import { defineConfig, devices } from '@playwright/test';

/**
 * Minimal config for running the screenshot capture script.
 *
 * Usage: cd e2e && npx playwright test --config screenshots.config.ts
 */
export default defineConfig({
  testDir: './tests',
  testMatch: 'screenshots.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 120000,
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run dev',
      cwd: '../backend',
      port: 3000,
      reuseExistingServer: true,
      timeout: 30000,
    },
    {
      command: 'npm run dev',
      cwd: '../frontend',
      port: 5173,
      reuseExistingServer: true,
      timeout: 30000,
    },
  ],
});
