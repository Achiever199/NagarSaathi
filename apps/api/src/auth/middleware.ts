import type { NextFunction, Request, Response } from 'express';
import { Membership, Session, User } from '../models';
import { hashToken, IDLE_MS } from './security';

export function originGuard(req: Request, res: Response, next: NextFunction) {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
  const origin = req.get('origin');
  if (!origin) { if (process.env.NODE_ENV === 'production' && req.headers.cookie) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Origin is required for browser state changes.', requestId: req.id } }); return next(); }
  const allowed = (process.env.APP_ORIGINS || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000')).split(',').map((value) => value.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Origin is not allowed.', requestId: req.id } });
  return next();
}

type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();
export function rateLimit(limit: number, windowMs: number, keyPrefix: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${keyPrefix}:${req.ip || req.socket.remoteAddress || 'unknown'}`; const now = Date.now(); const current = buckets.get(key);
    const bucket = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current; bucket.count += 1; buckets.set(key, bucket);
    if (bucket.count > limit) { res.setHeader('Retry-After', Math.ceil((bucket.resetAt - now) / 1000)); return res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again later.', requestId: req.id } }); }
    return next();
  };
}

function cookieValue(req: Request, name: string): string | undefined {
  const header = req.headers.cookie || '';
  const item = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : undefined;
}
export const SESSION_COOKIE = 'nagarsathi_session';

export async function loadAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const raw = cookieValue(req, SESSION_COOKIE);
    if (!raw) return next();
    const session = await Session.findOne({ tokenHash: hashToken(raw) });
    if (!session || session.expiresAt <= new Date() || session.absoluteExpiresAt <= new Date()) return next();
    const user = await User.findOne({ _id: session.userId, status: 'ACTIVE' }).lean();
    if (!user) return next();
    const now = new Date();
    session.lastSeenAt = now;
    session.expiresAt = new Date(Math.min(now.getTime() + IDLE_MS, session.absoluteExpiresAt.getTime()));
    await session.save();
    req.auth = { user: user as never, sessionId: String(session._id) };
    return next();
  } catch (error) { return next(error); }
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.auth) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in is required.', requestId: req.id } });
  return next();
}

export function requireCommunityRole(...roles: Array<'MEMBER' | 'STAFF' | 'ADMIN'>) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in is required.', requestId: req.id } });
    const communityId = req.params.communityId;
    const membership = await Membership.findOne({ communityId, userId: req.auth.user._id, status: 'ACTIVE' }).lean();
    if (!membership) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Community resource not found.', requestId: req.id } });
    if (roles.length && !roles.includes(membership.role as 'MEMBER' | 'STAFF' | 'ADMIN')) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'You do not have permission for this action.', requestId: req.id } });
    req.communityMembership = membership as never;
    return next();
  };
}
