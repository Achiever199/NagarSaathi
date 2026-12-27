import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendEmail } from './auth/email';

const original = { ...process.env };

afterEach(() => {
  vi.restoreAllMocks();
  for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
  for (const [key, value] of Object.entries(original)) process.env[key] = value;
});

describe('email adapters', () => {
  it('sends a complete message to Mailpit', async () => {
    process.env.EMAIL_ADAPTER = 'mailpit'; process.env.MAILPIT_API_URL = 'http://mailpit.test/api/v1/send'; process.env.EMAIL_FROM = 'NagarSathi <noreply@example.test>';
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 })); vi.stubGlobal('fetch', fetchMock);
    await sendEmail({ to: 'member@example.test', subject: 'Verify', text: 'Verify text', html: '<p>Verify HTML</p>' });
    expect(fetchMock).toHaveBeenCalledWith('http://mailpit.test/api/v1/send', expect.objectContaining({ method: 'POST' }));
    const payload = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(payload).toMatchObject({ From: { Email: 'NagarSathi <noreply@example.test>' }, To: [{ Email: 'member@example.test' }], Subject: 'Verify', Text: 'Verify text', HTML: '<p>Verify HTML</p>' });
  });

  it('rejects an unconfigured real SMTP adapter instead of reporting success', async () => {
    process.env.EMAIL_ADAPTER = 'smtp'; delete process.env.SMTP_HOST; delete process.env.SMTP_USER; delete process.env.SMTP_PASSWORD;
    await expect(sendEmail({ to: 'member@example.test', subject: 'Verify', text: 'Verify text' })).rejects.toThrow('SMTP email provider is not configured');
  });

  it('rejects an unsupported adapter', async () => {
    process.env.EMAIL_ADAPTER = 'unknown';
    await expect(sendEmail({ to: 'member@example.test', subject: 'Verify', text: 'Verify text' })).rejects.toThrow('Unsupported email adapter');
  });
});
