import type { User, Membership } from '../auth/types';
declare global {
  namespace Express {
    interface Request {
      auth?: { user: User; sessionId: string };
      communityMembership?: Membership;
    }
  }
}
export {};
