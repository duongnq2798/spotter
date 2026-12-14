import { defineConfig, devices } from '@playwright/test';

const LAN = 'http://localhost:5173';
const HOSTED = 'http://127.0.0.1:8788';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 1,
  projects: [
    // `npm run dev`: Vite + the Node relay, as on a booth laptop.
    { name: 'lan', testMatch: ['round.spec.ts', 'solo.spec.ts', 'attract.spec.ts', 'leaderboard.spec.ts', 'gamepad.spec.ts'], use: { ...devices['Desktop Chrome'], baseURL: LAN } },
    // `wrangler dev`: the hosted build served by the Worker, relay in a Durable Object.
    {
      name: 'hosted',
      testMatch: ['round.spec.ts', 'hosted.spec.ts', 'solo.spec.ts', 'attract.spec.ts', 'leaderboard.spec.ts', 'gamepad.spec.ts'],
      grepInvert: /@lan/,
      use: { ...devices['Desktop Chrome'], baseURL: HOSTED },
    },
  ],
  webServer: [
    {
      command: 'npm run dev',
      url: LAN,
      reuseExistingServer: false,
      timeout: 60_000,
      // A fixed documentation address (RFC 5737), so the LAN-link test does not depend on this machine's adapters.
      env: { SPOTTER_HOST: '192.0.2.1' },
    },
    {
      command: 'npm run hosted',
      url: HOSTED,
      reuseExistingServer: false,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
  ],
});
