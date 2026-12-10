import { Router } from 'express';
import { CreateOrnamentSchema, MAX_ORNAMENTS_PER_PERSON, hasRole, type OrnamentShape, type OrnamentView, type TreeState } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints } from '../../lib/points.js';
import { assertClean } from '../../lib/util.js';

export const treeRouter = Router();
const FIRST_ORNAMENT_POINTS = 30;

type Row = { id: string; shape: string; color: string; message: string; slot: number; createdAt: Date; user: { id: string; name: string } };
const view = (o: Row, me: string): OrnamentView => ({
  id: o.id, shape: o.shape as OrnamentShape, color: o.color, message: o.message, slot: o.slot,
  author: o.user, mine: o.user.id === me, createdAt: o.createdAt.toISOString(),
});

/** GET /api/tree → every ornament + participation stats */
treeRouter.get('/', async (req, res) => {
  const me = req.auth!.userId;
  const [ornaments, employees] = await Promise.all([
    prisma.ornament.findMany({ orderBy: { slot: 'asc' }, include: { user: { select: { id: true, name: true } } } }),
    prisma.user.count({ where: { isActive: true } }),
  ]);
  const participants = new Set(ornaments.map((o) => o.userId)).size;
  res.json({
    ornaments: ornaments.map((o) => view(o, me)),
    stats: { ornaments: ornaments.length, participants, employees },
    myCount: ornaments.filter((o) => o.userId === me).length,
  } satisfies TreeState);
});

/** POST /api/tree/ornaments { shape, color, message } → OrnamentView (+30 points for your first) */
treeRouter.post('/ornaments', async (req, res) => {
  const me = req.auth!.userId;
  const input = CreateOrnamentSchema.parse(req.body);
  assertClean(input.message);

  const mine = await prisma.ornament.count({ where: { userId: me } });
  if (mine >= MAX_ORNAMENTS_PER_PERSON) throw new HttpError(409, 'ORNAMENT_LIMIT', `You can hang up to ${MAX_ORNAMENTS_PER_PERSON} ornaments. Remove one to add another.`);

  // Take the lowest free slot; retry if another request took it at the same moment.
  for (let attempt = 0; attempt < 5; attempt++) {
    const used = await prisma.ornament.findMany({ select: { slot: true }, orderBy: { slot: 'asc' } });
    let slot = 0;
    for (const u of used) { if (u.slot !== slot) break; slot++; }
    try {
      const created = await prisma.ornament.create({ data: { ...input, userId: me, slot }, include: { user: { select: { id: true, name: true } } } });
      const awarded = await awardPoints(me, FIRST_ORNAMENT_POINTS, 'First ornament on the Magic Tree', `tree:first:${me}`);
      res.status(201).json({ ornament: view(created, me), pointsAwarded: awarded ? FIRST_ORNAMENT_POINTS : 0 });
      return;
    } catch (err) {
      if ((err as { code?: string }).code !== 'P2002') throw err; // unique slot clash → retry
    }
  }
  throw new HttpError(503, 'TREE_BUSY', 'The tree is busy. Please try again.');
});

/** DELETE /api/tree/ornaments/:id → 204 (your own, or any as Moderator+, audited) */
treeRouter.delete('/ornaments/:id', async (req, res) => {
  const { userId: me, role } = req.auth!;
  const ornament = await prisma.ornament.findUnique({ where: { id: String(req.params.id) } });
  if (!ornament) throw new HttpError(404, 'NOT_FOUND', 'That ornament is no longer on the tree.');
  const own = ornament.userId === me;
  if (!own && !hasRole(role, 'MODERATOR')) throw new HttpError(403, 'FORBIDDEN', 'You can only remove your own ornaments.');
  await prisma.ornament.delete({ where: { id: ornament.id } });
  if (!own) {
    await prisma.auditLog.create({ data: { actorId: me, action: 'tree.ornament.remove', targetType: 'Ornament', targetId: ornament.id, metadata: JSON.stringify({ owner: ornament.userId, message: ornament.message }) } });
  }
  res.status(204).end();
});
