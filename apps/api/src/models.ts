import { Schema, model } from 'mongoose';

const timestamps = { timestamps: true };

export const User = model('User', new Schema({
  name: { type: String, required: true, minlength: 2, maxlength: 80, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
  passwordHash: { type: String, required: true },
  status: { type: String, enum: ['UNVERIFIED', 'ACTIVE', 'DELETED'], default: 'UNVERIFIED', index: true },
  consent: { version: { type: String, required: true }, at: { type: Date, required: true } },
  adultDeclaredAt: { type: Date, required: true }
}, timestamps));

export const Session = model('Session', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  lastSeenAt: { type: Date, required: true },
  absoluteExpiresAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true }
}, timestamps));
Session.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Token = model('Token', new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  purpose: { type: String, enum: ['VERIFY', 'RESET'], required: true },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date }
}, timestamps));
Token.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Community = model('Community', new Schema({
  name: { type: String, required: true, minlength: 2, maxlength: 120, trim: true },
  code: { type: String, required: true, uppercase: true, trim: true, unique: true, index: true },
  zones: [{ id: { type: String, required: true }, name: { type: String, required: true } }],
  categories: [{ key: { type: String, required: true }, label: { type: String, required: true } }],
  serviceArea: { minLat: { type: Number, min: -90, max: 90 }, maxLat: { type: Number, min: -90, max: 90 }, minLng: { type: Number, min: -180, max: 180 }, maxLng: { type: Number, min: -180, max: 180 } },
  membershipVersion: { type: Number, default: 0 }
}, timestamps));

export const Membership = model('Membership', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['MEMBER', 'STAFF', 'ADMIN'], required: true, default: 'MEMBER' },
  status: { type: String, enum: ['PENDING', 'ACTIVE', 'REMOVED'], required: true, default: 'PENDING', index: true }
}, timestamps));
Membership.schema.index({ communityId: 1, userId: 1 }, { unique: true });

export const Invite = model('Invite', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  type: { type: String, enum: ['EMAIL', 'CODE'], required: true },
  tokenHash: { type: String, required: true, unique: true },
  email: { type: String, lowercase: true, trim: true },
  maxUses: { type: Number, required: true, min: 1, max: 1000, default: 1 },
  uses: { type: Number, required: true, min: 0, default: 0 },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true }
}, timestamps));
Invite.schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Issue = model('Issue', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  ref: { type: String, required: true },
  reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  clientRequestId: { type: String, required: true, trim: true, maxlength: 120 },
  contentHash: { type: String, required: true },
  title: { type: String, required: true, minlength: 5, maxlength: 100, trim: true },
  description: { type: String, required: true, minlength: 10, maxlength: 2000, trim: true },
  categoryKey: { type: String, required: true },
  zoneId: { type: String, required: true },
  placeType: { type: String, enum: ['COMMON_AREA', 'PRIVATE_PREMISES'], required: true },
  severity: { type: String, enum: ['NORMAL', 'HAZARD'], required: true },
  priority: { type: String, enum: ['URGENT', 'HIGH', 'MEDIUM', 'LOW'] },
  status: { type: String, enum: ['SUBMITTED', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_VERIFICATION', 'RESOLVED', 'CANCELLED'], default: 'SUBMITTED', index: true },
  visibility: { type: String, enum: ['COMMUNITY', 'ADMIN_ONLY'], required: true, index: true },
  hideReporterName: { type: Boolean, default: false },
  location: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 }, accuracyM: { type: Number, min: 0 }, address: { type: Schema.Types.Mixed } },
  locationNote: { type: String, maxlength: 200, trim: true },
  assigneeId: { type: Schema.Types.ObjectId, ref: 'User' },
  confirmedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  dueAt: { type: Date, index: true },
  resolution: { note: { type: String, minlength: 10, maxlength: 1000 }, afterMediaId: { type: Schema.Types.ObjectId, ref: 'Media' }, noPhotoReason: { type: String, enum: ['EQUIPMENT_UNAVAILABLE', 'SAFETY_RISK', 'NOT_APPLICABLE', 'OTHER'] }, submittedBy: { type: Schema.Types.ObjectId, ref: 'User' }, verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' }, selfVerified: { type: Boolean, default: false }, proofLocation: { lat: Number, lng: Number, accuracy: Number }, photoSource: { type: String, enum: ['CAMERA', 'UPLOAD'] } },
  resolvedAt: { type: Date },
  reporterConfirmedAt: { type: Date },
  cancel: { reasonCode: { type: String, enum: ['OUT_OF_SCOPE', 'NOT_ENOUGH_INFO', 'DUPLICATE', 'ABUSIVE', 'WITHDRAWN'] }, canonicalId: { type: Schema.Types.ObjectId, ref: 'Issue' } },
  reopenCount: { type: Number, default: 0 },
  version: { type: Number, default: 1 },
  updatedAt: { type: Date, default: Date.now }
}, timestamps));
Issue.schema.index({ communityId: 1, ref: 1 }, { unique: true });
Issue.schema.index({ communityId: 1, reporterId: 1, clientRequestId: 1 }, { unique: true });
Issue.schema.index({ communityId: 1, status: 1, _id: -1 });
Issue.schema.index({ communityId: 1, zoneId: 1, categoryKey: 1, status: 1 });
Issue.schema.index({ communityId: 1, assigneeId: 1, status: 1 });
Issue.schema.index({ communityId: 1, dueAt: 1, status: 1 });
Issue.schema.index({ communityId: 1, createdAt: -1, _id: -1 });

export const Media = model('Media', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  uploaderId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  issueId: { type: Schema.Types.ObjectId, ref: 'Issue', index: true },
  kind: { type: String, enum: ['BEFORE', 'AFTER'], required: true },
  contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
  bytes: { type: Number, required: true, min: 1 },
  data: { type: Buffer, required: true },
  assetId: { type: String, required: true, unique: true }
}, timestamps));
Media.schema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60, partialFilterExpression: { issueId: { $exists: false } } });

export const Event = model('Event', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  issueId: { type: Schema.Types.ObjectId, ref: 'Issue', index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true },
  from: { type: String },
  to: { type: String },
  targetId: { type: Schema.Types.ObjectId },
  note: { type: String, maxlength: 1000 },
  meta: { type: Schema.Types.Mixed }
}, timestamps));
Event.schema.index({ communityId: 1, issueId: 1, _id: 1 });

export const Notification = model('Notification', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  issueId: { type: Schema.Types.ObjectId, ref: 'Issue', required: true },
  type: { type: String, required: true },
  eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true },
  readAt: { type: Date }
}, timestamps));
Notification.schema.index({ eventId: 1, userId: 1, type: 1 }, { unique: true });

export const Comment = model('Comment', new Schema({
  communityId: { type: Schema.Types.ObjectId, ref: 'Community', required: true, index: true },
  issueId: { type: Schema.Types.ObjectId, ref: 'Issue', required: true, index: true },
  authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  body: { type: String, required: true, minlength: 1, maxlength: 1000, trim: true },
  hiddenAt: { type: Date },
  hiddenBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, timestamps));
Comment.schema.index({ issueId: 1, createdAt: 1 });

export const Counter = model('Counter', new Schema({
  _id: { type: Schema.Types.ObjectId, ref: 'Community' },
  issueSeq: { type: Number, default: 0 }
}));
