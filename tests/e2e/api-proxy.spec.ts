import { test, expect } from '@playwright/test';

test.describe('runtime API proxy', () => {
  test('forwards health and registration through the web server', async ({ request }) => {
    const health = await request.get('/api/v1/health/ready');
    expect(health.status()).toBe(200);
    expect((await health.json()).data.replicaSet).toBe('primary');

    const email = `proxy-${Date.now()}@nagarsathi.local`;
    const registration = await request.post('/api/v1/auth/register', {
      data: { name: 'Proxy Regression User', email, password: 'Proxy Regression Password 123!', adult: true, consentVersion: 'v3' }
    });
    expect(registration.status()).toBe(202);
    expect((await registration.json()).data.accepted).toBe(true);
  });

  test('forwards login responses without exposing the internal target', async ({ request }) => {
    const login = await request.post('/api/v1/auth/login', {
      data: { email: `missing-${Date.now()}@nagarsathi.local`, password: 'Invalid Password 123!' }
    });
    expect(login.status()).toBe(401);
    expect(login.headers()['x-api-internal-url']).toBeUndefined();
  });
});
