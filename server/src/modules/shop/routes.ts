import { Router } from 'express';
import type { RewardView, ShopState } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints, balanceOf } from '../../lib/points.js';
import { notify } from '../../lib/util.js';

export const shopRouter = Router();

async function state(me: string): Promise<ShopState> {
  const [rewards, claims, balance] = await Promise.all([
    prisma.reward.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { cost: 'asc' }], include: { _count: { select: { redemptions: true } } } }),
    prisma.redemption.findMany({ where: { userId: me }, orderBy: { createdAt: 'desc' }, include: { reward: { select: { title: true } } } }),
    balanceOf(me),
  ]);
  const claimed = new Set(claims.map((c) => c.rewardId));
  return {
    balance,
    rewards: rewards.map((r): RewardView => ({
      id: r.id, slug: r.slug, title: r.title, description: r.description, icon: r.icon, cost: r.cost,
      stockLeft: r.stock === null ? null : Math.max(0, r.stock - r._count.redemptions),
      claimed: claimed.has(r.id),
    })),
    claims: claims.map((c) => ({ id: c.id, title: c.reward.title, status: c.status, createdAt: c.createdAt.toISOString() })),
  };
}

/** GET /api/shop → rewards, your balance and your claims */
shopRouter.get('/', async (req, res) => {
  res.json(await state(req.auth!.userId));
});

/** POST /api/shop/:rewardId/redeem → ShopState. Spends points; one claim per reward per person. */
shopRouter.post('/:rewardId/redeem', async (req, res) => {
  const me = req.auth!.userId;
  await prisma.$transaction(async (tx) => {
    const reward = await tx.reward.findFirst({ where: { id: String(req.params.rewardId), active: true }, include: { _count: { select: { redemptions: true } } } });
    if (!reward) throw new HttpError(404, 'NOT_FOUND', 'That reward isn’t available.');
    if (await tx.redemption.findUnique({ where: { rewardId_userId: { rewardId: reward.id, userId: me } } })) throw new HttpError(409, 'ALREADY_CLAIMED', 'You’ve already claimed this reward.');
    if (reward.stock !== null && reward._count.redemptions >= reward.stock) throw new HttpError(409, 'OUT_OF_STOCK', 'The elves ran out of this one!');
    if ((await balanceOf(me, tx)) < reward.cost) throw new HttpError(409, 'NOT_ENOUGH_POINTS', 'You need more Santa points for this reward.');
    const redemption = await tx.redemption.create({ data: { rewardId: reward.id, userId: me } }).catch((err) => {
      if (err.code === 'P2002') throw new HttpError(409, 'ALREADY_CLAIMED', 'You’ve already claimed this reward.');
      throw err;
    });
    await awardPoints(me, -reward.cost, `Gift Shop: ${reward.title}`, `redeem:${redemption.id}`, tx);
  });
  const reward = await prisma.reward.findUnique({ where: { id: String(req.params.rewardId) } });
  await notify(me, '🎁 Reward claimed', `The elves are wrapping “${reward?.title}”. People Ops will be in touch.`, '/village/gift-shop');
  res.json(await state(me));
});
