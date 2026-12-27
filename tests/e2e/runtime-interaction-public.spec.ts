import { test, expect } from '@playwright/test';

test.describe('deployed runtime invariants', () => {
  test('serves the branded favicon and production CSP without unsafe-eval', async ({ page, request }) => {
    const favicon = await request.get('/favicon.ico');
    expect(favicon.status()).toBe(200);
    expect(favicon.headers()['content-type']).toContain('image/x-icon');

    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    const csp = response?.headers()['content-security-policy'] || '';
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
    await expect(page.locator('body')).toBeVisible();
  });

  test('does not horizontally overflow the public layout at supported widths', async ({ page }) => {
    await page.goto('/');
    const dimensions = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });
});
