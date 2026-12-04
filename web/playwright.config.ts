import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  workers: 1,
  use: { baseURL: 'http://localhost:8789', headless: true, trace: 'retain-on-failure' },
  reporter: 'list',
  webServer: {
    command: 'node ../scripts/dev.mjs --test',
    url: 'http://localhost:8789/api/health',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
