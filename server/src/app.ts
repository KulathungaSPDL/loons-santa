import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { healthRouter } from './modules/health/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { usersRouter } from './modules/users/routes.js';
import { villageRouter } from './modules/village/routes.js';
import { treeRouter } from './modules/tree/routes.js';
import { wishesRouter } from './modules/wishes/routes.js';
import { lettersRouter } from './modules/letters/routes.js';
import { notificationsRouter } from './modules/notifications/routes.js';
import { gamesRouter } from './modules/games/routes.js';
import { leaderboardRouter } from './modules/leaderboard/routes.js';
import { awardsRouter } from './modules/awards/routes.js';
import { shopRouter } from './modules/shop/routes.js';
import { exchangeRouter } from './modules/exchange/routes.js';
import { requireAuth } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(helmet());
  app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/village', requireAuth, villageRouter);
  app.use('/api/tree', requireAuth, treeRouter);
  app.use('/api/wishes', requireAuth, wishesRouter);
  app.use('/api/letters', requireAuth, lettersRouter);
  app.use('/api/notifications', requireAuth, notificationsRouter);
  app.use('/api/games', requireAuth, gamesRouter);
  app.use('/api/leaderboard', requireAuth, leaderboardRouter);
  app.use('/api/awards', requireAuth, awardsRouter);
  app.use('/api/shop', requireAuth, shopRouter);
  app.use('/api/exchange', requireAuth, exchangeRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
