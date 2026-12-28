import cors from 'cors';
import express, { Application, ErrorRequestHandler } from 'express';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import { databaseReady, replicaSetReady } from './db';
import authRoutes from './auth/routes';
import { loadAuth, originGuard, rateLimit } from './auth/middleware';
import issueRoutes from './issues/routes';
import adminRoutes from './admin/routes';
import { loadConfig } from './config';
import locationRoutes from './location';
import extraRoutes from './extras';

export const app: Application = express();
app.disable('x-powered-by');
const config = loadConfig();
app.set('trust proxy', config.trustProxy);
const allowedOrigins = config.appOrigins;
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Permissions-Policy', 'geolocation=(self)'); res.setHeader('Cache-Control', 'no-store'); if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains'); next(); });
app.use(cors({ origin: (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin)), credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(pinoHttp({ genReqId: () => randomUUID(), redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'req.body.token'] }));
app.use(originGuard);
app.use(loadAuth);
app.use('/api/v1/auth/login', rateLimit(30, 60_000, 'login'));
app.use('/api/v1/auth/register', rateLimit(20, 60_000, 'register'));
app.use('/api/v1/auth/forgot', rateLimit(10, 60_000, 'forgot'));
app.use('/api/v1/auth/reset', rateLimit(10, 60_000, 'reset'));
app.use('/api/v1', rateLimit(240, 60_000, 'api'));

app.get('/api/v1/health/live', (_req, res) => res.json({ data: { status: 'ok', service: 'api' } }));
app.get('/api/v1/health/ready', async (_req, res) => {
  const database = databaseReady();
  const primary = await replicaSetReady();
  const ready = database && primary;
  res.status(ready ? 200 : 503).json({ data: { status: ready ? 'ok' : 'degraded', service: 'api', database: database ? 'connected' : 'disconnected', replicaSet: primary ? 'primary' : 'unavailable' } });
});
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/location/search', rateLimit(30, 60_000, 'location-search'));
app.use('/api/v1/location/reverse', rateLimit(30, 60_000, 'location-reverse'));
app.use('/api/v1/location/details', rateLimit(30, 60_000, 'location-details'));
app.use('/api/v1', locationRoutes);
app.use('/api/v1', issueRoutes);
app.use('/api/v1', adminRoutes);
app.use('/api/v1', extraRoutes);
app.get('/api/v1/me', (req, res) => {
  if (!req.auth) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in is required.', requestId: req.id } });
  return res.json({ data: { user: { id: String(req.auth.user._id), name: req.auth.user.name, email: req.auth.user.email } } });
});
app.get('/api/v1/me/memberships', (req, res, next) => {
  if (!req.auth) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in is required.', requestId: req.id } });
  import('./models').then(async ({ Membership, Community }) => { const memberships = await Membership.find({ userId: req.auth!.user._id, status: { $ne: 'REMOVED' } }).lean(); const communities = await Community.find({ _id: { $in: memberships.map((item) => item.communityId) } }).lean(); const byId = new Map(communities.map((community) => [String(community._id), community])); return res.json({ data: memberships.map((membership) => ({ id: String(membership._id), communityId: String(membership.communityId), role: membership.role, status: membership.status, community: byId.get(String(membership.communityId)) })) }); }).catch(next);
});

const errors: ErrorRequestHandler = (error, req, res, _next) => {
  req.log.error({ err: error }, 'Unhandled request error');
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.', requestId: req.id } });
};
app.use(errors);
