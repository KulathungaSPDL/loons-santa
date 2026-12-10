import { Router } from 'express';
import { CreateEmployeeSchema, UpdateEmployeeSchema, UpdateProfileSchema, UpdateRoleSchema } from '@loons-santa/shared';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { changeRole, createEmployee, deleteEmployeePermanently, getMe, listUsers, removeEmployee, restoreEmployee, updateEmployee, updateMe } from './service.js';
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

// ——— Team management (Admin+) ———

/** GET /api/users?includeRemoved=1 → UserSummary[] */
usersRouter.get('/', requireRole('ADMIN'), async (req, res) => {
  res.json(await listUsers(req.query.includeRemoved === '1'));
});

/** POST /api/users { name, email, password, title?, team?, role?, phone?, address? } → UserSummary (audited) */
usersRouter.post('/', requireRole('ADMIN'), async (req, res) => {
  res.status(201).json(await createEmployee(req.auth!, CreateEmployeeSchema.parse(req.body)));
});

/** PATCH /api/users/:id { …any field, password? } → UserSummary (audited; a new password signs them out) */
usersRouter.patch('/:id', requireRole('ADMIN'), async (req, res) => {
  res.json(await updateEmployee(req.auth!, String(req.params.id), UpdateEmployeeSchema.parse(req.body)));
});

/** DELETE /api/users/:id → 204. Removes from the team and blocks login; history kept (audited). */
usersRouter.delete('/:id', requireRole('ADMIN'), async (req, res) => {
  await removeEmployee(req.auth!, String(req.params.id));
  res.status(204).end();
});

/** POST /api/users/:id/restore → 204 */
usersRouter.post('/:id/restore', requireRole('ADMIN'), async (req, res) => {
  await restoreEmployee(req.auth!, String(req.params.id));
  res.status(204).end();
});

/** DELETE /api/users/:id/permanent → 204 (Super Admin, removed accounts only, audited) */
usersRouter.delete('/:id/permanent', requireRole('SUPER_ADMIN'), async (req, res) => {
  await deleteEmployeePermanently(req.auth!, String(req.params.id));
  res.status(204).end();
});

/** PATCH /api/users/:id/role  { role } → 204  (Super Admin only, audited) */
usersRouter.patch('/:id/role', requireRole('SUPER_ADMIN'), async (req, res) => {
  const { role } = UpdateRoleSchema.parse(req.body);
  await changeRole(req.auth!.userId, String(req.params.id), role);
  res.status(204).end();
});
