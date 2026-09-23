import { test, expect } from '@playwright/test';

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('production recovers through the proxy when the direct backend is blocked', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('wordle_language', 'TR'));
  let directAttempts = 0;
  await page.route('https://cowordle-legacy.onrender.com/**', async route => {
    directAttempts++;
    await route.abort('failed');
  });
  // Emulate Vercel's rewrite using the isolated local test server.
  await page.route('http://127.0.0.1:5177/socket.io**', async route => {
    const source = new URL(route.request().url());
    const response = await route.fetch({ url: `http://127.0.0.1:3102/socket.io/${source.search}` });
    await route.fulfill({ response });
  });
  await page.route('http://127.0.0.1:5177/api/health', route => route.fulfill({ json: { status: 'ok' } }));
  await page.goto('http://127.0.0.1:5177');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/^\d+ ms$/)).toBeVisible();
  expect(directAttempts).toBeGreaterThan(0);
});
