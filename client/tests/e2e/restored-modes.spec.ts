import { test, expect, Page, Browser, BrowserContext } from '@playwright/test';

const MODE_LABEL_BY_ID: Record<string, string> = {
  CLASSIC: 'Klasik',
  WORD_RUSH: 'Word Rush',
  SURVIVAL: 'Hayatta Kalma',
  RELAY_RACE: 'Bayrak Yarışı',
  DUEL: '1v1 Düello',
  SECRET_WORD: 'Tuzak (Gizli Kelime)',
};

// The fieldset and its inner grid share an accessible name; target the grid.
const modeGroup = (page: Page) => page.getByLabel('Oyun Modu', { exact: true });
const openAdvanced = (page: Page) => page.getByRole('button', { name: 'Gelişmiş ayarlar', exact: true }).click();

async function create(page: Page, mode = 'CLASSIC', style: 'NORMAL' | 'HARD' | 'HARDCORE' = 'NORMAL', options: { isPublic?: boolean; unlimited?: boolean; chat?: boolean } = {}) {
  await page.addInitScript(() => { localStorage.setItem('wordle_language', 'TR'); });
  await page.goto('/');
  await page.getByRole('button', { name: options.isPublic ? /Açık Oda Kur|Public Room/i : /Gizli Oda Kur|Private Room/i }).click();
  await page.getByLabel('Nickname').fill('HostPlayer');
  await page.getByRole('button', { name: /Devam Et|Continue/i }).click();
  await modeGroup(page).getByRole('button', { name: MODE_LABEL_BY_ID[mode] ?? mode }).click();
  if (style !== 'NORMAL' || options.unlimited || options.chat) await openAdvanced(page);
  if (style === 'HARDCORE') await page.getByRole('button', { name: /Hardcore/ }).click();
  if (style === 'HARD') await page.getByRole('button', { name: /Zor mod/ }).click();
  if (options.unlimited) await page.getByRole('button', { name: '∞', exact: true }).click();
  if (options.chat) await page.getByRole('checkbox', { name: 'Oda sohbeti' }).check();
  await page.getByRole('button', { name: 'Odayı oluştur', exact: true }).click();
  const heading = page.getByRole('heading', { name: /Oda:?\s*WDL-/ });
  await expect(heading).toBeVisible();
  return (await heading.textContent())!.match(/WDL-[A-Z0-9]+/)![0];
}

async function guest(browser: Browser, room: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5175' });
  await context.addInitScript(() => { localStorage.setItem('wordle_language', 'TR'); });
  const page = await context.newPage();
  await page.goto('/?room=' + room);
  await page.getByLabel('Nickname').fill('GuestPlayer');
  await page.getByRole('button', { name: /Devam Et|Continue/i }).click();
  await expect(page.getByRole('heading', { name: new RegExp(room) })).toBeVisible();
  return { context, page };
}
async function guess(page: Page, word: string) {
  // Actual keyboard input; never submit a fabricated success event.
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.type(word, { delay: 40 });
  await page.keyboard.press('Enter');
}

test('Hardcore shows counts, permits annotations, preserves them through reconnect and fits 320px', async ({ page, browser, context }) => {
  const id = await create(page, 'CLASSIC', 'HARDCORE');
  const other = await guest(browser, id);
  try {
    await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
    await expect(page.locator('.board-row')).toHaveCount(6);
    await guess(page, 'KELAM');
    await expect(page.getByTestId('hardcore-counts')).toHaveAttribute('aria-label', 'Green: 3, Yellow: 2, Gray: 0');
    const tile = page.locator('.panel-center .board-row').first().locator('.tile').first();
    await tile.click();
    await expect(tile).toHaveCSS('background-color', 'rgb(38, 38, 38)');
    await context.setOffline(true);
    await expect(page.getByText(/Bağlantı Kesildi/i)).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText(/Bağlandı/i)).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId('hardcore-counts')).toBeVisible();
    await expect(tile).toContainText('K');
    await page.setViewportSize({ width: 320, height: 750 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await guess(page, 'KALEM');
    await guess(other.page, 'KALEM');
    await expect(page.getByRole('heading', { name: 'Tur Sonuçları' })).toBeVisible();
    await expect(page.getByText(/^\+9[0-5]$/).first()).toBeVisible();
  } finally { await other.context.close(); }
});

test('Hard rejects an invalid hint reuse and keeps the next row empty', async ({ page, browser }) => {
  const id = await create(page, 'CLASSIC', 'HARD');
  const other = await guest(browser, id);
  try {
    await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
    await expect(page.locator('.board-row')).toHaveCount(6);
    await guess(page, 'KELAM');
    await expect(page.locator('.panel-center .board-row').first()).toContainText('K');
    await page.waitForTimeout(350);
    await guess(page, 'MERAK');
    await expect(page.getByText(/Zor mod:/)).toBeVisible();
    await expect(page.locator('.panel-center .board-row').nth(2)).toHaveText('');
  } finally { await other.context.close(); }
});

for (const mode of ['WORD_RUSH', 'SURVIVAL'] as const) {
  test(mode + ' solves a real word, clears the board and accepts the next word', async ({ page, browser }) => {
    const id = await create(page, mode);
    const other = await guest(browser, id);
    try {
      await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
      await expect(page.locator('.board-row')).toHaveCount(6);
      await guess(page, 'KALEM');
      await expect(page.locator('.panel-center .board-row').first()).toHaveText('');
      await page.waitForTimeout(350);
      await guess(page, 'KELAM');
      await expect(page.locator('.panel-center .board-row').first()).toHaveText('');
      await expect(page.locator('.panel-left').getByText(mode === 'WORD_RUSH' ? /^2 kelime$/ : /^2 Puan\s*Hayatta/)).toBeVisible();
    } finally { await other.context.close(); }
  });
}

test('Duel shares guesses, changes turns and shows the round win', async ({ page, browser }) => {
  const id = await create(page, 'DUEL');
  const other = await guest(browser, id);
  try {
    await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
    await expect(page.locator('.board-row')).toHaveCount(6);
    await guess(page, 'KELAM');
    await expect(other.page.locator('.panel-center .board-row').first()).toHaveText('KELAM');
    await guess(other.page, 'KALEM');
    await expect(page.getByRole('heading', { name: 'Tur Sonuçları' })).toBeVisible();
    await expect(page.getByText('+1', { exact: true })).toBeVisible();
  } finally { await other.context.close(); }
});

test('Relay restores all team selectors and synchronizes a teammate board', async ({ page, browser }) => {
  const id = await create(page, 'RELAY_RACE');
  const other = await guest(browser, id);
  try {
    await expect(page.getByRole('heading', { name: 'Yeşil Takım' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sarı Takım' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Takım: GuestPlayer', exact: true }).selectOption('RED');
    // Each player is listed once, and you cannot re-join the team you are already in.
    await expect(other.page.getByText('HostPlayer', { exact: true })).toHaveCount(1);
    await expect(other.page.getByRole('button', { name: 'Katıl', exact: true })).toHaveCount(3);
    await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
    await expect(page.locator('.board-row')).toHaveCount(6);
    const banner = page.getByTestId('turn-banner'), otherBanner = other.page.getByTestId('turn-banner');
    await expect(banner).toContainText('Sıra sende!');
    await expect(otherBanner).toContainText('HostPlayer oynuyor');
    await expect(otherBanner).toContainText('Sonraki sensin');
    await guess(page, 'KELAM');
    await expect(otherBanner).toContainText('Sıra sende!');
    await expect(other.page).toHaveTitle(/Sıra sende!/);
    await expect(banner).toContainText('GuestPlayer oynuyor');
    await expect(other.page.locator('.panel-center .board-row').first()).toHaveText('KELAM');
    await guess(other.page, 'KALEM');
    await expect(page.getByRole('heading', { name: 'Tur Sonuçları' })).toBeVisible();
    await expect(page).not.toHaveTitle(/Sıra sende!/);
    await expect(page.getByText('Kırmızı Takım', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/^\+9[0-5]$/).first()).toBeVisible();
  } finally { await other.context.close(); }
});

test('Secret Word plays both selection phases and the setter never sees a guessing keyboard', async ({ page, browser }) => {
  const id = await create(page, 'SECRET_WORD');
  const other = await guest(browser, id);
  try {
    await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
    await expect(page.getByRole('heading', { name: 'Tuzak Kelimeni Belirle!' })).toBeVisible();
    for (const target of [page, other.page]) {
      await target.locator('form input').fill('KALEM');
      await target.locator('form button[type="submit"]').click();
    }
    await expect(page.getByRole('heading', { name: 'Tur Sıranı Seç!' })).toBeVisible();
    await page.getByRole('button', { name: /1.*Tur/ }).click();
    await expect(page.getByRole('heading', { name: 'Senin Kelimen Oynanıyor!' })).toBeVisible();
    await expect(page.locator('.keyboard-row')).toHaveCount(0);
    await guess(other.page, 'KALEM');
    await expect(page.getByRole('heading', { name: 'Tur Sonuçları' })).toBeVisible();
    await expect(page.getByText('Kelimeyi soran', { exact: true })).toBeVisible();
  } finally { await other.context.close(); }
});

test('Chat sends a message without typing it into the board', async ({ page, browser }) => {
  const id = await create(page, 'CLASSIC', 'NORMAL', { chat: true });
  const other = await guest(browser, id);
  try {
    await page.getByRole('button', { name: /Oyunu Başlat|Zorla Başlat/ }).click();
    await expect(page.locator('.board-row')).toHaveCount(6);
    await page.getByRole('button', { name: 'Sohbeti aç' }).click();
    await page.getByPlaceholder('Mesaj yaz...').fill('Merhaba arkadaşlar');
    await page.getByRole('button', { name: 'Gönder', exact: true }).click();
    await other.page.getByRole('button', { name: 'Sohbeti aç' }).click();
    await expect(other.page.getByText('Merhaba arkadaşlar', { exact: true })).toBeVisible();
    await expect(page.locator('.panel-center .board-row').first()).toHaveText('');
  } finally { await other.context.close(); }
});

test('Mode center opens a mode locally, and public rooms expose every setting', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('wordle_language', 'TR'); localStorage.setItem('wordle_nickname', 'ModesPlayer'); });
  await page.goto('/');
  await page.getByRole('button', { name: /Tüm Oyun Modları/ }).click();
  await page.getByRole('button', { name: /1v1 Düello/ }).click();
  await expect(modeGroup(page).getByRole('button', { name: /1v1 Düello/ })).toHaveAttribute('aria-pressed', 'true');
  expect(new URL(page.url()).hostname).toBe('127.0.0.1');
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.goto('/');
  await page.getByRole('button', { name: /Açık Oda Kur/ }).click();
  await expect(modeGroup(page)).toBeVisible();
  await openAdvanced(page);
  await expect(page.getByRole('button', { name: /Hardcore/ })).toBeVisible();
  await expect(page.getByRole('button', { name: '∞', exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Takımlı oyun/ })).toBeVisible();
});

test('Public-room browser joins a full six-character room code without truncation', async ({ page, browser }) => {
  const id = await create(page, 'CLASSIC', 'HARDCORE', { isPublic: true });
  const guestContext = await browser.newContext({ baseURL: 'http://127.0.0.1:5175' });
  try {
    await guestContext.addInitScript(() => { localStorage.setItem('wordle_language', 'TR'); localStorage.setItem('wordle_nickname', 'CodeGuest'); });
    const guestPage = await guestContext.newPage();
    await guestPage.goto('/');
    await guestPage.getByRole('button', { name: /Açık Odaları Gör/ }).click();
    await expect(guestPage.getByText(id, { exact: true })).toBeVisible();
    const code = guestPage.getByPlaceholder('WDL-XXXXXX');
    await code.fill(id);
    await expect(code).toHaveValue(id);
    await code.locator('..').getByRole('button', { name: 'Katıl', exact: true }).click();
    await expect(guestPage.getByRole('heading', { name: new RegExp(id) })).toBeVisible();
    await expect(guestPage.getByText('Hardcore', { exact: true })).toBeVisible();
  } finally { await guestContext.close(); }
});

test('Five real rounds accumulate performance scores and a replay resets the match', async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  await create(page, 'CLASSIC', 'NORMAL', { unlimited: true });
  await page.getByRole('button', { name: /Oyunu Başlat/ }).click();
  for (let round = 1; round <= 5; round++) {
    await expect(page.locator('.panel-center .board-row')).toHaveCount(6, { timeout: 15_000 });
    await guess(page, 'KALEM');
    // Unlimited mode: exactly 40 base + 30 first-attempt points, no time bonus.
    await expect(page.locator('.panel-left').getByText(round * 70 + ' Puan', { exact: true })).toBeVisible();
    if (round < 5) await expect(page.getByRole('heading', { name: 'Tur Sonuçları' })).toBeVisible();
  }
  await expect(page.locator('.final-scoreboard-container')).toBeVisible();
  await expect(page.locator('.final-scoreboard-container').getByText('350 Puan', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('five-round-result.png'), fullPage: true });
  await page.getByRole('button', { name: /Yeni Maç Başlat/ }).click();
  await expect(page.locator('.panel-center .board-row')).toHaveCount(6);
  await expect(page.locator('.panel-left').getByText('0 Puan', { exact: true })).toBeVisible();
});

test('Mid-round Classic joiner spectates and plays from the next round', async ({ page, browser }) => {
  const id = await create(page, 'CLASSIC', 'NORMAL', { unlimited: true });
  await page.getByRole('button', { name: /Oyunu Başlat/ }).click();
  await expect(page.locator('.panel-center .board-row')).toHaveCount(6);
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5175' });
  try {
    await context.addInitScript(() => { localStorage.setItem('wordle_language', 'TR'); });
    const late = await context.newPage();
    await late.goto('/?room=' + id);
    await late.getByLabel('Nickname').fill('LatePlayer');
    await late.getByRole('button', { name: /Devam Et|Continue/i }).click();
    await expect(late.getByRole('heading', { name: 'İzleyici Modu' })).toBeVisible();
    await expect(late.getByText('Sonraki turda oyuna gireceksiniz.', { exact: false })).toBeVisible();
    await guess(page, 'KALEM');
    await expect(late.getByRole('heading', { name: 'Tur Sonuçları' })).toBeVisible();
    await expect(late.locator('.panel-center .board-row')).toHaveCount(6, { timeout: 15_000 });
    await expect(late.getByRole('heading', { name: 'İzleyici Modu' })).toBeHidden();
    await guess(late, 'KALEM');
    await guess(page, 'KALEM');
    // Points are awarded when the round ends: one round for the newcomer, two for the host.
    await expect(late.locator('.panel-left').getByText('70 Puan', { exact: true })).toBeVisible();
    await expect(late.locator('.panel-left').getByText('140 Puan', { exact: true })).toBeVisible();
  } finally { await context.close(); }
});
