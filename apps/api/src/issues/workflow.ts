import { ClientSession, Types } from 'mongoose';
import { z } from 'zod';
import { Community, Event, Issue, Media, Membership, Notification } from '../models';

export const priorities = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'] as const;
export const reasonCodes = ['OUT_OF_SCOPE', 'NOT_ENOUGH_INFO', 'DUPLICATE', 'ABUSIVE', 'WITHDRAWN'] as const;
export const noPhotoReasons = ['EQUIPMENT_UNAVAILABLE', 'SAFETY_RISK', 'NOT_APPLICABLE', 'OTHER'] as const;
export const transitionSchema = z.object({
  action: z.enum(['accept', 'cancel', 'assign', 'set_priority', 'start', 'submit', 'return', 'verify', 'reopen', 'confirm']),
  version: z.number().int().positive(),
  priority: z.enum(priorities).optional(),
  assigneeId: z.string().optional(),
  reasonCode: z.enum(reasonCodes).optional(),
  canonicalId: z.string().optional(),
  note: z.string().trim().max(1000).optional(),
  afterMediaId: z.string().optional(),
  noPhotoReason: z.enum(noPhotoReasons).optional(),
  selfVerified: z.boolean().optional(),
  proofLocation: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracy: z.number().min(0).optional() }).strict().optional(),
  photoSource: z.enum(['CAMERA', 'UPLOAD']).optional()
}).strict();
export type TransitionInput = z.infer<typeof transitionSchema>;

export class WorkflowError extends Error { constructor(public code: string, message: string) { super(message); } }
const dueHours: Record<(typeof priorities)[number], number> = { URGENT: 24, HIGH: 72, MEDIUM: 24 * 7, LOW: 24 * 14 };
const transitions: Record<string, Record<string, string>> = {
  accept: { SUBMITTED: 'ACCEPTED' }, cancel: { SUBMITTED: 'CANCELLED', ACCEPTED: 'CANCELLED' }, assign: { ACCEPTED: 'ASSIGNED', ASSIGNED: 'ASSIGNED', IN_PROGRESS: 'ASSIGNED' }, start: { ASSIGNED: 'IN_PROGRESS' }, submit: { IN_PROGRESS: 'PENDING_VERIFICATION' }, return: { PENDING_VERIFICATION: 'IN_PROGRESS' }, verify: { PENDING_VERIFICATION: 'RESOLVED' }, reopen: { RESOLVED: 'ACCEPTED' }, confirm: { RESOLVED: 'RESOLVED' }
};
function dueDate(priority: (typeof priorities)[number], now = new Date()): Date { return new Date(now.getTime() + dueHours[priority] * 60 * 60 * 1000); }
function requireNote(input: TransitionInput, message: string) { if (!input.note || input.note.trim().length < 10) throw new WorkflowError('RULE_VIOLATION', message); }
function validId(value: string | undefined): value is string { return Boolean(value && Types.ObjectId.isValid(value)); }

export async function performTransition(args: { communityId: string; issueId: string; actorId: Types.ObjectId; actorRole: 'MEMBER' | 'STAFF' | 'ADMIN'; input: TransitionInput; session: ClientSession }) {
  const { communityId, issueId, actorId, actorRole, input, session } = args;
  if (!Types.ObjectId.isValid(issueId)) throw new WorkflowError('NOT_FOUND', 'Issue not found.');
  const issue = await Issue.findOne({ _id: issueId, communityId, version: input.version }).session(session);
  if (!issue) { const exists = await Issue.exists({ _id: issueId, communityId }).session(session); throw new WorkflowError(exists ? 'VERSION_CONFLICT' : 'NOT_FOUND', exists ? 'Reload and retry.' : 'Issue not found.'); }
  const isAdmin = actorRole === 'ADMIN'; const isReporter = String(issue.reporterId) === String(actorId); const isAssignee = String(issue.assigneeId || '') === String(actorId);
  const nextStatus = input.action === 'set_priority' ? issue.status : transitions[input.action]?.[issue.status];
  if (!nextStatus) throw new WorkflowError('RULE_VIOLATION', `Action ${input.action} is not allowed from ${issue.status}.`);
  if (input.action === 'accept') {
    if (!isAdmin || !input.priority) throw new WorkflowError('FORBIDDEN', 'Only an administrator can accept an issue and set its priority.');
  } else if (input.action === 'cancel') {
    if (!input.reasonCode) throw new WorkflowError('RULE_VIOLATION', 'A cancellation reason is required.');
    if (!isAdmin && !(isReporter && issue.status === 'SUBMITTED' && input.reasonCode === 'WITHDRAWN')) throw new WorkflowError('FORBIDDEN', 'You cannot cancel this issue.');
    if (input.reasonCode === 'DUPLICATE') {
      if (!validId(input.canonicalId)) throw new WorkflowError('RULE_VIOLATION', 'A canonical issue is required for duplicate cancellation.');
      const canonical = await Issue.findOne({ _id: input.canonicalId, communityId, visibility: 'COMMUNITY', status: { $ne: 'CANCELLED' } }).session(session); if (!canonical) throw new WorkflowError('RULE_VIOLATION', 'The canonical issue is not eligible.');
    }
  } else if (input.action === 'assign') {
    if (!isAdmin || !validId(input.assigneeId)) throw new WorkflowError('FORBIDDEN', 'Only an administrator can assign staff.');
    const staff = await Membership.findOne({ communityId, userId: input.assigneeId, role: 'STAFF', status: 'ACTIVE' }).session(session); if (!staff) throw new WorkflowError('RULE_VIOLATION', 'The assignee must be an active staff member of this community.');
    if (issue.assigneeId && String(issue.assigneeId) !== input.assigneeId) requireNote(input, 'Reassignment requires a note of at least 10 characters.');
    if (issue.status === 'IN_PROGRESS') requireNote(input, 'Reassignment from in-progress requires a note of at least 10 characters.');
  } else if (input.action === 'set_priority') {
    if (!isAdmin || !input.priority) throw new WorkflowError('FORBIDDEN', 'Only an administrator can change priority.');
    if (['CANCELLED', 'RESOLVED'].includes(issue.status)) throw new WorkflowError('RULE_VIOLATION', 'Priority cannot be changed for a closed issue.');
  } else if (input.action === 'start') {
    if (!isAdmin && !(actorRole === 'STAFF' && isAssignee)) throw new WorkflowError('FORBIDDEN', 'Only the assigned staff member or an administrator can start work.');
  } else if (input.action === 'submit') {
    if (!isAdmin && !(actorRole === 'STAFF' && isAssignee)) throw new WorkflowError('FORBIDDEN', 'Only the assigned staff member or an administrator can submit work.');
    if (process.env.STRICT_ROLES === 'true' && actorRole !== 'STAFF') throw new WorkflowError('FORBIDDEN', 'Only the assigned staff member can submit work.');
    requireNote(input, 'Completion requires a resolution note of at least 10 characters.');
    if ((input.afterMediaId && input.noPhotoReason) || (!input.afterMediaId && !input.noPhotoReason)) throw new WorkflowError('RULE_VIOLATION', 'Completion requires an AFTER image or an approved no-photo reason.');
    if (process.env.REQUIRE_COMPLETION_PROOF === 'true' && (!input.afterMediaId || !input.proofLocation || !input.photoSource)) throw new WorkflowError('RULE_VIOLATION', 'Completion requires an after photo and your current location.');
    if (input.afterMediaId) {
      if (!validId(input.afterMediaId)) throw new WorkflowError('RULE_VIOLATION', 'AFTER image is invalid.');
      const media = await Media.findOne({ _id: input.afterMediaId, communityId, uploaderId: actorId, kind: 'AFTER', issueId: { $exists: false } }).session(session); if (!media) throw new WorkflowError('RULE_VIOLATION', 'AFTER image is not owned by the submitter or is already attached.');
    }
  } else if (input.action === 'return') {
    if (!isAdmin) throw new WorkflowError('FORBIDDEN', 'Only an administrator can return work for correction.');
    requireNote(input, 'Returning work requires an explanation of at least 10 characters.');
  } else if (input.action === 'verify') {
    if (!isAdmin) throw new WorkflowError('FORBIDDEN', 'Only an administrator can verify work.');
    if (input.selfVerified && String(issue.resolution?.submittedBy || '') !== String(actorId)) throw new WorkflowError('RULE_VIOLATION', 'Self-verification is only allowed when the administrator submitted the work.');
  } else if (input.action === 'reopen') {
    const resolvedAt = issue.resolvedAt?.getTime(); if (!resolvedAt) throw new WorkflowError('RULE_VIOLATION', 'This issue has no resolution timestamp.');
    const age = Date.now() - resolvedAt; if (!isAdmin && !(isReporter && age <= 7 * 24 * 60 * 60 * 1000)) throw new WorkflowError('FORBIDDEN', 'Only the reporter within seven days or an administrator within retention can reopen this issue.');
    if (isAdmin && age > Number(process.env.ISSUE_RETENTION_DAYS || 365) * 24 * 60 * 60 * 1000) throw new WorkflowError('RULE_VIOLATION', 'The issue is outside the retention period.');
    if (!input.note || input.note.trim().length < 1) throw new WorkflowError('RULE_VIOLATION', 'A reopening note is required.');
  } else if (input.action === 'confirm') {
    if (!isReporter || issue.status !== 'RESOLVED') throw new WorkflowError('FORBIDDEN', 'Only the reporter can confirm a resolved issue.');
    if (issue.reporterConfirmedAt) throw new WorkflowError('RULE_VIOLATION', 'This resolution has already been confirmed.');
  }
  const now = new Date(); const set: Record<string, unknown> = { status: nextStatus, updatedAt: now }; const unset: Record<string, 1> = {};
  if (input.action === 'accept') { set.priority = input.priority; set.dueAt = dueDate(input.priority!, now); }
  if (input.action === 'set_priority') { set.priority = input.priority; if (['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'].includes(issue.status)) set.dueAt = dueDate(input.priority!, now); }
  if (input.action === 'assign') { set.assigneeId = new Types.ObjectId(input.assigneeId!); if (input.priority) { set.priority = input.priority; set.dueAt = dueDate(input.priority, now); } }
  if (input.action === 'submit') { set.resolution = { note: input.note, afterMediaId: input.afterMediaId ? new Types.ObjectId(input.afterMediaId) : undefined, noPhotoReason: input.noPhotoReason, submittedBy: actorId, selfVerified: false, proofLocation: input.proofLocation, photoSource: input.photoSource }; }
  if (input.action === 'verify') { set.resolvedAt = now; set['resolution.verifiedBy'] = actorId; set['resolution.selfVerified'] = Boolean(input.selfVerified); }
  if (input.action === 'confirm') set.reporterConfirmedAt = now;
  if (input.action === 'cancel') set.cancel = { reasonCode: input.reasonCode, canonicalId: input.canonicalId ? new Types.ObjectId(input.canonicalId) : undefined };
  if (input.action === 'reopen') { set.dueAt = dueDate(issue.priority || 'MEDIUM', now); set.reopenCount = (issue.reopenCount || 0) + 1; unset.assigneeId = 1; unset.resolvedAt = 1; unset.reporterConfirmedAt = 1; unset['resolution.verifiedBy'] = 1; set['resolution.selfVerified'] = false; }
  const updated = await Issue.findOneAndUpdate({ _id: issue._id, communityId, version: input.version }, { $set: set, $unset: unset, $inc: { version: 1 } }, { new: true, session }); if (!updated) throw new WorkflowError('VERSION_CONFLICT', 'Reload and retry.');
  if (input.action === 'submit' && input.afterMediaId) { const attached = await Media.updateOne({ _id: input.afterMediaId, communityId, uploaderId: actorId, issueId: { $exists: false } }, { $set: { issueId: issue._id } }, { session }); if (attached.modifiedCount !== 1) throw new WorkflowError('RULE_VIOLATION', 'AFTER image could not be attached.'); }
  const event = (await Event.create([{ communityId, issueId: issue._id, actorId, type: `TRANSITION_${input.action.toUpperCase()}`, from: issue.status, to: nextStatus, targetId: input.assigneeId ? new Types.ObjectId(input.assigneeId) : undefined, note: input.note, meta: { reasonCode: input.reasonCode, priority: input.priority, noPhotoReason: input.noPhotoReason, selfVerified: input.selfVerified } }], { session }))[0];
  const admins = await Membership.find({ communityId, role: 'ADMIN', status: 'ACTIVE' }).session(session).lean(); const recipientIds = new Set<string>([String(issue.reporterId), ...admins.map((admin) => String(admin.userId))]); if (issue.assigneeId) recipientIds.add(String(issue.assigneeId)); if (input.assigneeId) recipientIds.add(input.assigneeId); await Notification.insertMany([...recipientIds].map((userId) => ({ communityId, userId: new Types.ObjectId(userId), issueId: issue._id, eventId: event._id, type: `ISSUE_${input.action.toUpperCase()}` })), { session });
  return updated;
}

export async function handleStaffRemoval(communityId: string, staffId: Types.ObjectId, actorId: Types.ObjectId, session: ClientSession) {
  const issues = await Issue.find({ communityId, assigneeId: staffId, status: { $in: ['ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION'] } }).session(session);
  for (const issue of issues) {
    const requeue = issue.status !== 'PENDING_VERIFICATION'; const from = issue.status; const to = requeue ? 'ACCEPTED' : 'PENDING_VERIFICATION';
    const updated = await Issue.findOneAndUpdate({ _id: issue._id, communityId, assigneeId: staffId, status: from }, { $set: { status: to, updatedAt: new Date() }, $unset: { assigneeId: 1 }, $inc: { version: 1 } }, { new: true, session });
    if (!updated) throw new WorkflowError('VERSION_CONFLICT', 'Issue changed while staff access was being removed.');
    const event = (await Event.create([{ communityId, issueId: issue._id, actorId, type: 'STAFF_REMOVED_UNASSIGNED', from, to, note: 'The assigned staff member no longer has an active staff membership.' }], { session }))[0];
    const recipients = new Set<string>([String(issue.reporterId)]); const admins = await Membership.find({ communityId, role: 'ADMIN', status: 'ACTIVE' }).session(session).lean(); admins.forEach((admin) => recipients.add(String(admin.userId)));
    await Notification.insertMany([...recipients].map((userId) => ({ communityId, userId: new Types.ObjectId(userId), issueId: issue._id, eventId: event._id, type: 'STAFF_REMOVED_UNASSIGNED' })), { session });
  }
}
