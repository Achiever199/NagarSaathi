import { Router, type Router as ExpressRouter } from 'express';
import { z } from 'zod';
import { Community, Invite, Membership, Session, Token, User } from '../models';
import { ABSOLUTE_MS, hashPassword, hashToken, makeToken, RESET_MS, VERIFY_MS, verifyPassword } from './security';
import { sendEmail } from './email';
import { requireAuth, requireCommunityRole, SESSION_COOKIE } from './middleware';
import { Types } from 'mongoose';
import { handleStaffRemoval } from '../issues/workflow';

const router: ExpressRouter = Router();
const registerSchema = z.object({ name: z.string().trim().min(2).max(80), email: z.string().email().max(254), password: z.string().min(10).max(128), adult: z.literal(true), consentVersion: z.string().min(1).max(40) }).strict();
const credentialsSchema = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(128) }).strict();
const tokenSchema = z.object({ token: z.string().min(32).max(200) }).strict();
const passwordSchema = z.object({ token: z.string().min(32).max(200), password: z.string().min(10).max(128) }).strict();
const sessionCookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, maxAge: ABSOLUTE_MS, path: '/' });
const cookieDomain = () => process.env.COOKIE_DOMAIN?.trim();
const setSessionCookie = (res: any, token: string) => { const options = sessionCookieOptions(); const parts = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, 'Path=/', 'HttpOnly', `Max-Age=${Math.floor(options.maxAge / 1000)}`, `SameSite=${options.sameSite}`]; if (cookieDomain()) parts.push(`Domain=${cookieDomain()}`); if (options.secure) parts.push('Secure'); res.setHeader('Set-Cookie', parts.join('; ')); };
const clearSessionCookie = (res: any) => res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax${cookieDomain() ? `; Domain=${cookieDomain()}` : ''}${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`);
const publicUser = (user: { _id: unknown; name: string; email: string }) => ({ id: String(user._id), name: user.name, email: user.email });
const publicMembership = (membership: { _id: unknown; communityId: unknown; role: string; status: string }, community?: { name: string; code: string }) => ({ id: String(membership._id), communityId: String(membership.communityId), role: membership.role, status: membership.status, community });
const invalid = (res: any, message = 'Invalid request.') => res.status(400).json({ error: { code: 'VALIDATION', message, requestId: res.req.id } });

router.post('/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const email = input.email.toLowerCase();
    const existing = await User.findOne({ email });
    if (existing) return res.status(202).json({ data: { accepted: true } });
    const user = await User.create({ name: input.name, email, passwordHash: await hashPassword(input.password), status: 'UNVERIFIED', consent: { version: input.consentVersion, at: new Date() }, adultDeclaredAt: new Date() });
    const raw = makeToken();
    await Token.create({ userId: user._id, purpose: 'VERIFY', tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + VERIFY_MS) });
    const url = `${process.env.WEB_BASE_URL || 'http://localhost:3000'}/verify?token=${encodeURIComponent(raw)}`;
    try { await sendEmail({ to: email, subject: 'Verify your NagarSathi account', text: `Open ${url} and explicitly confirm your email address.`, html: `<p>Welcome to NagarSathi.</p><p>Use the link below to verify your email address. Verification requires an explicit confirmation.</p><p><a href="${url}">Verify your NagarSathi account</a></p>` }); } catch (_) { await Token.deleteMany({ userId: user._id, purpose: 'VERIFY' }); await User.deleteOne({ _id: user._id, status: 'UNVERIFIED' }); return res.status(503).json({ error: { code: 'EMAIL_UNAVAILABLE', message: 'Registration email could not be sent. Please try again later.', requestId: req.id } }); }
    return res.status(202).json({ data: { accepted: true } });
  } catch (error) { return error instanceof z.ZodError ? invalid(res, 'Please check the registration fields.') : next(error); }
});

router.get('/verify', (req, res) => {
  const parsed = tokenSchema.safeParse(req.query);
  if (!parsed.success) return invalid(res, 'Verification token is invalid.');
  return res.json({ data: { token: parsed.data.token, requiresExplicitConfirmation: true } });
});
router.post('/verify', async (req, res, next) => {
  try {
    const { token } = tokenSchema.parse(req.body);
    const record = await Token.findOneAndUpdate({ tokenHash: hashToken(token), purpose: 'VERIFY', usedAt: { $exists: false }, expiresAt: { $gt: new Date() } }, { $set: { usedAt: new Date() } }, { new: true });
    if (!record) return res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'This verification link is invalid or expired.', requestId: req.id } });
    await User.updateOne({ _id: record.userId, status: 'UNVERIFIED' }, { $set: { status: 'ACTIVE' } });
    return res.status(204).send();
  } catch (error) { return error instanceof z.ZodError ? invalid(res, 'Verification token is invalid.') : next(error); }
});

router.post('/login', async (req, res, next) => {
  try {
    const input = credentialsSchema.parse(req.body);
    const user = await User.findOne({ email: input.email.toLowerCase() });
    if (!user || user.status !== 'ACTIVE' || !(await verifyPassword(user.passwordHash, input.password))) return res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Email or password is incorrect.', requestId: req.id } });
    const raw = makeToken(); const now = new Date();
    await Session.create({ userId: user._id, tokenHash: hashToken(raw), lastSeenAt: now, absoluteExpiresAt: new Date(now.getTime() + ABSOLUTE_MS), expiresAt: new Date(now.getTime() + ABSOLUTE_MS) });
    setSessionCookie(res, raw);
    return res.json({ data: { user: publicUser(user) } });
  } catch (error) { return error instanceof z.ZodError ? invalid(res, 'Email or password is invalid.') : next(error); }
});

router.post('/logout', requireAuth, async (req, res, next) => { try { await Session.deleteOne({ _id: req.auth!.sessionId }); clearSessionCookie(res); return res.status(204).send(); } catch (error) { return next(error); } });

router.post('/forgot', async (req, res, next) => {
  try {
    const input = z.object({ email: z.string().email().max(254) }).strict().parse(req.body);
    const user = await User.findOne({ email: input.email.toLowerCase(), status: 'ACTIVE' });
    if (user) { const raw = makeToken(); const token = await Token.create({ userId: user._id, purpose: 'RESET', tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + RESET_MS) }); const url = `${process.env.WEB_BASE_URL || 'http://localhost:3000'}/reset-password?token=${encodeURIComponent(raw)}`; try { await sendEmail({ to: user.email, subject: 'Reset your NagarSathi password', text: `Open ${url} and explicitly submit a new password.`, html: `<p>Use the link below to reset your NagarSathi password.</p><p><a href="${url}">Reset your password</a></p>` }); } catch (_) { await Token.deleteOne({ _id: token._id }); return res.status(503).json({ error: { code: 'EMAIL_UNAVAILABLE', message: 'The reset email could not be sent. Please try again later.', requestId: req.id } }); } }
    return res.status(202).json({ data: { accepted: true } });
  } catch (error) { return error instanceof z.ZodError ? invalid(res) : next(error); }
});

router.get('/reset', (req, res) => { const parsed = tokenSchema.safeParse(req.query); if (!parsed.success) return invalid(res, 'Reset token is invalid.'); return res.json({ data: { token: parsed.data.token, requiresExplicitConfirmation: true } }); });
router.post('/reset', async (req, res, next) => {
  try {
    const input = passwordSchema.parse(req.body);
    const record = await Token.findOneAndUpdate({ tokenHash: hashToken(input.token), purpose: 'RESET', usedAt: { $exists: false }, expiresAt: { $gt: new Date() } }, { $set: { usedAt: new Date() } }, { new: true });
    if (!record) return res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'This reset link is invalid or expired.', requestId: req.id } });
    await User.updateOne({ _id: record.userId, status: 'ACTIVE' }, { $set: { passwordHash: await hashPassword(input.password) } });
    await Session.deleteMany({ userId: record.userId });
    return res.status(204).send();
  } catch (error) { return error instanceof z.ZodError ? invalid(res, 'Reset request is invalid.') : next(error); }
});

router.get('/me', requireAuth, async (req, res) => res.json({ data: { user: publicUser(req.auth!.user) } }));
// Demo setups only: when DEFAULT_COMMUNITY_CODE is set, an account that has never had a membership joins that community as a MEMBER.
async function joinDefaultCommunity(userId: Types.ObjectId) {
  const code = process.env.DEFAULT_COMMUNITY_CODE;
  if (!code || (await Membership.exists({ userId }))) return;
  const community = await Community.findOne({ code });
  if (!community) return;
  await Membership.updateOne({ communityId: community._id, userId }, { $setOnInsert: { role: 'MEMBER', status: 'ACTIVE' } }, { upsert: true });
}

router.get('/me/memberships', requireAuth, async (req, res, next) => { try { await joinDefaultCommunity(req.auth!.user._id); const memberships = await Membership.find({ userId: req.auth!.user._id, status: { $ne: 'REMOVED' } }).lean(); const communities = await Community.find({ _id: { $in: memberships.map((item) => item.communityId) } }).lean(); const byId = new Map(communities.map((community) => [String(community._id), community])); return res.json({ data: memberships.map((membership) => publicMembership(membership, byId.get(String(membership.communityId)))) }); } catch (error) { return next(error); } });

const inviteSchema = z.object({ type: z.enum(['EMAIL', 'CODE']), email: z.string().email().max(254).optional(), maxUses: z.number().int().min(1).max(1000).optional() }).strict();
router.post('/communities/:communityId/invites', requireCommunityRole('ADMIN'), async (req, res, next) => {
  try {
    const input = inviteSchema.parse(req.body);
    if (input.type === 'EMAIL' && !input.email) return invalid(res, 'Email invitations require an email address.');
    if (input.type === 'CODE' && input.email) return invalid(res, 'Code invitations cannot include an email address.');
    const raw = makeToken();
    const invite = await Invite.create({ communityId: String(req.params.communityId), type: input.type, email: input.email?.toLowerCase(), tokenHash: hashToken(raw), maxUses: input.type === 'EMAIL' ? 1 : (input.maxUses || 1), expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), createdBy: req.auth!.user._id });
    if (invite.type === 'EMAIL') { try { const url = `${process.env.WEB_BASE_URL || 'http://localhost:3000'}/join?token=${encodeURIComponent(raw)}`; await sendEmail({ to: invite.email!, subject: 'Join a NagarSathi community', text: `Redeem this invitation: ${url}`, html: `<p>You have been invited to join a NagarSathi community.</p><p><a href="${url}">Accept the invitation</a></p>` }); } catch (_) { await Invite.deleteOne({ _id: invite._id }); return res.status(503).json({ error: { code: 'EMAIL_UNAVAILABLE', message: 'The invitation email could not be sent. Please try again later.', requestId: req.id } }); } }
    return res.status(201).json({ data: { id: String(invite._id), type: invite.type, secret: raw, expiresAt: invite.expiresAt } });
  } catch (error) { return error instanceof z.ZodError ? invalid(res, 'Invitation is invalid.') : next(error); }
});

router.post('/invites/redeem', requireAuth, async (req, res, next) => {
  const parsed = tokenSchema.safeParse(req.body); if (!parsed.success) return invalid(res, 'Invitation token is invalid.');
  const session = await (await import('mongoose')).startSession();
  try {
    let result: any;
    await session.withTransaction(async () => {
      const invite = await Invite.findOne({ tokenHash: hashToken(parsed.data.token), expiresAt: { $gt: new Date() }, revokedAt: { $exists: false }, $expr: { $lt: ['$uses', '$maxUses'] } }).session(session);
      if (!invite) throw Object.assign(new Error('Invitation is invalid or expired.'), { code: 'INVALID_INVITE' });
      if (invite.type === 'EMAIL' && invite.email !== req.auth!.user.email) throw Object.assign(new Error('This invitation is for another verified email.'), { code: 'INVITE_EMAIL_MISMATCH' });
      const existing = await Membership.findOne({ communityId: invite.communityId, userId: req.auth!.user._id }).session(session);
      if (existing && existing.status !== 'REMOVED') { result = existing; return; }
      const membership = await Membership.findOneAndUpdate({ communityId: invite.communityId, userId: req.auth!.user._id }, { $set: { role: 'MEMBER', status: invite.type === 'EMAIL' ? 'ACTIVE' : 'PENDING' } }, { upsert: true, new: true, session });
      await Invite.updateOne({ _id: invite._id, uses: { $lt: invite.maxUses } }, { $inc: { uses: 1 } }, { session });
      await Community.updateOne({ _id: invite.communityId }, { $inc: { membershipVersion: 1 } }, { session });
      result = membership;
    });
    return res.status(201).json({ data: publicMembership(result) });
  } catch (error: any) { if (error.code === 'INVALID_INVITE' || error.code === 'INVITE_EMAIL_MISMATCH') return res.status(422).json({ error: { code: error.code, message: error.message, requestId: req.id } }); return next(error); } finally { await session.endSession(); }
});

router.get('/communities/:communityId/members', requireCommunityRole('ADMIN'), async (req, res, next) => { try { const memberships = await Membership.find({ communityId: req.params.communityId, status: { $ne: 'REMOVED' } }).lean(); const users = await User.find({ _id: { $in: memberships.map((item) => item.userId) } }).lean(); const byId = new Map(users.map((user) => [String(user._id), user])); return res.json({ data: memberships.map((membership) => ({ ...publicMembership(membership), user: publicUser(byId.get(String(membership.userId))!) })) }); } catch (error) { return next(error); } });

const membershipPatch = z.object({ role: z.enum(['MEMBER', 'STAFF', 'ADMIN']).optional(), status: z.enum(['ACTIVE', 'REMOVED']).optional() }).strict();
router.patch('/communities/:communityId/members/:userId', requireCommunityRole('ADMIN'), async (req, res, next) => {
  const input = membershipPatch.safeParse(req.body); if (!input.success || (!input.data.role && !input.data.status)) return invalid(res, 'Membership change is invalid.');
  const targetUserId = String(req.params.userId);
  if (!Types.ObjectId.isValid(targetUserId)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Membership not found.', requestId: req.id } });
  const session = await (await import('mongoose')).startSession();
  try {
    let updated: any;
    await session.withTransaction(async () => {
      const target = await Membership.findOne({ communityId: req.params.communityId, userId: targetUserId, status: { $ne: 'REMOVED' } }).session(session);
      if (!target) throw Object.assign(new Error('Membership not found.'), { code: 'NOT_FOUND' });
      const demotingAdmin = target.role === 'ADMIN' && (input.data.role && input.data.role !== 'ADMIN' || input.data.status === 'REMOVED');
      if (demotingAdmin) { const admins = await Membership.countDocuments({ communityId: req.params.communityId, role: 'ADMIN', status: 'ACTIVE' }).session(session); if (admins <= 1) throw Object.assign(new Error('The last administrator cannot be removed or demoted.'), { code: 'LAST_ADMIN' }); }
      if (String(target.userId) === String(req.auth!.user._id) && input.data.role && input.data.role !== 'ADMIN') { const admins = await Membership.countDocuments({ communityId: req.params.communityId, role: 'ADMIN', status: 'ACTIVE' }).session(session); if (target.role === 'ADMIN' && admins <= 1) throw Object.assign(new Error('The last administrator cannot be demoted.'), { code: 'LAST_ADMIN' }); }
      updated = await Membership.findOneAndUpdate({ _id: target._id }, { $set: { ...(input.data.role ? { role: input.data.role } : {}), ...(input.data.status ? { status: input.data.status } : {}) } }, { new: true, session });
      await Community.updateOne({ _id: req.params.communityId }, { $inc: { membershipVersion: 1 } }, { session });
      if (input.data.status === 'REMOVED') await Session.deleteMany({ userId: target.userId }, { session });
      if (target.role === 'STAFF' && (input.data.status === 'REMOVED' || (input.data.role && input.data.role !== 'STAFF'))) await handleStaffRemoval(String(req.params.communityId), target.userId, req.auth!.user._id, session);
    });
    return res.json({ data: publicMembership(updated) });
  } catch (error: any) { if (error.code === 'NOT_FOUND') return res.status(404).json({ error: { code: 'NOT_FOUND', message: error.message, requestId: req.id } }); if (error.code === 'LAST_ADMIN') return res.status(422).json({ error: { code: 'RULE_VIOLATION', message: error.message, requestId: req.id } }); return next(error); } finally { await session.endSession(); }
});

export default router;
