import { expect, test, type Page } from '@playwright/test';
import { fitArena, worldToScreen } from '../src/client/fit';

type Vec = { x: number; y: number };
type Debug = {
  __spotter: {
    flow(): { phase: string; mode: string };
    world(): { runner: { pos: Vec }; pings: { pos: Vec; age: number }[] } | null;
  };
};

/** Taps the phone's map at arena point `p`, using the same fit as the Spotter page. */
async function tapAt(phone: Page, p: Vec) {
  const g = await phone.evaluate(() => {
    const box = document.getElementById('map')!.getBoundingClientRect();
    const top = document.getElementById('top')!;
    return {
      w: box.width,
      h: box.height,
      top: top.hidden ? 0 : top.offsetHeight,
      bottom: document.getElementById('status')!.offsetHeight,
    };
  });
  const s = worldToScreen(fitArena(g.w, g.h, 8, { top: g.top, bottom: g.bottom }), p);
  await phone.getByTestId('spotter-map').click({ position: s });
}

test('solo: B starts a round with the bot Spotter, even with no relay at all', async ({ page }) => {
  await page.routeWebSocket(/./, ws => ws.close());
  await page.goto('/?roundSeconds=8&debug=1');
  await expect(page.getByText('No phone? Press B to play with a bot Spotter')).toBeVisible();
  await page.keyboard.press('KeyB');
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'playing', null, { timeout: 6000 });
  expect(await page.evaluate(() => (window as unknown as Debug).__spotter.flow().mode)).toBe('solo');
  await page.waitForFunction(() => ((window as unknown as Debug).__spotter.world()?.pings.length ?? 0) > 0, null, { timeout: 3000 });
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'results', null, { timeout: 15_000 });
});

test('solo: a phone that joins mid-round sees the round, and its taps make no ping', async ({ browser }) => {
  test.setTimeout(60_000);
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/?roundSeconds=30&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  await runner.keyboard.press('KeyB');
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'playing', null, { timeout: 6000 });
  const phone = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  await phone.goto(`/spotter.html?room=${code}`);
  await expect(phone.getByTestId('spotter-status')).toHaveText('Tap a sentry = danger · tap the floor = go');
  // A spot far from the Runner, where the bot has no reason to ping.
  const r = (await runner.evaluate(() => (window as unknown as Debug).__spotter.world()!.runner.pos)) as Vec;
  const far = { x: r.x < 800 ? 1450 : 150, y: r.y < 450 ? 780 : 120 };
  await tapAt(phone, far);
  await runner.waitForTimeout(1000);
  const near = await runner.evaluate(
    f => (window as unknown as Debug).__spotter.world()!.pings.filter(p => Math.hypot(p.pos.x - f.x, p.pos.y - f.y) < 80).length,
    far,
  );
  expect(near).toBe(0);
  expect(await runner.evaluate(() => (window as unknown as Debug).__spotter.flow().mode)).toBe('solo');
});

type ReplayDebug = {
  __spotter: {
    flow(): { phase: string };
    world(): { score: number } | null;
    log(): { inputs: unknown[] } | null;
    replay(): { tick: number; world: { score: number } } | null;
  };
};

test('after a solo round the replay shows what the Spotter saw, then the score panel with the same score', async ({ page }) => {
  await page.goto('/?roundSeconds=6&debug=1');
  await page.keyboard.press('KeyB');
  await page.waitForFunction(() => (window as unknown as ReplayDebug).__spotter.flow().phase === 'results', null, { timeout: 15_000 });
  const heading = page.getByTestId('replay-heading');
  await expect(heading).toBeVisible();
  await expect(heading).toHaveText('Replay — what your Spotter saw');
  await expect(page.locator('#results')).toBeHidden();
  const tick = () => page.evaluate(() => (window as unknown as ReplayDebug).__spotter.replay()!.tick);
  const first = await tick();
  await page.waitForTimeout(500);
  expect(await tick()).toBeGreaterThan(first);
  await expect(page.locator('#results-score')).toBeVisible({ timeout: 12_000 });
  await expect(heading).toBeHidden();
  const live = await page.evaluate(() => {
    const s = (window as unknown as ReplayDebug).__spotter;
    return { score: s.world()!.score, replayScore: s.replay()!.world.score, tick: s.replay()!.tick, ticks: s.log()!.inputs.length };
  });
  await expect(page.locator('#results-score')).toHaveText(`Score ${live.score}`);
  expect(live.tick).toBe(live.ticks);
  expect(live.replayScore).toBe(live.score);
});

test('Space during the replay skips to the score panel, and Space again goes to the lobby', async ({ page }) => {
  await page.goto('/?roundSeconds=6&debug=1');
  await page.keyboard.press('KeyB');
  await page.waitForFunction(() => (window as unknown as ReplayDebug).__spotter.flow().phase === 'results', null, { timeout: 15_000 });
  await expect(page.getByTestId('replay-heading')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(page.locator('#results-score')).toBeVisible({ timeout: 1000 });
  await expect(page.getByTestId('replay-heading')).toBeHidden();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('room-code')).toBeVisible();
});

test('solo: the bot\'s callouts are also shown as text, for a loud booth or a player who cannot hear them', async ({ page }) => {
  await page.goto('/?roundSeconds=20&seed=3&debug=1');
  await page.keyboard.press('KeyM'); // muted: the words must still show
  await page.keyboard.press('KeyB');
  const caption = page.getByTestId('callout');
  await expect(caption).toBeVisible({ timeout: 15_000 });
  await expect(caption).toHaveText(/^(Left|Right|Up|Down|Wait!|Go)$/);
});
