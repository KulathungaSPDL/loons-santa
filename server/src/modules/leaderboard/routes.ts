import { Router } from 'express';
import { LIVE_GAME_NAMES, type GameBoard, type GameBoardEntry, type Leaderboard, type LeaderboardEntry, type LiveGame, type TeamStanding } from '@loons-santa/shared';
import { prisma } from '../../db.js';

export const leaderboardRouter = Router();

/** Each game and the point reasons it writes (see the games routes and live/io.ts). */
const LIVE_EMOJI: Record<LiveGame, string> = { trivia: '🧠', tug: '🦌', snow: '❄️', quest: '🗝️', imposter: '🕵️', saboteur: '🚨', kart: '🏎️' };
const GAMES: { key: string; title: string; emoji: string; kind: GameBoard['kind']; reason: string }[] = [
  { key: 'quiz', title: 'Christmas Quiz', emoji: '🎄', kind: 'daily', reason: 'Christmas Quiz' },
  { key: 'code', title: 'Coding Challenge', emoji: '💻', kind: 'daily', reason: "Santa's Coding Challenge" },
  { key: 'wheel', title: "Santa's Wheel", emoji: '🎡', kind: 'daily', reason: "Santa's Wheel spin" },
  { key: 'memory', title: 'Memory Match', emoji: '🃏', kind: 'arcade', reason: 'Memory Match' },
  { key: 'racing', title: 'Reindeer Racing', emoji: '🛷', kind: 'arcade', reason: 'Reindeer Racing' },
  ...(Object.entries(LIVE_GAME_NAMES) as [LiveGame, string][]).map(([key, title]) => ({ key, title, emoji: LIVE_EMOJI[key], kind: 'live' as const, reason: `${title} (live)` })),
];

/** Equal points share a rank (1, 2, 2, 4). */
function rankBy<T extends { points: number }>(list: T[]): (T & { rank: number })[] {
  const out: (T & { rank: number })[] = [];
  list.forEach((x, i) => out.push({ ...x, rank: i > 0 && x.points === list[i - 1].points ? out[i - 1].rank : i + 1 }));
  return out;
}

/**
 * GET /api/leaderboard → everyone ranked by Santa points, your own rank, team standings (by average, so
 * team size doesn't decide) and a scoreboard for every game (points earned in that game).
 */
leaderboardRouter.get('/', async (req, res) => {
  const me = req.auth!.userId;
  const [users, sums, perGame] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true }, select: { id: true, name: true, team: true, avatarColor: true, createdAt: true } }),
    prisma.pointTransaction.groupBy({ by: ['userId'], _sum: { amount: true } }),
    prisma.pointTransaction.groupBy({ by: ['userId', 'reason'], where: { reason: { in: GAMES.map((g) => g.reason) } }, _sum: { amount: true }, _count: { _all: true } }),
  ]);
  const pts = new Map(sums.map((s) => [s.userId, s._sum.amount ?? 0]));

  const sorted = users
    .map((u) => ({ ...u, points: pts.get(u.id) ?? 0 }))
    .sort((a, b) => b.points - a.points || a.createdAt.getTime() - b.createdAt.getTime());
  const all: LeaderboardEntry[] = rankBy(sorted).map((u) => ({ rank: u.rank, id: u.id, name: u.name, team: u.team, avatarColor: u.avatarColor, points: u.points, me: u.id === me }));

  const teamMap = new Map<string, { points: number; people: number }>();
  for (const u of sorted) {
    const key = u.team || 'No team';
    const t = teamMap.get(key) ?? { points: 0, people: 0 };
    t.points += u.points;
    t.people += 1;
    teamMap.set(key, t);
  }
  const teams: TeamStanding[] = [...teamMap.entries()]
    .map(([team, t]) => ({ team, points: t.points, people: t.people, average: Math.round(t.points / t.people), rank: 0 }))
    .sort((a, b) => b.average - a.average)
    .map((t, i) => ({ ...t, rank: i + 1 }));

  const people = new Map(sorted.map((u, i) => [u.id, { ...u, order: i }]));
  const games: GameBoard[] = GAMES.map((g) => {
    const rows = perGame
      .filter((r) => r.reason === g.reason && people.has(r.userId) && (r._sum.amount ?? 0) > 0)
      .map((r) => { const u = people.get(r.userId)!; return { id: u.id, name: u.name, avatarColor: u.avatarColor, points: r._sum.amount ?? 0, plays: r._count._all, me: u.id === me, order: u.order }; })
      .sort((a, b) => b.points - a.points || a.order - b.order);
    const ranked: GameBoardEntry[] = rankBy(rows).map(({ order: _o, ...r }) => r);
    return {
      key: g.key, title: g.title, emoji: g.emoji, kind: g.kind,
      players: ranked.slice(0, 5),
      me: ranked.find((r) => r.me) ?? null,
      playerCount: ranked.length,
      totalPoints: ranked.reduce((n, r) => n + r.points, 0),
    };
  });

  res.json({ players: all, me: all.find((e) => e.me) ?? null, teams, games } satisfies Leaderboard);
});
