import { Router } from 'express';
import { LETTERS_PER_DAY, SendLetterSchema, type Envelope, type LetterView } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints } from '../../lib/points.js';
import { assertClean, dayKey, notify, startOfToday } from '../../lib/util.js';

export const lettersRouter = Router();
const DAILY_LETTER_POINTS = 15;

const person = { select: { id: true, name: true, avatarColor: true } } as const;
type Row = { id: string; body: string; envelope: string; anonymous: boolean; readAt: Date | null; createdAt: Date; sender: { id: string; name: string; avatarColor: string }; recipient: { id: string; name: string; avatarColor: string } };

/** Hides the sender of anonymous letters from the recipient (the sender still sees themselves). */
const view = (l: Row, viewerIsSender: boolean): LetterView => ({
  id: l.id, body: l.body, envelope: l.envelope as Envelope, anonymous: l.anonymous,
  from: l.anonymous && !viewerIsSender ? null : l.sender,
  to: l.recipient,
  readAt: l.readAt?.toISOString() ?? null,
  createdAt: l.createdAt.toISOString(),
});

/** GET /api/letters/inbox → letters you received (newest first) */
lettersRouter.get('/inbox', async (req, res) => {
  const me = req.auth!.userId;
  const rows = await prisma.letter.findMany({ where: { recipientId: me, reportedAt: null }, orderBy: { createdAt: 'desc' }, include: { sender: person, recipient: person } });
  res.json(rows.map((l) => view(l, false)));
});

/** GET /api/letters/sent → letters you sent */
lettersRouter.get('/sent', async (req, res) => {
  const me = req.auth!.userId;
  const rows = await prisma.letter.findMany({ where: { senderId: me }, orderBy: { createdAt: 'desc' }, include: { sender: person, recipient: person } });
  res.json(rows.map((l) => view(l, true)));
});

/** POST /api/letters { recipientId, body, envelope, anonymous } → LetterView (+15 points for your first letter each day) */
lettersRouter.post('/', async (req, res) => {
  const me = req.auth!.userId;
  const input = SendLetterSchema.parse(req.body);
  if (input.recipientId === me) throw new HttpError(400, 'SELF_LETTER', 'Send your letter to a colleague, not yourself.');
  assertClean(input.body);
  const recipient = await prisma.user.findFirst({ where: { id: input.recipientId, isActive: true } });
  if (!recipient) throw new HttpError(404, 'USER_NOT_FOUND', 'That colleague isn’t in the village.');
  const sentToday = await prisma.letter.count({ where: { senderId: me, createdAt: { gte: startOfToday() } } });
  if (sentToday >= LETTERS_PER_DAY) throw new HttpError(429, 'DAILY_LIMIT', `Santa’s mailbag is full. You can send ${LETTERS_PER_DAY} letters a day.`);

  const letter = await prisma.letter.create({ data: { ...input, senderId: me }, include: { sender: person, recipient: person } });
  await notify(recipient.id, '💌 A letter arrived for you', letter.anonymous ? 'Someone left you a secret letter in Santa’s House.' : `${letter.sender.name} sent you a letter.`, '/village/santa-room');
  const awarded = await awardPoints(me, DAILY_LETTER_POINTS, 'Sent a Secret Santa letter', `letter:${me}:${dayKey()}`);
  res.status(201).json({ letter: view(letter, true), pointsAwarded: awarded ? DAILY_LETTER_POINTS : 0 });
});

/** POST /api/letters/:id/read → 204 (recipient only) */
lettersRouter.post('/:id/read', async (req, res) => {
  const me = req.auth!.userId;
  await prisma.letter.updateMany({ where: { id: String(req.params.id), recipientId: me, readAt: null }, data: { readAt: new Date() } });
  res.status(204).end();
});

/** POST /api/letters/:id/report → 204. Hides it from your inbox and queues it for moderators. */
lettersRouter.post('/:id/report', async (req, res) => {
  const me = req.auth!.userId;
  const letter = await prisma.letter.findFirst({ where: { id: String(req.params.id), recipientId: me } });
  if (!letter) throw new HttpError(404, 'NOT_FOUND', 'Letter not found.');
  await prisma.$transaction([
    prisma.letter.update({ where: { id: letter.id }, data: { reportedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: me, action: 'letter.report', targetType: 'Letter', targetId: letter.id, metadata: JSON.stringify({ sender: letter.senderId }) } }),
  ]);
  res.status(204).end();
});
