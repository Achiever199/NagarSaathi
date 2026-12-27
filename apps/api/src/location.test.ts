import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { app } from './app';
import { connectDatabase, waitForPrimary } from './db';
import { Community, Counter, Event, Invite, Issue, Media, Membership, Notification, Session, Token, User } from './models';
import { hashPassword } from './auth/security';

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27018/nagarsathi_location_test?replicaSet=rs0';
const password = 'Location Test Password 123!';
let community: any; let user: any;

async function login() { const response = await request(app).post('/api/v1/auth/login').send({ email: user.email, password }); expect(response.status).toBe(200); return response.headers['set-cookie'][0].split(';')[0]; }

beforeAll(async () => { await connectDatabase(uri); await waitForPrimary(); });
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Community.deleteMany({}), Membership.deleteMany({}), Session.deleteMany({}), Token.deleteMany({}), Invite.deleteMany({}), Issue.deleteMany({}), Media.deleteMany({}), Event.deleteMany({}), Notification.deleteMany({}), Counter.deleteMany({})]);
  community = await Community.create({ name: 'Location Community', code: `LC${Date.now()}`, zones: [{ id: 'main', name: 'Main' }], categories: [{ key: 'OTHER', label: 'Other' }], serviceArea: { minLat: 18, maxLat: 20, minLng: 72, maxLng: 74 } });
  user = await User.create({ name: 'Location Tester', email: `location-${Date.now()}@test.local`, passwordHash: await hashPassword(password), status: 'ACTIVE', consent: { version: 'test', at: new Date() }, adultDeclaredAt: new Date() });
  await Membership.create({ communityId: community._id, userId: user._id, role: 'MEMBER', status: 'ACTIVE' });
  delete process.env.MAPPLS_API_KEY; delete process.env.GOOGLE_MAPS_API_KEY; process.env.GEOCODING_PROVIDER = 'mappls';
});
afterAll(async () => { await mongoose.disconnect(); });

describe('location search and reverse geocoding', () => {
  it('keeps the search available without credentials and never fabricates places', async () => { const cookie = await login(); const response = await request(app).get('/api/v1/location/search?q=Prayagraj').set('Cookie', cookie); expect(response.status).toBe(200); expect(response.body.data.results).toEqual([]); expect(response.body.data.configured).toBe(false); });

  it('normalizes Mappls autosuggest results and restricts search to India', async () => {
    process.env.MAPPLS_API_KEY = 'test-mappls-key'; const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ suggestedLocations: [{ placeAddress: 'Civil Lines, Prayagraj, Uttar Pradesh, 211001', latitude: 25.45, longitude: 81.84, eLoc: 'ABC123', addressTokens: { locality: 'Civil Lines', district: 'Prayagraj', state: 'Uttar Pradesh', pincode: '211001' } }] }), { status: 200 }));
    const response = await request(app).get('/api/v1/location/search?q=Civil%20Lines%20Prayagraj').set('Cookie', await login()); expect(response.status).toBe(200); expect(response.body.data.results[0]).toMatchObject({ formattedAddress: 'Civil Lines, Prayagraj, Uttar Pradesh, 211001', latitude: 25.45, longitude: 81.84, postalCode: '211001', countryCode: 'IN', provider: 'mappls' }); expect(fetchMock.mock.calls[0][0]).toContain('region=IND'); fetchMock.mockRestore();
  });

  it('normalizes Google reverse results and persists address with coordinates', async () => {
    process.env.GEOCODING_PROVIDER = 'google'; process.env.GOOGLE_MAPS_API_KEY = 'test-google-key'; vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ status: 'OK', results: [{ formatted_address: 'Civil Lines, Prayagraj, Uttar Pradesh 211001, India', place_id: 'place-1', geometry: { location: { lat: 19, lng: 73 }, location_type: 'ROOFTOP' }, address_components: [{ long_name: '211001', short_name: '211001', types: ['postal_code'] }, { long_name: 'India', short_name: 'IN', types: ['country'] }] }] }), { status: 200 }));
    const cookie = await login(); const reverse = await request(app).get('/api/v1/location/reverse?lat=19&lng=73').set('Cookie', cookie); expect(reverse.status).toBe(200); expect(reverse.body.data.result).toMatchObject({ formattedAddress: 'Civil Lines, Prayagraj, Uttar Pradesh 211001, India', latitude: 19, longitude: 73, countryCode: 'IN' });
    const issue = await request(app).post(`/api/v1/communities/${community._id}/issues`).set('Cookie', cookie).send({ clientRequestId: `location-${Date.now()}`, title: 'Address persistence test', description: 'This verifies structured address and GPS persistence.', categoryKey: 'OTHER', zoneId: 'main', placeType: 'COMMON_AREA', severity: 'NORMAL', visibility: 'COMMUNITY', hideReporterName: false, location: { lat: 19, lng: 73, address: reverse.body.data.result }, mediaIds: [] }); expect(issue.status).toBe(201); expect(issue.body.data.location.address.formattedAddress).toContain('Civil Lines');
    vi.restoreAllMocks();
  });

  it('rejects an exact location outside the configured community service area', async () => { const cookie = await login(); const response = await request(app).post(`/api/v1/communities/${community._id}/issues`).set('Cookie', cookie).send({ clientRequestId: `outside-${Date.now()}`, title: 'Outside area test', description: 'This verifies community service area validation.', categoryKey: 'OTHER', zoneId: 'main', placeType: 'COMMON_AREA', severity: 'NORMAL', visibility: 'COMMUNITY', hideReporterName: false, location: { lat: 28, lng: 77, address: { formattedAddress: 'New Delhi, India' } }, mediaIds: [] }); expect(response.status).toBe(422); expect(response.body.error.code).toBe('LOCATION_OUTSIDE_COMMUNITY'); });
});
