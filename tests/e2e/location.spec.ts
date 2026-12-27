import { test, expect, type Page } from '@playwright/test';

const email = process.env.DEMO_MEMBER_EMAIL || 'member.demo@nagarsathi.local';
const password = process.env.DEMO_MEMBER_PASSWORD;

async function login(page: Page) {
  if (!password) test.skip(true, 'DEMO_MEMBER_PASSWORD is required for the authenticated location test.');
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test.describe('optional GPS location states', () => {
  test('shows a permission-denied state and keeps manual zone selection available', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (_success: unknown, failure: (error: { code: number }) => void) => failure({ code: 1 }) } }));
    await login(page); await page.goto('/report'); await expect(page.getByLabel('Zone')).toBeEnabled();
    await page.getByRole('button', { name: 'Use Current Location' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Location permission was denied' })).toBeVisible();
    await expect(page.getByLabel('Zone')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('attaches valid GPS without making it required for the form', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (success: (position: unknown) => void) => success({ coords: { latitude: 19.076, longitude: 72.8777, accuracy: 8 } }) } }));
    await login(page); await page.goto('/report'); await expect(page.getByLabel('Category')).toBeEnabled();
    await page.getByLabel('Title').fill('GPS optional report validation');
    await page.getByLabel('Description').fill('This report verifies that GPS is optional when the required report fields are complete.');
    await page.getByLabel('Category').selectOption('OTHER');
    await page.getByLabel('Zone').selectOption('main');
    await page.getByRole('button', { name: 'Use Current Location' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Coordinates acquired' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Review and submit report' })).toBeEnabled();
  });
});
