import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('wordle_nickname', 'ReleaseTester');
    localStorage.setItem('wordle_language', 'TR');
  });
});

test('lobby connects without downloading daily dictionaries', async ({ page }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('request', request => requests.push(request.url()));
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d+ ms$/)).toBeVisible();
  expect(requests.some(url => url.includes('/dictionaries/'))).toBe(false);
  expect(errors).toEqual([]);
});

test('unacknowledged ping returns no invented latency', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible();
  const result = await page.evaluate(async () => {
    const { socket, measureLatency } = await new Function('return import("/src/services/socket.ts")')();
    const engine = socket.io.engine;
    const originalWrite = engine.write;
    engine.write = () => {}; // Simulate a lost outgoing packet, retaining the real ack timeout.
    try { return await measureLatency(); }
    finally { engine.write = originalWrite; }
  });
  expect(result).toBeNull();
});

test('guess timeout releases input', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Gizli Oda Kur/ }).click();
  await page.getByRole('button', { name: /Odayı Başlat/i }).click();
  await page.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await expect(page.locator('.panel-center .board-row')).toHaveCount(6);
  await page.evaluate(async () => {
    const { socket } = await new Function('return import("/src/services/socket.ts")')();
    const originalEmit = socket.emit.bind(socket);
    socket.emit = (event: string, ...args: unknown[]) => originalEmit(event === 'submit_guess' ? 'test_drop_guess' : event, ...args);
  });
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.type('KALEM', { delay: 50 });
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Sunucu yanıt vermedi/)).toBeVisible({ timeout: 12_000 });
  await page.keyboard.press('Backspace');
  await expect(page.locator('.panel-center .board-row').first()).toHaveText('KALE');
});

test('disconnect returns to a usable lobby instead of a stale game board', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Gizli Oda Kur/ }).click();
  await page.getByRole('button', { name: /Odayı Başlat/i }).click();
  await page.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await expect(page.locator('.panel-center .board-row')).toHaveCount(6);
  await page.evaluate(async () => {
    const { socket } = await new Function('return import("/src/services/socket.ts")')();
    socket.io.engine.close();
  });
  await expect(page.getByRole('button', { name: /Gizli Oda Kur/ })).toBeVisible();
  await expect(page.locator('.panel-center .board-row')).toHaveCount(0);
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible({ timeout: 15_000 });
});

test('room creation timeout restores the create button', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible();
  await page.evaluate(async () => {
    const { socket } = await new Function('return import("/src/services/socket.ts")')();
    const originalEmit = socket.emit.bind(socket);
    socket.emit = (event: string, ...args: unknown[]) => originalEmit(event === 'create_room' ? 'test_drop_create' : event, ...args);
  });
  await page.getByRole('button', { name: /Gizli Oda Kur/ }).click();
  await page.getByRole('button', { name: /Odayı Başlat/i }).click();
  await expect(page.getByRole('alert')).toContainText('Sunucuya ulaşılamadı', { timeout: 12_000 });
  await expect(page.getByRole('button', { name: /Odayı Başlat/i })).toBeEnabled();
});

test('a server clock update is not decremented again by the next local tick', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Bağlandı', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Gizli Oda Kur/ }).click();
  await page.getByRole('button', { name: /Odayı Başlat/i }).click();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await expect(page.locator('.panel-center .board-row')).toHaveCount(6);
  await page.clock.runFor(800);
  await page.evaluate(async () => {
    const { socket } = await new Function('return import("/src/services/socket.ts")')();
    const handlers = socket.listeners('time_tick');
    socket.off('time_tick'); // Isolate the regression from subsequent real server ticks.
    handlers.forEach((handler: (data: { timeRemaining: number }) => void) => handler({ timeRemaining: 40 }));
  });
  await page.clock.runFor(200);
  await expect(page.locator('.game-header').getByText('40s', { exact: true })).toBeVisible();
  await page.clock.runFor(1000);
  await expect(page.locator('.game-header').getByText('39s', { exact: true })).toBeVisible();
});
