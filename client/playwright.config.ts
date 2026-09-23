import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 45_000,
  use: { baseURL: 'http://127.0.0.1:5176', channel: process.env.PLAYWRIGHT_CHANNEL || undefined, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: [
    { command: 'npm run build --prefix ../server && node ../server/dist/server.js',
      url: 'http://127.0.0.1:3102/health', env: { PORT: '3102', NODE_ENV: 'test' } },
    { command: 'npm run dev -- --host 127.0.0.1 --port 5176 --strictPort',
      url: 'http://127.0.0.1:5176', env: { VITE_SOCKET_URL: 'http://127.0.0.1:3102' } },
    { command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 5177 --strictPort',
      url: 'http://127.0.0.1:5177', env: { VITE_SOCKET_URL: '' } },
  ],
});
