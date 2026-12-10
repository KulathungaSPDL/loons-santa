import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import type { LoginInput, Me, Role } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/error.js';
import { getMe } from '../users/service.js';
import { hashToken, newRefreshToken, signAccessToken } from './tokens.js';

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: Me;
}

/**
 * Overlap window: a token rotated less than this long ago may still be exchanged once more.
 * Covers a refresh response lost to a page reload/navigation, and two tabs refreshing at once.
 */
const REUSE_GRACE_MS = 30_000;
const BCRYPT_ROUNDS = 12;
// Compared against when the email is unknown, so response time doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const invalid = () => new HttpError(401, 'INVALID_CREDENTIALS', 'That email and password don’t match.');
const expired = () => new HttpError(401, 'SESSION_EXPIRED', 'Your session has ended. Please sign in again.');

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

async function issueSession(userId: string, role: Role, familyId: string, userAgent?: string): Promise<Session> {
  const { token, hash } = newRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hash,
      familyId,
      userAgent: userAgent?.slice(0, 255),
      expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
    },
  });
  return { accessToken: await signAccessToken(userId, role), refreshToken: token, user: await getMe(userId) };
}

export async function login({ email, password }: LoginInput, userAgent?: string): Promise<Session> {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.isActive) throw invalid();

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } }),
    prisma.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } }),
  ]);
  return issueSession(user.id, user.role as Role, randomUUID(), userAgent);
}

/**
 * Rotates a refresh token. A token rotated within the overlap window still works
 * (while its login is live); one reused after that is treated as stolen and ends the whole login.
 */
export async function refresh(token: string | undefined, userAgent?: string): Promise<Session> {
  if (!token) throw expired();
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!row) throw expired();

  const now = new Date();
  if (row.expiresAt <= now || !row.user.isActive) throw expired();

  if (row.revokedAt) {
    if (now.getTime() - row.revokedAt.getTime() > REUSE_GRACE_MS) {
      // An old, rotated token came back: assume it was stolen and end that login everywhere.
      await prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: now } });
      throw expired();
    }
    // Inside the overlap window, but only while the login is live (not after logout or theft detection).
    const live = await prisma.refreshToken.count({ where: { familyId: row.familyId, revokedAt: null } });
    if (live === 0) throw expired();
  } else {
    // If a concurrent request rotated it first, count is 0 and we fall into the same overlap case.
    await prisma.refreshToken.updateMany({ where: { id: row.id, revokedAt: null }, data: { revokedAt: now } });
  }

  return issueSession(row.userId, row.user.role as Role, row.familyId, userAgent);
}

/** Ends this device's login (every token in the family). */
export async function logout(token: string | undefined) {
  if (!token) return;
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (row) await prisma.refreshToken.updateMany({ where: { familyId: row.familyId, revokedAt: null }, data: { revokedAt: new Date() } });
}
