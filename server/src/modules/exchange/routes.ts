import { randomInt } from 'node:crypto';
import { Router } from 'express';
import {
  AdminDeliverySchema, CreateExchangeSchema, DrawEveryoneSchema, ParticipantDetailsSchema, SetParticipantsSchema,
  type ExchangeAdminView, type ExchangeStatus, type ExchangeSummary, type MyExchange,
} from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { requireRole } from '../../middleware/auth.js';
import { HttpError } from '../../middleware/error.js';
import { assertClean, notify, personSelect } from '../../lib/util.js';

/**
 * Secret Santa gift exchange.
 * Privacy rule: the only way to read a pair is GET /me, and only for the giver's own row.
 * Admin endpoints report progress (who opened their mission) but never who gives to whom.
 */
export const exchangeRouter = Router();

type EventRow = { id: string; name: string; budget: string; exchangeDate: Date | null; status: string };

async function summary(e: EventRow): Promise<ExchangeSummary> {
  const [participantCount, openedCount] = await Promise.all([
    prisma.secretSantaParticipant.count({ where: { eventId: e.id } }),
    prisma.secretSantaParticipant.count({ where: { eventId: e.id, revealedAt: { not: null } } }),
  ]);
  return {
    id: e.id, name: e.name, budget: e.budget, exchangeDate: e.exchangeDate?.toISOString() ?? null,
    status: e.status as ExchangeStatus, participantCount, openedCount,
  };
}

async function audit(actorId: string, action: string, eventId: string, metadata?: object) {
  await prisma.auditLog.create({ data: { actorId, action, targetType: 'SecretSantaEvent', targetId: eventId, metadata: metadata ? JSON.stringify(metadata) : null } });
}

/** Random single cycle: everyone gives to the next person. No self-gifts and no two people just swapping. */
export function drawCycle(userIds: string[]) {
  const order = [...userIds];
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((giverId, i) => ({ giverId, receiverId: order[(i + 1) % order.length] }));
}

/** Database steps that replace an exchange's pairs with a fresh random draw. Run them in one transaction. */
const drawSteps = (eventId: string, userIds: string[]) => [
  prisma.secretSantaPair.deleteMany({ where: { eventId } }),
  prisma.secretSantaPair.createMany({ data: drawCycle(userIds).map((p) => ({ ...p, eventId })) }),
  prisma.secretSantaParticipant.updateMany({ where: { eventId }, data: { revealedAt: null } }),
  prisma.secretSantaEvent.update({ where: { id: eventId }, data: { status: 'DRAWN', drawnAt: new Date() } }),
];

const notifyDrawn = (name: string, userIds: string[]) =>
  Promise.all(userIds.map((id) => notify(id, '🎁 Your Secret Santa mission is ready', `Names for “${name}” have been drawn. Open your gift box to see who you’re surprising!`, '/village/santa-room')));

// ——— Participant ———

/** GET /api/exchange/me → your latest exchange, your wishes, and (once opened) your giftee. */
exchangeRouter.get('/me', async (req, res) => {
  const me = req.auth!.userId;
  const mine = await prisma.secretSantaParticipant.findFirst({ where: { userId: me }, orderBy: { event: { createdAt: 'desc' } }, include: { event: true, user: { select: { phone: true, address: true } } } });
  if (!mine) {
    res.json({ exchange: null, participating: false, participants: [], myWishes: '', myAddress: '', myPhone: '', opened: false, giftee: null, mySanta: null } satisfies MyExchange);
    return;
  }
  const e = mine.event;
  const participants = await prisma.secretSantaParticipant.findMany({ where: { eventId: e.id }, include: { user: { select: personSelect } } });

  let giftee: MyExchange['giftee'] = null;
  if (mine.revealedAt && e.status !== 'DRAFT') {
    const pair = await prisma.secretSantaPair.findUnique({ where: { eventId_giverId: { eventId: e.id, giverId: me } }, include: { receiver: { select: { ...personSelect, bio: true, email: true, phone: true, address: true } } } });
    if (pair) {
      const r = participants.find((p) => p.userId === pair.receiverId);
      giftee = { ...pair.receiver, wishes: r?.wishes ?? '', address: r?.address || pair.receiver.address, phone: r?.phone || pair.receiver.phone };
    }
  }
  let mySanta: MyExchange['mySanta'] = null;
  if (e.status === 'REVEALED') {
    const pair = await prisma.secretSantaPair.findUnique({ where: { eventId_receiverId: { eventId: e.id, receiverId: me } }, include: { giver: { select: personSelect } } });
    mySanta = pair?.giver ?? null;
  }

  res.json({
    exchange: await summary(e),
    participating: true,
    participants: participants.map((p) => p.user),
    myWishes: mine.wishes,
    // Falls back to the contact details on the employee record.
    myAddress: mine.address || mine.user.address,
    myPhone: mine.phone || mine.user.phone,
    opened: !!mine.revealedAt,
    giftee,
    mySanta,
  } satisfies MyExchange);
});

/** POST /api/exchange/:id/open → marks your mission as opened and returns your giftee. */
exchangeRouter.post('/:id/open', async (req, res) => {
  const me = req.auth!.userId;
  const eventId = String(req.params.id);
  const event = await prisma.secretSantaEvent.findUnique({ where: { id: eventId } });
  if (!event || event.status === 'DRAFT') throw new HttpError(409, 'NOT_DRAWN', 'The elves haven’t drawn names yet. Check back soon!');
  const pair = await prisma.secretSantaPair.findUnique({ where: { eventId_giverId: { eventId, giverId: me } }, include: { receiver: { select: { ...personSelect, bio: true, email: true, phone: true, address: true } } } });
  if (!pair) throw new HttpError(404, 'NOT_PARTICIPATING', 'You’re not part of this gift exchange.');
  await prisma.secretSantaParticipant.updateMany({ where: { eventId, userId: me, revealedAt: null }, data: { revealedAt: new Date() } });
  const r = await prisma.secretSantaParticipant.findUnique({ where: { eventId_userId: { eventId, userId: pair.receiverId } } });
  res.json({ ...pair.receiver, wishes: r?.wishes ?? '', address: r?.address || pair.receiver.address, phone: r?.phone || pair.receiver.phone });
});

/** PUT /api/exchange/:id/details { wishes?, address?, phone? } → 204. Only your Secret Santa will see these. */
exchangeRouter.put('/:id/details', async (req, res) => {
  const me = req.auth!.userId;
  const input = ParticipantDetailsSchema.parse(req.body);
  if (input.wishes) assertClean(input.wishes);
  const { count } = await prisma.secretSantaParticipant.updateMany({ where: { eventId: String(req.params.id), userId: me }, data: input });
  if (!count) throw new HttpError(404, 'NOT_PARTICIPATING', 'You’re not part of this gift exchange.');
  res.status(204).end();
});

// ——— Admin ———

const admin = Router();
admin.use(requireRole('ADMIN'));
exchangeRouter.use('/admin', admin);

/** GET /api/exchange/admin/events → all exchanges, newest first */
admin.get('/events', async (_req, res) => {
  const events = await prisma.secretSantaEvent.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(await Promise.all(events.map(summary)));
});

/** GET /api/exchange/admin/events/:id → participants + who has opened their mission (no pairs) */
admin.get('/events/:id', async (req, res) => {
  const e = await prisma.secretSantaEvent.findUnique({ where: { id: String(req.params.id) } });
  if (!e) throw new HttpError(404, 'NOT_FOUND', 'Gift exchange not found.');
  const parts = await prisma.secretSantaParticipant.findMany({ where: { eventId: e.id }, include: { user: { select: { ...personSelect, phone: true, address: true } } }, orderBy: { user: { name: 'asc' } } });
  res.json({
    ...(await summary(e)),
    participants: parts.map(({ user: { phone, address, ...person }, ...p }) => ({ ...person, opened: !!p.revealedAt, hasWishes: !!p.wishes, address: p.address || address, phone: p.phone || phone })),
  } satisfies ExchangeAdminView);
});

/** PUT /api/exchange/admin/events/:id/participants/:userId/delivery { address, phone } → 204 (audited) */
admin.put('/events/:id/participants/:userId/delivery', async (req, res) => {
  const input = AdminDeliverySchema.parse(req.body);
  const { count } = await prisma.secretSantaParticipant.updateMany({ where: { eventId: String(req.params.id), userId: String(req.params.userId) }, data: input });
  if (!count) throw new HttpError(404, 'NOT_PARTICIPATING', 'That person isn’t in this gift exchange.');
  await audit(req.auth!.userId, 'exchange.delivery.update', String(req.params.id), { userId: String(req.params.userId) });
  res.status(204).end();
});

/** POST /api/exchange/admin/events { name, budget, exchangeDate } */
admin.post('/events', async (req, res) => {
  const input = CreateExchangeSchema.parse(req.body);
  const e = await prisma.secretSantaEvent.create({ data: { name: input.name, budget: input.budget, exchangeDate: input.exchangeDate ? new Date(`${input.exchangeDate}T12:00:00`) : null, createdById: req.auth!.userId } });
  await audit(req.auth!.userId, 'exchange.create', e.id, { name: e.name });
  res.status(201).json(await summary(e));
});

/** PATCH /api/exchange/admin/events/:id { name, budget, exchangeDate } (any status) */
admin.patch('/events/:id', async (req, res) => {
  const input = CreateExchangeSchema.parse(req.body);
  const e = await prisma.secretSantaEvent.update({ where: { id: String(req.params.id) }, data: { name: input.name, budget: input.budget, exchangeDate: input.exchangeDate ? new Date(`${input.exchangeDate}T12:00:00`) : null } });
  res.json(await summary(e));
});

/** PUT /api/exchange/admin/events/:id/participants { userIds } (draft only; keeps existing wishes) */
admin.put('/events/:id/participants', async (req, res) => {
  const { userIds } = SetParticipantsSchema.parse(req.body);
  const e = await prisma.secretSantaEvent.findUnique({ where: { id: String(req.params.id) } });
  if (!e) throw new HttpError(404, 'NOT_FOUND', 'Gift exchange not found.');
  if (e.status !== 'DRAFT') throw new HttpError(409, 'ALREADY_DRAWN', 'Names are already drawn. Reset the draw to change participants.');
  const unique = [...new Set(userIds)];
  const valid = await prisma.user.findMany({ where: { id: { in: unique }, isActive: true }, select: { id: true } });
  if (valid.length !== unique.length) throw new HttpError(400, 'UNKNOWN_USER', 'Some selected people are not active employees.');
  await prisma.$transaction([
    prisma.secretSantaParticipant.deleteMany({ where: { eventId: e.id, userId: { notIn: unique } } }),
    ...unique.map((userId) => prisma.secretSantaParticipant.upsert({ where: { eventId_userId: { eventId: e.id, userId } }, update: {}, create: { eventId: e.id, userId } })),
  ]);
  await audit(req.auth!.userId, 'exchange.participants', e.id, { count: unique.length });
  res.status(204).end();
});

/** POST /api/exchange/admin/events/:id/draw → assigns everyone a giftee and notifies them */
admin.post('/events/:id/draw', async (req, res) => {
  const e = await prisma.secretSantaEvent.findUnique({ where: { id: String(req.params.id) }, include: { participants: true } });
  if (!e) throw new HttpError(404, 'NOT_FOUND', 'Gift exchange not found.');
  if (e.status !== 'DRAFT') throw new HttpError(409, 'ALREADY_DRAWN', 'Names have already been drawn.');
  if (e.participants.length < 3) throw new HttpError(400, 'TOO_FEW', 'Add at least 3 people so nobody can guess their Santa.');
  const userIds = e.participants.map((p) => p.userId);
  await prisma.$transaction(drawSteps(e.id, userIds));
  await notifyDrawn(e.name, userIds);
  await audit(req.auth!.userId, 'exchange.draw', e.id, { participants: userIds.length });
  res.json(await summary({ ...e, status: 'DRAWN' }));
});

/**
 * POST /api/exchange/admin/draw-everyone { redraw? } → puts every active employee in and draws, in one step.
 * Uses the latest exchange, or starts a new one if there is none (or the latest is already finished).
 */
admin.post('/draw-everyone', async (req, res) => {
  const { redraw } = DrawEveryoneSchema.parse(req.body ?? {});
  const userIds = (await prisma.user.findMany({ where: { isActive: true }, select: { id: true } })).map((u) => u.id);
  if (userIds.length < 3) throw new HttpError(400, 'TOO_FEW', 'Add at least 3 people so nobody can guess their Santa.');
  const latest = await prisma.secretSantaEvent.findFirst({ orderBy: { createdAt: 'desc' } });
  if (latest?.status === 'DRAWN' && !redraw) throw new HttpError(409, 'ALREADY_DRAWN', 'Names have already been drawn.');
  const e = latest && latest.status !== 'REVEALED'
    ? latest
    : await prisma.secretSantaEvent.create({ data: { name: `Loons Secret Santa ${new Date().getFullYear()}`, createdById: req.auth!.userId } });
  await prisma.$transaction([
    prisma.secretSantaParticipant.deleteMany({ where: { eventId: e.id, userId: { notIn: userIds } } }),
    // Existing participants keep their wishes and delivery details.
    ...userIds.map((userId) => prisma.secretSantaParticipant.upsert({ where: { eventId_userId: { eventId: e.id, userId } }, update: {}, create: { eventId: e.id, userId } })),
    ...drawSteps(e.id, userIds),
  ]);
  await notifyDrawn(e.name, userIds);
  await audit(req.auth!.userId, 'exchange.draw', e.id, { participants: userIds.length, everyone: true, redraw });
  res.json(await summary({ ...e, status: 'DRAWN' }));
});

/** POST /api/exchange/admin/events/:id/reset → back to draft, pairs deleted (audited) */
admin.post('/events/:id/reset', async (req, res) => {
  const id = String(req.params.id);
  await prisma.$transaction([
    prisma.secretSantaPair.deleteMany({ where: { eventId: id } }),
    prisma.secretSantaParticipant.updateMany({ where: { eventId: id }, data: { revealedAt: null } }),
    prisma.secretSantaEvent.update({ where: { id }, data: { status: 'DRAFT', drawnAt: null } }),
  ]);
  await audit(req.auth!.userId, 'exchange.reset', id);
  res.status(204).end();
});

/** POST /api/exchange/admin/events/:id/reveal → everyone can now see who their Santa was */
admin.post('/events/:id/reveal', async (req, res) => {
  const e = await prisma.secretSantaEvent.findUnique({ where: { id: String(req.params.id) }, include: { participants: true } });
  if (!e) throw new HttpError(404, 'NOT_FOUND', 'Gift exchange not found.');
  if (e.status !== 'DRAWN') throw new HttpError(409, 'NOT_DRAWN', 'Draw names before revealing Santas.');
  await prisma.secretSantaEvent.update({ where: { id: e.id }, data: { status: 'REVEALED' } });
  await Promise.all(e.participants.map((p) => notify(p.userId, '🎅 Secret Santas revealed!', `Find out who your Secret Santa was in “${e.name}”.`, '/village/santa-room')));
  await audit(req.auth!.userId, 'exchange.reveal', e.id);
  res.status(204).end();
});

/** DELETE /api/exchange/admin/events/:id (audited) */
admin.delete('/events/:id', async (req, res) => {
  const id = String(req.params.id);
  await prisma.secretSantaEvent.delete({ where: { id } });
  await audit(req.auth!.userId, 'exchange.delete', id);
  res.status(204).end();
});
