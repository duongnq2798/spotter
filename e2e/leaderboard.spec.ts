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
