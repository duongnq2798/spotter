import { expect, test } from '@playwright/test';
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

test('a spotter that goes silent (no keepalive) is dropped within about 20 s', async ({ browser, baseURL }) => {
  test.setTimeout(60_000);
  const runner = await (await browser.newContext()).newPage();
  await runner.goto('/');
  const code = (await runner.getByTestId('room-code').textContent())!.trim();
  // A bare client that joins and then never sends "ping": what a phone that lost signal looks like to the relay.
  const ws = new WebSocket(`${baseURL!.replace(/^http/, 'ws')}/ws?room=${code}`, { origin: new URL(baseURL!).origin });
  await new Promise<void>(res => ws.once('open', () => res()));
  ws.send(JSON.stringify({ type: 'join', room: code, role: 'spotter' }));
  await expect(runner.getByText('Spotter connected')).toBeVisible();
  await expect(runner.getByText('Waiting for the Spotter')).toBeVisible({ timeout: 25_000 });
  ws.terminate();
});
