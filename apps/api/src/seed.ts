import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { connectDatabase, waitForPrimary } from './db';
import { Community, Membership, User } from './models';
import { hashPassword } from './auth/security';

const password = (envName: string) => process.env[envName] || `${randomBytes(18).toString('base64url')}Aa1!`;
async function seed() {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_ALLOW_PRODUCTION !== 'true') throw new Error('Refusing to seed production. Use the documented initial-admin procedure or explicitly set SEED_ALLOW_PRODUCTION=true.');
  await connectDatabase(process.env.MONGODB_URI || 'mongodb://localhost:27017/nagarsathi?replicaSet=rs0');
  await waitForPrimary();
  const community = await Community.findOneAndUpdate({ code: 'DEMO' }, { $set: { name: 'NagarSathi Demo Community', code: 'DEMO', zones: [{ id: 'main', name: 'Main area' }, { id: 'entrance', name: 'Entrance' }, { id: 'residential', name: 'Residential area' }], categories: [{ key: 'GARBAGE', label: 'Garbage' }, { key: 'ROADS_PATHS', label: 'Roads and paths' }, { key: 'LIGHTING_ELECTRICAL', label: 'Lighting and electrical' }, { key: 'WATER', label: 'Water' }, { key: 'DRAINAGE', label: 'Drainage' }, { key: 'PROPERTY_DAMAGE', label: 'Property damage' }, { key: 'SANITATION', label: 'Sanitation' }, { key: 'OTHER', label: 'Other' }] } }, { upsert: true, new: true });
  const accounts = [
    { env: 'DEMO_ADMIN_PASSWORD', email: process.env.DEMO_ADMIN_EMAIL || 'admin.demo@nagarsathi.local', name: 'Demo Admin', role: 'ADMIN' as const },
    { env: 'DEMO_STAFF_PASSWORD', email: process.env.DEMO_STAFF_EMAIL || 'staff.demo@nagarsathi.local', name: 'Demo Staff', role: 'STAFF' as const },
    { env: 'DEMO_MEMBER_PASSWORD', email: process.env.DEMO_MEMBER_EMAIL || 'member.demo@nagarsathi.local', name: 'Demo Member', role: 'MEMBER' as const }
  ];
  for (const account of accounts) {
    const generatedPassword = password(account.env);
    const existing = await User.findOne({ email: account.email.toLowerCase() });
    const user = await User.findOneAndUpdate({ email: account.email.toLowerCase() }, { $setOnInsert: { name: account.name, email: account.email.toLowerCase(), passwordHash: await hashPassword(generatedPassword), status: 'ACTIVE', consent: { version: 'seed-1', at: new Date() }, adultDeclaredAt: new Date() } }, { upsert: true, new: true });
    await Membership.findOneAndUpdate({ communityId: community._id, userId: user._id }, { $set: { role: account.role, status: 'ACTIVE' } }, { upsert: true });
    console.log(`${account.role}: ${account.email} ${existing ? '(existing account retained)' : '(created)'}; credentials are supplied only through environment variables.`);
  }
  await mongoose.disconnect();
}
seed().catch(async (error) => { console.error(error); await mongoose.disconnect(); process.exit(1); });
