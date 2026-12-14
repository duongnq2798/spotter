import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 1,
  use: { baseURL: 'http://localhost:5173' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: false,
    timeout: 60_000,
    // A fixed documentation address (RFC 5737), so the LAN-link test does not depend on this machine's adapters.
    env: { SPOTTER_HOST: '192.0.2.1' },
  },
});
