import type { Me, Role, UpdateProfileInput, UserSummary } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import type { User } from '../../generated/prisma/client.js';
import { HttpError } from '../../middleware/error.js';

async function pointsFor(userIds: string[]) {
  const rows = await prisma.pointTransaction.groupBy({ by: ['userId'], where: { userId: { in: userIds } }, _sum: { amount: true } });
  return new Map(rows.map((r) => [r.userId, r._sum.amount ?? 0]));
}

export function toMe(user: User, santaPoints: number): Me {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    title: user.title,
    team: user.team,
    bio: user.bio,
    avatarColor: user.avatarColor,
    role: user.role as Role,
    santaPoints,
    createdAt: user.createdAt.toISOString(),
  };
}

export async function getMe(userId: string): Promise<Me> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) throw new HttpError(401, 'UNAUTHENTICATED', 'Please sign in again.');
  const points = await pointsFor([user.id]);
  return toMe(user, points.get(user.id) ?? 0);
}

export async function updateMe(userId: string, input: UpdateProfileInput): Promise<Me> {
  await prisma.user.update({ where: { id: userId }, data: input });
  return getMe(userId);
}

export async function listUsers(): Promise<UserSummary[]> {
  const users = await prisma.user.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  const points = await pointsFor(users.map((u) => u.id));
  return users.map((u) => {
    const { bio: _bio, ...rest } = toMe(u, points.get(u.id) ?? 0);
    return { ...rest, lastLoginAt: u.lastLoginAt?.toISOString() ?? null };
  });
}

/** Changes a user's role and records it in the audit log. */
export async function changeRole(actorId: string, targetId: string, role: Role) {
  if (actorId === targetId) throw new HttpError(400, 'CANNOT_CHANGE_OWN_ROLE', 'You cannot change your own role.');
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new HttpError(404, 'USER_NOT_FOUND', 'That user does not exist.');
  if (target.role === role) return;
  await prisma.$transaction([
    prisma.user.update({ where: { id: targetId }, data: { role } }),
    prisma.auditLog.create({
      data: { actorId, action: 'user.role.change', targetType: 'User', targetId, metadata: JSON.stringify({ from: target.role, to: role }) },
    }),
  ]);
}
