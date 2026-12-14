import { expect, test, type Page } from '@playwright/test';

type Vec = { x: number; y: number };
type PadState = { axes: number[]; pressed: number[] } | null;
type Win = {
  __pad: PadState;
  __spotter: {
    flow(): { phase: string; mode: string; phaseTime: number };
    world(): { runner: { pos: Vec } } | null;
  };
};

/**
 * A stubbed gamepad: `window.__pad` holds the axes and pressed buttons, and `navigator.getGamepads` returns one
 * connected Gamepad-like object built from it, or `[null]` when `window.__pad` is null.
 */
async function stubPad(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __pad: { axes: number[]; pressed: number[] } | null };
    w.__pad = { axes: [0, 0, 0, 0], pressed: [] };
    Object.defineProperty(navigator, 'getGamepads', {
      configurable: true,
      value: () => {
        const p = w.__pad;
        if (!p) return [null];
        return [
          {
            id: 'stub pad',
            index: 0,
            connected: true,
            mapping: 'standard',
            timestamp: performance.now(),
            axes: p.axes,
            buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: p.pressed.includes(i), touched: false, value: p.pressed.includes(i) ? 1 : 0 })),
          },
        ];
      },
    });
  });
}

const setPad = (page: Page, p: PadState) => page.evaluate(v => void ((window as unknown as Win).__pad = v), p);
const runner = (page: Page) => page.evaluate(() => (window as unknown as Win).__spotter.world()!.runner.pos);

/** Presses and releases one pad button. */
async function tapButton(page: Page, i: number) {
  await setPad(page, { axes: [0, 0, 0, 0], pressed: [i] });
  await page.waitForTimeout(150);
  await setPad(page, { axes: [0, 0, 0, 0], pressed: [] });
}

async function startSoloWithPad(page: Page) {
  await stubPad(page);
  await page.goto('/?roundSeconds=30&debug=1&seed=7');
  await expect(page.getByText('Gamepad: stick or d-pad to move · A to start · B for solo')).toBeVisible();
  // The lobby text is static HTML; the pad is polled only once the page's tick loop runs.
  await page.waitForFunction(() => ((window as unknown as Partial<Win>).__spotter?.flow().phaseTime ?? 0) > 0);
  await tapButton(page, 1);
  await page.waitForFunction(() => (window as unknown as Win).__spotter.flow().phase === 'playing', null, { timeout: 6000 });
}

test('gamepad: button 1 (B) starts a solo round from the lobby', async ({ page }) => {
  await startSoloWithPad(page);
  expect(await page.evaluate(() => (window as unknown as Win).__spotter.flow().mode)).toBe('solo');
});

test('gamepad: the left stick at (1, 0) moves the Runner right', async ({ page }) => {
  await startSoloWithPad(page);
  const a = await runner(page);
  await setPad(page, { axes: [1, 0, 0, 0], pressed: [] });
  await page.waitForTimeout(500);
  const b = await runner(page);
  expect(b.x - a.x).toBeGreaterThan(20);
  expect(Math.abs(b.y - a.y)).toBeLessThan(5);
});

test('gamepad: a pad unplugged mid-move stops the Runner', async ({ page }) => {
  await startSoloWithPad(page);
  const start = await runner(page);
  await setPad(page, { axes: [1, 0, 0, 0], pressed: [] });
  await page.waitForTimeout(400);
  expect((await runner(page)).x - start.x).toBeGreaterThan(20);
  await setPad(page, null);
  await page.waitForTimeout(100);
  const a = await runner(page);
  await page.waitForTimeout(300);
  const b = await runner(page);
  expect(b).toEqual(a);
});
