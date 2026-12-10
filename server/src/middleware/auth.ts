import type { RequestHandler } from 'express';
import { hasRole, type Role } from '@loons-santa/shared';
import { verifyAccessToken } from '../modules/auth/tokens.js';
import { HttpError } from './error.js';

/** Requires a valid `Authorization: Bearer <access token>` header. */
export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const claims = token ? await verifyAccessToken(token) : null;
  if (!claims) throw new HttpError(401, 'UNAUTHENTICATED', 'Please sign in again.');
  req.auth = claims;
  next();
};

/**
 * Requires at least `min` role. Use after requireAuth.
 * The role comes from the access token, so a role change takes effect
 * within one token lifetime (15 min) or on the next refresh.
 */
export function requireRole(min: Role): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth || !hasRole(req.auth.role, min)) throw new HttpError(403, 'FORBIDDEN', 'You do not have access to this.');
    next();
  };
}
