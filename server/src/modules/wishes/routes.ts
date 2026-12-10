import { Router } from 'express';
import { z } from 'zod';
import { CreateWishSchema, REACTIONS, ReactSchema, WISH_KINDS, hasRole, type ReactionType, type WishKind, type WishView } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints } from '../../lib/points.js';
import { assertClean, dayKey, notify, startOfToday } from '../../lib/util.js';

export const wishesRouter = Router();
const WISHES_PER_DAY = 10;
const DAILY_WISH_POINTS = 10;
const REACTION_LABEL: Record<ReactionType, string> = { LOVE: '❤️', SANTA: '🎅', SPIRIT: '✨', FUNNY: '😂' };

const include = { author: { select: { id: true, name: true, avatarColor: true } }, reactions: { select: { type: true, userId: true } } } as const;
type Row = { id: string; kind: string; body: string; anonymous: boolean; createdAt: Date; author: { id: string; name: string; avatarColor: string }; reactions: { type: string; userId: string }[] };

function view(w: Row, me: string): WishView {
  const reactions = Object.fromEntries(REACTIONS.map((r) => [r, 0])) as Record<ReactionType, number>;
  for (const r of w.reactions) reactions[r.type as ReactionType]++;
  return {
    id: w.id, kind: w.kind as WishKind, body: w.body,
    author: w.anonymous ? null : w.author,
    mine: w.author.id === me,
    createdAt: w.createdAt.toISOString(),
    reactions,
    myReactions: w.reactions.filter((r) => r.userId === me).map((r) => r.type as ReactionType),
  };
}

const ListQuery = z.object({
  kind: z.enum(WISH_KINDS).optional(),
  sort: z.enum(['new', 'popular']).default('new'),
});

/** GET /api/wishes?kind=&sort=new|popular → WishView[] (latest 200) */
wishesRouter.get('/', async (req, res) => {
  const me = req.auth!.userId;
  const { kind, sort } = ListQuery.parse(req.query);
  const rows = await prisma.wish.findMany({ where: { hiddenAt: null, ...(kind && { kind }) }, orderBy: { createdAt: 'desc' }, take: 200, include });
  const wishes = rows.map((w) => view(w, me));
  if (sort === 'popular') wishes.sort((a, b) => sum(b) - sum(a) || b.createdAt.localeCompare(a.createdAt));
  res.json(wishes);
});
const sum = (w: WishView) => Object.values(w.reactions).reduce((s, n) => s + n, 0);

/** POST /api/wishes { kind, body, anonymous } → WishView (+10 points for your first post each day) */
wishesRouter.post('/', async (req, res) => {
  const me = req.auth!.userId;
  const input = CreateWishSchema.parse(req.body);
  assertClean(input.body);
  const today = await prisma.wish.count({ where: { authorId: me, createdAt: { gte: startOfToday() } } });
  if (today >= WISHES_PER_DAY) throw new HttpError(429, 'DAILY_LIMIT', `That’s ${WISHES_PER_DAY} posts today. Come back tomorrow!`);
  const wish = await prisma.wish.create({ data: { ...input, authorId: me }, include });
  const awarded = await awardPoints(me, DAILY_WISH_POINTS, 'Posted on the Wish Wall', `wish:${me}:${dayKey()}`);
  res.status(201).json({ wish: view(wish, me), pointsAwarded: awarded ? DAILY_WISH_POINTS : 0 });
});

/** POST /api/wishes/:id/reactions { type } → toggles your reaction, returns WishView */
wishesRouter.post('/:id/reactions', async (req, res) => {
  const me = req.auth!.userId;
  const { type } = ReactSchema.parse(req.body);
  const wish = await prisma.wish.findFirst({ where: { id: String(req.params.id), hiddenAt: null } });
  if (!wish) throw new HttpError(404, 'NOT_FOUND', 'That post is no longer on the wall.');

  const existing = await prisma.wishReaction.findUnique({ where: { wishId_userId_type: { wishId: wish.id, userId: me, type } } });
  if (existing) {
    await prisma.wishReaction.delete({ where: { id: existing.id } });
  } else {
    await prisma.wishReaction.create({ data: { wishId: wish.id, userId: me, type } }).catch((err) => {
      if (err.code !== 'P2002') throw err; // double-click: already reacted
    });
    const first = (await prisma.wishReaction.count({ where: { wishId: wish.id, userId: me } })) === 1;
    if (first && wish.authorId !== me) {
      const reactor = await prisma.user.findUnique({ where: { id: me }, select: { name: true } });
      await notify(wish.authorId, `${REACTION_LABEL[type]} ${reactor?.name ?? 'Someone'} reacted to your post`, `“${wish.body.slice(0, 60)}${wish.body.length > 60 ? '…' : ''}”`, '/village/wish-wall');
    }
  }
  const updated = await prisma.wish.findUniqueOrThrow({ where: { id: wish.id }, include });
  res.json(view(updated, me));
});

/** DELETE /api/wishes/:id → 204 (your own; Moderator+ hides anyone's, audited) */
wishesRouter.delete('/:id', async (req, res) => {
  const { userId: me, role } = req.auth!;
  const wish = await prisma.wish.findUnique({ where: { id: String(req.params.id) } });
  if (!wish || wish.hiddenAt) throw new HttpError(404, 'NOT_FOUND', 'That post is no longer on the wall.');
  if (wish.authorId === me) {
    await prisma.wish.delete({ where: { id: wish.id } });
  } else if (hasRole(role, 'MODERATOR')) {
    await prisma.$transaction([
      prisma.wish.update({ where: { id: wish.id }, data: { hiddenAt: new Date() } }),
      prisma.auditLog.create({ data: { actorId: me, action: 'wish.hide', targetType: 'Wish', targetId: wish.id, metadata: JSON.stringify({ author: wish.authorId, body: wish.body }) } }),
    ]);
  } else {
    throw new HttpError(403, 'FORBIDDEN', 'You can only remove your own posts.');
  }
  res.status(204).end();
});
