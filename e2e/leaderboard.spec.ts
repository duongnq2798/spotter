import { expect, test, type Page } from '@playwright/test';

type Vec = { x: number; y: number };
type Debug = {
  __spotter: {
    flow(): { phase: string; mode: string; stage: string | null };
    world(): { runner: { pos: Vec }; cores: Vec[]; score: number } | null;
  };
};
const flow = (page: Page) => page.evaluate(() => (window as unknown as Debug).__spotter.flow());

/** Test aid: puts the Runner on a core so the round scores at least 1 (a bot round may score 0). */
async function scoreOne(page: Page) {
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'playing', null, { timeout: 6000 });
  await page.evaluate(() => {
    const w = (window as unknown as Debug).__spotter.world()!;
    w.runner.pos = { ...w.cores[0] };
  });
  await page.waitForFunction(() => ((window as unknown as Debug).__spotter.world()?.score ?? 0) >= 1, null, { timeout: 2000 });
}

async function soloRoundWithAScore(page: Page) {
  await page.goto('/?roundSeconds=3&seed=4&debug=1');
  await page.keyboard.press('KeyB');
  await scoreOne(page);
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'results', null, { timeout: 10_000 });
  await page.keyboard.press('Space'); // skips the replay only
}

test('a solo round that scores asks for initials; they go on the board and stay after a reload', async ({ page }) => {
  test.setTimeout(60_000);
  await soloRoundWithAScore(page);
  await expect(page.getByTestId('initials')).toBeVisible();
  expect((await flow(page)).stage).toBe('initials');
  await page.waitForTimeout(600); // initials take a confirm only after a 0.5 s grace
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('initials')).toBeHidden();
  await expect(page.getByTestId('board-new')).toContainText('BAA');
  await expect(page.getByTestId('board-solo')).toBeVisible();
  await page.reload();
  const solo = page.getByTestId('lobby-board-solo');
  await expect(solo).toContainText('BAA');
  await expect(page.getByTestId('lobby-board-duo')).toContainText('No scores yet');
});

test('mashing Space through the replay does not save initials', async ({ page }) => {
  test.setTimeout(60_000);
  await soloRoundWithAScore(page); // its last Space skipped the replay
  // Eight presses a second for 2 s, as an excited player does. Sent from inside the page, so a slow test machine
  // cannot stretch the gaps into a pause.
  await page.evaluate(async () => {
    for (let i = 0; i < 16; i++) {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 125));
    }
  });
  await expect(page.getByTestId('initials')).toBeVisible();
  expect((await flow(page)).stage).toBe('initials');
  await expect(page.getByTestId('board-new')).toHaveCount(0);
});

test('nobody enters initials: the screen goes back to the lobby by itself and saves nothing', async ({ page }) => {
  test.setTimeout(80_000);
  await soloRoundWithAScore(page);
  await expect(page.getByTestId('initials')).toBeVisible();
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'lobby', null, { timeout: 20_000 + 8_000 + 5_000 });
  await expect(page.getByTestId('lobby-board-solo')).toContainText('No scores yet');
});

test('staff reset: ?resetLeaderboard=1 with the dialog accepted clears both lists', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() =>
    localStorage.setItem('spotter.leaderboard.v1', JSON.stringify([
      { initials: 'ABC', score: 5, mode: 'duo', at: 1 },
      { initials: 'SOL', score: 3, mode: 'solo', at: 2 },
    ])),
  );
  await page.reload();
  await expect(page.getByTestId('lobby-board-duo')).toContainText('ABC');
  page.once('dialog', d => d.accept());
  await page.goto('/?resetLeaderboard=1');
  await expect(page.getByTestId('lobby-board-duo')).toContainText('No scores yet');
  await expect(page.getByTestId('lobby-board-solo')).toContainText('No scores yet');
  expect(new URL(page.url()).search).toBe('');
});

for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720]] as const) {
  test(`with both lists full, the lobby still fits ${w}×${h} and the whole QR code shows`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.evaluate(() => {
      const rows = [];
      for (let i = 0; i < 10; i++) {
        rows.push({ initials: 'ABC', score: 20 + i, mode: 'duo', at: i });
        rows.push({ initials: 'XYZ', score: 20 + i, mode: 'solo', at: i });
      }
      localStorage.setItem('spotter.leaderboard.v1', JSON.stringify(rows));
    });
    await page.reload();
    await expect(page.getByTestId('lobby-board-solo')).toContainText('XYZ');
    const m = await page.evaluate(() => {
      const lobby = document.getElementById('lobby')!;
      const qr = document.getElementById('qr')!.getBoundingClientRect();
      const kids = [...lobby.children].map(c => c.getBoundingClientRect()).filter(r => r.height > 0);
      return {
        qrTop: qr.top,
        qrBottom: qr.bottom,
        top: Math.min(...kids.map(r => r.top)),
        bottom: Math.max(...kids.map(r => r.bottom)),
        height: innerHeight,
      };
    });
    expect(m.qrTop).toBeGreaterThanOrEqual(0);
    expect(m.top).toBeGreaterThanOrEqual(0);
    expect(m.bottom).toBeLessThanOrEqual(m.height);
  });
}
