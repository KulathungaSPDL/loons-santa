import { Router } from 'express';
import type { Leaderboard, LeaderboardEntry, TeamStanding } from '@loons-santa/shared';
import { prisma } from '../../db.js';

export const leaderboardRouter = Router();

/** GET /api/leaderboard → top 10 players, your own rank, and team standings (by average, so team size doesn't decide). */
leaderboardRouter.get('/', async (req, res) => {
  const me = req.auth!.userId;
  const [users, sums] = await Promise.all([
    prisma.user.findMany({ where: { isActive: true }, select: { id: true, name: true, team: true, avatarColor: true, createdAt: true } }),
    prisma.pointTransaction.groupBy({ by: ['userId'], _sum: { amount: true } }),
  ]);
  const pts = new Map(sums.map((s) => [s.userId, s._sum.amount ?? 0]));

  const ranked = users
    .map((u) => ({ ...u, points: pts.get(u.id) ?? 0 }))
    .sort((a, b) => b.points - a.points || a.createdAt.getTime() - b.createdAt.getTime());
  // Equal points share a rank (1, 2, 2, 4).
  const all: LeaderboardEntry[] = [];
  ranked.forEach((u, i) => {
    const rank = i > 0 && u.points === ranked[i - 1].points ? all[i - 1].rank : i + 1;
    all.push({ rank, id: u.id, name: u.name, team: u.team, avatarColor: u.avatarColor, points: u.points, me: u.id === me });
  });

  const teamMap = new Map<string, { points: number; people: number }>();
  for (const u of ranked) {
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

  res.json({ players: all.slice(0, 10), me: all.find((e) => e.me) ?? null, teams } satisfies Leaderboard);
});
