import request from 'supertest';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { app } from './app';
import { connectDatabase, waitForPrimary } from './db';
import { Community, Membership, Session, Token, User, Invite } from './models';
import { hashPassword, hashToken, makeToken } from './auth/security';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/nagarsathi_auth_test?replicaSet=rs0';
const password = 'Correct Horse Battery 123!';
let communityA: any; let communityB: any; let admin: any; let member: any; let otherMember: any;

async function login(email: string) { const response = await request(app).post('/api/v1/auth/login').send({ email, password }); expect(response.status).toBe(200); return response.headers['set-cookie'][0].split(';')[0]; }
async function createUser(email: string, name: string) { return User.create({ name, email, passwordHash: await hashPassword(password), status: 'ACTIVE', consent: { version: 'test', at: new Date() }, adultDeclaredAt: new Date() }); }

beforeAll(async () => { await connectDatabase(uri); await waitForPrimary(); });
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Community.deleteMany({}), Membership.deleteMany({}), Session.deleteMany({}), Token.deleteMany({}), Invite.deleteMany({})]);
  communityA = await Community.create({ name: 'Community A', code: `A${Date.now()}`, zones: [], categories: [] }); communityB = await Community.create({ name: 'Community B', code: `B${Date.now()}`, zones: [], categories: [] });
  admin = await createUser('admin@test.local', 'Admin'); member = await createUser('member@test.local', 'Member'); otherMember = await createUser('other@test.local', 'Other');
  await Membership.create([{ communityId: communityA._id, userId: admin._id, role: 'ADMIN', status: 'ACTIVE' }, { communityId: communityA._id, userId: member._id, role: 'MEMBER', status: 'ACTIVE' }, { communityId: communityB._id, userId: admin._id, role: 'ADMIN', status: 'ACTIVE' }, { communityId: communityB._id, userId: otherMember._id, role: 'MEMBER', status: 'ACTIVE' }]);
});
afterAll(async () => { await mongoose.disconnect(); });

describe('authentication and tenant authorization', () => {
  it('registers, requires explicit verification POST, then logs in and logs out', async () => {
    const email = `new-${Date.now()}@test.local`;
    expect((await request(app).post('/api/v1/auth/register').send({ name: 'New User', email, password, adult: true, consentVersion: 'v3' })).status).toBe(202);
    const token = await Token.findOne({ purpose: 'VERIFY' }).lean(); expect(token).toBeTruthy();
    expect((await request(app).get('/api/v1/auth/verify').query({ token: makeToken() })).status).toBe(200);
    const raw = makeToken(); await Token.updateOne({ _id: token!._id }, { $set: { tokenHash: hashToken(raw) } });
    expect((await request(app).post('/api/v1/auth/verify').send({ token: raw })).status).toBe(204);
    const cookie = await login(email); expect((await request(app).get('/api/v1/auth/me').set('Cookie', cookie)).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', cookie)).status).toBe(401);
  });

  it('resets a password and revokes every existing session', async () => {
    const cookie = await login(member.email); const response = await request(app).post('/api/v1/auth/forgot').send({ email: member.email }); expect(response.status).toBe(202);
    const record = await Token.findOne({ userId: member._id, purpose: 'RESET' }).lean(); const raw = makeToken(); await Token.updateOne({ _id: record!._id }, { $set: { tokenHash: hashToken(raw) } });
    expect((await request(app).post('/api/v1/auth/reset').send({ token: raw, password: 'New Correct Password 123!' })).status).toBe(204);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', cookie)).status).toBe(401);
    expect((await request(app).post('/api/v1/auth/login').send({ email: member.email, password: 'New Correct Password 123!' })).status).toBe(200);
  });

  it('returns 404 for a cross-community resource and rejects member admin escalation', async () => {
    const cookie = await login(admin.email); expect((await request(app).get(`/api/v1/auth/communities/${communityB._id}/members`).set('Cookie', cookie)).status).toBe(200);
    const memberCookie = await login(member.email); expect((await request(app).get(`/api/v1/auth/communities/${communityB._id}/members`).set('Cookie', memberCookie)).status).toBe(404);
    expect((await request(app).post(`/api/v1/auth/communities/${communityA._id}/invites`).set('Cookie', memberCookie).send({ type: 'CODE' })).status).toBe(403);
  });

  it('protects the last administrator from demotion', async () => {
    const cookie = await login(admin.email); const response = await request(app).patch(`/api/v1/auth/communities/${communityA._id}/members/${admin._id}`).set('Cookie', cookie).send({ role: 'MEMBER' }); expect(response.status).toBe(422);
  });

  it('revokes removed-member access immediately and rejects expired sessions', async () => {
    const adminCookie = await login(admin.email); const memberCookie = await login(member.email);
    expect((await request(app).patch(`/api/v1/auth/communities/${communityA._id}/members/${member._id}`).set('Cookie', adminCookie).send({ status: 'REMOVED' })).status).toBe(200);
    expect((await request(app).get('/api/v1/auth/me').set('Cookie', memberCookie)).status).toBe(401);
    const otherCookie = await login(otherMember.email); const session = await Session.findOne({ userId: otherMember._id }); await Session.updateOne({ _id: session!._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } }); expect((await request(app).get('/api/v1/auth/me').set('Cookie', otherCookie)).status).toBe(401);
  });

  it('redeems email invites as active members and code invites as pending members until approval', async () => {
    const adminCookie = await login(admin.email); const invitee = await createUser('invitee@test.local', 'Invitee'); const inviteeCookie = await login(invitee.email);
    const emailInvite = await request(app).post(`/api/v1/auth/communities/${communityA._id}/invites`).set('Cookie', adminCookie).send({ type: 'EMAIL', email: invitee.email }); expect(emailInvite.status).toBe(201);
    expect((await request(app).post('/api/v1/auth/invites/redeem').set('Cookie', inviteeCookie).send({ token: emailInvite.body.data.secret })).status).toBe(201);
    const codeInvite = await request(app).post(`/api/v1/auth/communities/${communityA._id}/invites`).set('Cookie', adminCookie).send({ type: 'CODE', maxUses: 2 }); expect(codeInvite.status).toBe(201);
    const otherCookie = await login(otherMember.email); const redemption = await request(app).post('/api/v1/auth/invites/redeem').set('Cookie', otherCookie).send({ token: codeInvite.body.data.secret }); expect(redemption.status).toBe(201); expect(redemption.body.data.status).toBe('PENDING');
    const approved = await request(app).patch(`/api/v1/auth/communities/${communityA._id}/members/${otherMember._id}`).set('Cookie', adminCookie).send({ status: 'ACTIVE' }); expect(approved.status).toBe(200); expect(approved.body.data.role).toBe('MEMBER');
  });
});
