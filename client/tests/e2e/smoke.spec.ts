import { test, expect } from '@playwright/test';

test.describe('CoWordle Smoke Tests', () => {
  test('Lobby should load and have Quick Match button', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h2').filter({ hasText: 'CoWordle' })).toBeVisible();
    const quickMatchBtn = page.getByRole('button', { name: /Hızlı Eşleş|Quick Match/i });
    await expect(quickMatchBtn).toBeVisible();
  });

  test('Quick Match creates or joins a Classic room', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Hızlı Eşleş|Quick Match/i }).click();
    await page.getByLabel('Nickname').fill(`Quick${Date.now().toString().slice(-6)}`);
    await page.getByRole('button', { name: /Devam Et|Continue/i }).click();
    await expect(page.getByRole('heading', { name: /(?:Oda|Room):?\s*WDL-/i })).toBeVisible();
    await expect(page.getByText(/90/).first()).toBeVisible();
  });

  test('Mode center exposes Classic and every party mode', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Tüm Oyun Modları|Explore Game Modes/i }).click();
    await expect(page.getByRole('heading', { name: /Oyun Modları|Game Modes/i })).toBeVisible();
    for (const modeName of [/Klasik Yarış|Classic Race/i, /1v1 Düello|1v1 Duel/i, /Gizli Kelime|Secret Word/i, /Word Rush/i, /Hayatta Kalma|Survival/i, /Bayrak Yarışı|Relay Race/i]) {
      await expect(page.getByRole('button', { name: modeName })).toBeVisible();
    }
  });

  test('Private Casual preset creates a 120-second room with 8 guesses', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Gizli Oda Kur|Private Room/i }).click();
    await page.getByLabel('Nickname').fill(`Casual${Date.now().toString().slice(-5)}`);
    await page.getByRole('button', { name: /Devam Et|Continue/i }).click();
    await page.getByRole('button', { name: /Rahat|Casual/i }).click();
    await expect(page.getByRole('button', { name: /Rahat|Casual/i })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: /Odayı oluştur|Create room/i }).click();
    await expect(page.getByRole('heading', { name: /(?:Oda|Room):?\s*WDL-/i })).toBeVisible();
    await expect(page.getByText(/120\s*(?:s|sn|sec)/i)).toBeVisible();
    await expect(page.getByText(/8\s*(?:tahmin|guesses)/i)).toBeVisible();
  });

  test('Round-results rendering preserves an explicit 87-point fixture', async ({ page }) => {
    const nickname = `Winner${Date.now().toString().slice(-5)}`;
    await page.goto('/');
    await page.getByRole('button', { name: /Gizli Oda Kur|Private Room/i }).click();
    await page.getByLabel('Nickname').fill(nickname);
    await page.getByRole('button', { name: /Devam Et|Continue/i }).click();
    await page.getByRole('button', { name: /Odayı oluştur|Create room/i }).click();
    const roomHeading = page.getByRole('heading', { name: /(?:Oda|Room):?\s*WDL-/i });
    await expect(roomHeading).toBeVisible();
    const actualRoomId = (await roomHeading.textContent())!.match(/WDL-[A-Z0-9]+/)![0];
    await page.getByRole('button', { name: /Oyunu Başlat|Start Game/i }).click();
    await expect(page.locator('.panel-center .board-row')).toHaveCount(6);

    // Rendering-only regression fixture. Real scoring and five-round replay are
    // separately tested through actual guesses in restored-modes.spec.ts.
    await page.evaluate(async ({ winnerNickname, roomId }) => {
      const socketModule = await new Function('return import("/src/services/socket.ts")')() as {
        socket: {
          id?: string;
          listeners: (event: string) => Array<(payload: unknown) => void>;
        };
      };
      const playerId = socketModule.socket.id;
      if (!playerId) throw new Error('Socket id is missing');
      const player = {
        id: playerId,
        nickname: winnerNickname,
        score: 87,
        roundScore: 87,
        attemptsCount: 1,
        hasSolved: true,
        finishTimestamp: Date.now(),
        isHost: true,
        color: '#F43F5E',
        matrix: Array.from({ length: 6 }, () => Array(5).fill('empty')),
        guessedWords: ['YAKIT'],
        isSpectator: false,
        isDisconnected: false,
      };
      const endedRoom = {
        id: roomId,
        isPublic: false,
        language: 'TR',
        gameMode: 'CLASSIC',
        status: 'ROUND_END',
        currentRound: 2,
        targetWord: 'YAKIT',
        targetWords: ['YAKIT'],
        roundDuration: 90,
        roundStartTime: Date.now() - 10_000,
        timeRemaining: 0,
        maxGuesses: 6,
        totalRounds: 5,
        players: { [playerId]: player },
        availableColors: [],
        lastActivity: Date.now(),
      };
      const resultEvent = { targetWord: 'YAKIT', room: endedRoom, nextRoundStartTime: Date.now() + 10_000 };
      socketModule.socket.listeners('round_ended').forEach(listener => listener(resultEvent));
      socketModule.socket.listeners('room_updated').forEach(listener => listener(endedRoom));
    }, { winnerNickname: nickname, roomId: actualRoomId });

    await expect(page.getByRole('heading', { name: /Tur Sonuçları|Round Results/i })).toBeVisible();
    await expect(page.getByText(nickname, { exact: true }).first()).toBeVisible();
    await expect(page.getByText('+87', { exact: true })).toBeVisible();
    await expect(page.getByText(/87\s*(?:Puan|Points)/i)).toBeVisible();
  });

  test('Invite deep link takes a new player directly to the room', async ({ browser }) => {
    const hostContext = await browser.newContext();
    const hostPage = await hostContext.newPage();
    await hostPage.goto('/');
    await hostPage.getByRole('button', { name: /Gizli Oda Kur|Private Room/i }).click();
    await hostPage.getByLabel('Nickname').fill(`Host${Date.now().toString().slice(-6)}`);
    await hostPage.getByRole('button', { name: /Devam Et|Continue/i }).click();
    await hostPage.getByRole('button', { name: /Odayı oluştur|Create room/i }).click();

    const hostHeading = hostPage.getByRole('heading', { name: /(?:Oda|Room):?\s*WDL-/i });
    await expect(hostHeading).toBeVisible();
    const roomCode = (await hostHeading.textContent())?.match(/WDL-[A-Z0-9]+/)?.[0];
    expect(roomCode).toBeTruthy();

    const guestContext = await browser.newContext();
    const guestPage = await guestContext.newPage();
    await guestPage.goto(`/?room=${roomCode}`);
    await guestPage.getByLabel('Nickname').fill(`Guest${Date.now().toString().slice(-5)}`);
    await guestPage.getByRole('button', { name: /Devam Et|Continue/i }).click();
    await expect(guestPage.getByRole('heading', { name: new RegExp(roomCode ?? '') })).toBeVisible();

    await guestContext.close();
    await hostContext.close();
  });

  test('Player session rejoins after a temporary network loss', async ({ page, context }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Hızlı Eşleş|Quick Match/i }).click();
    await page.getByLabel('Nickname').fill(`Reconnect${Date.now().toString().slice(-5)}`);
    await page.getByRole('button', { name: /Devam Et|Continue/i }).click();
    const roomHeading = page.getByRole('heading', { name: /(?:Oda|Room):?\s*WDL-/i });
    await expect(roomHeading).toBeVisible();
    const roomName = await roomHeading.textContent();

    await context.setOffline(true);
    await expect(page.getByText(/Bağlantı Kesildi|Disconnected/i)).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText(/Bağlandı|Connected/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: roomName ?? '' })).toBeVisible();
  });

  test('Lobby has no horizontal overflow on a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/');
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });
});
