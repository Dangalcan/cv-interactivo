// The browsers the page is tested in. WebKit is the engine of Safari, and the
// two phones are emulated, with their screen size, touch and user agent.

import { defineConfig, devices } from '@playwright/test';

const PORT = 8779;

export default defineConfig({
  testMatch: '*.spec.js',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'android', use: devices['Pixel 7'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'iphone', use: devices['iPhone 15'] },
  ],
  webServer: {
    command: 'node serve.js',
    env: { PORT: String(PORT) },
    port: PORT,
    reuseExistingServer: !process.env.CI,
  },
});
