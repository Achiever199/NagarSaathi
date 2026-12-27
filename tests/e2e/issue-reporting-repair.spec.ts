import { test, expect, type Page } from '@playwright/test';

const email = process.env.DEMO_MEMBER_EMAIL || 'member.demo@nagarsathi.local';
const password = process.env.DEMO_MEMBER_PASSWORD;

async function login(page: Page) {
  test.skip(!password, 'DEMO_MEMBER_PASSWORD is required for this authenticated test.');
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password!);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/dashboard/);
}

test('member can complete the repaired report flow and persistence is confirmed by API', async ({ page }) => {
  const consoleErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()}`));

  await login(page);
  const membership = await page.evaluate(async () => (await fetch('/api/v1/auth/me/memberships')).json());
  const communityId = membership.data[0].communityId as string;
  await page.goto(`/report?communityId=${communityId}`);
  await expect(page.getByLabel('Category')).toBeEnabled();
  await expect(page.getByLabel('Zone')).toBeEnabled();
  await expect(page.getByLabel('Category').locator('option')).toHaveCount(9);
  await expect(page.getByLabel('Zone').locator('option')).toHaveCount(4);

  await page.getByLabel('Category').selectOption('OTHER');
  await page.getByLabel('Zone').selectOption('main');
  await expect(page.getByLabel('Category')).toHaveValue('OTHER');
  await expect(page.getByLabel('Zone')).toHaveValue('main');
  await page.getByLabel('Title').fill(`Browser repair report ${Date.now()}`);
  await page.getByLabel('Description').fill('A real browser report used to verify selection, review, media, and persistence.');
  await page.locator('input[type="file"]').setInputFiles({ name: 'before.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') });
  await expect(page.getByAltText('Preview of before.png')).toBeVisible();

  await page.addInitScript(() => Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (_success: unknown, failure: (error: { code: number }) => void) => failure({ code: 1 }) } }));
  await page.getByRole('button', { name: 'Use Current Location' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Location permission was denied' })).toBeVisible();

  const review = page.getByRole('button', { name: 'Review and submit report' });
  await expect(review).toBeEnabled();
  await review.click();
  await expect(page.getByRole('dialog', { name: 'Submit this report?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByLabel('Title')).toHaveValue(/Browser repair report/);
  await review.click();
  await page.getByRole('button', { name: 'Confirm submission' }).click();
  await expect(page.getByText(/Report NS-/)).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: `docs/playwright-screenshots/${test.info().project.name}-interaction-after-report.png`, fullPage: true });

  const reports = await page.evaluate(async (id) => (await fetch(`/api/v1/communities/${id}/issues?mine=true`)).json(), communityId);
  expect(reports.data.some((item: { title: string; zoneId: string; categoryKey: string }) => item.title.startsWith('Browser repair report') && item.zoneId === 'main' && item.categoryKey === 'OTHER')).toBe(true);
  expect(consoleErrors).toEqual([]);
  expect(failedRequests.filter((url) => !url.includes('/_next/') && !url.includes('_rsc=') && !url.includes('/issues/'))).toEqual([]);
});
