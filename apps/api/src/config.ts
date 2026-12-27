export type RuntimeConfig = {
  nodeEnv: string;
  port: number;
  mongoUri: string;
  appOrigins: string[];
  webBaseUrl: string;
  trustProxy: number;
  emailAdapter: string;
};

export function loadConfig(): RuntimeConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/nagarsathi?replicaSet=rs0';
  const appOrigins = (process.env.APP_ORIGINS || (nodeEnv === 'production' ? '' : 'http://localhost:3000')).split(',').map((value) => value.trim()).filter(Boolean);
  const emailAdapter = process.env.EMAIL_ADAPTER || 'console';
  if (nodeEnv === 'production') {
    const required: Record<string, string | undefined> = { MONGODB_URI: process.env.MONGODB_URI, APP_ORIGINS: process.env.APP_ORIGINS, WEB_BASE_URL: process.env.WEB_BASE_URL, EMAIL_FROM: process.env.EMAIL_FROM };
    const missing = Object.entries(required).filter(([, value]) => !value).map(([key]) => key);
    if (missing.length) throw new Error(`Missing production configuration: ${missing.join(', ')}`);
    if (emailAdapter === 'console' || emailAdapter === 'mailpit') throw new Error('EMAIL_ADAPTER must be http in production.');
    if (emailAdapter === 'http' && (!process.env.EMAIL_PROVIDER_URL || !process.env.EMAIL_PROVIDER_API_KEY)) throw new Error('EMAIL_PROVIDER_URL and EMAIL_PROVIDER_API_KEY are required for the http email adapter.');
    if (!/^https:\/\//.test(process.env.WEB_BASE_URL!)) throw new Error('WEB_BASE_URL must use HTTPS in production.');
    if (appOrigins.some((origin) => !/^https:\/\//.test(origin))) throw new Error('APP_ORIGINS must contain only HTTPS origins in production.');
  }
  return { nodeEnv, port: Number(process.env.API_PORT || 4000), mongoUri, appOrigins, webBaseUrl: process.env.WEB_BASE_URL || 'http://localhost:3000', trustProxy: Number(process.env.TRUST_PROXY || 0), emailAdapter };
}
