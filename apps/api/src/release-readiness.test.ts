import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { app } from './app';
import { connectDatabase, waitForPrimary } from './db';
import { Community, Counter, Event, Invite, Issue, Media, Membership, Notification, Session, Token, User } from './models';
import { hashPassword } from './auth/security';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/nagarsathi_release_readiness?replicaSet=rs0';
const password = 'Correct Horse Battery 123!';
let communityA: any; let communityB: any; let member: any; let admin: any; let staff: any; let outsider: any;

async function createUser(email: string, name: string) { return User.create({ name, email, passwordHash: await hashPassword(password), status: 'ACTIVE', consent: { version: 'v3-test', at: new Date() }, adultDeclaredAt: new Date() }); }
async function login(email: string) { const response = await request(app).post('/api/v1/auth/login').send({ email, password }); expect(response.status).toBe(200); return response.headers['set-cookie'][0].split(';')[0]; }
async function image() { return sharp({ create: { width: 16, height: 16, channels: 3, background: { r: 40, g: 120, b: 80 } } }).jpeg().toBuffer(); }
async function upload(cookie: string, communityId: string, kind: 'BEFORE' | 'AFTER') { const response = await request(app).post(`/api/v1/communities/${communityId}/media`).set('Cookie', cookie).attach('file', await image(), { filename: `${kind.toLowerCase()}.jpg`, contentType: 'image/jpeg' }).field('kind', kind); expect(response.status).toBe(201); return response.body.data.id as string; }
async function transition(cookie: string, communityId: string, issueId: string, input: Record<string, unknown>) { return request(app).post(`/api/v1/communities/${communityId}/issues/${issueId}/transitions`).set('Cookie', cookie).send(input); }

beforeAll(async () => { await connectDatabase(uri); await waitForPrimary(); });
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Community.deleteMany({}), Membership.deleteMany({}), Session.deleteMany({}), Token.deleteMany({}), Invite.deleteMany({}), Issue.deleteMany({}), Media.deleteMany({}), Event.deleteMany({}), Notification.deleteMany({}), Counter.deleteMany({})]);
  const config = { zones: [{ id: 'main', name: 'Main zone' }], categories: [{ key: 'LIGHTING_ELECTRICAL', label: 'Lighting and electrical' }] };
  communityA = await Community.create({ name: 'Release Community A', code: `RA${Date.now()}`, ...config });
  communityB = await Community.create({ name: 'Release Community B', code: `RB${Date.now()}`, ...config });
  member = await createUser('release-member@test.local', 'Release Member'); admin = await createUser('release-admin@test.local', 'Release Admin'); staff = await createUser('release-staff@test.local', 'Release Staff'); outsider = await createUser('release-outsider@test.local', 'Release Outsider');
  await Membership.create([{ communityId: communityA._id, userId: member._id, role: 'MEMBER', status: 'ACTIVE' }, { communityId: communityA._id, userId: admin._id, role: 'ADMIN', status: 'ACTIVE' }, { communityId: communityA._id, userId: staff._id, role: 'STAFF', status: 'ACTIVE' }, { communityId: communityB._id, userId: outsider._id, role: 'MEMBER', status: 'ACTIVE' }]);
});
afterAll(async () => { await mongoose.disconnect(); });

describe('release-readiness workflow and tenant isolation', () => {
  it('runs report, assignment, evidence, verification, confirmation, and audits every state', async () => {
    const memberCookie = await login(member.email); const adminCookie = await login(admin.email); const staffCookie = await login(staff.email);
    const beforeId = await upload(memberCookie, String(communityA._id), 'BEFORE');
    const created = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', memberCookie).send({ clientRequestId: 'release-flow-001', title: 'Entrance light is broken', description: 'The entrance light has been broken for several nights.', categoryKey: 'LIGHTING_ELECTRICAL', zoneId: 'main', placeType: 'COMMON_AREA', severity: 'NORMAL', visibility: 'COMMUNITY', hideReporterName: false, mediaIds: [beforeId] });
    expect(created.status).toBe(201); const issueId = created.body.data.id; expect(created.body.data.status).toBe('SUBMITTED');
    expect((await transition(memberCookie, String(communityA._id), issueId, { action: 'accept', version: 1, priority: 'HIGH' })).status).toBe(403);
    let current = await transition(adminCookie, String(communityA._id), issueId, { action: 'accept', version: 1, priority: 'HIGH' }); expect(current.status).toBe(200); expect(current.body.data.status).toBe('ACCEPTED');
    expect((await transition(adminCookie, String(communityA._id), issueId, { action: 'assign', version: 1, assigneeId: String(staff._id) })).status).toBe(409);
    current = await transition(adminCookie, String(communityA._id), issueId, { action: 'assign', version: current.body.data.version, assigneeId: String(staff._id) }); expect(current.body.data.status).toBe('ASSIGNED');
    current = await transition(staffCookie, String(communityA._id), issueId, { action: 'start', version: current.body.data.version }); expect(current.body.data.status).toBe('IN_PROGRESS');
    const afterId = await upload(staffCookie, String(communityA._id), 'AFTER');
    current = await transition(staffCookie, String(communityA._id), issueId, { action: 'submit', version: current.body.data.version, note: 'The replacement was installed and tested.', afterMediaId: afterId }); expect(current.body.data.status).toBe('PENDING_VERIFICATION'); expect(current.body.data.resolution.afterMediaId).toBe(afterId);
    current = await transition(adminCookie, String(communityA._id), issueId, { action: 'verify', version: current.body.data.version }); expect(current.body.data.status).toBe('RESOLVED');
    current = await transition(memberCookie, String(communityA._id), issueId, { action: 'confirm', version: current.body.data.version }); expect(current.body.data.status).toBe('RESOLVED');
    const stored = await Issue.findById(issueId).lean(); expect(stored).toMatchObject({ status: 'RESOLVED', assigneeId: staff._id }); expect(stored?.reporterConfirmedAt).toBeTruthy();
    expect(await Event.find({ issueId }).sort({ createdAt: 1 }).then((events) => events.map((event) => event.type))).toEqual(['CREATED', 'TRANSITION_ACCEPT', 'TRANSITION_ASSIGN', 'TRANSITION_START', 'TRANSITION_SUBMIT', 'TRANSITION_VERIFY', 'TRANSITION_CONFIRM']);
    expect(await Notification.countDocuments({ issueId })).toBeGreaterThanOrEqual(6);
  });

  it('rejects direct cross-community issue, media, comment, transition, and list access', async () => {
    const memberCookie = await login(member.email); const outsiderCookie = await login(outsider.email); const beforeId = await upload(memberCookie, String(communityA._id), 'BEFORE');
    const created = await request(app).post(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', memberCookie).send({ clientRequestId: 'release-isolation-001', title: 'Private tenant fixture issue', description: 'This issue must remain inside its source community.', categoryKey: 'LIGHTING_ELECTRICAL', zoneId: 'main', placeType: 'COMMON_AREA', severity: 'NORMAL', visibility: 'COMMUNITY', mediaIds: [beforeId] });
    expect(created.status).toBe(201); const issueId = created.body.data.id;
    expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues`).set('Cookie', outsiderCookie)).status).toBe(404);
    expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues/${issueId}`).set('Cookie', outsiderCookie)).status).toBe(404);
    expect((await request(app).get(`/api/v1/communities/${communityA._id}/media/${beforeId}`).set('Cookie', outsiderCookie)).status).toBe(404);
    expect((await request(app).post(`/api/v1/communities/${communityA._id}/issues/${issueId}/comments`).set('Cookie', outsiderCookie).send({ body: 'Tenant bypass attempt.' })).status).toBe(404);
    expect((await transition(outsiderCookie, String(communityA._id), issueId, { action: 'accept', version: 1, priority: 'HIGH' })).status).toBe(404);
    expect((await request(app).get(`/api/v1/communities/${communityA._id}/issues/similar?zoneId=main&categoryKey=LIGHTING_ELECTRICAL`).set('Cookie', outsiderCookie)).status).toBe(404);
    expect((await request(app).get('/api/v1/notifications').set('Cookie', outsiderCookie)).body.data).toEqual([]);
  });
});
