import nodemailer from 'nodemailer';

type Mail = { to: string; subject: string; text: string; html?: string };

const fromAddress = () => process.env.EMAIL_FROM || 'noreply@nagarsathi.local';

export async function sendEmail(mail: Mail): Promise<void> {
  const adapter = process.env.EMAIL_ADAPTER || 'console';
  if (adapter === 'mailpit') {
    const endpoint = process.env.MAILPIT_API_URL || 'http://localhost:8025/api/v1/send';
    const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ From: { Email: fromAddress(), Name: 'NagarSathi' }, To: [{ Email: mail.to }], Subject: mail.subject, Text: mail.text, HTML: mail.html || mail.text }) });
    if (!response.ok) throw new Error(`Email adapter returned ${response.status}`);
    return;
  }
  if (adapter === 'smtp') {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER;
    const password = process.env.SMTP_PASSWORD;
    if (!host || !user || !password || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('SMTP email provider is not configured');
    const transporter = nodemailer.createTransport({ host, port, secure: process.env.SMTP_SECURE === 'true' || port === 465, auth: { user, pass: password }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
    await transporter.sendMail({ from: fromAddress(), to: mail.to, subject: mail.subject, text: mail.text, html: mail.html || mail.text });
    return;
  }
  if (adapter === 'http') {
    const endpoint = process.env.EMAIL_PROVIDER_URL;
    const apiKey = process.env.EMAIL_PROVIDER_API_KEY;
    if (!endpoint || !apiKey) throw new Error('HTTP email provider is not configured');
    const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html || mail.text }) });
    if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
    return;
  }
  if (adapter === 'console' && process.env.NODE_ENV !== 'production') {
    console.log(`[email:console] to=${mail.to} subject=${mail.subject}\n${mail.text}`);
    return;
  }
  throw new Error(`Unsupported email adapter: ${adapter}`);
}
