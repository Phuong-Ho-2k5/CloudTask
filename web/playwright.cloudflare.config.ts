import { defineConfig } from '@playwright/test';
import base from './playwright.config';

// Start `npm run dev:cloudflare` separately; this suite uses its local D1.
export default defineConfig({
  ...base,
  webServer: undefined,
  outputDir: './test-results/cloudflare',
  use: { ...base.use, baseURL: 'http://localhost:8787' },
});
