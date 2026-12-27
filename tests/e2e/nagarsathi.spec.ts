import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const memberEmail = process.env.DEMO_MEMBER_EMAIL || 'member.demo@nagarsathi.local';
const memberPassword = process.env.DEMO_MEMBER_PASSWORD;
const adminEmail = process.env.DEMO_ADMIN_EMAIL || 'admin.demo@nagarsathi.local';
const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
const staffEmail = process.env.DEMO_STAFF_EMAIL || 'staff.demo@nagarsathi.local';
const staffPassword = process.env.DEMO_STAFF_PASSWORD;

test.beforeAll(() => { for (const [name, value] of Object.entries({ DEMO_MEMBER_PASSWORD: memberPassword, DEMO_ADMIN_PASSWORD: adminPassword, DEMO_STAFF_PASSWORD: staffPassword })) if (!value) throw new Error(`${name} must be supplied; credentials are never invented by this suite.`); });

async function login(page: Page, email: string, password: string) {
  page.on('console', (message) => console.log(`[browser:${message.type()}] ${message.text()}`));
  page.on('pageerror', (error) => console.log(`[browser:pageerror] ${error.message}`));
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await expect(page.getByLabel('Email')).toBeVisible();
  await expect(page.locator('form[data-auth-ready]')).toHaveAttribute('data-auth-ready', 'true', { timeout: 15_000 });
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeEnabled();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}
async function assertNoHorizontalOverflow(page: Page) { const overflow = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth })); expect(overflow.scrollWidth, `horizontal overflow: ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(overflow.clientWidth + 1); }

test.describe('public and responsive surfaces', () => {
  test('public pages render, have labels, no overflow, and pass axe', async ({ page }) => {
    const consoleErrors: string[] = []; const failedRequests: string[] = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); }); page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()}`));
    for (const route of ['/', '/about', '/how-it-works', '/login', '/register']) { await page.goto(route); await page.waitForLoadState('networkidle'); await expect(page.locator('body')).toBeVisible(); await assertNoHorizontalOverflow(page); const results = await new AxeBuilder({ page }).analyze(); expect(results.violations, `${route} axe violations: ${results.violations.map((v) => v.id).join(', ')}`).toEqual([]); await page.screenshot({ path: `docs/playwright-screenshots/${test.info().project.name}-${route.replaceAll('/', '_') || 'home'}.png`, fullPage: true }); }
    expect(failedRequests.filter((url) => !url.includes('/_next/') && !url.includes('?_rsc='))).toEqual([]); expect(consoleErrors).toEqual([]);
  });
  test('mobile drawer opens and closes with accessible controls', async ({ page }) => { await login(page, memberEmail, memberPassword!); if ((await page.evaluate(() => window.innerWidth)) >= 1024) { await expect(page.getByRole('complementary')).toBeVisible(); await assertNoHorizontalOverflow(page); return; } await page.getByRole('button', { name: 'Open navigation' }).click(); await expect(page.getByRole('navigation', { name: 'Workspace navigation' })).toBeVisible(); const drawer = page.getByRole('complementary'); await drawer.getByRole('button', { name: 'Close navigation' }).click(); await expect(drawer).toHaveClass(/-translate-x-full/); await assertNoHorizontalOverflow(page); });
});

test.describe('member journey', () => {
  test('registration guidance, seeded login, and report confirmation flow', async ({ page }) => {
    const uniqueEmail = `qa-${Date.now()}@nagarsathi.local`;
    await page.goto('/register'); await page.waitForLoadState('networkidle'); await expect(page.getByLabel('Name')).toBeVisible();
    await page.getByLabel('Name').fill('Browser QA Member'); await page.getByLabel('Email').fill(uniqueEmail); await page.getByLabel('Password').fill('Browser QA Password 123!'); await page.getByRole('checkbox', { name: /18 or older/i }).check(); await page.getByRole('button', { name: 'Create account' }).click(); await expect(page.getByRole('status')).toContainText('Check your email');
    await login(page, memberEmail, memberPassword!); await page.getByRole('link', { name: /Report an issue/i }).first().click(); await expect(page).toHaveURL(/\/report/); await page.getByLabel('Title').fill('Browser QA entrance light'); await page.getByLabel('Description').fill('The entrance light needs repair for browser workflow verification.'); await page.getByLabel('Category').selectOption('LIGHTING_ELECTRICAL'); await page.getByLabel('Zone').selectOption('main'); await page.getByRole('button', { name: 'Review and submit report' }).click(); await expect(page.getByRole('dialog', { name: 'Submit this report?' })).toBeVisible(); await page.getByRole('button', { name: 'Cancel' }).click(); await expect(page.getByRole('dialog')).toBeHidden(); await page.getByRole('button', { name: 'Review and submit report' }).click(); await page.getByRole('button', { name: 'Confirm submission' }).click(); await expect(page.getByText(/Report NS-/)).toBeVisible({ timeout: 20_000 });
  });
  test('member issue detail supports comment interaction when a report exists', async ({ page }) => { await login(page, memberEmail, memberPassword!); const navigation = (await page.evaluate(() => window.innerWidth)) >= 1024 ? 'Workspace navigation' : 'Mobile navigation'; await page.getByRole('navigation', { name: navigation }).getByRole('link', { name: /My reports/i }).click(); await expect(page).toHaveURL(/\/my-reports/); const firstIssue = page.locator('a[href*="/issues/"]').first(); if (await firstIssue.count()) { await firstIssue.click(); await expect(page.getByText('Issue timeline')).toBeVisible(); const comment = page.getByLabel('Add a comment'); if (await comment.count()) { await comment.fill('Browser QA comment for this issue.'); await page.getByRole('button', { name: 'Post comment' }).click(); await expect(page.getByText('Browser QA comment for this issue.')).toBeVisible(); } await assertNoHorizontalOverflow(page); } });
});

test.describe('role journeys and isolation', () => {
  test('admin live overview/queue and staff assigned-task surface', async ({ page }) => { await login(page, adminEmail, adminPassword!); await expect(page.getByText(/Administrator console/i)).toBeVisible(); await page.goto('/issues?admin=true'); await expect(page.getByText('Priority queue')).toBeVisible(); await assertNoHorizontalOverflow(page); await login(page, staffEmail, staffPassword!); await expect(page.getByText(/Response workspace/i)).toBeVisible(); await page.goto('/issues'); await expect(page).toHaveURL(/\/issues/); });
  test('unauthorized malformed tenant resources do not expose data', async ({ page }) => { await login(page, memberEmail, memberPassword!); const status = await page.evaluate(async () => (await fetch('/api/v1/communities/000000000000000000000000/issues')).status); expect(status).toBe(404); await page.goto('/forbidden'); await expect(page.locator('body')).toContainText(/access|permission|forbidden/i); });
});

test.describe('authenticated accessibility and states', () => {
  test('dashboard, issues, report and notifications pass axe and overflow checks', async ({ page }) => { await login(page, memberEmail, memberPassword!); for (const route of ['/dashboard', '/issues', '/report', '/notifications']) { await page.goto(route); await page.waitForLoadState('networkidle'); await expect(page.locator('body')).toBeVisible(); const results = await new AxeBuilder({ page }).analyze(); expect(results.violations, `${route} axe violations: ${results.violations.map((v) => v.id).join(', ')}`).toEqual([]); await assertNoHorizontalOverflow(page); } });
});
