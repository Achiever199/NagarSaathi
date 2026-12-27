import { test, expect, type Page } from '@playwright/test';

const memberEmail = process.env.DEMO_MEMBER_EMAIL || 'member.demo@nagarsathi.local';
const memberPassword = process.env.DEMO_MEMBER_PASSWORD;
const adminEmail = process.env.DEMO_ADMIN_EMAIL || 'admin.demo@nagarsathi.local';
const adminPassword = process.env.DEMO_ADMIN_PASSWORD;
const staffEmail = process.env.DEMO_STAFF_EMAIL || 'staff.demo@nagarsathi.local';
const staffPassword = process.env.DEMO_STAFF_PASSWORD;

test.beforeAll(() => {
  for (const [name, value] of Object.entries({ DEMO_MEMBER_PASSWORD: memberPassword, DEMO_ADMIN_PASSWORD: adminPassword, DEMO_STAFF_PASSWORD: staffPassword })) if (!value) throw new Error(`${name} must be supplied; credentials are never invented by this suite.`);
});

async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('form[data-auth-ready]')).toHaveAttribute('data-auth-ready', 'true', { timeout: 15_000 });
  await page.getByLabel('Email').fill(email); await page.getByLabel('Password').fill(password); await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
}

async function api(page: Page, path: string, method = 'GET', body?: unknown) {
  return page.evaluate(async ({ path, method, body }) => { const response = await fetch(`/api/v1${path}`, { method, credentials: 'include', headers: body === undefined ? undefined : { 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: response.status, body: await response.json().catch(() => null) }; }, { path, method, body });
}

async function uploadAfter(page: Page, communityId: string) {
  return page.evaluate(async (communityId) => {
    const bytes = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='), (char) => char.charCodeAt(0));
    const form = new FormData(); form.append('kind', 'AFTER'); form.append('file', new File([bytes], 'after.png', { type: 'image/png' }));
    const response = await fetch(`/api/v1/communities/${communityId}/media`, { method: 'POST', credentials: 'include', body: form }); return { status: response.status, body: await response.json().catch(() => null) };
  }, communityId);
}

test('browser role screens and complete issue resolution state machine', async ({ page }) => {
  await login(page, memberEmail, memberPassword!);
  const memberships = await api(page, '/auth/me/memberships'); const communityId = memberships.body.data[0].communityId as string;
  await page.goto(`/report?communityId=${communityId}`); await page.waitForLoadState('networkidle');
  await page.getByLabel('Title').fill('Desktop QA street light'); await page.getByLabel('Description').fill('The street light needs replacement and remains dark after sunset.');
  await page.getByLabel('Category').selectOption('LIGHTING_ELECTRICAL'); await page.getByLabel('Zone').selectOption('main');
  await page.locator('input[type="file"]').setInputFiles({ name: 'before.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64') });
  await page.getByRole('button', { name: 'Review and submit report' }).click(); await expect(page.getByRole('dialog', { name: 'Submit this report?' })).toBeVisible(); await page.getByRole('button', { name: 'Confirm submission' }).click(); await expect(page.getByText(/Report NS-/)).toBeVisible({ timeout: 20_000 });
  const memberIssues = await api(page, `/communities/${communityId}/issues?mine=true`); const issue = memberIssues.body.data[0]; expect(issue.status).toBe('SUBMITTED'); const issueId = issue.id as string;
  expect((await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'accept', version: 1, priority: 'HIGH' })).status).toBe(403);

  await login(page, adminEmail, adminPassword!); await expect(page.getByText(/Administrator console/i)).toBeVisible(); await page.goto(`/issues/${issueId}?communityId=${communityId}`); await expect(page.getByText('SUBMITTED')).toBeVisible();
  let detail = await api(page, `/communities/${communityId}/issues/${issueId}`); let transition = await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'accept', version: detail.body.data.version, priority: 'HIGH' }); expect(transition.body.data.status).toBe('ACCEPTED');
  const members = await api(page, `/auth/communities/${communityId}/members`); const staff = members.body.data.find((item: any) => item.role === 'STAFF'); transition = await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'assign', version: transition.body.data.version, assigneeId: staff.user.id }); expect(transition.body.data.status).toBe('ASSIGNED');

  await login(page, staffEmail, staffPassword!); await expect(page.getByText(/Response workspace/i)).toBeVisible(); await page.goto(`/issues/${issueId}?communityId=${communityId}`); detail = await api(page, `/communities/${communityId}/issues/${issueId}`); transition = await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'start', version: detail.body.data.version }); expect(transition.body.data.status).toBe('IN_PROGRESS');
  const after = await uploadAfter(page, communityId); expect(after.status).toBe(201); transition = await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'submit', version: transition.body.data.version, note: 'Replacement installed and tested.', afterMediaId: after.body.data.id }); expect(transition.body.data.status).toBe('PENDING_VERIFICATION');

  await login(page, adminEmail, adminPassword!); await page.goto(`/issues/${issueId}?communityId=${communityId}`); detail = await api(page, `/communities/${communityId}/issues/${issueId}`); transition = await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'verify', version: detail.body.data.version }); expect(transition.body.data.status).toBe('RESOLVED');
  await login(page, memberEmail, memberPassword!); await page.goto(`/issues/${issueId}?communityId=${communityId}`); detail = await api(page, `/communities/${communityId}/issues/${issueId}`); transition = await api(page, `/communities/${communityId}/issues/${issueId}/transitions`, 'POST', { action: 'confirm', version: detail.body.data.version }); expect(transition.body.data.status).toBe('RESOLVED');
  const final = await api(page, `/communities/${communityId}/issues/${issueId}`); expect(final.body.data.status).toBe('RESOLVED'); expect(final.body.data.reporterConfirmedAt).toBeTruthy(); expect(final.body.data.events.map((event: any) => event.type)).toContain('TRANSITION_CONFIRM');
  await page.screenshot({ path: `docs/playwright-screenshots/${test.info().project.name}-resolved-issue.png`, fullPage: true });
});

test('keyboard navigation exposes focus and closes the mobile drawer without a trap', async ({ page }) => {
  await page.goto('/login'); await page.waitForLoadState('networkidle'); await expect(page.locator('form[data-auth-ready]')).toHaveAttribute('data-auth-ready', 'true', { timeout: 15_000 });
  await page.getByLabel('Email').focus(); await page.keyboard.type(memberEmail); await page.keyboard.press('Tab'); await page.keyboard.type(memberPassword!); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await expect(page).toHaveURL(/\/dashboard/, { timeout: 15_000 });
  const focusStyle = await page.evaluate(() => { const element = document.activeElement; return element ? getComputedStyle(element).outlineStyle : 'none'; }); expect(focusStyle).not.toBe('none');
  if ((await page.evaluate(() => window.innerWidth)) >= 1024) { await expect(page.getByRole('complementary')).toBeVisible(); return; }
  await page.getByRole('button', { name: 'Open navigation' }).focus(); await page.keyboard.press('Enter'); await expect(page.getByRole('complementary')).toHaveClass(/translate-x-0/); await page.keyboard.press('Escape'); await expect(page.getByRole('complementary')).toHaveClass(/-translate-x-full/);
});
