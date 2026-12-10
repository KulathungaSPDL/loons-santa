import { Router } from 'express';
import { VoteSchema, hasRole, type AwardCategoryView, type AwardsState, type PersonSummary } from '@loons-santa/shared';
import { prisma } from '../../db.js';
import { HttpError } from '../../middleware/error.js';
import { awardPoints } from '../../lib/points.js';
import { personSelect } from '../../lib/util.js';

export const awardsRouter = Router();
const VOTE_POINTS = 5;

/** Results go public at noon on Christmas Eve; voting closes then too. Admins can always see tallies. */
function revealAt() {
  const now = new Date();
  return new Date(now.getFullYear(), 11, 24, 12, 0, 0);
}

/** GET /api/awards → categories, your votes, and results once revealed */
awardsRouter.get('/', async (req, res) => {
  const { userId: me, role } = req.auth!;
  const reveal = revealAt();
  const revealed = Date.now() >= reveal.getTime();
  const showResults = revealed || hasRole(role, 'ADMIN');

  const categories = await prisma.awardCategory.findMany({ orderBy: { sortOrder: 'asc' } });
  const [myVotes, counts] = await Promise.all([
    prisma.awardVote.findMany({ where: { voterId: me }, include: { nominee: { select: personSelect } } }),
    prisma.awardVote.groupBy({ by: ['categoryId', 'nomineeId'], _count: { _all: true } }),
  ]);
  const people = showResults ? new Map((await prisma.user.findMany({ select: personSelect })).map((p) => [p.id, p as PersonSummary])) : null;

  const view = categories.map((c): AwardCategoryView => {
    const rows = counts.filter((r) => r.categoryId === c.id);
    return {
      id: c.id, slug: c.slug, title: c.title, description: c.description, icon: c.icon,
      myVote: myVotes.find((v) => v.categoryId === c.id)?.nominee ?? null,
      totalVotes: rows.reduce((s, r) => s + r._count._all, 0),
      ...(people && {
        results: rows
          .map((r) => ({ nominee: people.get(r.nomineeId)!, votes: r._count._all }))
          .filter((r) => r.nominee)
          .sort((a, b) => b.votes - a.votes)
          .slice(0, 3),
      }),
    };
  });
  res.json({ categories: view, revealAt: reveal.toISOString(), revealed } satisfies AwardsState);
});

/** PUT /api/awards/:categoryId/vote { nomineeId } → 204. One vote per category; you can change it until voting closes. */
awardsRouter.put('/:categoryId/vote', async (req, res) => {
  const me = req.auth!.userId;
  const { nomineeId } = VoteSchema.parse(req.body);
  if (Date.now() >= revealAt().getTime()) throw new HttpError(409, 'VOTING_CLOSED', 'Voting has closed. Winners are announced!');
  if (nomineeId === me) throw new HttpError(400, 'SELF_VOTE', 'Nice try! Vote for a colleague.');
  const category = await prisma.awardCategory.findUnique({ where: { id: String(req.params.categoryId) } });
  if (!category) throw new HttpError(404, 'NOT_FOUND', 'Award not found.');
  const nominee = await prisma.user.findFirst({ where: { id: nomineeId, isActive: true } });
  if (!nominee) throw new HttpError(404, 'USER_NOT_FOUND', 'That colleague isn’t in the village.');

  await prisma.awardVote.upsert({
    where: { categoryId_voterId: { categoryId: category.id, voterId: me } },
    update: { nomineeId },
    create: { categoryId: category.id, voterId: me, nomineeId },
  });
  await awardPoints(me, VOTE_POINTS, `Voted: ${category.title}`, `vote:${category.id}:${me}`);
  res.status(204).end();
});
