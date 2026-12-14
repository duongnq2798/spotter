import { expect, test } from '@playwright/test';

type Debug = { __spotter: { flow(): { phase: string }; world(): { pings: unknown[] } | null } };

test('a full short round with a spotter, a ping and a dropped spotter', async ({ browser }) => {
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/?seed=7&roundSeconds=6&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const spotter = await (await browser.newContext()).newPage();
  await spotter.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await runner.keyboard.press('Space');
  await expect(spotter.getByTestId('spotter-map')).toBeVisible();
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'playing');
  await spotter.getByTestId('spotter-map').click({ position: { x: 50, y: 50 } });
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.world()?.pings.length === 1, null, { timeout: 1000 });
  await spotter.close();
  await expect(runner.getByTestId('spotter-lost')).toBeVisible();
  await expect(runner.getByText(/cores/i)).toBeVisible();
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'results', null, { timeout: 10000 });
});

test('a second spotter on the same code sees room full', async ({ browser }) => {
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const first = await (await browser.newContext()).newPage();
  await first.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  const second = await (await browser.newContext()).newPage();
  await second.goto(`/spotter.html?room=${code}`);
  await expect(second.getByTestId('spotter-status')).toHaveText(/Room full/);
});

test('the Spotter link on the Runner page uses the LAN address the dev command found', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('spotter-link')).not.toContainText('localhost');
});
