import { expect, test } from '@playwright/test';

type Debug = { __spotter: { demo(): boolean; demoWorld(): { timeLeft: number } | null } };

test('an idle lobby plays a silent demo under the QR code, and a phone joining ends it', async ({ browser }) => {
  test.setTimeout(60_000);
  const runner = await (await browser.newContext()).newPage();
  const sent: string[] = [];
  runner.on('websocket', ws => ws.on('framesent', f => sent.push(String(f.payload))));
  await runner.goto('/?attractAfter=2&debug=1');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  await runner.waitForFunction(() => (window as unknown as Debug).__spotter.demo(), null, { timeout: 5000 });
  const t0 = await runner.evaluate(() => (window as unknown as Debug).__spotter.demoWorld()!.timeLeft);
  await runner.waitForTimeout(1000);
  const t1 = await runner.evaluate(() => (window as unknown as Debug).__spotter.demoWorld()!.timeLeft);
  expect(t1).toBeLessThan(t0);
  await expect(runner.getByTestId('demo-tag')).toBeVisible();
  await expect(runner.getByTestId('spotter-qr')).toBeVisible();
  await expect(runner.getByTestId('room-code')).toHaveText(code);
  // The demo must cost the relay nothing: only the join and the keepalive go out.
  for (const f of sent) expect(f === 'ping' || JSON.parse(f).type === 'join').toBe(true);

  const phone = await (await browser.newContext()).newPage();
  await phone.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected — press Space')).toBeVisible();
  // The demo stops on the next simulation tick (1/60 s) after the phone joins.
  await expect.poll(() => runner.evaluate(() => (window as unknown as Debug).__spotter.demo()), { timeout: 1000 }).toBe(false);
  await expect(runner.getByTestId('demo-tag')).toBeHidden();
});

test('any key ends the demo', async ({ page }) => {
  await page.goto('/?attractAfter=1&debug=1');
  await page.waitForFunction(() => (window as unknown as Debug).__spotter.demo(), null, { timeout: 5000 });
  await page.keyboard.press('KeyA');
  expect(await page.evaluate(() => (window as unknown as Debug).__spotter.demo())).toBe(false);
  expect(await page.evaluate(() => (window as unknown as Debug).__spotter.demoWorld())).toBeNull();
});
