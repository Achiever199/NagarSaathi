import request from 'supertest';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { app } from './app';
import { connectDatabase, waitForPrimary } from './db';
import { Community, Counter, Event, Issue, Media, Membership, Notification, Session, Token, User, Invite } from './models';
import { hashPassword } from './auth/security';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/nagarsathi_issue_test?replicaSet=rs0';
const password = 'Correct Horse Battery 123!';
let communityA: any; let communityB: any; let reporter: any; let other: any; let admin: any; let otherCommunityMember: any;
const issueInput = (overrides: Record<string, unknown> = {}) => ({ clientRequestId: `request-${Date.now()}-${Math.random()}`, title: 'Broken light near entrance', description: 'The light has been broken for several nights and the entrance is dark.', categoryKey: 'LIGHTING_ELECTRICAL', zoneId: 'entrance', placeType: 'COMMON_AREA', severity: 'NORMAL', visibility: 'COMMUNITY', hideReporterName: false, mediaIds: [], ...overrides });
async function createUser(email: string, name: string) { return User.create({ name, email, passwordHash: await hashPassword(password), status: 'ACTIVE', consent: { version: 'test', at: new Date() }, adultDeclaredAt: new Date() }); }
async function login(email: string) { const response = await request(app).post('/api/v1/auth/login').send({ email, password }); expect(response.status).toBe(200); return response.headers['set-cookie'][0].split(';')[0]; }
async function imageWithMetadata() { return sharp({ create: { width: 12, height: 12, channels: 3, background: { r: 40, g: 120, b: 80 } } }).withMetadata({ exif: { IFD0: { Artist: 'Private GPS-like metadata' } } }).jpeg().toBuffer(); }
async function upload(cookie: string, communityId: string) { const response = await request(app).post(`/api/v1/communities/${communityId}/media`).set('Cookie', cookie).attach('file', await imageWithMetadata(), { filename: 'before.jpg', contentType: 'image/jpeg' }).field('kind', 'BEFORE'); expect(response.status).toBe(201); return response.body.data.id as string; }

beforeAll(async () => { await connectDatabase(uri); await waitForPrimary(); });
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Community.deleteMany({}), Membership.deleteMany({}), Session.deleteMany({}), Token.deleteMany({}), Invite.deleteMany({}), Issue.deleteMany({}), Media.deleteMany({}), Event.deleteMany({}), Notification.deleteMany({}), Counter.deleteMany({})]);
  communityA = await Community.create({ name: 'Issue Community A', code: `IA${Date.now()}`, zones: [{ id: 'entrance', name: 'Entrance' }], categories: [{ key: 'LIGHTING_ELECTRICAL', label: 'Lighting and electrical' }, { key: 'OTHER', label: 'Other' }] }); communityB = await Community.create({ name: 'Issue Community B', code: `IB${Date.now()}`, zones: [{ id: 'entrance', name: 'Entrance' }], categories: [{ key: 'LIGHTING_ELECTRICAL', label: 'Lighting and electrical' }] });
  reporter = await createUser('reporter@issue.test', 'Reporter Person'); other = await createUser('other@issue.test', 'Other Person'); admin = await createUser('admin@issue.test', 'Issue Admin'); otherCommunityMember = await createUser('other-community@issue.test', 'Other Community');
  await Membership.create([{ communityId: communityA._id, userId: reporter._id, role: 'MEMBER', status: 'ACTIVE' }, { communityId: communityA._id, userId: other._id, role: 'MEMBER', status: 'ACTIVE' }, { communityId: communityA._id, userId: admin._id, role: 'ADMIN', status: 'ACTIVE' }, { communityId: communityB._id, userId: otherCommunityMember._id, role: 'MEMBER', status: 'ACTIVE' }]);
});
afterAll(async () => { await mongoose.disconnect(); });

describe('issue reporting and private media', () => {
  it('creates an issue from seeded category/zone data and returns it in the list/detail APIs', async () => {
    const cookie = await login(reporter.email); const response = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send(issueInput()); expect(response.status).toBe(201); expect(response.body.data.ref).toBe('NS-1'); expect(response.body.data.status).toBe('SUBMITTED');
    const list = await request(app).get(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie); expect(list.status).toBe(200); expect(list.body.data).toHaveLength(1); const detail = await request(app).get(`/api/v1/communities/${communityA._id}/issues/${response.body.data.id}`).set('Cookie', cookie); expect(detail.status).toBe(200); expect(detail.body.data.events[0].type).toBe('CREATED');
  });

  it('rejects invalid fields and unconfigured zones/categories', async () => {
    const cookie = await login(reporter.email); expect((await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send(issueInput({ title: 'bad' }))).status).toBe(400); expect((await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send(issueInput({ zoneId: 'secret-zone' }))).status).toBe(422); expect((await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send(issueInput({ categoryKey: 'WATER' }))).status).toBe(422);
  });

  it('sanitizes a hidden reporter name and ID for other members while preserving admin access', async () => {
    const reporterCookie = await login(reporter.email); const response = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', reporterCookie).send(issueInput({ hideReporterName: true })); expect(response.status).toBe(201);
    const otherCookie = await login(other.email); const otherDetail = await request(app).get(`/api/v1/communities/${communityA._id}/issues/${response.body.data.id}`).set('Cookie', otherCookie); expect(otherDetail.status).toBe(200); expect(otherDetail.body.data.reporter).toEqual({ name: 'Reporter' }); expect(JSON.stringify(otherDetail.body)).not.toContain(String(reporter._id)); expect(otherDetail.body.data.events[0].actor).toEqual({ name: 'Reporter' });
    const adminCookie = await login(admin.email); const adminDetail = await request(app).get(`/api/v1/communities/${communityA._id}/issues/${response.body.data.id}`).set('Cookie', adminCookie); expect(adminDetail.body.data.reporter.id).toBe(String(reporter._id));
  });

  it('forces private-premises visibility and protects details and media from other members', async () => {
    const reporterCookie = await login(reporter.email); const mediaId = await upload(reporterCookie, String(communityA._id)); const response = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', reporterCookie).send(issueInput({ placeType: 'PRIVATE_PREMISES', visibility: 'COMMUNITY', mediaIds: [mediaId] })); expect(response.status).toBe(201); expect(response.body.data.visibility).toBe('ADMIN_ONLY');
    const otherCookie = await login(other.email); expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', otherCookie)).body.data).toHaveLength(0); expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues/${response.body.data.id}`).set('Cookie', otherCookie)).status).toBe(404); expect((await request(app).get(`/api/v1/communities/${communityA._id}/media/${mediaId}`).set('Cookie', otherCookie)).status).toBe(404); expect((await request(app).get(`/api/v1/communities/${communityA._id}/media/${mediaId}`).set('Cookie', reporterCookie)).status).toBe(200);
  });

  it('makes duplicate submissions idempotent and conflicts on content reuse', async () => {
    const cookie = await login(reporter.email); const input = issueInput({ clientRequestId: 'stable-client-request-1' }); const first = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send(input); const second = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send(input); expect(first.status).toBe(201); expect(second.status).toBe(200); expect(second.body.data.id).toBe(first.body.data.id); const conflict = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', cookie).send({ ...input, title: 'Different issue title' }); expect(conflict.status).toBe(409); expect(await Issue.countDocuments({ reporterId: reporter._id })).toBe(1);
  });

  it('re-encodes uploaded images without metadata and rejects unauthorized attachments', async () => {
    const reporterCookie = await login(reporter.email); const mediaId = await upload(reporterCookie, String(communityA._id)); const retrieved = await request(app).get(`/api/v1/communities/${communityA._id}/media/${mediaId}`).set('Cookie', reporterCookie); expect(retrieved.status).toBe(200); const stored = await Media.findById(mediaId).select('data').exec(); const bytes = stored?.get('data') as Buffer; expect(bytes).toBeTruthy(); const metadata = await sharp(bytes).metadata(); expect(metadata.exif).toBeUndefined();
    const otherCookie = await login(other.email); const unauthorized = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', otherCookie).send(issueInput({ mediaIds: [mediaId] })); expect(unauthorized.status).toBe(422);
  });

  it('isolates issue, similar, and media access across communities', async () => {
    const reporterCookie = await login(reporter.email); const mediaId = await upload(reporterCookie, String(communityA._id)); const created = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', reporterCookie).send(issueInput({ mediaIds: [mediaId] })); const otherCommunityCookie = await login(otherCommunityMember.email); expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', otherCommunityCookie)).status).toBe(404); expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues/similar?zoneId=entrance&categoryKey=LIGHTING_ELECTRICAL`).set('Cookie', otherCommunityCookie)).status).toBe(404); expect((await request(app).get(`/api/v1/communities/${communityA._id}/media/${mediaId}`).set('Cookie', otherCommunityCookie)).status).toBe(404); expect(created.status).toBe(201);
  });
});
