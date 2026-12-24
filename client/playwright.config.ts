import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 2,
  timeout: 60_000,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'line',
  use: {
    // Fail fast on a missing element instead of burning the whole test timeout.
    actionTimeout: 10_000,
    baseURL: 'http://127.0.0.1:5175',
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop-chrome', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 5'], channel: process.env.CI ? undefined : 'chrome' } },
  ],
  webServer: [
    {
      command: 'npm run build --prefix ../server && node ../server/dist/tests/e2e_server.js',
      url: 'http://127.0.0.1:3101/health',
      reuseExistingServer: false,
      env: { NODE_ENV: 'test' },
      timeout: 120_000,
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort',
      url: 'http://127.0.0.1:5175',
      reuseExistingServer: false,
      env: { VITE_SOCKET_URL: 'http://127.0.0.1:3101' },
      timeout: 120_000,
    },
  ],
});
