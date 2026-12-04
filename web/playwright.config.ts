import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './test',
  workers: 1,
  use: { baseURL: 'http://localhost:8788', headless: true, trace: 'retain-on-failure' },
  reporter: 'list',
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:8788',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
