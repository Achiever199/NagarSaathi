import { Router, type Router as ExpressRouter } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { Types, startSession } from 'mongoose';
import { z } from 'zod';
import { Comment, Community, Counter, Event, Issue, Media, Membership, Notification, User } from '../models';
import { requireAuth, requireCommunityRole } from '../auth/middleware';
import { makeToken } from '../auth/security';
import { performTransition, transitionSchema, WorkflowError } from './workflow';

const router: ExpressRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 3 * 1024 * 1024, files: 1 } });
const uploadImage = (req: any, res: any, next: any) => upload.single('file')(req, res, (error: any) => { if (error?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Images must be 3 MB or smaller.', requestId: req.id } }); return error ? next(error) : next(); });
const categories = ['GARBAGE', 'ROADS_PATHS', 'LIGHTING_ELECTRICAL', 'WATER', 'DRAINAGE', 'PROPERTY_DAMAGE', 'SANITATION', 'OTHER'] as const;
const issueSchema = z.object({
  clientRequestId: z.string().trim().min(8).max(120), title: z.string().trim().min(5).max(100), description: z.string().trim().min(10).max(2000),
  categoryKey: z.enum(categories), zoneId: z.string().trim().min(1).max(100), placeType: z.enum(['COMMON_AREA', 'PRIVATE_PREMISES']), severity: z.enum(['NORMAL', 'HAZARD']),
  visibility: z.enum(['COMMUNITY', 'ADMIN_ONLY']).optional(), hideReporterName: z.boolean().default(false),
  location: z.object({ lat: z.number().finite().min(-90).max(90), lng: z.number().finite().min(-180).max(180), accuracyM: z.number().min(0).optional(), address: z.object({ formattedAddress: z.string().trim().min(1).max(500), houseNumber: z.string().max(120).optional(), street: z.string().max(160).optional(), landmark: z.string().max(160).optional(), locality: z.string().max(160).optional(), subLocality: z.string().max(160).optional(), village: z.string().max(160).optional(), city: z.string().max(160).optional(), district: z.string().max(160).optional(), state: z.string().max(160).optional(), stateCode: z.string().max(10).optional(), postalCode: z.string().max(20).optional(), country: z.string().max(100).optional(), countryCode: z.string().max(4).optional(), latitude: z.number().finite().min(-90).max(90).optional(), longitude: z.number().finite().min(-180).max(180).optional(), provider: z.string().max(40).optional(), accuracy: z.string().max(80).optional() }).optional() }).optional(), locationNote: z.string().trim().max(200).optional(), mediaIds: z.array(z.string()).max(2).default([])
}).strict();
const listSchema = z.object({ status: z.enum(['SUBMITTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED', 'CANCELLED']).optional(), categoryKey: z.enum(categories).optional(), zoneId: z.string().optional(), mine: z.enum(['true', 'false']).optional(), assignedToMe: z.enum(['true', 'false']).optional(), overdue: z.enum(['true', 'false']).optional(), cursor: z.string().optional() }).strict();
const openStatuses = ['SUBMITTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION'];
const bad = (res: any, message = 'Invalid request.') => res.status(400).json({ error: { code: 'VALIDATION', message, requestId: res.req.id } });
const notFound = (res: any) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Issue resource not found.', requestId: res.req.id } });
const conflict = (res: any, message: string) => res.status(409).json({ error: { code: 'ALREADY_EXISTS', message, requestId: res.req.id } });
const issueId = (value: string) => Types.ObjectId.isValid(value);
function hashContent(input: unknown): string { return createHash('sha256').update(JSON.stringify(input)).digest('hex'); }
function cursorEncode(issue: any): string { return Buffer.from(JSON.stringify({ createdAt: issue.createdAt, id: String(issue._id) })).toString('base64url'); }
function cursorDecode(value?: string): { createdAt: Date; id: Types.ObjectId } | undefined { if (!value) return undefined; try { const decoded = JSON.parse(Buffer.from(value, 'base64url').toString()); if (!decoded.createdAt || !Types.ObjectId.isValid(decoded.id)) return undefined; return { createdAt: new Date(decoded.createdAt), id: new Types.ObjectId(decoded.id) }; } catch (_) { return undefined; } }
function canAccess(issue: any, req: any): boolean { return req.communityMembership.role === 'ADMIN' || String(issue.reporterId) === String(req.auth.user._id) || String(issue.assigneeId || '') === String(req.auth.user._id) || issue.visibility === 'COMMUNITY'; }
function reporterView(issue: any, reporter: any, req: any) { const ownOrAdmin = req.communityMembership.role === 'ADMIN' || String(issue.reporterId) === String(req.auth.user._id); if (issue.hideReporterName && !ownOrAdmin) return { name: 'Reporter' }; return { id: String(reporter._id), name: reporter.name }; }
function eventActorView(issue: any, actor: any, req: any) { const hiddenReporter = issue.hideReporterName && String(issue.reporterId) === String(actor._id) && req.communityMembership.role !== 'ADMIN' && String(issue.reporterId) !== String(req.auth.user._id); return hiddenReporter ? { name: 'Reporter' } : { id: String(actor._id), name: actor.name }; }
function commentActorView(issue: any, actor: any, req: any) { const hiddenReporter = issue.hideReporterName && String(issue.reporterId) === String(actor._id) && req.communityMembership.role !== 'ADMIN' && String(issue.reporterId) !== String(req.auth.user._id); return hiddenReporter ? { name: 'Reporter' } : { id: String(actor._id), name: actor.name }; }
function allowedActions(issue: any, req: any): string[] {
  const role = req.communityMembership.role; const userId = String(req.auth.user._id); const isAdmin = role === 'ADMIN'; const isReporter = String(issue.reporterId) === userId; const isAssignee = String(issue.assigneeId || '') === userId; const actions: string[] = [];
  if (isAdmin && issue.status === 'SUBMITTED') actions.push('accept');
  if (isAdmin && ['SUBMITTED', 'ACCEPTED'].includes(issue.status)) actions.push('cancel');
  if (isReporter && issue.status === 'SUBMITTED') actions.push('cancel');
  if (isAdmin && ['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'].includes(issue.status)) actions.push('assign', 'set_priority');
  if ((isAdmin || (role === 'STAFF' && isAssignee)) && issue.status === 'ASSIGNED') actions.push('start');
  if ((isAdmin || (role === 'STAFF' && isAssignee)) && issue.status === 'IN_PROGRESS') actions.push('submit');
  if (isAdmin && issue.status === 'PENDING_VERIFICATION') actions.push('verify', 'return');
  if (isReporter && issue.status === 'RESOLVED' && !issue.reporterConfirmedAt) actions.push('confirm');
  if (issue.status === 'RESOLVED' && issue.resolvedAt) { const age = Date.now() - new Date(issue.resolvedAt).getTime(); const reporterWindow = isReporter && age <= 7 * 24 * 60 * 60 * 1000; const adminWindow = isAdmin && age <= Number(process.env.ISSUE_RETENTION_DAYS || 365) * 24 * 60 * 60 * 1000; if (reporterWindow || adminWindow) actions.push('reopen'); }
  return [...new Set(actions)];
}
function summary(issue: any, reporter: any, req: any) { return { id: String(issue._id), ref: issue.ref, title: issue.title, categoryKey: issue.categoryKey, zoneId: issue.zoneId, placeType: issue.placeType, severity: issue.severity, priority: issue.priority, status: issue.status, visibility: issue.visibility, hideReporterName: issue.hideReporterName, reporter: reporterView(issue, reporter, req), dueAt: issue.dueAt, createdAt: issue.createdAt, updatedAt: issue.updatedAt }; }
function summaryWithEngagement(issue: any, reporter: any, req: any) { return { ...summary(issue, reporter, req), confirmationCount: Array.isArray(issue.confirmedBy) ? issue.confirmedBy.length : 0, confirmedByMe: Array.isArray(issue.confirmedBy) && issue.confirmedBy.some((id: any) => String(id) === String(req.auth.user._id)), canConfirm: issue.visibility === 'COMMUNITY' && issue.status !== 'CANCELLED' && String(issue.reporterId) !== String(req.auth.user._id) }; }
async function serializeIssue(issue: any, req: any, full = false) {
  const reporter = await User.findById(issue.reporterId).lean(); if (!reporter) throw new Error('Reporter not found');
  const base = summaryWithEngagement(issue, reporter, req);
  if (!full) return base;
  const events: any[] = await Event.find({ communityId: issue.communityId, issueId: issue._id }).sort({ createdAt: 1, _id: 1 }).lean();
  const actors = await User.find({ _id: { $in: events.map((event) => event.actorId) } }).lean(); const actorById = new Map(actors.map((actor) => [String(actor._id), actor]));
  const canSeeLocation = req.communityMembership.role === 'ADMIN' || String(issue.reporterId) === String(req.auth.user._id) || String(issue.assigneeId || '') === String(req.auth.user._id);
  return { ...base, description: issue.description, hideReporterName: issue.hideReporterName, version: issue.version, reopenCount: issue.reopenCount, allowedActions: allowedActions(issue, req), ...(canSeeLocation ? { location: issue.location, locationNote: issue.locationNote } : {}), resolution: issue.resolution ? { note: issue.resolution.note, noPhotoReason: issue.resolution.noPhotoReason, selfVerified: issue.resolution.selfVerified, afterMediaId: issue.resolution.afterMediaId ? String(issue.resolution.afterMediaId) : undefined, photoSource: issue.resolution.photoSource, proofLocation: canSeeLocation && issue.resolution.proofLocation?.lat != null ? issue.resolution.proofLocation : undefined } : undefined, resolvedAt: issue.resolvedAt, reporterConfirmedAt: issue.reporterConfirmedAt, media: await Media.find({ issueId: issue._id }).select('_id kind contentType bytes createdAt').lean().then((items) => items.map((item) => ({ id: String(item._id), kind: item.kind, contentType: item.contentType, bytes: item.bytes, url: `/api/v1/communities/${issue.communityId}/media/${item._id}` }))), events: events.map((event) => ({ id: String(event._id), type: event.type, from: event.from, to: event.to, actor: eventActorView(issue, actorById.get(String(event.actorId)), req), note: event.note, targetId: event.targetId ? String(event.targetId) : undefined, createdAt: event.createdAt })) };
}

router.get('/communities/:communityId', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => { try { const community = await Community.findById(req.params.communityId).lean(); if (!community) return notFound(res); return res.json({ data: { id: String(community._id), name: community.name, code: community.code, zones: community.zones, categories: community.categories, serviceArea: community.serviceArea, role: req.communityMembership!.role } }); } catch (error) { return next(error); } });

router.post('/communities/:communityId/media', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), uploadImage, async (req, res, next) => {
  try {
    if (!req.file) return bad(res, 'An image is required.');
    const kind = req.body.kind || 'BEFORE'; if (kind !== 'BEFORE' && kind !== 'AFTER') return res.status(422).json({ error: { code: 'RULE_VIOLATION', message: 'Photograph kind must be BEFORE or AFTER.', requestId: req.id } });
    const metadata = await sharp(req.file.buffer).metadata(); if (!metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format)) return res.status(415).json({ error: { code: 'BAD_TYPE', message: 'Only JPEG, PNG, and WebP images are accepted.', requestId: req.id } });
    const data = await sharp(req.file.buffer).rotate().jpeg({ quality: 85, mozjpeg: true }).toBuffer();
    const media = await Media.create({ communityId: String(req.params.communityId), uploaderId: req.auth!.user._id, kind, contentType: 'image/jpeg', bytes: data.length, data, assetId: makeToken() });
    return res.status(201).json({ data: { id: String(media._id), kind: media.kind, contentType: media.contentType, bytes: media.bytes } });
  } catch (error: any) { if (error?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: { code: 'TOO_LARGE', message: 'Images must be 3 MB or smaller.', requestId: req.id } }); return next(error); }
});

router.get('/communities/:communityId/media/:mediaId', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  try { if (!issueId(String(req.params.mediaId))) return notFound(res); const media = await Media.findOne({ _id: req.params.mediaId, communityId: req.params.communityId }).lean(); if (!media) return notFound(res); if (!media.issueId) { if (String(media.uploaderId) !== String(req.auth!.user._id)) return notFound(res); } else { const issue = await Issue.findOne({ _id: media.issueId, communityId: req.params.communityId }).lean(); if (!issue || !canAccess(issue, req)) return notFound(res); } res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', media.contentType); // lean() returns a BSON Binary, which res.send would turn into JSON text instead of image bytes.
    const bytes: any = media.data; return res.send(Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer)); } catch (error) { return next(error); }
});

router.get('/communities/:communityId/issues/similar', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => { try { const input = z.object({ zoneId: z.string().min(1), categoryKey: z.enum(categories) }).safeParse(req.query); if (!input.success) return bad(res, 'Zone and category are required.'); const issues = await Issue.find({ communityId: String(req.params.communityId), zoneId: input.data.zoneId, categoryKey: input.data.categoryKey, visibility: 'COMMUNITY', status: { $in: openStatuses as any } } as any).sort({ createdAt: -1, _id: -1 }).limit(5).lean(); const users = await User.find({ _id: { $in: issues.map((issue) => issue.reporterId) } }).lean(); const byId = new Map(users.map((user) => [String(user._id), user])); return res.json({ data: issues.map((issue) => summaryWithEngagement(issue, byId.get(String(issue.reporterId)), req)) }); } catch (error) { return next(error); } });

router.get('/communities/:communityId/activity', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  try {
    const input = z.object({ status: z.enum(['SUBMITTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED']).optional(), categoryKey: z.enum(categories).optional(), zoneId: z.string().trim().max(100).optional(), cursor: z.string().optional() }).strict().parse(req.query);
    const filter: any = { communityId: req.params.communityId, visibility: 'COMMUNITY', status: input.status || { $ne: 'CANCELLED' } };
    if (input.categoryKey) filter.categoryKey = input.categoryKey;
    if (input.zoneId) filter.zoneId = input.zoneId;
    if (input.cursor) { try { const decoded = JSON.parse(Buffer.from(input.cursor, 'base64url').toString()); if (!decoded.updatedAt || !issueId(decoded.id)) return bad(res, 'Cursor is invalid.'); filter.$or = [{ updatedAt: { $lt: new Date(decoded.updatedAt) } }, { updatedAt: new Date(decoded.updatedAt), _id: { $lt: decoded.id } }]; } catch (_) { return bad(res, 'Cursor is invalid.'); } }
    const items = await Issue.find(filter).sort({ updatedAt: -1, _id: -1 }).limit(21).lean(); const page = items.slice(0, 20); const users = await User.find({ _id: { $in: page.map((item) => item.reporterId) } }).lean(); const byId = new Map(users.map((user) => [String(user._id), user]));
    return res.json({ data: page.map((item) => summaryWithEngagement(item, byId.get(String(item.reporterId)), req)), nextCursor: items.length > 20 ? Buffer.from(JSON.stringify({ updatedAt: page[page.length - 1].updatedAt, id: String(page[page.length - 1]._id) })).toString('base64url') : undefined });
  } catch (error) { return error instanceof z.ZodError ? bad(res, 'Activity filters are invalid.') : next(error); }
});

router.post('/communities/:communityId/issues', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  if (process.env.STRICT_ROLES === 'true') {
    if (req.communityMembership!.role !== 'MEMBER') return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Only residents can report issues.', requestId: req.id } });
    if (!req.body?.mediaIds?.length) return res.status(422).json({ error: { code: 'RULE_VIOLATION', message: 'A photo of the problem is required.', requestId: req.id } });
  }
  const parsed = issueSchema.safeParse(req.body); if (!parsed.success) return bad(res, parsed.error.issues.some((issue) => issue.path[0] === 'location') ? 'GPS coordinates are invalid.' : 'Issue fields are invalid.'); const input = parsed.data; const visibility = input.placeType === 'PRIVATE_PREMISES' ? 'ADMIN_ONLY' : (input.visibility || 'COMMUNITY');
  const content = { title: input.title, description: input.description, categoryKey: input.categoryKey, zoneId: input.zoneId, placeType: input.placeType, severity: input.severity, visibility, hideReporterName: input.hideReporterName, location: input.location, locationNote: input.locationNote, mediaIds: input.mediaIds };
  const contentHash = hashContent(content); const existing = await Issue.findOne({ communityId: req.params.communityId, reporterId: req.auth!.user._id, clientRequestId: input.clientRequestId }).lean(); if (existing) { if (existing.contentHash !== contentHash) return conflict(res, 'This clientRequestId was already used for different issue content.'); return res.status(200).json({ data: await serializeIssue(existing, req, true) }); }
  const community = await Community.findById(req.params.communityId).lean(); if (!community) return notFound(res); if (!community.categories.some((category) => category.key === input.categoryKey) || !community.zones.some((zone) => zone.id === input.zoneId)) return res.status(422).json({ error: { code: 'RULE_VIOLATION', message: 'Category or zone is not configured for this community.', requestId: req.id } });
  const area = community.serviceArea; const minLat = area?.minLat; const maxLat = area?.maxLat; const minLng = area?.minLng; const maxLng = area?.maxLng;
  if (input.location && typeof minLat === 'number' && typeof maxLat === 'number' && typeof minLng === 'number' && typeof maxLng === 'number' && (input.location.lat < minLat || input.location.lat > maxLat || input.location.lng < minLng || input.location.lng > maxLng)) return res.status(422).json({ error: { code: 'LOCATION_OUTSIDE_COMMUNITY', message: 'The selected location is outside this community service area. Choose a location within the community or continue without an exact location.', requestId: req.id } });
  if (new Set(input.mediaIds).size !== input.mediaIds.length || input.mediaIds.some((id) => !issueId(id))) return res.status(422).json({ error: { code: 'RULE_VIOLATION', message: 'Media attachments are invalid.', requestId: req.id } });
  const session = await startSession();
  try {
    let created: any;
    await session.withTransaction(async () => {
      const media = await Media.find({ _id: { $in: input.mediaIds }, communityId: req.params.communityId, uploaderId: req.auth!.user._id, kind: 'BEFORE', issueId: { $exists: false } }).session(session);
      if (media.length !== input.mediaIds.length) throw Object.assign(new Error('One or more media files cannot be attached.'), { code: 'BAD_MEDIA' });
      const counter = await Counter.findOneAndUpdate({ _id: community._id }, { $inc: { issueSeq: 1 } }, { upsert: true, new: true, session });
      const issue = (await Issue.create([{ communityId: community._id, ref: `NS-${counter.issueSeq}`, reporterId: req.auth!.user._id, clientRequestId: input.clientRequestId, contentHash, ...content, visibility, status: 'SUBMITTED' }], { session }))[0];
      const event = (await Event.create([{ communityId: community._id, issueId: issue._id, actorId: req.auth!.user._id, type: 'CREATED' }], { session }))[0];
      if (input.mediaIds.length) await Media.updateMany({ _id: { $in: input.mediaIds }, issueId: { $exists: false } }, { $set: { issueId: issue._id } }, { session });
      const admins = await Membership.find({ communityId: community._id, role: 'ADMIN', status: 'ACTIVE' }).session(session).lean(); if (admins.length) await Notification.insertMany(admins.map((admin) => ({ communityId: community._id, userId: admin.userId, issueId: issue._id, eventId: event._id, type: 'NEW_REPORT' })), { session });
      created = issue;
    });
    return res.status(201).json({ data: await serializeIssue(created, req, true) });
  } catch (error: any) { if (error.code === 'BAD_MEDIA') return res.status(422).json({ error: { code: 'RULE_VIOLATION', message: error.message, requestId: req.id } }); if (error?.code === 11000) return conflict(res, 'This issue was submitted concurrently. Retry with the same clientRequestId.'); return next(error); } finally { await session.endSession(); }
});

router.post('/communities/:communityId/issues/:issueId/transitions', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  const parsed = transitionSchema.safeParse(req.body); if (!parsed.success) return bad(res, 'Transition fields are invalid.'); const session = await startSession();
  try { let updated: any; await session.withTransaction(async () => { updated = await performTransition({ communityId: String(req.params.communityId), issueId: String(req.params.issueId), actorId: req.auth!.user._id, actorRole: req.communityMembership!.role, input: parsed.data, session }); }); return res.json({ data: await serializeIssue(updated, req, true) }); } catch (error: any) { if (error instanceof WorkflowError) { const status = error.code === 'NOT_FOUND' ? 404 : error.code === 'FORBIDDEN' ? 403 : error.code === 'VERSION_CONFLICT' ? 409 : 422; return res.status(status).json({ error: { code: error.code, message: error.message, requestId: req.id } }); } return next(error); } finally { await session.endSession(); }
});

router.get('/communities/:communityId/issues', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  try { const input = listSchema.parse(req.query); const access = req.communityMembership!.role === 'ADMIN' ? {} : { $or: [{ visibility: 'COMMUNITY' }, { reporterId: req.auth!.user._id }, { assigneeId: req.auth!.user._id }] }; const and: any[] = [{ communityId: req.params.communityId }, access]; if (input.status) and.push({ status: input.status }); if (input.categoryKey) and.push({ categoryKey: input.categoryKey }); if (input.zoneId) and.push({ zoneId: input.zoneId }); if (input.mine === 'true') and.push({ reporterId: req.auth!.user._id }); if (input.assignedToMe === 'true') and.push({ assigneeId: req.auth!.user._id }); if (input.overdue === 'true') and.push({ dueAt: { $lt: new Date() }, status: { $in: openStatuses } }); const cursor = cursorDecode(input.cursor); if (input.cursor && !cursor) return bad(res, 'Cursor is invalid.'); if (cursor) and.push({ $or: [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor.id } }] }); const issues = await Issue.find({ $and: and }).sort({ createdAt: -1, _id: -1 }).limit(21).lean(); const page = issues.slice(0, 20); const users = await User.find({ _id: { $in: page.map((issue) => issue.reporterId) } }).lean(); const byId = new Map(users.map((user) => [String(user._id), user])); return res.json({ data: page.map((issue) => summary(issue, byId.get(String(issue.reporterId)), req)), nextCursor: issues.length > 20 ? cursorEncode(page[page.length - 1]) : undefined }); } catch (error) { return error instanceof z.ZodError ? bad(res, 'Issue filters are invalid.') : next(error); }
});

router.get('/communities/:communityId/issues/:issueId', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => { try { if (!issueId(String(req.params.issueId))) return notFound(res); const issue = await Issue.findOne({ _id: req.params.issueId, communityId: req.params.communityId }).lean(); if (!issue || !canAccess(issue, req)) return notFound(res); return res.json({ data: await serializeIssue(issue, req, true) }); } catch (error) { return next(error); } });

router.get('/communities/:communityId/issues/:issueId/comments', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  try { const issue = await Issue.findOne({ _id: req.params.issueId, communityId: req.params.communityId }).lean(); if (!issue || !canAccess(issue, req)) return notFound(res); const comments: any[] = await Comment.find({ issueId: issue._id, communityId: req.params.communityId }).sort({ createdAt: 1 }).lean(); const users = await User.find({ _id: { $in: comments.map((comment) => comment.authorId) } }).lean(); const byId = new Map(users.map((user) => [String(user._id), user])); return res.json({ data: comments.map((comment) => comment.hiddenAt ? { id: String(comment._id), hidden: true, body: 'This comment was hidden by an administrator.', createdAt: comment.createdAt } : { id: String(comment._id), body: comment.body, author: commentActorView(issue, byId.get(String(comment.authorId)), req), createdAt: comment.createdAt }) }); } catch (error) { return next(error); }
});

router.post('/communities/:communityId/issues/:issueId/comments', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  try { const parsed = z.object({ body: z.string().trim().min(1).max(1000) }).strict().safeParse(req.body); if (!parsed.success) return bad(res, 'Comment must be between 1 and 1000 characters.'); const issue = await Issue.findOne({ _id: String(req.params.issueId), communityId: String(req.params.communityId) }).lean(); if (!issue || !canAccess(issue, req)) return notFound(res); const comment: any = await Comment.create({ communityId: String(req.params.communityId), issueId: issue._id, authorId: req.auth!.user._id, body: parsed.data.body }); const event: any = await Event.create({ communityId: issue.communityId, issueId: issue._id, actorId: req.auth!.user._id, type: 'COMMENT_CREATED' }); const recipients = new Set<string>([String(issue.reporterId), ...(await Membership.find({ communityId: issue.communityId, status: 'ACTIVE', role: 'ADMIN' }).lean()).map((membership) => String(membership.userId))]); if (issue.assigneeId) recipients.add(String(issue.assigneeId)); recipients.delete(String(req.auth!.user._id)); if (recipients.size) await Notification.insertMany([...recipients].map((userId) => ({ communityId: issue.communityId, issueId: issue._id, eventId: event._id, userId: new Types.ObjectId(userId), type: 'COMMENT_CREATED' }))); return res.status(201).json({ data: { id: String(comment._id), body: comment.body, author: { id: String(req.auth!.user._id), name: req.auth!.user.name }, createdAt: comment.createdAt } }); } catch (error) { return next(error); }
});

router.patch('/communities/:communityId/issues/:issueId/comments/:commentId', requireCommunityRole('ADMIN'), async (req, res, next) => {
  try { const comment = await Comment.findOneAndUpdate({ _id: req.params.commentId, issueId: req.params.issueId, communityId: req.params.communityId }, { $set: { hiddenAt: new Date(), hiddenBy: req.auth!.user._id } }, { new: true }); if (!comment) return notFound(res); return res.json({ data: { id: String(comment._id), hidden: true } }); } catch (error) { return next(error); }
});

router.post('/communities/:communityId/issues/:issueId/support', requireCommunityRole('MEMBER', 'STAFF', 'ADMIN'), async (req, res, next) => {
  try { const parsed = z.object({ confirmed: z.boolean().optional() }).strict().safeParse(req.body || {}); if (!parsed.success) return bad(res, 'Confirmation request is invalid.'); const issue = await Issue.findOne({ _id: req.params.issueId, communityId: req.params.communityId }).lean(); if (!issue || issue.visibility !== 'COMMUNITY' || issue.status === 'CANCELLED' || String(issue.reporterId) === String(req.auth!.user._id)) return notFound(res); const hasConfirmed = issue.confirmedBy.some((id: any) => String(id) === String(req.auth!.user._id)); const confirmed = parsed.data.confirmed ?? !hasConfirmed; const update = confirmed ? { $addToSet: { confirmedBy: req.auth!.user._id } } : { $pull: { confirmedBy: req.auth!.user._id } }; await Issue.updateOne({ _id: issue._id, communityId: issue.communityId }, update); const current = await Issue.findById(issue._id).select('confirmedBy').lean(); return res.json({ data: { confirmed, count: current?.confirmedBy.length || 0 } }); } catch (error) { return next(error); }
});

router.get('/notifications', requireAuth, async (req, res, next) => { try { const memberships = await Membership.find({ userId: req.auth!.user._id, status: 'ACTIVE' }).select('communityId').lean(); const communityIds = memberships.map((membership) => membership.communityId); const notifications: any[] = await Notification.find({ userId: req.auth!.user._id, communityId: { $in: communityIds } }).sort({ createdAt: -1 }).limit(50).lean(); const issues = await Issue.find({ _id: { $in: notifications.map((notification) => notification.issueId) }, communityId: { $in: communityIds } }).lean(); const byId = new Map(issues.map((issue) => [String(issue._id), issue])); const visible = notifications.flatMap((notification) => { const issue = byId.get(String(notification.issueId)); if (!issue) return []; return [{ id: String(notification._id), communityId: String(notification.communityId), type: notification.type, issueId: String(notification.issueId), issueRef: issue.ref, readAt: notification.readAt, createdAt: notification.createdAt }]; }); return res.json({ data: visible }); } catch (error) { return next(error); } });
router.patch('/notifications/:notificationId/read', requireAuth, async (req, res, next) => { try { const notification = await Notification.findOneAndUpdate({ _id: req.params.notificationId, userId: req.auth!.user._id }, { $set: { readAt: new Date() } }, { new: true }).lean(); if (!notification) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Notification not found.', requestId: req.id } }); return res.json({ data: { id: String(notification._id), readAt: notification.readAt } }); } catch (error) { return next(error); } });
router.patch('/notifications/read-all', requireAuth, async (req, res, next) => { try { await Notification.updateMany({ userId: req.auth!.user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } }); return res.status(204).send(); } catch (error) { return next(error); } });

export async function cleanupUnattachedMedia() { await Media.deleteMany({ issueId: { $exists: false }, createdAt: { $lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } }); }
export default router;
