import bcrypt from 'bcryptjs';
import { CreateEmployeeSchema, type CreateEmployeeInput, type Me, type Role, type UpdateEmployeeInput, type UpdateProfileInput, type UserSummary } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { awardPoints } from '../../lib/points.js';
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

function toSummary(u: User, points: number): UserSummary {
  const { bio: _bio, ...rest } = toMe(u, points);
  return { ...rest, lastLoginAt: u.lastLoginAt?.toISOString() ?? null, phone: u.phone, address: u.address, isActive: u.isActive };
}

export async function listUsers(includeRemoved = false): Promise<UserSummary[]> {
  const users = await prisma.user.findMany({ where: includeRemoved ? {} : { isActive: true }, orderBy: { name: 'asc' } });
  const points = await pointsFor(users.map((u) => u.id));
  return users.map((u) => toSummary(u, points.get(u.id) ?? 0));
}

// ——— Team management (Admin+) ———

const AVATARS = ['#B93643', '#D8AE61', '#21524A', '#3B5BA5', '#7A4E9E', '#C46A2D', '#5FA88A'];
const isPrivileged = (r: Role) => r === 'ADMIN' || r === 'SUPER_ADMIN';

/** Admins manage employees and moderators; only a Super Admin may manage or grant admin roles. */
function assertCanManage(actorRole: Role, targetRole: Role, newRole?: Role) {
  if (actorRole === 'SUPER_ADMIN') return;
  if (isPrivileged(targetRole) || (newRole && isPrivileged(newRole))) {
    throw new HttpError(403, 'FORBIDDEN', 'Only a Super Admin can manage admin accounts.');
  }
}

async function audit(actorId: string, action: string, targetId: string, metadata?: object) {
  await prisma.auditLog.create({ data: { actorId, action, targetType: 'User', targetId, metadata: metadata ? JSON.stringify(metadata) : null } });
}

export async function createEmployee(actor: { userId: string; role: Role }, input: CreateEmployeeInput): Promise<UserSummary> {
  const data = CreateEmployeeSchema.parse(input);
  assertCanManage(actor.role, 'EMPLOYEE', data.role);
  if (await prisma.user.findUnique({ where: { email: data.email } })) throw new HttpError(409, 'EMAIL_TAKEN', 'Someone already uses that email address.');
  const user = await prisma.user.create({
    data: {
      name: data.name, email: data.email, title: data.title, team: data.team, role: data.role, phone: data.phone, address: data.address,
      passwordHash: await bcrypt.hash(data.password, 12),
      avatarColor: AVATARS[Math.floor(Math.random() * AVATARS.length)],
    },
  });
  await awardPoints(user.id, 100, 'Welcome to the village', `welcome:${user.id}`);
  await audit(actor.userId, 'user.create', user.id, { email: user.email, role: user.role });
  return toSummary(user, 100);
}

export async function updateEmployee(actor: { userId: string; role: Role }, targetId: string, input: UpdateEmployeeInput): Promise<UserSummary> {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new HttpError(404, 'USER_NOT_FOUND', 'That person does not exist.');
  assertCanManage(actor.role, target.role as Role, input.role);
  if (input.role && input.role !== target.role && targetId === actor.userId) throw new HttpError(400, 'CANNOT_CHANGE_OWN_ROLE', 'You cannot change your own role.');
  if (input.email && input.email !== target.email && (await prisma.user.findUnique({ where: { email: input.email } }))) {
    throw new HttpError(409, 'EMAIL_TAKEN', 'Someone already uses that email address.');
  }
  const { password, ...fields } = input;
  // New contact details replace any older copy saved in a running gift exchange (blank = use the employee record).
  const staleDelivery = {
    ...(input.address !== undefined && input.address !== target.address && { address: '' }),
    ...(input.phone !== undefined && input.phone !== target.phone && { phone: '' }),
  };
  await prisma.$transaction([
    prisma.user.update({ where: { id: targetId }, data: { ...fields, ...(password && { passwordHash: await bcrypt.hash(password, 12) }) } }),
    ...(Object.keys(staleDelivery).length ? [prisma.secretSantaParticipant.updateMany({ where: { userId: targetId, event: { status: { not: 'REVEALED' } } }, data: staleDelivery })] : []),
    // A new password signs them out everywhere.
    ...(password ? [prisma.refreshToken.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } })] : []),
  ]);
  await audit(actor.userId, 'user.update', targetId, { fields: Object.keys(fields), passwordReset: !!password, ...(input.role && input.role !== target.role && { role: { from: target.role, to: input.role } }) });
  const updated = await prisma.user.findUniqueOrThrow({ where: { id: targetId } });
  return toSummary(updated, (await pointsFor([targetId])).get(targetId) ?? 0);
}

/** Removes someone from the team: they can't sign in and disappear from lists. History is kept. */
export async function removeEmployee(actor: { userId: string; role: Role }, targetId: string) {
  if (targetId === actor.userId) throw new HttpError(400, 'CANNOT_REMOVE_SELF', 'You cannot remove yourself.');
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new HttpError(404, 'USER_NOT_FOUND', 'That person does not exist.');
  assertCanManage(actor.role, target.role as Role);
  await prisma.$transaction([
    prisma.user.update({ where: { id: targetId }, data: { isActive: false } }),
    prisma.refreshToken.updateMany({ where: { userId: targetId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  await audit(actor.userId, 'user.remove', targetId, { email: target.email });
}

export async function restoreEmployee(actor: { userId: string; role: Role }, targetId: string) {
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new HttpError(404, 'USER_NOT_FOUND', 'That person does not exist.');
  assertCanManage(actor.role, target.role as Role);
  await prisma.user.update({ where: { id: targetId }, data: { isActive: true } });
  await audit(actor.userId, 'user.restore', targetId, { email: target.email });
}

/** Permanently deletes a removed account and everything it created (Super Admin only). */
export async function deleteEmployeePermanently(actor: { userId: string; role: Role }, targetId: string) {
  if (targetId === actor.userId) throw new HttpError(400, 'CANNOT_REMOVE_SELF', 'You cannot delete yourself.');
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw new HttpError(404, 'USER_NOT_FOUND', 'That person does not exist.');
  if (target.isActive) throw new HttpError(409, 'STILL_ACTIVE', 'Remove this person from the team first, then delete permanently.');
  // Rows that don't cascade from User need clearing first.
  await prisma.$transaction([
    prisma.redemption.deleteMany({ where: { userId: targetId } }),
    prisma.awardVote.deleteMany({ where: { OR: [{ voterId: targetId }, { nomineeId: targetId }] } }),
    prisma.user.delete({ where: { id: targetId } }),
  ]);
  await audit(actor.userId, 'user.delete', targetId, { email: target.email, name: target.name });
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
