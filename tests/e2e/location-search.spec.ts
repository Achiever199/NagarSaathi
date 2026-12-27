import { test, expect, type Page } from '@playwright/test';

const email = process.env.DEMO_MEMBER_EMAIL || 'member.demo@nagarsathi.local';
const password = process.env.DEMO_MEMBER_PASSWORD;

async function login(page: Page) {
  test.skip(!password, 'DEMO_MEMBER_PASSWORD is required for this authenticated test.');
  await page.goto('/login'); await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill(password!); await page.getByRole('button', { name: 'Sign in' }).click(); await expect(page).toHaveURL(/dashboard/);
}

test('searches India-wide places and uses reverse-geocoded current location', async ({ page }) => {
  await page.route('**/api/v1/location/search*', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { configured: true, provider: 'mappls', results: [{ formattedAddress: 'Civil Lines, Prayagraj, Uttar Pradesh, 211001, India', locality: 'Civil Lines', district: 'Prayagraj', state: 'Uttar Pradesh', postalCode: '211001', country: 'India', countryCode: 'IN', latitude: 25.45, longitude: 81.84, provider: 'mappls' }] } }) }));
  await page.route('**/api/v1/location/reverse*', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { configured: true, provider: 'mappls', result: { formattedAddress: 'Near Civil Lines, Prayagraj, Uttar Pradesh, 211001, India', locality: 'Civil Lines', district: 'Prayagraj', state: 'Uttar Pradesh', postalCode: '211001', country: 'India', countryCode: 'IN', latitude: 25.45, longitude: 81.84, provider: 'mappls' } } }) }));
  await page.addInitScript(() => Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: (success: (position: unknown) => void) => success({ coords: { latitude: 25.45, longitude: 81.84, accuracy: 12 } }) } }));
  await login(page); await page.goto('/report');
  const search = page.locator('input[role="combobox"]'); await expect(search).toBeEnabled(); await search.fill('Civil Lines, Prayagraj');
  const suggestion = page.locator('#location-suggestions [role="option"]'); await expect(suggestion).toContainText('Civil Lines, Prayagraj'); await suggestion.click();
  await expect(search).toHaveValue('Civil Lines, Prayagraj, Uttar Pradesh, 211001, India');
  await page.getByRole('button', { name: 'Use Current Location' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Near Civil Lines, Prayagraj' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Clear exact location' })).toBeVisible();
});
