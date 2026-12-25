import { expect, test, type Page } from '@playwright/test';

/** A point inside the arena: the map canvas centre, shifted sideways. The bars at the top and bottom are not the arena. */
async function tapArena(page: import('@playwright/test').Page, dx: number) {
  const map = page.getByTestId('spotter-map');
  const box = (await map.boundingBox())!;
  await map.click({ position: { x: box.width / 2 + dx, y: box.height / 2 } });
}

type Debug = { __spotter: { flow(): { phase: string }; world(): { pings: { age: number }[] } | null } };

test('a full short round: a spotter, a ping, the spotter drops and rejoins', async ({ browser }) => {
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/?seed=7&roundSeconds=25&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const spotter = await (await browser.newContext()).newPage();
  await spotter.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  // The phone must say it is connected and who it is waiting for (playtest 4: "Waiting for the next round" read as a fault).
  await expect(spotter.getByTestId('spotter-status')).toHaveText('Connected — waiting for the Runner to press Space');
  await runner.keyboard.press('Space');
  await expect(spotter.getByTestId('spotter-map')).toBeVisible();
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'playing');
  await tapArena(spotter, -120);
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.world()?.pings.length === 1, null, { timeout: 1000 });
  await spotter.close();
  // A clean close is seen at once; a dropped socket only by the relay heartbeat, within 10 s.
  await expect(runner.getByTestId('spotter-lost')).toBeVisible({ timeout: 12_000 });
  await expect(runner.getByText(/^Cores \d+$/)).toBeVisible();
  const again = await (await browser.newContext()).newPage();
  await again.goto(`/spotter.html?room=${code}`);
  await expect(again.getByTestId('spotter-map')).toBeVisible();
  await expect(again.getByTestId('spotter-status')).toHaveText(/tap a sentry/i);
  await expect(runner.getByTestId('spotter-lost')).toBeHidden();
  await tapArena(again, 120);
  // The first ping may have faded by now (3 s), so look for a fresh one rather than counting.
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.world()!.pings.some(p => p.age < 0.8), null, { timeout: 1000 });
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'results', null, { timeout: 40_000 });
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
  await expect(first.getByTestId('spotter-status')).not.toHaveText(/Room full/);
});

test('the Spotter link on the Runner page uses the LAN address the dev command found @lan', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('spotter-link')).not.toContainText('localhost');
});

test('the Spotter page says it cannot reach the server when the relay is down @lan', async ({ page }) => {
  await page.routeWebSocket(/:8787/, ws => ws.close());
  await page.goto('/spotter.html?room=ABCD');
  await expect(page.getByTestId('spotter-status')).toHaveText(/can't reach the game server/i, { timeout: 6000 });
});

test('the lobby shows a QR code for the Spotter link', async ({ page }) => {
  await page.goto('/');
  const qr = page.getByTestId('spotter-qr');
  await expect(qr).toBeVisible();
  await expect(qr.locator('svg path')).toHaveAttribute('d', /^M\d/);
  await expect(page.getByText('Scan to be the Spotter')).toBeVisible();
  const box = (await qr.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(0.3 * page.viewportSize()!.height);
});

test('the lobby offers the Spotter view in a new window, for two players on one computer', async ({ page }) => {
  await page.goto('/');
  const code = (await page.getByTestId('room-code').textContent())!.trim();
  const a = page.getByTestId('one-device-link');
  await expect(a).toBeVisible();
  // This computer's own address (the phone link may name a LAN address), marked to pass the Runner's keys on.
  await expect(a).toHaveAttribute('href', new URL(`/spotter.html?room=${code}&one=1`, page.url()).href);
  await expect(a).toHaveAttribute('target', '_blank');
});

test('one computer: keys pressed in the Spotter window still drive the Runner', async ({ page }) => {
  await page.goto('/?seed=7&roundSeconds=20&debug=1');
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByTestId('one-device-link').click()]);
  await expect(page.getByText('Spotter connected — press Space')).toBeVisible();
  // The Spotter window has the focus now (its player just clicked it); Space there starts the round.
  await popup.mouse.click(5, 5);
  await popup.keyboard.press('Space');
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.flow().phase === 'playing', null, { timeout: 6000 });
  type W = { runner: { pos: { x: number; y: number } } };
  const x = () => page.evaluate(() => ((window as unknown as Debug).__spotter.world() as unknown as W).runner.pos.x);
  const y = () => page.evaluate(() => ((window as unknown as Debug).__spotter.world() as unknown as W).runner.pos.y);
  const before = { x: await x(), y: await y() };
  await popup.keyboard.down('KeyD');
  await popup.keyboard.down('KeyS');
  await page.waitForTimeout(700);
  await popup.keyboard.up('KeyD');
  await popup.keyboard.up('KeyS');
  const after = { x: await x(), y: await y() };
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(40);
});

test('the lobby says what to collect and what costs a life', async ({ page }) => {
  await page.goto('/');
  // Nobody at a booth has read the rules: without this line the big screen never named the goal.
  await expect(page.getByTestId('goal')).toHaveText('Goal: collect the yellow cores. If an orange sentry sees you, you lose a life.');
});

test('a phone that joins reads its job before the round, and to turn sideways when upright', async ({ browser }) => {
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/?seed=7&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 664 } })).newPage();
  await phone.goto(`/spotter.html?room=${code}`);
  const brief = phone.getByTestId('brief');
  await expect(brief).toBeVisible();
  await expect(brief).toContainText('You are the Spotter');
  await expect(brief).toContainText('yellow cores');
  await expect(brief).toContainText('orange sentries');
  const turn = brief.getByText('Turn your phone sideways');
  await expect(turn).toBeVisible();
  // Nothing may be cut off or lie under the status line, upright, sideways, or on a small phone sideways.
  for (const [width, height] of [[390, 664], [844, 340], [568, 270]] as const) {
    await phone.setViewportSize({ width, height });
    const m = await phone.evaluate(() => {
      const kids = [...document.getElementById('brief')!.children].map(c => c.getBoundingClientRect()).filter(r => r.height > 0);
      return {
        top: Math.min(...kids.map(r => r.top)),
        bottom: Math.max(...kids.map(r => r.bottom)),
        right: Math.max(...kids.map(r => r.right)),
        status: document.getElementById('status')!.getBoundingClientRect().top,
        width: innerWidth,
      };
    });
    expect(m.top, `${width}x${height}`).toBeGreaterThanOrEqual(0);
    expect(m.bottom, `${width}x${height}`).toBeLessThanOrEqual(m.status);
    expect(m.right, `${width}x${height}`).toBeLessThanOrEqual(m.width);
  }
  await expect(turn).toBeHidden();
  await runner.keyboard.press('Space');
  await expect(phone.getByTestId('spotter-map')).toBeVisible();
  await expect(brief).toBeHidden();
});

test('when a sentry sees the Runner, both screens say what happened', async ({ browser }) => {
  const runner = await (await browser.newContext()).newPage();
  // Seed 1 is Switchback, where a sentry sees a Runner who stands still at the start after about 4 s.
  await runner.goto('/?seed=1&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const phone = await (await browser.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  await phone.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await runner.keyboard.press('Space');
  // Frozen for 1.5 s only: both pages are watched at once, every frame, because expect() may look only once a second.
  const shows = (page: Page, id: string, text: string) =>
    page.waitForFunction(([i, t]) => {
      const el = document.getElementById(i)!;
      return !el.hidden && el.textContent === t;
    }, [id, text] as const, { timeout: 20_000 });
  await Promise.all([
    shows(runner, 'seen', 'A sentry saw you! −1 life'),
    shows(phone, 'status', 'A sentry saw the Runner: 1 life lost'),
  ]);
  await expect(runner.getByTestId('seen')).toBeHidden();
  await expect(phone.getByTestId('spotter-status')).toHaveText('Tap a sentry = danger · tap the floor = go');
});
