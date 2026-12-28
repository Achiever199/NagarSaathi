import type { NextConfig } from 'next';

const isDevelopment = process.env.NODE_ENV !== 'production';
const scriptPolicy = isDevelopment ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'" : "script-src 'self' 'unsafe-inline'";
const nextConfig: NextConfig = { ...(process.env.VERCEL ? {} : { outputFileTracingRoot: process.cwd() }), experimental: { cpus: 1, workerThreads: false }, async headers() { return [{ source: '/(.*)', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Referrer-Policy', value: 'no-referrer' }, { key: 'Permissions-Policy', value: 'geolocation=(self)' }, { key: 'Content-Security-Policy', value: `default-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; style-src 'self' 'unsafe-inline'; ${scriptPolicy}; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'` }] }]; } };
export default nextConfig;
