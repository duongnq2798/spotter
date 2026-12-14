import { expect, test, type WebSocketRoute } from '@playwright/test';
import WebSocket from 'ws';

// Runs only in the "hosted" project, against `wrangler dev` (the Worker and the room Durable Object, locally).
// The LAN round tests in round.spec.ts run here too, except those tagged @lan.

test('pairing still works after the lobby sits idle for 20 s', async ({ browser }) => {
  test.setTimeout(60_000);
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  // Longer than the keepalive check (15 s): a live lobby must not be closed as stale.
  await runner.waitForTimeout(20_000);
  const spotter = await (await browser.newContext()).newPage();
  await spotter.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await expect(spotter.getByTestId('spotter-status')).not.toHaveText(/can't reach|room full|no host/i);
});

test('a WebSocket from another origin is refused', async ({ baseURL }) => {
  const url = `${baseURL!.replace(/^http/, 'ws')}/ws?room=ABCD`;
  const status = await new Promise<number>((resolve, reject) => {
    const ws = new WebSocket(url, { origin: 'http://evil.example' });
    ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
    ws.on('open', () => reject(new Error('opened')));
    ws.on('error', () => {});
  });
  expect(status).toBe(403);
});

test('a bad room code is refused', async ({ baseURL }) => {
  const url = `${baseURL!.replace(/^http/, 'ws')}/ws?room=nope`;
  const host = new URL(baseURL!).origin;
  const status = await new Promise<number>((resolve, reject) => {
    const ws = new WebSocket(url, { origin: host });
    ws.on('unexpected-response', (_req, res) => resolve(res.statusCode ?? 0));
    ws.on('open', () => reject(new Error('opened')));
    ws.on('error', () => {});
  });
  expect(status).toBe(400);
});

/** A bare client that joins as spotter and then never sends "ping": what a phone that lost signal looks like. */
async function silentSpotter(baseURL: string, code: string): Promise<WebSocket> {
  const ws = new WebSocket(`${baseURL.replace(/^http/, 'ws')}/ws?room=${code}`, { origin: new URL(baseURL).origin });
  await new Promise<void>(res => ws.once('open', () => res()));
  ws.send(JSON.stringify({ type: 'join', room: code, role: 'spotter' }));
  return ws;
}

test('during a round, a spotter that goes silent is dropped within about 20 s', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/?roundSeconds=60');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const ws = await silentSpotter(baseURL!, code);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await runner.keyboard.press('Space');
  await expect(runner.getByTestId('spotter-lost')).toBeVisible({ timeout: 25_000 });
  ws.terminate();
});

test('in the lobby, a new phone replaces one that went silent without waiting', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const ws = await silentSpotter(baseURL!, code);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  // Two keepalives missed (10 s), but not yet the 15 s stale limit.
  await runner.waitForTimeout(11_000);
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(`/spotter.html?room=${code}`);
  await expect(phone.getByTestId('spotter-status')).toHaveText('Connected — waiting for the Runner to press Space', { timeout: 3_000 });
  ws.terminate();
});

test('a Runner whose link blips mid-round keeps its room code and gets its Spotter back', async ({ browser }) => {
  test.setTimeout(90_000);
  const runner = await (await browser.newContext()).newPage();
  let first: WebSocketRoute | null = null;
  await runner.routeWebSocket(/\/ws/, ws => {
    const server = ws.connectToServer();
    if (first) return;
    first = ws;
    // With close handlers set, Playwright no longer passes a close from one side to the other.
    ws.onClose(() => {});
    server.onClose(() => {});
  });
  await runner.goto('/?roundSeconds=60');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  const phone = await (await browser.newContext()).newPage();
  await phone.goto(`/spotter.html?room=${code}`);
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await runner.keyboard.press('Space');
  const playing = 'Tap a sentry = danger · tap the floor = go';
  await expect(phone.getByTestId('spotter-status')).toHaveText(playing, { timeout: 10_000 });
  // Only the page's side closes: the relay still holds the old host socket, as after a Wi-Fi blip.
  await first!.close();
  await expect(phone.getByTestId('spotter-status')).not.toHaveText(playing, { timeout: 15_000 });
  await expect(phone.getByTestId('spotter-status')).toHaveText(playing, { timeout: 45_000 });
  await expect(runner.getByTestId('room-code')).toHaveText(code);
});
