import { Router, type Router as ExpressRouter } from 'express';
import { createHash, randomInt } from 'node:crypto';
import mongoose, { Schema } from 'mongoose';
import { requireAuth, requireCommunityRole } from './auth/middleware';
import { sendEmail } from './auth/email';
import { Issue, Membership, User } from './models';

const Contact = mongoose.model('Contact', new Schema({ userId: { type: Schema.Types.ObjectId, unique: true }, phone: String, verified: Boolean, codeHash: String, expiresAt: Date, tries: Number }));
const Rating = mongoose.model('Rating', new Schema({ communityId: String, issueId: { type: Schema.Types.ObjectId, unique: true }, staffId: Schema.Types.ObjectId, stars: Number }));
const digest = (code: string) => createHash('sha256').update(code).digest('hex');
const router: ExpressRouter = Router();
const no = (res: any, status: number, message: string) => res.status(status).json({ error: { code: 'RULE_VIOLATION', message } });
const wrap = (fn: (req: any, res: any) => Promise<unknown>) => (req: any, res: any, next: any) => fn(req, res).catch(next);
const mine = async (userId: any) => { const c = await Contact.findOne({ userId }).lean(); return { phone: c?.phone || '', verified: Boolean(c?.verified) }; };

router.get('/contact/me', requireAuth, wrap(async (req, res) => res.json({ data: await mine(req.auth.user._id) })));
router.post('/contact/code', requireAuth, wrap(async (req, res) => {
  const phone = String(req.body?.phone || '').replace(/\s/g, '');
  if (!/^(\+91)?[6-9]\d{9}$/.test(phone)) return no(res, 422, 'Enter a valid 10-digit mobile number.');
  const old = await Contact.findOne({ userId: req.auth.user._id }).lean();
  if (old?.expiresAt && old.expiresAt.getTime() - Date.now() > 9 * 60_000) return no(res, 429, 'Wait a minute before asking for another code.');
  const code = String(randomInt(100000, 1000000));
  await Contact.updateOne({ userId: req.auth.user._id }, { $set: { phone, verified: false, codeHash: digest(code), expiresAt: new Date(Date.now() + 10 * 60_000), tries: 0 } }, { upsert: true });
  const user: any = await User.findById(req.auth.user._id).lean();
  await sendEmail({ to: user.email, subject: 'Your NagarSathi code', text: `Your NagarSathi code is ${code}. It expires in 10 minutes.` });
  return res.json({ data: { sent: true } });
}));
router.post('/contact/verify', requireAuth, wrap(async (req, res) => {
  const c = await Contact.findOneAndUpdate({ userId: req.auth.user._id, tries: { $lt: 5 }, expiresAt: { $gt: new Date() } }, { $inc: { tries: 1 } }, { returnDocument: 'after' });
  if (!c || c.codeHash !== digest(String(req.body?.code || ''))) return no(res, 422, 'Wrong or expired code.');
  await Contact.updateOne({ _id: c._id }, { $set: { verified: true }, $unset: { codeHash: 1 } });
  return res.json({ data: { verified: true } });
}));

const own = async (req: any) => mongoose.isValidObjectId(req.params.issueId) ? Issue.findOne({ _id: req.params.issueId, communityId: req.params.communityId, reporterId: req.auth.user._id }).lean() : null;
router.get('/communities/:communityId/issues/:issueId/contact', requireCommunityRole('MEMBER'), wrap(async (req, res) => {
  const issue: any = await own(req); if (!issue) return no(res, 404, 'Not found.');
  if (!issue.assigneeId) return res.json({ data: null });
  const me = await mine(req.auth.user._id); const staff: any = await User.findById(issue.assigneeId).lean(); const c = await mine(issue.assigneeId);
  return res.json({ data: { name: staff?.name, staffVerified: c.verified, youVerified: me.verified, phone: me.verified ? c.phone : undefined } });
}));
router.route('/communities/:communityId/issues/:issueId/rating')
  .get(requireCommunityRole('MEMBER'), wrap(async (req, res) => { const issue: any = await own(req); if (!issue) return no(res, 404, 'Not found.'); const r = await Rating.findOne({ issueId: issue._id }).lean(); return res.json({ data: { canRate: Boolean(issue.reporterConfirmedAt), stars: r?.stars || 0 } }); }))
  .post(requireCommunityRole('MEMBER'), wrap(async (req, res) => {
    const issue: any = await own(req); const stars = Number(req.body?.stars);
    if (!issue?.reporterConfirmedAt || !issue.resolution?.submittedBy) return no(res, 422, 'Confirm the fix before rating.');
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return no(res, 422, 'Choose 1 to 5 stars.');
    await Rating.updateOne({ issueId: issue._id }, { $set: { communityId: req.params.communityId, staffId: issue.resolution.submittedBy, stars } }, { upsert: true });
    return res.json({ data: { stars } });
  }));
router.get('/communities/:communityId/admin/insights', requireCommunityRole('ADMIN'), wrap(async (req, res) => {
  const rows = await Rating.aggregate([{ $match: { communityId: req.params.communityId } }, { $group: { _id: '$staffId', average: { $avg: '$stars' }, count: { $sum: 1 } } }]);
  const members: any[] = await Membership.find({ communityId: req.params.communityId, role: 'STAFF', status: 'ACTIVE' }).lean();
  const ids = members.map((m) => m.userId);
  const users: any[] = await User.find({ _id: { $in: ids } }).lean();
  const work: any[] = await Issue.find({ communityId: req.params.communityId, assigneeId: { $in: ids } }).select('assigneeId status').lean();
  const open: any[] = await Issue.find({ communityId: req.params.communityId, status: { $nin: ['RESOLVED', 'CANCELLED'] } }).select('title location').lean();
  return res.json({ data: {
    staff: users.map((u) => {
      const r = rows.find((x) => String(x._id) === String(u._id)); const jobs = work.filter((i) => String(i.assigneeId) === String(u._id));
      return { id: String(u._id), name: u.name, email: u.email, average: r?.average || 0, count: r?.count || 0, resolved: jobs.filter((i) => i.status === 'RESOLVED').length, open: jobs.filter((i) => !['RESOLVED', 'CANCELLED'].includes(i.status)).length };
    }).sort((x, y) => y.average - x.average || y.resolved - x.resolved),
    points: open.filter((i) => i.location?.lat != null).map((i) => ({ id: String(i._id), title: i.title, lat: i.location.lat, lng: i.location.lng })),
    withoutGps: open.filter((i) => i.location?.lat == null).length } });
}));
export default router;
