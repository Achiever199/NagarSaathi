import { defineConfig, devices } from '@playwright/test';

const webURL = process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:3000';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  outputDir: 'test-results/playwright',
  use: { baseURL: webURL, browserName: 'chromium', headless: true, screenshot: 'only-on-failure', video: 'retain-on-failure', trace: 'retain-on-failure', ignoreHTTPSErrors: true },
  projects: [
    { name: 'mobile-360', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 844 } } },
    { name: 'mobile-390', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
    { name: 'tablet-768', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } } },
    { name: 'laptop-1024', use: { ...devices['Desktop Chrome'], viewport: { width: 1024, height: 800 } } },
    { name: 'desktop-1440', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1080 } } },
  ],
  webServer: [
    { command: 'pnpm --filter @nagarsathi/api dev', url: 'http://127.0.0.1:4000/api/v1/health/ready', timeout: 120_000, reuseExistingServer: true, env: { API_PORT: '4000', MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/nagarsathi?replicaSet=rs0', APP_ORIGINS: webURL, WEB_BASE_URL: webURL, EMAIL_ADAPTER: 'console' } },
    { command: 'pnpm --filter @nagarsathi/web dev', url: webURL, timeout: 120_000, reuseExistingServer: true, env: { API_INTERNAL_URL: 'http://127.0.0.1:4000' } },
  ],
});
