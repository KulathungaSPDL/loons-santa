import { Router } from 'express';
import { RedeemSchema, type RewardView, type ShopState } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints, balanceOf } from '../../lib/points.js';
import { assertClean, notify, personSelect } from '../../lib/util.js';

export const shopRouter = Router();

async function state(me: string): Promise<ShopState> {
  const [rewards, bought, received, balance] = await Promise.all([
    prisma.reward.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { cost: 'asc' }], include: { _count: { select: { redemptions: true } } } }),
    prisma.redemption.findMany({ where: { userId: me }, orderBy: { createdAt: 'desc' }, include: { reward: { select: { title: true, icon: true } }, recipient: { select: personSelect } } }),
    prisma.redemption.findMany({ where: { recipientId: me, userId: { not: me } }, orderBy: { createdAt: 'desc' }, include: { reward: { select: { title: true, icon: true } }, user: { select: personSelect } } }),
    balanceOf(me),
  ]);
  const own = bought.filter((r) => r.recipientId === me);
  const gifts = bought.filter((r) => r.recipientId !== me);
  return {
    balance,
    rewards: rewards.map((r): RewardView => ({
      id: r.id, slug: r.slug, title: r.title, description: r.description, icon: r.icon, cost: r.cost,
      stockLeft: r.stock === null ? null : Math.max(0, r.stock - r._count.redemptions),
      claimed: own.some((c) => c.rewardId === r.id),
      giftedTo: gifts.filter((g) => g.rewardId === r.id).map((g) => g.recipientId),
    })),
    claims: own.map((c) => ({ id: c.id, title: c.reward.title, status: c.status, createdAt: c.createdAt.toISOString() })),
    giftsSent: gifts.map((g) => ({ id: g.id, title: g.reward.title, icon: g.reward.icon, to: g.recipient, message: g.message, anonymous: g.anonymous, status: g.status, createdAt: g.createdAt.toISOString() })),
    // A secret gift stays secret: the recipient never learns who sent it.
    giftsReceived: received.map((g) => ({ id: g.id, title: g.reward.title, icon: g.reward.icon, from: g.anonymous ? null : g.user, message: g.message, status: g.status, createdAt: g.createdAt.toISOString() })),
  };
}

/** GET /api/shop → rewards, your balance, your claims and gifts sent / received */
shopRouter.get('/', async (req, res) => {
  res.json(await state(req.auth!.userId));
});

/**
 * POST /api/shop/:rewardId/redeem { recipientId?, message?, anonymous? } → ShopState.
 * Spends your points. Claim each reward once for yourself, and gift it once to each colleague.
 */
shopRouter.post('/:rewardId/redeem', async (req, res) => {
  const me = req.auth!.userId;
  const input = RedeemSchema.parse(req.body ?? {});
  const recipientId = input.recipientId && input.recipientId !== me ? input.recipientId : me;
  const isGift = recipientId !== me;
  const message = isGift ? input.message?.trim() || null : null;
  if (message) assertClean(message);

  const recipient = isGift ? await prisma.user.findFirst({ where: { id: recipientId, isActive: true }, select: { id: true, name: true } }) : null;
  if (isGift && !recipient) throw new HttpError(404, 'USER_NOT_FOUND', 'That colleague isn’t in the village.');

  const taken = isGift ? 'You’ve already sent this gift to them. Pick another reward!' : 'You’ve already claimed this reward.';
  const reward = await prisma.$transaction(async (tx) => {
    const r = await tx.reward.findFirst({ where: { id: String(req.params.rewardId), active: true }, include: { _count: { select: { redemptions: true } } } });
    if (!r) throw new HttpError(404, 'NOT_FOUND', 'That reward isn’t available.');
    if (await tx.redemption.findUnique({ where: { rewardId_userId_recipientId: { rewardId: r.id, userId: me, recipientId } } })) throw new HttpError(409, 'ALREADY_CLAIMED', taken);
    if (r.stock !== null && r._count.redemptions >= r.stock) throw new HttpError(409, 'OUT_OF_STOCK', 'The elves ran out of this one!');
    if ((await balanceOf(me, tx)) < r.cost) throw new HttpError(409, 'NOT_ENOUGH_POINTS', 'You need more Santa points for this reward.');
    const redemption = await tx.redemption.create({ data: { rewardId: r.id, userId: me, recipientId, message, anonymous: isGift && !!input.anonymous } }).catch((err) => {
      if (err.code === 'P2002') throw new HttpError(409, 'ALREADY_CLAIMED', taken);
      throw err;
    });
    await awardPoints(me, -r.cost, isGift ? `Gift Shop: ${r.title} for ${recipient!.name}` : `Gift Shop: ${r.title}`, `redeem:${redemption.id}`, tx);
    return r;
  });

  if (isGift) {
    const sender = await prisma.user.findUnique({ where: { id: me }, select: { name: true } });
    const from = input.anonymous ? 'A Secret Santa' : sender?.name ?? 'A colleague';
    await notify(recipientId, `🎁 ${from} sent you a gift!`, `${reward.title}${message ? `: “${message}”` : ''}. People Ops will deliver it.`, '/village/gift-shop');
    await notify(me, '🎁 Gift sent', `${recipient!.name} will receive “${reward.title}”${input.anonymous ? ' from a Secret Santa' : ''}.`, '/village/gift-shop');
  } else {
    await notify(me, '🎁 Reward claimed', `The elves are wrapping “${reward.title}”. People Ops will be in touch.`, '/village/gift-shop');
  }
  res.json(await state(me));
});
