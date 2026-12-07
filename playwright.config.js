import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  retries: 0,
  timeout: 30_000,
  globalTimeout: 75_000,
  reporter: [['list'], ['./report-privacy.js'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'https://petstore.swagger.io/v2/',
    extraHTTPHeaders: { Accept: 'application/json' },
    trace: 'off',
  },
});
