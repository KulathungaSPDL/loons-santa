import { Router } from 'express';
import type { NotificationView } from '@loons-santa/shared';
import { prisma } from '../../db.js';

export const notificationsRouter = Router();

/** GET /api/notifications → your latest 30 */
notificationsRouter.get('/', async (req, res) => {
  const rows = await prisma.notification.findMany({ where: { userId: req.auth!.userId }, orderBy: { createdAt: 'desc' }, take: 30 });
  res.json(rows.map((n): NotificationView => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: !!n.readAt, createdAt: n.createdAt.toISOString() })));
});

/** POST /api/notifications/read { ids?: string[] } → 204 (all when ids omitted) */
notificationsRouter.post('/read', async (req, res) => {
  const ids = Array.isArray(req.body?.ids) ? (req.body.ids as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 100) : undefined;
  await prisma.notification.updateMany({ where: { userId: req.auth!.userId, readAt: null, ...(ids && { id: { in: ids } }) }, data: { readAt: new Date() } });
  res.status(204).end();
});
