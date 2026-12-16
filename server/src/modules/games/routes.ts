import { createHash, randomBytes, randomInt } from 'node:crypto';
import { Router } from 'express';
import {
  MEMORY_PAIRS, MemorySubmitSchema, QuizSubmitSchema, RacingSubmitSchema, WHEEL_PRIZES,
  type MemoryResult, type MemoryStart, type QuizPlayed, type QuizResult, type QuizStart, type RacingResult, type RacingState, type WheelResult, type WheelState,
} from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints } from '../../lib/points.js';
import { dayKey, startOfToday } from '../../lib/util.js';
import { QUIZ_BANK, QUIZ_LENGTH } from './quizBank.js';
import { CODE_BANK, CODE_LENGTH } from './codeBank.js';

export const gamesRouter = Router();

// ——— Santa's Wheel: one spin a day, the server picks the prize ———

// Relative chance per segment (same order as WHEEL_PRIZES): small prizes common, 100 rare.
const WHEEL_WEIGHTS = [22, 12, 18, 6, 22, 2, 12, 6];

gamesRouter.get('/wheel', async (req, res) => {
  const s = await prisma.gameSession.findUnique({ where: { userId_game_dayKey: { userId: req.auth!.userId, game: 'WHEEL', dayKey: dayKey() } } });
  res.json({ spunToday: !!s, lastPrize: s?.points ?? null } satisfies WheelState);
});

gamesRouter.post('/wheel/spin', async (req, res) => {
  const me = req.auth!.userId;
  const total = WHEEL_WEIGHTS.reduce((a, b) => a + b, 0);
  let roll = randomInt(total), segment = 0;
  while (roll >= WHEEL_WEIGHTS[segment]) roll -= WHEEL_WEIGHTS[segment++];
  const points = WHEEL_PRIZES[segment];
  try {
    const s = await prisma.gameSession.create({ data: { userId: me, game: 'WHEEL', dayKey: dayKey(), seed: String(segment), completedAt: new Date(), score: segment, points } });
    await awardPoints(me, points, "Santa's Wheel spin", `wheel:${s.id}`);
  } catch (err) {
    if ((err as { code?: string }).code === 'P2002') throw new HttpError(409, 'ALREADY_SPUN', 'You’ve had today’s spin. The wheel resets tomorrow!');
    throw err;
  }
  res.json({ segment, points } satisfies WheelResult);
});

// ——— Daily question rounds (Christmas Quiz, Coding Challenge): graded on the server ———

const ROUND_TIME_LIMIT_MS = 15 * 60_000;
type Bank = { q: string; options: [string, string, string, string]; answer: number; lang?: string; ask?: string }[];

/** Registers GET /<path> (today's round) and POST /<path>/:id/submit for a once-a-day question round. */
function dailyRound(path: string, game: string, label: string, bank: Bank, length: number, pointsPerCorrect: number) {
  const pick = (seed: string) =>
    bank.map((q, i) => ({ i, k: createHash('sha256').update(seed + i).digest('hex') }))
      .sort((a, b) => a.k.localeCompare(b.k))
      .slice(0, length)
      .map(({ i }) => ({ i, ...bank[i] }));

  gamesRouter.get(`/${path}`, async (req, res) => {
    const me = req.auth!.userId;
    const key = { userId_game_dayKey: { userId: me, game, dayKey: dayKey() } };
    let s = await prisma.gameSession.findUnique({ where: key });
    if (s?.completedAt) {
      res.json({ alreadyPlayed: true, score: s.score ?? 0, points: s.points, total: length } satisfies QuizPlayed);
      return;
    }
    if (!s) {
      s = await prisma.gameSession.create({ data: { userId: me, game, dayKey: dayKey(), seed: randomBytes(8).toString('hex') } }).catch(async (err) => {
        if (err.code === 'P2002') return prisma.gameSession.findUniqueOrThrow({ where: key });
        throw err;
      });
    }
    const questions = pick(s.seed).map((q) => ({ id: String(q.i), question: q.q, options: q.options, ...(q.lang && { lang: q.lang }), ...(q.ask && { ask: q.ask }) }));
    res.json({ sessionId: s.id, questions, alreadyPlayed: false } satisfies QuizStart);
  });

  gamesRouter.post(`/${path}/:id/submit`, async (req, res) => {
    const me = req.auth!.userId;
    const { answers } = QuizSubmitSchema.parse(req.body);
    const s = await prisma.gameSession.findFirst({ where: { id: String(req.params.id), userId: me, game } });
    if (!s) throw new HttpError(404, 'NOT_FOUND', 'Round not found.');
    if (s.completedAt) throw new HttpError(409, 'ALREADY_PLAYED', `You’ve already played today’s ${label}.`);
    if (Date.now() - s.startedAt.getTime() > ROUND_TIME_LIMIT_MS) throw new HttpError(410, 'EXPIRED', 'This round has expired. Come back tomorrow!');

    const correct = pick(s.seed).map((q) => q.answer);
    const score = correct.reduce((n, a, i) => n + (answers[i] === a ? 1 : 0), 0);
    const points = score * pointsPerCorrect;
    const { count } = await prisma.gameSession.updateMany({ where: { id: s.id, completedAt: null }, data: { completedAt: new Date(), score, points } });
    if (count === 0) throw new HttpError(409, 'ALREADY_PLAYED', `You’ve already played today’s ${label}.`);
    await awardPoints(me, points, label, `${game.toLowerCase()}:${s.id}`);
    res.json({ score, total: length, points, correct } satisfies QuizResult);
  });
}

dailyRound('quiz', 'QUIZ', 'Christmas Quiz', QUIZ_BANK, QUIZ_LENGTH, 20);
dailyRound('code', 'CODE', "Santa's Coding Challenge", CODE_BANK, CODE_LENGTH, 30);

// ——— Reindeer Racing: replayable runner; first 3 runs a day earn points ———

const RACE_REWARDED_RUNS = 3;
const RACE_MAX_SPEED = 32; // metres per second at full speed in the client game

gamesRouter.get('/racing', async (req, res) => {
  const me = req.auth!.userId;
  const [best, done] = await Promise.all([
    prisma.gameSession.findFirst({ where: { userId: me, game: 'RACING', completedAt: { not: null } }, orderBy: { score: 'desc' } }),
    prisma.gameSession.count({ where: { userId: me, game: 'RACING', points: { gt: 0 }, completedAt: { gte: startOfToday() } } }),
  ]);
  res.json({ best: best?.score ?? 0, rewardedRunsLeft: Math.max(0, RACE_REWARDED_RUNS - done) } satisfies RacingState);
});

gamesRouter.post('/racing/start', async (req, res) => {
  const s = await prisma.gameSession.create({ data: { userId: req.auth!.userId, game: 'RACING', seed: randomBytes(4).toString('hex') } });
  res.json({ sessionId: s.id });
});

gamesRouter.post('/racing/:id/complete', async (req, res) => {
  const me = req.auth!.userId;
  const { distance, stars } = RacingSubmitSchema.parse(req.body);
  const s = await prisma.gameSession.findFirst({ where: { id: String(req.params.id), userId: me, game: 'RACING' } });
  if (!s) throw new HttpError(404, 'NOT_FOUND', 'Race not found.');
  if (s.completedAt) throw new HttpError(409, 'ALREADY_COMPLETED', 'This race is already finished.');
  const seconds = (Date.now() - s.startedAt.getTime()) / 1000;
  // Plausibility: you can't outrun the reindeer, and stars appear at most every ~25 m.
  if (distance > seconds * RACE_MAX_SPEED + 20 || stars > distance / 25 + 2 || seconds > 1800) {
    throw new HttpError(422, 'IMPLAUSIBLE_RESULT', 'That race couldn’t be verified. Try again!');
  }
  const done = await prisma.gameSession.count({ where: { userId: me, game: 'RACING', points: { gt: 0 }, completedAt: { gte: startOfToday() } } });
  const points = done < RACE_REWARDED_RUNS ? Math.min(50, Math.floor(distance / 100) + stars * 2) : 0;
  const prevBest = await prisma.gameSession.findFirst({ where: { userId: me, game: 'RACING', completedAt: { not: null } }, orderBy: { score: 'desc' } });
  const { count } = await prisma.gameSession.updateMany({ where: { id: s.id, completedAt: null }, data: { completedAt: new Date(), score: distance, points } });
  if (count === 0) throw new HttpError(409, 'ALREADY_COMPLETED', 'This race is already finished.');
  if (points) await awardPoints(me, points, 'Reindeer Racing', `racing:${s.id}`);
  res.json({ points, distance, newBest: distance > (prevBest?.score ?? 0), rewardedRunsLeft: Math.max(0, RACE_REWARDED_RUNS - done - (points ? 1 : 0)) } satisfies RacingResult);
});

// ——— Memory Match: replayable; the first 3 finished runs a day earn points ———

const MEMORY_REWARDED_RUNS = 3;
const MEMORY_MAX_MS = 30 * 60_000;

async function rewardedRunsLeft(userId: string) {
  const done = await prisma.gameSession.count({ where: { userId, game: 'MEMORY', points: { gt: 0 }, completedAt: { gte: startOfToday() } } });
  return Math.max(0, MEMORY_REWARDED_RUNS - done);
}

gamesRouter.post('/memory/start', async (req, res) => {
  const me = req.auth!.userId;
  const deck = [...Array(MEMORY_PAIRS).keys(), ...Array(MEMORY_PAIRS).keys()];
  for (let i = deck.length - 1; i > 0; i--) { const j = randomInt(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const s = await prisma.gameSession.create({ data: { userId: me, game: 'MEMORY', seed: JSON.stringify(deck) } });
  res.json({ sessionId: s.id, deck, rewardedRunsLeft: await rewardedRunsLeft(me) } satisfies MemoryStart);
});

gamesRouter.post('/memory/:id/complete', async (req, res) => {
  const me = req.auth!.userId;
  const { moves } = MemorySubmitSchema.parse(req.body);
  const s = await prisma.gameSession.findFirst({ where: { id: String(req.params.id), userId: me, game: 'MEMORY' } });
  if (!s) throw new HttpError(404, 'NOT_FOUND', 'Game not found.');
  if (s.completedAt) throw new HttpError(409, 'ALREADY_COMPLETED', 'This game is already finished.');

  const ms = Date.now() - s.startedAt.getTime();
  // Plausibility: flipping two cards and seeing them takes time. Faster than this is not a human game.
  if (ms < Math.max(12_000, moves * 700) || ms > MEMORY_MAX_MS) throw new HttpError(422, 'IMPLAUSIBLE_RESULT', 'That game couldn’t be verified. Try another round!');

  const left = await rewardedRunsLeft(me);
  const points = left > 0 ? Math.max(10, Math.min(60, 60 - (moves - MEMORY_PAIRS) * 2)) : 0;
  const { count } = await prisma.gameSession.updateMany({ where: { id: s.id, completedAt: null }, data: { completedAt: new Date(), score: moves, points } });
  if (count === 0) throw new HttpError(409, 'ALREADY_COMPLETED', 'This game is already finished.');
  if (points) await awardPoints(me, points, 'Memory Match', `memory:${s.id}`);
  res.json({ points, moves, seconds: Math.round(ms / 1000), rewardedRunsLeft: Math.max(0, left - (points ? 1 : 0)) } satisfies MemoryResult);
});
