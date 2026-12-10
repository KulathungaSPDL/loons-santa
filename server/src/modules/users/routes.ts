import { Router } from 'express';
import { UpdateProfileSchema, UpdateRoleSchema } from '@loons-santa/shared';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { changeRole, getMe, listUsers, updateMe } from './service.js';
import { prisma } from '../../db.js';
import { personSelect } from '../../lib/util.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

/** GET /api/users/me → Me */
usersRouter.get('/me', async (req, res) => {
  res.json(await getMe(req.auth!.userId));
});

/** PATCH /api/users/me  { name?, title?, team?, bio?, avatarColor? } → Me */
usersRouter.patch('/me', async (req, res) => {
  const input = UpdateProfileSchema.parse(req.body);
  res.json(await updateMe(req.auth!.userId, input));
});

/** GET /api/users/directory → PersonSummary[] of colleagues (everyone signed in; no emails) */
usersRouter.get('/directory', async (req, res) => {
  const people = await prisma.user.findMany({ where: { isActive: true, id: { not: req.auth!.userId } }, select: personSelect, orderBy: { name: 'asc' } });
  res.json(people);
});

/** GET /api/users → UserSummary[]  (Admin+) */
usersRouter.get('/', requireRole('ADMIN'), async (_req, res) => {
  res.json(await listUsers());
});

/** PATCH /api/users/:id/role  { role } → 204  (Super Admin only, audited) */
usersRouter.patch('/:id/role', requireRole('SUPER_ADMIN'), async (req, res) => {
  const { role } = UpdateRoleSchema.parse(req.body);
  await changeRole(req.auth!.userId, String(req.params.id), role);
  res.status(204).end();
});
