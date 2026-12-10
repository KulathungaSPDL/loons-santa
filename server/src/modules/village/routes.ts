import { Router } from 'express';
import type { VillageActivity } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { dayKey, startOfToday } from '../../lib/util.js';

/** GET /api/village/activity → live counts for the village badges and "Today in the village" feed. */
export const villageRouter = Router();

villageRouter.get('/activity', async (req, res) => {
  const me = req.auth!.userId;
  const today = startOfToday();
  const [unreadLetters, spin, quiz, code, wishesToday, ornamentsToday, categories, myVotes] = await Promise.all([
    prisma.letter.count({ where: { recipientId: me, readAt: null, reportedAt: null } }),
    prisma.gameSession.findUnique({ where: { userId_game_dayKey: { userId: me, game: 'WHEEL', dayKey: dayKey() } } }),
    prisma.gameSession.findUnique({ where: { userId_game_dayKey: { userId: me, game: 'QUIZ', dayKey: dayKey() } } }),
    prisma.gameSession.findUnique({ where: { userId_game_dayKey: { userId: me, game: 'CODE', dayKey: dayKey() } } }),
    prisma.wish.count({ where: { hiddenAt: null, createdAt: { gte: today } } }),
    prisma.ornament.count({ where: { createdAt: { gte: today } } }),
    prisma.awardCategory.count(),
    prisma.awardVote.count({ where: { voterId: me } }),
  ]);
  const mission = await prisma.secretSantaParticipant.findFirst({ where: { userId: me, revealedAt: null, event: { status: 'DRAWN' } } });
  res.json({
    unreadLetters,
    spinReady: !spin,
    quizReady: !quiz?.completedAt,
    codeReady: !code?.completedAt,
    wishesToday,
    ornamentsToday,
    awardsToVote: Math.max(0, categories - myVotes),
    missionReady: !!mission,
  } satisfies VillageActivity);
});
