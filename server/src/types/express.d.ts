import type { Role } from '@loons-santa/shared';

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth after the access token is verified. */
      auth?: { userId: string; role: Role };
    }
  }
}

export {};
