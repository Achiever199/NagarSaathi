import type { Types } from 'mongoose';
export type User = { _id: Types.ObjectId; name: string; email: string; status: string };
export type Membership = { _id: Types.ObjectId; communityId: Types.ObjectId; userId: Types.ObjectId; role: 'MEMBER' | 'STAFF' | 'ADMIN'; status: 'PENDING' | 'ACTIVE' | 'REMOVED' };
